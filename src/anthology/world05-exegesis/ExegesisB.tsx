import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import rough from "roughjs";
import { evolvePath } from "@remotion/paths";
import { GoldFoilText, PaperPrintOverlay } from "../../core/Materials";
import { SafeBox } from "../../core/SafeBox";
import {
  FPS,
  SAFE,
  SAMPLE_FRAMES,
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  pr,
  useTimeline,
} from "../../core/constants";
import {
  BaselineGlide,
  KerningSettle,
  RoughAnnotation,
} from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #26 · EXE-26-Synoptic-Eusebian-Harmony
// Matthew 3:16–17 ∥ Mark 1:10–11 ∥ Luke 3:21–22 (Baptism of Jesus)
// Monastic Eusebian Canon Table aesthetic: Romanesque blind-arcade canon arches
// in outer wings (x < 415, x > 1485), 3-column Synoptic Gospel comparison inside
// SafeBox (1026×560) with Newsreader 24px body copy, seeded roughjs saffron brush
// highlighters (multiply blend) sweeping across Triple Tradition lines linked by
// dotted walnut gutter threads, and terracotta RoughAnnotation brackets around
// Mark's violent σχιζομένους ("being torn open") and Luke's prayer/bodily form.
// ═══════════════════════════════════════════════════════════════════════════════

const EXE26_PALETTE = {
  folioIvory: "#F2ECE0",
  folioShade: "#E7DEC9",
  espressoInk: "#1F1A17",
  walnutRule: "#8A755E",
  saffronWash: "#F4D57E",
  terracotta: "#B8492D",
} as const;

const EXPO_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * Decorative Romanesque Eusebian blind-arcade canon table framing the outer wings
 * strictly within x < 415 (left wing) and x > 1485 (right wing), with zero text.
 */
const EusebianWingArcade: React.FC<{
  side: "left" | "right";
  drawP: number;
}> = ({ side, drawP }) => {
  const x0 = side === "left" ? 54 : 1502;
  const totalW = 344; // [54..398] (< 415) or [1502..1846] (> 1485)
  const bayW = totalW / 3;
  const cx = x0 + totalW / 2;
  const topY = 92;
  const springY = 236;
  const baseY = 612;

  // Outer overarching Romanesque tympanum vault
  const outerArchD = `M ${x0} ${baseY} L ${x0} ${springY} A ${totalW / 2} ${totalW / 2} 0 0 1 ${x0 + totalW} ${springY} L ${x0 + totalW} ${baseY}`;
  const innerArchD = `M ${x0 + 10} ${baseY - 10} L ${x0 + 10} ${springY} A ${totalW / 2 - 10} ${totalW / 2 - 10} 0 0 1 ${x0 + totalW - 10} ${springY} L ${x0 + totalW - 10} ${baseY - 10}`;

  const outerEv = evolvePath(clamp01(drawP), outerArchD);
  const innerEv = evolvePath(clamp01((drawP - 0.12) / 0.88), innerArchD);

  return (
    <g opacity={0.56}>
      {/* Outer Romanesque encompassing arch */}
      <path
        d={outerArchD}
        fill="none"
        stroke={EXE26_PALETTE.walnutRule}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeDasharray={outerEv.strokeDasharray}
        strokeDashoffset={outerEv.strokeDashoffset}
      />
      {drawP > 0.12 && (
        <path
          d={innerArchD}
          fill="none"
          stroke={EXE26_PALETTE.walnutRule}
          strokeWidth={1.1}
          opacity={0.72}
          strokeDasharray={innerEv.strokeDasharray}
          strokeDashoffset={innerEv.strokeDashoffset}
        />
      )}

      {/* Tympanum sacred geometric rosette medallion */}
      <g
        transform={`translate(${cx} ${topY + 62})`}
        opacity={clamp01((drawP - 0.25) * 1.8)}
      >
        <circle
          r={26}
          fill="none"
          stroke={EXE26_PALETTE.walnutRule}
          strokeWidth={1.3}
        />
        <circle
          r={19}
          fill="none"
          stroke={EXE26_PALETTE.walnutRule}
          strokeWidth={0.9}
          strokeDasharray="3 3"
        />
        <line x1={-15} y1={0} x2={15} y2={0} stroke={EXE26_PALETTE.terracotta} strokeWidth={1.3} opacity={0.65} />
        <line x1={0} y1={-15} x2={0} y2={15} stroke={EXE26_PALETTE.terracotta} strokeWidth={1.3} opacity={0.65} />
        <circle r={4} fill={EXE26_PALETTE.walnutRule} opacity={0.6} />
      </g>

      {/* Three inner Eusebian canon bays + foliate capitals + manuscript horizontal rulings */}
      {[0, 1, 2].map((b) => {
        const bx0 = x0 + 12 + b * ((totalW - 24) / 3);
        const bw = (totalW - 24) / 3;
        const bcx = bx0 + bw / 2;
        const baySpring = 258;
        const bayD = `M ${bx0} ${baseY - 12} L ${bx0} ${baySpring} A ${bw / 2} ${bw / 2} 0 0 1 ${bx0 + bw} ${baySpring} L ${bx0 + bw} ${baseY - 12}`;
        const bayP = clamp01((drawP - 0.18 - b * 0.08) / 0.72);
        const bayEv = evolvePath(bayP, bayD);

        return (
          <g key={b}>
            {bayP > 0.01 && (
              <path
                d={bayD}
                fill="none"
                stroke={EXE26_PALETTE.walnutRule}
                strokeWidth={1.35}
                strokeDasharray={bayEv.strokeDasharray}
                strokeDashoffset={bayEv.strokeDashoffset}
              />
            )}
            {/* Romanesque abacus & cushion capital ticks */}
            <g opacity={bayP}>
              <line
                x1={bx0 - 4}
                y1={baySpring}
                x2={bx0 + 6}
                y2={baySpring}
                stroke={EXE26_PALETTE.walnutRule}
                strokeWidth={2}
              />
              <line
                x1={bx0 + bw - 6}
                y1={baySpring}
                x2={bx0 + bw + 4}
                y2={baySpring}
                stroke={EXE26_PALETTE.walnutRule}
                strokeWidth={2}
              />
              {/* Subtle monastic folio ruling ticks inside blind bay */}
              {Array.from({ length: 13 }, (_, r) => {
                const ry = baySpring + 26 + r * 24;
                return (
                  <line
                    key={r}
                    x1={bx0 + 10}
                    y1={ry}
                    x2={bx0 + bw - 10}
                    y2={ry}
                    stroke={EXE26_PALETTE.walnutRule}
                    strokeWidth={0.8}
                    opacity={r % 4 === 0 ? 0.42 : 0.22}
                  />
                );
              })}
              <circle cx={bcx} cy={baySpring - 12} r={2.4} fill={EXE26_PALETTE.walnutRule} opacity={0.55} />
            </g>
          </g>
        );
      })}

      {/* Base plinth & manuscript pricking margin dots */}
      <line
        x1={x0 - 8}
        y1={baseY}
        x2={x0 + totalW + 8}
        y2={baseY}
        stroke={EXE26_PALETTE.walnutRule}
        strokeWidth={1.8}
        opacity={drawP}
      />
      {Array.from({ length: 16 }, (_, k) => {
        const py = 120 + k * 31;
        const px = side === "left" ? x0 - 16 : x0 + totalW + 16;
        return (
          <circle
            key={k}
            cx={px}
            cy={py}
            r={1.5}
            fill={EXE26_PALETTE.walnutRule}
            opacity={0.45 * drawP}
          />
        );
      })}
    </g>
  );
};

