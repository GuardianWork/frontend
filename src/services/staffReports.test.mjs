import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTH_SESSION_KEY } from "./auth.ts";
import {
  downloadStaffReportEvidence,
  getStaffReport,
  listStaffReports,
  parseStaffReportDetail,
  parseStaffReportPage,
  splitReportComplaint,
  updateStaffReportStatus,
} from "./staffReports.ts";

const originalFetch = globalThis.fetch;

function session() {
  return {
    getItem: (key) =>
      key === AUTH_SESSION_KEY
        ? JSON.stringify({
            accessToken: "staff-access",
            refreshToken: "refresh",
            expiresAt: Date.now() + 60000,
          })
        : null,
  };
}

const summary = {
  id: 12,
  targetType: "JOB",
  targetId: "9001",
  status: "OPEN",
  createdAt: "2026-12-05T03:00:00Z",
  complaint: "Lý do: Lừa đảo hoặc thu phí ứng viên\n\nYêu cầu đặt cọc 2 triệu.",
  targetLabel: "Chuyên viên điều phối kho lạnh",
  targetAvailable: true,
};

test("complaints split the candidate reason from the free-text details", () => {
  assert.deepEqual(splitReportComplaint(summary.complaint), {
    reason: "Lừa đảo hoặc thu phí ứng viên",
    details: "Yêu cầu đặt cọc 2 triệu.",
  });
  assert.deepEqual(splitReportComplaint("Tin này sai sự thật"), {
    reason: null,
    details: "Tin này sai sự thật",
  });
});

test("page and detail parsers reject malformed reports", () => {
  const page = parseStaffReportPage({
    content: [summary],
    pageNumber: 0,
    pageSize: 20,
    totalElements: 1,
    totalPages: 1,
  });
  assert.equal(page.content[0].targetLabel, "Chuyên viên điều phối kho lạnh");

  const detail = parseStaffReportDetail({
    ...summary,
    reporter: { userId: 1, displayName: "Nguyễn Văn An" },
    processingOutcome: null,
    evidence: [
      {
        id: "c2b1e3ac-1f6f-4cf0-9c0e-1f9f5c2a7d11",
        filename: "proof.pdf",
        contentType: "application/pdf",
        sizeBytes: 1200,
        available: true,
      },
    ],
  });
  assert.equal(detail.reporter?.displayName, "Nguyễn Văn An");
  assert.equal(detail.evidence[0].filename, "proof.pdf");

  assert.throws(() =>
    parseStaffReportPage({ content: [{ ...summary, status: "DONE" }], pageNumber: 0 }),
  );
  assert.throws(() =>
    parseStaffReportDetail({
      ...summary,
      evidence: "none",
      reporter: null,
      processingOutcome: null,
    }),
  );
});

test("staff report endpoints list, read, triage and download evidence", async () => {
  globalThis.localStorage = session();
  try {
    const calls = [];
    globalThis.fetch = async (url, init = {}) => {
      calls.push([url, init.method ?? "GET", init.body]);
      if (url.startsWith("/api/staff/reports?")) {
        return Response.json({
          data: {
            content: [summary],
            pageNumber: 0,
            pageSize: 20,
            totalElements: 1,
            totalPages: 1,
          },
        });
      }
      if (url === "/api/staff/reports/12" && (init.method ?? "GET") === "PATCH") {
        return Response.json({
          data: {
            ...summary,
            status: "RESOLVED",
            reporter: { userId: 1, displayName: "Nguyễn Văn An" },
            processingOutcome: "Đã xác minh",
            evidence: [],
          },
        });
      }
      if (url === "/api/staff/reports/12") {
        return Response.json({
          data: {
            ...summary,
            reporter: { userId: 1, displayName: "Nguyễn Văn An" },
            processingOutcome: null,
            evidence: [],
          },
        });
      }
      if (url === "/api/staff/reports/12/evidence/ev-1") {
        return new Response(new Blob(["proof"]), { status: 200 });
      }
      return Response.json({ message: "not found" }, { status: 404 });
    };

    const page = await listStaffReports({ status: "OPEN", targetType: "JOB" });
    assert.equal(page.totalElements, 1);
    assert.equal((await getStaffReport(12)).id, 12);
    const updated = await updateStaffReportStatus(12, {
      status: "RESOLVED",
      processingOutcome: "  Đã xác minh  ",
    });
    assert.equal(updated.status, "RESOLVED");
    assert.equal(updated.processingOutcome, "Đã xác minh");
    assert.equal(await (await downloadStaffReportEvidence(12, "ev-1")).text(), "proof");

    assert.deepEqual(calls, [
      ["/api/staff/reports?status=OPEN&targetType=JOB&page=0&size=20", "GET", undefined],
      ["/api/staff/reports/12", "GET", undefined],
      [
        "/api/staff/reports/12",
        "PATCH",
        JSON.stringify({ status: "RESOLVED", processingOutcome: "Đã xác minh" }),
      ],
      ["/api/staff/reports/12/evidence/ev-1", "GET", undefined],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.localStorage;
  }
});
