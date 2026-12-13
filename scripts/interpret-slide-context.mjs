#!/usr/bin/env node
/**
 * Sermon Studio — Context-to-Bespoke Design Interpreter & Scaffolder
 *
 * Use it as an originality check: it flags ideas that repeat earlier builds (studio-memory/concept-ledger.json).
 * Its suggested metaphors come from a fixed keyword list, so do not use them as the design. The design
 * comes from reading the whole manuscript (see .claude/skills/custom-sermon-build). To start scenes for a
 * custom deck, use `npm run scene:new`.
 *
 * Commands:
 *   npm run studio:interpret                                         # Interpret & audit active deck slides
 *   npm run studio:interpret -- --text="Luke 2:14..." --ref="Luke 2" # Interpret a single slide's context
 *   npm run studio:interpret -- --deck=src/decks/my-sunday.deck.ts   # Audit an entire deck against concept-ledger.json
 *   npm run studio:bespoke -- --id=Advent-Prism --text="..."         # Interpret context + scaffold src/bespoke/<id>.tsx
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { STUDIO_ROOT, getActiveDeckInfo, parseDeckAst, resolveDeckFileArg } from "./lib/active-deck.mjs";

const args = process.argv.slice(2);
const textArg = args.find((a) => a.startsWith("--text="))?.slice(7);
const refArg = args.find((a) => a.startsWith("--ref="))?.slice(6);
const idArg = args.find((a) => a.startsWith("--id="))?.slice(5);
const deckArg = args.find((a) => a.startsWith("--deck="))?.slice(7);
const scaffold = args.includes("--scaffold");
const allowReuse = args.includes("--allow-reuse");

const ledgerPath = path.join(STUDIO_ROOT, "studio-memory/concept-ledger.json");
const ledgerJson = fs.existsSync(ledgerPath)
  ? JSON.parse(fs.readFileSync(ledgerPath, "utf8"))
  : { referenceBuilds: [] };
const referenceBuilds = ledgerJson.referenceBuilds ?? [];

const TOPOLOGIES = [
  "horizontal-musical-staff",
  "wing-loom-convergence",
  "diagonal-kenosis-staircase",
  "macro-specimen-split",
  "asymmetric-negative-void",
  "cantilever-counterweight",
  "radial-horizon-threshold",
  "vertical-stratigraphy-column",
  "interlocking-typographic-architecture",
];

const TOPOLOGY_DIRECTIVES = {
  "horizontal-musical-staff":
    "Full-span horizontal staff/wire structure; keep left silent zone sparse against right harmonic activity.",
  "wing-loom-convergence":
    "Converge wing vectors into left 38% mechanical/woven frame; set flush-left Swiss editorial copy on right 58%.",
  "diagonal-kenosis-staircase":
    "Set phrases directly onto 5 cantilevered descending stair treads (top-left -> bottom-right); scripture in lower-left void.",
  "macro-specimen-split":
    "Left half: macro physical/botanical cross-section with callout hairlines; Right half: flush-left specimen typography.",
  "asymmetric-negative-void":
    "Preserve >= 68% uninterrupted negative space; illuminate flush-right scripture strictly where the light beam lands.",
  "cantilever-counterweight":
    "Anchor monumental serif type on one margin balanced by a physical counterweight apparatus opposite.",
  "radial-horizon-threshold":
    "Split upper atmospheric vault and lower grounded platter along a 62% golden-ratio horizon.",
  "vertical-stratigraphy-column":
    "Stack chronological/exegetical strata vertically with monospace markers in a dedicated left gutter.",
  "interlocking-typographic-architecture":
    "Use oversized display letterforms themselves as structural columns, beams, and framing windows.",
  "editorial-sanctuary-center":
    "Calm sanctuary proclamation block with wide quiet margins.",
};

const LENSES = [
  {
    id: "silence-to-song",
    re: /\b(silen(?:ce|t)|song|sing|hymn|choir|gloria|voice|cry|trumpet|angelic|resonance)\b/i,
    tension: "Centuries of muted silence rupturing into harmonic resonance and living proclamation",
    metaphor:
      "Five taut 24k-gold musical staff strings dead-flat on the left silent span, plucked at an Incarnation strike point into standing harmonic waves with square Gregorian neumes crystallizing along the vibrating wires",
    topology: "horizontal-musical-staff",
    kinetic: "Damped transverse string-pluck standing wave physics + sequential musical neume crystallization",
    anchors: ["taut brass wire", "muted rest", "harmonic pluck", "Gregorian neumes"],
  },
  {
    id: "threads-of-prophecy",
    re: /\b(prophe(?:cy|t|cies)|fulfill(?:ed|ment)?|foretold|promis(?:e|ed)|woven|thread|garment|tapestry|scriptures|moses)\b/i,
    tension: "Disparate historical promises across centuries pulled taut into one unified fulfillment",
    metaphor:
      "Thirty-six catenary warp and weft threads anchored to micro-labeled prophecy bobbins in the outer wings converging into a live Jacquard shuttle frame weaving crimson, teal, and 24k-gold cloth",
    topology: "wing-loom-convergence",
    kinetic: "Reciprocating brass weaver's shuttle interlacing over-under textile rows under catenary thread tension",
    anchors: ["warp bobbins", "catenary threads", "Jacquard shuttle", "woven linen"],
  },
  {
    id: "kenosis-descent",
    re: /\b(empti(?:ed|ness)|humbl(?:e|ed|y)|servant|descend(?:ed)?|lowly|manger|flesh|form of god|likeness|downward|stoop)\b/i,
    tension: "Divine majesty voluntarily stepping downward into radical humility and human frailty",
    metaphor:
      "Five cantilevered architectural stone-and-paper steps descending diagonally from upper-left celestial 24k gold leaf down to lower-right humble crimson clay as liquid golden light pours down each riser",
    topology: "diagonal-kenosis-staircase",
    kinetic: "Gravity-fed luminous gold cascade flowing step-by-step down the five cantilevered risers",
    anchors: ["cantilevered steps", "downward risers", "poured liquid gold", "humble clay"],
  },
  {
    id: "remnant-stump-shoot",
    re: /\b(stump|jesse|shoot|root|branch|seed|deadwood|felled|axe|winter|sprout|remnant|lineage|david)\b/i,
    tension: "New messianic life sprouting directly from the center of a chopped-down royal lineage",
    metaphor:
      "Macro woodcut dendrochronology cross-section of a felled cedar stump with 48 dated growth rings and radial heartwood splits, sprouting a luminous peacock-teal and 24k-gold shoot straight from the innermost pith",
    topology: "macro-specimen-split",
    kinetic: "Radial tree-ring etching inward to the pith followed by organic unfurling stem & gold-veined leaf growth",
    anchors: ["felled stump", "dendrochronology growth rings", "heartwood crack", "living green shoot"],
  },
  {
    id: "unconquered-light-prism",
    re: /\b(dark(?:ness)?|shines|light|overcome|comprehend|shadow|blind|dawn|pierc(?:e|ing)|eclipse|lamp)\b/i,
    tension: "Overwhelming obsidian darkness unable to extinguish or corner a single razor-thin coherent beam of truth",
    metaphor:
      "Vast 75% negative-space obsidian charcoal chamber pierced by a pinpoint aperture beam striking an off-axis cut-glass prism, refracting via physical Snell dispersion into four volumetric Advent color bands with dust visible solely inside the beam",
    topology: "asymmetric-negative-void",
    kinetic: "Slow crystalline prism rotation shifting Snell refraction angles while airborne motes ignite only when crossing the ray cone",
    anchors: ["pinpoint slit beam", "cut-glass prism", "Snell spectral dispersion", "beam-lit dust"],
  },
  {
    id: "burden-rest-yoke",
    re: /\b(weary|heavy|laden|burden|rest|peace|still(?:ness)?|anxious|striving|yoke|exhale)\b/i,
    tension: "Crushing vertical compression releasing into buoyant architectural breathing room",
    metaphor:
      "Compressed letterpress lead-type lockup unclamping its iron quoins so cramped charcoal blocks float apart into wide, sunlit cotton-cream margins",
    topology: "interlocking-typographic-architecture",
    kinetic: "Mechanical decompression easing tight tracking and heavy mass into buoyant open kerning",
    anchors: ["letterpress chase", "decompression", "open margins"],
  },
];

function auditOriginality(metaphorText, allowReferenceReuse = false) {
  const norm = metaphorText.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const rawLower = metaphorText.toLowerCase();
  const collisions = [];
  for (const ref of referenceBuilds) {
    for (const tok of ref.tokens ?? []) {
      const words = tok.toLowerCase().split("-");
      const hit =
        norm.includes(tok.toLowerCase()) ||
        (words.length >= 2 ? words.every((w) => rawLower.includes(w)) : norm.split("-").includes(tok.toLowerCase()));
      if (hit) {
        collisions.push({ referenceId: ref.id, matchedToken: tok, summary: ref.summary });
        break;
      }
    }
  }
  const score = Math.max(0, Math.min(100, 96 - collisions.length * 40));
  return { passed: allowReferenceReuse || collisions.length === 0, score, collisions };
}

export function interpretContextItem({ id, text, reference, recentTopologies = [], existingDesignContext }) {
  if (existingDesignContext && existingDesignContext.visualMetaphor) {
    const audit = auditOriginality(
      `${existingDesignContext.visualMetaphor} ${existingDesignContext.kineticMechanism ?? ""}`,
      Boolean(existingDesignContext.allowReferenceReuse) || allowReuse
    );
    return {
      id,
      designContext: existingDesignContext,
      audit,
      directive: TOPOLOGY_DIRECTIVES[existingDesignContext.spatialTopology] ?? "",
    };
  }

  const combined = [text, reference].filter(Boolean).join(" — ");
  const lens = LENSES.find((l) => l.re.test(combined));
  let topology = lens?.topology ?? "cantilever-counterweight";
  if (recentTopologies.includes(topology)) {
    topology = TOPOLOGIES.find((t) => !recentTopologies.includes(t)) ?? "cantilever-counterweight";
  }

  let designContext;
  if (lens) {
    designContext = {
      theologicalTension: lens.tension,
      sensoryAnchors: lens.anchors,
      visualMetaphor: lens.metaphor,
      spatialTopology: topology,
      kineticMechanism: lens.kinetic,
      allowReferenceReuse: allowReuse,
    };
  } else {
    const words = combined
      .replace(/[^a-zA-Z\s'-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 5)
      .slice(0, 4)
      .map((w) => w.toLowerCase());
    const anchors = words.length ? words : ["covenant", "witness"];
    const hash = Array.from(id + combined).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11);
    const avail = TOPOLOGIES.filter((t) => !recentTopologies.includes(t));
    topology = avail[hash % avail.length] ?? "cantilever-counterweight";
    designContext = {
      theologicalTension: `Visualizing the lived tension of ${anchors.slice(0, 2).join(" & ")}${reference ? ` in ${reference}` : ""}`,
      sensoryAnchors: anchors,
      visualMetaphor: `Bespoke tactile physical study around [${anchors.join(", ")}] arranged in a ${topology} architecture on pressed rag stock with engraved 24k gold hairlines`,
      spatialTopology: topology,
      kineticMechanism: `Frame-deterministic physical tension reveal synchronized to ${topology} geometry`,
      allowReferenceReuse: allowReuse,
    };
  }

  const audit = auditOriginality(`${designContext.visualMetaphor} ${designContext.kineticMechanism}`, allowReuse);
  return {
    id,
    designContext,
    audit,
    directive: TOPOLOGY_DIRECTIVES[designContext.spatialTopology] ?? "",
  };
}

// Run CLI mode when invoked directly
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (idArg !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(idArg)) {
    console.error(`Invalid --id=${JSON.stringify(idArg)}. Use letters, digits, "_" or "-" only (max 80 characters, starting with a letter or digit).`);
    process.exit(1);
  }
  const items = [];
  if (textArg) {
    items.push({
      id: idArg ?? "BESPOKE-01-Draft",
      text: textArg,
      reference: refArg ?? "",
    });
  } else {
    const deckFull = deckArg ? resolveDeckFileArg(deckArg) : getActiveDeckInfo().deckFullPath;
    const deck = parseDeckAst(deckFull);
    for (const s of deck.slides) {
      items.push({
        id: s.id,
        text: [s.kicker, s.headline, s.body, ...(s.points ?? []).map((p) => p.title)].filter(Boolean).join(" · "),
        reference: s.reference ?? "",
        existingDesignContext: s.designContext,
      });
    }
  }

  console.log(`\n🧭 Sermon Studio — Slide Context Interpreter & Reference-Only Originality Gate`);
  console.log(`   Reference-Only Builds Indexed: ${referenceBuilds.length} (studio-memory/concept-ledger.json)\n`);

  const recent = [];
  let anyBlocked = false;

  for (const it of items) {
    const res = interpretContextItem({ ...it, recentTopologies: recent.slice(-2) });
    recent.push(res.designContext.spatialTopology);
    const badge = res.audit.passed ? `✓ ORIGINAL (${res.audit.score}/100)` : `✗ RECYCLED COLLISION (${res.audit.score}/100)`;
    if (!res.audit.passed) anyBlocked = true;

    console.log(`  ┌─ [${res.id}] ${badge}`);
    console.log(`  │  Tension:   ${res.designContext.theologicalTension}`);
    console.log(`  │  Topology:  ${res.designContext.spatialTopology}`);
    console.log(`  │  Metaphor:  ${res.designContext.visualMetaphor}`);
    console.log(`  │  Kinetic:   ${res.designContext.kineticMechanism}`);
    console.log(`  └─ Type Rule: ${res.directive}\n`);

    if (res.audit.collisions.length > 0) {
      for (const c of res.audit.collisions) {
        console.log(`     ⚠ Collides with Reference-Only build [${c.referenceId}] via "${c.matchedToken}" (${c.summary})`);
      }
      console.log("");
    }

    if (scaffold && idArg) {
      const compName =
        "Bespoke_" +
        idArg
          .replace(/[^a-zA-Z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "");
      const outTsx = path.join(STUDIO_ROOT, "src/bespoke", `${idArg}.tsx`);
      if (!fs.existsSync(outTsx)) {
        fs.mkdirSync(path.dirname(outTsx), { recursive: true });
        fs.writeFileSync(
          outTsx,
          `import React from "react";
import { AbsoluteFill } from "remotion";
import { z } from "zod";
import { useHoldMode } from "../core/choreography";
import { clamp01, easeOutExpo, useTimeline } from "../core/constants";
import { FONTS } from "../core/fonts";
import { SafeBox } from "../core/SafeBox";

/**
 * Bespoke Context-Born Scene: ${idArg}
 * Theological Tension: ${res.designContext.theologicalTension}
 * Visual Metaphor:     ${res.designContext.visualMetaphor}
 * Spatial Topology:    ${res.designContext.spatialTopology}
 * Kinetic Mechanism:   ${res.designContext.kineticMechanism}
 */
export const ${compName}Schema = z.object({
  kicker: z.string().default(${JSON.stringify(refArg || "BESPOKE STUDY")}),
  headline: z.string().default(${JSON.stringify(textArg || idArg)}),
  reference: z.string().default(${JSON.stringify(refArg || "")}),
  showGuides: z.boolean().default(false),
});

export const ${compName}: React.FC<z.infer<typeof ${compName}Schema>> = (raw) => {
  const props = ${compName}Schema.parse(raw);
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();
  const enter = holdOnly ? 1 : easeOutExpo(clamp01(frame / 42));

  return (
    <AbsoluteFill style={{ background: "#1b1c18", overflow: "hidden" }}>
      <SafeBox showGuides={props.showGuides} style={{ alignItems: "flex-start", textAlign: "left" }}>
        <div style={{ opacity: enter, font: \`700 46px/1.12 \${FONTS.CINEMA}\`, color: "#f6f7e2" }}>
          {props.headline}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
`
        );
        console.log(`  ✨ Scaffolded bespoke scene component → src/bespoke/${idArg}.tsx`);
      }
    }
  }

  if (anyBlocked) process.exit(1);
}
