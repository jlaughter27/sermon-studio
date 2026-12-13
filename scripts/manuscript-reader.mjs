#!/usr/bin/env node
/**
 * Manuscript → slide plan → deck   (`npm run deck:from-manuscript -- <file> [options]`)
 *
 *   <file>  a manuscript (.pdf, .txt, .md; .docx on a Mac) where on-screen lines end with "(slide)"
 *           or are bold in the PDF — or a slide plan this command wrote earlier (manuscripts/*.plan.md)
 *
 *   --title="The End of the Story"   --series=Advent   --kicker="Advent · Week One"   --script=Hope
 *   --translation=ESV                Bible translation label (default: church.config.json)
 *   --custom                         custom build: every slide gets its own designed scene (the main way
 *                                    to use the studio; see .claude/skills/custom-sermon-build). Until a
 *                                    slide's scene exists it shows the plain kit version of the same words.
 *   --kit                            plain kit slides only (quick weeks). The plan remembers the choice.
 *   --look=ember|midnight|forest|plum   colourway of the Paper & Ink kit
 *   --slug=advent-hope               file name for the deck and plan
 *   --select                         make it the active deck and run the measured text-size check
 *   --no-title                       do not add a title slide
 *   --plan-only                      write the plan, do not build the deck
 *   --max-statement-words=N  --max-scripture-words=N   override the per-slide word budgets
 *
 * What it writes:
 *   manuscripts/<slug>.plan.md   the slide plan — plain text a person reads, edits and approves
 *   src/decks/<slug>.deck.ts     the deck, built from the plan
 *
 * It never looks scripture up online and never rewrites wording: what is in the manuscript is
 * what goes on the screen, split across slides where it would otherwise be too small to read.
 */
import fs from "node:fs";
import path from "node:path";
import { STUDIO_ROOT, loadChurchConfig } from "./lib/runtime.mjs";
import { formatPlan, itemsFromParagraphs, parsePlan, readManuscriptFile, slidesFromItems, wordBudgets } from "./lib/manuscript.mjs";
import { registeredSceneIds, sceneIdFor } from "./lib/scenes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = (name) => argv.includes(`--${name}`);
const inputPath = argv.find((a) => !a.startsWith("--"));

const fail = (message, code = 1) => {
  console.error(`\n✗ ${message}\n`);
  process.exit(code);
};

if (!inputPath) {
  fail('Usage: npm run deck:from-manuscript -- "path/to/sermon.pdf" --title="…" --series="…" --select');
}
if (!fs.existsSync(inputPath)) fail(`File not found: ${inputPath}`);

const config = loadChurchConfig();
const budgets = wordBudgets(config);
const maxStatementWords = Number(flag("max-statement-words")) || budgets.statement;
const maxScriptureWords = Number(flag("max-scripture-words")) || budgets.scripture;
const LOOKS = ["ember", "midnight", "forest", "plum"];

// ── 1. Read the manuscript or plan ───────────────────────────────────────────
let source;
try {
  source = readManuscriptFile(inputPath);
} catch (err) {
  fail(err.message);
}

/** "sermon: advent: hope: 2026: The end of the story.pdf" → { series: "advent", title: "The end of the story" } */
const guessFromFileName = () => {
  const parts = path
    .basename(inputPath, path.extname(inputPath))
    .replace(/\.plan$/, "")
    .split(/\s*[:|]\s*|\s+[–—-]\s+/)
    .map((p) => p.trim())
    .filter((p) => p && !/^sermon$/i.test(p) && !/^\d{4}$/.test(p));
  if (parts.length === 0) return {};
  const cap = (s) => s.replace(/^\w/, (c) => c.toUpperCase());
  return parts.length === 1 ? { title: cap(parts[0]) } : { series: cap(parts[0]), title: cap(parts[parts.length - 1]) };
};

