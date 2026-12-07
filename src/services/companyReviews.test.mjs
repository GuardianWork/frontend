import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTH_SESSION_KEY } from "./auth.ts";
import { getCompanyReviews, getOwnCompanyReview, upsertCompanyReview } from "./companyReviews.ts";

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

const review = {
  id: 9,
  companyId: 203,
  verifiedEmployment: true,
  environmentRating: 4,
  compensationRating: 5,
  advancementRating: 3,
  managementRating: 4,
  overallRating: 4,
  comment: "Đồng nghiệp tốt.",
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z",
};

test("public reviews page parses the summary and paginated reviews", async () => {
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/companies/public/203/reviews?page=0&size=10");
    assert.equal(init.cache, "no-store");
    return Response.json({
      data: {
        summary: {
          count: 1,
          overallAverage: 4,
          environmentAverage: 4,
          compensationAverage: 5,
          advancementAverage: 3,
          managementAverage: 4,
        },
        reviews: {
          content: [review],
          pageNumber: 0,
          pageSize: 10,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      },
    });
  };
  try {
    const page = await getCompanyReviews(203);
    assert.equal(page.summary.overallAverage, 4);
    assert.equal(page.reviews.content[0].comment, "Đồng nghiệp tốt.");
    assert.equal(page.reviews.content[0].verifiedEmployment, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("a removed company returns null instead of failing the panel", async () => {
  globalThis.fetch = async () =>
    Response.json({ status: 404, message: "Not found" }, { status: 404 });
  try {
    assert.equal(await getCompanyReviews(999), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("own review endpoints read null and save four ratings", async () => {
  globalThis.localStorage = session();
  try {
    const calls = [];
    globalThis.fetch = async (url, init = {}) => {
      calls.push([url, init.method ?? "GET", init.body]);
      if (init.method === "PUT") return Response.json({ data: review });
      return Response.json({ data: null });
    };
    assert.equal(await getOwnCompanyReview(203), null);
    const saved = await upsertCompanyReview(203, {
      environmentRating: 4,
      compensationRating: 5,
      advancementRating: 3,
      managementRating: 4,
      comment: "Đồng nghiệp tốt.",
    });
    assert.equal(saved.overallRating, 4);
    assert.deepEqual(calls, [
      ["/api/candidate/companies/203/review", "GET", undefined],
      [
        "/api/candidate/companies/203/review",
        "PUT",
        JSON.stringify({
          environmentRating: 4,
          compensationRating: 5,
          advancementRating: 3,
          managementRating: 4,
          comment: "Đồng nghiệp tốt.",
        }),
      ],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.localStorage;
  }
});

test("a review without the verification flag falls back to unverified", async () => {
  globalThis.fetch = async () =>
    Response.json({
      data: {
        summary: { count: 1 },
        reviews: {
          content: [{ ...review, verifiedEmployment: undefined }],
          pageNumber: 0,
          pageSize: 10,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      },
    });
  try {
    const page = await getCompanyReviews(203);
    assert.equal(page.reviews.content[0].verifiedEmployment, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
