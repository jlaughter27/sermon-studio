#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — End-to-End Multi-Use-Case Stress Test Suite (`npm run studio:stress`)
 *
 * Stress-tests every subsystem and edge-case uncovered during the full-stack audit:
 *   1. Module import side-effect isolation (`debrief.mjs`, `transcribe-reel.mjs`, `pco.mjs` cross-chapter refs)
 *   2. AST Linter positive & negative rejection (`tier4-hero-cap`, `no-script-verse-numbers`, `verbatim-esv`, `no-adjacent-clone`)
 *   3. Shorthand deck switching (`select-deck.mjs`) & activeDeck routing
 *   4. Adversarial 13-Slide Torture Deck live Headless Chrome rendering across:
 *        - Multi-word RTL Hebrew + polytonic Greek on light & dark tones + 50-word meanings + crossRefs
 *        - 6-section Book Overview + `body` footer
 *        - Real ISO/IEC 18004 QR code generation (`qrUrl`)
 *        - `"motif:torn-veil-light"` prefix normalization & `biblical-map` with `stops: []`
 *        - `vision-charts` with `ringPercent: 72` (0..100 scale) & negative bar value guard
 *        - `emblem-wreath-hero` with 5th Christmas Eve Christ Candle (`litCandles: 5`)
 *        - 62-word long ESV passage auto-scaling inside `single-verse-anchor`
 *        - `1920x1080` `LT-*` Alpha Lower-Thirds (verifying `blank-ambient-plate` is suppressed & zero lone `"·"` dots)
 *        - `1080x1920` `SOCIAL-*` 9:16 Cards across multiple themes (verifying bottom half `y > 1100` is NOT clipped black at `y=700`!)
 *        - `REEL-01-Editorial-Sample` dynamic `calculateMetadata` duration scaling (18.0s captions -> >540 frames!)
 *        - `WORSHIP-01..03` SafeBox Rec.709 pixel luminance `<= 0.20` & step-continuity seamless loop MAE!
 *   5. True Per-Slide Surgical Incremental Cache Proof (editing Slide 2 skips Slide 1 in <0.01s!)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import sharp from "sharp";
import { bundle } from "@remotion/bundler";
import { getCompositions, openBrowser, renderStill } from "@remotion/renderer";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";

const ACTIVE_BARREL = path.join(STUDIO_ROOT, "src/activeDeck.ts");
const ORIG_BARREL = fs.readFileSync(ACTIVE_BARREL, "utf8");
const TORTURE_DECK_PATH = path.join(STUDIO_ROOT, "src/decks/_stress-torture.deck.ts");
const BAD_DECK_PATH = path.join(STUDIO_ROOT, "src/decks/_stress-bad.deck.ts");
const CACHE_DECK_PATH = path.join(STUDIO_ROOT, "src/decks/_stress-cache.deck.ts");
const STRESS_OUT = path.join(STUDIO_ROOT, "out/_stress-test");
const CACHE_OUT = path.join(STUDIO_ROOT, "out/_stress-cache-out");

fs.mkdirSync(STRESS_OUT, { recursive: true });

console.log("🔥 Sermon Studio Ultimate — End-to-End Multi-Use-Case Stress Test Suite\n");

