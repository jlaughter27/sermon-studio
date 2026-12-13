import path from "node:path";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderStill } from "@remotion/renderer";

const ROOT = path.resolve(import.meta.dirname, "..");
const ENTRY = path.join(ROOT, "src/index.ts");
const QA_DIR = path.join(ROOT, "out/qa-complex");
fs.mkdirSync(QA_DIR, { recursive: true });

console.log("Bundling sermon-studio for Complex 30s QA...");
const serveUrl = await bundle({
  entryPoint: ENTRY,
  webpackOverride: (cfg) => cfg,
});

const comps = (await getCompositions(serveUrl)).filter((c) => c.id.startsWith("X"));
console.log(`Rendering mid-story (f=390) & finale (f=810) stills for ${comps.length} complex pieces...`);

const midPngs = [];
const endPngs = [];
for (const comp of comps) {
  const midOut = path.join(QA_DIR, `${comp.id}-mid.png`);
  const endOut = path.join(QA_DIR, `${comp.id}-end.png`);
  await renderStill({ composition: comp, serveUrl, frame: 390, output: midOut, imageFormat: "png" });
  await renderStill({ composition: comp, serveUrl, frame: 810, output: endOut, imageFormat: "png" });
  midPngs.push(midOut);
  endPngs.push(endOut);
  console.log(`  ✓ ${comp.id}`);
}

const ffmpeg = fs.existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg";

const stitchGrid = (files, outFile, cols = 2) => {
  const inputs = files.flatMap((p) => ["-i", p]);
  const w = 950, h = 350;
  const scaled = files.map((_, i) => `[${i}:v]scale=${w}:${h}[v${i}]`).join(";");
  const concat = files.map((_, i) => `[v${i}]`).join("");
  const layout = files
    .map((_, i) => `${(i % cols) * w}_${Math.floor(i / cols) * h}`)
    .join("|");
  execFileSync(
    ffmpeg,
    ["-y", ...inputs, "-filter_complex", `${scaled};${concat}xstack=inputs=${files.length}:layout=${layout}[out]`, "-map", "[out]", "-frames:v", "1", outFile],
    { stdio: "inherit" }
  );
};

// Side-by-side contact sheet: left column = Mid-Story (13s), right column = Finale (27s)
const pairs = [];
for (let i = 0; i < comps.length; i++) {
  pairs.push(midPngs[i], endPngs[i]);
}
const sheetMidEnd = path.join(QA_DIR, "complex-contact-sheet.png");
stitchGrid(pairs, sheetMidEnd, 2);
console.log(`\nComplex Mid+Finale Contact Sheet → ${sheetMidEnd}`);
