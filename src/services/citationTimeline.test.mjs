import assert from "node:assert/strict";
import test from "node:test";
import { normalizeTimeline } from "./citationTimeline.ts";
import { datedScanReport } from "./jobScans.ts";
import { historical, laws } from "../../tests/fixtures/legalTimeline.ts";

test("document intervals exclude the switch date while historical references include it", () => {
  for (const [day, index] of [
    ["1994-12-31", -1],
    ["1995-01-01", 0],
    ["2013-04-30", 0],
    ["2013-05-01", 1],
    ["2020-12-31", 1],
    ["2021-01-01", 2],
  ]) {
    for (const document of laws) {
      const result = normalizeTimeline({ document, historicalReferences: [historical] }, day);
      assert.equal(result.document, document === laws[index] ? document : null);
      assert.equal(result.historicalReferences.length, index >= 1 ? 1 : 0);
    }
  }
});

test("invalid optional fields cannot create citations or change a finding verdict", () => {
  const report = {
    document: { ...laws[2], title: {} },
    historicalReferences: [
      null,
      ...[
        { index: -1 },
        { index: 1 },
        { index: 0.5 },
        { quote: " " },
        { purpose: "CURRENT" },
        { nodeId: "doc:other:art:1" },
        { document: laws[2] },
      ].map((patch) => ({ ...historical, ...patch })),
      historical,
    ],
    findings: [{ verdict: "NEEDS_REVIEW", citations: [], historicalReferences: [{}] }],
  };
  const result = datedScanReport(report, "2023-06-01");
  assert.equal(result.document, null);
  assert.deepEqual(result.historicalReferences, [historical]);
  assert.deepEqual(result.findings, [
    { verdict: "NEEDS_REVIEW", citations: [], historicalReferences: [historical] },
  ]);
  assert.deepEqual(normalizeTimeline({ historicalReferences: {} }, "2023-06-01"), {
    historicalReferences: [],
  });
});
