import React from "react";
import { continueRender, delayRender, Img, staticFile, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { evolvePath, getPointAtLength, getLength } from "@remotion/paths";
import { TegakiEngine } from "tegaki";
import { TegakiRenderer, globalGradientPlugin, taperPlugin } from "tegaki/react";
import italianno from "tegaki/fonts/italianno";
import parisienne from "tegaki/fonts/parisienne";
import { useHoldMode } from "./choreography";
import { staticFileMayExist } from "./staticFiles";
import {
  TAU,
  clamp01,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "./constants";

let materialsPreloaded = false;
function ensureMaterialAssets() {
  if (materialsPreloaded || typeof window === "undefined") return;
  materialsPreloaded = true;
  const handle = delayRender("Preloading Tegaki calligraphy fonts and metallic foil textures");
  const preloadImg = (rel: string) => {
    if (!staticFileMayExist(rel)) return Promise.resolve(undefined); // not in a shared copy of the studio
    const img = new Image();
    img.src = staticFile(rel);
    return img.decode().catch(() => undefined);
  };
  Promise.all([
    TegakiEngine.preload(italianno).catch(() => undefined),
    TegakiEngine.preload(parisienne).catch(() => undefined),
    preloadImg("textures/gold-foil.jpg"),
    preloadImg("textures/silver-foil.jpg"),
    preloadImg("textures/copper-foil.jpg"),
    preloadImg("media/advent-cream.jpg"),
  ]).finally(() => continueRender(handle));
}
ensureMaterialAssets();

const TAPER_PLUGIN = taperPlugin({ startLength: 0.22, endLength: 0.25 });

/**
 * Physical print-integration pass layered ABOVE typography so ink and foil
 * feel subtly letterpressed into the paper stock rather than floating digitally.
 */
export const PaperPrintOverlay: React.FC<{
  src?: string;
  opacity?: number;
  vignette?: number;
}> = ({ src = "media/advent-orange.jpg", opacity = 0.14, vignette = 0.34 }) => {
  return (
    <>
      <Img
        src={staticFile(src)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          mixBlendMode: "multiply",
          opacity,
          pointerEvents: "none",
        }}
      />
      {vignette > 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(ellipse 68% 82% at 50% 50%, transparent 45%, rgba(42, 12, 4, ${vignette}) 100%)`,
            pointerEvents: "none",
          }}
        />
      )}
    </>
  );
};

/**
 * Real hammered metallic foil clipped to typography (`gold`, `silver`, or `copper`),
 * with a slow animated diagonal specular shimmer sweeping across the metallic grain.
 */
export type FoilMetal = "gold" | "silver" | "copper";

export const MetallicFoilText: React.FC<{
  children: React.ReactNode;
  metal?: FoilMetal;
  onLight?: boolean;
  style?: React.CSSProperties;
  shimmer?: boolean;
}> = ({ children, metal = "gold", onLight = false, style, shimmer = true }) => {
  const { t } = useTimeline();
  const posX = shimmer ? 50 + Math.sin(TAU * t) * 28 : 50;
  const posY = shimmer ? 50 + Math.cos(TAU * t) * 16 : 50;
  const texMap = {
    gold: "textures/gold-foil.jpg",
    silver: "textures/silver-foil.jpg",
    copper: "textures/copper-foil.jpg",
  };
  return (
    <span
      style={{
        display: "inline",
        WebkitBoxDecorationBreak: "clone",
        boxDecorationBreak: "clone",
        backgroundImage: `url("${staticFile(texMap[metal])}")`,
        backgroundSize: "190% 190%",
        backgroundPosition: `${posX}% ${posY}%`,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        filter: onLight
          ? "brightness(0.76) contrast(1.26) saturate(1.18) drop-shadow(0 1px 2px rgba(42, 22, 6, 0.28))"
          : "brightness(1.22) contrast(1.06) drop-shadow(0 2px 4px rgba(24, 10, 2, 0.34))",
        ...style,
      }}
    >
      {children}
    </span>
  );
};

export const GoldFoilText: React.FC<{
  children: React.ReactNode;
  onLight?: boolean;
  style?: React.CSSProperties;
  shimmer?: boolean;
}> = (props) => <MetallicFoilText metal="gold" {...props} />;

/**
 * True stroke-skeleton calligraphy write-on powered by Tegaki (tegaki.ink).
 * Every letter draws stroke-by-stroke with natural pen taper — never a flat
 * rectangular clipPath wipe.
 */
export const CalligraphyWrite: React.FC<{
  text: string;
  size?: number;
  delay?: number;
  duration?: number;
  variant?: "gold" | "terracotta" | "cream" | "ink";
  fontStyle?: "italianno" | "parisienne";
  style?: React.CSSProperties;
}> = ({
  text,
  size = 86,
  delay = 14,
  duration = 54,
  variant = "gold",
  fontStyle = "italianno",
  style,
}) => {
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();
  const raw = holdOnly ? 1 : clamp01((frame - delay) / duration);
  const progress = holdOnly ? 1 : easeOutCubic(raw);
  const pct = `${(progress * 100).toFixed(2)}%` as `${number}%`;

  const paletteMap: Record<typeof variant, [string, string, string]> = {
    gold: ["#fae8b2", "#dfb156", "#f7e09a"],
    terracotta: ["#c93b14", "#8e2408", "#d44a20"],
    cream: ["#fffdf5", "#f6ebd0", "#fffdf5"],
    ink: ["#2a231c", "#473b2f", "#221c16"],
  };
  const colors = paletteMap[variant];
  const angle = 145 + Math.sin(TAU * t) * 25;

  const roundedAngle = Math.round(angle);
  const plugins = React.useMemo(
    () => [TAPER_PLUGIN, globalGradientPlugin({ colors, angle: roundedAngle })],
    [colors[0], colors[1], colors[2], roundedAngle]
  );

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size,
        lineHeight: 1.08,
        opacity: !holdOnly && frame < delay ? 0 : 1,
        filter:
          variant === "gold"
            ? "drop-shadow(0 3px 6px rgba(72, 18, 2, 0.36))"
            : variant === "cream"
              ? "drop-shadow(0 2px 8px rgba(0,0,0,0.35))"
              : "none",
        ...style,
      }}
    >
      <TegakiRenderer
        font={fontStyle === "parisienne" ? parisienne : italianno}
        time={pct}
        seed={7}
        pressure={0.95}
        plugins={plugins}
        style={{ fontSize: size, lineHeight: 1.08, whiteSpace: "nowrap" }}
      >
        {text}
      </TegakiRenderer>
    </div>
  );
};

/**
 * Editorial masked baseline rise — each line glides smoothly up out of a clean
 * overflow clip rather than crudely fading in place.
 */
export const MaskedLine: React.FC<{
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  distance?: number;
  style?: React.CSSProperties;
}> = ({ children, delay = 0, duration = 28, distance = 58, style }) => {
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();
  const p = holdOnly ? 1 : easeOutExpo((frame - delay) / duration);
  return (
    <div
      style={{
        overflow: "hidden",
        paddingBottom: 6,
        marginBottom: -6,
        paddingLeft: 22,
        marginLeft: -22,
        paddingRight: 22,
        marginRight: -22,
        ...style,
      }}
    >
      <div
        style={{
          transform: `translateY(${(1 - p) * distance}px)`,
          opacity: clamp01(p * 1.4),
        }}
      >
        {children}
      </div>
    </div>
  );
};

/**
 * True optical multi-stop radial glow — never a hard-edged translucent SVG circle.
 */
export const OpticalGlow: React.FC<{
  x: number;
  y: number;
  radius: number;
  color?: string;
  intensity?: number;
  screen?: boolean;
}> = ({
  x,
  y,
  radius,
  color = "255, 224, 150",
  intensity = 0.55,
  screen = true,
}) => (
  <div
    style={{
      position: "absolute",
      left: x - radius,
      top: y - radius,
      width: radius * 2,
      height: radius * 2,
      borderRadius: "50%",
      background: `radial-gradient(circle, rgba(${color}, ${intensity}) 0%, rgba(${color}, ${
        intensity * 0.48
      }) 26%, rgba(${color}, ${intensity * 0.14}) 58%, rgba(${color}, 0) 76%)`,
      mixBlendMode: screen ? "screen" : "normal",
      pointerEvents: "none",
    }}
  />
);

/**
 * Precision SVG path draw-on powered by @remotion/paths (evolvePath), with an
 * optional glowing spark travelling right at the pen tip.
 */
export const DrawPath: React.FC<{
  d: string;
  progress: number;
  stroke: string;
  strokeWidth?: number;
  opacity?: number;
  spark?: boolean;
  sparkColor?: string;
  strokeLinecap?: "round" | "butt" | "square";
}> = ({
  d,
  progress,
  stroke,
  strokeWidth = 2.5,
  opacity = 1,
  spark = false,
  sparkColor = "#fff6d6",
  strokeLinecap = "round",
}) => {
  const holdOnly = useHoldMode();
  const p = holdOnly ? 1 : clamp01(progress);
  if (p <= 0.001) return null;
  const evolved = evolvePath(p, d);
  const totalLen = getLength(d);
  const tip = !holdOnly && spark && p > 0.02 && p < 0.99 ? getPointAtLength(d, totalLen * p) : null;

  return (
    <g opacity={opacity}>
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap={strokeLinecap}
        strokeDasharray={evolved.strokeDasharray}
        strokeDashoffset={evolved.strokeDashoffset}
      />
      {tip && (
        <g transform={`translate(${tip.x} ${tip.y})`}>
          <circle r={12} fill={sparkColor} opacity={0.28} />
          <circle r={4.5} fill={sparkColor} opacity={0.95} />
        </g>
      )}
    </g>
  );
};

/**
 * Photographic multi-octave torn deckle-edge paper sheet.
 * Uses 220-segment @remotion/noise organic fiber geometry + double pulp edge
 * + layered warm directional drop shadow (no zigzag sawtooth polygons!).
 */
export const TornPaperSheet: React.FC<{
  id: string;
  seamX: number;
  texture?: string;
  seed?: number;
  motionBlurPx?: number;
}> = ({
  id,
  seamX,
  texture = "media/advent-cream.jpg",
  seed = 11,
  motionBlurPx = 0,
}) => {
  const { t } = useTimeline();
  const { width, height } = useVideoConfig();
  const reactId = React.useId().replace(/:/g, "");
  const clipId = `${id}-${reactId}-inner`;
  const shadowId = `${id}-${reactId}-shadow`;
  const segments = 220;

  // Precompute time-invariant cellulose noise once per seed + canvas height
  const staticProfile = React.useMemo(() => {
    return Array.from({ length: segments + 1 }, (_, i) => {
      const s = i / segments;
      const y = -12 + s * (height + 24);
      const fine = noise2D(`t2-${seed}`, s * 11.5, 0.7) * 7.5 + noise2D(`t3-${seed}`, s * 38.0, 1.9) * 2.6;
      const fiber = 4.5 + Math.abs(noise2D(`f-${seed}`, s * 22.0, 3.1)) * 5.5;
      return { s, y, fine, fiber };
    });
  }, [seed, height]);

  const { outerPoly, innerPoly, edgePath } = React.useMemo(() => {
    const outerPts: [number, number][] = [];
    const innerPts: [number, number][] = [];
    const cosT = Math.cos(TAU * t) * 0.04;
    for (const pt of staticProfile) {
      const n1 = noise2D(`t1-${seed}`, pt.s * 2.6, cosT) * 20;
      const x = seamX + n1 + pt.fine;
      outerPts.push([x - pt.fiber, pt.y]);
      innerPts.push([x, pt.y]);
    }
    const fmt = (pts: [number, number][]) =>
      pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L");
    return {
      outerPoly: `M${fmt(outerPts)} L${width + 40},${height + 20} L${width + 40},-20 Z`,
      innerPoly: `M${fmt(innerPts)} L${width + 40},${height + 20} L${width + 40},-20 Z`,
      edgePath: `M${fmt(innerPts)}`,
    };
  }, [seamX, seed, t, staticProfile, width, height]);

  return (
    <svg
      width={width}
      height={height}
      style={{
        position: "absolute",
        inset: 0,
      }}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={innerPoly} />
        </clipPath>
        <filter id={shadowId} x="-15%" y="-10%" width="130%" height="120%">
          <feDropShadow
            dx="-10"
            dy="2"
            stdDeviation="14"
            floodColor="#3f0e02"
            floodOpacity="0.48"
          />
        </filter>
      </defs>
      {/* Exposed raw white cotton pulp deckle lip */}
      <path d={outerPoly} fill="#f7f1e3" filter={`url(#${shadowId})`} />
      {/* Top textured paper sheet */}
      <g clipPath={`url(#${clipId})`}>
        <rect x={-20} y={-20} width={width + 60} height={height + 40} fill="#f6efe0" />
        <image
          href={staticFile(texture)}
          x={-40}
          y={-40}
          width={width + 80}
          height={height + 80}
          preserveAspectRatio="xMidYMid slice"
        />
      </g>
      {/* Subtle warm fiber edge highlight */}
      <path
        d={edgePath}
        fill="none"
        stroke="rgba(255,252,244,0.72)"
        strokeWidth={1.6}
      />
    </svg>
  );
};
