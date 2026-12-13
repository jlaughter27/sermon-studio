import React from "react";
import { AbsoluteFill, Easing, interpolate, spring } from "remotion";
import { fitTextOnNLines } from "@remotion/layout-utils";
import { noise2D } from "@remotion/noise";
import { evolvePath } from "@remotion/paths";
import rough from "roughjs";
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
  pr,
  useTimeline,
} from "../../core/constants";
import {
  BaselineGlide,
  LetterpressFilterDef,
  LuminanceWave,
} from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS, useFoundryFontsReady } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

const QUINT_OUT = Easing.bezier(0.22, 1, 0.36, 1);

// ═══════════════════════════════════════════════════════════════════════════════
// #38 · KIN-38-Mystery-Unveiled-Redaction
// Colossians 1:26–27 · Archival Redacted-to-Revealed Dry-Brush Codex:
// Manila Vellum (#EFE7D6) declassified folio flanked in the outer wings by
// stepped archival folio tabs, linen stitch eyelets, a sealed-to-unsealed
// crimson notary rosette (#171614 -> #9E2A2B), and ruled codex apparatus rails.
// Inside SafeBox, NEWSREADER ("opsz" 36, 44px/1.42) undergoes letterpress
// ink-bite (LetterpressFilterDef radius=0.55): rough #171614 censor bars conceal
// "now revealed to his saints" and "Christ in you, the hope of glory" (0–0.7s),
// dry-brush bristle clip masks peel left-to-right (0.7–2.3s, halfway peeled at
// frame 36!) as [SEALED] stamps into #9E2A2B [UNSEALED · REVEALED], followed
// (1.9–3.1s) by seeded roughjs chisel-tip #E6A832 saffron highlighter strokes
// (mixBlendMode: "multiply", opacity: 0.55).
// ═══════════════════════════════════════════════════════════════════════════════

const KIN38_PALETTE = {
  manilaVellum: "#EFE7D6",
  vellumEdge: "#E1D5BE",
  vellumRule: "#C9BDA5",
  censorInk: "#171614",
  inkMuted: "#5B5347",
  saffronHighlight: "#E6A832",
  rubricCrimson: "#9E2A2B",
} as const;

