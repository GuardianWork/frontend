import { authenticatedRequest } from "./auth.ts";
import { ApiError } from "./api.ts";

export interface ReportReceipt {
  id: number;
  targetType: string;
  targetId: string;
  status: string;
  createdAt: string;
}

export function parseReportReceipt(value: unknown): ReportReceipt {
  const receipt = value as Partial<ReportReceipt>;
  if (
    !receipt ||
    !Number.isSafeInteger(receipt.id) ||
    typeof receipt.targetType !== "string" ||
    typeof receipt.targetId !== "string" ||
    typeof receipt.status !== "string"
  ) {
    throw new ApiError("Không đọc được biên nhận báo cáo. Vui lòng thử lại.", 500);
  }
  return {
    id: Number(receipt.id),
    targetType: receipt.targetType,
    targetId: receipt.targetId,
    status: receipt.status,
    createdAt: typeof receipt.createdAt === "string" ? receipt.createdAt : "",
  };
}

export interface SubmitJobReportInput {
  jobId: number | string;
  reason: string;
  details: string;
}

/**
 * The report intake accepts a single free-text complaint, so the selected reason
 * is preserved as its first line for staff triage.
 */
export function buildJobReportComplaint(reason: string, details: string): string {
  const label = reason.trim();
  const body = details.trim();
  return body ? `Lý do: ${label}\n\n${body}` : `Lý do: ${label}`;
}

export async function submitJobReport(input: SubmitJobReportInput): Promise<ReportReceipt> {
  const complaint = buildJobReportComplaint(input.reason, input.details);
  if (complaint.length < 10) {
    throw new ApiError("Vui lòng mô tả rõ hơn lý do báo cáo.");
  }
  if (complaint.length > 5000) {
    throw new ApiError("Nội dung báo cáo quá dài. Vui lòng rút gọn.");
  }
  const form = new FormData();
  form.append(
    "report",
    new Blob(
      [
        JSON.stringify({
          targetType: "JOB",
          targetId: String(input.jobId),
          complaint,
        }),
      ],
      { type: "application/json" },
    ),
  );
  return parseReportReceipt(await authenticatedRequest("/reports", { method: "POST", body: form }));
}
