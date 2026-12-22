import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { AUTH_SESSION_KEY } from "./auth.ts";
import { askLegalQuestion } from "./legalChat.ts";
const originalFetch = globalThis.fetch;
const report = {
  schemaVersion: "1",
  mode: "crawler",
  profile: "jd-local-v1",
  legalSnapshot: "labor-test",
  asOfDate: "2026-11-14",
  model: "test-provider",
  status: "ANSWERED",
  answer: "Grounded answer",
  warnings: ["Verify applicability"],
  citations: [
    {
      nodeId: "doc:139264:art:25",
      label: "Điều 25",
      documentNumber: "45/2019/QH14",
      quote: "Source quote",
      quoteGrounded: true,
      effectiveStatus: "",
      applicability: "UNVERIFIED",
    },
  ],
};
beforeEach(() => {
  globalThis.localStorage = {
    getItem: (key) =>
      key === AUTH_SESSION_KEY
        ? JSON.stringify({
            accessToken: "chat-access",
            refreshToken: "refresh",
            expiresAt: Date.now() + 60000,
          })
        : null,
  };
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  delete globalThis.localStorage;
});
test("legal chat uses authenticated backend and only sends the independent question", async () => {
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/candidates/me/legal-chat");
    assert.equal(init.headers.Authorization, "Bearer chat-access");
    assert.deepEqual(JSON.parse(init.body), { question: "Thử việc?" });
    return Response.json({ status: 200, data: report });
  };
  assert.deepEqual(await askLegalQuestion("Thử việc?"), {
    ...report,
    citations: [{ ...report.citations[0], lookupDate: report.asOfDate }],
  });
});
test("stub, malformed citations and empty model answers never become successful AI answers", async () => {
  for (const data of [
    { ...report, mode: "stub" },
    { ...report, answer: "" },
    { ...report, citations: [] },
    { ...report, citations: [{ ...report.citations[0], quoteGrounded: false }] },
  ]) {
    globalThis.fetch = async () => Response.json({ status: 200, data });
    await assert.rejects(askLegalQuestion("Thử việc?"), /không hợp lệ/);
  }
});
test("provider outage is exposed instead of replaced with sample text", async () => {
  globalThis.fetch = async () =>
    Response.json({ status: 503, message: "LEGAL_CHAT_UNAVAILABLE", data: null }, { status: 503 });
  await assert.rejects(askLegalQuestion("Thử việc?"), (error) => error.status === 503);
});
test("dated evidence uses the report day and an exclusive version end", async () => {
  for (const [day, start, end, status, expected] of [
    ["2025-12-31", "2021-01-01", "2026-01-01", "AVAILABLE", "AVAILABLE"],
    ["2026-01-01", "2026-01-01", null, "AVAILABLE", "AVAILABLE"],
    ["2025-12-31", "2021-01-01", "2026-01-01", "MARKER_NOT_FOUND", "MARKER_NOT_FOUND"],
    ["2026-01-01", "2021-01-01", "2026-01-01", "AVAILABLE", "INCONSISTENT_VERSION"],
    ["2026-01-01", "2026-02-29", null, "AVAILABLE", "INCONSISTENT_VERSION"],
    ["2026-01-01", "2026-01-01", null, "UNKNOWN_CODE", "INCONSISTENT_VERSION"],
    ["2026-01-01", "2026-01-01", null, "RECONSTRUCTED", "RECONSTRUCTED"],
  ]) {
    const citation = {
      ...report.citations[0],
      availability: status,
      versionValidFrom: start,
      versionValidTo: end,
    };
    globalThis.fetch = async () =>
      Response.json({ data: { ...report, asOfDate: day, citations: [citation] } });
    const [actual] = (await askLegalQuestion("Tra cứu")).citations;
    assert.equal(actual.lookupDate, day);
    assert.equal(actual.availability, expected);
    assert.equal(actual.versionValidFrom, expected === "INCONSISTENT_VERSION" ? null : start);
    assert.equal(actual.applicability, "UNVERIFIED");
  }
});

test("GW-152 keeps document and article metadata for references without a quotation", async () => {
  const reference = {
    nodeId: "doc:139264:art:17",
    label: "Điều 17",
    documentNumber: "45/2019/QH14",
    sourceUrl: "https://vbpl.vn/van-ban/chi-tiet/139264",
    htmlId: "de39de50-315d-11f1-88bf-c3003d76fa60",
    versionId: "doc:139264:art:17",
    versionValidFrom: "2026-01-01",
    versionValidTo: null,
    availability: "AVAILABLE",
    applicability: "UNVERIFIED",
  };
  globalThis.fetch = async () => Response.json({ data: { ...report, citations: [reference] } });
  const result = await askLegalQuestion("Điều 17?");
  assert.deepEqual(result.citations, [{ ...reference, lookupDate: report.asOfDate }]);
  assert.deepEqual(result.warnings, report.warnings);
});

test("a historical question cannot use a response for another day", async () => {
  const asOfDate = "2018-06-01";
  globalThis.fetch = async (url, init) => {
    assert.deepEqual(JSON.parse(init.body), { question: "Thử việc?", asOfDate });
    return Response.json({ data: report });
  };
  await assert.rejects(askLegalQuestion("Thử việc?", undefined, asOfDate), /không hợp lệ/);
});