const ArchivalCodexWings: React.FC<{
  frame: number;
  t: number;
  unsealP: number;
}> = ({ frame, t, unsealP }) => {
  const folioBuildP = easeOutCubic(clamp01(frame / 26));
  const sealRingRot = Math.sin(TAU * t) * 4;

  // Stepped archival die-cut index tabs on left wing
  const tabs = [132, 224, 316, 408, 500];

  // 16-point notary rosette seal path centered at (248, 256)
  const rosetteD = React.useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < 32; i++) {
      const ang = (i / 32) * TAU;
      const r = i % 2 === 0 ? 74 : 65;
      const x = 248 + Math.cos(ang) * r;
      const y = 256 + Math.sin(ang) * r;
      pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return `${pts.join(" ")} Z`;
  }, []);

  return (
    <svg
      width={WALL_W}
      height={WALL_H}
      viewBox={`0 0 ${WALL_W} ${WALL_H}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {/* ── LEFT WING (x ∈ [46, 408]): Dossier Index Tabs, Stitching & Crimson Notary Seal ── */}
      <g opacity={folioBuildP}>
        {/* Stepped folio index tabs */}
        {tabs.map((ty, idx) => {
          const isUnsealedTab = idx === 1 || idx === 2;
          return (
            <path
              key={`tab-${idx}`}
              d={`M 82 ${ty} L 54 ${ty + 8} L 54 ${ty + 56} L 82 ${ty + 64} Z`}
              fill={
                isUnsealedTab && unsealP > 0.4
                  ? KIN38_PALETTE.rubricCrimson
                  : KIN38_PALETTE.vellumEdge
              }
              stroke={KIN38_PALETTE.vellumRule}
              strokeWidth={1.3}
              opacity={isUnsealedTab && unsealP > 0.4 ? 0.88 : 0.95}
            />
          );
        })}

        {/* Main Left Folio Margin Sheet */}
        <rect
          x={82}
          y={62}
          width={322}
          height={576}
          fill="none"
          stroke={KIN38_PALETTE.vellumRule}
          strokeWidth={1.5}
        />
        <line
          x1={116}
          y1={62}
          x2={116}
          y2={638}
          stroke={KIN38_PALETTE.vellumRule}
          strokeWidth={1.2}
          strokeDasharray="5 5"
        />

        {/* Codex Binding Punch Eyelets along x = 99 */}
        {[118, 234, 350, 466, 582].map((ey, i) => (
          <g key={`eyelet-${i}`}>
            <circle
              cx={99}
              cy={ey}
              r={6.5}
              fill={KIN38_PALETTE.vellumEdge}
              stroke={KIN38_PALETTE.inkMuted}
              strokeWidth={1.3}
            />
            <circle cx={99} cy={ey} r={2.4} fill={KIN38_PALETTE.censorInk} opacity={0.55} />
          </g>
        ))}

        {/* Archival Notary Seal Emblem at (248, 256): morphs from Sealed Ink to Unsealed Crimson */}
        <g transform={`translate(248, 256) rotate(${sealRingRot.toFixed(2)}) translate(-248, -256)`}>
          <path
            d={rosetteD}
            fill="none"
            stroke={unsealP > 0.25 ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk}
            strokeWidth={2}
            opacity={0.78}
          />
          <circle
            cx={248}
            cy={256}
            r={52}
            fill="none"
            stroke={unsealP > 0.25 ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk}
            strokeWidth={1.4}
            strokeDasharray="6 4"
            opacity={0.65}
          />
          <circle
            cx={248}
            cy={256}
            r={38}
            fill="none"
            stroke={unsealP > 0.25 ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk}
            strokeWidth={1.8}
            opacity={0.85}
          />
          {/* Geometric Chi-Rho / Cross Monogram inside Seal */}
          <line
            x1={248}
            y1={228}
            x2={248}
            y2={284}
            stroke={unsealP > 0.25 ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk}
            strokeWidth={2.2}
          />
          <line
            x1={226}
            y1={244}
            x2={270}
            y2={268}
            stroke={unsealP > 0.25 ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk}
            strokeWidth={1.8}
          />
          <line
            x1={270}
            y1={244}
            x2={226}
            y2={268}
            stroke={unsealP > 0.25 ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk}
            strokeWidth={1.8}
          />
        </g>

        {/* Miniature Archival Declassification Schematic Bars (y ∈ [402, 566]) */}
        {[0, 1, 2, 3, 4].map((row) => {
          const ry = 412 + row * 32;
          const barW = 210 - (row % 3) * 28;
          const isRevealRow = row === 1 || row === 3;
          const rowPeel = isRevealRow ? clamp01((unsealP - row * 0.08) * 1.35) : 0;
          return (
            <g key={`mini-redact-${row}`}>
              <line
                x1={144}
                y1={ry + 12}
                x2={376}
                y2={ry + 12}
                stroke={KIN38_PALETTE.vellumRule}
                strokeWidth={1.1}
              />
              {isRevealRow ? (
                <>
                  {/* Saffron unveiled highlight strip underneath */}
                  <rect
                    x={144}
                    y={ry}
                    width={barW * clamp01((frame - 56) / 28)}
                    height={9}
                    fill={KIN38_PALETTE.saffronHighlight}
                    opacity={0.55}
                  />
                  {/* Retracting censor bar */}
                  {rowPeel < 0.99 && (
                    <rect
                      x={144 + barW * rowPeel}
                      y={ry}
                      width={barW * (1 - rowPeel)}
                      height={9}
                      fill={KIN38_PALETTE.censorInk}
                      opacity={0.82}
                    />
                  )}
                </>
              ) : (
                <rect
                  x={144}
                  y={ry + 2}
                  width={barW}
                  height={4}
                  fill={KIN38_PALETTE.inkMuted}
                  opacity={0.35}
                />
              )}
            </g>
          );
        })}
      </g>

      {/* ── RIGHT WING (x ∈ [1496, 1848]): Double Rubric Scroll Rail & Marginalia Apparatus ── */}
      <g opacity={folioBuildP}>
        <rect
          x={1496}
          y={62}
          width={322}
          height={576}
          fill="none"
          stroke={KIN38_PALETTE.vellumRule}
          strokeWidth={1.5}
        />
        {/* Double Crimson Rubric Margin Rules */}
        <line
          x1={1524}
          y1={62}
          x2={1524}
          y2={638}
          stroke={KIN38_PALETTE.rubricCrimson}
          strokeWidth={1.6}
          opacity={0.62}
        />
        <line
          x1={1531}
          y1={62}
          x2={1531}
          y2={638}
          stroke={KIN38_PALETTE.rubricCrimson}
          strokeWidth={1}
          opacity={0.42}
        />

        {/* Ruled Apparatus Horizontal Folio Lines + Diamond Rubric Pointers */}
        {Array.from({ length: 11 }, (_, k) => {
          const ly = 114 + k * 46;
          const isClimaxLine = k === 4 || k === 6;
          return (
            <g key={`app-line-${k}`}>
              <line
                x1={1554}
                y1={ly}
                x2={1788}
                y2={ly}
                stroke={isClimaxLine ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.vellumRule}
                strokeWidth={isClimaxLine ? 1.5 : 1.1}
                opacity={isClimaxLine ? 0.55 : 0.75}
              />
              {isClimaxLine && (
                <polygon
                  points={`1510,${ly} 1516,${ly - 5} 1522,${ly} 1516,${ly + 5}`}
                  fill={KIN38_PALETTE.rubricCrimson}
                  opacity={0.4 + 0.6 * unsealP}
                />
              )}
            </g>
          );
        })}

        {/* Archival Registration Crosshairs in Outer Right Margin */}
        {[160, 350, 540].map((cy, idx) => (
          <g key={`reg-${idx}`} transform={`translate(1672, ${cy})`} opacity={0.55}>
            <circle
              cx={0}
              cy={0}
              r={18}
              fill="none"
              stroke={idx === 1 ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.inkMuted}
              strokeWidth={1.3}
            />
            <line x1={-26} y1={0} x2={26} y2={0} stroke={KIN38_PALETTE.inkMuted} strokeWidth={1} />
            <line x1={0} y1={-26} x2={0} y2={26} stroke={KIN38_PALETTE.inkMuted} strokeWidth={1} />
          </g>
        ))}
      </g>
    </svg>
  );
};

interface UnveiledRedactionPhraseProps {
  children: string;
  uid: string;
  seed: number;
  boxW: number;
  peelStartFrame: number;
  peelEndFrame: number;
  highlightStartFrame: number;
  highlightEndFrame: number;
  letterpressFilterId: string;
  frame: number;
}

const UnveiledRedactionPhrase: React.FC<UnveiledRedactionPhraseProps> = ({
  children,
  uid,
  seed,
  boxW,
  peelStartFrame,
  peelEndFrame,
  highlightStartFrame,
  highlightEndFrame,
  letterpressFilterId,
  frame,
}) => {
  const clipId = `${uid}-peel-clip-${seed}`;

  // 1. Climax words start 100% concealed beneath rough #171614 censor bars (0–0.7s),
  //    then dry-brush bristle mask peels left-to-right (0.7–2.3s)
  const peelP = interpolate(frame, [peelStartFrame, peelEndFrame], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.32, 0.04, 0.24, 1),
  });

  // 2. Seeded roughjs chisel-tip saffron highlighter sweep (1.9–3.1s)
  const highlightP = interpolate(frame, [highlightStartFrame, highlightEndFrame], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });

  const { highlighterPaths, censorOutlinePaths, bristleOffsets } = React.useMemo(() => {
    const gen = rough.generator();
    // Dual-pass chisel-tip highlighter strokes
    const h1 = gen.line(6, 30, boxW - 6, 28, {
      seed,
      roughness: 1.15,
      bowing: 0.9,
      strokeWidth: 34,
    });
    const h2 = gen.line(10, 36, boxW - 4, 34, {
      seed: seed + 17,
      roughness: 1.3,
      bowing: 1.1,
      strokeWidth: 22,
    });

    // Rough dry-brush censor edge strokes
    const cTop = gen.line(2, 7, boxW - 2, 6, {
      seed: seed + 41,
      roughness: 1.6,
      bowing: 1.2,
      strokeWidth: 4.5,
    });
    const cBot = gen.line(2, 53, boxW - 2, 54, {
      seed: seed + 73,
      roughness: 1.6,
      bowing: 1.2,
      strokeWidth: 4.5,
    });

    // 16 deterministic horizontal dry-brush bristle teeth for the peeling left edge
    const bristles = Array.from({ length: 16 }, (_, b) => ({
      y: b * 3.75,
      h: 4.1,
      toothOffset: (pr(seed + b * 29) - 0.5) * 44,
      wispLen: 10 + pr(seed + b * 53) * 26,
    }));

    return {
      highlighterPaths: [...gen.toPaths(h1), ...gen.toPaths(h2)].map((p) => p.d),
      censorOutlinePaths: [...gen.toPaths(cTop), ...gen.toPaths(cBot)].map((p) => p.d),
      bristleOffsets: bristles,
    };
  }, [boxW, seed]);

  // Build jagged dry-brush clip polygon covering the remaining unpeeled portion [peelFront..boxW+40]
  const peelFrontX = -24 + peelP * (boxW + 56);

  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        padding: "0 6px",
        margin: "0 -2px",
        verticalAlign: "baseline",
      }}
    >
      {/* LAYER 1: Seeded RoughJS Chisel-Tip Saffron Highlighter (true multiply onto Manila Vellum!) */}
      {highlightP > 0.002 && (
        <svg
          viewBox={`0 0 ${boxW} 60`}
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            left: -4,
            top: "4%",
            width: "calc(100% + 8px)",
            height: "92%",
            mixBlendMode: "multiply",
            opacity: 0.55,
            overflow: "visible",
            pointerEvents: "none",
            zIndex: 0,
          }}
        >
          {highlighterPaths.map((d, idx) => {
            const subP = clamp01(highlightP * 1.18 - idx * 0.09);
            if (subP <= 0.002) return null;
            const ev = evolvePath(subP, d);
            return (
              <path
                key={`hl-${idx}`}
                d={d}
                fill="none"
                stroke={KIN38_PALETTE.saffronHighlight}
                strokeWidth={idx < 2 ? 32 : 20}
                strokeLinecap="butt"
                strokeDasharray={ev.strokeDasharray}
                strokeDashoffset={ev.strokeDashoffset}
              />
            );
          })}
        </svg>
      )}

      {/* LAYER 2: Letterpress-Filtered Unveiled Scripture Phrase */}
      <span
        style={{
          position: "relative",
          zIndex: 1,
          fontFamily: FOUNDRY_FONTS.NEWSREADER,
          fontVariationSettings: `"opsz" 36, "wght" 620`,
          color: KIN38_PALETTE.censorInk,
          filter: `url(#${letterpressFilterId})`,
        }}
      >
        {children}
      </span>

      {/* LAYER 3: Rough #171614 Archival Censor Redaction Bar with Dry-Brush Left-to-Right Peel */}
      {peelP < 0.998 && (
        <svg
          viewBox={`0 0 ${boxW} 60`}
          preserveAspectRatio="none"
          style={{
            position: "absolute",
            left: -5,
            top: "-2%",
            width: "calc(100% + 10px)",
            height: "104%",
            overflow: "visible",
            pointerEvents: "none",
            zIndex: 2,
          }}
        >
          <defs>
            <clipPath id={clipId}>
              {bristleOffsets.map((b, bIdx) => {
                const bx = Math.max(0, peelFrontX + b.toothOffset);
                const bw = Math.max(0, boxW + 30 - bx);
                return <rect key={`cb-${bIdx}`} x={bx} y={b.y} width={bw} height={b.h} />;
              })}
            </clipPath>
          </defs>

          <g clipPath={`url(#${clipId})`}>
            {/* Solid Sump-Ink Censor Slab */}
            <rect
              x={0}
              y={5}
              width={boxW}
              height={50}
              rx={1.5}
              fill={KIN38_PALETTE.censorInk}
            />
            {/* Rough Dry-Brush Upper & Lower Ink Edges */}
            {censorOutlinePaths.map((d, cIdx) => (
              <path
                key={`co-${cIdx}`}
                d={d}
                fill="none"
                stroke={KIN38_PALETTE.censorInk}
                strokeWidth={4.5}
                strokeLinecap="square"
              />
            ))}
          </g>

          {/* Feathered Crimson & Dry-Brush Ink Bristle Wisps along the Active Peel Frontier */}
          {peelP > 0.02 &&
            peelP < 0.97 &&
            bristleOffsets.map((b, bIdx) => {
              if (bIdx % 2 !== 0) return null;
              const wx = peelFrontX + b.toothOffset - b.wispLen * 0.6;
              return (
                <rect
                  key={`wisp-${bIdx}`}
                  x={wx}
                  y={b.y + 0.6}
                  width={b.wispLen * 0.55}
                  height={2.1}
                  fill={bIdx % 4 === 0 ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk}
                  opacity={0.42}
                />
              );
            })}
        </svg>
      )}
    </span>
  );
};

