import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { AUTH_SESSION_KEY } from "./auth.ts";
import {
  getLatestJobScan,
  requestJobScan,
  requestSharedJobScan,
  scanReadError,
} from "./jobScans.ts";
import { getPublicJobDetail } from "./publicJobs.ts";
import { ApiError } from "./api.ts";
const originalFetch = globalThis.fetch;
const scan = {
  revisionId: 91,
  revisionVersion: 3,
  status: "QUEUED",
  mode: "crawler",
  outdated: false,
  report: null,
  analysisText: null,
  asOfDate: "2026-11-12",
};
beforeEach(() => {
  globalThis.localStorage = {
    removeItem() {},
    getItem: (key) =>
      key === AUTH_SESSION_KEY
        ? JSON.stringify({
            accessToken: "scan-access",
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
test("the shared lookup reads only the selected revision and permits an empty result", async () => {
  const signal = new AbortController().signal;
  let data = null;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "/api/jobs/83/revisions/91/scans/latest?expectedRevisionVersion=3");
    assert.equal(init.method, "GET");
    assert.equal(init.headers.Authorization, "Bearer scan-access");
    assert.equal(init.cache, "no-store");
    assert.equal(init.signal, signal);
    assert.equal(init.body, undefined);
    return Response.json({ data });
  };
  assert.equal(await getLatestJobScan(83, 91, 3, signal), null);
  data = scan;
  assert.equal((await getLatestJobScan(83, 91, 3, signal)).status, "QUEUED");
  data = { ...scan, revisionId: 92 };
  await assert.rejects(getLatestJobScan(83, 91, 3, signal), /không hợp lệ/);
});
test("all audiences initiate and poll with the same authenticated revision POST and unchanged body", async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return Response.json({ data: { ...scan, scanId: 999 } });
  };
  const signal = new AbortController().signal;
  const result = await requestJobScan(83, 91, 3, signal);
  await requestSharedJobScan(83, 91, 3, signal);
  assert.equal("scanId" in result, false);
  assert.equal(result.analysisText, "");
  for (const { url, init } of calls) {
    assert.equal(url, "/api/jobs/83/revisions/91/scans");
    assert.equal(init.method, "POST");
    assert.equal(init.headers.Authorization, "Bearer scan-access");
    assert.equal(init.headers["Content-Type"], "application/json");
    assert.equal(init.body, '{"expectedRevisionVersion":3}');
    assert.equal(init.signal, signal);
    assert.equal(init.cache, "no-store");
  }
});
test("accepts a completed shared report with mode and analysis date on the scan", async () => {
  const report = {
    schemaVersion: "1",
    outcome: "NEEDS_REVIEW",
    warnings: ["Review the supporting evidence."],
    findings: [
      {
        spanText: "Example",
        start: 0,
        end: 7,
        riskType: "TEST",
        severity: "high",
        verdict: "NEEDS_REVIEW",
        explanation: "Review the wording.",
        citations: [],
      },
    ],
  };
  const data = { ...scan, status: "COMPLETED", analysisText: "Example", report };
  globalThis.fetch = async () => Response.json({ data });
  assert.deepEqual(await requestSharedJobScan(83, 91, 3), data);
});
test("rejects missing results, wrong revision, malformed snapshots and incomplete reports", async () => {
  for (const data of [
    null,
    { ...scan, revisionId: 92 },
    { ...scan, analysisText: {} },
    { ...scan, status: "COMPLETED", analysisText: "text", report: null },
    { ...scan, status: "COMPLETED", analysisText: null },
    { ...scan, revisionVersion: -1 },
  ]) {
    globalThis.fetch = async () => Response.json({ data });
    await assert.rejects(requestJobScan(83, 91, 3), /không hợp lệ/);
  }
});
test("a retained scan can have an older association version for unchanged content", async () => {
  globalThis.fetch = async () => Response.json({ data: { ...scan, revisionVersion: 2 } });
  assert.equal((await requestJobScan(83, 91, 3)).revisionVersion, 2);
});
test("HTTP failures propagate for terminal polling and JD recovery", async () => {
  for (const status of [400, 401, 403, 404, 409, 503]) {
    globalThis.fetch = async () => Response.json({ message: "Unavailable" }, { status });
    await assert.rejects(requestJobScan(83, 91, 3), (error) => error.status === status);
  }
});
test("messages identify request, login, access, version and availability recovery", () => {
  for (const [status, pattern] of [
    [400, /tham số/],
    [401, /đăng nhập lại/],
    [403, /Không thể truy cập JD/],
    [404, /Không thể truy cập JD/],
    [409, /Phiên bản tin đã thay đổi/],
    [503, /chưa khả dụng/],
  ])
    assert.match(scanReadError(new ApiError("error", status)), pattern);
});
test("stored reports preserve the original day and version metadata for each citation", async () => {
  const citation = {
    nodeId: "doc:139264:art:5",
    label: "Điều 5 · Khoản 1 · Điểm a",
    documentNumber: "45/2019/QH14",
    quote: "Example",
    quoteGrounded: true,
    effectiveStatus: "",
    applicability: "UNVERIFIED",
    versionId: "doc:139264:art:5@2021-01-01",
    versionValidFrom: "2021-01-01",
    versionValidTo: "2026-01-01",
    availability: "AVAILABLE",
    htmlId: "de39de50-315d-11f1-88bf-c3003d76fa60",
    sourceUrl: "https://vbpl.vn/van-ban/chi-tiet/139264",
  };
  const reference = { ...citation };
  delete reference.quote;
  delete reference.quoteGrounded;
  delete reference.effectiveStatus;
  const finding = {
    spanText: "Example",
    start: 0,
    end: 7,
    severity: "medium",
    verdict: "NEEDS_REVIEW",
    riskType: "TEST",
    explanation: "Review",
    citations: [citation, { ...citation, versionValidTo: "bad date" }, reference],
  };
  const data = {
    ...scan,
    status: "COMPLETED",
    asOfDate: "2025-12-31",
    analysisText: "Example",
    report: { schemaVersion: "1", outcome: "NEEDS_REVIEW", warnings: [], findings: [finding] },
  };
  globalThis.fetch = async () => Response.json({ data });
  const stored = await getLatestJobScan(83, 91, 3);
  const [valid, invalid] = stored.report.findings[0].citations;
  assert.deepEqual(valid, { ...citation, lookupDate: data.asOfDate });
  assert.equal(invalid.availability, "INCONSISTENT_VERSION");
  assert.equal(invalid.versionValidTo, null);
  const requested = await requestSharedJobScan(83, 91, 3);
  globalThis.fetch = async () =>
    Response.json({
      data: {
        content: { description: "Example" },
        aiAnalysis: { ...data, completedAt: "2025-12-31T10:00:00Z" },
      },
    });
  const published = (await getPublicJobDetail(83)).aiAnalysis;
  for (const result of [stored, requested, published]) {
    assert.deepEqual(result.report.findings[0].citations[2], {
      ...reference,
      lookupDate: data.asOfDate,
    });
  }
});

test("a mismatched shared scan is neither reused nor accepted from a new request", async () => {
  const asOfDate = "2018-06-01";
  globalThis.fetch = async (url, init) => {
    if (init.method === "GET")
      assert.equal(
        url,
        "/api/jobs/83/revisions/91/scans/latest?expectedRevisionVersion=3&asOfDate=" + asOfDate,
      );
    else assert.deepEqual(JSON.parse(init.body), { expectedRevisionVersion: 3, asOfDate });
    return Response.json({ data: scan });
  };
  assert.equal(await getLatestJobScan(83, 91, 3, undefined, asOfDate), null);
  await assert.rejects(requestSharedJobScan(83, 91, 3, undefined, asOfDate), /không khớp/);
});
