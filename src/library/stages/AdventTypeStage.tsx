import React, { useMemo } from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { useHoldMode } from "../../core/choreography";
import { TAU, clamp01, easeOutCubic, easeOutExpo, useTimeline } from "../../core/constants";
import { FONTS } from "../../core/fonts";
import { DrawPath } from "../../core/Materials";
import { useSafeBox } from "../../core/SafeBox";

/**
 * Exact Measured Color & Texture Tokens from the "Advent-Type" Series Graphics Pack:
 *   - Crimson Rag:     #c12b1b
 *   - Peacock Teal:    #06595c
 *   - Charcoal Ink:    #272822
 *   - Unbleached Cream:#f6f7e2
 *   - Crinkled 24k Foil:#dabe7c
 */
export const ADVENT_TYPE = {
  CRIMSON: "#c12b1b",
  CRIMSON_DEEP: "#8f1c10",
  TEAL: "#06595c",
  TEAL_DEEP: "#033b3e",
  CHARCOAL: "#272822",
  CHARCOAL_DEEP: "#191a16",
  CREAM: "#f6f7e2",
  CREAM_MUTED: "#e8e5cc",
  GOLD: "#dfC27d",
  GOLD_BRIGHT: "#f5e1a4",
  GOLD_DEEP: "#9c7834",
  INK_DARK: "#24251f",
} as const;

export type AdventPaperGround =
  | "crimson"
  | "teal"
  | "charcoal"
  | "cream"
  | "hymnal-crimson"
  | "hymnal-charcoal";

const PAPER_ASSET_MAP: Record<AdventPaperGround, { file: string; fallbackHex: string; dark: boolean }> = {
  crimson: { file: "local/advent-type/paper-crimson.jpg", fallbackHex: ADVENT_TYPE.CRIMSON, dark: true },
  teal: { file: "local/advent-type/paper-teal.jpg", fallbackHex: ADVENT_TYPE.TEAL, dark: true },
  charcoal: { file: "local/advent-type/paper-charcoal.jpg", fallbackHex: ADVENT_TYPE.CHARCOAL, dark: true },
  cream: { file: "local/advent-type/paper-cream.jpg", fallbackHex: ADVENT_TYPE.CREAM, dark: false },
  "hymnal-crimson": { file: "local/advent-type/hymnal-crimson.jpg", fallbackHex: ADVENT_TYPE.CRIMSON, dark: true },
  "hymnal-charcoal": { file: "local/advent-type/hymnal-charcoal.jpg", fallbackHex: ADVENT_TYPE.CHARCOAL, dark: true },
};

/**
 * Generates an organic 4-sided torn deckle-edge SVG polygon around `[inset, inset, width-inset, height-inset]`.
 * Adapts dynamically to ANY canvas aspect ratio (`1900×700`, `3840×720`, `1536×512`, `1920×1080`)
 * so the crinkled gold-foil perimeter is never cropped off by `object-fit: cover`!
 */
