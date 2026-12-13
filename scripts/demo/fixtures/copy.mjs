/**
 * Demo copy shared by every recording flow.
 *
 * These are the strings the video must keep identical from part to part: the
 * company being verified, the person on camera, the role labels and the demo
 * note. Server-assigned IDs are not here — flows discover those at runtime.
 *
 * Values that can change per environment read the same DEMO_* variables the
 * flows used before, so one place controls both the UI text and the generated
 * certificate.
 */
export const COPY = Object.freeze({
  person: {
    lastName: process.env.DEMO_REGISTER_LAST_NAME ?? "Lê",
    firstName: process.env.DEMO_REGISTER_FIRST_NAME ?? "Minh",
    // Display order used by the app: họ trước, tên sau.
    fullName: `${process.env.DEMO_REGISTER_LAST_NAME ?? "Lê"} ${
      process.env.DEMO_REGISTER_FIRST_NAME ?? "Minh"
    }`.trim(),
  },
  company: {
    name: process.env.DEMO_COMPANY_NAME ?? "Công ty TNHH Giải Pháp Alpha",
    taxCode: process.env.DEMO_COMPANY_TAX_CODE ?? "0101234567",
    submitterPosition: "Tổng Giám đốc",
    workAddress: "Số 18 Lý Thường Kiệt, Phường Hàng Bài, Quận Hoàn Kiếm, Hà Nội",
  },
  roles: {
    register: "Vai: Minh · Đăng ký",
    candidate: "Vai: Minh · Người tìm việc → Nhà tuyển dụng",
    recruiter: "Vai: Minh · Nhà tuyển dụng",
    employer: "Vai: Minh · Đại diện doanh nghiệp",
    staff: "Vai: Nhân viên nền tảng",
  },
  scenarios: {
    submitDossier: "Doanh nghiệp gửi hồ sơ xác minh",
    reviewDossier: "Kiểm duyệt hồ sơ doanh nghiệp",
  },
  notes: {
    deployed: "Hệ thống đã triển khai · Dữ liệu demo",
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
