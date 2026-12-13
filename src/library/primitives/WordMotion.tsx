import React from "react";
import { Easing, interpolate, interpolateColors } from "remotion";
import rough from "roughjs";
import { evolvePath } from "@remotion/paths";
import { clamp01, useTimeline } from "../../core/constants";
import { FOUNDRY_FONTS } from "../tokens/foundryFonts";

const QUINT_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const EXPO_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * 1. Soft Vertical-Mask Baseline Glide
 * Protects descenders with `paddingBottom: 0.14em` and glides cleanly out of mask.
 */
export const BaselineGlide: React.FC<{
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  style?: React.CSSProperties;
}> = ({ children, delay = 0, duration = 22, style }) => {
  const { frame } = useTimeline();
  const p = interpolate(frame, [delay, delay + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EXPO_OUT,
  });
  return (
    <div style={{ overflow: "hidden", paddingBottom: "0.14em", marginBottom: "-0.14em", ...style }}>
      <div style={{ transform: `translateY(${(1 - p) * 105}%)`, opacity: clamp01(p * 1.6) }}>
        {children}
      </div>
    </div>
  );
};

/**
 * 2. A24 Kerning-Compression Settle
 * Headline breathes inward horizontally (0.07em -> -0.015em) with zero vertical travel.
 */
