import {
  normalizeTimeline,
  type TimelineFields,
  datedCitation,
  isVersionReference,
  type Availability,
} from "./citationTimeline.ts";
import { authenticatedRequest } from "./auth.ts";
import { ApiError } from "./api.ts";
export interface LegalChatCitation {
  nodeId: string;
  label: string;
  documentNumber: string;
  sourceUrl?: string | null;
  htmlId?: string | null;
  versionId?: string | null;
  versionValidFrom?: string | null;
  versionValidTo?: string | null;
  availability?: Availability;
  documentTitle?: string;
  lookupDate?: string;
  quote?: string | null;
  quoteGrounded?: boolean | null;
  effectiveStatus?: string | null;
  applicability: "VERIFIED" | "UNVERIFIED";
}
export interface LegalChatReport extends TimelineFields {
  schemaVersion: "1";
  mode: "crawler";
  profile: string;
  legalSnapshot: string;
  asOfDate: string;
  model: string;
  status: "ANSWERED" | "INSUFFICIENT_CONTEXT";
  answer: string;
  citations: LegalChatCitation[];
  warnings: string[];
}
export async function askLegalQuestion(
  question: string,
  signal?: AbortSignal,
  asOfDate?: string,
): Promise<LegalChatReport> {
  const report = (await authenticatedRequest("/candidates/me/legal-chat", {
    method: "POST",
    body: JSON.stringify({ question, asOfDate }),
    cache: "no-store",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(670000)])
      : AbortSignal.timeout(670000),
  })) as LegalChatReport;
  if (
    !report ||
    (asOfDate !== undefined && report.asOfDate !== asOfDate) ||
    report.schemaVersion !== "1" ||
    report.mode !== "crawler" ||
    ![report.profile, report.legalSnapshot, report.asOfDate, report.model, report.answer].every(
      (value) => typeof value === "string" && value.trim(),
    ) ||
    !["ANSWERED", "INSUFFICIENT_CONTEXT"].includes(report.status) ||
    !Array.isArray(report.warnings) ||
    !report.warnings.every((value) => typeof value === "string") ||
    !Array.isArray(report.citations) ||
    report.citations.length > 20 ||
    (report.status === "ANSWERED" && !report.citations.length) ||
    (report.status === "INSUFFICIENT_CONTEXT" && report.citations.length > 0) ||
    !report.citations.every(
      (citation) =>
        citation &&
        [citation.nodeId, citation.label, citation.documentNumber].every(
          (value) => typeof value === "string" && value.trim(),
        ) &&
        (isVersionReference(citation) ||
          (typeof citation.quote === "string" &&
            citation.quote.trim() &&
            citation.quoteGrounded === true)) &&
        (citation.effectiveStatus == null || typeof citation.effectiveStatus === "string") &&
        ["VERIFIED", "UNVERIFIED"].includes(citation.applicability),
    )
  ) {
    throw new ApiError("Phản hồi trợ lý pháp lý không hợp lệ. Vui lòng thử lại.");
  }
  const timeline = normalizeTimeline(report, report.asOfDate);
  return {
    ...report,
    ...timeline,
    citations: report.citations.map((c) => datedCitation(c, report.asOfDate, timeline.document)),
  };
}
