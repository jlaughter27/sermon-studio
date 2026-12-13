import React, { useMemo } from "react";
import { interpolate, spring, staticFile, useVideoConfig } from "remotion";
import { z } from "zod";
import { useHoldMode } from "../core/choreography";
import { TAU, clamp01, easeOutCubic, easeOutExpo, pr, useTimeline } from "../core/constants";
import { DrawPath } from "../core/Materials";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import {
  ADVENT_HOPE,
  AdventHopeBG,
  buildLivingTornEdge,
  HopeBurst,
  HopeScript,
  HopeSparkle,
  StaggerGloock,
  TornRagSheet,
} from "../library/stages/AdventHopeTheme";

const { DISPLAY, BODY } = ADVENT_HOPE.FONTS;

// ═════════════════════════════════════════════════════════════════════════════
// AH-01: TORN CREAM APERTURE WINDOW PEELING OPEN OVER BURNT-ORANGE (ISAIAH 9:2)
// ═════════════════════════════════════════════════════════════════════════════

export const AH01Schema = z.object({
  kicker: z.string().default("ADVENT · WEEK TWO"),
  word: z.string().default("PEACE"),
  script: z.string().default("on earth, goodwill to men"),
  showGuides: z.boolean().default(false),
});

export const AH01_TornAperturePeace: React.FC<z.infer<typeof AH01Schema>> = (raw) => {
  const props = AH01Schema.parse(raw);
  const { width, height, fps } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();
  const uid = React.useId().replace(/:/g, "");
  const maskId = `ap-mask-${uid}`;
  const shId = `ap-sh-${uid}`;

  const open = holdOnly
    ? 1
    : spring({ frame: frame - 4, fps, config: { damping: 13, stiffness: 85, mass: 0.9 } });

  const rx = interpolate(open, [0, 1], [0, 565]);
  const ry = interpolate(open, [0, 1], [0, 268]);
  const cx = width * 0.5;
  const cy = height * 0.5;

  // 72-point living ragged torn-paper oval aperture
  const aperturePts = useMemo(() => {
    const n = 72;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      const jag = (pr(i * 19 + 7) - 0.5) * 26 + Math.sin(TAU * t * 2 + i * 0.7) * 3.2;
      return [
        cx + Math.cos(a) * Math.max(2, rx + jag),
        cy + Math.sin(a) * Math.max(2, ry + jag * 0.72),
      ] as [number, number];
    });
  }, [cx, cy, rx, ry, t]);

  const holeD = `M ${aperturePts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")} Z`;
  const evenOddOuterD = `M -20,-20 H ${width + 20} V ${height + 20} H -20 Z ${holeD}`;

  return (
    <AdventHopeBG tone="orange" sparkles={16} seed={101}>
      {/* Center Proclamation Revealed Inside the Burnt-Orange Window */}
      <SafeBox showGuides={props.showGuides}>
        <div
          style={{
            font: `600 26px/1 ${BODY}`,
            letterSpacing: 7,
            color: ADVENT_HOPE.CREAM_SOFT,
            marginBottom: 18,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 16) / 22)),
          }}
        >
          {props.kicker}
        </div>
        <StaggerGloock word={props.word} size={174} color={ADVENT_HOPE.CREAM} seed={5} delay={14} dropPhysics />
        <HopeScript size={74} delay={34} style={{ marginTop: 8 }}>
          {props.script}
        </HopeScript>
      </SafeBox>

      {/* Outer Warm-Cream Rag Sheet with Torn Center Aperture Window & White Cotton-Fiber Lip */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <defs>
          <clipPath id={maskId} clipRule="evenodd">
            <path d={evenOddOuterD} clipRule="evenodd" />
          </clipPath>
          <filter id={shId} x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="4" stdDeviation="11" floodColor="#5a1400" floodOpacity="0.46" />
          </filter>
        </defs>
        <path d={evenOddOuterD} fillRule="evenodd" fill={ADVENT_HOPE.CREAM} filter={`url(#${shId})`} />
        <g clipPath={`url(#${maskId})`}>
          <image
            href={staticFile("local/advent-hope/advent-alt-2.jpg")}
            x={-40}
            y={-Math.round(height * 0.62)}
            width={width + 80}
            height={Math.round(height * 2.12)}
            preserveAspectRatio="xMidYMid slice"
          />
        </g>
        {open > 0.06 && (
          <path d={holeD} fill="none" stroke={ADVENT_HOPE.CREAM} strokeWidth={5} opacity={0.9} />
        )}
        <HopeBurst x={cx - 420} y={cy} at={16} n={12} spread={210} />
        <HopeBurst x={cx + 420} y={cy} at={18} n={12} spread={210} />
      </svg>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-02: 3D INTERLACED CREAM & GOLD RIBBON WEAVING THROUGH GIANT GLOOCK LETTERS
// ═════════════════════════════════════════════════════════════════════════════

export const AH02Schema = z.object({
  word: z.string().default("GLORIA"),
  ribbonScript: z.string().default("in excelsis Deo — peace on earth"),
  caption: z.string().default("LUKE 2:14"),
  showGuides: z.boolean().default(false),
});

export const AH02_InterlacedGloriaRibbon: React.FC<z.infer<typeof AH02Schema>> = (raw) => {
  const props = AH02Schema.parse(raw);
  const { width, height, fps } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();
  const uid = React.useId().replace(/:/g, "");
  const ribPathId = `rib-curve-${uid}`;

  const letters = props.word.split("");
  const ribDraw = holdOnly ? 1 : easeOutExpo(clamp01((frame - 12) / 48));
  const waveY = Math.sin(TAU * t) * 7;

  // Sinusoidal banner path weaving across the lower stems of G and A while keeping the center script span & LUKE 2:14 completely clear!
  const ribbonD = `M 290 ${(398 + waveY).toFixed(1)} C 520 ${(342 - waveY).toFixed(1)}, 740 ${(412 + waveY).toFixed(1)}, 950 ${(386 - waveY).toFixed(1)} C 1160 ${(360 - waveY).toFixed(1)}, 1380 ${(416 + waveY).toFixed(1)}, 1610 ${(356 - waveY).toFixed(1)}`;

  const renderGlyph = (ch: string, idx: number, frontPass: boolean) => {
    // Outer bookend letters (G and A) step IN FRONT of the ribbon; inner letters sit BEHIND the ribbon so the script center reads unobstructed!
    const isFrontLetter = idx === 0 || idx === letters.length - 1;
    const visible = frontPass ? isFrontLetter : !isFrontLetter;
    const spVal = holdOnly
      ? 1
      : spring({ frame: frame - (4 + idx * 4), fps, config: { damping: 11, stiffness: 125 } });
    const up = (pr(idx * 19 + 3) - 0.5) * 34;
    const bob = Math.sin(TAU * t * 2 + idx * 0.8) * 2.5;

    return (
      <span
        key={idx}
        style={{
          display: "inline-block",
          font: `400 186px/0.82 ${DISPLAY}`,
          color: ADVENT_HOPE.CREAM,
          marginLeft: idx > 0 ? -8 : 0,
          transform: `translateY(${(up + (1 - spVal) * -170 + bob).toFixed(1)}px)`,
          opacity: visible ? clamp01(spVal * 1.6) : 0,
          filter: frontPass ? "drop-shadow(0 8px 14px rgba(90, 20, 0, 0.36))" : undefined,
        }}
      >
        {ch}
      </span>
    );
  };

  return (
    <AdventHopeBG tone="orange" sparkles={16} seed={102}>
      {/* PASS 1: Inner Letters BEHIND the Flowing Cream & Gold Banner Ribbon */}
      <SafeBox showGuides={false}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", marginTop: -44 }}>
          {letters.map((ch, idx) => renderGlyph(ch, idx, false))}
        </div>
        <div style={{ height: 140 }} />
      </SafeBox>

      {/* PASS 2: Flowing Warm-Cream & Gold-Edged Calligraphic Ribbon */}
      <svg
        width={width}
        height={height}
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          clipPath: `inset(0 ${(100 - ribDraw * 100).toFixed(1)}% 0 0)`,
        }}
      >
        <defs>
          <path id={ribPathId} d={ribbonD} />
        </defs>
        {/* Warm Terracotta Drop Shadow under Ribbon */}
        <path d={ribbonD} fill="none" stroke="rgba(90, 20, 0, 0.34)" strokeWidth={62} strokeLinecap="round" transform="translate(0 8)" />
        {/* Outer Metallic Gold Edge */}
        <path d={ribbonD} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={58} strokeLinecap="round" />
        {/* Warm Cream Rag Ribbon Core */}
        <path d={ribbonD} fill="none" stroke={ADVENT_HOPE.CREAM} strokeWidth={50} strokeLinecap="round" />
        {/* Handwritten Script Flowing Directly Along the 3D Ribbon Curve! */}
        <text
          dy={13}
          fill={ADVENT_HOPE.ORANGE}
          style={{
            font: `400 48px/1 ${ADVENT_HOPE.FONTS.SCRIPT}`,
            letterSpacing: "0.02em",
          }}
        >
          <textPath href={`#${ribPathId}`} startOffset="50%" textAnchor="middle">
            {props.ribbonScript}
          </textPath>
        </text>
      </svg>

      {/* PASS 3: Outer Bookend Letters IN FRONT of the Flowing Ribbon (True Over-Under 3D Interlacing!) */}
      <SafeBox showGuides={props.showGuides}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", marginTop: -44 }}>
          {letters.map((ch, idx) => renderGlyph(ch, idx, true))}
        </div>
        <div
          style={{
            marginTop: 140,
            font: `600 28px/1 ${BODY}`,
            letterSpacing: 10,
            color: ADVENT_HOPE.CREAM_SOFT,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 36) / 24)),
          }}
        >
          {props.caption}
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-03: THREE-PANEL ACCORDION TORN-RAG TRIPTYCH (3 SERMON MOVEMENTS)
// ═════════════════════════════════════════════════════════════════════════════

