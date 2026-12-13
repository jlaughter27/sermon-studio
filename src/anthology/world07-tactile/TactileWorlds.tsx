import React from "react";
import { AbsoluteFill, Easing } from "remotion";
import { noise2D } from "@remotion/noise";
import { evolvePath, getLength, getPointAtLength } from "@remotion/paths";
import rough from "roughjs";
import { KineticBlur } from "../../core/GpuEffects";
import { CalligraphyWrite } from "../../core/Materials";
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
import { BaselineGlide, KerningSettle } from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #32 · TAC-32-CutPaper-NoahsArk-Shadowbox
// Genesis 8:11 ("A Freshly Plucked Olive Leaf")
// Strictly quantized to 12fps stop-motion (Math.floor(frame / 2.5) * 2.5):
// 7-plane feDropShadow (React.useId()-isolated) tactile cut-paper shadowbox
// diorama. Muted cotton-paper rainbow arcs fan open like a hinged accordion in
// the upper backdrop wings (0–1.6s), keeping center <SafeBox> dark #17273B
// Prussian paper (> 12:1 contrast). Left wing (x ∈ [45, 395]): layered cypress
// cut-paper Noah's Ark (#6E462A hull + #8C5C38 cabin + warm paper lantern)
// rocking between 4 interlocking scalloped cut-paper wave strips (#254A5C +
// #DCE5E6 raw cotton deckle lips). Right wing (x ∈ [1505, 1840]): geometric
// creased #FAF7EF origami paper dove carrying a #7EA581 olive leaf glides in
// (0.6–2.4s) on a 2-pose 12fps paper-wing flap cycle.
// ═══════════════════════════════════════════════════════════════════════════════

const TAC32_PALETTE = {
  prussian: "#17273B",
  prussianDeep: "#101C2B",
  prussianCloud: "#1E324B",
  prussianCard: "#1D3149",
  waveBack: "#1E3C4C",
  waveMidBack: "#224354",
  waveSlate: "#254A5C",
  waveFront: "#2B5468",
  seafoamDeckle: "#DCE5E6",
  cypressHull: "#6E462A",
  cypressDark: "#55341E",
  cypressCabin: "#8C5C38",
  rainbowCoral: "#D66A51",
  rainbowOchre: "#E4A65A",
  rainbowOlive: "#7EA581",
  rainbowBlue: "#6B92A7",
  origamiDove: "#FAF7EF",
  origamiFold: "#E9E3D3",
  origamiShadow: "#D8D0BE",
} as const;

const RAINBOW_BANDS = [
  { rOuter: 356, rInner: 318, color: TAC32_PALETTE.rainbowCoral, delay: 0.0 },
  { rOuter: 318, rInner: 280, color: TAC32_PALETTE.rainbowOchre, delay: 0.1 },
  { rOuter: 280, rInner: 242, color: TAC32_PALETTE.rainbowOlive, delay: 0.2 },
  { rOuter: 242, rInner: 204, color: TAC32_PALETTE.rainbowBlue, delay: 0.3 },
] as const;

function buildAnnularSectorPath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number
): string {
  const sRad = (startDeg * Math.PI) / 180;
  const eRad = (endDeg * Math.PI) / 180;
  const x1o = cx + Math.cos(sRad) * rOuter;
  const y1o = cy + Math.sin(sRad) * rOuter;
  const x2o = cx + Math.cos(eRad) * rOuter;
  const y2o = cy + Math.sin(eRad) * rOuter;
  const x2i = cx + Math.cos(eRad) * rInner;
  const y2i = cy + Math.sin(eRad) * rInner;
  const x1i = cx + Math.cos(sRad) * rInner;
  const y1i = cy + Math.sin(sRad) * rInner;
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  const sweepOuter = endDeg >= startDeg ? 1 : 0;
  const sweepInner = sweepOuter === 1 ? 0 : 1;

  return [
    `M ${x1o.toFixed(1)} ${y1o.toFixed(1)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} ${sweepOuter} ${x2o.toFixed(1)} ${y2o.toFixed(1)}`,
    `L ${x2i.toFixed(1)} ${y2i.toFixed(1)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} ${sweepInner} ${x1i.toFixed(1)} ${y1i.toFixed(1)}`,
    "Z",
  ].join(" ");
}

/**
 * Generates an interlocking scalloped cut-paper wave strip that rises richly in
 * the left/right outer wings (x < 415 and x > 1485) while staying cleanly below
 * SafeBox (y >= 638) across x ∈ [437, 1463] so SafeBox contrast stays > 12:1.
 */
function buildScallopedWaveStrip(
  wingBaseY: number,
  centerBaseY: number,
  scallopW: number,
  scallopDepth: number,
  phaseShiftX: number
): { bodyD: string; deckleD: string } {
  const X_START = -120 + phaseShiftX;
  const X_END = WALL_W + 120 + phaseShiftX;
  const count = Math.ceil((X_END - X_START) / scallopW);

  const evalBaselineY = (x: number): number => {
    // Smooth basin curve: rises in outer wings, stays low (centerBaseY >= 640) across center SafeBox
    const leftWingFactor = 1 - clamp01((x - 320) / 140);
    const rightWingFactor = clamp01((x - 1440) / 140);
    const wingLift = Math.max(
      leftWingFactor * leftWingFactor * (3 - 2 * leftWingFactor),
      rightWingFactor * rightWingFactor * (3 - 2 * rightWingFactor)
    );
    return centerBaseY - (centerBaseY - wingBaseY) * wingLift;
  };

  const crestCmds: string[] = [];
  const deckleLowerCmds: Array<[number, number]> = [];

  for (let i = 0; i <= count; i++) {
    const x0 = X_START + i * scallopW;
    const y0 = evalBaselineY(x0);
    if (i === 0) {
      crestCmds.push(`M ${x0.toFixed(1)} ${y0.toFixed(1)}`);
    }
    if (i < count) {
      const x1 = x0 + scallopW;
      const y1 = evalBaselineY(x1);
      const xm = (x0 + x1) / 2;
      const ym = (y0 + y1) / 2 + scallopDepth;
      crestCmds.push(`Q ${xm.toFixed(1)} ${ym.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`);
      deckleLowerCmds.push([xm, (y0 + y1) / 2 + scallopDepth * 0.62 + 5.5]);
    }
    deckleLowerCmds.push([x0, y0 + 5.5]);
  }

  const crestStr = crestCmds.join(" ");
  const bodyD = `${crestStr} L ${(X_START + count * scallopW).toFixed(1)} ${WALL_H + 50} L ${X_START.toFixed(1)} ${WALL_H + 50} Z`;

  // Thin raw cotton deckle lip ribbon along the scalloped upper edge
  const revLower = [...deckleLowerCmds]
    .reverse()
    .map(([lx, ly]) => `L ${lx.toFixed(1)} ${ly.toFixed(1)}`)
    .join(" ");
  const deckleD = `${crestStr} ${revLower} Z`;

  return { bodyD, deckleD };
}

