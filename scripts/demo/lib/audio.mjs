/** Narration mixdown, subtitle track, and final mux. */
import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const run = promisify(execFile);

const pad = (value, size = 2) => String(value).padStart(size, "0");

const splitTime = (seconds) => {
  const total = Math.max(0, seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = Math.floor(total % 60);
  const millis = Math.round((total - Math.floor(total)) * 1000);
  return { hours, minutes, secs, millis };
};

const timestamp = (seconds) => {
  const { hours, minutes, secs, millis } = splitTime(seconds);
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}.${pad(millis, 3)}`;
};

/** ASS timestamps use centiseconds: H:MM:SS.cc */
const assTimestamp = (seconds) => {
  const { hours, minutes, secs, millis } = splitTime(seconds);
  return `${hours}:${pad(minutes)}:${pad(secs)}.${pad(Math.round(millis / 10), 2)}`;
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

/**
 * YouTube-style captions: white text on a 70% black box, centred near the
 * bottom. ASS colours are &HAABBGGRR, where the alpha byte is transparency
 * (00 opaque, FF invisible).
 */
const CAPTION_STYLE = {
  font: "Noto Sans",
  fontSize: (height) => Math.round(height / 26),
  primary: "&H00FFFFFF",
  outline: "&H00000000",
  back: "&H4D000000",
  borderStyle: 3,
  outlineWidth: (height) => Math.round(height / 90),
  shadow: 0,
  alignment: 2,
  marginL: () => 80,
  marginR: () => 80,
  marginV: (height) => Math.round(height / 15),
};

/**
 * Writes an ASS file with PlayRes equal to the frame size. Burning a plain VTT
 * lets libass scale from its 288-line default canvas, which turns a 24 px font
 * into ~90 px at 1080p; an explicit ASS header keeps the size in real pixels.
 */
export async function writeAss(placed, file, { width, height }) {
  const style = CAPTION_STYLE;
  const header = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour," +
      " BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle," +
      " BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Default,${style.font},${style.fontSize(height)},${style.primary},&H000000FF,` +
      `${style.outline},${style.back},0,0,0,0,100,100,0,0,${style.borderStyle},` +
      `${style.outlineWidth(height)},${style.shadow},${style.alignment},` +
      `${style.marginL(height)},${style.marginR(height)},${style.marginV(height)},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const events = placed.map((segment) => {
    const text = segment.text.replaceAll("{", "(").replaceAll("}", ")").replaceAll("\n", " ");
    return (
      `Dialogue: 0,${assTimestamp(segment.start)},` +
      `${assTimestamp(segment.start + segment.duration)},Default,,0,0,0,,${text}`
    );
  });
  await writeFile(file, `${[...header, ...events].join("\n")}\n`);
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
