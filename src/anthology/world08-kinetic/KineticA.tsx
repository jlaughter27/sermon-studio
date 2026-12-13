import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { evolvePath } from "@remotion/paths";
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
  easeOutExpo,
  pr,
  useTimeline,
} from "../../core/constants";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

const QUINT_OUT = Easing.bezier(0.22, 1, 0.36, 1);

// ═══════════════════════════════════════════════════════════════════════════════
// #35 · KIN-35-Swiss-Axiom-Grid
// Romans 11:36 · Josef Müller-Brockmann Zürich Asymmetric Modular Axiom Grid:
// Warm Bone Rag (#F4F0E6) architectural ground spanned by self-drawing 1.5px
// Drafting Hairlines (#C4BEB2, 0–0.9s) whose row ordinates align seamlessly with
// the SafeBox internal module dividers (zero text collision). Outer 437px wings
// anchor stepped Swiss International Vermilion (#D9381E) proportion blocks,
// Constructivist root-2 arcs, and periodic gliding Vernier datum indicators.
// Inside SafeBox, a strict 12-column Zürich asymmetric grid pairs GEIST_MONO
// vermilion indices (01 — / 02 — / 03 —) with SWITZER variable-weight clauses
// ("wght" 320 -> 680) for Romans 11:36 ESV.
// ═══════════════════════════════════════════════════════════════════════════════

const KIN35_PALETTE = {
  boneRag: "#F4F0E6",
  boneEdge: "#EAE3D4",
  vermilion: "#D9381E",
  graphite: "#141413",
  graphiteMuted: "#5E5B54",
  hairline: "#C4BEB2",
  hairlineSoft: "#D8D2C5",
} as const;

interface SwissAxiomRowSpec {
  indexLabel: string;
  clause: string;
  delayFrame: number;
  moduleCode: string;
  isTelos?: boolean;
}

const SWISS_AXIOM_ROWS: SwissAxiomRowSpec[] = [
  {
    indexLabel: "01 —",
    clause: "From Him",
    delayFrame: 15,
    moduleCode: "MOD.A // SOURCE",
  },
  {
    indexLabel: "02 —",
    clause: "Through Him",
    delayFrame: 23,
    moduleCode: "MOD.B // AGENCY",
  },
  {
    indexLabel: "03 —",
    clause: "To Him are all things.",
    delayFrame: 31,
    moduleCode: "MOD.C // TELOS",
    isTelos: true,
  },
];

