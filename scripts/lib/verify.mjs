/**
 * Output verification for rendered clips — "trust the file, not the render call".
 *
 * Every delivered clip is checked for:
 *   1. exact frame count, size and frame rate          (hard failure)
 *   2. a clean full decode                             (hard failure)
 *   3. playback suitability for the booth's behaviour  (warning with numbers):
 *        - "play-once-hold-last-frame": the final frame must be a settled, fully
 *          visible slide (the ending may not still be animating in or fading out)
 *        - "loop": the last frame must lead into the first without a jump
 *
 * Works with a system ffmpeg/ffprobe when present and falls back to the binaries
 * bundled with Remotion (`remotion ffmpeg` / `remotion ffprobe`), so it also runs
 * on a machine where nothing else is installed. Only uses options the bundled
 * build supports (no `select` filter, no rawvideo muxer).
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { STUDIO_ROOT } from "./runtime.mjs";

// Remotion ships its own ffmpeg/ffprobe behind `remotion ffmpeg …`. It is run through Node itself
// (not the `.bin/remotion.cmd` shim, which Node refuses to start without a shell on Windows).
const REMOTION_CLI = path.join(STUDIO_ROOT, "node_modules/@remotion/cli/remotion-cli.js");

const toolCache = new Map();

/** Resolves `ffmpeg` / `ffprobe` to a runnable [command, ...prefixArgs]. */
function resolveTool(tool) {
  if (toolCache.has(tool)) return toolCache.get(tool);
  const exe = process.platform === "win32" ? `${tool}.exe` : tool;
  const candidates = [
    process.env[tool === "ffmpeg" ? "FFMPEG_PATH" : "FFPROBE_PATH"],
    exe,
    `/opt/homebrew/bin/${tool}`,
    `/usr/local/bin/${tool}`,
  ].filter(Boolean);
  // SERMON_STUDIO_BUNDLED_FFMPEG=1 skips system copies, to test what a computer without ffmpeg will do.
  for (const bin of process.env.SERMON_STUDIO_BUNDLED_FFMPEG === "1" ? [] : candidates) {
    try {
      execFileSync(bin, ["-version"], { stdio: "ignore" });
      toolCache.set(tool, [bin]);
      return [bin];
    } catch {
      // try the next candidate
    }
  }
  if (fs.existsSync(REMOTION_CLI)) {
    const viaRemotion = [process.execPath, REMOTION_CLI, tool];
    toolCache.set(tool, viaRemotion);
    return viaRemotion;
  }
  throw new Error(`Could not find ${tool}. Install ffmpeg, or run \`npm install\` so Remotion's bundled copy is available.`);
}

function run(tool, args, opts = {}) {
  const [cmd, ...prefix] = resolveTool(tool);
  return execFileSync(cmd, [...prefix, ...args], { maxBuffer: 64 * 1024 * 1024, ...opts });
}

/** Frame count, size and frame rate read from the file itself (counts decoded frames). */
export function probeClip(file) {
  const out = run("ffprobe", [
    "-v", "error",
    "-count_frames",
    "-select_streams", "v:0",
    "-show_entries", "stream=nb_read_frames,width,height,r_frame_rate",
    "-of", "json",
    file,
  ], { stdio: ["ignore", "pipe", "ignore"] }).toString("utf8");
  const stream = JSON.parse(out).streams?.[0];
  if (!stream) throw new Error("no video stream");
  const [num, den] = String(stream.r_frame_rate ?? "0/1").split("/").map(Number);
  return {
    frames: Number(stream.nb_read_frames),
    width: Number(stream.width),
    height: Number(stream.height),
    fps: den ? num / den : 0,
  };
}

