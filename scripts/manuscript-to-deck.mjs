import fs from "node:fs";
import path from "node:path";
import { STUDIO_ROOT, loadChurchConfig } from "./lib/runtime.mjs";
import { interpretContextItem } from "./interpret-slide-context.mjs";

/**
 * Intelligent V6 Manuscript-to-Deck Director (`npm run deck:from-manuscript -- <file.md> [options]`)
 *
 * V6 Upgrades:
 *  - Auto-fetches verbatim ESV passages from `api.esv.org` whenever `[SCRIPTURE Ref]` omits inline text
 *    and `ESV_API_KEY` is configured in `.env.local` or process.env
 *  - Discovers ALL ingested 2.5D plates in `public/plates/` automatically (instead of 2 hardcoded filenames)
 *  - Ranks teaching layouts dynamically by `studio-memory/taste.json` `layoutAffinity` scores
 *  - Recognizes `[WORD GREEK|HEBREW word | translit | phonetic | Ref]\nMeaning` and `[BREATHE]` Tier-0 silence cues
 */
const ENV_LOCAL = path.join(STUDIO_ROOT, ".env.local");
if (fs.existsSync(ENV_LOCAL)) {
  for (const line of fs.readFileSync(ENV_LOCAL, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}

const args = process.argv.slice(2);
const inputPath = args.find((a) => !a.startsWith("--"));
const slugArg = args.find((a) => a.startsWith("--slug="))?.split("=")[1];
const themeArg = args.find((a) => a.startsWith("--theme="))?.split("=")[1] ?? "advent-2026";
const selectAfter = args.includes("--select");

if (!inputPath || !fs.existsSync(inputPath)) {
  console.log("Usage: npm run deck:from-manuscript -- <path/to/sermon.md> --slug=my-sunday --theme=advent-2026 [--select]");
  process.exit(1);
}

const config = loadChurchConfig();
const tastePath = path.join(STUDIO_ROOT, "studio-memory/taste.json");
const taste = fs.existsSync(tastePath) ? JSON.parse(fs.readFileSync(tastePath, "utf8")) : { layoutAffinity: {} };

// Discover all real plate images in public/plates/ (excluding *.depth.png)
const platesDir = path.join(STUDIO_ROOT, "public/plates");
const discoveredPlates = fs.existsSync(platesDir)
  ? fs
      .readdirSync(platesDir)
      .filter((f) => /\.(jpe?g|png|webp)$/i.test(f) && !f.endsWith(".depth.png"))
      .sort()
      .map((f) => `plates/${f}`)
  : ["plates/bethlehem-lantern.jpg", "plates/cave-dawn.jpg"];
const activePlates = discoveredPlates.length > 0 ? discoveredPlates : ["plates/bethlehem-lantern.jpg"];

// Rank teaching statement layouts by taste.json layoutAffinity
const candidateStatementLayouts = [
  "photorealistic-cinema-plate",
  "cinema-anamorphic",
  "woodcut-botanical-quote",
  "editorial-statement",
];
const statementLayouts = [...candidateStatementLayouts].sort(
  (a, b) => (taste.layoutAffinity?.[b]?.score ?? 0.85) - (taste.layoutAffinity?.[a]?.score ?? 0.85)
);

async function fetchVerbatimEsvIfNeeded(reference) {
  const key = process.env.ESV_API_KEY;
  if (!key) return null;
  try {
    const url = new URL("https://api.esv.org/v3/passage/text/");
    url.searchParams.set("q", reference);
    url.searchParams.set("include-passage-references", "false");
    url.searchParams.set("include-verse-numbers", "false");
    url.searchParams.set("include-first-verse-numbers", "false");
    url.searchParams.set("include-footnotes", "false");
    url.searchParams.set("include-headings", "false");
    url.searchParams.set("include-short-copyright", "false");
    const res = await fetch(url, {
      headers: { Authorization: `Token ${key}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (json.passages ?? []).join(" ").replace(/\s+/g, " ").trim() || null;
  } catch {
    return null;
  }
}

function splitVerbatimScripture(text, maxWords = 34) {
  const sentences = text.match(/[^.!?]+[.!?]+["”’']?|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  const chunks = [];
  let cur = "";
  for (const sent of sentences) {
    const candidate = cur ? `${cur} ${sent}` : sent;
    if (cur && candidate.split(/\s+/).length > maxWords) {
      chunks.push(cur);
      cur = sent;
    } else {
      cur = candidate;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

const raw = fs.readFileSync(inputPath, "utf8").replace(/\r\n/g, "\n").trim();
const slug = (slugArg ?? path.basename(inputPath, path.extname(inputPath)))
  .toLowerCase()
  .replace(/[^a-z0-9-]+/g, "-")
  .replace(/^-|-$/g, "");
const prefix =
  slug
    .split("-")
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 4) || "SRM";

const blocks = raw.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
let seriesTitle = "Sunday Teaching";
let weekTitle = "Message";
const slides = [];
let idx = 1;
let lastLayout = "";
let stmtCursor = 0;
let plateCursor = 0;

const nextId = (label) => {
  const clean = label.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 26) || "Slide";
  return `${prefix}-${String(idx++).padStart(2, "0")}-${clean}`;
};

const scriptureLayouts = ["single-verse-anchor", "scripture-phrase-spotlight", "illuminated-manuscript"];

for (const block of blocks) {
  // 1. Main Title (# Series: Week Title)
  if (block.startsWith("# ")) {
    const line = block.replace(/^#\s+/, "").trim();
    const parts = line.split(/[—–:]/).map((s) => s.trim());
    seriesTitle = parts[0] || line;
    weekTitle = parts[1] || parts[0] || "Sunday";
    slides.push({
      id: nextId("Title"),
      layout: "series-hero-foil",
      tone: "primary",
      motion: "reverent",
      kicker: `${seriesTitle.toUpperCase()} · ${config.campusLabel}`,
      headline: weekTitle.toUpperCase(),
      script: seriesTitle,
    });
    lastLayout = "series-hero-foil";
    continue;
  }

  // 2. Tier-0 Visual Silence / Breathing Plate (`[BREATHE]`)
  if (/^\[BREATHE(?:\s+([^\]]+))?\]$/i.test(block)) {
    slides.push({
      id: nextId("Ambient-Breathe"),
      layout: "blank-ambient-plate",
      tone: "dark",
      motion: "reverent",
    });
    lastLayout = "blank-ambient-plate";
    continue;
  }

  // 3. Original-Language Word Study (`[WORD GREEK|HEBREW lemma | translit | phonetic | Ref]\nMeaning`)
  const wordMatch = block.match(/^\[WORD\s+(GREEK|HEBREW)\s+([^\]]+)\]\n([\s\S]+)$/i);
  if (wordMatch) {
    const lang = wordMatch[1].toLowerCase();
    const [originalWord, transliteration, phonetic, reference] = wordMatch[2].split("|").map((s) => s.trim());
    slides.push({
      id: nextId(`Word-${transliteration || lang}`),
      layout: "greek-hebrew-word-study",
      tone: "primary",
      motion: "reverent",
      kicker: `${lang.toUpperCase()} WORD STUDY${reference ? ` · ${reference.toUpperCase()}` : ""}`,
      originalLanguage: lang,
      originalWord,
      transliteration,
      phonetic,
      body: wordMatch[3].replace(/\n+/g, " ").trim(),
      reference: reference ? `${reference} (${config.defaultTranslation})` : undefined,
    });
    lastLayout = "greek-hebrew-word-study";
    continue;
  }

  // 4. Scripture block (`[SCRIPTURE Ref]\nOptional body...` — auto-fetches ESV API when body is omitted!)
  const scMatch = block.match(/^(?:\[SCRIPTURE\s+([^\]]+)\]|##\s*SCRIPTURE[:\s]+([^\n]+))(?:\n([\s\S]+))?$/i);
  if (scMatch) {
    const ref = (scMatch[1] ?? scMatch[2]).trim();
    let body = (scMatch[3] ?? "").replace(/\n+/g, " ").trim();
    if (!body) {
      const fetched = await fetchVerbatimEsvIfNeeded(ref);
      if (fetched) {
        body = fetched;
        console.log(`  📖 Auto-fetched verbatim ESV for ${ref}`);
      } else {
        body = `[Paste verbatim ${config.defaultTranslation} text for ${ref} or set ESV_API_KEY in .env.local]`;
      }
    }
    const chunks = splitVerbatimScripture(body, 34);
    chunks.forEach((chunk, ci) => {
      const scLayout = chunks.length === 1 ? "single-verse-anchor" : scriptureLayouts[ci % scriptureLayouts.length];
      slides.push({
        id: nextId(chunks.length > 1 ? `${ref}-p${ci + 1}` : ref),
        layout: scLayout,
        tone: scLayout === "illuminated-manuscript" ? "light" : "primary",
        motion: "reverent",
        kicker: `SCRIPTURE · ${config.defaultTranslation}`,
        body: chunk,
        reference: `${ref} (${config.defaultTranslation})`,
      });
      lastLayout = scLayout;
    });
    continue;
  }

  // 5. Numbered 2–4 Point List
  const listLines = block.split("\n").filter((l) => /^\d+\.\s+/.test(l.trim()));
  if (listLines.length >= 2 && listLines.length <= 4) {
    const points = listLines.map((l, i) => {
      const cleaned = l.replace(/^\d+\.\s+/, "").trim();
      const [t, ...rest] = cleaned.split(/\s*[—–:-]\s*/);
      return {
        num: `0${i + 1}`,
        title: (t || `Point ${i + 1}`).toUpperCase(),
        body: rest.join(" — ") || t,
      };
    });
    const layout = points.length === 4 ? "four-point-grid" : "three-point-monolith";
    slides.push({
      id: nextId("Points"),
      layout,
      tone: "dark",
      motion: "editorial",
      kicker: weekTitle.toUpperCase(),
      points,
    });
    lastLayout = layout;
    continue;
  }

  // 6. Pull Quote (> "Quote" — Author)
  if (block.startsWith("> ")) {
    const qText = block.replace(/^>\s?/gm, "").trim();
    const [quote, author] = qText.split(/\s*[—–-]{1,2}\s*(?=[A-Z])/);
    slides.push({
      id: nextId(author ?? "Quote"),
      layout: "glass-aurora-pull-quote",
      tone: "dark",
      motion: "reverent",
      body: quote.replace(/^[“"]|[”"]$/g, "").trim(),
      author: author?.trim() || "REFLECTION",
    });
    lastLayout = "glass-aurora-pull-quote";
    continue;
  }

  // 7. Reflection Question (ends with ?)
  const cleanLine = block.replace(/^##+\s*/, "").replace(/\n+/g, " ").trim();
  if (cleanLine.endsWith("?") && cleanLine.split(/\s+/).length <= 24) {
    slides.push({
      id: nextId("Reflect"),
      layout: lastLayout === "candlelight-reflection" ? "editorial-statement" : "candlelight-reflection",
      tone: "dark",
      motion: "reverent",
      kicker: "PAUSE & REFLECT",
      body: cleanLine,
    });
    lastLayout = slides[slides.length - 1].layout;
    continue;
  }

  // 8. Core Teaching Statement — taste-affinity weighted rotation across all discovered 2.5D plates & layouts
  let chosen = statementLayouts[stmtCursor % statementLayouts.length];
  if (chosen === lastLayout) {
    stmtCursor++;
    chosen = statementLayouts[stmtCursor % statementLayouts.length];
  }
  stmtCursor++;

  if (chosen === "photorealistic-cinema-plate") {
    const chosenPlate = activePlates[plateCursor % activePlates.length];
    const lightModes = ["candlelight", "dawn-rays", "warm-desk"];
    const lighting = chosenPlate.includes("dawn")
      ? "dawn-rays"
      : chosenPlate.includes("desk")
        ? "warm-desk"
        : lightModes[plateCursor % 2];
    plateCursor++;

    slides.push({
      id: nextId(cleanLine.split(/\s+/).slice(0, 3).join("-")),
      layout: "photorealistic-cinema-plate",
      tone: "dark",
      motion: "reverent",
      mediaSrc: chosenPlate,
      plateLighting: lighting,
      headline: cleanLine,
    });
  } else if (chosen === "cinema-anamorphic") {
    slides.push({
      id: nextId(cleanLine.split(/\s+/).slice(0, 3).join("-")),
      layout: "cinema-anamorphic",
      tone: "dark",
      motion: "reverent",
      kicker: seriesTitle.toUpperCase(),
      headline: cleanLine,
    });
  } else {
    slides.push({
      id: nextId(cleanLine.split(/\s+/).slice(0, 3).join("-")),
      layout: chosen,
      tone: chosen === "woodcut-botanical-quote" ? "light" : "primary",
      motion: "editorial",
      body: cleanLine,
    });
  }
  lastLayout = chosen;
}

slides.push({
  id: nextId("Next-Step"),
  layout: "broadcast-qr-response",
  tone: "dark",
  motion: "editorial",
  ctaBadge: `NEXT STEP · ${config.campusLabel}`,
  headline: "Respond *Today*",
  body: "Scan to share your story, take a next step, or request prayer from our team.",
  ctaAction: "POINT YOUR CAMERA TO BEGIN →",
  qrUrl: config.qrUrl,
});

// Contextual Design Pass: Interpret each slide's unique semantic/theological context & non-repeating spatial topology
const recentTopologies = [];
for (const sl of slides) {
  const slideCopy = [
    sl.kicker,
    sl.headline,
    sl.body,
    sl.originalWord,
    ...(sl.points ?? []).map((p) => `${p.title} ${p.body}`),
  ]
    .filter(Boolean)
    .join(" — ");
  const interpreted = interpretContextItem({
    id: sl.id,
    text: slideCopy || sl.layout,
    reference: sl.reference ?? "",
    recentTopologies: recentTopologies.slice(-2),
  });
  sl.designContext = interpreted.designContext;
  recentTopologies.push(interpreted.designContext.spatialTopology);
}

const deckVar = slug.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()).replace(/[^a-zA-Z0-9]/g, "") + "Deck";
const deckObj = {
  deckId: slug,
  seriesTitle,
  weekTitle,
  defaultTheme: themeArg,
  defaultMotion: "editorial",
  durationFrames: Math.round((config.proPresenter?.loopHoldSeconds || 10) * config.screen.fps),
  slides,
};

const outFile = path.join(STUDIO_ROOT, "src/decks", `${slug}.deck.ts`);
const tsContent = `import { DeckSpecSchema, type DeckSpec } from "../core/schema";

/**
 * Auto-generated by V6 Manuscript Director from: ${path.basename(inputPath)}
 * Validated against DeckSpecSchema; customize emphasis (*word*), 2.5D depth plates, or motifs freely.
 */
export const ${deckVar}: DeckSpec = DeckSpecSchema.parse(${JSON.stringify(deckObj, null, 2)});
`;

fs.writeFileSync(outFile, tsContent);
console.log(`✓ Generated ${slides.length} slides → src/decks/${slug}.deck.ts`);

if (selectAfter) {
  const activePath = path.join(STUDIO_ROOT, "src/activeDeck.ts");
  fs.writeFileSync(
    activePath,
    `export { ${deckVar} as ACTIVE_DECK } from "./decks/${slug}.deck";\n`
  );
  console.log(`✓ Selected as ACTIVE_DECK in src/activeDeck.ts`);
}
console.log("Next: run `npm run deck:lint` and `npm run qa:deck` to visually inspect.");
