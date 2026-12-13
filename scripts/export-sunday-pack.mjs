import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderMedia, renderStill } from "@remotion/renderer";
import { createBrowserLogFilter } from "./lib/browser-log.mjs";
import { getActiveDeckInfo } from "./lib/active-deck.mjs";
import { buildContactSheet } from "./lib/contactSheet.mjs";
import { STUDIO_ROOT, detectConcurrency, loadChurchConfig, studioChromiumOptions } from "./lib/runtime.mjs";
import { resolvePlayback, verifyClip } from "./lib/verify.mjs";

/**
 * Booth-Ready Sunday Handoff Exporter
 *   npm run export:sunday [-- --playback=play-once-hold-last-frame|loop|intro-then-loop] [-- --alpha]
 *                         [-- --stills-only] [-- --screen=<id>] [-- --prefix=PEACE-] [-- --force] [-- --out=<folder>]
 *
 * Playback (how the booth software plays each slide) comes from `church.config.json`
 * (`proPresenter.playbackBehavior`) unless `--playback=` is given:
 *   - play-once-hold-last-frame  one clip per slide: the entrance plays once, the software holds the final frame.
 *   - loop                       one clip per slide that starts already settled and loops without a jump
 *                                (`--hold-loops` is a shortcut). Use when the software loops media.
 *   - intro-then-loop            two clips per slide: `NNa-…-Intro` then `NNb-…-HoldLoop` (`--intro-loop` is a shortcut).
 *
 * What this script guarantees, and checks on the finished files rather than assuming:
 *   - every slide of the active deck is present (a missing composition stops the run);
 *   - every clip has the exact frame count, size and frame rate, and decodes cleanly;
 *   - looping clips do not jump at the loop point, and hold-last-frame clips end settled (reported as warnings);
 *   - failed renders are retried once, then reported, and the process exits non-zero;
 *   - clips from earlier runs that are no longer part of the deck are moved to `_stale/`.
 *   - `npm run deck:lint` runs first and a failing deck is not exported (`--skip-lint` to override).
 * A per-slide cache (`.render-cache.json`) skips unchanged slides; cached files are re-verified.
 */
const args = process.argv.slice(2);
const alphaMode = args.includes("--alpha");
const playbackArg =
  args.find((a) => a.startsWith("--playback="))?.split("=")[1] ??
  (args.includes("--intro-loop") ? "intro-then-loop" : args.includes("--hold-loops") ? "loop" : undefined);
const force = args.includes("--force");
const prefix = args.find((a) => a.startsWith("--prefix="))?.split("=")[1] ?? "";
const screenId = args.find((a) => a.startsWith("--screen="))?.split("=")[1] ?? "";
const outFlag = args.find((a) => a.startsWith("--out="))?.split("=")[1];
const dryRun = args.includes("--dry-run") || args.includes("--stills-only");
const introSeconds = Number(args.find((a) => a.startsWith("--intro-sec="))?.split("=")[1] ?? 3.5);

const config = loadChurchConfig();
let playback;
try {
  playback = resolvePlayback(config, playbackArg);
} catch (err) {
  console.error(`✗ ${err.message}`);
  process.exit(1);
}
const introLoopMode = playback === "intro-then-loop";
const activeDeck = getActiveDeckInfo();
const concurrency = detectConcurrency(12);

// The deck check runs first: leftover "(slide)" marks, placeholder text, sample copy and the
// studio's own design rules. A real export stops on errors; a stills-only preview just shows them.
if (!args.includes("--skip-lint")) {
  const lint = spawnSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/lint-deck.mjs")], { encoding: "utf8" });
  if (lint.status !== 0) {
    const problems = `${lint.stdout ?? ""}${lint.stderr ?? ""}`.split("\n").filter((l) => /✗|⚠/.test(l));
    console.error(`\nDeck check (npm run deck:lint) found problems in ${activeDeck.deckId}:`);
    for (const line of problems.length ? problems : [`  (exit code ${lint.status})`]) console.error(line);
    if (!dryRun) {
      console.error("\n✗ Nothing was exported. Fix the ✗ lines above and export again. (Only if you are certain they are wrong: add --skip-lint.)\n");
      process.exit(1);
    }
    console.error("\n  (stills-only preview continues; a full export would stop here)\n");
  }
}

const targetScreen = screenId
  ? (config.extraScreens ?? []).find((s) => s.id === screenId)
  : config.screen;

