import { LookupDate } from "@/components/LookupDate";
import {
  HistoricalReferences,
  LookupSummary,
  CitationTimeline,
  CitationTitle,
} from "@/components/LegalCitation";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { FileSearch } from "lucide-react";
import { useJobScan } from "@/hooks/useJobScan";
import { scanProcessing, type ScanView, type ScanFinding } from "@/services/jobScans";
import type { Job, JobRevision } from "@/services/jobs";
import { scanOutcomeLabels, scanSeverityLabels } from "@/lib/job-content";
import "./job-scan.css";

const states = {
  QUEUED: "Đang chờ phân tích",
  RUNNING: "Đang phân tích nội dung",
  COMPLETED: "Đã hoàn tất phân tích",
  FAILED: "Không thể hoàn tất phân tích",
};

export function ScanFindingEvidence({
  finding,
  showExcerpt = true,
  showExplanation = true,
}: {
  finding: ScanFinding;
  showExcerpt?: boolean;
  showExplanation?: boolean;
}) {
  return (
    <>
      {finding.verdict === "NEEDS_REVIEW" && <p className="jp-scan-review">Cần kiểm tra thêm</p>}
      {showExcerpt && <blockquote>{finding.spanText}</blockquote>}
      {showExplanation && <p>{finding.explanation}</p>}
      {!!finding.citations.length && <strong>Căn cứ tại thời điểm tra cứu</strong>}
      {finding.citations.map((citation, index) => (
        <details className="jp-scan-citation" key={`${citation.nodeId}:${index}`}>
          <summary>
            <CitationTitle citation={citation} />
          </summary>
          <CitationTimeline citation={citation} />
        </details>
      ))}
      <HistoricalReferences references={finding.historicalReferences} />
    </>
  );
}

// Split by code point (not UTF-16 offsets). Boundaries also support overlapping findings.
function Snapshot({ scan }: { scan: ScanView }) {
  const characters = Array.from(scan.analysisText);
  const ranges = (scan.report?.findings ?? []).filter(
    (f) =>
      Number.isInteger(f.start) &&
      Number.isInteger(f.end) &&
      f.start >= 0 &&
      f.end > f.start &&
      f.end <= characters.length,
  );
  const boundaries = [
    ...new Set([0, characters.length, ...ranges.flatMap((f) => [f.start, f.end])]),
  ].sort((a, b) => a - b);
  return (
    <div className="jp-scan-snapshot">
      {boundaries.slice(0, -1).map((start, index) => {
        const text = characters.slice(start, boundaries[index + 1]).join("");
        return ranges.some((f) => f.start <= start && f.end > start) ? (
          <mark key={start}>{text}</mark>
        ) : (
          <span key={start}>{text}</span>
        );
      })}
    </div>
  );
}

