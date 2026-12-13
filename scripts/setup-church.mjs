import fs from "node:fs";
import path from "node:path";
import * as p from "@clack/prompts";
import { STUDIO_ROOT, loadChurchConfig } from "./lib/runtime.mjs";

const PRESETS = {
  "ultrawide-1900x700": { width: 1900, height: 700, fps: 30, safeHorizontalPct: 0.23, safeVerticalPct: 0.1 },
  "hd-16x9": { width: 1920, height: 1080, fps: 30, safeHorizontalPct: 0.08, safeVerticalPct: 0.08 },
  "triplewide-3840x1080": { width: 3840, height: 1080, fps: 30, safeHorizontalPct: 0.28, safeVerticalPct: 0.09 },
  "standard-4x3": { width: 1440, height: 1080, fps: 30, safeHorizontalPct: 0.08, safeVerticalPct: 0.08 },
};

const args = process.argv.slice(2);
const flagValue = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const modeFlag = flagValue("mode");
const presetFlag = flagValue("preset");

const current = loadChurchConfig();
const outPath = path.join(STUDIO_ROOT, "church.config.json");

const PLAYBACK_CHOICES = ["play-once-hold-last-frame", "loop", "intro-then-loop"];
const LOOK_CHOICES = ["ember", "midnight", "forest", "plum"];

/**
 * Answer mode — for an assistant that has already interviewed the pastor:
 *   npm run setup:church -- --name="Grace Church" --city="Tulsa, OK" --width=1920 --height=1080 \
 *     --safe-h=0.08 --safe-v=0.08 --translation=NIV --qr=https://grace.church/connect \
 *     --playback=play-once-hold-last-frame --screen-width-ft=16 --back-row-ft=70 --look=midnight
 *     --qr=none (no web address)   --campus=none   --no-extra-screens
 *     --program="ProPresenter 7" --screen-type=projector --notes="volunteer runs slides from the same computer"
 * Only the flags given are changed; everything else in church.config.json is kept.
 */
