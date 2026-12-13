#!/usr/bin/env node
/**
 * Build a critique packet for a fresh reviewer   (`npm run critique:packet [-- <pack folder>]`)
 *
 * Writes out/critique/<deck>/:
 *   REVIEW.md          what to judge and how (the rubric), and the answer format
 *   strips/NN-<id>.jpg five frames per slide: first frame, 1 s, 2 s, 3 s, held last frame
 *   journey.jpg        every held frame in order, to read the set as one story
 *   back-row.jpg       every held frame at one-eighth size: what the back row sees
 *   measurements.json  motion, flashes, cuts and sameness (qa:motion) plus text sizes (deck:fit)
 *   brief.md, plan.md  the design brief and the approved words, when they exist
 *
 * Then give a fresh agent REVIEW.md and the folder (see .claude/skills/frame-critic).
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import sharp from "sharp";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";
import { probeClip } from "./lib/verify.mjs";

const argv = process.argv.slice(2);
const folderArg = argv.find((a) => !a.startsWith("--"));
const fail = (m) => {
  console.error(`\n✗ ${m}\n`);
  process.exit(1);
};
const deck = getActiveDeckInfo();
const packRoot = path.join(STUDIO_ROOT, "out/sunday-pack");
const newest = () => {
  if (!fs.existsSync(packRoot)) return null;
  const dirs = fs.readdirSync(packRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(packRoot, d.name)).filter((d) => fs.readdirSync(d).some((f) => /\.(mp4|mov)$/i.test(f)));
  return dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] ?? null;
};
const folder = folderArg ? path.resolve(folderArg) : fs.existsSync(path.join(packRoot, deck.deckId)) ? path.join(packRoot, deck.deckId) : newest();
if (!folder || !fs.existsSync(folder)) fail("No exported pack found. Export first:  npm run export:sunday");
const clips = fs.readdirSync(folder).filter((f) => /\.(mp4|mov)$/i.test(f)).sort();
if (clips.length === 0) fail(`No clips in ${folder}`);

const out = path.join(STUDIO_ROOT, "out/critique", deck.deckId);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "strips"), { recursive: true });
const tmp = path.join(out, ".frames");
fs.mkdirSync(tmp, { recursive: true });
const ffmpeg = (() => {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    return null;
  }
})();
if (!ffmpeg) fail("ffmpeg is needed to take frames from the clips.");

const TILE_W = 640;
const label = (text, width) =>
  Buffer.from(`<svg width="${width}" height="34" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#111"/><text x="10" y="23" font-family="Helvetica, Arial" font-size="18" fill="#f2d48a">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></svg>`);

const grab = (clip, seconds, file) => {
  execFileSync(ffmpeg, ["-v", "error", "-y", ...(seconds === "last" ? ["-sseof", "-0.05"] : ["-ss", String(seconds)]), "-i", clip, "-frames:v", "1", "-vf", `scale=${TILE_W}:-2`, file], { stdio: "ignore" });
  return file;
};

const held = [];
for (const [i, file] of clips.entries()) {
  const clip = path.join(folder, file);
  const info = probeClip(clip);
  const duration = info?.duration ?? 10;
  const times = [0, Math.min(1, duration / 5), Math.min(2, (duration * 2) / 5), Math.min(3, (duration * 3) / 5), "last"];
  const frames = times.map((t, k) => grab(clip, t, path.join(tmp, `${i}-${k}.png`)));
  const metas = await Promise.all(frames.map((f) => sharp(f).metadata()));
  const h = metas[0].height;
  const titles = ["first frame", `${times[1]} s`, `${times[2]} s`, `${times[3]} s`, "held"];
  const composites = [];
  frames.forEach((f, k) => {
    composites.push({ input: f, left: k * (TILE_W + 8), top: 34 });
    composites.push({ input: label(`${file.replace(/\.(mp4|mov)$/i, "")} · ${titles[k]}`.slice(0, 60), TILE_W), left: k * (TILE_W + 8), top: 0 });
  });
  const strip = path.join(out, "strips", file.replace(/\.(mp4|mov)$/i, ".jpg"));
  await sharp({ create: { width: frames.length * (TILE_W + 8) - 8, height: h + 34, channels: 3, background: "#222" } }).composite(composites).jpeg({ quality: 82 }).toFile(strip);
  held.push({ file, img: frames[frames.length - 1], h });
}

// Journey: every held frame in order, three to a row.
const cols = 3;
const rowH = held[0].h + 34;
const rows = Math.ceil(held.length / cols);
const journeyComposites = [];
held.forEach((hf, i) => {
  const x = (i % cols) * (TILE_W + 8);
  const y = Math.floor(i / cols) * (rowH + 8);
  journeyComposites.push({ input: hf.img, left: x, top: y + 34 });
  journeyComposites.push({ input: label(`${String(i + 1).padStart(2, "0")} · ${hf.file.replace(/\.(mp4|mov)$/i, "")}`.slice(0, 60), TILE_W), left: x, top: y });
});
await sharp({ create: { width: cols * TILE_W + (cols - 1) * 8, height: rows * rowH + (rows - 1) * 8, channels: 3, background: "#222" } }).composite(journeyComposites).jpeg({ quality: 82 }).toFile(path.join(out, "journey.jpg"));

// Back row: every held frame at one-eighth of the screen's width, shown at that size (not enlarged).
const firstInfo = probeClip(path.join(folder, clips[0]));
const eighthW = Math.max(120, Math.round((firstInfo?.width ?? 1900) / 8));
const eighthTiles = await Promise.all(held.map((hf) => sharp(hf.img).resize(eighthW).toBuffer({ resolveWithObject: true })));
const eighthH = eighthTiles[0].info.height;
const brCols = 4;
const brRows = Math.ceil(eighthTiles.length / brCols);
await sharp({ create: { width: brCols * (eighthW + 12) - 12, height: brRows * (eighthH + 12) - 12, channels: 3, background: "#222" } })
  .composite(eighthTiles.map((t, i) => ({ input: t.data, left: (i % brCols) * (eighthW + 12), top: Math.floor(i / brCols) * (eighthH + 12) })))
  .png()
  .toFile(path.join(out, "back-row.png"));
fs.rmSync(tmp, { recursive: true, force: true });

// Measurements: the motion check and the size check, so the reviewer judges taste, not geometry.
const motion = spawnSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/qa-motion.mjs"), folder, "--json"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
let motionJson = null;
try {
  motionJson = JSON.parse(motion.stdout);
} catch {
  motionJson = { error: "qa:motion did not return JSON", stderr: (motion.stderr ?? "").slice(0, 500) };
}
const fitPath = path.join(STUDIO_ROOT, "out/qa", deck.deckId, "fit-report.json");
const fitJson = fs.existsSync(fitPath) ? JSON.parse(fs.readFileSync(fitPath, "utf8")) : null;
fs.writeFileSync(path.join(out, "measurements.json"), JSON.stringify({ deck: deck.deckId, pack: path.relative(STUDIO_ROOT, folder), motion: motionJson, fit: fitJson }, null, 2));

for (const [from, to] of [[`manuscripts/${deck.deckId}.design.md`, "brief.md"], [`manuscripts/${deck.deckId}.plan.md`, "plan.md"]]) {
  if (fs.existsSync(path.join(STUDIO_ROOT, from))) fs.copyFileSync(path.join(STUDIO_ROOT, from), path.join(out, to));
}

const table = (motionJson?.clips ?? [])
  .map((c, i) => `| ${String(i + 1).padStart(2, "0")} | ${c.file} | ${c.settles?.toFixed?.(2) ?? "—"} s | ${c.atRest?.toFixed?.(2) ?? "—"} s | ${c.peak?.toFixed?.(1) ?? "—"} | ${c.flashes ?? "—"} | ${(c.warnings ?? []).join("; ") || "—"} |`)
  .join("\n");
const review = `# Critique: ${deck.deckId}

You are a fresh reviewer. You did not design this set, and nothing you have seen should make you kind to it. Your job is to find what would make it better before Sunday.

**In this folder:**
- \`brief.md\`: what the designer meant to do (governing image, the journey, one block per slide). It may be missing.
- \`plan.md\`: the approved words.
- \`journey.jpg\`: every slide's held picture in order. Read it first, as the congregation will.
- \`back-row.png\`: the same held pictures at one-eighth of the screen's width, shown at that size. Use it for back-row legibility (do not zoom in).
- \`strips/\`: five frames per slide (first frame, 1 s, 2 s, 3 s, held) to judge motion and entrances.
- \`measurements.json\`: measured motion, flashes, cuts, sameness and text sizes. Text is measured; strokes and shapes are not.

How to read the motion numbers: **settles** is when the entrance has calmed enough to read; **at rest** is when every beat is over (after it, no region of the picture changes much within any half second; gentle ambient drift is allowed). A strip frame that still shows movement after the "at rest" time is worth reporting.

**Trust the measurements for geometry** (sizes, overlaps, timing, flashes). Use your eyes for taste and meaning. Vision models are unreliable at judging whether shapes touch or overlap, so if something looks wrong, say what you see and where, and let the designer measure it.

## Measured

| # | clip | settles | at rest | peak | flashes/s | notes |
|---|---|---|---|---|---|---|
${table}

${(motionJson?.pack ?? []).map((n) => `- ${n}`).join("\n")}

## The rubric

Answer each item **PASS or FAIL for every slide**, and name the strip frame you are looking at (for example \`strips/07-….jpg, held\`). Do not give scores out of ten.

1. **One idea:** the point can be stated after a 5-second glance, and one focal element wins at thumbnail size.
2. **Hierarchy:** three levels of text at most; the key phrase is the largest or the strongest contrast; the reading order is the intended order.
3. **Back-row legibility:** the main line still reads in \`back-row.png\`; no thin weights on bright grounds; nothing busy behind the letters; key shapes (not only words) are still visible at that size.
4. **The picture means something:** the visual idea says something about *this* slide's words. If it would fit any sermon, it fails.
5. **The journey:** the governing image visibly develops from slide to slide: it builds, turns and pays off. Consecutive slides continue or contrast on purpose.
6. **Composition:** shared alignments, deliberate empty space, no near-misses (things almost aligned or almost touching), the wings used well.
7. **Typography craft:** typographic quotes and dashes, no one-word last lines, line breaks that keep clauses and highlighted phrases together, word spacing that reads evenly, consistent scripture references, emphasis used sparingly.
8. **Colour and mood:** the palette holds; the accent marks what matters; the tone fits the moment (lament, proclamation, invitation).
9. **Purposeful motion:** reveals follow the reading order; one focal move at a time; nothing moves just to move; the entrance is finished by about 3 s.
10. **A finished held frame:** the last frame works as a still, with nothing caught mid-move.
11. **Comfort:** no flashing, no long large-area zoom or parallax, no jarring jump from the slide before (see the measurements).
12. **Not generic:** no stock slide habits (centred title on a gradient, lens flare, drop-shadowed text, floating bokeh for its own sake, stock "worship" imagery).

## Your answer

1. **The set in two sentences:** what story the pictures tell, and whether it is the sermon's story.
2. **Findings, ranked:**
   - **P0**: must fix before Sunday (unreadable, wrong words, flashing, broken).
   - **P1**: clearly weakens the set.
   - **P2**: worth improving.
   - **P3**: polish.

   For each: the slide, the frame, what you see, and a concrete change in plain words. Use words such as *bolder, quieter, simplify, distill, enlarge, align, slow down, hold still, carry over, contrast*.
3. **Where the set could be braver:** one or two places.
4. **Keep:** the three strongest moments, so they are not lost in revisions.

Limit the review to what can be fixed. The designer will do at most two rounds of changes.
`;
fs.writeFileSync(path.join(out, "REVIEW.md"), review);
console.log(`\nCritique packet: ${path.relative(STUDIO_ROOT, out)}`);
console.log(`  REVIEW.md · journey.jpg · back-row.png · ${clips.length} strips · measurements.json${fs.existsSync(path.join(out, "brief.md")) ? " · brief.md" : " · (no design brief found)"}`);
console.log(`\nNext: give a fresh agent REVIEW.md and this folder (see .claude/skills/frame-critic).\n`);
