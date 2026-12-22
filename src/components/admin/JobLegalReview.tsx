import { useEffect, useState } from "react";
import { useJobScan } from "@/hooks/useJobScan";
import { scanProcessing, type ScanView } from "@/services/jobScans";
import { ScanResult } from "@/components/recruiter/JobScanPanel";
import type { StaffJobReview } from "@/services/staffJobs";
import { LABOR_CODE_URL, reviewJobContent } from "@/lib/job-legal-review";
import { StaffStatusBadge } from "./StaffStatusBadge";
import { RotateCw } from "lucide-react";

export function JobLegalReview({
  review,
  onScan,
  onConflict,
}: {
  onConflict: () => Promise<unknown>;
  review: StaffJobReview;
  onScan?: (scan: ScanView | null) => void;
}) {
  return (
    <section className="staff-job-legal-review" aria-labelledby="job-legal-review-title">
      <RevisionScan
        key={`${review.id}:${review.revisionVersion}`}
        jobId={review.jobId}
        onConflict={onConflict}
        revisionId={review.id}
        revisionVersion={review.revisionVersion}
        onScan={onScan}
      />
    </section>
  );
}

export function PreliminaryJobReview({
  findings,
}: {
  findings: ReturnType<typeof reviewJobContent>;
}) {
  return (
    <details className="staff-preliminary-review" id="staff-preliminary-review">
      <summary>
        Kiểm tra sơ bộ nội dung{" "}
        <StaffStatusBadge tone={findings.length ? "pending" : "info"}>
          {findings.length
            ? `${findings.length} nhóm nội dung cần đối chiếu`
            : "Chưa khớp quy tắc kiểm tra"}
        </StaffStatusBadge>
      </summary>
      {findings.length ? (
        <ol className="staff-job-legal-findings">
          {findings.map((finding) => (
            <li key={finding.label}>
              <h4>{finding.label}</h4>
              <blockquote>{finding.excerpt}</blockquote>
              <a
                className="staff-legal-reference"
                href={LABOR_CODE_URL}
                target="_blank"
                rel="noreferrer"
              >
                {finding.legalReference} (mở tab mới)
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p>
          Không tìm thấy từ khóa thuộc các nhóm kiểm tra hiện có. Kết quả này không xác nhận tin phù
          hợp pháp luật.
        </p>
      )}
      <details className="staff-legal-method">
        <summary>Cách kiểm tra và giới hạn</summary>
        <p>
          Kiểm tra sơ bộ dùng quy tắc từ khóa trên nội dung của bản tin này, không phải kết quả AI.
        </p>
        <p>
          Đọc toàn bộ nội dung, ngữ cảnh và căn cứ pháp luật trước khi phê duyệt hoặc từ chối. Quy
          tắc có thể bỏ sót nội dung hoặc khớp cả câu phủ định.
        </p>
      </details>
    </details>
  );
}

function RevisionScan({
  jobId,
  revisionId,
  revisionVersion,
  onScan,
  onConflict,
}: {
  jobId: number;
  revisionId: number;
  revisionVersion: number;
  onScan?: (scan: ScanView | null) => void;
  onConflict: () => Promise<unknown>;
}) {
  const { scan, error, requesting, start, rerun } = useJobScan(
    jobId,
    revisionId,
    revisionVersion,
    onConflict,
  );
  const busy = requesting || scanProcessing(scan);
  const [opened, setOpened] = useState<ScanView | null>(null);
  const completed = scan?.status === "COMPLETED";
  const expanded = completed && opened === scan;
  useEffect(() => {
    onScan?.(expanded ? scan : null);
  }, [scan, expanded, onScan]);
  return (
    <div className="jp-page staff-known-scan">
      <div className="jp-scan-heading">
        <h4 id="job-legal-review-title" tabIndex={-1}>
          Mô tả công việc
        </h4>
        <div className="jp-scan-actions">
          {completed && (
            <button
              type="button"
              className="jp-button jp-scan-toggle"
              aria-expanded={expanded}
              onClick={() => setOpened(expanded ? null : scan)}
            >
              {expanded ? "Ẩn kết quả" : "Xem kết quả"}
            </button>
          )}
          <button
            type="button"
            className="jp-button staff-scan-refresh"
            onClick={completed ? rerun : start}
            disabled={busy}
          >
            <RotateCw size={14} aria-hidden="true" />
            {busy
              ? "Đang phân tích…"
              : completed
                ? "Phân tích lại"
                : scan || error
                  ? "Kiểm tra trạng thái phân tích"
                  : "Phân tích JD"}
          </button>
        </div>
      </div>
      {error && (
        <p className="jp-feedback jp-error" role="alert">
          Phân tích thất bại
        </p>
      )}
      {busy && !scan && (
        <p className="staff-scan-loading" role="status">
          Đang tải phân tích…
        </p>
      )}
      {scan && (!completed || expanded) && <ScanResult scan={scan} />}
    </div>
  );
}
