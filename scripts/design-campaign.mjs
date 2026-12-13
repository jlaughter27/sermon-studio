#!/usr/bin/env node
/**
 * Omnichannel Campaign Matrix Compiler (`npm run design:campaign -- [--brand=swiss-atelier] [--headline="..."] [--out=launch-kit]`)
 *
 * Compiles ONE design brief into a complete, synchronized multi-surface brand deliverable kit:
 *   1. 300-DPI Prepress Print Poster (`8.5×11"` w/ +0.125" bleed, crop marks & `/TrimBox` PDF)
 *   2. 4-Slide Seamless Panoramic Carousel (`1080×1350` swipe cards + multi-page LinkedIn PDF)
 *   3. High-CTR YouTube / OpenGraph Thumbnail (`1280×720`)
 *   4. SaaS / Editorial Bento Presentation Card (`1920×1080`)
 *   5. Vertical Social Story (`1080×1920`)
 *   6. Stitched `CAMPAIGN-OVERVIEW-SHEET.jpg` for instant art-director sign-off!
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderStill } from "@remotion/renderer";
import { STUDIO_ROOT } from "./lib/active-deck.mjs";
import { buildContactSheet } from "./lib/contactSheet.mjs";
import { writePrepressPdf } from "./lib/pdfWriter.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);

const brand = args.brand ?? "swiss-atelier";
const headline = args.headline ?? "Grid & Form";
const kicker = args.kicker ?? "CAMPAIGN SYSTEM · EDITION 01";
const outSlug = args.out ?? `${brand}-campaign`;
const outDir = path.join(STUDIO_ROOT, "out/campaigns", outSlug);
fs.mkdirSync(outDir, { recursive: true });

console.log(`🚀 Compiling Synchronized Multi-Surface Campaign Kit (brand=${brand} → out/campaigns/${outSlug})...`);

const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
const browser = await openBrowser("chrome");

try {
  const comps = await getCompositions(serveUrl, { puppeteerInstance: browser });
  const posterBase = comps.find((c) => c.id === "V7-01-Universal-Poster");
  const panoBase = comps.find((c) => c.id === "V7-02-Carousel-Panorama");
  if (!posterBase || !panoBase) {
    throw new Error("V7 compositions not registered in Root.tsx yet.");
  }

  // 1. 300-DPI Print Flyer/Poster with 0.125" Bleed & Crop Marks + Prepress PDF
  const printW = Math.round((8.5 + 0.25) * 300); // 2625
  const printH = Math.round((11 + 0.25) * 300); // 3375
  const printPng = path.join(outDir, "01-print-letter-300dpi.png");
  const printPdf = path.join(outDir, "01-print-letter-prepress.pdf");
  const printProps = {
    brand,
    archetype: "swiss-exhibition",
    headline,
    kicker,
    bleedPx: 38,
    showCropMarks: true,
  };
  await renderStill({
    composition: { ...posterBase, width: printW, height: printH },
    serveUrl,
    puppeteerInstance: browser,
    inputProps: printProps,
    frame: 0,
    output: printPng,
    imageFormat: "png",
  });
  await writePrepressPdf({ imagePaths: [printPng], outPdfPath: printPdf, dpi: 300, bleedInches: 0.125 });
  console.log("  ✓ 01-print-letter-prepress.pdf (300 DPI + 0.125\" bleed & crop marks)");

  // 2. 16:9 Bento Presentation / Keynote Card (1920x1080)
  const bentoPng = path.join(outDir, "02-keynote-bento-1920x1080.png");
  await renderStill({
    composition: { ...posterBase, width: 1920, height: 1080 },
    serveUrl,
    puppeteerInstance: browser,
    inputProps: { brand, archetype: "bento-launch", headline, kicker },
    frame: 0,
    output: bentoPng,
    imageFormat: "png",
  });
  console.log("  ✓ 02-keynote-bento-1920x1080.png");

  // 3. High-CTR YouTube / OpenGraph Thumbnail (1280x720)
  const thumbPng = path.join(outDir, "03-thumbnail-1280x720.png");
  await renderStill({
    composition: { ...posterBase, width: 1280, height: 720 },
    serveUrl,
    puppeteerInstance: browser,
    inputProps: { brand, archetype: "editorial-thumbnail", headline, kicker, surfaceEffect: "duotone" },
    frame: 0,
    output: thumbPng,
    imageFormat: "png",
  });
  console.log("  ✓ 03-thumbnail-1280x720.png");

  // 4. Vertical Risograph Zine Story (1080x1920)
  const storyPng = path.join(outDir, "04-story-risograph-1080x1920.png");
  await renderStill({
    composition: { ...posterBase, width: 1080, height: 1920 },
    serveUrl,
    puppeteerInstance: browser,
    inputProps: { brand, archetype: "risograph-zine", headline, kicker },
    frame: 0,
    output: storyPng,
    imageFormat: "png",
  });
  console.log("  ✓ 04-story-risograph-1080x1920.png");

  // 5. 4-Card Seamless Panoramic Carousel (4320x1350 -> 4 x 1080x1350 + LinkedIn PDF)
  const panoMaster = path.join(outDir, "05-carousel-panorama-4320x1350.png");
  await renderStill({
    composition: { ...panoBase, width: 4320, height: 1350 },
    serveUrl,
    puppeteerInstance: browser,
    inputProps: { brand, seriesTitle: headline.toUpperCase() },
    frame: 0,
    output: panoMaster,
    imageFormat: "png",
  });
  const cardPaths = [];
  for (let i = 0; i < 4; i++) {
    const cp = path.join(outDir, `05-carousel-card-0${i + 1}.png`);
    await sharp(panoMaster).extract({ left: i * 1080, top: 0, width: 1080, height: 1350 }).png().toFile(cp);
    cardPaths.push(cp);
  }
  await writePrepressPdf({
    imagePaths: cardPaths,
    outPdfPath: path.join(outDir, "05-linkedin-carousel.pdf"),
    dpi: 72,
    bleedInches: 0,
  });
  console.log("  ✓ 05-carousel-card-01..04.png + 05-linkedin-carousel.pdf");

  // 6. Stitch Overview Sheet
  const overviewPath = path.join(outDir, "CAMPAIGN-OVERVIEW-SHEET.jpg");
  await buildContactSheet({
    stillPaths: [bentoPng, thumbPng, cardPaths[0], cardPaths[1]],
    outPath: overviewPath,
    cols: 2,
    tileWidth: 960,
    tileHeight: 540,
  });
  console.log(`\n✅ Complete Campaign Kit ready → ${outDir}`);
  console.log(`   Overview QA Sheet          → ${overviewPath}`);
} finally {
  await browser.close({ silent: true });
}
