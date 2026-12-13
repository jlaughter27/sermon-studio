import React from "react";
import { AbsoluteFill, Img, spring, staticFile, useVideoConfig } from "remotion";
import { staticFileMayExist } from "../../core/staticFiles";
import { loadFont as loadDisplay } from "@remotion/google-fonts/Gloock";
import { loadFont as loadBody } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadScript } from "@remotion/google-fonts/MrsSaintDelafield";
import { useHoldMode } from "../../core/choreography";
import { TAU, clamp01, easeOutCubic, pr, useTimeline } from "../../core/constants";
import { useSafeBox } from "../../core/SafeBox";

/**
 * LOCKED SERIES VISUAL DNA FROM WEEK 1 (`x-commandments-remotion/out/advent-hope`):
 *  - Burnt-Orange Paper (`advent-title-3.jpg`): #d9461a
 *  - Warm Cream Paper   (`advent-alt-2.jpg`):   #fbf7e2
 *  - Deep Terracotta Ink on Cream:              #7a2a10 / #6e2610
 *  - Metallic Gold Script & 4-Point Sparkles:   #e7c77c
 *  - Locked Series Fonts: Gloock · Cormorant Garamond · Mrs Saint Delafield
 *  - Your Church Wall: 1900×700 @ 30fps · Safe Box x ∈ [437, 1463], y ∈ [70, 630]
 */
const { fontFamily: GLOOCK } = loadDisplay("normal", {
  weights: ["400"],
  subsets: ["latin"],
});
const { fontFamily: CORMORANT } = loadBody("normal", {
  weights: ["400", "500", "600"],
  subsets: ["latin"],
  ignoreTooManyRequestsWarning: true,
});
const { fontFamily: DELAFIELD } = loadScript("normal", {
  weights: ["400"],
  subsets: ["latin"],
});

export const ADVENT_HOPE = {
  ORANGE: "#d9461a",
  ORANGE_DEEP: "#b83812",
  CREAM: "#fbf7e2",
  CREAM_SOFT: "#f6d9b8",
  TERRACOTTA: "#7a2a10",
  TERRACOTTA_DEEP: "#5a1a06",
  GOLD: "#e7c77c",
  GOLD_BRIGHT: "#f6e2a8",
  GOLD_DEEP: "#b98d3e",
  GOLD_FILL: "linear-gradient(170deg, #f6e2a8 0%, #d8b062 45%, #f2d996 70%, #b98d3e 100%)",
  ORANGE_SCRIPT_FILL: "linear-gradient(170deg, #e0602e 0%, #b8401a 60%, #d9461a 100%)",
  FONTS: {
    DISPLAY: GLOOCK,
    BODY: CORMORANT,
    SCRIPT: DELAFIELD,
  },
} as const;

export type AdventHopeTone = "orange" | "cream";

const CAROL_LYRICS =
  "O come, O come, Emmanuel, and ransom captive Israel, that mourns in lonely exile here until the Son of God appear. Rejoice! Rejoice! Emmanuel shall come to thee, O Israel. O come, Thou Dayspring, come and cheer our spirits by Thine advent here; disperse the gloomy clouds of night, and death's dark shadows put to flight. Silent night, holy night, all is calm, all is bright round yon virgin mother and child. Holy infant so tender and mild, sleep in heavenly peace. O little town of Bethlehem, how still we see thee lie; above thy deep and dreamless sleep the silent stars go by. Yet in thy dark streets shineth the everlasting light; the hopes and fears of all the years are met in thee tonight. Joy to the world, the Lord is come; let earth receive her King. Let every heart prepare Him room, and heaven and nature sing. ";

