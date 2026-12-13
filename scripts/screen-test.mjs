#!/usr/bin/env node
/**
 * Screen test — renders the test pattern for this church's screen.
 *
 *   npm run screen:test            # out/screen-test/SCREEN-TEST.png and a 10-second SCREEN-TEST.mp4
 *   npm run screen:test -- --still # the picture only (a few seconds)
 *
 * Put the clip on the real screen once. Check that the gold frame and all four corners are
 * visible, that the dashed box is where words should sit, and — from the back row — which
 * is the smallest line you can read easily. Then update church.config.json to match.
 */
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderMedia, renderStill } from "@remotion/renderer";
import { createBrowserLogFilter } from "./lib/browser-log.mjs";
import { STUDIO_ROOT, studioChromiumOptions } from "./lib/runtime.mjs";
import { verifyClip } from "./lib/verify.mjs";

const stillOnly = process.argv.includes("--still");
const outDir = path.join(STUDIO_ROOT, "out/screen-test");
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });
const browserLog = createBrowserLogFilter();
let failed = false;
try {
  const comps = await getCompositions(serveUrl, { puppeteerInstance: browser, inputProps: {}, onBrowserLog: browserLog.onBrowserLog });
  const comp = comps.find((c) => c.id === "SCREEN-TEST");
  if (!comp) throw new Error("The SCREEN-TEST composition is missing from src/Root.tsx.");
  const png = path.join(outDir, "SCREEN-TEST.png");
  await renderStill({ composition: comp, serveUrl, puppeteerInstance: browser, onBrowserLog: browserLog.onBrowserLog, frame: 0, output: png, imageFormat: "png" });
  console.log(`✓ ${path.relative(STUDIO_ROOT, png)}  (${comp.width}×${comp.height})`);
  if (!stillOnly) {
    const mp4 = path.join(outDir, "SCREEN-TEST.mp4");
    await renderMedia({ composition: comp, serveUrl, puppeteerInstance: browser, onBrowserLog: browserLog.onBrowserLog, codec: "h264", crf: 18, pixelFormat: "yuv420p", outputLocation: mp4 });
    const check = await verifyClip(mp4, { frames: comp.durationInFrames, width: comp.width, height: comp.height, fps: comp.fps, playback: "loop" });
    if (!check.ok) {
      failed = true;
      console.error(`✗ ${path.relative(STUDIO_ROOT, mp4)}: ${check.errors.join("; ")}`);
    } else {
      console.log(`✓ ${path.relative(STUDIO_ROOT, mp4)}  (${comp.durationInFrames} frames, verified)`);
    }
  }
} catch (err) {
  failed = true;
  console.error(`✗ ${String(err?.message ?? err).split("\n")[0]}`);
} finally {
  await browser.close({ silent: true });
  browserLog.report();
}
if (failed) process.exit(1);
console.log("\nPut it on the real screen and check:\n  1. the gold frame and all four corner marks are visible (nothing cut off)\n  2. the dashed box sits where words should go\n  3. from the back row, the smallest line you can read easily — that size is your scripture minimum\n");
