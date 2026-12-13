import React, { useMemo } from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { z } from "zod";
import { TAU, pr, useTimeline } from "../../core/constants";
import { SafeBox, useSafeBox } from "../../core/SafeBox";
import { ShaderStage } from "../../core/WebGLStage";
import {
  ADVENT_HOPE,
  HopeSparkle,
} from "./AdventHopeTheme";

const { BODY } = ADVENT_HOPE.FONTS;

export const WORSHIP_BG_FRAMES = 900; // 30.0s @ 30fps exact seamless periodic loops

export const WorshipBgSchema = z.object({
  showGuides: z.boolean().default(false),
});

const CAROL_TEXT =
  "O come, O come, Emmanuel, and ransom captive Israel, that mourns in lonely exile here until the Son of God appear. Rejoice! Rejoice! Emmanuel shall come to thee, O Israel. Hark! the herald angels sing, glory to the newborn King; peace on earth and mercy mild, God and sinners reconciled. Silent night, holy night, all is calm, all is bright. O little town of Bethlehem, how still we see thee lie; above thy deep and dreamless sleep the silent stars go by. Joy to the world, the Lord is come; let earth receive her King. ";

// ═════════════════════════════════════════════════════════════════════════════
// SEAMLESS PERIODIC WEBGL2 SHADERS (Exact Integer Harmonics: frame 0 === frame 900)
// ═════════════════════════════════════════════════════════════════════════════

/** AWB-02 & AWB-04: Active Drifting Warm Golden Light Waves in Outer Wings */
const WARM_SANCTUARY_DUST_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

void main() {
  vec2 uv = vUv;
  float ang = 6.2831853 * uLoopT;

  float wingDist = smoothstep(0.16, 0.46, abs(uv.x - 0.5));
  float waveA = 0.5 + 0.5 * sin(uv.y * 9.0 - ang * 2.0 + uv.x * 5.0);
  float waveB = 0.5 + 0.5 * cos(uv.x * 11.0 + ang * 2.0 - uv.y * 6.0);
  vec3 gold = vec3(0.99, 0.89, 0.60);

  float glow = wingDist * (0.09 + 0.16 * waveA * waveB) * (0.55 + 0.45 * uv.y);
  outColor = vec4(gold * glow, glow * 0.82);
}`;

/**
 * AWB-03: Continuously Rotating Star of Bethlehem Silk Rays!
 * Primary 14-spoke golden ray wheel rotates steadily (-2 * TAU over 30s -> exact seamless loop!),
 * paired with a gently counter-sweeping 22-spoke secondary shimmer fan.
 */
const BETHLEHEM_ROTATING_RAYS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  float ang = 6.2831853 * uLoopT;

  vec2 starPos = vec2(0.5, 0.905);
  vec2 d = (uv - starPos) * vec2(aspect, 1.0);
  float r = length(d);
  float theta = atan(d.y, d.x);

  // Continuous slow rotation (2 full spoke cycles over 30s = ~1.7 deg/sec smooth rotation!)
  // plus gentle counter-rotating secondary shimmer spokes
  float rayPrimary   = pow(0.5 + 0.5 * sin(theta * 14.0 - ang * 2.0), 2.6);
  float raySecondary = pow(0.5 + 0.5 * sin(theta * 22.0 + ang * 1.0), 3.4);
  float rays = (rayPrimary * 0.65 + raySecondary * 0.35) * exp(-r * 1.22);

  // Keep center lyric SafeBox calm while letting rays sweep vividly across wings & crown
  float centerCalm = smoothstep(0.12, 0.35, abs(uv.x - 0.5)) * 0.68 + 0.32;
  float core = exp(-r * 8.0) * (0.86 + 0.14 * sin(ang * 3.0));
  float horizFlare = exp(-abs(d.y) * 40.0) * exp(-abs(d.x) * 1.25) * (0.48 + 0.12 * sin(ang * 2.0));

  vec3 gold = vec3(1.0, 0.91, 0.64);
  vec3 col = gold * (rays * 0.44 * centerCalm + core * 0.68 + horizFlare);
  outColor = vec4(col, clamp(max(col.r, col.g), 0.0, 0.78));
}`;

