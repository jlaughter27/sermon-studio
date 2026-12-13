import React from "react";
import { useCurrentFrame } from "remotion";
import { loadFont as loadTypewriter } from "@remotion/google-fonts/SpecialElite";
import { loadFont as loadPlayfair } from "@remotion/google-fonts/PlayfairDisplay";
import { TegakiRenderer, globalGradientPlugin, taperPlugin } from "tegaki/react";
import italianno from "tegaki/fonts/italianno";
import { useHoldMode } from "./choreography";
import { clamp01, easeInOutCubic, easeOutExpo } from "./constants";

const { fontFamily: TYPEWRITER_FONT } = loadTypewriter("normal", {
  weights: ["400"],
  subsets: ["latin"],
});

const { fontFamily: PLAYFAIR_FONT } = loadPlayfair("normal", {
  weights: ["700", "900"],
  subsets: ["latin"],
});

export const V51_FONTS = {
  TYPEWRITER: TYPEWRITER_FONT,
  PLAYFAIR: PLAYFAIR_FONT,
} as const;

/**
 * Auto-sizing live Tegaki Italianno calligraphy.
 * Automatically scales font size so unpredictable real-world names, award titles,
 * and headlines never clip or collide with frame borders, and includes safe
 * descender breathing room for `g`, `y`, `p`, `f` tails.
 */
export const AutoCalligraphy: React.FC<{
  text: string;
  maxWidth: number;
  maxSize: number;
  minSize?: number;
  delay: number;
  duration?: number;
  colors?: [string, string];
  seed?: number;
  style?: React.CSSProperties;
}> = ({
  text,
  maxWidth,
  maxSize,
  minSize = 52,
  delay,
  duration = 40,
  colors = ["#243625", "#354d35"],
  seed = 14,
  style,
}) => {
  const frame = useCurrentFrame();
  const holdOnly = useHoldMode();
  const estAtMax = Math.max(1, text.length) * maxSize * 0.44;
  const fontSize = Math.round(
    Math.max(minSize, Math.min(maxSize, maxSize * (maxWidth / Math.max(maxWidth, estAtMax))))
  );
  const progress = holdOnly ? 1 : easeInOutCubic(clamp01((frame - delay) / duration));
  const pct = `${(progress * 100).toFixed(2)}%` as `${number}%`;

  const plugins = React.useMemo(
    () => [
      taperPlugin({ startLength: 0.25, endLength: 0.3 }),
      globalGradientPlugin({ colors: [colors[0], colors[1], colors[0]], angle: 160 }),
    ],
    [colors]
  );

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        width: "100%",
        paddingBottom: Math.round(fontSize * 0.1),
        opacity: !holdOnly && frame < delay ? 0 : 1,
        ...style,
      }}
    >
      <TegakiRenderer
        font={italianno}
        time={pct}
        seed={seed}
        pressure={0.85}
        plugins={plugins}
        style={{
          fontSize,
          lineHeight: 1.04,
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </TegakiRenderer>
    </div>
  );
};

/**
 * Auto-sizing vintage typewriter text that cleanly handles long family names
 * and multi-person team rosters without overflowing container bounds.
 */
export const AutoTypewriter: React.FC<{
  text: string;
  maxWidth: number;
  maxSize: number;
  minSize?: number;
  color?: string;
  style?: React.CSSProperties;
}> = ({ text, maxWidth, maxSize, minSize = 22, color = "#243625", style }) => {
  const estAtMax = Math.max(1, text.length) * maxSize * 0.62;
  const fontSize = Math.round(
    Math.max(minSize, Math.min(maxSize, maxSize * (maxWidth / Math.max(maxWidth, estAtMax))))
  );
  return (
    <div
      style={{
        fontFamily: TYPEWRITER_FONT,
        fontSize,
        lineHeight: 1.32,
        color,
        maxWidth,
        textAlign: "center",
        ...style,
      }}
    >
      {text}
    </div>
  );
};

/**
 * Display numeral primitive that ALWAYS enforces `fontVariantNumeric: "lining-nums"`
 * so serif display fonts (like Playfair Display) never drop 3/4/5/7/9 below baseline
 * onto subtitles below.
 */
export const LiningNumeral: React.FC<{
  children: React.ReactNode;
  size?: number;
  color?: string;
  fontFamily?: string;
  style?: React.CSSProperties;
}> = ({ children, size = 96, color = "#c67134", fontFamily = PLAYFAIR_FONT, style }) => (
  <span
    style={{
      fontFamily,
      fontVariantNumeric: "lining-nums",
      fontWeight: 900,
      fontSize: size,
      lineHeight: 0.96,
      letterSpacing: "-0.02em",
      color,
      ...style,
    }}
  >
    {children}
  </span>
);

/**
 * Deterministic easeOutExpo animated stat counter for Vision Sunday & Impact Reports.
 */
export const CountUp: React.FC<{
  target: number;
  startFrame: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  comma?: boolean;
}> = ({ target, startFrame, duration = 44, prefix = "", suffix = "", comma = true }) => {
  const frame = useCurrentFrame();
  const p = easeOutExpo(clamp01((frame - startFrame) / duration));
  const val = Math.round(target * p);
  const formatted = comma ? val.toLocaleString("en-US") : String(val);
  return (
    <>
      {prefix}
      {formatted}
      {suffix}
    </>
  );
};