export const Kin38MysteryUnveiledRedaction: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, fps, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const lpId = `lp38-${uid}`;

  const unsealP = interpolate(frame, [21, 68], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });

  // Stamp flips from [SEALED] to #9E2A2B [UNSEALED · REVEALED] at frame 24 (0.8s)
  const isUnsealed = frame >= 24;
  const stampSpring = spring({
    frame: Math.max(0, frame - 24),
    fps,
    config: { mass: 0.85, damping: 14, stiffness: 190 },
  });

  const folioInP = easeOutCubic(clamp01(frame / 18));
  const glossInP = interpolate(frame, [44, 74], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: KIN38_PALETTE.manilaVellum,
        backgroundImage: `radial-gradient(ellipse 84% 88% at 50% 50%, ${KIN38_PALETTE.manilaVellum} 54%, ${KIN38_PALETTE.vellumEdge} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Namespaced SVG Letterpress Ink-Bite Filter */}
      <LetterpressFilterDef id={lpId} radius={0.55} />

      {/* Outer Wing Archival Folio Tabs, Notary Seal & Apparatus Rails */}
      <ArchivalCodexWings frame={frame} t={t} unsealP={unsealP} />

      <SafeBox
        showGuides={showGuides}
        style={{
          alignItems: "stretch",
          justifyContent: "space-between",
          textAlign: "left",
          padding: "34px 52px",
        }}
      >
        {/* ── Top Archival Dossier Classification Bar ── */}
        <div
          style={{
            borderTop: `2px solid ${KIN38_PALETTE.censorInk}`,
            borderBottom: `1px solid ${KIN38_PALETTE.vellumRule}`,
            padding: "11px 0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: folioInP,
          }}
        >
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 15.5,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: KIN38_PALETTE.censorInk,
              filter: `url(#${lpId})`,
            }}
          >
            CODEX MYSTERION · COL 1:26–27
          </span>

          {/* Dynamic Classification Stamp: [SEALED] -> #9E2A2B [UNSEALED · REVEALED] */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14.5,
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: isUnsealed ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk,
              border: `2px solid ${
                isUnsealed ? KIN38_PALETTE.rubricCrimson : KIN38_PALETTE.censorInk
              }`,
              padding: "3px 11px",
              transform: isUnsealed
                ? `scale(${(1.16 - 0.16 * stampSpring).toFixed(3)}) rotate(-1.2deg)`
                : "none",
              filter: `url(#${lpId})`,
            }}
          >
            {isUnsealed ? "[UNSEALED · REVEALED]" : "[SEALED]"}
          </div>
        </div>

        {/* ── Central Unveiled Codex Folio Text (NEWSREADER opsz 36, 44px/1.42) ── */}
        <div
          style={{
            padding: "12px 0",
            opacity: folioInP,
            transform: `translateY(${(1 - folioInP) * 14}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER,
              fontVariationSettings: `"opsz" 36, "wght" 430`,
              fontSize: 44,
              lineHeight: 1.46,
              letterSpacing: "-0.01em",
              color: KIN38_PALETTE.censorInk,
            }}
          >
            <div style={{ filter: `url(#${lpId})` }}>
              “The mystery hidden for ages and generations
            </div>

            <div>
              <span style={{ filter: `url(#${lpId})` }}>but </span>
              <UnveiledRedactionPhrase
                uid={uid}
                seed={3801}
                boxW={510}
                peelStartFrame={21}
                peelEndFrame={51}
                highlightStartFrame={57}
                highlightEndFrame={84}
                letterpressFilterId={lpId}
                frame={frame}
              >
                now revealed to his saints
              </UnveiledRedactionPhrase>
              <span style={{ filter: `url(#${lpId})` }}> —</span>
            </div>

            <div>
              <span style={{ filter: `url(#${lpId})` }}>which is </span>
              <UnveiledRedactionPhrase
                uid={uid}
                seed={3809}
                boxW={632}
                peelStartFrame={26}
                peelEndFrame={68}
                highlightStartFrame={64}
                highlightEndFrame={93}
                letterpressFilterId={lpId}
                frame={frame}
              >
                Christ in you, the hope of glory
              </UnveiledRedactionPhrase>
              <span style={{ filter: `url(#${lpId})` }}>.”</span>
            </div>
          </div>
        </div>

        {/* ── Bottom Patristic / Exegetical Gloss & Reference Footer ── */}
        <div
          style={{
            borderTop: `1.5px solid ${KIN38_PALETTE.vellumRule}`,
            paddingTop: 14,
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 20,
          }}
        >
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontSize: 20.5,
              color: KIN38_PALETTE.inkMuted,
              opacity: glossInP,
              filter: `url(#${lpId})`,
            }}
          >
            Riches of the glory of this mystery made known among the nations
          </span>

          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: KIN38_PALETTE.rubricCrimson,
              flexShrink: 0,
              opacity: folioInP,
              filter: `url(#${lpId})`,
            }}
          >
            COLOSSIANS 1:26–27 ESV
          </span>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #39 · KIN-39-Whisper-To-Thunder-Crescendo
