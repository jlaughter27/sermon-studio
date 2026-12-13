import React from "react";
import { AbsoluteFill } from "remotion";
import { autoBodyFontSize, RichText } from "../core/AutoFitText";
import { HoldModeProvider, useChoreography } from "../core/choreography";
import { MaskedLine } from "../core/Materials";
import { QrCodeSvg, requireQrUrl } from "../core/QrCodeSvg";
import { LayoutId, SlideSpec, SlideSpecSchema, ThemeId } from "../core/schema";
import { THEMES, ThemeStage } from "../themes";
import {
  CinemaAnamorphicLayout,
  CountdownBumperLayout,
  EditorialStatementLayout,
  EmblemWreathHeroLayout,
  FourPointGridLayout,
  KineticBigStatLayout,
  LayoutProps,
  PackArtFrameLayout,
  SeriesHeroFoilLayout,
  ThreePointMonolithLayout,
  TimelinePromiseBridgeLayout,
  TornPaperContrastLayout,
} from "./TitleAndTeachingLayouts";
import { MOTIF_REGISTRY } from "../library/motifs/registry.generated";
import { BESPOKE_SCENE_REGISTRY } from "../bespoke/registry";
import { PAPER_INK_LAYOUTS } from "../kits/paper-ink";
import {
  BookChapterOverviewLayout,
  GreekHebrewWordStudyLayout,
} from "./StudyAndOverviewLayouts";
import { PhotorealisticCinemaPlateLayout } from "./PhotorealisticCinemaPlateLayout";
import {
  AnimatedMapJourneyLayout,
  AnnouncementSplitLayout,
  BlankAmbientPlateLayout,
  BroadcastQRResponseLayout,
  CandlelightReflectionLayout,
  DocumentaryPhotoStoryLayout,
  GlassAuroraPullQuoteLayout,
  IlluminatedManuscriptLayout,
  ScripturePhraseSpotlightLayout,
  SermonNotesSummaryLayout,
  SingleVerseAnchorLayout,
  SplitReferenceCompareLayout,
  WoodcutBotanicalQuoteLayout,
} from "./ScriptureAndStoryLayouts";

export interface SlideSemanticSummary {
  label: string;
  primary: string;
  secondary?: string;
  qrPayload?: string | null;
  suppressLowerThird: boolean;
  socialEligible: boolean;
}

/**
 * Semantic extractor covering ALL 27 layouts so `LivestreamLowerThird` and
 * `SocialQuoteCard` never emit lone `"·"` dots, mutilated stats, or blank 9:16 cards.
 */
