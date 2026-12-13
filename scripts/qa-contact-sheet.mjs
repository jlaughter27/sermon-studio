import path from "node:path";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderStill } from "@remotion/renderer";

const ROOT = path.resolve(import.meta.dirname, "..");
const ENTRY = path.join(ROOT, "src/index.ts");
const QA_DIR = path.join(ROOT, "out/qa");
fs.mkdirSync(QA_DIR, { recursive: true });

const FRAME = Number(process.argv[2] ?? 180);
const FILTER = process.argv[3] ?? "";

console.log("Bundling sermon-studio once...");
const serveUrl = await bundle({
  entryPoint: ENTRY,
  webpackOverride: (cfg) => cfg,
});

const allComps = await getCompositions(serveUrl);
const comps = FILTER
  ? allComps.filter((c) => {
      if (FILTER === "next10") return /^S(1[6-9]|2[0-5])-/.test(c.id);
      return c.id.includes(FILTER);
    })
  : allComps;
console.log(`Rendering QA still @ frame ${FRAME} for ${comps.length} compositions...`);

const pngs = [];
for (const comp of comps) {
  const outPng = path.join(QA_DIR, `${comp.id}.png`);
  await renderStill({
    composition: comp,
    serveUrl,
    frame: FRAME,
    output: outPng,
    imageFormat: "png",
  });
  pngs.push(outPng);
  console.log(`  ✓ ${comp.id}`);
}

// Stitch a visual contact sheet with ffmpeg (2 cols for 10, 3 cols otherwise)
const cols = comps.length === 10 ? 2 : 3;
const sheetName = FILTER ? `contact-sheet-${FILTER}.png` : `contact-sheet-${comps.length}.png`;
const sheetPath = path.join(QA_DIR, sheetName);
const ffmpeg = fs.existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg";

const inputs = pngs.flatMap((p) => ["-i", p]);
const scaled = pngs.map((_, i) => `[${i}:v]scale=760:280[v${i}]`).join(";");
const concat = pngs.map((_, i) => `[v${i}]`).join("");
const filter = `${scaled};${concat}xstack=inputs=${pngs.length}:layout=${pngs
  .map((_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return `${col * 760}_${row * 280}`;
  })
  .join("|")}[out]`;

execFileSync(ffmpeg, [
  "-y",
  ...inputs,
  "-filter_complex",
  filter,
  "-map",
  "[out]",
  "-frames:v",
  "1",
  sheetPath,
], { stdio: "inherit" });

console.log(`\nContact sheet saved → ${sheetPath}`);
