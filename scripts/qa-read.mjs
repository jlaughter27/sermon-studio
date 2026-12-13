#!/usr/bin/env node
/**
 * Read-back check: reads the words off each clip's held frame, the way a camera would, and
 * compares them with the approved words for that slide.
 *
 *   npm run qa:read                       # newest pack for the selected deck
 *   npm run qa:read -- <pack folder>
 *
 * deck:fit measures text in the page; this looks at the finished picture. It catches words that
 * are covered by a shape, clipped by a mask, lost in a busy texture or too faint to read.
 * Uses macOS's built-in text recognition (Vision): nothing is downloaded. On other systems it
 * says so and stops. Ornate display or script faces can read poorly even when people read them
 * easily, so treat a low score as "look at this slide", not as an error. Number-only words (verse
 * numbers, labels) are not scored.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { STUDIO_ROOT, getActiveDeckInfo, parseDeckAst, resolveDeckFileArg } from "./lib/active-deck.mjs";
import { findFfmpeg } from "./lib/runtime.mjs";
import { macTool, macToolsAvailable } from "./lib/mac-tools.mjs";
import { wordTokens, wordsOnSlide } from "./lib/scenes.mjs";

const argv = process.argv.slice(2);
const folderArg = argv.find((a) => !a.startsWith("--"));
const deckFlag = argv.find((a) => a.startsWith("--deck="))?.slice(7);
const LOOK_BELOW = 0.9; // share of approved words read back below which a slide is worth a look

if (!macToolsAvailable()) {
  console.log("\nRead-back check skipped: it uses macOS's built-in text recognition.\n");
  process.exit(0);
}
const deck = deckFlag ? parseDeckAst(resolveDeckFileArg(path.join("src/decks", `${deckFlag}.deck.ts`)) ?? resolveDeckFileArg(deckFlag)) : getActiveDeckInfo();
const packRoot = path.join(STUDIO_ROOT, "out/sunday-pack");
const folder = folderArg ? path.resolve(folderArg) : path.join(packRoot, deck.deckId);
if (!fs.existsSync(folder)) {
  console.error(`\n✗ No exported pack at ${path.relative(STUDIO_ROOT, folder)}. Run  npm run export:sunday  first, or name the folder.\n`);
  process.exit(1);
}
const clips = fs.readdirSync(folder).filter((f) => /\.(mp4|mov)$/i.test(f)).sort();
const framesDir = path.join(STUDIO_ROOT, "out/qa-read", deck.deckId);
fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

const slides = deck.slides ?? [];
const slideFor = (file) => slides.filter((s) => s?.id && (file.includes(`-${s.id}-`) || file.includes(`-${s.id}.`))).sort((a, b) => b.id.length - a.id.length)[0];
const jobs = [];
for (const file of clips) {
  const slide = slideFor(file);
  if (!slide) continue;
  // Number-only words (verse numbers, small labels) are left out: they are often tiny on purpose.
  const expected = wordTokens(wordsOnSlide(slide).map((p) => p.text).join(" ")).filter((t) => !/^\d+$/.test(t));
  if (!expected.length) continue;
  const frame = path.join(framesDir, file.replace(/\.(mp4|mov)$/i, ".png"));
  execFileSync(findFfmpeg(), ["-v", "error", "-y", "-sseof", "-0.05", "-i", path.join(folder, file), "-frames:v", "1", frame], { stdio: "ignore" });
  jobs.push({ file, slide, expected, frame });
}
if (!jobs.length) {
  console.error(`\n✗ None of the clips in ${path.relative(STUDIO_ROOT, folder)} match a slide in ${deck.deckId}. Name the deck:  --deck=<id>\n`);
  process.exit(1);
}

console.log(`\nRead-back check — ${path.relative(STUDIO_ROOT, folder)} (${jobs.length} slides with words)\n`);
const out = execFileSync(macTool("vision-ocr"), jobs.map((j) => j.frame), { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const readText = new Map(out.split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.file, r.text]));

const results = [];
for (const job of jobs) {
  const seen = new Map();
  for (const t of wordTokens(readText.get(job.frame) ?? "")) seen.set(t, (seen.get(t) ?? 0) + 1);
  const missing = [];
  for (const t of job.expected) {
    const n = seen.get(t) ?? 0;
    if (n > 0) seen.set(t, n - 1);
    else missing.push(t);
  }
  const share = 1 - missing.length / job.expected.length;
  results.push({ ...job, share, missing });
  const mark = share >= LOOK_BELOW ? "✓" : "⚠";
  console.log(`  ${mark} ${job.file.slice(0, 44).padEnd(46)}${`${Math.round(share * 100)}%`.padStart(4)} of ${String(job.expected.length).padStart(3)} words read${missing.length && share < LOOK_BELOW ? `   not read: ${missing.slice(0, 8).join(" ")}${missing.length > 8 ? " …" : ""}` : ""}`);
}
const low = results.filter((r) => r.share < LOOK_BELOW);
console.log(
  low.length
    ? `\n⚠ ${low.length} slide(s) worth a look. Open the held frames in ${path.relative(STUDIO_ROOT, framesDir)}/: is a word covered, clipped, too faint or lost in texture? Ornate faces can read poorly even when people read them easily.\n`
    : `\n✓ The words on every slide read back from the finished picture.\n`
);
