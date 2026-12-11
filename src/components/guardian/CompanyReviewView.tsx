import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  BriefcaseBusiness,
  CalendarClock,
  ExternalLink,
  Info,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useLanguage } from "@/context/LanguageContext";
import {
  compactSalary,
  findPublicCompanyInfo,
  findPublicCompanyRoles,
  cityOnly,
  type CompanyRole,
} from "@/services/publicCompanies";
import {
  DEFAULT_COMPANY_TAB,
  type CompanyTabId,
  type CompanyTabSelection,
} from "@/lib/company-tabs";
import { jobSearch } from "@/lib/job-search";
import { CompanyIndexLink } from "./CompanyLinks";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { CompanyMark } from "./PublicJobsView";
import { useJobsPath } from "@/hooks/useJobsPath";
import { CompanyIcon } from "../icons";
import { CompanyReviewsPanel } from "./CompanyReviewsPanel";
import { useCandidate } from "@/context/CandidateContext";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

function formatDate(value?: string | null) {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function listOrDash(values: string[], fallback: string) {
  return values.length ? values.join(" · ") : fallback;
}

function countLabel(template: string, count: number) {
  return template.replace("{count}", String(count));
}

/** Date-only deadlines stay open through the end of that local day. */
function hasDeadlinePassed(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) date.setHours(23, 59, 59, 999);
  return date.getTime() < Date.now();
}

function compareById(a: CompanyRole, b: CompanyRole) {
  return a.id - b.id;
}

type FeaturedTier = "deadline" | "salary" | "applicants" | "headcount" | "fallback";

interface FeaturedPick {
  role: CompanyRole;
  tier: FeaturedTier;
}

/**
 * Picks the posting to feature in the rail. Eligibility first: applications
 * must be open, the candidate must not have applied yet and the deadline must
 * not have passed. Then cascade by most applicants (postings with zero applications carry no
 * signal and fall through) → nearest open deadline → highest disclosed salary → most openings.
 * Ties break by role id for a deterministic pick.
 */
function featuredRole(
  roles: CompanyRole[],
  isApplied: (jobId: string) => boolean,
): FeaturedPick | null {
  const eligible = roles.filter(
    (role) => role.applicationsAvailable !== false && !isApplied(String(role.id)),
  );
  const byApplicants = eligible
    // A count of 0 is no social-proof signal; zero-count postings fall through to the next tier.
    .filter((role) => (role.applicationCount ?? 0) > 0)
    .sort((a, b) => (b.applicationCount ?? 0) - (a.applicationCount ?? 0) || compareById(a, b));
  if (byApplicants.length) return { role: byApplicants[0], tier: "applicants" };
  const byDeadline = eligible
    .filter((role) => role.deadline && !hasDeadlinePassed(role.deadline))
    .sort(
      (a, b) =>
        new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime() || compareById(a, b),
    );
  if (byDeadline.length) return { role: byDeadline[0], tier: "deadline" };
  const bySalary = eligible
    .filter((role) => role.salary)
    .sort((a, b) => (b.salary?.maximum ?? 0) - (a.salary?.maximum ?? 0) || compareById(a, b));
  if (bySalary.length) return { role: bySalary[0], tier: "salary" };
  const byHeadcount = eligible
    .filter((role) => (role.headcount ?? 0) > 0)
    .sort((a, b) => (b.headcount ?? 0) - (a.headcount ?? 0) || compareById(a, b));
  if (byHeadcount.length) return { role: byHeadcount[0], tier: "headcount" };
  return eligible[0] ? { role: eligible[0], tier: "fallback" } : null;
}

function featuredTierNote(
  dict: ReturnType<typeof useLanguage>["dict"],
  tier: FeaturedTier,
): string {
  switch (tier) {
    case "deadline":
      return dict.companyReview.featuredNote;
    case "salary":
      return dict.companyReview.featuredNoteSalary;
    case "applicants":
      return dict.companyReview.featuredNoteApplicants;
    case "headcount":
      return dict.companyReview.featuredNoteHeadcount;
    case "fallback":
      return dict.companyReview.featuredNoteFallback;
  }
}