export const AH03Schema = z.object({
  kicker: z.string().default("ISAIAH 9:6 · PRINCE OF PEACE"),
  panels: z
    .array(z.object({ word: z.string(), script: z.string(), note: z.string() }))
    .default([
      { word: "STILL", script: "in the storm", note: "Peace with God" },
      { word: "WHOLE", script: "nothing missing", note: "Peace within us" },
      { word: "SENT", script: "into the world", note: "Peace between us" },
    ]),
  showGuides: z.boolean().default(false),
});

export const AH03_AccordionTriptychPanels: React.FC<z.infer<typeof AH03Schema>> = (raw) => {
  const props = AH03Schema.parse(raw);
  const { height, fps } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  // Middle panel is a full-height torn Warm-Cream rag strip separating Left & Right Burnt-Orange wings!
  const midLeftX = safe.left + safe.width * 0.33;
  const midRightX = safe.left + safe.width * 0.67;
  const unfold = holdOnly
    ? 1
    : spring({ frame: frame - 6, fps, config: { damping: 14, stiffness: 95 } });

  const curL = interpolate(unfold, [0, 1], [safe.left + safe.width * 0.5, midLeftX]);
  const curR = interpolate(unfold, [0, 1], [safe.left + safe.width * 0.5, midRightX]);

  const leftEdge = buildLivingTornEdge(curL, -12, curL, height + 12, t, 31, 44, 14);
  const rightEdge = buildLivingTornEdge(curR, height + 12, curR, -12, t, 47, 44, 14);

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={14} seed={103}>
      {unfold > 0.03 && (
        <TornRagSheet
          tone="cream"
          poly={[...leftEdge, ...rightEdge]}
          tornEdges={[leftEdge, rightEdge]}
        />
      )}

      <SafeBox showGuides={props.showGuides} style={{ justifyContent: "space-between", padding: "18px 0" }}>
        <div style={{ height: 24 }} />

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", width: "100%", alignItems: "center" }}>
          {props.panels.slice(0, 3).map((pn, idx) => {
            const onCream = idx === 1;
            const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - (12 + idx * 12)) / 24));
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  padding: "0 18px",
                  opacity: p,
                  transform: `translateY(${((1 - p) * 24).toFixed(1)}px)`,
                }}
              >
                <div
                  style={{
                    font: `600 19px/1 ${BODY}`,
                    letterSpacing: 3.2,
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    color: onCream ? ADVENT_HOPE.TERRACOTTA : ADVENT_HOPE.CREAM_SOFT,
                    marginBottom: 20,
                  }}
                >
                  0{idx + 1} · {pn.note}
                </div>
                <StaggerGloock
                  word={pn.word}
                  size={86}
                  color={onCream ? ADVENT_HOPE.ORANGE : ADVENT_HOPE.CREAM}
                  seed={idx * 7 + 3}
                  delay={14 + idx * 12}
                />
                <HopeScript size={54} onCream={onCream} delay={28 + idx * 12} style={{ marginTop: 14 }}>
                  {pn.script}
                </HopeScript>
              </div>
            );
          })}
        </div>

        <div style={{ height: 18 }} />
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-04: LIVING TORN-PAPER HIGHLIGHTER SWATCH ON WORD-FOR-WORD SCRIPTURE
// ═════════════════════════════════════════════════════════════════════════════