export function extractSlideSummary(slide: SlideSpec): SlideSemanticSummary {
  const motifObj = slide.motifSpec ?? slide.motif;
  const mp = (motifObj?.props ?? {}) as Record<string, string | number | boolean>;

  if (slide.layout === "blank-ambient-plate" || slide.layout === "countdown-bumper") {
    return {
      label: slide.kicker ?? "",
      primary: "",
      suppressLowerThird: true,
      socialEligible: false,
    };
  }

  if (slide.layout === "greek-hebrew-word-study") {
    const word = (slide.originalWord ?? (slide.originalLanguage === "hebrew" ? "שָׁלוֹם" : "μεταμορφόω")).normalize("NFC");
    const trans = [slide.transliteration, slide.phonetic ? `/${slide.phonetic}/` : ""].filter(Boolean).join(" ");
    const def = slide.rootMeaning ?? slide.body ?? "";
    const head = [word, trans ? `(${trans})` : ""].filter(Boolean).join(" ");
    return {
      label: slide.kicker ?? slide.reference ?? "WORD STUDY",
      primary: [head, def].filter(Boolean).join(" — "),
      secondary: slide.reference,
      suppressLowerThird: false,
      socialEligible: true,
    };
  }

  if (slide.layout === "book-chapter-overview") {
    const book = slide.bookName ?? slide.headline ?? "Book Overview";
    const sections = slide.bookSections ?? [];
    const active = sections.find((s) => s.active) ?? sections[0];
    const secSummary = active ? `${active.range}: ${active.title}` : sections.map((s) => s.title).join(" · ");
    return {
      label: slide.kicker ?? "SERIES OVERVIEW",
      primary: [book, secSummary].filter(Boolean).join(" — "),
      secondary: slide.body,
      suppressLowerThird: false,
      socialEligible: Boolean(secSummary || slide.body),
    };
  }

  if (
    slide.layout === "three-point-monolith" ||
    slide.layout === "four-point-grid" ||
    slide.layout === "sermon-notes-summary"
  ) {
    const pts = slide.points ?? [];
    const joined = pts
      .map((pt, idx) => `${pt.num ?? `0${idx + 1}`} ${pt.title}${pt.body && pts.length <= 3 ? ` (${pt.body})` : ""}`)
      .join("  ·  ");
    return {
      label: slide.kicker ?? slide.headline ?? "KEY POINTS",
      primary: joined || slide.headline || slide.body || "",
      suppressLowerThird: !joined && !slide.headline && !slide.body,
      socialEligible: Boolean(joined),
    };
  }

  if (slide.layout === "kinetic-big-stat") {
    const num = (slide.statNumber ?? 2000).toLocaleString("en-US");
    const statStr = `*${num}${slide.statSuffix ?? ""}*`;
    return {
      label: slide.kicker ?? slide.reference ?? "",
      primary: [statStr, slide.body ?? slide.headline].filter(Boolean).join(" — "),
      suppressLowerThird: false,
      socialEligible: true,
    };
  }

  if (
    slide.layout === "torn-paper-contrast" ||
    slide.layout === "split-reference-compare" ||
    slide.layout === "timeline-promise-bridge"
  ) {
    const leftSide = [slide.leftTitle, slide.leftBody ?? slide.leftScript].filter(Boolean).join(": ");
    const rightSide = [slide.rightTitle, slide.rightBody ?? slide.rightScript].filter(Boolean).join(": ");
    const bridge =
      slide.layout === "timeline-promise-bridge" && slide.bridgeNumber != null
        ? `(${slide.bridgeNumber} ${slide.bridgeLabel ?? "Years"})`
        : "";
    const combined = [leftSide, bridge, rightSide].filter(Boolean).join("  →  ");
    return {
      label: slide.kicker ?? [slide.leftLabel, slide.rightLabel].filter(Boolean).join(" VS ") ?? "",
      primary: combined || slide.headline || slide.body || "",
      suppressLowerThird: !combined && !slide.headline && !slide.body,
      socialEligible: Boolean(combined),
    };
  }

  if (slide.layout === "announcement-split") {
    const datePart = [slide.leftTitle, slide.leftBody].filter(Boolean).join(" · ");
    const mainPart = [slide.headline, slide.body].filter(Boolean).join(" — ");
    return {
      label: slide.kicker ?? slide.leftLabel ?? "NEXT STEP",
      primary: [datePart ? `*${datePart}*` : "", mainPart].filter(Boolean).join("  |  "),
      suppressLowerThird: false,
      socialEligible: Boolean(mainPart || datePart),
    };
  }

  if (slide.layout === "broadcast-qr-response") {
    const qrPayload = requireQrUrl({ qrUrl: slide.qrUrl, qrSrc: slide.qrSrc, ctaAction: slide.ctaAction });
    const text = [slide.headline, slide.body, slide.ctaAction].filter(Boolean).join(" — ");
    return {
      label: slide.ctaBadge ?? slide.kicker ?? "CONNECT",
      primary: text || qrPayload,
      qrPayload,
      suppressLowerThird: false,
      socialEligible: true,
    };
  }

  if (slide.layout === "animated-map-journey") {
    const route = (slide.mapStops ?? []).map((s) => s.label).join(" → ");
    const main = [slide.headline, route, slide.body].filter(Boolean).join(" · ");
    return {
      label: slide.kicker ?? slide.reference ?? "JOURNEY",
      primary: main,
      suppressLowerThird: !main,
      socialEligible: Boolean(slide.body || route),
    };
  }

  if (slide.layout === "motif-hero") {
    const slug = String(motifObj?.id ?? "cosmic-spark").replace(/^motif:/, "");
    const motifFallbackTitle = slug
      .split("-")
      .map((w) => w[0]?.toUpperCase() + w.slice(1))
      .join(" ");
    const motifHeadline =
      slide.headline ??
      (typeof mp.headline === "string" ? mp.headline : undefined) ??
      ([mp.line1, mp.accentWord, mp.line2].filter((x) => typeof x === "string" && x).join(" ") || undefined) ??
      motifFallbackTitle;
    const motifSub =
      slide.body ??
      (typeof mp.subtitle === "string" ? mp.subtitle : undefined) ??
      (typeof mp.ringLabel === "string" ? mp.ringLabel : undefined);
    const primary = [motifHeadline, motifSub].filter(Boolean).join(" — ");
    const kicker = slide.kicker ?? (typeof mp.kicker === "string" ? mp.kicker : "") ?? "";
    return {
      label: slide.reference ?? kicker,
      primary,
      secondary: slide.reference,
      suppressLowerThird: !primary,
      socialEligible: Boolean(slide.headline || slide.body || mp.headline || mp.line1),
    };
  }

  if (slide.layout === "bespoke-scene") {
    const primary = [slide.headline, slide.body, slide.followUp].filter(Boolean).join(" — ");
    return {
      label: slide.reference ?? slide.kicker ?? slide.bespokeSceneId ?? "BESPOKE",
      primary,
      secondary: slide.reference,
      suppressLowerThird: !primary,
      socialEligible: Boolean(primary),
    };
  }

  // Standard Titles, Statements, Scripture, Story & Reflection layouts
  const linesText = slide.lines && slide.lines.length > 0 ? slide.lines.join(" ") : "";
  const parts =
    slide.layout === "cinema-anamorphic" || slide.layout === "documentary-photo-story"
      ? [slide.headline, slide.body, slide.followUp].filter(Boolean)
      : [linesText || slide.body || slide.headline || "", slide.followUp ?? ""].filter(Boolean);
  const primary = parts.join(" — ");
  const isQuoteOrScripture =
    Boolean(slide.reference || slide.author) ||
    slide.layout.includes("scripture") ||
    slide.layout.includes("quote") ||
    slide.layout.includes("verse") ||
    slide.layout === "illuminated-manuscript" ||
    slide.layout === "editorial-statement" ||
    slide.layout === "candlelight-reflection" ||
    slide.layout === "photorealistic-cinema-plate";

  return {
    label: slide.reference ?? slide.kicker ?? slide.author ?? slide.script ?? "",
    primary,
    secondary: slide.reference ?? slide.author,
    suppressLowerThird: !primary,
    socialEligible: Boolean(primary) && isQuoteOrScripture,
  };
}

