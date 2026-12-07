import { ApiError, parseApiResponse } from "./api.ts";
import { authenticatedFetch, authenticatedRequest } from "./auth.ts";
import type { ApiPage } from "./jobs.ts";

/**
 * Staff report intake.
 *
 * Reports are candidate-submitted free text whose first line may carry the
 * chosen reason (`Lý do: …`). The inbox reads the server record; nothing here
 * keeps state in the browser.
 */
export const REPORT_STATUSES = ["OPEN", "IN_REVIEW", "RESOLVED", "REJECTED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type ReportDecisionStatus = Exclude<ReportStatus, "OPEN">;

export const REPORT_TARGET_TYPES = ["JOB", "COMPANY", "CANDIDATE"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  OPEN: "Mới tiếp nhận",
  IN_REVIEW: "Đang xem xét",
  RESOLVED: "Đã xử lý",
  REJECTED: "Đã từ chối",
};

export const REPORT_TARGET_LABELS: Record<ReportTargetType, string> = {
  JOB: "Tin tuyển dụng",
  COMPANY: "Công ty",
  CANDIDATE: "Ứng viên",
};

export const STAFF_REPORT_PAGE_SIZE = 20;

export interface StaffReportSummary {
  id: number;
  targetType: ReportTargetType;
  targetId: string;
  status: ReportStatus;
  createdAt: string;
  complaint: string;
  targetLabel: string | null;
  targetAvailable: boolean;
}

export interface StaffReportReporter {
  userId: number;
  displayName: string | null;
}

export interface StaffReportEvidence {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  available: boolean;
}

export interface StaffReportDetail extends StaffReportSummary {
  reporter: StaffReportReporter | null;
  processingOutcome: string | null;
  evidence: StaffReportEvidence[];
}

export interface StaffReportFilter {
  status?: ReportStatus | "ALL";
  targetType?: ReportTargetType | "ALL";
  page?: number;
  size?: number;
  signal?: AbortSignal;
}

const invalid = (message = "Phản hồi báo cáo không hợp lệ. Vui lòng tải lại dữ liệu.") =>
  new ApiError(message);

const positiveId = (value: unknown) => Number.isSafeInteger(value) && Number(value) > 0;

function parseSummary(value: unknown): StaffReportSummary {
  const report = value as StaffReportSummary | null;
  if (
    !report ||
    !positiveId(report.id) ||
    !REPORT_TARGET_TYPES.includes(report.targetType) ||
    typeof report.targetId !== "string" ||
    !report.targetId ||
    !REPORT_STATUSES.includes(report.status) ||
    typeof report.createdAt !== "string" ||
    typeof report.complaint !== "string" ||
    !(report.targetLabel === null || typeof report.targetLabel === "string") ||
    typeof report.targetAvailable !== "boolean"
  )
    throw invalid();
  return {
    id: report.id,
    targetType: report.targetType,
    targetId: report.targetId,
    status: report.status,
    createdAt: report.createdAt,
    complaint: report.complaint,
    targetLabel: report.targetLabel,
    targetAvailable: report.targetAvailable,
  };
}

function parseEvidence(value: unknown): StaffReportEvidence {
  const file = value as StaffReportEvidence | null;
  if (
    !file ||
    typeof file.id !== "string" ||
    !file.id ||
    typeof file.filename !== "string" ||
    typeof file.contentType !== "string" ||
    !Number.isSafeInteger(file.sizeBytes) ||
    file.sizeBytes < 0 ||
    typeof file.available !== "boolean"
  )
    throw invalid();
  return {
    id: file.id,
    filename: file.filename,
    contentType: file.contentType,
    sizeBytes: file.sizeBytes,
    available: file.available,
  };
}

function parseReporter(value: unknown): StaffReportReporter | null {
  if (value == null) return null;
  const reporter = value as StaffReportReporter;
  if (
    !positiveId(reporter.userId) ||
    !(reporter.displayName === null || typeof reporter.displayName === "string")
  )
    throw invalid();
  return { userId: reporter.userId, displayName: reporter.displayName };
}

export function parseStaffReportDetail(value: unknown): StaffReportDetail {
  const summary = parseSummary(value);
  const detail = value as Partial<StaffReportDetail>;
  if (!Array.isArray(detail.evidence)) throw invalid();
  return {
    ...summary,
    reporter: parseReporter(detail.reporter),
    processingOutcome:
      typeof detail.processingOutcome === "string" ? detail.processingOutcome : null,
    evidence: detail.evidence.map(parseEvidence),
  };
}

export function parseStaffReportPage(value: unknown): ApiPage<StaffReportSummary> {
  const page = value as Partial<ApiPage<unknown>> | null;
  if (
    !page ||
    !Array.isArray(page.content) ||
    !Number.isSafeInteger(page.pageNumber) ||
    !positiveId(page.pageSize) ||
    !Number.isSafeInteger(page.totalElements) ||
    !Number.isSafeInteger(page.totalPages)
  )
    throw invalid();
  return {
    content: page.content.map(parseSummary),
    pageNumber: Number(page.pageNumber),
    pageSize: Number(page.pageSize),
    totalElements: Number(page.totalElements),
    totalPages: Number(page.totalPages),
  };
}

export async function listStaffReports({
  status = "ALL",
  targetType = "ALL",
  page = 0,
  size = STAFF_REPORT_PAGE_SIZE,
  signal,
}: StaffReportFilter = {}): Promise<ApiPage<StaffReportSummary>> {
  const params = new URLSearchParams({
    status,
    targetType,
    page: String(Math.max(0, page)),
    size: String(Math.min(Math.max(1, size), 100)),
  });
  return parseStaffReportPage(
    await authenticatedRequest(`/staff/reports?${params.toString()}`, {
      cache: "no-store",
      signal,
    }),
  );
}

export async function getStaffReport(id: number, signal?: AbortSignal): Promise<StaffReportDetail> {
  const detail = parseStaffReportDetail(
    await authenticatedRequest(`/staff/reports/${id}`, { cache: "no-store", signal }),
  );
  if (detail.id !== id) throw invalid();
  return detail;
}

export async function updateStaffReportStatus(
  id: number,
  input: { status: ReportDecisionStatus; processingOutcome?: string },
): Promise<StaffReportDetail> {
  const outcome = input.processingOutcome?.trim();
  return parseStaffReportDetail(
    await authenticatedRequest(`/staff/reports/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: input.status,
        ...(outcome ? { processingOutcome: outcome } : {}),
      }),
    }),
  );
}

/** Evidence bytes are authenticated, so they cannot be opened as a plain link. */
export async function downloadStaffReportEvidence(
  reportId: number,
  evidenceId: string,
): Promise<Blob> {
  const response = await authenticatedFetch(
    `/staff/reports/${reportId}/evidence/${encodeURIComponent(evidenceId)}`,
  );
  if (!response.ok) {
    await parseApiResponse(response);
    throw new ApiError("Không tải được tệp bằng chứng. Vui lòng thử lại.");
  }
  return response.blob();
}

export interface ReportComplaintParts {
  /** The reason chosen in the candidate form, when the complaint carries one. */
  reason: string | null;
  details: string;
}

/** The candidate form stores `Lý do: <reason>` on the first line of the complaint. */
export function splitReportComplaint(complaint: string): ReportComplaintParts {
  const lines = complaint.replace(/\r\n/g, "\n").split("\n");
  const first = (lines[0] ?? "").trim();
  const match = /^Lý do:\s*(.+)$/iu.exec(first);
  if (!match) return { reason: null, details: complaint.trim() };
  return { reason: match[1].trim(), details: lines.slice(1).join("\n").trim() };
}
