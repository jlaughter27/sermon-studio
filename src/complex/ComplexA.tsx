import React, { useEffect, useRef } from "react";
import { AbsoluteFill, Img, interpolate, staticFile } from "remotion";
import { noise2D } from "@remotion/noise";
import { AdventBackdrop, ADVENT_COLORS } from "../core/AdventBackdrop";
import { FONTS } from "../core/fonts";
import { SafeBox } from "../core/SafeBox";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
  PaperPrintOverlay,
} from "../core/Materials";
import { ParticleWings, ShaderStage } from "../core/WebGLStage";
import {
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  pr,
  useTimeline,
} from "../core/constants";
import {
  CATHEDRAL_CROSS_RAYMARCH,
  KINTSUGI_GOLD_SHADER,
  NEBULA_DEEP_SKY,
} from "./shaders";

/** Helper for clean cross-fading multi-act blocks inside a 30s (900f) narrative. */
const actEnvelope = (
  frame: number,
  enter: number,
  exit: number | null,
  fadeIn = 26,
  fadeOut = 24
): number => {
  const inP = easeOutCubic((frame - enter) / fadeIn);
  if (exit === null) return inP;
  const outP = 1 - easeInOutCubic((frame - (exit - fadeOut)) / fadeOut);
  return clamp01(Math.min(inP, outP));
};

/**
 * X01 — Advent Four-Sundays Liturgical Journey (30s / 900f)
 * Four acts: Hope (0–7s) → Peace (7–14s) → Joy (14–21s) → Love & Christ Candle (21–30s).
 * Candles ignite sequentially with organic noise flames, warm optical bloom expands
 * across the burnt-orange rag paper, and the camera tracks subtly across the shelf.
 */
const ADVENT_ACTS = [
  {
    enter: 12,
    exit: 215,
    kicker: "FIRST SUNDAY OF ADVENT",
    word: "HOPE",
    script: "the light shines in the darkness",
  },
  {
    enter: 215,
    exit: 425,
    kicker: "SECOND SUNDAY OF ADVENT",
    word: "PEACE",
    script: "He Himself is our peace",
  },
  {
    enter: 425,
    exit: 635,
    kicker: "THIRD SUNDAY OF ADVENT",
    word: "JOY",
    script: "good news of great joy",
  },
  {
    enter: 635,
    exit: null,
    kicker: "FOURTH SUNDAY · CHRIST CANDLE",
    word: "EMMANUEL",
    script: "God with us",
  },
];

