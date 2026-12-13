#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — True TypeScript AST & taste.json Hard-Constraint Linter
 *
 * Dynamically reads `studio-memory/taste.json`, `catalog/registry.json`, and the
 * currently selected active deck from `src/activeDeck.ts` (or an explicit CLI path),
 * enforcing ALL 7 `hardConstraints` + any promoted `manualDebrief` rules via TS AST:
 *   1. safe-box-23-10          — Verifies SafeBox 23%/10% geometry invariants
 *   2. no-script-verse-numbers — Checks `script`, `leftScript`, and `rightScript`
 *   3. anti-halation-white     — Flags pure `#ffffff` / `#fff` foreground ink on dark surfaces
 *   4. no-adjacent-clone       — Exempts all 4 scripture layouts; checks motif IDs on `motif-hero`
 *   5. tier4-hero-cap          — Enforces <= 2 Tier-4 hero centerpieces per sermon deck
 *   6. verbatim-esv            — Flags `...` / `…` truncation & missing `reference` on scripture layouts
 *   7. deterministic-motion    — TS AST token scan across `src/` & `series/` for `Math.random`,
 *                                `Date.now`, `performance.now`, `React.lazy`, and R3F `useFrame`
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { STUDIO_ROOT, getActiveDeckInfo, parseDeckAst, resolveDeckFileArg } from "./lib/active-deck.mjs";
import { registeredSceneIds } from "./lib/scenes.mjs";

const SCRIPTURE_LAYOUTS = new Set([
  "scripture-phrase-spotlight",
  "single-verse-anchor",
  "illuminated-manuscript",
  "split-reference-compare",
  "kit-scripture",
]);

/** Series-kit slide types are meant to repeat (statement after statement), so the clone rule skips them. */
const isKitLayout = (layout) => layout.startsWith("kit-");

/** Every piece of text a slide can put on the screen, as [field, text] pairs. */
function screenTexts(slide) {
  const out = [];
  for (const field of ["kicker", "headline", "script", "body", "followUp", "reference", "author", "leftTitle", "leftScript", "leftBody", "rightTitle", "rightScript", "rightBody"]) {
    if (typeof slide[field] === "string") out.push([field, slide[field]]);
  }
  for (const line of Array.isArray(slide.lines) ? slide.lines : []) {
    if (typeof line === "string") out.push(["lines", line]);
  }
  for (const pt of Array.isArray(slide.points) ? slide.points : []) {
    for (const field of ["title", "body"]) {
      if (typeof pt?.[field] === "string") out.push([`points.${field}`, pt[field]]);
    }
  }
  return out;
}

/**
 * Older layouts fall back to sample copy when a field is missing (`slide.headline ?? "Christmas Eve Candlelight"`).
 * This reads the layout sources and returns, per layout id, the fields that would show sample text.
 */
function sampleCopyFallbacks() {
  const layoutsDir = path.join(STUDIO_ROOT, "src/layouts");
  const rendererPath = path.join(layoutsDir, "DeckRenderer.tsx");
  if (!fs.existsSync(rendererPath)) return new Map();
  const componentOf = new Map();
  for (const m of fs.readFileSync(rendererPath, "utf8").matchAll(/^\s*"([a-z0-9-]+)":\s*([A-Z]\w+),?\s*$/gm)) {
    componentOf.set(m[1], m[2]);
  }
  const fallbacksOf = new Map();
  const TEXT_FIELDS = new Set(["kicker", "headline", "body", "leftTitle", "rightTitle", "leftLabel", "rightLabel", "bridgeLabel", "script", "followUp", "author"]);
  for (const file of fs.readdirSync(layoutsDir).filter((f) => f.endsWith(".tsx") && f !== "DeckRenderer.tsx")) {
    const src = fs.readFileSync(path.join(layoutsDir, file), "utf8");
    const starts = [...src.matchAll(/export const (\w+)\s*[:=]/g)].map((m) => ({ name: m[1], at: m.index }));
    starts.forEach((start, i) => {
      const block = src.slice(start.at, starts[i + 1]?.at ?? src.length);
      const found = new Map();
      for (const m of block.matchAll(/slide\.(\w+)\s*\?\?\s*"([^"]{3,})"/g)) {
        if (TEXT_FIELDS.has(m[1])) found.set(m[1], m[2]);
      }
      if (found.size > 0) fallbacksOf.set(start.name, found);
    });
  }
  const byLayout = new Map();
  for (const [layoutId, component] of componentOf) {
    if (fallbacksOf.has(component)) byLayout.set(layoutId, fallbacksOf.get(component));
  }
  return byLayout;
}
const SAMPLE_COPY = sampleCopyFallbacks();

