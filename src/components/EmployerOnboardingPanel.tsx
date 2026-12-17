import { RecruiterSetupProgress } from "@/components/recruiter/RecruiterSetupProgress";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Building2, RefreshCw, ShieldCheck } from "lucide-react";
import { useEmployerOnboarding } from "@/hooks/useEmployerOnboarding";
import { useAuthUser } from "@/hooks/useAuthUser";

const copy = {
  COMPANY_ACTION_REQUIRED: [
    "Kết nối với công ty của bạn",
    "Tạo hồ sơ công ty hoặc nhận lời mời từ công ty của bạn.",
  ],
  PENDING: ["Hồ sơ công ty đang chờ duyệt", "Bạn không cần gửi lại hồ sơ."],
  REJECTED: ["Hồ sơ công ty cần bổ sung", "Chủ sở hữu có thể xem lý do, sửa hồ sơ và gửi lại."],
  VERIFIED: [
    "Công ty đã được xác minh",
    "Quyền tuyển dụng tùy thuộc vào vai trò của bạn trong công ty.",
  ],
};

export function EmployerOnboardingPanel() {
  const context = useEmployerOnboarding();
  const user = useAuthUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  if (!context) return null;
  const { stage } = context.onboarding;
  const suspended = context.onboarding.companySuspended;
  const [title, description] = suspended
    ? [
        "Công ty đã bị tạm ngưng hoạt động",
        "Công ty tạm thời không thể tuyển dụng. Chủ sở hữu có thể xem hồ sơ và liên hệ hỗ trợ.",
      ]
    : copy[stage];

  async function refresh() {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await context?.refresh();
      setNotice("Đã cập nhật trạng thái công ty.");
    } catch {
      setError("Không thể tải trạng thái công ty. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="onboarding-title"
      aria-busy={busy}
      className="recruiter-setup mx-auto max-w-4xl rounded-xl border border-warm-border bg-paper-white p-5 sm:p-8"
    >
      <div className="mb-6 flex items-center gap-3 text-primary">
        {stage === "COMPANY_ACTION_REQUIRED" ? (
          <Building2 size={28} className="shrink-0" aria-hidden="true" />
        ) : (
          <ShieldCheck size={28} className="shrink-0" aria-hidden="true" />
        )}
        <span className="break-all text-sm font-medium text-charcoal-83">{user?.email}</span>
      </div>
      <h1 id="onboarding-title" className="text-2xl font-bold tracking-tight">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-7 text-charcoal-83">{description}</p>
      {!suspended && <RecruiterSetupProgress stage={stage} />}
      {stage === "PENDING" && !suspended && (
        <div className="text-sm leading-6 text-charcoal-83">
          <h2 className="font-semibold text-charcoal-text">Trong lúc chờ xét duyệt</h2>
          <p className="mt-2">Bạn có thể soạn trước mô tả công việc, yêu cầu và quyền lợi.</p>
        </div>
      )}
      {notice && (
        <p role="status" className="mt-4 text-sm text-charcoal-83">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-sm leading-6 text-red-800">
          {error}
        </p>
      )}
      <div className="recruiter-setup-actions mt-6 flex flex-wrap items-center gap-3">
        {suspended && (
          <Link
            to="/rec/verification"
            className="recruiter-primary inline-flex min-h-11 items-center gap-2"
          >
            Xem hồ sơ công ty
          </Link>
        )}
        {!suspended && (stage === "COMPANY_ACTION_REQUIRED" || stage === "REJECTED") && (
          <Link
            to="/rec/verification"
            className="recruiter-primary inline-flex min-h-11 items-center gap-2"
          >
            <Building2 size={17} aria-hidden="true" />
            {stage === "REJECTED" ? "Xem và bổ sung hồ sơ" : "Thiết lập hồ sơ công ty"}
          </Link>
        )}
        {stage === "PENDING" && !suspended && (
          <Link
            to="/rec/verification"
            className="recruiter-primary inline-flex min-h-11 items-center gap-2"
          >
            Xem hồ sơ đã gửi
          </Link>
        )}
        {stage === "VERIFIED" && !suspended && (
          <Link
            to="/rec/jobs"
            search={{ create: true }}
            className="recruiter-primary inline-flex min-h-11 items-center gap-2"
          >
            Đăng tin tuyển dụng
          </Link>
        )}
        {stage === "COMPANY_ACTION_REQUIRED" && (
          <Link
            to="/rec/members"
            className="inline-flex min-h-11 items-center rounded-lg border border-warm-border px-4 text-sm font-semibold text-primary"
          >
            Xem lời mời công ty
          </Link>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void refresh()}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-primary disabled:opacity-60"
        >
          <RefreshCw size={16} aria-hidden="true" />
          {busy ? "Đang tải…" : "Tải lại trạng thái"}
        </button>
      </div>
    </section>
  );
}
