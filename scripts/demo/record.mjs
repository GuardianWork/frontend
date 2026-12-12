#!/usr/bin/env node
/**
 * Records a scripted demo of the GuardianWork web app.
 *
 *   node scripts/demo/record.mjs login
 *   node scripts/demo/record.mjs part1 --keep-frames
 *
 * Frames are captured through CDP with real timestamps, then encoded for the
 * web. Optional narration in narration/<flow>.json is synthesised first, so
 * scene holds can be sized to the spoken line. With narration the delivery
 * file is demo-<flow>-voice.mp4; pass --all for the silent/AV1/poster variants.
 * Local runs use the mock API, so no real account or data is touched. Point
 * DEMO_BASE_URL at a deployed portal (with DEMO_NO_SERVER=1) to record the
 * production URL instead; the mock reset is skipped there.
 *
 *   DEMO_AUTH=auto npm run demo:part1
 */
import { mkdir, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
  clickHuman,
  ensureMockServer,
  hold,
  installCursor,
  launchRecorder,
  moveTo,
  startScreencast,
  typeHuman,
  waitForHttp,
} from "./lib/browser.mjs";
import { signIn } from "./lib/auth.mjs";
import { installOverlay, setOverlay } from "./lib/overlay.mjs";
import { signInAs, signOut } from "./lib/roles.mjs";
import { mixNarration, muxNarration, placeNarration, writeAss, writeVtt } from "./lib/audio.mjs";
import { encodeDemo, formatBitrate, formatBytes, probe } from "./lib/encode.mjs";
import { loadNarration, synthesizeNarration } from "./lib/tts.mjs";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "demo-output");
const FRAMES_DIR = path.join(OUT_DIR, "frames");
const VOICE_DIR = path.join(ROOT, ".demo-cache/tts");
const NARRATION_DIR = path.join(ROOT, "scripts/demo/narration");
const TAIL_SECONDS = 0.9; // hold the final frame so the cut does not feel abrupt
const VOICE_PAD_SECONDS = 0.35; // silence after each spoken line

const FLOWS = {
  login: () => import("./flows/login.mjs"),
  part1: () => import("./flows/part1.mjs"),
};

function parseArgs(argv) {
  const options = {
    flowName: "login",
    keepFrames: false,
    all: false,
    noSubs: false,
    start: null,
  };
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--keep-frames") options.keepFrames = true;
    else if (arg === "--all") options.all = true;
    else if (arg === "--no-subs") options.noSubs = true;
    else if (arg === "--start") options.start = argv[++index] ?? null;
    else if (arg.startsWith("--start=")) options.start = arg.slice("--start=".length);
    else if (arg.startsWith("-")) throw new Error(`Tham số không hợp lệ: ${arg}`);
    else options.flowName = arg;
  }
  return options;
}

/**
 * Turns --start / DEMO_START_URL into an absolute URL. A flow can name its
 * deep links in meta.routes, so --start detail works without editing code.
 */
function resolveStartUrl(flow, target, baseUrl) {
  if (!target) return null;
  const route = flow.meta.routes?.[target] ?? target;
  return new URL(route, baseUrl).href;
}

/**
 * Loads .env.demo into process.env. A variable already set in the shell wins,
 * so exporting a key for one run never gets overwritten by the file.
 */