export const X01_AdventFourSundaysJourney: React.FC = () => {
  const { frame, t } = useTimeline();
  const { CREAM, GOLD } = ADVENT_COLORS;

  // 5 candles: [Hope, Peace, Christ (center tall), Joy, Love]
  const candles = [
    { x: 690, h: 102, igniteAt: 16, christ: false },
    { x: 820, h: 112, igniteAt: 218, christ: false },
    { x: 950, h: 142, igniteAt: 682, christ: true },
    { x: 1080, h: 112, igniteAt: 428, christ: false },
    { x: 1210, h: 102, igniteAt: 638, christ: false },
  ];

  // Subtle horizontal camera tracking across the 30s liturgy
  const camX = interpolate(frame, [0, 210, 420, 630, 740, 900], [34, 18, -18, -30, 0, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const christRadiance = easeOutExpo((frame - 682) / 56);

  return (
    <AdventBackdrop tone="orange">
      {/* Grand Act IV Christ Candle sanctuary radiance */}
      {christRadiance > 0.01 && (
        <OpticalGlow
          x={950}
          y={195}
          radius={420 + 80 * Math.sin(TAU * t * 2)}
          color="255, 232, 162"
          intensity={0.48 * christRadiance}
        />
      )}

      {/* Per-candle localized warm paper bloom */}
      {candles.map((c, idx) => {
        const lit = easeOutCubic((frame - c.igniteAt) / 26);
        if (lit <= 0.01) return null;
        const flick =
          0.92 +
          0.08 *
            noise2D(`x01-g-${idx}`, Math.cos(TAU * t * 6) * 1.5, Math.sin(TAU * t * 6) * 1.5);
        return (
          <OpticalGlow
            key={idx}
            x={c.x + camX}
            y={292 - c.h - 24}
            radius={(c.christ ? 175 : 112) * flick}
            color={c.christ ? "255, 244, 198" : "255, 224, 146"}
            intensity={(c.christ ? 0.58 : 0.36) * lit}
          />
        );
      })}

      {/* 5-Candle Architectural Wreath SVG */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          transform: `translateX(${camX}px)`,
        }}
      >
        <defs>
          <linearGradient id="x01-wax" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#efe0be" />
            <stop offset="45%" stopColor="#fffaf0" />
            <stop offset="100%" stopColor="#d7bd8e" />
          </linearGradient>
          <linearGradient id="x01-flame" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#ff911e" />
            <stop offset="55%" stopColor="#ffd970" />
            <stop offset="100%" stopColor="#fffbe2" />
          </linearGradient>
        </defs>

        <DrawPath
          d="M 600 302 Q 950 280 1300 302"
          progress={easeOutExpo(frame / 42)}
          stroke={GOLD}
          strokeWidth={2}
          opacity={0.78}
        />

        {candles.map((c, idx) => {
          const yTop = 294 - c.h;
          const lit = easeOutCubic((frame - c.igniteAt) / 24);
          const w = c.christ ? 42 : 32;
          const sway =
            noise2D(`x01-s-${idx}`, Math.cos(TAU * t * 5) * 1.8, Math.sin(TAU * t * 5) * 1.8) * 5;
          const stretch =
            1 +
            0.09 *
              noise2D(`x01-st-${idx}`, Math.cos(TAU * t * 7) * 2.0, Math.sin(TAU * t * 7) * 2.0);
          return (
            <g key={idx}>
              <rect
                x={c.x - w / 2}
                y={yTop}
                width={w}
                height={c.h}
                rx={4}
                fill={lit > 0.05 ? "url(#x01-wax)" : "none"}
                stroke={GOLD}
                strokeWidth={lit > 0.05 ? 1.4 : 1.8}
                opacity={lit > 0.05 ? 0.35 + 0.62 * lit : 0.45}
              />
              <line
                x1={c.x}
                y1={yTop}
                x2={c.x}
                y2={yTop - 10}
                stroke={GOLD}
                strokeWidth={2}
                opacity={0.85}
              />
              {lit > 0.01 && (
                <g
                  transform={`translate(${c.x} ${yTop - 10}) scale(${
                    (c.christ ? 1.25 : 1) * lit
                  } ${(c.christ ? 1.25 : 1) * lit * stretch}) rotate(${sway})`}
                >
                  <path
                    d="M 0 -46 C 14 -28 15 -10 0 0 C -15 -10 -14 -28 0 -46 Z"
                    fill="url(#x01-flame)"
                  />
                  <path
                    d="M 0 -27 C 6.5 -16 7 -7 0 -2 C -7 -7 -6.5 -16 0 -27 Z"
                    fill="#fffef5"
                  />
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Four Sequential Acts below the Candle Shelf */}
      <SafeBox style={{ justifyContent: "flex-end", paddingBottom: 22 }}>
        <div style={{ position: "relative", width: "100%", height: 270 }}>
          {ADVENT_ACTS.map((act, idx) => {
            const env = actEnvelope(frame, act.enter, act.exit, 28, 24);
            if (env <= 0.005) return null;
            const localF = frame - act.enter;
            const isFinale = idx === ADVENT_ACTS.length - 1;

            return (
              <div
                key={act.word}
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: env,
                  transform: `translateY(${(1 - easeOutExpo(localF / 28)) * 22}px)`,
                }}
              >
                <div
                  style={{
                    font: `600 18px/1 ${FONTS.EDITORIAL}`,
                    letterSpacing: 8,
                    color: "#fae0bd",
                    marginBottom: 14,
                  }}
                >
                  {act.kicker}
                </div>
                <div
                  style={{
                    font: `400 ${isFinale ? 116 : 132}px/0.94 ${FONTS.DISPLAY}`,
                    letterSpacing: isFinale ? 6 : 4,
                    color: CREAM,
                    textShadow: "0 10px 28px rgba(70, 14, 2, 0.34)",
                  }}
                >
                  {isFinale ? <GoldFoilText>{act.word}</GoldFoilText> : act.word}
                </div>
                <div style={{ marginTop: 12 }}>
                  <CalligraphyWrite
                    text={act.script}
                    size={isFinale ? 72 : 58}
                    delay={act.enter + 14}
                    duration={44}
                    variant="gold"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AdventBackdrop>
  );
};

/**
 * X02 — WebGL2 3D Raymarched Cathedral Cross & Volumetric God Rays (30s / 900f)
 * Real SDF 3D sculpted stone/gold crosses suspended in volumetric cathedral mist
 * with 3 monumental beats from 2 Corinthians 5:21.
 */
export const X02_RaymarchedSacredCross: React.FC = () => {
  const { frame } = useTimeline();

  const b1 = actEnvelope(frame, 18, 285, 34, 28);
  const b2 = actEnvelope(frame, 285, 530, 34, 28);
  const b3 = actEnvelope(frame, 530, null, 38, 0);

  return (
    <AbsoluteFill style={{ background: "#070608", overflow: "hidden" }}>
      <ShaderStage fragmentShader={CATHEDRAL_CROSS_RAYMARCH} />
      <ParticleWings
        count={130}
        color="255, 214, 146"
        wingsOnly={false}
        maxRadius={5.5}
        opacity={0.48}
        seed={202}
      />

      <SafeBox>
        <div style={{ position: "relative", width: "100%", height: 420 }}>
          {/* Beat 1 */}
          {b1 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b1,
                transform: `scale(${0.97 + 0.03 * easeOutCubic((frame - 18) / 60)})`,
              }}
            >
              <div
                style={{
                  font: `600 18px/1 ${FONTS.CINEMA}`,
                  letterSpacing: 10,
                  color: "#dfb874",
                  marginBottom: 24,
                }}
              >
                FOR OUR SAKE
              </div>
              <div
                style={{
                  font: `600 72px/1.15 ${FONTS.CINEMA}`,
                  letterSpacing: 6,
                  color: "#f8f3ea",
                  textShadow: "0 12px 40px rgba(0,0,0,0.85)",
                }}
              >
                HE MADE HIM TO BE SIN
              </div>
            </div>
          )}

          {/* Beat 2 */}
          {b2 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b2,
              }}
            >
              <div
                style={{
                  font: `500 84px/1.12 ${FONTS.EDITORIAL_ITALIC}`,
                  color: "#fbf5e8",
                  textShadow: "0 12px 44px rgba(0,0,0,0.85)",
                }}
              >
                who knew{" "}
                <GoldFoilText style={{ fontStyle: "italic" }}>no sin,</GoldFoilText>
              </div>
            </div>
          )}

          {/* Beat 3 — Grand Climax */}
          {b3 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b3,
              }}
            >
              <MaskedLine delay={536} duration={34} distance={36}>
                <div
                  style={{
                    font: `500 36px/1.25 ${FONTS.EDITORIAL_ITALIC}`,
                    color: "#e8dfd0",
                    marginBottom: 14,
                  }}
                >
                  so that in Him we might become
                </div>
              </MaskedLine>
              <MaskedLine delay={552} duration={38} distance={64}>
                <div
                  style={{
                    font: `700 62px/1.16 ${FONTS.CINEMA}`,
                    letterSpacing: 5,
                    textShadow: "0 12px 44px rgba(0,0,0,0.85)",
                  }}
                >
                  <GoldFoilText>
                    THE RIGHTEOUSNESS
                    <br />
                    OF GOD
                  </GoldFoilText>
                </div>
              </MaskedLine>

              <div
                style={{
                  marginTop: 32,
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  opacity: easeOutCubic((frame - 595) / 28),
                }}
              >
                <div style={{ width: 64, height: 1, background: "rgba(236,196,120,0.7)" }} />
                <span
                  style={{
                    font: `600 19px/1 ${FONTS.CINEMA}`,
                    letterSpacing: 8,
                    color: "#e8c480",
                  }}
                >
                  2 CORINTHIANS 5:21
                </span>
                <div style={{ width: 64, height: 1, background: "rgba(236,196,120,0.7)" }} />
              </div>
            </div>
          )}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * X03 — Living Constellation & Celestial Astrolabe (Genesis 15:5 — 30s / 900f)
 * WebGL2 deep-space indigo/gold nebula + high-DPI Canvas2D 520-star parallax field,
 * rotating astrolabe meridian rings, and self-linking wing constellations.
 */
const CelestialCanvas: React.FC = () => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { frame, t } = useTimeline();

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WALL_W, WALL_H);

    // 1. 480 depth-parallax stars across the full 1900x700 sky
    for (let i = 0; i < 480; i++) {
      const s = 3000 + i * 19;
      const depth = 0.2 + pr(s) * 0.8;
      const x = (pr(s + 1) * WALL_W + t * 48 * depth) % WALL_W;
      const y = pr(s + 2) * WALL_H;
      const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * t * (2 + (i % 4)) + pr(s + 3) * TAU), 2);
      const r = 0.7 + Math.pow(depth, 2.6) * 2.4;
      const warm = pr(s + 4) > 0.55;
      ctx.fillStyle = warm
        ? `rgba(255, 232, 180, ${tw * (0.35 + 0.65 * depth)})`
        : `rgba(210, 228, 255, ${tw * (0.28 + 0.55 * depth)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }

    // 2. Twin rotating golden astrolabe rings in the left/right 437px wings
    const drawAstrolabe = (cx: number, cy: number, dir: number) => {
      const ringAlpha = 0.34 * easeOutCubic(frame / 60);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(dir * t * TAU * 0.15);
      [120, 178, 225].forEach((rad, idx) => {
        ctx.strokeStyle = `rgba(238, 198, 122, ${ringAlpha * (idx === 1 ? 0.85 : 0.45)})`;
        ctx.lineWidth = idx === 1 ? 1.4 : 0.9;
        ctx.setLineDash(idx === 2 ? [4, 10] : []);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, TAU);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      // Degree ticks on outer ring
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * TAU;
        const inner = k % 3 === 0 ? 166 : 172;
        ctx.strokeStyle = `rgba(244, 212, 142, ${ringAlpha * 0.7})`;
        ctx.lineWidth = k % 3 === 0 ? 1.3 : 0.7;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * 182, Math.sin(a) * 182);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawAstrolabe(200, 350, 1);
    drawAstrolabe(1700, 350, -1);

    // 3. Living constellations progressively linking across both wings
    const leftNodes: [number, number][] = [
      [82, 175], [164, 128], [268, 186], [218, 294], [116, 368], [296, 424], [186, 548], [332, 592],
    ];
    const rightNodes: [number, number][] = [
      [1568, 134], [1692, 176], [1798, 118], [1740, 286], [1606, 362], [1786, 446], [1676, 560], [1564, 596],
    ];
    const drawConstellation = (nodes: [number, number][], startF: number) => {
      for (let i = 0; i < nodes.length - 1; i++) {
        const segP = easeOutCubic((frame - (startF + i * 38)) / 42);
        if (segP <= 0.001) continue;
        const [x1, y1] = nodes[i];
        const [x2, y2] = nodes[i + 1];
        const cx = x1 + (x2 - x1) * segP;
        const cy = y1 + (y2 - y1) * segP;
        ctx.strokeStyle = `rgba(248, 214, 142, ${0.46 * segP})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      }
      nodes.forEach(([x, y], i) => {
        const p = easeOutCubic((frame - (startF + i * 34)) / 24);
        if (p <= 0.01) return;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 16);
        g.addColorStop(0, `rgba(255, 246, 212, ${0.92 * p})`);
        g.addColorStop(0.35, `rgba(245, 204, 118, ${0.38 * p})`);
        g.addColorStop(1, "rgba(245, 204, 118, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, TAU);
        ctx.fill();
      });
    };
    drawConstellation(leftNodes, 36);
    drawConstellation(rightNodes, 62);
  }, [frame, t]);

  return (
    <canvas
      ref={ref}
      width={WALL_W}
      height={WALL_H}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
};

