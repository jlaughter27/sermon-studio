import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { FONTS } from "./fonts";
import { OpticalGlow, PaperPrintOverlay } from "./Materials";
import { ParticleWings } from "./WebGLStage";
import { TAU, WALL_H, WALL_W, useTimeline } from "./constants";

export type AdventTone = "orange" | "cream";

export const ADVENT_COLORS = {
  ORANGE: "#d9461a",
  CREAM: "#fbf7e2",
  INK_ON_CREAM: "#6f210a",
  TERRACOTTA_MUTED: "#b8401a",
  GOLD: "#f0d284",
  GOLD_ON_CREAM: "#c58b2a",
} as const;

const CAROL_LYRICS =
  "O come, O come, Emmanuel, and ransom captive Israel, that mourns in lonely exile here until the Son of God appear. Rejoice! Rejoice! Emmanuel shall come to thee, O Israel. O come, Thou Dayspring, come and cheer our spirits by Thine advent here; disperse the gloomy clouds of night, and death's dark shadows put to flight. Silent night, holy night, all is calm, all is bright. O little town of Bethlehem, how still we see thee lie; above thy deep and dreamless sleep the silent stars go by. Yet in thy dark streets shineth the everlasting light; the hopes and fears of all the years are met in thee tonight. ";

// Hand-curated, non-overlapping wing coordinates — guaranteed outside x ∈ [437, 1463]
const WING_SPARKLES: { x: number; y: number; r: number; freq: number; phase: number }[] = [
  { x: 112, y: 138, r: 22, freq: 1, phase: 0.2 },
  { x: 286, y: 248, r: 14, freq: 2, phase: 1.7 },
  { x: 178, y: 452, r: 26, freq: 1, phase: 3.1 },
  { x: 342, y: 562, r: 13, freq: 2, phase: 4.5 },
  { x: 76, y: 586, r: 16, freq: 1, phase: 2.3 },
  { x: 1564, y: 122, r: 15, freq: 2, phase: 0.9 },
  { x: 1748, y: 196, r: 27, freq: 1, phase: 2.6 },
  { x: 1618, y: 376, r: 14, freq: 2, phase: 4.1 },
  { x: 1804, y: 472, r: 21, freq: 1, phase: 1.1 },
  { x: 1546, y: 584, r: 16, freq: 2, phase: 5.0 },
];

const FourPointStar: React.FC<{
  x: number;
  y: number;
  r: number;
  fill: string;
  opacity: number;
}> = ({ x, y, r, fill, opacity }) => (
  <path
    transform={`translate(${x} ${y})`}
    d={`M0,${-r} Q${r * 0.08},${-r * 0.08} ${r},0 Q${r * 0.08},${r * 0.08} 0,${r} Q${-r * 0.08},${r * 0.08} ${-r},0 Q${-r * 0.08},${-r * 0.08} 0,${-r} Z`}
    fill={fill}
    opacity={opacity}
  />
);

export const AdventBackdrop: React.FC<{
  tone?: AdventTone;
  lyrics?: boolean;
  sparkles?: boolean;
  dust?: boolean;
  printPass?: boolean;
  children?: React.ReactNode;
}> = ({
  tone = "orange",
  lyrics = true,
  sparkles = true,
  dust = true,
  printPass = true,
  children,
}) => {
  const { t, width, height } = useTimeline();
  const isPortrait = height > width;
  const tex = tone === "orange" ? "media/advent-orange.jpg" : "media/advent-cream.jpg";
  const dx = Math.sin(TAU * t) * 8;
  const dy = Math.cos(TAU * t) * 5;
  const lyricInk =
    tone === "orange" ? "rgba(92, 18, 3, 0.24)" : "rgba(176, 62, 24, 0.11)";
  const sparkleFill =
    tone === "orange" ? ADVENT_COLORS.GOLD : ADVENT_COLORS.GOLD_ON_CREAM;

  return (
    <AbsoluteFill
      style={{
        background: tone === "orange" ? ADVENT_COLORS.ORANGE : ADVENT_COLORS.CREAM,
        overflow: "hidden",
      }}
    >
      {/* Real textured paper stock (adapts seamlessly to 1900x700, 1080p, and 1080x1920 9:16!) */}
      <Img
        src={staticFile(tex)}
        style={{
          position: "absolute",
          left: -40 + dx,
          top: -40 + dy,
          width: width + 80,
          height: height + 80,
          objectFit: "cover",
        }}
      />

      {/* Warm atmospheric stage wash */}
      <OpticalGlow
        x={width / 2}
        y={height * 0.44}
        radius={Math.max(width, height) * 0.34}
        color={tone === "orange" ? "255, 185, 110" : "255, 240, 200"}
        intensity={tone === "orange" ? 0.22 : 0.32}
      />

      {/* Carol lyric columns strictly masked to the outer 437px wings on wide canvases */}
      {lyrics && !isPortrait && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            WebkitMaskImage:
              "linear-gradient(90deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 17%, transparent 25%, transparent 75%, rgba(0,0,0,0.7) 83%, rgba(0,0,0,0.95) 100%)",
            maskImage:
              "linear-gradient(90deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 17%, transparent 25%, transparent 75%, rgba(0,0,0,0.7) 83%, rgba(0,0,0,0.95) 100%)",
            pointerEvents: "none",
          }}
        >
          {[
            { left: 26, w: 170, speed: 34, offset: 0 },
            { left: 222, w: 170, speed: -26, offset: 140 },
            { left: 1508, w: 170, speed: 28, offset: 90 },
            { left: 1704, w: 170, speed: -32, offset: 210 },
          ].map((col, idx) => (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: col.left,
                top: -40,
                width: col.w,
                height: WALL_H + 80,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  transform: `translateY(${-180 + Math.sin(TAU * t + idx * 1.4) * col.speed}px)`,
                  font: `500 14.5px/1.45 ${FONTS.EDITORIAL}`,
                  color: lyricInk,
                  textAlign: "justify",
                }}
              >
                {CAROL_LYRICS.repeat(4)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Drifting golden dust motes in the 437px wings */}
      {dust && (
        <ParticleWings
          count={96}
          color={tone === "orange" ? "255, 224, 152" : "196, 134, 42"}
          wingsOnly
          maxRadius={6.5}
          opacity={tone === "orange" ? 0.58 : 0.36}
          seed={tone === "orange" ? 12 : 24}
        />
      )}

      {/* Curated, non-overlapping wing sparkles (wide wall canvases) */}
      {sparkles && !isPortrait && (
        <svg
          width={WALL_W}
          height={WALL_H}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          {WING_SPARKLES.map((sp, i) => {
            const tw =
              0.38 +
              0.62 *
                Math.pow(0.5 + 0.5 * Math.sin(TAU * (t * sp.freq) + sp.phase), 2);
            return (
              <FourPointStar
                key={i}
                x={sp.x}
                y={sp.y}
                r={sp.r}
                fill={sparkleFill}
                opacity={tw * (tone === "orange" ? 0.85 : 0.58)}
              />
            );
          })}
        </svg>
      )}

      {/* Slide foreground content */}
      {children}

      {/* Physical letterpress texture integration pass above text */}
      {printPass && (
        <PaperPrintOverlay
          src={tex}
          opacity={tone === "orange" ? 0.13 : 0.08}
          vignette={tone === "orange" ? 0.32 : 0.12}
        />
      )}
    </AbsoluteFill>
  );
};
