/**
 * Part 1 · shots 01A–03: one account, one continuous take.
 *
 * 01A registers Minh, 01B logs in and switches to the recruiter workspace, 02
 * submits the company dossier and 03 has a Staff reviewer approve it.
 *
 * Production requires a verified email before the recruiter workspace opens, so
 * the flow pauses the screencast while the operator confirms the code from the
 * team inbox, then resumes: the break never appears in the video. On the mock
 * stack the flow confirms the account itself with the mock code.
 *
 *   npm run demo:part1          # mock stack
 *   npm run demo:part1:prod     # deployed portals (writes demo data)
 */
import { mkdir, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import path from "node:path";
import { apiBaseUrl, login } from "../lib/roles.mjs";
import { companyCertificatePdf } from "../lib/assets.mjs";

export const meta = {
  name: "part1",
  title: "Phần 1 · Đăng ký, chuyển phân hệ và xác minh doanh nghiệp",
  description:
    "Minh tạo tài khoản duy nhất, chuyển sang tuyển dụng, gửi hồ sơ công ty và được nhân viên nền tảng phê duyệt.",
  // Runs on the two-portal demo stack, not the single-portal mock.
  demo: true,
  credentials: "register",
  routes: {
    register: "/register?role=candidate",
    jobs: "/can/jobs",
    verification: "/rec/verification",
  },
};

const STAMP =
  process.env.DEMO_REGISTER_SUFFIX ??
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * A fixed DEMO_REGISTER_EMAIL collides on the second take, because the backend
 * keeps email addresses unique. Add a plus tag per take so every mailbox alias
 * stays the same inbox while the address stays unique; set
 * DEMO_REGISTER_EMAIL_UNIQUE=0 when the mailbox does not support plus addressing.
 */
function uniqueEmail(base) {
  if (!process.env.DEMO_REGISTER_EMAIL || process.env.DEMO_REGISTER_EMAIL_UNIQUE === "0") {
    return base;
  }
  const at = base.lastIndexOf("@");
  if (at < 1) return base;
  return `${base.slice(0, at)}+${STAMP}@${base.slice(at + 1)}`;
}

const ACCOUNT = {
  lastName: process.env.DEMO_REGISTER_LAST_NAME ?? "Lê",
  firstName: process.env.DEMO_REGISTER_FIRST_NAME ?? "Minh",
  username: (process.env.DEMO_REGISTER_USERNAME ?? `minh_demo_${STAMP}`).toLowerCase(),
  email: uniqueEmail(process.env.DEMO_REGISTER_EMAIL ?? `minh.${STAMP}@demo.guardwork.test`),
  password: process.env.DEMO_REGISTER_PASSWORD ?? "GuardWork123!",
};

const COMPANY = {
  name: process.env.DEMO_COMPANY_NAME ?? "Công ty TNHH Giải Pháp Alpha",
  taxCode: process.env.DEMO_COMPANY_TAX_CODE ?? "0101234567",
  submitterPosition: "Tổng Giám đốc",
  workAddress: "Số 18 Lý Thường Kiệt, Phường Hàng Bài, Quận Hoàn Kiếm, Hà Nội",
};

/** Hands the generated account to the operator (and to a later replay). */
async function rememberAccount() {
  await mkdir(path.join(process.cwd(), ".demo-cache"), { recursive: true });
  await writeFile(
    path.join(process.cwd(), ".demo-cache/last-registration.json"),
    `${JSON.stringify({ ...ACCOUNT, createdAt: new Date().toISOString() }, null, 2)}\n`,
  );
  console.log(`\n  Tài khoản vừa tạo: ${ACCOUNT.username} · ${ACCOUNT.email}`);
}

/**
 * Blocks until the account email is verified. The screencast is paused around
 * this call, so waiting for the inbox never shows up in the video.
 *
 * Production sends a real code: the flow asks for it, prints the address, and
 * waits for the operator to type the 6 digits (or takes DEMO_EMAIL_CODE when a
 * caller already has it). The mock stack confirms with its fixed code.
 */
async function waitForVerifiedEmail(apiBase, remote) {
  if (process.env.DEMO_SKIP_EMAIL_VERIFICATION === "1") {
    console.log("  Bỏ qua bước xác minh email (DEMO_SKIP_EMAIL_VERIFICATION=1).");
    return;
  }
  const session = await login(ACCOUNT, apiBase);
  const auth = { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json" };
  if (!remote) {
    await fetch(`${apiBase}/me/email-verification/confirm`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ emailSecret: "012345" }),
    });
    return;
  }

  const requested = await fetch(`${apiBase}/me/email-verification/request`, {
    method: "POST",
    headers: auth,
  });
  const delivery = await requested.json().catch(() => null);
  if (delivery?.data?.alreadyVerified) return;
  if (!requested.ok) {
    throw new Error(
      `Không gửi được mã xác minh (${requested.status}). Kiểm tra rate limit 60 giây rồi chạy lại.`,
    );
  }
  console.log(`\n  Đã gửi mã xác minh tới ${ACCOUNT.email}.`);
  if (delivery?.data?.deliveryAccepted === false) {
    throw new Error(
      `Server không gửi được email xác minh tới ${ACCOUNT.email}. ` +
        "Kiểm tra cấu hình SMTP/email của backend rồi chạy lại sau ít nhất 60 giây.",
    );
  }

  const timeoutMs = Number(process.env.DEMO_VERIFY_TIMEOUT_MS ?? 900_000);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const code = (process.env.DEMO_EMAIL_CODE ?? (await askCode())).trim();
    process.env.DEMO_EMAIL_CODE = ""; // one code per attempt
    const confirmed = await fetch(`${apiBase}/me/email-verification/confirm`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ emailSecret: code }),
    });
    if (confirmed.ok) {
      console.log("  Email đã xác minh, tiếp tục quay.");
      return;
    }
    console.log("  Mã không đúng hoặc đã hết hạn, thử lại.");
  }
  throw new Error(
    `Hết thời gian chờ xác minh email ${ACCOUNT.email}. ` +
      "Xác minh bằng mã trong hộp thư nhóm rồi chạy lại.",
  );
}