export const X03_LivingConstellationPromise: React.FC = () => {
  const { frame } = useTimeline();
  const b1 = actEnvelope(frame, 18, 290, 32, 26);
  const b2 = actEnvelope(frame, 290, 540, 32, 26);
  const b3 = actEnvelope(frame, 540, null, 38, 0);

  // Exponential star count climbing toward infinity during Act I & II
  const countExp = Math.pow(clamp01((frame - 30) / 440), 2.8);
  const starCount = Math.floor(1 + countExp * 482000);
  const showInfinity = frame > 470;

  return (
    <AbsoluteFill style={{ background: "#050812", overflow: "hidden" }}>
      <ShaderStage fragmentShader={NEBULA_DEEP_SKY} />
      <CelestialCanvas />

      <SafeBox>
        <div style={{ position: "relative", width: "100%", height: 420 }}>
          {b1 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b1,
              }}
            >
              <div
                style={{
                  font: `600 17px/1 ${FONTS.MONO}`,
                  letterSpacing: 6,
                  color: "#e6be72",
                  marginBottom: 22,
                }}
              >
                COUNTING THE HEAVENS · {starCount.toLocaleString("en-US")}
              </div>
              <div
                style={{
                  font: `500 58px/1.25 ${FONTS.EDITORIAL}`,
                  color: "#f9f5ec",
                  maxWidth: 920,
                }}
              >
                “Look toward heaven, and{" "}
                <GoldFoilText>number the stars,</GoldFoilText>”
              </div>
            </div>
          )}

          {b2 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b2,
              }}
            >
              <div
                style={{
                  font: `600 22px/1 ${FONTS.MONO}`,
                  letterSpacing: 5,
                  color: "#e6be72",
                  marginBottom: 18,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {showInfinity ? "BEYOND NUMBER · ∞" : `${starCount.toLocaleString("en-US")} …`}
              </div>
              <div
                style={{
                  font: `500 66px/1.2 ${FONTS.EDITORIAL_ITALIC}`,
                  color: "#fbf7ee",
                }}
              >
                if you are able to number them.
              </div>
            </div>
          )}

          {b3 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b3,
              }}
            >
              <CalligraphyWrite
                text="a promise written in the sky"
                size={62}
                delay={548}
                duration={48}
                variant="gold"
                style={{ marginBottom: 14 }}
              />
              <MaskedLine delay={566} duration={36} distance={64}>
                <div
                  style={{
                    font: `700 64px/1.15 ${FONTS.CINEMA}`,
                    letterSpacing: 5,
                  }}
                >
                  <GoldFoilText>“SO SHALL YOUR OFFSPRING BE.”</GoldFoilText>
                </div>
              </MaskedLine>
              <div
                style={{
                  marginTop: 28,
                  font: `600 19px/1 ${FONTS.CINEMA}`,
                  letterSpacing: 9,
                  color: "#d9b97e",
                  opacity: easeOutCubic((frame - 610) / 28),
                }}
              >
                GENESIS 15:5 · ESV
              </div>
            </div>
          )}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * X04 — Liquid Gold Kintsugi Redemption (30s / 900f)
 * WebGL2 Voronoi dark stoneware fractures open in Act I, molten 24k gold floods
 * every seam outward in Act II, culminating in "HE MAKES ALL THINGS NEW" in Act III.
 */
