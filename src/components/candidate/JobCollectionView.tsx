import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Banknote,
  Bookmark,
  BookmarkX,
  BriefcaseBusiness,
  Building2,
  Clock3,
  History,
  Loader2,
  MapPin,
  RotateCw,
  ShieldAlert,
} from "lucide-react";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { useLanguage } from "@/context/LanguageContext";
import { useJobsPath } from "@/hooks/useJobsPath";
import { ApiError } from "@/services/api";
import { toPublicJobItem } from "@/lib/public-job-item";
import type { CollectedJob } from "@/services/savedJobs";
import { listSavedJobs, unsaveJob } from "@/services/savedJobs";
import { clearRecentlyViewed, listRecentlyViewedJobs } from "@/services/recentlyViewed";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { MyJobsTabs } from "./MyJobsTabs";
import "./my-jobs.css";

const PAGE_SIZE = 10;

function formatRelative(value: string, locale: "vn" | "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const difference = date.getTime() - Date.now();
  const absolute = Math.abs(difference);
  const formatter = new Intl.RelativeTimeFormat(locale === "en" ? "en" : "vi", {
    numeric: "auto",
  });
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (absolute < hour) return formatter.format(Math.round(difference / minute), "minute");
  if (absolute < day) return formatter.format(Math.round(difference / hour), "hour");
  if (absolute < 90 * day) return formatter.format(Math.round(difference / day), "day");
  if (absolute < 365 * day) return formatter.format(Math.round(difference / (30 * day)), "month");
  return formatter.format(Math.round(difference / (365 * day)), "year");
}

function formatDate(value: string, locale: "vn" | "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function errorMessage(error: unknown, en: boolean) {
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 401)
    return en
      ? "Your session has expired. Please sign in again."
      : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  return en
    ? "We could not load this list. Please try again."
    : "Không tải được danh sách. Vui lòng thử lại.";
}

