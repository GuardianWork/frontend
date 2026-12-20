import { createDemoJob, demoAnalysis } from "./mock-jd.mjs";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

export const MOCK_PASSWORD = "Guardian123!";
export const MOCK_ACCOUNTS = [
  {
    id: 1,
    username: "candidate_demo",
    email: "candidate@example.test",
    firstName: "An",
    lastName: "Nguyễn",
    role: "USER",
    phone: "+84987654321",
  },
  {
    id: 2,
    username: "recruiter_demo",
    email: "recruiter@example.test",
    firstName: "Linh",
    lastName: "Trần",
    role: "USER",
  },
  {
    id: 3,
    username: "owner_demo",
    email: "owner@example.test",
    firstName: "Minh",
    lastName: "Lê",
    role: "USER",
  },
  {
    id: 4,
    username: "admin_demo",
    email: "admin@example.test",
    firstName: "Quản trị",
    lastName: "Nguyễn",
    role: "STAFF",
  },
  {
    id: 5,
    username: "jd_demo",
    email: "jd@example.test",
    firstName: "Hà",
    lastName: "Trần",
    role: "USER",
  },
];

/** In-memory fixtures, available only through npm run dev:mock. */
export function createMockApiServer() {
  const users = MOCK_ACCOUNTS.map((user) => ({
    ...user,
    emailVerified: true,
    password: MOCK_PASSWORD,
  }));
  const candidateProfiles = new Map();
  const candidateCvs = new Map();
  const cvAssets = new Map();
  const candidateApplications = new Map([
    [
      1,
      [
        {
          id: "app-01",
          jobId: 42,
          jobTitle: "Kỹ sư Backend (Go)",
          companyId: 101,
          companyName: "Công ty TNHH Giải Pháp Alpha",
          status: "UNDER_REVIEW",
          appliedAt: "2026-10-30T09:00:00Z",
          cvFileName: "Nguyen_Van_An_Backend_CV_2026.pdf",
          location: "TP. Hồ Chí Minh",
          workMode: "ONSITE",
          deadline: "2026-11-30",
          version: 1,
          canViewCv: true,
          reviewWindowEndsAt: null,
          inactivityDeadline: "2026-11-29T09:00:00Z",
        },
        {
          id: "app-02",
          jobId: 18,
          jobTitle: "Chuyên viên Phân tích Dữ liệu",
          companyId: 102,
          companyName: "Công ty Cổ phần An Phát",
          status: "SHORTLISTED",
          appliedAt: "2026-10-28T04:30:00Z",
          cvFileName: "Nguyen_Van_An_Data_CV_2026.pdf",
          location: "Hà Nội",
          workMode: "HYBRID",
          deadline: "2026-12-15",
        },
        {
          id: "app-03",
          jobId: 27,
          jobTitle: "Trưởng nhóm Kinh doanh",
          companyId: 103,
          companyName: "Tập đoàn Sao Mai",
          status: "REJECTED",
          appliedAt: "2026-10-21T08:15:00Z",
          cvFileName: "Nguyen_Van_An_Sales_CV_2026.pdf",
          location: "TP. Hồ Chí Minh",
          workMode: "ONSITE",
          deadline: "2026-10-25",
        },
        {
          id: "app-04",
          jobId: 35,
          jobTitle: "Kỹ sư DevOps",
          companyId: 104,
          companyName: "GuardianWork VN",
          status: "UNDER_REVIEW",
          appliedAt: "2026-10-18T03:20:00Z",
          cvFileName: "Nguyen_Van_An_DevOps_CV_2026.pdf",
          location: "TP. Hồ Chí Minh",
          workMode: "REMOTE",
          deadline: "2026-11-20",
        },
        {
          id: "app-05",
          jobId: 51,
          jobTitle: "Chuyên viên Nhân sự",
          companyId: 105,
          companyName: "Công ty TNHH Thương mại Minh Long",
          status: "SUBMITTED",
          appliedAt: "2026-10-12T10:45:00Z",
          cvFileName: "Nguyen_Van_An_HR_CV_2026.pdf",
          location: "Hà Nội",
          workMode: "ONSITE",
          deadline: "2026-11-10",
        },
        {
          id: "app-06",
          jobId: 63,
          jobTitle: "Kế toán tổng hợp",
          companyId: 106,
          companyName: "Công ty TNHH Dịch vụ Tài chính Bình Minh",
          status: "SUBMITTED",
          appliedAt: "2026-10-05T02:10:00Z",
          cvFileName: "Nguyen_Van_An_Finance_CV_2026.pdf",
          location: "Đà Nẵng",
          workMode: "ONSITE",
          deadline: "2026-12-01",
        },
        {
          id: "app-07",
          jobId: 72,
          jobTitle: "Chuyên viên Tiếp thị",
          companyId: 107,
          companyName: "Công ty Cổ phần Truyền thông Mộc",
          status: "WITHDRAWN",
          appliedAt: "2026-09-29T07:00:00Z",
          cvFileName: "Nguyen_Van_An_Marketing_CV_2026.pdf",
          location: "TP. Hồ Chí Minh",
          workMode: "HYBRID",
          deadline: "2026-10-15",
        },
        {
          id: "app-08",
          jobId: 88,
          jobTitle: "Quản lý Vận hành",
          companyId: 108,
          companyName: "Công ty TNHH Vận tải Đông Dương",
          status: "REJECTED",
          appliedAt: "2026-09-20T11:25:00Z",
          cvFileName: "Nguyen_Van_An_Operations_CV_2026.pdf",
          location: "Bình Dương",
          workMode: "ONSITE",
          deadline: "2026-11-05",
        },
        {
          id: "app-09",
          jobId: 93,
          jobTitle: "Chuyên viên Chăm sóc Khách hàng",
          companyId: 109,
          companyName: "Công ty Cổ phần Bán lẻ Hòa Bình",
          status: "SUBMITTED",
          appliedAt: "2026-09-14T05:40:00Z",
          cvFileName: "Nguyen_Van_An_Customer_CV_2026.pdf",
          location: "TP. Hồ Chí Minh",
          workMode: "ONSITE",
          deadline: "2026-12-20",
        },
        {
          id: "app-10",
          jobId: 97,
          jobTitle: "Kỹ sư Kiểm thử Phần mềm",
          companyId: 110,
          companyName: "Công ty TNHH Công nghệ Tân Tiến",
          status: "UNDER_REVIEW",
          appliedAt: "2026-09-08T01:55:00Z",
          cvFileName: "Nguyen_Van_An_QA_CV_2026.pdf",
          location: "Hà Nội",
          workMode: "REMOTE",
          deadline: "2026-11-25",
        },
        {
          id: "app-11",
          jobId: 104,
          jobTitle: "Thiết kế Trải nghiệm Người dùng",
          companyId: 111,
          companyName: "Công ty Cổ phần Sáng tạo Vũ trụ",
          status: "SUBMITTED",
          appliedAt: "2026-08-30T09:05:00Z",
          cvFileName: "Nguyen_Van_An_Design_CV_2026.pdf",
          location: "TP. Hồ Chí Minh",
          workMode: "HYBRID",
          deadline: "2026-09-30",
        },
        {
          id: "app-12",
          jobId: 112,
          jobTitle: "Chuyên viên Nội dung",
          companyId: 112,
          companyName: "Công ty Cổ phần Truyền thông Bình Minh",
          status: "INACTIVE",
          appliedAt: "2026-08-15T06:20:00Z",
          cvFileName: "Nguyen_Van_An_Content_CV_2026.pdf",
          location: "TP. Hồ Chí Minh",
          workMode: "HYBRID",
          deadline: "2026-09-15",
          version: 2,
          canViewCv: true,
          reviewWindowEndsAt: null,
          inactivityDeadline: null,
          history: [
            { fromStatus: null, toStatus: "SUBMITTED", occurredAt: "2026-08-15T06:20:00Z" },
            {
              fromStatus: "SUBMITTED",
              toStatus: "UNDER_REVIEW",
              occurredAt: "2026-08-18T03:00:00Z",
            },
            {
              fromStatus: "UNDER_REVIEW",
              toStatus: "INACTIVE",
              occurredAt: "2026-10-15T03:00:00Z",
            },
          ],
        },
      ],
    ],
  ]);
  // Recipient-scoped inbox fixtures, keyed by user id. They mirror the
  // frontend Notification model directly (id, type, category, title, body,
  // createdAt, read, readAt): the frontend renders backend fields as-is, so
  // every fixture ships title + category and no priority/data.
  const candidateNotifications = new Map([
    [
      1,
      [
        {
          id: "111",
          audience: "CANDIDATE",
          type: "APPLICATION_STATUS_CHANGED",
          category: "application",
          companyId: 101,
          companyName: "Công ty TNHH Giải Pháp Alpha",
          jobId: 42,
          applicationId: "app-01",
          title: "Nhà tuyển dụng đã xem hồ sơ của bạn",
          body: "Hồ sơ của bạn đã được Công ty TNHH Giải Pháp Alpha xem xét cho vị trí Kỹ sư Backend (Go).",
          createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
          read: false,
        },
        {
          id: "109",
          audience: "CANDIDATE",
          type: "APPLICATION_STATUS_CHANGED",
          category: "application",
          companyId: 102,
          companyName: "Công ty Cổ phần An Phát",
          jobId: 18,
          applicationId: "app-02",
          title: "Hồ sơ của bạn đang được xem xét",
          body: "Nhà tuyển dụng đang xem xét đơn ứng tuyển Vị trí Phân tích Dữ liệu của bạn.",
          createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
          read: false,
        },
        {
          id: "110",
          audience: "CANDIDATE",
          type: "JOB_MATCHED",
          category: "job",
          companyId: 103,
          companyName: "Tập đoàn Sao Mai",
          jobId: 27,
          title: "Tin tuyển dụng mới phù hợp với bạn",
          body: "3 vị trí Frontend Developer vừa được đăng tại các công ty IT hàng đầu — xem ngay!",
          createdAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
          read: false,
        },
        {
          id: "107",
          audience: "CANDIDATE",
          type: "REWARD_AWARDED",
          category: "reward",
          title: "🎁 Chúc mừng! Bạn đã nhận được 50 điểm thưởng",
          body: "Điểm thưởng được cộng do bạn đã hoàn thành hồ sơ ứng viên. Quy đổi điểm ngay tại mục Phần thưởng.",
          createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
          read: true,
        },
        {
          id: "108",
          audience: "CANDIDATE",
          type: "ANNOUNCEMENT_PUBLISHED",
          category: "announcement",
          title: "Hoàn thiện hồ sơ để nổi bật hơn",
          body: "Hồ sơ hoàn thiện giúp bạn tăng 3x cơ hội được tìm thấy. Thêm kinh nghiệm và kỹ năng ngay.",
          createdAt: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(),
          read: true,
        },
        {
          id: "104",
          audience: "CANDIDATE",
          type: "PROMOTION_LAUNCHED",
          category: "promotion",
          title: "Cơ hội có 100K topup khi tải lên CV!",
          body: "Tải lên CV và hoàn thành khảo sát ngắn để có cơ hội trúng 100K! Xem ngay.",
          createdAt: new Date(Date.now() - 176 * 24 * 3600 * 1000).toISOString(),
          read: true,
        },
        {
          id: "103",
          audience: "CANDIDATE",
          type: "COMMUNITY_CHALLENGE_STARTED",
          category: "community",
          title: "Tham gia thử thách viết với cộng đồng IT!",
          body: "Chia sẻ trải nghiệm thật, tạo dấu ấn riêng trong ngành IT và nhận phần thưởng.",
          createdAt: new Date(Date.now() - 195 * 24 * 3600 * 1000).toISOString(),
          read: false,
        },
        {
          id: "102",
          audience: "CANDIDATE",
          type: "ANNOUNCEMENT_PUBLISHED",
          category: "announcement",
          title: "Công ty nào góp mặt trong Top Công ty IT 2026?",
          body: "Xem ngay Top 30 công ty IT có môi trường làm việc tốt nhất 2026, dựa trên review thật.",
          createdAt: new Date(Date.now() - 231 * 24 * 3600 * 1000).toISOString(),
          read: false,
        },
        {
          id: "101",
          audience: "CANDIDATE",
          type: "REWARD_AWARDED",
          category: "reward",
          title: "Cơ hội cuối nhận 9 triệu",
          body: "Gửi bài lên Story Hub trước 9/3 để kịp tranh giải thưởng hấp dẫn!",
          createdAt: new Date(Date.now() - 247 * 24 * 3600 * 1000).toISOString(),
          read: false,
        },
        {
          id: "105",
          audience: "CANDIDATE",
          type: "ANNOUNCEMENT_PUBLISHED",
          category: "announcement",
          title: "🔥 Story Hub tháng 6 đã bắt đầu!",
          body: "Chia sẻ ngay câu chuyện của bạn để nhận quà hấp dẫn!",
          createdAt: new Date(Date.now() - 147 * 24 * 3600 * 1000).toISOString(),
          read: true,
        },
        {
          id: "106",
          audience: "CANDIDATE",
          type: "REWARD_AWARDED",
          category: "reward",
          title: "🔥 Chia sẻ câu chuyện, rinh tổng thưởng đến 6 triệu",
          body: "Chia sẻ trải nghiệm, câu chuyện của bạn trong 3 thử thách MỚI trên Story Hub và nhận thưởng!",
          createdAt: new Date(Date.now() - 78 * 24 * 3600 * 1000).toISOString(),
          read: false,
        },
      ],
    ],
  ]);
  // Recruiter-facing inbox fixtures. The recruiter and the Company Owner
  // share the same kind of events; each recipient gets its own copy so a
  // read receipt of one does not change the other.
  const recruiterNotifications = [
    {
      id: "203",
      audience: "RECRUITER",
      type: "APPLICATION_WITHDRAWN",
      category: "application",
      companyId: 101,
      companyName: "Công ty TNHH Giải Pháp Alpha",
      jobId: 42,
      applicationId: "app-77",
      title: "Ứng viên đã rút hồ sơ",
      body: "Ứng viên Lê Minh đã rút hồ sơ ứng tuyển vị trí Kỹ sư Backend (Go).",
      createdAt: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
      read: false,
    },
    {
      id: "202",
      audience: "RECRUITER",
      type: "JOB_REVISION_APPROVED",
      category: "job",
      companyId: 101,
      companyName: "Công ty TNHH Giải Pháp Alpha",
      jobId: 42,
      revisionId: 8,
      title: "Bản sửa vị trí đã được duyệt",
      body: "Bản sửa vị trí Kỹ sư Backend (Go) đã được duyệt và đã đăng lại.",
      createdAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
      read: false,
    },
    {
      id: "201",
      audience: "RECRUITER",
      type: "RECRUITER_ACCEPTED",
      category: "company",
      companyId: 101,
      companyName: "Công ty TNHH Giải Pháp Alpha",
      title: "Yêu cầu tham gia đã được chấp nhận",
      body: "Bạn đã được thêm vào Công ty TNHH Giải Pháp Alpha với vai trò Recruiter.",
      createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
      read: true,
    },
  ];
  candidateNotifications.set(
    2,
    recruiterNotifications.map((item) => ({ ...item })),
  );
  candidateNotifications.set(
    3,
    recruiterNotifications.map((item) => ({ ...item })),
  );
  const seededSkills = ["Go", "Kubernetes", "TypeScript", "React / Next.js"];
  const seededExperience = [
    {
      role: "Senior Tech Lead & Systems Engineer",
      company: "GuardianWork VN • TP. Hồ Chí Minh",
      startDate: "2023-01",
      endDate: null,
      description: "Dẫn dắt kiến trúc và phát triển sản phẩm web.",
    },
    {
      role: "Lead Frontend Systems Architect",
      company: "Apex Cloud Services • Remote APAC",
      startDate: "2020-01",
      endDate: "2023-01",
      description: "Thiết kế hệ thống giao diện và cải thiện hiệu năng ứng dụng.",
    },
  ];
  const seededEducation = [
    {
      degree: "Cử nhân Khoa học Máy tính",
      institution: "Đại học Quốc gia TP.HCM",
      startYear: "2017-09",
      endYear: "2021-06",
      description: null,
    },
  ];
  // GW-112 mock fixtures: one live CV library with authenticated objects.
  const demoCandidateProfileId = "candidate-demo-profile";
  candidateProfiles.set(1, {
    id: demoCandidateProfileId,
    userId: 1,
    email: "candidate@example.test",
    fullName: "Nguyễn Văn An",
    avatarUrl: "https://api.dicebear.com/7.x/notionists/svg?seed=Nguyen Van An (Alex)",
    phoneNumber: "+84987654321",
    about: "Kỹ sư hệ thống với 6 năm kinh nghiệm xây dựng nền tảng tuyển dụng.",
    skills: seededSkills,
    experience: seededExperience,
    education: seededEducation,
    isPublic: true,
    createdAt: "2026-08-01T02:00:00Z",
    updatedAt: "2026-10-01T02:00:00Z",
  });
  const demoPdfBytes = Buffer.from(
    "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
    "utf8",
  );
  const demoCvs = [
    {
      id: "cv-demo-default",
      candidateId: demoCandidateProfileId,
      fileName: "Nguyen_Van_An_CV.pdf",
      fileSize: demoPdfBytes.length,
      contentType: "application/pdf",
      publicId: `candidates/${demoCandidateProfileId}/cvs/demo-default`,
      accessMode: "authenticated",
      isDefault: true,
      createdAt: "2026-08-01T02:10:00Z",
      updatedAt: "2026-08-01T02:10:00Z",
    },
    {
      id: "cv-demo-portfolio",
      candidateId: demoCandidateProfileId,
      fileName: "GuardianWork_Portfolio.docx",
      fileSize: 128000,
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      publicId: `candidates/${demoCandidateProfileId}/cvs/demo-portfolio`,
      accessMode: "authenticated",
      isDefault: false,
      createdAt: "2026-08-02T02:10:00Z",
      updatedAt: "2026-08-02T02:10:00Z",
    },
  ];
  candidateCvs.set(1, demoCvs);
  for (const cv of demoCvs) {
    const extension = cv.fileName.split(".").pop()?.toLowerCase() || "pdf";
    const bytes = extension === "pdf" ? demoPdfBytes : Buffer.from("GuardWork mock DOCX\n", "utf8");
    cvAssets.set(cv.publicId, {
      publicId: cv.publicId,
      fileName: cv.fileName,
      bytes,
      size: extension === "pdf" ? bytes.length : cv.fileSize,
      contentType: cv.contentType,
      extension,
    });
  }
  const accountProofs = new Map();
  const stateOf = (user) => user.selfServiceState || "ACTIVE";
  function revokeSessions(user) {
    for (const [key, value] of accessTokens) if (value.userId === user.id) accessTokens.delete(key);
    for (const [key, value] of refreshTokens) if (value === user.id) refreshTokens.delete(key);
    for (const [key] of accountProofs) if (key.startsWith(`${user.id}:`)) accountProofs.delete(key);
  }
  function closureBlockers(user) {
    return [
      ...(!user.emailVerified ? ["EMAIL_VERIFICATION_REQUIRED"] : []),
      ...(membership(user)
        ? [
            membership(user).companyRole === "OWNER"
              ? "COMPANY_OWNERSHIP_EXISTS"
              : "ACTIVE_COMPANY_MEMBERSHIP_EXISTS",
          ]
        : []),
    ];
  }
  function accountDto(user) {
    return {
      firstName: user.firstName,
      lastName: user.lastName,
      fullName: `${user.firstName} ${user.lastName}`.trim(),
      phoneNumber: user.phone || null,
      username: user.username,
      email: user.email,
      emailVerified: user.emailVerified,
      selfServiceState: stateOf(user),
      closureEligible: closureBlockers(user).length === 0,
      closureBlockers: closureBlockers(user),
    };
  }
  function updateIdentity(user, body) {
    if (
      typeof body.firstName !== "string" ||
      typeof body.lastName !== "string" ||
      !body.firstName.trim() ||
      !body.lastName.trim() ||
      body.firstName.trim().length > 100 ||
      body.lastName.trim().length > 100 ||
      body.phoneNumber === "" ||
      (body.phoneNumber != null && typeof body.phoneNumber !== "string")
    )
      return [400, "40001 INVALID_IDENTITY"];
    const phone = body.phoneNumber?.trim().replace(/^0/, "+84") || null;
    if (phone && !/^\+84\d{9}$/.test(phone)) return [400, "40001 INVALID_PHONE"];
    if (phone && users.some((other) => other.id !== user.id && other.phone === phone))
      return [409, "40930 PHONE_UNAVAILABLE"];
    Object.assign(user, {
      firstName: body.firstName.trim(),
      lastName: body.lastName.trim(),
      phone,
    });
    return null;
  }
  const accessTokens = new Map();
  const refreshTokens = new Map();

  /**
   * Candidate job collections. Rows keep only the posting reference, so a
   * posting the candidate saved and that later left the catalogue stays as an
   * unavailable row instead of a snapshot.
   */
  const savedJobRows = new Map([
    [
      1,
      [
        { jobId: 9003, savedAt: "2026-12-04T08:20:00Z" },
        { jobId: 9001, savedAt: "2026-12-02T03:05:00Z" },
        { jobId: 99999, savedAt: "2026-11-28T10:40:00Z" },
      ],
    ],
  ]);
  const recentlyViewedRows = new Map([
    [
      1,
      [
        { jobId: 9001, viewedAt: "2026-12-06T01:15:00Z" },
        { jobId: 9002, viewedAt: "2026-12-05T09:45:00Z" },
        { jobId: 9003, viewedAt: "2026-12-04T08:20:00Z" },
        { jobId: 9008, viewedAt: "2026-12-01T14:10:00Z" },
        { jobId: 99998, viewedAt: "2026-11-25T09:00:00Z" },
      ],
    ],
  ]);
  /** Candidate-submitted reports, shared by the candidate form and the Staff inbox. */
  let nextReportId = 1042;
  const staffReports = [
    {
      id: 1041,
      reporterId: 1,
      targetType: "JOB",
      targetId: "9001",
      status: "OPEN",
      complaint:
        "Lý do: Lừa đảo hoặc thu phí ứng viên\n\nNhà tuyển dụng yêu cầu đặt cọc 2.000.000đ trước khi phỏng vấn.",
      processingOutcome: null,
      createdAt: "2026-12-06T02:15:00Z",
      evidence: [
        {
          id: "5d1c2a7e-8f3b-4a11-9c62-2f0e7b9d4a10",
          filename: "bien-lai-dat-coc.pdf",
          contentType: "application/pdf",
          sizeBytes: 24576,
          available: true,
          content: "%PDF-1.4\nMock report evidence\n%%EOF",
        },
      ],
    },
    {
      id: 1039,
      reporterId: 2,
      targetType: "JOB",
      targetId: "9008",
      status: "IN_REVIEW",
      complaint:
        "Lý do: Thông tin sai sự thật\n\nMức lương trong tin khác với mức trao đổi khi phỏng vấn.",
      processingOutcome: null,
      createdAt: "2026-12-05T08:40:00Z",
      evidence: [],
    },
    {
      id: 1036,
      reporterId: 1,
      targetType: "COMPANY",
      targetId: "203",
      status: "RESOLVED",
      complaint:
        "Lý do: Thông tin sai sự thật\n\nĐịa điểm làm việc trong tin không đúng với văn phòng thực tế.",
      processingOutcome: "Đã liên hệ công ty và yêu cầu chỉnh sửa thông tin tuyển dụng.",
      createdAt: "2026-12-03T10:05:00Z",
      evidence: [],
    },
    {
      id: 1030,
      reporterId: 3,
      targetType: "COMPANY",
      targetId: "201",
      status: "REJECTED",
      complaint: "Lý do: Khác\n\nKhông hài lòng với quy trình tuyển dụng.",
      processingOutcome: "Báo cáo không đủ căn cứ để xử lý.",
      createdAt: "2026-11-29T04:20:00Z",
      evidence: [],
    },
  ];
  function reportTarget(type, id) {
    if (type === "JOB") {
      const job = publicJobs.find((entry) => entry.id === Number(id));
      return job
        ? { targetLabel: job.content?.title ?? null, targetAvailable: true }
        : { targetLabel: null, targetAvailable: false };
    }
    if (type === "COMPANY") {
      const company = publicJobCompanies.find((entry) => entry.id === Number(id));
      return company
        ? { targetLabel: company.name, targetAvailable: true }
        : { targetLabel: null, targetAvailable: false };
    }
    if (type === "CANDIDATE") {
      const profile = [...candidateProfiles.values()].find((entry) => entry.id === id);
      const target = profile && users.find((entry) => entry.id === profile.userId);
      return target
        ? {
            targetLabel: `${target.lastName} ${target.firstName}`.trim(),
            targetAvailable: Boolean(profile.isPublic),
          }
        : { targetLabel: null, targetAvailable: false };
    }
    return { targetLabel: null, targetAvailable: false };
  }
  function reportSummary(report) {
    return {
      id: report.id,
      targetType: report.targetType,
      targetId: report.targetId,
      status: report.status,
      createdAt: report.createdAt,
      complaint: report.complaint,
      ...reportTarget(report.targetType, report.targetId),
    };
  }
  function reportDetail(report) {
    const reporter = users.find((entry) => entry.id === report.reporterId);
    return {
      ...reportSummary(report),
      reporter: reporter
        ? { userId: reporter.id, displayName: `${reporter.lastName} ${reporter.firstName}`.trim() }
        : null,
      processingOutcome: report.processingOutcome ?? null,
      evidence: (report.evidence ?? []).map(({ content: _content, ...meta }) => meta),
    };
  }
  /** Staff job-approval queue. Mirrors the revision shape the admin queue parses. */
  const staffJobRevisionContent = (title) => ({
    title,
    description:
      "Điều hành vận hành hằng ngày, phối hợp với các bộ phận liên quan và báo cáo kết quả theo tuần.",
    location: "TP. Hồ Chí Minh",
    employmentType: "FULL_TIME",
    workArrangement: "ONSITE",
    deadline: "2027-01-31T17:00:00Z",
    headcount: 2,
    compensation: {
      disclosed: true,
      minimum: 18000000,
      maximum: 26000000,
      currency: "VND",
      payPeriod: "MONTH",
    },
    screeningQuestions: [
      {
        key: "experience",
        type: "SHORT_TEXT",
        prompt: "Kinh nghiệm liên quan của bạn?",
        required: true,
      },
    ],
  });
  const staffJobRevisions = [
    {
      id: 91,
      revisionNumber: 2,
      state: "PENDING_REVIEW",
      jobId: 9001,
      companyId: 201,
      companyName: "Công ty TNHH Vận tải & Kho lạnh Việt Thành",
      title: "Chuyên viên điều phối kho lạnh",
      submittedAt: "2026-12-01T08:00:00Z",
    },
    {
      id: 92,
      revisionNumber: 1,
      state: "PENDING_REVIEW",
      jobId: 9002,
      companyId: 201,
      companyName: "Công ty TNHH Vận tải & Kho lạnh Việt Thành",
      title: "Nhân viên vận hành xe tải lạnh",
      submittedAt: "2026-12-02T08:00:00Z",
    },
    {
      id: 93,
      revisionNumber: 3,
      state: "PENDING_REVIEW",
      jobId: 9003,
      companyId: 203,
      companyName: "Công ty CP Công nghệ Bản Việt",
      title: "Kỹ sư kiểm thử tự động",
      submittedAt: "2026-12-03T08:00:00Z",
    },
    {
      id: 94,
      revisionNumber: 1,
      state: "PENDING_REVIEW",
      jobId: 9004,
      companyId: 203,
      companyName: "Công ty CP Công nghệ Bản Việt",
      title: "Thực tập sinh bộ phận chất lượng",
      submittedAt: "2026-12-04T08:00:00Z",
    },
    {
      id: 90,
      revisionNumber: 1,
      state: "APPROVED",
      jobId: 9005,
      companyId: 202,
      companyName: "Meadow Food & Beverage JSC",
      title: "Nhân viên QC thực phẩm",
      submittedAt: "2026-11-20T08:00:00Z",
    },
    {
      id: 89,
      revisionNumber: 1,
      state: "REJECTED",
      jobId: 9006,
      companyId: 202,
      companyName: "Meadow Food & Beverage JSC",
      title: "Nhân viên kho",
      submittedAt: "2026-11-18T08:00:00Z",
    },
  ].map((row) => ({
    ...row,
    jobVersion: 5,
    revisionVersion: 7,
    content: staffJobRevisionContent(row.title),
    submitterUserId: 2,
    reviewerUserId: row.state === "PENDING_REVIEW" ? null : 4,
    decidedAt: row.state === "PENDING_REVIEW" ? null : "2026-11-22T08:00:00Z",
    rejectionReason: row.state === "REJECTED" ? "Thiếu mô tả công việc cụ thể." : null,
    withdrawerUserId: null,
    withdrawnAt: null,
    companyVerified: true,
    companySuspended: false,
    needsReassignment: false,
    approvalEligible: row.state === "PENDING_REVIEW",
    validationIssues: [],
  }));
  const jobPage = (rows, url) => {
    const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
    const size = Math.min(20, Math.max(1, Number(url.searchParams.get("size")) || 20));
    const totalElements = rows.length;
    const totalPages = Math.max(1, Math.ceil(totalElements / size));
    return {
      content: rows.slice(page * size, (page + 1) * size),
      pageNumber: page,
      pageSize: size,
      totalElements,
      totalPages,
      first: page === 0,
      last: page + 1 >= totalPages,
    };
  };
  /** Reviews live in memory; the demo candidate already reviewed Bản Việt (203). */
  const companyReviewRows = [
    {
      id: 1,
      companyId: 203,
      candidateId: 1,
      verifiedEmployment: true,
      environmentRating: 4,
      compensationRating: 5,
      advancementRating: 4,
      managementRating: 3,
      comment:
        "Đồng nghiệp giỏi và hỗ trợ nhau. Lương cạnh tranh, nhưng quy trình duyệt thay đổi khá chậm.",
      createdAt: "2026-11-20T02:00:00Z",
      updatedAt: "2026-11-20T02:00:00Z",
    },
    {
      id: 2,
      companyId: 203,
      candidateId: 2,
      verifiedEmployment: true,
      environmentRating: 5,
      compensationRating: 4,
      advancementRating: 4,
      managementRating: 4,
      comment: "Môi trường học nhanh, được giao việc thật ngay từ tháng đầu.",
      createdAt: "2026-11-12T07:30:00Z",
      updatedAt: "2026-11-12T07:30:00Z",
    },
    {
      id: 3,
      companyId: 203,
      candidateId: 3,
      verifiedEmployment: false,
      environmentRating: 3,
      compensationRating: 3,
      advancementRating: 4,
      managementRating: 2,
      comment: null,
      createdAt: "2026-10-30T11:00:00Z",
      updatedAt: "2026-10-30T11:00:00Z",
    },
    {
      id: 4,
      companyId: 201,
      candidateId: 2,
      verifiedEmployment: false,
      environmentRating: 3,
      compensationRating: 4,
      advancementRating: 3,
      managementRating: 4,
      comment: "Ca đêm hơi nặng nhưng phụ cấp và xe đưa đón rõ ràng.",
      createdAt: "2026-11-05T04:00:00Z",
      updatedAt: "2026-11-05T04:00:00Z",
    },
  ];
  /** Publicly visible, verified companies and their published postings. */
  const publicJobCompanies = [
    { id: 201, name: "Công ty TNHH Vận tải & Kho lạnh Việt Thành" },
    { id: 202, name: "Meadow Food & Beverage JSC" },
    {
      id: 203,
      name: "Công ty CP Công nghệ Bản Việt",
      // The mock dossier publishes a self-declared profile (GW-123, schemaVersion 1).
      profile: {
        schemaVersion: 1,
        industry: "Công nghệ thông tin",
        introduction:
          "Bản Việt là công ty sản phẩm công nghệ, xây dựng hệ thống lõi cho ngân hàng và fintech tại Việt Nam và Singapore.\n\nChúng tôi làm việc theo mô hình lai 3 ngày tại văn phòng, đội ngũ hơn 120 kỹ sư và đặt độ tin cậy của hệ thống lên hàng đầu.",
        workAddress: "Tòa nhà Bitexco, tầng 18, Quận 1, TP. Hồ Chí Minh",
        workingHours: "Thứ 2 - Thứ 6, 08:30 - 17:30",
        companyScale: { employeeRange: "51-200" },
        expertise: ["Cloud infrastructure", "Open Banking", "Core Banking", "DevSecOps"],
      },
    },
    { id: 204, name: "TechNova Solutions Ltd." },
    { id: 205, name: "Green Energy Corp." },
    { id: 206, name: "VietHealth Pharmaceuticals" },
    { id: 207, name: "Urban Design Studios" },
  ];
  const publicJobs = [
    {
      id: 9001,
      companyId: 201,
      approvedDeadline: "2026-12-20T00:00:00Z",
      content: {
        title: "Chuyên viên điều phối kho lạnh",
        description:
          "Việt Thành vận hành chuỗi kho lạnh phục vụ chuỗi thực phẩm đông lạnh trên toàn quốc. Chúng tôi tuyển chuyên viên điều phối ca để theo dõi nhiệt độ, tồn kho và phối hợp lịch xuất hàng mỗi ngày.\n\nCông ty làm việc theo ca 6 ngày mỗi tuần, có xe đưa đón và phụ cấp đường.",
        location: "TP. Hồ Chí Minh, Quận 7",
        industry: "Vận tải & Logistics",
        employmentType: "FULL_TIME",
        workArrangement: "ONSITE",
        deadline: "2026-12-20",
        headcount: 3,
        compensation: {
          disclosed: true,
          minimum: 18000000,
          maximum: 25000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    {
      id: 9002,
      companyId: 201,
      approvedDeadline: "2026-12-28T00:00:00Z",
      content: {
        title: "Nhân viên vận hành xe tải lạnh (Hà Nội)",
        description:
          "Đội xe Việt Thành tại Hà Nội cần thêm tài xế và phụ xe cho các tuyến lạnh trong nội thành và vùng lân cận.\n\nBằng lái xe B2 trở lên, có kinh nghiệm vận hành phương tiện lạnh là một lợi thế.",
        location: "Hà Nội, Hoàng Mai",
        industry: "Vận tải & Logistics",
        employmentType: "FULL_TIME",
        workArrangement: "ONSITE",
        deadline: "2026-12-28",
        headcount: 5,
        compensation: {
          disclosed: true,
          minimum: 15000000,
          maximum: 21000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    {
      id: 9003,
      companyId: 202,
      approvedDeadline: "2026-12-15T00:00:00Z",
      content: {
        title: "Chuyên gia phát triển sản phẩm thực phẩm",
        description:
          "Meadow Food & Beverage phát triển dòng thực phẩm đông lạnh lành mạnh cho thị trường bán lẻ Việt Nam. Chúng tôi cần chuyên gia phát triển sản phẩm để đưa danh mục mới ra thị trường trong quý tới.\n\nSản phẩm được kiểm định theo quy chuẩn HACCP và ISO 22000.",
        location: "TP. Hồ Chí Minh, Quận 12",
        industry: "Sản xuất & Thực phẩm",
        employmentType: "FULL_TIME",
        workArrangement: "HYBRID",
        deadline: "2026-12-15",
        headcount: 2,
        compensation: {
          disclosed: true,
          minimum: 25000000,
          maximum: 38000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    {
      id: 9004,
      companyId: 202,
      approvedDeadline: "2026-12-22T00:00:00Z",
      content: {
        title: "Thực tập sinh bộ phận chất lượng",
        description:
          "Bộ phận Chất lượng của Meadow Food & Beverage đang cần thực tập sinh hỗ trợ lấy mẫu, kiểm tra nhãn hiển thị và hoàn thiện hồ sơ HACCP.\n\nThực tập sinh được làm việc 5 ngày mỗi tuần tại nhà máy Quận 12.",
        location: "TP. Hồ Chí Minh, Quận 12",
        industry: "Sản xuất & Thực phẩm",
        employmentType: "INTERNSHIP",
        workArrangement: "ONSITE",
        deadline: "2026-12-22",
        headcount: 1,
        compensation: {
          disclosed: false,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    {
      id: 9005,
      companyId: 203,
      approvedDeadline: "2027-01-10T00:00:00Z",
      content: {
        title: "Kỹ sư nền tảng (Go) — môi trường hybrid",
        description:
          "Bản Việt xây dựng nền tảng dịch vụ dùng chung cho các đội vận hành trong nước. Chúng tôi tuyển kỹ sư nền tảng để vận hành hệ thống phục vụ hàng triệu người dùng mỗi ngày.\n\nĐội ngũ làm việc 2 ngày tại văn phòng và 3 ngày linh hoạt.",
        location: "Hà Nội, Cầu Giấy",
        industry: "Công nghệ thông tin",
        employmentType: "FULL_TIME",
        workArrangement: "HYBRID",
        deadline: "2027-01-10",
        headcount: 4,
        compensation: {
          disclosed: true,
          minimum: 35000000,
          maximum: 52000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    {
      id: 9006,
      companyId: 203,
      approvedDeadline: "2027-01-05T00:00:00Z",
      content: {
        title: "Kỹ sư kiểm thử tự động (remote)",
        description:
          "Bản Việt cần một kỹ sư kiểm thử tự động để xây dựng bộ hồi quy cho các dịch vụ thanh toán nội địa. Công việc hoàn toàn từ xa, làm việc theo mốc bàn giao hằng tuần với đội phát triển.\n\nCông ty cung cấp thiết bị và thẻ mua sắm thiết bị từ ngày đầu tiên.",
        location: "Remote — Việt Nam",
        industry: "Công nghệ thông tin",
        employmentType: "CONTRACT",
        workArrangement: "REMOTE",
        deadline: "2027-01-05",
        headcount: 2,
        compensation: {
          disclosed: true,
          minimum: 30000000,
          maximum: 45000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    // Additional mock jobs for other companies
    {
      id: 9008,
      companyId: 204,
      approvedDeadline: "2026-12-31T00:00:00Z",
      content: {
        title: "Software Engineer",
        description:
          "TechNova Solutions Ltd. is looking for a software engineer experienced in TypeScript and Node.js.",
        location: "Ho Chi Minh City",
        industry: "Software",
        employmentType: "FULL_TIME",
        workArrangement: "HYBRID",
        deadline: "2026-12-31",
        headcount: 2,
        compensation: {
          disclosed: true,
          minimum: 20000000,
          maximum: 28000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    {
      id: 9009,
      companyId: 205,
      approvedDeadline: "2026-12-30T00:00:00Z",
      content: {
        title: "Renewable Energy Analyst",
        description: "Green Energy Corp. seeks an analyst to evaluate solar and wind projects.",
        location: "Da Nang",
        industry: "Energy",
        employmentType: "FULL_TIME",
        workArrangement: "ONSITE",
        deadline: "2026-12-30",
        headcount: 1,
        compensation: {
          disclosed: true,
          minimum: 24000000,
          maximum: 34000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    {
      id: 9010,
      companyId: 206,
      approvedDeadline: "2026-12-28T00:00:00Z",
      content: {
        title: "Pharmacist",
        description: "VietHealth Pharmaceuticals is hiring pharmacists for retail distribution.",
        location: "Hai Phong",
        industry: "Pharmaceutical",
        employmentType: "FULL_TIME",
        workArrangement: "ONSITE",
        deadline: "2026-12-28",
        headcount: 3,
        compensation: {
          disclosed: true,
          minimum: 18000000,
          maximum: 25000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
    {
      id: 9011,
      companyId: 207,
      approvedDeadline: "2027-01-05T00:00:00Z",
      content: {
        title: "Architect",
        description:
          "Urban Design Studios looking for an architect with experience in modern urban planning.",
        location: "Can Tho",
        industry: "Architecture",
        employmentType: "FULL_TIME",
        workArrangement: "HYBRID",
        deadline: "2027-01-05",
        headcount: 2,
        compensation: {
          disclosed: true,
          minimum: 22000000,
          maximum: 30000000,
          currency: "VND",
          payPeriod: "MONTH",
        },
      },
    },
  ];
  const publishedScans = new Map();
  function publicJobDetail(job) {
    const company = publicJobCompanies.find((entry) => entry.id === job.companyId);
    return {
      id: job.id,
      company: { id: company?.id ?? job.companyId, name: company?.name ?? "Doanh nghiệp" },
      content: job.content,
      revisionId: job.id + 10000,
      revisionVersion: 1,
      aiAnalysis: publishedScans.get(job.id) ?? null,
      publicationStatus: job.publicationStatus ?? "PUBLISHED",
      approvedDeadline: job.approvedDeadline ?? null,
      applicationsAvailable: true,
      applicationAvailabilityReason: null,
    };
  }
  function publicCompanyDeadline(job) {
    const raw = job.approvedDeadline ?? job.content?.deadline;
    return raw ? String(raw).slice(0, 10) : null;
  }
  function publicCompanyCounts(values) {
    const counts = new Map();
    for (const value of values) {
      const label = String(value ?? "").trim();
      if (!label) continue;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }
  function publicCompanySummary(jobs) {
    const roles = jobs.map((job) => {
      const content = job.content ?? {};
      const compensation = content.compensation;
      const disclosed =
        compensation?.disclosed &&
        Number.isFinite(compensation.minimum) &&
        Number.isFinite(compensation.maximum);
      return {
        id: job.id,
        title: content.title?.trim() || null,
        location: content.location?.trim() || null,
        industry: content.industry?.trim() || null,
        employmentType: content.employmentType ?? null,
        workArrangement: content.workArrangement ?? null,
        salary: disclosed
          ? {
              minimum: compensation.minimum,
              maximum: compensation.maximum,
              currency: compensation.currency ?? "VND",
              payPeriod: compensation.payPeriod ?? "MONTH",
            }
          : null,
        headcount:
          Number.isFinite(content.headcount) && content.headcount > 0 ? content.headcount : null,
        deadline: publicCompanyDeadline(job),
        description: content.description?.trim() || null,
        applicationsAvailable: true,
      };
    });
    roles.sort(
      (a, b) =>
        (a.deadline ?? "9999-12-31").localeCompare(b.deadline ?? "9999-12-31") || a.id - b.id,
    );
    const bands = new Map();
    for (const role of roles) {
      if (!role.salary) continue;
      const key = `${role.salary.currency}|${role.salary.payPeriod}`;
      const existing = bands.get(key);
      if (existing) {
        existing.minimum = Math.min(existing.minimum, role.salary.minimum);
        existing.maximum = Math.max(existing.maximum, role.salary.maximum);
        existing.count += 1;
      } else {
        bands.set(key, {
          currency: role.salary.currency,
          payPeriod: role.salary.payPeriod,
          minimum: role.salary.minimum,
          maximum: role.salary.maximum,
          count: 1,
        });
      }
    }
    return {
      roles,
      summary: {
        roleCount: roles.length,
        locations: publicCompanyCounts(roles.map((role) => role.location)),
        industries: publicCompanyCounts(roles.map((role) => role.industry)),
        employmentTypes: publicCompanyCounts(roles.map((role) => role.employmentType)),
        workArrangements: publicCompanyCounts(roles.map((role) => role.workArrangement)),
        salaryBands: [...bands.values()].sort((a, b) => b.count - a.count || a.minimum - b.minimum),
        disclosedSalaryCount: roles.filter((role) => role.salary).length,
        headcountTotal: roles.reduce((total, role) => total + (role.headcount ?? 0), 0),
        deadlines: [...new Set(roles.map((role) => role.deadline).filter(Boolean))].sort(),
      },
    };
  }
  function publicCompanyDirectory(keyword) {
    const needle = keyword.trim().toLowerCase();
    return publicJobCompanies
      .map((company) => {
        const jobs = publicJobs.filter((job) => job.companyId === company.id);
        return { company, jobs, detail: publicCompanySummary(jobs) };
      })
      .filter(({ company, jobs }) => {
        if (!jobs.length) return false;
        if (!needle) return true;
        if (company.name.toLowerCase().includes(needle)) return true;
        return jobs.some((job) =>
          [job.content?.title, job.content?.location, job.content?.industry].some((value) =>
            String(value ?? "")
              .toLowerCase()
              .includes(needle),
          ),
        );
      })
      .sort(
        (a, b) =>
          b.detail.summary.roleCount - a.detail.summary.roleCount ||
          a.company.name.localeCompare(b.company.name),
      )
      .map(({ company, detail }) => ({
        id: company.id,
        name: company.name,
        summary: detail.summary,
      }));
  }
  const companies = [
    {
      id: 101,
      ownerId: 3,
      name: "Công ty TNHH Giải Pháp Alpha",
      taxCode: "0101234567",
      email: "contact@alpha.example.test",
      registrationCertificateUrl: "http://localhost:5137/api/mock/certificate.pdf",
      verificationStatus: "PENDING",
      rejectionReason: null,
      version: 0,
      createdAt: "2026-10-19T02:00:00Z",
      updatedAt: "2026-10-19T02:00:00Z",
      verifiedAt: null,
      verifiedBy: null,
    },
    {
      id: 100,
      ownerId: 5,
      name: "Công ty An Bình (mẫu)",
      taxCode: "0101234500",
      email: "jd@example.test",
      registrationCertificateUrl: "http://localhost:5137/api/mock/certificate.pdf",
      verificationStatus: "VERIFIED",
      rejectionReason: null,
      version: 1,
      createdAt: "2026-11-01T02:00:00Z",
      updatedAt: "2026-11-02T02:00:00Z",
      verifiedAt: "2026-11-02T02:00:00Z",
      verifiedBy: 4,
    },
  ];
  function userDto(user) {
    const { password, emailVerified, phone, ...dto } = user;
    return dto;
  }
  function membership(user) {
    const company = companies.find((company) => company.ownerId === user.id);
    return company
      ? {
          companyId: company.id,
          companyName: company.name,
          companyRole: "OWNER",
          joinedAt: company.createdAt,
        }
      : null;
  }
  function tokenPair(user) {
    const accessToken = `mock-access-${randomUUID()}`;
    const refreshToken = `mock-refresh-${randomUUID()}`;
    accessTokens.set(accessToken, { userId: user.id, expiresAt: Date.now() + 900000 });
    refreshTokens.set(refreshToken, user.id);
    return { accessToken, refreshToken, tokenType: "Bearer", expiresIn: 900, user: userDto(user) };
  }
  const demoJob = createDemoJob();
  const revision = demoJob.workingRevision;
  let savedAnalysis = demoAnalysis(revision);
  const jobsPath = "/api/companies/me/jobs";
  const jobPath = `${jobsPath}/${demoJob.id}`;
  const scanPath = `/api/jobs/${demoJob.id}/revisions/${revision.id}/scans`;
  return createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const path = url.pathname.replace(/^\/api\/staff\/companies(?=\/|$)/, "/api/admin/companies");
    const send = (status, message, data = null, extraHeaders = {}) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        ...extraHeaders,
      });
      res.end(JSON.stringify({ status, message, data }));
    };
    if (req.method === "GET" && path === "/api/mock/certificate.pdf") {
      const stream = "BT /F1 16 Tf 50 760 Td (GUARDIANWORK - MOCK DOCUMENT ONLY) Tj ET";
      const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
      ];
      let pdf = "%PDF-1.4\n";
      const offsets = [0];
      for (const [index, object] of objects.entries()) {
        offsets.push(Buffer.byteLength(pdf));
        pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
      }
      const start = Buffer.byteLength(pdf);
      pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
        .slice(1)
        .map((offset) => `${String(offset).padStart(10, "0")} 00000 n `)
        .join("\n")}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
      res.writeHead(200, { "Content-Type": "application/pdf" });
      res.end(pdf);
      return;
    }
    let body = {};
    try {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 11 * 1024 * 1024) {
          send(413, "Request too large");
          return;
        }
      }
      if (raw && req.headers["content-type"]?.startsWith("multipart/form-data")) {
        const form = await new Response(raw, {
          headers: { "Content-Type": req.headers["content-type"] },
        }).formData();
        if (form.has("dossier")) {
          try {
            body = JSON.parse(await form.get("dossier").text());
          } catch {
            body = {};
          }
        } else {
          body = {};
        }
        for (const [key, value] of form.entries()) {
          if (key !== "dossier" && key !== "file") body[key] = value;
        }
        if (form.has("file")) body.file = form.get("file");
      } else if (raw) body = JSON.parse(raw);
    } catch {
      send(400, "Invalid JSON");
      return;
    }
    if (path === "/api/employer-registrations" || path.startsWith("/api/me/employer-onboarding")) {
      send(410, "41030 ONBOARDING_RETIRED: Use shared registration and Company setup.");
      return;
    }
    if (req.method === "POST" && path === "/api/auth/register") {
      if (
        typeof body.username !== "string" ||
        !/^[A-Za-z0-9_]{3,50}$/.test(body.username) ||
        typeof body.password !== "string" ||
        !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/.test(body.password) ||
        typeof body.email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) ||
        !body.firstName?.trim() ||
        !body.lastName?.trim()
      ) {
        send(400, "Thông tin đăng ký không hợp lệ.");
        return;
      }
      if (
        users.some(
          (user) =>
            user.username.toLowerCase() === body.username.toLowerCase() ||
            user.email === body.email.toLowerCase(),
        )
      ) {
        send(409, "Email hoặc tên đăng nhập đã được sử dụng.");
        return;
      }
      const user = {
        id: users.length + 1,
        firstName: body.firstName,
        lastName: body.lastName,
        username: body.username,
        email: body.email.toLowerCase(),
        password: body.password,
        role: "USER",
        emailVerified: false,
      };
      users.push(user);
      send(201, "User registered successfully", userDto(user));
      return;
    }
    if (req.method === "POST" && path === "/api/auth/login") {
      const user = users.find(
        (user) =>
          [user.username.toLowerCase(), user.email].includes(
            String(body.usernameOrEmail).toLowerCase(),
          ) && user.password === body.password,
      );
      if (!user) {
        send(401, "Invalid credentials");
        return;
      }
      if (stateOf(user) !== "ACTIVE" || user.banned) {
        send(403, "40304 ACCOUNT_SUSPENDED");
        return;
      }
      send(200, "Login successful", tokenPair(user));
      return;
    }
    if (req.method === "POST" && path === "/api/auth/refresh") {
      const user = users.find((user) => user.id === refreshTokens.get(body.refreshToken));
      if (!user) {
        send(401, "Refresh token expired or revoked");
        return;
      }
      refreshTokens.delete(body.refreshToken);
      send(200, "Token refreshed successfully", tokenPair(user));
      return;
    }
    if (req.method === "POST" && path === "/api/auth/logout") {
      refreshTokens.delete(body.refreshToken);
      send(200, "Logged out successfully");
      return;
    }
    if (req.method === "POST" && path.startsWith("/api/auth/account-recovery/")) {
      const recoveryUser = users.find(
        (user) =>
          [user.username.toLowerCase(), user.email].includes(
            String(body.usernameOrEmail).trim().toLowerCase(),
          ) && user.password === body.password,
      );
      if (!recoveryUser) {
        send(401, "40101 INVALID_CREDENTIALS");
        return;
      }
      if (recoveryUser.role !== "USER") {
        send(403, "40300 SELF_SERVICE_EXCLUDED");
        return;
      }
      const expected =
        body.action === "REACTIVATE"
          ? "DEACTIVATED"
          : body.action === "CANCEL_DELETION"
            ? "DELETION_PENDING"
            : null;
      if (recoveryUser.banned) {
        send(403, "40304 ACCOUNT_SUSPENDED");
        return;
      }
      if (!expected || stateOf(recoveryUser) !== expected) {
        send(409, "40995 LIFECYCLE_MISMATCH");
        return;
      }
      const key = `${recoveryUser.id}:${body.action}`;
      if (path.endsWith("/request-code")) {
        const previous = accountProofs.get(key);
        if (previous && Date.now() < previous.nextAt) {
          res.setHeader("Retry-After", "60");
          send(429, "42994 CODE_COOLDOWN");
          return;
        }
        const proof = { nextAt: Date.now() + 60000, expiresAt: Date.now() + 600000, attempts: 0 };
        accountProofs.set(key, proof);
        send(200, "Mock email delivery accepted", {
          deliveryAccepted: true,
          nextRequestAt: new Date(proof.nextAt).toISOString(),
          expiresAt: new Date(proof.expiresAt).toISOString(),
        });
        return;
      }
      if (path.endsWith("/confirm")) {
        if (body.acknowledgeConsequences !== true) {
          send(400, "40001 ACKNOWLEDGEMENT_REQUIRED");
          return;
        }
        const proof = accountProofs.get(key);
        if (
          !proof ||
          proof.expiresAt <= Date.now() ||
          proof.attempts++ >= 5 ||
          body.emailSecret !== "012345"
        ) {
          send(400, "40094 INVALID_LIFECYCLE_PROOF");
          return;
        }
        recoveryUser.selfServiceState = "ACTIVE";
        revokeSessions(recoveryUser);
        send(200, "Recovered; sign in normally", { selfServiceState: "ACTIVE" });
        return;
      }
    }
    if (req.method === "GET" && path === "/api/jobs/search") {
      const keyword = (url.searchParams.get("keyword") || "").trim().toLowerCase();
      const location = (url.searchParams.get("location") || "").trim().toLowerCase();
      const employmentType = (url.searchParams.get("employmentType") || "").trim().toUpperCase();
      const workArrangement = (url.searchParams.get("workArrangement") || "").trim().toUpperCase();
      const salaryMinParam = url.searchParams.get("salaryMin");
      const salaryMaxParam = url.searchParams.get("salaryMax");
      const salaryMin = salaryMinParam ? Number(salaryMinParam) : undefined;
      const salaryMax = salaryMaxParam ? Number(salaryMaxParam) : undefined;
      const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
      const size = Math.min(20, Math.max(1, Number(url.searchParams.get("size")) || 5));
      const memberToken = req.headers.authorization?.replace(/^Bearer /, "");
      const memberSession = accessTokens.get(memberToken);
      const memberUser =
        memberSession && memberSession.expiresAt > Date.now()
          ? users.find((entry) => entry.id === memberSession.userId)
          : undefined;
      const memberCompanyId = memberUser ? (membership(memberUser)?.companyId ?? null) : null;
      const matches = publicJobs.filter((job) => {
        if (job.companyId === memberCompanyId) return false;
        const content = job.content;
        const haystack =
          `${content.title} ${content.description} ${content.location}`.toLowerCase();
        if (keyword && !haystack.includes(keyword)) return false;
        if (location && !content.location.toLowerCase().includes(location)) return false;
        if (employmentType && content.employmentType !== employmentType) return false;
        if (workArrangement && content.workArrangement !== workArrangement) return false;
        const compensation = content.compensation;
        if (Number.isFinite(salaryMin)) {
          if (!compensation?.disclosed || compensation.maximum < salaryMin) return false;
        }
        if (Number.isFinite(salaryMax)) {
          if (!compensation?.disclosed || compensation.minimum > salaryMax) return false;
        }
        return true;
      });
      const totalElements = matches.length;
      const totalPages = Math.max(1, Math.ceil(totalElements / size));
      const content = matches
        .slice(page * size, page * size + size)
        .map((job) => publicJobDetail(job));
      send(200, "Jobs retrieved successfully", {
        content,
        pageNumber: page,
        pageSize: size,
        totalElements,
        totalPages,
        first: page === 0,
        last: page + 1 >= totalPages,
      });
      return;
    }
    const publicJobRoute = /^\/api\/jobs\/(\d+)$/.exec(path);
    if (req.method === "GET" && publicJobRoute) {
      const job = publicJobs.find((entry) => entry.id === Number(publicJobRoute[1]));
      if (!job) {
        send(404, "Tin tuyển dụng không còn khả dụng");
        return;
      }
      send(200, "Job retrieved successfully", publicJobDetail(job));
      return;
    }
    if (req.method === "GET" && path === "/api/companies/public") {
      const keyword = (url.searchParams.get("keyword") || "").trim();
      const entries = publicCompanyDirectory(keyword);
      const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
      const size = Math.min(20, Math.max(1, Number(url.searchParams.get("size")) || 20));
      const totalElements = entries.length;
      const totalPages = Math.ceil(totalElements / size);
      send(200, "Public companies retrieved successfully", {
        content: entries.slice(page * size, page * size + size),
        pageNumber: page,
        pageSize: size,
        totalElements,
        totalPages,
        first: page === 0,
        last: page + 1 >= totalPages,
      });
      return;
    }
    const publicCompanyRolesRoute = /^\/api\/companies\/public\/(\d+)\/roles$/.exec(path);
    if (req.method === "GET" && publicCompanyRolesRoute) {
      const companyId = Number(publicCompanyRolesRoute[1]);
      const company = publicJobCompanies.find((entry) => entry.id === companyId);
      const jobs = publicJobs.filter((job) => job.companyId === companyId);
      if (!company || !jobs.length) {
        send(404, "40400 COMPANY_NOT_FOUND: Company not found");
        return;
      }
      const detail = publicCompanySummary(jobs);
      const totalElements = detail.roles.length;
      const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
      const size = Math.min(20, Math.max(1, Number(url.searchParams.get("size")) || 10));
      const totalPages = Math.max(1, Math.ceil(totalElements / size));
      send(200, "Public company roles retrieved successfully", {
        content: detail.roles.slice(page * size, (page + 1) * size),
        pageNumber: page,
        pageSize: size,
        totalElements,
        totalPages,
        first: page === 0,
        last: page + 1 >= totalPages,
      });
      return;
    }
    const publicCompanyRoute = /^\/api\/companies\/public\/(\d+)$/.exec(path);
    if (req.method === "GET" && publicCompanyRoute) {
      const companyId = Number(publicCompanyRoute[1]);
      const company = publicJobCompanies.find((entry) => entry.id === companyId);
      const jobs = publicJobs.filter((job) => job.companyId === companyId);
      if (!company || !jobs.length) {
        send(404, "40400 COMPANY_NOT_FOUND: Company not found");
        return;
      }
      const detail = publicCompanySummary(jobs);
      send(200, "Public company retrieved successfully", {
        id: company.id,
        name: company.name,
        summary: detail.summary,
        ...(company.profile ? { profile: company.profile } : {}),
      });
      return;
    }
    const publicCompanyReviewsRoute = /^\/api\/companies\/public\/(\d+)\/reviews$/.exec(path);
    if (req.method === "GET" && publicCompanyReviewsRoute) {
      const companyId = Number(publicCompanyReviewsRoute[1]);
      const company = publicJobCompanies.find((entry) => entry.id === companyId);
      const jobs = publicJobs.filter((job) => job.companyId === companyId);
      if (!company || !jobs.length) {
        send(404, "40400 COMPANY_NOT_FOUND: Company not found");
        return;
      }
      const rows = companyReviewRows
        .filter((review) => review.companyId === companyId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
      const count = rows.length;
      const average = (key) =>
        count ? Number((rows.reduce((total, row) => total + row[key], 0) / count).toFixed(2)) : 0;
      const overall = (row) =>
        Number(
          (
            (row.environmentRating +
              row.compensationRating +
              row.advancementRating +
              row.managementRating) /
            4
          ).toFixed(2),
        );
      const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
      const size = Math.min(20, Math.max(1, Number(url.searchParams.get("size")) || 10));
      const totalPages = Math.max(1, Math.ceil(count / size));
      send(200, "Company reviews retrieved successfully", {
        summary: {
          count,
          overallAverage: Number(
            (rows.reduce((total, row) => total + overall(row), 0) / Math.max(1, count)).toFixed(2),
          ),
          environmentAverage: average("environmentRating"),
          compensationAverage: average("compensationRating"),
          advancementAverage: average("advancementRating"),
          managementAverage: average("managementRating"),
        },
        reviews: {
          content: rows.slice(page * size, (page + 1) * size).map((row) => ({
            ...row,
            overallRating: overall(row),
          })),
          pageNumber: page,
          pageSize: size,
          totalElements: count,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
        },
      });
      return;
    }
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    const session = accessTokens.get(token);
    const user =
      session && session.expiresAt > Date.now() && users.find((user) => user.id === session.userId);
    if (!user || stateOf(user) !== "ACTIVE") {
      send(401, "Vui lòng đăng nhập để tiếp tục.");
      return;
    }
    const publishedScan = /^\/api\/jobs\/(\d+)\/revisions\/(\d+)\/scans(\/latest)?$/.exec(path);
    if (publishedScan && req.method === (publishedScan[3] ? "GET" : "POST")) {
      const job = publicJobs.find((entry) => entry.id === Number(publishedScan[1]));
      if (job && publicJobDetail(job).revisionId === Number(publishedScan[2])) {
        const { revisionId, revisionVersion } = publicJobDetail(job);
        const version = publishedScan[3]
          ? Number(url.searchParams.get("expectedRevisionVersion"))
          : body.expectedRevisionVersion;
        if (version !== revisionVersion) {
          send(409, "40022 CONCURRENT_MODIFICATION");
          return;
        }
        if (!publishedScan[3] && !publishedScans.has(job.id)) {
          publishedScans.set(job.id, {
            ...demoAnalysis({ id: revisionId, version, content: job.content }),
            completedAt: new Date().toISOString(),
          });
        }
        send(200, "Published analysis", publishedScans.get(job.id) ?? null);
        return;
      }
    }
    const latestScan = req.method === "GET" && path === `${scanPath}/latest`;
    const requestScan = req.method === "POST" && path === scanPath;
    if (
      path === jobsPath ||
      path === jobPath ||
      path.startsWith(`${jobPath}/`) ||
      latestScan ||
      requestScan
    ) {
      if (membership(user)?.companyId !== demoJob.companyId) {
        send(403, "Company access required");
        return;
      }
      if (req.method === "GET" && path === jobsPath) {
        const status = url.searchParams.get("status");
        const keyword = url.searchParams.get("keyword")?.trim().toLowerCase() ?? "";
        const matches =
          (!status || status === demoJob.status) &&
          url.searchParams.get("needsReassignment") !== "true" &&
          (revision.content.title ?? "").toLowerCase().includes(keyword);
        send(200, "Jobs", jobPage(matches ? [demoJob] : [], url));
        return;
      }
      if (req.method === "GET" && path === jobPath) {
        send(200, "Job", demoJob);
        return;
      }
      if (req.method === "GET" && path === `${jobPath}/revisions`) {
        send(200, "Revisions", jobPage([revision], url));
        return;
      }
      const saveDraft = req.method === "PUT" && path === `${jobPath}/draft`;
      if (saveDraft || latestScan || requestScan) {
        const version = latestScan
          ? Number(url.searchParams.get("expectedRevisionVersion"))
          : body?.expectedRevisionVersion;
        if (
          version !== revision.version ||
          (saveDraft && body.expectedJobVersion !== demoJob.version)
        ) {
          send(409, "40022 CONCURRENT_MODIFICATION");
          return;
        }
        if (saveDraft) {
          revision.content = body.content;
          revision.version++;
          demoJob.version++;
          demoJob.updatedAt = new Date().toISOString();
          savedAnalysis = null;
          send(200, "Draft saved", demoJob);
          return;
        }
        if (requestScan) savedAnalysis ??= demoAnalysis(revision);
        send(200, "Demo analysis", savedAnalysis);
        return;
      }
    }
    if (req.method === "GET" && /^\/api\/jobs\/\d+\/revisions\/\d+\/scans\/latest$/.test(path)) {
      send(200, "Latest scan retrieved successfully", null);
      return;
    }
    if (req.method === "GET" && path === "/api/auth/me") {
      send(200, "Current user retrieved successfully", {
        ...userDto(user),
        activeMembership: membership(user),
        emailVerified: user.emailVerified,
        recruitingEmailEligible: user.emailVerified,
      });
      return;
    }
    if (
      path === "/api/me/account" ||
      path.startsWith("/api/me/account/") ||
      path.startsWith("/api/me/email-verification/") ||
      path === "/api/auth/change-password"
    ) {
      if (user.role !== "USER") {
        send(403, "40300 SELF_SERVICE_EXCLUDED");
        return;
      }
    }
    if (path === "/api/me/account" && req.method === "GET") {
      send(200, "Current account", accountDto(user));
      return;
    }
    if (path === "/api/me/account" && req.method === "PUT") {
      if (
        Object.keys(body).some((key) => !["firstName", "lastName", "phoneNumber"].includes(key))
      ) {
        send(400, "40001 UNSUPPORTED_FIELD");
        return;
      }
      const invalid = updateIdentity(user, body);
      if (invalid) {
        send(...invalid);
        return;
      }
      send(200, "Updated account", accountDto(user));
      return;
    }
    if (req.method === "PUT" && path === "/api/auth/change-password") {
      if (!user.emailVerified) {
        send(403, "40335 EMAIL_VERIFICATION_REQUIRED");
        return;
      }
      if (body.currentPassword !== user.password) {
        send(400, "40001 INVALID_CURRENT_PASSWORD");
        return;
      }
      if (
        typeof body.newPassword !== "string" ||
        !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/.test(body.newPassword)
      ) {
        send(400, "40002 PASSWORD_POLICY");
        return;
      }
      user.password = body.newPassword;
      revokeSessions(user);
      send(200, "Password changed");
      return;
    }
    const closure = /^\/api\/me\/account\/(deactivation|deletion)\/(request-code|confirm)$/.exec(
      path,
    );
    if (req.method === "POST" && closure) {
      const blockers = closureBlockers(user);
      if (blockers.length) {
        const code = blockers.includes("EMAIL_VERIFICATION_REQUIRED")
          ? [403, "40335 EMAIL_VERIFICATION_REQUIRED"]
          : blockers.includes("COMPANY_OWNERSHIP_EXISTS")
            ? [409, "40994 COMPANY_OWNERSHIP_EXISTS"]
            : [409, "40910 ACTIVE_COMPANY_MEMBERSHIP_EXISTS"];
        send(...code);
        return;
      }
      if (body.currentPassword !== user.password) {
        send(400, "40001 INVALID_CURRENT_PASSWORD");
        return;
      }
      const key = `${user.id}:${closure[1]}`;
      if (closure[2] === "request-code") {
        const previous = accountProofs.get(key);
        if (previous && Date.now() < previous.nextAt) {
          res.setHeader("Retry-After", "60");
          send(429, "42994 CODE_COOLDOWN");
          return;
        }
        const proof = { nextAt: Date.now() + 60000, expiresAt: Date.now() + 600000, attempts: 0 };
        accountProofs.set(key, proof);
        send(200, "Mock email delivery accepted", {
          deliveryAccepted: true,
          nextRequestAt: new Date(proof.nextAt).toISOString(),
          expiresAt: new Date(proof.expiresAt).toISOString(),
        });
        return;
      }
      if (body.acknowledgeConsequences !== true) {
        send(400, "40001 ACKNOWLEDGEMENT_REQUIRED");
        return;
      }
      const proof = accountProofs.get(key);
      if (
        !proof ||
        proof.expiresAt <= Date.now() ||
        proof.attempts++ >= 5 ||
        body.emailSecret !== "012345"
      ) {
        send(400, "40094 INVALID_LIFECYCLE_PROOF");
        return;
      }
      user.selfServiceState = closure[1] === "deactivation" ? "DEACTIVATED" : "DELETION_PENDING";
      revokeSessions(user);
      send(200, "Account state changed", { selfServiceState: stateOf(user) });
      return;
    }
    if (req.method === "POST" && path === "/api/me/email-verification/request") {
      send(200, "Mock delivery unavailable", {
        deliveryAccepted: false,
        alreadyVerified: user.emailVerified,
        nextRequestAt: new Date(Date.now() + 60000).toISOString(),
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      });
      return;
    }
    if (req.method === "POST" && path === "/api/me/email-verification/confirm") {
      if (body.emailSecret !== "012345") {
        send(400, "40030 INVALID_EMAIL_PROOF");
        return;
      }
      user.emailVerified = true;
      send(200, "Email verified", { emailVerified: true });
      return;
    }
    if (
      (path === "/api/candidates/profile" || path === "/api/v1/candidates/profile") &&
      ["GET", "PUT"].includes(req.method)
    ) {
      const previous = candidateProfiles.get(user.id) || {
        id: randomUUID(),
        userId: user.id,
        email: user.email,
        fullName: `${user.lastName} ${user.firstName}`.trim() || "Nguyễn An",
        avatarUrl: "https://api.dicebear.com/7.x/notionists/svg?seed=Nguyen Van An (Alex)",
        phoneNumber: user.phone || null,
        about: null,
        skills: seededSkills,
        experience: seededExperience,
        education: seededEducation,
        isPublic: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (req.method === "PUT") {
        if ("fullName" in body) {
          send(400, "40001 FULL_NAME_READ_ONLY");
          return;
        }
        const invalid = updateIdentity(user, body);
        if (invalid) {
          send(...invalid);
          return;
        }
        Object.assign(previous, {
          avatarUrl: body.avatarUrl,
          about: typeof body.about === "string" ? body.about.trim() || null : previous.about,
          skills: body.skills,
          experience: Array.isArray(body.experience) ? body.experience : previous.experience,
          education: Array.isArray(body.education) ? body.education : previous.education,
          isPublic: body.isPublic,
        });
        candidateProfiles.set(user.id, previous);
      }
      candidateProfiles.set(user.id, previous);
      send(200, "Candidate profile", {
        ...previous,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName} ${user.lastName}`.trim(),
        phoneNumber: user.phone || null,
      });
      return;
    }

    const applicationMatch = /^\/api\/candidate\/applications\/([^/]+)(\/withdraw)?$/.exec(path);
    if (applicationMatch) {
      const application = (candidateApplications.get(user.id) || []).find(
        (item) => item.id === applicationMatch[1],
      );
      if (!application) {
        send(404, "APPLICATION_NOT_FOUND");
        return;
      }
      application.version ??= 0;
      application.history ??= [
        { fromStatus: null, toStatus: application.status, occurredAt: application.appliedAt },
      ];
      if (req.method === "POST" && applicationMatch[2]) {
        if (body.version !== application.version) {
          send(409, "APPLICATION_VERSION_CONFLICT");
          return;
        }
        if (
          !["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEWING", "INACTIVE"].includes(
            application.status,
          )
        ) {
          send(400, "APPLICATION_IS_TERMINAL");
          return;
        }
        application.history.push({
          fromStatus: application.status,
          toStatus: "WITHDRAWN",
          occurredAt: new Date().toISOString(),
        });
        application.status = "WITHDRAWN";
        application.version++;
      } else if (req.method !== "GET" || applicationMatch[2]) {
        send(404, "NOT_FOUND");
        return;
      }
      send(200, "Application detail", {
        ...application,
        canViewCv: application.canViewCv !== false,
        reviewWindowEndsAt: application.reviewWindowEndsAt ?? null,
        inactivityDeadline:
          application.status === "INACTIVE" ? null : (application.inactivityDeadline ?? null),
      });
      return;
    }

    const candidateApplicationCvMatch =
      /^\/api\/candidate\/applications\/([^/]+)\/cv\/download-url$/.exec(path);
    if (req.method === "GET" && candidateApplicationCvMatch) {
      const application = (candidateApplications.get(user.id) || []).find(
        (item) => item.id === candidateApplicationCvMatch[1],
      );
      if (!application || application.canViewCv === false || !application.cvFileName) {
        send(404, "CV_NOT_FOUND");
        return;
      }
      send(200, "Download URL", {
        url: "/api/mock/certificate.pdf",
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        fileName: application.cvFileName,
      });
      return;
    }

    if (req.method === "GET" && path === "/api/candidate/applications") {
      const status = url.searchParams.get("status") || "";
      if (
        status &&
        ![
          "SUBMITTED",
          "UNDER_REVIEW",
          "SHORTLISTED",
          "INTERVIEWING",
          "HIRED",
          "REJECTED",
          "WITHDRAWN",
          "INACTIVE",
        ].includes(status)
      ) {
        send(400, "40001 INVALID_STATUS");
        return;
      }
      const rawSearch = (url.searchParams.get("search") || "").trim().slice(0, 150);
      const normalize = (value) =>
        value
          .toLocaleLowerCase("vi")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/đ/g, "d");
      const search = normalize(rawSearch);
      const pageNumber = Math.max(0, Number(url.searchParams.get("page") || 0) || 0);
      const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("size") || 20) || 20));
      const filtered = (candidateApplications.get(user.id) || []).filter((application) => {
        if (status && application.status !== status) return false;
        if (!search) return true;
        return (
          normalize(application.jobTitle).includes(search) ||
          normalize(application.companyName).includes(search)
        );
      });
      const totalElements = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalElements / pageSize));
      const safePage = Math.min(pageNumber, totalPages - 1);
      const start = safePage * pageSize;
      const applicationWithAliases = (application) => ({
        ...application,
        company: application.companyName,
        workArrangement: application.workMode,
        applicationDeadline: application.deadline,
        jobLocation: application.location,
        cvFile: application.cvFileName,
      });
      send(200, "Applications retrieved successfully", {
        content: filtered.slice(start, start + pageSize).map(applicationWithAliases),
        pageNumber: safePage,
        pageSize,
        totalElements,
        totalPages,
        first: safePage === 0,
        last: safePage >= totalPages - 1,
      });
      return;
    }

    // POST /api/mock/notifications — dev fixture: deliver a notification to the
    // signed-in recipient so a client can observe its polling.
    if (req.method === "POST" && path === "/api/mock/notifications") {
      const audience = String(body.audience || "CANDIDATE").toUpperCase();
      const items = candidateNotifications.get(user.id) || [];
      const id = String(items.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1);
      items.push({
        ...(body.applicationId ? { applicationId: String(body.applicationId) } : {}),
        ...(body.action && typeof body.action === "object" ? { action: body.action } : {}),
        id,
        audience,
        type: body.type || "ANNOUNCEMENT_PUBLISHED",
        category: body.category || "announcement",
        title: body.title || "Thông báo mới",
        body: body.body || "Một thông báo mới vừa được gửi tới bạn.",
        createdAt: new Date().toISOString(),
        read: false,
      });
      candidateNotifications.set(user.id, items);
      send(201, "Notification delivered", { id });
      return;
    }

    // The inbox mirrors the backend contract: recipient scoped, newest first
    // by id, and the same filters the frontend polls with
    // (read, category, eventType, audience, sinceId).
    const inbox = (audience) => {
      const all = (candidateNotifications.get(user.id) || []).slice();
      const scoped = audience
        ? all.filter((item) => (item.audience || "CANDIDATE") === audience)
        : all;
      return scoped.sort((a, b) => Number(b.id) - Number(a.id));
    };
    const requestedAudience = (url.searchParams.get("audience") || "").trim().toUpperCase();

    // GET /api/me/notifications/unread-count — badge count.
    if (req.method === "GET" && path === "/api/me/notifications/unread-count") {
      const items = inbox(requestedAudience || null);
      send(200, "Unread count retrieved successfully", {
        unreadCount: items.filter((item) => !item.read).length,
      });
      return;
    }

    // GET /api/me/notifications/sync — one polling round: the rows newer than
    // the watermark plus the counters of the inbox.
    if (req.method === "GET" && path === "/api/me/notifications/sync") {
      const all = inbox(requestedAudience || null);
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 100) || 100));
      const sinceIdRaw = url.searchParams.get("sinceId");
      const sinceId = sinceIdRaw === null || sinceIdRaw === "" ? null : Number(sinceIdRaw);
      const latestId = all.length > 0 ? Number(all[0].id) : null;
      const unreadCount = all.filter((item) => !item.read).length;
      const totalCount = all.length;
      const delta =
        sinceId !== null && Number.isFinite(sinceId)
          ? all.filter((item) => Number(item.id) > sinceId)
          : all;
      const hasMore = delta.length > limit;
      const items = delta.slice(0, limit);
      const etag = `W/"${user.id}:${requestedAudience || "ALL"}:${latestId ?? 0}:${unreadCount}:${totalCount}"`;
      // A conditional request whose tag still matches gets no body at all.
      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304, { ETag: etag, "Cache-Control": "no-store" });
        res.end();
        return;
      }
      send(
        200,
        "Notification sync retrieved successfully",
        {
          items,
          unreadCount,
          totalCount,
          latestId,
          hasMore,
          serverTime: new Date().toISOString(),
        },
        { ETag: etag },
      );
      return;
    }

    // GET /api/me/notifications/{id} — one recipient owned item.
    if (req.method === "GET" && path.startsWith("/api/me/notifications/")) {
      const id = decodeURIComponent(path.slice("/api/me/notifications/".length));
      const item = inbox(null).find((entry) => entry.id === id);
      if (!item) {
        send(404, "40406 Thông báo không tồn tại.");
        return;
      }
      send(200, "Notification retrieved successfully", item);
      return;
    }

    // GET /api/me/notifications?page&size — paginated inbox, newest first.
    if (req.method === "GET" && path === "/api/me/notifications") {
      const pageNumber = Math.max(0, Number(url.searchParams.get("page") || 0) || 0);
      const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("size") || 20) || 20));
      const readFilter = url.searchParams.get("read");
      const category = (url.searchParams.get("category") || "").trim().toLowerCase();
      const eventType = (url.searchParams.get("eventType") || "").trim().toUpperCase();
      const sinceIdRaw = url.searchParams.get("sinceId");
      const sinceId = sinceIdRaw === null || sinceIdRaw === "" ? null : Number(sinceIdRaw);
      let items = inbox(requestedAudience || null);
      if (readFilter === "true") items = items.filter((item) => item.read);
      if (readFilter === "false") items = items.filter((item) => !item.read);
      if (category) {
        items = items.filter((item) => (item.category || "").toLowerCase() === category);
      }
      if (eventType) {
        items = items.filter((item) => (item.type || "").toUpperCase() === eventType);
      }
      if (sinceId !== null && Number.isFinite(sinceId)) {
        items = items.filter((item) => Number(item.id) > sinceId);
      }
      const unreadCount = items.filter((item) => !item.read).length;
      const totalElements = items.length;
      const totalPages = Math.max(1, Math.ceil(totalElements / pageSize));
      const safePage = Math.min(pageNumber, totalPages - 1);
      const start = safePage * pageSize;
      const page = items.slice(start, start + pageSize);
      send(200, "Notifications retrieved successfully", {
        content: page,
        pageNumber: safePage,
        pageSize,
        totalElements,
        totalPages,
        unreadCount,
        first: safePage === 0,
        last: safePage >= totalPages - 1,
      });
      return;
    }

    // PATCH /api/me/notifications/read — mark every unread row read at once.
    if (req.method === "PATCH" && path === "/api/me/notifications/read") {
      const readAt = new Date().toISOString();
      let updatedCount = 0;
      for (const item of inbox(requestedAudience || null)) {
        if (item.read) continue;
        item.read = true;
        item.readAt = readAt;
        updatedCount += 1;
      }
      send(200, "Đã đánh dấu tất cả thông báo là đã đọc.", { updatedCount, readAt });
      return;
    }

    // PATCH /api/me/notifications/{id}/read — mark a single notification read.
    const notifReadMatch = /^\/api\/me\/notifications\/([^\/]+)\/read$/.exec(path);
    if (req.method === "PATCH" && notifReadMatch) {
      const id = notifReadMatch[1];
      const items = candidateNotifications.get(user.id) || [];
      const item = items.find((item) => item.id === id);
      if (!item) {
        send(404, "40401 Thông báo không tồn tại.");
        return;
      }
      if (item.read === true && item.readAt) {
        send(200, "Thông báo đã được đọc.", { id, readAt: item.readAt });
        return;
      }
      const readAt = new Date().toISOString();
      item.read = true;
      item.readAt = readAt;
      send(200, "Đã đánh dấu thông báo đã đọc.", { id, readAt });
      return;
    }

    const cvMatch = /^\/api\/v1\/candidate\/cvs\/([^/]+)\/download-url$/.exec(path);
    if (req.method === "POST" && path === "/api/reports") {
      let payload = null;
      try {
        payload = body.report instanceof Blob ? JSON.parse(await body.report.text()) : body.report;
      } catch {
        payload = null;
      }
      const complaint =
        payload && typeof payload.complaint === "string" ? payload.complaint.trim() : "";
      if (
        !payload ||
        !["COMPANY", "JOB", "CANDIDATE"].includes(payload.targetType) ||
        typeof payload.targetId !== "string" ||
        complaint.length < 10 ||
        complaint.length > 5000
      ) {
        send(400, "40001 INVALID_REPORT");
        return;
      }
      const report = {
        id: nextReportId++,
        reporterId: user.id,
        targetType: payload.targetType,
        targetId: payload.targetId,
        status: "OPEN",
        complaint,
        processingOutcome: null,
        createdAt: new Date().toISOString(),
        evidence: [],
      };
      staffReports.unshift(report);
      send(200, "Report submitted", {
        id: report.id,
        targetType: report.targetType,
        targetId: report.targetId,
        status: report.status,
        createdAt: report.createdAt,
      });
      return;
    }

    if (path === "/api/staff/reports" || path.startsWith("/api/staff/reports/")) {
      if (user.role !== "STAFF") {
        send(403, "40300 FORBIDDEN");
        return;
      }
      if (req.method === "GET" && path === "/api/staff/reports") {
        const status = url.searchParams.get("status") || "ALL";
        const targetType = url.searchParams.get("targetType") || "ALL";
        if (
          !["ALL", "OPEN", "IN_REVIEW", "RESOLVED", "REJECTED"].includes(status) ||
          !["ALL", "COMPANY", "JOB", "CANDIDATE"].includes(targetType)
        ) {
          send(400, "40001 INVALID_REPORT_FILTER");
          return;
        }
        const matches = [...staffReports]
          .filter((report) => status === "ALL" || report.status === status)
          .filter((report) => targetType === "ALL" || report.targetType === targetType)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
        const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
        const size = Math.min(100, Math.max(1, Number(url.searchParams.get("size")) || 20));
        const totalElements = matches.length;
        const totalPages = Math.max(1, Math.ceil(totalElements / size));
        send(200, "Staff reports retrieved successfully", {
          content: matches
            .slice(page * size, page * size + size)
            .map((report) => reportSummary(report)),
          pageNumber: page,
          pageSize: size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
        });
        return;
      }
      const evidenceMatch = /^\/api\/staff\/reports\/(\d+)\/evidence\/([\w-]+)$/.exec(path);
      if (req.method === "GET" && evidenceMatch) {
        const report = staffReports.find((entry) => entry.id === Number(evidenceMatch[1]));
        const file = report?.evidence?.find((entry) => entry.id === evidenceMatch[2]);
        if (!file || file.available !== true || typeof file.content !== "string") {
          send(404, "REPORT_EVIDENCE_NOT_FOUND");
          return;
        }
        res.writeHead(200, {
          "Content-Type": file.contentType,
          "Content-Disposition": `attachment; filename="${file.filename}"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(Buffer.from(file.content, "utf8"));
        return;
      }
      const reportMatch = /^\/api\/staff\/reports\/(\d+)$/.exec(path);
      if (reportMatch) {
        const report = staffReports.find((entry) => entry.id === Number(reportMatch[1]));
        if (!report) {
          send(404, "REPORT_NOT_FOUND");
          return;
        }
        if (req.method === "GET") {
          send(200, "Staff report retrieved successfully", reportDetail(report));
          return;
        }
        if (req.method === "PATCH") {
          if (!["IN_REVIEW", "RESOLVED", "REJECTED"].includes(body?.status)) {
            send(400, "40001 INVALID_REPORT_STATUS");
            return;
          }
          const outcome =
            typeof body.processingOutcome === "string" ? body.processingOutcome.trim() : "";
          if (outcome.length > 2000) {
            send(400, "40001 INVALID_PROCESSING_OUTCOME");
            return;
          }
          report.status = body.status;
          if (outcome) report.processingOutcome = outcome;
          send(200, "Report updated", reportDetail(report));
          return;
        }
      }
    }

    if (path.startsWith("/api/staff/accounts/")) {
      if (user.role !== "STAFF") {
        send(403, "40300 FORBIDDEN");
        return;
      }
      const accountMatch = /^\/api\/staff\/accounts\/(users|companies)(?:\/(\d+))?$/.exec(path);
      if (accountMatch) {
        const type = accountMatch[1];
        const accountRows =
          type === "users"
            ? users.map((entry) => ({
                id: entry.id,
                username: entry.username,
                firstName: entry.firstName,
                lastName: entry.lastName,
                email: entry.email,
                role: entry.role,
                emailVerified: entry.emailVerified ?? true,
                status: "ACTIVE",
                createdAt: "2026-01-10T00:00:00Z",
                updatedAt: "2026-11-01T00:00:00Z",
                activeBan: null,
                canBan: entry.role !== "STAFF",
                canUnban: false,
              }))
            : publicJobCompanies.map((entry) => ({
                id: entry.id,
                name: entry.name,
                taxCode: `0312${String(entry.id).padStart(6, "0")}`,
                verificationStatus: "VERIFIED",
                isBanned: false,
                createdAt: "2026-01-15T00:00:00Z",
                updatedAt: "2026-11-01T00:00:00Z",
                activeBan: null,
                canBan: true,
                canUnban: false,
              }));
        if (req.method === "GET" && accountMatch[2]) {
          const row = accountRows.find((entry) => entry.id === Number(accountMatch[2]));
          if (!row) {
            send(404, "40400 ACCOUNT_NOT_FOUND");
            return;
          }
          send(200, "Staff account retrieved successfully", row);
          return;
        }
        if (req.method === "GET") {
          const keyword = (url.searchParams.get("q") || "").trim().toLowerCase();
          const rows = accountRows.filter(
            (row) =>
              !keyword ||
              [row.username, row.firstName, row.lastName, row.email, row.name, row.taxCode]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(keyword)),
          );
          const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
          const size = Math.min(100, Math.max(1, Number(url.searchParams.get("size")) || 20));
          const totalElements = rows.length;
          const totalPages = Math.max(1, Math.ceil(totalElements / size));
          send(200, "Staff accounts retrieved successfully", {
            content: rows.slice(page * size, (page + 1) * size),
            pageNumber: page,
            pageSize: size,
            totalElements,
            totalPages,
            first: page === 0,
            last: page + 1 >= totalPages,
          });
          return;
        }
      }
    }

    if (
      path === "/api/staff/job-revisions" ||
      path.startsWith("/api/staff/job-revisions/") ||
      path.startsWith("/api/staff/jobs/")
    ) {
      if (user.role !== "STAFF") {
        send(403, "40300 FORBIDDEN");
        return;
      }
      if (req.method === "GET" && path === "/api/staff/job-revisions") {
        const status = url.searchParams.get("status") || "ALL";
        if (!["ALL", "PENDING_REVIEW", "APPROVED", "REJECTED", "WITHDRAWN"].includes(status)) {
          send(400, "40001 INVALID_REVISION_STATUS");
          return;
        }
        const keyword = (url.searchParams.get("q") || "").trim().toLowerCase();
        const rows = staffJobRevisions
          .filter((row) => status === "ALL" || row.state === status)
          .filter(
            (row) =>
              !keyword ||
              row.content.title.toLowerCase().includes(keyword) ||
              row.companyName.toLowerCase().includes(keyword),
          )
          .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt) || b.id - a.id);
        send(200, "Staff job revisions retrieved successfully", jobPage(rows, url));
        return;
      }
      const scanMatch = /^\/api\/staff\/job-revisions\/(\d+)\/scans\/latest$/.exec(path);
      if (req.method === "GET" && scanMatch) {
        send(200, "Latest scan retrieved successfully", null);
        return;
      }
      const decisionMatch = /^\/api\/staff\/job-revisions\/(\d+)\/decision$/.exec(path);
      if (req.method === "PUT" && decisionMatch) {
        const review = staffJobRevisions.find((row) => row.id === Number(decisionMatch[1]));
        if (!review) {
          send(404, "40400 REVISION_NOT_FOUND");
          return;
        }
        if (!["APPROVED", "REJECTED"].includes(body?.outcome)) {
          send(400, "40001 INVALID_DECISION");
          return;
        }
        if (
          body.expectedJobVersion !== review.jobVersion ||
          body.expectedRevisionVersion !== review.revisionVersion
        ) {
          send(409, "40022 CONCURRENT_MODIFICATION");
          return;
        }
        review.state = body.outcome;
        review.approvalEligible = false;
        review.reviewerUserId = user.id;
        review.decidedAt = new Date().toISOString();
        review.rejectionReason = body.outcome === "REJECTED" ? (body.reason ?? null) : null;
        review.jobVersion += 1;
        review.revisionVersion += 1;
        send(200, "Decision recorded", {
          jobId: review.jobId,
          revisionId: review.id,
          outcome: body.outcome,
          publicationStatus: review.state === "APPROVED" ? "PUBLISHED" : "PAUSED",
          jobVersion: review.jobVersion,
          revisionVersion: review.revisionVersion,
        });
        return;
      }
      const revisionMatch = /^\/api\/staff\/job-revisions\/(\d+)$/.exec(path);
      if (req.method === "GET" && revisionMatch) {
        const review = staffJobRevisions.find((row) => row.id === Number(revisionMatch[1]));
        if (!review) {
          send(404, "40400 REVISION_NOT_FOUND");
          return;
        }
        send(200, "Staff job revision retrieved successfully", review);
        return;
      }
      const jobHistoryMatch = /^\/api\/staff\/jobs\/(\d+)\/revisions$/.exec(path);
      if (req.method === "GET" && jobHistoryMatch) {
        const rows = staffJobRevisions
          .filter((row) => row.jobId === Number(jobHistoryMatch[1]))
          .sort((a, b) => b.revisionNumber - a.revisionNumber);
        send(200, "Job revisions retrieved successfully", jobPage(rows, url));
        return;
      }
    }

    if (path === "/api/candidate/saved-jobs" || path.startsWith("/api/candidate/saved-jobs/")) {
      const rows = savedJobRows.get(user.id) ?? [];
      const sendPage = () => {
        const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
        const size = Math.min(50, Math.max(1, Number(url.searchParams.get("size")) || 10));
        const totalElements = rows.length;
        const totalPages = Math.max(1, Math.ceil(totalElements / size));
        send(200, "Saved jobs retrieved successfully", {
          content: rows.slice(page * size, (page + 1) * size).map((row) => {
            const job = publicJobs.find((entry) => entry.id === row.jobId);
            return {
              jobId: row.jobId,
              savedAt: row.savedAt,
              available: Boolean(job),
              job: job ? publicJobDetail(job) : null,
            };
          }),
          pageNumber: page,
          pageSize: size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
        });
      };
      if (req.method === "GET" && path === "/api/candidate/saved-jobs") {
        sendPage();
        return;
      }
      if (req.method === "GET" && path === "/api/candidate/saved-jobs/count") {
        send(200, "Saved job count retrieved successfully", rows.length);
        return;
      }
      const savedMatch = /^\/api\/candidate\/saved-jobs\/(\d+)(\/saved)?$/.exec(path);
      if (savedMatch) {
        const jobId = Number(savedMatch[1]);
        if (savedMatch[2]) {
          if (req.method === "GET") {
            send(
              200,
              "Saved flag retrieved successfully",
              rows.some((row) => row.jobId === jobId),
            );
            return;
          }
        } else if (req.method === "POST") {
          const job = publicJobs.find((entry) => entry.id === jobId);
          if (!job) {
            send(404, "40478 JOB_NOT_FOUND: The job posting could not be found.");
            return;
          }
          let row = rows.find((entry) => entry.jobId === jobId);
          if (!row) {
            row = { jobId, savedAt: new Date().toISOString() };
            rows.unshift(row);
            savedJobRows.set(user.id, rows);
          }
          send(200, "Job saved", {
            jobId: row.jobId,
            savedAt: row.savedAt,
            available: true,
            job: publicJobDetail(job),
          });
          return;
        } else if (req.method === "DELETE") {
          const index = rows.findIndex((entry) => entry.jobId === jobId);
          if (index >= 0) rows.splice(index, 1);
          send(200, "Job removed from saved", null);
          return;
        }
      }
    }

    if (
      path === "/api/candidate/recently-viewed" ||
      path.startsWith("/api/candidate/recently-viewed/")
    ) {
      const rows = recentlyViewedRows.get(user.id) ?? [];
      const sendPage = () => {
        const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
        const size = Math.min(50, Math.max(1, Number(url.searchParams.get("size")) || 10));
        const totalElements = rows.length;
        const totalPages = Math.max(1, Math.ceil(totalElements / size));
        send(200, "Recently viewed jobs retrieved successfully", {
          content: rows.slice(page * size, (page + 1) * size).map((row) => {
            const job = publicJobs.find((entry) => entry.id === row.jobId);
            return {
              jobId: row.jobId,
              viewedAt: row.viewedAt,
              available: Boolean(job),
              job: job ? publicJobDetail(job) : null,
            };
          }),
          pageNumber: page,
          pageSize: size,
          totalElements,
          totalPages,
          first: page === 0,
          last: page + 1 >= totalPages,
        });
      };
      if (req.method === "GET" && path === "/api/candidate/recently-viewed") {
        sendPage();
        return;
      }
      if (req.method === "GET" && path === "/api/candidate/recently-viewed/count") {
        send(200, "Recently viewed count retrieved successfully", rows.length);
        return;
      }
      if (req.method === "DELETE" && path === "/api/candidate/recently-viewed") {
        rows.length = 0;
        recentlyViewedRows.set(user.id, rows);
        send(200, "Viewing history cleared", null);
        return;
      }
      const recentMatch = /^\/api\/candidate\/recently-viewed\/(\d+)$/.exec(path);
      if (req.method === "POST" && recentMatch) {
        const jobId = Number(recentMatch[1]);
        const job = publicJobs.find((entry) => entry.id === jobId);
        if (!job) {
          send(404, "40478 JOB_NOT_FOUND: The job posting could not be found.");
          return;
        }
        const index = rows.findIndex((entry) => entry.jobId === jobId);
        if (index >= 0) rows.splice(index, 1);
        rows.unshift({ jobId, viewedAt: new Date().toISOString() });
        if (rows.length > 50) rows.length = 50;
        recentlyViewedRows.set(user.id, rows);
        send(200, "View recorded");
        return;
      }
    }

    const ownReviewRoute = /^\/api\/candidate\/companies\/(\d+)\/review$/.exec(path);
    if (ownReviewRoute) {
      const companyId = Number(ownReviewRoute[1]);
      if (req.method === "GET") {
        const review = companyReviewRows.find(
          (row) => row.companyId === companyId && row.candidateId === user.id,
        );
        send(
          200,
          "Own review retrieved successfully",
          review
            ? {
                ...review,
                overallRating: Number(
                  (
                    (review.environmentRating +
                      review.compensationRating +
                      review.advancementRating +
                      review.managementRating) /
                    4
                  ).toFixed(2),
                ),
              }
            : null,
        );
        return;
      }
      if (req.method === "PUT") {
        const ratings = [
          body?.environmentRating,
          body?.compensationRating,
          body?.advancementRating,
          body?.managementRating,
        ];
        if (ratings.some((value) => !Number.isInteger(value) || value < 1 || value > 5)) {
          send(400, "40001 INVALID_RATING");
          return;
        }
        const existing = companyReviewRows.find(
          (row) => row.companyId === companyId && row.candidateId === user.id,
        );
        const now = new Date().toISOString();
        const comment =
          typeof body?.comment === "string" && body.comment.trim() ? body.comment.trim() : null;
        const row = existing ?? {
          id: companyReviewRows.length + 1,
          companyId,
          candidateId: user.id,
          createdAt: now,
        };
        Object.assign(row, {
          environmentRating: ratings[0],
          compensationRating: ratings[1],
          advancementRating: ratings[2],
          managementRating: ratings[3],
          comment,
          updatedAt: now,
        });
        if (!existing) companyReviewRows.push(row);
        send(200, "Review saved", {
          ...row,
          overallRating: Number(
            ((ratings[0] + ratings[1] + ratings[2] + ratings[3]) / 4).toFixed(2),
          ),
        });
        return;
      }
    }

    if (req.method === "GET" && path === "/api/candidate/cvs") {
      const profile = candidateProfiles.get(user.id) || {
        id: randomUUID(),
        userId: user.id,
        email: user.email,
        fullName: `${user.lastName} ${user.firstName}`.trim(),
        avatarUrl: null,
        phoneNumber: user.phone || null,
        skills: [],
        experience: [],
        education: [],
        isPublic: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      candidateProfiles.set(user.id, profile);
      const cvs = candidateCvs.get(user.id) || [];
      send(200, "CVs", cvs);
      return;
    }

    if (req.method === "POST" && path === "/api/candidate/cvs/upload-url") {
      const profile = candidateProfiles.get(user.id) || {
        id: randomUUID(),
        userId: user.id,
        email: user.email,
        fullName: `${user.lastName} ${user.firstName}`.trim(),
        avatarUrl: null,
        phoneNumber: user.phone || null,
        skills: [],
        experience: [],
        education: [],
        isPublic: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      candidateProfiles.set(user.id, profile);
      const cvs = candidateCvs.get(user.id) || [];
      if (cvs.length >= 5) {
        send(400, "40022 CV quota exceeded");
        return;
      }
      if (!body.consentGiven) {
        send(400, "40020 Consent required");
        return;
      }
      const publicId = `candidates/${profile.id}/cvs/${randomUUID()}`;
      send(200, "Upload URL", {
        url: "/api/mock/cloudinary-upload",
        apiKey: "mock-api-key",
        timestamp: "1234567890",
        signature: "mock-signature",
        publicId,
      });
      return;
    }

    if (req.method === "POST" && path === "/api/mock/cloudinary-upload") {
      const file = body.file;
      if (!file) {
        send(400, "40021 Invalid CV file");
        return;
      }
      const publicId = body.public_id || body.publicId;
      if (!publicId) {
        send(400, "40021 Missing public id");
        return;
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const fileName = file.name || "upload.bin";
      const extension = fileName.split(".").pop()?.toLowerCase() || "pdf";
      const contentTypes = {
        pdf: "application/pdf",
        doc: "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
      const contentType =
        file.type && contentTypes[extension] === file.type
          ? file.type
          : contentTypes[extension] || "application/octet-stream";
      cvAssets.set(publicId, {
        publicId,
        fileName,
        bytes,
        size: file.size || bytes.length,
        contentType,
        extension,
      });
      send(200, "uploaded", { public_id: publicId, bytes: file.size || bytes.length });
      return;
    }

    if (req.method === "POST" && path === "/api/candidate/cvs") {
      const profile = candidateProfiles.get(user.id);
      if (!profile) {
        send(404, "40401 Not found");
        return;
      }
      if (!body.fileName || !body.publicId) {
        send(400, "40000 Validation failed");
        return;
      }
      const asset = cvAssets.get(body.publicId);
      if (!asset) {
        send(400, "40023 Cannot verify uploaded file");
        return;
      }
      const expectedFolder = `candidates/${profile.id}/cvs/`;
      if (!body.publicId.startsWith(expectedFolder)) {
        send(400, "40023 Cannot verify uploaded file");
        return;
      }
      const cvs = candidateCvs.get(user.id) || [];
      if (cvs.length >= 5) {
        send(400, "40022 CV quota exceeded");
        return;
      }
      if (cvs.some((cv) => cv.publicId === body.publicId)) {
        send(409, "40902 CV already registered");
        return;
      }
      const format = body.fileName.split(".").pop()?.toLowerCase();
      const contentTypes = {
        pdf: "application/pdf",
        doc: "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
      if (!contentTypes[format]) {
        send(400, "40021 Invalid CV file");
        return;
      }
      const cv = {
        id: randomUUID(),
        candidateId: profile.id,
        fileName: body.fileName,
        fileSize: asset.size,
        contentType: asset.contentType || contentTypes[format],
        publicId: body.publicId,
        isDefault: cvs.length === 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      cvs.unshift(cv);
      candidateCvs.set(user.id, cvs);
      send(201, "CV uploaded successfully", cv);
      return;
    }

    if (req.method === "GET" && cvMatch) {
      const profile = candidateProfiles.get(user.id);
      if (!profile) {
        send(404, "40401 Not found");
        return;
      }
      const cvs = candidateCvs.get(user.id) || [];
      const cv = cvs.find((item) => item.id === cvMatch[1]);
      if (!cv) {
        send(404, "40405 CV not found");
        return;
      }
      const url = `/api/mock/cloudinary-download?publicId=${encodeURIComponent(cv.publicId)}`;
      send(200, "Download URL", {
        url,
        apiKey: null,
        timestamp: null,
        signature: null,
        publicId: cv.publicId,
      });
      return;
    }

    if (req.method === "GET" && path === "/api/mock/cloudinary-download") {
      const publicId = url.searchParams.get("publicId");
      const asset = cvAssets.get(publicId);
      if (!asset) {
        send(404, "File not found");
        return;
      }
      res.writeHead(200, { "Content-Type": asset.contentType });
      res.end(asset.bytes);
      return;
    }

    if (req.method === "POST" && path === "/api/companies/verification-request") {
      if (!body.file) {
        send(410, "41030 ONBOARDING_RETIRED");
        return;
      }
      if (!user.emailVerified) {
        send(403, "40335 EMAIL_VERIFICATION_REQUIRED");
        return;
      }
      if (membership(user)) {
        send(409, "Tài khoản đã là thành viên công ty.");
        return;
      }
      if (
        !body.name?.trim() ||
        !body.taxCode?.trim() ||
        !body.legal?.workAddress?.trim() ||
        !body.legal?.submitterPosition?.trim() ||
        !body.legal?.declarationAccepted ||
        !body.file?.size
      ) {
        send(400, "Thông tin công ty chưa hợp lệ.");
        return;
      }
      if (companies.some((company) => company.taxCode === body.taxCode)) {
        send(409, "Mã số thuế hoặc email công ty đã được đăng ký.");
        return;
      }
      const now = new Date().toISOString();
      const company = {
        id: Math.max(100, ...companies.map((company) => company.id)) + 1,
        ownerId: user.id,
        name: body.name,
        taxCode: body.taxCode,
        email: user.email,
        registrationCertificateUrl: "http://localhost:5137/api/mock/certificate.pdf",
        verificationStatus: "PENDING",
        rejectionReason: null,
        version: 0,
        createdAt: now,
        updatedAt: now,
        verifiedAt: null,
        verifiedBy: null,
      };
      companies.push(company);
      send(201, "Company submitted for verification", company);
      return;
    }
    if (req.method === "GET" && path === "/api/admin/companies/verifications") {
      if (user.role !== "STAFF") {
        send(403, "Admin required");
        return;
      }
      const status = url.searchParams.get("status") || "PENDING";
      const content = companies
        .filter((company) => status === "ALL" || company.verificationStatus === status)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
      const pageSize = Math.max(1, Math.min(100, Number(url.searchParams.get("size")) || 20));
      const pageNumber = Math.max(0, Number(url.searchParams.get("page")) || 0);
      const totalPages = Math.ceil(content.length / pageSize);
      send(200, "ok", {
        content: content.slice(pageNumber * pageSize, (pageNumber + 1) * pageSize),
        pageNumber,
        pageSize,
        totalElements: content.length,
        totalPages,
        first: pageNumber === 0,
        last: pageNumber >= totalPages - 1,
      });
      return;
    }
    const historyMatch = /^\/api\/admin\/companies\/(\d+)\/verification-history$/.exec(path);
    if (req.method === "GET" && historyMatch) {
      if (user.role !== "STAFF") {
        send(403, "Staff required");
        return;
      }
      if (!companies.some((company) => company.id === Number(historyMatch[1]))) {
        send(404, "COMPANY_NOT_FOUND");
        return;
      }
      send(200, "ok", []);
      return;
    }
    const adminDecision = /^\/api\/admin\/companies\/(\d+)\/(verify|reject)$/.exec(path);
    if (req.method === "PUT" && adminDecision) {
      if (user.role !== "STAFF") {
        send(403, "Admin required");
        return;
      }
      const company = companies.find((company) => company.id === Number(adminDecision[1]));
      if (!company) {
        send(404, "Company not found");
        return;
      }
      if (company.version !== body.expectedVersion || company.verificationStatus !== "PENDING") {
        send(409, "CONCURRENT_MODIFICATION");
        return;
      }
      if (
        (adminDecision[2] === "reject" || body.status === "REJECTED") &&
        (typeof body.rejectionReason !== "string" ||
          body.rejectionReason.trim().length < 10 ||
          body.rejectionReason.trim().length > 1000)
      ) {
        send(400, "INVALID_REJECTION_REASON");
        return;
      }
      Object.assign(company, {
        verificationStatus:
          adminDecision[2] === "reject" || body.status === "REJECTED" ? "REJECTED" : "VERIFIED",
        rejectionReason:
          adminDecision[2] === "reject" || body.status === "REJECTED"
            ? body.rejectionReason.trim()
            : null,
        version: company.version + 1,
        verifiedBy: user.id,
        verifiedAt: new Date().toISOString(),
      });
      send(200, "Company reviewed", company);
      return;
    }
    if (req.method === "GET" && path === "/api/companies/me/verification") {
      const company = companies.find((company) => company.ownerId === user.id);
      if (!company) {
        send(404, "Company not found");
        return;
      }
      send(200, "Company verification retrieved successfully", {
        ...company,
        companyId: company.id,
      });
      return;
    }
    const companyRoute = /^\/api\/companies\/(\d+)(\/resubmit)?$/.exec(path);
    if (companyRoute) {
      const company = companies.find((company) => company.id === Number(companyRoute[1]));
      if (!company || company.ownerId !== user.id) {
        send(403, "Company owner required");
        return;
      }
      if (req.method === "GET" && !companyRoute[2]) {
        send(200, "ok", company);
        return;
      }
      if (req.method === "PUT" && companyRoute[2]) {
        if (!body.file) {
          send(410, "41030 ONBOARDING_RETIRED");
          return;
        }
        if (!user.emailVerified) {
          send(403, "40335 EMAIL_VERIFICATION_REQUIRED");
          return;
        }
        if (company.verificationStatus !== "REJECTED" || company.version !== body.expectedVersion) {
          send(409, "CONCURRENT_MODIFICATION");
          return;
        }
        Object.assign(company, {
          name: body.name,
          email: user.email,
          verificationStatus: "PENDING",
          rejectionReason: null,
          version: company.version + 1,
        });
        send(200, "Company resubmitted", { ...company, companyId: company.id });
        return;
      }
    }
    send(404, "API mock chưa hỗ trợ đường dẫn này.");
  });
}
