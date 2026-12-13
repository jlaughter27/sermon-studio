import React from "react";
import { TAU, pr } from "./constants";

/**
 * Sermon Studio V5.1 — Zero-Blur Seamless Periodic Motion Primitives.
 *
 * Every primitive in this file is strictly periodic on `t ∈ [0, 1)` using integer
 * harmonics (`sin/cos(k * TAU * t)`) and integer spatial wraps so `frame 0 === frame N`
 * pixel-for-pixel for infinite ProPresenter looping.
 *
 * Performance Rule (V5.1): NEVER apply `feGaussianBlur` or CSS `filter: blur()` to
 * full-frame animated layers (8×–10× render slowdown). Every glow, bokeh orb, and
 * volumetric beam here uses pure multi-stop SVG radial/linear gradients.
 */

export interface TwinklePoint {
  x: number;
  y: number;
  size: number;
  freq: number;
  offset: number;
  color?: string;
}

/** Silky volumetric stage-light cone built purely from an elliptical radial gradient (zero blur cost). */
export const SoftLightCone: React.FC<{
  id: string;
  originX: number;
  originY: number;
  angleDeg: number;
  length: number;
  spreadWidth: number;
  color: string;
  opacity: number;
}> = ({ id, originX, originY, angleDeg, length, spreadWidth, color, opacity }) => (
  <g transform={`translate(${originX} ${originY}) rotate(${angleDeg})`} opacity={opacity}>
    <defs>
      <radialGradient id={`${id}_rad`} cx="50%" cy="22%" r="72%" fx="50%" fy="10%">
        <stop offset="0%" stopColor={color} stopOpacity="0.95" />
        <stop offset="32%" stopColor={color} stopOpacity="0.45" />
        <stop offset="68%" stopColor={color} stopOpacity="0.12" />
        <stop offset="100%" stopColor={color} stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx={0} cy={length * 0.46} rx={spreadWidth * 0.46} ry={length * 0.54} fill={`url(#${id}_rad)`} />
  </g>
);

/** Dual-depth parallax falling snow, embers, or golden stardust (100% seamless loop). */
export const PeriodicParticles: React.FC<{
  t: number;
  width: number;
  height: number;
  seed: number;
  count?: number;
  direction?: "down" | "up";
  primaryColor?: string;
  secondaryColor?: string;
  includeStars?: boolean;
  centerQuiet?: number;
  darkBg?: boolean;
}> = ({
  t,
  width,
  height,
  seed,
  count = 80,
  direction = "down",
  primaryColor = "#fff6dc",
  secondaryColor = "#e5b854",
  includeStars = true,
  centerQuiet = 0.45,
  darkBg = true,
}) => {
  const phase = t * TAU;
  const g1 = `pp_orb1_${seed}`;
  const g2 = `pp_orb2_${seed}`;

  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <defs>
        <radialGradient id={g1}>
          <stop offset="0%" stopColor={primaryColor} stopOpacity="0.95" />
          <stop offset="50%" stopColor={primaryColor} stopOpacity="0.4" />
          <stop offset="100%" stopColor={primaryColor} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g2}>
          <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.9" />
          <stop offset="50%" stopColor={secondaryColor} stopOpacity="0.34" />
          <stop offset="100%" stopColor={secondaryColor} stopOpacity="0" />
        </radialGradient>
      </defs>
      {Array.from({ length: count }).map((_, i) => {
        const s = seed * 197 + i * 29;
        const x0 = pr(s + 1) * width;
        const y0 = pr(s + 2) * height;
        const isFore = i % 5 === 0;
        const cycles = isFore ? 3 + (i % 2) : 1 + (i % 2);
        const rawY = direction === "down" ? y0 + cycles * height * t : y0 - cycles * height * t;
        const y = ((rawY % height) + height) % height;
        const swayAmp = (isFore ? 28 : 14) + pr(s + 3) * (isFore ? 24 : 16);
        const x = ((x0 + Math.sin(phase * (isFore ? 3 : 2) + pr(s + 4) * TAU) * swayAmp) % width + width) % width;

        const inCenter = x > width * 0.24 && x < width * 0.76 && y > height * 0.2 && y < height * 0.8;
        const dim = inCenter ? centerQuiet : 1;

        const tw = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(phase * (3 + (i % 5)) + pr(s + 5) * TAU), 2);
        const scaleRef = Math.min(width, height) / 720;
        const r = (isFore ? 5.5 + pr(s + 6) * 7 : 2.1 + pr(s + 6) * 3.2) * Math.max(0.75, scaleRef);

        if (includeStars && i % 6 === 0) {
          const sz = r * 2.1;
          const rot = (t * 360 * (i % 2 === 0 ? 2 : -2) + pr(s + 7) * 360) % 360;
          return (
            <g
              key={i}
              transform={`translate(${x} ${y}) rotate(${rot})`}
              opacity={tw * (darkBg ? 0.88 : 0.72) * dim}
            >
              <path
                d={`M 0 ${-sz} L ${sz * 0.2} ${-sz * 0.2} L ${sz} 0 L ${sz * 0.2} ${sz * 0.2} L 0 ${sz} L ${-sz * 0.2} ${sz * 0.2} L ${-sz} 0 L ${-sz * 0.2} ${-sz * 0.2} Z`}
                fill={i % 12 === 0 ? secondaryColor : primaryColor}
              />
            </g>
          );
        }

        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={r}
            fill={i % 2 === 0 ? `url(#${g1})` : `url(#${g2})`}
            opacity={tw * (darkBg ? 0.78 : 0.64) * dim}
          />
        );
      })}
    </svg>
  );
};

