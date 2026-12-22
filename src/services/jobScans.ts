import {
  normalizeTimeline,
  type TimelineFields,
  type HistoricalReference,
  datedCitation,
  isVersionReference,
} from "./citationTimeline.ts";
import type { LegalChatCitation } from "./legalChat.ts";
import { authenticatedRequest } from "./auth.ts";
import { ApiError } from "./api.ts";

export interface ScanFinding {
  historicalReferences?: HistoricalReference[];
  spanText: string;
  start: number;
  end: number;
  riskType: string;
  severity: "low" | "medium" | "high";
  verdict: "RISK" | "NEEDS_REVIEW";
  explanation: string;
  citations: LegalChatCitation[];
}
export interface ScanReport extends TimelineFields {
  schemaVersion: "1";
  outcome: "POTENTIAL_RISKS" | "NEEDS_REVIEW" | "NO_RISKS_DETECTED" | "OUT_OF_SCOPE";
  findings: ScanFinding[];
  warnings: string[];
}
/** Revision-bound response. Scan identifiers are intentionally discarded. */
export interface ScanView {
  revisionId: number;
  revisionVersion: number;
  status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
  mode: "stub" | "crawler";
  outdated: boolean;
  analysisText: string;
  report: ScanReport | null;
  asOfDate: string;
}
export type SharedScan = ScanView;
export const scanProcessing = (scan: ScanView | null) =>
  scan?.status === "QUEUED" || scan?.status === "RUNNING";
export const sharedScanProcessing = scanProcessing;

/** Loading analysis never validates or changes job content. */
export function scanReadError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400) return "Kiểm tra tham số yêu cầu phân tích và phiên bản JD.";
    if (error.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    if (error.status === 403) return "Không thể truy cập JD này. Bạn không có quyền xem nội dung.";
    if (error.status === 404)
      return "Không thể truy cập JD này. Tin tuyển dụng không còn khả dụng.";
    if (error.status === 409)
      return "Phiên bản tin đã thay đổi. Hãy tải lại tin tuyển dụng để xem phân tích mới nhất.";
    if (error.status === 503)
      return "Dịch vụ phân tích AI hiện chưa khả dụng. Vui lòng thử lại sau.";
  }
  return "Không thể tải phân tích AI. Hãy tải lại tin tuyển dụng hoặc thử lại sau.";
}

function validFinding(f: ScanFinding) {
  return (
    f &&
    typeof f.spanText === "string" &&
    typeof f.explanation === "string" &&
    Number.isInteger(f.start) &&
    Number.isInteger(f.end) &&
    ["low", "medium", "high"].includes(f.severity) &&
    ["RISK", "NEEDS_REVIEW"].includes(f.verdict) &&
    Array.isArray(f.citations) &&
    f.citations.every(
      (c) =>
        c &&
        [c.nodeId, c.label, c.documentNumber].every((v) => typeof v === "string") &&
        ["VERIFIED", "UNVERIFIED"].includes(c.applicability) &&
        (isVersionReference(c) ||
          (typeof c.quote === "string" && typeof c.quoteGrounded === "boolean")),
    )
  );
}
export function isScanReport(value: unknown): value is ScanReport {
  const report = value as ScanReport | null;
  return Boolean(
    report &&
    report.schemaVersion === "1" &&
    Array.isArray(report.findings) &&
    report.findings.every(validFinding) &&
    Array.isArray(report.warnings) &&
    report.warnings.every((warning) => typeof warning === "string") &&
    ["POTENTIAL_RISKS", "NEEDS_REVIEW", "NO_RISKS_DETECTED", "OUT_OF_SCOPE"].includes(
      report.outcome,
    ),
  );
}
export function datedScanReport(report: ScanReport, day: string): ScanReport {
  const timeline = normalizeTimeline(report, day, report.findings.length);
  return {
    ...report,
    ...timeline,
    findings: report.findings.map((finding, index) => {
      const result = {
        ...finding,
        citations: finding.citations.map((c) => datedCitation(c, day, timeline.document)),
      };
      delete result.historicalReferences;
      const refs = timeline.historicalReferences?.filter((ref) => ref.index === index);
      if (refs?.length) result.historicalReferences = refs;
      return result;
    }),
  };
}

export async function requestSharedJobScan(
  jobId: number,
  revisionId: number,
  version: number,
  signal?: AbortSignal,
  asOfDate?: string,
): Promise<ScanView> {
  const value = await authenticatedRequest(`/jobs/${jobId}/revisions/${revisionId}/scans`, {
    method: "POST",
    body: JSON.stringify({ expectedRevisionVersion: version, asOfDate }),
    cache: "no-store",
    signal,
  });
  const scan = parseScan(value, revisionId);
  if (asOfDate && scan.asOfDate && scan.asOfDate !== asOfDate)
    throw new ApiError("Ngày phân tích không khớp yêu cầu.");
  return scan;
}

export async function getLatestJobScan(
  jobId: number,
  revisionId: number,
  version: number,
  signal?: AbortSignal,
  asOfDate?: string,
): Promise<ScanView | null> {
  const value = await authenticatedRequest(
    `/jobs/${jobId}/revisions/${revisionId}/scans/latest?expectedRevisionVersion=${version}${asOfDate ? "&asOfDate=" + encodeURIComponent(asOfDate) : ""}`,
    { method: "GET", cache: "no-store", signal },
  );
  const scan = value === null ? null : parseScan(value, revisionId);
  return asOfDate && scan && scan.asOfDate !== asOfDate ? null : scan;
}

function parseScan(value: unknown, revisionId: number): ScanView {
  const scan = value as ScanView | null;
  if (
    !scan ||
    scan.revisionId !== revisionId ||
    !Number.isSafeInteger(scan.revisionVersion) ||
    scan.revisionVersion < 0 ||
    !["QUEUED", "RUNNING", "COMPLETED", "FAILED"].includes(scan.status) ||
    !["stub", "crawler"].includes(scan.mode) ||
    typeof scan.outdated !== "boolean" ||
    (scan.analysisText !== null && typeof scan.analysisText !== "string") ||
    (scan.status === "COMPLETED" &&
      (typeof scan.analysisText !== "string" ||
        typeof scan.asOfDate !== "string" ||
        !isScanReport(scan.report)))
  ) {
    throw new ApiError("Phản hồi phân tích không hợp lệ.");
  }
  return {
    revisionId: scan.revisionId,
    revisionVersion: scan.revisionVersion,
    status: scan.status,
    mode: scan.mode,
    outdated: scan.outdated,
    analysisText: scan.analysisText ?? "",
    report:
      scan.status === "COMPLETED" && scan.report
        ? datedScanReport(scan.report, scan.asOfDate)
        : null,
    asOfDate: typeof scan.asOfDate === "string" ? scan.asOfDate : "",
  };
}
export const requestJobScan = requestSharedJobScan;
