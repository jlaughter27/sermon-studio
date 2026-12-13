#!/usr/bin/env node
/**
 * The sermon week kit: everything around Sunday, built from the approved slide plan.
 * Process and the questions to ask: .claude/skills/sermon-week-kit/SKILL.md
 *
 *   npm run week:new [-- --only=small-group,devotional,family,notes,prayer-guide,recap-email,social-captions,youtube]
 *        start manuscripts/<deck>.week/ from the templates (never overwrites a file)
 *   npm run week:check
 *        scripture word for word against the plan, every fill-in blank on a slide, credit lines,
 *        nothing left as a {{placeholder}}
 *   npm run week:pdf [-- --large-print]
 *        print every handout to out/week/<deck>/ (sermon notes also get an answer key)
 *   npm run week:social [-- --slides=SP2-02,SP2-07] [-- --sizes=4x5,story]
 *        render slides as social images (1080×1350 and 1080×1920) using their own scenes
 *
 * The deck is the active deck unless --deck=<id> is given. Nothing here fetches scripture.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";
import { loadChurchConfig, studioChromiumOptions } from "./lib/runtime.mjs";
import { parsePlan } from "./lib/manuscript.mjs";
import { blanksIn, markdownToHtml, parseFrontMatter, scriptureBlocks } from "./lib/markdown.mjs";
import { firstMissingWord, wordsOnSlide, wordTokens } from "./lib/scenes.mjs";

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => rest.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = (name) => rest.includes(`--${name}`);
const fail = (message) => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};

const deck = getActiveDeckInfo();
const deckId = flag("deck") ?? deck.deckId;
if (flag("deck") && flag("deck") !== deck.deckId) fail(`--deck=${flag("deck")} is not the active deck (${deck.deckId}). Select it first:  npm run deck:select -- ${flag("deck")}`);
const weekDir = path.join(STUDIO_ROOT, "manuscripts", `${deckId}.week`);
const outDir = path.join(STUDIO_ROOT, "out/week", deckId);
const templatesDir = path.join(STUDIO_ROOT, "manuscripts/week-templates");
const rel = (p) => path.relative(STUDIO_ROOT, p);
const docsIn = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".md")).sort() : []);
const TEXT_ONLY = new Set(["recap-email", "social", "youtube"]);

// ── week:new ──────────────────────────────────────────────────────────────────
if (command === "new") {
  const available = docsIn(templatesDir).map((f) => f.replace(/\.md$/, ""));
  const only = flag("only") ? flag("only").split(",").map((s) => s.trim()) : available;
  const unknown = only.filter((name) => !available.includes(name));
  if (unknown.length) fail(`No template for: ${unknown.join(", ")}. Templates: ${available.join(", ")}`);
  fs.mkdirSync(weekDir, { recursive: true });
  for (const name of only) {
    const to = path.join(weekDir, `${name}.md`);
    if (fs.existsSync(to)) console.log(`· ${rel(to)} already exists (left as it is)`);
    else {
      fs.copyFileSync(path.join(templatesDir, `${name}.md`), to);
      console.log(`✓ ${rel(to)}`);
    }
  }
  const stylePath = path.join(weekDir, "style.json");
  if (!fs.existsSync(stylePath)) {
    fs.writeFileSync(
      stylePath,
      `${JSON.stringify({ accent: "#9a6b1f", ink: "#211b14", soft: "#6b5d4d", paper: "#ffffff", display: "Gloock", text: "Cormorant Garamond", note: "Match the series look: copy the accent and ink colours from src/bespoke/<deck>/theme.tsx." }, null, 2)}\n`
    );
    console.log(`✓ ${rel(stylePath)}   (print colours and type: match the series look)`);
  }
  console.log(`\nFill each file in from the manuscript and the approved plan (see .claude/skills/sermon-week-kit), then  npm run week:check\n`);
  process.exit(0);
}

// ── shared: the approved words ────────────────────────────────────────────────
const planPath = path.join(STUDIO_ROOT, "manuscripts", `${deckId}.plan.md`);
const plan = fs.existsSync(planPath) ? parsePlan(fs.readFileSync(planPath, "utf8"), {}) : null;
const normalise = (s) =>
  String(s ?? "")
    .replace(/\(\d{1,3}\)\s*/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
const planScripture = plan ? plan.items.filter((i) => i.type === "SCRIPTURE").map((i) => normalise(i.text)).join(" ") : "";

