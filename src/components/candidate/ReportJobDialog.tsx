import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Flag, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/services/api";
import { submitJobReport } from "@/services/reports";

const REASONS = [
  "Lừa đảo hoặc thu phí ứng viên",
  "Thông tin sai sự thật",
  "Ngôn ngữ không phù hợp",
  "Khác",
] as const;

const MAX_DETAILS = 500;

export function ReportJobDialog({
  jobId,
  jobTitle,
  signedIn,
  nextHref,
}: {
  jobId: number | string;
  jobTitle: string;
  signedIn: boolean;
  nextHref: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const reset = () => {
    setReason("");
    setDetails("");
    setError("");
    setDone(false);
  };

  const changeOpen = (next: boolean) => {
    if (next) reset();
    setOpen(next);
  };

  if (!signedIn) {
    return (
      <p className="career-report-link">
        <Flag size={15} aria-hidden="true" />
        <Link to="/login" search={{ role: "candidate", next: nextHref }}>
          Đăng nhập để báo cáo tin tuyển dụng
        </Link>
      </p>
    );
  }

  const submit = async () => {
    if (!reason) {
      setError("Vui lòng chọn lý do báo cáo.");
      return;
    }
    if (details.length > MAX_DETAILS) {
      setError(`Chi tiết báo cáo tối đa ${MAX_DETAILS} ký tự.`);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await submitJobReport({ jobId, reason, details });
      setDone(true);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : "Không gửi được báo cáo. Vui lòng thử lại sau.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <p className="career-report-link">
        <Flag size={15} aria-hidden="true" />
        <button type="button" onClick={() => changeOpen(true)}>
          Báo cáo tin tuyển dụng
        </button>
      </p>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Báo cáo tin tuyển dụng</DialogTitle>
            <DialogDescription>
              {jobTitle} — báo cáo của bạn được gửi tới đội ngũ kiểm duyệt của GuardianWork.
            </DialogDescription>
          </DialogHeader>

          {done ? (
            <div className="space-y-4">
              <p role="status" className="rounded-lg bg-paper-2 p-4 text-sm text-ink">
                Đã gửi báo cáo. Cảm ơn bạn đã giúp GuardianWork giữ tin tuyển dụng đáng tin cậy.
              </p>
              <button
                type="button"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 text-sm font-bold text-accent-ink transition-colors hover:bg-accent-hover"
                onClick={() => setOpen(false)}
              >
                Đóng
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold text-ink">Lý do báo cáo</legend>
                {REASONS.map((option) => (
                  <label
                    key={option}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-rule bg-paper px-3 text-sm text-ink"
                  >
                    <input
                      type="radio"
                      name={`report-reason-${jobId}`}
                      value={option}
                      checked={reason === option}
                      onChange={() => {
                        setReason(option);
                        setError("");
                      }}
                    />
                    {option}
                  </label>
                ))}
              </fieldset>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-ink">Chi tiết (không bắt buộc)</span>
                <textarea
                  value={details}
                  maxLength={MAX_DETAILS}
                  onChange={(event) => {
                    setDetails(event.target.value);
                    setError("");
                  }}
                  rows={4}
                  className="min-h-28 w-full rounded-lg border border-rule bg-paper px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-accent/25"
                  placeholder="Mô tả dấu hiệu vi phạm, ví dụ: yêu cầu đặt cọc hoặc thông tin liên hệ không đúng."
                />
                <span className="block text-right text-xs text-ink-3">
                  {details.length}/{MAX_DETAILS}
                </span>
              </label>

              {error && (
                <p role="alert" className="text-sm font-medium text-[color:var(--error)]">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-rule px-4 text-sm font-semibold text-ink-2"
                  onClick={() => setOpen(false)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-bold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-paper-3 disabled:text-ink-3"
                  onClick={() => void submit()}
                >
                  {submitting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                  Gửi báo cáo
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
