import { z } from "zod";

/**
 * Sermon Studio — Context-to-Bespoke Design Interpreter & Reference-Only Originality Engine
 *
 * Core Principle:
 *   1. Previous builds (Anthology, Complex X01–X10, Samples S01–S15, Motifs, prior series packs)
 *      are STRICTLY FOR REFERENCE unless `allowReferenceReuse: true` is explicitly set.
 *   2. Every slide must be designed from the inside out by reading THAT slide's specific
 *      theological tension, concrete sensory nouns/verbs, and rhetorical role in the message—
 *      synthesizing a unique visual metaphor, non-repetitive spatial topology, and kinetic mechanism.
 */

export const SpatialTopologyIdSchema = z.enum([
  "horizontal-musical-staff",
  "wing-loom-convergence",
  "diagonal-kenosis-staircase",
  "macro-specimen-split",
  "asymmetric-negative-void",
  "cantilever-counterweight",
  "radial-horizon-threshold",
  "vertical-stratigraphy-column",
  "interlocking-typographic-architecture",
  "editorial-sanctuary-center",
]);

export type SpatialTopologyId = z.infer<typeof SpatialTopologyIdSchema>;

export const SlideDesignContextSchema = z.object({
  /** Specific theological, emotional, or narrative tension inside this slide's text */
  theologicalTension: z.string().min(8),
  /** Concrete physical/sensory nouns & verbs extracted from the slide context */
  sensoryAnchors: z.array(z.string()).default([]),
  /** Newly invented bespoke visual mechanism tailored to this slide (not a recycled stock trope) */
  visualMetaphor: z.string().min(12),
  /** Spatial & typographic arrangement so consecutive slides never share cookie-cutter centering */
  spatialTopology: SpatialTopologyIdSchema,
  /** How frame-driven motion physically enacts the meaning rather than generic fade-ups */
  kineticMechanism: z.string().min(8),
  /** Explicit opt-in required if intentionally reusing a prior reference-only build */
  allowReferenceReuse: z.boolean().default(false),
});

export type SlideDesignContext = z.infer<typeof SlideDesignContextSchema>;

export interface ReferenceBuildSignature {
  id: string;
  tokens: string[];
  summary: string;
}

/**
 * Built-in snapshot of Reference-Only Signatures (synchronized with `studio-memory/concept-ledger.json`)
 * so both browser/Remotion runtime and Node CLI tools can detect recycled tropes synchronously.
 */
export const DEFAULT_REFERENCE_SIGNATURES: ReferenceBuildSignature[] = [
  {
    id: "OPT-01 / X04-Kintsugi",
    tokens: ["kintsugi", "voronoi-cracks", "molten-gold-cracks", "fractured-ceramic", "broken-pottery-gold"],
    summary: "Voronoi ceramic cracks filled with molten gold",
  },
  {
    id: "DIM-08-Solomonic-Armillary-Rings",
    tokens: ["armillary", "astrolabe", "concentric-brass-rings", "gyroscope-rings", "orrery-torus"],
    summary: "3D rotating concentric brass armillary/astrolabe torus rings",
  },
  {
    id: "W2-01-Torn-Veil-Light",
    tokens: ["parting-veil", "parting-curtains", "temple-curtain-rift", "pleated-curtain-wings"],
    summary: "Parting temple curtain/veil revealing central volumetric light rift",
  },
  {
    id: "TAC-32 / KidsDioramaStage",
    tokens: ["cut-paper-shadowbox", "paper-theater-diorama", "shepherd-lamb-hill-silhouette"],
    summary: "Layered cut-paper shadowbox diorama with storybook puppet silhouettes",
  },
  {
    id: "MAP-28 / S08-DropCap-Manuscript",
    tokens: ["topographic-pilgrim-map", "illuminated-drop-cap-scroll", "sinai-contour-route"],
    summary: "Topographic contour route map & medieval illuminated drop-cap scroll",
  },
  {
    id: "DAT-41-Chladni-Cymatics",
    tokens: ["chladni-plate", "cymatics-sand", "nodal-sand-rings"],
    summary: "Circular vibrating Chladni sand-resonance plate",
  },
  {
    id: "KIN-37-Solari-Departure",
    tokens: ["solari-board", "split-flap-airport", "mechanical-flip-tiles"],
    summary: "Mechanical split-flap Solari departure board",
  },
  {
    id: "EXE-27-Chartres-Rose-Oculus",
    tokens: ["rose-window", "stained-glass-oculus", "cathedral-tracery-wheel"],
    summary: "Gothic stained-glass rose window oculus",
  },
  {
    id: "MAP-29-Tabernacle-CAD",
    tokens: ["tabernacle-blueprint", "cubit-cad-cutaway", "architectural-cyanotype"],
    summary: "Isometric CAD blueprint cutaway of the Tabernacle",
  },
  {
    id: "MAP-30-Genealogy-Golden-River",
    tokens: ["genealogy-river-tributaries", "42-generation-stream"],
    summary: "Flowing river tributaries of 42 generations",
  },
  {
    id: "TAC-33-DebtCancelled-Stamp",
    tokens: ["wax-seal-cancelled-stamp", "tetelestai-vellum-ledger"],
    summary: "Stamped vellum debt ledger with red wax seal",
  },
];

