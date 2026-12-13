#!/usr/bin/env node
/**
 * Smooth slow motion and frame-rate lifts for filmed footage (a candle, water, hands, a crowd),
 * using RIFE frame interpolation on this computer (free; MIT; see docs/GET-THE-EXTRAS.md section 7B).
 *
 *   npm run video:smooth -- <clip> [--slow=2|3|4]     N× slower at the same frame rate (default 2)
 *   npm run video:smooth -- <clip> --fps=60           same speed, more frames (e.g. 24 or 30 → 60)
 *
 * Writes <name>.slow2x.mp4 (or <name>.60fps.mp4) beside the clip, without sound. Rendered slides do
 * not need it: Remotion already draws every frame. It is for real footage in micro-films, loops
 * made from video (loop:from-media) and worship backgrounds.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { STUDIO_ROOT } from "./lib/active-deck.mjs";
import { findFfmpeg } from "./lib/runtime.mjs";
import { probeClip } from "./lib/verify.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const input = args.find((a) => !a.startsWith("--"));
const fail = (m) => {
  console.error(`\n✗ ${m}\n`);
  process.exit(1);
};
const RIFE = path.join(os.homedir(), ".local/share/sermon-studio/rife");
const bin = path.join(RIFE, "rife-ncnn-vulkan");
if (!fs.existsSync(bin)) fail('RIFE is not installed: see docs/GET-THE-EXTRAS.md, section 7B, "Local image tools".');
if (!input || !fs.existsSync(input)) fail("Name the clip:  npm run video:smooth -- footage/candle.mp4 --slow=2");

const info = probeClip(path.resolve(input));
if (!info?.fps || !info?.frames) fail("Could not read that clip's frame rate and length.");
const slow = flag("slow") ? Number(flag("slow")) : null;
const targetFps = flag("fps") ? Number(flag("fps")) : null;
if (slow && ![2, 3, 4].includes(slow)) fail("--slow must be 2, 3 or 4");
if (targetFps && (targetFps <= info.fps || targetFps > 120)) fail(`--fps must be above the clip's ${info.fps} and at most 120`);
const factor = targetFps ? targetFps / info.fps : slow ?? 2;
const outFps = targetFps ?? info.fps;
const suffix = targetFps ? `.${targetFps}fps.mp4` : `.slow${factor}x.mp4`;
const out = path.resolve(input).replace(/\.[a-z0-9]+$/i, "") + suffix;

const work = fs.mkdtempSync(path.join(os.tmpdir(), "sermon-smooth-"));
const inDir = path.join(work, "in");
const outDir = path.join(work, "out");
fs.mkdirSync(inDir);
fs.mkdirSync(outDir);
const ffmpeg = findFfmpeg();
try {
  console.log(`Reading ${info.frames} frames at ${info.fps} fps…`);
  execFileSync(ffmpeg, ["-v", "error", "-i", path.resolve(input), "-vsync", "0", path.join(inDir, "%08d.png")], { stdio: "inherit" });
  const count = fs.readdirSync(inDir).length;
  const target = Math.round(count * factor);
  console.log(`Making ${target} frames with RIFE v4.6…`);
  const t0 = Date.now();
  const res = spawnSync(bin, ["-i", inDir, "-o", outDir, "-n", String(target), "-m", path.join(RIFE, "rife-v4.6")], { stdio: ["ignore", "ignore", "pipe"], encoding: "utf8" });
  if (res.status !== 0) fail(`RIFE failed: ${(res.stderr ?? "").trim().split("\n").slice(-2).join(" ")}`);
  execFileSync(ffmpeg, ["-v", "error", "-y", "-framerate", String(outFps), "-i", path.join(outDir, "%08d.png"), "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: "inherit" });
  console.log(`\n✓ ${path.relative(STUDIO_ROOT, out)}  (${target} frames at ${outFps} fps, ${(target / outFps).toFixed(1)} s; ${((Date.now() - t0) / 1000).toFixed(0)} s to make)\n`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
