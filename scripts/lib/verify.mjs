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

/**
 * Frame-to-frame change and, for each frame, its distance from the final picture.
 * The second catches slow drifts that change too little per frame to register on the first.
 */
export async function motionProfile(file, width = 240, fps = 30) {
  const stream = run("ffmpeg", ["-v", "error", "-i", file, "-vf", `scale=${width}:-2,format=gray`, "-f", "image2pipe", "-vcodec", "png", "-"], {
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });
  const pngs = [];
  let at = stream.indexOf(PNG_SIGNATURE);
  while (at !== -1) {
    const next = stream.indexOf(PNG_SIGNATURE, at + PNG_SIGNATURE.length);
    pngs.push(stream.subarray(at, next === -1 ? stream.length : next));
    at = next;
  }
  const frames = [];
  let w = 0;
  let h = 0;
  for (const png of pngs) {
    const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
    w = info.width;
    h = info.height;
    frames.push({ data });
  }
  const series = [];
  for (let i = 1; i < frames.length; i++) series.push(meanAbsDiff(frames[i - 1], frames[i]));
  const last = frames[frames.length - 1];
  // How much the picture changes over half a second, in the region that changes most (a 12 × 4
  // grid): a small shape still travelling counts even when it barely moves the whole-frame
  // average, while slow ambient drift (which only adds up over many seconds) does not.
  const restWindow = Math.max(1, Math.round(fps / 2));
  const restSpeed = [];
  for (let i = 0; i + restWindow < frames.length; i++) restSpeed.push(maxRegionDiff(frames[i].data, frames[i + restWindow].data, w, h));
  const cellLuminance = frames.map((f) => gridLuminance(f.data, w, h));
  return { series, restSpeed, restWindow, first: frames[0], last, cellLuminance, grid: FLASH_GRID, width: w, height: h };
}

/**
 * Where the picture's detail sits: the share of edge strength (words, lines, shapes) in each cell
 * of a 6 × 3 grid. Two held frames with nearly the same signature share a layout, even when their
 * colours and words differ.
 */
export function layoutSignature(data, w, h, cols = 6, rows = 3) {
  const cells = new Float64Array(cols * rows);
  for (let y = 1; y < h - 1; y++) {
    const row = Math.min(rows - 1, Math.floor((y * rows) / h));
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const edge = Math.abs(data[i + 1] - data[i - 1]) + Math.abs(data[i + w] - data[i - w]);
      if (edge < 24) continue; // ignore texture, grain and gentle gradients
      cells[row * cols + Math.min(cols - 1, Math.floor((x * cols) / w))] += edge;
    }
  }
  const total = cells.reduce((a, b) => a + b, 0) || 1;
  return Array.from(cells, (v) => v / total);
}

/** 0–1: how much two layout signatures overlap (1 = the same layout). */
export const layoutSimilarity = (a, b) => a.reduce((sum, v, i) => sum + Math.min(v, b[i]), 0);

/** Grid for the at-rest measure: a cell is about 1/12 of the width and 1/4 of the height. */
export const REST_GRID = { cols: 12, rows: 4 };

/** The largest mean absolute difference (0–255) of any REST_GRID cell between two greyscale frames. */
function maxRegionDiff(a, b, w, h) {
  const { cols, rows } = REST_GRID;
  const sums = new Float64Array(cols * rows);
  const counts = new Uint32Array(cols * rows);
  for (let y = 0; y < h; y++) {
    const row = Math.min(rows - 1, Math.floor((y * rows) / h));
    for (let x = 0; x < w; x++) {
      const cell = row * cols + Math.min(cols - 1, Math.floor((x * cols) / w));
      sums[cell] += Math.abs(a[y * w + x] - b[y * w + x]);
      counts[cell] += 1;
    }
  }
  let worst = 0;
  for (let i = 0; i < sums.length; i++) if (counts[i]) worst = Math.max(worst, sums[i] / counts[i]);
  return worst;
}

/** Grid used for flash detection: each cell is roughly a sixth of the width and a third of the height. */
export const FLASH_GRID = { cols: 6, rows: 3 };
const SRGB_TO_LINEAR = Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** Mean relative luminance (0–1, linear light) of each grid cell of a greyscale frame. */
function gridLuminance(data, w, h) {
  const { cols, rows } = FLASH_GRID;
  const sums = new Float64Array(cols * rows);
  const counts = new Uint32Array(cols * rows);
  for (let y = 0; y < h; y++) {
    const row = Math.min(rows - 1, Math.floor((y * rows) / h));
    for (let x = 0; x < w; x++) {
      const cell = row * cols + Math.min(cols - 1, Math.floor((x * cols) / w));
      sums[cell] += SRGB_TO_LINEAR[data[y * w + x]];
      counts[cell] += 1;
    }
  }
  return Array.from(sums, (sum, i) => (counts[i] ? sum / counts[i] : 0));
}

/**
 * General-flash count, after WCAG 2.3.1: a flash is a pair of opposing changes in relative
 * luminance of at least 0.1 where the darker state is below 0.8. Returns, per grid cell, the most
 * flashes found in any one-second window. (Red flashes are not checked here; that needs colour.)
 */
export function flashesPerSecond(cellLuminance, fps) {
  const cells = cellLuminance[0]?.length ?? 0;
  const worst = new Array(cells).fill(0);
  const windowFrames = Math.max(1, Math.round(fps));
  for (let c = 0; c < cells; c++) {
    // A transition is a change of at least 0.1 from the last turning point; the turning point
    // follows the light while it keeps moving the same way.
    const transitions = [];
    let ref = cellLuminance[0][c];
    let direction = 0;
    for (let f = 1; f < cellLuminance.length; f++) {
      const v = cellLuminance[f][c];
      const big = Math.abs(v - ref) >= 0.1 && Math.min(v, ref) < 0.8;
      if (direction === 0) {
        if (big) {
          transitions.push(f);
          direction = Math.sign(v - ref);
          ref = v;
        }
      } else if (Math.sign(v - ref) === direction) {
        ref = v;
      } else if (big) {
        transitions.push(f);
        direction = -direction;
        ref = v;
      }
    }
    for (let i = 0; i < transitions.length; i++) {
      let j = i;
      while (j + 1 < transitions.length && transitions[j + 1] - transitions[i] < windowFrames) j++;
      worst[c] = Math.max(worst[c], Math.floor((j - i + 1) / 2));
    }
  }
  return worst;
}

/** Mean relative luminance of a whole greyscale frame (0–1). */
export const frameLuminance = (frame) => {
  let sum = 0;
  for (let i = 0; i < frame.data.length; i++) sum += SRGB_TO_LINEAR[frame.data[i]];
  return frame.data.length ? sum / frame.data.length : 0;
};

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
