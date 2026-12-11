import { apiRequest, ApiError } from "./api.ts";
import { authenticatedRequest } from "./auth.ts";
import type { ApiPage } from "./publicJobs.ts";

export interface CompanyReviewRatings {
  environmentRating: number;
  compensationRating: number;
  advancementRating: number;
  managementRating: number;
}

export interface CompanyReview extends CompanyReviewRatings {
  id: number;
  companyId: number;
  /** True only when the candidate was hired at the company (HIRED application). */
  verifiedEmployment: boolean;
  overallRating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyReviewSummary {
  count: number;
  overallAverage: number;
  environmentAverage: number;
  compensationAverage: number;
  advancementAverage: number;
  managementAverage: number;
}

export interface CompanyReviewsPage {
  summary: CompanyReviewSummary;
  reviews: ApiPage<CompanyReview>;
}

function rating(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(5, Math.max(0, number)) : 0;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function optionalText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function parseReview(value: unknown): CompanyReview {
  const review = value as Partial<CompanyReview> | null;
  if (!review || !Number.isSafeInteger(review.id)) {
    throw new ApiError("Phản hồi đánh giá không hợp lệ. Vui lòng thử lại.", 500);
  }
  return {
    id: Number(review.id),
    companyId: Number(review.companyId ?? 0),
    verifiedEmployment: review.verifiedEmployment === true,
    environmentRating: rating(review.environmentRating),
    compensationRating: rating(review.compensationRating),
    advancementRating: rating(review.advancementRating),
    managementRating: rating(review.managementRating),
    overallRating: rating(review.overallRating),
    comment: optionalText(review.comment),
    createdAt: text(review.createdAt),
    updatedAt: text(review.updatedAt),
  };
}

function parseSummary(value: unknown): CompanyReviewSummary {
  const summary = value as Partial<CompanyReviewSummary> | null;
  return {
    count: Math.max(0, Number(summary?.count ?? 0)),
    overallAverage: rating(summary?.overallAverage),
    environmentAverage: rating(summary?.environmentAverage),
    compensationAverage: rating(summary?.compensationAverage),
    advancementAverage: rating(summary?.advancementAverage),
    managementAverage: rating(summary?.managementAverage),
  };
}

function parsePage(value: unknown): ApiPage<CompanyReview> {
  const page = value as Partial<ApiPage<unknown>> | null;
  if (!page || !Array.isArray(page.content)) {
    throw new ApiError("Phản hồi đánh giá không hợp lệ. Vui lòng thử lại.", 500);
  }
  return {
    content: page.content.map(parseReview),
    pageNumber: Number(page.pageNumber ?? 0),
    pageSize: Number(page.pageSize ?? page.content.length),
    totalElements: Number(page.totalElements ?? page.content.length),
    totalPages: Number(page.totalPages ?? 1),
    first: Boolean(page.first),
    last: Boolean(page.last),
  };
}

/** Public reviews for a visible company. A removed company yields `null`. */
export async function getCompanyReviews(
  companyId: number,
  options: { page?: number; size?: number; signal?: AbortSignal } = {},
): Promise<CompanyReviewsPage | null> {
  const params = new URLSearchParams({
    page: String(options.page ?? 0),
    size: String(options.size ?? 10),
  });
  try {
    const data = (await apiRequest(`/companies/public/${companyId}/reviews?${params.toString()}`, {
      signal: options.signal,
      cache: "no-store",
    })) as { summary?: unknown; reviews?: unknown };
    return { summary: parseSummary(data?.summary), reviews: parsePage(data?.reviews) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** The signed-in candidate's own review, or `null` when they have not written one. */
export async function getOwnCompanyReview(
  companyId: number,
  signal?: AbortSignal,
): Promise<CompanyReview | null> {
  const data = await authenticatedRequest(`/candidate/companies/${companyId}/review`, {
    signal,
    cache: "no-store",
  });
  return data == null ? null : parseReview(data);
}

export async function upsertCompanyReview(
  companyId: number,
  input: CompanyReviewRatings & { comment: string },
): Promise<CompanyReview> {
  return parseReview(
    await authenticatedRequest(`/candidate/companies/${companyId}/review`, {
      method: "PUT",
      body: JSON.stringify({
        environmentRating: input.environmentRating,
        compensationRating: input.compensationRating,
        advancementRating: input.advancementRating,
        managementRating: input.managementRating,
        comment: input.comment,
      }),
    }),
  );
}
