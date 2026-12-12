/**
 * Demo accounts used by the recording flows.
 *
 * Signing in through the API and writing the stored session keeps role changes
 * on camera short: the login screen is not part of the 28-shot script, only the
 * new role label is. Each portal origin has its own localStorage, so a Staff
 * take starts with a clean session on the staff origin.
 *
 * The login request runs in Node, not in the page, so recording against the
 * deployed API never depends on CORS or on a local `/api` proxy.
 */
export function demoPassword() {
  return process.env.DEMO_PASSWORD ?? "Guardian123!";
}

/**
 * Read lazily: record.mjs loads .env.demo (or DEMO_ENV_FILE) after the module
 * graph is imported, so accounts must resolve on use, not at import time.
 */
export function accounts() {
  const fallback = demoPassword();
  return {
    candidate: {
      username: process.env.DEMO_CANDIDATE_USERNAME ?? "candidate_demo",
      password: process.env.DEMO_CANDIDATE_PASSWORD ?? fallback,
    },
    recruiter: {
      username: process.env.DEMO_RECRUITER_USERNAME ?? "recruiter_demo",
      password: process.env.DEMO_RECRUITER_PASSWORD ?? fallback,
    },
    // Business representative that does not own a company yet: it submits the
    // dossier and becomes the owner on camera. Production still needs a target
    // company to exist first (see scripts/demo/README.md).
    employer: {
      username: process.env.DEMO_EMPLOYER_USERNAME ?? "owner_demo",
      password: process.env.DEMO_EMPLOYER_PASSWORD ?? fallback,
    },
    owner: {
      username: process.env.DEMO_OWNER_USERNAME ?? "owner_demo",
      password: process.env.DEMO_OWNER_PASSWORD ?? fallback,
    },
    staff: {
      username: process.env.DEMO_STAFF_USERNAME ?? "admin_demo",
      password: process.env.DEMO_STAFF_PASSWORD ?? fallback,
    },
  };
}

const AUTH_SESSION_KEY = "guardianwork_auth_session";

export function accountFor(role) {
  const all = accounts();
  const account = all[role];
  if (!account) {
    throw new Error(`Vai demo không hợp lệ: "${role}". Dùng: ${Object.keys(all).join(", ")}`);
  }
  return account;
}

/** Same rule as the app: accept an origin or a URL that already ends in /api. */
export function apiBaseUrl(origin, override) {
  const raw = (override || `${origin}/api`).replace(/\/+$/, "");
  return raw.endsWith("/api") ? raw : `${raw}/api`;
}

/** Exchanges credentials for a session; throws with the API message on failure. */
export async function login(account, apiBase) {
  let response;
  try {
    response = await fetch(`${apiBase}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ usernameOrEmail: account.username, password: account.password }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new Error(
      `Không gọi được API đăng nhập ${apiBase} (${error.message}). ` +
        "Kiểm tra kết nối mạng hoặc DEMO_API_URL.",
    );
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.data?.accessToken) {
    throw new Error(
      `Đăng nhập "${account.username}" thất bại: ` +
        (payload?.message || `${response.status} ${response.statusText}`),
    );
  }
  return payload.data;
}

/** Login returns the user without company context; /auth/me carries it. */
async function activeMembershipOf(session, apiBase) {
  let response;
  try {
    response = await fetch(`${apiBase}/auth/me`, {
      headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json" },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new Error(`Không đọc được hồ sơ tài khoản từ ${apiBase} (${error.message}).`);
  }
  if (!response.ok) throw new Error(`Đọc /auth/me thất bại: ${response.status}`);
  const payload = await response.json().catch(() => null);
  return payload?.data?.activeMembership ?? null;
}

/**
 * Picks the business representative when a flow needs an account that owns no
 * company. The first entry of DEMO_EMPLOYER_USERNAMES with no active membership
 * wins, so a take does not consume the rest of the pool.
 */
let employerChoice = null;
async function resolveEmployer(apiBase) {
  const pool = (process.env.DEMO_EMPLOYER_USERNAMES ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  if (pool.length === 0) {
    const account = accountFor("employer");
    if (employerChoice?.account.username !== account.username) {
      employerChoice = { account, session: await login(account, apiBase) };
    }
    return employerChoice;
  }
  if (employerChoice && pool.includes(employerChoice.account.username)) return employerChoice;
  const password = process.env.DEMO_EMPLOYER_PASSWORD ?? demoPassword();
  const used = [];
  for (const username of pool) {
    const account = { username, password };
    const session = await login(account, apiBase);
    if (await activeMembershipOf(session, apiBase)) {
      used.push(username);
      continue;
    }
    console.log(`  Đại diện doanh nghiệp: ${username}`);
    employerChoice = { account, session };
    return employerChoice;
  }
  throw new Error(
    `Pool DEMO_EMPLOYER_USERNAMES đã hết tài khoản trống (${used.join(", ")} đều đã có công ty). ` +
      "Thêm một tài khoản đã xác minh email và chưa có công ty vào danh sách.",
  );
}

/**
 * Signs in without typing, so a role switch costs about one navigation.
 * Returns the authenticated user DTO.
 */
export async function signInAs(page, role, { baseUrl, staffBaseUrl, apiBaseUrl: apiOverride }) {
  const origin = role === "staff" ? staffBaseUrl : baseUrl;
  if (!origin) throw new Error(`Thiếu URL cho portal của vai "${role}".`);
  const apiBase = apiBaseUrl(origin, apiOverride);
  let session;
  if (role === "employer") {
    session = (await resolveEmployer(apiBase)).session;
  } else {
    session = await login(accountFor(role), apiBase);
  }
  if (!page.url().startsWith(origin)) {
    await page.goto(`${origin}/login`, { waitUntil: "domcontentloaded" });
  }
  await page.evaluate(
    ({ key, value }) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem(key, JSON.stringify(value));
    },
    {
      key: AUTH_SESSION_KEY,
      value: { ...session, expiresAt: Date.now() + session.expiresIn * 1000 },
    },
  );
  return session.user;
}

/** Clears the stored session on the current origin. */
export async function signOut(page) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}
