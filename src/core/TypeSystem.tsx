import React from "react";
import { fillTextBox } from "@remotion/layout-utils";
import { FOUNDRY_FONTS, useFoundryFontsReady } from "../library/tokens/foundryFonts";
import { useHoldMode } from "./choreography";
import { clamp01, easeOutCubic, useTimeline } from "./constants";
import { FONTS } from "./fonts";
import { GoldFoilText } from "./Materials";
import { useSafeBox } from "./SafeBox";
import { V51_FONTS } from "./Typography";

/**
 * Unified V6 Typography Registry & Pairing Profiles.
 * Consolidates `FONTS` (Google static), `V51_FONTS` (Display/Typewriter), and
 * `FOUNDRY_FONTS` (14 local Fontshare variable upright/italic + Greek/Hebrew).
 */
export const TYPE_SYSTEM = {
  ...FONTS,
  ...V51_FONTS,
  ...FOUNDRY_FONTS,
} as const;

export type TypeProfileId =
  | "sacred-cinema"
  | "editorial-exegesis"
  | "woodcut-press"
  | "ancient-codex"
  | "storybook-tactile"
  | "modern-swiss";

export interface TypeProfile {
  id: TypeProfileId;
  display: string;
  body: string;
  italic: string;
  kicker: string;
  mono: string;
}

export const TYPE_PROFILES: Record<TypeProfileId, TypeProfile> = {
  "sacred-cinema": {
    id: "sacred-cinema",
    display: FONTS.CINEMA,
    body: FOUNDRY_FONTS.NEWSREADER,
    italic: FOUNDRY_FONTS.NEWSREADER_ITALIC,
    kicker: FONTS.CINEMA,
    mono: FOUNDRY_FONTS.GEIST_MONO,
  },
  "editorial-exegesis": {
    id: "editorial-exegesis",
    display: FOUNDRY_FONTS.ZODIAK,
    body: FOUNDRY_FONTS.ERODE,
    italic: FOUNDRY_FONTS.NEWSREADER_ITALIC,
    kicker: FOUNDRY_FONTS.SWITZER,
    mono: FOUNDRY_FONTS.GEIST_MONO,
  },
  "woodcut-press": {
    id: "woodcut-press",
    display: FOUNDRY_FONTS.BOSKA,
    body: FOUNDRY_FONTS.GAMBETTA,
    italic: FONTS.EDITORIAL_ITALIC,
    kicker: FONTS.CINEMA,
    mono: V51_FONTS.TYPEWRITER,
  },
  "ancient-codex": {
    id: "ancient-codex",
    display: FONTS.DISPLAY,
    body: FONTS.EDITORIAL,
    italic: FONTS.EDITORIAL_ITALIC,
    kicker: FONTS.CINEMA,
    mono: FONTS.MONO,
  },
  "storybook-tactile": {
    id: "storybook-tactile",
    display: FOUNDRY_FONTS.CABINET,
    body: FOUNDRY_FONTS.SATOSHI,
    italic: FOUNDRY_FONTS.NEWSREADER_ITALIC,
    kicker: FOUNDRY_FONTS.GEIST_MONO,
    mono: FOUNDRY_FONTS.GEIST_MONO,
  },
  "modern-swiss": {
    id: "modern-swiss",
    display: FOUNDRY_FONTS.CLASH,
    body: FOUNDRY_FONTS.SWITZER,
    italic: FOUNDRY_FONTS.NEWSREADER_ITALIC,
    kicker: FOUNDRY_FONTS.GEIST_MONO,
    mono: FOUNDRY_FONTS.GEIST_MONO,
  },
};

/**
 * Formats non-breaking Bible reference numbers (e.g., "Isaiah 9:6" -> "Isaiah\u00A09:6")
 * and prevents single-word widow orphans on the final line of a passage.
 */
export function applyOpticalLineGuards(raw: string): string {
  if (!raw) return "";
  // Bind book names to chapter:verse so "Isaiah" and "9:6" never split across lines
  const boundRefs = raw.replace(
    /\b([1-3]?\s?[A-Z][a-z]+)\s+(\d+:\d+(?:[–-]\d+)?)/g,
    (_, book: string, cv: string) => `${book.replace(/\s+/g, "\u00A0")}\u00A0${cv}`
  );
  // Prevent trailing single-word widow on multi-word sentences
  const words = boundRefs.trim().split(/\s+/);
  if (words.length >= 5) {
    const lastTwo = `${words[words.length - 2]}\u00A0${words[words.length - 1]}`;
    return [...words.slice(0, -2), lastTwo].join(" ");
  }
  return boundRefs;
}

