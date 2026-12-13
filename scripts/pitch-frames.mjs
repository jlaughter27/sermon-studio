#!/usr/bin/env node
/**
 * Pitch frames: show the pastor competing versions of one slide as pictures.
 *
 *   npm run scene:new -- --slide=SP2-09 --variants=A,B,C      start the versions (SP2-09@A.tsx …)
 *   npm run pitch:frames -- --slide=SP2-09                     render them side by side
 *   npm run pitch:choose -- --slide=SP2-09 --variant=B         keep B as the slide's scene
 *
 * frames → out/pitch/<deck>/<scene>.jpg: a middle frame and the held frame of every version.
 * choose → copies SP2-09@B.tsx over SP2-09.tsx (renaming the component) and moves the versions
 *          to src/bespoke/<deck>/pitch/, where they are kept for reference but not registered.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";
import { studioChromiumOptions } from "./lib/runtime.mjs";

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => rest.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const fail = (m) => {
  console.error(`\n✗ ${m}\n`);
  process.exit(1);
};
const deck = getActiveDeckInfo();
const sceneId = flag("slide");
if (!sceneId) fail("Say which slide:  --slide=SP2-09");
const slide = deck.slides.find((s) => s.bespokeSceneId === sceneId || s.id === sceneId || s.id.startsWith(`${sceneId}-`));
if (!slide) fail(`No slide "${sceneId}" in the active deck (${deck.deckId}).`);
const scene = String(slide.bespokeSceneId ?? sceneId);
const folder = path.join(STUDIO_ROOT, "src/bespoke", deck.deckId);
const variantFiles = fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.startsWith(`${scene}@`) && f.endsWith(".tsx")).sort() : [];
const rel = (p) => path.relative(STUDIO_ROOT, p);

if (command === "choose") {
  const v = (flag("variant") ?? "").toUpperCase();
  const from = path.join(folder, `${scene}@${v}.tsx`);
  if (!fs.existsSync(from)) fail(`No version ${v} for ${scene}. Versions: ${variantFiles.map((f) => f.slice(scene.length + 1, -4)).join(", ") || "none"}`);
  const to = path.join(folder, `${scene}.tsx`);
  const pitchDir = path.join(folder, "pitch");
  fs.mkdirSync(pitchDir, { recursive: true });
  if (fs.existsSync(to)) fs.renameSync(to, path.join(pitchDir, `${scene}.before-pitch.tsx.txt`));
  const component = (id) => `Scene_${id.replace(/[^A-Za-z0-9]+/g, "_")}`;
  fs.writeFileSync(to, fs.readFileSync(from, "utf8").split(component(`${scene}@${v}`)).join(component(scene)));
  // Versions are kept as .txt so the bundler and the type check ignore them.
  for (const f of variantFiles) fs.renameSync(path.join(folder, f), path.join(pitchDir, `${f}.txt`));
  // Refresh the scene list (index.ts) so the versions are no longer registered.
  spawnSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/new-scene.mjs"), `--slide=${scene}`], { stdio: "ignore" });
  console.log(`✓ ${rel(to)} is now version ${v}. The other versions are kept in ${rel(pitchDir)}/ (not registered).`);
  console.log("Next:  npm run deck:fit");
  process.exit(0);
}

if (command !== "frames") fail("Commands: npm run pitch:frames -- --slide=<id>   |   npm run pitch:choose -- --slide=<id> --variant=<letter>");
if (variantFiles.length === 0) fail(`No versions for ${scene} yet. Start them:  npm run scene:new -- --slide=${scene} --variants=A,B,C`);

const { bundle } = await import("@remotion/bundler");
const { getCompositions, openBrowser, renderStill } = await import("@remotion/renderer");
const { createBrowserLogFilter } = await import("./lib/browser-log.mjs");
const outDir = path.join(STUDIO_ROOT, "out/pitch", deck.deckId);
fs.mkdirSync(outDir, { recursive: true });
console.log("Bundling…");
const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });
const log = createBrowserLogFilter();
const tiles = [];
try {
  const comps = await getCompositions(serveUrl, { puppeteerInstance: browser, inputProps: {}, onBrowserLog: log.onBrowserLog });
  const comp = comps.find((c) => c.id === slide.id);
  if (!comp) fail(`${slide.id} is not registered as a composition.`);
  for (const f of variantFiles) {
    const variant = f.slice(0, -4);
    const props = { ...(comp.props ?? comp.defaultProps ?? {}), bespokeSceneId: variant };
    for (const [label, frame] of [["middle", Math.round(comp.durationInFrames * 0.15)], ["held", comp.durationInFrames - 1]]) {
      const file = path.join(outDir, `${variant.replace("@", "-")}-${label}.png`);
      try {
        await renderStill({ composition: { ...comp, props, defaultProps: props }, serveUrl, puppeteerInstance: browser, onBrowserLog: log.onBrowserLog, frame, output: file, imageFormat: "png" });
        tiles.push({ variant, label, file });
      } catch (err) {
        console.log(`✗ ${variant} (${label}): ${String(err?.message ?? err).split("\n")[0]}`);
      }
    }
  }
} finally {
  await browser.close({ silent: true });
  log.report();
}
if (tiles.length === 0) fail("Nothing rendered.");

// One sheet: a row per version, middle frame then held frame.
const W = 900;
const first = await sharp(tiles[0].file).metadata();
const H = Math.round((first.height / first.width) * W);
const labelSvg = (text) => Buffer.from(`<svg width="${W}" height="40" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#111"/><text x="12" y="27" font-family="Helvetica, Arial" font-size="22" fill="#f2d48a">${text}</text></svg>`);
const versions = [...new Set(tiles.map((t) => t.variant))];
const composites = [];
for (const [r, variant] of versions.entries()) {
  for (const [c, label] of ["middle", "held"].entries()) {
    const tile = tiles.find((t) => t.variant === variant && t.label === label);
    if (!tile) continue;
    const top = r * (H + 48);
    composites.push({ input: await sharp(tile.file).resize(W, H).toBuffer(), left: c * (W + 8), top: top + 40 });
    composites.push({ input: labelSvg(`Version ${variant.split("@")[1]} · ${label}`), left: c * (W + 8), top });
  }
}
const sheet = path.join(outDir, `${scene}.jpg`);
await sharp({ create: { width: 2 * W + 8, height: versions.length * (H + 48) - 8, channels: 3, background: "#222" } }).composite(composites).jpeg({ quality: 85 }).toFile(sheet);
console.log(`\n✓ ${rel(sheet)}  (${versions.length} versions)\nShow it to the pastor with your recommendation, then  npm run pitch:choose -- --slide=${scene} --variant=<letter>\n`);