/** Soft floating radial-gradient bokeh orbs favoring screen margins so center stays lyric-safe. */
export const PeriodicBokeh: React.FC<{
  t: number;
  width: number;
  height: number;
  seed: number;
  colors: string[];
  count?: number;
  edgesOnly?: boolean;
}> = ({ t, width, height, seed, colors, count = 22, edgesOnly = true }) => {
  const phase = t * TAU;
  return (
    <svg
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "screen" }}
    >
      <defs>
        {colors.map((c, ci) => (
          <radialGradient key={ci} id={`pb_${seed}_${ci}`}>
            <stop offset="0%" stopColor={c} stopOpacity="0.72" />
            <stop offset="50%" stopColor={c} stopOpacity="0.26" />
            <stop offset="100%" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      {Array.from({ length: count }).map((_, i) => {
        const s = seed * 313 + i * 41;
        let x0 = pr(s + 1) * width;
        if (edgesOnly) {
          const band = i % 3;
          x0 =
            band === 0
              ? pr(s + 1) * width * 0.26
              : band === 1
                ? width * 0.74 + pr(s + 1) * width * 0.26
                : pr(s + 1) * width;
        }
        const y0 = pr(s + 2) * height;
        const cycles = i % 3 === 0 ? 2 : 1;
        const y = (((y0 - cycles * height * t) % height) + height) % height;
        const x = x0 + Math.sin(phase * (2 + (i % 2)) + pr(s + 3) * TAU) * 28;
        const r = (22 + pr(s + 4) * 44) * Math.max(0.7, Math.min(width, height) / 720);
        const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(phase * (2 + (i % 4)) + pr(s + 5) * TAU), 2);
        const inCore = x > width * 0.28 && x < width * 0.72 && y > height * 0.22 && y < height * 0.78;
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={r}
            fill={`url(#pb_${seed}_${i % colors.length})`}
            opacity={pulse * (inCore ? 0.18 : 0.6)}
          />
        );
      })}
    </svg>
  );
};

/** Diagonal golden candlelight sheen gliding smoothly across the canvas (zero seam). */
export const PeriodicSheen: React.FC<{
  t: number;
  width: number;
  height: number;
  intensity?: number;
  sweeps?: number;
}> = ({ t, width, height, intensity = 0.13, sweeps = 2 }) => (
  <svg
    width={width}
    height={height}
    style={{ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "screen" }}
  >
    <defs>
      <linearGradient id="periodicSheenGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#fff3cc" stopOpacity="0" />
        <stop offset="50%" stopColor="#fff3cc" stopOpacity="1" />
        <stop offset="100%" stopColor="#fff3cc" stopOpacity="0" />
      </linearGradient>
    </defs>
    {Array.from({ length: sweeps }).map((_, idx) => {
      const cycle = (t * sweeps + idx / sweeps) % 1;
      const x = -width * 0.28 + cycle * (width * 1.56);
      const env = Math.sin(cycle * Math.PI);
      return (
        <g key={idx} transform={`translate(${x} 0) skewX(-22)`} opacity={env * intensity}>
          <rect x={0} y={-40} width={width * 0.22} height={height + 80} fill="url(#periodicSheenGrad)" />
        </g>
      );
    })}
  </svg>
);