let meta;
let items;
let notes = [...source.notes];
let spokenOnly = null;
if (source.kind === "plan") {
  const plan = parsePlan(source.text, { translation: config.defaultTranslation });
  meta = plan.meta;
  items = plan.items;
  notes.push(...plan.notes);
} else {
  const guessed = guessFromFileName();
  meta = { series: flag("series") ?? guessed.series, title: flag("title") ?? guessed.title, kicker: flag("kicker"), script: flag("script") };
  if (!flag("title") && guessed.title && !has("no-title")) {
    notes.push(`The title “${guessed.title}”${!flag("series") && guessed.series ? ` and series “${guessed.series}”` : ""} came from the file name. Pass --title="…" (and --series="…") if that is not what the title slide should say.`);
  }
  try {
    const result = itemsFromParagraphs(source.paragraphs, { translation: flag("translation") ?? config.defaultTranslation ?? "", maxStatementWords });
    items = result.items;
    notes.push(...result.notes);
    spokenOnly = result.stats.spokenOnly;
  } catch (err) {
    fail(err.message, err.code === "NO_SLIDE_MARKS" ? 2 : 1);
  }
  if (!has("no-title") && meta.title) {
    items.unshift({ type: "TITLE", text: meta.title, kicker: meta.kicker ?? meta.series, script: meta.script });
  } else if (!meta.title && !has("no-title")) {
    notes.push('No title slide was added because no title was given. Add --title="…" or put a [TITLE] block at the top of the plan.');
  }
}
for (const key of ["series", "title", "kicker", "script"]) {
  if (flag(key)) meta[key] = flag(key);
}
meta.translation = flag("translation") ?? meta.translation ?? config.defaultTranslation ?? "";
const lookName = (flag("look") ?? meta.look ?? "").toLowerCase().split("/").pop().trim();
const look = LOOKS.includes(lookName) ? lookName : (config.series?.variant ?? null);
if (lookName && !LOOKS.includes(lookName)) notes.push(`Unknown look “${lookName}”. Choose one of: ${LOOKS.join(", ")}.`);
if (look) meta.look = `paper-ink / ${look}`;
// Custom build (each slide its own scene) or plain kit. The plan's "# Build:" line remembers it.
const planSaidCustom = /^custom/i.test(String(meta.build ?? ""));
const custom = has("custom") || (!has("kit") && planSaidCustom);
if (custom) meta.build = "custom";
else delete meta.build;
if (source.kind === "plan" && has("custom") && !planSaidCustom)
  notes.push('This plan does not say "# Build: custom" yet, and plans you give the reader are never rewritten. Add that line to its header (or keep passing --custom) so rebuilds stay custom.');

if (items.length === 0) fail("No slides were found in this file.", 2);

// Content that must never reach the screen.
for (const item of items) {
  const text = item.text ?? "";
  if (/\(\s*slide\s*\)/i.test(text)) notes.push(`A “(slide)” mark is still inside the text: “${text.slice(0, 50)}…”`);
  if (/\b(lorem ipsum|TODO|TBD|xxx)\b/i.test(text)) notes.push(`Placeholder text: “${text.slice(0, 50)}…”`);
}

// ── 2. Names and paths ───────────────────────────────────────────────────────
const slugSource = flag("slug") ?? (source.kind === "plan" ? path.basename(inputPath).replace(/\.plan\.md$/i, "").replace(/\.[a-z]+$/i, "") : [meta.series, meta.title].filter(Boolean).join(" ") || path.basename(inputPath, path.extname(inputPath)));
const slug = slugSource
  .toLowerCase()
  .normalize("NFKD")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "")
  .slice(0, 48)
  .replace(/-$/, "");
if (!slug) fail("Could not work out a file name. Pass --slug=my-sunday.");
const prefix = (slug.split("-").map((s) => s[0]?.toUpperCase() ?? "").join("").slice(0, 4) || "SRM").replace(/^\d/, "S");
const planDir = path.join(STUDIO_ROOT, "manuscripts");
const planFile = path.join(planDir, `${slug}.plan.md`);
const deckFile = path.join(STUDIO_ROOT, "src/decks", `${slug}.deck.ts`);
const deckVar = `${slug.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()).replace(/^\d+/, "")}Deck`;
const rel = (p) => path.relative(STUDIO_ROOT, p);