// ── week:check ────────────────────────────────────────────────────────────────
if (command === "check") {
  const docs = docsIn(weekDir);
  if (docs.length === 0) fail(`No week kit for ${deckId} yet. Start one:  npm run week:new`);
  if (!plan) console.log(`! No slide plan at ${rel(planPath)}, so scripture cannot be checked against it.`);
  const slideTokens = deck.slides.map((s) => wordTokens(wordsOnSlide(s).map((p) => p.text).join(" ")).join(" "));
  let errors = 0;
  let usesEsv = false;
  console.log(`\nWeek kit check — ${deckId}\n`);
  for (const file of docs) {
    const { meta, body } = parseFrontMatter(fs.readFileSync(path.join(weekDir, file), "utf8"));
    const problems = [];
    const notes = [];
    const leftovers = [...body.matchAll(/\{\{([^}]{0,60})/g)].map((m) => m[1].trim());
    if (leftovers.length) problems.push(`${leftovers.length} placeholder(s) still to fill in, e.g. “{{${leftovers[0]}…”`);
    if (/\[verify|lorem ipsum|\bTODO\b|\bTBD\b/i.test(body)) problems.push("contains a [verify]/TODO/placeholder marker");
    const blocks = scriptureBlocks(body);
    const translations = new Set();
    for (const block of blocks) {
      const translation = block.ref.trim().split(/\s+/).pop();
      if (/^[A-Z]{2,5}$/.test(translation)) translations.add(translation);
      if (translation === "ESV") usesEsv = true;
      if (!block.text) problems.push(`line ${block.line}: [SCRIPTURE ${block.ref}] has no passage under it`);
      else if (plan && !planScripture.includes(normalise(block.text))) problems.push(`line ${block.line}: [SCRIPTURE ${block.ref}] is not word for word the passage in the approved plan`);
    }
    for (const t of translations) {
      if (t === "KJV") continue;
      const credit = new RegExp(`(scripture|quotations?|taken from|used by permission|©)[^\\n]*\\b${t}\\b|\\b${t}\\b[^\\n]*(©|used by permission|all rights reserved)`, "i");
      if (!credit.test(body)) problems.push(`quotes the ${t} but has no ${t} credit line (copy the publisher's current notice from its permissions page)`);
    }
    if (meta.kind === "notes") {
      for (const blank of blanksIn(body)) {
        const wanted = wordTokens(blank).join(" ");
        if (!slideTokens.some((tokens) => ` ${tokens} `.includes(` ${wanted} `))) problems.push(`the blank [[${blank}]] is not on any slide, so the handout and the screen would not match`);
      }
    }
    if (meta.kind === "devotional") {
      const days = body.split(/^## /m).slice(1);
      days.forEach((day, i) => {
        const prose = day.replace(/^>.*$/gm, "").replace(/\*\*[^*]+\*\*.*$/gm, "");
        const words = prose.split(/\s+/).filter(Boolean).length;
        if (words > 260) notes.push(`day ${i + 1} is about ${words} words; aim for about 150–200`);
      });
    }
    errors += problems.length;
    console.log(`${problems.length ? "✗" : "✓"} ${file}${meta.kind ? `  (${meta.kind})` : ""}`);
    for (const p of problems) console.log(`    ✗ ${p}`);
    for (const n of notes) console.log(`    ! ${n}`);
  }
  if (usesEsv && !loadChurchConfig().esvAiAcknowledged) {
    console.log(`\n! ESV: Crossway's permissions page says ESV text may not be "used, accessed, or processed by any artificial intelligence (AI) system". Let the church decide; if they choose to go ahead, add "esvAiAcknowledged": true to church.config.json and this note stops.`);
  }
  console.log(errors ? `\n✗ ${errors} problem(s) to fix before printing.\n` : `\n✓ Ready to print:  npm run week:pdf\n`);
  process.exit(errors ? 1 : 0);
}

// ── week:pdf ──────────────────────────────────────────────────────────────────
if (command === "pdf") {
  const docs = docsIn(weekDir);
  if (docs.length === 0) fail(`No week kit for ${deckId} yet. Start one:  npm run week:new`);
  const style = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(weekDir, "style.json"), "utf8"));
    } catch {
      return {};
    }
  })();
  const config = loadChurchConfig();
  const large = has("large-print");
  const font = (family, file, weight, italic = false) =>
    `@font-face{font-family:"${family}";src:url("file://${path.join(STUDIO_ROOT, "node_modules", file)}") format("woff2");font-weight:${weight};font-style:${italic ? "italic" : "normal"}}`;
  const fontFaces = [
    font("Gloock", "@fontsource/gloock/files/gloock-latin-400-normal.woff2", 400),
    font("Cormorant Garamond", "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2", 400),
    font("Cormorant Garamond", "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2", 400, true),
    font("Cormorant Garamond", "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2", 600),
    font("Cormorant Garamond", "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-700-normal.woff2", 700),
  ].join("\n");
  const css = (size) => {
    const half = size === "half-letter";
    // Cormorant has a small x-height, so its point sizes run larger than a typical text face.
    const base = large ? 18 : half ? 12.5 : 13.5;
    const textFamily = large ? `"Helvetica Neue", Arial, sans-serif` : `"${style.text ?? "Cormorant Garamond"}", Georgia, serif`;
    return `${fontFaces}
@page{size:${half ? "5.5in 8.5in" : "letter"};margin:${half ? "0.5in 0.55in 0.6in" : "0.75in 0.8in 0.85in"};@bottom-center{content:${JSON.stringify(config.churchName ?? "")};font-family:${textFamily};font-size:${base * 0.7}pt;color:${style.soft ?? "#6b5d4d"}}}
*{box-sizing:border-box}
body{margin:0;color:${style.ink ?? "#211b14"};background:${style.paper ?? "#fff"};font-family:${textFamily};font-size:${base}pt;line-height:1.45}
h1{font-family:"${style.display ?? "Gloock"}",Georgia,serif;font-weight:400;font-size:${base * 2.1}pt;line-height:1.05;margin:0 0 4pt}
h2{font-family:"${style.display ?? "Gloock"}",Georgia,serif;font-weight:400;font-size:${base * 1.25}pt;color:${style.accent ?? "#9a6b1f"};margin:2pt 0 12pt}
h3{font-size:${base * 1.05}pt;text-transform:uppercase;letter-spacing:.08em;color:${style.accent ?? "#9a6b1f"};margin:16pt 0 4pt;font-weight:700}
p{margin:0 0 8pt}
ol,ul{margin:0 0 8pt 0;padding-left:1.3em}li{margin:0 0 6pt}
hr{border:0;border-top:1px solid ${style.soft ?? "#6b5d4d"}55;margin:16pt 0}
blockquote{margin:8pt 0 12pt;padding:8pt 12pt;border-left:3px solid ${style.accent ?? "#9a6b1f"};background:${style.accent ?? "#9a6b1f"}0d}
blockquote p{margin:0;font-style:italic}
blockquote.scripture p{font-style:normal;font-size:${base * 1.05}pt}
blockquote cite{display:block;margin-top:4pt;font-style:normal;font-size:${base * 0.8}pt;letter-spacing:.06em;text-transform:uppercase;color:${style.soft ?? "#6b5d4d"}}
.blank{display:inline-block;min-width:calc(var(--chars) * 0.62em);border-bottom:1px solid currentColor;height:1em;vertical-align:-0.1em}
.blank.filled{min-width:0;height:auto;border-bottom:1px solid currentColor;font-weight:700;color:${style.accent ?? "#9a6b1f"}}
.lines .line{display:block;height:${base * 2}pt;border-bottom:1px solid ${style.soft ?? "#6b5d4d"}88}
.page-break{break-before:page}
`;
  };
  const { createPrinter } = await import("./lib/print-pdf.mjs");
  fs.mkdirSync(outDir, { recursive: true });
  const printer = await createPrinter();
  const made = [];
  try {
    for (const file of docs) {
      const name = file.replace(/\.md$/, "");
      const { meta, body } = parseFrontMatter(fs.readFileSync(path.join(weekDir, file), "utf8"));
      if (TEXT_ONLY.has(meta.kind)) {
        // Text deliverables: plain text to paste, and simple HTML for email.
        const plain = body.replace(/^#+\s*/gm, "").replace(/\*\*/g, "").replace(/^>\s?\[SCRIPTURE ([^\]]+)\]\s*$/gm, "($1)").replace(/^>\s?/gm, "");
        fs.writeFileSync(path.join(outDir, `${name}.txt`), plain.trim() + "\n");
        if (meta.kind === "recap-email") fs.writeFileSync(path.join(outDir, `${name}.html`), `<!doctype html><meta charset="utf-8"><div style="max-width:600px;margin:auto;font-family:Georgia,serif;line-height:1.5">${markdownToHtml(body, "key")}</div>`);
        made.push(`${name}.txt`);
        continue;
      }
      const versions = meta.kind === "notes" ? [["handout", ""], ["key", "-answer-key"]] : [["key", ""]];
      for (const [mode, suffix] of versions) {
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${meta.title ?? name}</title><style>${css(meta.size)}</style></head><body>${markdownToHtml(body, mode)}</body></html>`;
        const htmlPath = path.join(outDir, `${name}${suffix}${large ? "-large-print" : ""}.html`);
        const pdfPath = htmlPath.replace(/\.html$/, ".pdf");
        fs.writeFileSync(htmlPath, html);
        await printer.print(htmlPath, pdfPath);
        fs.rmSync(htmlPath);
        made.push(rel(pdfPath));
        // A picture of page 1, so the work can be looked at, not just trusted.
        try {
          execFileSync("pdftoppm", ["-png", "-r", "60", "-f", "1", "-l", "1", "-singlefile", pdfPath, pdfPath.replace(/\.pdf$/, "-page1")], { stdio: "ignore" });
        } catch {
          // pdftoppm (poppler) is optional
        }
      }
    }
  } finally {
    await printer.close();
  }
  console.log(`\nWeek kit — ${deckId}\n`);
  for (const m of made) console.log(`  ✓ ${m}`);
  console.log(`\nFolder: ${rel(outDir)}  (page-1 previews are saved beside each PDF when poppler is installed)\n`);
  process.exit(0);
}

// ── week:social ───────────────────────────────────────────────────────────────
if (command === "social") {
  const SIZES = { "4x5": [1080, 1350], story: [1080, 1920], square: [1080, 1080] };
  const sizes = (flag("sizes") ?? "4x5,story").split(",").map((s) => s.trim());
  const badSize = sizes.find((s) => !SIZES[s]);
  if (badSize) fail(`Unknown size "${badSize}". Use: ${Object.keys(SIZES).join(", ")}`);
  const SHAREABLE = new Set(["kit-statement", "kit-question", "kit-quote", "kit-scripture", "kit-title"]);
  const wanted = flag("slides")?.split(",").map((s) => s.trim());
  const slides = deck.slides.filter((s) =>
    wanted ? wanted.some((w) => s.id === w || s.id.startsWith(`${w}-`) || s.bespokeSceneId === w) : SHAREABLE.has(s.kitLayout ?? s.layout)
  );
  if (slides.length === 0) fail("No slides chosen. Pass --slides=<slide or scene ids>.");
  const { bundle } = await import("@remotion/bundler");
  const { getCompositions, openBrowser, renderStill } = await import("@remotion/renderer");
  const { createBrowserLogFilter } = await import("./lib/browser-log.mjs");
  const socialDir = path.join(outDir, "social");
  fs.mkdirSync(socialDir, { recursive: true });
  console.log(`Bundling…`);
  const serveUrl = await bundle({ entryPoint: path.join(STUDIO_ROOT, "src/index.ts") });
  const browser = await openBrowser("chrome", { chromiumOptions: studioChromiumOptions() });
  const log = createBrowserLogFilter();
  const results = [];
  try {
    const comps = await getCompositions(serveUrl, { puppeteerInstance: browser, inputProps: {}, onBrowserLog: log.onBrowserLog });
    for (const slide of slides) {
      const comp = comps.find((c) => c.id === slide.id);
      if (!comp) {
        results.push(`✗ ${slide.id}: not registered as a composition`);
        continue;
      }
      for (const size of sizes) {
        const [width, height] = SIZES[size];
        const out = path.join(socialDir, `${slide.id}-${size}.png`);
        try {
          await renderStill({ composition: { ...comp, width, height }, serveUrl, puppeteerInstance: browser, onBrowserLog: log.onBrowserLog, frame: comp.durationInFrames - 1, output: out, imageFormat: "png" });
          results.push(`✓ ${rel(out)}`);
        } catch (err) {
          results.push(`✗ ${slide.id} at ${size}: ${String(err?.message ?? err).split("\n")[0]}`);
        }
      }
    }
  } finally {
    await browser.close({ silent: true });
    log.report();
  }
  console.log(`\nSocial images — ${deckId}\n`);
  for (const r of results) console.log(`  ${r}`);
  console.log(`\nLook at every image: a scene designed for the wall may need a portrait layout (read the aspect from useVideoConfig()). Captions: manuscripts/${deckId}.week/social-captions.md\n`);
  process.exit(results.some((r) => r.startsWith("✗")) ? 1 : 0);
}

fail("Commands: npm run week:new | week:check | week:pdf | week:social");
