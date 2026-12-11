/** Narration synthesis with an on-disk cache, so re-recordings are offline. */
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { probe } from "./encode.mjs";

const run = promisify(execFile);
const SCRIPT = path.join(import.meta.dirname, "tts_synth.py");

export const DEFAULT_VOICE = "vi-VN-HoaiMyNeural";

export async function loadNarration(file) {
  try {
    const raw = await readFile(file, "utf8");
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries) || entries.length === 0) throw new Error("empty narration");
    for (const entry of entries) {
      if (!entry.id || !entry.text) throw new Error("narration entries need id and text");
    }
    return entries;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

/**
 * Returns Map<id, { file, duration, text }>. Only missing lines are sent to
 * the TTS provider, keyed by voice + rate + text.
 */
export async function synthesizeNarration(
  entries,
  { cacheDir, voice = DEFAULT_VOICE, rate = "+0%" },
) {
  await mkdir(cacheDir, { recursive: true });
  const items = entries.map((entry) => ({
    ...entry,
    file: path.join(
      cacheDir,
      `${createHash("sha1").update(`${voice}|${rate}|${entry.text}`).digest("hex").slice(0, 16)}.mp3`,
    ),
  }));

  const missing = [];
  for (const item of items) {
    let cached = null;
    try {
      cached = await probe(item.file);
    } catch {
      await rm(item.file, { force: true }).catch(() => {});
    }
    if (!cached || !(cached.duration > 0)) {
      missing.push({ id: item.id, text: item.text, file: item.file });
    }
  }

  if (missing.length > 0) {
    const jobFile = path.join(cacheDir, ".tts-job.json");
    await writeFile(jobFile, JSON.stringify({ voice, rate, items: missing }, null, 2));
    await run("uv", ["run", "--with", "edge-tts", "python", SCRIPT, jobFile], {
      timeout: 180_000,
    });
  }

  const result = new Map();
  for (const item of items) {
    const info = await probe(item.file);
    result.set(item.id, { file: item.file, duration: info.duration, text: item.text });
  }
  return result;
}
