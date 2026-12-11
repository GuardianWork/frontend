import { useQuery } from "@tanstack/react-query";
import { useAuthUser } from "@/hooks/useAuthUser";
import {
  JobIcon,
  LegalReferenceIcon,
  CandidateProfileIcon,
  ArrowRightIcon,
} from "@/components/icons";
import { listCandidateCvs } from "@/services/candidateCv";
import { listApplicationPage } from "@/services/candidateApplications";
import { getSavedJobCount } from "@/services/savedJobs";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AdminShell, Icon } from "@/components/AdminShell";

export const Route = createFileRoute("/can/")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Candidate Portal — GuardianWork" },
      {
        name: "description",
        content: "Không gian ứng viên để quản lý hồ sơ, CV và tham khảo thông tin lao động.",
      },
    ],
  }),
  component: CandidateIndexPage,
});

function CandidateIndexPage() {
  const user = useAuthUser();
  const enabled = Boolean(user);
  const cvsQuery = useQuery({
    queryKey: ["candidate-cvs"],
    queryFn: () => listCandidateCvs(),
    enabled,
    retry: false,
    staleTime: 30_000,
  });
  const appliedQuery = useQuery({
    queryKey: ["candidate-application-total"],
    queryFn: ({ signal }) => listApplicationPage({ size: 1, signal }),
    enabled,
    retry: false,
    staleTime: 30_000,
  });
  const savedQuery = useQuery({
    queryKey: ["candidate-saved-jobs-count"],
    queryFn: ({ signal }) => getSavedJobCount(signal),
    enabled,
    retry: false,
    staleTime: 30_000,
  });

  const stats = [
    ["CV đã tải lên", cvsQuery.data?.length],
    ["Đơn đã ứng tuyển", appliedQuery.data?.totalElements],
    ["Việc đã lưu", savedQuery.data],
  ] as const;

  return (
    <AdminShell title="Candidate Portal" role="candidate">
      {/* Header */}
      <div className="guardian-welcome mb-8">
        <div className="guardian-welcome__content">
          <div>
            <h1 className="text-3xl md:text-3xl font-bold text-charcoal-text tracking-tight mb-2">
              Không gian ứng viên
            </h1>
            <p className="text-base text-charcoal-83 max-w-2xl">
              Chuẩn bị hồ sơ, tìm vị trí phù hợp và kiểm tra thông tin trước khi ứng tuyển.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/can/jobs"
              className="px-5 py-2.5 bg-primary text-on-primary text-sm font-bold rounded-lg hover:opacity-90 transition-colors flex items-center gap-2 shadow-sm"
            >
              <JobIcon size={16} />
              <span>Tìm việc làm</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="workspace-summary" aria-label="Hồ sơ và hoạt động">
        {stats.map(([label, value]) => (
          <div className="workspace-summary__item" key={label}>
            <span>{label}</span>
            <p className="text-2xl">{value ?? "–"}</p>
          </div>
        ))}
      </div>
      <p className="workspace-inline-note">
        Số liệu được cập nhật từ tài khoản của bạn.{" "}
        <Link to="/can/applied" className="font-semibold underline underline-offset-2">
          Xem đơn ứng tuyển
        </Link>{" "}
        hoặc{" "}
        <Link to="/can/saved" className="font-semibold underline underline-offset-2">
          việc đã lưu
        </Link>
        .
      </p>
      {/* Working destinations */}
      <div className="workspace-shortcuts mb-8">
        <Link to="/can/jobs" className="group flex flex-col justify-between gap-4">
          <div>
            <div className="text-primary mb-3">
              <JobIcon size={24} />
            </div>
            <h3 className="font-bold text-lg text-charcoal-text mb-2">Tìm việc đa ngành</h3>
            <p className="text-sm text-charcoal-83 leading-relaxed mb-4">
              So sánh vị trí, mức lương, địa điểm và yêu cầu tuyển dụng.
            </p>
          </div>
          <div className="text-sm font-bold text-primary flex items-center gap-1 group-hover:underline">
            <span>Khám phá vị trí đang tuyển</span>
            <ArrowRightIcon size={16} />
          </div>
        </Link>

        <Link to="/can/copilot" className="group flex flex-col justify-between gap-4">
          <div>
            <div className="text-primary mb-3">
              <LegalReferenceIcon size={24} />
            </div>
            <h3 className="font-bold text-lg text-charcoal-text mb-2">AI Legal Copilot</h3>
            <p className="text-sm text-charcoal-83 leading-relaxed mb-4">
              Đặt câu hỏi về luật lao động và nhận câu trả lời tham khảo kèm trích dẫn nguồn.
            </p>
          </div>
          <div className="text-sm font-bold text-primary flex items-center gap-1 group-hover:underline">
            <span>Hỏi đáp cùng AI Pháp lý</span>
            <ArrowRightIcon size={16} />
          </div>
        </Link>

        <Link to="/can/profile" className="group flex flex-col justify-between gap-4">
          <div>
            <div className="text-primary mb-3">
              <CandidateProfileIcon size={24} />
            </div>
            <h3 className="font-bold text-lg text-charcoal-text mb-2">Hồ Sơ Năng Lực Của Bạn</h3>
            <p className="text-sm text-charcoal-83 leading-relaxed mb-4">
              Cập nhật thông tin liên hệ, kinh nghiệm, học vấn và CV phù hợp với vị trí.
            </p>
          </div>
          <div className="text-sm font-bold text-primary flex items-center gap-1 group-hover:underline">
            <span>Quản lý hồ sơ{user?.firstName ? ` của ${user.firstName}` : " của bạn"}</span>
            <ArrowRightIcon size={16} />
          </div>
        </Link>
      </div>

      {/* Statutory Banner */}
      <div className="bg-parchment-bg border border-warm-border p-6 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Icon name="shield" className="text-primary !text-3xl shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm text-charcoal-text">
              Quyền lợi người lao động theo Bộ luật Lao động 2019
            </h4>
            <p className="text-sm text-charcoal-83 mt-1 leading-relaxed">
              Bạn có quyền từ chối các điều khoản không đúng luật: Giữ bằng cấp gốc, thử việc quá 60
              ngày cho vị trí kỹ sư đại học, hoặc không thanh toán lương làm thêm giờ thỏa đáng.
            </p>
          </div>
        </div>
        <Link
          to="/can/copilot"
          className="px-4 py-2 bg-paper-white border border-warm-border rounded-lg text-sm font-bold text-charcoal-text hover:bg-surface-container transition-colors shrink-0 shadow-xs"
        >
          Tìm hiểu điều khoản
        </Link>
      </div>
    </AdminShell>
  );
}