export interface OriginalityAuditResult {
  passed: boolean;
  originalityScore: number;
  collisions: { referenceId: string; matchedToken: string; summary: string }[];
}

function normalizeForMatch(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

/**
 * Audits a slide's `SlideDesignContext` against the Reference-Only Ledger.
 * Blocks accidental reuse of past showcase motifs unless `allowReferenceReuse: true`.
 */
export function auditDesignOriginality(
  ctx: SlideDesignContext,
  ledger: ReferenceBuildSignature[] = DEFAULT_REFERENCE_SIGNATURES
): OriginalityAuditResult {
  const haystack = normalizeForMatch(
    `${ctx.visualMetaphor} ${ctx.kineticMechanism} ${ctx.sensoryAnchors.join(" ")}`
  );
  const rawLower = `${ctx.visualMetaphor} ${ctx.kineticMechanism}`.toLowerCase();

  const collisions: { referenceId: string; matchedToken: string; summary: string }[] = [];

  for (const ref of ledger) {
    for (const tok of ref.tokens) {
      const normTok = normalizeForMatch(tok);
      const plainWords = tok.toLowerCase().split("-");
      const allWordsHit =
        plainWords.length >= 2
          ? plainWords.every((w) => rawLower.includes(w))
          : haystack.split("-").includes(normTok);

      if (haystack.includes(normTok) || allWordsHit) {
        collisions.push({
          referenceId: ref.id,
          matchedToken: tok,
          summary: ref.summary,
        });
        break;
      }
    }
  }

  const penalty = collisions.length * 38;
  const specificityBonus = Math.min(18, Math.floor(ctx.visualMetaphor.split(/\s+/).length / 2));
  const originalityScore = Math.max(0, Math.min(100, 82 + specificityBonus - penalty));

  return {
    passed: ctx.allowReferenceReuse ? true : collisions.length === 0,
    originalityScore,
    collisions,
  };
}

/**
 * Contextual Semantic Ruleset: maps concrete textual imagery, verbs, and theological
 * tensions in a slide's copy into fresh, physical, non-cliché visual interpretations.
 */
interface ContextLens {
  id: string;
  pattern: RegExp;
  extractTension: (text: string) => string;
  metaphors: {
    visualMetaphor: string;
    spatialTopology: SpatialTopologyId;
    kineticMechanism: string;
    anchors: string[];
  }[];
}

const CONTEXT_LENSES: ContextLens[] = [
  {
    id: "silence-to-song",
    pattern: /\b(silen(?:ce|t)|song|sing|hymn|choir|gloria|voice|cry|trumpet|angelic|hear|resonance)\b/i,
    extractTension: () =>
      "Centuries of muted silence rupturing into harmonic resonance and living proclamation",
    metaphors: [
      {
        visualMetaphor:
          "Five taut brass staff strings dead-flat on the left silent span, plucked at an Incarnation strike point into standing harmonic waves with square Gregorian neumes crystallizing along the vibrating wires",
        spatialTopology: "horizontal-musical-staff",
        kineticMechanism:
          "Damped transverse string-pluck standing wave physics + sequential musical neume crystallization",
        anchors: ["taut brass wire", "muted rest", "harmonic pluck", "Gregorian neumes"],
      },
      {
        visualMetaphor:
          "Tuning-fork acoustic interference rings colliding across pressed rag paper to align scattered letterforms into crisp harmonic intervals",
        spatialTopology: "cantilever-counterweight",
        kineticMechanism:
          "Phase-locked acoustic wave fronts snapping displaced glyphs onto precision staff baselines",
        anchors: ["tuning fork", "interference wave", "interval alignment"],
      },
    ],
  },
  {
    id: "threads-of-prophecy",
    pattern: /\b(prophe(?:cy|t|cies)|fulfill(?:ed|ment)?|foretold|promis(?:e|ed)|woven|thread|garment|tapestry|scriptures|moses)\b/i,
    extractTension: () =>
      "Disparate historical promises across centuries pulled taut into one unified fulfillment",
    metaphors: [
      {
        visualMetaphor:
          "Thirty-six catenary warp and weft threads anchored to micro-labeled prophecy bobbins in the outer wings converging into a live Jacquard shuttle frame weaving crimson, teal, and 24k-gold cloth",
        spatialTopology: "wing-loom-convergence",
        kineticMechanism:
          "Reciprocating brass weaver's shuttle interlacing over-under textile rows under catenary thread tension",
        anchors: ["warp bobbins", "catenary threads", "Jacquard shuttle", "woven linen"],
      },
      {
        visualMetaphor:
          "Precision horological gear train where differently sized century wheels lock teeth simultaneously to release a single golden strike hand at fullness of time",
        spatialTopology: "macro-specimen-split",
        kineticMechanism:
          "Exact gear-ratio angular velocity interlocking into a synchronized escapement release",
        anchors: ["horological escapement", "century gear ratios", "fullness of time"],
      },
    ],
  },
  {
    id: "kenosis-descent",
    pattern: /\b(empti(?:ed|ness)|humbl(?:e|ed|y)|servant|descend(?:ed)?|lowly|manger|flesh|form of god|likeness|downward|stoop)\b/i,
    extractTension: () =>
      "Divine majesty voluntarily stepping downward into radical humility and human frailty",
    metaphors: [
      {
        visualMetaphor:
          "Five cantilevered architectural stone-and-paper steps descending diagonally from upper-left celestial 24k gold leaf down to lower-right humble crimson clay as liquid golden light pours down each riser",
        spatialTopology: "diagonal-kenosis-staircase",
        kineticMechanism:
          "Gravity-fed luminous gold cascade flowing step-by-step down the five cantilevered risers",
        anchors: ["cantilevered steps", "downward risers", "poured liquid gold", "humble clay"],
      },
      {
        visualMetaphor:
          "Brass apothecary balance scale where an infinitesimally small swaddled ember on the lower pan outweighs an entire imperial crown counterweight",
        spatialTopology: "cantilever-counterweight",
        kineticMechanism:
          "Damped rotational torque tipping a precision balance beam under unexpected spiritual mass",
        anchors: ["balance beam", "fulcrum pivot", "counterweight"],
      },
    ],
  },
  {
    id: "remnant-stump-shoot",
    pattern: /\b(stump|jesse|shoot|root|branch|seed|deadwood|felled|axe|winter|sprout|remnant|lineage|david)\b/i,
    extractTension: () =>
      "New messianic life sprouting directly from the center of a chopped-down, seemingly finished royal lineage",
    metaphors: [
      {
        visualMetaphor:
          "Macro woodcut dendrochronology cross-section of a felled cedar stump with 48 dated growth rings and radial heartwood splits, sprouting a luminous peacock-teal and 24k-gold shoot straight from the innermost pith",
        spatialTopology: "macro-specimen-split",
        kineticMechanism:
          "Radial tree-ring etching inward to the pith followed by organic unfurling stem & gold-veined leaf growth",
        anchors: ["felled stump", "dendrochronology growth rings", "heartwood crack", "living green shoot"],
      },
    ],
  },
  {
    id: "unconquered-light-prism",
    pattern: /\b(dark(?:ness)?|shines|light|overcome|comprehend|shadow|blind|dawn|pierc(?:e|ing)|eclipse|lamp)\b/i,
    extractTension: () =>
      "Overwhelming obsidian darkness unable to extinguish or corner a single razor-thin coherent beam of truth",
    metaphors: [
      {
        visualMetaphor:
          "Vast 75% negative-space obsidian charcoal chamber pierced by a pinpoint aperture beam striking an off-axis cut-glass prism, refracting via physical Snell dispersion into four volumetric Advent color bands with dust visible solely inside the beam",
        spatialTopology: "asymmetric-negative-void",
        kineticMechanism:
          "Slow crystalline prism rotation shifting Snell refraction angles while airborne motes ignite only when crossing the ray cone",
        anchors: ["pinpoint slit beam", "cut-glass prism", "Snell spectral dispersion", "beam-lit dust"],
      },
    ],
  },
  {
    id: "burden-rest-yoke",
    pattern: /\b(weary|heavy|laden|burden|rest|peace|still(?:ness)?|anxious|striving|yoke|exhale)\b/i,
    extractTension: () =>
      "Crushing vertical compression releasing into buoyant, unhurried architectural breathing room",
    metaphors: [
      {
        visualMetaphor:
          "Compressed letterpress lead-type lockup unclamping its iron quoins so cramped charcoal blocks float apart into wide, sunlit cotton-cream margins",
        spatialTopology: "interlocking-typographic-architecture",
        kineticMechanism:
          "Mechanical decompression easing tight tracking and heavy mass into buoyant open kerning",
        anchors: ["letterpress chase", "decompression", "open margins"],
      },
    ],
  },
  {
    id: "time-waiting-watch",
    pattern: /\b(wait(?:ing)?|watch(?:man)?|hour|midnight|advent|expect(?:ation)?|patience|morning|vigil)\b/i,
    extractTension: () =>
      "Patient watchfulness in the pre-dawn shadow tracking the first grazing angle of morning light",
    metaphors: [
      {
        visualMetaphor:
          "Architectural brass sundial gnomon casting a sweeping shadow across engraved stone hour numerals until warm grazing horizon light turns the shadow line into 24k gold",
        spatialTopology: "radial-horizon-threshold",
        kineticMechanism:
          "Grazing solar elevation sweep rotating the gnomon shadow across carved Roman hour marks",
        anchors: ["brass gnomon", "grazing shadow", "dawn azimuth"],
      },
    ],
  },
];

export interface SlideContextInput {
  id: string;
  kicker?: string;
  headline?: string;
  body?: string;
  reference?: string;
  notes?: string;
  /** Topologies already used on immediately preceding slides to guarantee spatial variety */
  recentTopologies?: SpatialTopologyId[];
  /** Metaphor strings already used in the active deck */
  usedMetaphors?: string[];
  allowReferenceReuse?: boolean;
  ledger?: ReferenceBuildSignature[];
}

export interface InterpretedSlideDesign {
  slideId: string;
  designContext: SlideDesignContext;
  originality: OriginalityAuditResult;
  typographyDirective: string;
}

const TOPOLOGY_TYPOGRAPHY_DIRECTIVES: Record<SpatialTopologyId, string> = {
  "horizontal-musical-staff":
    "Align headline and scripture asymmetrically to horizontal staff bar-lines; keep left third sparse to contrast the active right span.",
  "wing-loom-convergence":
    "Place kinetic apparatus on the left 38% of SafeBox; set crisp left-aligned Swiss editorial hierarchy on the right 58%.",
  "diagonal-kenosis-staircase":
    "Embed primary phrases directly onto the 5 descending stair treads (top-left -> bottom-right); tuck verbatim scripture into the lower-left architectural void.",
  "macro-specimen-split":
    "Dedicate left half to the macro physical cross-section with leader-line callouts; set flush-left specimen typography on the right half.",
  "asymmetric-negative-void":
    "Preserve >= 68% uninterrupted negative space; illuminate flush-right or lower-right scripture strictly where the light cone lands.",
  "cantilever-counterweight":
    "Anchor oversized display type flush-left against a kinetic physical counterweight mechanism on the opposite margin.",
  "radial-horizon-threshold":
    "Divide upper atmospheric vault from lower grounded earth platter along an intentional 62% golden-ratio horizon.",
  "vertical-stratigraphy-column":
    "Stack chronological or exegetical strata vertically with monospace depth/date markers in a dedicated left gutter.",
  "interlocking-typographic-architecture":
    "Use monumental serif letterforms themselves as structural framing columns and windows rather than small centered labels.",
  "editorial-sanctuary-center":
    "Poised sanctuary focal block with generous margin silence and optical hanging punctuation.",
};

/**
 * Reads the exact textual, theological, and sensory context of a slide and synthesizes
 * a bespoke, non-cliché `SlideDesignContext` verified against the Reference-Only Ledger.
 */
export function interpretSlideContext(input: SlideContextInput): InterpretedSlideDesign {
  const combined = [input.kicker, input.headline, input.body, input.reference, input.notes]
    .filter(Boolean)
    .join(" — ");

  const recent = new Set(input.recentTopologies ?? []);
  const usedMetaphors = new Set((input.usedMetaphors ?? []).map((m) => m.toLowerCase()));

  // 1. Score all matching Context Lenses against the slide's specific vocabulary
  let matchedLens: ContextLens | null = null;
  for (const lens of CONTEXT_LENSES) {
    if (lens.pattern.test(combined)) {
      matchedLens = lens;
      break;
    }
  }

  // 2. Pick a candidate metaphor & topology that avoids recent spatial topologies and used metaphors
  let chosenMetaphor = "";
  let chosenTopology: SpatialTopologyId = "cantilever-counterweight";
  let chosenKinetic = "";
  let chosenAnchors: string[] = [];
  let tension = "";

  if (matchedLens) {
    tension = matchedLens.extractTension(combined);
    const candidates = matchedLens.metaphors;
    const fresh =
      candidates.find(
        (c) => !recent.has(c.spatialTopology) && !usedMetaphors.has(c.visualMetaphor.toLowerCase())
      ) ?? candidates[0];
    chosenMetaphor = fresh.visualMetaphor;
    chosenTopology = fresh.spatialTopology;
    chosenKinetic = fresh.kineticMechanism;
    chosenAnchors = fresh.anchors;
  } else {
    // Dynamic noun/contrast synthesis for arbitrary unseen sermon prose
    const words = combined
      .replace(/[^a-zA-Z\s'-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 5)
      .slice(0, 4);
    const keyTerms = words.length > 0 ? words.map((w) => w.toLowerCase()) : ["covenant", "presence"];
    const allTopologies = SpatialTopologyIdSchema.options.filter(
      (t) => t !== "editorial-sanctuary-center" && !recent.has(t)
    );
    const hash = Array.from(input.id + combined).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
    chosenTopology = allTopologies[hash % allTopologies.length] ?? "cantilever-counterweight";
    tension = `Visualizing the lived tension of ${keyTerms.slice(0, 2).join(" & ")} within ${input.reference ?? "the sermon movement"}`;
    chosenAnchors = keyTerms;
    chosenMetaphor = `Bespoke tactile physical study around [${keyTerms.join(", ")}] arranged in a ${chosenTopology} architecture using pressed rag stock and engraved gold hairlines`;
    chosenKinetic = `Frame-deterministic physical tension reveal synchronized to ${chosenTopology} geometry`;
  }

  // Ensure topology never matches immediate predecessor
  if (recent.has(chosenTopology)) {
    const fallback = SpatialTopologyIdSchema.options.find((t) => !recent.has(t) && t !== "editorial-sanctuary-center");
    if (fallback) chosenTopology = fallback;
  }

  const designContext: SlideDesignContext = {
    theologicalTension: tension,
    sensoryAnchors: chosenAnchors,
    visualMetaphor: chosenMetaphor,
    spatialTopology: chosenTopology,
    kineticMechanism: chosenKinetic,
    allowReferenceReuse: Boolean(input.allowReferenceReuse),
  };

  const originality = auditDesignOriginality(
    designContext,
    input.ledger ?? DEFAULT_REFERENCE_SIGNATURES
  );

  return {
    slideId: input.id,
    designContext,
    originality,
    typographyDirective: TOPOLOGY_TYPOGRAPHY_DIRECTIVES[chosenTopology],
  };
}
