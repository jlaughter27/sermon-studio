#!/usr/bin/env node
/**
 * Motion check — measures how every exported clip moves.
 *
 *   npm run qa:motion                       # newest pack in out/sunday-pack/
 *   npm run qa:motion -- out/sunday-pack/advent-peace
 *   npm run qa:motion -- <folder> --playback=loop
 *
 * For each clip it reads every frame once and reports:
 *   settles   when the entrance is over and the words can be read (seconds)
 *   peak      the fastest single-frame change (big, fast shapes read as a flash on an LED wall)
 *   hold      how much the picture keeps moving once settled (the "living" ambient motion)
 *   ending    how much it is still moving in the last half second (should be ~0 when the booth
 *             holds the last frame; for loops the first/last frame seam is checked by the export)
 *
 * Warnings are advice for the designer, not export failures. Numbers are mean change per frame
 * on a 0–255 scale, measured on a small greyscale copy of the clip.
 */
import fs from "node:fs";
import path from "node:path";
import { STUDIO_ROOT, loadChurchConfig } from "./lib/runtime.mjs";
import { motionSeries, probeClip, resolvePlayback } from "./lib/verify.mjs";

const LIMITS = {
  /** Change per frame below which the picture counts as settled. */
  settledBelow: 1.0,
  /** Text should be readable within this many seconds. */
  settleSeconds: 1.6,
  /** A single frame changing more than this reads as a flash or a jump. */
  peak: 14,
  /** Movement left in the final half second of a play-once clip. */
  endingAtRest: 0.35,
  /** Ambient movement above this competes with reading. */
  holdBusy: 0.6,
};

const argv = process.argv.slice(2);
const folderArg = argv.find((a) => !a.startsWith("--"));
const playbackArg = argv.find((a) => a.startsWith("--playback="))?.split("=")[1];
const asJson = argv.includes("--json");

const packRoot = path.join(STUDIO_ROOT, "out/sunday-pack");
const newestPack = () => {
  if (!fs.existsSync(packRoot)) return null;
  const dirs = fs
    .readdirSync(packRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(packRoot, d.name))
    .filter((d) => fs.readdirSync(d).some((f) => /\.(mp4|mov)$/i.test(f)));
  return dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] ?? null;
};
const folder = folderArg ? path.resolve(folderArg) : newestPack();
if (!folder || !fs.existsSync(folder)) {
  console.error("No exported pack found. Export first (npm run export:sunday) or pass a folder of clips.");
  process.exit(1);
}
const playback = resolvePlayback(loadChurchConfig(), playbackArg);
const clips = fs.readdirSync(folder).filter((f) => /\.(mp4|mov)$/i.test(f)).sort();
if (clips.length === 0) {
  console.error(`No .mp4 or .mov clips in ${folder}`);
  process.exit(1);
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const rows = [];
for (const file of clips) {
  const full = path.join(folder, file);
  const info = probeClip(full);
  const fps = info?.fps || 30;
  const series = await motionSeries(full);
  if (series.length < 4) {
    rows.push({ file, error: "could not read frames" });
    continue;
  }
  const isHoldLoop = /HoldLoop/i.test(file) || (playback === "loop" && !/Intro/i.test(file));
  // Settled = the first frame after which a half-second window stays calm.
  const window = Math.max(3, Math.round(fps / 2));
  let settleFrame = series.length;
  for (let i = 0; i + window <= series.length; i++) {
    if (Math.max(...series.slice(i, i + window)) < LIMITS.settledBelow) {
      settleFrame = i;
      break;
    }
  }
  const peak = Math.max(...series);
  const peakFrame = series.indexOf(peak);
  const hold = mean(series.slice(Math.min(settleFrame, series.length - 1), Math.max(settleFrame + 1, series.length - window)));
  const ending = mean(series.slice(-window));
  const warnings = [];
  if (!isHoldLoop && settleFrame / fps > LIMITS.settleSeconds) warnings.push(settleFrame >= series.length ? "never settles — something is always moving a lot" : `takes ${(settleFrame / fps).toFixed(1)}s before the words hold still`);
  if (peak > LIMITS.peak) warnings.push(`jumps hard at ${(peakFrame / fps).toFixed(2)}s (${peak.toFixed(0)}) — slow the big shape down or add motion blur`);
  if (hold > LIMITS.holdBusy) warnings.push(`background keeps moving a lot while people read (${hold.toFixed(2)})`);
  if (!isHoldLoop && playback === "play-once-hold-last-frame" && ending > LIMITS.endingAtRest) warnings.push(`still moving when it ends (${ending.toFixed(2)}) — the held last frame will look frozen mid-move`);
  rows.push({ file, frames: series.length + 1, settles: settleFrame / fps, peak, peakAt: peakFrame / fps, hold, ending, warnings });
}

if (asJson) {
  console.log(JSON.stringify({ folder, playback, limits: LIMITS, clips: rows }, null, 2));
  process.exit(0);
}

console.log(`\nMotion check — ${path.relative(STUDIO_ROOT, folder)}   (booth playback: ${playback})\n`);
console.log(`  ${"clip".padEnd(46)}settles   peak    hold   ending`);
for (const r of rows) {
  if (r.error) {
    console.log(`  ${r.file.padEnd(46)}✗ ${r.error}`);
    continue;
  }
  console.log(`  ${r.file.slice(0, 44).padEnd(46)}${`${r.settles.toFixed(2)}s`.padEnd(10)}${r.peak.toFixed(1).padEnd(8)}${r.hold.toFixed(2).padEnd(7)}${r.ending.toFixed(2)}${r.warnings.length ? "   ⚠" : ""}`);
}
const flagged = rows.filter((r) => r.warnings?.length);
if (flagged.length) {
  console.log(`\n⚠ ${flagged.length} clip(s) worth a look:`);
  for (const r of flagged) for (const w of r.warnings) console.log(`   ${r.file}: ${w}`);
} else {
  console.log("\n✓ Every clip settles quickly, has no hard jumps, and ends at rest.");
}
console.log(`\n  Guide: settles ≤ ${LIMITS.settleSeconds}s · peak ≤ ${LIMITS.peak} · hold ≤ ${LIMITS.holdBusy} · ending ≤ ${LIMITS.endingAtRest} (play-once)\n`);