export const LAYOUT_REGISTRY: Record<LayoutId, React.FC<LayoutProps>> = {
  "series-hero-foil": SeriesHeroFoilLayout,
  "cinema-anamorphic": CinemaAnamorphicLayout,
  "emblem-wreath-hero": EmblemWreathHeroLayout,
  "pack-art-frame": PackArtFrameLayout,
  "countdown-bumper": CountdownBumperLayout,
  "editorial-statement": EditorialStatementLayout,
  "torn-paper-contrast": TornPaperContrastLayout,
  "three-point-monolith": ThreePointMonolithLayout,
  "four-point-grid": FourPointGridLayout,
  "kinetic-big-stat": KineticBigStatLayout,
  "timeline-promise-bridge": TimelinePromiseBridgeLayout,
  "scripture-phrase-spotlight": ScripturePhraseSpotlightLayout,
  "illuminated-manuscript": IlluminatedManuscriptLayout,
  "split-reference-compare": SplitReferenceCompareLayout,
  "single-verse-anchor": SingleVerseAnchorLayout,
  "woodcut-botanical-quote": WoodcutBotanicalQuoteLayout,
  "glass-aurora-pull-quote": GlassAuroraPullQuoteLayout,
  "documentary-photo-story": DocumentaryPhotoStoryLayout,
  "candlelight-reflection": CandlelightReflectionLayout,
  "animated-map-journey": AnimatedMapJourneyLayout,
  "broadcast-qr-response": BroadcastQRResponseLayout,
  "announcement-split": AnnouncementSplitLayout,
  "sermon-notes-summary": SermonNotesSummaryLayout,
  "blank-ambient-plate": BlankAmbientPlateLayout,
  "motif-hero": ({ slide }) => {
    const motifObj = slide.motifSpec ?? slide.motif;
    const rawId = (motifObj?.id ?? "cosmic-spark").replace(/^motif:/, "");
    const MotifComp = MOTIF_REGISTRY[rawId];
    if (!MotifComp) {
      throw new Error(
        `Unknown motif "${rawId}" in slide "${slide.id}". Registered motifs: ${Object.keys(MOTIF_REGISTRY).join(", ")}`
      );
    }
    const explicitCopy = Boolean(slide.kicker || slide.headline || slide.body || slide.reference);
    return (
      <MotifComp
        {...(explicitCopy
          ? {
              kicker: slide.kicker ?? "",
              headline: slide.headline ?? "",
              subtitle: slide.body ?? "",
              reference: slide.reference ?? "",
            }
          : {})}
        showGuides={slide.showGuides}
        {...(motifObj?.props ?? {})}
      />
    );
  },
  "greek-hebrew-word-study": GreekHebrewWordStudyLayout,
  "book-chapter-overview": BookChapterOverviewLayout,
  "photorealistic-cinema-plate": PhotorealisticCinemaPlateLayout,
  "bespoke-scene": ({ slide, theme }) => {
    const sceneId = slide.bespokeSceneId ?? slide.id;
    const BespokeComp = BESPOKE_SCENE_REGISTRY[sceneId];
    if (!BespokeComp && slide.kitLayout) {
      // Not designed yet: show the plain kit version of the same words, so the deck always renders
      // while scenes are being built. `npm run deck:lint` lists the slides still in this state.
      const Fallback = LAYOUT_REGISTRY[slide.kitLayout as LayoutId];
      if (Fallback) return <Fallback slide={{ ...slide, layout: slide.kitLayout as LayoutId }} theme={theme} />;
    }
    if (!BespokeComp) {
      throw new Error(
        `Unknown bespokeSceneId "${sceneId}" in slide "${slide.id}". Registered bespoke scenes: ${Object.keys(BESPOKE_SCENE_REGISTRY).join(", ")}`
      );
    }
    return (
      <BespokeComp
        {...(slide.kicker ? { kicker: slide.kicker } : {})}
        {...(slide.headline ? { headline: slide.headline } : {})}
        {...(slide.body ? { body: slide.body, scripture: slide.body } : {})}
        {...(slide.reference ? { reference: slide.reference } : {})}
        showGuides={slide.showGuides}
        slide={slide}
        {...(slide.bespokeProps ?? {})}
      />
    );
  },
  // Paper & Ink series kit — measured, reading-first slide types for automatic decks
  "kit-title": ({ slide }) => <PAPER_INK_LAYOUTS.title slide={slide} />,
  "kit-statement": ({ slide }) => <PAPER_INK_LAYOUTS.statement slide={slide} />,
  "kit-scripture": ({ slide }) => <PAPER_INK_LAYOUTS.scripture slide={slide} />,
  "kit-quote": ({ slide }) => <PAPER_INK_LAYOUTS.quote slide={slide} />,
  "kit-question": ({ slide }) => <PAPER_INK_LAYOUTS.question slide={slide} />,
  "kit-contrast": ({ slide }) => <PAPER_INK_LAYOUTS.contrast slide={slide} />,
  "kit-points": ({ slide }) => <PAPER_INK_LAYOUTS.points slide={slide} />,
  "kit-blank": ({ slide }) => <PAPER_INK_LAYOUTS.blank slide={slide} />,
};