const SwissWingArchitecture: React.FC<{
  frame: number;
  t: number;
  uid: string;
}> = ({ frame, t, uid }) => {
  // Wall row Y coordinates mathematically match the SafeBox internal dividers:
  // SafeBox top = 70, paddingTop = 32 -> header top = 102, header rule = 138,
  // Row 1 rule = 244, Row 2 rule = 350, Row 3 / footer top rule = 456, bottom = 598
  const rowYs = [70, 138, 244, 350, 456, 598, 630];
  const leftCols = [56, 172, 288, 404];
  const rightCols = [1496, 1612, 1728, 1844];

  const gridDrawP = easeOutCubic(clamp01(frame / 27)); // 0–0.9s self-draw

  // Periodic gliding Vernier datum indicator along outer vertical rules
  const vernierLeftY = 297 + Math.sin(TAU * t) * 142;
  const vernierRightY = 297 - Math.sin(TAU * t) * 142;

  // Constructivist arcs in left & right modular bays
  const leftArcD = "M 172 350 A 106 106 0 0 1 278 244";
  const rightArc1D = "M 1612 138 A 106 106 0 0 1 1718 244";
  const rightArc2D = "M 1728 350 A 106 106 0 0 0 1622 244";
  const rightArc3D = "M 1612 456 A 106 106 0 0 1 1718 350";

  const arcP1 = easeOutCubic(clamp01((frame - 8) / 24));
  const arcP2 = easeOutCubic(clamp01((frame - 14) / 24));
  const arcP3 = easeOutCubic(clamp01((frame - 20) / 24));

  const evLeftArc = evolvePath(Math.max(0.001, arcP1), leftArcD);
  const evRight1 = evolvePath(Math.max(0.001, arcP1), rightArc1D);
  const evRight2 = evolvePath(Math.max(0.001, arcP2), rightArc2D);
  const evRight3 = evolvePath(Math.max(0.001, arcP3), rightArc3D);

  // Stepped Swiss Vermilion blocks snap into columns 1->2->3 matching From/Through/To
  const block1P = easeOutExpo(clamp01((frame - 4) / 20));
  const block2P = easeOutExpo(clamp01((frame - 12) / 20));
  const block3P = easeOutExpo(clamp01((frame - 20) / 20));

  const clipLeftId = `${uid}-swiss-left-wing`;
  const clipRightId = `${uid}-swiss-right-wing`;

  return (
    <svg
      width={WALL_W}
      height={WALL_H}
      viewBox={`0 0 ${WALL_W} ${WALL_H}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <defs>
        <clipPath id={clipLeftId}>
          <rect x={0} y={0} width={428} height={WALL_H} />
        </clipPath>
        <clipPath id={clipRightId}>
          <rect x={1472} y={0} width={428} height={WALL_H} />
        </clipPath>
      </defs>

      {/* Top & bottom full-wall architectural margin hairlines (y = 42 and y = 658, well outside SafeBox [70..630]) */}
      <line
        x1={56}
        y1={42}
        x2={56 + (1844 - 56) * gridDrawP}
        y2={42}
        stroke={KIN35_PALETTE.hairline}
        strokeWidth={1.5}
      />
      <line
        x1={1844 - (1844 - 56) * gridDrawP}
        y1={658}
        x2={1844}
        y2={658}
        stroke={KIN35_PALETTE.hairline}
        strokeWidth={1.5}
      />

      {/* ── LEFT WING: Zürich Constructivist 3-Step Proportion System (x ∈ [56, 404]) ── */}
      <g clipPath={`url(#${clipLeftId})`}>
        {/* Horizontal modular grid rules self-drawing inward from x = 56 to x = 424 */}
        {rowYs.map((ry, idx) => {
          const p = easeOutCubic(clamp01((frame - idx * 2) / 22));
          return (
            <line
              key={`lh-${ry}`}
              x1={56}
              y1={ry}
              x2={56 + 366 * p}
              y2={ry}
              stroke={idx === 1 || idx === 4 ? KIN35_PALETTE.graphite : KIN35_PALETTE.hairline}
              strokeOpacity={idx === 1 || idx === 4 ? 0.32 : 0.85}
              strokeWidth={1.5}
            />
          );
        })}

        {/* Vertical modular column hairlines self-drawing top-to-bottom */}
        {leftCols.map((cx, idx) => {
          const p = easeOutCubic(clamp01((frame - idx * 2.5) / 24));
          return (
            <line
              key={`lv-${cx}`}
              x1={cx}
              y1={42}
              x2={cx}
              y2={42 + 616 * p}
              stroke={KIN35_PALETTE.hairline}
              strokeWidth={1.5}
            />
          );
        })}

        {/* Module 01: Solid Swiss Vermilion Structural Proportion Square (Col 1, Row 1) */}
        <rect
          x={56}
          y={138}
          width={116 * block1P}
          height={106}
          fill={KIN35_PALETTE.vermilion}
        />
        {/* Graphite top bar in Col 2 Row 1 */}
        <rect
          x={172}
          y={138}
          width={116 * block1P}
          height={10}
          fill={KIN35_PALETTE.graphite}
        />

        {/* Module 02: Constructivist Root-2 Proportion Frame & Vermilion Arc (Col 2, Row 2) */}
        <rect
          x={172}
          y={244}
          width={116}
          height={106}
          fill={KIN35_PALETTE.boneEdge}
          opacity={0.75 * block2P}
        />
        <rect
          x={172}
          y={244}
          width={116 * block2P}
          height={106 * block2P}
          fill="none"
          stroke={KIN35_PALETTE.graphite}
          strokeWidth={1.5}
          opacity={block2P}
        />
        {arcP1 > 0.01 && (
          <path
            d={leftArcD}
            fill="none"
            stroke={KIN35_PALETTE.vermilion}
            strokeWidth={3}
            strokeDasharray={evLeftArc.strokeDasharray}
            strokeDashoffset={evLeftArc.strokeDashoffset}
          />
        )}

        {/* Module 03: Stepped Vermilion Telos Block + Carbon Key Bar (Col 3, Row 3) */}
        <rect
          x={288}
          y={350}
          width={116}
          height={106 * block3P}
          fill={KIN35_PALETTE.vermilion}
        />
        <rect
          x={288}
          y={446}
          width={116 * block3P}
          height={10}
          fill={KIN35_PALETTE.graphite}
        />

        {/* Lower Left Architectural Crosshair & Proportion Diagonal */}
        <line
          x1={56}
          y1={598}
          x2={56 + 232 * block3P}
          y2={598 - 142 * block3P}
          stroke={KIN35_PALETTE.hairline}
          strokeWidth={1.5}
        />

        {/* Precision Swiss Datum Graduation Ticks along x = 404 */}
        {Array.from({ length: 29 }, (_, k) => {
          const ty = 138 + k * 16;
          const major = k % 4 === 0;
          return (
            <line
              key={`lt-${k}`}
              x1={404 - (major ? 12 : 6)}
              y1={ty}
              x2={404}
              y2={ty}
              stroke={major ? KIN35_PALETTE.graphite : KIN35_PALETTE.hairline}
              strokeWidth={major ? 1.5 : 1.1}
              opacity={gridDrawP}
            />
          );
        })}

        {/* Periodic Gliding Swiss Vermilion Vernier Datum Indicator on x = 404 */}
        <g transform={`translate(404, ${vernierLeftY.toFixed(2)})`} opacity={block2P}>
          <rect x={-18} y={-4} width={18} height={8} fill={KIN35_PALETTE.vermilion} />
          <polygon points="0,-6 8,0 0,6" fill={KIN35_PALETTE.vermilion} />
        </g>
      </g>

      {/* ── RIGHT WING: Triadic Constructivist Doxology Rotors (x ∈ [1496, 1844]) ── */}
      <g clipPath={`url(#${clipRightId})`}>
        {/* Horizontal modular grid rules self-drawing outward from x = 1478 to x = 1844 */}
        {rowYs.map((ry, idx) => {
          const p = easeOutCubic(clamp01((frame - idx * 2) / 22));
          return (
            <line
              key={`rh-${ry}`}
              x1={1844 - 366 * p}
              y1={ry}
              x2={1844}
              y2={ry}
              stroke={idx === 1 || idx === 4 ? KIN35_PALETTE.graphite : KIN35_PALETTE.hairline}
              strokeOpacity={idx === 1 || idx === 4 ? 0.32 : 0.85}
              strokeWidth={1.5}
            />
          );
        })}

        {/* Vertical modular column hairlines */}
        {rightCols.map((cx, idx) => {
          const p = easeOutCubic(clamp01((frame - idx * 2.5) / 24));
          return (
            <line
              key={`rv-${cx}`}
              x1={cx}
              y1={42}
              x2={cx}
              y2={42 + 616 * p}
              stroke={KIN35_PALETTE.hairline}
              strokeWidth={1.5}
            />
          );
        })}

        {/* Subtle Constructivist Tonal Bay */}
        <rect
          x={1612}
          y={138}
          width={116}
          height={318 * block1P}
          fill={KIN35_PALETTE.boneEdge}
          opacity={0.72}
        />

        {/* Three Triadic Constructivist Quarter-Arcs (From / Through / To) */}
        {arcP1 > 0.01 && (
          <path
            d={rightArc1D}
            fill="none"
            stroke={KIN35_PALETTE.vermilion}
            strokeWidth={3.5}
            strokeDasharray={evRight1.strokeDasharray}
            strokeDashoffset={evRight1.strokeDashoffset}
          />
        )}
        {arcP2 > 0.01 && (
          <path
            d={rightArc2D}
            fill="none"
            stroke={KIN35_PALETTE.graphite}
            strokeWidth={3}
            strokeDasharray={evRight2.strokeDasharray}
            strokeDashoffset={evRight2.strokeDashoffset}
          />
        )}
        {arcP3 > 0.01 && (
          <path
            d={rightArc3D}
            fill="none"
            stroke={KIN35_PALETTE.vermilion}
            strokeWidth={3.5}
            strokeDasharray={evRight3.strokeDasharray}
            strokeDashoffset={evRight3.strokeDashoffset}
          />
        )}

        {/* Outer Right Vermilion Anchor Pillar & Graphite Proportion Square */}
        <rect
          x={1728}
          y={138}
          width={18 * block2P}
          height={106}
          fill={KIN35_PALETTE.vermilion}
        />
        <rect
          x={1728}
          y={350}
          width={116 * block3P}
          height={14}
          fill={KIN35_PALETTE.graphite}
        />
        <rect
          x={1496}
          y={456}
          width={116 * block3P}
          height={38}
          fill={KIN35_PALETTE.vermilion}
        />

        {/* Central Focal Registration Cross at (1670, 297) */}
        <g opacity={block2P}>
          <circle
            cx={1670}
            cy={297}
            r={16}
            fill="none"
            stroke={KIN35_PALETTE.vermilion}
            strokeWidth={1.8}
          />
          <circle cx={1670} cy={297} r={3.5} fill={KIN35_PALETTE.graphite} />
        </g>

        {/* Precision Swiss Datum Graduation Ticks along x = 1496 */}
        {Array.from({ length: 29 }, (_, k) => {
          const ty = 138 + k * 16;
          const major = k % 4 === 0;
          return (
            <line
              key={`rt-${k}`}
              x1={1496}
              y1={ty}
              x2={1496 + (major ? 12 : 6)}
              y2={ty}
              stroke={major ? KIN35_PALETTE.graphite : KIN35_PALETTE.hairline}
              strokeWidth={major ? 1.5 : 1.1}
              opacity={gridDrawP}
            />
          );
        })}

        {/* Counter-Phase Gliding Vermilion Vernier Indicator on x = 1496 */}
        <g transform={`translate(1496, ${vernierRightY.toFixed(2)})`} opacity={block2P}>
          <rect x={0} y={-4} width={18} height={8} fill={KIN35_PALETTE.vermilion} />
          <polygon points="0,-6 -8,0 0,6" fill={KIN35_PALETTE.vermilion} />
        </g>
      </g>
    </svg>
  );
};

export const Kin35SwissAxiomGrid: React.FC<AnthologyCompProps> = ({ showGuides = false }) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  const headerRuleP = easeOutCubic(clamp01(frame / 20));
  const headerTextP = easeOutCubic(clamp01((frame - 4) / 20));
  const colDividerP = easeOutCubic(clamp01((frame - 6) / 24));
  const footerRuleP = easeOutCubic(clamp01((frame - 18) / 24));
  const footerTextP = interpolate(frame, [38, 66], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });

  // Periodic gliding Swiss vermilion datum bar inside SafeBox footer track
  const datumGlideFrac = 0.5 + 0.5 * Math.sin(TAU * t);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: KIN35_PALETTE.boneRag,
        backgroundImage: `radial-gradient(ellipse 85% 90% at 50% 50%, ${KIN35_PALETTE.boneRag} 58%, ${KIN35_PALETTE.boneEdge} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Full-wall Zürich modular drafting grid & wing proportion blocks */}
      <SwissWingArchitecture frame={frame} t={t} uid={uid} />

      <SafeBox
        showGuides={showGuides}
        style={{
          alignItems: "stretch",
          justifyContent: "flex-start",
          textAlign: "left",
          padding: "32px 48px",
        }}
      >
        {/* ── Top Swiss Classification Rule (y: 102..138 on wall) ── */}
        <div
          style={{
            height: 36,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "relative",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              opacity: headerTextP,
              transform: `translateY(${(1 - headerTextP) * 8}px)`,
            }}
          >
            <span
              style={{
                width: 11,
                height: 11,
                backgroundColor: KIN35_PALETTE.vermilion,
                display: "inline-block",
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.15em",
                color: KIN35_PALETTE.graphite,
              }}
            >
              ROMANS 11:36 · DOXOLOGICAL AXIOM · ZÜRICH GRID
            </span>
          </div>

          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: KIN35_PALETTE.vermilion,
              opacity: headerTextP,
            }}
          >
            12-COL // ESV
          </span>

          {/* Self-drawing top graphite structural rule */}
          <div
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              width: `${(headerRuleP * 100).toFixed(2)}%`,
              height: 2,
              backgroundColor: KIN35_PALETTE.graphite,
            }}
          />
        </div>

        {/* ── Three Asymmetric Stacked Horizontal Grid Modules (3 × 106px = 318px) ── */}
        <div style={{ position: "relative", height: 318 }}>
          {/* Continuous vertical column divider between 140px index column and axiom column */}
          <div
            style={{
              position: "absolute",
              left: 140,
              top: 0,
              width: 1.5,
              height: `${(colDividerP * 100).toFixed(2)}%`,
              backgroundColor: KIN35_PALETTE.hairline,
            }}
          />

          {SWISS_AXIOM_ROWS.map((row, idx) => {
            const riseP = interpolate(frame, [row.delayFrame, row.delayFrame + 26], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: QUINT_OUT,
            });
            const weightP = interpolate(frame, [row.delayFrame, row.delayFrame + 44], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: QUINT_OUT,
            });
            // Variable weight settles 320 -> 680, followed by subtle harmonic breathing
            const breathEnv = easeInOutCubic(clamp01((frame - (row.delayFrame + 44)) / 24));
            const wght =
              320 +
              360 * weightP +
              breathEnv * Math.sin(TAU * t - idx * 0.85) * 14;

            const rowRuleP = easeOutCubic(clamp01((frame - (8 + idx * 5)) / 22));

            return (
              <div
                key={row.indexLabel}
                style={{
                  height: 106,
                  display: "flex",
                  alignItems: "center",
                  position: "relative",
                  boxSizing: "border-box",
                }}
              >
                {/* Left Columns 1–3 (width: 140px): Vermilion Monospace Index */}
                <div
                  style={{
                    width: 140,
                    flexShrink: 0,
                    overflow: "hidden",
                    paddingBottom: 4,
                  }}
                >
                  <div
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 26,
                      fontWeight: 600,
                      letterSpacing: "0.05em",
                      color: KIN35_PALETTE.vermilion,
                      transform: `translateY(${(1 - riseP) * 38}px)`,
                      opacity: clamp01(riseP * 1.5),
                    }}
                  >
                    {row.indexLabel}
                  </div>
                </div>

                {/* Right Columns 4–12: Asymmetric Flush-Left Switzer Variable Clause */}
                <div
                  style={{
                    flex: 1,
                    paddingLeft: 30,
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    overflow: "hidden",
                    paddingBottom: 10,
                    marginBottom: -6,
                  }}
                >
                  <div
                    style={{
                      fontFamily: FOUNDRY_FONTS.SWITZER,
                      fontSize: 56,
                      lineHeight: 1.08,
                      letterSpacing: "-0.032em",
                      color: KIN35_PALETTE.graphite,
                      fontOpticalSizing: "none",
                      fontVariationSettings: `"wght" ${wght.toFixed(1)}`,
                      transform: `translateY(${(1 - riseP) * 68}px)`,
                      opacity: clamp01(riseP * 1.45),
                    }}
                  >
                    {row.clause}
                  </div>

                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 13,
                      fontWeight: 500,
                      letterSpacing: "0.13em",
                      color: row.isTelos ? KIN35_PALETTE.vermilion : KIN35_PALETTE.graphiteMuted,
                      opacity: clamp01((riseP - 0.35) * 1.6),
                      flexShrink: 0,
                      marginLeft: 16,
                    }}
                  >
                    {row.moduleCode}
                  </span>
                </div>

                {/* Module bottom drafting hairline */}
                {idx < 2 && (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      bottom: 0,
                      width: `${(rowRuleP * 100).toFixed(2)}%`,
                      height: 1.5,
                      backgroundColor: KIN35_PALETTE.hairline,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* ── Bottom Doxology Resolution Module + Periodic Gliding Vermilion Datum ── */}
        <div
          style={{
            paddingTop: 22,
            position: "relative",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Heavy structural footer rule */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: `${(footerRuleP * 100).toFixed(2)}%`,
              height: 2,
              backgroundColor: KIN35_PALETTE.graphite,
            }}
          />

          <div
            style={{
              display: "flex",
              alignItems: "baseline",
            }}
          >
            <div
              style={{
                width: 140,
                flexShrink: 0,
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.14em",
                color: KIN35_PALETTE.graphiteMuted,
                opacity: footerTextP,
              }}
            >
              DOXOLOGY
            </div>

            <div
              style={{
                flex: 1,
                paddingLeft: 30,
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                overflow: "hidden",
                paddingBottom: 6,
              }}
            >
              <div
                style={{
                  fontFamily: FOUNDRY_FONTS.SWITZER,
                  fontSize: 28,
                  lineHeight: 1.25,
                  letterSpacing: "-0.018em",
                  color: KIN35_PALETTE.graphite,
                  fontVariationSettings: `"wght" 520`,
                  transform: `translateY(${(1 - footerTextP) * 32}px)`,
                  opacity: clamp01(footerTextP * 1.4),
                }}
              >
                To him be glory forever. Amen.
              </div>

              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 14,
                  fontWeight: 600,
                  letterSpacing: "0.15em",
                  color: KIN35_PALETTE.vermilion,
                  opacity: footerTextP,
                }}
              >
                SOLI DEO GLORIA
              </span>
            </div>
          </div>

          {/* Dedicated Lower Swiss Datum Track (zero text overlap) */}
          <div
            style={{
              position: "relative",
              height: 14,
              display: "flex",
              alignItems: "center",
              opacity: footerRuleP,
            }}
          >
            <div
              style={{
                width: "100%",
                height: 1.5,
                backgroundColor: KIN35_PALETTE.hairline,
              }}
            />
            {/* Periodic Gliding #D9381E Datum Indicator */}
            <div
              style={{
                position: "absolute",
                left: `${(170 + datumGlideFrac * 704).toFixed(2)}px`,
                top: 4.5,
                width: 56,
                height: 5,
                backgroundColor: KIN35_PALETTE.vermilion,
              }}
            />
          </div>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #36 · KIN-36-Paradox-Variable-Split
// 2 Corinthians 12:9 · 5-Axis Variable Breathing Dialectic (Weakness ↔ Power):
// Exact Golden-Ratio Split at x = 868px (dividing the 1026px SafeBox cleanly at
// 42% / 58%, separated by a 3px Molten Copper Seam #C86432).
//   • Left [0..868]: Alabaster Ash #EAE4D7 ground, Charcoal #1B1C1F ink. Inside
//     SafeBox left chamber (x ∈ [455, 845]), FRAUNCES "WEAKNESS" exhales smoothly
//     (0.8–3.0s) from "wght" 650, "SOFT" 0, "opsz" 96 -> fragile "wght" 240,
//     "SOFT" 100, "opsz" 14 (54px).
//   • Right [868..1900]: Forge Obsidian #101216 ground, Warm Ivory #F5F0E6 ink.
//     Inside SafeBox right chamber (x ∈ [892, 1445]), ROBOTO_FLEX "POWER" inhales
//     inversely (0.8–3.0s) from "wght" 220, "GRAD" -40, "wdth" 88 -> monumental
//     "wght" 900, "GRAD" 150, "wdth" 118 (62px), followed by counter-phase
//     harmonic breathing locked inside zero-jitter fixed-dimension containers.
// ═══════════════════════════════════════════════════════════════════════════════

const KIN36_PALETTE = {
  alabasterAsh: "#EAE4D7",
  alabasterEdge: "#DDD5C5",
  charcoal: "#1B1C1F",
  charcoalMuted: "#5B5954",
  forgeObsidian: "#101216",
  forgeDeep: "#0B0C0F",
  warmIvory: "#F5F0E6",
  ivoryMuted: "#A5A097",
  moltenCopper: "#C86432",
  copperBright: "#E48551",
} as const;

const SEAM_X = 868;
const SAFE_SEAM_LOCAL_X = SEAM_X - SAFE.left; // 431px inside 1026px SafeBox

const ParadoxWingGeometry: React.FC<{
  frame: number;
  t: number;
  morphP: number;
}> = ({ frame, t, morphP }) => {
  const wingInP = easeOutCubic(clamp01((frame - 6) / 30));
  const kintsugiP = easeOutCubic(clamp01((frame - 16) / 48));

  // Left Wing (x ∈ [54, 404]): Earthen clay vessel concentric thin ellipses + kintsugi copper mend veins
  const breath = Math.sin(TAU * t);
  const leftScale = 1 - morphP * 0.08 - breath * 0.015;
  const kintsugi1D = "M 108 176 C 174 242, 198 316, 232 350 C 266 388, 294 452, 352 524";
  const kintsugi2D = "M 342 198 C 288 264, 260 318, 232 350 C 194 392, 152 438, 114 504";
  const evK1 = evolvePath(Math.max(0.001, kintsugiP), kintsugi1D);
  const evK2 = evolvePath(Math.max(0.001, clamp01(kintsugiP * 1.1 - 0.1)), kintsugi2D);

  // Right Wing (x ∈ [1496, 1846]): Expanding monumental forged Dunamis structural ribs
  const rightStroke = 1.4 + morphP * 2.8 + breath * 0.25;
  const rightExpand = 1 + morphP * 0.1 + breath * 0.015;

  return (
    <svg
      width={WALL_W}
      height={WALL_H}
      viewBox={`0 0 ${WALL_W} ${WALL_H}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {/* ── LEFT WING: Fragile Earthen Vessel & Copper Kintsugi Filaments (x ∈ [54, 404]) ── */}
      <g opacity={wingInP}>
        <g
          transform={`translate(232, 350) scale(${leftScale.toFixed(4)}) translate(-232, -350)`}
        >
          {[0, 1, 2, 3, 4].map((ring) => {
            const rx = 56 + ring * 26;
            const ry = 86 + ring * 38;
            return (
              <ellipse
                key={`vessel-${ring}`}
                cx={232}
                cy={350}
                rx={rx}
                ry={ry}
                fill="none"
                stroke={KIN36_PALETTE.charcoal}
                strokeWidth={Math.max(0.85, 1.7 - morphP * 0.65)}
                strokeDasharray={ring % 2 === 1 ? "6 5" : undefined}
                opacity={0.26 - ring * 0.032}
              />
            );
          })}
        </g>

        {/* Fine architectural datum rules in left wing */}
        <line
          x1={64}
          y1={350}
          x2={398}
          y2={350}
          stroke={KIN36_PALETTE.charcoal}
          strokeWidth={1}
          opacity={0.18}
        />
        <line
          x1={232}
          y1={78}
          x2={232}
          y2={622}
          stroke={KIN36_PALETTE.charcoal}
          strokeWidth={1}
          opacity={0.18}
        />

        {/* Kintsugi molten copper mend filaments threading human fragility */}
        {kintsugiP > 0.01 && (
          <>
            <path
              d={kintsugi1D}
              fill="none"
              stroke={KIN36_PALETTE.moltenCopper}
              strokeWidth={2.1}
              strokeLinecap="round"
              strokeDasharray={evK1.strokeDasharray}
              strokeDashoffset={evK1.strokeDashoffset}
              opacity={0.78}
            />
            <path
              d={kintsugi2D}
              fill="none"
              stroke={KIN36_PALETTE.moltenCopper}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeDasharray={evK2.strokeDasharray}
              strokeDashoffset={evK2.strokeDashoffset}
              opacity={0.58}
            />
          </>
        )}
        <circle
          cx={232}
          cy={350}
          r={4.5}
          fill={KIN36_PALETTE.moltenCopper}
          opacity={kintsugiP * 0.9}
        />
      </g>

      {/* ── RIGHT WING: Monumental Forged Dunamis Structural Ribs (x ∈ [1496, 1846]) ── */}
      <g opacity={wingInP}>
        <g
          transform={`translate(1670, 350) scale(${rightExpand.toFixed(4)}) translate(-1670, -350)`}
        >
          {[0, 1, 2, 3].map((tier) => {
            const halfW = 46 + tier * 34;
            const halfH = 74 + tier * 48;
            const isCopper = tier === 0 || tier === 2;
            return (
              <rect
                key={`forge-rib-${tier}`}
                x={1670 - halfW}
                y={350 - halfH}
                width={halfW * 2}
                height={halfH * 2}
                rx={3}
                fill="none"
                stroke={isCopper ? KIN36_PALETTE.moltenCopper : KIN36_PALETTE.warmIvory}
                strokeWidth={isCopper ? rightStroke : rightStroke * 0.7}
                opacity={isCopper ? 0.48 - tier * 0.07 : 0.2 - tier * 0.03}
              />
            );
          })}

          {/* Diagonal forged buttress struts */}
          <line
            x1={1522}
            y1={132}
            x2={1818}
            y2={568}
            stroke={KIN36_PALETTE.moltenCopper}
            strokeWidth={1.5 + morphP * 1.4}
            opacity={0.34}
          />
          <line
            x1={1818}
            y1={132}
            x2={1522}
            y2={568}
            stroke={KIN36_PALETTE.moltenCopper}
            strokeWidth={1.5 + morphP * 1.4}
            opacity={0.34}
          />
        </g>

        {/* Central forged copper core diamond at (1670, 350) */}
        <polygon
          points="1670,322 1694,350 1670,378 1646,350"
          fill="none"
          stroke={KIN36_PALETTE.moltenCopper}
          strokeWidth={2.4}
          opacity={0.82}
        />
        <circle cx={1670} cy={350} r={5.5} fill={KIN36_PALETTE.copperBright} />
      </g>
    </svg>
  );
};

