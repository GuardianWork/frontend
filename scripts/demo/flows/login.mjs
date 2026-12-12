/** Login flow: candidate account from DEMO_USERNAME/DEMO_PASSWORD (mock by default). */
import { fillCredentials, openLogin, submitLogin } from "../lib/auth.mjs";

export const meta = {
  name: "login",
  title: "Đăng nhập GuardianWork",
  description:
    "Mở trang đăng nhập, chọn không gian tìm việc, nhập tài khoản mẫu và vào trang chính.",
  // The take is the login screen, so DEMO_AUTH=auto is rejected here.
  recordsLogin: true,
};

export async function run({
  page,
  baseUrl,
  account,
  clickHuman,
  typeHuman,
  moveTo,
  hold,
  holdFor,
  cue,
  startRecording,
}) {
  await openLogin(page, { baseUrl });
  await startRecording();
  await cue("form");

  await moveTo(page, 860, 520, { duration: 420 });
  await hold(500);

  await fillCredentials(page, account, { clickHuman, typeHuman, keyDelay: 65 });
  await holdFor("form", 450);

  await submitLogin(page, { clickHuman });
  // Speak while the destination loads instead of leaving dead air.
  await cue("done");
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  await holdFor("done", 2600);
}
