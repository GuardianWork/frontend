/**
 * Demo copy shared by every recording flow.
 *
 * These are the strings the video must keep identical from part to part: the
 * company being verified, the people on camera, the job being published, the
 * applications passing through it and the labels lib/overlay.mjs draws.
 * Server-assigned IDs are not here — flows discover those at runtime.
 *
 * Keys are grouped by the shots in scripts/demo/recording-script.md:
 * part 1 (shots 01A–03) reads `person`, `company`,
 * `roles.register|recruiter|employer|staff` and `mock.emailCode`; shot 00 reads
 * `intro`; parts 2–7 read `jobs`, `candidate`, `recruiter`, `report` and
 * `accountManagement`.
 *
 * Values that can change per environment read the same DEMO_* variables the
 * flows used before, so one place controls both the UI text and the generated
 * certificate.
 */

const env = (name, fallback) => process.env[name] ?? fallback;

/** Builds both name orders the app renders, so flows never re-type a name. */
function person({ lastName, firstName, ...rest }) {
  return {
    lastName,
    firstName,
    // Headings, profile pages and the PDF certificate: họ trước, tên sau.
    fullName: `${lastName} ${firstName}`.trim(),
    // Member lists render first name first, e.g. "Linh Trần".
    displayName: `${firstName} ${lastName}`.trim(),
    ...rest,
  };
}

/** Required first line of every recorded job posting. */
const DEMO_DISCLAIMER = "Phục vụ bảo vệ đồ án, không tuyển dụng thực tế.";

/** Descriptions start with the disclaimer, then bullets the flow may edit. */
function jobDescription(intro, requirements) {
  return [
    `[DEMO] ${DEMO_DISCLAIMER}`,
    "",
    intro,
    "",
    ...requirements.map((line) => `- ${line}`),
  ].join("\n");
}

const MINH = person({
  lastName: env("DEMO_REGISTER_LAST_NAME", "Lê"),
  firstName: env("DEMO_REGISTER_FIRST_NAME", "Minh"),
});

/** Joins the company as the hiring recruiter at shot 05. */
const LINH = person({
  lastName: "Trần",
  firstName: "Linh",
  username: env("DEMO_RECRUITER_USERNAME", "recruiter_demo"),
  email: env("DEMO_RECRUITER_EMAIL", "linh.tran@demo.guardwork.test"),
  jobTitle: "Nhà tuyển dụng",
});

/** Applies to job A and owns applications B and C. */
const AN = person({
  lastName: "Nguyễn",
  firstName: "An",
  username: env("DEMO_CANDIDATE_USERNAME", "candidate_demo"),
  email: env("DEMO_CANDIDATE_EMAIL", "an.nguyen@demo.guardwork.test"),
  phone: "+84 987 654 321",
  jobTitle: "Ứng viên",
});

/** Reviews the dossier and the job; the video only shows the role label. */
const STAFF = person({
  lastName: "Vũ",
  firstName: "Hà",
  username: env("DEMO_STAFF_USERNAME", "admin_demo"),
  jobTitle: "Nhân viên nền tảng",
});

/** Unrelated user used only for the lock/unlock situation (shots 26–27). */
const SECONDARY = person({
  lastName: "Trần",
  firstName: "Bảo",
  username: env("DEMO_SECONDARY_USERNAME", "bao_demo"),
  email: env("DEMO_SECONDARY_EMAIL", "bao.tran@demo.guardwork.test"),
  jobTitle: "Người dùng",
});

/** Status labels as the UI renders them; flows assert on these strings. */
const STATUS_LABELS = {
  submitted: "Đã ứng tuyển",
  underReview: "Đang xem xét",
  shortlisted: "Tiềm năng",
  interviewing: "Phỏng vấn",
  hired: "Đã tuyển",
  rejected: "Đã từ chối",
  withdrawn: "Đã rút",
};

/** Shot 23: internal reason and the separate feedback sent to the candidate. */
const REJECTION = {
  reasonCode: "EXPERIENCE_MISMATCH",
  reasonLabel: "Kinh nghiệm chưa phù hợp",
  feedback: "Cần bổ sung kinh nghiệm Go",
};

