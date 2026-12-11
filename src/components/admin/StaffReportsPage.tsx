import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  Clock3,
  Download,
  Eye,
  FileText,
  Loader2,
  RotateCw,
  ShieldAlert,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAuthUser } from "@/hooks/useAuthUser";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ApiError } from "@/services/api";
import {
  REPORT_STATUSES,
  REPORT_STATUS_LABELS,
  REPORT_TARGET_LABELS,
  REPORT_TARGET_TYPES,
  STAFF_REPORT_PAGE_SIZE,
  downloadStaffReportEvidence,
  getStaffReport,
  listStaffReports,
  splitReportComplaint,
  updateStaffReportStatus,
  type ReportDecisionStatus,
  type ReportStatus,
  type ReportTargetType,
  type StaffReportDetail,
  type StaffReportSummary,
} from "@/services/staffReports";
import { AdminPagination } from "./AdminPagination";
import { StaffStatusBadge, type StaffStatusTone } from "./StaffStatusBadge";
import "./staff-reports.css";

const TONES: Record<ReportStatus, StaffStatusTone> = {
  OPEN: "info",
  IN_REVIEW: "pending",
  RESOLVED: "verified",
  REJECTED: "rejected",
};

const DECISIONS: { status: ReportDecisionStatus; label: string; icon: typeof Clock3 }[] = [
  { status: "IN_REVIEW", label: "Đang xem xét", icon: Clock3 },
  { status: "RESOLVED", label: "Đã xử lý", icon: Check },
  { status: "REJECTED", label: "Từ chối báo cáo", icon: X },
];

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function excerpt(text: string, limit = 160) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean;
}

function errorMessage(error: unknown) {
  return error instanceof ApiError && error.message
    ? error.message
    : "Không tải được báo cáo. Vui lòng thử lại.";
}

export function StaffReportsPage() {
  const user = useAuthUser();
  return (
    <AdminShell title="Báo cáo vi phạm" role="admin">
      {user ? <ReportInbox /> : <p role="status">Đang tải báo cáo…</p>}
    </AdminShell>
  );
}

