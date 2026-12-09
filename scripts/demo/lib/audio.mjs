/** Narration mixdown, subtitle track, and final mux. */
import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const run = promisify(execFile);

const timestamp = (seconds) => {
  const total = Math.max(0, seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = Math.floor(total % 60);
  const millis = Math.round((total - Math.floor(total)) * 1000);
  const pad = (value, size = 2) => String(value).padStart(size, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}.${pad(millis, 3)}`;
};

/**
 * Anchors each narration line to the cue timestamp recorded in the browser.
 * Lines keep their own position instead of accumulating, so a slow scene only
 * affects itself.
 */
export function placeNarration(segments, { minimumGap = 0.05 } = {}) {
  const placed = [];
  const warnings = [];
  let previousEnd = 0;
  for (const segment of segments) {
    let start = Math.max(0, segment.start);
    if (start + 1e-3 < previousEnd) {
      warnings.push(
        `${segment.id}: chồng tiếng, dời tới ${(previousEnd + minimumGap).toFixed(2)}s`,
      );
      start = previousEnd + minimumGap;
    }
    placed.push({ ...segment, start });
    previousEnd = start + segment.duration;
  }
  return { placed, warnings };
}

export async function writeVtt(placed, file) {
  const blocks = placed.map(
    (segment) =>
      `${timestamp(segment.start)} --> ${timestamp(segment.start + segment.duration)}\n${segment.text}`,
  );
  await writeFile(file, `WEBVTT\n\n${blocks.join("\n\n")}\n`);
}

export async function mixNarration({ placed, duration, out }) {
  const inputs = placed.flatMap((segment) => ["-i", segment.file]);
  const filters = placed.map((segment, index) => {
    const delayMs = Math.round(segment.start * 1000);
    return `[${index}:a]adelay=${delayMs}|${delayMs},aresample=48000[a${index}]`;
  });
  const mixInputs = placed.map((_, index) => `[a${index}]`).join("");
  const mix =
    placed.length > 1
      ? `${mixInputs}amix=inputs=${placed.length}:normalize=0,apad,atrim=0:${duration.toFixed(3)}[a]`
      : `${mixInputs}apad,atrim=0:${duration.toFixed(3)}[a]`;

  await run("ffmpeg", [
    "-y",
    ...inputs,
    "-filter_complex",
    [...filters, mix].join(";"),
    "-map",
    "[a]",
    "-ac",
    "1",
    "-ar",
    "48000",
    "-c:a",
    "aac",
    "-b:a",
    "48k",
    out,
  ]);
}

/** Copies the video stream and adds the narration track without re-encoding. */
export async function muxNarration({ video, audio, out }) {
  await run("ffmpeg", [
    "-y",
    "-i",
    video,
    "-i",
    audio,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-c:v",
    "copy",
    "-c:a",
    "copy",
    "-shortest",
    "-movflags",
    "+faststart",
    out,
  ]);
}
