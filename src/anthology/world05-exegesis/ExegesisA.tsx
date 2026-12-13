import React from "react";
import { AbsoluteFill, Easing, interpolate, interpolateColors } from "remotion";
import { evolvePath, getLength, getPointAtLength, interpolatePath } from "@remotion/paths";
import { GoldFoilText } from "../../core/Materials";
import { SafeBox } from "../../core/SafeBox";
import {
  FPS,
  SAMPLE_FRAMES,
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "../../core/constants";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #23 · EXE-23-Hebrew-Chiasm-Mirror-Arc
// Psalm 23:1–6 · Symmetrical 7-Tier Hebrew Ring Composition (A → B → C → X → C' → B' → A'):
// Left outer wing (x ∈ [90, 428]) draws 3 nested concentric parabolic Bezier
// mirror-arcs (A↔A' #D89A4B, B↔B' #569B8E, C↔C' #C9725B) simultaneously from
// top and bottom (0–1.8s) to converge on the central hinge X (y = 350), while
// echoed structural arcs mirror quietly in the right wing (x ∈ [1472, 1810]).
// Inside SafeBox (560px), paired stich lines reveal outside-inward (f6, f18,
// f30, climax X at f44) culminating at the exact 26-word center v. 4b:
// כִּי־אַתָּה עִמָּדִי · "FOR YOU ARE WITH ME".
// ═══════════════════════════════════════════════════════════════════════════════

const EXE23_PALETTE = {
  codexSlate: "#0E1522",
  codexDeep: "#090E18",
  codexCard: "#141E30",
  codexRule: "#25344D",
  alabasterInk: "#F3EEE4",
  mutedInk: "#B7B0A2",
  ringA: "#D89A4B",
  ringB: "#569B8E",
  ringC: "#C9725B",
  hingeGold: "#E8C067",
} as const;

interface ChiasmTierSpec {
  tag: string;
  ref: string;
  indent: number;
  localTop: number;
  height: number;
  wallCenterY: number;
  delayFrame: number;
  accent: string;
  isCenter?: boolean;
  renderStich: () => React.ReactNode;
}

const CHIASM_TIERS: ChiasmTierSpec[] = [
  {
    tag: "A",
    ref: "v. 1",
    indent: 0,
    localTop: 42,
    height: 58,
    wallCenterY: 141,
    delayFrame: 6,
    accent: EXE23_PALETTE.ringA,
    renderStich: () => (
      <>
        “<em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringA }}>The LORD</em>{" "}
        is my shepherd; I shall not want.”
      </>
    ),
  },
  {
    tag: "B",
    ref: "vv. 2–3a",
    indent: 36,
    localTop: 106,
    height: 58,
    wallCenterY: 205,
    delayFrame: 18,
    accent: EXE23_PALETTE.ringB,
    renderStich: () => (
      <>
        “He leads me beside{" "}
        <em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringB }}>
          still waters
        </em>
        ; he{" "}
        <em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringB }}>
          restores
        </em>{" "}
        my soul.”
      </>
    ),
  },
  {
    tag: "C",
    ref: "vv. 3b–4a",
    indent: 72,
    localTop: 170,
    height: 58,
    wallCenterY: 269,
    delayFrame: 30,
    accent: EXE23_PALETTE.ringC,
    renderStich: () => (
      <>
        “Even though I walk through the{" "}
        <em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringC }}>
          valley of the shadow
        </em>
        , I will fear no evil,”
      </>
    ),
  },
  {
    tag: "X",
    ref: "v. 4b",
    indent: 108,
    localTop: 238,
    height: 84,
    wallCenterY: 350,
    delayFrame: 44,
    accent: EXE23_PALETTE.hingeGold,
    isCenter: true,
    renderStich: () => null,
  },
  {
    tag: "C'",
    ref: "v. 4c",
    indent: 72,
    localTop: 332,
    height: 58,
    wallCenterY: 431,
    delayFrame: 30,
    accent: EXE23_PALETTE.ringC,
    renderStich: () => (
      <>
        “for your{" "}
        <em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringC }}>
          rod and your staff
        </em>
        , they{" "}
        <em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringC }}>
          comfort me
        </em>
        .”
      </>
    ),
  },
  {
    tag: "B'",
    ref: "v. 5",
    indent: 36,
    localTop: 396,
    height: 58,
    wallCenterY: 495,
    delayFrame: 18,
    accent: EXE23_PALETTE.ringB,
    renderStich: () => (
      <>
        “You{" "}
        <em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringB }}>
          prepare a table
        </em>{" "}
        before me; my cup{" "}
        <em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringB }}>
          overflows
        </em>
        .”
      </>
    ),
  },
  {
    tag: "A'",
    ref: "v. 6",
    indent: 0,
    localTop: 460,
    height: 58,
    wallCenterY: 559,
    delayFrame: 6,
    accent: EXE23_PALETTE.ringA,
    renderStich: () => (
      <>
        “and I shall dwell in the{" "}
        <em style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC, color: EXE23_PALETTE.ringA }}>
          house of the LORD
        </em>{" "}
        forever.”
      </>
    ),
  },
];

interface MirrorArcPair {
  label: string;
  color: string;
  delayFrame: number;
  apexX: number;
  rightApexX: number;
  topY: number;
  botY: number;
  dLeftTop: string;
  dLeftBot: string;
  dRightTop: string;
  dRightBot: string;
  lenLeftHalf: number;
}