export const X04_LiquidGoldKintsugi: React.FC = () => {
  const { frame } = useTimeline();
  const b1 = actEnvelope(frame, 18, 260, 30, 26);
  const b2 = actEnvelope(frame, 260, 535, 34, 26);
  const b3 = actEnvelope(frame, 535, null, 38, 0);
  const sparkOpacity = 0.62 * easeOutCubic((frame - 220) / 80);

  return (
    <AbsoluteFill style={{ background: "#0d0c0c", overflow: "hidden" }}>
      <ShaderStage fragmentShader={KINTSUGI_GOLD_SHADER} />

      {/* Warm molten gold sparks rising in the wings once the gold wave enters */}
      {sparkOpacity > 0.01 && (
        <ParticleWings
          count={115}
          color="255, 220, 134"
          wingsOnly
          maxRadius={6.5}
          opacity={sparkOpacity}
          seed={404}
        />
      )}

      {/* Rich dark ceramic center quiet zone so molten gold frames the text without fighting it */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 35% 54% at 50% 50%, rgba(10,9,9,0.86) 0%, rgba(10,9,9,0.62) 52%, rgba(10,9,9,0.12) 82%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox>
        <div style={{ position: "relative", width: "100%", height: 380 }}>
          {b1 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b1,
              }}
            >
              <div
                style={{
                  font: `600 17px/1 ${FONTS.MONO}`,
                  letterSpacing: 8,
                  color: "rgba(232, 222, 206, 0.68)",
                  marginBottom: 18,
                }}
              >
                THE FRACTURE
              </div>
              <div
                style={{
                  font: `400 124px/1 ${FONTS.DISPLAY}`,
                  color: "#eae4d8",
                  letterSpacing: 6,
                }}
              >
                BROKEN
              </div>
            </div>
          )}

          {b2 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b2,
              }}
            >
              <div
                style={{
                  font: `600 17px/1 ${FONTS.MONO}`,
                  letterSpacing: 8,
                  color: "#e8be6c",
                  marginBottom: 18,
                }}
              >
                THE REDEMPTION
              </div>
              <div
                style={{
                  font: `400 108px/1 ${FONTS.DISPLAY}`,
                  letterSpacing: 3,
                }}
              >
                <GoldFoilText>NOT WASTED</GoldFoilText>
              </div>
              <div
                style={{
                  font: `500 32px/1.3 ${FONTS.EDITORIAL_ITALIC}`,
                  color: "#efe6d6",
                  marginTop: 18,
                }}
              >
                Grace pours brightest into the places that broke.
              </div>
            </div>
          )}

          {b3 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b3,
              }}
            >
              <CalligraphyWrite
                text="gold in every seam"
                size={68}
                delay={544}
                duration={48}
                variant="gold"
                style={{ marginBottom: 14 }}
              />
              <MaskedLine delay={560} duration={34} distance={64}>
                <div
                  style={{
                    font: `700 68px/1.14 ${FONTS.CINEMA}`,
                    letterSpacing: 5,
                  }}
                >
                  <GoldFoilText>HE MAKES ALL THINGS NEW</GoldFoilText>
                </div>
              </MaskedLine>
              <div
                style={{
                  marginTop: 26,
                  font: `600 18px/1 ${FONTS.CINEMA}`,
                  letterSpacing: 9,
                  color: "#e6c380",
                  opacity: easeOutCubic((frame - 604) / 28),
                }}
              >
                REVELATION 21:5 · ROMANS 8:28
              </div>
            </div>
          )}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * X05 — Procedural Growing Botanical Vine (John 15:5 — 30s / 900f)
 * Real-time procedural vines sprout smoothly up both 437px wings over 30s,
 * unfurling curling tendrils, spring-scaled botanical leaves, and golden fruit clusters.
 */
