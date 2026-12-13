#!/usr/bin/env node
/**
 * The Blender forge: seamless background loops rendered from code   (see forge/README.md)
 *
 *   npm run forge:list
 *   npm run forge:preview -- window_shafts            four frames + a centre-brightness check (a minute or two)
 *   npm run forge:render -- window_shafts [--frames=900] [--engine=eevee|cycles] [--samples=64] [--alpha] [--overlay]
 *
 * render: PNG frames (resumable) → loop check (frame N+1 must equal frame 1) → MP4 (H.264, light dither
 * against banding) or, with --alpha, ProRes 4444 → out/forge/<effect>/. Copy the result into
 * public/plates/ when you choose to use it. --overlay skips the dark-centre check (for screen-blend
 * overlays such as embers on black).
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FORGE = path.join(ROOT, "forge/blender");
const [command, effect, ...rest] = process.argv.slice(2);
const flag = (name) => rest.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = (name) => rest.includes(`--${name}`);
const fail = (m) => {
  console.error(`\n✗ ${m}\n`);
  process.exit(1);
};
const NEW_EFFECTS = ["window_shafts", "embers_loop", "water_caustics"];
const CENTRE_LIMIT = 25; // mean 0–255 brightness allowed in the centre third of a text plate

const blender = () => {
  for (const c of [process.env.BLENDER_BIN, "/opt/homebrew/bin/blender", "/Applications/Blender.app/Contents/MacOS/Blender"].filter(Boolean)) if (fs.existsSync(c)) return c;
  fail("Blender is not installed. It is free and open source: https://www.blender.org/download/ (ask the person first).");
};
/** The first sentence of the effect's docstring. */
const describe = (file) => {
  const doc = fs.readFileSync(path.join(FORGE, file), "utf8").match(/"""([\s\S]*?)"""/)?.[1] ?? "";
  const text = doc.split(/\n\s*\n/)[0].replace(/\s+/g, " ").trim();
  return text.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? text;
};

if (command === "list" || !command) {
  console.log("\nForge loop effects (new, shared base, EEVEE by default):");
  for (const e of NEW_EFFECTS) console.log(`  ${e.padEnd(20)} ${describe(`${e}.py`)}`);
  const older = fs.readdirSync(FORGE).filter((f) => f.endsWith(".py") && !["forge_lib.py", "verify_metal.py"].includes(f) && !NEW_EFFECTS.includes(f.replace(/\.py$/, "")));
  console.log("\nOlder Cycles plate scripts (run directly; see forge/README.md):");
  for (const f of older) console.log(`  ${f}`);
  console.log("");
  process.exit(0);
}
if (!NEW_EFFECTS.includes(effect)) fail(`Unknown effect "${effect}". Run  npm run forge:list`);

