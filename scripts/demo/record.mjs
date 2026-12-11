#!/usr/bin/env node
/**
 * Records a scripted demo of the GuardianWork web app.
 *
 *   node scripts/demo/record.mjs login
 *   node scripts/demo/record.mjs gw142 --keep-frames
 *
 * Frames are captured through CDP with real timestamps, then encoded for the
 * web. Optional narration in narration/<flow>.json is synthesised first, so
 * scene holds can be sized to the spoken line. With narration the delivery
 * file is demo-<flow>-voice.mp4; pass --all for the silent/AV1/poster variants.
 * The mock API is used, so no real account or data is touched.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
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
import { mixNarration, muxNarration, placeNarration, writeAss, writeVtt } from "./lib/audio.mjs";
import { encodeDemo, formatBitrate, formatBytes, probe } from "./lib/encode.mjs";
import { loadNarration, synthesizeNarration } from "./lib/tts.mjs";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "demo-output");
const FRAMES_DIR = path.join(OUT_DIR, "frames");
const VOICE_DIR = path.join(OUT_DIR, ".tts-cache");
const NARRATION_DIR = path.join(ROOT, "scripts/demo/narration");
const VIEWPORT = {
  width: Number(process.env.DEMO_WIDTH ?? 1920),
  height: Number(process.env.DEMO_HEIGHT ?? 1080),
};
const DEMO_PORT = Number(process.env.DEMO_PORT ?? 5199);
const BASE_URL = process.env.DEMO_BASE_URL ?? `http://127.0.0.1:${DEMO_PORT}`;
const TAIL_SECONDS = 0.9; // hold the final frame so the cut does not feel abrupt
const VOICE_PAD_SECONDS = 0.35; // silence after each spoken line

const FLOWS = {
  login: () => import("./flows/login.mjs"),
  gw142: () => import("./flows/gw142.mjs"),
};

function parseArgs(argv) {
  return {
    flowName: argv.find((arg) => !arg.startsWith("-")) ?? "login",
    keepFrames: argv.includes("--keep-frames"),
    all: argv.includes("--all"),
    noSubs: argv.includes("--no-subs"),
  };
}

async function main() {
  const { flowName, keepFrames, all, noSubs } = parseArgs(process.argv.slice(2));
  const loader = FLOWS[flowName];
  if (!loader) {
    throw new Error(`Unknown demo flow "${flowName}". Available: ${Object.keys(FLOWS).join(", ")}`);
  }
  const flow = await loader();

  const narrationEntries = await loadNarration(path.join(NARRATION_DIR, `${flow.meta.name}.json`));
  const narration = narrationEntries
    ? await synthesizeNarration(narrationEntries, { cacheDir: VOICE_DIR })
    : null;

  await mkdir(FRAMES_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const frameDir = path.join(FRAMES_DIR, `${flow.meta.name}-${stamp}`);
  await mkdir(frameDir, { recursive: true });

  // DEMO_NO_SERVER lets you keep `dev:mock` running yourself and record
  // against it; the recorder only checks that the app answers.
  let server;
  if (process.env.DEMO_NO_SERVER === "1") {
    if (!(await waitForHttp(BASE_URL, { timeoutMs: 3_000 }))) {
      throw new Error(
        `DEMO_NO_SERVER=1 nhưng không thấy app ở ${BASE_URL}. ` +
          `Chạy "PUBLIC_FRONTEND_PORT=${DEMO_PORT} npm run dev:mock" trước.`,
      );
    }
    server = { started: false, stop: async () => {} };
  } else {
    server = await ensureMockServer({ baseUrl: BASE_URL, cwd: ROOT, port: DEMO_PORT });
  }
  const { browser, context } = await launchRecorder({
    ...VIEWPORT,
    headless: process.env.DEMO_HEADED !== "1",
  });
  const page = await context.newPage();
  let recorder = null;
  let wallStart = 0;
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
    await flow.run({
      page,
      baseUrl: BASE_URL,
      clickHuman,
      typeHuman,
      moveTo,
      hold,
      holdFor,
      cue,
      startRecording: async () => {
        recorder ??= await startScreencast(page, frameDir, { ...VIEWPORT, quality: 100 });
        wallStart = Date.now();
      },
    });
  } finally {
    if (recorder) await recorder.stop();
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    await server.stop();
  }
  const wallSeconds = wallStart ? (Date.now() - wallStart) / 1000 : 0;

  const frames = recorder?.frames ?? [];
  if (frames.length < 2) throw new Error("Recording produced too few frames");

  const firstFrameWall = recorder.firstFrameWall || wallStart;
  const frameSpan = frames.at(-1).ts - frames[0].ts;
  for (const item of cues) item.videoTime = Math.max(0, (item.at - firstFrameWall) / 1000);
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
  const baseName = `demo-${flow.meta.name}${sizeTag}`;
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
    // Drop the intermediate and any variants left by an earlier --all run.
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

  if (!keepFrames) await rm(frameDir, { recursive: true, force: true }).catch(() => {});
}

main().catch((error) => {
  console.error("Demo recording failed:", error.stack ?? error.message);
  process.exitCode = 1;
});
