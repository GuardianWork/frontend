import { LookupSummary } from "@/components/LegalCitation";
import { useState } from "react";
import { useJobScan } from "@/hooks/useJobScan";
import { scanProcessing } from "@/services/jobScans";
import type { PublicJobAnalysis } from "@/services/publicJobs";
import { JobDescription } from "@/components/recruiter/JobDescription";
import { JobAnalyzedDescription } from "@/components/recruiter/JobAnalyzedDescription";
import { ScanFindingEvidence } from "@/components/recruiter/JobScanPanel";
import { scanOutcomeLabels, scanSeverityLabels } from "@/lib/job-content";
import "@/components/recruiter/job-detail.css";
import "./public-job-analysis.css";

export function PublicJobDescription({
  value,
  analysis: published,
  jobId,
  revisionId,
  revisionVersion,
  onConflict,
  unavailable = false,
}: {
  value: string;
  jobId?: number;
  revisionId?: number;
  revisionVersion?: number;
  onConflict: () => Promise<void>;
  analysis?: PublicJobAnalysis | null;
  unavailable?: boolean;
}) {
  const { scan, requesting, error, rerun } = useJobScan(
    jobId,
    revisionId,
    revisionVersion,
    onConflict,
  );
  const canAnalyze = jobId && revisionId && revisionVersion !== undefined;
  const processing = scanProcessing(scan);
  const analysis = scan?.status === "COMPLETED" ? scan : published;
  const [opened, setOpened] = useState<typeof analysis>(null);
  const expanded = !!analysis && analysis === opened;
  const report = analysis?.mode === "crawler" ? analysis.report : null;
  const message =
    unavailable && !analysis
      ? "Chưa thể tải kết quả phân tích AI. Bạn vẫn có thể đọc tin và ứng tuyển."
      : !analysis
        ? "Chưa có kết quả phân tích AI cho nội dung đang công bố."
        : analysis.mode === "stub"
          ? "Chế độ thử nghiệm — chưa thực hiện phân tích AI."
          : report
            ? `${scanOutcomeLabels[report.outcome]} · ${report.findings.length} phát hiện`
            : "Chưa có kết quả phân tích AI cho nội dung đang công bố.";

  return (
    <div className="public-job-analysis">
      <div className="public-job-analysis__heading">
        <h2 id="detail-description">Mô tả công việc</h2>
        <div className="public-job-analysis__actions">
          {report && (
            <button
              type="button"
              className="career-button career-button--outline"
              aria-expanded={expanded}
              onClick={() => setOpened(expanded ? null : analysis)}
            >
              {expanded ? "Ẩn kết quả" : "Xem kết quả"}
            </button>
          )}
          {canAnalyze && (
            <button
              type="button"
              className="career-button career-button--outline"
              disabled={requesting || processing}
              onClick={() => {
                setOpened(null);
                rerun();
              }}
            >
              {processing ? "Đang phân tích…" : analysis ? "Phân tích lại JD" : "Phân tích JD"}
            </button>
          )}
        </div>
      </div>
      <div className="public-job-analysis__summary">
        {(error || scan?.status === "FAILED") && <p role="alert">Phân tích thất bại</p>}
        {processing && <p role="status">Đang phân tích JD bằng AI…</p>}
        {(!report || expanded) &&
          (analysis || (!processing && !error && scan?.status !== "FAILED" && !requesting)) && (
            <p role={unavailable && !analysis ? "alert" : "status"}>{message}</p>
          )}
        {expanded && analysis?.outdated && (
          <p>
            Kết quả thuộc ngày hoặc dữ liệu phân tích trước đó. Cần đối chiếu lại quy định hiện
            hành.
          </p>
        )}
        {expanded && report && <LookupSummary document={report.document} />}
      </div>
      {expanded && report?.findings.length ? (
        <JobAnalyzedDescription value={value} findings={report.findings} />
      ) : (
        <JobDescription value={value} />
      )}
      {expanded && !!report?.findings.length && (
        <details className="public-job-analysis__report">
          <summary>Xem toàn bộ {report.findings.length} phát hiện</summary>
          {report.findings.map((finding, index) => (
            <article className="jp-scan-finding" key={index}>
              <div className="jp-scan-finding-heading">
                <h4>Phát hiện {index + 1}</h4>
                <span className={`jp-scan-severity jp-scan-severity-${finding.severity}`}>
                  Mức độ: {scanSeverityLabels[finding.severity]}
                </span>
              </div>
              <ScanFindingEvidence finding={finding} />
            </article>
          ))}
        </details>
      )}
    </div>
  );
}
