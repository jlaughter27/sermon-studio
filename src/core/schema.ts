import { z } from "zod";
import { CHURCH_CONFIG } from "./churchConfig";
import { SlideDesignContextSchema } from "./ContextDesignEngine";

export const ThemeIdSchema = z.enum([
  "advent-2026",
  "cinema-hebrews",
  "editorial-swiss",
  "glass-aurora",
  "botanical-woodcut",
  "illuminated-codex",
]);
export type ThemeId = z.infer<typeof ThemeIdSchema>;

export const MotionProfileSchema = z.enum([
  "reverent",
  "editorial",
  "kinetic",
  "tactile",
]);
export type MotionProfileId = z.infer<typeof MotionProfileSchema>;

export const ToneSchema = z.enum(["primary", "light", "dark"]);
export type SlideTone = z.infer<typeof ToneSchema>;

export const EmblemIdSchema = z.enum([
  "none",
  "bethlehem-star",
  "advent-wreath",
  "crown",
  "olive-branch",
  "anchor",
  "cross",
  "compass",
  "scroll",
]);
export type EmblemId = z.infer<typeof EmblemIdSchema>;

export const LayoutIdSchema = z.enum([
  // Titles & Openers (5)
  "series-hero-foil",
  "cinema-anamorphic",
  "emblem-wreath-hero",
  "pack-art-frame",
  "countdown-bumper",
  // Core Teaching (6)
  "editorial-statement",
  "torn-paper-contrast",
  "three-point-monolith",
  "four-point-grid",
  "kinetic-big-stat",
  "timeline-promise-bridge",
  // Scripture (4)
  "scripture-phrase-spotlight",
  "illuminated-manuscript",
  "split-reference-compare",
  "single-verse-anchor",
  // Story & Reflection (5)
  "woodcut-botanical-quote",
  "glass-aurora-pull-quote",
  "documentary-photo-story",
  "candlelight-reflection",
  "animated-map-journey",
  // Action & Utility (4)
  "broadcast-qr-response",
  "announcement-split",
  "sermon-notes-summary",
  "blank-ambient-plate",
  // First-class Hero Motif Dispatcher, Biblical Study, Photorealistic Plate & Bespoke Context-Born Scenes
  "motif-hero",
  "greek-hebrew-word-study",
  "book-chapter-overview",
  "photorealistic-cinema-plate",
  "bespoke-scene",
  // Series-kit slide types (src/kits/*): take any text, fit it by measurement, stay on-brand
  "kit-title",
  "kit-statement",
  "kit-scripture",
  "kit-quote",
  "kit-question",
  "kit-contrast",
  "kit-points",
  "kit-blank",
]);
export type LayoutId = z.infer<typeof LayoutIdSchema>;

export const PointItemSchema = z.object({
  num: z.string().optional(),
  title: z.string(),
  body: z.string(),
});

