import {
  HistoricalReferences,
  LookupSummary,
  CitationTimeline,
  CitationTitle,
} from "@/components/LegalCitation";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { useJobScan } from "@/hooks/useJobScan";
import { scanProcessing, type ScanView, type ScanFinding } from "@/services/jobScans";
import type { Job, JobRevision } from "@/services/jobs";
import { scanOutcomeLabels, scanSeverityLabels } from "@/lib/job-content";
import "./job-scan.css";

const states = {
  QUEUED: "Đang chờ phân tích",
  RUNNING: "Đang phân tích nội dung",
  COMPLETED: "Đã hoàn tất phân tích",
  FAILED: "Phân tích thất bại",
};

export function ScanFindingEvidence({ finding }: { finding: ScanFinding }) {
  return (
    <>
      {finding.verdict === "NEEDS_REVIEW" && <p className="jp-scan-review">Cần kiểm tra thêm</p>}
      <p>{finding.explanation}</p>
      {!!finding.citations.length && <strong>Căn cứ tại thời điểm tra cứu</strong>}
      {finding.citations.map((citation, index) => (
        <details className="jp-scan-citation" key={`${citation.nodeId}:${index}`}>
          <summary>
            <CitationTitle citation={citation} />
          </summary>
          <CitationTimeline citation={citation} showLookupDate={false} />
        </details>
      ))}
      <HistoricalReferences references={finding.historicalReferences} />
    </>
  );
}

export function ScanResult({ scan, outdated = false }: { scan: ScanView; outdated?: boolean }) {
  if (scan.status !== "COMPLETED")
    return (
      <p role="status" className="jp-scan-status">
        {states[scan.status]}
      </p>
    );
  const report = scan.report;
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
      {report && (
        <>
          <LookupSummary document={report.document} />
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
        </>
      )}
    </div>
  );
}

export type JobScanState = {
  scan: ScanView | null;
  outdated: boolean;
  viewedVersion?: number;
  expanded: boolean;
  failed: boolean;
};

export function JobScanPanel({
  job,
  revision,
  busy,
  editable,
  localEdits,
  editSequence,
  recover,
  onResult,
  editorMode = false,
  statusInHeading = false,
  resultTarget,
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
  onResult?: (state: JobScanState) => void;
  editorMode?: boolean;
  statusInHeading?: boolean;
  actionTarget?: HTMLElement | null;
  resultTarget?: HTMLElement | null;
  autoReady?: boolean;
  saveForScan?: (onSaved: (revision: JobRevision) => void) => Promise<void>;
}) {
  const viewedRevision = revision ?? job?.workingRevision;
  const revisionId = viewedRevision?.id;
  const revisionVersion = viewedRevision?.version;
  const { scan, error, requesting, analyzedSequence, start, rerun } = useJobScan(
    job?.id,
    revisionId,
    revisionVersion,
    recover,
    editSequence,
  );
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
  const reportId = useId();
  const [expandedScan, setExpandedScan] = useState<ScanView | null>(null);
  const completed = scan?.status === "COMPLETED";
  const failed = !!error || scan?.status === "FAILED";
  const expanded = completed && expandedScan === scan;
  useEffect(() => {
    onResult?.({
      scan,
      outdated,
      viewedVersion: resultRevisionVersion,
      expanded,
      failed,
    });
  }, [scan, outdated, onResult, resultRevisionVersion, expanded, failed]);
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
      {(!editorMode || (!localEdits && autoReady)) && toggle}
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
  if (!resultTarget || !actionTarget) return null;
  if (editorMode) {
    const showReport = completed && !localEdits && autoReady;
    function editorMessage() {
      if (!autoReady) return "Nhập mô tả công việc để AI kiểm tra.";
      if (saveForScan)
        return "Khi kiểm tra, hệ thống sẽ tự lưu bản nháp và phân tích nội dung mới nhất.";
      if (localEdits) return "Lưu thay đổi trước khi phân tích phiên bản này.";
      if (!revisionId) return "Lưu bản nháp trước khi phân tích.";
      if (failed) return states.FAILED;
      if (requesting) return "Đang tải phân tích…";
      if (!scan) return "Phân tích phiên bản đã lưu khi bạn sẵn sàng.";
      if (outdated) return "Kết quả thuộc phiên bản trước. Hãy phân tích lại.";
      if (processing) return states[scan.status] + "…";
      if (scan.mode === "stub") return "Chế độ thử nghiệm — chưa thực hiện phân tích AI";
      if (!scan.report) return states[scan.status];
      if (!expanded) return "Đã phân tích.";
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
            </div>
            {showReport && reportDetails}
          </div>,
          resultTarget,
        )}
      </>
    );
  }
  return (
    <>
      {createPortal(actions, actionTarget)}
      {createPortal(
        <>
          {!statusInHeading && error && <p role="alert">{states.FAILED}</p>}
          {completed ? reportDetails : !statusInHeading && scan && <ScanResult scan={scan} />}
        </>,
        resultTarget,
      )}
    </>
  );
}
