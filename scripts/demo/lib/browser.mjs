/**
 * Demo recording helpers.
 *
 * Recording is intentionally split from encoding: Chromium writes a raw WebM,
 * then ffmpeg produces the small delivery files. Keeping the raw file lets us
 * re-encode with different budgets without re-running the browser.
 */
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";

const DEMO_ID = "__gw_demo_cursor";

const CURSOR_STYLE = `
#${DEMO_ID} {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 2147483647;
  will-change: transform;
  width: 22px;
  height: 22px;
  margin: -4px 0 0 -4px;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
}
`;

/**
 * Draws a cursor by listening to real CDP mouse events, so nothing has to be
 * composited in post. The overlay never receives clicks.
 */
export async function installCursor(page) {
  await page.addInitScript(
    ({ id, css }) => {
      const mount = () => {
        if (!document.body || document.getElementById(id)) return;
        const style = document.createElement("style");
        style.textContent = css;
        document.head.append(style);

        const cursor = document.createElement("div");
        cursor.id = id;
        cursor.innerHTML =
          '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M4 2.5 20.5 12.2l-7.1 1.5-3.6 6.6L4 2.5Z" fill="#ffffff" stroke="#111827" stroke-width="1.6" stroke-linejoin="round"/>' +
          "</svg>";
        document.body.append(cursor);

        const place = (x, y) => {
          cursor.style.transform = `translate(${x}px, ${y}px)`;
        };
        window.__gwDemoCursorPlace = place;
        window.addEventListener("mousemove", (event) => place(event.clientX, event.clientY), true);
        window.addEventListener("mousedown", (event) => place(event.clientX, event.clientY), true);
      };
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mount, { once: true });
      } else {
        mount();
      }
    },
    { id: DEMO_ID, css: CURSOR_STYLE },
  );
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/** Moves the real mouse along an eased path, which the overlay follows. */
export async function moveTo(page, x, y, { steps = 18, duration = 260 } = {}) {
  const start = page.__demoPointer ?? { x: 0, y: 0 };
  const stepDelay = Math.max(4, Math.round(duration / steps));
  for (let step = 1; step <= steps; step++) {
    const t = easeOutCubic(step / steps);
    await page.mouse.move(start.x + (x - start.x) * t, start.y + (y - start.y) * t);
    await sleep(stepDelay);
  }
  page.__demoPointer = { x, y };
}

async function centerOf(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Demo step target is not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Human-paced click: move, settle, press, release. */
export async function clickHuman(page, locator, { settle = 140 } = {}) {
  const { x, y } = await centerOf(locator);
  await moveTo(page, x, y);
  await sleep(settle);
  await page.mouse.down();
  await sleep(70);
  await page.mouse.up();
}

/** Types like a person instead of pasting instantly. */
export async function typeHuman(locator, text, { delay = 55 } = {}) {
  await locator.click({ delay: 0 });
  await locator.pressSequentially(text, { delay });
}

export async function hold(ms) {
  await sleep(ms);
}

export async function waitForHttp(url, { timeoutMs = 90_000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status < 500) return true;
    } catch {
      // server not up yet
    }
    await sleep(500);
  }
  return false;
}

/**
 * Starts an isolated mock stack on its own port and stops it afterwards. A
 * dedicated port means the demo never reuses a developer's real-backend server
 * (which would show real accounts and fail on mock credentials).
 */
export async function ensureMockServer({
  baseUrl,
  staffBaseUrl,
  cwd,
  port,
  staffPort,
  demo = false,
}) {
  if (await waitForHttp(baseUrl, { timeoutMs: 800 })) {
    throw new Error(
      `Port ${port} is already in use. Free it before recording (DEMO_PORT overrides the port).`,
    );
  }
  const child = spawn(process.execPath, ["scripts/dev-mock.mjs", ...(demo ? ["--demo"] : [])], {
    cwd,
    stdio: ["ignore", "ignore", "inherit"],
    detached: true,
    env: {
      ...process.env,
      PUBLIC_FRONTEND_PORT: String(port),
      ...(demo ? { STAFF_FRONTEND_PORT: String(staffPort) } : {}),
    },
  });
  const ready = await waitForHttp(baseUrl, { timeoutMs: 120_000 });
  const staffReady = demo ? await waitForHttp(staffBaseUrl, { timeoutMs: 120_000 }) : true;
  if (!ready || !staffReady) {
    child.kill("SIGTERM");
    throw new Error(`Mock dev server did not start at ${ready ? staffBaseUrl : baseUrl}`);
  }
  return {
    baseUrl,
    staffBaseUrl: demo ? staffBaseUrl : null,
    started: true,
    stop: async () => {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        child.kill("SIGTERM");
      }
    },
  };
}

export async function launchRecorder({ width, height, headless = true }) {
  const browser = await chromium.launch({ headless, args: ["--force-color-profile=srgb"] });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    reducedMotion: "no-preference",
  });
  return { browser, context };
}

/**
 * Captures JPEG frames through CDP and keeps each frame's real timestamp.
 * This replaces Playwright's recordVideo, which compresses long sessions into
 * a fixed 25 fps file and makes the demo play back faster than it happened.
 */
export async function startScreencast(page, dir, { width, height, quality = 88 }) {
  await mkdir(dir, { recursive: true });
  const client = await page.context().newCDPSession(page);
  const frames = [];
  let index = 0;
  let pending = Promise.resolve();
  let firstFrameWall = 0;
  // A pause removes the wall time it covers, so a break between shots does not
  // freeze the last frame on screen for the length of the break.
  let pausedAt = null;
  let offsetSeconds = 0;

  const onFrame = ({ data, metadata, sessionId }) => {
    const recording = pausedAt === null;
    if (recording && !firstFrameWall) firstFrameWall = Date.now();
    let file = null;
    if (recording) {
      file = path.join(dir, `f-${String(index++).padStart(6, "0")}.jpg`);
      frames.push({ file, ts: metadata.timestamp + offsetSeconds });
    }
    pending = pending.then(async () => {
      if (file) await writeFile(file, Buffer.from(data, "base64")).catch(() => {});
      await client.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
  };

  client.on("Page.screencastFrame", onFrame);
  await client.send("Page.startScreencast", {
    format: "jpeg",
    quality,
    maxWidth: width,
    maxHeight: height,
    everyNthFrame: 1,
  });

  return {
    frames,
    get firstFrameWall() {
      return firstFrameWall;
    },
    pause() {
      if (pausedAt === null) pausedAt = Date.now();
    },
    resume() {
      if (pausedAt === null) return;
      // Pull later frames back by the break: the video must not contain the pause.
      offsetSeconds -= (Date.now() - pausedAt) / 1000;
      pausedAt = null;
    },
    stop: async () => {
      client.off("Page.screencastFrame", onFrame);
      await client.send("Page.stopScreencast").catch(() => {});
      await pending;
      await client.detach().catch(() => {});
    },
  };
}