const GENERATED_MARK = "Built by `npm run deck:from-manuscript`";
/** True for a deck file this command wrote (including ones written with an escaped mark by an earlier version). */
const isGeneratedDeck = (source) => /^\/\*\*\n \* Built by \\?`npm run deck:from-manuscript/m.test(source.slice(0, 400));

/**
 * Writes the plan for a manuscript that was just read. A plan the person gave us is never
 * rewritten (it is theirs), and an existing plan that differs is kept beside the new one.
 */
const writePlan = () => {
  if (source.kind === "plan") return null;
  fs.mkdirSync(planDir, { recursive: true });
  const next = formatPlan({ meta, items, notes }, `npm run deck:from-manuscript -- ${rel(planFile)} --select`);
  let kept = null;
  if (fs.existsSync(planFile) && fs.readFileSync(planFile, "utf8") !== next) {
    kept = planFile.replace(/\.plan\.md$/, `.plan.previous-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "")}.md`);
    fs.renameSync(planFile, kept);
  }
  fs.mkdirSync(path.dirname(planFile), { recursive: true });
  fs.writeFileSync(planFile, next);
  return kept;
};

// Never replace a deck that a person (or another tool) wrote by hand.
if (!has("plan-only") && fs.existsSync(deckFile) && !isGeneratedDeck(fs.readFileSync(deckFile, "utf8")) && !has("overwrite")) {
  fail(`${rel(deckFile)} already exists and was not made by this command, so it was left alone. Choose another name with --slug=…, or add --overwrite to replace it.`);
}

// ── 3. Build the deck ────────────────────────────────────────────────────────
const scriptureBudget = new Map(); // plan item index → words per slide (shrunk by the fit check)
const buildSlides = () => slidesFromItems(items, { prefix, maxScriptureWords, scriptureWordsFor: (i) => scriptureBudget.get(i) });

const writeDeck = (built) => {
  const deck = {
    deckId: slug,
    seriesTitle: meta.series ?? meta.title ?? "Sunday",
    weekTitle: meta.title ?? "Message",
    defaultTheme: flag("theme") ?? "advent-2026",
    defaultMotion: "editorial",
    durationFrames: Math.round((config.proPresenter?.loopHoldSeconds || 10) * config.screen.fps),
    slides: built.map(({ slide }) => {
      const withLook = look ? { ...slide, kitVariant: look } : slide;
      // A custom slide names its scene by slide number (stable when the words change) and keeps
      // its kit layout to show until that scene is designed.
      return custom ? { ...withLook, layout: "bespoke-scene", kitLayout: slide.layout, bespokeSceneId: sceneIdFor(slide.id) } : withLook;
    }),
  };
  const ts = `import { DeckSpecSchema, type DeckSpec } from "../core/schema";

/**
 * ${GENERATED_MARK} from ${rel(source.kind === "plan" ? path.resolve(inputPath) : planFile)}.
 * Change the words in the plan and rebuild, rather than editing this file by hand.
 */