// Job 38:1–4 · 6.2× Typographic Scale Hierarchy & Polar Isobar Shockwave:
//   • 0–0.95s (f0..f28): Quiet 23px ERODE true italic (+0.20em tracking, #9EB2C7)
//     whisper settles in Tempest Abyssal Slate (#0D1219) above a thin horizontal
//     barometric line that compresses inward to a central #F5F9FC tungsten pinpoint.
//   • Frame 28 (0.93s — so frame 36 captures the fresh shockwave ring & impact!):
//     Monumental 126px 2-line CLASH ("wght" 260 -> 700, #F5F9FC, lineHeight 0.96,
//     fitted via @remotion/layout-utils fitTextOnNLines) "WHERE WERE / YOU?"
//     impacts with high-mass spring (mass: 1.35, damping: 16, stiffness: 140),
//     unleashing an expanding #DCE8F2 ozone shockwave ring into 16 concentric
//     polar-sampled noise2D whirlwind isobar contours across both 437px outer wings.
// ═══════════════════════════════════════════════════════════════════════════════

const KIN39_PALETTE = {
  abyssalSlate: "#0D1219",
  abyssalDeep: "#070A0F",
  stormCore: "#151F2B",
  barometricSteel: "#2A394A",
  nimbusMist: "#7C92A8",
  whisperMist: "#9EB2C7",
  ozoneIce: "#DCE8F2",
  tungsten: "#F5F9FC",
} as const;

const THUNDER_FRAME = 28;

