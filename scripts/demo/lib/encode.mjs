/** Frame-capture + encoding pipeline for demo recordings. */
import { execFile } from "node:child_process";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export async function probe(file) {
  const { stdout } = await run("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height,r_frame_rate,codec_name,nb_read_frames",
    "-show_entries",
    "format=duration,size,bit_rate",
    "-of",
    "json",
    file,
  ]);
  const data = JSON.parse(stdout);
  const stream = data.streams?.[0] ?? {};
  const format = data.format ?? {};
  return {
    width: stream.width,
    height: stream.height,
    codec: stream.codec_name,
    fps: stream.r_frame_rate,
    frames: Number(stream.nb_read_frames ?? 0),
    duration: Number(format.duration ?? 0),
    bytes: Number(format.size ?? 0),
    bitrate: Number(format.bit_rate ?? 0),
  };
}

export async function fileSize(file) {
  try {
    return (await stat(file)).size;
  } catch {
    return 0;
  }
}

export const formatBytes = (bytes) => {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

export const formatBitrate = (bps) => (bps ? `${(bps / 1e6).toFixed(2)} Mbps` : "—");

const quote = (file) => file.replaceAll("'", "'\\''");

/**
 * Builds a concat playlist from real frame timestamps. Frames are only written
 * when the page repaints, so each image keeps its true on-screen duration and
 * playback speed matches the recorded session exactly.
 */
async function writePlaylist(frames, listFile, tailSeconds) {
  const lines = [];
  for (let index = 0; index < frames.length; index++) {
    const frame = frames[index];
    const next = frames[index + 1];
    const duration = next ? Math.max(1 / 120, next.ts - frame.ts) : Math.max(1 / 30, tailSeconds);
    lines.push(`file '${quote(frame.file)}'`, `duration ${duration.toFixed(6)}`);
  }
  lines.push(`file '${quote(frames.at(-1).file)}'`);
  await writeFile(listFile, `${lines.join("\n")}\n`);
}

export async function encodeDemo({
  frames,
  outDir,
  name,
  width = 1152,
  height = 800,
  tailSeconds = 0.9,
}) {
  await mkdir(outDir, { recursive: true });
  for (const file of [`${name}.mp4`, `${name}.av1.webm`, `${name}-poster.jpg`]) {
    await rm(path.join(outDir, file), { force: true });
  }

  const playlist = path.join(outDir, `.${name}-frames.txt`);
  await writePlaylist(frames, playlist, tailSeconds);

  const mp4 = path.join(outDir, `${name}.mp4`);
  const av1 = path.join(outDir, `${name}.av1.webm`);
  const scale = `scale=${width}:${height}:flags=lanczos`;
  const input = ["-f", "concat", "-safe", "0", "-i", playlist];

  await run("ffmpeg", [
    "-y",
    ...input,
    "-an",
    "-vf",
    `${scale},fps=60`,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "18",
    "-tune",
    "stillimage",
    "-pix_fmt",
    "yuv420p",
    "-profile:v",
    "high",
    "-movflags",
    "+faststart",
    mp4,
  ]);

  await run("ffmpeg", [
    "-y",
    ...input,
    "-an",
    "-vf",
    `${scale},fps=60`,
    "-c:v",
    "libsvtav1",
    "-crf",
    "46",
    "-preset",
    "6",
    "-pix_fmt",
    "yuv420p",
    av1,
  ]);

  const poster = path.join(outDir, `${name}-poster.jpg`);
  await run("ffmpeg", [
    "-y",
    "-ss",
    "0.5",
    "-i",
    mp4,
    "-vf",
    "scale=768:-2",
    "-frames:v",
    "1",
    "-q:v",
    "6",
    poster,
  ]);

  const mp4Bytes = await fileSize(mp4);
  const av1Bytes = await fileSize(av1);
  let av1Out = av1;
  if (av1Bytes >= mp4Bytes * 0.95) {
    await rm(av1, { force: true });
    av1Out = null;
  }

  const sourceBytes = (await Promise.all(frames.map((frame) => fileSize(frame.file)))).reduce(
    (sum, bytes) => sum + bytes,
    0,
  );
  const source = { frames: frames.length, bytes: sourceBytes };

  return { source, mp4, av1: av1Out, poster };
}