const GrowingVineCanvas: React.FC = () => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { frame, t } = useTimeline();

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WALL_W, WALL_H);

    const growP = easeOutCubic(frame / 760);

    const drawVineSide = (side: -1 | 1) => {
      const originX = side === -1 ? 185 : WALL_W - 185;
      const steps = 160;
      const maxStep = Math.floor(steps * growP);
      const sway = Math.sin(TAU * t) * 5;

      const ptAt = (i: number): [number, number] => {
        const s = i / steps;
        const y = WALL_H + 24 - s * (WALL_H + 10);
        const curve =
          Math.sin(s * 6.2 + (side === 1 ? 1.1 : 0)) * 78 +
          Math.cos(s * 12.4) * 18 +
          s * sway;
        // Keep strictly inside the outer wing (never entering [437, 1463])
        const rawX = originX + curve;
        const x = side === -1 ? Math.min(390, Math.max(42, rawX)) : Math.max(1510, Math.min(1858, rawX));
        return [x, y];
      };

      // 1. Main tapered woody vine stem
      for (let i = 1; i <= maxStep; i++) {
        const [x0, y0] = ptAt(i - 1);
        const [x1, y1] = ptAt(i);
        const s = i / steps;
        ctx.strokeStyle = "#4c3b28";
        ctx.lineWidth = Math.max(1.5, (1 - s * 0.68) * 6.5);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      // 2. Unfurling botanical leaves & golden fruit clusters along the grown stem
      for (let k = 8; k < steps - 4; k += 8) {
        const triggerF = (k / steps) * 760;
        const leafP = easeOutExpo((frame - triggerF) / 48);
        if (leafP <= 0.01) continue;

        const [bx, by] = ptAt(k);
        const [nx, ny] = ptAt(Math.min(steps, k + 2));
        const tangent = Math.atan2(ny - by, nx - bx);
        const branchDir = k % 16 === 0 ? 1 : -1;
        const leafAngle = tangent + branchDir * (0.72 + pr(k * 11 + side) * 0.35);
        const len = (32 + pr(k * 7) * 26) * leafP;
        const wid = len * 0.42;

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(leafAngle);

        // Leaf blade
        ctx.fillStyle = k % 24 === 0 ? "rgba(116, 136, 92, 0.86)" : "rgba(86, 108, 72, 0.84)";
        ctx.strokeStyle = "#3b492e";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
        ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
        ctx.fill();
        ctx.stroke();

        // Center leaf vein
        ctx.strokeStyle = "rgba(244, 236, 214, 0.55)";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(len * 0.84, 0);
        ctx.stroke();
        ctx.restore();

        // Delicate curling tendril every 3rd node
        if (k % 24 === 8) {
          const tendrilP = easeOutCubic((frame - (triggerF + 18)) / 52);
          if (tendrilP > 0.01) {
            ctx.save();
            ctx.translate(bx, by);
            ctx.strokeStyle = "rgba(104, 86, 56, 0.65)";
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            const turns = 28 * tendrilP;
            for (let m = 0; m <= turns; m++) {
              const a = m * 0.28 * branchDir;
              const rad = 2 + m * 0.72;
              const tx = Math.cos(a) * rad + branchDir * m * 0.8;
              const ty = Math.sin(a) * rad - m * 0.4;
              if (m === 0) ctx.moveTo(tx, ty);
              else ctx.lineTo(tx, ty);
            }
            ctx.stroke();
            ctx.restore();
          }
        }

        // Golden fruit cluster blooming in Act II–III
        if (k % 32 === 16) {
          const fruitP = easeOutExpo((frame - Math.max(420, triggerF + 40)) / 54);
          if (fruitP > 0.01) {
            const offsets: [number, number][] = [
              [0, 12], [-7, 20], [7, 20], [-4, 28], [4, 28], [0, 35],
            ];
            offsets.forEach(([ox, oy], oi) => {
              const gx = bx + branchDir * 14 + ox * fruitP;
              const gy = by + oy * fruitP;
              const r = (5.8 - oi * 0.35) * fruitP;
              const grad = ctx.createRadialGradient(gx - 1.5, gy - 1.5, 0.5, gx, gy, r);
              grad.addColorStop(0, "#fff2bd");
              grad.addColorStop(0.5, "#dfa842");
              grad.addColorStop(1, "#9a6618");
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(gx, gy, r, 0, TAU);
              ctx.fill();
            });
          }
        }
      }
    };

    drawVineSide(-1);
    drawVineSide(1);
  }, [frame, t]);

  return (
    <canvas
      ref={ref}
      width={WALL_W}
      height={WALL_H}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
};