export const ${deckVar}: DeckSpec = DeckSpecSchema.parse(${JSON.stringify(deck, null, 2)});
`;
  fs.mkdirSync(path.dirname(deckFile), { recursive: true });
  fs.writeFileSync(deckFile, ts);
};

const printPlan = (built) => {
  const words = (s) => String(s ?? "").split(/\s+/).filter(Boolean).length;
  console.log(`\n${meta.series ? `${meta.series} — ` : ""}${meta.title ?? slug}   (${built.length} slides${look ? `, ${look} look` : ""})\n`);
  built.forEach(({ slide }, i) => {
    const kind = slide.layout.replace("kit-", "").toUpperCase();
    const text = slide.body ?? slide.headline ?? (slide.leftTitle ? `${slide.leftTitle} / ${slide.rightTitle}` : slide.points ? slide.points.map((p) => p.title).join(" · ") : "");
    const tail = slide.reference ?? slide.author ?? "";
    console.log(`${String(i + 1).padStart(3)}  ${kind.padEnd(10)} ${String(words(text)).padStart(3)}w  ${text.length > 96 ? `${text.slice(0, 95)}…` : text}${tail ? `   — ${tail}` : ""}`);
  });
  if (spokenOnly != null) console.log(`\n   ${spokenOnly} paragraph(s) without a mark were treated as speaking notes and left off the screen.`);
  if (built.some(({ slide }) => slide.layout === "kit-scripture")) {
    console.log(`\n   Scripture is labelled ${meta.translation || "with no translation"}. If this message quotes a different one, change the "# Translation:" line in the plan (or pass --translation=… when reading the manuscript).`);
  }
};

let built = buildSlides();
const previousPlan = writePlan();
const planShown = source.kind === "plan" ? path.resolve(inputPath) : planFile;
if (has("plan-only")) {
  printPlan(built);
  if (notes.length) console.log(`\nPLEASE CHECK:\n${notes.map((n) => `  • ${n}`).join("\n")}`);
  console.log(`\n✓ Plan: ${rel(planShown)}${previousPlan ? `\n  (the plan that was there before is kept as ${rel(previousPlan)})` : ""}\n  Read it, fix anything, then build:  npm run deck:from-manuscript -- ${rel(planShown)} --select\n`);
  process.exit(0);
}
writeDeck(built);

// ── 4. Select and measure ────────────────────────────────────────────────────
let unresolved = [];
if (has("select")) {
  const activeFile = path.join(STUDIO_ROOT, "src/activeDeck.ts");
  const tmp = `${activeFile}.tmp.${process.pid}`;
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, `// AUTO-GENERATED by scripts/manuscript-reader.mjs — static import for the Remotion bundler\nexport { ${deckVar} as ACTIVE_DECK } from "./decks/${slug}.deck";\n`);
  fs.renameSync(tmp, activeFile);

  if (!has("no-fit")) {
    const { runFitCheck, printFitReport } = await import("./fit-check.mjs");
    const MAX_ROUNDS = 4;
    for (let round = 1; round <= MAX_ROUNDS; round++) {
      const report = await runFitCheck({ quiet: round > 1 });
      const failing = report.slides.filter((s) => s.belowMin || s.error);
      // Scripture that is too small is split across more slides (wording untouched) and measured
      // again. Anything else — or scripture still too small on the last round — is left for a person.
      const shrunk = new Set();
      if (round < MAX_ROUNDS) {
        for (const bad of failing) {
          const hit = built.find((b) => b.slide.id === bad.id);
          const item = hit ? items[hit.planItem] : null;
          if (bad.error || item?.type !== "SCRIPTURE" || shrunk.has(hit.planItem)) continue;
          const current = scriptureBudget.get(hit.planItem) ?? maxScriptureWords;
          const next = Math.max(8, Math.floor(current * 0.8));
          if (next < current) {
            scriptureBudget.set(hit.planItem, next);
            shrunk.add(hit.planItem);
          }
        }
      }
      if (shrunk.size === 0) {
        unresolved = failing;
        printPlan(built);
        printFitReport(report);
        break;
      }
      console.error(`  ${shrunk.size} passage(s) were too small to read — splitting them across more slides and measuring again…`);
      built = buildSlides();
      writeDeck(built);
    }
  } else {
    printPlan(built);
  }
} else {
  printPlan(built);
  console.log("\n   The measured text-size check was skipped because this deck is not selected. Add --select to run it.");
}

if (notes.length) console.log(`\nPLEASE CHECK:\n${notes.map((n) => `  • ${n}`).join("\n")}`);
console.log(`\n✓ Plan:  ${rel(planShown)}   (the words on every slide — edit this, then rebuild)`);
if (previousPlan) console.log(`         the plan that was there before is kept as ${rel(previousPlan)}`);
console.log(`✓ Deck:  ${rel(deckFile)}${has("select") ? "   (now the active deck)" : ""}`);
if (unresolved.length) {
  console.log(`\n✗ ${unresolved.length} slide(s) still have text that is too small to read. Split or shorten them in the plan and rebuild:`);
  for (const u of unresolved) console.log(`    ${u.id}${u.error ? ` — ${u.error}` : ""}`);
  process.exit(3);
}
if (custom) {
  const registered = registeredSceneIds(STUDIO_ROOT);
  const ids = built.map(({ slide }) => sceneIdFor(slide.id));
  const designed = ids.filter((id) => registered.has(id));
  console.log(`\nCustom build: ${designed.length} of ${ids.length} slides have their own designed scene${designed.length < ids.length ? "; the rest show the plain kit version until their scene is built" : ""}.`);
  if (designed.length < ids.length) {
    console.log(`Next: write the design brief (manuscripts/${slug}.design.md, see .claude/skills/custom-sermon-build), then  npm run scene:new -- --all\n`);
    process.exit(0);
  }
}
console.log(has("select") ? "\nNext: look at the contact sheet above, then  npm run export:sunday\n" : `\nNext: npm run deck:from-manuscript -- ${rel(planShown)} --select\n`);
