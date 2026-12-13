import React from "react";
import { fitText, fitTextOnNLines, measureText } from "@remotion/layout-utils";
import { getInputProps } from "remotion";
import { emphasisRuns, FIT_REPORT_PREFIX } from "./FitText";
import { GoldFoilText } from "./Materials";
import { useSafeBox } from "./SafeBox";
import { useFoundryFontsReady } from "../library/tokens/foundryFonts";

/**
 * Parses inline `*emphasis*` markers inside sermon copy into rich gold foil or
 * accent-colored spans without hand-writing JSX for every slide.
 */
export const RichText: React.FC<{
  text: string;
  accentMode?: "foil" | "color" | "italic";
  accentColor?: string;
}> = ({ text, accentMode = "foil", accentColor = "#e7c06a" }) => {
  if (!text) return null;
  const parts = text.split(/(\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
          const inner = part.slice(1, -1);
          if (accentMode === "foil") {
            return <GoldFoilText key={idx}>{inner}</GoldFoilText>;
          }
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
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};

/** Splits `*emphasis*` copy into words that remember whether they are emphasised. */
/** Re-applies `*emphasis*` marks to lines that were broken from the plain text (see `emphasisRuns`). */
const richLines = (lines: string[], text: string): string[] =>
  emphasisRuns(lines, text ?? "").map((runs) => runs.map((run) => (run.em ? `*${run.text}*` : run.text)).join(""));

/**
 * Headline that always shows its full text inside `maxWidth`.
 *
 *  1. If the text fits on ONE line at `minSize` or larger, it is set on one line (sized with `fitText`).
 *  2. Otherwise it WRAPS onto 2…`maxLines` balanced lines (`fitTextOnNLines`), using the fewest lines
 *     that keep the type at `minSize` or larger. Line breaks are rendered explicitly so the browser
 *     never re-wraps, and every line is re-measured at the final size.
 *  3. If even `maxLines` lines cannot reach `minSize` (or `maxHeight` is exceeded), the text is still
 *     shown in full at the largest size that fits, the element is tagged `data-fit="below-min"`, and
 *     `npm run deck:fit` reports the slide. Text is never truncated and never forced onto one tiny line.
 *
 * Waits for local fonts before measuring so fallback metrics are never cached.
 */
export const AutoFitHeadline: React.FC<{
  text: string;
  fontFamily: string;
  fontWeight?: number | string;
  maxWidth?: number;
  minSize?: number;
  maxSize?: number;
  /** Most lines the text may wrap onto before it is flagged as not fitting. */
  maxLines?: number;
  /** Optional height budget in px for the whole block. */
  maxHeight?: number;
  letterSpacing?: string;
  style?: React.CSSProperties;
  accentMode?: "foil" | "color" | "italic";
  accentColor?: string;
}> = ({
  text,
  fontFamily,
  fontWeight = 400,
  maxWidth: maxWidthProp,
  minSize = 36,
  maxSize = 180,
  maxLines = 4,
  maxHeight,
  letterSpacing = "0px",
  style,
  accentMode = "foil",
  accentColor,
}) => {
  const safeBox = useSafeBox();
  const maxWidth = maxWidthProp ?? safeBox.width - 32;
  const fontsReady = useFoundryFontsReady();
  const plain = (text ?? "").replace(/\*/g, "").trim();
  // Strip fallback stack (e.g. "BoskaVar, Georgia, serif" -> "BoskaVar") so layout-utils measures the exact font
  const primaryFamily = fontFamily.split(",")[0].trim().replace(/^['"]|['"]$/g, "");
  const effectiveWeight =
    accentMode === "color" && (text ?? "").includes("*")
      ? Math.max(Number(fontWeight) || 400, 700)
      : fontWeight;

  const WRAP_LINE_HEIGHT = 1.08;
  const textTransform = style?.textTransform as "uppercase" | "lowercase" | "capitalize" | "none" | undefined;

  const singleLineSize = React.useMemo(() => {
    if (!plain || maxWidth <= 0) return minSize;
    if (!fontsReady) return minSize; // Never poison @remotion/layout-utils wordCache with fallback metrics!
    try {
      const pass1 = fitText({
        text: plain,
        withinWidth: maxWidth,
        fontFamily: primaryFamily,
        fontWeight: effectiveWeight,
        letterSpacing,
        validateFontIsLoaded: false,
        additionalStyles: { fontOpticalSizing: "none" },
      });
      if (!Number.isFinite(pass1.fontSize) || pass1.fontSize <= 0) return minSize;

      // 2nd-pass exact correction for non-linear fixed `px` letterSpacing:
      const pxMatch = /^(-?\d+(?:\.\d+)?)px$/.exec(letterSpacing.trim());
      let exact = pass1.fontSize;
      if (pxMatch && Number(pxMatch[1]) !== 0) {
        const fixedTrack = Math.max(0, plain.length - 1) * Number(pxMatch[1]);
        const glyphWidthAt100 = (maxWidth / pass1.fontSize) * 100 - fixedTrack;
        exact = glyphWidthAt100 > 0 ? ((maxWidth - fixedTrack) / glyphWidthAt100) * 100 : minSize;
      }

      // The true one-line size (may be below `minSize`; the wrap pass below decides what to do then).
      return Math.min(maxSize, Math.floor(exact));
    } catch {
      return Math.min(maxSize, Math.floor((maxWidth / Math.max(1, plain.length)) * 1.65));
    }
  }, [fontsReady, plain, maxWidth, primaryFamily, effectiveWeight, letterSpacing, minSize, maxSize]);

  /** Chosen layout: one line when it is big enough, otherwise the fewest wrapped lines that are. */
  const fit = React.useMemo((): { size: number; lines: string[] | null; belowMin: boolean } => {
    const oneLine = { size: Math.max(1, singleLineSize), lines: null, belowMin: false };
    if (!plain || maxWidth <= 0 || !fontsReady) return oneLine;
    const words = plain.split(/\s+/).filter(Boolean);
    const fitsHeight = (size: number, lineCount: number) =>
      !maxHeight || size * (lineCount === 1 ? 0.98 : WRAP_LINE_HEIGHT) * lineCount <= maxHeight;
    if (singleLineSize >= minSize && fitsHeight(singleLineSize, 1)) return oneLine;
    if (words.length < 2) return { ...oneLine, belowMin: singleLineSize < minSize };

    const widest = (lines: string[], size: number) =>
      Math.max(
        ...lines.map(
          (line) =>
            measureText({
              text: line,
              fontFamily: primaryFamily,
              fontSize: size,
              fontWeight: effectiveWeight,
              letterSpacing,
              textTransform,
              validateFontIsLoaded: false,
              additionalStyles: { fontOpticalSizing: "none" },
            }).width
        )
      );

    let best: { size: number; lines: string[] } | null = null;
    try {
      for (let n = 2; n <= Math.min(maxLines, words.length); n++) {
        const res = fitTextOnNLines({
          text: plain,
          maxLines: n,
          maxBoxWidth: maxWidth,
          fontFamily: primaryFamily,
          fontWeight: effectiveWeight,
          letterSpacing,
          textTransform,
          maxFontSize: maxSize,
          validateFontIsLoaded: false,
          additionalStyles: { fontOpticalSizing: "none" },
        });
        if (!res?.lines?.length || !Number.isFinite(res.fontSize)) continue;
        let size = Math.floor(Math.min(maxSize, res.fontSize));
        // Re-measure every line at the final size (fixed-px tracking does not scale with the font).
        for (let guard = 0; guard < 40 && size > 8 && widest(res.lines, size) > maxWidth; guard++) size -= 1;
        while (size > 8 && !fitsHeight(size, res.lines.length)) size -= 1;
        if (!best || size > best.size) best = { size, lines: res.lines };
        if (size >= minSize) break; // fewest lines that keep the type readable
      }
    } catch {
      // fall through to the one-line result below
    }
    if (!best) return { ...oneLine, belowMin: singleLineSize < minSize };
    return { size: best.size, lines: best.lines, belowMin: best.size < minSize };
  }, [fontsReady, plain, maxWidth, maxHeight, maxLines, minSize, maxSize, singleLineSize, primaryFamily, effectiveWeight, letterSpacing, textTransform]);

  // `npm run deck:fit` renders with `fitReport` on and reads this line, so a headline below its
  // minimum size is reported there. (Older layouts are reported, not refused; kit slides refuse.)
  React.useEffect(() => {
    let wanted = false;
    try {
      wanted = Boolean((getInputProps() as Record<string, unknown>)?.fitReport);
    } catch {
      wanted = false;
    }
    if (!wanted || !fontsReady || !plain) return;
    // eslint-disable-next-line no-console
    console.log(
      FIT_REPORT_PREFIX +
        JSON.stringify({ label: "", size: fit.size, min: minSize, max: maxSize, lines: fit.lines ? fit.lines.length : 1, belowMin: fit.belowMin, words: plain.split(/\s+/).length, text: plain.slice(0, 60) })
    );
  }, [fit, fontsReady, plain, minSize, maxSize]);

  const fitAttrs = {
    "data-fit": fit.belowMin ? "below-min" : "ok",
    "data-fit-size": fit.size,
    "data-fit-min": minSize,
    "data-fit-lines": fit.lines ? fit.lines.length : 1,
  };

  if (!fit.lines) {
    return (
      <div
        {...fitAttrs}
        style={{
          fontFamily,
          fontWeight,
          fontSize: fit.size,
          lineHeight: 0.98,
          letterSpacing,
          whiteSpace: "nowrap",
          maxWidth,
          ...style,
        }}
      >
        <RichText text={text} accentMode={accentMode} accentColor={accentColor} />
      </div>
    );
  }

  return (
    <div
      {...fitAttrs}
      style={{
        fontFamily,
        fontWeight,
        fontSize: fit.size,
        lineHeight: WRAP_LINE_HEIGHT,
        letterSpacing,
        maxWidth,
        ...style,
      }}
    >
      {richLines(fit.lines, text).map((line, idx) => (
        <span key={idx} style={{ display: "block", whiteSpace: "nowrap" }}>
          <RichText text={line} accentMode={accentMode} accentColor={accentColor} />
        </span>
      ))}
    </div>
  );
};

/**
 * Deterministic multi-line font size estimator for sanctuary scripture & quotes,
 * scaling smoothly from short punchy axioms down to 60+ word passages so text
 * never spills out of the 1026×560 SafeBox.
 */
export const autoBodyFontSize = (
  text: string,
  opts: { min?: number; max?: number; baseWidth?: number } = {}
): number => {
  const { min = 24, max = 56, baseWidth = 960 } = opts;
  const len = (text ?? "").replace(/\*/g, "").length;
  const scale = baseWidth / 960;
  if (len <= 65) return Math.round(max * scale);
  if (len <= 110) return Math.round(Math.max(min, max * 0.86) * scale);
  if (len <= 175) return Math.round(Math.max(min, max * 0.74) * scale);
  if (len <= 240) return Math.round(Math.max(min, max * 0.64) * scale);
  if (len <= 320) return Math.round(Math.max(min, max * 0.54) * scale);
  if (len <= 420) return Math.round(Math.max(min, max * 0.46) * scale);
  return Math.round(min * scale);
};

/**
 * Verbatim ESV scripture chunker: splits long passages strictly along sentence
 * or clause punctuation (`;`, `:`, `—`, `,`) so zero words or nested quotes (`’”`)
 * are ever dropped, corrupted, or orphaned.
 */
export const chunkScriptureVerbatim = (
  body: string,
  maxCharsPerSlide = 230,
  preserveLineBreaks = false
): string[] => {
  const clean = preserveLineBreaks
    ? (body ?? "").trim().replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n")
    : (body ?? "").trim().replace(/\s+/g, " ");
  if (!clean) return [];
  if (clean.length <= maxCharsPerSlide) return [clean];

  const packUnits = (units: string[], joiner: (a: string, b: string) => string): string[] => {
    const out: string[] = [];
    let cur = "";
    for (const raw of units) {
      const u = raw.trim();
      if (!u) continue;
      const pieces = u.length > maxCharsPerSlide ? splitLongUnit(u) : [u];
      for (const piece of pieces) {
        if (!cur) cur = piece;
        else if (joiner(cur, piece).length <= maxCharsPerSlide) cur = joiner(cur, piece);
        else {
          out.push(cur);
          cur = piece;
        }
      }
    }
    if (cur) out.push(cur);
    return out;
  };

  const splitLongUnit = (unit: string): string[] => {
    if (unit.length <= maxCharsPerSlide) return [unit];
    const clauses = unit.match(/[^;:—]+(?:[;:]\s*|—)|[^;:—]+$/g) ?? [unit];
    if (clauses.length > 1 && clauses.every((c) => c.trim().length < unit.length)) {
      return packUnits(clauses, (a, b) =>
        a.endsWith("—") ? `${a}${b.trimStart()}` : `${a.trimEnd()} ${b.trimStart()}`
      );
    }
    const commaParts = unit.match(/[^,]+,\s*|[^,]+$/g) ?? [unit];
    if (commaParts.length > 1 && commaParts.every((c) => c.trim().length < unit.length)) {
      return packUnits(commaParts, (a, b) => `${a.trimEnd()} ${b.trimStart()}`);
    }
    return packUnits(unit.split(/\s+/), (a, b) => `${a} ${b}`);
  };

  // Consume all trailing closing quotes/brackets (e.g. `’”`) & keep lowercase dialogue attributions attached
  const sentences =
    clean.match(/(?:[^.!?]|[.!?](?=[a-z]))+[.!?]+["”’')\]]*(?=\s+[A-Z“"‘'(\[]|$)|.+$/g) ?? [clean];
  return packUnits(sentences, (a, b) => `${a} ${b}`);
};