export const KerningSettle: React.FC<{
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  fromEm?: number;
  toEm?: number;
  style?: React.CSSProperties;
}> = ({ children, delay = 4, duration = 28, fromEm = 0.07, toEm = -0.015, style }) => {
  const { frame } = useTimeline();
  const p = interpolate(frame, [delay, delay + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });
  const ls = fromEm + (toEm - fromEm) * p;
  return (
    <div
      style={{
        letterSpacing: `${ls.toFixed(4)}em`,
        paddingLeft: `${Math.max(0, ls).toFixed(4)}em`,
        opacity: clamp01(p * 1.4),
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/**
 * 3. Zero-Reflow Variable-Axis Emphasis Bloom
 * Uses true `'GRAD'` axis on Roboto Flex (zero width shift!) OR pre-stabilized
 * inline-block `wght` + luminance lift on editorial fonts so surrounding text never jitters.
 */
export const EmphasisBloom: React.FC<{
  children: string;
  delay?: number;
  duration?: number;
  useGradeAxis?: boolean;
  fromColor?: string;
  toColor?: string;
  style?: React.CSSProperties;
}> = ({
  children,
  delay = 28,
  duration = 18,
  useGradeAxis = false,
  fromColor = "#c8c2b6",
  toColor = "#f5d78c",
  style,
}) => {
  const { frame } = useTimeline();
  const p = interpolate(frame, [delay, delay + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });
  const color = interpolateColors(p, [0, 1], [fromColor, toColor]);

  if (useGradeAxis) {
    const grad = Math.round(p * 150);
    return (
      <span
        style={{
          fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
          fontVariationSettings: `"wght" 500, "GRAD" ${grad}`,
          color,
          ...style,
        }}
      >
        {children}
      </span>
    );
  }

  // Zero-reflow fallback for Fontshare / Fraunces / Zodiak:
  // subtle weight + scale lock inside inline-block so line wrapping never jumps.
  const wght = Math.round(450 + p * 230);
  return (
    <span
      style={{
        display: "inline-block",
        fontOpticalSizing: "none",
        fontVariationSettings: `"wght" ${wght}`,
        color,
        transform: `scale(${1 + p * 0.025})`,
        transformOrigin: "center bottom",
        ...style,
      }}
    >
      {children}
    </span>
  );
};

/**
 * 4. Luminance-Wave Reading Cadence
 * Keeps entire sentence visible at calm base opacity so eyes anchor immediately,
 * then sweeps a warm reading highlight word-by-word at natural pulpit cadence.
 */
export const LuminanceWave: React.FC<{
  text: string;
  delay?: number;
  framesPerWord?: number;
  baseOpacity?: number;
  baseColor?: string;
  highlightColor?: string;
  accentWord?: string;
  accentColor?: string;
  style?: React.CSSProperties;
}> = ({
  text,
  delay = 10,
  framesPerWord = 4,
  baseOpacity = 0.34,
  baseColor = "#f3efe6",
  highlightColor = "#faf7f0",
  accentWord,
  accentColor = "#f0cf80",
  style,
}) => {
  const { frame } = useTimeline();
  const stripPunct = (s: string) => s.normalize("NFC").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  const words = text.trim().split(/\s+/).filter(Boolean);
  const targetAccent = accentWord ? stripPunct(accentWord) : "";

  return (
    <div style={style}>
      {words.map((word, idx) => {
        const start = delay + idx * framesPerWord;
        const p = interpolate(frame, [start, start + 14], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: QUINT_OUT,
        });
        const isAccent = targetAccent.length > 0 && stripPunct(word) === targetAccent;
        const col = isAccent
          ? interpolateColors(p, [0, 1], [baseColor, accentColor])
          : interpolateColors(p, [0, 1], [baseColor, highlightColor]);

        return (
          <span
            key={idx}
            style={{
              opacity: baseOpacity + (1 - baseOpacity) * p,
              color: col,
            }}
          >
            {word}{" "}
          </span>
        );
      })}
    </div>
  );
};

/**
 * 5. Deterministic Seeded RoughJS + @remotion/paths Hand-Drawn Annotation
 * Generates organic chalk/ink underlines, ellipses, or brackets with a fixed
 * seed (never flickers frame-to-frame!) and draws them smoothly via `evolvePath`.
 */
export const RoughAnnotation: React.FC<{
  kind: "underline" | "circle" | "bracket-left" | "bracket-right";
  width: number;
  height: number;
  color?: string;
  strokeWidth?: number;
  seed?: number;
  delay?: number;
  duration?: number;
  style?: React.CSSProperties;
}> = ({
  kind,
  width,
  height,
  color = "#ecc978",
  strokeWidth = 2.6,
  seed = 42,
  delay = 28,
  duration = 26,
  style,
}) => {
  const { frame } = useTimeline();
  const progress = interpolate(frame, [delay, delay + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EXPO_OUT,
  });

  const paths = React.useMemo(() => {
    const gen = rough.generator();
    const opts = { seed, roughness: 1.35, bowing: 1.7, stroke: color, strokeWidth };
    let drawable;
    if (kind === "underline") {
      drawable = gen.line(4, height * 0.65, width - 4, height * 0.52, opts);
    } else if (kind === "circle") {
      drawable = gen.ellipse(width / 2, height / 2, width - 10, height - 10, opts);
    } else if (kind === "bracket-left") {
      drawable = gen.linearPath(
        [
          [width - 4, 4],
          [6, 4],
          [6, height - 4],
          [width - 4, height - 4],
        ],
        opts
      );
    } else {
      drawable = gen.linearPath(
        [
          [4, 4],
          [width - 6, 4],
          [width - 6, height - 4],
          [4, height - 4],
        ],
        opts
      );
    }
    return gen.toPaths(drawable).map((p) => p.d);
  }, [kind, width, height, color, strokeWidth, seed]);

  if (progress <= 0.001) return null;

  return (
    <svg width={width} height={height} style={{ overflow: "visible", pointerEvents: "none", ...style }}>
      {paths.map((d, i) => {
        const subP = clamp01(progress * paths.length - i);
        if (subP <= 0.001) return null;
        const ev = evolvePath(subP, d);
        return (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={ev.strokeDasharray}
            strokeDashoffset={ev.strokeDashoffset}
          />
        );
      })}
    </svg>
  );
};

/**
 * 6. Letterpress SVG Ink-Bleed Filter Definition
 * Softly rounds harsh digital vector edges so typography looks pressed into cotton rag stock.
 */
export const LetterpressFilterDef: React.FC<{ id?: string; radius?: number }> = ({
  id = "letterpress-ink",
  radius = 0.85,
}) => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <defs>
      <filter id={id}>
        <feGaussianBlur stdDeviation={radius} result="blur" />
        <feComponentTransfer in="blur">
          <feFuncA type="linear" slope={4.8} intercept={-2.1} />
        </feComponentTransfer>
      </filter>
    </defs>
  </svg>
);
