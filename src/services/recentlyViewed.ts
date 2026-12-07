import { authenticatedRequest } from "./auth.ts";
import { parseCollectedJobPage, type CollectedJob } from "./savedJobs.ts";
import type { ApiPage } from "./publicJobs.ts";

/** Recently viewed postings are stored per candidate on the server, newest first. */
export async function listRecentlyViewedJobs(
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
  const data = await authenticatedRequest(`/candidate/recently-viewed?${params.toString()}`, {
    signal: options.signal,
    cache: "no-store",
  });
  return parseCollectedJobPage(data, "viewedAt");
}

export async function getRecentlyViewedCount(signal?: AbortSignal): Promise<number> {
  const value = await authenticatedRequest("/candidate/recently-viewed/count", {
    signal,
    cache: "no-store",
  });
  return Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : 0;
}

/** Fire-and-forget from the job detail; a failed record must not block reading. */
export async function recordRecentlyViewed(jobId: number | string): Promise<void> {
  await authenticatedRequest(`/candidate/recently-viewed/${jobId}`, { method: "POST" });
}

export async function clearRecentlyViewed(): Promise<void> {
  await authenticatedRequest("/candidate/recently-viewed", { method: "DELETE" });
}