/**
 * Deterministic seeded roughjs translucent saffron brush highlighter bar
 * sweeping left-to-right with multiply blend mode.
 */
const SaffronBrushBar: React.FC<{
  uid: string;
  width: number;
  height: number;
  progress: number;
  seed: number;
  style?: React.CSSProperties;
}> = ({ uid, width, height, progress, seed, style }) => {
  const p = clamp01(progress);

  const brushPaths = React.useMemo(() => {
    const gen = rough.generator();
    const rect = gen.rectangle(2, 3, width - 4, height - 6, {
      seed,
      roughness: 1.15,
      bowing: 1.2,
      fill: EXE26_PALETTE.saffronWash,
      fillStyle: "solid",
      stroke: "none",
    });
    const edge = gen.line(4, height - 3, width - 4, height - 4, {
      seed: seed + 17,
      roughness: 1.1,
      stroke: "#E2BE5A",
      strokeWidth: 1.4,
    });
    return {
      fillPaths: gen.toPaths(rect),
      edgePaths: gen.toPaths(edge),
    };
  }, [width, height, seed]);

  if (p <= 0.002) return null;
  const clipId = `${uid}-saffron-clip-${seed}`;

  return (
    <svg
      width={width}
      height={height}
      style={{
        position: "absolute",
        pointerEvents: "none",
        mixBlendMode: "multiply",
        overflow: "visible",
        ...style,
      }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={-4} width={width * p} height={height + 8} rx={4} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {brushPaths.fillPaths.map((fp, i) => (
          <path
            key={`f-${i}`}
            d={fp.d}
            fill={EXE26_PALETTE.saffronWash}
            opacity={0.76}
          />
        ))}
        {brushPaths.edgePaths.map((ep, i) => (
          <path
            key={`e-${i}`}
            d={ep.d}
            fill="none"
            stroke="#D9B14A"
            strokeWidth={1.3}
            opacity={0.55}
          />
        ))}
      </g>
    </svg>
  );
};

export const Exe26SynopticEusebianHarmony: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // 0–1.0s (frames 0..30): Romanesque arches and walnut column rules draw down
  const ruleDrawP = easeOutCubic(clamp01(sec / 1.0));

  // 1.1–2.4s (frames 33..72): Saffron Triple Tradition brush bars sweep horizontally across all 3 columns
  const sweepRow1 = interpolate(frame, [33, 54], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EXPO_OUT,
  });
  const sweepRow2 = interpolate(frame, [41, 63], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EXPO_OUT,
  });
  const sweepRow3 = interpolate(frame, [49, 72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EXPO_OUT,
  });

  // Subtle breathing ambient folio warmth during 7s hold
  const breath = 0.5 + 0.5 * Math.sin(TAU * t);

  // Column geometry inside SafeBox (1026px wide = 3 * 330px + 2 * 18px gutters)
  const COL_W = 330;
  const GUTTER_W = 18;
  const COL_STARTS = [0, COL_W + GUTTER_W, 2 * (COL_W + GUTTER_W)] as const; // 0, 348, 696
  const RULE_XS = [COL_W + GUTTER_W / 2, 2 * COL_W + 1.5 * GUTTER_W] as const; // 339, 687

  // Row top offsets within the 446px comparative table body
  const PEDIMENT_H = 54;
  const ROW1_TOP = 60;
  const ROW1_H = 104;
  const ROW2_TOP = 170;
  const ROW2_H = 114;
  const ROW3_TOP = 290;
  const ROW3_H = 148;
  const TABLE_H = 444;

  const GOSPEL_COLS = [
    {
      canonSec: "§ XIV",
      title: "MATTHEW 3:16–17",
    },
    {
      canonSec: "§ IV",
      title: "MARK 1:10–11",
    },
    {
      canonSec: "§ XIII",
      title: "LUKE 3:21–22",
    },
  ] as const;

  const bodyTextStyle: React.CSSProperties = {
    fontFamily: FOUNDRY_FONTS.NEWSREADER,
    fontVariationSettings: '"opsz" 24, "wght" 430',
    fontSize: 24,
    lineHeight: 1.33,
    color: EXE26_PALETTE.espressoInk,
    textAlign: "left",
    position: "relative",
    zIndex: 2,
  };

  const uniqueItalicStyle: React.CSSProperties = {
    fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
    fontVariationSettings: '"opsz" 24, "wght" 560',
    fontStyle: "italic",
    color: EXE26_PALETTE.terracotta,
  };

  // Helper calculating per-column horizontal sweep slice (0..1 across Col 0 -> Col 1 -> Col 2)
  const colSweep = (globalP: number, colIdx: number) =>
    clamp01((globalP - colIdx * 0.22) / 0.56);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: EXE26_PALETTE.folioIvory,
        overflow: "hidden",
      }}
    >
      {/* Subtle radial vellum folio illumination */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 74% 80% at 50% 48%, ${EXE26_PALETTE.folioIvory} 35%, ${EXE26_PALETTE.folioShade} 100%)`,
          opacity: 0.92 + 0.06 * breath,
        }}
      />

      {/* Full-Wall SVG: Outer-Wing Romanesque Blind-Arcade Canon Arches & Folio Rules */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {/* Subtle folio border hairlines */}
        <line
          x1={42}
          y1={50}
          x2={WALL_W - 42}
          y2={50}
          stroke={EXE26_PALETTE.walnutRule}
          strokeWidth={1}
          opacity={0.35 * ruleDrawP}
        />
        <line
          x1={42}
          y1={WALL_H - 50}
          x2={WALL_W - 42}
          y2={WALL_H - 50}
          stroke={EXE26_PALETTE.walnutRule}
          strokeWidth={1}
          opacity={0.35 * ruleDrawP}
        />
        <EusebianWingArcade side="left" drawP={ruleDrawP} />
        <EusebianWingArcade side="right" drawP={ruleDrawP} />
      </svg>

      {/* Editorial SafeBox (1026 × 560): 3-Column Synoptic Eusebian Canon Table */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "space-between",
          alignItems: "stretch",
          padding: "4px 0",
        }}
      >
        {/* Top Monastic Canon Kicker */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: `1px solid rgba(138, 117, 94, ${0.42 * ruleDrawP})`,
            paddingBottom: 6,
          }}
        >
          <KerningSettle delay={0} duration={22} fromEm={0.22} toEm={0.15}>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 600,
                color: EXE26_PALETTE.walnutRule,
                textTransform: "uppercase",
              }}
            >
              EUSEBIAN CANON TABLE · BAPTISM OF JESUS
            </span>
          </KerningSettle>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 500,
              letterSpacing: "0.12em",
              color: EXE26_PALETTE.walnutRule,
              opacity: ruleDrawP,
            }}
          >
            FOL. 14R · SYNOPTIC PARALLELS
          </span>
        </div>

        {/* Central 3-Column Ruled Synoptic Comparison Stage (1026 × 444) */}
        <div
          style={{
            position: "relative",
            width: SAFE.width,
            height: TABLE_H,
          }}
        >
          {/* SVG Layer inside SafeBox: Romanesque Column Pediment Arches, Walnut Rules & Dotted Gutter Threads */}
          <svg
            width={SAFE.width}
            height={TABLE_H}
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              overflow: "visible",
            }}
          >
            {/* Three Romanesque semicircular arch pediments over the 3 Gospel columns (0–1.0s) */}
            {COL_STARTS.map((cx0, idx) => {
              const archLeft = cx0 + 8;
              const archRight = cx0 + COL_W - 8;
              const archMid = cx0 + COL_W / 2;
              const archD = `M ${archLeft} ${PEDIMENT_H} Q ${archLeft} 4 ${archMid} 4 Q ${archRight} 4 ${archRight} ${PEDIMENT_H}`;
              const archP = clamp01((ruleDrawP - idx * 0.1) / 0.8);
              const ev = evolvePath(archP, archD);
              return (
                <g key={`ped-${idx}`}>
                  {archP > 0.01 && (
                    <path
                      d={archD}
                      fill="none"
                      stroke={EXE26_PALETTE.walnutRule}
                      strokeWidth={1.6}
                      strokeLinecap="round"
                      strokeDasharray={ev.strokeDasharray}
                      strokeDashoffset={ev.strokeDashoffset}
                    />
                  )}
                  <line
                    x1={cx0 + 4}
                    y1={PEDIMENT_H}
                    x2={cx0 + COL_W - 4}
                    y2={PEDIMENT_H}
                    stroke={EXE26_PALETTE.walnutRule}
                    strokeWidth={1.25}
                    opacity={archP}
                  />
                </g>
              );
            })}

            {/* Two vertical Walnut Column Rules drawing top-to-bottom (0–1.0s) */}
            {RULE_XS.map((rx, idx) => (
              <line
                key={`vrule-${idx}`}
                x1={rx}
                y1={8}
                x2={rx}
                y2={8 + (TABLE_H - 12) * ruleDrawP}
                stroke={EXE26_PALETTE.walnutRule}
                strokeWidth={1.5}
              />
            ))}

            {/* Faint horizontal clause separator hairlines */}
            {[ROW2_TOP - 4, ROW3_TOP - 4].map((hy, i) => (
              <line
                key={`hrule-${i}`}
                x1={6}
                y1={hy}
                x2={SAFE.width - 6}
                y2={hy}
                stroke={EXE26_PALETTE.walnutRule}
                strokeWidth={0.85}
                strokeDasharray="2 5"
                opacity={0.36 * ruleDrawP}
              />
            ))}

            {/* Dotted Walnut Gutter Threads linking Triple Tradition Saffron Bars across gutters */}
            {[
              { y: ROW1_TOP + 34, p: sweepRow1 },
              { y: ROW2_TOP + 38, p: sweepRow2 },
              { y: ROW3_TOP + 46, p: sweepRow3 },
              { y: ROW3_TOP + 92, p: sweepRow3 },
            ].map((thread, tIdx) =>
              [0, 1].map((gIdx) => {
                const gx1 = COL_STARTS[gIdx] + COL_W - 6;
                const gx2 = COL_STARTS[gIdx + 1] + 6;
                const gp = clamp01((thread.p - (gIdx === 0 ? 0.25 : 0.5)) * 2.6);
                if (gp <= 0.01) return null;
                return (
                  <g key={`thr-${tIdx}-${gIdx}`} opacity={gp}>
                    <line
                      x1={gx1}
                      y1={thread.y}
                      x2={gx1 + (gx2 - gx1) * gp}
                      y2={thread.y}
                      stroke={EXE26_PALETTE.walnutRule}
                      strokeWidth={1.8}
                      strokeDasharray="3 3"
                    />
                    <circle cx={gx1} cy={thread.y} r={2.6} fill={EXE26_PALETTE.walnutRule} />
                    <circle cx={gx2} cy={thread.y} r={2.6} fill={EXE26_PALETTE.walnutRule} opacity={gp} />
                  </g>
                );
              })
            )}
          </svg>

          {/* Column Pediment Titles (ZODIAK) */}
          {GOSPEL_COLS.map((col, idx) => (
            <div
              key={col.title}
              style={{
                position: "absolute",
                left: COL_STARTS[idx],
                top: 12,
                width: COL_W,
                height: PEDIMENT_H - 14,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: clamp01((ruleDrawP - idx * 0.08) * 1.6),
              }}
            >
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 11,
                  letterSpacing: "0.18em",
                  color: EXE26_PALETTE.walnutRule,
                  lineHeight: 1,
                  marginBottom: 3,
                }}
              >
                {col.canonSec}
              </span>
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.ZODIAK,
                  fontVariationSettings: '"wght" 660',
                  fontSize: 19,
                  letterSpacing: "0.08em",
                  color: EXE26_PALETTE.espressoInk,
                  lineHeight: 1.05,
                }}
              >
                {col.title}
              </span>
            </div>
          ))}

          {/* ── ROW 1: Opening of the Heavens (Triple Tradition vs Mark's Torn Open & Luke's Prayer) ── */}
          {/* Col 1: Matthew 3:16b */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[0] + 10,
              top: ROW1_TOP,
              width: COL_W - 20,
              height: ROW1_H,
            }}
          >
            <SaffronBrushBar
              uid={uid}
              width={COL_W - 24}
              height={62}
              progress={colSweep(sweepRow1, 0)}
              seed={2601}
              style={{ left: -2, top: 4 }}
            />
            <BaselineGlide delay={8} duration={20}>
              <div style={bodyTextStyle}>
                behold, the heavens were opened to him,
              </div>
            </BaselineGlide>
          </div>

          {/* Col 2: Mark 1:10a — Unique Terracotta True Italic "the heavens being torn open" */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[1] + 10,
              top: ROW1_TOP,
              width: COL_W - 20,
              height: ROW1_H,
            }}
          >
            <BaselineGlide delay={11} duration={20}>
              <div style={bodyTextStyle}>
                he saw{" "}
                <span style={uniqueItalicStyle}>
                  the heavens being torn open
                </span>
              </div>
            </BaselineGlide>
            <RoughAnnotation
              kind="bracket-left"
              width={16}
              height={68}
              color={EXE26_PALETTE.terracotta}
              strokeWidth={2.2}
              seed={2611}
              delay={52}
              duration={20}
              style={{ position: "absolute", left: -8, top: 0 }}
            />
            <RoughAnnotation
              kind="underline"
              width={254}
              height={16}
              color={EXE26_PALETTE.terracotta}
              strokeWidth={2.1}
              seed={2612}
              delay={55}
              duration={22}
              style={{ position: "absolute", left: 2, top: 58 }}
            />
          </div>

          {/* Col 3: Luke 3:21b — Unique Terracotta "and was praying," + Triple Tradition "the heavens were opened," */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[2] + 10,
              top: ROW1_TOP,
              width: COL_W - 20,
              height: ROW1_H,
            }}
          >
            <SaffronBrushBar
              uid={uid}
              width={COL_W - 24}
              height={36}
              progress={colSweep(sweepRow1, 2)}
              seed={2603}
              style={{ left: -2, top: 32 }}
            />
            <BaselineGlide delay={14} duration={20}>
              <div style={bodyTextStyle}>
                <span style={uniqueItalicStyle}>and was praying,</span>
                <br />
                the heavens were opened,
              </div>
            </BaselineGlide>
            <RoughAnnotation
              kind="underline"
              width={182}
              height={15}
              color={EXE26_PALETTE.terracotta}
              strokeWidth={2.1}
              seed={2615}
              delay={56}
              duration={20}
              style={{ position: "absolute", left: 0, top: 22 }}
            />
          </div>

          {/* ── ROW 2: The Spirit Descending Like a Dove (Triple Tradition + Luke's "in bodily form,") ── */}
          {/* Col 1: Matthew 3:16c */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[0] + 10,
              top: ROW2_TOP,
              width: COL_W - 20,
              height: ROW2_H,
            }}
          >
            <SaffronBrushBar
              uid={uid}
              width={COL_W - 24}
              height={66}
              progress={colSweep(sweepRow2, 0)}
              seed={2621}
              style={{ left: -2, top: 2 }}
            />
            <BaselineGlide delay={13} duration={22}>
              <div style={bodyTextStyle}>
                and he saw the Spirit of God descending like a dove and coming to rest on him;
              </div>
            </BaselineGlide>
          </div>

          {/* Col 2: Mark 1:10b */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[1] + 10,
              top: ROW2_TOP,
              width: COL_W - 20,
              height: ROW2_H,
            }}
          >
            <SaffronBrushBar
              uid={uid}
              width={COL_W - 24}
              height={66}
              progress={colSweep(sweepRow2, 1)}
              seed={2622}
              style={{ left: -2, top: 2 }}
            />
            <BaselineGlide delay={16} duration={22}>
              <div style={bodyTextStyle}>
                and the Spirit descending on him like a dove.
              </div>
            </BaselineGlide>
          </div>

          {/* Col 3: Luke 3:22a */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[2] + 10,
              top: ROW2_TOP,
              width: COL_W - 20,
              height: ROW2_H,
            }}
          >
            <SaffronBrushBar
              uid={uid}
              width={COL_W - 24}
              height={64}
              progress={colSweep(sweepRow2, 2)}
              seed={2623}
              style={{ left: -2, top: 2 }}
            />
            <BaselineGlide delay={19} duration={22}>
              <div style={bodyTextStyle}>
                and the Holy Spirit descended on him{" "}
                <span style={uniqueItalicStyle}>in bodily form,</span> like a dove;
              </div>
            </BaselineGlide>
            <RoughAnnotation
              kind="bracket-right"
              width={16}
              height={38}
              color={EXE26_PALETTE.terracotta}
              strokeWidth={2.2}
              seed={2628}
              delay={60}
              duration={20}
              style={{ position: "absolute", right: -6, top: 58 }}
            />
          </div>

          {/* ── ROW 3: The Voice from Heaven (Verbatim Triple Tradition Climax) ── */}
          {/* Col 1: Matthew 3:17 */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[0] + 10,
              top: ROW3_TOP,
              width: COL_W - 20,
              height: ROW3_H,
            }}
          >
            <SaffronBrushBar
              uid={uid}
              width={COL_W - 24}
              height={128}
              progress={colSweep(sweepRow3, 0)}
              seed={2631}
              style={{ left: -2, top: 2 }}
            />
            <BaselineGlide delay={18} duration={22}>
              <div style={bodyTextStyle}>
                and behold, a voice from heaven said, “This is my beloved Son, with whom I am well pleased.”
              </div>
            </BaselineGlide>
          </div>

          {/* Col 2: Mark 1:11 */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[1] + 10,
              top: ROW3_TOP,
              width: COL_W - 20,
              height: ROW3_H,
            }}
          >
            <SaffronBrushBar
              uid={uid}
              width={COL_W - 24}
              height={122}
              progress={colSweep(sweepRow3, 1)}
              seed={2632}
              style={{ left: -2, top: 2 }}
            />
            <BaselineGlide delay={21} duration={22}>
              <div style={bodyTextStyle}>
                And a voice came from heaven, “You are my beloved Son; with you I am well pleased.”
              </div>
            </BaselineGlide>
          </div>

          {/* Col 3: Luke 3:22b */}
          <div
            style={{
              position: "absolute",
              left: COL_STARTS[2] + 10,
              top: ROW3_TOP,
              width: COL_W - 20,
              height: ROW3_H,
            }}
          >
            <SaffronBrushBar
              uid={uid}
              width={COL_W - 24}
              height={122}
              progress={colSweep(sweepRow3, 2)}
              seed={2633}
              style={{ left: -2, top: 2 }}
            />
            <BaselineGlide delay={24} duration={22}>
              <div style={bodyTextStyle}>
                and a voice came from heaven, “You are my beloved Son; with you I am well pleased.”
              </div>
            </BaselineGlide>
          </div>
        </div>

        {/* Bottom Greek & Geist Mono Shared Lemma Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: 44,
            padding: "0 14px",
            borderTop: `1.5px solid ${EXE26_PALETTE.walnutRule}`,
            borderBottom: `1px solid rgba(138, 117, 94, 0.5)`,
            background: "rgba(232, 222, 203, 0.52)",
            opacity: clamp01((sec - 0.5) * 1.8),
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.12em",
                color: EXE26_PALETTE.espressoInk,
              }}
            >
              CANON I · TRIPLE TRADITION ·
            </span>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GREEK,
                fontSize: 25,
                fontWeight: 700,
                color: EXE26_PALETTE.terracotta,
                lineHeight: 1,
              }}
            >
              σχιζομένους
            </span>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 500,
                letterSpacing: "0.1em",
                color: EXE26_PALETTE.walnutRule,
              }}
            >
              (MARK 1:10)
            </span>
          </div>

          {/* Scholarly Color Key */}
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <span
                style={{
                  width: 14,
                  height: 10,
                  borderRadius: 2,
                  background: EXE26_PALETTE.saffronWash,
                  border: `1px solid ${EXE26_PALETTE.walnutRule}`,
                  display: "inline-block",
                }}
              />
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 13,
                  letterSpacing: "0.1em",
                  color: EXE26_PALETTE.espressoInk,
                }}
              >
                VERBATIM PARALLEL
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <span
                style={{
                  width: 14,
                  height: 10,
                  borderRadius: 2,
                  background: EXE26_PALETTE.terracotta,
                  display: "inline-block",
                }}
              />
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 13,
                  letterSpacing: "0.1em",
                  color: EXE26_PALETTE.terracotta,
                }}
              >
                UNIQUE REDACTION
              </span>
            </div>
          </div>
        </div>
      </SafeBox>

      {/* Subtle monastic paper integration pass */}
      <PaperPrintOverlay opacity={0.08} vignette={0.18} />
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #27 · EXE-27-Seven-IAm-Chartres-Rose-Oculus
// Gospel of John Seven "I AM" Statements (Ἐγώ εἰμι):
// Wing-hinged Gothic Chartres 7-Petal Rose-Window Oculus anchored at cx = 310,
// cy = 350 with outer radius 285px (x_max = 595, leaving x ∈ [635, 1445] inside
// SafeBox wide open with zero text collision!). Authentic #D8D0C0 limestone
// tracery, 14 outer trefoil/quatrefoil spandrels, and 7 jewel-toned glass petals
// rotating smoothly from -102.86° (0–1.8s) until Petal #5 (John 11:25) locks
// horizontally at 0° projecting a warm amber volumetric light cone behind copy.
// ═══════════════════════════════════════════════════════════════════════════════

const EXE27_PALETTE = {
  charcoal: "#0D0F14",
  cobalt: "#1B4382",
  ruby: "#8F1D2C",
  emerald: "#246A54",
  amberGold: "#F0B94D",
  limestone: "#D8D0C0",
  warmIvory: "#FAF6EE",
  mutedStone: "#B7AFA0",
} as const;

interface IAmStatementSpec {
  num: string;
  ref: string;
  shortLabel: string;
  headline: string;
  verse: string;
  glassHex: string;
}

const SEVEN_IAM_STATEMENTS: IAmStatementSpec[] = [
  {
    num: "01",
    ref: "JOHN 6:35",
    shortLabel: "Bread",
    headline: "“I Am the Bread of Life”",
    verse: "“Whoever comes to me shall not hunger, and whoever believes in me shall never thirst.”",
    glassHex: EXE27_PALETTE.cobalt,
  },
  {
    num: "02",
    ref: "JOHN 8:12",
    shortLabel: "Light",
    headline: "“I Am the Light of the World”",
    verse: "“Whoever follows me will not walk in darkness, but will have the light of life.”",
    glassHex: EXE27_PALETTE.ruby,
  },
  {
    num: "03",
    ref: "JOHN 10:9",
    shortLabel: "Door",
    headline: "“I Am the Door of the Sheep”",
    verse: "“If anyone enters by me, he will be saved and will go in and out and find pasture.”",
    glassHex: EXE27_PALETTE.emerald,
  },
  {
    num: "04",
    ref: "JOHN 10:11",
    shortLabel: "Good Shepherd",
    headline: "“I Am the Good Shepherd”",
    verse: "“The good shepherd lays down his life for the sheep.”",
    glassHex: EXE27_PALETTE.cobalt,
  },
  {
    num: "05",
    ref: "JOHN 11:25",
    shortLabel: "Resurrection & Life",
    headline: "“I Am the Resurrection and the Life”",
    verse: "“Whoever believes in me, though he die, yet shall he live.”",
    glassHex: EXE27_PALETTE.amberGold,
  },
  {
    num: "06",
    ref: "JOHN 14:6",
    shortLabel: "Way / Truth / Life",
    headline: "“I Am the Way, and the Truth, and the Life”",
    verse: "“No one comes to the Father except through me.”",
    glassHex: EXE27_PALETTE.ruby,
  },
  {
    num: "07",
    ref: "JOHN 15:1",
    shortLabel: "True Vine",
    headline: "“I Am the True Vine”",
    verse: "“Whoever abides in me and I in him, he it is that bears much fruit.”",
    glassHex: EXE27_PALETTE.emerald,
  },
];

/**
 * Builds a Gothic pointed-lancet petal path oriented along +X (0°) from rInner to rOuter.
 */
function buildGothicPetalPath(rInner: number, rMid: number, rOuter: number, halfAngleRad: number): string {
  const spreadInner = halfAngleRad * 0.56;
  const spreadMid = halfAngleRad * 0.88;
  const x0 = Math.cos(spreadInner) * rInner;
  const y0 = Math.sin(spreadInner) * rInner;
  const xm = Math.cos(spreadMid) * rMid;
  const ym = Math.sin(spreadMid) * rMid;

  return [
    `M ${x0.toFixed(2)} ${(-y0).toFixed(2)}`,
    `Q ${xm.toFixed(2)} ${(-ym * 1.08).toFixed(2)} ${rOuter.toFixed(2)} 0`,
    `Q ${xm.toFixed(2)} ${(ym * 1.08).toFixed(2)} ${x0.toFixed(2)} ${y0.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 1 ${x0.toFixed(2)} ${(-y0).toFixed(2)}`,
    "Z",
  ].join(" ");
}

/**
 * Builds a 4-lobed Gothic quatrefoil rosette at (cx, cy) of radius r.
 */
function buildQuatrefoilPath(cx: number, cy: number, r: number): string {
  const k = r * 0.52;
  return [
    `M ${(cx).toFixed(1)} ${(cy - r).toFixed(1)}`,
    `A ${k.toFixed(1)} ${k.toFixed(1)} 0 1 1 ${(cx + r).toFixed(1)} ${cy.toFixed(1)}`,
    `A ${k.toFixed(1)} ${k.toFixed(1)} 0 1 1 ${cx.toFixed(1)} ${(cy + r).toFixed(1)}`,
    `A ${k.toFixed(1)} ${k.toFixed(1)} 0 1 1 ${(cx - r).toFixed(1)} ${cy.toFixed(1)}`,
    `A ${k.toFixed(1)} ${k.toFixed(1)} 0 1 1 ${cx.toFixed(1)} ${(cy - r).toFixed(1)}`,
    "Z",
  ].join(" ");
}

export const Exe27SevenIAmChartresRoseOculus: React.FC<AnthologyCompProps> = ({
  showGuides = false,
  activeIndex: rawActiveIndex,
}) => {
  const { frame, sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  const activeIdx =
    typeof rawActiveIndex === "number" && rawActiveIndex >= 0 && rawActiveIndex < 7
      ? Math.floor(rawActiveIndex)
      : 4; // Default: Statement 05 (John 11:25 · Resurrection & Life)
  const activeSpec = SEVEN_IAM_STATEMENTS[activeIdx];

  // Rose window geometry: anchored at cx = 310, cy = 350, R = 285 (max x = 595)
  const CX = 310;
  const CY = 350;
  const R_OUTER = 285;
  const R_SPANDREL = 247;
  const R_PETAL_TIP = 219;
  const R_HUB = 66;
  const STEP_DEG = 360 / 7; // 51.42857°

  // 0–1.1s: Limestone Gothic tracery draws in
  const traceryP = easeOutCubic(clamp01(sec / 1.1));

  // 0–1.8s: Rose wheel rotates smoothly from -102.86° until active petal locks horizontally at 0°
  const rotP = interpolate(frame, [0, 54], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.18, 1, 0.3, 1),
  });
  const baseTargetDeg = -activeIdx * STEP_DEG;
  const wheelDeg = baseTargetDeg - 102.857 * (1 - rotP);

  // Volumetric warm amber light cone blooms as Petal #5 locks at 0° (1.1–2.0s)
  const coneP = easeInOutCubic(clamp01((sec - 1.05) / 0.95));
  const shimmer = 0.5 + 0.5 * Math.sin(TAU * t);

  const petalPathD = React.useMemo(
    () => buildGothicPetalPath(R_HUB + 4, 154, R_PETAL_TIP, (TAU / 7) * 0.48),
    []
  );
  const innerFacetD = React.useMemo(
    () => buildGothicPetalPath(R_HUB + 16, 146, R_PETAL_TIP - 22, (TAU / 7) * 0.28),
    []
  );

  // Deterministic stained-glass dust motes floating inside the volumetric amber beam
  const dustMotes = React.useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        xBase: 540 + pr(2700 + i * 11) * 760,
        yBase: 195 + pr(2701 + i * 17) * 310,
        r: 1.4 + pr(2702 + i * 23) * 2.1,
        ampX: 8 + pr(2703 + i * 29) * 14,
        ampY: 6 + pr(2704 + i * 31) * 11,
        phase: pr(2705 + i * 37) * TAU,
      })),
    []
  );

  const coneGradId = `${uid}-amber-cone-grad`;
  const coneBlurId = `${uid}-amber-cone-blur`;
  const hubGlowId = `${uid}-hub-glow`;
  const activePetalGradId = `${uid}-petal-active`;
  const cobaltGradId = `${uid}-petal-cobalt`;
  const rubyGradId = `${uid}-petal-ruby`;
  const emeraldGradId = `${uid}-petal-emerald`;

  const gradForPetal = (idx: number, hex: string) => {
    if (idx === activeIdx) return `url(#${activePetalGradId})`;
    if (hex === EXE27_PALETTE.cobalt) return `url(#${cobaltGradId})`;
    if (hex === EXE27_PALETTE.ruby) return `url(#${rubyGradId})`;
    return `url(#${emeraldGradId})`;
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: EXE27_PALETTE.charcoal,
        overflow: "hidden",
      }}
    >
      {/* Deep Cathedral Clerestory Ambient Atmosphere */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 310px 350px, rgba(27, 67, 130, 0.26) 0%, rgba(13, 15, 20, 0.96) 56%, #0D0F14 100%)",
        }}
      />

      {/* Full-Wall Cathedral SVG: Volumetric Light Cone, Wing-Hinged Chartres Rose Oculus & Balancing Right Tracery */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id={coneGradId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor={EXE27_PALETTE.amberGold} stopOpacity={0.95} />
            <stop offset="38%" stopColor={EXE27_PALETTE.amberGold} stopOpacity={0.45} />
            <stop offset="78%" stopColor={EXE27_PALETTE.amberGold} stopOpacity={0.12} />
            <stop offset="100%" stopColor={EXE27_PALETTE.amberGold} stopOpacity={0} />
          </linearGradient>

          <filter id={coneBlurId} x="-10%" y="-20%" width="120%" height="140%">
            <feGaussianBlur stdDeviation="18" />
          </filter>

          <radialGradient id={hubGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#262D3D" />
            <stop offset="72%" stopColor={EXE27_PALETTE.charcoal} />
            <stop offset="100%" stopColor="#090B0E" />
          </radialGradient>

          <linearGradient id={activePetalGradId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#FCE097" />
            <stop offset="55%" stopColor={EXE27_PALETTE.amberGold} />
            <stop offset="100%" stopColor="#C98723" />
          </linearGradient>

          <linearGradient id={cobaltGradId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#2B62B8" />
            <stop offset="65%" stopColor={EXE27_PALETTE.cobalt} />
            <stop offset="100%" stopColor="#102952" />
          </linearGradient>

          <linearGradient id={rubyGradId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#BD2C40" />
            <stop offset="65%" stopColor={EXE27_PALETTE.ruby} />
            <stop offset="100%" stopColor="#540F19" />
          </linearGradient>

          <linearGradient id={emeraldGradId} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#359476" />
            <stop offset="65%" stopColor={EXE27_PALETTE.emerald} />
            <stop offset="100%" stopColor="#143F31" />
          </linearGradient>
        </defs>

        {/* Subtle Balancing Gothic Lancet Ribbing in Far Right Wing (x > 1540, pure ornament) */}
        <g opacity={0.2 * traceryP}>
          {[1580, 1690, 1800].map((lx, i) => (
            <path
              key={lx}
              d={`M ${lx - 42} 640 L ${lx - 42} 230 Q ${lx - 42} 110 ${lx} 68 Q ${lx + 42} 110 ${lx + 42} 230 L ${lx + 42} 640`}
              fill="none"
              stroke={EXE27_PALETTE.limestone}
              strokeWidth={i === 1 ? 1.4 : 1.0}
            />
          ))}
        </g>

        {/* Warm Amber Volumetric Light Cone projected rightward from active 0° petal behind SafeBox copy */}
        <g opacity={(0.17 + 0.025 * shimmer) * coneP} filter={`url(#${coneBlurId})`}>
          <polygon
            points={`${CX + 85},${CY - 34} 1540,86 1540,614 ${CX + 85},${CY + 34}`}
            fill={`url(#${coneGradId})`}
          />
          <polygon
            points={`${CX + 135},${CY - 18} 1380,175 1380,525 ${CX + 135},${CY + 18}`}
            fill={`url(#${coneGradId})`}
          />
        </g>

        {/* Floating Cathedral Sunbeam Dust Motes */}
        <g opacity={0.46 * coneP}>
          {dustMotes.map((m, i) => {
            const mx = m.xBase + Math.sin(TAU * t + m.phase) * m.ampX;
            const my = m.yBase + Math.cos(TAU * t + m.phase) * m.ampY;
            return (
              <circle
                key={i}
                cx={mx}
                cy={my}
                r={m.r}
                fill={EXE27_PALETTE.amberGold}
                opacity={0.45 + 0.35 * Math.sin(TAU * t * 2 + m.phase)}
              />
            );
          })}
        </g>

        {/* ── Wing-Hinged Gothic Chartres 7-Petal Rose-Window Oculus (cx = 310, cy = 350, R = 285) ── */}
        <g transform={`translate(${CX} ${CY})`}>
          {/* Outer Limestone Moulding Rings */}
          <circle
            r={R_OUTER}
            fill="rgba(13, 15, 20, 0.72)"
            stroke={EXE27_PALETTE.limestone}
            strokeWidth={3.2}
            opacity={traceryP}
          />
          <circle
            r={R_OUTER - 9}
            fill="none"
            stroke={EXE27_PALETTE.limestone}
            strokeWidth={1.3}
            strokeDasharray="5 5"
            opacity={0.62 * traceryP}
          />
          <circle
            r={R_PETAL_TIP + 4}
            fill="none"
            stroke={EXE27_PALETTE.limestone}
            strokeWidth={1.8}
            opacity={0.78 * traceryP}
          />

          {/* Rotating 7-Fold Rose Wheel + 14 Outer Trefoil/Quatrefoil Spandrels */}
          <g transform={`rotate(${wheelDeg.toFixed(3)})`}>
            {/* 14 Outer Spandrel Quatrefoils/Trefoils (2 per petal sector) */}
            {Array.from({ length: 14 }, (_, s) => {
              const angRad = ((s * (360 / 14) + 360 / 28) * Math.PI) / 180;
              const sx = Math.cos(angRad) * R_SPANDREL;
              const sy = Math.sin(angRad) * R_SPANDREL;
              const spandrelColors = [
                EXE27_PALETTE.cobalt,
                EXE27_PALETTE.ruby,
                EXE27_PALETTE.emerald,
              ];
              const fillHex =
                s === activeIdx * 2 || s === (activeIdx * 2 + 13) % 14
                  ? EXE27_PALETTE.amberGold
                  : spandrelColors[s % 3];
              const qPath = buildQuatrefoilPath(sx, sy, 19);

              return (
                <g key={`sp-${s}`} opacity={clamp01((traceryP - 0.15) * 1.4)}>
                  <circle
                    cx={sx}
                    cy={sy}
                    r={22}
                    fill={EXE27_PALETTE.charcoal}
                    stroke={EXE27_PALETTE.limestone}
                    strokeWidth={1.5}
                  />
                  <path
                    d={qPath}
                    fill={fillHex}
                    fillOpacity={fillHex === EXE27_PALETTE.amberGold ? 0.88 : 0.72}
                    stroke={EXE27_PALETTE.charcoal}
                    strokeWidth={1.4}
                  />
                  <circle cx={sx} cy={sy} r={4.2} fill={EXE27_PALETTE.limestone} opacity={0.75} />
                </g>
              );
            })}

            {/* 7 Jewel-Toned Stained-Glass Lancet Petals */}
            {SEVEN_IAM_STATEMENTS.map((stmt, idx) => {
              const deg = idx * STEP_DEG;
              const isActive = idx === activeIdx;
              const petalEv = evolvePath(
                clamp01((traceryP - idx * 0.04) / 0.72),
                petalPathD
              );

              return (
                <g key={stmt.num} transform={`rotate(${deg.toFixed(3)})`}>
                  {/* Stained-glass jewel body */}
                  <path
                    d={petalPathD}
                    fill={gradForPetal(idx, stmt.glassHex)}
                    fillOpacity={isActive ? 0.95 : 0.76}
                    stroke={EXE27_PALETTE.charcoal}
                    strokeWidth={2.6}
                  />

                  {/* Inner jewel lancet facet & leadlight came ribs */}
                  <path
                    d={innerFacetD}
                    fill={isActive ? "#FCE5A6" : stmt.glassHex}
                    fillOpacity={isActive ? 0.34 : 0.25}
                    stroke={EXE27_PALETTE.charcoal}
                    strokeWidth={1.6}
                  />
                  <line
                    x1={R_HUB + 6}
                    y1={0}
                    x2={R_PETAL_TIP - 4}
                    y2={0}
                    stroke={isActive ? EXE27_PALETTE.limestone : EXE27_PALETTE.charcoal}
                    strokeWidth={isActive ? 1.5 : 1.8}
                    opacity={0.78}
                  />
                  {[108, 146, 182].map((rCame) => (
                    <path
                      key={rCame}
                      d={`M ${rCame} -22 Q ${rCame + 8} 0 ${rCame} 22`}
                      fill="none"
                      stroke={EXE27_PALETTE.charcoal}
                      strokeWidth={1.6}
                      opacity={0.72}
                    />
                  ))}

                  {/* Gothic Limestone Tracery Rib Framing the Petal */}
                  <path
                    d={petalPathD}
                    fill="none"
                    stroke={isActive ? EXE27_PALETTE.amberGold : EXE27_PALETTE.limestone}
                    strokeWidth={isActive ? 2.6 : 1.75}
                    strokeDasharray={petalEv.strokeDasharray}
                    strokeDashoffset={petalEv.strokeDashoffset}
                  />

                  {/* Active Petal Outer Finial Jewel */}
                  <circle
                    cx={R_PETAL_TIP - 14}
                    cy={0}
                    r={isActive ? 6.5 : 4}
                    fill={isActive ? EXE27_PALETTE.warmIvory : EXE27_PALETTE.limestone}
                    stroke={EXE27_PALETTE.charcoal}
                    strokeWidth={1.4}
                    opacity={traceryP}
                  />
                </g>
              );
            })}
          </g>

          {/* Horizontal Lock Alignment Pointer at 0° (+X threshold facing SafeBox) */}
          <g opacity={coneP}>
            <polygon
              points={`${R_OUTER + 4},-7 ${R_OUTER + 18},0 ${R_OUTER + 4},7`}
              fill={EXE27_PALETTE.amberGold}
            />
            <circle
              cx={R_OUTER + 4}
              cy={0}
              r={3}
              fill={EXE27_PALETTE.warmIvory}
            />
          </g>

          {/* Non-Rotating Center Oculus Hub (cx = 310, cy = 350): Sacred Tracery Medallion */}
          <circle
            r={R_HUB + 5}
            fill={EXE27_PALETTE.charcoal}
            stroke={EXE27_PALETTE.limestone}
            strokeWidth={2.6}
          />
          <circle
            r={R_HUB - 2}
            fill={`url(#${hubGlowId})`}
            stroke={EXE27_PALETTE.amberGold}
            strokeWidth={1.6}
          />
          <circle
            r={R_HUB - 11}
            fill="none"
            stroke={EXE27_PALETTE.limestone}
            strokeWidth={0.9}
            strokeDasharray="3 3"
            opacity={0.65}
          />
          {/* Decorative 8-point Chartres star rosette inside stationary center hub (zero wing text!) */}
          {Array.from({ length: 8 }, (_, k) => {
            const a = (k * Math.PI) / 4;
            return (
              <line
                key={k}
                x1={Math.cos(a) * 10}
                y1={Math.sin(a) * 10}
                x2={Math.cos(a) * 38}
                y2={Math.sin(a) * 38}
                stroke={k % 2 === 0 ? EXE27_PALETTE.amberGold : EXE27_PALETTE.limestone}
                strokeWidth={k % 2 === 0 ? 1.7 : 1.0}
                opacity={0.82}
              />
            );
          })}
          <circle r={12} fill={EXE27_PALETTE.charcoal} stroke={EXE27_PALETTE.amberGold} strokeWidth={1.8} />
          <circle r={4.5} fill={EXE27_PALETTE.amberGold} />
        </g>
      </svg>

      {/* Right-Hand Editorial SafeBox (x ∈ [639, 1445], 44px clear of x_max = 595 rose rim!) */}
      <SafeBox
        showGuides={showGuides}
        style={{
          paddingLeft: 202,
          paddingRight: 18,
          alignItems: "flex-start",
          justifyContent: "center",
          textAlign: "left",
        }}
      >
        {/* Christological Greek Lockup + Statement Kicker */}
        <BaselineGlide delay={6} duration={22}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 14,
              padding: "7px 18px",
              borderRadius: 999,
              background: "rgba(216, 208, 192, 0.08)",
              border: "1px solid rgba(240, 185, 77, 0.42)",
              marginBottom: 18,
            }}
          >
            <GoldFoilText
              style={{
                fontFamily: FOUNDRY_FONTS.GREEK,
                fontSize: 28,
                fontWeight: 700,
                lineHeight: 1.05,
              }}
            >
              Ἐγώ εἰμι
            </GoldFoilText>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.15em",
                color: EXE27_PALETTE.amberGold,
              }}
            >
              · EGO EIMI
            </span>
            <span
              style={{
                width: 1,
                height: 16,
                background: "rgba(216, 208, 192, 0.32)",
                display: "inline-block",
              }}
            />
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 500,
                letterSpacing: "0.14em",
                color: EXE27_PALETTE.limestone,
              }}
            >
              STATEMENT {activeSpec.num} OF 07 · {activeSpec.ref}
            </span>
          </div>
        </BaselineGlide>

        {/* Active Statement Hero Headline (Fraunces opsz 72, SOFT 40, 58px in GoldFoilText) */}
        <BaselineGlide delay={14} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.FRAUNCES,
              fontVariationSettings: '"opsz" 72, "SOFT" 40, "wght" 640',
              fontSize: 58,
              lineHeight: 1.08,
              letterSpacing: "-0.015em",
              marginBottom: 20,
              maxWidth: 790,
            }}
          >
            <GoldFoilText>{activeSpec.headline}</GoldFoilText>
          </div>
        </BaselineGlide>

        {/* Verbatim ESV Verse Copy (Satoshi 28px) */}
        <BaselineGlide delay={22} duration={24}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SATOSHI,
              fontVariationSettings: '"wght" 460',
              fontSize: 28,
              lineHeight: 1.38,
              color: EXE27_PALETTE.warmIvory,
              maxWidth: 775,
              marginBottom: 30,
            }}
          >
            {activeSpec.verse}
          </div>
        </BaselineGlide>

        {/* Compact 7-Pill Progression Indicator (01..07 with 05 highlighted #F0B94D) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            opacity: clamp01((sec - 0.85) * 1.7),
          }}
        >
          {SEVEN_IAM_STATEMENTS.map((stmt, idx) => {
            const isAct = idx === activeIdx;
            return (
              <div
                key={stmt.num}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: isAct ? "8px 16px" : "8px 13px",
                  borderRadius: 8,
                  background: isAct
                    ? EXE27_PALETTE.amberGold
                    : "rgba(216, 208, 192, 0.06)",
                  border: isAct
                    ? `1.5px solid ${EXE27_PALETTE.warmIvory}`
                    : `1px solid ${stmt.glassHex}`,
                  boxShadow: isAct
                    ? "0 6px 22px rgba(240, 185, 77, 0.28)"
                    : "none",
                }}
              >
                <span
                  style={{
                    fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                    fontSize: 15,
                    fontWeight: isAct ? 700 : 500,
                    letterSpacing: "0.08em",
                    color: isAct
                      ? EXE27_PALETTE.charcoal
                      : EXE27_PALETTE.limestone,
                  }}
                >
                  {stmt.num}
                </span>
                {isAct && (
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 13,
                      fontWeight: 700,
                      letterSpacing: "0.1em",
                      color: EXE27_PALETTE.charcoal,
                      textTransform: "uppercase",
                    }}
                  >
                    {stmt.shortLabel}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 05B (Designs #26–#27) Anthology Registry Specs ───────────

export const EXEGESIS_B_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "EXE-26-Synoptic-Eusebian-Harmony",
    world: "W05",
    number: 26,
    title: "3-Column Synoptic Gospels Eusebian Harmony with Synchronized Brush Highlighters",
    component: Exe26SynopticEusebianHarmony,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "EXE-27-Seven-IAm-Chartres-Rose-Oculus",
    world: "W05",
    number: 27,
    title: "Gothic Chartres 7-Petal Rose-Window Oculus (John's Seven I AM Statements)",
    component: Exe27SevenIAmChartresRoseOculus,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
