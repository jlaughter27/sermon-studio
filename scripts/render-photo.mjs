import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia, renderStill } from "@remotion/renderer";
import { STUDIO_ROOT, detectConcurrency } from "./lib/runtime.mjs";

const ROOT = STUDIO_ROOT;
const ENTRY = path.join(ROOT, "src/index.ts");
const OUT_DIR = path.join(ROOT, "out/photo-plates");
fs.mkdirSync(OUT_DIR, { recursive: true });
const concurrency = detectConcurrency(12);

console.log("Bundling sermon-studio for Photorealistic 2.5D Plates...");
const serveUrl = await bundle({
  entryPoint: ENTRY,
  webpackOverride: (cfg) => cfg,
});

const comps = (await getCompositions(serveUrl)).filter((c) => c.id.startsWith("P0"));
for (const comp of comps) {
  const s0 = Date.now();
  const pngPath = path.join(OUT_DIR, `${comp.id}.png`);
  const mp4Path = path.join(OUT_DIR, `${comp.id}.mp4`);
  await renderStill({ composition: comp, serveUrl, frame: 225, output: pngPath, imageFormat: "png" });
  await renderMedia({
    composition: comp,
    serveUrl,
    codec: "h264",
    crf: 18,
    concurrency,
    outputLocation: mp4Path,
    imageFormat: "jpeg",
    pixelFormat: "yuv420p",
  });
  const mb = (fs.statSync(mp4Path).size / (1024 * 1024)).toFixed(1);
  console.log(`  ✓ ${comp.id}.mp4 (${mb} MB, ${((Date.now() - s0) / 1000).toFixed(1)}s)`);
}