/** AWB-05: Active Flickering Roasted-Terracotta Candlelight Wing Hearths */
const CANDLELIGHT_TERRACOTTA_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  float ang = 6.2831853 * uLoopT;

  vec2 leftHearth  = vec2(0.11 + 0.024 * sin(ang * 2.0), 0.17 + 0.028 * cos(ang * 2.0));
  vec2 rightHearth = vec2(0.89 - 0.024 * cos(ang * 2.0), 0.17 + 0.028 * sin(ang * 2.0));

  float dL = length((uv - leftHearth) * vec2(aspect * 0.65, 1.0));
  float dR = length((uv - rightHearth) * vec2(aspect * 0.65, 1.0));

  float flickL = 0.80 + 0.20 * (0.6 * sin(ang * 4.0 + 0.4) + 0.4 * cos(ang * 7.0));
  float flickR = 0.80 + 0.20 * (0.6 * cos(ang * 4.0 - 0.7) + 0.4 * sin(ang * 6.0));

  float glowL = exp(-dL * 2.25) * flickL;
  float glowR = exp(-dR * 2.25) * flickR;

  vec3 amber = vec3(0.97, 0.54, 0.18);
  vec3 gold  = vec3(1.0, 0.89, 0.56);

  vec3 col = amber * (glowL + glowR) * 0.52 + gold * (pow(glowL, 2.3) + pow(glowR, 2.3)) * 0.42;
  outColor = vec4(col, clamp(max(col.r, col.g), 0.0, 0.82));
}`;

/** Shared Breathing Burnt-Orange or Roasted-Terracotta Rag Paper Base (More Noticeable Drift!) */
const RagPaperBase: React.FC<{
  variant: "burnt-orange" | "deep-sienna" | "roasted-ember";
  t: number;
  centerCushion?: number;
}> = ({ variant, t, centerCushion = 0.22 }) => {
  const { width, height } = useVideoConfig();
  const dx = Math.sin(TAU * t) * 26;
  const dy = Math.cos(TAU * t * 2) * 20;
  const zoom = 1.02 + 0.02 * Math.sin(TAU * t);

  const baseHex =
    variant === "burnt-orange"
      ? ADVENT_HOPE.ORANGE
      : variant === "deep-sienna"
        ? "#a62e0c"
        : "#681a06";

  const imgFilter =
    variant === "burnt-orange"
      ? undefined
      : variant === "deep-sienna"
        ? "brightness(0.80) contrast(1.08) saturate(1.08)"
        : "brightness(0.54) contrast(1.14) saturate(1.12)";

  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: baseHex }} />
      <Img
        src={staticFile("local/advent-hope/advent-title-3.jpg")}
        style={{
          position: "absolute",
          left: -70 + dx,
          top: -Math.round(height * 0.64) + dy,
          width: width + 140,
          height: Math.round(height * 2.18),
          objectFit: "cover",
          transform: `scale(${zoom.toFixed(4)})`,
          filter: imgFilter,
        }}
      />
      {centerCushion > 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(ellipse 46% 58% at 50% 50%, rgba(92, 20, 4, ${centerCushion}) 0%, rgba(92, 20, 4, ${(centerCushion * 0.35).toFixed(3)}) 65%, transparent 100%)`,
            pointerEvents: "none",
          }}
        />
      )}
    </>
  );
};