export const AH04Schema = z.object({
  leadText: z.string().default("Peace I leave with you; my peace I give to you."),
  highlightedClause: z.string().default("Not as the world gives do I give to you."),
  tailText: z.string().default("Let not your hearts be troubled, neither let them be afraid."),
  reference: z.string().default("John 14:27"),
  showGuides: z.boolean().default(false),
});

export const AH04_TornSwatchScripture: React.FC<z.infer<typeof AH04Schema>> = (raw) => {
  const props = AH04Schema.parse(raw);
  const { fps } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const textEnter = holdOnly ? 1 : easeOutCubic(clamp01((frame - 6) / 26));
  const swatchSweep = holdOnly
    ? 1
    : spring({ frame: frame - 36, fps, config: { damping: 14, stiffness: 95 } });

  // Organic torn burnt-orange paper strip behind the key middle sentence
  const swW = 900;
  const swH = 82;
  const topPts = buildLivingTornEdge(6, 6, swW - 6, 6, t, 61, 34, 8);
  const botPts = buildLivingTornEdge(swW - 6, swH - 6, 6, swH - 6, t, 73, 34, 8);
  const swatchD = `M ${[...topPts, ...botPts].map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")} Z`;

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={12} seed={104}>
      <SafeBox showGuides={props.showGuides} style={{ gap: 14 }}>
        <div
          style={{
            font: `500 46px/1.32 ${BODY}`,
            color: ADVENT_HOPE.TERRACOTTA,
            maxWidth: 960,
            opacity: textEnter,
          }}
        >
          “{props.leadText}
        </div>

        {/* Key Clause Highlighted by a Hand-Torn Burnt-Orange Rag Paper Strip! */}
        <div style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "12px 34px" }}>
          <svg
            width={swW}
            height={swH}
            viewBox={`0 0 ${swW} ${swH}`}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              clipPath: `inset(-15% ${(100 - swatchSweep * 100).toFixed(1)}% -15% -5%)`,
              filter: "drop-shadow(0 6px 12px rgba(90, 20, 0, 0.24))",
              pointerEvents: "none",
            }}
            preserveAspectRatio="none"
          >
            <path d={swatchD} fill={ADVENT_HOPE.ORANGE} />
          </svg>
          <span
            style={{
              position: "relative",
              font: `600 48px/1.2 ${BODY}`,
              color: swatchSweep > 0.45 ? ADVENT_HOPE.CREAM : ADVENT_HOPE.TERRACOTTA,
              opacity: textEnter,
            }}
          >
            {props.highlightedClause}
          </span>
        </div>

        <div
          style={{
            font: `500 46px/1.32 ${BODY}`,
            color: ADVENT_HOPE.TERRACOTTA,
            maxWidth: 960,
            opacity: textEnter,
          }}
        >
          {props.tailText}”
        </div>

        <div
          style={{
            marginTop: 18,
            font: `600 26px/1 ${BODY}`,
            letterSpacing: 8,
            textTransform: "uppercase",
            color: ADVENT_HOPE.ORANGE,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 44) / 22)),
          }}
        >
          {props.reference}
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-05: CATHEDRAL GOLD PENDULUM — ANXIOUS HURRY SLOWING INTO REST
// ═════════════════════════════════════════════════════════════════════════════

