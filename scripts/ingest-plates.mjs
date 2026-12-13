import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { STUDIO_ROOT, findFfmpeg, loadChurchConfig } from "./lib/runtime.mjs";

/**
 * Smart Plate Ingest & Pre-Flight Analyzer (`npm run ingest:plates`):
 * - Reads active screen geometry from church.config.json (works for 1900x700, 16:9, 3840x1080, etc.)
 * - Stills (.jpg/.png/.webp) → scaled/cropped with +15% overscan for smooth 2.5D Ken Burns drift
 * - Videos (.mp4/.mov/.webm) → scaled/cropped to exact canvas and seamlessly looped to 30s @ fps
 * - Samples center-zone luminance via FFmpeg and writes public/plates/plates.manifest.json
 *   recommending plateScrim ("dark" vs "light") so text never clashes with bright art.
 */
const config = loadChurchConfig();
const { width, height, fps, safeHorizontalPct, safeVerticalPct } = config.screen;
const driftW = Math.round((width * 1.16) / 2) * 2;
const driftH = Math.round((height * 1.16) / 2) * 2;

const INBOX = path.join(STUDIO_ROOT, "public/plates/inbox");
const OUT = path.join(STUDIO_ROOT, "public/plates");
const MANIFEST_PATH = path.join(OUT, "plates.manifest.json");
fs.mkdirSync(INBOX, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const ffmpeg = findFfmpeg();

function analyzeCenterLuma(filePath) {
  const cropW = Math.round(width * (1 - safeHorizontalPct * 2));
  const cropH = Math.round(height * (1 - safeVerticalPct * 2));
  const res = spawnSync(
    ffmpeg,
    [
      "-i", filePath,
      "-vf", `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},crop=${cropW}:${cropH},signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-`,
      "-frames:v", "1",
      "-f", "null", "-",
    ],
    { encoding: "utf8" }
  );
  const combined = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
  const m = combined.match(/YAVG=([\d.]+)/);
  return m ? Number((Number(m[1]) / 255).toFixed(3)) : null;
}

const manifest = fs.existsSync(MANIFEST_PATH)
  ? JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"))
  : { screen: `${width}x${height}`, updatedAt: "", plates: {} };

const files = fs.readdirSync(INBOX).filter((f) => !f.startsWith("."));
if (files.length === 0) {
  console.log(`No files in ${INBOX}.`);
  console.log("Drop Nano Banana / Antigravity stills (.jpg/.png) or Google Flow Veo clips (.mp4) there and run: npm run ingest:plates");
  process.exit(0);
}

console.log(`Ingesting ${files.length} plate(s) for ${config.churchName} (${width}×${height} @ ${fps}fps)...`);

for (const file of files) {
  const src = path.join(INBOX, file);
  const ext = path.extname(file).toLowerCase();
  const base = path.basename(file, ext).replace(/[^a-zA-Z0-9_-]+/g, "-").toLowerCase();

  if ([".jpg", ".jpeg", ".png", ".webp"].includes(ext)) {
    const dest = path.join(OUT, `${base}.jpg`);
    execFileSync(
      ffmpeg,
      [
        "-y", "-i", src,
        "-vf", `scale=${driftW}:${driftH}:force_original_aspect_ratio=increase,crop=${driftW}:${driftH}`,
        "-q:v", "2",
        dest,
      ],
      { stdio: "ignore" }
    );
    const luma = analyzeCenterLuma(dest);
    const recommendedScrim = luma == null ? "dark" : luma > 0.56 ? "light" : "dark";
    const recommendedLighting = luma == null ? "candlelight" : luma > 0.65 ? "dawn-rays" : "candlelight";
    manifest.plates[`plates/${base}.jpg`] = {
      kind: "still",
      dimensions: `${driftW}x${driftH}`,
      centerLuma: luma,
      recommendedScrim,
      recommendedLighting,
      ingestedAt: new Date().toISOString(),
    };
    console.log(
      `  ✓ Still plate → public/plates/${base}.jpg (${driftW}×${driftH}, centerLuma=${luma ?? "n/a"}, recommendedScrim=${recommendedScrim})`
    );
  } else if ([".mp4", ".mov", ".webm"].includes(ext)) {
    const dest = path.join(OUT, `${base}-loop30s.mp4`);
    execFileSync(
      ffmpeg,
      [
        "-y", "-stream_loop", "4", "-i", src,
        "-vf", `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps}`,
        "-t", "30", "-an",
        "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
        dest,
      ],
      { stdio: "ignore" }
    );
    const luma = analyzeCenterLuma(dest);
    const recommendedScrim = luma == null ? "dark" : luma > 0.56 ? "light" : "dark";
    manifest.plates[`plates/${base}-loop30s.mp4`] = {
      kind: "video-loop-30s",
      dimensions: `${width}x${height}`,
      centerLuma: luma,
      recommendedScrim,
      ingestedAt: new Date().toISOString(),
    };
    console.log(
      `  ✓ Video plate → public/plates/${base}-loop30s.mp4 (${width}×${height} 30s, centerLuma=${luma ?? "n/a"}, recommendedScrim=${recommendedScrim})`
    );
  }
}

manifest.screen = `${width}x${height}`;
manifest.updatedAt = new Date().toISOString();
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
console.log(`\nManifest updated → public/plates/plates.manifest.json`);
