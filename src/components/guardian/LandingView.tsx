import {
  ArrowRightIcon,
  SearchIcon,
  LocationIcon,
  UploadIcon,
  CheckIcon,
  CloseIcon,
} from "@/components/icons";
import { GuardianIllustration } from "@/components/GuardianIllustration";
import { useRef, useState, type FormEvent } from "react";
import { Link, useHydrated, useNavigate } from "@tanstack/react-router";
import {
  ShieldCheck,
  BriefcaseBusiness,
  Code2,
  Megaphone,
  Calculator,
  Users,
  Truck,
  SearchX,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { searchPublicJobs } from "@/services/publicJobs";
import { formatJobSalary, toPublicJobItem } from "@/lib/public-job-item";
import { useQuery } from "@tanstack/react-query";
import { jobSearch } from "@/lib/job-search";
import { useAuthUserState } from "@/hooks/useAuthUser";
import { JobListSkeleton } from "./JobSkeletons";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { RecruiterEntryLink } from "./RecruiterEntryLink";

const categories = [
  {
    label: "Kinh doanh",
    en: "Sales",
    query: "Kinh doanh",
    detail: "Bán hàng · Phát triển thị trường",
    detailEn: "Sales · Business development",
    icon: BriefcaseBusiness,
  },
  {
    label: "Tiếp thị",
    en: "Marketing",
    query: "Tiếp thị",
    detail: "Nội dung · Thương hiệu · Truyền thông",
    detailEn: "Content · Brand · Communications",
    icon: Megaphone,
  },
  {
    label: "Kế toán · Tài chính",
    en: "Accounting & Finance",
    query: "Kế toán",
    detail: "Kế toán · Kiểm toán · Tài chính",
    detailEn: "Accounting · Audit · Finance",
    icon: Calculator,
  },
  {
    label: "Nhân sự",
    en: "Human Resources",
    query: "Nhân sự",
    detail: "Tuyển dụng · Đào tạo · Hành chính",
    detailEn: "Recruitment · Training · Administration",
    icon: Users,
  },
  {
    label: "Vận hành · Logistics",
    en: "Operations & Logistics",
    query: "Vận hành",
    detail: "Kho vận · Chuỗi cung ứng",
    detailEn: "Warehouse · Supply chain",
    icon: Truck,
  },
  {
    label: "Công nghệ thông tin",
    en: "Information Technology",
    query: "Công nghệ thông tin",
    detail: "Phần mềm · Hạ tầng · Dữ liệu",
    detailEn: "Software · Infrastructure · Data",
    icon: Code2,
  },
];

export function LandingView() {
  const cvInput = useRef<HTMLInputElement>(null);
  const { dict, locale } = useLanguage();
  const user = useAuthUserState();
  const en = locale === "en";
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [uploadedCv, setUploadedCv] = useState("");
  const [uploadError, setUploadError] = useState("");
  // The landing catalogue reads the same published postings as /jobs, so the
  // section never shows invented listings beside real ones.
  const latestJobs = useQuery({
    queryKey: ["landing-latest-jobs"],
    queryFn: () => searchPublicJobs({ page: 0, size: 6 }),
    refetchInterval: 10000,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
  const jobs = latestJobs.data?.content
    ?.filter((job) => job.publicationStatus !== "SUSPENDED")
    .map(toPublicJobItem);
  const search = (event: FormEvent) => {
    event.preventDefault();
    void navigate({ to: "/jobs", search: jobSearch({ q: query.trim(), location }) });
  };
  return (
    <div className="career-site guardian-discovery">
      <a className="skip-link" href="#main-content">
        {en ? "Skip to content" : "Đến nội dung chính"}
      </a>
      <Header variant="landing" />
      <main id="main-content">
        <section className="career-hero">
          <div className="career-container">
            <div className="career-hero__intro">
              <div className="career-hero__copy">
                <h1>{en ? "Find your next job" : "Tìm việc trên toàn quốc"}</h1>
                <p className="career-hero__description">
                  {en
                    ? "Compare salaries and job requirements before you apply."
                    : "So sánh mức lương và yêu cầu trước khi ứng tuyển."}
                </p>
              </div>
              <GuardianIllustration name="careers" className="guardian-art--landing" />
            </div>
            <form className="career-search" role="search" onSubmit={search}>
              <label className="career-search__keyword">
                <SearchIcon size={23} aria-hidden="true" />
                <span className="sr-only">
                  {en ? "Job title, skill or company" : "Vị trí, kỹ năng hoặc công ty"}
                </span>
                <input
                  disabled={!hydrated}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={en ? "Job title, skill or company" : "Vị trí, kỹ năng hoặc công ty"}
                />
              </label>
              <label className="career-search__location">
                <LocationIcon size={22} aria-hidden="true" />
                <span className="sr-only">{en ? "Location" : "Địa điểm"}</span>
                <select
                  disabled={!hydrated}
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                >
                  <option value="">{en ? "All locations" : "Tất cả địa điểm"}</option>
                  <option value="Hồ Chí Minh">TP. Hồ Chí Minh</option>
                  <option value="Hà Nội">Hà Nội</option>
                  <option value="Đà Nẵng">Đà Nẵng</option>
                  <option value="Từ xa">{en ? "Remote" : "Làm việc từ xa"}</option>
                </select>
              </label>
              <button className="career-button" type="submit" disabled={!hydrated}>
                <SearchIcon size={19} />
                {en ? "Find jobs" : "Tìm việc ngay"}
              </button>
            </form>
            <nav
              className="career-popular"
              aria-label={en ? "Popular searches" : "Tìm kiếm phổ biến"}
            >
              <span>{en ? "Popular searches:" : "Tìm kiếm phổ biến:"}</span>
              {["Kinh doanh", "Kế toán", "Tiếp thị", "Nhân sự"].map((q) => (
                <Link key={q} to="/jobs" search={jobSearch({ q })}>
                  {q}
                </Link>
              ))}
            </nav>
          </div>
        </section>
        <section className="career-container career-jobs" aria-labelledby="opportunities-title">
          <div className="career-section-heading">
            <h2 id="opportunities-title">{en ? "Open positions" : "Việc làm đang tuyển"}</h2>
            <Link to="/jobs" search={jobSearch({})} className="career-text-link">
              {en ? "View all jobs" : "Xem tất cả việc làm"}
              <ArrowRightIcon size={18} />
            </Link>
          </div>
          {latestJobs.isPending ? (
            <>
              <p className="sr-only" role="status">
                {en ? "Loading job listings…" : "Đang tải tin tuyển dụng…"}
              </p>
              <JobListSkeleton count={6} />
            </>
          ) : latestJobs.isError ? (
            <div className="career-empty" role="alert">
              <SearchX size={40} aria-hidden="true" />
              <p>
                {en
                  ? "Job listings can't load right now. Check your connection and try again."
                  : "Không thể tải danh sách việc làm. Vui lòng kiểm tra kết nối và thử lại."}
              </p>
              <div className="career-empty__actions">
                <button
                  type="button"
                  className="career-button"
                  onClick={() => void latestJobs.refetch()}
                  disabled={latestJobs.isFetching}
                >
                  {latestJobs.isFetching
                    ? en
                      ? "Retrying…"
                      : "Đang thử lại…"
                    : en
                      ? "Try again"
                      : "Thử tải lại"}
                </button>
              </div>
            </div>
          ) : !jobs?.length ? (
            <div className="career-empty">
              <BriefcaseBusiness size={40} aria-hidden="true" />
              <p>
                {en
                  ? "No openings are published right now. Check back soon, or explore all jobs."
                  : "Hiện chưa có tin tuyển dụng nào được đăng. Hãy quay lại sau hoặc xem tất cả việc làm."}
              </p>
              <div className="career-empty__actions">
                <Link to="/jobs" search={jobSearch({})} className="career-button">
                  {en ? "Browse jobs" : "Xem tất cả việc làm"}
                  <ArrowRightIcon size={18} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="career-job-grid landing-job-list">
              {jobs.map((job) => (
                <Link
                  key={job.id}
                  to="/jobs"
                  search={jobSearch({ job: job.id })}
                  className="career-job"
                >
                  <div className="career-job__company">
                    <span className="career-company-mark" aria-hidden="true">
                      {job.company
                        .split(" ")
                        .filter(Boolean)
                        .map((word) => word[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                    <span>{job.company}</span>
                  </div>
                  <h3>{job.title}</h3>
                  <p className="career-job__salary">{formatJobSalary(job.salaryRange, en)}</p>
                  <p className="career-job__location">{job.location}</p>
                  <div className="career-job__bottom">
                    <span>{job.department}</span>
                    <span>{en ? "View details" : "Xem chi tiết"}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
        <section id="roles" className="career-fields" aria-labelledby="fields-title">
          <div className="career-container">
            <div className="career-section-heading">
              <h2 id="fields-title">{en ? "Browse by industry" : "Việc làm theo ngành"}</h2>
            </div>
            <div className="career-field-grid">
              {categories.map(({ label, en: englishLabel, query: q, detail, detailEn }) => (
                <Link key={label} to="/jobs" search={jobSearch({ q })} className="career-field">
                  <h3>{en ? englishLabel : label}</h3>
                  <p>{en ? detailEn : detail}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section className="career-container career-paths">
          <div className="career-cv">
            <GuardianIllustration name="discovery" className="guardian-art--path" />
            <h2>{en ? "Prepare your CV" : "Chuẩn bị hồ sơ"}</h2>
            <div className="career-upload">
              <UploadIcon size={28} aria-hidden="true" />
              <div>
                <strong>{en ? "Try selecting a CV" : "Thử chọn CV"}</strong>
                <p id="career-cv-hint">
                  {en ? "PDF, DOC or DOCX · up to 15 MB" : "PDF, DOC hoặc DOCX · tối đa 15 MB"}
                </p>
              </div>
              <button
                type="button"
                className="career-button career-button--outline"
                disabled={!hydrated}
                aria-describedby={uploadError ? "career-cv-hint career-cv-error" : "career-cv-hint"}
                onClick={() => cvInput.current?.click()}
              >
                {en ? "Choose file" : "Chọn tệp"}
              </button>
              <input
                ref={cvInput}
                id="career-cv"
                hidden
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  setUploadedCv("");
                  if (!/\.(pdf|doc|docx)$/i.test(file.name) || file.size > 15 * 1024 * 1024) {
                    setUploadError(
                      en
                        ? "Choose a PDF, DOC or DOCX up to 15 MB."
                        : "Chọn tệp PDF, DOC hoặc DOCX không quá 15 MB.",
                    );
                    event.target.value = "";
                    return;
                  }
                  setUploadError("");
                  setUploadedCv(file.name);
                }}
              />
            </div>
            {uploadError && (
              <p id="career-cv-error" role="alert" className="career-upload-error">
                {uploadError}
              </p>
            )}
            {uploadedCv && (
              <p className="career-upload-status" role="status">
                <CheckIcon size={17} />
                <span>{uploadedCv}</span>
                <button
                  aria-label={en ? "Remove selected file" : "Bỏ chọn tệp"}
                  onClick={() => {
                    setUploadedCv("");
                    if (cvInput.current) cvInput.current.value = "";
                  }}
                >
                  <CloseIcon size={16} />
                </button>
              </p>
            )}
            <p className="career-demo-note">
              {en
                ? "The file stays on your device. Manage your CV in your profile."
                : "Tệp chưa được tải lên. Để lưu CV, hãy vào hồ sơ."}
            </p>
            <Link to="/can/profile" className="career-text-link">
              {en ? "Go to your profile" : "Mở hồ sơ"}
              <ArrowRightIcon size={17} />
            </Link>
          </div>
          <div className="career-employer">
            <GuardianIllustration name="posting" className="guardian-art--path" />
            <h2>{en ? "Hire for your team" : "Tìm ứng viên"}</h2>
            <p>
              {en
                ? "Verify your company to start posting jobs."
                : "Xác minh công ty để đăng tin tuyển dụng."}
            </p>
            <RecruiterEntryLink className="career-button" user={user}>
              {dict.landing.startHiring}
              <ArrowRightIcon size={18} aria-hidden="true" />
            </RecruiterEntryLink>
            <Link className="career-employer__secondary" to="/recruit">
              {en ? "Explore the recruiter workspace" : "Tìm hiểu về tuyển dụng"}
              <ArrowRightIcon size={16} />
            </Link>
          </div>
        </section>
        <section id="how-it-works" className="career-steps">
          <div className="career-container">
            <h2>{en ? "How to apply" : "Cách ứng tuyển"}</h2>
            <GuardianIllustration name="review" className="guardian-art--process" />
            <ol>
              {[
                [
                  en ? "Find a role" : "Tìm vị trí phù hợp",
                  en
                    ? "Check the salary, location and job requirements."
                    : "Xem mức lương, nơi làm việc và yêu cầu của từng vị trí.",
                ],
                [
                  en ? "Prepare your application" : "Chọn CV",
                  en
                    ? "Update your profile and choose the CV for the role."
                    : "Dùng CV nêu rõ kinh nghiệm phù hợp với vị trí này.",
                ],
                [
                  en ? "Review before sending" : "Gửi đơn",
                  en
                    ? "Check the role and your contact details before submitting."
                    : "Kiểm tra lại vị trí ứng tuyển và thông tin liên hệ trước khi gửi.",
                ],
              ].map(([title, body]) => (
                <li key={title}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
            <Link to="/copilot" className="career-law-link">
              <ShieldCheck size={23} />
              <span>
                {en
                  ? "Questions about employment terms? Explore Legal Copilot."
                  : "Hỏi trợ lý pháp lý về quyền lợi khi đi làm"}
              </span>
              <ArrowRightIcon size={19} />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
