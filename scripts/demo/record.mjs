#!/usr/bin/env node
/**
 * Records a scripted demo of the GuardianWork web app.
 *
 *   node scripts/demo/record.mjs login
 *   node scripts/demo/record.mjs login --keep-frames
 *
 * Frames are captured through CDP with real timestamps, then encoded for the
 * web. The mock API is used, so no real account or data is touched.
 */
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import {
  clickHuman,
  ensureMockServer,
  hold,
  installCursor,
  launchRecorder,
  moveTo,
  startScreencast,
  typeHuman,
} from "./lib/browser.mjs";
import { encodeDemo, formatBitrate, formatBytes, probe } from "./lib/encode.mjs";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "demo-output");
const FRAMES_DIR = path.join(OUT_DIR, "frames");
const VIEWPORT = { width: 1440, height: 1000 };
const DEMO_PORT = Number(process.env.DEMO_PORT ?? 5199);
const BASE_URL = process.env.DEMO_BASE_URL ?? `http://127.0.0.1:${DEMO_PORT}`;
const TAIL_SECONDS = 0.9; // hold the final frame so the cut does not feel abrupt

const FLOWS = {
  login: () => import("./flows/login.mjs"),
  gw142: () => import("./flows/gw142.mjs"),
};

function parseArgs(argv) {
  return {
    flowName: argv.find((arg) => !arg.startsWith("-")) ?? "login",
    keepFrames: argv.includes("--keep-frames"),
  };
}

async function main() {
  const { flowName, keepFrames } = parseArgs(process.argv.slice(2));
  const loader = FLOWS[flowName];
  if (!loader) {
    throw new Error(`Unknown demo flow "${flowName}". Available: ${Object.keys(FLOWS).join(", ")}`);
  }
  const flow = await loader();

  await mkdir(FRAMES_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const frameDir = path.join(FRAMES_DIR, `${flow.meta.name}-${stamp}`);
  await mkdir(frameDir, { recursive: true });

  const server = await ensureMockServer({ baseUrl: BASE_URL, cwd: ROOT, port: DEMO_PORT });
  const { browser, context } = await launchRecorder(VIEWPORT);
  const page = await context.newPage();
  let recorder = null;
  let wallStart = 0;

  try {
    await installCursor(page);
    await flow.run({
      page,
      baseUrl: BASE_URL,
      clickHuman,
      typeHuman,
      moveTo,
      hold,
      startRecording: async () => {
        recorder ??= await startScreencast(page, frameDir, VIEWPORT, { quality: 100 });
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

  const result = await encodeDemo({
    frames,
    outDir: OUT_DIR,
    name: `demo-${flow.meta.name}`,
    width: 1440,
    height: 1000,
    tailSeconds: TAIL_SECONDS,
  });

  const mp4 = await probe(result.mp4);
  const duration = mp4.duration;
  console.log(
    `\n▶ ${flow.meta.title} · ${duration.toFixed(1)}s · ${frames.length} frame · ` +
      `${VIEWPORT.width}×${VIEWPORT.height} → ${mp4.width}×${mp4.height}`,
  );
  const drift = Math.abs(duration - TAIL_SECONDS - wallSeconds) / wallSeconds;
  console.log(
    `  Thời gian thực: ${wallSeconds.toFixed(1)}s · lệch ${(drift * 100).toFixed(1)}% ` +
      `(đã trừ ${TAIL_SECONDS}s giữ khung cuối)`,
  );
  console.log("─".repeat(74));
  const rows = [["mp4 h264", result.mp4]];
  if (result.av1) rows.push(["webm av1", result.av1]);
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

  console.log(
    `Tổng: ${formatBytes(mp4.bytes)} · ${(duration / 60).toFixed(1)} phút · ` +
      `~${formatBytes((mp4.bytes / duration) * 60)}/phút.`,
  );
  console.log(`\nĐầu ra: ${path.relative(ROOT, OUT_DIR)}/`);
  console.log(`  demo-${flow.meta.name}.mp4        (H.264, web embed)`);
  if (result.av1) {
    console.log(`  demo-${flow.meta.name}.av1.webm   (AV1, nhẹ hơn mp4)`);
  } else {
    console.log("  (AV1 bỏ qua: lần quay này H.264 đã nhỏ hơn)");
  }
  console.log(`  demo-${flow.meta.name}-poster.jpg`);

  if (!keepFrames) await rm(frameDir, { recursive: true, force: true }).catch(() => {});
}

main().catch((error) => {
  console.error("Demo recording failed:", error.stack ?? error.message);
  process.exitCode = 1;
});
