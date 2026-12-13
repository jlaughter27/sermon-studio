import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { STUDIO_ROOT, detectConcurrency } from "./lib/runtime.mjs";

/**
 * Sermon Studio V5.1 — Zero-Jump Cinemagraph Loop Generator (`npm run loop:from-media`)
 *
 * Turns ANY `.mp4` video (auto-extracts exact last frame via ffmpeg) OR `.png`/`.jpg` graphic
 * into a 100% mathematically seamless 30s/60s ambient loop for ProPresenter LED walls.
 *
 * Usage:
 *   npm run loop:from-media -- --input path/to/intro.mp4 --preset=christmas --seconds=30 --size=1536x512
 *   npm run loop:from-media -- --input slide.png --preset=worship --seconds=60 --size=1920x1080 --stills-only
 */
const args = process.argv.slice(2);
const getArg = (name, fallback = "") => {
  const prefix = `--${name}=`;
  const hit = args.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  const idx = args.indexOf(`--${name}`);
  if (idx >= 0 && args[idx + 1] && !args[idx + 1].startsWith("--")) return args[idx + 1];
  return fallback;
};

const inputArg = getArg("input");
if (!inputArg) {
  console.error(
    "Usage: npm run loop:from-media -- --input <file.mp4|file.png> [--preset=christmas|worship|stage|cafe|kids|hearth] [--seconds=30] [--size=1920x1080] [--intensity=lively|subtle] [--dark=true|false] [--stills-only]"
  );
  process.exit(1);
}

const inputPath = path.resolve(inputArg);
if (!fs.existsSync(inputPath)) {
  console.error(`Input file not found: ${inputPath}`);
  process.exit(1);
}

const preset = getArg("preset", "christmas");
const seconds = Math.max(5, Number(getArg("seconds", "30")) || 30);
const intensity = getArg("intensity", "lively");
const darkBg = getArg("dark", "true") !== "false";
const stillsOnly = args.includes("--stills-only");
const sizeArg = getArg("size", "1920x1080");
const [width, height] = sizeArg.split("x").map((v) => Math.max(64, Number(v) || 1920));

const slug = path
  .basename(inputPath, path.extname(inputPath))
  .replace(/[^a-zA-Z0-9_-]+/g, "-")
  .replace(/^-+|-+$/g, "");

const stageDir = path.join(STUDIO_ROOT, "public/local/loops");
const outDir = path.join(STUDIO_ROOT, "out/loops");
fs.mkdirSync(stageDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const stagedName = `${slug}-base.png`;
const stagedAbs = path.join(stageDir, stagedName);
const ext = path.extname(inputPath).toLowerCase();

if ([".mp4", ".mov", ".m4v", ".webm"].includes(ext)) {
  console.log(`Extracting exact last frame from ${path.basename(inputPath)}...`);
  execFileSync("ffmpeg", ["-y", "-v", "error", "-sseof", "-0.15", "-i", inputPath, "-update", "1", "-frames:v", "1", stagedAbs], {
    stdio: "inherit",
  });
} else {
  fs.copyFileSync(inputPath, stagedAbs);
}

const fps = 30;
const durationInFrames = Math.round(seconds * fps);
const concurrency = detectConcurrency(12);

console.log(`Bundling Cinemagraph Loop (${width}×${height}, ${seconds}s, preset=${preset}, intensity=${intensity})...`);
const serveUrl = await bundle({
  entryPoint: path.join(STUDIO_ROOT, "src/index.ts"),
  webpackOverride: (cfg) => cfg,
});

const inputProps = {
  mediaSrc: `local/loops/${stagedName}`,
  preset,
  intensity,
  darkBg,
};

const baseComp = await selectComposition({
  serveUrl,
  id: "V51-Cinemagraph-Loop",
  inputProps,
});

const comp = {
  ...baseComp,
  width,
  height,
  fps,
  durationInFrames,
};

const qaPath = path.join(outDir, `${slug}-${preset}-QA.png`);
await renderStill({
  composition: comp,
  serveUrl,
  frame: Math.floor(durationInFrames * 0.45),
  output: qaPath,
  imageFormat: "png",
  inputProps,
});
console.log(`✓ QA preview still → ${qaPath}`);

if (!stillsOnly) {
  const outMp4 = path.join(outDir, `${slug}-LOOP-${seconds}s-${width}x${height}.mp4`);
  const t0 = Date.now();
  await renderMedia({
    composition: comp,
    serveUrl,
    codec: "h264",
    crf: 18,
    pixelFormat: "yuv420p",
    concurrency,
    outputLocation: outMp4,
    inputProps,
  });
  const mb = (fs.statSync(outMp4).size / 1024 / 1024).toFixed(1);
  console.log(`✓ Rendered ${outMp4} (${mb} MB, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