export const AH05Schema = z.object({
  script: z.string().default("Be still, and know"),
  statement: z.string().default("Peace isn’t a slower calendar. It’s a steadier anchor."),
  reference: z.string().default("PSALM 46:10"),
  showGuides: z.boolean().default(false),
});

export const AH05_CathedralPendulumAnchor: React.FC<z.infer<typeof AH05Schema>> = (raw) => {
  const props = AH05Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  // During entrance, rapid anxious swing damps smoothly into an unhurried periodic cathedral swing
  const calmFactor = holdOnly ? 1 : easeOutCubic(clamp01(frame / 75));
  const fastOsc = Math.sin(frame * 0.34) * (1 - calmFactor) * 24;
  const calmOsc = Math.sin(TAU * t * 2) * 8.5;
  const angleDeg = fastOsc + calmOsc;

  const pivotX = safe.left + 125;
  const pivotY = -20;
  const rodLen = 495;

  const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - 14) / 28));

  return (
    <AdventHopeBG tone="orange" sparkles={14} seed={105}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Engraved Gold Tempo Arc Marks around Pendulum Bob */}
        <path
          d={`M ${(pivotX - 135).toFixed(1)} 452 A ${rodLen} ${rodLen} 0 0 0 ${(pivotX + 135).toFixed(1)} 452`}
          fill="none"
          stroke={ADVENT_HOPE.GOLD}
          strokeWidth={1.6}
          strokeDasharray="4 8"
          opacity={0.48}
        />
        <line x1={pivotX} y1={465} x2={pivotX} y2={520} stroke={ADVENT_HOPE.GOLD} strokeWidth={2} opacity={0.55} />

        {/* Swinging Gold Pendulum Rod & 4-Point Bethlehem Star Plumb-Bob */}
        <g transform={`translate(${pivotX} ${pivotY}) rotate(${angleDeg.toFixed(2)})`}>
          <line x1={0} y1={0} x2={0} y2={rodLen} stroke={ADVENT_HOPE.GOLD} strokeWidth={3} />
          <circle cx={0} cy={rodLen} r={44} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={2.5} />
          <circle cx={0} cy={rodLen} r={34} fill="rgba(246, 226, 168, 0.16)" />
          <HopeSparkle x={0} y={rodLen} r={36} o={0.96} />
        </g>
      </svg>

      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div style={{ width: "70%", textAlign: "left", paddingLeft: 18 }}>
          <HopeScript size={76} delay={6}>
            {props.script}
          </HopeScript>
          <div
            style={{
              font: `400 62px/1.16 ${DISPLAY}`,
              color: ADVENT_HOPE.CREAM,
              marginTop: 8,
              opacity: p,
              transform: `translateY(${((1 - p) * 20).toFixed(1)}px)`,
            }}
          >
            {props.statement}
          </div>
          <div
            style={{
              marginTop: 24,
              font: `600 26px/1 ${BODY}`,
              letterSpacing: 8,
              color: ADVENT_HOPE.CREAM_SOFT,
              opacity: p,
            }}
          >
            {props.reference}
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-06: RISING GOLDEN PAPER-CUT DAYSPRING OVER TORN CREAM HORIZON (LUKE 1:78–79)
// ═════════════════════════════════════════════════════════════════════════════