/** Authentic 4-point diamond sparkle from Week 1 (`advent-hope`). */
export const HopeSparkle: React.FC<{
  x: number;
  y: number;
  r: number;
  o: number;
  rot?: number;
  color?: string;
}> = ({ x, y, r, o, rot = 0, color = ADVENT_HOPE.GOLD }) => (
  <path
    transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)})`}
    d={`M0,${-r} L${r * 0.09},${-r * 0.09} L${r},0 L${r * 0.09},${r * 0.09} L0,${r} L${-r * 0.09},${r * 0.09} L${-r},0 L${-r * 0.09},${-r * 0.09} Z M0,${-r * 0.55} L${r * 0.05},0 L0,${r * 0.55} L${-r * 0.05},0 Z`}
    fill={color}
    opacity={o}
  />
);

/** Radial burst of 4-point gold sparkles igniting at frame `at`. */
export const HopeBurst: React.FC<{
  x: number;
  y: number;
  at: number;
  n?: number;
  spread?: number;
  color?: string;
}> = ({ x, y, at, n = 14, spread = 240, color = ADVENT_HOPE.GOLD }) => {
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();
  if (holdOnly) return null;
  const k = (frame - at) / 34;
  if (k <= 0 || k >= 1) return null;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU + pr(i + 3) * 0.5;
        const d = spread * (0.4 + 0.6 * pr(i * 3 + 1)) * Math.sqrt(k);
        const r = (8 + pr(i * 5 + 2) * 16) * Math.sin(Math.PI * k);
        const cx = x + Math.cos(a) * d;
        const cy = y + Math.sin(a) * d;
        return (
          <HopeSparkle
            key={i}
            x={cx}
            y={cy}
            r={r}
            rot={k * 90}
            o={1 - k * 0.6}
            color={color}
          />
        );
      })}
    </g>
  );
};

/**
 * Locked Series Paper Stage (`AdventHopeBG`) matching `out/advent-hope` pixel-for-pixel:
 *  - Authentic `advent-title-3.jpg` (Burnt-Orange) or `advent-alt-2.jpg` (Warm Cream)
 *  - Faint drifting public-domain Christmas carol columns
 *  - Twinkling 4-point gold sparkles in the outer wings + delicate gold squiggles
 */
export const AdventHopeBG: React.FC<{
  tone?: AdventHopeTone;
  sparkles?: number;
  lyrics?: boolean;
  squiggles?: boolean;
  seed?: number;
  children?: React.ReactNode;
}> = ({
  tone = "orange",
  sparkles = 14,
  lyrics = true,
  squiggles = true,
  seed = 1,
  children,
}) => {
  const { width, height, durationInFrames } = useVideoConfig();
  const safe = useSafeBox();
  const { t } = useTimeline();
  const tc = t * Math.max(1, Math.round(durationInFrames / 300));

  const tex =
    tone === "orange"
      ? "local/advent-hope/advent-title-3.jpg"
      : "local/advent-hope/advent-alt-2.jpg";
  const lyricInk =
    tone === "orange" ? "rgba(120, 25, 5, 0.22)" : "rgba(200, 70, 30, 0.10)";

  const dx = Math.sin(TAU * tc) * 10;
  const dy = Math.cos(TAU * tc) * 6;
  const wingW = Math.max(120, safe.left - 34);

  return (
    <AbsoluteFill
      style={{
        background: tone === "orange" ? ADVENT_HOPE.ORANGE : ADVENT_HOPE.CREAM,
        overflow: "hidden",
      }}
    >
      {/* The paper photo is this church's own artwork; a shared copy shows the plain paper colour. */}
      {staticFileMayExist(tex) && <Img
        src={staticFile(tex)}
        style={{
          position: "absolute",
          left: -40 + dx,
          top: -Math.round(height * 0.62) + dy,
          width: width + 80,
          height: Math.round(height * 2.12),
          objectFit: "cover",
        }}
      />}

      {lyrics && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            gap: 34,
            padding: "0 20px",
            opacity: 0.9,
            pointerEvents: "none",
          }}
        >
          {Array.from({ length: 9 }, (_, i) => {
            const show = pr(i * 13 + seed) > 0.35;
            const w = 120 + pr(i * 5 + seed) * 120;
            const scroll = 260 + Math.sin(TAU * tc + pr(i + seed) * 6) * 60;
            return show ? (
              <div
                key={i}
                style={{ width: w, overflow: "hidden", position: "relative", flexShrink: 0 }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: -scroll,
                    font: `500 ${13 + pr(i * 3) * 5}px/1.35 ${ADVENT_HOPE.FONTS.BODY}`,
                    color: lyricInk,
                  }}
                >
                  {CAROL_LYRICS.repeat(4)}
                </div>
              </div>
            ) : (
              <div key={i} style={{ width: w, flexShrink: 0 }} />
            );
          })}
        </div>
      )}

      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {Array.from({ length: sparkles }, (_, i) => {
          const side =
            i % 2 === 0
              ? 24 + pr(i * 7 + seed) * wingW
              : width - 24 - pr(i * 7 + seed) * wingW;
          const y = 40 + pr(i * 7 + 1 + seed) * (height - 80);
          const tw =
            0.35 +
            0.65 *
              Math.pow(
                0.5 + 0.5 * Math.sin(TAU * (tc * (1 + (i % 3)) + pr(i * 9 + seed))),
                2
              );
          return (
            <HopeSparkle
              key={i}
              x={side}
              y={y}
              r={10 + pr(i * 7 + 2 + seed) * 24}
              o={tw}
              rot={pr(i + seed) * 20 - 10}
              color={tone === "orange" ? ADVENT_HOPE.GOLD : "#d89c46"}
            />
          );
        })}

        {squiggles &&
          Array.from({ length: 6 }, (_, i) => {
            const sx =
              i % 2 === 0
                ? 30 + pr(i * 31 + seed) * wingW
                : width - 80 - pr(i * 31 + seed) * wingW;
            const sy = 50 + pr(i * 31 + 1 + seed) * (height - 100);
            return (
              <path
                key={i}
                d={`M${sx.toFixed(1)},${sy.toFixed(1)} q14,-10 26,-2 t24,-4 q-10,10 -2,14`}
                stroke={tone === "orange" ? ADVENT_HOPE.GOLD : "#d69442"}
                strokeWidth={2.2}
                fill="none"
                opacity={0.52}
              />
            );
          })}
      </svg>

      {children}
    </AbsoluteFill>
  );
};

/** Locked Series Handwritten Script (`Mrs Saint Delafield`) in Metallic Gold or Burnt-Orange. */
export const HopeScript: React.FC<{
  children: React.ReactNode;
  size?: number;
  delay?: number;
  duration?: number;
  onCream?: boolean;
  style?: React.CSSProperties;
}> = ({ children, size = 76, delay = 10, duration = 30, onCream = false, style }) => {
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();
  const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - delay) / duration));

  return (
    <div
      style={{
        display: "inline-block",
        font: `400 ${Math.round(size * 1.32)}px/1.02 ${ADVENT_HOPE.FONTS.SCRIPT}`,
        backgroundImage: onCream ? ADVENT_HOPE.ORANGE_SCRIPT_FILL : ADVENT_HOPE.GOLD_FILL,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        padding: "0.08em 0.14em",
        margin: "-0.08em -0.14em",
        clipPath: `inset(-25% ${(100 - p * 100).toFixed(1)}% -25% -8%)`,
        filter: onCream
          ? "drop-shadow(0 2px 2px rgba(120, 35, 8, 0.16))"
          : "drop-shadow(0 2px 3px rgba(80, 20, 0, 0.28))",
        userSelect: "none",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Big staggered `Gloock` serif wordmark matching the Week-1 pack titles (`HOPE`, `THE END`). */
export const StaggerGloock: React.FC<{
  word: string;
  size?: number;
  color?: string;
  seed?: number;
  delay?: number;
  dropPhysics?: boolean;
  staggerAmt?: number;
}> = ({
  word,
  size = 156,
  color = ADVENT_HOPE.CREAM,
  seed = 1,
  delay = 0,
  dropPhysics = false,
  staggerAmt = 0.26,
}) => {
  const { frame, t } = useTimeline();
  const { fps, durationInFrames } = useVideoConfig();
  const tc = t * Math.max(1, Math.round(durationInFrames / 300));
  const holdOnly = useHoldMode();

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "flex-end",
        justifyContent: "center",
        lineHeight: 0.82,
        whiteSpace: "nowrap",
        userSelect: "none",
      }}
    >
      {word.split("").map((ch, i) => {
        const spVal = holdOnly
          ? 1
          : dropPhysics
            ? spring({
                frame: frame - (delay + i * 3),
                fps,
                config: { damping: 10, stiffness: 135, mass: 0.8 },
              })
            : easeOutCubic(clamp01((frame - delay - i * 3.5) / 22));

        const up = (pr(seed * 17 + i) - 0.5) * size * staggerAmt;
        const sc = 0.86 + pr(seed * 29 + i) * 0.28;
        const spin = dropPhysics ? (pr(seed * 41 + i) - 0.5) * 46 * (1 - spVal) : 0;
        const bob = Math.sin(TAU * tc * 2 + i * 0.65) * 2.2;
        const dropOffset = dropPhysics ? (1 - spVal) * -190 : (1 - spVal) * 28;

        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              font: `400 ${(size * sc).toFixed(1)}px/0.82 ${ADVENT_HOPE.FONTS.DISPLAY}`,
              color,
              letterSpacing: (-size * 0.025).toFixed(1) + "px",
              marginLeft: i > 0 && ch !== " " ? (-size * 0.036).toFixed(1) + "px" : 0,
              transform: `translateY(${(up + dropOffset + bob).toFixed(1)}px) rotate(${spin.toFixed(1)}deg) scale(${(0.72 + 0.28 * spVal).toFixed(3)})`,
              opacity: clamp01(spVal * 1.6),
            }}
          >
            {ch === " " ? "\u00a0\u00a0" : ch}
          </span>
        );
      })}
    </div>
  );
};

/** Living torn-edge point generator along line `a -> b` with gentle periodic fiber breath. */
export function buildLivingTornEdge(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  t: number,
  seed: number,
  n = 48,
  amp = 18
): [number, number][] {
  const nx = -(by - ay);
  const ny = bx - ax;
  const len = Math.hypot(nx, ny) || 1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n;
    const j =
      (pr(seed * 13 + i) - 0.5) * amp + Math.sin(TAU * (t * 2) + i * 0.85) * 2.8;
    return [
      ax + (bx - ax) * s + (nx / len) * j,
      ay + (by - ay) * s + (ny / len) * j,
    ];
  });
}

/**
 * Torn Rag-Paper Sheet (`cream` or `orange`) clipped to an arbitrary polygon,
 * with warm `#5a1400` drop shadow and crisp `#fbf7e2` exposed cotton-fiber torn lip!
 */
