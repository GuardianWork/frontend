import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTH_SESSION_KEY } from "./auth.ts";
import {
  clearRecentlyViewed,
  getRecentlyViewedCount,
  listRecentlyViewedJobs,
  recordRecentlyViewed,
} from "./recentlyViewed.ts";

const originalFetch = globalThis.fetch;

function session() {
  return {
    getItem: (key) =>
      key === AUTH_SESSION_KEY
        ? JSON.stringify({
            accessToken: "candidate-access",
            refreshToken: "refresh",
            expiresAt: Date.now() + 60000,
          })
        : null,
  };
}

test("recently viewed endpoints record views and clear history", async () => {
  globalThis.localStorage = session();
  try {
    const calls = [];
    globalThis.fetch = async (url, init = {}) => {
      calls.push([url, init.method ?? "GET"]);
      if (url.startsWith("/api/candidate/recently-viewed?")) {
        return Response.json({
          data: {
            content: [
              {
                jobId: 42,
                viewedAt: "2026-12-01T00:00:00Z",
                available: true,
                job: {
                  id: 42,
                  company: { id: 101, name: "Alpha" },
                  content: { title: "Frontend Engineer" },
                  publicationStatus: "PUBLISHED",
                  approvedDeadline: null,
                  applicationsAvailable: true,
                  applicationAvailabilityReason: null,
                },
              },
            ],
            pageNumber: 0,
            pageSize: 10,
            totalElements: 1,
            totalPages: 1,
            first: true,
            last: true,
          },
        });
      }
      if (url === "/api/candidate/recently-viewed/count") return Response.json({ data: 1 });
      return Response.json({ data: null });
    };

    const page = await listRecentlyViewedJobs();
    assert.equal(page.content[0].at, "2026-12-01T00:00:00Z");
    assert.equal(await getRecentlyViewedCount(), 1);
    await recordRecentlyViewed(42);
    await clearRecentlyViewed();
    assert.deepEqual(calls, [
      ["/api/candidate/recently-viewed?page=0&size=10", "GET"],
      ["/api/candidate/recently-viewed/count", "GET"],
      ["/api/candidate/recently-viewed/42", "POST"],
      ["/api/candidate/recently-viewed", "DELETE"],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.localStorage;
  }
});
