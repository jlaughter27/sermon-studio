#!/usr/bin/env node
/**
 * Fit check — measures every text block of the active deck in a real browser.
 *
 *   npm run deck:fit                 # table + contact sheet, exit 1 if any text is below its minimum size
 *   npm run deck:fit -- --json       # machine-readable report on stdout
 *
 * Each kit slide's last frame is rendered once with `fitReport` on; the slide's text blocks
 * print the size they were set at and the minimum allowed for their role. A block below its
 * minimum means the text must be split or shortened — the export refuses to render it.
 * The stills are stitched into out/qa/<deck>/fit-sheet.jpg so a person can look at every slide.
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderStill } from "@remotion/renderer";
import { createBrowserLogFilter } from "./lib/browser-log.mjs";
import { firstMissingWord, wordsOnSlide } from "./lib/scenes.mjs";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";
import { studioChromiumOptions } from "./lib/runtime.mjs";

const FIT_REPORT_PREFIX = "FITREPORT ";
const SHEET_COLUMNS = 3;
const SHEET_TILE_WIDTH = 640;

/**
 * Renders one still per slide of the active deck and collects the fit reports.
 * Returns { deckId, slides: [{ id, blocks: [...], belowMin: boolean, error?: string, still }], sheet }.
 */
export async function runFitCheck({ quiet = false } = {}) {
  const deck = getActiveDeckInfo();
  const outDir = path.join(STUDIO_ROOT, "out/qa", deck.deckId.toLowerCase(), "fit");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const log = (msg) => {
    if (!quiet) console.error(msg);
  };

  log(`Measuring text on ${deck.slideIds.length} slides of "${deck.deckId}"…`);
  const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
  const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });
  const browserLog = createBrowserLogFilter();
  const inputProps = { allowMisfit: true, fitReport: true };
  const slides = [];
  try {
    const comps = await getCompositions(serveUrl, { puppeteerInstance: browser, inputProps, onBrowserLog: browserLog.onBrowserLog });
    for (const id of deck.slideIds) {
      const comp = comps.find((c) => c.id === id);
      if (!comp) {
        slides.push({ id, blocks: [], belowMin: false, error: "This slide is in the deck file but was not registered for rendering." });
        continue;
      }
      const still = path.join(outDir, `${id}.png`);
      const blocks = new Map();
      try {
        await renderStill({
          composition: comp,
          serveUrl,
          output: still,
          frame: comp.durationInFrames - 1,
          inputProps,
          puppeteerInstance: browser,
          onBrowserLog: (entry) => {
            if (!entry.text.startsWith(FIT_REPORT_PREFIX)) return browserLog.onBrowserLog(entry);
            try {
              const block = JSON.parse(entry.text.slice(FIT_REPORT_PREFIX.length));
              blocks.set(`${block.text}|${block.min}`, block);
            } catch {
              // A malformed report line is ignored; the slide then shows as "no measured text".
            }
          },
        });
        const list = [...blocks.values()];
        slides.push({ id, blocks: list, belowMin: list.some((b) => b.belowMin), still, slide: comp.props ?? {} });
      } catch (err) {
        slides.push({ id, blocks: [], belowMin: false, error: String(err?.message ?? err).split("\n")[0] });
      }
    }
  } finally {
    await browser.close({ silent: true });
    browserLog.report();
  }

  const sheet = await buildSheet(slides.filter((s) => s.still && fs.existsSync(s.still)), path.join(outDir, "..", "fit-sheet.jpg"));
  const report = { deckId: deck.deckId, slides, sheet };
  fs.writeFileSync(path.join(outDir, "..", "fit-report.json"), JSON.stringify(report, null, 2));
  return report;
}

async function buildSheet(slides, file) {
  if (slides.length === 0) return null;
  const meta = await sharp(slides[0].still).metadata();
  const tileH = Math.round((SHEET_TILE_WIDTH * meta.height) / meta.width);
  const rows = Math.ceil(slides.length / SHEET_COLUMNS);
  const gap = 6;
  const composites = await Promise.all(
    slides.map(async (s, i) => ({
      input: await sharp(s.still).resize(SHEET_TILE_WIDTH, tileH).toBuffer(),
      left: (i % SHEET_COLUMNS) * (SHEET_TILE_WIDTH + gap),
      top: Math.floor(i / SHEET_COLUMNS) * (tileH + gap),
    }))
  );
  await sharp({ create: { width: SHEET_COLUMNS * (SHEET_TILE_WIDTH + gap) - gap, height: rows * (tileH + gap) - gap, channels: 3, background: "#1c1c1c" } })
    .composite(composites)
    .jpeg({ quality: 86 })
    .toFile(file);
  return file;
}

