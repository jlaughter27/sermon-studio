#!/usr/bin/env node
/**
 * 300-DPI Prepress Print Poster & Flyer Compiler (`npm run design:print`)
 *
 * Usage:
 *   npm run design:print -- [--format=letter|tabloid|postcard-5x7|poster-18x24] [--brand=swiss-atelier] [--archetype=swiss-exhibition] [--bleed=true] [--out=my-poster]
 *
 * Outputs:
 *   - `out/design-print/<out>/<out>-300dpi.png` (with 300 DPI pHYs metadata)
 *   - `out/design-print/<out>/<out>-prepress.pdf` (PDF 1.4 with `/MediaBox`, `/BleedBox`, `/TrimBox`, and 0.125" corner crop marks!)
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderStill } from "@remotion/renderer";
import { STUDIO_ROOT } from "./lib/active-deck.mjs";
import { writePrepressPdf } from "./lib/pdfWriter.mjs";
import { studioChromiumOptions } from "./lib/runtime.mjs";

const PRINT_PRESETS = {
  letter: { label: 'US Letter (8.5×11")', wIn: 8.5, hIn: 11, dpi: 300 },
  tabloid: { label: 'Tabloid Poster (11×17")', wIn: 11, hIn: 17, dpi: 300 },
  "postcard-5x7": { label: 'Invite Postcard (5×7")', wIn: 5, hIn: 7, dpi: 300 },
  "poster-18x24": { label: 'Gallery Poster (18×24")', wIn: 18, hIn: 24, dpi: 200 },
};

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);

const formatKey = args.format ?? "letter";
const preset = PRINT_PRESETS[formatKey] ?? PRINT_PRESETS.letter;
const brand = args.brand ?? "swiss-atelier";
const archetype = args.archetype ?? "swiss-exhibition";
const withBleed = args.bleed !== "false";
const bleedIn = withBleed ? 0.125 : 0;
const bleedPx = Math.round(bleedIn * preset.dpi);
const pxW = Math.round((preset.wIn + bleedIn * 2) * preset.dpi);
const pxH = Math.round((preset.hIn + bleedIn * 2) * preset.dpi);

const outSlug = args.out ?? `${brand}-${archetype}-${formatKey}`;
const outDir = path.join(STUDIO_ROOT, "out/design-print", outSlug);
fs.mkdirSync(outDir, { recursive: true });

console.log(
  `🖨️  Compiling Prepress Print Asset: ${preset.label} @ ${preset.dpi} DPI (${pxW}×${pxH}px${withBleed ? `, +0.125" bleed & crop marks` : ""})`
);

const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });

const rawPng = path.join(outDir, `${outSlug}-raw.png`);
const finalPng = path.join(outDir, `${outSlug}-${preset.dpi}dpi.png`);
const finalPdf = path.join(outDir, `${outSlug}-prepress.pdf`);

try {
  const inputProps = {
    brand,
    archetype,
    bleedPx,
    showCropMarks: withBleed,
    ...(args.headline ? { headline: args.headline } : {}),
    ...(args.kicker ? { kicker: args.kicker } : {}),
    ...(args.effect ? { surfaceEffect: args.effect } : {}),
  };

  const comps = await getCompositions(serveUrl, { puppeteerInstance: browser, inputProps });
  const baseComp = comps.find((c) => c.id === "V7-01-Universal-Poster");
  if (!baseComp) throw new Error("Composition V7-01-Universal-Poster not found in Root.tsx");

  const printComp = { ...baseComp, width: pxW, height: pxH, props: { ...baseComp.props, ...inputProps } };

  await renderStill({
    composition: printComp,
    serveUrl,
    puppeteerInstance: browser,
    inputProps,
    frame: 0,
    output: rawPng,
    imageFormat: "png",
  });

  // Stamp exact physical DPI metadata into PNG pHYs chunk
  await sharp(rawPng).withMetadata({ density: preset.dpi }).png().toFile(finalPng);
  fs.unlinkSync(rawPng);

  // Compile PDF 1.4 with /MediaBox, /BleedBox, and /TrimBox
  await writePrepressPdf({
    imagePaths: [finalPng],
    outPdfPath: finalPdf,
    dpi: preset.dpi,
    bleedInches: bleedIn,
  });

  console.log(`  ✓ ${preset.dpi}-DPI Master PNG → ${finalPng}`);
  console.log(`  ✓ Prepress Trim/Bleed PDF → ${finalPdf}`);
} finally {
  await browser.close({ silent: true });
}