export const AH06Schema = z.object({
  topScript: z.string().default("The Dayspring from on high"),
  body: z
    .string()
    .default(
      "“whereby the sunrise shall visit us from on high to give light to those who sit in darkness and in the shadow of death, to guide our feet into the way of peace.”"
    ),
  reference: z.string().default("LUKE 1:78–79"),
  showGuides: z.boolean().default(false),
});

export const AH06_PaperSunburstDayspring: React.FC<z.infer<typeof AH06Schema>> = (raw) => {
  const props = AH06Schema.parse(raw);
  const { width, height, fps } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const rise = holdOnly
    ? 1
    : spring({ frame: frame - 4, fps, config: { damping: 15, stiffness: 80 } });

  const horizonY = 305;
  const sunX = width * 0.5;
  const sunY = interpolate(rise, [0, 1], [horizonY + 140, horizonY + 12]);
  const slowRot = Math.sin(TAU * t) * 4;

  const horizonEdge = buildLivingTornEdge(-20, horizonY, width + 20, horizonY, t, 83, 68, 16);

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={14} seed={106}>
      {/* Golden Paper-Cut Sunburst Rays Rising Behind the Torn Cream Horizon */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <g transform={`translate(${sunX} ${sunY.toFixed(1)}) rotate(${slowRot.toFixed(2)})`} opacity={rise}>
          {Array.from({ length: 19 }, (_, i) => {
            const deg = -90 + (i - 9) * 10.5;
            return (
              <polygon
                key={i}
                points="-7,0 0,-360 7,0"
                fill={ADVENT_HOPE.GOLD}
                opacity={i % 2 === 0 ? 0.52 : 0.26}
                transform={`rotate(${deg})`}
              />
            );
          })}
          <circle r={118} fill={ADVENT_HOPE.GOLD_BRIGHT} opacity={0.92} />
          <HopeSparkle x={0} y={-44} r={52} o={0.95} color={ADVENT_HOPE.CREAM} />
        </g>
      </svg>

      {/* Foreground Torn Warm-Cream Horizon Sheet */}
      <TornRagSheet
        tone="cream"
        poly={[...horizonEdge, [width + 20, height + 20], [-20, height + 20]]}
        tornEdges={[horizonEdge]}
      />

      <SafeBox showGuides={props.showGuides} style={{ justifyContent: "space-between", padding: "12px 0 18px" }}>
        {/* Upper Burnt-Orange Sky Header */}
        <div style={{ paddingTop: 6 }}>
          <HopeScript size={74} delay={10}>
            {props.topScript}
          </HopeScript>
        </div>

        {/* Lower Sunlit Cream Horizon Scripture */}
        <div style={{ paddingTop: 52 }}>
          <div
            style={{
              font: `500 39px/1.28 ${BODY}`,
              color: ADVENT_HOPE.TERRACOTTA,
              maxWidth: 980,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 22) / 28)),
            }}
          >
            {props.body}
          </div>
          <div
            style={{
              marginTop: 14,
              font: `600 25px/1 ${BODY}`,
              letterSpacing: 8,
              color: ADVENT_HOPE.ORANGE,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 36) / 22)),
            }}
          >
            {props.reference}
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-07: THREE-LAYER DIAGONAL STEPPED RAG-PAPER CASCADE (INCARNATION DESCENT)
// ═════════════════════════════════════════════════════════════════════════════

export const AH07Schema = z.object({
  beat1Word: z.string().default("THRONE"),
  beat1Script: z.string().default("of heaven"),
  beat2Word: z.string().default("MANGER"),
  beat2Script: z.string().default("of wood & straw"),
  beat3Word: z.string().default("WITH US"),
  beat3Script: z.string().default("forever"),
  showGuides: z.boolean().default(false),
});