/**
 * Rich optical inline renderer:
 * - `*emphasis*` -> Gold foil, color, or italic accent
 * - `LORD` / `GOD` (all-caps divine Tetragrammaton in ESV) -> tracked small-caps (`Lord`)
 * - `[12]` or Unicode `¹²` verse markers -> elevated subtle superscripts
 */
export const SacredRichText: React.FC<{
  text: string;
  accentMode?: "foil" | "color" | "italic";
  accentColor?: string;
  verseColor?: string;
}> = ({ text, accentMode = "foil", accentColor = "#e7c06a", verseColor }) => {
  if (!text) return null;
  const guarded = applyOpticalLineGuards(text);
  // Tokenize `*emphasis*`, `[verseNum]`, and standalone `LORD`
  const tokens = guarded.split(/(\*[^*]+\*|\[\d{1,3}\]|\bLORD\b)/g);

  return (
    <>
      {tokens.map((tok, idx) => {
        if (!tok) return null;
        if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
          const inner = tok.slice(1, -1);
          if (accentMode === "foil") return <GoldFoilText key={idx}>{inner}</GoldFoilText>;
          if (accentMode === "italic") {
            return (
              <em key={idx} style={{ color: accentColor, fontStyle: "italic" }}>
                {inner}
              </em>
            );
          }
          return (
            <span key={idx} style={{ color: accentColor, fontWeight: 700 }}>
              {inner}
            </span>
          );
        }
        if (/^\[\d{1,3}\]$/.test(tok)) {
          const vNum = tok.slice(1, -1);
          return (
            <sup
              key={idx}
              style={{
                fontSize: "0.52em",
                fontWeight: 600,
                letterSpacing: "0.04em",
                color: verseColor ?? accentColor,
                opacity: 0.82,
                marginRight: "0.18em",
                fontVariantNumeric: "lining-nums",
              }}
            >
              {vNum}
            </sup>
          );
        }
        if (tok === "LORD") {
          return (
            <span
              key={idx}
              style={{
                fontVariantCaps: "small-caps",
                letterSpacing: "0.04em",
              }}
            >
              Lord
            </span>
          );
        }
        return <React.Fragment key={idx}>{tok}</React.Fragment>;
      })}
    </>
  );
};

/**
 * Binary-searched multi-line optical scripture & quote block powered by
 * `@remotion/layout-utils` (`fillTextBox`).
 * - Measures real glyph widths against the active screen's `SafeBox` (`1900x700`, `1536x512`, `1920x1080`, `9:16`)
 * - Hangs opening quotation marks optically outside the text margin
 * - Prevents widow words and formats `LORD` small-caps + `[v]` verse superscripts
 */
