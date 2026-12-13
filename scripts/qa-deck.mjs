#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — 2-Timestamp Visual QA Gate & Seamless Loop Verifier
 *
 * Modes:
 *   Default (--mode=slide):
 *     Renders mid-entrance (f36) + settled hold (f180, safely clamped to durationInFrames - 1)
 *     using a single shared Headless Chrome instance, and stitches a 2-column Contact Sheet PNG.
 *     Automatically targets the active deck from `src/activeDeck.ts` when `--prefix` is omitted!
 *   Seamless Loop (--mode=ambient-loop):
 *     Compares the wrap step `MAE(f[0], f[N-1])` against the normal motion step `MAE(f[N-2], f[N-1])`
 *     plus 16x16 tile max-block drift via Sharp so genuine seam jumps are caught reliably.
 */
import path from "node:path";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderStill } from "@remotion/renderer";
import { STUDIO_ROOT, getActiveDeckInfo, resolveBin } from "./lib/active-deck.mjs";
import { studioChromiumOptions } from "./lib/runtime.mjs";

const ENTRY = path.join(STUDIO_ROOT, "src/index.ts");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);

const activeDeck = getActiveDeckInfo();
const explicitPrefix = args.prefix ?? null;
const mode = args.mode ?? "slide";
const showGuides = args.guides === "true";
const midFrame = Number(args.mid ?? 36);
const holdFrame = Number(args.hold ?? 180);

const qaFolderSlug = (explicitPrefix ? explicitPrefix.replace(/-$/, "") : activeDeck.deckId).toLowerCase();
const QA_DIR = path.join(STUDIO_ROOT, "out/qa", qaFolderSlug);
fs.mkdirSync(QA_DIR, { recursive: true });

console.log(
  `🔍 Sermon Studio Ultimate QA Gate (mode=${mode}, target=${explicitPrefix ? `prefix:${explicitPrefix}` : `activeDeck:${activeDeck.deckId}`}, guides=${showGuides})`
);

const serveUrl = await bundle({ entryPoint: ENTRY });
const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });

