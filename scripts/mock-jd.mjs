// Local recruiter demo only. These two fixed examples are not a legal analysis service.
const examples = [
  {
    spanText: "Công ty giữ bản chính CCCD trong suốt thời gian làm việc.",
    explanation: "Cần kiểm tra yêu cầu giữ bản chính CCCD của nhân viên.",
    quote: "1. Giữ bản chính giấy tờ tùy thân, văn bằng, chứng chỉ của người lao động.",
  },
  {
    spanText: "Ứng viên phải đặt cọc 3.000.000 đồng để bảo đảm thực hiện hợp đồng.",
    explanation:
      "Cần đối chiếu yêu cầu đặt cọc trước khi nhận việc với quy định về bảo đảm thực hiện hợp đồng.",
    quote:
      "2. Yêu cầu người lao động phải thực hiện biện pháp bảo đảm bằng tiền hoặc tài sản khác cho việc thực hiện hợp đồng lao động.",
  },
];

export function createDemoJob() {
  const createdAt = "2026-12-01T03:00:00Z";
  return {
    id: 9118,
    companyId: 100,
    creatorUserId: 5,
    version: 1,
    status: "DRAFT",
    ownerResponsible: true,
    needsReassignment: false,
    assignments: [],
    applicationCount: 0,
    availableActions: ["SAVE_DRAFT"],
    publishedRevisionId: null,
    createdAt,
    updatedAt: createdAt,
    workingRevision: {
      id: 9119,
      version: 1,
      revisionNumber: 1,
      state: "DRAFT",
      createdAt,
      content: {
        title: "Nhân viên bảo vệ · JD mẫu",
        location: "TP. Hồ Chí Minh",
        employmentType: "FULL_TIME",
        workArrangement: "ONSITE",
        description: [
          "Kiểm soát người ra vào tòa nhà, tuần tra theo ca và bàn giao sổ trực.",
          ...examples.map(({ spanText }) => spanText),
          "Công ty cấp đồng phục và hướng dẫn nghiệp vụ trước khi nhận ca.",
        ].join("\n\n"),
      },
    },
  };
}

export function demoAnalysis(revision) {
  const analysisText = revision.content.description ?? "";
  const findings = examples.flatMap(({ spanText, explanation, quote }, index) => {
    const offset = analysisText.indexOf(spanText);
    if (offset < 0) return [];
    const start = Array.from(analysisText.slice(0, offset)).length;
    return [
      {
        spanText,
        explanation,
        start,
        end: start + Array.from(spanText).length,
        severity: "high",
        verdict: "NEEDS_REVIEW",
        citations: [
          {
            nodeId: "doc:139264:art:17",
            htmlId: "de39de50-315d-11f1-88bf-c3003d76fa60",
            versionId: "doc:139264:art:17",
            versionValidFrom: "2026-01-01",
            versionValidTo: null,
            label: `Khoản ${index + 1} Điều 17`,
            documentNumber: "45/2019/QH14",
            sourceUrl: "https://vbpl.vn/van-ban/chi-tiet/139264",
            quote,
            quoteGrounded: true,
            availability: "AVAILABLE",
            applicability: "UNVERIFIED",
            effectiveStatus: "UNKNOWN",
          },
        ],
      },
    ];
  });
  return {
    revisionId: revision.id,
    revisionVersion: revision.version,
    status: "COMPLETED",
    mode: "crawler",
    outdated: false,
    analysisText,
    asOfDate: "2026-12-01",
    report: {
      schemaVersion: "1",
      outcome: findings.length ? "POTENTIAL_RISKS" : "OUT_OF_SCOPE",
      findings,
      warnings: ["Dữ liệu minh họa. Chỉ hai câu mẫu về giữ CCCD và đặt cọc được đánh dấu."],
    },
  };
}