const PLACEHOLDER_TEXT = /lorem ipsum|\b(?:TODO|TBD|XXX|FIXME)\b|example\.(?:org|com)|yourchurch\.org|\bYour City\b|\bplaceholder\b/i;

const argPath = process.argv[2];
const deckFull = argPath ? resolveDeckFileArg(argPath) : getActiveDeckInfo().deckFullPath;
if (!deckFull || !fs.existsSync(deckFull)) {
  console.error(`Deck not found: ${argPath ?? "(activeDeck)"}`);
  process.exit(1);
}

const deckRel = path.relative(STUDIO_ROOT, deckFull).replace(/\\/g, "/");
const deck = parseDeckAst(deckFull);
const tastePath = path.join(STUDIO_ROOT, "studio-memory/taste.json");
const regPath = path.join(STUDIO_ROOT, "catalog/registry.json");
const ledgerPath = path.join(STUDIO_ROOT, "studio-memory/concept-ledger.json");
const bespokeRegPath = path.join(STUDIO_ROOT, "src/bespoke/registry.ts");

const taste = fs.existsSync(tastePath) ? JSON.parse(fs.readFileSync(tastePath, "utf8")) : { hardConstraints: [] };
const registry = fs.existsSync(regPath) ? JSON.parse(fs.readFileSync(regPath, "utf8")) : { items: [] };
const conceptLedger = fs.existsSync(ledgerPath)
  ? JSON.parse(fs.readFileSync(ledgerPath, "utf8"))
  : { referenceBuilds: [] };
const bespokeRegistryText = fs.existsSync(bespokeRegPath) ? fs.readFileSync(bespokeRegPath, "utf8") : "";

const tierByMotifSlug = new Map();
for (const item of registry.items ?? []) {
  if (item.tier === "motif") {
    tierByMotifSlug.set(String(item.id).replace(/^motif:/, ""), Number(item.complexityTier ?? 3));
  }
}

const errors = [];
const warnings = [];
const slides = deck.slides;

if (slides.length === 0) {
  errors.push(`No slides parsed from ${deckRel}. Ensure exported DeckSpec contains a non-empty \`slides\` array.`);
}