export const Kin36ParadoxVariableSplit: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();

  // 1. Molten Copper Seam slices top-to-bottom over 0–1.05s (frames 0..32)
  const seamDrawP = easeOutExpo(clamp01(frame / 32));
  const seamSpecularY = (0.5 + 0.42 * Math.sin(TAU * t)) * WALL_H;

  // 2. Inverse 5-axis variable font metamorphosis over 0.8–3.0s (frames 24..90)
  const morphP = interpolate(frame, [24, 90], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.25, 1, 0.35, 1),
  });

  // Counter-phase harmonic variable-axis breathing post-settle (zero layout jitter!)
  const breathEnv = easeInOutCubic(clamp01((frame - 86) / 28));
  const wave = Math.sin(TAU * t);

  // LEFT (WEAKNESS in FRAUNCES): "wght" 650 -> 240, "SOFT" 0 -> 100, "opsz" 96 -> 14
  const weakWght = 650 - 410 * morphP - breathEnv * wave * 18;
  const weakSoft = clamp01(morphP + breathEnv * (-wave * 0.04)) * 100;
  const weakOpsz = 96 - 82 * morphP - breathEnv * wave * 3.5;

  // RIGHT (POWER in ROBOTO_FLEX): "wght" 220 -> 900, "GRAD" -40 -> 150, "wdth" 88 -> 118
  const powerWght = 220 + 680 * morphP + breathEnv * wave * 20;
  const powerGrad = Math.min(150, -40 + 190 * morphP - breathEnv * (1 - wave) * 10);
  const powerWdth = 88 + 30 * morphP + breathEnv * wave * 2.2;

  const headerInP = easeOutCubic(clamp01((frame - 6) / 22));
  const heroInP = easeOutCubic(clamp01((frame - 12) / 24));
  const bodyLeftP = interpolate(frame, [28, 56], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });
  const bodyRightP = interpolate(frame, [34, 64], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: KIN36_PALETTE.forgeObsidian }}>
      {/* Left Ground [0..868]: Alabaster Ash (#EAE4D7) */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: SEAM_X,
          height: WALL_H,
          backgroundColor: KIN36_PALETTE.alabasterAsh,
          backgroundImage: `linear-gradient(90deg, ${KIN36_PALETTE.alabasterEdge} 0%, ${KIN36_PALETTE.alabasterAsh} 42%, ${KIN36_PALETTE.alabasterAsh} 100%)`,
        }}
      />

      {/* Right Ground [868..1900]: Forge Obsidian (#101216) with warm copper forge glow near seam */}
      <div
        style={{
          position: "absolute",
          left: SEAM_X,
          top: 0,
          width: WALL_W - SEAM_X,
          height: WALL_H,
          backgroundColor: KIN36_PALETTE.forgeObsidian,
          backgroundImage: `radial-gradient(ellipse 65% 85% at 0% 50%, rgba(200, 100, 50, 0.11) 0%, ${KIN36_PALETTE.forgeObsidian} 58%, ${KIN36_PALETTE.forgeDeep} 100%)`,
        }}
      />

      {/* Outer Wing Dialectic Architectural Motifs */}
      <ParadoxWingGeometry frame={frame} t={t} morphP={morphP} />

      {/* 3px Molten Copper Seam at exact x = 868px */}
      <div
        style={{
          position: "absolute",
          left: SEAM_X - 1.5,
          top: 0,
          width: 3,
          height: `${(seamDrawP * 100).toFixed(2)}%`,
          backgroundColor: KIN36_PALETTE.moltenCopper,
          boxShadow: "0 0 14px rgba(200, 100, 50, 0.45)",
          overflow: "hidden",
        }}
      >
        {/* Traveling molten specular ember along the copper seam */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: seamSpecularY - 70,
            width: 3,
            height: 140,
            background: `linear-gradient(180deg, rgba(228,133,81,0) 0%, ${KIN36_PALETTE.copperBright} 50%, rgba(228,133,81,0) 100%)`,
          }}
        />
      </div>

      {/* ── SafeBox Two-Chamber Dialectic (strictly isolated across x = 868 / localX = 431) ── */}
      <SafeBox showGuides={showGuides} style={{ display: "block", textAlign: "left" }}>
        {/* LEFT CHAMBER: Wall x ∈ [455, 841] -> localX ∈ [18, 404] (27px clear of x = 868 seam!) */}
        <div
          style={{
            position: "absolute",
            left: 18,
            top: 34,
            width: 386,
            height: 492,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            boxSizing: "border-box",
          }}
        >
          {/* Top Monospace Header */}
          <div style={{ opacity: headerInP }}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.13em",
                color: KIN36_PALETTE.charcoal,
                paddingBottom: 12,
                borderBottom: "1.5px solid rgba(27, 28, 31, 0.2)",
              }}
            >
              2 COR 12:9 · HUMAN VESSEL
            </div>
          </div>

          {/* Fixed-Dimension Zero-Jitter Variable Hero Box: FRAUNCES "WEAKNESS" */}
          <div
            style={{
              width: 386,
              height: 132,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              opacity: heroInP,
              transform: `translateY(${(1 - heroInP) * 18}px)`,
            }}
          >
            <div
              style={{
                width: 386,
                height: 76,
                display: "flex",
                alignItems: "baseline",
              }}
            >
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.FRAUNCES,
                  fontSize: 54,
                  lineHeight: 1.05,
                  letterSpacing: "-0.02em",
                  color: KIN36_PALETTE.charcoal,
                  fontOpticalSizing: "none",
                  fontVariationSettings: `"wght" ${weakWght.toFixed(1)}, "SOFT" ${weakSoft.toFixed(
                    1
                  )}, "opsz" ${weakOpsz.toFixed(1)}`,
                  whiteSpace: "nowrap",
                }}
              >
                WEAKNESS
              </span>
            </div>

            {/* Live 3-axis specimen telemetry */}
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 12,
                fontWeight: 500,
                letterSpacing: "0.08em",
                fontVariantNumeric: "tabular-nums",
                color: KIN36_PALETTE.charcoalMuted,
                marginTop: 6,
              }}
            >
              {`FRAUNCES // wght ${Math.round(weakWght)} · SOFT ${Math.round(
                weakSoft
              )} · opsz ${Math.round(weakOpsz)}`}
            </div>
          </div>

          {/* Lower Pauline Clause (25px) */}
          <div
            style={{
              width: 374,
              opacity: bodyLeftP,
              transform: `translateY(${(1 - bodyLeftP) * 20}px)`,
            }}
          >
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.FRAUNCES,
                fontSize: 25,
                lineHeight: 1.38,
                color: KIN36_PALETTE.charcoal,
                fontOpticalSizing: "none",
                fontVariationSettings: `"wght" 370, "SOFT" 60, "opsz" 24`,
              }}
            >
              “Therefore I will boast all the more gladly of my weaknesses,”
            </div>
          </div>

          {/* Bottom Left Rubric */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 13,
              fontWeight: 500,
              letterSpacing: "0.13em",
              color: KIN36_PALETTE.charcoalMuted,
              borderTop: "1px solid rgba(27, 28, 31, 0.16)",
              paddingTop: 12,
              opacity: bodyLeftP,
            }}
          >
            ASTHENEIA · EXHALING SELF
          </div>
        </div>

        {/* Center Seam Coordinate Micro-Ticks inside SafeBox (strictly on localX = 431) */}
        {[86, 224, 362, 500].map((tickY, idx) => (
          <div
            key={`seam-tick-${idx}`}
            style={{
              position: "absolute",
              left: SAFE_SEAM_LOCAL_X - 5,
              top: tickY,
              width: 10,
              height: 2,
              backgroundColor: KIN36_PALETTE.moltenCopper,
              opacity: seamDrawP * 0.85,
            }}
          />
        ))}

        {/* RIGHT CHAMBER: Wall x ∈ [895, 1443] -> localX ∈ [458, 1006] (27px clear of x = 868 seam!) */}
        <div
          style={{
            position: "absolute",
            left: 458,
            top: 34,
            width: 548,
            height: 492,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            boxSizing: "border-box",
          }}
        >
          {/* Top Monospace Copper Header */}
          <div style={{ opacity: headerInP }}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 14,
                fontWeight: 600,
                letterSpacing: "0.14em",
                color: KIN36_PALETTE.moltenCopper,
                paddingBottom: 12,
                borderBottom: "1.5px solid rgba(200, 100, 50, 0.34)",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>SUFFICIENT GRACE · DUNAMIS</span>
              <span style={{ color: KIN36_PALETTE.ivoryMuted }}>ESV</span>
            </div>
          </div>

          {/* Fixed-Dimension Zero-Jitter Variable Hero Box: ROBOTO_FLEX "POWER" */}
          <div
            style={{
              width: 548,
              height: 132,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              opacity: heroInP,
              transform: `translateY(${(1 - heroInP) * 18}px)`,
            }}
          >
            <div
              style={{
                width: 548,
                height: 76,
                display: "flex",
                alignItems: "baseline",
              }}
            >
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
                  fontSize: 62,
                  lineHeight: 1.02,
                  letterSpacing: "-0.015em",
                  color: KIN36_PALETTE.warmIvory,
                  fontOpticalSizing: "none",
                  fontVariationSettings: `"wght" ${powerWght.toFixed(1)}, "GRAD" ${powerGrad.toFixed(
                    1
                  )}, "wdth" ${powerWdth.toFixed(1)}`,
                  whiteSpace: "nowrap",
                }}
              >
                POWER
              </span>
            </div>

            {/* Live 3-axis specimen telemetry */}
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 12,
                fontWeight: 500,
                letterSpacing: "0.08em",
                fontVariantNumeric: "tabular-nums",
                color: KIN36_PALETTE.moltenCopper,
                marginTop: 6,
              }}
            >
              {`ROBOTO FLEX // wght ${Math.round(powerWght)} · GRAD ${
                Math.round(powerGrad) >= 0 ? "+" : ""
              }${Math.round(powerGrad)} · wdth ${Math.round(powerWdth)}`}
            </div>
          </div>

          {/* Lower Divine Promise Clause (27px SATOSHI / CABINET) */}
          <div
            style={{
              width: 536,
              opacity: bodyRightP,
              transform: `translateY(${(1 - bodyRightP) * 20}px)`,
            }}
          >
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.SATOSHI,
                fontSize: 27,
                lineHeight: 1.36,
                color: KIN36_PALETTE.warmIvory,
                fontVariationSettings: `"wght" 460`,
              }}
            >
              “My grace is sufficient for you, for my{" "}
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.CABINET,
                  fontVariationSettings: `"wght" 760`,
                  color: KIN36_PALETTE.copperBright,
                }}
              >
                power
              </span>{" "}
              is made perfect in weakness.”
            </div>
          </div>

          {/* Bottom Right Rubric */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: KIN36_PALETTE.moltenCopper,
              borderTop: "1px solid rgba(200, 100, 50, 0.28)",
              paddingTop: 12,
              display: "flex",
              justifyContent: "space-between",
              opacity: bodyRightP,
            }}
          >
            <span>2 CORINTHIANS 12:9 ESV</span>
            <span style={{ color: KIN36_PALETTE.ivoryMuted }}>PERFECTED IN CHRIST</span>
          </div>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #37 · KIN-37-Solari-Departure-Commission