export const TornRagSheet: React.FC<{
  tone: AdventHopeTone;
  poly: [number, number][];
  tornEdges?: [number, number][][];
  shadowOpacity?: number;
}> = ({ tone, poly, tornEdges = [], shadowOpacity = 0.42 }) => {
  const { width, height } = useVideoConfig();
  const uid = React.useId().replace(/:/g, "");
  const clipId = `rag-${uid}`;
  const shId = `rag-sh-${uid}`;
  const tex =
    tone === "cream"
      ? "local/advent-hope/advent-alt-2.jpg"
      : "local/advent-hope/advent-title-3.jpg";
  const polyD = `M ${poly.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")} Z`;

  return (
    <svg
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={polyD} />
        </clipPath>
        <filter id={shId} x="-12%" y="-12%" width="124%" height="124%">
          <feDropShadow
            dx="0"
            dy="3"
            stdDeviation="10"
            floodColor="#5a1400"
            floodOpacity={shadowOpacity}
          />
        </filter>
      </defs>
      <path
        d={polyD}
        fill={tone === "cream" ? ADVENT_HOPE.CREAM : ADVENT_HOPE.ORANGE}
        filter={`url(#${shId})`}
      />
      <g clipPath={`url(#${clipId})`}>
{staticFileMayExist(tex) && (
        <image
          href={staticFile(tex)}
          x={-40}
          y={-Math.round(height * 0.62)}
          width={width + 80}
          height={Math.round(height * 2.12)}
          preserveAspectRatio="xMidYMid slice"
        />
        )}
      </g>
      {tornEdges.map((edge, ei) => (
        <path
          key={ei}
          d={`M ${edge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")}`}
          stroke={ADVENT_HOPE.CREAM}
          strokeWidth={4.5}
          fill="none"
          opacity={0.86}
        />
      ))}
    </svg>
  );
};