function CollectedJobCard({
  entry,
  kind,
  locale,
  en,
  jobsPath,
  onRemove,
  removing,
}: {
  entry: CollectedJob;
  kind: "saved" | "recent";
  locale: "vn" | "en";
  en: boolean;
  jobsPath: "/jobs" | "/can/jobs";
  onRemove: (jobId: number) => void;
  removing: boolean;
}) {
  const relative = formatRelative(entry.at, locale);
  const absolute = formatDate(entry.at, locale);
  const job = entry.job ? toPublicJobItem(entry.job) : null;
  const timeLabel = kind === "saved" ? (en ? "Saved" : "Đã lưu") : en ? "Viewed" : "Đã xem";

  if (!job) {
    return (
      <li className="job-collection-card" data-unavailable="true">
        <div className="job-collection-card__head">
          <span className="job-collection-card__mark" aria-hidden="true">
            {kind === "saved" ? <BookmarkX size={22} /> : <History size={22} />}
          </span>
          <div className="job-collection-card__identity">
            <h2 className="job-collection-card__title">
              {en ? "This posting is no longer available" : "Tin tuyển dụng không còn khả dụng"}
            </h2>
            <p className="job-collection-card__company">
              {kind === "saved"
                ? en
                  ? "The company closed or removed the posting after you saved it."
                  : "Công ty đã đóng hoặc gỡ tin sau khi bạn lưu."
                : en
                  ? "The company closed or removed the posting after you viewed it."
                  : "Công ty đã đóng hoặc gỡ tin sau khi bạn xem."}
            </p>
          </div>
          <div className="job-collection-card__aside">
            <p className="job-collection-card__time" title={absolute}>
              <Clock3 size={14} aria-hidden="true" />
              <span>
                {timeLabel} {relative}
              </span>
            </p>
          </div>
        </div>
        {kind === "saved" ? (
          <div className="job-collection-card__actions">
            <button
              type="button"
              className="job-collection-card__action job-collection-card__action--quiet"
              onClick={() => onRemove(entry.jobId)}
              disabled={removing}
            >
              {removing ? (
                <Loader2 size={15} className="my-jobs-spinner" aria-hidden="true" />
              ) : (
                <BookmarkX size={15} aria-hidden="true" />
              )}
              {en ? "Remove from saved" : "Bỏ khỏi danh sách đã lưu"}
            </button>
          </div>
        ) : null}
      </li>
    );
  }

  return (
    <li className="job-collection-card">
      <div className="job-collection-card__head">
        <span className="job-collection-card__mark" aria-hidden="true">
          <Building2 size={24} />
        </span>
        <div className="job-collection-card__identity">
          <h2 className="job-collection-card__title">
            <Link to={jobsPath} search={{ job: String(entry.jobId) }}>
              {job.title}
            </Link>
          </h2>
          <p className="job-collection-card__company">{job.company}</p>
          <ul className="job-collection-card__meta">
            <li>
              <MapPin size={15} aria-hidden="true" />
              <span>{job.location}</span>
            </li>
            <li>
              <Banknote size={15} aria-hidden="true" />
              <span>{job.salaryRange}</span>
            </li>
            <li>
              <BriefcaseBusiness size={15} aria-hidden="true" />
              <span>{job.department}</span>
            </li>
          </ul>
        </div>
        <div className="job-collection-card__aside">
          <p className="job-collection-card__time" title={absolute}>
            <Clock3 size={14} aria-hidden="true" />
            <span>
              {timeLabel} {relative}
            </span>
          </p>
        </div>
      </div>
      <div className="job-collection-card__actions">
        <Link
          to={jobsPath}
          search={{ job: String(entry.jobId) }}
          className="job-collection-card__action job-collection-card__action--primary"
        >
          {en ? "Open job posting" : "Xem tin tuyển dụng"}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        {kind === "saved" ? (
          <button
            type="button"
            className="job-collection-card__action job-collection-card__action--quiet"
            onClick={() => onRemove(entry.jobId)}
            disabled={removing}
          >
            {removing ? (
              <Loader2 size={15} className="my-jobs-spinner" aria-hidden="true" />
            ) : (
              <BookmarkX size={15} aria-hidden="true" />
            )}
            {en ? "Remove from saved" : "Bỏ lưu"}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The saved and recently viewed collections share one card language: the live
 * posting is the source of truth, so a removed posting is retired visibly
 * instead of being replayed from a stale snapshot.
 */
export function JobCollectionView({ kind }: { kind: "saved" | "recent" }) {
  const { locale } = useLanguage();
  const en = locale === "en";
  const jobsPath = useJobsPath();
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);
  const [actionError, setActionError] = useState("");

  const query = useQuery({
    queryKey: [`candidate-${kind}-jobs`, page],
    queryFn: ({ signal }) =>
      kind === "saved"
        ? listSavedJobs({ page, size: PAGE_SIZE, signal })
        : listRecentlyViewedJobs({ page, size: PAGE_SIZE, signal }),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: "always",
  });

  const remove = useMutation({
    mutationFn: (jobId: number) => unsaveJob(jobId),
    onSuccess: () => {
      setActionError("");
      void client.invalidateQueries({ queryKey: ["candidate-saved-jobs"] });
      void client.invalidateQueries({ queryKey: ["candidate-saved-jobs-count"] });
      // The detail flag is keyed by viewer and job, so only the whole prefix matches.
      void client.invalidateQueries({ queryKey: ["candidate-saved-job"] });
      if (page > 0 && query.data?.content.length === 1) setPage((value) => value - 1);
    },
    onError: (error) => {
      setActionError(
        error instanceof ApiError && error.status === 401
          ? en
            ? "Your session has expired. Please sign in again."
            : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
          : en
            ? "We could not remove that job. Please try again."
            : "Không bỏ lưu được tin tuyển dụng. Vui lòng thử lại.",
      );
    },
  });

  const clear = useMutation({
    mutationFn: clearRecentlyViewed,
    onSuccess: () => {
      setConfirmClear(false);
      setActionError("");
      setPage(0);
      void client.invalidateQueries({ queryKey: ["candidate-recent-jobs"] });
      void client.invalidateQueries({ queryKey: ["candidate-recently-viewed-count"] });
    },
    onError: () => {
      setActionError(
        en
          ? "We could not clear your history. Please try again."
          : "Không xóa được lịch sử đã xem. Vui lòng thử lại.",
      );
    },
  });

  const copy =
    kind === "saved"
      ? {
          title: en ? "Saved jobs" : "Việc đã lưu",
          intro: en
            ? "Postings you bookmarked to revisit. Saved jobs stay in your account and follow the live posting."
            : "Những tin bạn đã lưu để xem lại. Danh sách lưu trên tài khoản và luôn theo tin tuyển dụng hiện hành.",
          emptyTitle: en ? "You have not saved any jobs yet" : "Bạn chưa lưu tin tuyển dụng nào",
          emptyBody: en
            ? "Use the save button on a job posting and it will appear here."
            : "Dùng nút lưu trên tin tuyển dụng và tin đó sẽ xuất hiện tại đây.",
          count: en ? "saved jobs" : "tin đã lưu",
        }
      : {
          title: en ? "Recently viewed" : "Đã xem gần đây",
          intro: en
            ? "The 50 postings you opened most recently, newest first."
            : "50 tin tuyển dụng bạn mở gần nhất, mới nhất trước.",
          emptyTitle: en ? "No viewed postings yet" : "Chưa có tin nào đã xem",
          emptyBody: en
            ? "Open a job posting and it will be added to this history."
            : "Mở một tin tuyển dụng và tin đó sẽ được thêm vào lịch sử này.",
          count: en ? "viewed jobs" : "tin đã xem",
        };

  const data = query.data;
  const total = data?.totalElements ?? 0;
  const status = query.error instanceof ApiError ? query.error.status : 0;

  return (
    <div className="workspace-page candidate-my-jobs">
      <header className="workspace-heading">
        <div>
          <h1>{en ? "My jobs" : "Công việc của tôi"}</h1>
          <p>{copy.intro}</p>
        </div>
        <div className="my-jobs-heading-actions">
          {kind === "recent" && total > 0 ? (
            <button
              type="button"
              className="workspace-header-action"
              onClick={() => setConfirmClear(true)}
            >
              <History size={17} aria-hidden="true" />
              {en ? "Clear history" : "Xóa lịch sử"}
            </button>
          ) : null}
          <Link to="/can/jobs" className="workspace-header-action">
            <BriefcaseBusiness size={17} aria-hidden="true" />
            {en ? "Find jobs" : "Tìm việc làm"}
          </Link>
        </div>
      </header>

      <MyJobsTabs active={kind === "saved" ? "saved" : "recent"} />

      <section aria-labelledby="job-collection-title">
        <h2 id="job-collection-title" className="sr-only">
          {copy.title}
        </h2>

        <div className="my-jobs-list-meta">
          <p className="my-jobs-count" role="status" aria-live="polite">
            {query.isFetching ? (
              <Loader2 size={14} className="my-jobs-spinner" aria-hidden="true" />
            ) : null}
            {data ? (en ? `${total} ${copy.count}` : `${total} ${copy.count}`) : ""}
          </p>
          <p className="my-jobs-order">
            <Bookmark size={15} aria-hidden="true" />
            {en ? "Newest first" : "Mới nhất trước"}
          </p>
        </div>

        {actionError ? (
          <p className="my-jobs-focus-note" role="alert">
            {actionError}
          </p>
        ) : null}

        {query.isError ? (
          <div className="my-jobs-state" role="alert">
            <span className="my-jobs-state__icon is-error" aria-hidden="true">
              <ShieldAlert size={22} />
            </span>
            <h2>{en ? "This list is unavailable" : "Chưa tải được danh sách"}</h2>
            <p>{errorMessage(query.error, en)}</p>
            {status === 401 ? (
              <Link to="/login" className="my-jobs-state__cta">
                {en ? "Sign in" : "Đăng nhập"}
              </Link>
            ) : (
              <button
                type="button"
                className="my-jobs-state__cta"
                onClick={() => void query.refetch()}
              >
                <RotateCw size={15} aria-hidden="true" />
                {en ? "Try again" : "Thử lại"}
              </button>
            )}
          </div>
        ) : !data && query.isFetching ? (
          <div className="my-jobs-loading" role="status">
            <p>
              {kind === "saved"
                ? en
                  ? "Loading saved jobs…"
                  : "Đang tải việc đã lưu…"
                : en
                  ? "Loading viewed jobs…"
                  : "Đang tải lịch sử đã xem…"}
            </p>
            {[0, 1, 2].map((row) => (
              <span className="my-jobs-skeleton" key={row} aria-hidden="true" />
            ))}
          </div>
        ) : data && data.content.length === 0 ? (
          <div className="my-jobs-state">
            <span className="my-jobs-state__icon" aria-hidden="true">
              {kind === "saved" ? <Bookmark size={22} /> : <History size={22} />}
            </span>
            <h2>{copy.emptyTitle}</h2>
            <p>{copy.emptyBody}</p>
            <Link to="/can/jobs" className="my-jobs-state__cta">
              {en ? "Find jobs" : "Tìm việc làm"}
            </Link>
          </div>
        ) : data ? (
          <>
            <ul className="job-collection-list" aria-busy={query.isFetching}>
              {data.content.map((entry) => (
                <CollectedJobCard
                  key={entry.jobId}
                  entry={entry}
                  kind={kind}
                  locale={locale}
                  en={en}
                  jobsPath={jobsPath}
                  onRemove={(jobId) => remove.mutate(jobId)}
                  removing={remove.isPending && remove.variables === entry.jobId}
                />
              ))}
            </ul>
            {data.totalPages > 1 ? (
              <AdminPagination
                totalItems={data.totalElements}
                page={data.pageNumber}
                pageSize={data.pageSize}
                itemLabel={copy.count}
                label={
                  kind === "saved"
                    ? en
                      ? "Saved jobs pages"
                      : "Phân trang việc đã lưu"
                    : en
                      ? "Recently viewed pages"
                      : "Phân trang việc đã xem"
                }
                onPageChange={setPage}
                standalone
              />
            ) : null}
          </>
        ) : null}
      </section>

      <Dialog
        open={confirmClear}
        onOpenChange={(open) => !clear.isPending && setConfirmClear(open)}
      >
        <DialogContent>
          <DialogTitle>{en ? "Clear your viewing history?" : "Xóa lịch sử đã xem?"}</DialogTitle>
          <DialogDescription>
            {en
              ? "This removes every viewed posting from your account. Saved jobs are not affected."
              : "Thao tác này xóa toàn bộ tin đã xem khỏi tài khoản. Các tin bạn đã lưu không bị ảnh hưởng."}
          </DialogDescription>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="job-collection-card__action job-collection-card__action--quiet"
              onClick={() => setConfirmClear(false)}
              disabled={clear.isPending}
            >
              {en ? "Cancel" : "Hủy"}
            </button>
            <button
              type="button"
              className="job-collection-card__action job-collection-card__action--primary"
              onClick={() => clear.mutate()}
              disabled={clear.isPending}
            >
              {clear.isPending ? (
                <Loader2 size={15} className="my-jobs-spinner" aria-hidden="true" />
              ) : null}
              {en ? "Clear history" : "Xóa lịch sử"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