if (screenId && !targetScreen) {
  const known = (config.extraScreens ?? []).map((s) => s.id).join(", ") || "(none configured)";
  console.error(`Unknown --screen=${screenId}. Available extraScreens in church.config.json: ${known}`);
  process.exit(1);
}

// Each deck gets its own folder (named after the deck) so one Sunday's clips never mix with another's.
const deckFolder = String(activeDeck.deckId ?? "sunday-handoff").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
const outArg = (outFlag ?? (screenId ? `${deckFolder}-${screenId}` : deckFolder)).replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^\.+/, "");
const OUT_DIR = path.join(STUDIO_ROOT, "out/sunday-pack", outArg || "sunday-handoff");
const THUMB_DIR = path.join(OUT_DIR, "thumbs");
const CACHE_FILE = path.join(OUT_DIR, ".render-cache.json");
fs.mkdirSync(THUMB_DIR, { recursive: true });

const prevCache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, "utf8")) : {};
const nextCache = { ...prevCache };

function saveCacheAtomically() {
  const tmp = `${CACHE_FILE}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(nextCache, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, CACHE_FILE);
}

function nonEmptyFile(p) {
  try {
    return fs.existsSync(p) && fs.statSync(p).size > 1024;
  } catch {
    return false;
  }
}

function hashEngineAndAssets(srcDir, pubDir) {
  const h = crypto.createHash("sha256");
  // `decks` is covered per slide (each slide's props are part of its own hash). `samples` is NOT
  // excluded: Sunday decks mount scenes from it through `src/bespoke/registry.ts`.
  const excludedDirs = new Set(["decks", "anthology"]);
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
  // Screen sizes, safe-box margins and playback settings change the picture too; so does the toolchain.
  for (const extra of ["church.config.json", "package-lock.json"]) {
    const full = path.join(STUDIO_ROOT, extra);
    if (fs.existsSync(full)) {
      h.update(extra + "\0");
      h.update(fs.readFileSync(full));
    }
  }
  return h.digest("hex").slice(0, 16);
}

const engineHash = hashEngineAndAssets(path.join(STUDIO_ROOT, "src"), path.join(STUDIO_ROOT, "public"));
const computeSlideHash = (comp, modeTag) =>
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
        engineHash,
        modeTag,
      })
    )
    .digest("hex")
    .slice(0, 20);

console.log(
  `Preparing Sunday Booth Handoff Pack for ${config.churchName} (${targetScreen.width}×${targetScreen.height}${screenId ? ` · ${screenId}` : ""})...`
);
console.log(`  Active deck: ${activeDeck.deckId} (${activeDeck.slideIds.length} slides)`);
console.log(`  Codec mode:  ${alphaMode ? "ProRes 4444 Alpha (.mov)" : "Baked H.264 (.mp4, CRF 18)"}`);
const PLAYBACK_LABEL = {
  "play-once-hold-last-frame": "Single clip — plays once, booth holds the last frame",
  loop: "Single clip — starts settled, loops seamlessly",
  "intro-then-loop": `Two clips — intro (${introSeconds}s) then seamless hold loop`,
};
console.log(`  Booth mode:  ${PLAYBACK_LABEL[playback]}`);
console.log(`  Concurrency: ${concurrency} threads | EngineHash: ${engineHash}`);

const t0 = Date.now();
const serveUrl = await bundle({
  entryPoint: path.join(STUDIO_ROOT, "src/index.ts"),
  webpackOverride: (cfg) => cfg,
});
const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });
const browserLog = createBrowserLogFilter();

const rows = [];
const failures = [];
const warnings = [];
const expectedOutputs = new Set();
let renderedClips = 0;
let cachedSkips = 0;

/** A copy of the composition whose component actually receives `extra` as props.
 *  (Props passed only to renderMedia() reach getInputProps(), not the component.) */
const withProps = (comp, extra) => {
  const props = { ...(comp.props ?? comp.defaultProps ?? {}), ...extra };
  return { ...comp, props, defaultProps: props };
};

try {
  const allComps = await getCompositions(serveUrl, { puppeteerInstance: browser, inputProps: {}, onBrowserLog: browserLog.onBrowserLog });
  const expectedIds = screenId
    ? activeDeck.slideIds.map((id) => `SCREEN-${screenId}-${id}`)
    : activeDeck.slideIds;
  const compById = new Map(allComps.map((c) => [c.id, c]));

  const missingIds = prefix ? [] : expectedIds.filter((id) => !compById.has(id));
  if (missingIds.length > 0) {
    console.error(
      `\n✗ ${missingIds.length} slide(s) of the active deck have no composition, so the pack would be short:\n` +
        missingIds.map((id) => `    - ${id}`).join("\n") +
        `\n  Fix the deck (ids must be plain string literals) or src/Root.tsx, then run again.`
    );
    process.exit(1);
  }

  // With --screen, a prefix selects among THAT screen's compositions (never the main wall's).
  const idPrefix = screenId ? `SCREEN-${screenId}-${prefix}` : prefix;
  const targetComps = prefix
    ? allComps.filter((c) => c.id.startsWith(idPrefix))
    : expectedIds.map((id) => compById.get(id));

  if (targetComps.length === 0) {
    console.error("No matching Sunday compositions found. Check activeDeck.ts or --prefix / --screen.");
    process.exit(1);
  }

  console.log(`Found ${targetComps.length} Sunday slide(s).\n`);

  async function encodeClip(comp, outputLocation, frameRange) {
    const inputProps = comp.props ?? comp.defaultProps ?? {};
    if (alphaMode) {
      await renderMedia({
        composition: comp,
        serveUrl,
        puppeteerInstance: browser,
        onBrowserLog: browserLog.onBrowserLog,
        inputProps,
        frameRange,
        codec: "prores",
        proResProfile: "4444",
        imageFormat: "png",
        pixelFormat: "yuva444p10le",
        concurrency,
        outputLocation,
      });
    } else {
      await renderMedia({
        composition: comp,
        serveUrl,
        puppeteerInstance: browser,
        onBrowserLog: browserLog.onBrowserLog,
        inputProps,
        frameRange,
        codec: "h264",
        crf: 18,
        imageFormat: "jpeg",
        pixelFormat: "yuv420p",
        concurrency,
        outputLocation,
      });
    }
  }

  const firstLine = (err) => String(err?.message ?? err).split("\n")[0].slice(0, 320);
  const isContentError = (message) => message.includes("TEXT DOES NOT FIT");

  /** Renders (or reuses) one clip, verifies the finished file, retries once, records the outcome. */
  async function produceClip({ comp, file, frameRange, cacheKey, hash, playbackKind }) {
    const outPath = path.join(OUT_DIR, file);
    expectedOutputs.add(file);
    const expected = {
      frames: frameRange ? frameRange[1] - frameRange[0] + 1 : comp.durationInFrames,
      width: comp.width,
      height: comp.height,
      fps: comp.fps,
      playback: playbackKind,
    };

    if (!force && prevCache[cacheKey] === hash && nonEmptyFile(outPath)) {
      const cached = await verifyClip(outPath, expected);
      if (cached.ok) {
        cachedSkips++;
        for (const w of cached.warnings) warnings.push(`${file} ${w}`);
        console.log(`  ⚡ SKIP (cached, verified) ${file}${cached.warnings.length ? "  ⚠ see warnings" : ""}`);
        return true;
      }
      console.log(`  ↻ cached ${file} failed verification (${cached.errors.join("; ")}) — rendering again`);
    }

    let lastProblem = "";
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await encodeClip(comp, outPath, frameRange);
        const result = await verifyClip(outPath, expected);
        if (result.ok) {
          nextCache[cacheKey] = hash;
          saveCacheAtomically();
          renderedClips++;
          for (const w of result.warnings) warnings.push(`${file} ${w}`);
          console.log(`  ✓ ${file} (${expected.frames} frames, verified)${result.warnings.length ? "  ⚠ see warnings" : ""}`);
          return true;
        }
        lastProblem = result.errors.join("; ");
      } catch (err) {
        lastProblem = firstLine(err);
        // A slide whose text does not fit fails the same way every time: no point retrying.
        if (isContentError(lastProblem)) break;
      }
      console.log(`  … ${file}: ${lastProblem}${attempt === 1 ? " — retrying once" : ""}`);
    }
    delete nextCache[cacheKey];
    saveCacheAtomically();
    fs.rmSync(outPath, { force: true }); // never leave a bad file where a good one is expected
    failures.push(`${file}: ${lastProblem}`);
    console.log(`  ✗ FAILED ${file}`);
    return false;
  }

  for (let i = 0; i < targetComps.length; i++) {
    const comp = targetComps[i];
    const cleanId = screenId ? comp.id.replace(`SCREEN-${screenId}-`, "") : comp.id;
    const num = String(i + 1).padStart(2, "0");
    const ext = alphaMode ? "mov" : "mp4";
    const thumbFile = `${num}-${cleanId}.png`;
    const thumbPath = path.join(THUMB_DIR, thumbFile);
    const baseProps = comp.defaultProps ?? {};

    const modeTag = `${alphaMode ? "alpha" : "h264"}:${introLoopMode ? `introloop-${introSeconds}` : playback}`;
    const hash = computeSlideHash(comp, modeTag);

    const singleFile = `${num}-${cleanId}.${ext}`;
    const introFile = `${num}a-${cleanId}-Intro.${ext}`;
    const holdFile = `${num}b-${cleanId}-HoldLoop.${ext}`;
    let slideOk = true;

    const thumbCached = !force && prevCache[`thumb:${comp.id}`] === hash && nonEmptyFile(thumbPath);
    let thumbProblem = "";
    if (!thumbCached) {
      try {
        await renderStill({
          composition: comp,
          serveUrl,
          puppeteerInstance: browser,
          onBrowserLog: browserLog.onBrowserLog,
          frame: Math.min(180, comp.durationInFrames - 1),
          output: thumbPath,
          imageFormat: "png",
        });
        nextCache[`thumb:${comp.id}`] = hash;
        saveCacheAtomically();
      } catch (err) {
        thumbProblem = firstLine(err);
      }
    }

    if (thumbProblem) {
      // The slide itself cannot be drawn (usually text that is too long): report it and move on.
      slideOk = false;
      failures.push(`${num}-${cleanId}: ${thumbProblem}`);
      console.log(`  ✗ FAILED ${num}-${cleanId}: ${thumbProblem}`);
    } else if (!dryRun) {
      if (introLoopMode) {
        const introEnd = Math.min(comp.durationInFrames - 1, Math.max(30, Math.round(introSeconds * comp.fps) - 1));
        const a = await produceClip({ comp, file: introFile, frameRange: [0, introEnd], cacheKey: `clip-intro:${comp.id}`, hash, playbackKind: "intro" });
        const b = await produceClip({ comp: withProps(comp, { holdOnly: true }), file: holdFile, cacheKey: `clip-hold:${comp.id}`, hash, playbackKind: "loop" });
        slideOk = a && b;
      } else if (playback === "loop") {
        slideOk = await produceClip({ comp: withProps(comp, { holdOnly: true }), file: singleFile, cacheKey: `clip:${comp.id}`, hash, playbackKind: "loop" });
      } else {
        slideOk = await produceClip({ comp, file: singleFile, cacheKey: `clip:${comp.id}`, hash, playbackKind: "play-once-hold-last-frame" });
      }
    } else {
      console.log(`  ✓ ${thumbFile} (thumbnail QA — stills-only)`);
    }

    rows.push({
      num,
      id: cleanId,
      fileName: introLoopMode ? `${introFile}  →  ${holdFile}` : singleFile,
      ok: slideOk,
      boothBehavior: introLoopMode
        ? "Cue A: play once, go to next at 0s → Cue B: loop"
        : playback === "loop"
          ? "Loop (starts settled — let the software dissolve between slides)"
          : "Play once and hold the last frame — do NOT loop",
      thumb: `thumbs/${thumbFile}`,
      layout: baseProps.layout ?? "custom",
      reference: baseProps.reference ?? "",
      cueText: [baseProps.headline, baseProps.body, ...(Array.isArray(baseProps.lines) ? baseProps.lines : [])]
        .filter(Boolean)
        .join(" ")
        .slice(0, 140),
    });
  }
} finally {
  await browser.close({ silent: true });
  browserLog.report();
}

// Clips left over from earlier runs (renamed, removed or re-ordered slides, or another playback mode)
// would sit next to the current ones and get loaded by mistake. Move them aside; never delete.
if (!dryRun && !prefix) {
  const stale = fs
    .readdirSync(OUT_DIR)
    .filter((f) => /\.(mp4|mov)$/i.test(f) && !expectedOutputs.has(f));
  if (stale.length > 0) {
    const staleDir = path.join(OUT_DIR, "_stale");
    fs.mkdirSync(staleDir, { recursive: true });
    for (const f of stale) fs.renameSync(path.join(OUT_DIR, f), path.join(staleDir, f));
    console.log(`\n↪ Moved ${stale.length} clip(s) from earlier runs into _stale/: ${stale.slice(0, 4).join(", ")}${stale.length > 4 ? ", …" : ""}`);
  }
}

const cueHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Sunday Cue Sheet — ${config.churchName}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #101216; color: #f4f1ea; margin: 0; padding: 32px; }
  header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #2b2f38; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { margin: 0; font-size: 24px; }
  .meta { color: #b5bcc9; font-size: 14px; margin-top: 4px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 18px; }
  .card { background: #181c23; border: 1px solid #2b313d; border-radius: 12px; overflow: hidden; }
  .card img { width: 100%; display: block; background: #000; }
  .info { padding: 14px 16px; }
  .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
  .num { font-weight: 700; color: #f0c975; font-family: ui-monospace, monospace; }
  .tag { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #9ea8ba; background: #232934; padding: 3px 8px; border-radius: 999px; }
  .file { font-family: ui-monospace, monospace; font-size: 12px; color: #c7d0df; margin-bottom: 4px; }
  .behavior { font-size: 11px; color: #8fd9a8; margin-bottom: 8px; }
  .cue { font-size: 13px; color: #e4e0d8; line-height: 1.4; }
  @media print { body { background: #fff; color: #111; } .card { break-inside: avoid; border-color: #ccc; background: #fff; } .cue, .file, .meta, .behavior { color: #333; } }
</style>
</head>
<body>
  <header>
    <div>
      <h1>Sunday Media Cue Sheet — ${config.churchName}${screenId ? ` (${screenId})` : ""}</h1>
      <div class="meta">Canvas: ${targetScreen.width}×${targetScreen.height} @ ${targetScreen.fps}fps · Format: ${alphaMode ? "ProRes 4444 Alpha (.mov)" : "H.264 (.mp4)"} · Playback: ${PLAYBACK_LABEL[playback]}</div>
    </div>
    <div class="meta">${rows.length} Slides · Generated ${new Date().toLocaleDateString()}</div>
  </header>
  <div class="grid">
    ${rows
      .map(
        (r) => `<div class="card">
      <img src="${r.thumb}" alt="${r.id}" />
      <div class="info">
        <div class="top"><span class="num">#${r.num}${r.ok === false ? " — RENDER FAILED" : ""}</span><span class="tag">${r.layout}</span></div>
        <div class="file">${r.fileName}</div>
        <div class="behavior">${r.boothBehavior}</div>
        <div class="cue">${r.reference ? `<strong>${r.reference}</strong> — ` : ""}${r.cueText || r.id}</div>
      </div>
    </div>`
      )
      .join("\n")}
  </div>
</body>
</html>`;

const cuePath = path.join(OUT_DIR, "SUNDAY-CUE-SHEET.html");
// A stills-only run makes no clips, so a cue sheet listing clip files would be wrong. Leave any
// cue sheet from a real export alone.
if (!dryRun) fs.writeFileSync(cuePath, cueHtml);

const qaSheetPath = path.join(OUT_DIR, "SUNDAY-QA-SHEET.jpg");
const tileW = 640;
const tileH = Math.round((targetScreen.height / targetScreen.width) * tileW);
// A slide that could not be drawn has no thumbnail; it is listed under failures instead.
const sheetStills = rows.map((r) => path.join(OUT_DIR, r.thumb)).filter((p) => nonEmptyFile(p));
await buildContactSheet({
  stillPaths: sheetStills,
  outPath: qaSheetPath,
  cols: Math.max(1, Math.min(3, sheetStills.length)),
  tileWidth: tileW,
  tileHeight: tileH,
});

console.log(`\nFinished in ${((Date.now() - t0) / 1000).toFixed(1)}s (rendered: ${renderedClips}, reused from cache: ${cachedSkips}, failed: ${failures.length})`);
console.log(`Sunday QA Contact Sheet → ${qaSheetPath}`);
if (!dryRun) console.log(`Sunday Cue Sheet        → ${cuePath}`);
else console.log("\nStills only: no clips were made. This is a preview to look at, not a pack to hand over. For the pack, run:  npm run export:sunday");

if (warnings.length > 0) {
  console.log(`\n⚠ ${warnings.length} warning(s) — look at these clips before Sunday:`);
  for (const w of warnings) console.log(`   - ${w}`);
}
if (failures.length > 0) {
  console.error(`\n✗ ${failures.length} clip(s) FAILED and are NOT in the pack:`);
  for (const f of failures) console.error(`   - ${f}`);
  process.exit(1);
}
if (!dryRun) console.log(`\n✓ Every clip verified: frame count, size, frame rate and a clean decode.`);