export const MapStopSchema = z.object({
  label: z.string(),
  sublabel: z.string().optional(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const MotifPropValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export const MotifSpecSchema = z.object({
  id: z.string(),
  props: z.record(z.string(), MotifPropValueSchema).optional(),
});

export const BookSectionSchema = z.object({
  range: z.string(),
  title: z.string(),
  active: z.boolean().optional(),
});

export const SlideSpecSchema = z.object({
  id: z.string().min(2),
  layout: LayoutIdSchema,
  theme: ThemeIdSchema.optional(),
  tone: ToneSchema.default("primary"),
  motion: MotionProfileSchema.default("editorial"),
  // Common editorial copy slots
  kicker: z.string().optional(),
  headline: z.string().optional(),
  lines: z.array(z.string()).optional(),
  script: z.string().optional(),
  body: z.string().optional(),
  followUp: z.string().optional(),
  reference: z.string().optional(),
  author: z.string().optional(),
  // Contrast / Timeline / Compare slots
  leftLabel: z.string().optional(),
  leftTitle: z.string().optional(),
  leftScript: z.string().optional(),
  leftBody: z.string().optional(),
  rightLabel: z.string().optional(),
  rightTitle: z.string().optional(),
  rightScript: z.string().optional(),
  rightBody: z.string().optional(),
  bridgeNumber: z.number().optional(),
  bridgeLabel: z.string().optional(),
  // Stat / Countdown / Wreath slots
  statNumber: z.number().optional(),
  statSuffix: z.string().optional(),
  litCandles: z.number().int().min(0).max(5).optional(),
  countdownSeconds: z.number().int().min(10).max(900).optional(),
  // Structured lists & map
  points: z.array(PointItemSchema).optional(),
  mapStops: z.array(MapStopSchema).optional(),
  // Media & emblems
  emblem: EmblemIdSchema.default("none"),
  mediaSrc: z.string().optional(),
  depthSrc: z.string().optional(),
  plateParallax: z.number().min(0).max(0.08).optional(),
  plateFocusDepth: z.number().min(0).max(1).optional(),
  plateAperture: z.number().min(0).max(0.02).optional(),
  plateLighting: z.enum(["candlelight", "dawn-rays", "warm-desk"]).optional(),
  plateScrim: z.enum(["dark", "light", "none"]).optional(),
  qrUrl: z.string().optional(),
  qrSrc: z.string().optional(),
  ctaBadge: z.string().optional(),
  ctaAction: z.string().optional(),
  // Multi-target routing override (wall, livestream, social)
  targets: z.array(z.enum(["wall", "livestream", "social"])).optional(),
  // Motif-hero & Biblical study slots (Wave 0-1)
  motifSpec: MotifSpecSchema.optional(),
  motif: MotifSpecSchema.optional(),
  originalWord: z.string().optional(),
  originalLanguage: z.enum(["greek", "hebrew"]).optional(),
  transliteration: z.string().optional(),
  phonetic: z.string().optional(),
  rootMeaning: z.string().optional(),
  crossRefs: z.array(z.string()).optional(),
  bookName: z.string().optional(),
  bookSections: z.array(BookSectionSchema).optional(),
  // Context-to-Bespoke Design Interpreter & Custom Per-Slide Scene slots
  designContext: SlideDesignContextSchema.optional(),
  bespokeSceneId: z.string().optional(),
  bespokeProps: z.record(z.string(), MotifPropValueSchema).optional(),
  // Custom builds: the plain kit layout this slide shows until its bespoke scene is designed and registered
  kitLayout: z.string().regex(/^kit-/).optional(),
  // Series-kit colourway (e.g. "ember", "midnight", "forest", "plum"); falls back to church.config.json `series.variant`
  kitVariant: z.string().optional(),
  // ProPresenter Intro->Hold seamless loop toggle + QA toggle
  holdOnly: z.boolean().optional(),
  showGuides: z.boolean().default(false),
});

export type SlideSpec = z.infer<typeof SlideSpecSchema>;

export const DeckSpecSchema = z.object({
  deckId: z.string(),
  seriesTitle: z.string(),
  weekTitle: z.string(),
  defaultTheme: ThemeIdSchema,
  defaultMotion: MotionProfileSchema.default("editorial"),
  durationFrames: z.number().int().default(300),
  slides: z.array(SlideSpecSchema).min(1),
});

export type DeckSpec = z.infer<typeof DeckSpecSchema>;

export const RENDER_TARGETS = {
  wall: {
    width: CHURCH_CONFIG.screen.width,
    height: CHURCH_CONFIG.screen.height,
    label: `${CHURCH_CONFIG.churchName} Screen ${CHURCH_CONFIG.screen.width}×${CHURCH_CONFIG.screen.height}`,
  },
  livestream: { width: 1920, height: 1080, label: "Livestream 1080p Alpha Lower-Third" },
  social: { width: 1080, height: 1920, label: "Vertical 9:16 Social Reel" },
} as const;
export type RenderTarget = keyof typeof RENDER_TARGETS;
