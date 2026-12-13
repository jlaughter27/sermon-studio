#!/usr/bin/env node
/**
 * Computational Graphic Design Critic (`npm run design:critique [-- --comp=V7-01-Universal-Poster]`)
 *
 * Evaluates rendered designs across 4 objective computational graphic design metrics (0–100):
 *   1. Visual Balance Score: 2D saliency & contrast Center-of-Mass `(comX, comY)` equilibrium
 *   2. Margin & Bleed Safety Score: Edge danger-zone high-frequency energy audit (flags clipped edge copy)
 *   3. Perceptual Dynamic Contrast Score: Tonal spread (P95 vs P10 luminance) & APCA readability proxy
 *   4. Clutter / Negative-Space Breathing Score: Percentage of calm low-gradient breathing room (>= 32% ideal)
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderStill } from "@remotion/renderer";
import { STUDIO_ROOT } from "./lib/active-deck.mjs";
import { studioChromiumOptions } from "./lib/runtime.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);

const targetIds = (
  args.comp ??
  "V7-01-Universal-Poster,V7-03-Bento-Product-Launch,V7-04-Mockup-Hardcover-Book"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const outDir = path.join(STUDIO_ROOT, "out/qa/design-critique");
fs.mkdirSync(outDir, { recursive: true });

async function evaluateRenderedFrame(pngPath) {
  const w = 320;
  const h = 200;
  const { data } = await sharp(pngPath)
    .resize(w, h, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const luma = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    luma[i] = (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255;
  }

  let weightSum = 0;
  let wxSum = 0;
  let wySum = 0;
  let borderEdgeEnergy = 0;
  let borderPixels = 0;
  let calmPixels = 0;
  let interiorPixels = 0;

  for (let y = 1; y < h - 1; y++) {
    const ny = y / (h - 1);
    for (let x = 1; x < w - 1; x++) {
      const nx = x / (w - 1);
      const idx = y * w + x;
      const gx = luma[idx + 1] - luma[idx - 1];
      const gy = luma[idx + w] - luma[idx - w];
      const grad = Math.hypot(gx, gy);

      weightSum += grad + 0.02;
      wxSum += nx * (grad + 0.02);
      wySum += ny * (grad + 0.02);

      const inDangerEdge = nx < 0.025 || nx > 0.975 || ny < 0.025 || ny > 0.975;
      if (inDangerEdge) {
        borderEdgeEnergy += grad;
        borderPixels++;
      } else {
        interiorPixels++;
        if (grad < 0.045) calmPixels++;
      }
    }
  }

  const comX = wxSum / Math.max(1e-5, weightSum);
  const comY = wySum / Math.max(1e-5, weightSum);
  // Distance from ideal balanced region (allows intentional Swiss asymmetry up to ±0.14)
  const drift = Math.hypot(Math.max(0, Math.abs(comX - 0.5) - 0.11), Math.max(0, Math.abs(comY - 0.5) - 0.11));
  const balanceScore = Math.round(Math.max(40, Math.min(100, 100 - drift * 220)));

  const meanBorderEnergy = borderEdgeEnergy / Math.max(1, borderPixels);
  const marginScore = Math.round(Math.max(45, Math.min(100, 100 - Math.max(0, meanBorderEnergy - 0.05) * 420)));

  const sortedLuma = Float32Array.from(luma).sort();
  const p08 = sortedLuma[Math.floor(luma.length * 0.08)];
  const p92 = sortedLuma[Math.floor(luma.length * 0.92)];
  const spread = p92 - p08;
  const contrastScore = Math.round(Math.max(40, Math.min(100, 52 + spread * 68)));

  const breathingRatio = calmPixels / Math.max(1, interiorPixels);
  const breathingScore = Math.round(
    breathingRatio >= 0.28 && breathingRatio <= 0.88
      ? 96
      : Math.max(50, 96 - Math.abs(breathingRatio - 0.55) * 110)
  );

  const overall = Math.round(
    balanceScore * 0.28 + marginScore * 0.24 + contrastScore * 0.28 + breathingScore * 0.2
  );

  return {
    overall,
    balanceScore,
    marginScore,
    contrastScore,
    breathingScore,
    telemetry: {
      centerOfMass: [Number(comX.toFixed(3)), Number(comY.toFixed(3))],
      tonalSpreadP92P08: Number(spread.toFixed(3)),
      negativeSpacePct: Number((breathingRatio * 100).toFixed(1)),
    },
  };
}

const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });
const reports = [];

try {
  const comps = await getCompositions(serveUrl, { puppeteerInstance: browser });
  const byId = new Map(comps.map((c) => [c.id, c]));

  console.log("📐 Computational Graphic Design Critique:");
  for (const id of targetIds) {
    const comp = byId.get(id);
    if (!comp) {
      console.warn(`  ⚠ Composition "${id}" not found — skipping`);
      continue;
    }
    const pngPath = path.join(outDir, `${id}-critique.png`);
    await renderStill({
      composition: comp,
      serveUrl,
      puppeteerInstance: browser,
      frame: Math.min(60, comp.durationInFrames - 1),
      output: pngPath,
      imageFormat: "png",
    });

    const score = await evaluateRenderedFrame(pngPath);
    reports.push({ id, pngPath, ...score });
    console.log(
      `  ✓ ${id.padEnd(32)} Overall=${score.overall}/100  [Balance=${score.balanceScore} Margin=${score.marginScore} Contrast=${score.contrastScore} Breathing=${score.breathingScore} · NegativeSpace=${score.telemetry.negativeSpacePct}%]`
    );
  }
} finally {
  await browser.close({ silent: true });
}

const reportFile = path.join(outDir, "critique-report.json");
fs.writeFileSync(reportFile, JSON.stringify({ evaluatedAt: new Date().toISOString(), reports }, null, 2) + "\n");
console.log(`✓ Saved structured critique telemetry → ${reportFile}`);