async function loadDemoEnv() {
  let raw;
  try {
    raw = await readFile(path.join(ROOT, process.env.DEMO_ENV_FILE ?? ".env.demo"), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  for (const line of raw.split("\n")) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;
    process.env[key] = rawValue.replace(/^(['"])(.*)\1$/, "$2");
  }
}

async function main() {
  await loadDemoEnv();
  // Targets are resolved after the env file so DEMO_ENV_FILE can point a take at
  // the deployed portals without exporting anything in the shell.
  const VIEWPORT = {
    width: Number(process.env.DEMO_WIDTH ?? 1920),
    height: Number(process.env.DEMO_HEIGHT ?? 1080),
  };
  const DEMO_PORT = Number(process.env.DEMO_PORT ?? 5199);
  const STAFF_PORT = Number(process.env.DEMO_STAFF_PORT ?? 5198);
  const BASE_URL = process.env.DEMO_BASE_URL ?? `http://127.0.0.1:${DEMO_PORT}`;
  const STAFF_BASE_URL = process.env.DEMO_STAFF_URL ?? `http://127.0.0.1:${STAFF_PORT}`;
  // Deployed portals call their API on another origin, so the recorder cannot
  // use the page's `/api` path there. Unset means "same origin, under /api".
  const API_URL = process.env.DEMO_API_URL ?? null;
  // A remote target cannot be reset or seeded: the mock endpoints do not exist.
  const REMOTE = !/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\//.test(`${BASE_URL}/`);
  // Read after loadDemoEnv: a file value must reach these, not the defaults.
  const ACCOUNT = {
    username: process.env.DEMO_USERNAME ?? "candidate_demo",
    password: process.env.DEMO_PASSWORD ?? "Guardian123!",
  };
  // DEMO_AUTH=auto signs in behind the scenes, so a take can start inside the
  // app with no login scene. Flows that record the login screen keep it off.
  const authMode = process.env.DEMO_AUTH ?? "off";
  const startTarget = process.env.DEMO_START_URL ?? null;
  const { flowName, keepFrames, all, noSubs, start } = parseArgs(process.argv.slice(2));
  const loader = FLOWS[flowName];
  if (!loader) {
    throw new Error(`Unknown demo flow "${flowName}". Available: ${Object.keys(FLOWS).join(", ")}`);
  }
  const flow = await loader();
  if (!["off", "auto"].includes(authMode)) {
    throw new Error(`DEMO_AUTH phải là "off" hoặc "auto" (đang là "${authMode}").`);
  }
  // Checked before the server and TTS start, so a wrong combination fails fast.
  if (authMode === "auto" && flow.meta.recordsLogin) {
    throw new Error(
      `Flow "${flow.meta.name}" quay cảnh đăng nhập nên không dùng được DEMO_AUTH=auto.`,
    );
  }
  const startUrl = resolveStartUrl(flow, start ?? startTarget, BASE_URL);

  const narrationEntries = await loadNarration(path.join(NARRATION_DIR, `${flow.meta.name}.json`));
  const narration = narrationEntries
    ? await synthesizeNarration(narrationEntries, {
        cacheDir: VOICE_DIR,
        voice: process.env.DEMO_VOICE,
      })
    : null;

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const frameDir = path.join(FRAMES_DIR, `${flow.meta.name}-${stamp}`);
  await mkdir(frameDir, { recursive: true });

  // DEMO_NO_SERVER lets you keep `dev:mock` running yourself and record
  // against it; the recorder only checks that the app answers.
  const demo = Boolean(flow.meta.demo);
  let server;
  if (process.env.DEMO_NO_SERVER === "1") {
    // Remote hosts sleep when idle, so allow a full Render cold start here.
    const timeoutMs = REMOTE ? 120_000 : 3_000;
    const ready = await waitForHttp(BASE_URL, { timeoutMs });
    const staffReady = demo ? await waitForHttp(STAFF_BASE_URL, { timeoutMs }) : true;
    if (!ready || !staffReady) {
      throw new Error(
        `DEMO_NO_SERVER=1 nhưng không thấy app ở ${ready ? STAFF_BASE_URL : BASE_URL}. ` +
          (REMOTE ? "Kiểm tra URL đã triển khai." : 'Chạy "npm run dev:mock --demo" trước.'),
      );
    }
    server = { started: false, stop: async () => {} };
  } else if (REMOTE) {
    throw new Error(
      `DEMO_BASE_URL trỏ tới môi trường ngoài (${BASE_URL}) nhưng DEMO_NO_SERVER chưa bật. ` +
        "Đặt DEMO_NO_SERVER=1 để quay trên server đã triển khai.",
    );
  } else {
    server = await ensureMockServer({
      baseUrl: BASE_URL,
      staffBaseUrl: STAFF_BASE_URL,
      cwd: ROOT,
      port: DEMO_PORT,
      staffPort: STAFF_PORT,
      demo,
    });
  }
  const { browser, context } = await launchRecorder({
    ...VIEWPORT,
    headless: process.env.DEMO_HEADED !== "1",
  });

  // Sign in on a throwaway page before capture starts: cookies and storage live
  // in the context, so the recorded page opens already inside the app.
  if (authMode === "auto") {
    const authPage = await context.newPage();
    try {
      await signIn(authPage, {
        baseUrl: BASE_URL,
        account: ACCOUNT,
        clickHuman,
        typeHuman,
      });
    } finally {
      await authPage.close().catch(() => {});
    }
    console.log("  Đã đăng nhập ngầm (DEMO_AUTH=auto).");
  }
  const page = await context.newPage();
  let recorder = null;
  let wallStart = 0;
  let pauseStartedAt = null;
  let pausedTotalMs = 0;
  const pauses = [];
  let recorded = false;
  const cues = [];

  // A cue marks when a scene's narration should start. holdFor keeps the scene
  // on screen until the line finishes, so the take is paced by the voice.
  const cue = (id) => {
    cues.push({ id, at: Date.now(), videoTime: 0 });
  };
  const holdFor = async (id, fallbackMs) => {
    const line = narration?.get(id);
    if (!line) return hold(fallbackMs);
    const start = cues.findLast((item) => item.id === id)?.at ?? Date.now();
    const remaining = start + (line.duration + VOICE_PAD_SECONDS) * 1000 - Date.now();
    await sleep(Math.max(fallbackMs, remaining));
  };

  try {
    await installCursor(page);
    await installOverlay(page);
    await flow.run({
      page,
      baseUrl: BASE_URL,
      staffBaseUrl: STAFF_BASE_URL,
      remote: REMOTE,
      startUrl,
      account: ACCOUNT,
      clickHuman,
      typeHuman,
      moveTo,
      hold,
      holdFor,
      cue,
      // Demo flows switch role through the API instead of typing the login
      // form, because the script never shows a login screen.
      signInAs: (role) =>
        signInAs(page, role, {
          baseUrl: BASE_URL,
          staffBaseUrl: STAFF_BASE_URL,
          apiBaseUrl: API_URL,
        }),
      signOut: () => signOut(page),
      setOverlay: (labels) => setOverlay(page, labels),
      // Only the recorder-owned mock stack can be reset; a deployed environment
      // keeps whatever data it has, and flows must not pretend otherwise.
      resetDemo: REMOTE ? null : () => page.request.post(`${BASE_URL}/api/mock/demo/reset`),
      startRecording: async () => {
        recorder ??= await startScreencast(page, frameDir, { ...VIEWPORT, quality: 100 });
        wallStart = Date.now();
      },
      // A pause hides an off-camera step (for example waiting for the email
      // verification between 01A and 01B) and removes it from the video timeline.
      pauseRecording: () => {
        recorder?.pause();
        pauseStartedAt ??= Date.now();
      },
      resumeRecording: () => {
        if (pauseStartedAt !== null) {
          const end = Date.now();
          pauses.push({ start: pauseStartedAt, end });
          pausedTotalMs += end - pauseStartedAt;
          pauseStartedAt = null;
        }
        recorder?.resume();
      },
    });
    recorded = true;
  } finally {
    if (recorder) await recorder.stop();
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    await server.stop();
    // Only a failed take cleans up here; a successful one still needs the
    // frames for encoding below.
    if (!keepFrames && !recorded) {
      await rm(frameDir, { recursive: true, force: true }).catch(() => {});
      await rmdir(FRAMES_DIR).catch(() => {});
    }
  }
  const wallSeconds = wallStart
    ? (Date.now() -
        wallStart -
        pausedTotalMs -
        (pauseStartedAt ? Date.now() - pauseStartedAt : 0)) /
      1000
    : 0;

  const frames = recorder?.frames ?? [];
  if (frames.length < 2) throw new Error("Recording produced too few frames");

  const firstFrameWall = recorder.firstFrameWall || wallStart;
  const frameSpan = frames.at(-1).ts - frames[0].ts;
  for (const item of cues) {
    // A cue recorded after a pause must land where the frames were shifted to,
    // otherwise subtitles and narration drift by the paused time.
    const pausedBefore = pauses.reduce(
      (sum, pause) => sum + Math.max(0, Math.min(item.at, pause.end) - pause.start),
      0,
    );
    item.videoTime = Math.max(0, (item.at - firstFrameWall - pausedBefore) / 1000);
  }
  if (keepFrames) {
    await writeFile(
      path.join(frameDir, "timeline.json"),
      JSON.stringify(
        {
          wallStart,
          firstFrameWall,
          frameSpan,
          cues,
          frames: frames.map((frame) => frame.ts - frames[0].ts),
        },
        null,
        2,
      ),
    );
  }

  // Extend the last frame past any narration that outlives the repaints.
  const speechEnd = cues.reduce((end, item) => {
    const line = narration?.get(item.id);
    if (!line) return end;
    return Math.max(end, item.videoTime + line.duration + VOICE_PAD_SECONDS);
  }, 0);
  const tailSeconds = Math.max(TAIL_SECONDS, speechEnd - frameSpan + 0.15);

  const sizeTag =
    VIEWPORT.width === 1920 && VIEWPORT.height === 1080
      ? ""
      : `-${VIEWPORT.width}x${VIEWPORT.height}`;
  const baseName = `demo-${flow.meta.name}${sizeTag}${REMOTE ? "-prod" : ""}`;
  // With narration, the only delivery file is the voice mp4 unless --all asks
  // for the silent, AV1 and poster variants too. The silent video is still
  // encoded, but as a hidden intermediate that is deleted after muxing.
  const voiceOnly = Boolean(narration) && !all;
  const name = voiceOnly ? `.${baseName}-silent` : baseName;

  // Subtitles are burned into the picture by default: slide/projector players
  // often ignore an external .vtt. --no-subs keeps the clean video instead.
  let vttFile = null;
  let assFile = null;
  let placed = [];
  if (narration) {
    const segments = cues
      .filter((item) => narration.has(item.id))
      .map((item) => {
        const line = narration.get(item.id);
        return {
          id: item.id,
          start: item.videoTime,
          file: line.file,
          duration: line.duration,
          text: line.text,
        };
      });

    const placement = placeNarration(segments);
    placed = placement.placed;
    for (const warning of placement.warnings) console.warn(`  ! ${warning}`);
    vttFile = path.join(OUT_DIR, `${baseName}.vtt`);
    await writeVtt(placed, vttFile);
    if (!noSubs && placed.length > 0) {
      assFile = path.join(OUT_DIR, `.${baseName}-burn.ass`);
      await writeAss(placed, assFile, VIEWPORT);
    }
  }

  const result = await encodeDemo({
    frames,
    outDir: OUT_DIR,
    name,
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    tailSeconds,
    av1: !voiceOnly,
    poster: !voiceOnly,
    subtitles: assFile ? { file: assFile } : null,
  });
  if (assFile) await rm(assFile, { force: true });

  const mp4 = await probe(result.mp4);
  const duration = mp4.duration;
  console.log(
    `\n▶ ${flow.meta.title} · ${duration.toFixed(1)}s · ${frames.length} frame · ` +
      `${VIEWPORT.width}×${VIEWPORT.height}`,
  );
  const drift = Math.abs(duration - wallSeconds) / wallSeconds;
  console.log(`  Thời gian thực: ${wallSeconds.toFixed(1)}s · lệch ${(drift * 100).toFixed(1)}%`);
  console.log("─".repeat(74));

  let voiceFile = null;
  if (narration) {
    const audioFile = path.join(OUT_DIR, `.${baseName}-narration.m4a`);
    voiceFile = path.join(OUT_DIR, `${baseName}-voice.mp4`);

    await mixNarration({ placed, duration, out: audioFile });
    await muxNarration({ video: result.mp4, audio: audioFile, out: voiceFile });
    await rm(audioFile, { force: true });

    const last = placed.at(-1);
    if (last && last.start + last.duration > duration) {
      console.warn(
        `  ! Thuyết minh vượt cuối video ${(last.start + last.duration - duration).toFixed(1)}s`,
      );
    }
  }

  if (voiceOnly) {
    // Drop the silent intermediate and any variants left by an earlier --all run.
    await rm(result.mp4, { force: true });
    for (const file of [`${baseName}.mp4`, `${baseName}.av1.webm`, `${baseName}-poster.jpg`]) {
      await rm(path.join(OUT_DIR, file), { force: true });
    }
  }

  const rows = voiceOnly ? [["mp4 + voice", voiceFile]] : [["mp4 h264", result.mp4]];
  if (!voiceOnly) {
    if (result.av1) rows.push(["webm av1", result.av1]);
    if (voiceFile) rows.push(["mp4 + voice", voiceFile]);
  }

  for (const [label, file] of rows) {
    const info = await probe(file);
    console.log(
      [
        label.padEnd(12),
        formatBytes(info.bytes).padStart(9),
        formatBitrate(info.bitrate).padStart(11),
        `${(info.bytes / duration / 1024).toFixed(1)} KB/s`.padStart(10),
      ].join("  "),
    );
  }
  console.log("─".repeat(74));
  console.log(
    `Nguồn: ${result.source.frames} ảnh JPEG, ${formatBytes(result.source.bytes)} ` +
      `(${formatBytes(result.source.bytes / result.source.frames)}/frame).`,
  );
  if (narration) {
    const spoken = [...narration.values()].reduce((sum, line) => sum + line.duration, 0);
    console.log(
      `Thuyết minh: ${narration.size} câu, ${spoken.toFixed(1)}s nói` +
        (noSubs ? "." : " · đã burn phụ đề."),
    );
  }
  const delivered = voiceOnly ? await probe(voiceFile) : mp4;
  console.log(
    `Tổng: ${formatBytes(delivered.bytes)} · ${(duration / 60).toFixed(1)} phút · ` +
      `~${formatBytes((delivered.bytes / duration) * 60)}/phút.`,
  );

  console.log(`\nĐầu ra: ${path.relative(ROOT, OUT_DIR)}/`);
  if (voiceFile) console.log(`  ${baseName}-voice.mp4  (H.264 + thuyết minh)`);
  if (vttFile) console.log(`  ${baseName}.vtt        (phụ đề)`);
  if (!voiceOnly) {
    console.log(`  ${baseName}.mp4        (H.264, không tiếng, autoplay)`);
    if (result.av1) {
      console.log(`  ${baseName}.av1.webm   (AV1, nhẹ hơn mp4)`);
    } else {
      console.log("  (AV1 bỏ qua: lần quay này H.264 đã nhỏ hơn)");
    }
    console.log(`  ${baseName}-poster.jpg`);
  }

  if (!keepFrames) {
    await rm(frameDir, { recursive: true, force: true }).catch(() => {});
    // Only removes the parent when no other kept frame folders are inside.
    await rmdir(FRAMES_DIR).catch(() => {});
  }
}

main().catch((error) => {
  console.error("Demo recording failed:", error.stack ?? error.message);
  process.exitCode = 1;
});
