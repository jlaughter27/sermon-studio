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
 *   at rest   when every beat is over (seconds): after this, no region of the picture (a 12 × 4 grid)
 *             changes much within any half second. Catches a small shape still travelling, which
 *             barely shows in "settles"; gentle ambient drift does not count
 *   peak      the fastest single-frame change (big, fast shapes read as a flash on an LED wall)
 *   hold      how much the picture keeps moving once settled (the "living" ambient motion)
 *   ending    how much it is still moving in the last half second (should be ~0 when the booth
 *             holds the last frame; for loops the first/last frame seam is checked by the export)
 *
 * It also checks, across the pack:
 *   flashes   WCAG 2.3.1 general flashes (more than 3 in any second fails; on a wall that fills
 *             the room, any region counts). Red flashes need colour and are not checked here.
 *   cuts      brightness jumps from one clip's last frame to the next clip's first frame
 *   sameness  consecutive held pictures that look almost the same, and groups of slides that share one layout
 *
 * Flash failures are errors (exit 1). Everything else is advice for the designer, not an export failure. Numbers are mean change per frame
 * on a 0–255 scale, measured on a small greyscale copy of the clip.
 */
import fs from "node:fs";
import path from "node:path";
import { STUDIO_ROOT, loadChurchConfig } from "./lib/runtime.mjs";
import { flashesPerSecond, frameLuminance, layoutSignature, layoutSimilarity, meanAbsDiff, motionProfile, probeClip, resolvePlayback } from "./lib/verify.mjs";

