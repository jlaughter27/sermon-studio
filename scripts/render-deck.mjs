#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — True Per-Slide Content-Hash Incremental Renderer & FOH Packager
 *
 * Architectural Guarantees:
 *   - Automatically renders the currently selected deck in `src/activeDeck.ts` when `--prefix` is omitted!
 *   - True Per-Slide Cache Isolation: `engineHash` hashes `src/` EXCLUDING `src/decks/`, `src/activeDeck.ts`,
 *     and `src/samples/`, while each slide's `comp.defaultProps` carries its own copy + resolved `theme`.
 *     Editing Slide 8 ONLY re-renders Slide 8 and skips Slides 1–7 in <0.01s!
 *   - Verifies output files exist AND `size > 1024` bytes before trusting cache hits.
 *   - Saves `.render-cache.json` atomically after EVERY slide so interrupted runs keep completed work.
 *   - Reuses a single shared Headless Chrome `puppeteerInstance` across all slides & targets.
 */
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderMedia, renderStill } from "@remotion/renderer";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";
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
const outName = args.out ?? (explicitPrefix ? explicitPrefix.replace(/-$/, "").toLowerCase() : activeDeck.deckId);
const force = args.force === "true";
const crf = args.fast === "true" ? 24 : 18;
const targets = (args.targets ?? "wall").split(",").map((s) => s.trim()).filter(Boolean);

const OUT_BASE = path.join(STUDIO_ROOT, "out", outName);
const MP4_DIR = path.join(OUT_BASE, "mp4");
const STILLS_DIR = path.join(OUT_BASE, "stills");
const LT_DIR = path.join(OUT_BASE, "livestream-alpha");
const SOCIAL_DIR = path.join(OUT_BASE, "social-9x16");
const CACHE_FILE = path.join(OUT_BASE, ".render-cache.json");

fs.mkdirSync(MP4_DIR, { recursive: true });
fs.mkdirSync(STILLS_DIR, { recursive: true });

const prevCache = fs.existsSync(CACHE_FILE)
  ? JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"))
  : {};
const nextCache = { ...prevCache };

const nonEmptyFile = (p) => {
  try {
    return fs.existsSync(p) && fs.statSync(p).size > 1024;
  } catch {
    return false;
  }
};