/** Exact-Periodic Floating Wing Sparkles & Gold Squiggles (Noticeable Graceful Drift & Spin!) */
const PeriodicWingSparkles: React.FC<{
  count?: number;
  seed?: number;
  squiggles?: boolean;
  color?: string;
}> = ({ count = 20, seed = 1, squiggles = true, color = ADVENT_HOPE.GOLD }) => {
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { t } = useTimeline();
  const wingW = Math.max(120, safe.left - 30);

  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {Array.from({ length: count }, (_, i) => {
        const baseSide =
          i % 2 === 0
            ? 28 + pr(i * 7 + seed) * (wingW - 24)
            : width - 28 - pr(i * 7 + seed) * (wingW - 24);
        const baseY = 48 + pr(i * 11 + 1 + seed) * (height - 96);
        const driftX = Math.sin(TAU * t * 2 + pr(i * 13 + seed) * TAU) * 18;
        const driftY = Math.cos(TAU * t * (1 + (i % 2)) + pr(i * 17 + seed) * TAU) * 28;
        const freq = 2 + (i % 3);
        const tw =
          0.25 +
          0.75 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (t * freq + pr(i * 19 + seed))), 2);
        return (
          <HopeSparkle
            key={i}
            x={baseSide + driftX}
            y={baseY + driftY}
            r={10 + pr(i * 23 + 2 + seed) * 24}
            o={tw}
            rot={pr(i + seed) * 20 - 10 + Math.sin(TAU * t * 2 + i) * 16}
            color={color}
          />
        );
      })}

      {squiggles &&
        Array.from({ length: 8 }, (_, i) => {
          const sx =
            i % 2 === 0
              ? 36 + pr(i * 31 + seed) * (wingW - 44)
              : width - 86 - pr(i * 31 + seed) * (wingW - 44);
          const sy = 56 + pr(i * 37 + 1 + seed) * (height - 112);
          const dx = Math.cos(TAU * t * 2 + i) * 12;
          const dy = Math.sin(TAU * t * 2 + i * 1.1) * 20;
          return (
            <path
              key={`sq-${i}`}
              transform={`translate(${dx.toFixed(1)} ${dy.toFixed(1)})`}
              d={`M${sx.toFixed(1)},${sy.toFixed(1)} q14,-10 26,-2 t24,-4 q-10,10 -2,14`}
              stroke={color}
              strokeWidth={2.2}
              fill="none"
              opacity={0.48}
            />
          );
        })}
    </svg>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// OPTION 1: AWB-01-Carol-Scroll-Orange-Classic
// Noticeably gliding opposing carol columns (2x faster travel) + rising gold motes
// ═════════════════════════════════════════════════════════════════════════════

