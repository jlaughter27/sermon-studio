#!/usr/bin/env node
/**
 * Seamless Panoramic Social Carousel Renderer & Slicer (`npm run design:carousel`)
 *
 * Renders `<CarouselPanorama>` once across a continuous `N × 1080 × 1350` (4:5) canvas,
 * slices pixel-exact `01-card.png .. 0N-card.png` swipe cards for Instagram,
 * and compiles a multi-page `linkedin-carousel.pdf`!
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderStill } from "@remotion/renderer";
import { STUDIO_ROOT } from "./lib/active-deck.mjs";
import { writePrepressPdf } from "./lib/pdfWriter.mjs";
import { studioChromiumOptions } from "./lib/runtime.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);

const brand = args.brand ?? "swiss-atelier";
const outSlug = args.out ?? `${brand}-carousel`;
const outDir = path.join(STUDIO_ROOT, "out/design-carousel", outSlug);
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });

try {
  const inputProps = { brand };
  const comps = await getCompositions(serveUrl, { puppeteerInstance: browser, inputProps });
  const comp = comps.find((c) => c.id === "V7-02-Carousel-Panorama");
  if (!comp) throw new Error("Composition V7-02-Carousel-Panorama not found in Root.tsx");

  const cardCount = (comp.props?.cards ?? comp.defaultProps?.cards ?? []).length || 4;
  const panelW = 1080;
  const panelH = 1350;
  const fullW = panelW * cardCount;

  const panoComp = { ...comp, width: fullW, height: panelH };
  const masterPath = path.join(outDir, "00-panorama-master.png");

  console.log(`🎠 Rendering ${cardCount}-Card Seamless Panoramic Carousel (${fullW}×${panelH}px, brand=${brand})...`);
  await renderStill({
    composition: panoComp,
    serveUrl,
    puppeteerInstance: browser,
    inputProps,
    frame: 0,
    output: masterPath,
    imageFormat: "png",
  });

  const cardPaths = [];
  for (let i = 0; i < cardCount; i++) {
    const cardPath = path.join(outDir, `${String(i + 1).padStart(2, "0")}-carousel-1080x1350.png`);
    await sharp(masterPath)
      .extract({ left: i * panelW, top: 0, width: panelW, height: panelH })
      .png()
      .toFile(cardPath);
    cardPaths.push(cardPath);
    console.log(`  ✓ Sliced Card #${i + 1} → ${path.basename(cardPath)}`);
  }

  const pdfPath = path.join(outDir, "linkedin-carousel.pdf");
  await writePrepressPdf({ imagePaths: cardPaths, outPdfPath: pdfPath, dpi: 72, bleedInches: 0 });
  console.log(`  ✓ Multi-Page LinkedIn Carousel PDF → ${pdfPath}`);
  console.log(`  ✓ Full Panorama Strip             → ${masterPath}`);
} finally {
  await browser.close({ silent: true });
}
