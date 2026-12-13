import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia } from "@remotion/renderer";
import { STUDIO_ROOT, detectConcurrency } from "./lib/runtime.mjs";

const ROOT = STUDIO_ROOT;
const ENTRY = path.join(ROOT, "src/index.ts");
const OUT_DIR = path.join(ROOT, "out/complex");
fs.mkdirSync(OUT_DIR, { recursive: true });
const concurrency = detectConcurrency(12);

const filterArg = process.argv[2] ?? "";
const crf = process.argv.includes("--fast") ? 24 : 18;

console.log(`Bundling sermon-studio for 10 Complex 30s MP4s (CRF ${crf})...`);
const serveUrl = await bundle({
  entryPoint: ENTRY,
  webpackOverride: (cfg) => cfg,
});

const allComplex = (await getCompositions(serveUrl)).filter((c) => c.id.startsWith("X"));
const comps = filterArg && !filterArg.startsWith("--")
  ? allComplex.filter((c) => c.id.includes(filterArg))
  : allComplex;

console.log(`Rendering ${comps.length} complex 30s (900f) MP4s to ${OUT_DIR}...\n`);
const t0 = Date.now();

for (const comp of comps) {
  const s0 = Date.now();
  const outPath = path.join(OUT_DIR, `${comp.id}.mp4`);
  await renderMedia({
    composition: comp,
    serveUrl,
    codec: "h264",
    crf,
    concurrency,
    outputLocation: outPath,
    imageFormat: "jpeg",
    pixelFormat: "yuv420p",
  });
  const mb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(1);
  const secs = ((Date.now() - s0) / 1000).toFixed(1);
  console.log(`  ✓ ${comp.id}.mp4  (${mb} MB, ${secs}s)`);
}

console.log(`\nDone: ${comps.length} complex 30s samples in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