const COMPANY_ROLE_PAGE_SIZE = 10;

function SectionHeading({ id, title, note }: { id: string; title: string; note?: string }) {
  return (
    <div className="company-block__head">
      <h2 id={`${id}-title`}>{title}</h2>
      {note ? <p>{note}</p> : null}
    </div>
  );
}

function RoleRow({
  role,
  jobsPath,
  dict,
}: {
  role: CompanyRole;
  jobsPath: "/jobs" | "/can/jobs";
  dict: ReturnType<typeof useLanguage>["dict"];
}) {
  const detailSearch = jobSearch({ job: String(role.id) });
  return (
    <li>
      <article className="company-role">
        <div className="company-role__main">
          <h3>
            <Link to={jobsPath} search={detailSearch}>
              {role.title}
            </Link>
          </h3>
          <p className="company-role__tags">
            <span>{role.employmentTypeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{role.workArrangementLabel}</span>
            {role.industry ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{role.industry}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="company-role__meta">
          <p>
            <MapPin size={15} aria-hidden="true" />
            <span>{role.location ?? dict.companyReview.locations}</span>
          </p>
          {role.headcount ? (
            <p>
              <Users size={15} aria-hidden="true" />
              <span>{countLabel(dict.companyReview.roleHeadcount, role.headcount)}</span>
            </p>
          ) : null}
        </div>
        <div className="company-role__pay">
          <p className="company-role__salary">
            <Banknote size={15} aria-hidden="true" />
            <span>{role.salary?.label ?? dict.companyReview.roleSalaryHidden}</span>
          </p>
          <p>
            <CalendarClock size={15} aria-hidden="true" />
            <span>
              {role.deadline
                ? dict.companyReview.roleDeadline.replace("{date}", formatDate(role.deadline))
                : dict.companyReview.roleNoDeadline}
            </span>
          </p>
        </div>
        <div className="company-role__actions">
          <Link
            to={jobsPath}
            search={detailSearch}
            className="career-button career-button--outline"
          >
            {dict.companyReview.viewRole}
          </Link>
          {role.applicationsAvailable ? (
            <Link to="/can/jobs/apply" search={{ job: String(role.id) }} className="career-button">
              {dict.companyReview.applyNow}
            </Link>
          ) : null}
        </div>
      </article>
    </li>
  );
}

function DossierSkeleton({ label }: { label: string }) {
  return (
    <div className="company-dossier-loading" role="status">
      <span className="sr-only">{label}</span>
      <div className="company-dossier-skeleton" aria-hidden="true">
        <div className="company-dossier-skeleton__hero">
          <span className="company-skeleton-block company-skeleton-block--mark" />
          <div>
            <span className="company-skeleton-block company-skeleton-block--title" />
            <span className="company-skeleton-block company-skeleton-block--line" />
          </div>
        </div>
        <div className="company-dossier-skeleton__body">
          <div className="company-dossier-skeleton__main">
            <span className="company-skeleton-block company-skeleton-block--heading" />
            <span className="company-skeleton-block company-skeleton-block--line" />
            <span className="company-skeleton-block company-skeleton-block--line" />
            <span className="company-skeleton-block company-skeleton-block--line company-skeleton-block--short" />
          </div>
          <div className="company-dossier-skeleton__rail">
            <span className="company-skeleton-block company-skeleton-block--card" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The company reviewing page.
 *
 * A candidate arrives here from the company directory, the Candidate sidebar or
 * any company title and wants to understand the employer before applying. The
 * page reads only what the company published in its public postings, separates
 * what GuardianWork verified from what it aggregated, and names what is missing
 * instead of filling the gaps with invented facts.
 */
export function CompanyReviewView({
  companyId,
  tab,
  workspace = false,
}: {
  companyId: number;
  tab?: CompanyTabSelection;
  workspace?: boolean;
}) {
  const { dict } = useLanguage();
  const navigate = useNavigate();
  const jobsPath = useJobsPath();
  const { isApplied } = useCandidate();
  const [companyPage, setCompanyPage] = useState(0);

  useEffect(() => {
    setCompanyPage(0);
  }, [companyId]);

  const infoQuery = useQuery({
    queryKey: ["public-company-info", companyId],
    queryFn: () => findPublicCompanyInfo(companyId),
    enabled: companyId > 0,
    staleTime: 60_000,
  });

  const rolesQuery = useQuery({
    queryKey: ["public-company-roles", companyId, companyPage, COMPANY_ROLE_PAGE_SIZE],
    queryFn: () => findPublicCompanyRoles(companyId, companyPage, COMPANY_ROLE_PAGE_SIZE),
    enabled: companyId > 0,
    staleTime: 60_000,
  });

  const company = infoQuery.data ?? null;
  const summary = company?.summary ?? null;
  const rolesPage = rolesQuery.data ?? null;
  // The profile payload is recruiter-authored and self-declared (schemaVersion 1); unset
  // payloads are absent from the dossier response and every placeholder below falls back.
  const profile = company?.profile ?? null;
  const activeTab = tab ?? DEFAULT_COMPANY_TAB;

  const tabs: { id: CompanyTabId; label: string; disabled?: boolean }[] = [
    { id: "gioi-thieu", label: dict.companyReview.tabOverview },
    { id: "viec-lam", label: dict.companyReview.tabJobs },
    { id: "danh-gia", label: dict.companyReview.tabReviews },
  ];

  const selectTab = (nextTab: CompanyTabId) => {
    const tab = nextTab === DEFAULT_COMPANY_TAB ? undefined : nextTab;
    void navigate({
      to: workspace ? "/can/companies/$companyId" : "/companies/$companyId",
      params: { companyId: String(companyId) },
      search: { tab },
    });
  };

  if (companyId <= 0 || (!infoQuery.isPending && !infoQuery.isError && !company)) {
    return (
      <div
        className={`career-site guardian-company${workspace ? " guardian-company--workspace" : ""}`}
      >
        {!workspace ? (
          <>
            <a className="skip-link" href="#main-content">
              Đến nội dung chính
            </a>
            <Header variant="landing" />
          </>
        ) : null}
        <div id={workspace ? "company-content" : "main-content"}>
          <div className="career-container">
            <section className="career-empty company-empty">
              <ShieldCheck size={40} aria-hidden="true" />
              <h1>{dict.companyReview.notFound}</h1>
              <p>{dict.companyReview.notFoundNote}</p>
              <CompanyIndexLink className="career-button">
                {dict.companyReview.notFoundAction}
              </CompanyIndexLink>
            </section>
          </div>
        </div>
        {!workspace ? <Footer /> : null}
      </div>
    );
  }

  if (infoQuery.isError || rolesQuery.isError) {
    return (
      <div
        className={`career-site guardian-company${workspace ? " guardian-company--workspace" : ""}`}
      >
        {!workspace ? (
          <>
            <a className="skip-link" href="#main-content">
              Đến nội dung chính
            </a>
            <Header variant="landing" />
          </>
        ) : null}
        <div id={workspace ? "company-content" : "main-content"}>
          <div className="career-container">
            <section className="career-empty company-empty">
              <Info size={40} aria-hidden="true" />
              <h1>{dict.companyReview.loadError}</h1>
              <button
                type="button"
                className="career-button"
                onClick={() => {
                  void infoQuery.refetch();
                  void rolesQuery.refetch();
                }}
              >
                {dict.companyReview.retry}
              </button>
            </section>
          </div>
        </div>
        {!workspace ? <Footer /> : null}
      </div>
    );
  }

  if (infoQuery.isPending || rolesQuery.isPending || !company || !summary || !rolesPage) {
    return (
      <div
        className={`career-site guardian-company${workspace ? " guardian-company--workspace" : ""}`}
      >
        {!workspace ? (
          <>
            <a className="skip-link" href="#main-content">
              Đến nội dung chính
            </a>
            <Header variant="landing" />
          </>
        ) : null}
        <div id={workspace ? "company-content" : "main-content"}>
          <DossierSkeleton label={dict.companyReview.directoryLoading} />
        </div>
        {!workspace ? <Footer /> : null}
      </div>
    );
  }

  const band = summary.salaryBands[0] ?? null;
  // Declared industry wins when the company self-declared one; otherwise fall back to the
  // posting-derived labels. Same rule for the address line: declared headquarters wins,
  // otherwise the posting-derived hiring locations are shown. Both drive the hero line and
  // the general-info rows.
  const industries = profile?.industry
    ? [profile.industry]
    : summary.industries.map((item) => item.label);
  // Hero shows only the trailing city/province for the declared address; the full
  // address stays in the Địa điểm section. Posting-derived locations keep their labels.
  const headquarters = profile?.workAddress
    ? cityOnly(profile.workAddress)
    : summary.locations.map((item) => item.label).join(" · ");
  const pick = featuredRole(rolesPage.roles, isApplied);
  const featured = pick?.role ?? null;
  const featuredNote = pick ? featuredTierNote(dict, pick.tier) : null;
  const earliestDeadline = summary.deadlines[0] ?? null;

  return (
    <div
      className={`career-site guardian-company${workspace ? " guardian-company--workspace" : ""}`}
    >
      {!workspace ? (
        <>
          <a className="skip-link" href="#main-content">
            Đến nội dung chính
          </a>
          <Header variant="landing" />
        </>
      ) : null}

      <div id={workspace ? "company-content" : "main-content"}>
        <section className="company-dossier-hero">
          <div className="career-container">
            <CompanyIndexLink className="company-dossier-hero__back">
              <ArrowLeft size={15} aria-hidden="true" />
              {dict.companyReview.backToCompanies}
            </CompanyIndexLink>

            <div className="company-dossier-hero__row">
              <div className="company-dossier-hero__identity">
                <CompanyIcon size={60} />
                <div className="min-w-0">
                  <p className="company-dossier-hero__verified">
                    <ShieldCheck size={14} aria-hidden="true" />
                    {dict.companyReview.verified}
                  </p>
                  <h1>{company.name}</h1>
                  <p className="company-dossier-hero__meta">
                    {industries.length ? <span>{industries.join(" · ")}</span> : null}
                    {industries.length && headquarters ? <span aria-hidden="true">·</span> : null}
                    {headquarters ? <span>{headquarters}</span> : null}
                  </p>
                </div>
              </div>
              <div className="company-dossier-hero__actions">
                <button
                  type="button"
                  className="career-button career-button--inverse"
                  onClick={() => selectTab("viec-lam")}
                >
                  {countLabel(dict.companyReview.openRolesCount, summary.roleCount)}
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>
            </div>

            <dl className="company-dossier-stats">
              <div>
                <dt>{dict.companyReview.snapshotRoles}</dt>
                <dd>{summary.roleCount}</dd>
              </div>
              <div>
                <dt>{dict.companyReview.snapshotLocations}</dt>
                <dd>{summary.locations.length}</dd>
              </div>
              <div>
                <dt>{dict.companyReview.snapshotSalary}</dt>
                <dd>{band ? compactSalary(band) : "—"}</dd>
              </div>
              <div>
                <dt>{dict.companyReview.snapshotDeadline}</dt>
                <dd>{earliestDeadline ? formatDate(earliestDeadline) : "—"}</dd>
              </div>
            </dl>
          </div>
        </section>

        <nav className="company-tabs" aria-label={dict.companyReview.tabsLabel}>
          <div className="career-container company-tabs__row" role="tablist">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`company-tab-${item.id}`}
                aria-selected={activeTab === item.id}
                aria-controls={item.disabled ? undefined : `company-panel-${item.id}`}
                aria-disabled={item.disabled || undefined}
                className="company-tab"
                onClick={() => selectTab(item.id)}
              >
                {item.label}
                {item.disabled ? (
                  <span className="company-tab__soon">{dict.companyReview.tabSoon}</span>
                ) : null}
              </button>
            ))}
          </div>
        </nav>

        <div className="career-container company-dossier-layout">
          <div className="company-dossier-main">
            {activeTab === "gioi-thieu" ? (
              <div
                id="company-panel-gioi-thieu"
                role="tabpanel"
                aria-labelledby="company-tab-gioi-thieu"
              >
                <section
                  id="company-overview"
                  className="company-block"
                  aria-labelledby="company-overview-title"
                >
                  <SectionHeading
                    id="company-overview"
                    title={dict.companyReview.generalInfo}
                    note={dict.companyReview.overviewNote}
                  />
                  <dl className="company-facts">
                    <div>
                      <dt>{dict.companyReview.industries}</dt>
                      <dd>{listOrDash(industries, "—")}</dd>
                    </div>
                    <div>
                      <dt>{dict.companyReview.employmentTypes}</dt>
                      <dd>
                        {listOrDash(
                          summary.employmentTypes.map((item) => item.label),
                          "—",
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{dict.companyReview.workArrangements}</dt>
                      <dd>
                        {listOrDash(
                          summary.workArrangements.map((item) => item.label),
                          "—",
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{dict.companyReview.workingHours}</dt>
                      <dd>{profile?.workingHours ?? dict.companyReview.notDisclosed}</dd>
                    </div>
                    <div>
                      <dt>{dict.companyReview.companyScale}</dt>
                      <dd>
                        {profile?.companyScale?.employeeRange ?? dict.companyReview.notDisclosed}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section
                  id="company-about"
                  className="company-block"
                  aria-labelledby="company-about-title"
                >
                  <SectionHeading
                    id="company-about"
                    title={dict.companyReview.companyLead}
                    note={dict.companyReview.companyLeadNote}
                  />
                  {profile?.introduction ? (
                    <p className="company-about__body">{profile.introduction}</p>
                  ) : (
                    <p className="company-block__empty">{dict.companyReview.notDisclosed}</p>
                  )}
                </section>

                <section
                  id="company-expertise"
                  className="company-block"
                  aria-labelledby="company-expertise-title"
                >
                  <SectionHeading id="company-expertise" title={dict.companyReview.expertise} />
                  {profile?.expertise.length ? (
                    <ul className="company-expertise">
                      {profile.expertise.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="company-block__empty">{dict.companyReview.notDisclosed}</p>
                  )}
                </section>

                <section
                  id="company-headquarters"
                  className="company-block"
                  aria-labelledby="company-headquarters-title"
                >
                  <SectionHeading
                    id="company-headquarters"
                    title={dict.companyReview.locationsTitle}
                    note={dict.companyReview.locationsNote}
                  />
                  <ul className="company-headquarters">
                    <li>
                      <MapPin size={16} aria-hidden="true" />
                      {profile?.workAddress ? (
                        <a
                          className="company-headquarters__link"
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(profile.workAddress)}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${profile.workAddress} — ${dict.companyReview.openInMaps}`}
                        >
                          <span>{profile.workAddress}</span>
                          <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      ) : (
                        <span>{dict.companyReview.notDisclosed}</span>
                      )}
                    </li>
                  </ul>
                </section>
              </div>
            ) : null}

            {activeTab === "danh-gia" ? <CompanyReviewsPanel companyId={companyId} /> : null}
            {activeTab === "viec-lam" ? (
              <div
                id="company-panel-viec-lam"
                role="tabpanel"
                aria-labelledby="company-tab-viec-lam"
              >
                <section
                  id="company-roles"
                  className="company-block"
                  aria-labelledby="company-roles-title"
                >
                  <SectionHeading
                    id="company-roles"
                    title={dict.companyReview.openRoles}
                    note={dict.companyReview.rolesNote}
                  />
                  {rolesPage.roles.length ? (
                    <ul className="company-roles">
                      {rolesPage.roles.map((role) => (
                        <RoleRow key={role.id} role={role} jobsPath={jobsPath} dict={dict} />
                      ))}
                    </ul>
                  ) : (
                    <p className="company-block__empty">{dict.companyReview.noOpenRoles}</p>
                  )}

                  {rolesPage.pagination.totalPages > 1 && (
                    <nav className="career-pagination" aria-label="Phân trang kết quả">
                      <button
                        type="button"
                        aria-label="Trang trước"
                        disabled={rolesPage.pagination.pageNumber === 0}
                        onClick={() => setCompanyPage((previous) => Math.max(0, previous - 1))}
                      >
                        <span className="career-pagination__full">Trang trước</span>
                        <span className="career-pagination__short" aria-hidden="true">
                          Trước
                        </span>
                      </button>
                      <div className="career-pagination__pages">
                        {Array.from({ length: rolesPage.pagination.totalPages }, (_, index) => (
                          <button
                            key={index}
                            type="button"
                            aria-current={
                              rolesPage.pagination.pageNumber === index ? "page" : undefined
                            }
                            aria-label={`Trang ${index + 1}`}
                            onClick={() => setCompanyPage(index)}
                          >
                            {index + 1}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        aria-label="Trang sau"
                        disabled={
                          rolesPage.pagination.pageNumber >= rolesPage.pagination.totalPages - 1
                        }
                        onClick={() => setCompanyPage((previous) => previous + 1)}
                      >
                        <span className="career-pagination__full">Trang sau</span>
                        <span className="career-pagination__short" aria-hidden="true">
                          Sau
                        </span>
                      </button>
                    </nav>
                  )}
                </section>
              </div>
            ) : null}
          </div>

          <aside className="company-dossier-rail" aria-label={dict.companyReview.navLabel}>
            {featured ? (
              <section className="company-featured" aria-labelledby="company-featured-title">
                <p className="company-featured__label">
                  {dict.companyReview.featuredTitle}
                  {featuredNote ? (
                    <TooltipProvider delayDuration={150}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            className="company-featured__hint"
                            aria-label={featuredNote}
                          >
                            <Info size={12} aria-hidden="true" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent
                          side="bottom"
                          sideOffset={8}
                          className="company-featured__tooltip"
                        >
                          {featuredNote}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ) : null}
                </p>
                <h2 id="company-featured-title">
                  <Link to={jobsPath} search={jobSearch({ job: String(featured.id) })}>
                    {featured.title}
                  </Link>
                </h2>
                <p className="company-featured__salary">
                  {featured.salary?.label ?? dict.companyReview.roleSalaryHidden}
                </p>
                <div className="company-featured__meta">
                  <p>
                    <MapPin size={15} aria-hidden="true" />
                    <span>{featured.location ?? dict.companyReview.locations}</span>
                  </p>
                  <p>
                    <BriefcaseBusiness size={15} aria-hidden="true" />
                    <span>
                      {featured.employmentTypeLabel} · {featured.workArrangementLabel}
                    </span>
                  </p>
                  <p>
                    <CalendarClock size={15} aria-hidden="true" />
                    <span>
                      {featured.deadline
                        ? dict.companyReview.roleDeadline.replace(
                            "{date}",
                            formatDate(featured.deadline),
                          )
                        : dict.companyReview.roleNoDeadline}
                    </span>
                  </p>
                </div>
                <Link
                  to={jobsPath}
                  search={jobSearch({ job: String(featured.id) })}
                  className="career-button"
                >
                  {dict.companyReview.viewRole}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="company-featured__all"
                  onClick={() => selectTab("viec-lam")}
                >
                  {dict.companyReview.allRoles.replace("{count}", String(summary.roleCount))}
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </section>
            ) : null}

            <section className="company-rail-card">
              <h2>{dict.companyReview.beforeApply}</h2>
              <p>{dict.companyReview.beforeApplyNote}</p>
              <Link to="/can/copilot" className="career-button career-button--outline">
                {dict.companyReview.askLegal}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </section>
          </aside>
        </div>
      </div>

      {!workspace ? <Footer /> : null}
    </div>
  );
}
