/**
 * Shared sign-in steps.
 *
 * The login form is the only place a demo needs credentials, and keeping its
 * selectors and "session is ready" waits here means a UI change is fixed once
 * instead of in every flow. `signIn` is the whole sequence, used by
 * DEMO_AUTH=auto; the smaller helpers let a flow pace the same steps for the
 * camera.
 */

const LOGIN_PATH = "/login?role=candidate";

export async function openLogin(page, { baseUrl }) {
  await page.goto(`${baseUrl}${LOGIN_PATH}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Đăng nhập GuardianWork" }).waitFor({ state: "visible" });
}

/** Fills both fields. keyDelay 0 types instantly, e.g. behind the scenes. */
export async function fillCredentials(page, account, { clickHuman, typeHuman, keyDelay = 55 }) {
  const identifier = page.locator("#login-identifier");
  await clickHuman(page, identifier);
  await typeHuman(identifier, account.username, { delay: keyDelay });

  const password = page.locator("#login-password");
  await clickHuman(page, password, { settle: 120 });
  await typeHuman(password, account.password, { delay: keyDelay });
}

/** Submits and waits until the app shell has replaced the form. */
export async function submitLogin(page, { clickHuman }) {
  await clickHuman(page, page.getByRole("button", { name: "Đăng nhập", exact: true }));
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 20_000 });
  // The app paints a session-loading screen while /auth/me resolves. Waiting on
  // the URL alone would end a take on that empty frame.
  await page.locator("#login-identifier").waitFor({ state: "detached", timeout: 20_000 });
  await page.locator("main h1, main h2").first().waitFor({ state: "visible" });
}

/** Full sign-in, for a page that is not being recorded. */
export async function signIn(page, { baseUrl, account, clickHuman, typeHuman }) {
  await openLogin(page, { baseUrl });
  await fillCredentials(page, account, { clickHuman, typeHuman, keyDelay: 0 });
  await submitLogin(page, { clickHuman });
}