export function buildFourSidedDecklePath(
  width: number,
  height: number,
  inset: number,
  seed = 17,
  amp = 5.5
): string {
  const x0 = inset;
  const y0 = inset;
  const x1 = width - inset;
  const y1 = height - inset;
  const stepsX = 72;
  const stepsY = 36;
  const pts: string[] = [];

  // Top edge (left -> right)
  for (let i = 0; i <= stepsX; i++) {
    const u = i / stepsX;
    const x = x0 + u * (x1 - x0);
    const jitter =
      noise2D(`dt-${seed}`, u * 9.5, 0.3) * amp +
      noise2D(`dtf-${seed}`, u * 31.0, 1.7) * (amp * 0.38);
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${(y0 + jitter).toFixed(1)}`);
  }
  // Right edge (top -> bottom)
  for (let i = 1; i <= stepsY; i++) {
    const u = i / stepsY;
    const y = y0 + u * (y1 - y0);
    const jitter =
      noise2D(`dr-${seed}`, 0.7, u * 6.5) * amp +
      noise2D(`drf-${seed}`, 2.1, u * 22.0) * (amp * 0.38);
    pts.push(`L ${(x1 + jitter).toFixed(1)} ${y.toFixed(1)}`);
  }
  // Bottom edge (right -> left)
  for (let i = 1; i <= stepsX; i++) {
    const u = 1 - i / stepsX;
    const x = x0 + u * (x1 - x0);
    const jitter =
      noise2D(`db-${seed}`, u * 9.5, 3.1) * amp +
      noise2D(`dbf-${seed}`, u * 31.0, 4.3) * (amp * 0.38);
    pts.push(`L ${x.toFixed(1)} ${(y1 + jitter).toFixed(1)}`);
  }
  // Left edge (bottom -> top)
  for (let i = 1; i < stepsY; i++) {
    const u = 1 - i / stepsY;
    const y = y0 + u * (y1 - y0);
    const jitter =
      noise2D(`dl-${seed}`, 5.3, u * 6.5) * amp +
      noise2D(`dlf-${seed}`, 6.9, u * 22.0) * (amp * 0.38);
    pts.push(`L ${(x0 + jitter).toFixed(1)} ${y.toFixed(1)}`);
  }
  pts.push("Z");
  return pts.join(" ");
}

/**
 * Hand-Sketched Mid-Century 6-Ray & 4-Ray Wing Starbursts (from `advent_type_3` & `advent_type_4`).
 * Positioned strictly inside the outer left & right sanctuary wings (clear of `<SafeBox>`).
 */
export const AdventHandSketchedStars: React.FC<{
  color?: string;
  opacity?: number;
  seed?: number;
}> = ({ color = ADVENT_TYPE.GOLD_BRIGHT, opacity = 0.88, seed = 1 }) => {
  const { width, height } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();
  const safe = useSafeBox();
  const wingW = Math.max(80, safe.left - 28);

  const stars = useMemo(
    () => [
      { x: wingW * 0.24, y: height * 0.62, sc: 0.92, rays: 6, ph: 0.2, delay: 8 },
      { x: wingW * 0.56, y: height * 0.81, sc: 1.15, rays: 8, ph: 1.5, delay: 14 },
      { x: wingW * 0.74, y: height * 0.24, sc: 0.68, rays: 4, ph: 2.8, delay: 20 },
      { x: width - wingW * 0.26, y: height * 0.22, sc: 1.05, rays: 6, ph: 0.9, delay: 10 },
      { x: width - wingW * 0.52, y: height * 0.78, sc: 0.86, rays: 6, ph: 2.2, delay: 18 },
      { x: width - wingW * 0.76, y: height * 0.46, sc: 0.64, rays: 4, ph: 3.7, delay: 24 },
    ],
    [wingW, width, height]
  );

  if (safe.left < 90) return null;

  return (
    <svg
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {stars.map((st, idx) => {
        const enter = holdOnly ? 1 : easeOutCubic(clamp01((frame - st.delay) / 26));
        const twinkle = 0.62 + 0.38 * Math.sin(TAU * t * (idx % 2 === 0 ? 1 : 2) + st.ph + seed);
        const a = opacity * enter * twinkle;
        const vTop = -28 * st.sc;
        const vBot = 32 * st.sc;
        const hSpan = 16 * st.sc;
        const dSpan = 11 * st.sc;

        return (
          <g
            key={idx}
            transform={`translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) rotate(${((idx % 3 - 1) * 4).toFixed(1)})`}
            opacity={a}
          >
            {/* Tall hand-drawn vertical stroke */}
            <path
              d={`M -0.6 ${vTop} Q 1.1 -4 0.3 ${vBot}`}
              fill="none"
              stroke={color}
              strokeWidth={1.7}
              strokeLinecap="round"
            />
            {/* Elevated asymmetric horizontal crossbar */}
            <path
              d={`M ${-hSpan} ${-5 * st.sc} Q 0 ${-7 * st.sc} ${hSpan} ${-4 * st.sc}`}
              fill="none"
              stroke={color}
              strokeWidth={1.6}
              strokeLinecap="round"
            />
            {/* Hand-inked diagonal star ticks */}
            {st.rays >= 6 && (
              <>
                <path
                  d={`M ${-dSpan} ${-5 * st.sc - dSpan} L ${dSpan} ${-5 * st.sc + dSpan}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.35}
                  strokeLinecap="round"
                />
                <path
                  d={`M ${dSpan} ${-5 * st.sc - dSpan} L ${-dSpan} ${-5 * st.sc + dSpan}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.35}
                  strokeLinecap="round"
                />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
};

/**
 * Signature Brushed-Gold Lightning-Tail Underline Swash (from `Christmas EVE`, `Go in Peace`, `Welcome`).
 * Starts on the left with the pack's energetic 2-zig brush hook and sweeps gracefully right!
 */
export const AdventZigZagFlourish: React.FC<{
  width?: number;
  delay?: number;
  duration?: number;
  color?: string;
  spark?: boolean;
  style?: React.CSSProperties;
}> = ({
  width = 440,
  delay = 22,
  duration = 38,
  color = ADVENT_TYPE.GOLD_BRIGHT,
  spark = true,
  style,
}) => {
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();
  const p = holdOnly ? 1 : easeOutExpo(clamp01((frame - delay) / duration));
  const d = `M 2 22 L 16 14 L 11 23 L 32 15 Q ${(width * 0.48).toFixed(0)} 7 ${(width - 4).toFixed(0)} 4`;

  return (
    <svg
      width={width}
      height={28}
      viewBox={`0 0 ${width} 28`}
      style={{ overflow: "visible", display: "block", ...style }}
    >
      <DrawPath
        d={d}
        progress={p}
        stroke={color}
        strokeWidth={2.5}
        spark={spark}
        sparkColor="#fff5cf"
      />
    </svg>
  );
};

/**
 * Interlocked Editorial Roman Display Wordmark (inspired by `ADVENT`, `HOPE`, `PEACE`, `JOY`, `LOVE`, `CHRIST`).
 * Features tight negative tracking, subtle alternating baseline offsets (`dropped` / `tucked` glyphs),
 * and an optional vintage *"O come, O come, Emmanuel"* hymnal newsprint fill clipped inside the letters!
 */
export const AdventInterlockedWordmark: React.FC<{
  word: string;
  size?: number;
  fillMode?: "ivory" | "hymnal-knockout" | "gold-foil" | "crimson";
  delay?: number;
}> = ({ word, size = 148, fillMode = "ivory", delay = 8 }) => {
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();
  const chars = word.toUpperCase().split("");

  // Subtle editorial baseline choreography matching the Advent-Type pack (`PEACE` dropped E, `ADVENT` dropped V/E)
  const getBaselineShiftEm = (idx: number, total: number) => {
    if (total <= 2) return 0;
    if (idx === total - 1 && total >= 5) return 0.085;
    if (idx === Math.floor(total / 2)) return 0.055;
    if (idx === 1 && total >= 4) return -0.035;
    return 0;
  };

  const panX = 50 + Math.sin(TAU * t) * 18;
  const panY = 50 + Math.cos(TAU * t) * 16;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        justifyContent: "center",
        letterSpacing: "-0.055em",
        lineHeight: 0.94,
        userSelect: "none",
      }}
    >
      {chars.map((ch, idx) => {
        if (ch === " ") {
          return <span key={idx} style={{ width: size * 0.26 }} />;
        }
        const p = holdOnly ? 1 : easeOutExpo(clamp01((frame - (delay + idx * 3.5)) / 30));
        const shiftEm = getBaselineShiftEm(idx, chars.length);

        const glyphFillStyle: React.CSSProperties =
          fillMode === "hymnal-knockout"
            ? {
                backgroundColor: ADVENT_TYPE.CREAM,
                backgroundImage: `linear-gradient(180deg, rgba(246, 247, 226, 0.86), rgba(238, 234, 208, 0.88)), url("${staticFile("local/advent-type/hymnal-charcoal.jpg")}")`,
                backgroundBlendMode: "screen",
                backgroundSize: "100% 100%, 220% 220%",
                backgroundPosition: `0% 0%, ${panX}% ${panY}%`,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
                filter: "drop-shadow(0 10px 24px rgba(48, 8, 2, 0.34))",
              }
            : fillMode === "gold-foil"
              ? {
                  backgroundImage: `url("${staticFile("local/advent-type/foil-crinkled-gold.jpg")}")`,
                  backgroundSize: "200% 200%",
                  backgroundPosition: `${panX}% ${panY}%`,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                  filter: "brightness(1.08) contrast(1.12) drop-shadow(0 6px 18px rgba(0, 0, 0, 0.36))",
                }
              : fillMode === "crimson"
                ? {
                    color: ADVENT_TYPE.CRIMSON,
                  }
                : {
                    color: ADVENT_TYPE.CREAM,
                    textShadow: "0 8px 24px rgba(32, 6, 2, 0.28)",
                  };

        return (
          <span
            key={idx}
            style={{
              display: "inline-block",
              fontFamily: FONTS.CINEMA,
              fontWeight: 600,
              fontSize: size,
              transform: `translateY(${(shiftEm * size + (1 - p) * 34).toFixed(1)}px) scale(${(0.92 + 0.08 * p).toFixed(3)})`,
              opacity: clamp01(p * 1.35),
              ...glyphFillStyle,
            }}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
};

/**
 * Primary Advent-Type Sanctuary Stage Backdrop (<AdventTypeStage>).
 * Supports:
 *  - All 6 authentic extracted paper & hymnal grounds (`crimson`, `teal`, `charcoal`, `cream`, `hymnal-crimson`, `hymnal-charcoal`)
 *  - Optional 4-sided crinkled 24k gold-foil deckle border (`goldDeckleFrame = true`, matching `advent_type_5/7/8` at ANY aspect ratio!)
 *  - Optional hand-sketched mid-century 6-ray wing stars (`stars = true`, matching `advent_type_3/4`)
 *  - Subtle 12fps tactile paper breath so living holds never feel frozen
 */
export const AdventTypeStage: React.FC<{
  ground?: AdventPaperGround;
  goldDeckleFrame?: boolean;
  frameInset?: number;
  stars?: boolean;
  vignette?: number;
  seed?: number;
  children?: React.ReactNode;
}> = ({
  ground = "crimson",
  goldDeckleFrame = false,
  frameInset = 26,
  stars = true,
  vignette = 0.26,
  seed = 17,
  children,
}) => {
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const clipId = `at-deckle-${uid}`;
  const shadowId = `at-shadow-${uid}`;
  const spec = PAPER_ASSET_MAP[ground];

  // Subtle living cinema drift on paper grain & gold leaf shimmer
  const paperScale = 1.03 + 0.014 * (0.5 - 0.5 * Math.cos(TAU * t));
  const foilShiftX = Math.sin(TAU * t) * 14;

  const deckleD = useMemo(
    () => (goldDeckleFrame ? buildFourSidedDecklePath(width, height, frameInset, seed, 5.2) : ""),
    [goldDeckleFrame, width, height, frameInset, seed]
  );

  return (
    <AbsoluteFill style={{ background: spec.fallbackHex, overflow: "hidden" }}>
      {goldDeckleFrame ? (
        <>
          {/* Outer Crinkled 24k Gold-Leaf Sheet */}
          <Img
            src={staticFile("local/advent-type/foil-crinkled-gold.jpg")}
            style={{
              position: "absolute",
              inset: -20,
              width: width + 40,
              height: height + 40,
              objectFit: "cover",
              transform: `translateX(${foilShiftX.toFixed(1)}px) scale(1.03)`,
              filter: "brightness(1.04) contrast(1.08)",
            }}
          />

          {/* 4-Sided Organic Torn Deckle Paper Sheet Floating on Top of Gold Foil */}
          <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
            <defs>
              <clipPath id={clipId}>
                <path d={deckleD} />
              </clipPath>
              <filter id={shadowId} x="-5%" y="-5%" width="110%" height="110%">
                <feDropShadow dx="0" dy="4" stdDeviation="7" floodColor="#1c1104" floodOpacity="0.46" />
              </filter>
            </defs>
            <path d={deckleD} fill={spec.fallbackHex} filter={`url(#${shadowId})`} />
            <g clipPath={`url(#${clipId})`}>
              <image
                href={staticFile(spec.file)}
                x={-20}
                y={-20}
                width={width + 40}
                height={height + 40}
                preserveAspectRatio="xMidYMid slice"
              />
            </g>
          </svg>
        </>
      ) : (
        <Img
          src={staticFile(spec.file)}
          style={{
            position: "absolute",
            inset: 0,
            width,
            height,
            objectFit: "cover",
            transform: `scale(${paperScale.toFixed(4)})`,
          }}
        />
      )}

      {/* Subtle Paper Edge Vignette for Pulpit Depth */}
      {vignette > 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: spec.dark
              ? `radial-gradient(ellipse 76% 86% at 50% 50%, transparent 54%, rgba(12, 6, 4, ${vignette}) 100%)`
              : `radial-gradient(ellipse 76% 86% at 50% 50%, transparent 58%, rgba(112, 86, 42, ${vignette * 0.55}) 100%)`,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Hand-Sketched Mid-Century Gold Wing Stars */}
      {stars && (
        <AdventHandSketchedStars
          color={spec.dark ? ADVENT_TYPE.GOLD_BRIGHT : ADVENT_TYPE.CRIMSON}
          opacity={spec.dark ? 0.88 : 0.65}
          seed={seed}
        />
      )}

      {children}
    </AbsoluteFill>
  );
};