export const Tac32CutPaperNoahsArkShadowbox: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, fps, durationInFrames } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Strict 12fps stop-motion quantization!
  const qFrame = Math.floor(frame / 2.5) * 2.5;
  const qT = qFrame / durationInFrames;
  const qSec = qFrame / fps;

  const waveStrips = React.useMemo(
    () => [
      buildScallopedWaveStrip(486, 640, 88, 18, -18),
      buildScallopedWaveStrip(524, 650, 94, 21, 24),
      buildScallopedWaveStrip(564, 661, 102, 23, -30),
      buildScallopedWaveStrip(606, 673, 110, 24, 14),
    ],
    []
  );

  // Counter-phase 12fps wave rocking offsets
  const waveX0 = Math.sin(TAU * 2 * qT) * 14;
  const waveY0 = Math.cos(TAU * 2 * qT) * 3.5;
  const waveX1 = -Math.sin(TAU * 2 * qT + 0.9) * 18;
  const waveY1 = Math.sin(TAU * 2 * qT + 0.9) * 4.5;
  const waveX2 = Math.sin(TAU * 2 * qT + 1.8) * 22;
  const waveY2 = -Math.cos(TAU * 2 * qT + 1.8) * 5.0;
  const waveX3 = -Math.sin(TAU * 2 * qT + 2.7) * 25;
  const waveY3 = Math.cos(TAU * 2 * qT + 2.7) * 4.5;

  // Left-wing Noah's Ark 12fps pitch & heave (x ∈ [45, 395])
  const arkEnterP = easeOutCubic(clamp01(qSec / 1.1));
  const arkPitch = Math.sin(TAU * 2 * qT + 0.4) * 3.4;
  const arkBobY = Math.cos(TAU * 2 * qT + 0.4) * 6.5 + (1 - arkEnterP) * 44;

  // Right-wing Origami Paper Dove 12fps glide (0.6–2.4s) & 2-pose wing flap (x ∈ [1505, 1840])
  const doveGlideP = easeOutCubic(clamp01((qSec - 0.6) / 1.8));
  const doveVisible = qSec >= 0.55;
  const doveOpacity = clamp01((qSec - 0.55) / 0.25);
  // Trajectory strictly inside right wing once visible: glides from x = 1815 -> x = 1662
  const doveX =
    1815 - 153 * doveGlideP + Math.sin(TAU * 2 * qT) * 6 * doveGlideP;
  const doveY =
    204 + 68 * doveGlideP + Math.cos(TAU * 3 * qT) * 8;
  const doveTilt = -7 + doveGlideP * 5 + Math.sin(TAU * 2 * qT) * 2.4;
  const wingUpPose = Math.floor(qFrame / 5) % 2 === 0;

  // Quantized SafeBox card reveals
  const pillP = easeOutCubic(clamp01(qSec / 0.65));
  const titleP = easeOutCubic(clamp01((qSec - 0.18) / 0.85));
  const verseP = easeOutCubic(clamp01((qSec - 0.45) / 0.95));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: TAC32_PALETTE.prussian,
        overflow: "hidden",
      }}
    >
      {/* 7-Plane Cut-Paper Diorama SVG */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          {/* 7 Isolated Tactile Cut-Paper feDropShadow Filters */}
          <filter id={`${uid}-plane1-shadow`} x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx={0} dy={4} stdDeviation={5} floodColor="#08101A" floodOpacity={0.48} />
          </filter>
          <filter id={`${uid}-plane2-shadow`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx={2} dy={6} stdDeviation={7} floodColor="#09111C" floodOpacity={0.52} />
          </filter>
          <filter id={`${uid}-plane3-shadow`} x="-10%" y="-20%" width="120%" height="140%">
            <feDropShadow dx={0} dy={-5} stdDeviation={6} floodColor="#09121D" floodOpacity={0.46} />
          </filter>
          <filter id={`${uid}-plane4-shadow`} x="-10%" y="-20%" width="120%" height="140%">
            <feDropShadow dx={0} dy={-6} stdDeviation={8} floodColor="#08101A" floodOpacity={0.54} />
          </filter>
          <filter id={`${uid}-plane5-shadow`} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx={6} dy={10} stdDeviation={10} floodColor="#070E17" floodOpacity={0.62} />
          </filter>
          <filter id={`${uid}-plane6-shadow`} x="-10%" y="-20%" width="120%" height="140%">
            <feDropShadow dx={0} dy={-7} stdDeviation={9} floodColor="#060D15" floodOpacity={0.58} />
          </filter>
          <filter id={`${uid}-plane7-shadow`} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx={-8} dy={12} stdDeviation={11} floodColor="#060C14" floodOpacity={0.6} />
          </filter>

          {/* Wing Clip Regions so Rainbow Accordion never intrudes into center SafeBox */}
          <clipPath id={`${uid}-left-wing-clip`}>
            <rect x={0} y={0} width={416} height={WALL_H} />
          </clipPath>
          <clipPath id={`${uid}-right-wing-clip`}>
            <rect x={1484} y={0} width={416} height={WALL_H} />
          </clipPath>

          {/* Warm Paper Lantern Radial Glow */}
          <radialGradient id={`${uid}-lantern-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FAF7EF" stopOpacity={0.95} />
            <stop offset="42%" stopColor={TAC32_PALETTE.rainbowOchre} stopOpacity={0.55} />
            <stop offset="100%" stopColor={TAC32_PALETTE.rainbowOchre} stopOpacity={0} />
          </radialGradient>
        </defs>

        {/* ── PLANE 1: Storm Prussian Paper Backdrop & Wing Storm-Cloud Cutouts ── */}
        <g filter={`url(#${uid}-plane1-shadow)`}>
          <rect x={0} y={0} width={WALL_W} height={WALL_H} fill={TAC32_PALETTE.prussian} />
          {/* Left Upper Cut-Paper Cloud Bank (x < 400) */}
          <path
            d="M -20 0 L 385 0 C 378 46 334 74 292 66 C 266 96 208 104 172 82 C 128 112 56 106 -20 78 Z"
            fill={TAC32_PALETTE.prussianCloud}
          />
          {/* Right Upper Cut-Paper Cloud Bank (x > 1500) */}
          <path
            d="M 1920 0 L 1515 0 C 1522 46 1566 74 1608 66 C 1634 96 1692 104 1728 82 C 1772 112 1844 106 1920 78 Z"
            fill={TAC32_PALETTE.prussianCloud}
          />
        </g>

        {/* ── PLANE 2: Hinged Cotton-Paper Accordion Rainbow Arcs in Upper Backdrop Wings (0–1.6s) ── */}
        <g clipPath={`url(#${uid}-left-wing-clip)`} filter={`url(#${uid}-plane2-shadow)`}>
          {RAINBOW_BANDS.map((band, idx) => {
            const fanP = easeOutCubic(clamp01((qSec - band.delay) / 1.3));
            if (fanP <= 0.01) return null;
            const startDeg = -90;
            const endDeg = -90 + fanP * 84; // Fans open across left wing [cx=36, cy=442]
            const arcD = buildAnnularSectorPath(36, 442, band.rOuter, band.rInner, startDeg, endDeg);
            return (
              <g key={idx}>
                <path d={arcD} fill={band.color} stroke={TAC32_PALETTE.origamiDove} strokeWidth={0.8} strokeOpacity={0.28} />
                {/* Accordion radial paper fold creases */}
                {Array.from({ length: 6 }, (_, fold) => {
                  const fDeg = startDeg + ((endDeg - startDeg) * (fold + 1)) / 7;
                  const fRad = (fDeg * Math.PI) / 180;
                  return (
                    <line
                      key={fold}
                      x1={36 + Math.cos(fRad) * band.rInner}
                      y1={442 + Math.sin(fRad) * band.rInner}
                      x2={36 + Math.cos(fRad) * band.rOuter}
                      y2={442 + Math.sin(fRad) * band.rOuter}
                      stroke={TAC32_PALETTE.prussianDeep}
                      strokeWidth={1}
                      opacity={0.2}
                    />
                  );
                })}
              </g>
            );
          })}
        </g>

        <g clipPath={`url(#${uid}-right-wing-clip)`} filter={`url(#${uid}-plane2-shadow)`}>
          {RAINBOW_BANDS.map((band, idx) => {
            const fanP = easeOutCubic(clamp01((qSec - band.delay) / 1.3));
            if (fanP <= 0.01) return null;
            const startDeg = -90;
            const endDeg = -90 - fanP * 84; // Mirrored accordion fan in right wing [cx=1864, cy=442]
            const arcD = buildAnnularSectorPath(1864, 442, band.rOuter, band.rInner, endDeg, startDeg);
            return (
              <g key={idx}>
                <path d={arcD} fill={band.color} stroke={TAC32_PALETTE.origamiDove} strokeWidth={0.8} strokeOpacity={0.28} />
                {Array.from({ length: 6 }, (_, fold) => {
                  const fDeg = endDeg + ((startDeg - endDeg) * (fold + 1)) / 7;
                  const fRad = (fDeg * Math.PI) / 180;
                  return (
                    <line
                      key={fold}
                      x1={1864 + Math.cos(fRad) * band.rInner}
                      y1={442 + Math.sin(fRad) * band.rInner}
                      x2={1864 + Math.cos(fRad) * band.rOuter}
                      y2={442 + Math.sin(fRad) * band.rOuter}
                      stroke={TAC32_PALETTE.prussianDeep}
                      strokeWidth={1}
                      opacity={0.2}
                    />
                  );
                })}
              </g>
            );
          })}
        </g>

        {/* Prussian Cut-Paper Proscenium Archway Mat Framing the Center SafeBox */}
        <path
          d="M 404 0 L 424 0 L 424 700 L 404 700 Z M 1476 0 L 1496 0 L 1496 700 L 1476 700 Z"
          fill={TAC32_PALETTE.prussian}
          opacity={0.55}
        />

        {/* ── PLANE 3: Scalloped Cut-Paper Wave Strip #1 (Rear Horizon) ── */}
        <g
          transform={`translate(${waveX0.toFixed(1)} ${waveY0.toFixed(1)})`}
          filter={`url(#${uid}-plane3-shadow)`}
        >
          <path d={waveStrips[0].bodyD} fill={TAC32_PALETTE.waveBack} />
          <path d={waveStrips[0].deckleD} fill={TAC32_PALETTE.seafoamDeckle} opacity={0.78} />
        </g>

        {/* ── PLANE 4: Scalloped Cut-Paper Wave Strip #2 (Mid-Back) ── */}
        <g
          transform={`translate(${waveX1.toFixed(1)} ${waveY1.toFixed(1)})`}
          filter={`url(#${uid}-plane4-shadow)`}
        >
          <path d={waveStrips[1].bodyD} fill={TAC32_PALETTE.waveMidBack} />
          <path d={waveStrips[1].deckleD} fill={TAC32_PALETTE.seafoamDeckle} opacity={0.86} />
        </g>

        {/* ── PLANE 5: Left-Wing Layered Cypress Cut-Paper Noah's Ark (x ∈ [52, 388]) ── */}
        <g
          transform={`translate(220 ${(486 + arkBobY).toFixed(1)}) rotate(${arkPitch.toFixed(2)})`}
          filter={`url(#${uid}-plane5-shadow)`}
          opacity={clamp01(arkEnterP * 1.4)}
        >
          {/* Upper Timber Cabin Deckhouse (#8C5C38) */}
          <rect
            x={-92}
            y={-86}
            width={184}
            height={58}
            rx={3}
            fill={TAC32_PALETTE.cypressCabin}
          />
          {/* Cabin Vertical Cut-Paper Cladding Seams */}
          {[-64, -32, 0, 32, 64].map((sx) => (
            <line
              key={sx}
              x1={sx}
              y1={-84}
              x2={sx}
              y2={-28}
              stroke={TAC32_PALETTE.cypressDark}
              strokeWidth={1.2}
              opacity={0.45}
            />
          ))}
          {/* Pitched Overhanging Cut-Paper Cypress Roof */}
          <polygon
            points="-110,-82 0,-118 110,-82 98,-75 0,-106 -98,-75"
            fill={TAC32_PALETTE.cypressDark}
          />
          <polygon
            points="-104,-82 0,-113 104,-82"
            fill={TAC32_PALETTE.cypressHull}
          />
          {/* Tiny Warm Glowing Paper Lantern Window */}
          <circle cx={18} cy={-56} r={34} fill={`url(#${uid}-lantern-glow)`} />
          <rect
            x={7}
            y={-67}
            width={22}
            height={22}
            rx={3}
            fill={TAC32_PALETTE.rainbowOchre}
            stroke={TAC32_PALETTE.cypressDark}
            strokeWidth={1.6}
          />
          <rect x={10} y={-64} width={16} height={16} rx={1.5} fill={TAC32_PALETTE.origamiDove} />
          <line x1={18} y1={-64} x2={18} y2={-48} stroke={TAC32_PALETTE.cypressHull} strokeWidth={1.4} />
          <line x1={10} y1={-56} x2={26} y2={-56} stroke={TAC32_PALETTE.cypressHull} strokeWidth={1.4} />

          {/* Two Secondary Clerestory Slit Windows */}
          {[-56, -24, 54].map((wx) => (
            <rect
              key={wx}
              x={wx}
              y={-72}
              width={11}
              height={13}
              rx={1.5}
              fill={TAC32_PALETTE.cypressDark}
              opacity={0.75}
            />
          ))}

          {/* Main Layered Cypress Cut-Paper Hull (#6E462A, span [-156..+156] -> wall x [64..376] ∈ [45, 395]) */}
          <path
            d="M -156 -32 L 156 -32 C 146 18 112 52 72 62 L -72 62 C -112 52 -146 18 -156 -32 Z"
            fill={TAC32_PALETTE.cypressHull}
          />
          {/* Overlapping Cut-Paper Plank Lap-Strakes */}
          <path
            d="M -148 -14 L 148 -14"
            stroke={TAC32_PALETTE.cypressDark}
            strokeWidth={2.2}
            opacity={0.62}
          />
          <path
            d="M -136 8 L 136 8"
            stroke={TAC32_PALETTE.cypressDark}
            strokeWidth={2.2}
            opacity={0.62}
          />
          <path
            d="M -116 30 L 116 30"
            stroke={TAC32_PALETTE.cypressDark}
            strokeWidth={2.2}
            opacity={0.62}
          />
          {/* Gunwale Raw Cotton Paper Trim */}
          <rect
            x={-158}
            y={-35}
            width={316}
            height={5}
            rx={2}
            fill={TAC32_PALETTE.cypressCabin}
          />
          <line
            x1={-156}
            y1={-35}
            x2={156}
            y2={-35}
            stroke={TAC32_PALETTE.seafoamDeckle}
            strokeWidth={1.1}
            opacity={0.55}
          />
        </g>

        {/* ── PLANE 6: Interlocking Foreground Scalloped Wave Strips #3 & #4 ── */}
        <g
          transform={`translate(${waveX2.toFixed(1)} ${waveY2.toFixed(1)})`}
          filter={`url(#${uid}-plane6-shadow)`}
        >
          <path d={waveStrips[2].bodyD} fill={TAC32_PALETTE.waveSlate} />
          <path d={waveStrips[2].deckleD} fill={TAC32_PALETTE.seafoamDeckle} opacity={0.92} />
        </g>
        <g
          transform={`translate(${waveX3.toFixed(1)} ${waveY3.toFixed(1)})`}
          filter={`url(#${uid}-plane6-shadow)`}
        >
          <path d={waveStrips[3].bodyD} fill={TAC32_PALETTE.waveFront} />
          <path d={waveStrips[3].deckleD} fill={TAC32_PALETTE.seafoamDeckle} opacity={0.96} />
        </g>

        {/* ── PLANE 7: Right-Wing Creased Origami Paper Dove & Fresh Olive Leaf (x ∈ [1505, 1840]) ── */}
        {doveVisible && (
          <g
            transform={`translate(${doveX.toFixed(1)} ${doveY.toFixed(1)}) rotate(${doveTilt.toFixed(2)})`}
            opacity={doveOpacity}
            filter={`url(#${uid}-plane7-shadow)`}
          >
            {/* Pose-A / Pose-B Rear Wing (behind folded body) */}
            {wingUpPose ? (
              <polygon
                points="-8,-8 44,-92 58,-14"
                fill={TAC32_PALETTE.origamiShadow}
              />
            ) : (
              <polygon
                points="-6,-2 48,54 54,2"
                fill={TAC32_PALETTE.origamiShadow}
              />
            )}

            {/* Origami Folded Tail Fan (rightmost extent: +98 -> max x <= 1838) */}
            <polygon
              points="46,-6 102,-28 88,12"
              fill={TAC32_PALETTE.origamiFold}
            />
            <polygon
              points="46,-6 96,-8 78,18"
              fill={TAC32_PALETTE.origamiDove}
            />

            {/* Origami Central Folded Dart Body */}
            <polygon
              points="-58,-10 14,-24 62,-4 10,22"
              fill={TAC32_PALETTE.origamiDove}
            />
            {/* Under-Keel Shadow Fold Facet */}
            <polygon
              points="-58,-10 10,22 62,-4 12,8"
              fill={TAC32_PALETTE.origamiFold}
            />

            {/* Origami Neck & Head Triangle (facing left toward Ark) */}
            <polygon
              points="-58,-10 -86,-44 -34,-28"
              fill={TAC32_PALETTE.origamiDove}
            />
            <polygon
              points="-86,-44 -108,-34 -80,-26"
              fill={TAC32_PALETTE.origamiFold}
            />
            {/* Origami Beak */}
            <polygon
              points="-108,-34 -122,-30 -106,-26"
              fill={TAC32_PALETTE.rainbowOchre}
            />

            {/* Freshly Plucked #7EA581 Olive Branch & Cut-Paper Leaves in Beak (min x >= 1510) */}
            <g transform="translate(-120 -29) rotate(-10)">
              <path
                d="M 4 0 Q -18 8 -38 22"
                fill="none"
                stroke={TAC32_PALETTE.cypressHull}
                strokeWidth={2.1}
                strokeLinecap="round"
              />
              {/* 3 Crisp Cut-Paper Olive Leaves */}
              <path
                d="M -10 6 Q -24 -6 -32 4 Q -20 14 -10 6 Z"
                fill={TAC32_PALETTE.rainbowOlive}
              />
              <path
                d="M -22 13 Q -14 28 -26 32 Q -34 22 -22 13 Z"
                fill="#92B895"
              />
              <path
                d="M -35 20 Q -50 18 -52 29 Q -40 33 -35 20 Z"
                fill={TAC32_PALETTE.rainbowOlive}
              />
            </g>

            {/* 2-Pose 12fps Front Paper Wing */}
            {wingUpPose ? (
              <g>
                <polygon
                  points="-22,-14 22,-104 48,-10"
                  fill={TAC32_PALETTE.origamiDove}
                />
                <polygon
                  points="22,-104 34,-12 48,-10"
                  fill={TAC32_PALETTE.origamiFold}
                />
                <line
                  x1={-22}
                  y1={-14}
                  x2={34}
                  y2={-12}
                  stroke={TAC32_PALETTE.origamiShadow}
                  strokeWidth={1.1}
                  strokeDasharray="3 3"
                />
              </g>
            ) : (
              <g>
                <polygon
                  points="-22,-6 18,76 48,-4"
                  fill={TAC32_PALETTE.origamiDove}
                />
                <polygon
                  points="-22,-6 18,76 -2,32"
                  fill={TAC32_PALETTE.origamiFold}
                />
                <line
                  x1={-22}
                  y1={-6}
                  x2={48}
                  y2={-4}
                  stroke={TAC32_PALETTE.origamiShadow}
                  strokeWidth={1.1}
                  strokeDasharray="3 3"
                />
              </g>
            )}

            {/* Tiny Paper Pin-Hole Eye */}
            <circle cx={-88} cy={-34} r={2.2} fill={TAC32_PALETTE.prussianDeep} />
          </g>
        )}
      </svg>

      {/* ── SAFEBOX TYPOGRAPHY (Dark #17273B Prussian Paper Center, > 12:1 Contrast) ── */}
      <SafeBox showGuides={showGuides}>
        {/* Stitched Cut-Paper Tab Pill */}
        <div
          style={{
            opacity: pillP,
            transform: `translateY(${((1 - pillP) * 18).toFixed(1)}px)`,
            padding: 4,
            borderRadius: 8,
            backgroundColor: TAC32_PALETTE.prussianCard,
            boxShadow: "0 8px 18px rgba(7, 13, 22, 0.52)",
          }}
        >
          <div
            style={{
              padding: "6px 18px",
              borderRadius: 5,
              border: `1.5px dashed rgba(220, 229, 230, 0.52)`,
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "0.16em",
              color: TAC32_PALETTE.seafoamDeckle,
            }}
          >
            GENESIS 8:11 · MERCY AFTER THE FLOOD
          </div>
        </div>

        {/* Fraunces ("SOFT" 100, "WONK" 1, "wght" 560, 58px, #FAF7EF) Headline */}
        <div
          style={{
            marginTop: 22,
            opacity: titleP,
            transform: `translateY(${((1 - titleP) * 24).toFixed(1)}px)`,
            fontFamily: FOUNDRY_FONTS.FRAUNCES,
            fontVariationSettings: '"SOFT" 100, "WONK" 1, "wght" 560',
            fontSize: 58,
            lineHeight: 1.12,
            letterSpacing: "-0.015em",
            color: TAC32_PALETTE.origamiDove,
            textShadow: "0 5px 16px rgba(8, 14, 23, 0.55)",
          }}
        >
          A Freshly Plucked Olive Leaf
        </div>

        {/* Tactile Stitched Paper Olive-Diamond Divider */}
        <div
          style={{
            marginTop: 20,
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: verseP,
          }}
        >
          <div
            style={{
              width: 96,
              borderTop: `1.5px dashed rgba(107, 146, 167, 0.65)`,
            }}
          />
          <div
            style={{
              width: 11,
              height: 11,
              transform: "rotate(45deg)",
              backgroundColor: TAC32_PALETTE.rainbowOlive,
              boxShadow: "0 2px 6px rgba(7, 13, 22, 0.5)",
            }}
          />
          <div
            style={{
              width: 96,
              borderTop: `1.5px dashed rgba(107, 146, 167, 0.65)`,
            }}
          />
        </div>

        {/* Verbatim Genesis 8:11 ESV in Satoshi (wght 500 + true italic, 30px) */}
        <div
          style={{
            maxWidth: 920,
            opacity: verseP,
            transform: `translateY(${((1 - verseP) * 20).toFixed(1)}px)`,
            fontFamily: FOUNDRY_FONTS.SATOSHI,
            fontVariationSettings: '"wght" 500',
            fontSize: 30,
            lineHeight: 1.46,
            color: TAC32_PALETTE.seafoamDeckle,
          }}
        >
          “And the dove came back to him in the evening, and{" "}
          <span
            style={{
              fontStyle: "italic",
              color: TAC32_PALETTE.origamiDove,
            }}
          >
            behold, in her mouth was a freshly plucked olive leaf.
          </span>{" "}
          So Noah knew that the waters had subsided from the earth.”
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #33 · TAC-33-TornVellum-DebtCancelled-Stamp
// Colossians 2:13–14 ("Canceling the Record of Debt")
// Two-state material metamorphosis:
// - Base layer: Pristine #FAF8F3 Redeemed Alabaster Linen across <SafeBox> with
//   GEIST_MONO (COLOSSIANS 2:13–14 · PAID IN FULL), ZODIAK (wght 700 upright
//   #1B1917 + #A81D1D true italic, 56px: "Canceling the Record of Debt"), and
//   verbatim Colossians 2:14 ESV ("This he set aside, nailing it to the cross.").
// - Foreground parting layer (0–2.8s): Left and right torn-deckle stained
//   #D6C6A7 debt-vellum sheets (with #3D3127 iron-gall ruled ledger columns &
//   cursive debt tallies) start closed across center at frame 0, receive the
//   heavy #A81D1D / #D83829 embossed wax seal inscribed in GREEK ΤΕΤΕΛΕΣΤΑΙ
//   slamming down at frame 24–34 (0.8–1.13s), and tear/part outward (frame 30–84)
//   via 160-segment @remotion/noise noise2D cellulose deckle edges into the
//   outer wings (x < 390 and x > 1510, wax seal resting at x = 290, y = 350).
// ═══════════════════════════════════════════════════════════════════════════════

const TAC33_PALETTE = {
  stainedVellum: "#D6C6A7",
  vellumMottle: "#C5B18D",
  vellumHighlight: "#E3D6BC",
  vellumDecklePulp: "#F2ECE0",
  ironGall: "#3D3127",
  waxCrimson: "#A81D1D",
  waxVermilion: "#D83829",
  waxDeep: "#681010",
  alabasterLinen: "#FAF8F3",
  linenWeave: "#ECE7DD",
  charcoalInk: "#1B1917",
} as const;

interface CursiveScrawlRow {
  y: number;
  leftD: string;
  rightD: string;
  talliesLeft: number;
  talliesRight: number;
  delayFrame: number;
}

function buildCursiveLedgerWave(xStart: number, xEnd: number, yBase: number, seedBase: number): string {
  const span = xEnd - xStart;
  const loops = Math.max(6, Math.floor(span / 26));
  const cmds: string[] = [`M ${xStart.toFixed(1)} ${yBase.toFixed(1)}`];
  for (let i = 0; i < loops; i++) {
    const x1 = xStart + ((i + 0.45) / loops) * span;
    const x2 = xStart + ((i + 1) / loops) * span;
    const amp = 4.5 + pr(seedBase + i * 7) * 7.5;
    const dip = 2.0 + pr(seedBase + i * 13 + 3) * 4.5;
    const slant = 4 + pr(seedBase + i * 5) * 4;
    cmds.push(
      `Q ${(x1 + slant).toFixed(1)} ${(yBase - amp).toFixed(1)} ${x2.toFixed(1)} ${(yBase + (i % 3 === 0 ? dip : 0)).toFixed(1)}`
    );
  }
  return cmds.join(" ");
}

export const Tac33TornVellumDebtCancelledStamp: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Wax Seal Slam: frame 24–33 (0.8–1.1s), hits solid at frame 31, visible impact shockwave at frame 36 (1.2s)
  const sealAppear = clamp01((frame - 23) / 3);
  const sealSlamP = easeOutExpo(clamp01((frame - 24) / 8));
  const sealScale = 2.35 - 1.35 * sealSlamP;
  const impactShockP = clamp01((frame - 30) / 16);

  // Vellum Tear & Parting: frame 30–84 (1.0–2.8s)
  // Fast initial cellulose rip so at frame 36 (1.2s) partP ≈ 0.27 (dramatic mid-parting tear chasm!)
  // and by frame 84 (2.8s) -> frame 180 (6.0s) partP = 1.00 (settled in outer wings x < 390 & x > 1510!)
  const rawPart = clamp01((frame - 30) / 54);
  const partP =
    rawPart <= 0
      ? 0
      : rawPart >= 1
        ? 1
        : 1 - Math.pow(1 - rawPart, 2.65);

  // At partP = 0 (closed): seam overlaps slightly at center x = 950.
  // At partP = 1 (settled): leftSeamX = 362 (< 390 even with +19px deckle), rightSeamX = 1538 (> 1510 even with -19px deckle).
  const leftSeamX = 953 - (953 - 362) * partP;
  const rightSeamX = 947 + (1538 - 947) * partP;

  // Wax seal rides proudly on the left torn vellum edge: at partP = 1, x = 362 - 72 = 290, y = 350!
  const sealCenterX = leftSeamX - 72;
  const sealCenterY = 350;

  // Precompute 160-segment organic @remotion/noise cellulose deckle profile & iron-gall ledger rows
  const { deckleProfile, waxRimD, ledgerRows } = React.useMemo(() => {
    const SEGMENTS = 160;
    const profile = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
      const s = i / SEGMENTS;
      const y = -16 + s * (WALL_H + 32);
      const coarse = noise2D("tac33-coarse", s * 3.4, 0.6) * 13.5;
      const medium = noise2D("tac33-med", s * 14.0, 1.8) * 4.8;
      const fine = noise2D("tac33-fine", s * 44.0, 3.2) * 2.1;
      const pulpWidth = 5.5 + Math.abs(noise2D("tac33-pulp", s * 24.0, 4.7)) * 6.0;
      return { y, offset: coarse + medium + fine, pulpWidth };
    });

    // Organic melted sealing-wax rim polygon (radius ~72px)
    const WAX_LOBES = 64;
    const waxPts: string[] = [];
    for (let k = 0; k < WAX_LOBES; k++) {
      const th = (k / WAX_LOBES) * TAU;
      const rNoise =
        71 +
        noise2D("tac33-wax1", Math.cos(th) * 2.1, Math.sin(th) * 2.1) * 5.5 +
        noise2D("tac33-wax2", Math.cos(th) * 4.6, Math.sin(th) * 4.6) * 2.4;
      const wx = Math.cos(th) * rNoise;
      const wy = Math.sin(th) * rNoise;
      waxPts.push(`${k === 0 ? "M" : "L"} ${wx.toFixed(1)} ${wy.toFixed(1)}`);
    }
    const rimPath = `${waxPts.join(" ")} Z`;

    // 11 Ruled Iron-Gall Ledger Rows across full vellum width
    const rows: CursiveScrawlRow[] = Array.from({ length: 11 }, (_, r) => {
      const ry = 88 + r * 52;
      return {
        y: ry,
        leftD: buildCursiveLedgerWave(66, 820, ry - 6, 7100 + r * 31),
        rightD: buildCursiveLedgerWave(1010, 1735, ry - 6, 8100 + r * 37),
        talliesLeft: 2 + Math.floor(pr(9100 + r) * 3),
        talliesRight: 2 + Math.floor(pr(9200 + r) * 3),
        delayFrame: r * 1.8,
      };
    });

    return {
      deckleProfile: profile,
      waxRimD: rimPath,
      ledgerRows: rows,
    };
  }, []);

  // Build left and right torn-deckle sheet polygons for current frame
  const { leftInnerD, leftPulpD, leftEdgeD, rightInnerD, rightPulpD, rightEdgeD } =
    React.useMemo(() => {
      const lInner: string[] = [];
      const lPulp: string[] = [];
      const rInner: string[] = [];
      const rPulp: string[] = [];

      // When closed (partP < 0.02), suppress exposed white pulp seam so it starts as one continuous sheet
      const pulpReveal = clamp01(partP * 10);

      for (let i = 0; i < deckleProfile.length; i++) {
        const pt = deckleProfile[i];
        const cmd = i === 0 ? "M" : "L";
        const lx = leftSeamX + pt.offset;
        const rx = rightSeamX + pt.offset;
        lInner.push(`${cmd} ${lx.toFixed(1)} ${pt.y.toFixed(1)}`);
        lPulp.push(`${cmd} ${(lx + pt.pulpWidth * pulpReveal).toFixed(1)} ${pt.y.toFixed(1)}`);
        rInner.push(`${cmd} ${rx.toFixed(1)} ${pt.y.toFixed(1)}`);
        rPulp.push(`${cmd} ${(rx - pt.pulpWidth * pulpReveal).toFixed(1)} ${pt.y.toFixed(1)}`);
      }

      const lEdge = lInner.join(" ");
      const rEdge = rInner.join(" ");

      return {
        leftInnerD: `${lEdge} L -40 ${WALL_H + 24} L -40 -24 Z`,
        leftPulpD: `${lPulp.join(" ")} L -40 ${WALL_H + 24} L -40 -24 Z`,
        leftEdgeD: lEdge,
        rightInnerD: `${rEdge} L ${WALL_W + 40} ${WALL_H + 24} L ${WALL_W + 40} -24 Z`,
        rightPulpD: `${rPulp.join(" ")} L ${WALL_W + 40} ${WALL_H + 24} L ${WALL_W + 40} -24 Z`,
        rightEdgeD: rEdge,
      };
    }, [deckleProfile, leftSeamX, rightSeamX, partP]);

  // Shifts each vellum sheet's internal ledger content outward with the sheet so it tears physically rather than sliding a mask!
  const leftContentShift = leftSeamX - 953;
  const rightContentShift = rightSeamX - 947;

  const isMovingFast = frame >= 24 && frame <= 66;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: TAC33_PALETTE.alabasterLinen,
        overflow: "hidden",
      }}
    >
      {/* ── BASE LAYER: Redeemed Bleached Alabaster Linen (#FAF8F3) & Woven Flax Grain ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `
            repeating-linear-gradient(0deg, rgba(168, 156, 138, 0.07) 0px, rgba(168, 156, 138, 0.07) 1px, transparent 1px, transparent 5px),
            repeating-linear-gradient(90deg, rgba(168, 156, 138, 0.06) 0px, rgba(168, 156, 138, 0.06) 1px, transparent 1px, transparent 5px),
            radial-gradient(ellipse 75% 75% at 50% 50%, ${TAC33_PALETTE.alabasterLinen} 45%, #F2EDE3 100%)
          `,
          pointerEvents: "none",
        }}
      />

      {/* Redeemed SafeBox Scripture Typography on Pure Alabaster Linen */}
      <SafeBox showGuides={showGuides}>
        {/* Eyebrow Pill */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "6px 18px",
            borderRadius: 999,
            backgroundColor: "#F3EFE6",
            border: "1px solid rgba(168, 29, 29, 0.28)",
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: "0.16em",
            color: TAC33_PALETTE.waxCrimson,
          }}
        >
          COLOSSIANS 2:13–14 · PAID IN FULL
        </div>

        {/* Zodiak (wght 700 upright #1B1917 + #A81D1D true italic, 56px) */}
        <div
          style={{
            marginTop: 22,
            fontFamily: FOUNDRY_FONTS.ZODIAK,
            fontVariationSettings: '"wght" 700',
            fontSize: 56,
            lineHeight: 1.13,
            letterSpacing: "-0.015em",
            color: TAC33_PALETTE.charcoalInk,
          }}
        >
          <span>Canceling the </span>
          <span
            style={{
              fontStyle: "italic",
              color: TAC33_PALETTE.waxCrimson,
            }}
          >
            Record of Debt
          </span>
        </div>

        {/* Pierced Forged Cross-Nail Editorial Divider */}
        <div
          style={{
            marginTop: 22,
            marginBottom: 22,
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div style={{ width: 110, height: 1, backgroundColor: "#CEC6B8" }} />
          <div
            style={{
              width: 10,
              height: 10,
              transform: "rotate(45deg)",
              backgroundColor: TAC33_PALETTE.waxCrimson,
            }}
          />
          <div style={{ width: 110, height: 1, backgroundColor: "#CEC6B8" }} />
        </div>

        {/* Verbatim Colossians 2:13b–14 ESV (zero ellipsis!) */}
        <div
          style={{
            maxWidth: 850,
            fontFamily: FOUNDRY_FONTS.ZODIAK,
            fontVariationSettings: '"wght" 460',
            fontSize: 27,
            lineHeight: 1.5,
            color: TAC33_PALETTE.charcoalInk,
          }}
        >
          “Having forgiven us all our trespasses, by canceling the record of debt
          that stood against us with its legal demands.{" "}
          <span
            style={{
              fontStyle: "italic",
              fontVariationSettings: '"wght" 620',
              color: TAC33_PALETTE.waxCrimson,
            }}
          >
            This he set aside, nailing it to the cross.
          </span>
          ”
        </div>
      </SafeBox>

      {/* ── FOREGROUND PARTING LAYER: Torn Stained Debt-Vellum Sheets & ΤΕΤΕΛΕΣΤΑΙ Wax Stamp ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          filter: isMovingFast
            ? `blur(${(1.6 * Math.sin(partP * Math.PI)).toFixed(2)}px)`
            : undefined,
        }}
      >
        <svg
          width={WALL_W}
          height={WALL_H}
          viewBox={`0 0 ${WALL_W} ${WALL_H}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <defs>
            <clipPath id={`${uid}-left-vellum-clip`}>
              <path d={leftInnerD} />
            </clipPath>
            <clipPath id={`${uid}-right-vellum-clip`}>
              <path d={rightInnerD} />
            </clipPath>

            {/* Stained Parchment Gradient */}
            <linearGradient id={`${uid}-vellum-grad`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={TAC33_PALETTE.vellumMottle} />
              <stop offset="32%" stopColor={TAC33_PALETTE.stainedVellum} />
              <stop offset="68%" stopColor={TAC33_PALETTE.vellumHighlight} />
              <stop offset="100%" stopColor={TAC33_PALETTE.vellumMottle} />
            </linearGradient>

            {/* Embossed Vermilion Sealing-Wax Gradient */}
            <radialGradient id={`${uid}-wax-grad`} cx="38%" cy="34%" r="65%">
              <stop offset="0%" stopColor="#E65242" />
              <stop offset="42%" stopColor={TAC33_PALETTE.waxVermilion} />
              <stop offset="78%" stopColor={TAC33_PALETTE.waxCrimson} />
              <stop offset="100%" stopColor={TAC33_PALETTE.waxDeep} />
            </radialGradient>

            <filter id={`${uid}-vellum-left-shadow`} x="-15%" y="-10%" width="135%" height="120%">
              <feDropShadow
                dx={8}
                dy={4}
                stdDeviation={12}
                floodColor="#261D14"
                floodOpacity={0.34 * clamp01(partP * 5)}
              />
            </filter>
            <filter id={`${uid}-vellum-right-shadow`} x="-20%" y="-10%" width="135%" height="120%">
              <feDropShadow
                dx={-8}
                dy={4}
                stdDeviation={12}
                floodColor="#261D14"
                floodOpacity={0.34 * clamp01(partP * 5)}
              />
            </filter>
            <filter id={`${uid}-wax-shadow`} x="-35%" y="-35%" width="170%" height="170%">
              <feDropShadow
                dx={4}
                dy={9}
                stdDeviation={9}
                floodColor="#2B0907"
                floodOpacity={0.54}
              />
            </filter>
          </defs>

          {/* Left Torn-Deckle Stained Debt-Vellum Sheet */}
          <g filter={`url(#${uid}-vellum-left-shadow)`}>
            {partP > 0.01 && (
              <path d={leftPulpD} fill={TAC33_PALETTE.vellumDecklePulp} />
            )}
            <g clipPath={`url(#${uid}-left-vellum-clip)`}>
              <g transform={`translate(${leftContentShift.toFixed(1)} 0)`}>
                <rect x={-40} y={-20} width={1100} height={WALL_H + 40} fill={`url(#${uid}-vellum-grad)`} />
                {/* Parchment Stain Blotches */}
                <ellipse cx={280} cy={170} rx={210} ry={130} fill={TAC33_PALETTE.vellumMottle} opacity={0.36} />
                <ellipse cx={720} cy={510} rx={240} ry={150} fill={TAC33_PALETTE.vellumMottle} opacity={0.32} />

                {/* Iron-Gall Double Vertical Accounting Column Rules */}
                <line x1={52} y1={36} x2={52} y2={664} stroke={TAC33_PALETTE.ironGall} strokeWidth={1.6} opacity={0.52} />
                <line x1={58} y1={36} x2={58} y2={664} stroke={TAC33_PALETTE.ironGall} strokeWidth={0.9} opacity={0.42} />
                <line x1={836} y1={36} x2={836} y2={664} stroke={TAC33_PALETTE.waxCrimson} strokeWidth={1.2} opacity={0.44} />
                <line x1={842} y1={36} x2={842} y2={664} stroke={TAC33_PALETTE.waxCrimson} strokeWidth={0.8} opacity={0.36} />

                {/* Ruled Horizontal Ledger Lines, Cursive Iron-Gall Scrawls & Five-Bar Debt Tallies */}
                {ledgerRows.map((row, idx) => {
                  const scrawlP = easeInOutCubic(clamp01((frame - row.delayFrame) / 20));
                  const ev = evolvePath(scrawlP, row.leftD);
                  return (
                    <g key={idx}>
                      <line
                        x1={38}
                        y1={row.y}
                        x2={940}
                        y2={row.y}
                        stroke={TAC33_PALETTE.ironGall}
                        strokeWidth={0.9}
                        opacity={0.32}
                      />
                      {scrawlP > 0.01 && (
                        <path
                          d={row.leftD}
                          fill="none"
                          stroke={TAC33_PALETTE.ironGall}
                          strokeWidth={1.85}
                          strokeLinecap="round"
                          opacity={0.62}
                          strokeDasharray={ev.strokeDasharray}
                          strokeDashoffset={ev.strokeDashoffset}
                        />
                      )}
                      {/* Iron-Gall Five-Bar Gate Tallies in Right Column of Left Ledger */}
                      <g opacity={0.58 * scrawlP}>
                        {Array.from({ length: row.talliesLeft }, (_, gIdx) => {
                          const gx = 856 + gIdx * 28;
                          const gy = row.y - 18;
                          return (
                            <g key={gIdx}>
                              {[0, 5, 10, 15].map((dx) => (
                                <line
                                  key={dx}
                                  x1={gx + dx}
                                  y1={gy}
                                  x2={gx + dx - 2}
                                  y2={gy + 14}
                                  stroke={TAC33_PALETTE.ironGall}
                                  strokeWidth={1.4}
                                />
                              ))}
                              <line
                                x1={gx - 3}
                                y1={gy + 12}
                                x2={gx + 18}
                                y2={gy + 2}
                                stroke={TAC33_PALETTE.ironGall}
                                strokeWidth={1.4}
                              />
                            </g>
                          );
                        })}
                      </g>
                    </g>
                  );
                })}

                {/* Diagonal Vermilion Cancellation Slash across Left Debt Ledger upon Seal Slam */}
                {frame >= 29 && (
                  <line
                    x1={80}
                    y1={610}
                    x2={80 + 820 * easeOutCubic(clamp01((frame - 29) / 14))}
                    y2={610 - 520 * easeOutCubic(clamp01((frame - 29) / 14))}
                    stroke={TAC33_PALETTE.waxCrimson}
                    strokeWidth={3.2}
                    opacity={0.58}
                    strokeLinecap="round"
                  />
                )}
              </g>
            </g>
            {partP > 0.01 && (
              <path
                d={leftEdgeD}
                fill="none"
                stroke={TAC33_PALETTE.vellumDecklePulp}
                strokeWidth={1.5}
                opacity={0.85}
              />
            )}
          </g>

          {/* Right Torn-Deckle Stained Debt-Vellum Sheet */}
          <g filter={`url(#${uid}-vellum-right-shadow)`}>
            {partP > 0.01 && (
              <path d={rightPulpD} fill={TAC33_PALETTE.vellumDecklePulp} />
            )}
            <g clipPath={`url(#${uid}-right-vellum-clip)`}>
              <g transform={`translate(${rightContentShift.toFixed(1)} 0)`}>
                <rect x={840} y={-20} width={1100} height={WALL_H + 40} fill={`url(#${uid}-vellum-grad)`} />
                <ellipse cx={1260} cy={220} rx={230} ry={140} fill={TAC33_PALETTE.vellumMottle} opacity={0.35} />
                <ellipse cx={1620} cy={530} rx={210} ry={130} fill={TAC33_PALETTE.vellumMottle} opacity={0.34} />

                <line x1={988} y1={36} x2={988} y2={664} stroke={TAC33_PALETTE.ironGall} strokeWidth={1.4} opacity={0.48} />
                <line x1={1756} y1={36} x2={1756} y2={664} stroke={TAC33_PALETTE.waxCrimson} strokeWidth={1.2} opacity={0.44} />
                <line x1={1762} y1={36} x2={1762} y2={664} stroke={TAC33_PALETTE.waxCrimson} strokeWidth={0.8} opacity={0.36} />

                {ledgerRows.map((row, idx) => {
                  const scrawlP = easeInOutCubic(clamp01((frame - row.delayFrame - 2) / 20));
                  const ev = evolvePath(scrawlP, row.rightD);
                  return (
                    <g key={idx}>
                      <line
                        x1={956}
                        y1={row.y}
                        x2={1862}
                        y2={row.y}
                        stroke={TAC33_PALETTE.ironGall}
                        strokeWidth={0.9}
                        opacity={0.32}
                      />
                      {scrawlP > 0.01 && (
                        <path
                          d={row.rightD}
                          fill="none"
                          stroke={TAC33_PALETTE.ironGall}
                          strokeWidth={1.85}
                          strokeLinecap="round"
                          opacity={0.62}
                          strokeDasharray={ev.strokeDasharray}
                          strokeDashoffset={ev.strokeDashoffset}
                        />
                      )}
                      <g opacity={0.58 * scrawlP}>
                        {Array.from({ length: row.talliesRight }, (_, gIdx) => {
                          const gx = 1776 + gIdx * 28;
                          const gy = row.y - 18;
                          return (
                            <g key={gIdx}>
                              {[0, 5, 10, 15].map((dx) => (
                                <line
                                  key={dx}
                                  x1={gx + dx}
                                  y1={gy}
                                  x2={gx + dx - 2}
                                  y2={gy + 14}
                                  stroke={TAC33_PALETTE.ironGall}
                                  strokeWidth={1.4}
                                />
                              ))}
                              <line
                                x1={gx - 3}
                                y1={gy + 12}
                                x2={gx + 18}
                                y2={gy + 2}
                                stroke={TAC33_PALETTE.ironGall}
                                strokeWidth={1.4}
                              />
                            </g>
                          );
                        })}
                      </g>
                    </g>
                  );
                })}

                {frame >= 29 && (
                  <line
                    x1={1010}
                    y1={92}
                    x2={1010 + 810 * easeOutCubic(clamp01((frame - 29) / 14))}
                    y2={92 + 520 * easeOutCubic(clamp01((frame - 29) / 14))}
                    stroke={TAC33_PALETTE.waxCrimson}
                    strokeWidth={3.2}
                    opacity={0.58}
                    strokeLinecap="round"
                  />
                )}
              </g>
            </g>
            {partP > 0.01 && (
              <path
                d={rightEdgeD}
                fill="none"
                stroke={TAC33_PALETTE.vellumDecklePulp}
                strokeWidth={1.5}
                opacity={0.85}
              />
            )}
          </g>

          {/* Impact Shockwave Ring at frame 30–46 (visible mid-impact at frame 36 = 1.2s!) */}
          {impactShockP > 0 && impactShockP < 1 && (
            <circle
              cx={sealCenterX}
              cy={sealCenterY}
              r={72 + impactShockP * 125}
              fill="none"
              stroke={TAC33_PALETTE.waxVermilion}
              strokeWidth={3.2 * (1 - impactShockP)}
              opacity={0.72 * (1 - impactShockP)}
            />
          )}

          {/* Heavy Embossed Vermilion Sealing-Wax Stamp: ΤΕΤΕΛΕΣΤΑΙ (rests at x = 290, y = 350!) */}
          {sealAppear > 0.01 && (
            <g
              transform={`translate(${sealCenterX.toFixed(1)} ${sealCenterY}) scale(${sealScale.toFixed(3)}) rotate(-6)`}
              opacity={sealAppear}
              filter={`url(#${uid}-wax-shadow)`}
            >
              {/* Melted Outer Sealing-Wax Flange */}
              <path d={waxRimD} fill={`url(#${uid}-wax-grad)`} />
              {/* Embossed Die Depression Rim */}
              <circle
                cx={0}
                cy={0}
                r={55}
                fill={TAC33_PALETTE.waxCrimson}
                stroke="#EB6E5E"
                strokeWidth={2.0}
              />
              <circle
                cx={0}
                cy={0}
                r={49}
                fill="none"
                stroke={TAC33_PALETTE.waxDeep}
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />

              {/* Embossed Cross-Nail Mark Above & Below Inscription */}
              <line x1={0} y1={-37} x2={0} y2={-17} stroke="#F5DCD6" strokeWidth={2.2} strokeLinecap="round" />
              <line x1={-9} y1={-29} x2={9} y2={-29} stroke="#F5DCD6" strokeWidth={2.2} strokeLinecap="round" />
              <polygon points="0,22 6,28 0,34 -6,28" fill="#F5DCD6" opacity={0.88} />

              {/* Greek Inscription: ΤΕΤΕΛΕΣΤΑΙ ("Paid in Full / It Is Finished") */}
              <rect
                x={-51}
                y={-12}
                width={102}
                height={24}
                rx={2}
                fill={TAC33_PALETTE.waxDeep}
                opacity={0.46}
              />
              <text
                x={0}
                y={5}
                textAnchor="middle"
                style={{
                  fontFamily: FOUNDRY_FONTS.GREEK,
                  fontSize: 15.5,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  fill: TAC33_PALETTE.alabasterLinen,
                }}
              >
                ΤΕΤΕΛΕΣΤΑΙ
              </text>
            </g>
          )}
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #34 · TAC-34-Charcoal-Sanguine-Slate-Exegesis
// Romans 8:1 ("There is therefore now no condemnation for those who are in Christ Jesus.")
// Authentic Oxford rubbed-slate blackboard (#1A231F with cloudy #283530 erased-chalk
// patina & quarter-sawn wooden slate frame molding in outer wings).
// Inside <SafeBox>: Romans 8:1 ESV set across 3 generous lines (NEWSREADER 48px,
// lineHeight: 1.55, #F2EFE6) using relative inline-block wrapper spans around key
// phrases so seeded roughjs chalk annotations (position: "absolute", inset: -8..-12)
// register 100% pixel-accurately around their exact words:
// - Beat ① (0.8–1.4s): #E2B555 mustard chalk rectangle brackets "therefore now"
// - Beat ② (1.1–1.9s): #CA5B3C Conté sanguine double-oval circles "no condemnation"
// - Beat ③ & ④ (1.7–2.8s): #E2B555 chalk double-underline highlights "in Christ Jesus"
//   while <CalligraphyWrite text="Union with Him" variant="gold" size={56} delay={46} duration={42} />
//   writes below + crisp GEIST_MONO ① ② ③ exegetical key bar at bottom.
// ═══════════════════════════════════════════════════════════════════════════════

const TAC34_PALETTE = {
  rubbedSlate: "#1A231F",
  slateDeep: "#121916",
  eraserCloud: "#283530",
  calciumChalk: "#F2EFE6",
  sanguineChalk: "#CA5B3C",
  mustardChalk: "#E2B555",
  oakFrameDark: "#24160E",
  oakFrameMid: "#3C2619",
  oakFrameEdge: "#563826",
} as const;

const EXPO_CHALK = Easing.bezier(0.16, 1, 0.3, 1);

interface ChalkInlineAnnotationProps {
  kind: "mustard-box" | "sanguine-double-oval" | "mustard-double-underline";
  badge: "①" | "②" | "③";
  startSec: number;
  endSec: number;
  sec: number;
}

/**
 * Pixel-locked inline-block roughjs dry-chalk annotation (position: "absolute", inset: -8..-12)
 * with live chalk-nib dust motes emitted along getPointAtLength while drawing, settling to a
 * zero-boil memoized hold.
 */
const ChalkInlineAnnotation: React.FC<ChalkInlineAnnotationProps> = ({
  kind,
  badge,
  startSec,
  endSec,
  sec,
}) => {
  const raw = clamp01((sec - startSec) / Math.max(0.01, endSec - startSec));
  const progress = EXPO_CHALK(raw);

  const color =
    kind === "sanguine-double-oval"
      ? TAC34_PALETTE.sanguineChalk
      : TAC34_PALETTE.mustardChalk;

  const { vbW, vbH, insetCss, strokeSpecs } = React.useMemo(() => {
    const gen = rough.generator();
    if (kind === "mustard-box") {
      const w = 324;
      const h = 74;
      const d1 = gen.rectangle(5, 6, w - 10, h - 12, {
        seed: 3401,
        roughness: 1.45,
        bowing: 1.35,
        stroke: color,
        strokeWidth: 2.7,
      });
      const paths = gen.toPaths(d1).map((p) => p.d);
      return {
        vbW: w,
        vbH: h,
        insetCss: "-8px -12px",
        strokeSpecs: paths.map((d) => ({ d, len: getLength(d) })),
      };
    }

    if (kind === "sanguine-double-oval") {
      const w = 396;
      const h = 80;
      const ovalA = gen.ellipse(w / 2, h / 2, w - 12, h - 12, {
        seed: 3412,
        roughness: 1.35,
        bowing: 1.5,
        stroke: color,
        strokeWidth: 2.8,
      });
      const ovalB = gen.ellipse(w / 2 + 1, h / 2 - 1, w - 20, h - 18, {
        seed: 3429,
        roughness: 1.5,
        bowing: 1.6,
        stroke: color,
        strokeWidth: 2.1,
      });
      const paths = [...gen.toPaths(ovalA), ...gen.toPaths(ovalB)].map((p) => p.d);
      return {
        vbW: w,
        vbH: h,
        insetCss: "-10px -14px",
        strokeSpecs: paths.map((d) => ({ d, len: getLength(d) })),
      };
    }

    // mustard-double-underline
    const w = 342;
    const h = 76;
    const lineA = gen.line(4, h - 11, w - 4, h - 12, {
      seed: 3451,
      roughness: 1.3,
      bowing: 1.2,
      stroke: color,
      strokeWidth: 2.8,
    });
    const lineB = gen.line(10, h - 4, w - 8, h - 5, {
      seed: 3467,
      roughness: 1.4,
      bowing: 1.3,
      stroke: color,
      strokeWidth: 2.2,
    });
    const paths = [...gen.toPaths(lineA), ...gen.toPaths(lineB)].map((p) => p.d);
    return {
      vbW: w,
      vbH: h,
      insetCss: "-6px -8px -11px -8px",
      strokeSpecs: paths.map((d) => ({ d, len: getLength(d) })),
    };
  }, [kind, color]);

  if (progress <= 0.002) return null;

  const activeIdx = Math.min(
    strokeSpecs.length - 1,
    Math.floor(progress * strokeSpecs.length)
  );
  const activeSubP = clamp01(progress * strokeSpecs.length - activeIdx);
  const activeSpec = strokeSpecs[activeIdx];
  const nibPt =
    progress > 0.02 && progress < 0.99 && activeSpec && activeSpec.len > 1
      ? getPointAtLength(activeSpec.d, activeSpec.len * activeSubP)
      : null;

  // Badge placement carefully outside glyphs with zero neighbor line collision
  const badgeStyle: React.CSSProperties =
    kind === "mustard-box"
      ? { top: -18, right: -16 }
      : kind === "sanguine-double-oval"
        ? { top: -18, left: -18 }
        : { bottom: -10, right: -22 };

  return (
    <span
      style={{
        position: "absolute",
        inset: insetCss,
        pointerEvents: "none",
      }}
    >
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        preserveAspectRatio="none"
        style={{
          width: "100%",
          height: "100%",
          overflow: "visible",
        }}
      >
        {strokeSpecs.map((sp, idx) => {
          const subP = clamp01(progress * strokeSpecs.length - idx);
          if (subP <= 0.002) return null;
          const ev = evolvePath(subP, sp.d);
          return (
            <g key={idx}>
              {/* Soft dry-chalk dust halo stroke */}
              <path
                d={sp.d}
                fill="none"
                stroke={color}
                strokeWidth={5.2}
                strokeLinecap="round"
                opacity={0.18}
                vectorEffect="non-scaling-stroke"
                strokeDasharray={ev.strokeDasharray}
                strokeDashoffset={ev.strokeDashoffset}
              />
              {/* Crisp dry-chalk core stroke */}
              <path
                d={sp.d}
                fill="none"
                stroke={color}
                strokeWidth={idx === 0 ? 2.7 : 2.1}
                strokeLinecap="round"
                opacity={0.94}
                vectorEffect="non-scaling-stroke"
                strokeDasharray={ev.strokeDasharray}
                strokeDashoffset={ev.strokeDashoffset}
              />
            </g>
          );
        })}

        {/* Live Chalk-Nib Dust Motes Emitted at Drawing Tip */}
        {nibPt &&
          Array.from({ length: 6 }, (_, m) => {
            const seed = 9600 + m * 17 + activeIdx * 31;
            const spreadX = (pr(seed) - 0.5) * 20;
            const fallY = pr(seed + 3) * 16 * activeSubP;
            const r = 1.3 + pr(seed + 7) * 1.9;
            return (
              <circle
                key={m}
                cx={nibPt.x + spreadX}
                cy={nibPt.y + fallY}
                r={r}
                fill={m % 2 === 0 ? TAC34_PALETTE.calciumChalk : color}
                opacity={0.78 * (1 - activeSubP * 0.45)}
              />
            );
          })}
      </svg>

      {/* Crisp Exegetical Step Marker Badge */}
      <span
        style={{
          position: "absolute",
          ...badgeStyle,
          fontFamily: FOUNDRY_FONTS.GEIST_MONO,
          fontSize: 15,
          fontWeight: 700,
          lineHeight: 1,
          color,
          opacity: clamp01(progress * 2.2),
          transform: `scale(${(0.75 + 0.25 * clamp01(progress * 2)).toFixed(2)})`,
        }}
      >
        {badge}
      </span>
    </span>
  );
};

export const Tac34CharcoalSanguineSlateExegesis: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Wing erased-chalk schematic diagrams (purely visual rubbed blackboard texture, zero text outside SafeBox)
  const wingGhostDiagrams = React.useMemo(() => {
    const gen = rough.generator();
    const leftCircleA = gen.circle(215, 250, 146, {
      seed: 3480,
      roughness: 1.6,
      stroke: TAC34_PALETTE.calciumChalk,
      strokeWidth: 1.5,
    });
    const leftCircleB = gen.circle(215, 392, 146, {
      seed: 3485,
      roughness: 1.6,
      stroke: TAC34_PALETTE.mustardChalk,
      strokeWidth: 1.5,
    });
    const leftAxis = gen.line(215, 130, 215, 515, {
      seed: 3489,
      roughness: 1.4,
      stroke: TAC34_PALETTE.calciumChalk,
      strokeWidth: 1.2,
    });

    const rightOuter = gen.ellipse(1685, 325, 195, 250, {
      seed: 3491,
      roughness: 1.5,
      stroke: TAC34_PALETTE.mustardChalk,
      strokeWidth: 1.5,
    });
    const rightInner = gen.circle(1685, 325, 108, {
      seed: 3496,
      roughness: 1.4,
      stroke: TAC34_PALETTE.sanguineChalk,
      strokeWidth: 1.5,
    });
    const rightCrossH = gen.line(1560, 325, 1810, 325, {
      seed: 3498,
      roughness: 1.3,
      stroke: TAC34_PALETTE.calciumChalk,
      strokeWidth: 1.1,
    });

    return {
      leftPaths: [
        ...gen.toPaths(leftCircleA).map((p) => ({ d: p.d, col: TAC34_PALETTE.calciumChalk })),
        ...gen.toPaths(leftCircleB).map((p) => ({ d: p.d, col: TAC34_PALETTE.mustardChalk })),
        ...gen.toPaths(leftAxis).map((p) => ({ d: p.d, col: TAC34_PALETTE.calciumChalk })),
      ],
      rightPaths: [
        ...gen.toPaths(rightOuter).map((p) => ({ d: p.d, col: TAC34_PALETTE.mustardChalk })),
        ...gen.toPaths(rightInner).map((p) => ({ d: p.d, col: TAC34_PALETTE.sanguineChalk })),
        ...gen.toPaths(rightCrossH).map((p) => ({ d: p.d, col: TAC34_PALETTE.calciumChalk })),
      ],
    };
  }, []);

  // Ambient wing chalk dust motes floating in sanctuary beam (strictly outside SafeBox)
  const ambientDust = React.useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const inLeft = i % 2 === 0;
        const bx = inLeft ? 58 + pr(3500 + i) * 335 : 1507 + pr(3500 + i) * 335;
        const by = 78 + pr(3600 + i) * 540;
        return {
          bx,
          by,
          ampX: 5 + pr(3700 + i) * 9,
          ampY: 6 + pr(3800 + i) * 10,
          phase: pr(3900 + i) * TAU,
          r: 1.0 + pr(4000 + i) * 1.6,
          col:
            i % 4 === 0
              ? TAC34_PALETTE.mustardChalk
              : i % 5 === 0
                ? TAC34_PALETTE.sanguineChalk
                : TAC34_PALETTE.calciumChalk,
        };
      }),
    []
  );

  const step1Lit = clamp01((sec - 0.8) / 0.45);
  const step2Lit = clamp01((sec - 1.1) / 0.45);
  const step3Lit = clamp01((sec - 1.7) / 0.45);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: TAC34_PALETTE.rubbedSlate,
        overflow: "hidden",
      }}
    >
      {/* Cloudy #283530 Erased-Chalk Patina & Rubbed Liturgical Slate-Green Surface */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `
            radial-gradient(ellipse 46% 34% at 24% 32%, rgba(40, 53, 48, 0.78) 0%, transparent 72%),
            radial-gradient(ellipse 52% 38% at 74% 64%, rgba(40, 53, 48, 0.72) 0%, transparent 74%),
            radial-gradient(ellipse 42% 40% at 50% 48%, rgba(40, 53, 48, 0.54) 0%, transparent 70%),
            radial-gradient(ellipse 84% 84% at 50% 50%, ${TAC34_PALETTE.rubbedSlate} 48%, ${TAC34_PALETTE.slateDeep} 100%)
          `,
          pointerEvents: "none",
        }}
      />

      {/*Diagonal Felt-Eraser Chalk Smudge Streaks */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `repeating-linear-gradient(
            -14deg,
            rgba(242, 239, 230, 0.018) 0px,
            rgba(242, 239, 230, 0.018) 28px,
            transparent 28px,
            transparent 68px
          )`,
          pointerEvents: "none",
        }}
      />

      {/* Oxford Wooden Slate Frame Molding, Chalk Ledge & Ghost Wing Schematics */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id={`${uid}-oak-h`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={TAC34_PALETTE.oakFrameEdge} />
            <stop offset="45%" stopColor={TAC34_PALETTE.oakFrameMid} />
            <stop offset="100%" stopColor={TAC34_PALETTE.oakFrameDark} />
          </linearGradient>
          <linearGradient id={`${uid}-oak-v`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={TAC34_PALETTE.oakFrameDark} />
            <stop offset="55%" stopColor={TAC34_PALETTE.oakFrameMid} />
            <stop offset="100%" stopColor={TAC34_PALETTE.oakFrameEdge} />
          </linearGradient>
        </defs>

        {/* Faint Erased-Chalk Geometric Teaching Schematics in Left & Right Outer Wings (x < 400, x > 1500) */}
        <g opacity={0.18}>
          {wingGhostDiagrams.leftPaths.map((p, idx) => (
            <path
              key={idx}
              d={p.d}
              fill="none"
              stroke={p.col}
              strokeWidth={1.4}
              strokeDasharray="6 5"
            />
          ))}
          {wingGhostDiagrams.rightPaths.map((p, idx) => (
            <path
              key={idx}
              d={p.d}
              fill="none"
              stroke={p.col}
              strokeWidth={1.4}
              strokeDasharray="6 5"
            />
          ))}
        </g>

        {/* Ambient Chalk Dust Motes in Outer Wings */}
        {ambientDust.map((d, idx) => {
          const dx = d.bx + Math.sin(TAU * t + d.phase) * d.ampX;
          const dy = d.by + Math.cos(TAU * t + d.phase) * d.ampY;
          return (
            <circle
              key={idx}
              cx={dx}
              cy={dy}
              r={d.r}
              fill={d.col}
              opacity={0.28}
            />
          );
        })}

        {/* Quarter-Sawn Oxford Oak Blackboard Perimeter Molding & Chalk Rail (strictly outside SafeBox) */}
        {/* Top Molding (y: 0..20) */}
        <rect x={0} y={0} width={WALL_W} height={20} fill={`url(#${uid}-oak-h)`} />
        <line x1={22} y1={20} x2={WALL_W - 22} y2={20} stroke="#101513" strokeWidth={2.5} />
        {/* Left & Right Stile Moldings (x: 0..24, x: 1876..1900) */}
        <rect x={0} y={0} width={24} height={WALL_H} fill={`url(#${uid}-oak-v)`} />
        <rect x={WALL_W - 24} y={0} width={24} height={WALL_H} fill={`url(#${uid}-oak-v)`} />
        {/* Lower Chalk-Tray Rail Molding (y: 672..700, 42px below SafeBox y=630) */}
        <rect x={0} y={672} width={WALL_W} height={28} fill={`url(#${uid}-oak-h)`} />
        <line x1={24} y1={672} x2={WALL_W - 24} y2={672} stroke="#6A4731" strokeWidth={1.5} />

        {/* Physical Chalk Sticks Resting on Left & Right Wing Chalk Trays */}
        {/* Left Tray Sticks */}
        <rect x={96} y={664} width={66} height={8} rx={2} fill={TAC34_PALETTE.calciumChalk} />
        <rect x={176} y={665} width={54} height={7} rx={2} fill={TAC34_PALETTE.sanguineChalk} />
        {/* Right Tray Sticks */}
        <rect x={1652} y={664} width={62} height={8} rx={2} fill={TAC34_PALETTE.mustardChalk} />
        <rect x={1728} y={665} width={48} height={7} rx={2} fill={TAC34_PALETTE.calciumChalk} />
      </svg>

      {/* ── SAFEBOX: ROMANS 8:1 LIVE CHALK EXEGESIS ── */}
      <SafeBox showGuides={showGuides}>
        {/* Top Chalk Eyebrow Header */}
        <BaselineGlide delay={0} duration={20}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 13.5,
              fontWeight: 600,
              letterSpacing: "0.16em",
              color: TAC34_PALETTE.mustardChalk,
            }}
          >
            <span
              style={{
                width: 44,
                height: 1,
                backgroundColor: "rgba(242, 239, 230, 0.28)",
              }}
            />
            <span>ROMANS 8:1 · OXFORD SLATE EXEGESIS</span>
            <span
              style={{
                width: 44,
                height: 1,
                backgroundColor: "rgba(242, 239, 230, 0.28)",
              }}
            />
          </div>
        </BaselineGlide>

        {/* Verbatim Romans 8:1 ESV across 3 Generous Lines (NEWSREADER 48px, lineHeight: 1.55, #F2EFE6) */}
        <KerningSettle
          delay={3}
          duration={24}
          fromEm={0.03}
          toEm={-0.008}
          style={{ marginTop: 22 }}
        >
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER,
              fontVariationSettings: '"opsz" 48, "wght" 460',
              fontSize: 48,
              lineHeight: 1.55,
              color: TAC34_PALETTE.calciumChalk,
              textShadow: "0 2px 10px rgba(10, 15, 13, 0.45)",
            }}
          >
            {/* Line 1: Beat ① Mustard Chalk Rectangle around "therefore now" */}
            <div>
              “There is{" "}
              <span
                style={{
                  position: "relative",
                  display: "inline-block",
                  padding: "0 4px",
                }}
              >
                therefore now
                <ChalkInlineAnnotation
                  kind="mustard-box"
                  badge="①"
                  startSec={0.8}
                  endSec={1.4}
                  sec={sec}
                />
              </span>
            </div>

            {/* Line 2: Beat ② Conté Sanguine Double-Oval around "no condemnation" */}
            <div>
              <span
                style={{
                  position: "relative",
                  display: "inline-block",
                  padding: "0 6px",
                }}
              >
                no condemnation
                <ChalkInlineAnnotation
                  kind="sanguine-double-oval"
                  badge="②"
                  startSec={1.1}
                  endSec={1.9}
                  sec={sec}
                />
              </span>{" "}
              for those
            </div>

            {/* Line 3: Beat ③ Mustard Chalk Double-Underline under "in Christ Jesus" */}
            <div>
              who are{" "}
              <span
                style={{
                  position: "relative",
                  display: "inline-block",
                  padding: "0 4px",
                }}
              >
                in Christ Jesus
                <ChalkInlineAnnotation
                  kind="mustard-double-underline"
                  badge="③"
                  startSec={1.7}
                  endSec={2.5}
                  sec={sec}
                />
              </span>
              .”
            </div>
          </div>
        </KerningSettle>

        {/* Beat ④ Tegaki CalligraphyWrite Marginalia ("Union with Him") */}
        <div style={{ marginTop: 22, minHeight: 62, display: "flex", alignItems: "center" }}>
          <CalligraphyWrite
            text="Union with Him"
            variant="gold"
            size={56}
            delay={46}
            duration={42}
          />
        </div>

        {/* Crisp GEIST_MONO ① ② ③ Exegetical Key Bar at Bottom */}
        <div
          style={{
            marginTop: 16,
            width: 920,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 22px",
            backgroundColor: "rgba(18, 25, 22, 0.62)",
            borderTop: "1px solid rgba(242, 239, 230, 0.2)",
            borderBottom: "1px solid rgba(242, 239, 230, 0.2)",
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 13.5,
            letterSpacing: "0.11em",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              opacity: 0.32 + 0.68 * step1Lit,
            }}
          >
            <span style={{ color: TAC34_PALETTE.mustardChalk, fontWeight: 700 }}>①</span>
            <span style={{ color: TAC34_PALETTE.calciumChalk, fontWeight: 600 }}>
              PRESENT VERDICT
            </span>
          </div>

          <span style={{ color: "rgba(242, 239, 230, 0.28)" }}>·</span>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              opacity: 0.32 + 0.68 * step2Lit,
            }}
          >
            <span style={{ color: TAC34_PALETTE.sanguineChalk, fontWeight: 700 }}>②</span>
            <span style={{ color: TAC34_PALETTE.calciumChalk, fontWeight: 600 }}>
              ZERO PENALTY
            </span>
          </div>

          <span style={{ color: "rgba(242, 239, 230, 0.28)" }}>·</span>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              opacity: 0.32 + 0.68 * step3Lit,
            }}
          >
            <span style={{ color: TAC34_PALETTE.mustardChalk, fontWeight: 700 }}>③</span>
            <span style={{ color: TAC34_PALETTE.calciumChalk, fontWeight: 600 }}>
              COVENANT UNION
            </span>
          </div>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 07 (Designs #32–#34) Anthology Registry Specs ────────────

export const TACTILE_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "TAC-32-CutPaper-NoahsArk-Shadowbox",
    world: "W07",
    number: 32,
    title: "12fps 7-Plane Cut-Paper Noah's Ark & Origami Dove Diorama",
    component: Tac32CutPaperNoahsArkShadowbox,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "TAC-33-TornVellum-DebtCancelled-Stamp",
    world: "W07",
    number: 33,
    title: "Torn-Vellum Debt Ledger, ΤΕΤΕΛΕΣΤΑΙ Wax Stamp & Fiber Dissolve",
    component: Tac33TornVellumDebtCancelledStamp,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "TAC-34-Charcoal-Sanguine-Slate-Exegesis",
    world: "W07",
    number: 34,
    title: "Oxford Rubbed-Slate Live Sanguine & Mustard Chalk Exegesis",
    component: Tac34CharcoalSanguineSlateExegesis,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