// Acts 1:8 / Matthew 28:19–20 · 120-Cell Mechanical Solari Udine Split-Flap Board:
// Anodized Terminal Slate (#141619) flanked in the outer wings (x < 415, x > 1485)
// by recessed mechanical rivet bezels, a geodesic Great Commission azimuth dial,
// and a 24-blade split-flap rotor chronometer. Inside SafeBox, 5 rows × 24 cells
// (120 3D-transformed mechanical glyph housings) cycle deterministic pr(seed)
// characters via perspective(320px) rotateX(...) over 0–2.8s so frame 36 is
// mid-clack across the board and frames 90..300 lock razor-sharp onto Acts 1:8!
// ═══════════════════════════════════════════════════════════════════════════════

const KIN37_PALETTE = {
  terminalSlate: "#141619",
  chassisDeep: "#0D0F12",
  bezelPanel: "#1A1D22",
  bezelStroke: "#2C313A",
  flapTop: "#25282E",
  flapBottom: "#1E2126",
  flapHousing: "#22252A",
  flapSaffronTop: "#332714",
  flapSaffronBottom: "#281E0F",
  flapEmeraldTop: "#172B24",
  flapEmeraldBottom: "#12221C",
  axleGap: "#090A0C",
  ivoryGlyph: "#F2ECE1",
  mutedMetal: "#7C8594",
  signalSaffron: "#F0A830",
  emeraldStatus: "#3CA678",
} as const;

