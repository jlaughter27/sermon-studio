import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia } from "@remotion/renderer";

const ROOT = path.resolve(import.meta.dirname, "..");
const ENTRY = path.join(ROOT, "src/index.ts");
const OUT_DIR = path.join(ROOT, "out/samples");
fs.mkdirSync(OUT_DIR, { recursive: true });

const filterArg = process.argv[2] ?? "";
const crf = process.argv.includes("--fast") ? 24 : 18;

console.log(`Bundling sermon-studio (CRF ${crf})...`);
const serveUrl = await bundle({
  entryPoint: ENTRY,
  webpackOverride: (cfg) => cfg,
});

const allComps = await getCompositions(serveUrl);
const comps = filterArg && !filterArg.startsWith("--")
  ? allComps.filter((c) => {
      if (filterArg === "next10") return /^S(1[6-9]|2[0-5])-/.test(c.id);
      return c.id.includes(filterArg);
    })
  : allComps;

console.log(`Rendering ${comps.length} MP4 samples to ${OUT_DIR}...\n`);
const t0 = Date.now();

for (const comp of comps) {
  const s0 = Date.now();
  const outPath = path.join(OUT_DIR, `${comp.id}.mp4`);
  await renderMedia({
    composition: comp,
    serveUrl,
    codec: "h264",
    crf,
    concurrency: 12,
    outputLocation: outPath,
    imageFormat: "jpeg",
    pixelFormat: "yuv420p",
  });
  const mb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(1);
  const secs = ((Date.now() - s0) / 1000).toFixed(1);
  console.log(`  ✓ ${comp.id}.mp4  (${mb} MB, ${secs}s)`);
}

console.log(`\nDone: ${comps.length} samples in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