/**
 * Primary 1900×700 LED-Wall Slide Renderer.
 * Validates slide props with Zod and dispatches to any of the 27 universal layouts.
 */
export const SlideRenderer: React.FC<{
  slide: SlideSpec;
  defaultTheme?: ThemeId;
}> = ({ slide, defaultTheme = "advent-2026" }) => {
  const parsed = SlideSpecSchema.parse(slide);
  const theme = THEMES[parsed.theme ?? defaultTheme];
  const Comp = LAYOUT_REGISTRY[parsed.layout];
  return (
    <HoldModeProvider value={Boolean(parsed.holdOnly)}>
      <Comp slide={parsed} theme={theme} />
    </HoldModeProvider>
  );
};

/**
 * Opt-in 1920×1080 Transparent Livestream Lower-Third (ProRes 4444 Alpha).
 * Automatically derived from the exact same SlideSpec data across all 27 layouts!
 */
export const LivestreamLowerThird: React.FC<{
  slide: SlideSpec;
  defaultTheme?: ThemeId;
}> = ({ slide, defaultTheme = "advent-2026" }) => {
  const parsed = SlideSpecSchema.parse(slide);
  const summary = extractSlideSummary(parsed);
  if (summary.suppressLowerThird || !summary.primary) {
    return <AbsoluteFill style={{ background: "transparent" }} />;
  }

  const theme = THEMES[parsed.theme ?? defaultTheme];
  const ch = useChoreography(parsed.motion);
  const p = ch.beat("hero", 0.9);
  const bar = ch.beat("detail", 0.8);
  const accent = theme.accent("dark");
  const fontSize = autoBodyFontSize(summary.primary, { min: 24, max: 34, baseWidth: 1280 });

  return (
    <AbsoluteFill style={{ background: "transparent", justifyContent: "flex-end", padding: "0 96px 72px" }}>
      <div
        style={{
          position: "relative",
          maxWidth: 1560,
          padding: "26px 36px 26px 42px",
          borderRadius: 16,
          background: "linear-gradient(120deg, rgba(16,14,12,0.90) 0%, rgba(28,22,18,0.84) 100%)",
          border: `1px solid ${theme.cardBorder("dark")}`,
          boxShadow: "0 18px 48px rgba(0,0,0,0.48)",
          opacity: p,
          transform: `translateY(${(1 - p) * 34}px)`,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 28,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 6,
            background: accent,
            transform: `scaleY(${bar})`,
            transformOrigin: "top center",
          }}
        />
        <div style={{ flex: 1 }}>
          {summary.label && (
            <div
              style={{
                font: `600 17px/1 ${theme.monoFont}`,
                letterSpacing: 4,
                color: accent,
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              {summary.label}
            </div>
          )}
          <div
            style={{
              font: `500 ${fontSize}px/1.32 ${theme.bodyFont}`,
              color: "#fbf7ef",
            }}
          >
            <RichText text={summary.primary} accentMode="foil" />
          </div>
        </div>
        {summary.qrPayload && (
          <div style={{ width: 108, height: 108, flexShrink: 0, padding: 6, background: "#f8f6f0", borderRadius: 10 }}>
            <QrCodeSvg value={summary.qrPayload} size={96} borderModules={2} />
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

/**
 * Opt-in 1080×1920 Vertical Social Quote Reel derived from the exact same SlideSpec.
 */
export const SocialQuoteCard: React.FC<{
  slide: SlideSpec;
  defaultTheme?: ThemeId;
}> = ({ slide, defaultTheme = "advent-2026" }) => {
  const parsed = SlideSpecSchema.parse(slide);
  const theme = THEMES[parsed.theme ?? defaultTheme];
  const ch = useChoreography(parsed.motion);
  const summary = extractSlideSummary(parsed);
  const ink = theme.ink(parsed.tone);
  const accent = theme.accent(parsed.tone);
  const fontSize = autoBodyFontSize(summary.primary, { min: 34, max: 66, baseWidth: 860 });

  const bottomAttribution = parsed.reference ?? parsed.author ?? summary.secondary ?? "";
  const topKicker = parsed.kicker ?? (summary.label && summary.label !== bottomAttribution ? summary.label : "");

  return (
    <ThemeStage themeId={theme.id} tone={parsed.tone}>
      <AbsoluteFill
        style={{
          padding: "210px 96px 320px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        {topKicker && (
          <MaskedLine delay={ch.beatStart("kicker")} duration={24} distance={20}>
            <div style={{ font: `600 22px/1 ${theme.monoFont}`, letterSpacing: 6, color: accent, marginBottom: 34, textTransform: "uppercase" }}>
              {topKicker}
            </div>
          </MaskedLine>
        )}
        {summary.primary && (
          <MaskedLine delay={ch.beatStart("hero")} duration={32} distance={56}>
            <div style={{ font: `400 ${fontSize}px/1.24 ${theme.displayFont}`, color: ink }}>
              <RichText text={summary.primary} accentMode={theme.accentMode(parsed.tone)} accentColor={accent} />
            </div>
          </MaskedLine>
        )}
        {summary.qrPayload && (
          <div style={{ width: 260, height: 260, marginTop: 38, padding: 14, background: "#f8f6f0", borderRadius: 18, boxShadow: "0 18px 44px rgba(0,0,0,0.4)" }}>
            <QrCodeSvg value={summary.qrPayload} size={232} />
          </div>
        )}
        {bottomAttribution && (
          <MaskedLine delay={ch.beatStart("detail")} duration={24} distance={20}>
            <div style={{ font: `600 26px/1 ${theme.kickerFont}`, letterSpacing: 7, color: accent, marginTop: 44, textTransform: "uppercase" }}>
              {bottomAttribution}
            </div>
          </MaskedLine>
        )}
      </AbsoluteFill>
    </ThemeStage>
  );
};
