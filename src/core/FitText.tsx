import React from "react";
import { getInputProps } from "remotion";
import { measureText } from "@remotion/layout-utils";

/**
 * Measured, deterministic text fitting for slides that must be read.
 *
 * Guarantees, in this order:
 *   1. The full text is shown. Nothing is truncated and nothing is clipped.
 *   2. It wraps onto balanced lines (no lone word on the last line when avoidable).
 *   3. It is set at the LARGEST size between `minSize` and `maxSize` that fits the box.
 *   4. If it cannot fit at `minSize`, the fitter reports failure: in a strict render the
 *      slide throws with a clear message (so the build fails and the text gets split);
 *      otherwise it renders at the size that fits and tags the element `data-fit="below-min"`.
 *
 * Line breaks are computed here and rendered as explicit lines, so the browser never
 * re-wraps and the result is identical on every machine once the fonts are loaded.
 * Callers must only render this after their fonts are ready.
 */

export type FitFont = {
  fontFamily: string;
  fontWeight?: number | string;
  letterSpacing?: string;
  /** Extra space between words, in em (e.g. 0.08). For display faces whose spaces read too tight. */
  wordSpacingEm?: number;
  textTransform?: "uppercase" | "lowercase" | "capitalize" | "none";
  fontStyle?: "normal" | "italic";
};

export type FitResult = {
  fontSize: number;
  lines: string[];
  belowMin: boolean;
  /** Rendered block height in px at the chosen size. */
  height: number;
};

const widthCache = new Map<string, number>();