export const X05_ProceduralGrowingVine: React.FC = () => {
  const { frame } = useTimeline();
  const b1 = actEnvelope(frame, 18, 290, 30, 26);
  const b2 = actEnvelope(frame, 290, 560, 32, 26);
  const b3 = actEnvelope(frame, 560, null, 38, 0);

  return (
    <AbsoluteFill style={{ background: "#f5efe1", overflow: "hidden" }}>
      <Img
        src={staticFile("media/advent-cream.jpg")}
        style={{
          position: "absolute",
          left: -20,
          top: -380,
          width: WALL_W + 40,
          height: 1460,
          objectFit: "cover",
        }}
      />

      {/* Real-time procedural vines growing up both 437px wings */}
      <GrowingVineCanvas />

      <SafeBox style={{ padding: "0 28px" }}>
        <div style={{ position: "relative", width: "100%", height: 420 }}>
          {b1 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b1,
              }}
            >
              <div
                style={{
                  font: `600 18px/1 ${FONTS.CINEMA}`,
                  letterSpacing: 8,
                  color: "#6a7d52",
                  marginBottom: 20,
                }}
              >
                JOHN 15:5
              </div>
              <div
                style={{
                  font: `400 92px/1.05 ${FONTS.DISPLAY}`,
                  color: "#2b241a",
                }}
              >
                “I am the vine;
              </div>
              <div
                style={{
                  font: `500 54px/1.25 ${FONTS.EDITORIAL_ITALIC}`,
                  color: "#5c6f46",
                  marginTop: 10,
                }}
              >
                you are the branches.”
              </div>
            </div>
          )}

          {b2 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b2,
              }}
            >
              <div
                style={{
                  font: `500 52px/1.32 ${FONTS.EDITORIAL}`,
                  color: "#2a2218",
                  maxWidth: 920,
                }}
              >
                “Whoever abides in me and I in him,
                <br />
                <span style={{ color: "#9c6614", fontWeight: 600 }}>
                  he it is that bears much fruit,”
                </span>
              </div>
            </div>
          )}

          {b3 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b3,
              }}
            >
              <CalligraphyWrite
                text="Abide in Me"
                size={84}
                delay={568}
                duration={50}
                variant="terracotta"
                style={{ marginBottom: 14 }}
              />
              <MaskedLine delay={588} duration={34} distance={48}>
                <div
                  style={{
                    font: `400 58px/1.2 ${FONTS.DISPLAY}`,
                    color: "#2a2118",
                  }}
                >
                  “for apart from me you can do nothing.”
                </div>
              </MaskedLine>
              <div
                style={{
                  marginTop: 26,
                  font: `600 18px/1 ${FONTS.CINEMA}`,
                  letterSpacing: 8,
                  color: "#6b7b53",
                  opacity: easeOutCubic((frame - 630) / 28),
                }}
              >
                JOHN 15:5 · ESV
              </div>
            </div>
          )}
        </div>
      </SafeBox>

      <PaperPrintOverlay src="media/advent-cream.jpg" opacity={0.08} vignette={0.14} />
    </AbsoluteFill>
  );
};