export const AH07_SteppedRagCascade: React.FC<z.infer<typeof AH07Schema>> = (raw) => {
  const props = AH07Schema.parse(raw);
  const { width, height, fps } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const s1 = holdOnly ? 1 : spring({ frame: frame - 10, fps, config: { damping: 14, stiffness: 95 } });
  const s2 = holdOnly ? 1 : spring({ frame: frame - 26, fps, config: { damping: 14, stiffness: 95 } });

  const off1 = (1 - s1) * 900;
  const off2 = (1 - s2) * 900;

  // Middle diagonal Warm-Cream rag layer
  const seam1 = buildLivingTornEdge(830 + off1, -20, 610 + off1, height + 20, t, 91, 46, 16);
  // Rightmost diagonal Burnt-Orange rag layer overlapping the Cream sheet!
  const seam2 = buildLivingTornEdge(1280 + off2, -20, 1060 + off2, height + 20, t, 107, 46, 16);

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={10} seed={107}>
      {/* Layer 2: Diagonal Warm-Cream Rag Sheet */}
      <TornRagSheet
        tone="cream"
        poly={[...seam1, [width + 40 + off1, height + 20], [width + 40 + off1, -20]]}
        tornEdges={[seam1]}
      />
      {/* Layer 3: Diagonal Burnt-Orange Rag Sheet */}
      <TornRagSheet
        tone="orange"
        poly={[...seam2, [width + 40 + off2, height + 20], [width + 40 + off2, -20]]}
        tornEdges={[seam2]}
      />

      <SafeBox showGuides={props.showGuides} style={{ position: "relative" }}>
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
          {/* Step 1: Upper-Left on Burnt-Orange */}
          <div style={{ position: "absolute", left: 0, top: 34, width: 320, textAlign: "center" }}>
            <StaggerGloock word={props.beat1Word} size={68} color={ADVENT_HOPE.CREAM} seed={2} delay={2} />
            <HopeScript size={50} delay={14} style={{ marginTop: 6 }}>
              {props.beat1Script}
            </HopeScript>
          </div>

          {/* Step 2: Center on Warm Cream */}
          <div style={{ position: "absolute", left: 345, top: 196, width: 336, textAlign: "center" }}>
            <StaggerGloock word={props.beat2Word} size={74} color={ADVENT_HOPE.ORANGE} seed={6} delay={18} />
            <HopeScript size={52} onCream delay={30} style={{ marginTop: 6 }}>
              {props.beat2Script}
            </HopeScript>
          </div>

          {/* Step 3: Lower-Right on Burnt-Orange */}
          <div style={{ position: "absolute", right: 0, bottom: 38, width: 330, textAlign: "center" }}>
            <StaggerGloock word={props.beat3Word} size={72} color={ADVENT_HOPE.CREAM} seed={11} delay={34} />
            <HopeScript size={54} delay={46} style={{ marginTop: 6 }}>
              {props.beat3Script}
            </HopeScript>
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-08: TIPPING GOLD BALANCE SCALE — HIS GOVERNMENT OUTWEIGHS OUR WORRY
// ═════════════════════════════════════════════════════════════════════════════

export const AH08Schema = z.object({
  lightLabel: z.string().default("every anxious what-if"),
  heavyWord: z.string().default("HIS PEACE"),
  heavyScript: z.string().default("upon His shoulder"),
  caption: z.string().default("“Of the increase of his government and of peace there will be no end.” — Isaiah 9:7"),
  showGuides: z.boolean().default(false),
});

export const AH08_TippingBalanceScale: React.FC<z.infer<typeof AH08Schema>> = (raw) => {
  const props = AH08Schema.parse(raw);
  const { fps } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const tip = holdOnly
    ? 1
    : spring({ frame: frame - 18, fps, config: { damping: 11, stiffness: 90, mass: 1.1 } });

  const tiltDeg = interpolate(tip, [0, 1], [-4, 11.5]) + Math.sin(TAU * t) * 0.7;
  const tiltRad = (tiltDeg * Math.PI) / 180;
  const armR = 320;
  const cx = safe.width * 0.5;
  const cy = 194;

  const lx = cx - Math.cos(tiltRad) * armR;
  const ly = cy - Math.sin(tiltRad) * armR;
  const rx = cx + Math.cos(tiltRad) * armR;
  const ry = cy + Math.sin(tiltRad) * armR;

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={14} seed={108}>
      <SafeBox showGuides={props.showGuides} style={{ position: "relative", justifyContent: "flex-end" }}>
        <svg
          width={safe.width}
          height={safe.height}
          style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}
        >
          {/* Central Fulcrum Pedestal */}
          <line x1={cx} y1={cy} x2={cx} y2={382} stroke={ADVENT_HOPE.TERRACOTTA} strokeWidth={3.5} />
          <line x1={cx - 72} y1={382} x2={cx + 72} y2={382} stroke={ADVENT_HOPE.TERRACOTTA} strokeWidth={4} />
          <HopeSparkle x={cx} y={cy} r={28} o={0.95} color={ADVENT_HOPE.ORANGE} />

          {/* Tilting Balance Beam */}
          <line x1={lx} y1={ly} x2={rx} y2={ry} stroke={ADVENT_HOPE.ORANGE} strokeWidth={4.5} strokeLinecap="round" />

          {/* Left Feather-Light Pan */}
          <line x1={lx} y1={ly} x2={lx - 92} y2={ly + 74} stroke="rgba(200, 130, 72, 0.55)" strokeWidth={1.5} />
          <line x1={lx} y1={ly} x2={lx + 92} y2={ly + 74} stroke="rgba(200, 130, 72, 0.55)" strokeWidth={1.5} />
          <path
            d={`M ${lx - 108} ${ly + 74} Q ${lx} ${ly + 96} ${lx + 108} ${ly + 74}`}
            fill="none"
            stroke={ADVENT_HOPE.TERRACOTTA}
            strokeWidth={3}
          />

          {/* Right Heavy Grounded Pan Cradling Underneath HIS PEACE */}
          <line x1={rx} y1={ry} x2={rx - 156} y2={ry + 114} stroke="rgba(200, 130, 72, 0.5)" strokeWidth={1.6} />
          <line x1={rx} y1={ry} x2={rx + 156} y2={ry + 114} stroke="rgba(200, 130, 72, 0.5)" strokeWidth={1.6} />
          <path
            d={`M ${rx - 170} ${ry + 114} Q ${rx} ${ry + 142} ${rx + 170} ${ry + 114}`}
            fill="none"
            stroke={ADVENT_HOPE.ORANGE}
            strokeWidth={4.5}
          />
          <HopeBurst x={rx} y={ry + 85} at={24} n={14} spread={200} color={ADVENT_HOPE.ORANGE} />
        </svg>

        {/* Left Pan Label (Resting Cleanly Inside Left Scale Bowl, Clear of Beam!) */}
        <div
          style={{
            position: "absolute",
            left: lx - 175,
            top: ly + 28,
            width: 350,
            textAlign: "center",
            font: `500 32px/1.15 ${BODY}`,
            fontStyle: "italic",
            color: "rgba(122, 42, 16, 0.72)",
          }}
        >
          {props.lightLabel}
        </div>

        {/* Right Pan Monumental Weight (`HIS PEACE` sitting cleanly inside the Right Pan Cradle!) */}
        <div
          style={{
            position: "absolute",
            left: rx - 230,
            top: ry + 26,
            width: 460,
            textAlign: "center",
          }}
        >
          <StaggerGloock word={props.heavyWord} size={74} color={ADVENT_HOPE.ORANGE} seed={9} delay={16} dropPhysics />
          <HopeScript size={46} onCream delay={34} style={{ marginTop: 18 }}>
            {props.heavyScript}
          </HopeScript>
        </div>

        {/* Grounded Scripture Footer */}
        <div
          style={{
            font: `500 33px/1.3 ${BODY}`,
            color: ADVENT_HOPE.TERRACOTTA,
            paddingBottom: 14,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 36) / 24)),
          }}
        >
          {props.caption}
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-09: ROTATING GOLD CAROL MEDALLION SEAL + ASYMMETRIC PASTORAL QUOTE
// ═════════════════════════════════════════════════════════════════════════════