const outDir = path.join(ROOT, "out/forge", effect);
const runBlender = (frameDir, extra) => {
  const args = ["-b", "--factory-startup", "--python", path.join(FORGE, `${effect}.py`), "--", "--out", frameDir, ...extra];
  const res = spawnSync(blender(), args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (res.status !== 0 || !/FORGE_DONE/.test(res.stdout)) {
    const tail = `${res.stdout ?? ""}${res.stderr ?? ""}`.split("\n").filter((l) => /Error|Traceback|error/i.test(l)).slice(-6).join("\n");
    fail(`Blender did not finish ${effect}.\n${tail}`);
  }
};
const common = () => [
  "--frames", String(Number(flag("frames")) || 900),
  ...(flag("engine") ? ["--engine", flag("engine")] : []),
  ...(flag("samples") ? ["--samples", flag("samples")] : []),
  ...(has("alpha") ? ["--alpha"] : []),
];
const centreBrightness = async (png) => {
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
  const x0 = Math.floor(info.width / 3);
  const x1 = Math.floor((info.width * 2) / 3);
  let sum = 0;
  let n = 0;
  for (let y = 0; y < info.height; y++) for (let x = x0; x < x1; x++, n++) sum += data[y * info.width + x];
  return sum / n;
};
const diff = async (a, b) => {
  const [A, B] = await Promise.all([a, b].map((p) => sharp(p).greyscale().resize(380).raw().toBuffer()));
  let s = 0;
  for (let i = 0; i < A.length; i++) s += Math.abs(A[i] - B[i]);
  return s / A.length;
};

if (command === "preview") {
  const frames = Number(flag("frames")) || 900;
  const picks = [1, Math.round(frames * 0.25) + 1, Math.round(frames * 0.5) + 1, Math.round(frames * 0.75) + 1];
  const dir = path.join(outDir, "preview");
  fs.rmSync(dir, { recursive: true, force: true });
  const t0 = Date.now();
  runBlender(dir, [...common(), "--only", picks.join(",")]);
  const files = picks.map((f) => path.join(dir, `${String(f).padStart(4, "0")}.png`));
  const meta = await sharp(files[0]).metadata();
  const w = 760;
  const h = Math.round((meta.height / meta.width) * w);
  const sheet = path.join(outDir, `${effect}-preview.jpg`);
  await sharp({ create: { width: w * 2 + 8, height: h * 2 + 8, channels: 3, background: "#333" } })
    .composite(await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).resize(w, h).toBuffer(), left: (i % 2) * (w + 8), top: Math.floor(i / 2) * (h + 8) }))))
    .jpeg({ quality: 85 })
    .toFile(sheet);
  const centre = Math.max(...(await Promise.all(files.map(centreBrightness))));
  console.log(`\n✓ ${path.relative(ROOT, sheet)}  (${((Date.now() - t0) / 1000).toFixed(0)} s for 4 frames)`);
  console.log(`  centre third brightness: ${centre.toFixed(1)} / 255 ${has("overlay") ? "(overlay: not checked)" : centre > CENTRE_LIMIT ? `✗ too bright behind text (limit ${CENTRE_LIMIT})` : "✓ dark enough for text"}\n`);
  process.exit(0);
}

if (command === "render") {
  const frames = Number(flag("frames")) || 900;
  const frameDir = path.join(outDir, `frames-${frames}`);
  const t0 = Date.now();
  console.log(`Rendering ${frames} frames of ${effect} (resumable; run again to continue after a stop)…`);
  runBlender(frameDir, common());
  // Loop proof: render frame N+1 separately; it must equal frame 1.
  const seamDir = path.join(outDir, `seam-${frames}`);
  runBlender(seamDir, [...common(), "--only", String(frames + 1)]);
  const seam = await diff(path.join(frameDir, "0001.png"), path.join(seamDir, `${String(frames + 1).padStart(4, "0")}.png`));
  const centre = await centreBrightness(path.join(frameDir, `${String(Math.round(frames / 2)).padStart(4, "0")}.png`));
  const alpha = has("alpha");
  const video = path.join(outDir, `${effect}-${Math.round(frames / 30)}s.${alpha ? "mov" : "mp4"}`);
  const enc = alpha
    ? ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le"]
    : ["-c:v", "libx264", "-crf", "15", "-preset", "slow", "-tune", "grain", "-vf", "noise=alls=2:allf=t,format=yuv420p", "-movflags", "+faststart"];
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "30", "-i", path.join(frameDir, "%04d.png"), ...enc, video], { stdio: "inherit" });
  console.log(`\n✓ ${path.relative(ROOT, video)}  (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
  console.log(`  loop seam (frame ${frames + 1} vs frame 1): ${seam.toFixed(2)} ${seam < 1 ? "✓ seamless" : "✗ the loop will jump"}`);
  console.log(`  centre third brightness: ${centre.toFixed(1)} / 255 ${has("overlay") ? "(overlay: not checked)" : centre > CENTRE_LIMIT ? `✗ too bright behind text (limit ${CENTRE_LIMIT})` : "✓ dark enough for text"}`);
  console.log(`  To use it: copy it into public/plates/ and play it behind a scene (OffthreadVideo; overlays with mixBlendMode "screen").\n`);
  process.exit(seam < 1 ? 0 : 1);
}

fail("Commands: forge:list | forge:preview -- <effect> | forge:render -- <effect>");