function ReportInbox() {
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<ReportStatus | "ALL">("ALL");
  const [targetType, setTargetType] = useState<ReportTargetType | "ALL">("ALL");
  const [selected, setSelected] = useState<StaffReportSummary | null>(null);

  const list = useQuery({
    queryKey: ["staff-reports", status, targetType, page],
    queryFn: ({ signal }) =>
      listStaffReports({ status, targetType, page, size: STAFF_REPORT_PAGE_SIZE, signal }),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const data = list.data;
  const open = (report: StaffReportSummary) => setSelected(report);
  const resetFilters = () => {
    setStatus("ALL");
    setTargetType("ALL");
    setPage(0);
  };

  return (
    <div className="staff-reports">
      <div className="admin-page-heading">
        <div>
          <h1>Báo cáo vi phạm</h1>
          <p>
            Báo cáo do ứng viên gửi được lưu trên hệ thống. Mở chi tiết để đọc nội dung, xem bằng
            chứng và cập nhật bước xử lý.
          </p>
        </div>
      </div>
      <p className="staff-reports-source" role="note">
        <strong>Dữ liệu từ hệ thống.</strong> Mọi thay đổi trạng thái đều được lưu trên máy chủ và
        ghi vào nhật ký kiểm toán.
      </p>

      <section aria-labelledby="reports-inbox-title">
        <div className="staff-reports-title">
          <h2 id="reports-inbox-title">Hộp thư báo cáo</h2>
          <span>
            {data
              ? `${data.totalElements} báo cáo · Mới nhất trước`
              : list.isError
                ? "Không tải được dữ liệu"
                : "Đang tải…"}
          </span>
        </div>

        <div className="admin-list-toolbar staff-reports-toolbar">
          <label className="admin-sample-filter">
            Trạng thái xử lý
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as ReportStatus | "ALL");
                setPage(0);
              }}
            >
              <option value="ALL">Tất cả trạng thái</option>
              {REPORT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {REPORT_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-sample-filter">
            Đối tượng bị báo cáo
            <select
              value={targetType}
              onChange={(event) => {
                setTargetType(event.target.value as ReportTargetType | "ALL");
                setPage(0);
              }}
            >
              <option value="ALL">Tất cả đối tượng</option>
              {REPORT_TARGET_TYPES.map((value) => (
                <option key={value} value={value}>
                  {REPORT_TARGET_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {list.isError ? (
          <div className="admin-list-empty" role="alert">
            <ShieldAlert size={22} aria-hidden="true" />
            <h3>Chưa tải được hộp thư báo cáo</h3>
            <p>{errorMessage(list.error)}</p>
            <button type="button" className="admin-text-link" onClick={() => void list.refetch()}>
              <RotateCw size={15} aria-hidden="true" />
              Thử lại
            </button>
          </div>
        ) : !data ? (
          <div className="staff-reports-loading" role="status">
            <Loader2 size={18} className="staff-reports-spinner" aria-hidden="true" />
            <span>Đang tải báo cáo…</span>
          </div>
        ) : data.content.length === 0 ? (
          <div className="admin-list-empty">
            <h3>Không có báo cáo phù hợp</h3>
            <p>Thay đổi bộ lọc để xem các báo cáo khác.</p>
            <button type="button" className="admin-text-link" onClick={resetFilters}>
              Xem tất cả báo cáo
            </button>
          </div>
        ) : (
          <div
            className="admin-table-scroll"
            role="region"
            aria-label="Danh sách báo cáo vi phạm"
            tabIndex={0}
          >
            <table
              className="admin-record-table staff-reports-table"
              aria-busy={list.isFetching || undefined}
            >
              <caption className="sr-only">Báo cáo vi phạm và trạng thái xử lý</caption>
              <thead>
                <tr>
                  <th scope="col">Đối tượng bị báo cáo</th>
                  <th scope="col">Nội dung phản ánh</th>
                  <th scope="col">Thời điểm gửi</th>
                  <th scope="col">Trạng thái xử lý</th>
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {data.content.map((report) => {
                  const parts = splitReportComplaint(report.complaint);
                  return (
                    <tr key={report.id} data-status={report.status}>
                      <td>
                        <strong>{report.targetLabel ?? "Đối tượng không còn khả dụng"}</strong>
                        <span className="staff-report-target-meta">
                          {REPORT_TARGET_LABELS[report.targetType]} · #{report.targetId}
                        </span>
                        {!report.targetAvailable ? (
                          <span className="staff-report-unavailable">Không còn công khai</span>
                        ) : null}
                      </td>
                      <td>
                        <span className="staff-report-reason">
                          {parts.reason ?? "Không nêu lý do"}
                        </span>
                        {parts.details ? (
                          <span className="staff-report-excerpt">{excerpt(parts.details)}</span>
                        ) : null}
                      </td>
                      <td className="staff-report-date">{formatDateTime(report.createdAt)}</td>
                      <td>
                        <StaffStatusBadge tone={TONES[report.status]} icon>
                          {REPORT_STATUS_LABELS[report.status]}
                        </StaffStatusBadge>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-text-link"
                          onClick={() => open(report)}
                        >
                          <Eye size={15} aria-hidden="true" />
                          Xem chi tiết
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {data ? (
          <AdminPagination
            totalItems={data.totalElements}
            page={data.pageNumber}
            pageSize={data.pageSize}
            onPageChange={setPage}
            itemLabel="báo cáo"
          />
        ) : null}
      </section>

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(next) => {
          if (!next) setSelected(null);
        }}
      >
        {selected ? (
          <ReportDetailDialog
            summary={selected}
            onClose={() => setSelected(null)}
            onChanged={() => {
              void client.invalidateQueries({ queryKey: ["staff-reports"] });
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function ReportDetailDialog({
  summary,
  onClose,
  onChanged,
}: {
  summary: StaffReportSummary;
  onClose: () => void;
  onChanged: () => void;
}) {
  const client = useQueryClient();
  const [outcome, setOutcome] = useState("");
  const [notice, setNotice] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState("");

  const detailQuery = useQuery({
    queryKey: ["staff-report", summary.id],
    queryFn: ({ signal }) => getStaffReport(summary.id, signal),
    retry: false,
    staleTime: 0,
  });

  const detail: StaffReportDetail | undefined = detailQuery.data;
  const report = detail ?? summary;
  const parts = splitReportComplaint(report.complaint);
  const final = report.status === "RESOLVED" || report.status === "REJECTED";
  const decisions = DECISIONS.filter((decision) => {
    if (report.status === "OPEN") return true;
    if (report.status === "IN_REVIEW") return decision.status !== "IN_REVIEW";
    return false;
  });

  const decide = useMutation({
    mutationFn: (status: ReportDecisionStatus) =>
      updateStaffReportStatus(summary.id, {
        status,
        processingOutcome: status === "IN_REVIEW" ? undefined : outcome.trim() || undefined,
      }),
    onSuccess: (updated) => {
      client.setQueryData(["staff-report", summary.id], updated);
      setOutcome("");
      setDecisionError("");
      setNotice(`Đã cập nhật báo cáo: ${REPORT_STATUS_LABELS[updated.status].toLowerCase()}.`);
      onChanged();
    },
    onError: (error) => {
      setNotice("");
      setDecisionError(errorMessage(error));
    },
  });

  const download = async (evidenceId: string, filename: string) => {
    setDownloading(evidenceId);
    setDownloadError("");
    try {
      const blob = await downloadStaffReportEvidence(summary.id, evidenceId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setDownloadError(errorMessage(error));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <DialogContent className="staff-report-dialog" aria-describedby="staff-report-description">
      <div className="staff-report-dialog-heading">
        <DialogTitle>{report.targetLabel ?? "Đối tượng không còn khả dụng"}</DialogTitle>
        <DialogDescription id="staff-report-description">
          {REPORT_TARGET_LABELS[report.targetType]} · #{report.targetId} ·{" "}
          {formatDateTime(report.createdAt)}
        </DialogDescription>
      </div>

      {detailQuery.isError ? (
        <div className="admin-list-empty" role="alert">
          <ShieldAlert size={22} aria-hidden="true" />
          <h3>Chưa tải được chi tiết báo cáo</h3>
          <p>{errorMessage(detailQuery.error)}</p>
          <button
            type="button"
            className="admin-text-link"
            onClick={() => void detailQuery.refetch()}
          >
            <RotateCw size={15} aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : !detail ? (
        <div className="staff-reports-loading" role="status">
          <Loader2 size={18} className="staff-reports-spinner" aria-hidden="true" />
          <span>Đang tải chi tiết báo cáo…</span>
        </div>
      ) : (
        <div className="staff-report-detail-grid">
          <section aria-labelledby="report-content-title">
            <h2 id="report-content-title">Nội dung phản ánh</h2>
            <p className="staff-report-concern">{parts.reason ?? "Không nêu lý do cụ thể"}</p>
            <p className="staff-report-details">
              {parts.details || "Ứng viên không để lại nội dung bổ sung."}
            </p>

            <h2 className="staff-report-subheading">Bằng chứng</h2>
            {detail.evidence.length ? (
              <ul className="staff-report-evidence">
                {detail.evidence.map((file) => (
                  <li key={file.id}>
                    <FileText size={16} aria-hidden="true" />
                    <span className="staff-report-evidence-name">{file.filename}</span>
                    <span className="staff-report-evidence-size">
                      {formatBytes(file.sizeBytes)}
                    </span>
                    {file.available ? (
                      <button
                        type="button"
                        className="admin-text-link"
                        disabled={downloading === file.id}
                        onClick={() => void download(file.id, file.filename)}
                      >
                        {downloading === file.id ? (
                          <Loader2 size={14} className="staff-reports-spinner" aria-hidden="true" />
                        ) : (
                          <Download size={14} aria-hidden="true" />
                        )}
                        Tải tệp
                      </button>
                    ) : (
                      <span className="staff-report-evidence-missing">Không còn khả dụng</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="staff-report-muted">Không có tệp đính kèm.</p>
            )}
            {downloadError ? (
              <p className="staff-report-error" role="alert">
                {downloadError}
              </p>
            ) : null}

            <dl className="staff-report-reporter">
              <div>
                <dt>Người gửi</dt>
                <dd>{detail.reporter?.displayName ?? "Tài khoản người dùng"}</dd>
              </div>
              <div>
                <dt>Đối tượng</dt>
                <dd>
                  {REPORT_TARGET_LABELS[report.targetType]} · #{report.targetId}
                  {report.targetAvailable ? "" : " · Không còn công khai"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="staff-report-processing" aria-labelledby="report-processing-title">
            <h2 id="report-processing-title">Theo dõi xử lý</h2>
            <StaffStatusBadge tone={TONES[report.status]} icon>
              {REPORT_STATUS_LABELS[report.status]}
            </StaffStatusBadge>

            {final ? (
              <div className="staff-report-outcome">
                <span>Kết quả xử lý</span>
                <p>{detail.processingOutcome || "Không ghi chú thêm."}</p>
              </div>
            ) : (
              <>
                <label className="staff-report-outcome-field">
                  <span>Kết quả xử lý (không bắt buộc)</span>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={outcome}
                    disabled={decide.isPending}
                    placeholder="Ví dụ: đã liên hệ công ty và yêu cầu chỉnh sửa tin."
                    onChange={(event) => {
                      setOutcome(event.target.value);
                      setDecisionError("");
                    }}
                  />
                </label>
                <div className="staff-report-status-actions">
                  {decisions.map((decision) => (
                    <button
                      key={decision.status}
                      type="button"
                      className={
                        decision.status === "IN_REVIEW"
                          ? "admin-secondary-action"
                          : decision.status === "RESOLVED"
                            ? "admin-primary-action"
                            : "admin-secondary-action"
                      }
                      disabled={decide.isPending}
                      onClick={() => decide.mutate(decision.status)}
                    >
                      {decide.isPending && decide.variables === decision.status ? (
                        <Loader2 size={16} className="staff-reports-spinner" aria-hidden="true" />
                      ) : (
                        <decision.icon size={16} aria-hidden="true" />
                      )}
                      {decision.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            <p className="staff-report-processing-note">
              Mỗi thay đổi được lưu trên máy chủ và ghi vào nhật ký kiểm toán cùng tài khoản Staff
              thực hiện.
            </p>
          </section>
        </div>
      )}

      {notice ? (
        <p className="staff-report-notice" role="status">
          {notice}
        </p>
      ) : null}
      {decisionError ? (
        <p className="staff-report-error" role="alert">
          {decisionError}
        </p>
      ) : null}

      <div className="staff-report-dialog-footer">
        <span className="staff-report-record">Mã báo cáo #{summary.id}</span>
        <button type="button" className="admin-secondary-action" onClick={onClose}>
          Đóng chi tiết
        </button>
      </div>
    </DialogContent>
  );
}
