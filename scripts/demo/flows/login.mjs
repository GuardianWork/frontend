/** Login flow: candidate demo account, mock API only. */
export const meta = {
  name: "login",
  title: "Đăng nhập GuardianWork",
  description:
    "Mở trang đăng nhập, chọn không gian tìm việc, nhập tài khoản mẫu và vào trang chính.",
};

const ACCOUNT = { username: "candidate_demo", password: "Guardian123!" };

export async function run({ page, baseUrl, clickHuman, typeHuman, moveTo, hold, startRecording }) {
  await page.goto(`${baseUrl}/login?role=candidate`, { waitUntil: "domcontentloaded" });
  const heading = page.getByRole("heading", { name: "Đăng nhập GuardianWork" });
  await heading.waitFor({ state: "visible" });
  await startRecording();

  await moveTo(page, 860, 520, { duration: 420 });
  await hold(900);

  const identifier = page.locator("#login-identifier");
  await clickHuman(page, identifier);
  await typeHuman(identifier, ACCOUNT.username);

  const password = page.locator("#login-password");
  await clickHuman(page, password, { settle: 120 });
  await typeHuman(password, ACCOUNT.password, { delay: 65 });

  await hold(450);
  const submit = page.getByRole("button", { name: "Đăng nhập", exact: true });
  await clickHuman(page, submit);

  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 20_000 });
  // The app paints a session-loading screen while /auth/me resolves. Waiting on
  // the URL alone would end the take on that empty frame.
  await page.locator("#login-identifier").waitFor({ state: "detached", timeout: 20_000 });
  await page.locator("main h1, main h2").first().waitFor({ state: "visible" });
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  await hold(2600);
}