function saveCacheAtomically() {
  const tmp = `${CACHE_FILE}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(nextCache, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, CACHE_FILE);
}

/**
 * Hash shared engine/layout/motif/theme source + public assets while EXCLUDING
 * `src/decks/`, `src/activeDeck.ts`, and `src/samples/` so single-slide deck edits
 * never invalidate unchanged sibling slides!
 */
function hashEngineAndAssets(srcDir, pubDir) {
  const h = crypto.createHash("sha256");
  const excludedDirs = new Set(["decks", "samples", "anthology"]);
  const walkSrc = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(d, entry.name);
      const rel = path.relative(srcDir, full).replace(/\\/g, "/");
      if (entry.isDirectory()) {
        if (excludedDirs.has(rel)) continue;
        walkSrc(full);
      } else if (rel !== "activeDeck.ts" && /\.(ts|tsx|js|mjs|css|json|glsl|svg)$/.test(entry.name)) {
        h.update(rel + "\0");
        h.update(fs.readFileSync(full));
      }
    }
  };
  const walkPub = (d) => {
    if (!fs.existsSync(d)) return;
    for (const entry of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walkPub(full);
      else {
        const st = fs.statSync(full);
        h.update(`${path.relative(pubDir, full).replace(/\\/g, "/")}:${st.size}:${Math.floor(st.mtimeMs)}\0`);
      }
    }
  };
  walkSrc(srcDir);
  walkPub(pubDir);
  return h.digest("hex").slice(0, 16);
}

const engineHash = hashEngineAndAssets(path.join(STUDIO_ROOT, "src"), path.join(STUDIO_ROOT, "public"));
const slideHash = (comp, extra) =>
  crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        id: comp.id,
        props: comp.defaultProps,
        w: comp.width,
        h: comp.height,
        dur: comp.durationInFrames,
        fps: comp.fps,
        crf,
        engineHash,
        extra,
      })
    )
    .digest("hex")
    .slice(0, 20);

console.log(`\n🎬 Sermon Studio Ultimate Incremental Renderer`);
console.log(
  `   Target: ${explicitPrefix ? `prefix:${explicitPrefix}` : `activeDeck:${activeDeck.deckId}`}  |  Outputs: ${targets.join(", ")}  |  CRF: ${crf}  |  EngineHash: ${engineHash}`
);

const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: ENTRY });
const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });

let rendered = 0;
let skipped = 0;
const slideTimings = [];
const activeSlideSet = new Set(activeDeck.slideIds);

try {
  const allComps = await getCompositions(serveUrl, { puppeteerInstance: browser });

  // 1. Primary 1900x700 Wall Target + Automatic FOH Static PNG Fallbacks
  if (targets.includes("wall")) {
    const wallComps = explicitPrefix
      ? allComps.filter((c) => c.id.startsWith(explicitPrefix))
      : allComps.filter((c) => activeSlideSet.has(c.id));

    if (wallComps.length === 0) {
      throw new Error(
        `0 wall compositions matched ${explicitPrefix ? `prefix "${explicitPrefix}"` : `active deck "${activeDeck.deckId}"`}`
      );
    }

    console.log(`\nWall target (${wallComps.length} slides → ${OUT_BASE}):`);
    for (const comp of wallComps) {
      const mp4Path = path.join(MP4_DIR, `${comp.id}.mp4`);
      const pngPath = path.join(STILLS_DIR, `${comp.id}.png`);
      const hash = slideHash(comp, "wall");

      if (!force && prevCache[comp.id] === hash && nonEmptyFile(mp4Path) && nonEmptyFile(pngPath)) {
        console.log(`  ⚡ SKIP (cached) ${comp.id}`);
        skipped++;
        continue;
      }

      const s0 = Date.now();
      await renderMedia({
        composition: comp,
        serveUrl,
        puppeteerInstance: browser,
        codec: "h264",
        crf,
        concurrency: 12,
        outputLocation: mp4Path,
        imageFormat: "jpeg",
        pixelFormat: "yuv420p",
      });

      const holdFrame = Math.max(0, Math.min(comp.durationInFrames - 1, Math.min(comp.durationInFrames - 10, 180)));
      await renderStill({
        composition: comp,
        serveUrl,
        puppeteerInstance: browser,
        frame: holdFrame,
        output: pngPath,
        imageFormat: "png",
      });

      const elapsedMs = Date.now() - s0;
      nextCache[comp.id] = hash;
      saveCacheAtomically();
      rendered++;
      slideTimings.push({ id: comp.id, target: "wall", elapsedMs, msPerFrame: Number((elapsedMs / comp.durationInFrames).toFixed(2)) });
      const mb = (fs.statSync(mp4Path).size / (1024 * 1024)).toFixed(1);
      console.log(`  ✓ ${comp.id}.mp4 (${mb} MB) + static PNG fallback  [${(elapsedMs / 1000).toFixed(1)}s]`);
    }
  }

  // 2. Opt-In Livestream 1080p ProRes 4444 Alpha Lower-Thirds
  if (targets.includes("livestream")) {
    fs.mkdirSync(LT_DIR, { recursive: true });
    const ltComps = explicitPrefix
      ? allComps.filter((c) => c.id.startsWith(`LT-${explicitPrefix}`))
      : allComps.filter((c) => c.id.startsWith("LT-") && activeSlideSet.has(c.id.slice(3)));

    console.log(`\nLivestream Alpha target (${ltComps.length} ProRes 4444 .mov → ${LT_DIR}):`);
    for (const comp of ltComps) {
      const movPath = path.join(LT_DIR, `${comp.id}.mov`);
      const hash = slideHash(comp, "prores4444");

      if (!force && prevCache[comp.id] === hash && nonEmptyFile(movPath)) {
        console.log(`  ⚡ SKIP (cached) ${comp.id}`);
        skipped++;
        continue;
      }

      const s0 = Date.now();
      await renderMedia({
        composition: comp,
        serveUrl,
        puppeteerInstance: browser,
        codec: "prores",
        proResProfile: "4444",
        imageFormat: "png",
        pixelFormat: "yuva444p10le",
        concurrency: 8,
        outputLocation: movPath,
      });
      const elapsedMs = Date.now() - s0;
      nextCache[comp.id] = hash;
      saveCacheAtomically();
      rendered++;
      slideTimings.push({ id: comp.id, target: "livestream", elapsedMs, msPerFrame: Number((elapsedMs / comp.durationInFrames).toFixed(2)) });
      const mb = (fs.statSync(movPath).size / (1024 * 1024)).toFixed(1);
      console.log(`  ✓ ${comp.id}.mov (${mb} MB ProRes 4444 Alpha)  [${(elapsedMs / 1000).toFixed(1)}s]`);
    }
  }

  // 3. Opt-In Vertical 9:16 Social Cards
  if (targets.includes("social")) {
    fs.mkdirSync(SOCIAL_DIR, { recursive: true });
    const socialComps = explicitPrefix
      ? allComps.filter((c) => c.id.startsWith(`SOCIAL-${explicitPrefix}`))
      : allComps.filter((c) => c.id.startsWith("SOCIAL-") && activeSlideSet.has(c.id.slice(7)));

    console.log(`\nSocial 9:16 target (${socialComps.length} reels → ${SOCIAL_DIR}):`);
    for (const comp of socialComps) {
      const mp4Path = path.join(SOCIAL_DIR, `${comp.id}.mp4`);
      const hash = slideHash(comp, "social");
      if (!force && prevCache[comp.id] === hash && nonEmptyFile(mp4Path)) {
        console.log(`  ⚡ SKIP (cached) ${comp.id}`);
        skipped++;
        continue;
      }
      const s0 = Date.now();
      await renderMedia({
        composition: comp,
        serveUrl,
        puppeteerInstance: browser,
        codec: "h264",
        crf,
        concurrency: 12,
        outputLocation: mp4Path,
        imageFormat: "jpeg",
        pixelFormat: "yuv420p",
      });
      const elapsedMs = Date.now() - s0;
      nextCache[comp.id] = hash;
      saveCacheAtomically();
      rendered++;
      slideTimings.push({ id: comp.id, target: "social", elapsedMs, msPerFrame: Number((elapsedMs / comp.durationInFrames).toFixed(2)) });
      const mb = (fs.statSync(mp4Path).size / (1024 * 1024)).toFixed(1);
      console.log(`  ✓ ${comp.id}.mp4 (${mb} MB)  [${(elapsedMs / 1000).toFixed(1)}s]`);
    }
  }
} finally {
  await browser.close({ silent: true });
}

saveCacheAtomically();
fs.writeFileSync(
  path.join(OUT_BASE, "manifest.json"),
  JSON.stringify(
    {
      renderedAt: new Date().toISOString(),
      deckId: activeDeck.deckId,
      prefix: explicitPrefix,
      engineHash,
      targets,
      slides: explicitPrefix ? undefined : activeDeck.slideIds,
      rendered,
      skipped,
      totalElapsedSec: Number(((Date.now() - t0) / 1000).toFixed(2)),
      slideTimings,
    },
    null,
    2
  ) + "\n"
);

console.log(`\n✅ Done in ${((Date.now() - t0) / 1000).toFixed(1)}s — Rendered: ${rendered}, Cached skips: ${skipped}`);
