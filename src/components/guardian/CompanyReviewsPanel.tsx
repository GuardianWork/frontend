import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Info,
  Loader2,
  MessageSquareText,
  PenLine,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Star,
} from "lucide-react";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuthUser } from "@/hooks/useAuthUser";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/services/api";
import {
  getCompanyReviews,
  getOwnCompanyReview,
  upsertCompanyReview,
  type CompanyReview,
  type CompanyReviewRatings,
  type CompanyReviewSummary,
} from "@/services/companyReviews";

const PAGE_SIZE = 6;
const MAX_COMMENT = 2000;

const CRITERIA = [
  {
    key: "environmentRating",
    vi: "Môi trường làm việc",
    en: "Work environment",
  },
  {
    key: "compensationRating",
    vi: "Lương & phúc lợi",
    en: "Pay & benefits",
  },
  {
    key: "advancementRating",
    vi: "Cơ hội phát triển",
    en: "Career growth",
  },
  {
    key: "managementRating",
    vi: "Quản lý",
    en: "Management",
  },
] as const;

type CriterionKey = (typeof CRITERIA)[number]["key"];
type Draft = CompanyReviewRatings & { comment: string };

const EMPTY_DRAFT: Draft = {
  environmentRating: 0,
  compensationRating: 0,
  advancementRating: 0,
  managementRating: 0,
  comment: "",
};