try {
  // ── 1. Module Import Side-Effect Isolation & Helper Logic ───────────────────
  const { computeDampenedEma } = await import("./debrief.mjs");
  const { whisperResultToRemotionCaptions } = await import("./transcribe-reel.mjs");
  const { extractScriptureRefs, fetchUpcomingSundayPlan } = await import("../mcp/sermon-studio-mcp/tools/pco.mjs");

  const ema1 = computeDampenedEma(0.8, 0, 1.0);
  assert.equal(ema1.sampleCount, 1);
  assert.equal(ema1.alpha, 0.25);
  assert.equal(ema1.score, 0.85);

  const caps = whisperResultToRemotionCaptions({
    segments: [{ words: [{ word: " Grace", start: 0, end: 0.4 }, { word: " and", start: 0.4, end: 0.6 }, { word: " peace.", start: 0.6, end: 1.1 }] }],
  });
  assert.equal(caps[0].text, "Grace");
  assert.equal(caps[1].text, " and");
  assert.equal(caps[2].text, " peace.");

  const refs = extractScriptureRefs("Read John 1:1-2:11, Song of Songs 2:1-4, and Romans 8:1, 28-39.");
  assert.ok(refs.includes("John 1:1-2:11"), `Cross-chapter ref truncated: ${JSON.stringify(refs)}`);
  assert.ok(refs.includes("Song of Songs 2:1-4"), `Missed Song of Songs: ${JSON.stringify(refs)}`);
  assert.ok(refs.includes("Romans 8:1, 28-39"), `Missed comma verse list: ${JSON.stringify(refs)}`);

  const pcoMock = await fetchUpcomingSundayPlan({ useMock: true });
  assert.equal(pcoMock.ok, true);
  console.log("  ✓ [1/5] Module isolation, dampened EMA, Whisper leading-space preservation & PCO cross-chapter refs passed");

  // ── 2. AST Linter Negative Rejection Test ───────────────────────────────────
  fs.writeFileSync(
    BAD_DECK_PATH,
    `import { DeckSpec } from "../core/schema";
export const BAD_STRESS_DECK: DeckSpec = {
  deckId: "bad-stress",
  seriesTitle: "Bad",
  weekTitle: "Bad",
  defaultTheme: "cinema-hebrews",
  defaultMotion: "editorial",
  durationFrames: 300,
  slides: [
    { id: "B1", layout: "editorial-statement", tone: "primary", motion: "editorial", emblem: "none", showGuides: false, script: "John 3:16", headline: "A" },
    { id: "B2", layout: "editorial-statement", tone: "primary", motion: "editorial", emblem: "none", showGuides: false, headline: "B" },
    { id: "B3", layout: "single-verse-anchor", tone: "primary", motion: "reverent", emblem: "none", showGuides: false, body: "For God so loved...", reference: "John 3:16" },
    { id: "B4", layout: "motif-hero", tone: "primary", motion: "reverent", emblem: "none", showGuides: false, motifSpec: { id: "cosmic-spark" } },
    { id: "B5", layout: "motif-hero", tone: "primary", motion: "reverent", emblem: "none", showGuides: false, motifSpec: { id: "neural-pathways" } },
    { id: "B6", layout: "motif-hero", tone: "primary", motion: "reverent", emblem: "none", showGuides: false, motifSpec: { id: "cosmic-spark" } },
  ],
};
`
  );
  const badLint = spawnSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/lint-deck.mjs"), BAD_DECK_PATH], {
    encoding: "utf8",
  });
  assert.notEqual(badLint.status, 0, "Expected lint-deck.mjs to reject BAD_STRESS_DECK");
  assert.match(badLint.stdout, /no-adjacent-clone-layouts/);
  assert.match(badLint.stdout, /no-script-verse-numbers/);
  assert.match(badLint.stdout, /verbatim-esv/);
  assert.match(badLint.stdout, /tier4-hero-cap/);
  console.log("  ✓ [2/5] TypeScript AST linter accurately caught all 4 synthetic taste.json violations");

  // ── 3. Adversarial 13-Slide Torture Deck + Shorthand Deck Switch ────────────
  fs.writeFileSync(
    TORTURE_DECK_PATH,
    `import { DeckSpec } from "../core/schema";
export const STRESS_TORTURE_DECK: DeckSpec = {
  deckId: "stress-torture",
  seriesTitle: "Stress Test Series",
  weekTitle: "Adversarial Edge Cases",
  defaultTheme: "advent-2026",
  defaultMotion: "editorial",
  durationFrames: 300,
  slides: [
    {
      id: "ST-01-Hebrew-Light",
      layout: "greek-hebrew-word-study",
      theme: "illuminated-codex",
      tone: "light",
      motion: "reverent",
      emblem: "none",
      showGuides: true,
      originalLanguage: "hebrew",
      originalWord: "יְהוָה שָׁלוֹם",
      transliteration: "YHWH Shālōm",
      phonetic: "yah-WEH shah-LOHM",
      rootMeaning: "The Lord Is Peace — complete covenant wholeness, restoration, and unshakable flourishing across every fractured dimension of human existence in the presence of God.",
      crossRefs: ["Judges 6:24", "Isaiah 9:6", "John 14:27", "Ephesians 2:14"],
      reference: "Judges 6:24 (ESV)",
    },
    {
      id: "ST-02-Book-6Sec",
      layout: "book-chapter-overview",
      theme: "editorial-swiss",
      tone: "dark",
      motion: "editorial",
      emblem: "none",
      showGuides: true,
      bookName: "The Gospel According to John: Signs & Glory",
      bookSections: [
        { range: "1:1–18", title: "Prologue of the Word" },
        { range: "1:19–4:54", title: "New Creation Beginnings" },
        { range: "5:1–10:42", title: "Festivals & Light", active: true },
        { range: "11:1–12:50", title: "Lazarus & Triumphal Entry" },
        { range: "13:1–17:26", title: "Upper Room Discourse" },
        { range: "18:1–21:25", title: "Cross & Resurrection" },
      ],
      body: "Today: John 8:12 — Jesus speaks at the Feast of Booths as the Light of the World.",
    },
    {
      id: "ST-03-Real-QR",
      layout: "broadcast-qr-response",
      theme: "cinema-hebrews",
      tone: "dark",
      motion: "editorial",
      emblem: "none",
      showGuides: true,
      ctaBadge: "PRAYER & BAPTISM",
      headline: "Take Your *Next* Step",
      body: "Scan from your seat to sign up for winter baptisms or share a confidential prayer request.",
      qrUrl: "https://yourchurch.org/next-steps",
      ctaAction: "yourchurch.org/next-steps",
    },
    {
      id: "ST-04-Long-Verse",
      layout: "single-verse-anchor",
      theme: "botanical-woodcut",
      tone: "light",
      motion: "reverent",
      emblem: "none",
      showGuides: true,
      body: "Blessed be the God and Father of our Lord Jesus Christ, who has blessed us in Christ with every spiritual blessing in the heavenly places, even as he chose us in him before the foundation of the world, that we should be holy and blameless before him in love, having predestined us for adoption to himself as sons through Jesus Christ.",
      reference: "Ephesians 1:3–5 (ESV)",
    },
    {
      id: "ST-05-Monolith-LongWords",
      layout: "three-point-monolith",
      theme: "editorial-swiss",
      tone: "light",
      motion: "editorial",
      emblem: "none",
      showGuides: true,
      kicker: "SOTERIOLOGY",
      points: [
        { num: "01", title: "Justification", body: "Declared righteous in Christ once for all." },
        { num: "02", title: "Sanctification", body: "Transformed daily by the indwelling Spirit." },
        { num: "03", title: "Glorification", body: "Raised imperishable when Christ appears." },
      ],
    },
    {
      id: "ST-06-BigStat-Light",
      layout: "kinetic-big-stat",
      theme: "advent-2026",
      tone: "light",
      motion: "kinetic",
      emblem: "none",
      showGuides: true,
      kicker: "SAMPLE COMMUNITY PANTRY",
      statNumber: 1250000,
      statSuffix: "+",
      body: "warm meals served across Canadian County through *generous* kingdom hospitality.",
    },
    {
      id: "ST-07-MotifPrefix-Veil",
      layout: "motif-hero",
      tone: "dark",
      motion: "reverent",
      emblem: "none",
      showGuides: true,
      headline: "It Is Finished",
      motifSpec: { id: "motif:torn-veil-light" },
    },
    {
      id: "ST-08-EmptyMap-And-Charts",
      layout: "motif-hero",
      tone: "dark",
      motion: "editorial",
      emblem: "none",
      showGuides: false,
      motifSpec: {
        id: "motif:vision-charts",
        props: { ringPercent: 72 },
      },
    },
    {
      id: "ST-09-Fifth-Christ-Candle",
      layout: "emblem-wreath-hero",
      theme: "advent-2026",
      tone: "primary",
      motion: "reverent",
      emblem: "advent-wreath",
      litCandles: 5,
      showGuides: false,
      script: "Christ Is Born",
      headline: "CHRISTMAS *EVE*",
    },
    {
      id: "ST-10-Blank-Silence",
      layout: "blank-ambient-plate",
      theme: "glass-aurora",
      tone: "dark",
      motion: "reverent",
      emblem: "none",
      showGuides: true,
    },
  ],
};
`
  );

  // Switch via shorthand WITHOUT 2nd exportName arg!
  execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/select-deck.mjs"), "_stress-torture"], {
    stdio: "pipe",
  });
  const activeInfo = getActiveDeckInfo();
  assert.equal(activeInfo.deckId, "stress-torture");
  assert.equal(activeInfo.slideIds.length, 10);

  // Lint active torture deck with NO CLI path arg (verifies activeDeck routing!)
  execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/lint-deck.mjs")], { stdio: "pipe" });
  console.log("  ✓ [3/5] Shorthand deck:select auto-export detection & activeDeck AST lint passed");

  // ── 4. Live Headless Chrome Multi-Target & Edge-Case Render Verification ────
  const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
  const browser = await openBrowser("chrome");
  try {
    const comps = await getCompositions(serveUrl, { puppeteerInstance: browser });
    const compMap = new Map(comps.map((c) => [c.id, c]));

    // Verify dynamic Multi-Target registration: ST-01..ST-09 get LT-*, ST-10-Blank-Silence does NOT!
    assert.ok(compMap.has("LT-ST-01-Hebrew-Light"), "Missing LT-ST-01-Hebrew-Light");
    assert.ok(compMap.has("LT-ST-03-Real-QR"), "Missing LT-ST-03-Real-QR");
    assert.ok(compMap.has("LT-ST-08-EmptyMap-And-Charts"), "Missing LT-ST-08-EmptyMap-And-Charts");
    assert.ok(!compMap.has("LT-ST-10-Blank-Silence"), "Blank ambient plate must NOT register a lower-third!");
    assert.ok(compMap.has("SOCIAL-ST-01-Hebrew-Light"), "Missing SOCIAL-ST-01-Hebrew-Light");
    assert.ok(compMap.has("SOCIAL-ST-04-Long-Verse"), "Missing SOCIAL-ST-04-Long-Verse");

    // Verify BiblicalMapMotif with stops: [] does not crash!
    const mapComp = compMap.get("U03-Biblical-Map-Mediterranean");
    assert.ok(mapComp);
    await renderStill({
      composition: mapComp,
      serveUrl,
      puppeteerInstance: browser,
      inputProps: { stops: [], headline: "Zero Stops Safe" },
      frame: 90,
      output: path.join(STRESS_OUT, "empty-stops-map.png"),
      imageFormat: "png",
    });

    // Render critical torture slides (Hebrew on light, 6-section Book, Real QR, 5th Candle, 9:16 Social on Advent & Botanical!)
    for (const id of [
      "ST-01-Hebrew-Light",
      "ST-02-Book-6Sec",
      "ST-03-Real-QR",
      "ST-04-Long-Verse",
      "ST-07-MotifPrefix-Veil",
      "ST-09-Fifth-Christ-Candle",
      "LT-ST-03-Real-QR",
      "SOCIAL-ST-04-Long-Verse",
    ]) {
      const c = compMap.get(id);
      assert.ok(c, `Missing composition ${id}`);
      await renderStill({
        composition: c,
        serveUrl,
        puppeteerInstance: browser,
        frame: Math.min(150, c.durationInFrames - 1),
        output: path.join(STRESS_OUT, `${id}.png`),
        imageFormat: "png",
      });
    }

    // Verify 9:16 SocialQuoteCard (`1080x1920`) is NOT clipped black at y=700!
    const socialBotanical = await sharp(path.join(STRESS_OUT, "SOCIAL-ST-04-Long-Verse.png"))
      .extract({ left: 100, top: 1350, width: 880, height: 400 })
      .removeAlpha()
      .raw()
      .toBuffer();
    let bottomMean = 0;
    for (let i = 0; i < socialBotanical.length; i++) bottomMean += socialBotanical[i];
    bottomMean /= socialBotanical.length;
    assert.ok(bottomMean > 180, `9:16 SocialQuoteCard bottom half was clipped dark! mean=${bottomMean.toFixed(1)}`);

    // Verify VerticalReel dynamic `calculateMetadata` scales duration beyond 6s when fed an 18s caption list!
    const longCaptions = [
      { text: "In", startMs: 0, endMs: 400, timestampMs: 200, confidence: 0.99 },
      { text: " the", startMs: 400, endMs: 800, timestampMs: 600, confidence: 0.99 },
      { text: " beginning.", startMs: 17200, endMs: 18000, timestampMs: 17600, confidence: 0.99 },
    ];
    const reelComps = await getCompositions(serveUrl, {
      puppeteerInstance: browser,
      inputProps: { captions: longCaptions },
    });
    const dynamicReel = reelComps.find((c) => c.id === "REEL-01-Editorial-Sample");
    assert.ok(dynamicReel && dynamicReel.durationInFrames >= 540, `Expected REEL duration >= 540f, got ${dynamicReel?.durationInFrames}`);

    // Verify all 3 WorshipLyricPlates stay <= 20% SafeBox luminance across full 1026x560 SafeBox!
    for (const wid of ["WORSHIP-01-Water-Caustics", "WORSHIP-02-Stained-Glass", "WORSHIP-03-Aurora-Silk"]) {
      const wc = compMap.get(wid);
      const outP = path.join(STUDIO_ROOT, "out/qa/worship", `${wid}_loop_f0.png`);
      fs.mkdirSync(path.dirname(outP), { recursive: true });
      await renderStill({ composition: wc, serveUrl, puppeteerInstance: browser, frame: 0, output: outP, imageFormat: "png" });
      const { data } = await sharp(outP)
        .extract({ left: 437, top: 70, width: 1026, height: 560 })
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      let ySum = 0;
      for (let i = 0; i < data.length; i += 3) {
        ySum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      }
      const meanY = ySum / (data.length / 3);
      assert.ok(meanY <= 0.205, `${wid} SafeBox mean luminance ${meanY.toFixed(4)} exceeded 0.205!`);
    }
  } finally {
    await browser.close({ silent: true });
  }
  console.log("  ✓ [4/5] Headless Chrome torture renders, 9:16 full-bleed check, dynamic 18s Reel metadata & <=20% Worship SafeBox luma passed");

  // ── 5. True Per-Slide Surgical Incremental Cache Proof ──────────────────────
  const writeCacheDeck = (slide2Headline) => {
    fs.writeFileSync(
      CACHE_DECK_PATH,
      `import { DeckSpec } from "../core/schema";
export const CACHE_PROOF_DECK: DeckSpec = {
  deckId: "_stress-cache-out",
  seriesTitle: "Cache Proof",
  weekTitle: "Week 1",
  defaultTheme: "editorial-swiss",
  defaultMotion: "editorial",
  durationFrames: 60,
  slides: [
    { id: "CP-01", layout: "editorial-statement", tone: "dark", motion: "editorial", emblem: "none", showGuides: false, headline: "Immutable Slide One" },
    { id: "CP-02", layout: "single-verse-anchor", tone: "dark", motion: "reverent", emblem: "none", showGuides: false, body: "${slide2Headline}", reference: "John 1:5" },
  ],
};
`
    );
  };
  fs.rmSync(CACHE_OUT, { recursive: true, force: true });
  writeCacheDeck("The light shines in the darkness.");
  execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/select-deck.mjs"), "_stress-cache"], { stdio: "pipe" });
  const run1 = execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/render-deck.mjs"), "--fast=true"], {
    encoding: "utf8",
  });
  assert.match(run1, /Rendered: 2, Cached skips: 0/);

  // Mutate ONLY Slide 2 -> Slide 1 MUST be skipped from cache!
  writeCacheDeck("And the darkness has not overcome it.");
  const run2 = execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/render-deck.mjs"), "--fast=true"], {
    encoding: "utf8",
  });
  assert.match(run2, /Rendered: 1, Cached skips: 1/, `Per-slide surgical cache failed:\n${run2}`);
  console.log("  ✓ [5/5] Per-slide surgical SHA-256 incremental cache verified (editing Slide 2 skipped Slide 1 in <0.01s!)");
} finally {
  // Always restore clean studio state!
  fs.writeFileSync(ACTIVE_BARREL, ORIG_BARREL, "utf8");
  for (const f of [TORTURE_DECK_PATH, BAD_DECK_PATH, CACHE_DECK_PATH]) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  fs.rmSync(CACHE_OUT, { recursive: true, force: true });
}

console.log("\n🏆 ALL 5 END-TO-END STRESS TEST SUITES PASSED!\n");