export function ScanResult({
  scan,
  outdated = false,
  audience = "recruiter",
}: {
  scan: ScanView;
  outdated?: boolean;
  audience?: "recruiter" | "staff";
}) {
  const report = scan.status === "COMPLETED" ? scan.report : null;
  return (
    <div className="jp-scan-result">
      {scan.mode === "stub" && (
        <p className="jp-feedback jp-warning">
          <strong>Chế độ thử nghiệm — chưa thực hiện phân tích AI</strong>
        </p>
      )}
      {(scan.outdated || outdated) && (
        <p className="jp-feedback jp-warning">
          Kết quả thuộc phiên bản nội dung hoặc dữ liệu phân tích trước đó
        </p>
      )}
      <div role="status" className="jp-scan-status">
        <strong>{report ? scanOutcomeLabels[report.outcome] : states[scan.status]}</strong>
        {report && <span>{report.findings.length} phát hiện</span>}
      </div>
      {scanProcessing(scan) && (
        <p>
          {audience === "staff"
            ? "Kết quả sẽ tự cập nhật. Bạn có thể tiếp tục đọc nội dung trong khi chờ."
            : "Bạn có thể tiếp tục chỉnh sửa hoặc gửi duyệt trong khi chờ kết quả."}
        </p>
      )}
      {scan.status === "FAILED" && (
        <p>
          {audience === "staff"
            ? "Chưa thể phân tích nội dung này. Yêu cầu lại cùng phiên bản sẽ trả về trạng thái thất bại này. Đối chiếu nội dung và căn cứ trước khi xét duyệt."
            : "Chưa thể phân tích nội dung này. Bạn vẫn có thể lưu và gửi duyệt bình thường. Yêu cầu lại cùng phiên bản sẽ trả về kết quả này."}
        </p>
      )}
      {report && (
        <>
          <LookupSummary day={scan.asOfDate} document={report.document} />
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
          {audience === "staff" && report.warnings.length > 0 && (
            <div className="jp-scan-warnings">
              <h4>Lưu ý của báo cáo</h4>
              <ul>
                {report.warnings.map((warning, i) => (
                  <li key={i}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {audience === "staff" && scan.status === "COMPLETED" && (
        <details className="jp-scan-disclosure">
          <summary>Xem bản nội dung đã phân tích</summary>
          <p>
            Đánh dấu chỉ áp dụng cho bản lưu bên dưới, bao gồm nhãn trường và nội dung đã gửi phân
            tích.
          </p>
          <Snapshot scan={scan} />
        </details>
      )}
    </div>
  );
}

export function JobScanPanel({
  job,
  revision,
  busy,
  editable,
  localEdits,
  editSequence,
  recover,
  onResult,
  compact = false,
  editorMode = false,
  editorTarget,
  actionTarget,
  autoReady = false,
  saveForScan,
}: {
  job: Job | null;
  revision?: JobRevision | null;
  busy: boolean;
  editable: boolean;
  localEdits: boolean;
  editSequence: number;
  recover: (jobId: number, signal: AbortSignal) => Promise<unknown>;
  onResult?: (
    scan: ScanView | null,
    outdated: boolean,
    viewedVersion?: number,
    historical?: boolean,
  ) => void;
  compact?: boolean;
  editorMode?: boolean;
  actionTarget?: HTMLElement | null;
  editorTarget?: HTMLElement | null;
  autoReady?: boolean;
  saveForScan?: (onSaved: (revision: JobRevision) => void) => Promise<void>;
}) {
  const viewedRevision = revision ?? job?.workingRevision;
  const revisionId = viewedRevision?.id;
  const revisionVersion = viewedRevision?.version;
  const { asOfDate, setAsOfDate, scan, error, requesting, analyzedSequence, start, rerun } =
    useJobScan(job?.id, revisionId, revisionVersion, recover, editSequence);
  const [pendingScan, setPendingScan] = useState<JobRevision | null>(null);
  useEffect(() => {
    if (!pendingScan) return;
    setPendingScan(null);
    if (pendingScan.id === revisionId && pendingScan.version === revisionVersion) rerun();
  }, [pendingScan, revisionId, revisionVersion, rerun]);
  const resultRevisionVersion = scan ? revisionVersion : undefined;
  const processing = scanProcessing(scan);
  const outdated =
    editSequence !== analyzedSequence ||
    localEdits ||
    Boolean(scan?.outdated) ||
    resultRevisionVersion !== revisionVersion;
  useEffect(() => {
    onResult?.(scan, outdated, resultRevisionVersion, !!asOfDate);
  }, [scan, outdated, onResult, resultRevisionVersion, asOfDate]);
  const reportId = useId();
  const [expandedScan, setExpandedScan] = useState<ScanView | null>(null);
  const completed = scan?.status === "COMPLETED";
  const expanded = completed && expandedScan === scan;
  const toggle = completed && (
    <button
      type="button"
      className="jp-button jp-scan-toggle"
      aria-expanded={expanded}
      aria-controls={reportId}
      onClick={() => setExpandedScan(expanded ? null : scan)}
    >
      {expanded ? "Ẩn kết quả" : "Xem kết quả"}
    </button>
  );
  const actions = (
    <div className="jp-scan-actions">
      <LookupDate value={asOfDate} onChange={setAsOfDate} disabled={busy} />
      {!editorMode && toggle}
      {(editorMode ? editable : viewedRevision) && (
        <button
          type="button"
          className="jp-button"
          disabled={
            busy ||
            (!saveForScan && (requesting || processing || localEdits || !revisionId)) ||
            (editorMode && !autoReady)
          }
          onClick={saveForScan ? () => void saveForScan(setPendingScan) : completed ? rerun : start}
        >
          {!saveForScan && (requesting || processing)
            ? "Đang phân tích…"
            : completed
              ? "Phân tích lại"
              : !saveForScan && (error || (scan && !localEdits))
                ? editorMode
                  ? "Kiểm tra trạng thái"
                  : "Kiểm tra trạng thái phân tích"
                : "Kiểm tra nội dung với AI"}
        </button>
      )}
    </div>
  );
  const reportDetails = completed && (
    <div id={reportId} hidden={!expanded}>
      {expanded && <ScanResult scan={scan} outdated={outdated} />}
    </div>
  );
  if (editorMode) {
    if (!editorTarget || !actionTarget) return null;
    const showReport = completed && !localEdits && autoReady;
    function editorMessage() {
      if (!autoReady) return "Nhập mô tả công việc để AI kiểm tra.";
      if (saveForScan)
        return "Khi kiểm tra, hệ thống sẽ tự lưu bản nháp và phân tích nội dung mới nhất.";
      if (localEdits) return "Lưu thay đổi trước khi phân tích phiên bản này.";
      if (!revisionId) return "Lưu bản nháp trước khi phân tích.";
      if (error) return error;
      if (requesting) return "Đang tải phân tích…";
      if (!scan) return "Phân tích phiên bản đã lưu khi bạn sẵn sàng.";
      if (completed && asOfDate) return "Kết quả tra cứu quá khứ · Chỉ dùng để tham khảo";
      if (outdated) return "Kết quả thuộc phiên bản trước. Hãy phân tích lại.";
      if (processing) return states[scan.status] + "…";
      if (scan.status === "FAILED")
        return "Không thể hoàn tất phân tích. Bạn vẫn có thể lưu và gửi duyệt. Cùng phiên bản sẽ trả về kết quả này.";
      if (scan.mode === "stub") return "Chế độ thử nghiệm — chưa thực hiện phân tích AI";
      if (!scan.report) return states[scan.status];
      return (
        scanOutcomeLabels[scan.report.outcome] + " · " + scan.report.findings.length + " phát hiện"
      );
    }
    return (
      <>
        {createPortal(actions, actionTarget)}
        {createPortal(
          <div className={showReport ? "jp-scan-full-report" : undefined}>
            <div className="jp-editor-analysis-status">
              <span role={error && !localEdits && autoReady ? "alert" : "status"}>
                {editorMessage()}
              </span>
              {showReport && toggle}
            </div>
            {showReport && reportDetails}
          </div>,
          editorTarget,
        )}
      </>
    );
  }
  return (
    <section
      className={`jp-scan${compact ? " jp-scan--compact" : ""}`}
      aria-labelledby={compact ? undefined : "job-scan-heading"}
      aria-label={compact ? "Phân tích nội dung JD" : undefined}
    >
      <div className="jp-scan-heading">
        {!compact && (
          <div>
            <h3 id="job-scan-heading">
              <FileSearch size={20} aria-hidden="true" />
              Phân tích JD bằng AI
            </h3>
          </div>
        )}
        {actions}
      </div>
      {!compact && (
        <p className="jp-scan-revision">
          {viewedRevision
            ? `Bản v${viewedRevision.revisionNumber} · Nội dung đang xem`
            : "Bản nháp chưa lưu"}
        </p>
      )}
      {!compact && editable && !scan && !error && (
        <p className="jp-scan-hint">
          Lưu thay đổi trước khi phân tích. Kết quả chỉ áp dụng cho phiên bản đã lưu.
        </p>
      )}
      {error && (
        <p className="jp-feedback jp-error" role="alert">
          {error}
        </p>
      )}
      {completed ? (
        <div className="jp-scan-full-report">
          <p className="jp-scan-note">
            {scan.mode === "stub" && "Stub: chưa phân tích AI · "}
            {!asOfDate && outdated && "Kết quả cần cập nhật · "}
            {asOfDate
              ? "Kết quả tra cứu quá khứ không thay thế phân tích hiện tại khi gửi duyệt tin."
              : "Nếu nội dung không đổi, hệ thống có thể trả lại kết quả đã lưu."}
          </p>
          {reportDetails}
        </div>
      ) : (
        scan && <ScanResult scan={scan} outdated={outdated} />
      )}
    </section>
  );
}