function formatDate(value: string, locale: "vn" | "en") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function Stars({ value, label }: { value: number; label: string }) {
  const filled = Math.round(value);
  return (
    <span className="company-stars" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((step) => (
        <Star
          key={step}
          size={15}
          aria-hidden="true"
          className={step <= filled ? "is-on" : undefined}
          fill={step <= filled ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

function RatingInput({
  name,
  label,
  value,
  onChange,
  disabled,
}: {
  name: CriterionKey;
  label: string;
  value: number;
  onChange: (next: number) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="company-rating" disabled={disabled}>
      <legend>{label}</legend>
      <div className="company-rating__stars">
        {[1, 2, 3, 4, 5].map((step) => (
          <label key={step} className="company-rating__star" data-on={step <= value}>
            <input
              type="radio"
              name={name}
              value={step}
              checked={value === step}
              onChange={() => onChange(step)}
              className="sr-only"
            />
            <Star size={22} aria-hidden="true" fill={step <= value ? "currentColor" : "none"} />
            <span className="sr-only">{step} / 5</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function SummaryBars({ summary, en }: { summary: CompanyReviewSummary; en: boolean }) {
  const rows = [
    { label: en ? "Environment" : "Môi trường", value: summary.environmentAverage },
    { label: en ? "Pay & benefits" : "Lương & phúc lợi", value: summary.compensationAverage },
    { label: en ? "Growth" : "Phát triển", value: summary.advancementAverage },
    { label: en ? "Management" : "Quản lý", value: summary.managementAverage },
  ];
  return (
    <dl className="company-review-bars">
      {rows.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>
            <span className="company-review-bars__track" aria-hidden="true">
              <span
                className="company-review-bars__fill"
                style={{ width: `${Math.max(0, Math.min(100, (row.value / 5) * 100))}%` }}
              />
            </span>
            <strong>{row.value.toFixed(1)}</strong>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function VerifiedBadge({ en }: { en: boolean }) {
  const label = en ? "Verified" : "Đã xác minh";
  const note = en
    ? "This candidate was hired at this company."
    : "Ứng viên đã từng được nhận vào làm tại công ty này.";
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className="company-review-card__badge"
            tabIndex={0}
            aria-label={`${label}. ${note}`}
          >
            <ShieldCheck size={13} aria-hidden="true" />
            {label}
            <Info size={12} aria-hidden="true" className="company-review-card__badge-hint" />
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6} className="company-review-card__badge-tip">
          {note}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function ReviewCard({
  review,
  locale,
  en,
  own = false,
  onEdit,
}: {
  review: CompanyReview;
  locale: "vn" | "en";
  en: boolean;
  own?: boolean;
  onEdit?: () => void;
}) {
  return (
    <article className="company-review-card" data-own={own || undefined}>
      <header className="company-review-card__head">
        <div>
          <span className="company-review-card__byline">
            <strong>
              {own ? (en ? "You" : "Bạn") : en ? "Anonymous candidate" : "Ứng viên ẩn danh"}
            </strong>
            {review.verifiedEmployment ? <VerifiedBadge en={en} /> : null}
          </span>
          <p>
            <time dateTime={review.createdAt}>{formatDate(review.createdAt, locale)}</time>
            {review.updatedAt && review.updatedAt !== review.createdAt ? (
              <span>
                {en ? " · edited " : " · cập nhật "}
                {formatDate(review.updatedAt, locale)}
              </span>
            ) : null}
          </p>
        </div>
        <div className="company-review-card__score">
          <Stars value={review.overallRating} label={`${review.overallRating.toFixed(1)} / 5`} />
          <strong>{review.overallRating.toFixed(1)}</strong>
        </div>
      </header>
      {review.comment ? (
        <p className="company-review-card__comment">{review.comment}</p>
      ) : (
        <p className="company-review-card__comment company-review-card__comment--empty">
          {en ? "No written comment." : "Ứng viên không để lại nhận xét."}
        </p>
      )}
      <ul className="company-review-card__criteria">
        {CRITERIA.map((criterion) => (
          <li key={criterion.key}>
            <span>{en ? criterion.en : criterion.vi}</span>
            <strong>{review[criterion.key]} / 5</strong>
          </li>
        ))}
      </ul>
      {own && onEdit ? (
        <div className="company-review-card__actions">
          <button type="button" className="career-text-link" onClick={onEdit}>
            <PenLine size={15} aria-hidden="true" />
            {en ? "Edit review" : "Sửa đánh giá"}
          </button>
        </div>
      ) : null}
    </article>
  );
}

function ReviewComposer({
  companyId,
  initial,
  editing,
  en,
  onCancel,
  onSaved,
}: {
  companyId: number;
  initial: Draft;
  editing: boolean;
  en: boolean;
  onCancel?: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(initial);
  const [error, setError] = useState("");

  const complete = CRITERIA.every((criterion) => draft[criterion.key] > 0);
  const save = useMutation({
    mutationFn: () => upsertCompanyReview(companyId, draft),
    onSuccess: () => {
      setError("");
      onSaved();
    },
    onError: (cause) => {
      setError(
        cause instanceof ApiError && cause.status === 401
          ? en
            ? "Your session has expired. Please sign in again."
            : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
          : en
            ? "We could not save your review. Please try again."
            : "Không lưu được đánh giá. Vui lòng thử lại.",
      );
    },
  });

  return (
    <form
      className="company-review-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!complete) {
          setError(
            en
              ? "Rate all four criteria before submitting."
              : "Vui lòng chấm điểm cả bốn tiêu chí trước khi gửi.",
          );
          return;
        }
        save.mutate();
      }}
    >
      <div className="company-block__head">
        <h3>{en ? "Your review" : "Đánh giá của bạn"}</h3>
        <p>
          {en
            ? "One review per candidate per company. You can update it whenever your experience changes."
            : "Mỗi ứng viên có một đánh giá cho mỗi công ty và có thể cập nhật bất cứ lúc nào."}
        </p>
      </div>

      <div className="company-review-form__ratings">
        {CRITERIA.map((criterion) => (
          <RatingInput
            key={criterion.key}
            name={criterion.key}
            label={en ? criterion.en : criterion.vi}
            value={draft[criterion.key]}
            disabled={save.isPending}
            onChange={(next) => {
              setDraft((current) => ({ ...current, [criterion.key]: next }));
              setError("");
            }}
          />
        ))}
      </div>

      <label className="company-review-form__comment">
        <span>{en ? "Comment (optional)" : "Nhận xét (không bắt buộc)"}</span>
        <textarea
          value={draft.comment}
          maxLength={MAX_COMMENT}
          rows={4}
          disabled={save.isPending}
          placeholder={
            en
              ? "What worked well, and what could be better?"
              : "Điều gì làm bạn hài lòng hoặc chưa hài lòng?"
          }
          onChange={(event) => {
            setDraft((current) => ({ ...current, comment: event.target.value }));
            setError("");
          }}
        />
        <span className="company-review-form__count">
          {draft.comment.length}/{MAX_COMMENT}
        </span>
      </label>

      {error ? (
        <p className="company-review-form__error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="company-review-form__actions">
        {editing && onCancel ? (
          <button
            type="button"
            className="career-button career-button--outline"
            onClick={onCancel}
            disabled={save.isPending}
          >
            {en ? "Cancel" : "Hủy"}
          </button>
        ) : null}
        <button type="submit" className="career-button" disabled={save.isPending || !complete}>
          {save.isPending ? (
            <Loader2 size={16} className="company-review-spinner" aria-hidden="true" />
          ) : (
            <Star size={16} aria-hidden="true" />
          )}
          {editing
            ? en
              ? "Update review"
              : "Cập nhật đánh giá"
            : en
              ? "Submit review"
              : "Gửi đánh giá"}
        </button>
      </div>
    </form>
  );
}

/**
 * Candidate reviews for one company. Reviews publish immediately; the panel
 * keeps the candidate's own review separate so editing never loses their place.
 */
export function CompanyReviewsPanel({ companyId }: { companyId: number }) {
  const { locale } = useLanguage();
  const en = locale === "en";
  const user = useAuthUser();
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const signedIn = Boolean(user);
  const canWrite = user?.role === "USER";

  const reviewsQuery = useQuery({
    queryKey: ["company-reviews", companyId, page],
    queryFn: ({ signal }) => getCompanyReviews(companyId, { page, size: PAGE_SIZE, signal }),
    enabled: companyId > 0,
    retry: false,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
  });

  const ownQuery = useQuery({
    queryKey: ["candidate-company-review", companyId, user?.id ?? "anonymous"],
    queryFn: ({ signal }) => getOwnCompanyReview(companyId, signal),
    enabled: companyId > 0 && canWrite,
    retry: false,
    staleTime: 30_000,
  });

  const own = ownQuery.data ?? null;
  const initialDraft: Draft = own
    ? {
        environmentRating: own.environmentRating,
        compensationRating: own.compensationRating,
        advancementRating: own.advancementRating,
        managementRating: own.managementRating,
        comment: own.comment ?? "",
      }
    : EMPTY_DRAFT;

  useEffect(() => {
    setPage(0);
    setEditing(false);
    setSavedNotice(false);
  }, [companyId]);

  useEffect(() => {
    setEditing(false);
  }, [own?.id]);

  const data = reviewsQuery.data;
  const summary = data?.summary ?? null;
  const reviews = data?.reviews ?? null;
  const ownId = own?.id ?? null;
  const ownOnPage = Boolean(ownId && reviews?.content.some((review) => review.id === ownId));
  const otherReviews = reviews?.content.filter((review) => review.id !== ownId) ?? [];
  // The own review sits above the list, so the list counts everything else.
  const otherCount = reviews ? Math.max(0, reviews.totalElements - (ownOnPage ? 1 : 0)) : 0;
  const hasOtherReviews = otherCount > 0;

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ["company-reviews", companyId] });
    void client.invalidateQueries({ queryKey: ["candidate-company-review", companyId] });
  };

  const status = reviewsQuery.error instanceof ApiError ? reviewsQuery.error.status : 0;

  return (
    <div
      id="company-panel-danh-gia"
      role="tabpanel"
      aria-labelledby="company-tab-danh-gia"
      className="company-reviews"
    >
      <section
        id="company-reviews"
        className="company-block"
        aria-labelledby="company-reviews-title"
      >
        <div className="company-block__head">
          <h2 id="company-reviews-title">{en ? "Candidate reviews" : "Đánh giá từ ứng viên"}</h2>
          <p>
            {en
              ? "Experiences shared by candidates about this company, including former employees and anonymous reviewers."
              : "Trải nghiệm do ứng viên chia sẻ về công ty, bao gồm ứng viên từng làm việc hoặc ẩn danh."}
          </p>
        </div>

        {reviewsQuery.isError ? (
          <div className="company-reviews-state" role="alert">
            <ShieldAlert size={22} aria-hidden="true" />
            <p>
              {status === 401
                ? en
                  ? "Your session has expired. Please sign in again."
                  : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
                : en
                  ? "Reviews could not be loaded."
                  : "Chưa tải được đánh giá."}
            </p>
            <button
              type="button"
              className="career-button career-button--outline"
              onClick={() => void reviewsQuery.refetch()}
            >
              <RotateCw size={15} aria-hidden="true" />
              {en ? "Try again" : "Thử lại"}
            </button>
          </div>
        ) : !data && reviewsQuery.isPending ? (
          <div className="company-reviews-state" role="status">
            <Loader2 size={20} className="company-review-spinner" aria-hidden="true" />
            <p>{en ? "Loading reviews…" : "Đang tải đánh giá…"}</p>
          </div>
        ) : summary && summary.count > 0 ? (
          <div className="company-review-summary">
            <div className="company-review-summary__score">
              <strong>{summary.overallAverage.toFixed(1)}</strong>
              <Stars
                value={summary.overallAverage}
                label={`${summary.overallAverage.toFixed(1)} / 5`}
              />
              <span>{en ? `${summary.count} reviews` : `${summary.count} đánh giá`}</span>
            </div>
            <SummaryBars summary={summary} en={en} />
          </div>
        ) : (
          <p className="company-block__empty">
            {en
              ? "No candidate has reviewed this company yet."
              : "Chưa có ứng viên nào đánh giá công ty này."}
          </p>
        )}

        {!signedIn ? (
          <div className="company-review-cta">
            <MessageSquareText size={20} aria-hidden="true" />
            <div>
              <h3>{en ? "Share your experience" : "Chia sẻ trải nghiệm của bạn"}</h3>
              <p>
                {en
                  ? "Sign in with a candidate account to review this company."
                  : "Đăng nhập bằng tài khoản ứng viên để đánh giá công ty này."}
              </p>
            </div>
            <Link
              to="/login"
              search={{
                role: "candidate",
                next: `/companies/${companyId}?tab=danh-gia`,
              }}
              className="career-button"
            >
              {en ? "Sign in to review" : "Đăng nhập để đánh giá"}
            </Link>
          </div>
        ) : canWrite ? (
          savedNotice ? (
            <p className="company-review-form__success" role="status">
              {en ? "Your review was saved." : "Đã lưu đánh giá của bạn."}
            </p>
          ) : null
        ) : null}

        {canWrite ? (
          own && !editing ? (
            <div className="company-review-own">
              <ReviewCard
                review={own}
                locale={locale}
                en={en}
                own
                onEdit={() => {
                  setEditing(true);
                  setSavedNotice(false);
                }}
              />
            </div>
          ) : ownQuery.isPending ? (
            <div className="company-reviews-state" role="status">
              <Loader2 size={20} className="company-review-spinner" aria-hidden="true" />
              <p>{en ? "Loading your review…" : "Đang tải đánh giá của bạn…"}</p>
            </div>
          ) : (
            <ReviewComposer
              key={own?.id ?? "new"}
              companyId={companyId}
              initial={initialDraft}
              editing={Boolean(own)}
              en={en}
              onCancel={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                setSavedNotice(true);
                invalidate();
              }}
            />
          )
        ) : null}

        <div className="company-review-list-head">
          <h3>
            {own
              ? en
                ? "Other reviews"
                : "Đánh giá khác"
              : en
                ? "What candidates say"
                : "Ứng viên nói gì"}
          </h3>
          {reviews ? <span>{en ? `${otherCount} reviews` : `${otherCount} đánh giá`}</span> : null}
        </div>

        {!hasOtherReviews ? (
          <p className="company-block__empty">
            {own
              ? en
                ? "Your review is the first one for this company."
                : "Đánh giá của bạn là đánh giá đầu tiên cho công ty này."
              : en
                ? "No reviews to show yet."
                : "Chưa có đánh giá nào để hiển thị."}
          </p>
        ) : (
          <>
            <ul className="company-review-list">
              {otherReviews.map((review) => (
                <li key={review.id}>
                  <ReviewCard review={review} locale={locale} en={en} />
                </li>
              ))}
            </ul>
            {reviews && reviews.totalPages > 1 ? (
              <AdminPagination
                totalItems={reviews.totalElements}
                page={reviews.pageNumber}
                pageSize={reviews.pageSize}
                itemLabel={en ? "reviews" : "đánh giá"}
                label={en ? "Review pages" : "Phân trang đánh giá"}
                onPageChange={setPage}
                standalone
              />
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