/** Anchored rotating 4-point starburst flares for crowns, bells, or painted highlights. */
export const PeriodicTwinkles: React.FC<{
  t: number;
  width: number;
  height: number;
  points: TwinklePoint[];
}> = ({ t, width, height, points }) => {
  const phase = t * TAU;
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <defs>
        <radialGradient id="periodicTwinkleHalo">
          <stop offset="0%" stopColor="#fffbe0" stopOpacity="0.95" />
          <stop offset="48%" stopColor="#f5c657" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#f5c657" stopOpacity="0" />
        </radialGradient>
      </defs>
      {points.map((pt, idx) => {
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(phase * pt.freq + pt.offset), 2.3);
        const s = pt.size * (0.5 + 0.8 * pulse);
        const rot = Math.sin(phase * 2 + pt.offset) * 18;
        return (
          <g key={idx} transform={`translate(${pt.x} ${pt.y}) rotate(${rot})`} opacity={0.24 + 0.74 * pulse}>
            <circle cx={0} cy={0} r={s * 1.5} fill="url(#periodicTwinkleHalo)" />
            <path
              d={`M 0 ${-s} L ${s * 0.18} ${-s * 0.18} L ${s} 0 L ${s * 0.18} ${s * 0.18} L 0 ${s} L ${-s * 0.18} ${s * 0.18} L ${-s} 0 L ${-s * 0.18} ${-s * 0.18} Z`}
              fill={pt.color ?? "#fff8d6"}
            />
          </g>
        );
      })}
    </svg>
  );
};

/** Pure-gradient curling steam wisps for coffee/hospitality visuals (zero blur filter!). */
export const PeriodicSteam: React.FC<{
  t: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}> = ({ t, width, height, cx, cy }) => (
  <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
    <defs>
      <radialGradient id="steamPuffGrad">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
        <stop offset="55%" stopColor="#ffffff" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
      </radialGradient>
    </defs>
    {[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const p = (t * 8 + i / 7) % 1;
      const fade = Math.sin(p * Math.PI) * (1 - p * 0.2);
      const rise = p * 96;
      const sway = Math.sin(p * TAU * 1.7 + i * 1.6) * (7 + p * 11);
      const x = cx + (i - 3) * 4.2 + sway;
      const y = cy - rise;
      return (
        <ellipse
          key={i}
          cx={x}
          cy={y}
          rx={8 + p * 16}
          ry={14 + p * 18}
          fill="url(#steamPuffGrad)"
          opacity={fade * 0.78}
        />
      );
    })}
  </svg>
);

/** Celebratory tumbling watercolor confetti for Kids, Youth & Milestone loops. */
export const PeriodicConfetti: React.FC<{
  t: number;
  width: number;
  height: number;
  seed?: number;
  count?: number;
  colors?: string[];
}> = ({
  t,
  width,
  height,
  seed = 505,
  count = 48,
  colors = ["#d14646", "#3d8553", "#e8b43c", "#3f76b5", "#d97536"],
}) => {
  const phase = t * TAU;
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {Array.from({ length: count }).map((_, i) => {
        const s = seed + i * 29;
        const lane = i % 5;
        const x0 =
          lane <= 1
            ? pr(s + 1) * width * 0.28
            : lane <= 3
              ? width * 0.72 + pr(s + 1) * width * 0.28
              : width * 0.28 + pr(s + 1) * width * 0.44;
        const y0 = pr(s + 2) * height;
        const cycles = i % 3 === 0 ? 3 : 2;
        const y = (y0 + cycles * height * t) % height;
        const x = x0 + Math.sin(phase * 4 + pr(s + 3) * TAU) * 22;
        const rot = (t * 360 * (i % 2 === 0 ? 3 : -3) + pr(s + 4) * 360) % 360;
        const flip = 0.35 + 0.65 * Math.abs(Math.cos(phase * 6 + pr(s + 7) * TAU));
        const w = 8 + pr(s + 5) * 5;
        const h = (4.5 + pr(s + 6) * 3) * flip;
        const inTextBox = x > width * 0.32 && x < width * 0.68 && y > height * 0.18 && y < height * 0.62;
        return (
          <rect
            key={i}
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={1.8}
            fill={colors[i % colors.length]}
            opacity={inTextBox ? 0.16 : 0.76}
            transform={`translate(${x} ${y}) rotate(${rot})`}
          />
        );
      })}
    </svg>
  );
};