export const Exe23HebrewChiasmMirrorArc: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // 3 nested concentric parabolic Bezier mirror-arcs in left wing (x ∈ [90, 428])
  // and quiet echoed mirror-arcs in right wing (x ∈ [1472, 1810])
  const arcPairs = React.useMemo<MirrorArcPair[]>(() => {
    const specs = [
      { label: "A↔A'", color: EXE23_PALETTE.ringA, delayFrame: 4, apexX: 104, rightApexX: 1796, topY: 141, botY: 559 },
      { label: "B↔B'", color: EXE23_PALETTE.ringB, delayFrame: 16, apexX: 186, rightApexX: 1714, topY: 205, botY: 495 },
      { label: "C↔C'", color: EXE23_PALETTE.ringC, delayFrame: 28, apexX: 268, rightApexX: 1632, topY: 269, botY: 431 },
    ];
    return specs.map((s) => {
      const ctrlLeftX = s.apexX + (426 - s.apexX) * 0.42;
      const dLeftTop = `M 426 ${s.topY} C ${ctrlLeftX.toFixed(1)} ${s.topY}, ${s.apexX} 292, ${s.apexX} 350`;
      const dLeftBot = `M 426 ${s.botY} C ${ctrlLeftX.toFixed(1)} ${s.botY}, ${s.apexX} 408, ${s.apexX} 350`;

      const ctrlRightX = s.rightApexX - (s.rightApexX - 1474) * 0.42;
      const dRightTop = `M 1474 ${s.topY} C ${ctrlRightX.toFixed(1)} ${s.topY}, ${s.rightApexX} 292, ${s.rightApexX} 350`;
      const dRightBot = `M 1474 ${s.botY} C ${ctrlRightX.toFixed(1)} ${s.botY}, ${s.rightApexX} 408, ${s.rightApexX} 350`;

      return {
        ...s,
        dLeftTop,
        dLeftBot,
        dRightTop,
        dRightBot,
        lenLeftHalf: getLength(dLeftTop),
      };
    });
  }, []);

  const headerP = easeOutCubic(frame / 22);
  const hingeIgniteP = easeOutExpo((frame - 44) / 28);
  const hingeAxisD = "M 92 350 L 538 350";
  const evHingeAxis = evolvePath(easeOutCubic((frame - 40) / 22), hingeAxisD);

  const slateBgGradId = `${uid}-chiasm-slate-bg`;
  const hingeGlowId = `${uid}-chiasm-hinge-glow`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: EXE23_PALETTE.codexSlate,
        overflow: "hidden",
      }}
    >
      {/* Full-Wall Concentric Parabolic Mirror-Arcs & Masoretic Word-Count Symmetry */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <radialGradient id={slateBgGradId} cx="50%" cy="50%" r="66%">
            <stop offset="0%" stopColor={EXE23_PALETTE.codexCard} />
            <stop offset="68%" stopColor={EXE23_PALETTE.codexSlate} />
            <stop offset="100%" stopColor={EXE23_PALETTE.codexDeep} />
          </radialGradient>
          <radialGradient id={hingeGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={EXE23_PALETTE.hingeGold} stopOpacity={0.34} />
            <stop offset="55%" stopColor={EXE23_PALETTE.ringA} stopOpacity={0.1} />
            <stop offset="100%" stopColor={EXE23_PALETTE.codexSlate} stopOpacity={0} />
          </radialGradient>
        </defs>

        <rect x={0} y={0} width={WALL_W} height={WALL_H} fill={`url(#${slateBgGradId})`} />

        {/* Warm Ambient Illumination Behind Central Hinge X */}
        <ellipse
          cx={950}
          cy={350}
          rx={560}
          ry={120}
          fill={`url(#${hingeGlowId})`}
          opacity={hingeIgniteP * (0.82 + 0.18 * Math.sin(TAU * t))}
        />

        {/* Quiet Codex Margin Rules at x = 428 and x = 1472 */}
        <line
          x1={428}
          y1={64}
          x2={428}
          y2={636}
          stroke={EXE23_PALETTE.codexRule}
          strokeWidth={1.2}
          opacity={headerP}
        />
        <line
          x1={1472}
          y1={64}
          x2={1472}
          y2={636}
          stroke={EXE23_PALETTE.codexRule}
          strokeWidth={1.2}
          opacity={headerP}
        />

        {/* 3 Nested Concentric Parabolic Bezier Mirror-Arcs (Left Primary + Right Echo) */}
        {arcPairs.map((arc, idx) => {
          const drawP = easeInOutCubic(clamp01((frame - arc.delayFrame) / 34));
          if (drawP <= 0.01) return null;

          const evLT = evolvePath(drawP, arc.dLeftTop);
          const evLB = evolvePath(drawP, arc.dLeftBot);
          const evRT = evolvePath(drawP, arc.dRightTop);
          const evRB = evolvePath(drawP, arc.dRightBot);

          // Twin convergence spark at y = 350 when top & bottom arcs meet
          const meetP = easeOutCubic((drawP - 0.82) / 0.18);

          // Inward harmonic pulse beads pointing continuously to the chiastic center (periodic!)
          const pulseU = (t * 2 + idx * 0.28) % 1;
          const ptTop = getPointAtLength(arc.dLeftTop, pulseU * arc.lenLeftHalf);
          const ptBot = getPointAtLength(arc.dLeftBot, pulseU * arc.lenLeftHalf);

          return (
            <g key={`arc-${arc.label}`}>
              {/* Left Outer Wing Primary Mirror-Arcs (x ∈ [90, 428]) */}
              <path
                d={arc.dLeftTop}
                fill="none"
                stroke={arc.color}
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeDasharray={evLT.strokeDasharray}
                strokeDashoffset={evLT.strokeDashoffset}
              />
              <path
                d={arc.dLeftBot}
                fill="none"
                stroke={arc.color}
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeDasharray={evLB.strokeDasharray}
                strokeDashoffset={evLB.strokeDashoffset}
              />

              {/* Endpoint Anchor Ticks at Row Centers */}
              <circle cx={426} cy={arc.topY} r={3.6} fill={arc.color} opacity={drawP} />
              <circle cx={426} cy={arc.botY} r={3.6} fill={arc.color} opacity={drawP} />

              {/* Central Convergence Node on y = 350 */}
              {meetP > 0.01 && (
                <g opacity={meetP}>
                  <circle
                    cx={arc.apexX}
                    cy={350}
                    r={8 + 2.5 * Math.sin(TAU * t + idx)}
                    fill={arc.color}
                    opacity={0.24}
                  />
                  <circle
                    cx={arc.apexX}
                    cy={350}
                    r={4.2}
                    fill={EXE23_PALETTE.alabasterInk}
                    stroke={arc.color}
                    strokeWidth={1.8}
                  />
                  <text
                    x={arc.apexX}
                    y={334}
                    textAnchor="middle"
                    fill={arc.color}
                    fontFamily={FOUNDRY_FONTS.GEIST_MONO}
                    fontSize={14}
                    fontWeight={600}
                    letterSpacing="0.06em"
                  >
                    {arc.label}
                  </text>
                </g>
              )}

              {/* Inward Harmonic Pulse Tracers Gliding Toward Center X */}
              {hingeIgniteP > 0.1 && ptTop && ptBot && (
                <g opacity={hingeIgniteP * 0.9}>
                  <circle cx={ptTop.x} cy={ptTop.y} r={3.2} fill={EXE23_PALETTE.alabasterInk} />
                  <circle cx={ptBot.x} cy={ptBot.y} r={3.2} fill={EXE23_PALETTE.alabasterInk} />
                </g>
              )}

              {/* Right Outer Wing Quiet Echoed Mirror-Arcs (x ∈ [1472, 1810]) */}
              <path
                d={arc.dRightTop}
                fill="none"
                stroke={arc.color}
                strokeWidth={1.6}
                opacity={0.36}
                strokeDasharray={evRT.strokeDasharray}
                strokeDashoffset={evRT.strokeDashoffset}
              />
              <path
                d={arc.dRightBot}
                fill="none"
                stroke={arc.color}
                strokeWidth={1.6}
                opacity={0.36}
                strokeDasharray={evRB.strokeDasharray}
                strokeDashoffset={evRB.strokeDashoffset}
              />
              {meetP > 0.01 && (
                <circle
                  cx={arc.rightApexX}
                  cy={350}
                  r={3.2}
                  fill={arc.color}
                  opacity={0.44 * meetP}
                />
              )}
            </g>
          );
        })}

        {/* Golden Hinge Axis Ray at y = 350 Feeding Directly Into Center Row X */}
        <path
          d={hingeAxisD}
          fill="none"
          stroke={EXE23_PALETTE.hingeGold}
          strokeWidth={2.2}
          strokeDasharray={evHingeAxis.strokeDasharray}
          strokeDashoffset={evHingeAxis.strokeDashoffset}
        />

        {/* Right Wing Masoretic 26-Word Arithmetic Balance Annotation */}
        <g opacity={hingeIgniteP * 0.78}>
          <line
            x1={1524}
            y1={350}
            x2={1808}
            y2={350}
            stroke={EXE23_PALETTE.hingeGold}
            strokeWidth={1.3}
            strokeDasharray="4 4"
          />
          <text
            x={1666}
            y={242}
            textAnchor="middle"
            fill={EXE23_PALETTE.mutedInk}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={15}
            letterSpacing="0.14em"
          >
            26 HEBREW WORDS
          </text>
          <text
            x={1666}
            y={263}
            textAnchor="middle"
            fill={EXE23_PALETTE.ringA}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={13}
            letterSpacing="0.12em"
          >
            YHWH AS SHEPHERD (3RD PERSON)
          </text>
          <text
            x={1666}
            y={342}
            textAnchor="middle"
            fill={EXE23_PALETTE.hingeGold}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={15}
            fontWeight={700}
            letterSpacing="0.16em"
          >
            ❖ PIVOT: “YOU” ❖
          </text>
          <text
            x={1666}
            y={445}
            textAnchor="middle"
            fill={EXE23_PALETTE.mutedInk}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={15}
            letterSpacing="0.14em"
          >
            26 HEBREW WORDS
          </text>
          <text
            x={1666}
            y={466}
            textAnchor="middle"
            fill={EXE23_PALETTE.ringB}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={13}
            letterSpacing="0.12em"
          >
            YHWH AS HOST (2ND PERSON)
          </text>
        </g>
      </svg>

      {/* ── 7-TIER STEPPED CHIASM INSIDE 1026×560 SAFEBOX (ZERO CLIPPING) ── */}
      <SafeBox
        showGuides={showGuides}
        style={{
          display: "block",
          textAlign: "left",
        }}
      >
        {/* Compact Scholarly Header (local y = 8..32) */}
        <div
          style={{
            position: "absolute",
            top: 8,
            left: 0,
            right: 0,
            height: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 17,
            letterSpacing: "0.15em",
            color: EXE23_PALETTE.mutedInk,
            opacity: headerP,
          }}
        >
          <span>PSALM 23:1–6 · HEBREW CHIASTIC RING COMPOSITION</span>
          <span style={{ color: EXE23_PALETTE.hingeGold }}>26 + [3] + 26 MASORETIC WORDS</span>
        </div>

        {/* 7 Stepped Rows (local y = 42..518, strictly inside 560px!) */}
        {CHIASM_TIERS.map((tier) => {
          const revealP = tier.isCenter
            ? hingeIgniteP
            : easeOutCubic((frame - tier.delayFrame) / 22);

          if (tier.isCenter) {
            return (
              <div
                key={tier.tag}
                style={{
                  position: "absolute",
                  top: tier.localTop,
                  left: tier.indent,
                  width: 1026 - tier.indent,
                  height: tier.height,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0 24px 0 18px",
                  boxSizing: "border-box",
                  borderRadius: 10,
                  backgroundColor: EXE23_PALETTE.codexCard,
                  border: `1.8px solid ${EXE23_PALETTE.hingeGold}`,
                  boxShadow: "0 8px 28px rgba(6, 10, 18, 0.55)",
                  opacity: revealP,
                  transform: `translateX(${(1 - revealP) * -18}px) scale(${0.97 + 0.03 * revealP})`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                  {/* GEIST_MONO Center Ring Pill */}
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 14px",
                      borderRadius: 6,
                      backgroundColor: "rgba(232, 192, 103, 0.16)",
                      border: `1.4px solid ${EXE23_PALETTE.hingeGold}`,
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 18,
                      fontWeight: 700,
                      letterSpacing: "0.08em",
                      color: EXE23_PALETTE.hingeGold,
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span>X</span>
                    <span style={{ opacity: 0.72, fontSize: 15 }}>{tier.ref}</span>
                  </div>

                  {/* BOSKA wght 700 <GoldFoilText> Center Thesis */}
                  <GoldFoilText
                    style={{
                      fontFamily: FOUNDRY_FONTS.BOSKA,
                      fontVariationSettings: '"wght" 700',
                      fontSize: 35,
                      letterSpacing: "0.03em",
                      whiteSpace: "nowrap",
                    }}
                  >
                    “FOR YOU ARE WITH ME”
                  </GoldFoilText>
                </div>

                {/* RTL Hebrew Center Phrase: כִּי־אַתָּה עִמָּדִי */}
                <div
                  dir="rtl"
                  style={{
                    fontFamily: FOUNDRY_FONTS.HEBREW,
                    fontWeight: 700,
                    fontSize: 36,
                    lineHeight: 1.2,
                    color: EXE23_PALETTE.alabasterInk,
                    whiteSpace: "nowrap",
                  }}
                >
                  כִּי־אַתָּה עִמָּדִי
                </div>
              </div>
            );
          }

          return (
            <div
              key={tier.tag}
              style={{
                position: "absolute",
                top: tier.localTop,
                left: tier.indent,
                width: 1026 - tier.indent,
                height: tier.height,
                display: "flex",
                alignItems: "center",
                gap: 16,
                paddingLeft: 10,
                boxSizing: "border-box",
                borderLeft: `3px solid ${tier.accent}`,
                opacity: revealP,
                transform: `translateX(${(1 - revealP) * -14}px)`,
              }}
            >
              {/* GEIST_MONO Ring Pill */}
              <div
                style={{
                  minWidth: 112,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "5px 12px",
                  borderRadius: 6,
                  backgroundColor: EXE23_PALETTE.codexCard,
                  border: `1.2px solid ${tier.accent}`,
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 17,
                  fontWeight: 600,
                  color: tier.accent,
                  whiteSpace: "nowrap",
                }}
              >
                <span>{tier.tag}</span>
                <span style={{ fontSize: 14, color: EXE23_PALETTE.mutedInk }}>{tier.ref}</span>
              </div>

              {/* NEWSREADER 26px Paired Stich Line */}
              <div
                style={{
                  fontFamily: FOUNDRY_FONTS.NEWSREADER,
                  fontVariationSettings: '"opsz" 28, "wght" 430',
                  fontSize: 26,
                  lineHeight: 1.28,
                  color: EXE23_PALETTE.alabasterInk,
                  whiteSpace: "nowrap",
                }}
              >
                {tier.renderStich()}
              </div>
            </div>
          );
        })}
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #24 · EXE-24-Greek-Interlinear-Syntax-Tree
// Ephesians 2:8–9 · Dual Interlinear Greek-to-English Morphing Syntax Tree:
// Clarendon Scholar Ivory (#F7F4EC) board with P46 papyrus folio apparatus in
// outer wings. Five Greek lexical columns (Gentium Plus 700, 38px) + GEIST_MONO
// parsing pills land on ruled baselines (0–1.1s); overhead syntactic dependency
// arcs link ἐστε + σεσῳσμένοι (#AD2E28) to Τῇ χάριτί (#235A96) & διὰ πίστεως
// (#48693A) (1.0–2.2s); cubic Bezier word-order crossover ribbons connect down
// to English ESV tokens (1.2–2.5s) where "have been saved" blooms in ROBOTO_FLEX
// zero-reflow GRAD (-20 → +150), underscored by GAMBETTA true italic note.
// ═══════════════════════════════════════════════════════════════════════════════

const EXE24_PALETTE = {
  ivory: "#F7F4EC",
  ivoryCard: "#EFEADE",
  ivoryDeep: "#E6DFCF",
  ruleWarm: "#C7BFAE",
  ironSlate: "#1C232E",
  mutedSlate: "#555E6B",
  crimson: "#AD2E28",
  crimsonTint: "#F4E3E1",
  cobalt: "#235A96",
  cobaltTint: "#E1EAF4",
  olive: "#48693A",
  oliveTint: "#E5EDE1",
} as const;

interface GreekTokenCol {
  greek: string;
  pill: string;
  color: string;
  tint: string;
  left: number;
  width: number;
  cx: number;
}

interface EnglishTokenBox {
  text: string;
  color: string;
  tint: string;
  left: number;
  width: number;
  cx: number;
  isGradHero?: boolean;
}

const GREEK_COLS: GreekTokenCol[] = [
  {
    greek: "Τῇ γὰρ χάριτί",
    pill: "DAT · GRACE",
    color: EXE24_PALETTE.cobalt,
    tint: EXE24_PALETTE.cobaltTint,
    left: 6,
    width: 244,
    cx: 128,
  },
  {
    greek: "ἐστε",
    pill: "PRES.IND",
    color: EXE24_PALETTE.crimson,
    tint: EXE24_PALETTE.crimsonTint,
    left: 262,
    width: 140,
    cx: 332,
  },
  {
    greek: "σεσῳσμένοι",
    pill: "PERF.PASS.PTCP",
    color: EXE24_PALETTE.crimson,
    tint: EXE24_PALETTE.crimsonTint,
    left: 414,
    width: 236,
    cx: 532,
  },
  {
    greek: "διὰ",
    pill: "PREP",
    color: EXE24_PALETTE.olive,
    tint: EXE24_PALETTE.oliveTint,
    left: 662,
    width: 132,
    cx: 728,
  },
  {
    greek: "πίστεως",
    pill: "GEN · FAITH",
    color: EXE24_PALETTE.olive,
    tint: EXE24_PALETTE.oliveTint,
    left: 806,
    width: 214,
    cx: 913,
  },
];

const ENGLISH_COLS: EnglishTokenBox[] = [
  {
    text: "For by grace",
    color: EXE24_PALETTE.cobalt,
    tint: EXE24_PALETTE.cobaltTint,
    left: 6,
    width: 220,
    cx: 116,
  },
  {
    text: "you",
    color: EXE24_PALETTE.ironSlate,
    tint: EXE24_PALETTE.ivoryCard,
    left: 238,
    width: 112,
    cx: 294,
  },
  {
    text: "have been saved",
    color: EXE24_PALETTE.crimson,
    tint: EXE24_PALETTE.crimsonTint,
    left: 362,
    width: 288,
    cx: 506,
    isGradHero: true,
  },
  {
    text: "through",
    color: EXE24_PALETTE.olive,
    tint: EXE24_PALETTE.oliveTint,
    left: 662,
    width: 166,
    cx: 745,
  },
  {
    text: "faith",
    color: EXE24_PALETTE.olive,
    tint: EXE24_PALETTE.oliveTint,
    left: 840,
    width: 180,
    cx: 930,
  },
];

export const Exe24GreekInterlinearSyntaxTree: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  const headerP = easeOutCubic(frame / 20);

  // Overhead syntactic dependency arcs (1.0–2.2s = frames 30..66)
  const predBridgeP = easeOutCubic((frame - 28) / 22);
  const datArcP = easeInOutCubic(clamp01((frame - 34) / 28));
  const prepArcP = easeInOutCubic(clamp01((frame - 38) / 28));

  // Word-order cubic Bezier crossover ribbons (1.2–2.5s = frames 36..75)
  const ribbonMorphP = easeInOutCubic(clamp01((frame - 36) / 36));
  const engCardsP = easeOutCubic((frame - 44) / 24);

  // Zero-reflow ROBOTO_FLEX GRAD axis bloom (-20 -> +150) on "have been saved"
  const gradBloomP = interpolate(frame, [52, 82], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const gradAxisValue = Math.round(-20 + gradBloomP * 170);
  const heroTextColor = interpolateColors(
    gradBloomP,
    [0, 1],
    [EXE24_PALETTE.ironSlate, EXE24_PALETTE.crimson]
  );

  const noteP = easeOutCubic((frame - 58) / 24);

  // Overhead SVG syntactic dependency paths inside 1026×560 SafeBox coords
  const predCoreD = "M 332 128 C 332 90, 532 90, 532 128";
  const datInstrD = "M 432 98 C 390 46, 175 46, 128 128";
  const channelArcD = "M 432 98 C 520 48, 760 48, 820 104";
  const prepSubArcD = "M 728 128 C 728 96, 913 96, 913 128";

  const evPredCore = evolvePath(predBridgeP, predCoreD);
  const evDatInstr = evolvePath(datArcP, datInstrD);
  const evChannelArc = evolvePath(prepArcP, channelArcD);
  const evPrepSubArc = evolvePath(prepArcP, prepSubArcD);

  // Precompute straight -> crossover morphed cubic Bezier paths via interpolatePath
  const crossoverRibbons = React.useMemo(() => {
    const pairs = [
      { gx: 128, ex: 116, color: EXE24_PALETTE.cobalt, dashed: false },
      { gx: 332, ex: 294, color: EXE24_PALETTE.crimson, dashed: false },
      // Periphrastic auxiliary fusion ribbon: ἐστε (332) ALSO feeds "have been saved" (484)!
      { gx: 332, ex: 484, color: EXE24_PALETTE.crimson, dashed: true },
      { gx: 532, ex: 522, color: EXE24_PALETTE.crimson, dashed: false },
      { gx: 728, ex: 745, color: EXE24_PALETTE.olive, dashed: false },
      { gx: 913, ex: 930, color: EXE24_PALETTE.olive, dashed: false },
    ];
    return pairs.map((p) => {
      const straightD = `M ${p.gx} 242 C ${p.gx} 282, ${p.gx} 322, ${p.gx} 364`;
      const targetD = `M ${p.gx} 242 C ${p.gx} 303, ${p.ex} 303, ${p.ex} 364`;
      return {
        ...p,
        straightD,
        targetD,
        len: getLength(targetD),
      };
    });
  }, []);

  const boardGradId = `${uid}-clarendon-ivory-bg`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: EXE24_PALETTE.ivory,
        overflow: "hidden",
      }}
    >
      {/* ── OUTER WINGS: CLARENDON CRITICAL APPARATUS & PAPYRUS P46 FOLIO RULES ── */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <radialGradient id={boardGradId} cx="50%" cy="50%" r="68%">
            <stop offset="0%" stopColor={EXE24_PALETTE.ivory} />
            <stop offset="76%" stopColor={EXE24_PALETTE.ivory} />
            <stop offset="100%" stopColor={EXE24_PALETTE.ivoryDeep} />
          </radialGradient>
        </defs>

        <rect x={0} y={0} width={WALL_W} height={WALL_H} fill={`url(#${boardGradId})`} />

        {/* Vertical Apparatus Column Dividers Flanking SafeBox */}
        <line x1={422} y1={48} x2={422} y2={652} stroke={EXE24_PALETTE.ruleWarm} strokeWidth={1.4} />
        <line x1={416} y1={48} x2={416} y2={652} stroke={EXE24_PALETTE.ruleWarm} strokeWidth={0.8} />
        <line x1={1478} y1={48} x2={1478} y2={652} stroke={EXE24_PALETTE.ruleWarm} strokeWidth={1.4} />
        <line x1={1484} y1={48} x2={1484} y2={652} stroke={EXE24_PALETTE.ruleWarm} strokeWidth={0.8} />

        {/* Left Wing (x ∈ [48, 396]): Papyrus P46 (c. AD 200) Folio Rulings & Uncial Witness */}
        <g opacity={headerP * 0.86}>
          <text
            x={58}
            y={86}
            fill={EXE24_PALETTE.mutedSlate}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={15}
            fontWeight={600}
            letterSpacing="0.14em"
          >
            WITNESS · PAPYRUS P46 (FOL. 76R)
          </text>
          {[0, 1, 2, 3, 4, 5].map((row) => {
            const ry = 132 + row * 54;
            const uncialLines = [
              "ΤΗΓΑΡΧΑΡΙΤΙΕΣΤΕ",
              "ΣΕΣΩΣΜΕΝΟΙΔΙΑ",
              "ΠΙΣΤΕΩΣΚΑΙΤΟΥΤΟ",
              "ΟΥΚΕΞΥΜΩΝΘΕΟΥ",
              "ΤΟΔΩΡΟΝΟΥΚΕΞ",
              "ΕΡΓΩΝΙΝΑΜΗΤΙΣ",
            ];
            return (
              <g key={`p46-${row}`}>
                <line
                  x1={58}
                  y1={ry + 10}
                  x2={392}
                  y2={ry + 10}
                  stroke={EXE24_PALETTE.ruleWarm}
                  strokeWidth={1}
                />
                <text
                  x={58}
                  y={ry}
                  fill={EXE24_PALETTE.mutedSlate}
                  fontFamily={FOUNDRY_FONTS.GEIST_MONO}
                  fontSize={12}
                  opacity={0.7}
                >
                  {(row + 1) * 5}
                </text>
                <text
                  x={88}
                  y={ry}
                  fill={EXE24_PALETTE.ironSlate}
                  fontFamily={FOUNDRY_FONTS.GREEK}
                  fontSize={21}
                  letterSpacing="0.12em"
                  opacity={row <= 1 ? 0.54 : 0.24}
                >
                  {uncialLines[row]}
                </text>
              </g>
            );
          })}
          <rect
            x={58}
            y={496}
            width={334}
            height={112}
            rx={6}
            fill={EXE24_PALETTE.ivoryCard}
            stroke={EXE24_PALETTE.ruleWarm}
            strokeWidth={1.2}
          />
          <text
            x={76}
            y={526}
            fill={EXE24_PALETTE.cobalt}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={14}
            fontWeight={700}
            letterSpacing="0.1em"
          >
            INSTRUMENTAL DATIVE
          </text>
          <text
            x={76}
            y={554}
            fill={EXE24_PALETTE.ironSlate}
            fontFamily={FOUNDRY_FONTS.NEWSREADER}
            fontSize={19}
          >
            Grace is the objective cause;
          </text>
          <text
            x={76}
            y={580}
            fill={EXE24_PALETTE.ironSlate}
            fontFamily={FOUNDRY_FONTS.NEWSREADER}
            fontSize={19}
          >
            not human merit (Eph 2:9).
          </text>
        </g>

        {/* Right Wing (x ∈ [1504, 1842]): Perfect-Aspect Aktionsart Vector Diagram */}
        <g opacity={headerP * 0.88}>
          <text
            x={1508}
            y={86}
            fill={EXE24_PALETTE.mutedSlate}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={15}
            fontWeight={600}
            letterSpacing="0.14em"
          >
            GREEK PERFECT ASPECT
          </text>

          <rect
            x={1508}
            y={114}
            width={334}
            height={176}
            rx={6}
            fill={EXE24_PALETTE.ivoryCard}
            stroke={EXE24_PALETTE.ruleWarm}
            strokeWidth={1.2}
          />
          {/* Punctiliar Past Event -> Abiding State Vector */}
          <circle cx={1546} cy={176} r={7} fill={EXE24_PALETTE.crimson} />
          <line
            x1={1553}
            y1={176}
            x2={1802}
            y2={176}
            stroke={EXE24_PALETTE.crimson}
            strokeWidth={3}
          />
          <polygon points="1812,176 1798,169 1798,183" fill={EXE24_PALETTE.crimson} />
          <text
            x={1536}
            y={154}
            fill={EXE24_PALETTE.crimson}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={13}
            fontWeight={700}
          >
            PAST ACTION
          </text>
          <text
            x={1666}
            y={154}
            fill={EXE24_PALETTE.ironSlate}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={13}
            fontWeight={700}
          >
            PRESENT STATE
          </text>
          <text
            x={1528}
            y={218}
            fill={EXE24_PALETTE.ironSlate}
            fontFamily={FOUNDRY_FONTS.GREEK}
            fontWeight={700}
            fontSize={23}
          >
            ἐστε + σεσῳσμένοι
          </text>
          <text
            x={1528}
            y={248}
            fill={EXE24_PALETTE.mutedSlate}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={13}
            letterSpacing="0.06em"
          >
            σῴζω · REDUPLICATED STEM σε-
          </text>

          {/* Grammatical Color Key Box */}
          <rect
            x={1508}
            y={324}
            width={334}
            height={284}
            rx={6}
            fill={EXE24_PALETTE.ivoryCard}
            stroke={EXE24_PALETTE.ruleWarm}
            strokeWidth={1.2}
          />
          <text
            x={1528}
            y={356}
            fill={EXE24_PALETTE.mutedSlate}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={14}
            fontWeight={700}
            letterSpacing="0.12em"
          >
            PARSING APPARATUS
          </text>
          <circle cx={1536} cy={394} r={5.5} fill={EXE24_PALETTE.cobalt} />
          <text
            x={1552}
            y={399}
            fill={EXE24_PALETTE.ironSlate}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={15}
          >
            DATIVE · GROUND OF GRACE
          </text>
          <circle cx={1536} cy={438} r={5.5} fill={EXE24_PALETTE.crimson} />
          <text
            x={1552}
            y={443}
            fill={EXE24_PALETTE.ironSlate}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={15}
          >
            PERIPHRASTIC PREDICATE
          </text>
          <circle cx={1536} cy={482} r={5.5} fill={EXE24_PALETTE.olive} />
          <text
            x={1552}
            y={487}
            fill={EXE24_PALETTE.ironSlate}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={15}
          >
            GENITIVE · RECEPTIVE MEANS
          </text>
          <line
            x1={1528}
            y1={516}
            x2={1822}
            y2={516}
            stroke={EXE24_PALETTE.ruleWarm}
            strokeWidth={1}
          />
          <text
            x={1528}
            y={548}
            fill={EXE24_PALETTE.mutedSlate}
            fontFamily={FOUNDRY_FONTS.NEWSREADER_ITALIC}
            fontSize={19}
          >
            “And this is not your own doing;
          </text>
          <text
            x={1528}
            y={575}
            fill={EXE24_PALETTE.mutedSlate}
            fontFamily={FOUNDRY_FONTS.NEWSREADER_ITALIC}
            fontSize={19}
          >
            it is the gift of God.” (v. 8b)
          </text>
        </g>
      </svg>

      {/* ── CLARENDON EXEGETICAL SYNTAX BOARD INSIDE 1026×560 SAFEBOX ── */}
      <SafeBox
        showGuides={showGuides}
        style={{
          display: "block",
          textAlign: "center",
        }}
      >
        {/* Top Header (y = 6..30) */}
        <div
          style={{
            position: "absolute",
            top: 6,
            left: 6,
            right: 6,
            height: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: `1.2px solid ${EXE24_PALETTE.ruleWarm}`,
            paddingBottom: 6,
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: "0.14em",
            color: EXE24_PALETTE.ironSlate,
            opacity: headerP,
          }}
        >
          <span>EPHESIANS 2:8 · PERIPHRASTIC PERFECT PASSIVE SYNTAX</span>
          <span style={{ color: EXE24_PALETTE.crimson, fontSize: 16 }}>NA28 · ESV INTERLINEAR</span>
        </div>

        {/* Internal Pixel-Locked SVG Layer for Overhead Dependency Arcs & Crossover Ribbons */}
        <svg
          width={1026}
          height={560}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          {/* Overhead Syntactic Dependency Arcs (y = 38..128) */}
          <path
            d={predCoreD}
            fill="none"
            stroke={EXE24_PALETTE.crimson}
            strokeWidth={2.5}
            strokeDasharray={evPredCore.strokeDasharray}
            strokeDashoffset={evPredCore.strokeDashoffset}
          />
          <path
            d={datInstrD}
            fill="none"
            stroke={EXE24_PALETTE.cobalt}
            strokeWidth={2.3}
            strokeDasharray={evDatInstr.strokeDasharray}
            strokeDashoffset={evDatInstr.strokeDashoffset}
          />
          <path
            d={channelArcD}
            fill="none"
            stroke={EXE24_PALETTE.olive}
            strokeWidth={2.3}
            strokeDasharray={evChannelArc.strokeDasharray}
            strokeDashoffset={evChannelArc.strokeDashoffset}
          />
          <path
            d={prepSubArcD}
            fill="none"
            stroke={EXE24_PALETTE.olive}
            strokeWidth={1.8}
            strokeDasharray={evPrepSubArc.strokeDasharray}
            strokeDashoffset={evPrepSubArc.strokeDashoffset}
          />

          {/* Overhead Dependency Arc Labels */}
          {datArcP > 0.45 && (
            <g opacity={clamp01((datArcP - 0.45) * 2)}>
              <rect
                x={202}
                y={43}
                width={136}
                height={22}
                rx={4}
                fill={EXE24_PALETTE.cobaltTint}
                stroke={EXE24_PALETTE.cobalt}
                strokeWidth={1}
              />
              <text
                x={270}
                y={58}
                textAnchor="middle"
                fill={EXE24_PALETTE.cobalt}
                fontFamily={FOUNDRY_FONTS.GEIST_MONO}
                fontSize={13}
                fontWeight={700}
              >
                INSTRUMENT
              </text>
            </g>
          )}

          {predBridgeP > 0.45 && (
            <g opacity={clamp01((predBridgeP - 0.45) * 2)}>
              <rect
                x={362}
                y={82}
                width={140}
                height={22}
                rx={4}
                fill={EXE24_PALETTE.crimsonTint}
                stroke={EXE24_PALETTE.crimson}
                strokeWidth={1}
              />
              <text
                x={432}
                y={97}
                textAnchor="middle"
                fill={EXE24_PALETTE.crimson}
                fontFamily={FOUNDRY_FONTS.GEIST_MONO}
                fontSize={13}
                fontWeight={700}
              >
                PREDICATE CORE
              </text>
            </g>
          )}

          {prepArcP > 0.45 && (
            <g opacity={clamp01((prepArcP - 0.45) * 2)}>
              <rect
                x={584}
                y={45}
                width={144}
                height={22}
                rx={4}
                fill={EXE24_PALETTE.oliveTint}
                stroke={EXE24_PALETTE.olive}
                strokeWidth={1}
              />
              <text
                x={656}
                y={60}
                textAnchor="middle"
                fill={EXE24_PALETTE.olive}
                fontFamily={FOUNDRY_FONTS.GEIST_MONO}
                fontSize={13}
                fontWeight={700}
              >
                MEANS · CHANNEL
              </text>
            </g>
          )}

          {/* Middle Word-Order Cubic Bezier Crossover Ribbons (y = 242..364) */}
          {crossoverRibbons.map((rb, idx) => {
            if (ribbonMorphP <= 0.01) return null;
            const morphedD = interpolatePath(ribbonMorphP, rb.straightD, rb.targetD);
            const evRb = evolvePath(ribbonMorphP, morphedD);
            const pulseU = (t * 2 + idx * 0.17) % 1;
            const pulsePt =
              ribbonMorphP >= 0.98 ? getPointAtLength(rb.targetD, pulseU * rb.len) : null;

            return (
              <g key={`ribbon-${idx}`}>
                {/* Soft Translucent Ribbon Sheath */}
                {!rb.dashed && (
                  <path
                    d={morphedD}
                    fill="none"
                    stroke={rb.color}
                    strokeWidth={15}
                    opacity={0.13 * ribbonMorphP}
                    strokeLinecap="butt"
                  />
                )}
                {/* Crisp Axial Syntactic Mapping Thread */}
                <path
                  d={morphedD}
                  fill="none"
                  stroke={rb.color}
                  strokeWidth={rb.dashed ? 1.9 : 2.3}
                  strokeDasharray={rb.dashed ? "5 4" : evRb.strokeDasharray}
                  strokeDashoffset={rb.dashed ? 0 : evRb.strokeDashoffset}
                  opacity={rb.dashed ? ribbonMorphP * 0.82 : 1}
                />
                <circle cx={rb.gx} cy={242} r={3.6} fill={rb.color} opacity={ribbonMorphP} />
                <circle cx={rb.ex} cy={364} r={3.6} fill={rb.color} opacity={ribbonMorphP} />
                {pulsePt && (
                  <circle cx={pulsePt.x} cy={pulsePt.y} r={3} fill={rb.color} opacity={0.75} />
                )}
              </g>
            );
          })}
        </svg>

        {/* Row 1: 5 Greek Lexical Columns (y = 128..240) */}
        {GREEK_COLS.map((col, idx) => {
          const colP = easeOutCubic((frame - 4 - idx * 4) / 22);
          return (
            <div
              key={`grk-${idx}`}
              style={{
                position: "absolute",
                top: 128,
                left: col.left,
                width: col.width,
                height: 112,
                boxSizing: "border-box",
                borderRadius: 8,
                backgroundColor: EXE24_PALETTE.ivoryCard,
                border: `1.4px solid ${EXE24_PALETTE.ruleWarm}`,
                borderTop: `3.5px solid ${col.color}`,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 8px 10px",
                opacity: colP,
                transform: `translateY(${(1 - colP) * -12}px)`,
              }}
            >
              {/* Polytonic Greek Lemma (Gentium Plus 700, 38px) */}
              <div
                style={{
                  width: "100%",
                  fontFamily: FOUNDRY_FONTS.GREEK,
                  fontWeight: 700,
                  fontSize: 37,
                  lineHeight: 1.22,
                  color: EXE24_PALETTE.ironSlate,
                  borderBottom: `1px solid ${EXE24_PALETTE.ruleWarm}`,
                  paddingBottom: 6,
                  whiteSpace: "nowrap",
                }}
              >
                {col.greek}
              </div>

              {/* Crisp GEIST_MONO Parsing Pill (18px) */}
              <div
                style={{
                  padding: "3px 10px",
                  borderRadius: 5,
                  backgroundColor: col.tint,
                  border: `1px solid ${col.color}`,
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                  color: col.color,
                  whiteSpace: "nowrap",
                }}
              >
                {col.pill}
              </div>
            </div>
          );
        })}

        {/* Row 2: 5 Natural English ESV Gloss Token Boxes (y = 366..446) */}
        {ENGLISH_COLS.map((box, idx) => {
          const boxP = easeOutCubic((frame - 42 - idx * 3) / 22);
          return (
            <div
              key={`eng-${idx}`}
              style={{
                position: "absolute",
                top: 366,
                left: box.left,
                width: box.width,
                height: 80,
                boxSizing: "border-box",
                borderRadius: 8,
                backgroundColor: box.isGradHero ? box.tint : EXE24_PALETTE.ivory,
                border: `${box.isGradHero ? 2 : 1.4}px solid ${box.isGradHero ? box.color : EXE24_PALETTE.ruleWarm}`,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 3,
                opacity: engCardsP * boxP,
                transform: `translateY(${(1 - boxP) * 10}px)`,
              }}
            >
              {box.isGradHero ? (
                <>
                  {/* True Zero-Reflow ROBOTO_FLEX GRAD (-20 -> +150) Emphasis Bloom */}
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
                      fontVariationSettings: `"wght" 560, "GRAD" ${gradAxisValue}`,
                      fontSize: 29,
                      lineHeight: 1.15,
                      color: heroTextColor,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {box.text}
                  </span>
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 13,
                      fontWeight: 600,
                      letterSpacing: "0.08em",
                      color: EXE24_PALETTE.crimson,
                    }}
                  >
                    COMPLETED · ABIDING
                  </span>
                </>
              ) : (
                <span
                  style={{
                    fontFamily: FOUNDRY_FONTS.NEWSREADER,
                    fontVariationSettings: '"opsz" 32, "wght" 470',
                    fontSize: 28,
                    lineHeight: 1.2,
                    color: box.color,
                    whiteSpace: "nowrap",
                  }}
                >
                  {box.text}
                </span>
              )}
            </div>
          );
        })}

        {/* Bottom Scholarly Synthesis Note in GAMBETTA True Italic (28px, y = 466..548) */}
        <div
          style={{
            position: "absolute",
            top: 468,
            left: 16,
            right: 16,
            paddingTop: 12,
            borderTop: `1.2px solid ${EXE24_PALETTE.ruleWarm}`,
            fontFamily: FOUNDRY_FONTS.GAMBETTA,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 480',
            fontSize: 28,
            lineHeight: 1.3,
            color: EXE24_PALETTE.ironSlate,
            opacity: noteP,
            transform: `translateY(${(1 - noteP) * 10}px)`,
          }}
        >
          “Completed past action with abiding present reality — grace is the ground, faith the
          open hand.”
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #25 · EXE-25-Typology-Shadow-Substance-Bridge
// Exodus 12:13 → John 1:29 / Colossians 2:17 · Dual-Polarity Typology Bridge:
// Split right at x = 950px:
// - Left Half (x < 950): Sinai Shadow Basalt (#1E1B19), Hyssop Crimson (#9E2A1E)
//   doorpost/lintel threshold marks in left wing, and Bone Ink (#EAE2D3) OT
//   SHADOW (σκιά) in ERODE (wght 480) + RTL HEBREW (הַפָּסַח — ha-pesaḥ).
// - Right Half (x >= 950): Wipes open (0.9–2.3s) in Sunlit Resurrection Alabaster
//   (#F6F0E4) with Umber Ink (#211813) NT SUBSTANCE (σῶμα) in BOSKA (wght 700) +
//   Polytonic GREEK (ὁ ἀμνὸς τοῦ θεοῦ).
// - Luminous parabolic covenant bridge arc (#C87547 copper → #E6B84C gold)
//   spans across x = 950 crowned by a central COL 2:17 hinge badge.
// ═══════════════════════════════════════════════════════════════════════════════

const EXE25_PALETTE = {
  sinaiBasalt: "#1E1B19",
  sinaiDeep: "#151210",
  sinaiStoneRule: "#38312C",
  hyssopCrimson: "#9E2A1E",
  hyssopGlow: "#C23B2D",
  boneInk: "#EAE2D3",
  boneMuted: "#B7AC9B",
  alabaster: "#F6F0E4",
  alabasterEdge: "#EAE0CE",
  alabasterRule: "#D2C5AF",
  umberInk: "#211813",
  umberMuted: "#6A5545",
  copper: "#C87547",
  gold: "#E6B84C",
} as const;

export const Exe25TypologyShadowSubstanceBridge: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Left dark basalt OT Type engraves (0–1.1s = frames 0..33)
  const otLintelP = easeInOutCubic(clamp01(frame / 30));
  const otCopyP = easeOutCubic((frame - 4) / 26);

  // Central x = 950 meridian scores vertically + sunlit alabaster panel wipes open (0.9–2.3s = frames 27..69)
  const meridianScoreP = easeOutCubic((frame - 27) / 22);
  const alabasterWipeP = interpolate(frame, [29, 68], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const ntCopyP = easeOutCubic((frame - 42) / 26);

  // Parabolic copper -> gold covenant bridge arc spanning x = 950 (frames 36..76)
  const bridgeArcP = easeInOutCubic(clamp01((frame - 36) / 38));
  const colBadgeP = easeOutExpo((frame - 52) / 26);

  // Left Wing Passover stone doorway & hyssop-crimson threshold strokes (x < 420)
  const lintelBloodD = "M 92 162 Q 224 152 356 162";
  const leftPostBloodD = "M 114 166 Q 108 320 114 510";
  const rightPostBloodD = "M 334 166 Q 340 320 334 510";
  const evLintel = evolvePath(otLintelP, lintelBloodD);
  const evLeftPost = evolvePath(clamp01((otLintelP - 0.15) / 0.85), leftPostBloodD);
  const evRightPost = evolvePath(clamp01((otLintelP - 0.15) / 0.85), rightPostBloodD);

  // Meridian line & Parabolic Covenant Bridge Arc (wall coords: x = 675 -> 950 -> 1225)
  const meridianLineD = "M 950 0 L 950 700";
  const evMeridian = evolvePath(meridianScoreP, meridianLineD);

  const covenantArcD = "M 672 184 Q 950 54 1228 184";
  const evCovenantArc = evolvePath(bridgeArcP, covenantArcD);
  const covenantArcLen = React.useMemo(() => getLength(covenantArcD), []);

  // Periodic covenant fulfillment light bead traveling Shadow -> Substance (periodic over t!)
  const arcTracerU = (t * 2) % 1;
  const arcTracerPt =
    bridgeArcP >= 0.98 ? getPointAtLength(covenantArcD, arcTracerU * covenantArcLen) : null;

  const bridgeGradId = `${uid}-covenant-copper-gold`;
  const meridianGradId = `${uid}-meridian-copper-gold`;
  const basaltGradId = `${uid}-sinai-basalt-bg`;
  const alabasterGradId = `${uid}-resurrection-alabaster-bg`;

  // Right panel clipPath wipes open from x = 950 to x = 1900
  const wipeRightClipX = 950 + alabasterWipeP * 950;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: EXE25_PALETTE.sinaiBasalt,
        overflow: "hidden",
      }}
    >
      {/* ── LEFT HALF BASE (x < 950): SINAI SHADOW BASALT & HYSSOP THRESHOLD WING ── */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <radialGradient id={basaltGradId} cx="32%" cy="50%" r="65%">
            <stop offset="0%" stopColor={EXE25_PALETTE.sinaiBasalt} />
            <stop offset="100%" stopColor={EXE25_PALETTE.sinaiDeep} />
          </radialGradient>
        </defs>

        <rect x={0} y={0} width={950} height={WALL_H} fill={`url(#${basaltGradId})`} />

        {/* Left Outer Wing (x ∈ [64, 396]): Hewn Passover Doorpost & Hyssop-Crimson Marks */}
        <g opacity={0.95}>
          {/* Stone Lintel & Jambs */}
          <rect
            x={82}
            y={136}
            width={284}
            height={38}
            fill="none"
            stroke={EXE25_PALETTE.sinaiStoneRule}
            strokeWidth={2}
          />
          <rect
            x={96}
            y={174}
            width={36}
            height={422}
            fill="none"
            stroke={EXE25_PALETTE.sinaiStoneRule}
            strokeWidth={2}
          />
          <rect
            x={316}
            y={174}
            width={36}
            height={422}
            fill="none"
            stroke={EXE25_PALETTE.sinaiStoneRule}
            strokeWidth={2}
          />
          <line
            x1={64}
            y1={596}
            x2={384}
            y2={596}
            stroke={EXE25_PALETTE.sinaiStoneRule}
            strokeWidth={2.2}
          />

          {/* Hyssop-Crimson Threshold Brush Strokes Across Lintel & Posts */}
          <path
            d={lintelBloodD}
            fill="none"
            stroke={EXE25_PALETTE.hyssopCrimson}
            strokeWidth={9}
            strokeLinecap="round"
            strokeDasharray={evLintel.strokeDasharray}
            strokeDashoffset={evLintel.strokeDashoffset}
          />
          <path
            d={lintelBloodD}
            fill="none"
            stroke={EXE25_PALETTE.hyssopGlow}
            strokeWidth={2.6}
            strokeLinecap="round"
            opacity={0.7 + 0.2 * Math.sin(TAU * t)}
            strokeDasharray={evLintel.strokeDasharray}
            strokeDashoffset={evLintel.strokeDashoffset}
          />
          <path
            d={leftPostBloodD}
            fill="none"
            stroke={EXE25_PALETTE.hyssopCrimson}
            strokeWidth={7.5}
            strokeLinecap="round"
            strokeDasharray={evLeftPost.strokeDasharray}
            strokeDashoffset={evLeftPost.strokeDashoffset}
          />
          <path
            d={rightPostBloodD}
            fill="none"
            stroke={EXE25_PALETTE.hyssopCrimson}
            strokeWidth={7.5}
            strokeLinecap="round"
            strokeDasharray={evRightPost.strokeDasharray}
            strokeDashoffset={evRightPost.strokeDashoffset}
          />

          <text
            x={224}
            y={114}
            textAnchor="middle"
            fill={EXE25_PALETTE.boneMuted}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={14}
            letterSpacing="0.16em"
            opacity={otCopyP * 0.78}
          >
            SINAI · PASSOVER THRESHOLD
          </text>
        </g>
      </svg>

      {/* ── RIGHT HALF WIPE (x ∈ [950, 1900]): SUNLIT RESURRECTION ALABASTER ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          clipPath: `polygon(950px 0px, ${wipeRightClipX.toFixed(1)}px 0px, ${wipeRightClipX.toFixed(1)}px ${WALL_H}px, 950px ${WALL_H}px)`,
          pointerEvents: "none",
        }}
      >
        <svg width={WALL_W} height={WALL_H}>
          <defs>
            <radialGradient id={alabasterGradId} cx="68%" cy="46%" r="62%">
              <stop offset="0%" stopColor={EXE25_PALETTE.alabaster} />
              <stop offset="100%" stopColor={EXE25_PALETTE.alabasterEdge} />
            </radialGradient>
          </defs>

          <rect x={950} y={0} width={950} height={WALL_H} fill={`url(#${alabasterGradId})`} />

          {/* Right Outer Wing (x ∈ [1504, 1836]): Sunlit Empty-Tomb Arch & Golden Radiance */}
          <g opacity={ntCopyP}>
            <path
              d="M 1534 596 L 1534 282 A 142 142 0 0 1 1818 282 L 1818 596"
              fill="none"
              stroke={EXE25_PALETTE.alabasterRule}
              strokeWidth={2}
            />
            <circle
              cx={1676}
              cy={296}
              r={88}
              fill="none"
              stroke={EXE25_PALETTE.gold}
              strokeWidth={2}
            />
            <circle
              cx={1676}
              cy={296}
              r={54}
              fill="none"
              stroke={EXE25_PALETTE.copper}
              strokeWidth={1.4}
            />
            {Array.from({ length: 12 }, (_, i) => {
              const ang = (i / 12) * TAU + Math.sin(TAU * t) * 0.03;
              const x1 = 1676 + Math.cos(ang) * 98;
              const y1 = 296 + Math.sin(ang) * 98;
              const x2 = 1676 + Math.cos(ang) * 128;
              const y2 = 296 + Math.sin(ang) * 128;
              return (
                <line
                  key={`sunray-${i}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={i % 2 === 0 ? EXE25_PALETTE.gold : EXE25_PALETTE.copper}
                  strokeWidth={1.6}
                />
              );
            })}
            <line
              x1={1512}
              y1={596}
              x2={1840}
              y2={596}
              stroke={EXE25_PALETTE.alabasterRule}
              strokeWidth={2.2}
            />
            <text
              x={1676}
              y={114}
              textAnchor="middle"
              fill={EXE25_PALETTE.umberMuted}
              fontFamily={FOUNDRY_FONTS.GEIST_MONO}
              fontSize={14}
              letterSpacing="0.16em"
            >
              CALVARY & DAWN · FULFILLMENT
            </text>
          </g>
        </svg>
      </div>

      {/* ── MERIDIAN SCORE (x = 950) & PARABOLIC COVENANT BRIDGE ARC (COPPER → GOLD) ── */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id={bridgeGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={EXE25_PALETTE.copper} />
            <stop offset="50%" stopColor={EXE25_PALETTE.gold} />
            <stop offset="100%" stopColor={EXE25_PALETTE.gold} />
          </linearGradient>
          <linearGradient id={meridianGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={EXE25_PALETTE.copper} stopOpacity={0.35} />
            <stop offset="50%" stopColor={EXE25_PALETTE.gold} stopOpacity={0.95} />
            <stop offset="100%" stopColor={EXE25_PALETTE.copper} stopOpacity={0.35} />
          </linearGradient>
        </defs>

        {/* Central x = 950 Vertical Meridian Score */}
        <path
          d={meridianLineD}
          fill="none"
          stroke={`url(#${meridianGradId})`}
          strokeWidth={2.4}
          strokeDasharray={evMeridian.strokeDasharray}
          strokeDashoffset={evMeridian.strokeDashoffset}
        />

        {/* Luminous Parabolic Covenant Bridge Arc Spanning x = 950 */}
        <path
          d={covenantArcD}
          fill="none"
          stroke={`url(#${bridgeGradId})`}
          strokeWidth={8}
          opacity={0.18 * bridgeArcP}
          strokeLinecap="round"
        />
        <path
          d={covenantArcD}
          fill="none"
          stroke={`url(#${bridgeGradId})`}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeDasharray={evCovenantArc.strokeDasharray}
          strokeDashoffset={evCovenantArc.strokeDashoffset}
        />

        {/* Left OT Springer Node & Right NT Fulfillment Arrowhead */}
        {bridgeArcP > 0.05 && (
          <circle cx={672} cy={184} r={5} fill={EXE25_PALETTE.copper} opacity={bridgeArcP} />
        )}
        {bridgeArcP > 0.92 && (
          <g opacity={clamp01((bridgeArcP - 0.92) * 12)}>
            <circle
              cx={1228}
              cy={184}
              r={5.5}
              fill={EXE25_PALETTE.gold}
              stroke={EXE25_PALETTE.umberInk}
              strokeWidth={1.4}
            />
          </g>
        )}

        {/* Continuous Copper -> Gold Covenant Light Bead */}
        {arcTracerPt && (
          <circle
            cx={arcTracerPt.x}
            cy={arcTracerPt.y}
            r={4.2}
            fill={EXE25_PALETTE.alabaster}
            stroke={EXE25_PALETTE.gold}
            strokeWidth={2}
          />
        )}
      </svg>

      {/* ── DUAL-POLARITY SAFEBOX TYPOGRAPHY & CENTRAL COL 2:17 HINGE BADGE ── */}
      <SafeBox
        showGuides={showGuides}
        style={{
          display: "block",
          textAlign: "left",
        }}
      >
        {/* Central COL 2:17 Crown Hinge Badge Right on Meridian (local x = 513 => wall x = 950) */}
        <div
          style={{
            position: "absolute",
            top: 30,
            left: 513 - 76,
            width: 152,
            height: 36,
            borderRadius: 999,
            background: `linear-gradient(90deg, ${EXE25_PALETTE.sinaiBasalt} 0%, ${EXE25_PALETTE.sinaiBasalt} 50%, ${EXE25_PALETTE.alabaster} 50%, ${EXE25_PALETTE.alabaster} 100%)`,
            border: `2px solid ${EXE25_PALETTE.gold}`,
            boxShadow: "0 4px 16px rgba(18, 12, 8, 0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: colBadgeP,
            transform: `scale(${0.9 + 0.1 * colBadgeP})`,
          }}
        >
          <span
            style={{
              padding: "2px 12px",
              borderRadius: 999,
              backgroundColor: EXE25_PALETTE.sinaiBasalt,
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: EXE25_PALETTE.gold,
            }}
          >
            COL 2:17
          </span>
        </div>

        {/* ── LEFT HALF OF SAFEBOX (wall x ∈ [455, 920] => local x ∈ [18, 483]): OT SHADOW (σκιά) ── */}
        <div
          style={{
            position: "absolute",
            top: 132,
            left: 18,
            width: 462,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 14,
            opacity: otCopyP,
            transform: `translateY(${(1 - otCopyP) * 12}px)`,
          }}
        >
          {/* GEIST_MONO OT Kicker + Greek σκιά Tag */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: "0.13em",
              color: EXE25_PALETTE.boneInk,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                backgroundColor: EXE25_PALETTE.hyssopCrimson,
                display: "inline-block",
              }}
            />
            <span>EXODUS 12:13 · TYPE</span>
            <span
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${EXE25_PALETTE.copper}`,
                fontSize: 15,
                color: EXE25_PALETTE.copper,
              }}
            >
              SHADOW · σκιά
            </span>
          </div>

          {/* RTL Hebrew Lemma: הַפָּסַח — ha-pesaḥ */}
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 14,
              paddingBottom: 6,
              borderBottom: `1.2px solid ${EXE25_PALETTE.sinaiStoneRule}`,
              width: "100%",
            }}
          >
            <span
              dir="rtl"
              style={{
                fontFamily: FOUNDRY_FONTS.HEBREW,
                fontWeight: 700,
                fontSize: 44,
                lineHeight: 1.15,
                color: EXE25_PALETTE.boneInk,
              }}
            >
              הַפָּסַח
            </span>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.ERODE,
                fontStyle: "italic",
                fontVariationSettings: '"wght" 440',
                fontSize: 23,
                color: EXE25_PALETTE.copper,
              }}
            >
              ha-pesaḥ
            </span>
          </div>

          {/* OT Display Title in ERODE wght 480 (#EAE2D3 Bone Ink — optically tuned for dark ground) */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontVariationSettings: '"wght" 480',
              fontSize: 48,
              lineHeight: 1.08,
              letterSpacing: "-0.01em",
              color: EXE25_PALETTE.boneInk,
            }}
          >
            The Passover Lamb
          </div>

          {/* Verbatim Exodus 12:13 ESV Clause */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 440',
              fontSize: 28,
              lineHeight: 1.36,
              color: EXE25_PALETTE.boneInk,
              opacity: 0.94,
            }}
          >
            “When I see the blood, I will pass over you.”
          </div>
        </div>

        {/* ── RIGHT HALF OF SAFEBOX (wall x ∈ [980, 1445] => local x ∈ [543, 1008]): NT SUBSTANCE (σῶμα) ── */}
        <div
          style={{
            position: "absolute",
            top: 132,
            left: 546,
            width: 462,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 14,
            opacity: ntCopyP * clamp01((alabasterWipeP - 0.12) * 1.8),
            transform: `translateY(${(1 - ntCopyP) * 12}px)`,
          }}
        >
          {/* GEIST_MONO NT Kicker + Greek σῶμα Tag */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: "0.13em",
              color: EXE25_PALETTE.umberInk,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                backgroundColor: EXE25_PALETTE.gold,
                border: `1px solid ${EXE25_PALETTE.copper}`,
                display: "inline-block",
              }}
            />
            <span>JOHN 1:29 · ANTITYPE</span>
            <span
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                backgroundColor: EXE25_PALETTE.alabasterEdge,
                border: `1px solid ${EXE25_PALETTE.copper}`,
                fontSize: 15,
                color: EXE25_PALETTE.umberInk,
              }}
            >
              SUBSTANCE · σῶμα
            </span>
          </div>

          {/* Polytonic Greek Lemma: ὁ ἀμνὸς τοῦ θεοῦ */}
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 12,
              paddingBottom: 6,
              borderBottom: `1.2px solid ${EXE25_PALETTE.alabasterRule}`,
              width: "100%",
            }}
          >
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GREEK,
                fontWeight: 700,
                fontSize: 38,
                lineHeight: 1.25,
                color: EXE25_PALETTE.umberInk,
                whiteSpace: "nowrap",
              }}
            >
              ὁ ἀμνὸς τοῦ θεοῦ
            </span>
          </div>

          {/* NT Display Title in BOSKA wght 700 (#211813 Umber Ink — optically weighted for sunlit ground) */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontVariationSettings: '"wght" 700',
              fontSize: 50,
              lineHeight: 1.06,
              letterSpacing: "-0.01em",
              color: EXE25_PALETTE.umberInk,
            }}
          >
            The Lamb of God
          </div>

          {/* Verbatim John 1:29 ESV Clause */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 540',
              fontSize: 28,
              lineHeight: 1.36,
              color: EXE25_PALETTE.umberInk,
            }}
          >
            “Behold, the Lamb of God, who takes away the sin of the world!”
          </div>
        </div>

        {/* Bottom Split-Polarity Colossians 2:17 Thesis Across the x = 950 Meridian (local y = 496..542) */}
        <div
          style={{
            position: "absolute",
            top: 498,
            left: 18,
            width: 468,
            textAlign: "right",
            fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
            fontVariationSettings: '"opsz" 24, "wght" 440',
            fontSize: 23,
            color: EXE25_PALETTE.boneMuted,
            opacity: colBadgeP,
          }}
        >
          “These are a shadow of the things to come,
        </div>
        <div
          style={{
            position: "absolute",
            top: 498,
            left: 540,
            width: 468,
            textAlign: "left",
            fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
            fontVariationSettings: '"opsz" 24, "wght" 480',
            fontSize: 23,
            color: EXE25_PALETTE.umberInk,
            opacity: colBadgeP * clamp01((alabasterWipeP - 0.3) * 2),
          }}
        >
          but the substance belongs to Christ.”
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 05A (Designs #23–#25) Anthology Registry Specs ───────────

export const EXEGESIS_A_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "EXE-23-Hebrew-Chiasm-Mirror-Arc",
    world: "W05",
    number: 23,
    title: "Symmetrical Hebrew Chiasm Mirror-Arc (A → B → C → X → C' → B' → A')",
    component: Exe23HebrewChiasmMirrorArc,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "EXE-24-Greek-Interlinear-Syntax-Tree",
    world: "W05",
    number: 24,
    title: "Dual Interlinear Greek-to-English Morphing Syntax Tree",
    component: Exe24GreekInterlinearSyntaxTree,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "EXE-25-Typology-Shadow-Substance-Bridge",
    world: "W05",
    number: 25,
    title: "Split-Polarity Sinai Basalt to Alabaster Linen Typology Bridge",
    component: Exe25TypologyShadowSubstanceBridge,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