/** Shot 25: one report on job D, enough to show confirmation only. */
const REPORT = {
  // The dialog's four options are "Lừa đảo…", "Thông tin sai sự thật",
  // "Ngôn ngữ không phù hợp", "Khác"; the script only fixes the details field.
  reason: "Khác",
  details: "[DEMO] Kiểm tra chức năng gửi báo cáo",
};

const JOB_A_INTRO =
  "Đội nền tảng vận hành dịch vụ dùng chung cho các sản phẩm nội bộ. Vị trí này làm việc " +
  "cùng nhóm backend và trực tiếp thiết kế dịch vụ Go chịu tải cao.";
const JOB_A_DRAFT = [
  "Thiết kế và vận hành dịch vụ Go cho các sản phẩm nội bộ.",
  // Shot 07: the sentence the AI flags and Linh replaces on camera.
  "Chỉ tuyển nam.",
  "Phối hợp với nhóm kiểm thử để giữ chất lượng bản phát hành.",
];
const JOB_A_PUBLISHED = [
  "Thiết kế và vận hành dịch vụ Go cho các sản phẩm nội bộ.",
  "Có kinh nghiệm lập trình Go.",
  "Phối hợp với nhóm kiểm thử để giữ chất lượng bản phát hành.",
];

const JOB_B_INTRO = "Nhóm sản phẩm cần thêm người giữ các API Go ổn định trong mùa cao điểm.";
const JOB_C_INTRO = "Nhóm chất lượng cần người viết và duy trì bộ kiểm thử hồi quy.";
const JOB_D_INTRO =
  "Nhóm dữ liệu phụ trách đường ống tổng hợp số liệu tuyển dụng cho toàn hệ thống.";