export const AH09Schema = z.object({
  ringText: z.string().default("PEACE ON EARTH · MILD HE LAYS HIS GLORY BY · "),
  authorScript: z.string().default("Dietrich Bonhoeffer"),
  quote: z
    .string()
    .default("“Advent means waiting in confidence for the One who has already entered the room.”"),
  showGuides: z.boolean().default(false),
});

export const AH09_RotaryCarolSealQuote: React.FC<z.infer<typeof AH09Schema>> = (raw) => {
  const props = AH09Schema.parse(raw);
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();
  const uid = React.useId().replace(/:/g, "");
  const ringId = `seal-ring-${uid}`;

  const enter = holdOnly ? 1 : easeOutCubic(clamp01((frame - 8) / 28));
  const rotDeg = t * 360;

  return (
    <AdventHopeBG tone="orange" sparkles={14} seed={109}>
      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 36,
        }}
      >
        {/* Left 29%: Rotating Engraved Gold Carol Medallion */}
        <div style={{ width: 280, height: 280, flexShrink: 0, opacity: enter }}>
          <svg width={280} height={280} viewBox="0 0 280 280">
            <defs>
              <path
                id={ringId}
                d="M 140,140 m -102,0 a 102,102 0 1,1 204,0 a 102,102 0 1,1 -204,0"
              />
            </defs>
            <circle cx={140} cy={140} r={126} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={2} opacity={0.75} />
            <circle cx={140} cy={140} r={78} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={1.6} opacity={0.65} />
            <g transform={`rotate(${rotDeg.toFixed(2)} 140 140)`}>
              <text
                fill={ADVENT_HOPE.GOLD_BRIGHT}
                style={{ font: `600 16.5px/1 ${BODY}`, letterSpacing: "0.23em" }}
              >
                <textPath href={`#${ringId}`}>{props.ringText}</textPath>
              </text>
            </g>
            <HopeSparkle x={140} y={140} r={54} o={0.95} />
          </svg>
        </div>

        {/* Right 68%: Flush-Left Gold Author Script & Monumental Gloock Quote */}
        <div style={{ flex: 1, textAlign: "left" }}>
          <HopeScript size={74} delay={6}>
            {props.authorScript}
          </HopeScript>
          <div
            style={{
              font: `400 54px/1.18 ${DISPLAY}`,
              color: ADVENT_HOPE.CREAM,
              marginTop: 10,
              opacity: enter,
              transform: `translateY(${((1 - enter) * 18).toFixed(1)}px)`,
            }}
          >
            {props.quote}
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-10: EXPANDING GOLDEN STILL-WATER INK RIPPLES + PASTORAL QUESTIONS
// ═════════════════════════════════════════════════════════════════════════════