const SOLARI_DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-";

// Exact 24-character padded strings verified to length === 24:
// Cols 0..1: Row No. | Cols 2..3: Pad | Cols 4..18: Destination (15) | Col 19: Pad | Cols 20..23: Status (4)
const SOLARI_ROWS: ReadonlyArray<{
  line: string;
  mode: "sent" | "saffron";
}> = [
  { line: "01  JERUSALEM       SENT", mode: "sent" },
  { line: "02  ALL JUDEA       SENT", mode: "sent" },
  { line: "03  SAMARIA         SENT", mode: "sent" },
  { line: "04  SAMPLE CITY  NOW ", mode: "saffron" },
  { line: "05  ENDS OF EARTH   GO  ", mode: "saffron" },
];

const SolariWingInstrumentation: React.FC<{
  frame: number;
  t: number;
}> = ({ frame, t }) => {
  const buildP = easeOutCubic(clamp01(frame / 28));
  const sweepDeg = (t * 360) % 360;
  const oscRad = Math.sin(TAU * t) * 0.18;

  // 5 departure azimuth angles (Jerusalem, Judea, Samaria, Sample OK, Ends of Earth)
  const azimuthVectors = [
    { deg: -62, r: 66, color: KIN37_PALETTE.emeraldStatus },
    { deg: -24, r: 84, color: KIN37_PALETTE.emeraldStatus },
    { deg: 18, r: 98, color: KIN37_PALETTE.emeraldStatus },
    { deg: 138, r: 122, color: KIN37_PALETTE.signalSaffron },
    { deg: 214, r: 132, color: KIN37_PALETTE.signalSaffron },
  ];

  const rivetsLeft: Array<[number, number]> = [
    [64, 86],
    [388, 86],
    [64, 614],
    [388, 614],
  ];
  const rivetsRight: Array<[number, number]> = [
    [1512, 86],
    [1836, 86],
    [1512, 614],
    [1836, 614],
  ];

  return (
    <svg
      width={WALL_W}
      height={WALL_H}
      viewBox={`0 0 ${WALL_W} ${WALL_H}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {/* ── LEFT WING (x ∈ [48, 404]): Anodized World Azimuth Departure Dial ── */}
      <g opacity={buildP}>
        <rect
          x={48}
          y={70}
          width={356}
          height={560}
          rx={10}
          fill={KIN37_PALETTE.bezelPanel}
          stroke={KIN37_PALETTE.bezelStroke}
          strokeWidth={1.8}
        />
        <rect
          x={58}
          y={80}
          width={336}
          height={540}
          rx={6}
          fill="none"
          stroke={KIN37_PALETTE.axleGap}
          strokeWidth={1.5}
        />

        {/* 4 Anodized Hex Rivets */}
        {rivetsLeft.map(([rx, ry], i) => (
          <g key={`rl-${i}`}>
            <circle cx={rx} cy={ry} r={5.5} fill={KIN37_PALETTE.flapHousing} stroke={KIN37_PALETTE.bezelStroke} strokeWidth={1.2} />
            <circle cx={rx} cy={ry} r={2} fill={KIN37_PALETTE.axleGap} />
          </g>
        ))}

        {/* Top & Bottom Recessed Mechanical Louver Vents */}
        {[114, 126, 138, 562, 574, 586].map((vy, idx) => (
          <rect
            key={`lv-${idx}`}
            x={88}
            y={vy}
            width={276}
            height={5}
            rx={2}
            fill={KIN37_PALETTE.axleGap}
          />
        ))}

        {/* Geodesic World Azimuth Dial centered at (226, 350) */}
        <circle
          cx={226}
          cy={350}
          r={140}
          fill={KIN37_PALETTE.chassisDeep}
          stroke={KIN37_PALETTE.bezelStroke}
          strokeWidth={2}
        />
        {[46, 92, 134].map((r, i) => (
          <circle
            key={`az-r-${i}`}
            cx={226}
            cy={350}
            r={r}
            fill="none"
            stroke={KIN37_PALETTE.bezelStroke}
            strokeWidth={1.2}
            strokeDasharray={i === 1 ? "4 4" : undefined}
          />
        ))}

        {/* Crosshairs */}
        <line x1={88} y1={350} x2={364} y2={350} stroke={KIN37_PALETTE.bezelStroke} strokeWidth={1.1} />
        <line x1={226} y1={212} x2={226} y2={488} stroke={KIN37_PALETTE.bezelStroke} strokeWidth={1.1} />

        {/* 72 Degree Perimeter Graduation Ticks */}
        {Array.from({ length: 72 }, (_, k) => {
          const ang = (k / 72) * TAU;
          const major = k % 6 === 0;
          const r0 = major ? 123 : 129;
          const r1 = 135;
          return (
            <line
              key={`az-t-${k}`}
              x1={226 + Math.cos(ang) * r0}
              y1={350 + Math.sin(ang) * r0}
              x2={226 + Math.cos(ang) * r1}
              y2={350 + Math.sin(ang) * r1}
              stroke={major ? KIN37_PALETTE.ivoryGlyph : KIN37_PALETTE.mutedMetal}
              strokeWidth={major ? 1.6 : 1}
              opacity={major ? 0.65 : 0.35}
            />
          );
        })}

        {/* 5 Great Commission Departure Azimuth Vectors */}
        {azimuthVectors.map((vec, idx) => {
          const vp = easeOutCubic(clamp01((frame - (10 + idx * 8)) / 26));
          const rad = (vec.deg * Math.PI) / 180 + (idx >= 3 ? oscRad * 0.25 : 0);
          const ex = 226 + Math.cos(rad) * vec.r * vp;
          const ey = 350 + Math.sin(rad) * vec.r * vp;
          return (
            <g key={`vec-${idx}`}>
              <line
                x1={226}
                y1={350}
                x2={ex}
                y2={ey}
                stroke={vec.color}
                strokeWidth={idx >= 3 ? 2.4 : 1.7}
              />
              <circle cx={ex} cy={ey} r={idx >= 3 ? 4.5 : 3.2} fill={vec.color} />
            </g>
          );
        })}
        <circle cx={226} cy={350} r={5} fill={KIN37_PALETTE.signalSaffron} />
      </g>

      {/* ── RIGHT WING (x ∈ [1496, 1852]): Split-Flap Rotor Drum & Departure Chronometer ── */}
      <g opacity={buildP}>
        <rect
          x={1496}
          y={70}
          width={356}
          height={560}
          rx={10}
          fill={KIN37_PALETTE.bezelPanel}
          stroke={KIN37_PALETTE.bezelStroke}
          strokeWidth={1.8}
        />
        <rect
          x={1506}
          y={80}
          width={336}
          height={540}
          rx={6}
          fill="none"
          stroke={KIN37_PALETTE.axleGap}
          strokeWidth={1.5}
        />

        {/* 4 Anodized Hex Rivets */}
        {rivetsRight.map(([rx, ry], i) => (
          <g key={`rr-${i}`}>
            <circle cx={rx} cy={ry} r={5.5} fill={KIN37_PALETTE.flapHousing} stroke={KIN37_PALETTE.bezelStroke} strokeWidth={1.2} />
            <circle cx={rx} cy={ry} r={2} fill={KIN37_PALETTE.axleGap} />
          </g>
        ))}

        {/* 5 Synchronized Row Relay Beacons matching the 5 Departure Rows */}
        {[0, 1, 2, 3, 4].map((rIdx) => {
          const ry = 186 + rIdx * 66;
          const isSaffron = rIdx >= 3;
          const lampOn = clamp01((frame - (22 + rIdx * 9)) / 14);
          const col = isSaffron ? KIN37_PALETTE.signalSaffron : KIN37_PALETTE.emeraldStatus;
          return (
            <g key={`relay-${rIdx}`} transform={`translate(1528, ${ry})`}>
              <rect
                x={0}
                y={-8}
                width={26}
                height={16}
                rx={3}
                fill={KIN37_PALETTE.axleGap}
                stroke={KIN37_PALETTE.bezelStroke}
                strokeWidth={1.2}
              />
              <circle cx={13} cy={0} r={4.2} fill={col} opacity={0.25 + 0.75 * lampOn} />
            </g>
          );
        })}

        {/* Mechanical Split-Flap Rotor Chronometer centered at (1692, 350) */}
        <circle
          cx={1692}
          cy={350}
          r={126}
          fill={KIN37_PALETTE.chassisDeep}
          stroke={KIN37_PALETTE.bezelStroke}
          strokeWidth={2}
        />

        {/* 24 Radial Solari Flap Blades */}
        {Array.from({ length: 24 }, (_, b) => {
          const ang = (b / 24) * TAU;
          const r0 = 42;
          const r1 = 104;
          const activeBlade = b % 6 === 0;
          return (
            <line
              key={`blade-${b}`}
              x1={1692 + Math.cos(ang) * r0}
              y1={350 + Math.sin(ang) * r0}
              x2={1692 + Math.cos(ang) * r1}
              y2={350 + Math.sin(ang) * r1}
              stroke={activeBlade ? KIN37_PALETTE.signalSaffron : KIN37_PALETTE.mutedMetal}
              strokeWidth={activeBlade ? 2 : 1.2}
              opacity={activeBlade ? 0.75 : 0.36}
            />
          );
        })}

        {/* Continuous Chronometer Escapement Hand (360° per 10s loop -> step-continuous!) */}
        <g transform={`translate(1692, 350) rotate(${sweepDeg.toFixed(2)})`}>
          <line
            x1={0}
            y1={16}
            x2={0}
            y2={-114}
            stroke={KIN37_PALETTE.signalSaffron}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <circle cx={0} cy={-114} r={3.5} fill={KIN37_PALETTE.signalSaffron} />
        </g>

        <circle
          cx={1692}
          cy={350}
          r={24}
          fill={KIN37_PALETTE.flapHousing}
          stroke={KIN37_PALETTE.bezelStroke}
          strokeWidth={2}
        />
        <circle cx={1692} cy={350} r={6} fill={KIN37_PALETTE.emeraldStatus} />
      </g>
    </svg>
  );
};

interface SplitFlapCellProps {
  row: number;
  col: number;
  targetChar: string;
  rowMode: "sent" | "saffron";
  frame: number;
}

const SplitFlapCell: React.FC<SplitFlapCellProps> = ({
  row,
  col,
  targetChar,
  rowMode,
  frame,
}) => {
  const seed = row * 107 + col * 37 + 19;
  // Deterministic cascade over frames 0..83 (0–2.77s):
  // At frame 36, left cells are locked, middle ~65 cells are mid-clack, right cells are spooling!
  const startF = row * 4.4 + col * 0.96 + pr(seed) * 5.0;
  const steps = 5 + Math.floor(pr(seed + 53) * 5); // 5..9 flap transitions
  const durationF = 24 + pr(seed + 97) * 14; // 24..38 frames
  const endF = startF + durationF;

  const isIndexCol = col <= 1;
  const isStatusCol = col >= 20;
  const isDestinationCol = col >= 4 && col <= 18;

  // Determine glyph & housing color theme
  let glyphColor: string = KIN37_PALETTE.ivoryGlyph;
  let topBg: string = KIN37_PALETTE.flapTop;
  let botBg: string = KIN37_PALETTE.flapBottom;

  if (isIndexCol) {
    glyphColor =
      rowMode === "saffron" ? KIN37_PALETTE.signalSaffron : KIN37_PALETTE.mutedMetal;
  } else if (isStatusCol) {
    if (rowMode === "saffron") {
      glyphColor = KIN37_PALETTE.signalSaffron;
      topBg = KIN37_PALETTE.flapSaffronTop;
      botBg = KIN37_PALETTE.flapSaffronBottom;
    } else {
      glyphColor = KIN37_PALETTE.emeraldStatus;
      topBg = KIN37_PALETTE.flapEmeraldTop;
      botBg = KIN37_PALETTE.flapEmeraldBottom;
    }
  } else if (isDestinationCol && row === 3) {
    // Highlight local sending hub SAMPLE CITY in Signal Saffron!
    glyphColor = KIN37_PALETTE.signalSaffron;
  }

  // Compute current & next character on the mechanical drum at current frame
  let currChar = " ";
  let nextChar = " ";
  let flapPhase = 0;
  let isFlipping = false;

  if (frame < startF) {
    // Pre-departure initial resting drum state
    const initIdx = Math.floor(pr(seed + 211) * 10);
    currChar = initIdx < 6 ? " " : SOLARI_DRUM[1 + (initIdx % 26)];
    nextChar = currChar;
  } else if (frame >= endF) {
    currChar = targetChar;
    nextChar = targetChar;
  } else {
    isFlipping = true;
    const u = clamp01((frame - startF) / durationF);
    const exactStep = u * steps;
    const stepIdx = Math.min(steps - 1, Math.floor(exactStep));
    flapPhase = exactStep - stepIdx;

    const charForStep = (s: number): string => {
      if (s >= steps) return targetChar;
      if (s === 0) {
        const initIdx = Math.floor(pr(seed + 211) * 10);
        return initIdx < 6 ? " " : SOLARI_DRUM[1 + (initIdx % 26)];
      }
      const drumIdx = Math.floor(pr(seed + s * 43 + 307) * SOLARI_DRUM.length);
      return SOLARI_DRUM[drumIdx] ?? "A";
    };

    currChar = charForStep(stepIdx);
    nextChar = charForStep(stepIdx + 1);
  }

  const CELL_W = 36;
  const CELL_H = 56;
  const HALF_H = 27.25;
  const BOT_TOP = 28.75;

  const glyphBaseStyle: React.CSSProperties = {
    position: "absolute",
    left: 0,
    width: CELL_W,
    height: CELL_H,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: FOUNDRY_FONTS.CABINET,
    fontVariationSettings: `"wght" 750`,
    fontSize: 33,
    lineHeight: 1,
    color: glyphColor,
    userSelect: "none",
  };

  return (
    <div
      style={{
        width: CELL_W,
        height: CELL_H,
        position: "relative",
        borderRadius: 4,
        backgroundColor: KIN37_PALETTE.axleGap,
        boxShadow:
          "inset 0 1px 0 rgba(242, 236, 225, 0.08), 0 2px 5px rgba(0, 0, 0, 0.62)",
        perspective: "320px",
        flexShrink: 0,
      }}
    >
      {/* 1. Static Upper Bevel Card (reveals nextChar underneath falling flap) */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: CELL_W,
          height: HALF_H,
          overflow: "hidden",
          backgroundColor: topBg,
          borderRadius: "3.5px 3.5px 0 0",
        }}
      >
        <div style={{ ...glyphBaseStyle, top: 0 }}>{nextChar}</div>
      </div>

      {/* 2. Static Lower Bevel Card (holds currChar until falling flap passes -90deg) */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: BOT_TOP,
          width: CELL_W,
          height: HALF_H,
          overflow: "hidden",
          backgroundColor: botBg,
          borderRadius: "0 0 3.5px 3.5px",
        }}
      >
        <div style={{ ...glyphBaseStyle, top: -BOT_TOP }}>{currChar}</div>
        {/* Cast occlusion shadow from landing flap */}
        {isFlipping && flapPhase >= 0.5 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: KIN37_PALETTE.axleGap,
              opacity: (1 - flapPhase) * 0.72,
            }}
          />
        )}
      </div>

      {/* 3. Animated 3D Mechanical Hinged Split-Flap Leaf */}
      {isFlipping && flapPhase < 0.5 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: CELL_W,
            height: HALF_H,
            overflow: "hidden",
            backgroundColor: topBg,
            borderRadius: "3.5px 3.5px 0 0",
            transformOrigin: "50% 100%",
            transform: `rotateX(${(-flapPhase * 180).toFixed(1)}deg)`,
            backfaceVisibility: "hidden",
            zIndex: 3,
          }}
        >
          <div style={{ ...glyphBaseStyle, top: 0 }}>{currChar}</div>
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: KIN37_PALETTE.axleGap,
              opacity: flapPhase * 0.85,
            }}
          />
        </div>
      )}

      {isFlipping && flapPhase >= 0.5 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: BOT_TOP,
            width: CELL_W,
            height: HALF_H,
            overflow: "hidden",
            backgroundColor: botBg,
            borderRadius: "0 0 3.5px 3.5px",
            transformOrigin: "50% 0%",
            transform: `rotateX(${((1 - flapPhase) * 180).toFixed(1)}deg)`,
            backfaceVisibility: "hidden",
            zIndex: 3,
          }}
        >
          <div style={{ ...glyphBaseStyle, top: -BOT_TOP }}>{nextChar}</div>
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: KIN37_PALETTE.axleGap,
              opacity: (1 - flapPhase) * 0.55,
            }}
          />
        </div>
      )}

      {/* 4. Horizontal Center Axle Gap & Side Pin Notches */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: HALF_H,
          width: CELL_W,
          height: 1.5,
          backgroundColor: KIN37_PALETTE.axleGap,
          zIndex: 5,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: HALF_H - 2,
          width: 2.5,
          height: 5.5,
          backgroundColor: KIN37_PALETTE.axleGap,
          zIndex: 6,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: 0,
          top: HALF_H - 2,
          width: 2.5,
          height: 5.5,
          backgroundColor: KIN37_PALETTE.axleGap,
          zIndex: 6,
        }}
      />
    </div>
  );
};

export const Kin37SolariDepartureCommission: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();

  const headerInP = easeOutCubic(clamp01(frame / 20));
  const footerInP = easeOutCubic(clamp01((frame - 22) / 28));
  const beaconPulse = 0.65 + 0.35 * Math.sin(TAU * t * 2);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: KIN37_PALETTE.terminalSlate,
        backgroundImage: `radial-gradient(ellipse 80% 85% at 50% 45%, #1A1D22 0%, ${KIN37_PALETTE.terminalSlate} 62%, ${KIN37_PALETTE.chassisDeep} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Outer Wing Anodized Terminal Azimuth & Rotor Chronometer Instrumentation */}
      <SolariWingInstrumentation frame={frame} t={t} />

      <SafeBox
        showGuides={showGuides}
        style={{
          alignItems: "stretch",
          justifyContent: "space-between",
          textAlign: "left",
          padding: "22px 35px",
        }}
      >
        {/* ── Terminal Header Bar ── */}
        <div
          style={{
            height: 44,
            backgroundColor: KIN37_PALETTE.bezelPanel,
            border: `1.5px solid ${KIN37_PALETTE.bezelStroke}`,
            borderRadius: 6,
            padding: "0 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: headerInP,
            boxSizing: "border-box",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                backgroundColor: KIN37_PALETTE.signalSaffron,
                boxShadow: `0 0 8px rgba(240, 168, 48, ${(0.7 * beaconPulse).toFixed(2)})`,
                display: "inline-block",
              }}
            />
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.14em",
                color: KIN37_PALETTE.ivoryGlyph,
              }}
            >
              GREAT COMMISSION TERMINAL · ACTS 1:8 · DEPARTURES
            </span>
          </div>

          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: KIN37_PALETTE.signalSaffron,
            }}
          >
            MATTHEW 28:19–20 // ALL NATIONS
          </span>
        </div>

        {/* ── Column Legend Strip aligned exactly to the 24-column mechanical grid ── */}
        <div
          style={{
            width: 956,
            display: "flex",
            alignItems: "center",
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 11.5,
            fontWeight: 600,
            letterSpacing: "0.16em",
            color: KIN37_PALETTE.mutedMetal,
            paddingTop: 2,
            opacity: headerInP,
          }}
        >
          <span style={{ width: 160 }}>GATE</span>
          <span style={{ flex: 1 }}>WITNESS CORRIDOR / DESTINATION</span>
          <span style={{ width: 156, textAlign: "right", paddingRight: 4 }}>STATUS</span>
        </div>

        {/* ── 5 Rows × 24 Mechanical Split-Flap Housings = 120 Cells (956px exact width) ── */}
        <div
          style={{
            width: 956,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {SOLARI_ROWS.map((rowSpec, rIdx) => {
            // Pad/slice defensively to exact 24 columns
            const chars = rowSpec.line.padEnd(24, " ").slice(0, 24).split("");
            return (
              <div
                key={`solari-row-${rIdx}`}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  gap: 4,
                  width: 956,
                  height: 56,
                }}
              >
                {chars.map((ch, cIdx) => (
                  <SplitFlapCell
                    key={`cell-${rIdx}-${cIdx}`}
                    row={rIdx}
                    col={cIdx}
                    targetChar={ch}
                    rowMode={rowSpec.mode}
                    frame={frame}
                  />
                ))}
              </div>
            );
          })}
        </div>

        {/* ── Bottom Terminal Scripture Dispatch Bar ── */}
        <div
          style={{
            height: 44,
            backgroundColor: KIN37_PALETTE.bezelPanel,
            border: `1px solid ${KIN37_PALETTE.bezelStroke}`,
            borderRadius: 6,
            padding: "0 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: footerInP,
            boxSizing: "border-box",
          }}
        >
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.SATOSHI,
              fontSize: 16.5,
              fontVariationSettings: `"wght" 470`,
              color: KIN37_PALETTE.ivoryGlyph,
              opacity: 0.9,
            }}
          >
            “You will be my witnesses in Jerusalem and in all Judea and Samaria, and to the end of the earth.”
          </span>

          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 12.5,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: KIN37_PALETTE.emeraldStatus,
              flexShrink: 0,
              marginLeft: 16,
            }}
          >
            ACTS 1:8 ESV
          </span>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 08A (Designs #35–#37) Anthology Registry Specs ───────────

export const KINETIC_A_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "KIN-35-Swiss-Axiom-Grid",
    world: "W08",
    number: 35,
    title: "Josef Müller-Brockmann Zürich Asymmetric Modular Axiom Grid",
    component: Kin35SwissAxiomGrid,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "KIN-36-Paradox-Variable-Split",
    world: "W08",
    number: 36,
    title: "5-Axis Variable Font Breathing Dialectic (Weakness vs Power)",
    component: Kin36ParadoxVariableSplit,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "KIN-37-Solari-Departure-Commission",
    world: "W08",
    number: 37,
    title: "120-Cell Mechanical Solari Split-Flap Great Commission Board",
    component: Kin37SolariDepartureCommission,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