export const COPY = Object.freeze({
  person: MINH,
  people: {
    recruiter: LINH,
    candidate: AN,
    staff: STAFF,
    secondary: SECONDARY,
  },
  company: {
    name: env("DEMO_COMPANY_NAME", "Công ty TNHH Giải Pháp Alpha"),
    taxCode: env("DEMO_COMPANY_TAX_CODE", "0101234567"),
    submitterPosition: "Tổng Giám đốc",
    workAddress: "Số 18 Lý Thường Kiệt, Phường Hàng Bài, Quận Hoàn Kiếm, Hà Nội",
    industry: "Công nghệ thông tin",
    // Company profile tab An opens at shot 11.
    reviewsTitle: "Đánh giá từ ứng viên",
    reviewsEmpty: "Chưa có đánh giá nào để hiển thị.",
  },
  roles: {
    register: "Vai: Minh · Đăng ký",
    candidate: "Vai: Minh · Người tìm việc → Nhà tuyển dụng",
    recruiter: "Vai: Minh · Nhà tuyển dụng",
    employer: "Vai: Minh · Đại diện doanh nghiệp",
    owner: "Vai: Minh · Chủ sở hữu",
    staff: "Vai: Nhân viên nền tảng",
    // Shot-by-shot labels from the shot table; the wording is what the video
    // shows, so it follows the "Vai / màn hình" column exactly.
    recruiterLinh: "Vai: Linh · Nhà tuyển dụng",
    recruiterDraft: "Vai: Linh · Nhân viên tuyển dụng",
    recruiterInbox: "Vai: Linh · Tiếp nhận hồ sơ",
    recruiterReview: "Vai: Linh · Xét tuyển",
    recruiterHire: "Vai: Linh · Xác nhận tuyển",
    recruiterWithdrawn: "Vai: Linh · Nhận kết quả rút đơn",
    recruiterReject: "Vai: Linh · Từ chối đơn C",
    candidateAn: "Vai: An · Người tìm việc",
    candidateCopilot: "Vai: An · Trợ lý AI",
    candidateProfile: "Vai: An · Hồ sơ cá nhân",
    candidateCvs: "Vai: An · Quản lý CV",
    candidateApply: "Vai: An · Ứng tuyển",
    candidateResult: "Vai: An · Nhận kết quả",
    candidateReview: "Vai: An · Đánh giá doanh nghiệp",
    candidateWithdraw: "Vai: An · Rút đơn B",
    candidateFeedback: "Vai: An · Xem phản hồi",
    candidateReport: "Vai: An · Báo cáo tin D",
    staffLock: "Vai: Nhân viên nền tảng · Khóa tài khoản",
    staffUnlock: "Vai: Nhân viên nền tảng · Mở khóa",
  },
  scenarios: {
    intro: "Giới thiệu tài khoản",
    submitDossier: "Doanh nghiệp gửi hồ sơ xác minh",
    reviewDossier: "Kiểm duyệt hồ sơ doanh nghiệp",
    inviteMember: "Mời thành viên tuyển dụng",
    acceptInvite: "Nhận lời mời vào công ty",
    createJob: "Tạo tin và phân công",
    aiReview: "AI phân tích mô tả",
    submitJob: "Gửi duyệt tin tuyển dụng",
    reviewJob: "Duyệt tin tuyển dụng",
    browseJobs: "Tìm việc đã đăng",
    companyProfile: "Hồ sơ doanh nghiệp",
    legalCopilot: "Trợ lý pháp luật",
    profile: "Cập nhật hồ sơ ứng viên",
    cvs: "Quản lý CV",
    apply: "Ứng tuyển",
    newApplication: "Đơn ứng tuyển mới",
    reviewApplication: "Xử lý đơn ứng tuyển",
    afterInterview: "Tình huống demo · Sau phỏng vấn",
    hired: "Kết quả tuyển dụng",
    reviewCompany: "Đánh giá doanh nghiệp",
    withdraw: "Tình huống 2 · Rút đơn",
    withdrawn: "Đơn đã rút",
    reject: "Tình huống 3 · Từ chối",
    rejected: "Phản hồi cho ứng viên",
    report: "Báo cáo tin tuyển dụng",
    accountManagement: "Tình huống độc lập · Quản lý tài khoản",
  },
  notes: {
    deployed: "Hệ thống đã triển khai · Dữ liệu demo",
    disclaimer: DEMO_DISCLAIMER,
    demoTag: "[DEMO]",
  },
  /** Shot 00: the account table the intro shows before any action. */
  intro: {
    heading: "Các tài khoản dùng trong phần demo",
    columns: ["Tên hiển thị", "Tên đăng nhập demo", "Vai trò", "Trạng thái ban đầu"],
    rows: [
      {
        display: MINH.fullName,
        // The account does not exist yet, so the table marks the username as
        // planned instead of printing a value that is wrong on camera.
        usernameLabel: "Tên đăng nhập dự kiến",
        username: "minh_demo_<mã lần quay>",
        role: "Chủ sở hữu · Đại diện doanh nghiệp",
        initialState: "Chưa đăng ký",
      },
      {
        display: LINH.fullName,
        username: LINH.username,
        role: LINH.jobTitle,
        initialState: "Đã có tài khoản, chưa tham gia công ty",
      },
      {
        display: AN.fullName,
        username: AN.username,
        role: AN.jobTitle,
        initialState: "Đã có một CV, chưa ứng tuyển tin A",
      },
      {
        display: STAFF.fullName,
        username: STAFF.username,
        role: STAFF.jobTitle,
        initialState: "Có quyền kiểm duyệt và quản lý tài khoản",
      },
      {
        display: SECONDARY.fullName,
        username: SECONDARY.username,
        role: SECONDARY.jobTitle,
        initialState: "Chưa bị khóa, dùng trong tình huống độc lập",
      },
    ],
  },
  statuses: STATUS_LABELS,
  /** Jobs A–D from the "Dữ liệu" table; A is created on camera at shot 06. */
  jobs: {
    a: {
      title: "[DEMO] Kỹ sư nền tảng (Go)",
      location: "Hà Nội",
      industry: "Công nghệ thông tin",
      employmentType: { code: "FULL_TIME", label: "Toàn thời gian" },
      workArrangement: { code: "HYBRID", label: "Kết hợp" },
      deadline: "2027-01-15",
      headcount: 2,
      compensation: {
        minimum: 35_000_000,
        maximum: 52_000_000,
        currency: "VND",
        label: "35.000.000 – 52.000.000 VND/tháng",
      },
      intro: JOB_A_INTRO,
      requirementsDraft: JOB_A_DRAFT,
      requirementsPublished: JOB_A_PUBLISHED,
      descriptionDraft: jobDescription(JOB_A_INTRO, JOB_A_DRAFT),
      descriptionPublished: jobDescription(JOB_A_INTRO, JOB_A_PUBLISHED),
      flaggedSentence: "Chỉ tuyển nam.",
      replacementSentence: "Có kinh nghiệm lập trình Go.",
    },
    b: {
      title: "[DEMO] Kỹ sư Backend (Go)",
      location: "Hà Nội",
      industry: "Công nghệ thông tin",
      employmentType: { code: "FULL_TIME", label: "Toàn thời gian" },
      workArrangement: { code: "ONSITE", label: "Tại văn phòng" },
      deadline: "2027-01-05",
      headcount: 1,
      compensation: {
        minimum: 28_000_000,
        maximum: 40_000_000,
        currency: "VND",
        label: "28.000.000 – 40.000.000 VND/tháng",
      },
      intro: JOB_B_INTRO,
      description: jobDescription(JOB_B_INTRO, [
        "Xây dựng API bằng Go cho luồng đơn hàng.",
        "Theo dõi độ trễ và xử lý sự cố trong giờ cao điểm.",
      ]),
    },
    c: {
      title: "[DEMO] Chuyên viên kiểm thử (QA)",
      location: "Hà Nội",
      industry: "Công nghệ thông tin",
      employmentType: { code: "FULL_TIME", label: "Toàn thời gian" },
      workArrangement: { code: "HYBRID", label: "Kết hợp" },
      deadline: "2026-12-31",
      headcount: 1,
      compensation: {
        minimum: 20_000_000,
        maximum: 30_000_000,
        currency: "VND",
        label: "20.000.000 – 30.000.000 VND/tháng",
      },
      intro: JOB_C_INTRO,
      description: jobDescription(JOB_C_INTRO, [
        "Viết kịch bản kiểm thử cho các luồng ứng tuyển.",
        "Ghi lại lỗi kèm bước tái hiện rõ ràng.",
      ]),
    },
    // Separate, still-open posting the team manages: An only reports it.
    d: {
      title: "[DEMO] Kỹ sư dữ liệu (Data)",
      location: "Hà Nội",
      industry: "Công nghệ thông tin",
      employmentType: { code: "FULL_TIME", label: "Toàn thời gian" },
      workArrangement: { code: "HYBRID", label: "Kết hợp" },
      deadline: "2027-02-01",
      headcount: 1,
      compensation: {
        minimum: 30_000_000,
        maximum: 45_000_000,
        currency: "VND",
        label: "30.000.000 – 45.000.000 VND/tháng",
      },
      intro: JOB_D_INTRO,
      description: jobDescription(JOB_D_INTRO, [
        "Duy trì đường ống dữ liệu tuyển dụng hằng ngày.",
        "Viết truy vấn tổng hợp phục vụ báo cáo nội bộ.",
      ]),
    },
  },
  candidate: {
    profile: {
      headline: "Kỹ sư backend Go",
      skillToAdd: "Go",
      skills: ["Go", "PostgreSQL", "Docker"],
      experience: {
        title: "Kỹ sư backend",
        company: "Công ty TNHH Phần mềm Sao Khuê",
        period: "2023 – 2026",
        summary: "Xây dựng dịch vụ thanh toán bằng Go, xử lý khoảng 2.000 yêu cầu mỗi giây.",
      },
      education: {
        school: "Đại học Bách khoa Hà Nội",
        major: "Khoa học máy tính",
        period: "2019 – 2023",
      },
    },
    /** Shot 10: what An types and the label the saved state shows. */
    jobSearch: {
      query: "Kỹ sư nền tảng",
      location: "Hà Nội",
      saveAction: "Lưu tin",
      savedLabel: "Đã lưu",
    },
    cv: {
      fileName: "An-Go.pdf",
      // Second CV: the account already has this one from the mock fixtures.
      previousFileName: "Nguyen_Van_An_Backend_CV_2026.pdf",
      title: "CV kỹ sư backend Go",
      setDefaultAction: "Đặt làm mặc định",
      defaultLabel: "Hồ sơ mặc định",
    },
    coverLetter:
      "Em từng xây dựng dịch vụ thanh toán bằng Go cho khoảng 2.000 yêu cầu mỗi giây. " +
      "Em muốn tiếp tục phát triển theo hướng nền tảng tại công ty.",
    apply: {
      action: "Ứng tuyển",
      submitAction: "Gửi hồ sơ ứng tuyển",
      appliedPageTitle: "Công việc của tôi",
    },
    /** Legal question asked at shot 12; the answer must cite a retrieved source. */
    copilot: {
      question: "Tôi ứng tuyển vị trí kỹ sư ở Việt Nam. Thời gian thử việc tối đa là bao lâu?",
      citationLabel: "Căn cứ được truy xuất",
    },
    /** Shot 20: review text states the experiment purpose on screen. */
    companyReview: {
      content: "[DEMO] Đánh giá thử nghiệm phục vụ bảo vệ đồ án, không phản ánh trải nghiệm thật.",
      rating: 5,
      badgeLabel: STATUS_LABELS.hired,
    },
    /** Shot 21: the withdraw dialog. */
    withdraw: {
      action: "Rút đơn ứng tuyển",
      confirmTitle: "Rút đơn ứng tuyển?",
      keepAction: "Giữ đơn ứng tuyển",
      confirmAction: "Xác nhận rút đơn",
    },
    applications: {
      // A: same application followed from submission to the hired result.
      a: {
        jobKey: "a",
        cvFileName: "An-Go.pdf",
        steps: [
          STATUS_LABELS.submitted,
          STATUS_LABELS.underReview,
          STATUS_LABELS.shortlisted,
          STATUS_LABELS.interviewing,
          STATUS_LABELS.hired,
        ],
        finalLabel: STATUS_LABELS.hired,
      },
      // B: already under review and still withdrawable.
      b: {
        jobKey: "b",
        startStatus: STATUS_LABELS.underReview,
        finalStatus: STATUS_LABELS.withdrawn,
        finalLabel: STATUS_LABELS.withdrawn,
      },
      // C: rejected with an internal reason plus candidate-facing feedback.
      c: {
        jobKey: "c",
        startStatus: STATUS_LABELS.underReview,
        finalStatus: STATUS_LABELS.rejected,
        finalLabel: STATUS_LABELS.rejected,
        rejection: REJECTION,
      },
    },
  },
  recruiter: {
    rejection: REJECTION,
    /** Real label the members page shows while an invitation is open. */
    inviteStatusLabel: "Chờ chấp nhận",
    rejectionFields: {
      reasonLabel: "Lý do nội bộ",
      feedbackLabel: "Phản hồi cho ứng viên",
    },
  },
  report: {
    jobKey: "d",
    ...REPORT,
  },
  accountManagement: {
    account: SECONDARY,
    reason: "[DEMO] Kiểm tra khóa tạm thời",
    unlockReason: "[DEMO] Kết thúc kiểm tra",
    duration: "temporary",
    durationLabel: "Tạm thời",
    // Pick the nearest expiry after the take; the form uses device time.
    expiryHours: 24,
    // Detail row "Khóa tài khoản"; the list keeps the account status instead.
    lockedLabel: "Đã khóa",
    unlockedLabel: "Không bị khóa",
    activeStatusLabel: "Đang hoạt động",
    // The access panel uses a sentence, which is what the unlock shot keeps.
    unlockedNote: "Tài khoản hiện không bị khóa.",
    // The page prints the server-assigned id as "#<id>".
    accountCodePrefix: "#",
  },
  mock: {
    // The mock stack confirms any account with this fixed code.
    emailCode: "012345",
  },
});

/** Helvetica only covers ASCII, so the generated PDF needs a plain-text form. */
export function ascii(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}