export const MeasuredScriptureBlock: React.FC<{
  text: string;
  fontFamily: string;
  fontWeight?: number | string;
  lineHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  minSize?: number;
  maxSize?: number;
  quotes?: boolean;
  align?: "center" | "left" | "right";
  accentMode?: "foil" | "color" | "italic";
  accentColor?: string;
  color?: string;
  style?: React.CSSProperties;
}> = ({
  text,
  fontFamily,
  fontWeight = 400,
  lineHeight = 1.24,
  maxWidth: maxWidthProp,
  maxHeight: maxHeightProp,
  minSize = 26,
  maxSize = 66,
  quotes = true,
  align = "center",
  accentMode = "foil",
  accentColor = "#e7c06a",
  color = "#f5f1e8",
  style,
}) => {
  const safe = useSafeBox();
  const fontsReady = useFoundryFontsReady();
  const boxWidth = maxWidthProp ?? Math.max(320, safe.width - 48);
  const boxHeight = maxHeightProp ?? Math.max(180, Math.round(safe.height * 0.66));

  // Strip leading/trailing straight or curly quotes if `quotes` is enabled so we never double-quote
  const stripped = (text ?? "")
    .trim()
    .replace(quotes ? /^[“"']+\s*|\s*[”"']+$/g : /^$/, "");
  const plainForMeasure = stripped.replace(/\*/g, "").replace(/\[\d{1,3}\]/g, "88 ");
  const primaryFamily = fontFamily.split(",")[0].trim().replace(/^['"]|['"]$/g, "");

  const fittedSize = React.useMemo(() => {
    const words = plainForMeasure.split(/\s+/).filter(Boolean);
    if (words.length === 0) return minSize;
    if (!fontsReady) return minSize;

    const fitsAt = (size: number): boolean => {
      const maxLines = Math.max(1, Math.floor(boxHeight / (size * lineHeight)));
      try {
        const box = fillTextBox({ maxBoxWidth: boxWidth, maxLines });
        for (let i = 0; i < words.length; i++) {
          const res = box.add({
            text: i === 0 ? words[i] : ` ${words[i]}`,
            fontFamily: primaryFamily,
            fontWeight,
            fontSize: size,
            validateFontIsLoaded: false,
            additionalStyles: { fontOpticalSizing: "none" },
          });
          if (res.exceedsBox) return false;
        }
        return true;
      } catch {
        // Safe deterministic fallback if headless canvas font lookup fails
        const approxCharsPerLine = Math.max(12, Math.floor(boxWidth / (size * 0.52)));
        const estLines = Math.ceil(plainForMeasure.length / approxCharsPerLine);
        return estLines <= maxLines;
      }
    };

    let lo = minSize;
    let hi = maxSize;
    let best = minSize;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (fitsAt(mid)) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return best;
  }, [fontsReady, plainForMeasure, boxWidth, boxHeight, lineHeight, primaryFamily, fontWeight, minSize, maxSize]);

  return (
    <div
      style={{
        position: "relative",
        maxWidth: boxWidth,
        fontFamily,
        fontWeight,
        fontSize: fittedSize,
        lineHeight,
        color,
        textAlign: align,
        textWrap: "pretty",
        fontVariantNumeric: "lining-nums",
        ...style,
      }}
    >
      {quotes && align === "left" && (
        <span
          aria-hidden
          style={{
            position: "absolute",
            left: "-0.48em",
            top: "-0.02em",
            color: accentColor,
            opacity: 0.85,
            userSelect: "none",
          }}
        >
          “
        </span>
      )}
      {quotes && (align === "center" || align === "right") && (
        <span style={{ color: accentColor, opacity: 0.88, marginRight: "0.04em" }}>“</span>
      )}
      <SacredRichText text={stripped} accentMode={accentMode} accentColor={accentColor} />
      {quotes && (
        <span style={{ color: accentColor, opacity: 0.88, marginLeft: "0.04em" }}>”</span>
      )}
    </div>
  );
};

/**
 * Continuous Variable-Font Optical Axis Choreography (`wght`, `opsz`, `SOFT`).
 * Smoothly breathes weight and optical sizing into variable display faces (`BoskaVar`, `ZodiakVar`, `Fraunces`)
 * during entrance while staying settled in `holdOnly` seamless loops.
 */
export const VariableAxisReveal: React.FC<{
  children: React.ReactNode;
  fontFamily?: string;
  fromWeight?: number;
  toWeight?: number;
  opticalSize?: number;
  delayFrames?: number;
  durationFrames?: number;
  style?: React.CSSProperties;
}> = ({
  children,
  fontFamily = FOUNDRY_FONTS.BOSKA,
  fromWeight = 320,
  toWeight = 720,
  opticalSize = 72,
  delayFrames = 8,
  durationFrames = 42,
  style,
}) => {
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();
  const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - delayFrames) / durationFrames));
  const wght = Math.round(fromWeight + (toWeight - fromWeight) * p);
  const trackEm = ((1 - p) * 0.045).toFixed(4);

  return (
    <span
      style={{
        fontFamily,
        fontWeight: wght,
        fontVariationSettings: `'wght' ${wght}, 'opsz' ${opticalSize}`,
        letterSpacing: `${trackEm}em`,
        opacity: holdOnly ? 1 : clamp01(p * 1.35),
        ...style,
      }}
    >
      {children}
    </span>
  );
};