/** Width of a string at 100px in the given font (cached; scales linearly for em-based tracking). */
const widthAt100 = (text: string, font: FitFont): number => {
  const key = `${font.fontFamily}|${font.fontWeight ?? 400}|${font.letterSpacing ?? ""}|${font.textTransform ?? ""}|${font.fontStyle ?? ""}|${text}`;
  const hit = widthCache.get(key);
  if (hit !== undefined) return hit;
  const { width } = measureText({
    text,
    fontFamily: font.fontFamily.split(",")[0].trim().replace(/^['"]|['"]$/g, ""),
    fontSize: 100,
    fontWeight: font.fontWeight ?? 400,
    letterSpacing: font.letterSpacing,
    textTransform: font.textTransform,
    validateFontIsLoaded: false,
    additionalStyles: { fontOpticalSizing: "none", fontStyle: font.fontStyle ?? "normal" },
  });
  widthCache.set(key, width);
  return width;
};

/**
 * Breaks `widths` (word widths, same unit as `maxWidth`) into exactly `lineCount` lines,
 * minimising raggedness. Returns the word-index ranges, or null when no arrangement fits.
 */
export const balanceLines = (
  widths: number[],
  spaceWidth: number,
  maxWidth: number,
  lineCount: number
): [number, number][] | null => {
  const n = widths.length;
  if (lineCount < 1 || lineCount > n) return null;
  const prefix = [0];
  for (const w of widths) prefix.push(prefix[prefix.length - 1] + w);
  const lineWidth = (i: number, j: number) => prefix[j] - prefix[i] + spaceWidth * (j - i - 1); // words [i, j)
  const INF = Number.POSITIVE_INFINITY;
  // cost[k][j]: best cost of setting the first j words on k lines
  const cost: number[][] = Array.from({ length: lineCount + 1 }, () => new Array(n + 1).fill(INF));
  const from: number[][] = Array.from({ length: lineCount + 1 }, () => new Array(n + 1).fill(-1));
  cost[0][0] = 0;
  for (let k = 1; k <= lineCount; k++) {
    for (let j = k; j <= n; j++) {
      for (let i = k - 1; i < j; i++) {
        if (cost[k - 1][i] === INF) continue;
        const w = lineWidth(i, j);
        if (w > maxWidth) continue;
        const slack = (maxWidth - w) / maxWidth;
        const isLast = k === lineCount && j === n;
        // The last line may be shorter, but a single orphaned word is penalised.
        let c = isLast ? slack * slack * 0.35 : slack * slack;
        if (isLast && j - i === 1 && n > lineCount) c += 0.6;
        if (cost[k - 1][i] + c < cost[k][j]) {
          cost[k][j] = cost[k - 1][i] + c;
          from[k][j] = i;
        }
      }
    }
  }
  if (cost[lineCount][n] === INF) return null;
  const ranges: [number, number][] = [];
  let j = n;
  for (let k = lineCount; k >= 1; k--) {
    const i = from[k][j];
    ranges.unshift([i, j]);
    j = i;
  }
  return ranges;
};

/** Pure fitting routine (needs a DOM for measurement, so call it in the browser only). */
export const fitTextBlock = (opts: {
  text: string;
  font: FitFont;
  maxWidth: number;
  maxHeight: number;
  minSize: number;
  maxSize: number;
  lineHeight?: number;
  maxLines?: number;
}): FitResult => {
  const { font, maxWidth, maxHeight, minSize, lineHeight = 1.25, maxLines = 6 } = opts;
  // A room that needs bigger type than this block's usual ceiling is allowed to exceed the ceiling;
  // otherwise even one word would count as "too small" and no amount of splitting could fix it.
  const maxSize = Math.max(opts.maxSize, minSize);
  const words = opts.text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length === 0) return { fontSize: maxSize, lines: [], belowMin: false, height: 0 };

  const w100 = words.map((w) => widthAt100(w, font));
  const space100 = Math.max(1, widthAt100("a a", font) - 2 * widthAt100("a", font)) + (font.wordSpacingEm ?? 0) * 100;

  let best: { size: number; ranges: [number, number][] } | null = null;
  for (let lines = 1; lines <= Math.min(maxLines, words.length); lines++) {
    const sizeByHeight = maxHeight / (lines * lineHeight);
    // Largest size at which a `lines`-line arrangement exists: binary search on the size.
    let lo = 4;
    let hi = Math.min(maxSize, sizeByHeight);
    if (hi < lo) continue;
    let found: { size: number; ranges: [number, number][] } | null = null;
    for (let iter = 0; iter < 18; iter++) {
      const mid = (lo + hi) / 2;
      const ranges = balanceLines(w100, space100, (maxWidth / mid) * 100, lines);
      if (ranges) {
        found = { size: mid, ranges };
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const atMax = balanceLines(w100, space100, (maxWidth / Math.min(maxSize, sizeByHeight)) * 100, lines);
    if (atMax) found = { size: Math.min(maxSize, sizeByHeight), ranges: atMax };
    if (found && (!best || found.size > best.size + 0.5)) best = found;
  }

  if (!best) {
    // A single word wider than the box even at tiny sizes: show it on one line at whatever fits.
    const widest = Math.max(...w100);
    const size = Math.max(4, Math.floor(((maxWidth / widest) * 100) / 1));
    return { fontSize: size, lines: [words.join(" ")], belowMin: true, height: size * lineHeight };
  }

  const fontSize = Math.floor(best.size);
  const lines = best.ranges.map(([i, j]) => words.slice(i, j).join(" "));
  return { fontSize, lines, belowMin: fontSize < minSize, height: lines.length * fontSize * lineHeight };
};

const renderFlag = (name: string): boolean => {
  try {
    return Boolean((getInputProps() as Record<string, unknown>)?.[name]);
  } catch {
    return false;
  }
};
/** True when the render was started with `inputProps.allowMisfit` (the fit report and previews use it). */
const misfitAllowed = (): boolean => renderFlag("allowMisfit");
/** Prefix of the console line each fitted block prints when rendered with `inputProps.fitReport`. */
export const FIT_REPORT_PREFIX = "FITREPORT ";

/**
 * Splits pre-broken plain lines into emphasised and plain runs, using the `*…*` marks in `rich`.
 * It works character by character, so punctuation touching a mark ("*good*.") stays attached
 * to its word and no character can be dropped or moved to another line.
 */
export const emphasisRuns = (lines: string[], rich: string): { text: string; em: boolean }[][] => {
  const flags: boolean[] = [];
  let on = false;
  for (const ch of rich) {
    if (ch === "*") {
      on = !on;
      continue;
    }
    if (!/\s/.test(ch)) flags.push(on);
  }
  let k = 0;
  return lines.map((line) => {
    const runs: { text: string; em: boolean }[] = [];
    const chars = [...line];
    chars.forEach((ch, i) => {
      let em: boolean;
      if (/\s/.test(ch)) {
        // A space is emphasised only when the characters on both sides of it are.
        em = i > 0 && i < chars.length - 1 && (flags[k - 1] ?? false) && (flags[k] ?? false);
      } else {
        em = flags[k] ?? false;
        k++;
      }
      const last = runs[runs.length - 1];
      if (last && last.em === em) last.text += ch;
      else runs.push({ text: ch, em });
    });
    return runs;
  });
};

export const FitBlock: React.FC<{
  /** Copy to set. `*word*` marks emphasis. */
  text: string;
  /** Used in the failure message so the author knows which slide to fix. */
  label?: string;
  font: FitFont;
  maxWidth: number;
  maxHeight: number;
  minSize: number;
  maxSize: number;
  lineHeight?: number;
  maxLines?: number;
  color?: string;
  align?: "center" | "left";
  /** Renders one emphasised run. Defaults to the same weight in `emphasisColor`. */
  /**
   * Renders one emphasised run. `edges` gives the characters touching the run on its line
   * ("" at a line edge), so a decoration can tell whether it has room to overhang.
   */
  renderEmphasis?: (text: string, key: number, lineIndex: number, edges: { before: string; after: string }) => React.ReactNode;
  emphasisColor?: string;
  /** Called with (line index, line count) to style or animate each line. */
  lineStyle?: (index: number, count: number) => React.CSSProperties;
  /** Custom renderer for a whole line (e.g. per-letter treatment). Emphasis markers are ignored when set. */
  renderLine?: (line: string, index: number, count: number, fontSize: number) => React.ReactNode;
  style?: React.CSSProperties;
  onFit?: (result: FitResult) => void;
}> = ({
  text,
  label,
  font,
  maxWidth,
  maxHeight,
  minSize,
  maxSize,
  lineHeight = 1.25,
  maxLines = 6,
  color,
  align = "center",
  renderEmphasis,
  emphasisColor,
  lineStyle,
  renderLine,
  style,
  onFit,
}) => {
  const plain = text.replace(/\*/g, "");
  const fit = React.useMemo(
    () => fitTextBlock({ text: plain, font, maxWidth, maxHeight, minSize, maxSize, lineHeight, maxLines }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plain, font.fontFamily, font.fontWeight, font.letterSpacing, font.textTransform, font.fontStyle, maxWidth, maxHeight, minSize, maxSize, lineHeight, maxLines]
  );

  React.useEffect(() => {
    onFit?.(fit);
    if (renderFlag("fitReport")) {
      // Read by scripts/fit-check.mjs through Remotion's onBrowserLog.
      // eslint-disable-next-line no-console
      console.log(
        FIT_REPORT_PREFIX +
          JSON.stringify({ label: label ?? "", size: fit.fontSize, min: minSize, max: Math.round(maxSize), lines: fit.lines.length, belowMin: fit.belowMin || !plain.trim(), empty: !plain.trim(), words: plain.split(/\s+/).filter(Boolean).length, text: plain.slice(0, 60), full: plain })
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit, onFit]);

  if (!plain.trim() && !misfitAllowed()) {
    throw new Error(`SLIDE HAS NO TEXT${label ? ` on "${label}"` : ""}: a text block on this slide is empty. Add the words, or remove the slide.`);
  }
  if (fit.belowMin && !misfitAllowed()) {
    throw new Error(
      `TEXT DOES NOT FIT${label ? ` on "${label}"` : ""}: ${plain.split(" ").length} words would need ${fit.fontSize}px type, ` +
        `below the ${minSize}px minimum for this text. Split it across two slides (or shorten it). ` +
        `Text starts: "${plain.slice(0, 70)}${plain.length > 70 ? "…" : ""}"`
    );
  }

  const runs = emphasisRuns(fit.lines, text);
  return (
    <div
      data-fit={fit.belowMin ? "below-min" : "ok"}
      data-fit-size={fit.fontSize}
      data-fit-min={minSize}
      data-fit-lines={fit.lines.length}
      style={{
        width: maxWidth,
        fontFamily: font.fontFamily,
        fontWeight: font.fontWeight ?? 400,
        fontStyle: font.fontStyle ?? "normal",
        letterSpacing: font.letterSpacing,
        wordSpacing: font.wordSpacingEm ? `${font.wordSpacingEm}em` : undefined,
        textTransform: font.textTransform,
        fontSize: fit.fontSize,
        lineHeight,
        textAlign: align,
        color,
        fontOpticalSizing: "none",
        ...style,
      }}
    >
      {runs.map((line, i) => (
        <span key={i} style={{ display: "block", whiteSpace: "nowrap", ...lineStyle?.(i, runs.length) }}>
          {renderLine ? renderLine(fit.lines[i], i, runs.length, fit.fontSize) : line.map((run, k) =>
            run.em ? (
              renderEmphasis ? (
                renderEmphasis(run.text, k, i, { before: line[k - 1]?.text.slice(-1) ?? "", after: line[k + 1]?.text.slice(0, 1) ?? "" })
              ) : (
                <span key={k} style={{ color: emphasisColor }}>
                  {run.text}
                </span>
              )
            ) : (
              <React.Fragment key={k}>{run.text}</React.Fragment>
            )
          )}
        </span>
      ))}
    </div>
  );
};
