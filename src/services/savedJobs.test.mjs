import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTH_SESSION_KEY } from "./auth.ts";
import {
  getSavedJobCount,
  isJobSaved,
  listSavedJobs,
  parseCollectedJobPage,
  saveJob,
  unsaveJob,
} from "./savedJobs.ts";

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

const job = {
  id: 42,
  company: { id: 101, name: "Alpha" },
  content: { title: "Frontend Engineer" },
  publicationStatus: "PUBLISHED",
  approvedDeadline: null,
  applicationsAvailable: true,
  applicationAvailabilityReason: null,
};

test("parseCollectedJobPage keeps live postings and retires removed ones", () => {
  const page = parseCollectedJobPage(
    {
      content: [
        { jobId: 42, savedAt: "2026-12-01T00:00:00Z", available: true, job },
        { jobId: 77, savedAt: "2026-11-30T00:00:00Z", available: false, job: null },
      ],
      pageNumber: 0,
      pageSize: 10,
      totalElements: 2,
      totalPages: 1,
      first: true,
      last: true,
    },
    "savedAt",
  );
  assert.equal(page.content[0].job?.content.title, "Frontend Engineer");
  assert.equal(page.content[1].available, false);
  assert.equal(page.content[1].job, null);
});

test("saved job endpoints use the authenticated candidate routes", async () => {
  globalThis.localStorage = session();
  try {
    const calls = [];
    globalThis.fetch = async (url, init = {}) => {
      calls.push([url, init.method ?? "GET"]);
      if (url === "/api/candidate/saved-jobs?page=0&size=10") {
        return Response.json({
          data: {
            content: [{ jobId: 42, savedAt: "2026-12-01T00:00:00Z", available: true, job }],
            pageNumber: 0,
            pageSize: 10,
            totalElements: 1,
            totalPages: 1,
            first: true,
            last: true,
          },
        });
      }
      if (url === "/api/candidate/saved-jobs/count") return Response.json({ data: 1 });
      if (url === "/api/candidate/saved-jobs/42/saved") return Response.json({ data: true });
      if (url === "/api/candidate/saved-jobs/42") {
        return Response.json({
          data: { jobId: 42, savedAt: "2026-12-01T00:00:00Z", available: true, job },
        });
      }
      return Response.json({ data: null });
    };

    assert.equal((await listSavedJobs()).totalElements, 1);
    assert.equal(await getSavedJobCount(), 1);
    assert.equal(await isJobSaved(42), true);
    assert.equal((await saveJob(42)).jobId, 42);
    await unsaveJob(42);
    assert.deepEqual(calls, [
      ["/api/candidate/saved-jobs?page=0&size=10", "GET"],
      ["/api/candidate/saved-jobs/count", "GET"],
      ["/api/candidate/saved-jobs/42/saved", "GET"],
      ["/api/candidate/saved-jobs/42", "POST"],
      ["/api/candidate/saved-jobs/42", "DELETE"],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.localStorage;
  }
});