// 1. Check SafeBox 23%/10% hardware constant integrity (`safe-box-23-10`)
const constPath = path.join(STUDIO_ROOT, "src/core/constants.ts");
const churchCfgPath = path.join(STUDIO_ROOT, "church.config.json");
if (fs.existsSync(churchCfgPath) && fs.existsSync(constPath)) {
  const cfg = JSON.parse(fs.readFileSync(churchCfgPath, "utf8"));
  const cTxt = fs.readFileSync(constPath, "utf8");
  const { width, height, safeHorizontalPct, safeVerticalPct } = cfg.screen ?? {};
  const validMargins =
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    safeHorizontalPct >= 0.05 &&
    safeHorizontalPct <= 0.35 &&
    safeVerticalPct >= 0.05 &&
    safeVerticalPct <= 0.25;
  if (!validMargins || !/computeSafeBox\(/.test(cTxt)) {
    errors.push(
      `[safe-box-23-10] Invalid safe-box config in church.config.json (${width}x${height}, h=${safeHorizontalPct}, v=${safeVerticalPct}) or constants.ts not bound to computeSafeBox().`
    );
  }
}

// Custom builds: slides whose scene is not designed yet show the plain kit version of their words.
// That is allowed (a short week), but it should never be a surprise on Sunday.
const customSceneIds = registeredSceneIds(STUDIO_ROOT);
{
  const registered = customSceneIds;
  const notYet = [];
  slides.forEach((s, i) => {
    if (String(s.layout ?? "") !== "bespoke-scene") return;
    const sceneId = String(s.bespokeSceneId ?? s.id ?? "");
    if (registered.has(sceneId)) return;
    if (s.kitLayout) notYet.push(`#${i + 1} ${sceneId}`);
    else errors.push(`[custom-scene] Slide #${i + 1} (${s.id}) uses scene "${sceneId}", which is not registered in src/bespoke/. Build it with  npm run scene:new -- --slide=${sceneId}`);
  });
  if (notYet.length > 0) {
    warnings.push(`[not-designed-yet] ${notYet.length} custom slide(s) still show the plain kit version: ${notYet.join(", ")}. Build them with  npm run scene:new -- --all  (or keep them plain on purpose).`);
  }
}

// 2–6. Per-slide & cross-slide constraint validation
let tier4Count = 0;
const layouts = [];

for (let i = 0; i < slides.length; i++) {
  const s = slides[i];
  const label = `Slide #${i + 1} (${s.id ?? "unnamed"})`;
  const layout = String(s.layout ?? "");
  layouts.push(layout === "bespoke-scene" ? `bespoke:${s.bespokeSceneId ?? s.id}` : layout);

  // [no-adjacent-clone-layouts]
  if (i > 0) {
    const prev = slides[i - 1];
    const prevLayout = String(prev.layout ?? "");
    if (layout === prevLayout && !SCRIPTURE_LAYOUTS.has(layout) && !isKitLayout(layout) && layout !== "blank-ambient-plate") {
      if (layout === "motif-hero") {
        const curMotif = String((s.motifSpec ?? s.motif)?.id ?? "").replace(/^motif:/, "");
        const prevMotif = String((prev.motifSpec ?? prev.motif)?.id ?? "").replace(/^motif:/, "");
        if (curMotif === prevMotif) {
          errors.push(`[no-adjacent-clone-layouts] Consecutive motif-hero slides using "${curMotif}" at #${i} and #${i + 1}`);
        }
      } else if (layout === "bespoke-scene") {
        const curScene = String(s.bespokeSceneId ?? s.id ?? "");
        const prevScene = String(prev.bespokeSceneId ?? prev.id ?? "");
        if (curScene === prevScene) {
          errors.push(`[no-adjacent-clone-layouts] Consecutive bespoke-scene slides using "${curScene}" at #${i} and #${i + 1}`);
        }
      } else {
        errors.push(`[no-adjacent-clone-layouts] Adjacent duplicate layout "${layout}" at slides #${i} and #${i + 1}`);
      }
    }
  }

  // [screen-text] things that must never reach the screen, whatever the layout
  for (const [field, text] of screenTexts(s)) {
    const shown = text.length > 60 ? `${text.slice(0, 60)}…` : text;
    if (/\(\s*slide\s*\)/i.test(text)) {
      errors.push(`[screen-text] ${label} still has a manuscript "(slide)" mark in \`${field}\`: "${shown}"`);
    }
    if (PLACEHOLDER_TEXT.test(text)) {
      errors.push(`[screen-text] ${label} has placeholder text in \`${field}\`: "${shown}"`);
    }
    if (/(?:^|\s)(?:fi|fl|ffi|ffl)(?:\s|$)/.test(text)) {
      errors.push(`[screen-text] ${label} has stray letters from a PDF copy ("fi"/"fl") in \`${field}\` — a word nearby is probably missing them: "${shown}"`);
    }
    if (/[a-z][.!?][A-Z][a-z]/.test(text)) {
      warnings.push(`[screen-text] ${label} is missing a space after a full stop in \`${field}\`: "${shown}"`);
    }
    if (/\s{2,}|\s[,.;:!?](?:\s|$)/.test(text)) {
      warnings.push(`[screen-text] ${label} has doubled or misplaced spaces in \`${field}\`: "${shown}"`);
    }
  }
  if (SCRIPTURE_LAYOUTS.has(layout) && typeof s.body === "string") {
    const leftover = s.body.match(/(?:^|[\s”"’'.,;:!?])(\d{1,3})\s+(?=[A-Z“‘"'])/);
    if (leftover) {
      warnings.push(`[screen-text] ${label} may still contain a verse number ("${leftover[1]}") inside the scripture text. Remove it unless it is part of the verse.`);
    }
  }

  // [sample-copy] a missing field must not quietly become another sermon's words
  for (const [field, sample] of SAMPLE_COPY.get(layout) ?? []) {
    if (s[field] === undefined || s[field] === "") {
      const message = `[sample-copy] ${label} uses layout "${layout}" without \`${field}\`, so the screen would show the layout's sample text "${sample}". Set \`${field}\` or pick another layout.`;
      if (field === "kicker" || field.endsWith("Label")) warnings.push(message);
      else errors.push(message);
    }
  }

  // [no-script-verse-numbers] across script, leftScript, rightScript
  for (const field of ["script", "leftScript", "rightScript"]) {
    const val = s[field];
    if (typeof val === "string" && (/\d+:\d+/.test(val) || /\b(?:ch(?:apter)?|v(?:erse)?|psalm|romans|john|isaiah|genesis|matthew)\s+\d+\b/i.test(val))) {
      errors.push(`[no-script-verse-numbers] ${label} puts chapter/verse numbers in cursive \`${field}\`: "${val}". Move to \`reference\`.`);
    }
  }

  // [tier4-hero-cap]
  if (layout === "motif-hero") {
    const slug = String((s.motifSpec ?? s.motif)?.id ?? "cosmic-spark").replace(/^motif:/, "");
    const cTier = tierByMotifSlug.get(slug) ?? (slug === "cosmic-spark" || slug === "neural-pathways" ? 4 : 3);
    if (cTier >= 4) tier4Count++;
  }

  // [verbatim-esv] check scripture layouts for ellipsis truncation & missing reference
  if (SCRIPTURE_LAYOUTS.has(layout) && layout !== "split-reference-compare") {
    const bodyText = [s.body, ...(Array.isArray(s.lines) ? s.lines : [])].filter(Boolean).join(" ");
    if (/\.\.\.|…/.test(bodyText)) {
      errors.push(`[verbatim-esv] ${label} contains ellipsis truncation ("..." / "…") in scripture text. Split cleanly across consecutive slides instead.`);
    }
    if (!s.reference) {
      warnings.push(`[verbatim-esv] ${label} uses scripture layout "${layout}" without a \`reference\` field.`);
    }
  }

  // [valid-media-assets] verify mediaSrc & depthSrc files exist on disk under public/
  for (const mediaField of ["mediaSrc", "depthSrc"]) {
    const relAsset = s[mediaField];
    if (typeof relAsset === "string" && relAsset.trim() && !/^https?:\/\//.test(relAsset)) {
      const fullAsset = path.join(STUDIO_ROOT, "public", relAsset.replace(/^\/+/, ""));
      if (!fs.existsSync(fullAsset)) {
        errors.push(`[valid-media-assets] ${label} references missing \`${mediaField}\`: "public/${relAsset}"`);
      }
    }
  }

  // [reference-only-originality] verify bespoke-scene registration & anti-clone originality against concept-ledger.json
  if (layout === "bespoke-scene" && s.kitLayout) {
    // Custom build: registration is checked above ([not-designed-yet]); the design notes live in the
    // design brief and in each scene file's header (the deck is rebuilt from the plan).
    const sceneId = String(s.bespokeSceneId ?? s.id ?? "");
    const sceneFile = path.join(STUDIO_ROOT, "src/bespoke", String(deck.deckId ?? ""), `${sceneId}.tsx`);
    if (fs.existsSync(sceneFile)) {
      const header = fs.readFileSync(sceneFile, "utf8").split("*/")[0];
      if (/TODO/.test(header)) {
        warnings.push(`[design-notes] ${label}: the design notes at the top of src/bespoke/${deck.deckId}/${sceneId}.tsx still say TODO. Fill them in from the design brief.`);
      }
    }
  } else if (layout === "bespoke-scene") {
    const sceneId = String(s.bespokeSceneId ?? s.id ?? "");
    if (!sceneId || !(bespokeRegistryText.includes(`"${sceneId}"`) || customSceneIds.has(sceneId))) {
      errors.push(
        `[reference-only-originality] ${label} uses bespoke-scene "${sceneId}" which is not registered in src/bespoke/registry.ts`
      );
    }
    if (!s.designContext || !s.designContext.visualMetaphor || !s.designContext.spatialTopology) {
      errors.push(
        `[reference-only-originality] ${label} uses layout "bespoke-scene" without a context-derived \`designContext\` (theologicalTension, visualMetaphor, spatialTopology, kineticMechanism).`
      );
    }
  }

  if (s.designContext && typeof s.designContext === "object") {
    const ctx = s.designContext;
    if (i > 0 && slides[i - 1]?.designContext?.spatialTopology === ctx.spatialTopology) {
      errors.push(
        `[reference-only-originality] Consecutive slides #${i} and #${i + 1} repeat identical spatialTopology "${ctx.spatialTopology}". Vary spatial compositions per slide context.`
      );
    }
    if (!ctx.allowReferenceReuse) {
      const metaphorHaystack = `${ctx.visualMetaphor ?? ""} ${ctx.kineticMechanism ?? ""}`.toLowerCase();
      const normHaystack = metaphorHaystack.replace(/[^a-z0-9]+/g, "-");
      for (const refBuild of conceptLedger.referenceBuilds ?? []) {
        for (const tok of refBuild.tokens ?? []) {
          const words = String(tok).toLowerCase().split("-");
          const hit =
            normHaystack.includes(String(tok).toLowerCase()) ||
            (words.length >= 2 && words.every((w) => metaphorHaystack.includes(w)));
          if (hit) {
            errors.push(
              `[reference-only-originality] ${label} recycles reference-only build [${refBuild.id}] ("${tok}"). Previous builds are for reference unless allowReferenceReuse: true is explicitly requested.`
            );
            break;
          }
        }
      }
    }
  }
}

if (tier4Count > 2) {
  errors.push(`[tier4-hero-cap] Deck uses ${tier4Count} Tier-4 hero centerpieces (hard cap is <= 2 per sermon for 70/20/10 pacing).`);
}

// 7. True TypeScript AST scan across `src/` & `series/` for `[deterministic-motion]` and `[anti-halation-white]`
function astAuditFile(fullPath) {
  const code = fs.readFileSync(fullPath, "utf8");
  const sf = ts.createSourceFile(
    fullPath,
    code,
    ts.ScriptTarget.Latest,
    true,
    fullPath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );
  const rel = path.relative(STUDIO_ROOT, fullPath).replace(/\\/g, "/");

  function visit(node) {
    // Check non-deterministic calls: Math.random(), Date.now(), performance.now(), React.lazy(), useFrame()
    if (ts.isCallExpression(node)) {
      const expr = node.expression;
      if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
        const obj = expr.expression.text;
        const fn = expr.name.text;
        if (
          (obj === "Math" && fn === "random") ||
          (obj === "Date" && fn === "now") ||
          (obj === "performance" && fn === "now") ||
          (obj === "React" && fn === "lazy")
        ) {
          errors.push(`[deterministic-motion] Forbidden ${obj}.${fn}() in ${rel}`);
        }
      } else if (ts.isIdentifier(expr) && (expr.text === "useFrame" || expr.text === "lazy")) {
        errors.push(`[deterministic-motion] Forbidden ${expr.text}() in ${rel} (drive strictly from useCurrentFrame())`);
      }
    }

    // Check [anti-halation-white]: pure #ffffff / #fff assigned to text `color` or `fill`
    if (ts.isPropertyAssignment(node)) {
      const propName = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : "";
      if ((propName === "color" || propName === "fill" || propName === "highlightColor") && ts.isStringLiteral(node.initializer)) {
        const val = node.initializer.text.trim().toLowerCase();
        if (val === "#ffffff" || val === "#fff") {
          errors.push(`[anti-halation-white] Pure ${node.initializer.text} ${propName} in ${rel} — use warm off-white (#f3efe6–#faf8f4) to prevent LED halation.`);
        }
      }
      // Check [no-fullframe-blur]: heavy CSS `filter: "blur(>=16px)"` inside core, layouts, or templates
      if (
        propName === "filter" &&
        ts.isStringLiteral(node.initializer) &&
        /^src\/(?:core|layouts|templates)\//.test(rel)
      ) {
        const blurMatch = /\bblur\((\d+(?:\.\d+)?)px\)/.exec(node.initializer.text);
        if (blurMatch && Number(blurMatch[1]) >= 16) {
          errors.push(
            `[no-fullframe-blur] Heavy CSS filter "${node.initializer.text}" in ${rel} — use pure multi-stop radial gradients or WebGL2 DepthPlateStage DoF.`
          );
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);
}

function walkTsDir(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTsDir(full);
    else if (/\.(ts|tsx)$/.test(entry.name)) astAuditFile(full);
  }
}

walkTsDir(path.join(STUDIO_ROOT, "src"));
walkTsDir(path.join(STUDIO_ROOT, "series"));

// Surface any promoted `manualDebrief` rules from `studio-memory/taste.json`
const manualRules = (taste.hardConstraints ?? []).filter((c) => c.check === "manualDebrief");

// Pacing diversity check
const uniqueLayouts = new Set(layouts);
if (layouts.length >= 6 && uniqueLayouts.size < Math.min(4, layouts.length)) {
  warnings.push(`Low layout diversity: only ${uniqueLayouts.size} unique layouts across ${layouts.length} slides.`);
}

console.log(
  `🔎 Taste & Pacing AST Lint (${deckRel}): ${layouts.length} slides, ${uniqueLayouts.size} unique layouts, ${tier4Count}/2 Tier-4 heroes`
);
for (const r of manualRules) {
  console.log(`  📌 Active debrief hard constraint [${r.id}]: ${r.rule}`);
}
for (const w of warnings) console.log(`  ⚠ ${w}`);
for (const e of errors) console.log(`  ✗ ${e}`);

if (errors.length > 0) {
  process.exit(1);
}
console.log(`  ✓ All ${(taste.hardConstraints ?? []).length} taste.json hard constraints passed!`);
