/** Frame-capture + encoding pipeline for demo recordings. */
import { execFile } from "node:child_process";
import { mkdir, rm, stat, symlink } from "node:fs/promises";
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

/**
 * Expands the timestamped frames into a constant-rate sequence of symlinks.
 *
 * The concat demuxer quantises each image duration to its internal time base,
 * which accumulated to roughly 10% slower playback. Repeating frames at an
 * exact fps keeps the total duration equal to the recorded span.
 */
async function buildSequence(frames, dir, fps, tailSeconds) {
  await mkdir(dir, { recursive: true });
  const start = frames[0].ts;
  const end = frames.at(-1).ts + tailSeconds;
  let written = 0;
  let previousBoundary = 0;

  for (let index = 0; index < frames.length; index++) {
    const nextTs = index + 1 < frames.length ? frames[index + 1].ts : end;
    const boundary = Math.round((nextTs - start) * fps);
    const count = Math.max(1, boundary - previousBoundary);
    for (let repeat = 0; repeat < count; repeat++) {
      const dest = path.join(dir, `s-${String(written++).padStart(6, "0")}.jpg`);
      await symlink(frames[index].file, dest);
    }
    previousBoundary += count;
  }

  return {
    pattern: path.join(dir, "s-%06d.jpg"),
    count: written,
    duration: written / fps,
  };
}
export async function encodeDemo({
  frames,
  outDir,
  name,
  width = 1152,
  height = 800,
  fps = 60,
  tailSeconds = 0.9,
  av1 = true,
  poster = true,
  subtitles = null,
}) {
  await mkdir(outDir, { recursive: true });
  for (const file of [`${name}.mp4`, `${name}.av1.webm`, `${name}-poster.jpg`]) {
    await rm(path.join(outDir, file), { force: true });
  }

  const sequenceDir = path.join(outDir, `.${name}-seq`);
  await rm(sequenceDir, { recursive: true, force: true });
  const sequence = await buildSequence(frames, sequenceDir, fps, tailSeconds);

  const mp4 = path.join(outDir, `${name}.mp4`);
  const av1Path = path.join(outDir, `${name}.av1.webm`);
  const scale = `scale=${width}:${height}:flags=lanczos`;
  // Burned-in subtitles: the ASS file lives next to the outputs, so ffmpeg runs
  // with that directory as its working folder and only sees a plain file name.
  const filter = subtitles ? `${scale},ass=${path.basename(subtitles.file)}` : scale;
  const ffmpegOptions = subtitles ? { cwd: outDir } : {};
  const input = ["-framerate", String(fps), "-i", sequence.pattern];

  await run(
    "ffmpeg",
    [
      "-y",
      ...input,
      "-an",
      "-vf",
      filter,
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
    ],
    ffmpegOptions,
  );

  let av1Out = null;
  if (av1) {
    await run(
      "ffmpeg",
      [
        "-y",
        ...input,
        "-an",
        "-vf",
        filter,
        "-c:v",
        "libsvtav1",
        "-crf",
        "46",
        "-preset",
        "6",
        "-pix_fmt",
        "yuv420p",
        av1Path,
      ],
      ffmpegOptions,
    );

    const av1Bytes = await fileSize(av1Path);
    const mp4Bytes = await fileSize(mp4);
    if (av1Bytes < mp4Bytes * 0.95) {
      av1Out = av1Path;
    } else {
      await rm(av1Path, { force: true });
    }
  }

  let posterOut = null;
  if (poster) {
    posterOut = path.join(outDir, `${name}-poster.jpg`);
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
      posterOut,
    ]);
  }

  const sourceBytes = (await Promise.all(frames.map((frame) => fileSize(frame.file)))).reduce(
    (sum, bytes) => sum + bytes,
    0,
  );
  const source = { frames: frames.length, bytes: sourceBytes };
  await rm(sequenceDir, { recursive: true, force: true }).catch(() => {});

  return { source, mp4, av1: av1Out, poster: posterOut, duration: sequence.duration };
}