const ANSWER_FLAGS = ["name", "city", "campus", "width", "height", "fps", "safe-h", "safe-v", "translation", "qr", "playback", "screen-width-ft", "back-row-ft", "look", "min-scripture", "min-statement", "program", "screen-type", "notes"];
const NO_EXTRA_SCREENS = process.argv.includes("--no-extra-screens");
/** "none", "no" or an empty value clears an optional answer. */
const isNone = (value) => ["", "none", "no", "n/a"].includes(String(value).trim().toLowerCase());
if (NO_EXTRA_SCREENS || ANSWER_FLAGS.some((f) => flagValue(f) !== undefined)) {
  const next = structuredClone(current);
  const num = (name, lo, hi) => {
    const raw = flagValue(name);
    if (raw === undefined) return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < lo || n > hi) {
      console.error(`--${name} must be a number between ${lo} and ${hi} (got "${raw}").`);
      process.exit(1);
    }
    return n;
  };
  if (flagValue("name")) next.churchName = flagValue("name").trim();
  if (flagValue("city")) next.city = flagValue("city").trim();
  if (flagValue("campus") !== undefined) next.campusLabel = isNone(flagValue("campus")) ? "" : flagValue("campus").trim().toUpperCase();
  if (flagValue("translation")) next.defaultTranslation = flagValue("translation").trim().toUpperCase();
  if (flagValue("qr") !== undefined) {
    if (isNone(flagValue("qr"))) {
      next.qrUrl = ""; // no web address: a QR slide then stops with a clear message instead of showing a placeholder
    } else if (!/^https?:\/\/\S+\.\S+/.test(flagValue("qr"))) {
      console.error('--qr must be a full web address starting with http:// or https://  (or --qr=none)');
      process.exit(1);
    } else {
      next.qrUrl = flagValue("qr").trim();
    }
  }
  if (NO_EXTRA_SCREENS) next.extraScreens = [];
  // How the room is run. Nothing in the renderer reads these; they are here so the next person
  // (or assistant) does not have to ask again.
  const booth = { ...next.booth };
  if (flagValue("program") !== undefined) booth.program = flagValue("program").trim();
  if (flagValue("screen-type") !== undefined) booth.screenType = flagValue("screen-type").trim();
  if (flagValue("notes") !== undefined) booth.notes = flagValue("notes").trim();
  if (Object.keys(booth).length > 0) next.booth = booth;
  const width = num("width", 320, 16384);
  const height = num("height", 240, 8640);
  if (presetFlag && PRESETS[presetFlag]) {
    next.screenPreset = presetFlag;
    next.screen = { ...next.screen, ...PRESETS[presetFlag] };
  }
  if (width !== undefined || height !== undefined) {
    next.screen = { ...next.screen, width: width ?? next.screen.width, height: height ?? next.screen.height };
    const match = Object.entries(PRESETS).find(([, p]) => p.width === next.screen.width && p.height === next.screen.height);
    next.screenPreset = match ? match[0] : "custom";
    if (match && flagValue("safe-h") === undefined && flagValue("safe-v") === undefined) next.screen = { ...next.screen, ...match[1] };
  }
  const fps = num("fps", 24, 60);
  const safeH = num("safe-h", 0, 0.4);
  const safeV = num("safe-v", 0, 0.3);
  const widthFt = num("screen-width-ft", 2, 300);
  const backRowFt = num("back-row-ft", 5, 600);
  next.screen = {
    ...next.screen,
    ...(fps !== undefined ? { fps } : {}),
    ...(safeH !== undefined ? { safeHorizontalPct: safeH } : {}),
    ...(safeV !== undefined ? { safeVerticalPct: safeV } : {}),
    ...(widthFt !== undefined ? { physicalWidthFt: widthFt } : {}),
    ...(backRowFt !== undefined ? { farthestViewerFt: backRowFt } : {}),
  };
  if (flagValue("playback")) {
    if (!PLAYBACK_CHOICES.includes(flagValue("playback"))) {
      console.error(`--playback must be one of: ${PLAYBACK_CHOICES.join(", ")}`);
      process.exit(1);
    }
    next.proPresenter = { defaultExportMode: "baked-h264", loopHoldSeconds: 10, ...next.proPresenter, playbackBehavior: flagValue("playback"), useHoldLoops: flagValue("playback") !== "play-once-hold-last-frame" };
  }
  if (flagValue("look")) {
    if (!LOOK_CHOICES.includes(flagValue("look"))) {
      console.error(`--look must be one of: ${LOOK_CHOICES.join(", ")}`);
      process.exit(1);
    }
    next.series = { kit: "paper-ink", ...next.series, variant: flagValue("look") };
  }
  const minScripture = num("min-scripture", 12, 400);
  const minStatement = num("min-statement", 12, 400);
  if (minScripture !== undefined || minStatement !== undefined) {
    next.typography = { ...next.typography, ...(minScripture !== undefined ? { scripture: Math.round(minScripture) } : {}), ...(minStatement !== undefined ? { statement: Math.round(minStatement) } : {}) };
  }
  if (modeFlag && ["sunday", "creative", "all"].includes(modeFlag)) next.studioMode = modeFlag;
  fs.writeFileSync(outPath, `${JSON.stringify(next, null, 2)}\n`);
  const saved = [
    `${next.screen.width}×${next.screen.height} at ${next.screen.fps ?? 30} fps`,
    `safe margins ${Math.round(next.screen.safeHorizontalPct * 100)}% sides / ${Math.round(next.screen.safeVerticalPct * 100)}% top and bottom`,
    `translation ${next.defaultTranslation}`,
    `booth: ${next.proPresenter?.playbackBehavior ?? "play-once-hold-last-frame"}`,
    `look: ${next.series?.variant ?? "not chosen"}`,
    next.screen.physicalWidthFt && next.screen.farthestViewerFt ? `screen ${next.screen.physicalWidthFt} ft wide, back row ${next.screen.farthestViewerFt} ft` : "room size not given",
    next.typography?.scripture ? `smallest scripture ${next.typography.scripture}px` : "smallest scripture: from room size or the default",
    next.qrUrl ? `QR address ${next.qrUrl}` : "no QR address",
    `${(next.extraScreens ?? []).length} extra screen(s)`,
  ];
  console.log(`✓ church.config.json saved for ${next.churchName}`);
  for (const line of saved) console.log(`    ${line}`);
  console.log("  Next: npm run screen:test   (put the test pattern on the real screen and check it)");
  process.exit(0);
}

// Fast non-interactive mode toggle (e.g. `npm run studio:sunday`)
if (modeFlag && !presetFlag) {
  if (!["sunday", "creative", "all"].includes(modeFlag)) {
    console.error("Invalid --mode. Choose sunday | creative | all.");
    process.exit(1);
  }
  current.studioMode = modeFlag;
  fs.writeFileSync(outPath, JSON.stringify(current, null, 2) + "\n");
  console.log(`✓ church.config.json studioMode → "${modeFlag}"`);
  process.exit(0);
}

if (presetFlag && PRESETS[presetFlag]) {
  current.screenPreset = presetFlag;
  current.screen = PRESETS[presetFlag];
  if (modeFlag && ["sunday", "creative", "all"].includes(modeFlag)) {
    current.studioMode = modeFlag;
  }
  fs.writeFileSync(outPath, JSON.stringify(current, null, 2) + "\n");
  console.log(`✓ church.config.json updated → preset=${presetFlag} (${current.screen.width}×${current.screen.height})`);
  process.exit(0);
}

p.intro("Sermon Studio — church setup");

const churchName = await p.text({
  message: "Church name:",
  initialValue: current.churchName,
  validate: (v) => (!v?.trim() ? "Enter a church name" : undefined),
});
if (p.isCancel(churchName)) process.exit(0);

const city = await p.text({
  message: "City / State:",
  initialValue: current.city,
});
if (p.isCancel(city)) process.exit(0);

const campusLabel = await p.text({
  message: "Short campus badge (e.g. SAMPLE, MAIN CAMPUS):",
  initialValue: current.campusLabel,
});
if (p.isCancel(campusLabel)) process.exit(0);