const LIMITS = {
  /** Change per frame below which the picture counts as settled. */
  settledBelow: 1.0,
  /** Text should be readable within this many seconds. */
  settleSeconds: 1.6,
  /** A single frame changing more than this reads as a flash or a jump. */
  peak: 14,
  /** Change over half a second, in the region that changes most, below which the picture counts as
   *  at rest. Encoding noise stays under 1.5 and gentle ambient drift under 4; a small shape still
   *  travelling goes well over 5. */
  restBelow: 5.0,
  /** The whole entrance, every beat of it, should be over within this many seconds. */
  restSeconds: 3.2,
  /** Movement left in the final half second of a play-once clip. */
  endingAtRest: 0.35,
  /** Ambient movement above this competes with reading. */
  holdBusy: 0.6,
  /** WCAG 2.3.1: no more than three flashes in any one second. */
  flashesPerSecond: 3,
  /** Held pictures at least this alike in layout (0–1) count as sharing one layout. */
  sameLayout: 0.86,
  /** A group this big sharing one layout is worth a note. */
  sameLayoutGroup: 4,
  /** Share of the frame that may flash before it is a failure rather than a warning. */
  flashAreaFail: 0.25,
  /** Change in mean relative luminance across a cut that is worth a look (house rule). */
  cutJump: 0.2,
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
const errors = [];
for (const file of clips) {
  const full = path.join(folder, file);
  const info = probeClip(full);
  const fps = info?.fps || 30;
  const { series, restSpeed, restWindow, first, last, cellLuminance, width, height } = await motionProfile(full, 240, fps);
  const layout = last ? layoutSignature(last.data, width, height) : null;
  const flashes = flashesPerSecond(cellLuminance, fps);
  const flashingCells = flashes.filter((n) => n > LIMITS.flashesPerSecond).length;
  const flashArea = flashes.length ? flashingCells / flashes.length : 0;
  const maxFlashes = Math.max(0, ...flashes);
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
  // At rest = the middle of the last half-second window in which some region still changed a lot.
  let restFrame = 0;
  for (let i = restSpeed.length - 1; i >= 0; i--) {
    if (restSpeed[i] >= LIMITS.restBelow) {
      restFrame = i + Math.round(restWindow / 2);
      break;
    }
  }
  const peak = Math.max(...series);
  const peakFrame = series.indexOf(peak);
  const hold = mean(series.slice(Math.min(settleFrame, series.length - 1), Math.max(settleFrame + 1, series.length - window)));
  const ending = mean(series.slice(-window));
  const warnings = [];
  if (!isHoldLoop && settleFrame / fps > LIMITS.settleSeconds) warnings.push(settleFrame >= series.length ? "never settles — something is always moving a lot" : `takes ${(settleFrame / fps).toFixed(1)}s before the words hold still`);
  if (!isHoldLoop && playback === "play-once-hold-last-frame" && restFrame / fps > LIMITS.restSeconds) warnings.push(`keeps changing until ${(restFrame / fps).toFixed(1)}s before it reaches its final picture — finish every beat by about ${LIMITS.restSeconds}s`);
  if (peak > LIMITS.peak) warnings.push(`jumps hard at ${(peakFrame / fps).toFixed(2)}s (${peak.toFixed(0)}) — slow the big shape down or add motion blur`);
  if (hold > LIMITS.holdBusy) warnings.push(`background keeps moving a lot while people read (${hold.toFixed(2)})`);
  if (!isHoldLoop && playback === "play-once-hold-last-frame" && ending > LIMITS.endingAtRest) warnings.push(`still moving when it ends (${ending.toFixed(2)}) — the held last frame will look frozen mid-move`);
  const flashError = flashArea >= LIMITS.flashAreaFail;
  if (flashingCells > 0) {
    const message = `flashes ${maxFlashes} times a second over ${Math.round(flashArea * 100)}% of the picture (limit: ${LIMITS.flashesPerSecond} a second) — can trigger seizures; slow the change down or make it smaller`;
    if (flashError) errors.push(`${file}: ${message}`);
    else warnings.push(message);
  }
  rows.push({ file, first, last, layout, flashes: maxFlashes, flashArea, flashError, frames: series.length + 1, settles: settleFrame / fps, atRest: restFrame / fps, peak, peakAt: peakFrame / fps, hold, ending, warnings });
}

/** Indexes of the largest group whose members are all at least `threshold` alike (greedy; packs are small). */
function largestSameLayoutGroup(layouts, threshold) {
  const n = layouts.length;
  const alike = (i, j) => layouts[i] && layouts[j] && layoutSimilarity(layouts[i], layouts[j]) >= threshold;
  let best = [];
  for (let seed = 0; seed < n; seed++) {
    const group = [seed];
    const candidates = [...Array(n).keys()].filter((j) => j !== seed && alike(seed, j));
    candidates.sort((a, b) => layoutSimilarity(layouts[seed], layouts[b]) - layoutSimilarity(layouts[seed], layouts[a]));
    for (const j of candidates) if (group.every((g) => alike(g, j))) group.push(j);
    if (group.length > best.length) best = group;
  }
  return best.sort((a, b) => a - b);
}

// ── Across the pack: cuts between clips, and consecutive pictures that look alike ──
const ok = rows.filter((r) => !r.error);
const packNotes = [];
const heldDiffs = [];
const jumps = [];
for (let i = 1; i < ok.length; i++) {
  const prev = ok[i - 1];
  const cur = ok[i];
  jumps.push({ at: `${prev.file.slice(0, 2)}→${cur.file.slice(0, 2)}`, jump: Math.abs(frameLuminance(prev.last) - frameLuminance(cur.first)) });
  heldDiffs.push({ i, diff: meanAbsDiff(prev.last, cur.last) });
}
// One line, not one per cut: a set that alternates light and dark pages is a normal design choice.
const bigJumps = jumps.filter((j) => j.jump > LIMITS.cutJump);
if (bigJumps.length) {
  const largest = bigJumps.reduce((a, b) => (b.jump > a.jump ? b : a));
  packNotes.push(
    `${bigJumps.length} of ${jumps.length} cuts change the overall brightness by more than ${LIMITS.cutJump} (largest ${largest.jump.toFixed(2)} at ${largest.at}). Alternating light and dark slides is fine; a jump from near-black to near-white (0.8 or more) can dazzle a dark room.`
  );
}
if (heldDiffs.length >= 3) {
  const sorted = heldDiffs.map((d) => d.diff).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  for (const d of heldDiffs) {
    if (d.diff < Math.max(5, median * 0.4)) packNotes.push(`${ok[d.i - 1].file.slice(0, 2)} and ${ok[d.i].file.slice(0, 2)}: the held pictures look almost the same (difference ${d.diff.toFixed(1)}; this pack's median is ${median.toFixed(1)}) — deliberate continuity, or a layout repeated?`);
  }
}
// Layout variety: the largest group of slides whose held pictures all share one layout.
const sameLayout = largestSameLayoutGroup(ok.map((r) => r.layout), LIMITS.sameLayout);
if (sameLayout.length >= LIMITS.sameLayoutGroup) {
  const names = sameLayout.map((i) => ok[i].file.slice(0, 2));
  packNotes.push(
    `${names.slice(0, -1).join(", ")} and ${names.at(-1)} share one layout (the words and shapes sit in nearly the same places). A set usually reads better with more variety in scale and placement: deliberate, or a habit?`
  );
}
for (const r of ok) {
  delete r.first;
  delete r.last;
  delete r.layout;
}

if (asJson) {
  console.log(JSON.stringify({ folder, playback, limits: LIMITS, clips: rows, pack: packNotes, errors }, null, 2));
  process.exit(errors.length ? 1 : 0);
}

console.log(`\nMotion check — ${path.relative(STUDIO_ROOT, folder)}   (booth playback: ${playback})\n`);
console.log(`  ${"clip".padEnd(46)}${"settles".padEnd(10)}${"at rest".padEnd(10)}${"peak".padEnd(8)}${"hold".padEnd(7)}ending`);
for (const r of rows) {
  if (r.error) {
    console.log(`  ${r.file.padEnd(46)}✗ ${r.error}`);
    continue;
  }
  console.log(`  ${r.file.slice(0, 44).padEnd(46)}${`${r.settles.toFixed(2)}s`.padEnd(10)}${`${r.atRest.toFixed(2)}s`.padEnd(10)}${r.peak.toFixed(1).padEnd(8)}${r.hold.toFixed(2).padEnd(7)}${r.ending.toFixed(2)}${r.warnings.length ? "   ⚠" : ""}`);
}
const flagged = rows.filter((r) => r.warnings?.length);
if (flagged.length) {
  console.log(`\n⚠ ${flagged.length} clip(s) worth a look:`);
  for (const r of flagged) for (const w of r.warnings) console.log(`   ${r.file}: ${w}`);
} else {
  console.log("\n✓ Every clip settles quickly, reaches its final picture in time, has no hard jumps, and ends at rest.");
}
if (packNotes.length) {
  console.log(`\nAcross the pack:`);
  for (const n of packNotes) console.log(`   · ${n}`);
}
if (errors.length) {
  console.log(`\n✗ ${errors.length} clip(s) flash over a large area. Fix before Sunday:`);
  for (const e of errors) console.log(`   ${e}`);
}
console.log(`\n  Guide: settles ≤ ${LIMITS.settleSeconds}s · at rest ≤ ${LIMITS.restSeconds}s · peak ≤ ${LIMITS.peak} · hold ≤ ${LIMITS.holdBusy} · ending ≤ ${LIMITS.endingAtRest} (play-once) · flashes ≤ ${LIMITS.flashesPerSecond}/s\n`);
if (errors.length) process.exit(1);