const WhirlwindIsobarWings: React.FC<{
  frame: number;
  t: number;
  uid: string;
}> = ({ frame, t, uid }) => {
  const wingClipId = `${uid}-whirlwind-wings`;

  // Shockwave front radius expanding rapidly from frame 28:
  // At frame 36 (dt = 8), shockR = 120 + 8 * 45 = 480px (visibly blasting into wing contours!)
  const dt = Math.max(0, frame - THUNDER_FRAME);
  const hasImpacted = frame >= THUNDER_FRAME;
  const shockR = 120 + dt * 45;
  const shockRingOpacity = hasImpacted ? clamp01(1 - dt / 26) * 0.72 : 0;

  // Periodic loop phase for seamless organic barometric contour breathing
  const cosLoop = Math.cos(TAU * t) * 0.32;
  const sinLoop = Math.sin(TAU * t) * 0.32;
  const contourReveal = hasImpacted
    ? easeOutCubic(clamp01(dt / 22))
    : 0.14 * easeOutCubic(clamp01(frame / 24));

  // Build 16 concentric polar-sampled periodic simplex-noise isobar paths
  const isobars = React.useMemo(() => {
    const samples = 88;
    return Array.from({ length: 16 }, (_, k) => {
      const baseR = 445 + k * 33; // Spans r = 445..940 across both 437px outer wings
      const cmds: string[] = [];

      // Damped radial shockwave crest passing through contour k
      const distToFront = Math.abs(shockR - baseR);
      const crest = hasImpacted && distToFront < 110 ? Math.cos((distToFront / 110) * (Math.PI / 2)) * clamp01(1 - dt / 48) : 0;

      for (let i = 0; i < samples; i++) {
        const theta = (i / samples) * TAU;
        // Periodic polar noise sampling (seam-free around theta = 0..2π AND t = 0..1)
        const nx = Math.cos(theta) * 1.45 + cosLoop;
        const ny = Math.sin(theta) * 1.45 + sinLoop;
        const n1 = noise2D(`job38-iso-${k}`, nx, ny);
        const n2 = noise2D(`job38-fine-${k}`, nx * 2.4, ny * 2.4) * 0.35;

        const rMod = baseR + (n1 + n2) * (18 + k * 1.3) + crest * 22;
        const x = 950 + Math.cos(theta) * rMod * 1.04;
        const y = 350 + Math.sin(theta) * rMod * 0.72;
        cmds.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }

      const isMajor = k % 4 === 0;
      return {
        d: `${cmds.join(" ")} Z`,
        isMajor,
        crest,
        k,
      };
    });
  }, [cosLoop, sinLoop, shockR, hasImpacted, dt]);

  return (
    <svg
      width={WALL_W}
      height={WALL_H}
      viewBox={`0 0 ${WALL_W} ${WALL_H}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <defs>
        {/* Keep persistent barometric isobars strictly in the two 437px outer wings (zero text collision!) */}
        <clipPath id={wingClipId}>
          <rect x={0} y={0} width={424} height={WALL_H} />
          <rect x={1476} y={0} width={424} height={WALL_H} />
        </clipPath>
      </defs>

      {/* Expanding Ozone Ice Shockwave Ring (frames 28..54, dramatic ring at frame 36!) */}
      {shockRingOpacity > 0.005 && (
        <g>
          <ellipse
            cx={950}
            cy={346}
            rx={shockR * 1.04}
            ry={shockR * 0.7}
            fill="none"
            stroke={KIN39_PALETTE.ozoneIce}
            strokeWidth={2.8}
            opacity={shockRingOpacity}
          />
          <ellipse
            cx={950}
            cy={346}
            rx={Math.max(10, (shockR - 26) * 1.04)}
            ry={Math.max(10, (shockR - 26) * 0.7)}
            fill="none"
            stroke={KIN39_PALETTE.nimbusMist}
            strokeWidth={1.3}
            opacity={shockRingOpacity * 0.55}
          />
        </g>
      )}

      {/* 16 Concentric Polar-Sampled noise2D Barometric Whirlwind Isobars in Both Wings */}
      <g clipPath={`url(#${wingClipId})`} opacity={contourReveal}>
        {isobars.map(({ d, isMajor, crest, k }) => {
          const strokeCol =
            crest > 0.35
              ? KIN39_PALETTE.ozoneIce
              : isMajor
                ? KIN39_PALETTE.nimbusMist
                : KIN39_PALETTE.barometricSteel;
          const baseOp = isMajor ? 0.62 - k * 0.018 : 0.42 - k * 0.012;
          return (
            <path
              key={`isobar-${k}`}
              d={d}
              fill="none"
              stroke={strokeCol}
              strokeWidth={isMajor ? 1.8 + crest * 1.1 : 1.25 + crest * 0.7}
              opacity={clamp01(baseOp + crest * 0.38)}
            />
          );
        })}

        {/* Vertical Barometric Millibar Datum Scales along x = 418 and x = 1482 */}
        {Array.from({ length: 23 }, (_, m) => {
          const my = 94 + m * 23;
          const major = m % 4 === 0;
          return (
            <g key={`mb-${m}`} opacity={0.55}>
              <line
                x1={418 - (major ? 12 : 6)}
                y1={my}
                x2={418}
                y2={my}
                stroke={major ? KIN39_PALETTE.nimbusMist : KIN39_PALETTE.barometricSteel}
                strokeWidth={major ? 1.5 : 1}
              />
              <line
                x1={1482}
                y1={my}
                x2={1482 + (major ? 12 : 6)}
                y2={my}
                stroke={major ? KIN39_PALETTE.nimbusMist : KIN39_PALETTE.barometricSteel}
                strokeWidth={major ? 1.5 : 1}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
};

export const Kin39WhisperToThunderCrescendo: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, fps, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const fontsReady = useFoundryFontsReady();

  // Compute 2-line monumental CLASH headline fit via @remotion/layout-utils
  const fittedThunder = React.useMemo(() => {
    const fallback = { fontSize: 126, lines: ["WHERE WERE", "YOU?"] };
    if (!fontsReady) return fallback;
    try {
      const res = fitTextOnNLines({
        text: "WHERE WERE YOU?",
        maxLines: 2,
        maxBoxWidth: 910,
        maxFontSize: 126,
        fontFamily: FOUNDRY_FONTS.CLASH,
        fontWeight: 700,
        letterSpacing: "-0.025em",
        validateFontIsLoaded: false,
      });
      if (res.lines.length === 2 && res.fontSize >= 100) {
        return {
          fontSize: Math.min(126, Math.round(res.fontSize)),
          lines: res.lines,
        };
      }
      return fallback;
    } catch {
      return fallback;
    }
  }, [fontsReady]);

  // 1. Quiet 23px ERODE italic whisper (0–0.95s)
  const whisperInP = interpolate(frame, [2, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });

  // 2. Barometric line draws out (f0..f14) then compresses inward (f15..f28) to tungsten pinpoint!
  const baroDrawP = easeOutCubic(clamp01(frame / 14));
  const baroCompressP = easeInOutCubic(clamp01((frame - 15) / (THUNDER_FRAME - 15)));
  const baroWidth = frame < THUNDER_FRAME ? 660 * baroDrawP * (1 - baroCompressP) + 6 * baroCompressP : 0;
  const pinpointGlow = frame >= 18 && frame <= 32 ? Math.sin(((frame - 18) / 14) * Math.PI) : 0;

  // 3. Frame 28 Thunderclap Impact with High-Mass Spring (mass: 1.35, damping: 16, stiffness: 140)
  const hasThundered = frame >= THUNDER_FRAME;
  const impactSpring = hasThundered
    ? spring({
        frame: frame - THUNDER_FRAME,
        fps,
        config: { mass: 1.35, damping: 16, stiffness: 140 },
      })
    : 0;

  // CLASH variable weight surges "wght" 260 -> 700 on impact, plus subtle atmospheric tension
  const weightSurgeP = interpolate(frame, [THUNDER_FRAME, THUNDER_FRAME + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });
  const breathEnv = easeInOutCubic(clamp01((frame - 65) / 25));
  const clashWght = 260 + 440 * weightSurgeP + breathEnv * Math.sin(TAU * t) * 14;

  const thunderScale = hasThundered ? 1.15 - 0.15 * impactSpring : 1.15;
  const thunderOpacity = hasThundered ? clamp01((frame - THUNDER_FRAME + 1) / 5) : 0;

  // 4. Lower Job 38:4 Foundation Clause & Reference
  const subClauseP = interpolate(frame, [38, 64], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: QUINT_OUT,
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: KIN39_PALETTE.abyssalSlate,
        backgroundImage: `radial-gradient(ellipse 72% 78% at 50% 50%, ${KIN39_PALETTE.stormCore} 0%, ${KIN39_PALETTE.abyssalSlate} 56%, ${KIN39_PALETTE.abyssalDeep} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Expanding Ozone Shockwave & 16 Polar-Sampled noise2D Barometric Whirlwind Isobars */}
      <WhirlwindIsobarWings frame={frame} t={t} uid={uid} />

      <SafeBox
        showGuides={showGuides}
        style={{
          alignItems: "center",
          justifyContent: "space-between",
          textAlign: "center",
          padding: "40px 44px",
        }}
      >
        {/* ── Top Whisper Zone (23px ERODE True Italic, +0.20em tracking) ── */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: "100%",
          }}
        >
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontStyle: "italic",
              fontVariationSettings: `"wght" 390`,
              fontSize: 23,
              lineHeight: 1.35,
              letterSpacing: "0.20em",
              paddingLeft: "0.20em",
              color: KIN39_PALETTE.whisperMist,
              opacity: whisperInP * (hasThundered ? 0.88 : 1),
              transform: `translateY(${(1 - whisperInP) * 12}px)`,
            }}
          >
            “Then the Lord answered Job out of the whirlwind:”
          </div>

          {/* Compressing Horizontal Barometric Line -> Central Tungsten Pinpoint */}
          <div
            style={{
              height: 22,
              marginTop: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              width: "100%",
            }}
          >
            {baroWidth > 0.5 && (
              <div
                style={{
                  width: `${baroWidth.toFixed(1)}px`,
                  height: 1.5 + baroCompressP * 1.5,
                  backgroundColor:
                    baroCompressP > 0.6 ? KIN39_PALETTE.tungsten : KIN39_PALETTE.nimbusMist,
                  boxShadow:
                    baroCompressP > 0.4
                      ? "0 0 14px rgba(220, 232, 242, 0.75)"
                      : "none",
                }}
              />
            )}

            {/* Settled Post-Impact Fine Barometric Horizon Divider */}
            {hasThundered && (
              <div
                style={{
                  width: `${(clamp01((frame - 32) / 24) * 240).toFixed(1)}px`,
                  height: 1,
                  backgroundColor: KIN39_PALETTE.barometricSteel,
                }}
              />
            )}

            {pinpointGlow > 0.02 && (
              <div
                style={{
                  position: "absolute",
                  width: 8 + pinpointGlow * 10,
                  height: 8 + pinpointGlow * 10,
                  borderRadius: "50%",
                  backgroundColor: KIN39_PALETTE.tungsten,
                  boxShadow: "0 0 22px rgba(220, 232, 242, 0.9)",
                  opacity: pinpointGlow,
                }}
              />
            )}
          </div>
        </div>

        {/* ── Center 6.2× Monumental Thunderclap: 126px 2-Line CLASH ── */}
        <div
          style={{
            height: 256,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            opacity: thunderOpacity,
            transform: `scale(${thunderScale.toFixed(4)})`,
            transformOrigin: "center center",
          }}
        >
          {fittedThunder.lines.map((line, lIdx) => (
            <div
              key={`thunder-line-${lIdx}`}
              style={{
                fontFamily: FOUNDRY_FONTS.CLASH,
                fontSize: fittedThunder.fontSize,
                lineHeight: 0.96,
                letterSpacing: "-0.025em",
                color: KIN39_PALETTE.tungsten,
                fontVariationSettings: `"wght" ${clashWght.toFixed(1)}`,
                textShadow: "0 8px 34px rgba(7, 10, 15, 0.72)",
                whiteSpace: "nowrap",
              }}
            >
              {line}
            </div>
          ))}
        </div>

        {/* ── Bottom Creation Inquiry & Scripture Citation ── */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
            opacity: subClauseP,
            transform: `translateY(${(1 - subClauseP) * 16}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SATOSHI,
              fontVariationSettings: `"wght" 460`,
              fontSize: 27,
              lineHeight: 1.3,
              letterSpacing: "0.01em",
              color: KIN39_PALETTE.ozoneIce,
            }}
          >
            “when I laid the foundation of the earth?”
          </div>

          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.20em",
              paddingLeft: "0.20em",
              color: KIN39_PALETTE.nimbusMist,
            }}
          >
            JOB 38:1, 4 ESV · THEOPHANY IN THE WHIRLWIND
          </div>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #40 · KIN-40-Monospace-Catechism-Dialogue
// Heidelberg Catechism Q&A 1 / Romans 14:8 · Minimalist Liturgical Typesetting:
// Warm Cotton Linen (#F5EFE4) bookcraft folio with fine walnut & linen margin
// rules and a Renaissance terracotta rubric colophon emblem in the outer wings.
// Inside SafeBox (alignItems: "stretch", textAlign: "left", padding: "36px 40px"),
// a 3-column liturgical layout (115px GEIST_MONO rubric gutter + main GAMBETTA
// column + 143px GEIST_MONO proof-text margin rail) pairs Q.01 — in GAMBETTA
// true italic (34px, #4A3B32) with A.01 — connected by a vertical #6E5A4F walnut
// rule and illuminated via LuminanceWave (delay: 30, baseOpacity: 0.28,
// baseColor: "#6E5A4F", highlightColor: "#1C1613", accentWord: "belong",
// accentColor: "#B84A39").
// ═══════════════════════════════════════════════════════════════════════════════

const KIN40_PALETTE = {
  cottonLinen: "#F5EFE4",
  linenEdge: "#EAE1D1",
  linenRule: "#D5C9B6",
  roastedEspresso: "#1C1613",
  questionUmber: "#4A3B32",
  terracottaRubric: "#B84A39",
  walnutMarginalia: "#6E5A4F",
} as const;

const LiturgicalLinenWings: React.FC<{
  frame: number;
  t: number;
}> = ({ frame, t }) => {
  const ruleP = easeOutCubic(clamp01(frame / 28));
  const breathe = Math.sin(TAU * t) * 0.06;

  return (
    <svg
      width={WALL_W}
      height={WALL_H}
      viewBox={`0 0 ${WALL_W} ${WALL_H}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {/* ── LEFT WING (x ∈ [56, 404]): Fine Linen Margin Rules & Liturgical Colophon Cross ── */}
      <g opacity={ruleP}>
        <line
          x1={74}
          y1={70}
          x2={74}
          y2={70 + 560 * ruleP}
          stroke={KIN40_PALETTE.linenRule}
          strokeWidth={1.4}
        />
        <line
          x1={82}
          y1={70}
          x2={82}
          y2={70 + 560 * ruleP}
          stroke={KIN40_PALETTE.walnutMarginalia}
          strokeWidth={0.9}
          opacity={0.42}
        />
        <line
          x1={398}
          y1={70}
          x2={398}
          y2={70 + 560 * ruleP}
          stroke={KIN40_PALETTE.linenRule}
          strokeWidth={1.2}
        />

        {/* Horizontal Folio Margin Proportions */}
        <line x1={74} y1={134} x2={398} y2={134} stroke={KIN40_PALETTE.linenRule} strokeWidth={1.1} />
        <line x1={74} y1={566} x2={398} y2={566} stroke={KIN40_PALETTE.linenRule} strokeWidth={1.1} />

        {/* Heidelberg 1563 Liturgical Printer's Colophon Emblem centered at (240, 350) */}
        <g transform="translate(240, 350)" opacity={0.82 + breathe}>
          <circle
            cx={0}
            cy={0}
            r={58}
            fill="none"
            stroke={KIN40_PALETTE.linenRule}
            strokeWidth={1.3}
          />
          <circle
            cx={0}
            cy={0}
            r={46}
            fill="none"
            stroke={KIN40_PALETTE.walnutMarginalia}
            strokeWidth={1}
            opacity={0.45}
          />
          {/* Crisp Terracotta Rubric Cross Pattee / Anchor Device */}
          <line
            x1={0}
            y1={-28}
            x2={0}
            y2={28}
            stroke={KIN40_PALETTE.terracottaRubric}
            strokeWidth={2.2}
          />
          <line
            x1={-28}
            y1={0}
            x2={28}
            y2={0}
            stroke={KIN40_PALETTE.terracottaRubric}
            strokeWidth={2.2}
          />
          {/* Cross serif terminals */}
          <line x1={-6} y1={-28} x2={6} y2={-28} stroke={KIN40_PALETTE.terracottaRubric} strokeWidth={2} />
          <line x1={-6} y1={28} x2={6} y2={28} stroke={KIN40_PALETTE.terracottaRubric} strokeWidth={2} />
          <line x1={-28} y1={-6} x2={-28} y2={6} stroke={KIN40_PALETTE.terracottaRubric} strokeWidth={2} />
          <line x1={28} y1={-6} x2={28} y2={6} stroke={KIN40_PALETTE.terracottaRubric} strokeWidth={2} />
          <circle cx={0} cy={0} r={4.5} fill={KIN40_PALETTE.cottonLinen} stroke={KIN40_PALETTE.terracottaRubric} strokeWidth={1.8} />
        </g>
      </g>

      {/* ── RIGHT WING (x ∈ [1496, 1844]): Matching Linen Margin Rules & Folio Quire Marks ── */}
      <g opacity={ruleP}>
        <line
          x1={1502}
          y1={70}
          x2={1502}
          y2={70 + 560 * ruleP}
          stroke={KIN40_PALETTE.linenRule}
          strokeWidth={1.2}
        />
        <line
          x1={1818}
          y1={70}
          x2={1818}
          y2={70 + 560 * ruleP}
          stroke={KIN40_PALETTE.walnutMarginalia}
          strokeWidth={0.9}
          opacity={0.42}
        />
        <line
          x1={1826}
          y1={70}
          x2={1826}
          y2={70 + 560 * ruleP}
          stroke={KIN40_PALETTE.linenRule}
          strokeWidth={1.4}
        />

        <line x1={1502} y1={134} x2={1826} y2={134} stroke={KIN40_PALETTE.linenRule} strokeWidth={1.1} />
        <line x1={1502} y1={566} x2={1826} y2={566} stroke={KIN40_PALETTE.linenRule} strokeWidth={1.1} />

        {/* Three Quiet Proof-Text Alignment Diamonds in Right Folio Margin */}
        {[292, 356, 420].map((dy, idx) => {
          const dp = easeOutCubic(clamp01((frame - (40 + idx * 14)) / 20));
          return (
            <g key={`proof-mark-${idx}`} opacity={dp}>
              <line
                x1={1524}
                y1={dy}
                x2={1794}
                y2={dy}
                stroke={KIN40_PALETTE.linenRule}
                strokeWidth={1.1}
              />
              <polygon
                points={`1660,${dy - 6} 1666,${dy} 1660,${dy + 6} 1654,${dy}`}
                fill={idx === 0 ? KIN40_PALETTE.terracottaRubric : KIN40_PALETTE.walnutMarginalia}
                opacity={idx === 0 ? 0.85 : 0.55}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
};

const CATECHISM_PROOF_TEXTS = [
  { ref: "ROM 14:8", delay: 40, isPrimary: true },
  { ref: "1 COR 6:19", delay: 56, isPrimary: false },
  { ref: "1 PET 1:18", delay: 72, isPrimary: false },
] as const;

export const Kin40MonospaceCatechismDialogue: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();

  const headerP = easeOutCubic(clamp01(frame / 20));
  const qRubricP = easeOutExpo(clamp01((frame - 2) / 18));

  // Vertical walnut rule connects Q.01 down to A.01 over 0.9–1.3s (frames 27..39)
  const walnutConnectorP = easeInOutCubic(clamp01((frame - 26) / 14));
  const aRubricP = easeOutCubic(clamp01((frame - 28) / 14));
  const answerBlockAppearP = easeOutCubic(clamp01((frame - 26) / 14));

  // Liturgical terracotta cursor bar glides from Q.01 down to A.01 during frames 26..39
  const cursorDropP = easeInOutCubic(clamp01((frame - 26) / 14));
  const cursorPulse = 0.72 + 0.28 * Math.sin(TAU * t * 2);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: KIN40_PALETTE.cottonLinen,
        backgroundImage: `radial-gradient(ellipse 85% 90% at 50% 50%, ${KIN40_PALETTE.cottonLinen} 58%, ${KIN40_PALETTE.linenEdge} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Outer Wing Fine Linen Margin Rules & Liturgical Colophon Emblem */}
      <LiturgicalLinenWings frame={frame} t={t} />

      <SafeBox
        showGuides={showGuides}
        style={{
          alignItems: "stretch",
          justifyContent: "space-between",
          textAlign: "left",
          padding: "36px 40px",
        }}
      >
        {/* ── Liturgical Running Header & Lord's Day I Colophon ── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: 12,
            borderBottom: `1px solid ${KIN40_PALETTE.linenRule}`,
            opacity: headerP,
          }}
        >
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 13.5,
              fontWeight: 600,
              letterSpacing: "0.15em",
              color: KIN40_PALETTE.terracottaRubric,
            }}
          >
            HEIDELBERG CATECHISM · A.D. 1563
          </span>

          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 13.5,
              fontWeight: 500,
              letterSpacing: "0.14em",
              color: KIN40_PALETTE.walnutMarginalia,
            }}
          >
            LORD’S DAY I · DIALOGUE
          </span>
        </div>

        {/* ── 3-Column Liturgical Catechism Grid (115px Gutter | Main Gambetta | 143px Proof Rail) ── */}
        <div
          style={{
            flex: 1,
            display: "grid",
            gridTemplateColumns: "115px minmax(0, 1fr) 143px",
            paddingTop: 22,
            paddingBottom: 12,
            position: "relative",
          }}
        >
          {/* ── COLUMN 1: 115px Hanging GEIST_MONO Rubric Gutter + Connecting Walnut Rule ── */}
          <div
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Q.01 — Rubric */}
            <div
              style={{
                height: 92,
                display: "flex",
                alignItems: "flex-start",
                paddingTop: 6,
                paddingLeft: 14,
                opacity: qRubricP,
              }}
            >
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 21,
                  fontWeight: 600,
                  letterSpacing: "0.03em",
                  color: KIN40_PALETTE.terracottaRubric,
                }}
              >
                Q.01 —
              </span>
            </div>

            {/* Vertical #6E5A4F Walnut Rule connecting Q.01 down to A.01 (0.9–1.3s) */}
            <div
              style={{
                position: "absolute",
                left: 1,
                top: 38,
                width: 1.5,
                height: `${(88 * walnutConnectorP).toFixed(1)}px`,
                backgroundColor: KIN40_PALETTE.walnutMarginalia,
                opacity: 0.55,
              }}
            />

            {/* Crisp Terracotta Liturgical Cursor Bar gliding from Q.01 to A.01 */}
            <div
              style={{
                position: "absolute",
                left: 0,
                top: `${(7 + cursorDropP * 134).toFixed(1)}px`,
                width: 3.5,
                height: 24,
                backgroundColor: KIN40_PALETTE.terracottaRubric,
                opacity: qRubricP * cursorPulse,
              }}
            />

            {/* A.01 — Rubric */}
            <div
              style={{
                marginTop: 42,
                paddingTop: 6,
                paddingLeft: 14,
                opacity: aRubricP,
                transform: `translateY(${(1 - aRubricP) * 8}px)`,
              }}
            >
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 21,
                  fontWeight: 600,
                  letterSpacing: "0.03em",
                  color: KIN40_PALETTE.terracottaRubric,
                }}
              >
                A.01 —
              </span>
            </div>
          </div>

          {/* ── COLUMN 2: Main GAMBETTA Column (True Italic Question + Upright LuminanceWave Answer) ── */}
          <div
            style={{
              paddingRight: 26,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Top Question Block (0–1.0s): GAMBETTA True Italic 34px */}
            <div style={{ minHeight: 92 }}>
              <BaselineGlide delay={4} duration={24}>
                <div
                  style={{
                    fontFamily: FOUNDRY_FONTS.GAMBETTA,
                    fontStyle: "italic",
                    fontVariationSettings: `"wght" 460`,
                    fontSize: 34,
                    lineHeight: 1.3,
                    color: KIN40_PALETTE.questionUmber,
                  }}
                >
                  “What is your only comfort in life and in death?”
                </div>
              </BaselineGlide>
            </div>

            {/* Bottom Answer Confession Block: GAMBETTA Upright 38px/1.34 via LuminanceWave */}
            <div
              style={{
                marginTop: 42,
                opacity: answerBlockAppearP,
              }}
            >
              <LuminanceWave
                text="That I am not my own, but belong — body and soul, both in life and in death — to my faithful Savior Jesus Christ."
                delay={30}
                framesPerWord={2.5}
                baseOpacity={0.28}
                baseColor={KIN40_PALETTE.walnutMarginalia}
                highlightColor={KIN40_PALETTE.roastedEspresso}
                accentWord="belong"
                accentColor={KIN40_PALETTE.terracottaRubric}
                style={{
                  fontFamily: FOUNDRY_FONTS.GAMBETTA,
                  fontStyle: "normal",
                  fontVariationSettings: `"wght" 510`,
                  fontSize: 38,
                  lineHeight: 1.34,
                  letterSpacing: "-0.008em",
                }}
              />
            </div>
          </div>

          {/* ── COLUMN 3: Right Proof-Text Margin Rail (GEIST_MONO 20px, #6E5A4F) ── */}
          <div
            style={{
              borderLeft: `1px solid ${KIN40_PALETTE.linenRule}`,
              paddingLeft: 15,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Top Rail Header */}
            <div
              style={{
                height: 92,
                paddingTop: 8,
                opacity: headerP,
              }}
            >
              <div
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.14em",
                  color: KIN40_PALETTE.terracottaRubric,
                }}
              >
                PROOFS
              </div>
            </div>

            {/* Staggered Biblical Proof-Texts aligned with Answer Confession */}
            <div
              style={{
                marginTop: 46,
                display: "flex",
                flexDirection: "column",
                gap: 20,
              }}
            >
              {CATECHISM_PROOF_TEXTS.map((item) => {
                const p = interpolate(frame, [item.delay, item.delay + 18], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: QUINT_OUT,
                });
                return (
                  <div
                    key={item.ref}
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 20,
                      fontWeight: item.isPrimary ? 600 : 500,
                      letterSpacing: "-0.015em",
                      color: item.isPrimary
                        ? KIN40_PALETTE.terracottaRubric
                        : KIN40_PALETTE.walnutMarginalia,
                      whiteSpace: "nowrap",
                      opacity: 0.25 * answerBlockAppearP + 0.75 * p,
                      transform: `translateX(${(1 - p) * 8}px)`,
                    }}
                  >
                    {item.ref}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Quiet Bottom Liturgical Colophon Rule ── */}
        <div
          style={{
            borderTop: `1px solid ${KIN40_PALETTE.linenRule}`,
            paddingTop: 11,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: headerP,
          }}
        >
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 13,
              letterSpacing: "0.13em",
              color: KIN40_PALETTE.walnutMarginalia,
            }}
          >
            “SO THEN, WHETHER WE LIVE OR WHETHER WE DIE, WE ARE THE LORD’S.”
          </span>

          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: KIN40_PALETTE.terracottaRubric,
              flexShrink: 0,
              marginLeft: 16,
            }}
          >
            ROMANS 14:8 ESV
          </span>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 08B (Designs #38–#40) Anthology Registry Specs ───────────

export const KINETIC_B_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "KIN-38-Mystery-Unveiled-Redaction",
    world: "W08",
    number: 38,
    title: "Archival Redacted-to-Revealed Dry-Brush Codex & Saffron Overprint",
    component: Kin38MysteryUnveiledRedaction,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "KIN-39-Whisper-To-Thunder-Crescendo",
    world: "W08",
    number: 39,
    title: "6.2x Typographic Scale Crescendo & Polar Isobar Shockwave",
    component: Kin39WhisperToThunderCrescendo,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "KIN-40-Monospace-Catechism-Dialogue",
    world: "W08",
    number: 40,
    title: "Minimalist Liturgical Catechism Q&A Typesetting & Luminance Wave",
    component: Kin40MonospaceCatechismDialogue,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