const screenPreset = await p.select({
  message: "Primary sanctuary screen resolution:",
  initialValue: current.screenPreset,
  options: [
    { value: "ultrawide-1900x700", label: "Ultra-Wide LED Wall (1900×700 · 23%/10% wings)" },
    { value: "hd-16x9", label: "Standard 16:9 HD Projector / LED (1920×1080 · 8% margin)" },
    { value: "triplewide-3840x1080", label: "Triple-Wide Environmental Wall (3840×1080 · 28%/9% wings)" },
    { value: "standard-4x3", label: "Classic 4:3 Sanctuary Screen (1440×1080 · 8% margin)" },
    { value: "custom", label: "Custom pixel dimensions & safe margins" },
  ],
});
if (p.isCancel(screenPreset)) process.exit(0);

let screen = screenPreset === "custom" ? { ...current.screen } : { ...PRESETS[screenPreset] };
if (screenPreset === "custom") {
  const w = Number(await p.text({ message: "Canvas width (px):", initialValue: String(current.screen.width) }));
  const h = Number(await p.text({ message: "Canvas height (px):", initialValue: String(current.screen.height) }));
  const sh = Number(await p.text({ message: "Left/Right safe margin % (0.05 to 0.35):", initialValue: String(current.screen.safeHorizontalPct) }));
  const sv = Number(await p.text({ message: "Top/Bottom safe margin % (0.05 to 0.25):", initialValue: String(current.screen.safeVerticalPct) }));
  screen = { width: w || 1920, height: h || 1080, fps: 30, safeHorizontalPct: sh || 0.08, safeVerticalPct: sv || 0.08 };
}

const defaultTranslation = await p.select({
  message: "Default Bible translation label:",
  initialValue: current.defaultTranslation,
  options: [
    { value: "ESV", label: "ESV" },
    { value: "NIV", label: "NIV" },
    { value: "NLT", label: "NLT" },
    { value: "CSB", label: "CSB" },
    { value: "BSB", label: "BSB (Public Domain)" },
    { value: "KJV", label: "KJV (Public Domain)" },
  ],
});
if (p.isCancel(defaultTranslation)) process.exit(0);

const qrUrl = await p.text({
  message: "Default Connect / Story QR URL:",
  initialValue: current.qrUrl,
});
if (p.isCancel(qrUrl)) process.exit(0);

const studioMode = await p.select({
  message: "Remotion Studio sidebar mode:",
  initialValue: current.studioMode,
  options: [
    { value: "sunday", label: "Sunday Fast Mode (Active Deck + Photorealistic Plates only — fastest boot)" },
    { value: "creative", label: "Creative Mode (Active Deck + Complex 30s + Photorealistic Plates)" },
    { value: "all", label: "Full Library Mode (Everything including 50-Design Anthology & Samples)" },
  ],
});
if (p.isCancel(studioMode)) process.exit(0);

const playbackBehavior = await p.select({
  message: "When a slide clip reaches its end, what does your presentation software do?",
  initialValue: current.proPresenter?.playbackBehavior ?? "play-once-hold-last-frame",
  options: [
    { value: "play-once-hold-last-frame", label: "Stops and holds the last frame (most common; ProPresenter 'Stop' / 'Hold')" },
    { value: "loop", label: "Loops the clip until the next slide" },
    { value: "intro-then-loop", label: "We cue two clips per slide: an intro, then a loop" },
  ],
});
if (p.isCancel(playbackBehavior)) process.exit(0);

const widthFtRaw = await p.text({ message: "How wide is the lit screen, in feet? (leave blank if unsure)", initialValue: current.screen?.physicalWidthFt ? String(current.screen.physicalWidthFt) : "" });
if (p.isCancel(widthFtRaw)) process.exit(0);
const backRowRaw = await p.text({ message: "How far is the back row from the screen, in feet? (leave blank if unsure)", initialValue: current.screen?.farthestViewerFt ? String(current.screen.farthestViewerFt) : "" });
if (p.isCancel(backRowRaw)) process.exit(0);
const widthFt = Number(widthFtRaw);
const backRowFt = Number(backRowRaw);
if (widthFt > 0) screen.physicalWidthFt = widthFt;
if (backRowFt > 0) screen.farthestViewerFt = backRowFt;

const nextConfig = {
  // Keep everything already in the file (extra screens, series look, minimum sizes…)
  ...current,
  churchName: String(churchName).trim(),
  city: String(city).trim(),
  campusLabel: String(campusLabel).trim().toUpperCase(),
  defaultTranslation: String(defaultTranslation),
  qrUrl: String(qrUrl).trim(),
  screenPreset,
  screen,
  studioMode,
  proPresenter: {
    defaultExportMode: "baked-h264",
    loopHoldSeconds: 10,
    ...current.proPresenter,
    playbackBehavior: String(playbackBehavior),
    useHoldLoops: playbackBehavior !== "play-once-hold-last-frame",
  },
};

fs.writeFileSync(outPath, JSON.stringify(nextConfig, null, 2) + "\n");
p.outro(`Saved church.config.json for ${nextConfig.churchName} (${screen.width}×${screen.height}). Next: \`npm run screen:test\` and put the test pattern on the real screen.`);