export const AH10Schema = z.object({
  script: z.string().default("Questions"),
  question: z
    .string()
    .default(
      "Where have you been trying to manufacture peace by control, instead of receiving it from Christ’s presence?"
    ),
  showGuides: z.boolean().default(false),
});

export const AH10_StillWaterRippleQuestions: React.FC<z.infer<typeof AH10Schema>> = (raw) => {
  const props = AH10Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const enter = holdOnly ? 1 : easeOutCubic(clamp01((frame - 10) / 28));
  const originX = 310;
  const originY = height * 0.5;

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={10} seed={110}>
      {/* Concentric Golden-Terracotta Still-Water Ripples Expanding Gently Across Cream Rag */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {Array.from({ length: 7 }, (_, i) => {
          const phase = (t + i / 7) % 1;
          const rx = 70 + phase * 620;
          const ry = 48 + phase * 380;
          const alpha = Math.sin(Math.PI * phase) * 0.28 * enter;
          return (
            <ellipse
              key={i}
              cx={originX}
              cy={originY}
              rx={rx}
              ry={ry}
              fill="none"
              stroke={i % 2 === 0 ? ADVENT_HOPE.ORANGE : "#d69442"}
              strokeWidth={2}
              opacity={alpha}
            />
          );
        })}
        <DrawPath
          d={`M ${originX - 48} ${originY} H ${originX + 48}`}
          progress={enter}
          stroke={ADVENT_HOPE.ORANGE}
          strokeWidth={2}
          opacity={0.45}
        />
        <HopeSparkle x={originX} y={originY} r={28} o={0.82 * enter} color={ADVENT_HOPE.ORANGE} />
      </svg>

      <SafeBox showGuides={props.showGuides}>
        <HopeScript size={78} onCream delay={4} style={{ marginBottom: 10 }}>
          {props.script}
        </HopeScript>
        <div
          style={{
            font: `400 54px/1.2 ${DISPLAY}`,
            color: ADVENT_HOPE.ORANGE,
            maxWidth: 980,
            opacity: enter,
            transform: `translateY(${((1 - enter) * 18).toFixed(1)}px)`,
          }}
        >
          {props.question}
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

export const ADVENT_HOPE_10_VARIATIONS = [
  { id: "AH-01-Torn-Aperture-Peace", comp: AH01_TornAperturePeace, schema: AH01Schema },
  { id: "AH-02-Interlaced-Gloria-Ribbon", comp: AH02_InterlacedGloriaRibbon, schema: AH02Schema },
  { id: "AH-03-Accordion-Triptych-Panels", comp: AH03_AccordionTriptychPanels, schema: AH03Schema },
  { id: "AH-04-Torn-Swatch-Scripture", comp: AH04_TornSwatchScripture, schema: AH04Schema },
  { id: "AH-05-Cathedral-Pendulum-Anchor", comp: AH05_CathedralPendulumAnchor, schema: AH05Schema },
  { id: "AH-06-Paper-Sunburst-Dayspring", comp: AH06_PaperSunburstDayspring, schema: AH06Schema },
  { id: "AH-07-Stepped-Rag-Cascade", comp: AH07_SteppedRagCascade, schema: AH07Schema },
  { id: "AH-08-Tipping-Balance-Scale", comp: AH08_TippingBalanceScale, schema: AH08Schema },
  { id: "AH-09-Rotary-Carol-Seal-Quote", comp: AH09_RotaryCarolSealQuote, schema: AH09Schema },
  { id: "AH-10-Still-Water-Ripple-Questions", comp: AH10_StillWaterRippleQuestions, schema: AH10Schema },
] as const;
