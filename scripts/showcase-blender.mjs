#!/usr/bin/env node
/**
 * Renders the six Blender showcase films and encodes them for the Studio.
 *
 *   npm run showcase:blender                     # all six, full quality (B1-B5 about 15-80 min each, B6 about 3 h 40 min, on an M2 Max)
 *   npm run showcase:blender -- --only=b3_still  # one scene
 *   npm run showcase:blender -- --preview --frames=1,60,120   # quick half-size stills to check a look
 *
 * Each scene is a Python file in blender-showcase/ that builds itself from nothing (no .blend files,
 * no downloads), renders PNG frames to out/showcase/blender-frames/<id>/, and this script encodes
 * them to public/showcase/blender/<id>.mp4, which the Remotion compositions in src/showcase/blender/
 * play once and hold on the last frame, with an editable title on top.
 * Needs Blender 4.2+ (tested on 5.3) and ffmpeg.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { STUDIO_ROOT, resolveBin } from "./lib/active-deck.mjs";

export const SCENES = ["b1_light", "b2_restored", "b3_still", "b4_seed", "b5_gathered", "b6_creation"];

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");
const flag = (name) => process.argv.includes(`--${name}`);

function blenderBin() {
  const candidates = [process.env.BLENDER_BIN, resolveBin("blender"), "/opt/homebrew/bin/blender", "/Applications/Blender.app/Contents/MacOS/Blender"];
  return candidates.find((c) => c && c !== "blender" && fs.existsSync(c)) ?? null;
}

const blender = blenderBin();
if (!blender) {
  console.error("Blender was not found. Install it from blender.org (free), or set BLENDER_BIN to its path.");
  process.exit(1);
}
const ffmpeg = resolveBin("ffmpeg");
const only = arg("only")?.split(",").map((s) => s.trim()).filter(Boolean);
const preview = flag("preview");
const frames = arg("frames");
const unknown = (only ?? []).filter((id) => !SCENES.includes(id));
if (unknown.length) {
  console.error(`Unknown scene: ${unknown.join(", ")}. Scenes: ${SCENES.join(", ")}`);
  process.exit(1);
}

const framesRoot = path.join(STUDIO_ROOT, "out/showcase/blender-frames");
const filmsDir = path.join(STUDIO_ROOT, "public/showcase/blender");
fs.mkdirSync(filmsDir, { recursive: true });

for (const id of only ?? SCENES) {
  const outDir = path.join(framesRoot, preview ? `${id}-preview` : id);
  fs.mkdirSync(outDir, { recursive: true });
  const script = path.join(STUDIO_ROOT, "blender-showcase", `${id}.py`);
  const args = ["-b", "--factory-startup", "-P", script, "--", `--out=${outDir}`];
  if (preview) args.push("--preview");
  if (frames) args.push(`--frames=${frames}`);
  console.log(`\n▶ ${id}${preview ? " (preview)" : ""}`);
  const run = spawnSync(blender, args, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", maxBuffer: 1 << 28 });
  for (const line of (run.stdout ?? "").split("\n")) if (line.startsWith("SHOWCASE")) console.log("  " + line.slice(9));
  if (run.status !== 0) {
    console.error((run.stderr || run.stdout || "").split("\n").slice(-30).join("\n"));
    console.error(`✗ ${id}: Blender stopped with an error (see above).`);
    process.exit(1);
  }
  if (preview || frames) {
    console.log(`  stills in ${path.relative(STUDIO_ROOT, outDir)}`);
    continue;
  }
  const film = path.join(filmsDir, `${id}.mp4`);
  const enc = spawnSync(
    ffmpeg,
    ["-y", "-loglevel", "error", "-framerate", "30", "-i", path.join(outDir, "%04d.png"), "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", film],
    { stdio: "inherit" },
  );
  if (enc.status !== 0) {
    console.error(`✗ ${id}: ffmpeg could not encode the frames.`);
    process.exit(1);
  }
  // Record the film length so the Remotion composition knows when to hold the last frame.
  const lengthsFile = path.join(STUDIO_ROOT, "src/showcase/blender/films.json");
  const lengths = fs.existsSync(lengthsFile) ? JSON.parse(fs.readFileSync(lengthsFile, "utf8")) : {};
  lengths[id] = fs.readdirSync(outDir).filter((f) => /^\d{4}\.png$/.test(f)).length;
  fs.writeFileSync(lengthsFile, JSON.stringify(lengths, null, 2) + "\n");
  const mb = (fs.statSync(film).size / 1e6).toFixed(1);
  console.log(`  ✓ ${path.relative(STUDIO_ROOT, film)} (${mb} MB)`);
}