/** Full decode pass. Returns the decoder's error output ("" when clean). */
export function decodeErrors(file) {
  // ffmpeg exits 0 for errors it can skip past, so the exit code proves nothing: with `-v error`
  // anything it prints is a problem in the file. `-xerror` makes it stop at the first one.
  let cmd;
  let prefix;
  try {
    [cmd, ...prefix] = resolveTool("ffmpeg");
  } catch (err) {
    return String(err.message);
  }
  // Every frame is decoded and thrown away as tiny PNGs. (`-f null` needs an encoder that the
  // ffmpeg bundled with Remotion does not include; PNG output works with both.)
  const res = spawnSync(cmd, [...prefix, "-v", "error", "-xerror", "-i", file, "-an", "-vf", "scale=64:-2", "-c:v", "png", "-f", "image2pipe", "-"], {
    stdio: ["ignore", "ignore", "pipe"],
    maxBuffer: 16 * 1024 * 1024,
  });
  if (res.error) return String(res.error.message);
  const printed = (res.stderr?.toString("utf8") ?? "")
    .split("\n")
    .map((l) => l.trim())
    // Remotion's wrapper prints its own banner lines on stderr; only ffmpeg's messages count.
    .filter((l) => l && !/^(?:\(node:|Use `node --trace|\[?remotion)/i.test(l))
    .join("; ");
  if (printed) return printed.slice(0, 400);
  return res.status === 0 ? "" : `ffmpeg stopped with exit code ${res.status}`;
}

/** One frame as small greyscale pixels (for comparisons, not for looking at). */
export async function grabGray(file, frameIndex, fps, width = 320) {
  const seconds = Math.max(0, frameIndex / fps);
  const png = run("ffmpeg", [
    "-v", "error",
    "-ss", seconds.toFixed(5),
    "-i", file,
    "-frames:v", "1",
    "-vf", `scale=${width}:-2`,
    "-f", "image2pipe",
    "-vcodec", "png",
    "-",
  ]);
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Decodes a whole clip once and returns the mean change between consecutive frames
 * (0–255 scale, on a small greyscale copy). `series[i]` is the change from frame i to i+1.
 */
export async function motionSeries(file, width = 240) {
  const stream = run("ffmpeg", ["-v", "error", "-i", file, "-vf", `scale=${width}:-2,format=gray`, "-f", "image2pipe", "-vcodec", "png", "-"], {
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });
  const frames = [];
  let at = stream.indexOf(PNG_SIGNATURE);
  while (at !== -1) {
    const next = stream.indexOf(PNG_SIGNATURE, at + PNG_SIGNATURE.length);
    frames.push(stream.subarray(at, next === -1 ? stream.length : next));
    at = next;
  }
  const series = [];
  let prev = null;
  for (const png of frames) {
    const cur = { data: await sharp(png).greyscale().raw().toBuffer() };
    if (prev) series.push(meanAbsDiff(prev, cur));
    prev = cur;
  }
  return series;
}

/** Mean absolute difference between two frames, on a 0–255 scale. */
export function meanAbsDiff(a, b) {
  if (a.data.length !== b.data.length) return 255;
  let sum = 0;
  for (let i = 0; i < a.data.length; i++) sum += Math.abs(a.data[i] - b.data[i]);
  return sum / a.data.length;
}

/** Thresholds, on the 0–255 mean-difference scale. Measured on real decks:
 *  a settled "living hold" moves 0.01–0.9 per frame and ~1–3 over many seconds;
 *  an entrance or fade changes the frame by 5–115. */
export const LIMITS = {
  loopSeam: 4.0,      // last frame → first frame of a looping clip
  settledEnding: 6.0, // final frame vs. a frame one second earlier (hold-last-frame clips)
  blankEnding: 2.0,   // final frame vs. first frame: if the same AND the middle differs, the slide ended blank
};

/**
 * Verifies one rendered clip.
 * @param {string} file
 * @param {{frames:number,width:number,height:number,fps:number,playback:"play-once-hold-last-frame"|"loop"|"intro"}} expected
 * @returns {Promise<{ok:boolean, errors:string[], warnings:string[], metrics:Record<string,number>}>}
 */
export async function verifyClip(file, expected) {
  const errors = [];
  const warnings = [];
  const metrics = {};

  if (!fs.existsSync(file) || fs.statSync(file).size < 1024) {
    return { ok: false, errors: ["file is missing or empty"], warnings, metrics };
  }

  let probe;
  try {
    probe = probeClip(file);
  } catch (err) {
    return { ok: false, errors: [`cannot be read as video (${String(err.message).slice(0, 120)})`], warnings, metrics };
  }
  metrics.frames = probe.frames;
  if (probe.frames !== expected.frames) errors.push(`has ${probe.frames} frames, expected ${expected.frames}`);
  if (probe.width !== expected.width || probe.height !== expected.height) {
    errors.push(`is ${probe.width}×${probe.height}, expected ${expected.width}×${expected.height}`);
  }
  if (Math.abs(probe.fps - expected.fps) > 0.01) errors.push(`is ${probe.fps} fps, expected ${expected.fps}`);

  const decode = decodeErrors(file);
  if (decode) errors.push(`does not decode cleanly: ${decode.split("\n")[0].slice(0, 160)}`);

  if (errors.length === 0) {
    const last = probe.frames - 1;
    const first = await grabGray(file, 0, expected.fps);
    const end = await grabGray(file, last, expected.fps);
    if (expected.playback === "loop") {
      const prev = await grabGray(file, Math.max(0, last - 1), expected.fps);
      metrics.loopSeam = meanAbsDiff(end, first);
      metrics.frameStep = meanAbsDiff(end, prev);
      if (metrics.loopSeam > Math.max(LIMITS.loopSeam, metrics.frameStep * 4)) {
        warnings.push(`jumps at the loop point (last→first frame differs by ${metrics.loopSeam.toFixed(1)}; a seamless loop is under ${LIMITS.loopSeam})`);
      }
    } else if (expected.playback === "play-once-hold-last-frame") {
      const secondEarlier = await grabGray(file, Math.max(0, last - Math.round(expected.fps)), expected.fps);
      const middle = await grabGray(file, Math.round(last * 0.6), expected.fps);
      metrics.endingMotion = meanAbsDiff(end, secondEarlier);
      metrics.endVsFirst = meanAbsDiff(end, first);
      metrics.endVsMiddle = meanAbsDiff(end, middle);
      if (metrics.endingMotion > LIMITS.settledEnding) {
        warnings.push(`is still changing in its final second (${metrics.endingMotion.toFixed(1)}; settled is under ${LIMITS.settledEnding}) — the held last frame may catch a fade or an unfinished move`);
      }
      if (metrics.endVsFirst < LIMITS.blankEnding && metrics.endVsMiddle > LIMITS.settledEnding) {
        warnings.push("ends on a frame that matches its opening frame, not its settled middle — the slide may fade out before the hold");
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, metrics };
}

/** Normalises the booth playback behaviour from church.config.json / CLI. */
export const PLAYBACK_MODES = ["play-once-hold-last-frame", "loop", "intro-then-loop"];

/** The booth's playback behaviour. A value given on the command line must be one we know. */
export function resolvePlayback(config, cliValue) {
  const raw = String(cliValue ?? config?.proPresenter?.playbackBehavior ?? "").toLowerCase();
  if (["loop", "hold-loop", "hold-loops", "seamless-loop"].includes(raw)) return "loop";
  if (["intro-loop", "intro-then-loop", "dual-cue"].includes(raw)) return "intro-then-loop";
  if (["play-once-hold-last-frame", "play-once", "hold-last-frame", "single"].includes(raw)) return "play-once-hold-last-frame";
  if (cliValue !== undefined && cliValue !== null) {
    throw new Error(`Unknown playback "${cliValue}". Use one of: ${PLAYBACK_MODES.join(", ")}.`);
  }
  if (!raw && config?.proPresenter?.useHoldLoops === true) return "loop";
  return "play-once-hold-last-frame";
}