/** Reads one line from the terminal; scripts without a TTY must pass DEMO_EMAIL_CODE. */
async function askCode() {
  if (!process.stdin.isTTY) {
    throw new Error(
      "Cần mã xác minh nhưng không có terminal để nhập. " +
        "Chạy lệnh trong terminal thật, hoặc đặt DEMO_EMAIL_CODE.",
    );
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await rl.question("  Nhập mã xác minh 6 chữ số từ hộp thư nhóm: ");
  } finally {
    rl.close();
  }
}

export async function run({
  page,
  baseUrl,
  staffBaseUrl,
  remote,
  clickHuman,
  typeHuman,
  moveTo,
  hold,
  holdFor,
  cue,
  startRecording,
  pauseRecording,
  resumeRecording,
  signInAs,
  setOverlay,
  resetDemo,
}) {
  // Start from the same fixture state on every local take: no seeded company,
  // so the representative fills and submits the dossier on camera.
  if (resetDemo) await resetDemo();
  const apiBase = apiBaseUrl(baseUrl, process.env.DEMO_API_URL);

  // ── Shot 01A · register ───────────────────────────────────────────────
  await page.goto(`${baseUrl}${meta.routes.register}`, { waitUntil: "domcontentloaded" });
  await page
    .getByText("Một tài khoản cho cả tìm việc và tuyển dụng.", { exact: false })
    .first()
    .waitFor();
  // The fieldset is disabled until hydration marks the form ready; clicking a
  // disabled submit would silently do nothing and look like a timeout.
  await page.locator("form fieldset").first().waitFor();
  await page.waitForFunction(
    () => {
      const fieldset = document.querySelector("form fieldset");
      return fieldset instanceof HTMLFieldSetElement && !fieldset.disabled;
    },
    undefined,
    { timeout: 30_000 },
  );
  await setOverlay({
    role: "Vai: Minh · Đăng ký",
    note: "Hệ thống đã triển khai · Dữ liệu demo",
  });
  await startRecording();
  await cue("s01a");
  // Hold on the intro line before the fast form fill starts.
  await hold(1_600);

  await clickHuman(page, page.locator("#register-last-name"));
  await typeHuman(page.locator("#register-last-name"), ACCOUNT.lastName, { delay: 16 });
  await clickHuman(page, page.locator("#register-first-name"));
  await typeHuman(page.locator("#register-first-name"), ACCOUNT.firstName, { delay: 16 });
  await clickHuman(page, page.locator("#register-username"));
  await typeHuman(page.locator("#register-username"), ACCOUNT.username, { delay: 10 });
  await clickHuman(page, page.locator("#register-email"));
  await typeHuman(page.locator("#register-email"), ACCOUNT.email, { delay: 10 });
  await clickHuman(page, page.locator("#register-password"));
  await typeHuman(page.locator("#register-password"), ACCOUNT.password, { delay: 10 });
  await clickHuman(page, page.locator("#register-confirmation"));
  await typeHuman(page.locator("#register-confirmation"), ACCOUNT.password, { delay: 10 });
  await hold(300);

  console.log(`  Đăng ký tài khoản: ${ACCOUNT.username} · ${ACCOUNT.email}`);
  await clickHuman(page, page.getByRole("button", { name: "Tạo tài khoản", exact: true }));
  try {
    await page.getByRole("heading", { name: "Tạo tài khoản thành công!" }).waitFor({
      timeout: 30_000,
    });
  } catch {
    const alerts = await page
      .getByRole("alert")
      .allInnerTexts()
      .catch(() => []);
    const message =
      alerts
        .map((text) => text.trim())
        .filter(Boolean)
        .at(-1) ?? "";
    throw new Error(
      `Đăng ký tài khoản thất bại${message ? `: ${message}` : " (form không hiện lỗi)"}. ` +
        `Đã thử username="${ACCOUNT.username}" email="${ACCOUNT.email}". ` +
        "Email cố định sẽ trùng ở lần sau: để trống DEMO_REGISTER_EMAIL để tự sinh, " +
        "hoặc giữ plus-tag mặc định (DEMO_REGISTER_EMAIL_UNIQUE=1).",
    );
  }
  await page.getByText(`Chào ${ACCOUNT.firstName.trim()}`, { exact: false }).first().waitFor();
  await rememberAccount();
  await moveTo(page, 960, 520, { duration: 400 });
  await holdFor("s01a", 2_200);

  // Off camera: confirm the email. The pause is removed from the timeline.
  await pauseRecording();
  await waitForVerifiedEmail(apiBase, remote);
  await resumeRecording();

  // ── Shot 01B · first login and workspace switch ───────────────────────
  await setOverlay({ role: "Vai: Minh · Người tìm việc → Nhà tuyển dụng" });
  await cue("s01b");
  await page.goto(`${baseUrl}/login?role=candidate`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Đăng nhập GuardianWork" }).waitFor();

  await clickHuman(page, page.locator("#login-identifier"));
  await typeHuman(page.locator("#login-identifier"), ACCOUNT.username, { delay: 45 });
  await clickHuman(page, page.locator("#login-password"), { settle: 120 });
  await typeHuman(page.locator("#login-password"), ACCOUNT.password, { delay: 55 });
  await hold(250);
  await clickHuman(page, page.getByRole("button", { name: "Đăng nhập", exact: true }));

  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 30_000 });
  await page.getByRole("heading", { name: "Tìm việc làm" }).first().waitFor();
  await hold(900);

  // The footer link carries the aria-label "Chuyển phân hệ"; after the switch the
  // same slot returns to the job workspace, which is what shot 01B keeps on screen.
  await setOverlay({ role: "Vai: Minh · Nhà tuyển dụng" });
  await clickHuman(page, page.getByRole("link", { name: "Chuyển phân hệ" }));
  await page.waitForURL((url) => url.pathname.startsWith("/rec"), { timeout: 30_000 });
  try {
    await page
      .getByRole("heading", { name: "Kết nối với công ty của bạn" })
      .waitFor({ timeout: remote ? 20_000 : 10_000 });
  } catch {
    throw new Error(
      "Không mở được không gian tuyển dụng. Kiểm tra email đã xác minh chưa " +
        "và tài khoản không còn công ty cũ.",
    );
  }
  const switchBack = page.getByRole("link", { name: "Chuyển phân hệ" });
  const switchBox = await switchBack.boundingBox();
  if (switchBox) {
    await moveTo(page, switchBox.x + switchBox.width / 2, switchBox.y + switchBox.height / 2, {
      duration: 500,
    });
  }
  await holdFor("s01b", 2_200);

  // ── Shot 02 · company representative ──────────────────────────────────
  await page.goto(`${baseUrl}${meta.routes.verification}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Đăng ký công ty" }).waitFor({
    timeout: remote ? 20_000 : 10_000,
  });
  await setOverlay({
    role: "Vai: Minh · Đại diện doanh nghiệp",
    scenario: "Doanh nghiệp gửi hồ sơ xác minh",
  });
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  await hold(500);
  await cue("s02");

  await typeHuman(page.locator('input[name="companyName"]'), COMPANY.name, { delay: 26 });
  await typeHuman(page.locator('input[name="taxCode"]'), COMPANY.taxCode, { delay: 40 });
  await typeHuman(page.locator('input[name="submitterPosition"]'), COMPANY.submitterPosition, {
    delay: 30,
  });
  await typeHuman(page.locator('textarea[name="workAddress"]'), COMPANY.workAddress, {
    delay: 18,
  });

  // The file picker is native, so the certificate is attached directly and the
  // hint below the field carries the visible feedback.
  const file = page.locator('input[name="file"]');
  await file.scrollIntoViewIfNeeded();
  await file.setInputFiles(await companyCertificatePdf());
  await hold(500);
  await moveTo(page, 900, 620, { duration: 400 });

  await clickHuman(page, page.locator('input[type="checkbox"]').first());
  await hold(350);
  await clickHuman(page, page.getByRole("button", { name: "Đăng ký công ty" }));

  try {
    // Production has shown both markers across builds; accept either instead of
    // depending on one heading that may change.
    await Promise.race([
      page
        .getByText("Đã đăng ký công ty thành công", { exact: false })
        .first()
        .waitFor({ timeout: 30_000 }),
      page.getByRole("heading", { name: "Hồ sơ công ty" }).waitFor({ timeout: 30_000 }),
    ]);
  } catch {
    // Surface the API message shown on the form instead of a bare timeout.
    const alerts = await page
      .getByRole("alert")
      .allInnerTexts()
      .catch(() => []);
    const message =
      alerts
        .map((text) => text.trim())
        .filter(Boolean)
        .at(-1) ?? "";
    const hint = /EMAIL_VERIFICATION_REQUIRED|40335/i.test(message)
      ? "Tài khoản chưa xác minh email: xác minh rồi chạy lại, hoặc đặt DEMO_SKIP_EMAIL_VERIFICATION=1 nếu đã xác minh bằng kênh khác."
      : /DUPLICATE_TAX_CODE|40901/i.test(message)
        ? "Mã số thuế đã tồn tại: chạy scripts/demo/sql/reset-demo-company.sql cho chủ cũ, hoặc đổi DEMO_COMPANY_TAX_CODE (nhớ đổi cả giấy đăng ký trong lib/assets.mjs)."
        : "";
    throw new Error(
      `Gửi hồ sơ công ty thất bại${message ? `: ${message}` : " (không thấy thông báo lỗi trên form)"}.` +
        (hint ? `\n  ${hint}` : ""),
    );
  }
  await page.getByText("Chờ xác minh", { exact: true }).first().waitFor();
  // Bring the dossier heading, company name and "Chờ xác minh" badge back into
  // frame: the form scrolled down to the upload field before submitting.
  await page
    .locator(".workspace-content > main")
    .first()
    .evaluate((element) => {
      element.scrollTop = 0;
    })
    .catch(() => {});
  await hold(600);
  await page.getByText(COMPANY.name, { exact: false }).first().waitFor();
  await holdFor("s02", 2_200);

  // ── Shot 03 · Staff reviewer ──────────────────────────────────────────
  // Pause across the staff sign-in so the login flash never reaches the video.
  await pauseRecording();
  await signInAs("staff");
  await page.goto(`${staffBaseUrl}/staff/verifications`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Hồ sơ xác minh công ty" }).waitFor();
  const companyLink = page.getByRole("link", { name: COMPANY.name, exact: true });
  await companyLink.waitFor();
  await resumeRecording();

  await setOverlay({
    role: "Vai: Nhân viên nền tảng",
    scenario: "Kiểm duyệt hồ sơ doanh nghiệp",
  });
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  await hold(400);
  await cue("s03");

  await clickHuman(page, companyLink);
  const approve = page.getByRole("button", { name: /^Phê duyệt/ });
  await approve.waitFor();
  // Pause on the uploaded certificate before deciding.
  const evidence = page.getByRole("button", { name: /Tải tài liệu xác minh/ });
  if (await evidence.count()) {
    await evidence.first().scrollIntoViewIfNeeded();
    const box = await evidence.first().boundingBox();
    if (box) {
      await moveTo(page, box.x + box.width / 2, box.y + box.height / 2, { duration: 450 });
    }
    await hold(1_200);
  }

  await clickHuman(page, approve);
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await hold(900);
  await clickHuman(page, dialog.getByRole("button", { name: "Xác nhận phê duyệt" }));
  await dialog.waitFor({ state: "detached" });
  await page.getByText("Đã xác minh", { exact: true }).first().waitFor();
  await holdFor("s03", 2_200);
}
