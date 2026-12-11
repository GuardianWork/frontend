import { authenticatedRequest } from "./auth.ts";
import { ApiError } from "./api.ts";
import type { ApiPage, PublicJobSearchResult } from "./publicJobs.ts";

/**
 * Candidate job collections.
 *
 * Saved jobs keep only the reference to the live posting: rows whose posting has
 * left the public catalogue come back as `available: false` with no job payload,
 * so the screen can retire them without inventing a snapshot.
 */
export interface CollectedJob {
  jobId: number;
  /** When the candidate saved or last viewed the posting. */
  at: string;
  available: boolean;
  job: PublicJobSearchResult | null;
}

function parseJob(value: unknown): PublicJobSearchResult | null {
  if (!value || typeof value !== "object") return null;
  const job = value as Partial<PublicJobSearchResult>;
  if (!Number.isSafeInteger(job.id) || !job.company || typeof job.company.name !== "string") {
    return null;
  }
  if (!job.content || typeof job.content !== "object" || Array.isArray(job.content)) return null;
  return {
    id: Number(job.id),
    company: {
      id: Number(job.company.id ?? 0),
      name: job.company.name,
    },
    content: job.content,
    publicationStatus: String(job.publicationStatus ?? ""),
    approvedDeadline: job.approvedDeadline ?? null,
    applicationsAvailable: job.applicationsAvailable !== false,
    applicationAvailabilityReason: job.applicationAvailabilityReason ?? null,
  };
}

export function parseCollectedJob(value: unknown, timeKey: "savedAt" | "viewedAt"): CollectedJob {
  const entry = value as Record<string, unknown> | null;
  if (!entry || !Number.isSafeInteger(entry.jobId)) {
    throw new ApiError("Phản hồi danh sách việc làm không hợp lệ. Vui lòng thử lại.", 500);
  }
  const job = parseJob(entry.job);
  return {
    jobId: Number(entry.jobId),
    at: typeof entry[timeKey] === "string" ? entry[timeKey] : "",
    available: entry.available === true && job !== null,
    job,
  };
}

export function parseCollectedJobPage(
  value: unknown,
  timeKey: "savedAt" | "viewedAt",
): ApiPage<CollectedJob> {
  const page = value as Partial<ApiPage<unknown>> | null;
  if (!page || !Array.isArray(page.content)) {
    throw new ApiError("Phản hồi danh sách việc làm không hợp lệ. Vui lòng thử lại.", 500);
  }
  return {
    content: page.content.map((entry) => parseCollectedJob(entry, timeKey)),
    pageNumber: Number(page.pageNumber ?? 0),
    pageSize: Number(page.pageSize ?? page.content.length),
    totalElements: Number(page.totalElements ?? page.content.length),
    totalPages: Number(page.totalPages ?? 1),
    first: Boolean(page.first),
    last: Boolean(page.last),
  };
}

function parseCount(value: unknown): number {
  if (!Number.isSafeInteger(value) || Number(value) < 0) return 0;
  return Number(value);
}

export async function listSavedJobs(
  options: {
    page?: number;
    size?: number;
    signal?: AbortSignal;
  } = {},
): Promise<ApiPage<CollectedJob>> {
  const params = new URLSearchParams({
    page: String(options.page ?? 0),
    size: String(options.size ?? 10),
  });
  const data = await authenticatedRequest(`/candidate/saved-jobs?${params.toString()}`, {
    signal: options.signal,
    cache: "no-store",
  });
  return parseCollectedJobPage(data, "savedAt");
}

export async function getSavedJobCount(signal?: AbortSignal): Promise<number> {
  return parseCount(
    await authenticatedRequest("/candidate/saved-jobs/count", { signal, cache: "no-store" }),
  );
}

export async function isJobSaved(jobId: number | string, signal?: AbortSignal): Promise<boolean> {
  return (
    (await authenticatedRequest(`/candidate/saved-jobs/${jobId}/saved`, {
      signal,
      cache: "no-store",
    })) === true
  );
}

export async function saveJob(jobId: number | string): Promise<CollectedJob> {
  return parseCollectedJob(
    await authenticatedRequest(`/candidate/saved-jobs/${jobId}`, { method: "POST" }),
    "savedAt",
  );
}

export async function unsaveJob(jobId: number | string): Promise<void> {
  await authenticatedRequest(`/candidate/saved-jobs/${jobId}`, { method: "DELETE" });
}