export function printFitReport(report) {
  const rel = (p) => path.relative(STUDIO_ROOT, p);
  let bad = 0;
  let unmeasured = 0;
  console.log(`\nText size check — ${report.deckId}`);
  console.log("  slide".padEnd(44) + "main text           tightest piece                      result");
  for (const s of report.slides) {
    if (s.error) {
      bad++;
      console.log(`  ${s.id.padEnd(42)}${"".padEnd(26)}✗ ${s.error}`);
      continue;
    }
    const layout = String(s.slide?.layout ?? "");
    const checksWords = layout.startsWith("kit-") || layout === "bespoke-scene";
    if (s.blocks.length === 0) {
      if (layout === "bespoke-scene" && wordsOnSlide(s.slide).length > 0) {
        unmeasured++;
        console.log(`  ${s.id.padEnd(42)}${"—".padEnd(20)}${"".padEnd(36)}! not measured: draw this scene's text with FitBlock so its words and size can be checked`);
      } else {
        console.log(`  ${s.id.padEnd(42)}${"—".padEnd(16)}${"—".padEnd(10)}(no measured text)`);
      }
      continue;
    }
    // Every word from the slide plan must be on screen, in order (design accents may sit between).
    if (checksWords) {
      const shown = s.blocks.map((b) => b.full ?? b.text);
      const missing = wordsOnSlide(s.slide)
        .map((piece) => ({ piece, gap: firstMissingWord(piece.text, shown) }))
        .find((m) => m.gap);
      if (missing) {
        bad++;
        console.log(`  ${s.id.padEnd(42)}✗ WORDS DIFFER — ${missing.piece.field} “${missing.piece.text.slice(0, 50)}${missing.piece.text.length > 50 ? "…" : ""}”: “${missing.gap.word}” (word ${missing.gap.index + 1} of ${missing.gap.of}) is not on screen in that order`);
        continue;
      }
    }
    // The block closest to (or furthest below) its own minimum decides the slide. The block that
    // covers the most of the screen (words × size) is the main text: the passage, the statement.
    const tightest = [...s.blocks].sort((a, b) => a.size / a.min - b.size / b.min)[0];
    const main = [...s.blocks].sort((a, b) => b.words * b.size - a.words * a.size)[0];
    const failing = s.blocks.filter((b) => b.belowMin);
    if (failing.length) bad++;
    const piece = (b) => `${b.size}px (min ${b.min})`;
    const quote = (text) => `“${text.length > 16 ? `${text.slice(0, 15)}…` : text}”`;
    const tightLabel = tightest === main ? "same" : `${piece(tightest)} ${quote(tightest.text)}`;
    console.log(`  ${s.id.padEnd(42)}${piece(main).padEnd(20)}${tightLabel.padEnd(36)}${failing.length ? `✗ TOO SMALL — ${failing[0].words} words: “${failing[0].text}…”` : "✓"}`);
  }
  console.log("\n  “Main text” is the passage or statement. “Tightest piece” is whichever text is closest to its own minimum, often a small label; labels are allowed smaller than scripture.");
  if (report.sheet) console.log(`\n  Every slide at a glance: ${rel(report.sheet)}`);
  console.log(bad ? `\n✗ ${bad} slide(s) need attention: text too small, or words that differ from the slide plan.` : "\n✓ All measured text is at or above the minimum size, and every word from the plan is on screen.");
  if (unmeasured) console.log(`! ${unmeasured} custom slide(s) draw their text without FitBlock, so nothing checked their words or size. New scenes must use FitBlock (see .claude/skills/custom-sermon-build).`);
  return bad;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("fit-check.mjs")) {
  const asJson = process.argv.includes("--json");
  const report = await runFitCheck({ quiet: asJson });
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    process.exit(report.slides.some((s) => s.belowMin || s.error) ? 1 : 0);
  }
  process.exit(printFitReport(report) ? 1 : 0);
}