export const AWB01_CarolScrollOrangeClassic: React.FC<z.infer<typeof WorshipBgSchema>> = ({
  showGuides = false,
}) => {
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { t } = useTimeline();
  const wingW = Math.max(120, safe.left - 24);

  return (
    <AbsoluteFill style={{ background: ADVENT_HOPE.ORANGE, overflow: "hidden" }}>
      <RagPaperBase variant="burnt-orange" t={t} centerCushion={0.22} />

      {/* 11 Counter-Scrolling Carol Columns with 210px Up/Down Periodic Glide */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          gap: 28,
          padding: "0 24px",
          WebkitMaskImage:
            "linear-gradient(90deg, #000 0%, #000 22%, rgba(0,0,0,0.30) 36%, rgba(0,0,0,0.30) 64%, #000 78%, #000 100%)",
          maskImage:
            "linear-gradient(90deg, #000 0%, #000 22%, rgba(0,0,0,0.30) 36%, rgba(0,0,0,0.30) 64%, #000 78%, #000 100%)",
          pointerEvents: "none",
        }}
      >
        {Array.from({ length: 11 }, (_, i) => {
          const dir = i % 2 === 0 ? 1 : -1;
          const scroll = 360 + Math.sin(TAU * t * (i % 3 === 0 ? 2 : 1) * dir + pr(i * 11) * TAU) * 185;
          return (
            <div key={i} style={{ flex: 1, overflow: "hidden", position: "relative" }}>
              <div
                style={{
                  position: "absolute",
                  top: -scroll,
                  font: `500 ${15 + (i % 3) * 2}px/1.36 ${BODY}`,
                  color: "rgba(108, 22, 4, 0.30)",
                  textAlign: "justify",
                }}
              >
                {CAROL_TEXT.repeat(5)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Rising Golden Dust Motes in Outer Wings */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {Array.from({ length: 24 }, (_, i) => {
          const isLeft = i % 2 === 0;
          const x = isLeft
            ? 24 + pr(i * 13) * wingW + Math.sin(TAU * t * 2 + i) * 16
            : width - 24 - pr(i * 13) * wingW + Math.cos(TAU * t * 2 + i) * 16;
          const yNorm = (pr(i * 19) - t + 1) % 1;
          return (
            <circle
              key={i}
              cx={x}
              cy={yNorm * height}
              r={1.8 + pr(i * 23) * 2.4}
              fill={ADVENT_HOPE.GOLD_BRIGHT}
              opacity={Math.sin(Math.PI * yNorm) * 0.6}
            />
          );
        })}
      </svg>

      <PeriodicWingSparkles count={22} seed={501} squiggles />
      {showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// OPTION 2: AWB-02-Torn-Cream-Alcove-Wings
// UP-AND-DOWN TORN PAPER MOTION: Left & Right Torn Warm-Cream Rag Sheets
// physically glide UP and DOWN (`±82px` vertical travel in smooth counter-phase!)
// while their torn fiber teeth ripple and breathe horizontally!
// ═════════════════════════════════════════════════════════════════════════════

export const AWB02_TornCreamAlcoveWings: React.FC<z.infer<typeof WorshipBgSchema>> = ({
  showGuides = false,
}) => {
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const leftClipId = `awb2-L-${uid}`;
  const rightClipId = `awb2-R-${uid}`;
  const shId = `awb2-sh-${uid}`;

  // Prominent UP-AND-DOWN vertical glide (`±82px`) + horizontal breathing (`±26px`)
  const vertGlideL = Math.sin(TAU * t * 2) * 82;
  const vertGlideR = -Math.sin(TAU * t * 2) * 82;
  const horizBreath = Math.cos(TAU * t * 2) * 26;

  const baseLeftX = Math.max(220, safe.left - 108) + horizBreath;
  const baseRightX = width - Math.max(220, safe.left - 108) - horizBreath;

  // Build taller torn edges (`y ∈ [-140, height + 140]`) so when the entire paper sheet
  // translates UP and DOWN by ±82px, its jagged torn teeth visibly travel up & down!
  const buildTallEdge = (xTop: number, xBot: number, seed: number, phaseDir: number) => {
    const n = 64;
    const y0 = -150;
    const y1 = height + 150;
    return Array.from({ length: n + 1 }, (_, i) => {
      const s = i / n;
      const y = y0 + (y1 - y0) * s;
      const xBase = xTop + (xBot - xTop) * s;
      const jag =
        (pr(seed * 13 + i) - 0.5) * 24 +
        Math.sin(TAU * (t * 2 * phaseDir) + i * 0.75) * 6.5;
      return [xBase + jag, y] as [number, number];
    });
  };

  const leftEdge = buildTallEdge(baseLeftX, baseLeftX - 24, 502, 1);
  const rightEdge = buildTallEdge(baseRightX, baseRightX + 24, 503, -1);

  const leftPolyD = `M -40,-160 L ${leftEdge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")} L -40,${height + 160} Z`;
  const rightPolyD = `M ${width + 40},-160 L ${rightEdge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")} L ${width + 40},${height + 160} Z`;
  const leftLipD = `M ${leftEdge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")}`;
  const rightLipD = `M ${rightEdge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")}`;

  return (
    <AbsoluteFill style={{ background: ADVENT_HOPE.ORANGE, overflow: "hidden" }}>
      <RagPaperBase variant="burnt-orange" t={t} centerCushion={0.2} />
      <ShaderStage fragmentShader={WARM_SANCTUARY_DUST_SHADER} mixBlendMode="screen" />

      {/* Left & Right Torn Warm-Cream Rag Sheets Gliding Smoothly UP and DOWN */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <defs>
          <clipPath id={leftClipId}>
            <path d={leftPolyD} />
          </clipPath>
          <clipPath id={rightClipId}>
            <path d={rightPolyD} />
          </clipPath>
          <filter id={shId} x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="3" stdDeviation="11" floodColor="#5a1400" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* LEFT TORN CREAM SHEET — Gliding Up & Down (`vertGlideL`) */}
        <g transform={`translate(0 ${vertGlideL.toFixed(1)})`}>
          <path d={leftPolyD} fill={ADVENT_HOPE.CREAM} filter={`url(#${shId})`} />
          <g clipPath={`url(#${leftClipId})`}>
            <image
              href={staticFile("local/advent-hope/advent-alt-2.jpg")}
              x={-40}
              y={-Math.round(height * 0.72)}
              width={width + 80}
              height={Math.round(height * 2.44)}
              preserveAspectRatio="xMidYMid slice"
            />
          </g>
          <path d={leftLipD} stroke={ADVENT_HOPE.CREAM} strokeWidth={5} fill="none" opacity={0.9} />
        </g>

        {/* RIGHT TORN CREAM SHEET — Gliding Down & Up in Counter-Phase (`vertGlideR`) */}
        <g transform={`translate(0 ${vertGlideR.toFixed(1)})`}>
          <path d={rightPolyD} fill={ADVENT_HOPE.CREAM} filter={`url(#${shId})`} />
          <g clipPath={`url(#${rightClipId})`}>
            <image
              href={staticFile("local/advent-hope/advent-alt-2.jpg")}
              x={-40}
              y={-Math.round(height * 0.72)}
              width={width + 80}
              height={Math.round(height * 2.44)}
              preserveAspectRatio="xMidYMid slice"
            />
          </g>
          <path d={rightLipD} stroke={ADVENT_HOPE.CREAM} strokeWidth={5} fill="none" opacity={0.9} />
        </g>

        {/* Burnt-Orange & Gold Sparkles Riding the Moving Cream Wings */}
        {Array.from({ length: 18 }, (_, i) => {
          const onCreamWing = i % 3 !== 2;
          const isLeft = i % 2 === 0;
          const wingShiftY = isLeft ? vertGlideL * 0.65 : vertGlideR * 0.65;
          const x = onCreamWing
            ? isLeft
              ? 36 + pr(i * 13 + 1) * (baseLeftX - 80)
              : baseRightX + 38 + pr(i * 13 + 1) * (width - baseRightX - 78)
            : isLeft
              ? baseLeftX + 36 + pr(i * 17) * 58
              : baseRightX - 36 - pr(i * 17) * 58;
          const y = 78 + pr(i * 19 + 3) * (height - 156) + wingShiftY * 0.55;
          const tw = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (t * (2 + (i % 2)) + pr(i * 23))), 2);
          return (
            <HopeSparkle
              key={i}
              x={x}
              y={y}
              r={11 + pr(i * 29) * 20}
              o={tw}
              rot={Math.sin(TAU * t * 2 + i) * 15}
              color={onCreamWing ? ADVENT_HOPE.ORANGE : ADVENT_HOPE.GOLD_BRIGHT}
            />
          );
        })}
      </svg>

      {showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// OPTION 3: AWB-03-Golden-Bethlehem-Star-Rays
// ROTATING RAYS: Continuous WebGL2 silk-ray rotation + visible rotating SVG
// translucent gold filigree ray fan (`±16°` sweep) around the Bethlehem Star!
// ═════════════════════════════════════════════════════════════════════════════

export const AWB03_GoldenBethlehemStarRays: React.FC<z.infer<typeof WorshipBgSchema>> = ({
  showGuides = false,
}) => {
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { t } = useTimeline();

  const pulse = 1 + 0.08 * Math.sin(TAU * t * 3);
  const starX = width * 0.5;
  const starY = 66;
  // Smooth, clearly visible ±16° ray-fan rotation + counter-rotating inner star!
  const raySweepDeg = Math.sin(TAU * t) * 16;
  const innerStarRot = 45 - Math.sin(TAU * t * 2) * 18;

  const motes = useMemo(
    () =>
      Array.from({ length: 38 }, (_, i) => ({
        side: i % 2 === 0 ? -1 : 1,
        uWing: pr(i * 13 + 5),
        y0: pr(i * 17 + 9),
        r: 1.8 + pr(i * 23 + 3) * 2.8,
        ph: pr(i * 29 + 7) * TAU,
      })),
    []
  );

  const wingW = Math.max(120, safe.left - 24);

  return (
    <AbsoluteFill style={{ background: "#9e2b0b", overflow: "hidden" }}>
      <RagPaperBase variant="deep-sienna" t={t} centerCushion={0.28} />

      <ShaderStage fragmentShader={BETHLEHEM_ROTATING_RAYS_SHADER} mixBlendMode="screen" />

      {/* Rotating Translucent Gold Filigree Light Beams Sweeping Gently Across Sky & Wings */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          WebkitMaskImage:
            "radial-gradient(ellipse 36% 46% at 50% 54%, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.65) 58%, #000 100%)",
          maskImage:
            "radial-gradient(ellipse 36% 46% at 50% 54%, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.65) 58%, #000 100%)",
          pointerEvents: "none",
        }}
      >
        <svg width={width} height={height}>
          <g transform={`translate(${starX} ${starY}) rotate(${raySweepDeg.toFixed(2)})`}>
            {Array.from({ length: 18 }, (_, i) => {
              const deg = (i * 360) / 18;
              return (
                <polygon
                  key={i}
                  points="-9,0 0,1050 9,0"
                  fill={ADVENT_HOPE.GOLD_BRIGHT}
                  opacity={i % 2 === 0 ? 0.16 : 0.08}
                  transform={`rotate(${deg})`}
                />
              );
            })}
          </g>
        </svg>
      </div>

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Engraved Double-Line Metallic-Gold Bethlehem Star */}
        <g transform={`translate(${starX} ${starY}) scale(${pulse.toFixed(4)})`}>
          <circle r={46} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={1.3} opacity={0.5} />
          <HopeSparkle x={0} y={0} r={46} rot={raySweepDeg * 0.35} o={0.96} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeSparkle x={0} y={0} r={25} rot={innerStarRot} o={0.68} color={ADVENT_HOPE.CREAM} />
        </g>

        {/* Rising Gold Stardust (2 full vertical rises per 30s loop!) */}
        {motes.map((m, i) => {
          const x =
            m.side < 0
              ? 24 + m.uWing * wingW + Math.sin(TAU * t * 2 + m.ph) * 22
              : width - 24 - m.uWing * wingW + Math.cos(TAU * t * 2 + m.ph) * 22;
          const yNorm = (m.y0 - t * 2 + 2) % 1;
          const y = yNorm * height;
          const edgeFade = Math.sin(Math.PI * yNorm);
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={m.r}
              fill={ADVENT_HOPE.GOLD_BRIGHT}
              opacity={edgeFade * 0.76}
            />
          );
        })}
      </svg>

      <PeriodicWingSparkles count={16} seed={503} squiggles={false} color={ADVENT_HOPE.GOLD_BRIGHT} />
      {showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// OPTION 4: AWB-04-Woven-Gold-Garland-Ribbons
// Lush 3-Strand Silk Wave Motion (`±78px` sway) + Travelling Gold Star-Pearls
// ═════════════════════════════════════════════════════════════════════════════

export const AWB04_WovenGoldGarlandRibbons: React.FC<z.infer<typeof WorshipBgSchema>> = ({
  showGuides = false,
}) => {
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();

  const w1 = Math.sin(TAU * t * 2) * 76;
  const w2 = Math.cos(TAU * t * 2) * 68;
  const w3 = Math.sin(TAU * t * 3) * 42;

  const leftRibA = `M 85 -30 C ${245 + w1} 175, ${45 - w2} 445, ${225 + w2} ${height + 30}`;
  const leftRibB = `M 255 -30 C ${65 - w2} 220, ${315 + w1} 470, ${115 - w1} ${height + 30}`;
  const leftRibC = `M 170 -30 C ${310 - w3} 195, ${95 + w3} 455, ${275 - w2} ${height + 30}`;

  const rightRibA = `M ${width - 85} -30 C ${width - 245 - w1} 175, ${width - 45 + w2} 445, ${width - 225 - w2} ${height + 30}`;
  const rightRibB = `M ${width - 255} -30 C ${width - 65 + w2} 220, ${width - 315 - w1} 470, ${width - 115 + w1} ${height + 30}`;
  const rightRibC = `M ${width - 170} -30 C ${width - 310 + w3} 195, ${width - 95 - w3} 455, ${width - 275 + w2} ${height + 30}`;

  return (
    <AbsoluteFill style={{ background: ADVENT_HOPE.ORANGE, overflow: "hidden" }}>
      <RagPaperBase variant="burnt-orange" t={t} centerCushion={0.24} />
      <ShaderStage fragmentShader={WARM_SANCTUARY_DUST_SHADER} mixBlendMode="screen" />

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <path d={leftRibA} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={11} opacity={0.56} />
        <path d={leftRibA} fill="none" stroke={ADVENT_HOPE.CREAM} strokeWidth={4} opacity={0.76} />
        <path d={leftRibB} fill="none" stroke={ADVENT_HOPE.GOLD_BRIGHT} strokeWidth={3.2} opacity={0.64} />
        <path d={leftRibC} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={2} strokeDasharray="7 9" opacity={0.5} />

        <path d={rightRibA} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={11} opacity={0.56} />
        <path d={rightRibA} fill="none" stroke={ADVENT_HOPE.CREAM} strokeWidth={4} opacity={0.76} />
        <path d={rightRibB} fill="none" stroke={ADVENT_HOPE.GOLD_BRIGHT} strokeWidth={3.2} opacity={0.64} />
        <path d={rightRibC} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={2} strokeDasharray="7 9" opacity={0.5} />
      </svg>

      <PeriodicWingSparkles count={22} seed={504} squiggles />
      {showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// OPTION 5: AWB-05-Candlelight-Ember-Communion
// Active Rising Warm Candle Embers + Drifting Golden Bokeh Orbs in Both Wings
// ═════════════════════════════════════════════════════════════════════════════

export const AWB05_CandlelightEmberCommunion: React.FC<z.infer<typeof WorshipBgSchema>> = ({
  showGuides = false,
}) => {
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { t } = useTimeline();
  const wingW = Math.max(120, safe.left - 24);

  const orbs = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        isLeft: i % 2 === 0,
        ux: pr(i * 11 + 3),
        y0: pr(i * 17 + 7),
        r: 34 + pr(i * 23 + 1) * 60,
        ph: pr(i * 31 + 5) * TAU,
      })),
    []
  );

  return (
    <AbsoluteFill style={{ background: "#681a06", overflow: "hidden" }}>
      <RagPaperBase variant="roasted-ember" t={t} centerCushion={0.26} />
      <ShaderStage fragmentShader={CANDLELIGHT_TERRACOTTA_SHADER} mixBlendMode="screen" />

      {/* Warm Rising Candle Bokeh Orbs (Exact Periodic Upward Float!) */}
      {orbs.map((o, i) => {
        const cx = o.isLeft
          ? 24 + o.ux * wingW + Math.sin(TAU * t * 2 + o.ph) * 34
          : width - 24 - o.ux * wingW + Math.cos(TAU * t * 2 + o.ph) * 34;
        const yNorm = (o.y0 - t + 1) % 1;
        const cy = yNorm * height;
        const env = Math.sin(Math.PI * yNorm);
        const pulse = (0.55 + 0.45 * Math.sin(TAU * t * (2 + (i % 2)) + o.ph)) * env;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: cx - o.r,
              top: cy - o.r,
              width: o.r * 2,
              height: o.r * 2,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(246, 214, 138, 0.28) 0%, rgba(232, 134, 52, 0.12) 52%, transparent 100%)",
              opacity: pulse,
              mixBlendMode: "screen",
              pointerEvents: "none",
            }}
          />
        );
      })}

      <PeriodicWingSparkles count={18} seed={505} squiggles={false} color={ADVENT_HOPE.GOLD} />
      {showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// OPTION 6: AWB-06-Dayspring-Horizon-Crown
// BOTH UP-AND-DOWN TORN PAPER HORIZON (`±28px` vertical rise & fall!) AND
// CONTINUOUSLY ROTATING 360° GOLDEN SUNBURST RAYS (`+40°` seamless wheel turn!)
// ═════════════════════════════════════════════════════════════════════════════

export const AWB06_DayspringHorizonCrown: React.FC<z.infer<typeof WorshipBgSchema>> = ({
  showGuides = false,
}) => {
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const clipId = `awb6-c-${uid}`;
  const shId = `awb6-sh-${uid}`;

  // Bottom torn Warm-Cream paper sheet visibly rises and falls up & down (`y = 616..672`)
  const vertWave = Math.sin(TAU * t * 2) * 26;
  const baseHorizonY = height - 56 + vertWave;
  const sunX = width * 0.5;
  const sunY = baseHorizonY + 24;

  // 36-spoke symmetric wheel (10 deg/spoke, alternating major/minor -> exact pair symmetry every 20 deg!).
  // Advancing by +40 deg (2 * 20 deg) + gentle 6 deg sine modulation rotates continuously & loops 100% seamlessly!
  const continuousRotDeg = t * 40 + Math.sin(TAU * t) * 6;

  // Living undulating torn paper horizon edge
  const nPts = 72;
  const footerEdge: [number, number][] = Array.from({ length: nPts + 1 }, (_, i) => {
    const s = i / nPts;
    const x = -24 + (width + 48) * s;
    const swell = Math.sin(s * Math.PI * 3 + TAU * t * 2) * 9;
    const jag = (pr(506 * 13 + i) - 0.5) * 14 + Math.sin(TAU * t * 3 + i * 0.85) * 3.5;
    return [x, baseHorizonY + swell + jag];
  });

  const polyD = `M ${footerEdge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")} L ${width + 24},${height + 40} L -24,${height + 40} Z`;
  const lipD = `M ${footerEdge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")}`;

  return (
    <AbsoluteFill style={{ background: ADVENT_HOPE.ORANGE, overflow: "hidden" }}>
      <RagPaperBase variant="burnt-orange" t={t} centerCushion={0.28} />

      {/* Continuously Rotating 36-Spoke Metallic-Gold Sunburst Wheel (Feathered Calm Through Center!) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          WebkitMaskImage:
            "radial-gradient(ellipse 38% 44% at 50% 46%, rgba(0,0,0,0.20) 0%, rgba(0,0,0,0.55) 60%, #000 100%)",
          maskImage:
            "radial-gradient(ellipse 38% 44% at 50% 46%, rgba(0,0,0,0.20) 0%, rgba(0,0,0,0.55) 60%, #000 100%)",
          pointerEvents: "none",
        }}
      >
        <svg width={width} height={height}>
          <g transform={`translate(${sunX} ${sunY.toFixed(1)}) rotate(${continuousRotDeg.toFixed(2)})`}>
            {Array.from({ length: 36 }, (_, i) => {
              const deg = i * 10;
              return (
                <polygon
                  key={i}
                  points="-11,0 0,-1150 11,0"
                  fill={ADVENT_HOPE.GOLD_BRIGHT}
                  opacity={i % 2 === 0 ? 0.36 : 0.16}
                  transform={`rotate(${deg})`}
                />
              );
            })}
            <circle r={132} fill={ADVENT_HOPE.GOLD_BRIGHT} opacity={0.48} />
          </g>
        </svg>
      </div>

      {/* Rising & Falling Torn Warm-Cream Rag Horizon Sheet */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <defs>
          <clipPath id={clipId}>
            <path d={polyD} />
          </clipPath>
          <filter id={shId} x="-10%" y="-25%" width="120%" height="150%">
            <feDropShadow dx="0" dy="-3" stdDeviation="10" floodColor="#5a1400" floodOpacity="0.44" />
          </filter>
        </defs>
        <path d={polyD} fill={ADVENT_HOPE.CREAM} filter={`url(#${shId})`} />
        <g clipPath={`url(#${clipId})`}>
          <image
            href={staticFile("local/advent-hope/advent-alt-2.jpg")}
            x={-40}
            y={-Math.round(height * 0.5) + vertWave}
            width={width + 80}
            height={Math.round(height * 2.1)}
            preserveAspectRatio="xMidYMid slice"
          />
        </g>
        <path d={lipD} stroke={ADVENT_HOPE.CREAM} strokeWidth={5} fill="none" opacity={0.9} />
      </svg>

      <PeriodicWingSparkles count={20} seed={506} squiggles />
      {showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AbsoluteFill>
  );
};

export const ADVENT_HOPE_WORSHIP_BGS = [
  { id: "AWB-01-Carol-Scroll-Orange-Classic", comp: AWB01_CarolScrollOrangeClassic, schema: WorshipBgSchema },
  { id: "AWB-02-Torn-Cream-Alcove-Wings", comp: AWB02_TornCreamAlcoveWings, schema: WorshipBgSchema },
  { id: "AWB-03-Golden-Bethlehem-Star-Rays", comp: AWB03_GoldenBethlehemStarRays, schema: WorshipBgSchema },
  { id: "AWB-04-Woven-Gold-Garland-Ribbons", comp: AWB04_WovenGoldGarlandRibbons, schema: WorshipBgSchema },
  { id: "AWB-05-Candlelight-Ember-Communion", comp: AWB05_CandlelightEmberCommunion, schema: WorshipBgSchema },
  { id: "AWB-06-Dayspring-Horizon-Crown", comp: AWB06_DayspringHorizonCrown, schema: WorshipBgSchema },
] as const;