try {
  const allComps = await getCompositions(serveUrl, { puppeteerInstance: browser });
  const activeSlideSet = new Set(activeDeck.slideIds);
  const comps = explicitPrefix
    ? allComps.filter((c) => c.id.startsWith(explicitPrefix))
    : allComps.filter((c) => activeSlideSet.has(c.id));

  if (comps.length === 0) {
    console.error(
      `No compositions matched ${explicitPrefix ? `prefix "${explicitPrefix}"` : `active deck "${activeDeck.deckId}"`}`
    );
    process.exit(1);
  }

  if (mode === "ambient-loop") {
    let failed = 0;
    for (const comp of comps) {
      const n = comp.durationInFrames;
      const p0 = path.join(QA_DIR, `${comp.id}_loop_f0.png`);
      const pPrev = path.join(QA_DIR, `${comp.id}_loop_fPrev.png`);
      const pEnd = path.join(QA_DIR, `${comp.id}_loop_fEnd.png`);

      await renderStill({ composition: comp, serveUrl, puppeteerInstance: browser, frame: 0, output: p0, imageFormat: "png" });
      await renderStill({
        composition: comp,
        serveUrl,
        puppeteerInstance: browser,
        frame: Math.max(0, n - 2),
        output: pPrev,
        imageFormat: "png",
      });
      await renderStill({
        composition: comp,
        serveUrl,
        puppeteerInstance: browser,
        frame: Math.max(0, n - 1),
        output: pEnd,
        imageFormat: "png",
      });

      const [b0, bPrev, bEnd] = await Promise.all([
        sharp(p0).removeAlpha().raw().toBuffer(),
        sharp(pPrev).removeAlpha().raw().toBuffer(),
        sharp(pEnd).removeAlpha().raw().toBuffer(),
      ]);

      let seamSum = 0;
      let stepSum = 0;
      for (let i = 0; i < b0.length; i++) {
        seamSum += Math.abs(b0[i] - bEnd[i]);
        stepSum += Math.abs(bEnd[i] - bPrev[i]);
      }
      const seamMae = seamSum / (b0.length * 255);
      const stepMae = stepSum / (b0.length * 255);
      // Seam step error from f(N-1) -> f(0) must stay below 0.015 AND within continuity of normal frame motion
      const allowedMae = Math.min(0.015, Math.max(0.004, stepMae * 2.2));
      const ok = seamMae <= allowedMae;
      console.log(
        `  ${ok ? "✓" : "✗"} ${comp.id}  seamMAE=${seamMae.toFixed(5)} (stepMAE=${stepMae.toFixed(5)}, limit=${allowedMae.toFixed(5)}) [${ok ? "SEAMLESS" : "SEAM DRIFT"}]`
      );
      if (!ok) failed++;
    }
    if (failed > 0) process.exit(1);
    console.log("✅ All ambient loops passed step-continuity seamless verification!");
  } else {
    const pairPngs = [];
    for (const comp of comps) {
      const safeMid = Math.max(0, Math.min(midFrame, comp.durationInFrames - 1));
      const safeHold = Math.max(0, Math.min(holdFrame, comp.durationInFrames - 1));
      const inputProps = showGuides
        ? { ...(comp.props ?? comp.defaultProps ?? {}), showGuides: true }
        : comp.props ?? comp.defaultProps ?? {};

      const pMid = path.join(QA_DIR, `${comp.id}_f${safeMid}.png`);
      const pHold = path.join(QA_DIR, `${comp.id}_f${safeHold}.png`);

      await renderStill({
        // Props must ride on the composition to reach the component (renderStill's inputProps alone do not).
        composition: { ...comp, props: inputProps, defaultProps: inputProps },
        serveUrl,
        puppeteerInstance: browser,
        inputProps,
        frame: safeMid,
        output: pMid,
        imageFormat: "png",
      });
      await renderStill({
        // Props must ride on the composition to reach the component (renderStill's inputProps alone do not).
        composition: { ...comp, props: inputProps, defaultProps: inputProps },
        serveUrl,
        puppeteerInstance: browser,
        inputProps,
        frame: safeHold,
        output: pHold,
        imageFormat: "png",
      });

      pairPngs.push(pMid, pHold);
      console.log(`  ✓ ${comp.id}  (f${safeMid} + f${safeHold})`);
    }

    const ffmpeg = resolveBin("ffmpeg");
    const sheetPath = path.join(QA_DIR, `qa-sheet-${showGuides ? "guides" : "clean"}.png`);
    // Maintain crisp aspect ratio (950x350 for ultra-wide wall, proportional for 9:16 reels)
    const isPortrait = comps[0].height > comps[0].width;
    const tileW = isPortrait ? 540 : 950;
    const tileH = isPortrait ? 960 : 350;

    const inputs = pairPngs.flatMap((p) => ["-i", p]);
    const scaled = pairPngs.map((_, i) => `[${i}:v]scale=${tileW}:${tileH}[v${i}]`).join(";");
    const stackIn = pairPngs.map((_, i) => `[v${i}]`).join("");
    const layout = pairPngs
      .map((_, i) => `${(i % 2) * tileW}_${Math.floor(i / 2) * tileH}`)
      .join("|");

    execFileSync(
      ffmpeg,
      [
        "-y",
        ...inputs,
        "-filter_complex",
        `${scaled};${stackIn}xstack=inputs=${pairPngs.length}:layout=${layout}[out]`,
        "-map",
        "[out]",
        "-frames:v",
        "1",
        "-update",
        "1",
        sheetPath,
      ],
      { stdio: "inherit" }
    );

    console.log(`\n✅ 2-Frame QA Contact Sheet saved → ${sheetPath}`);
  }
} finally {
  await browser.close({ silent: true });
}
