import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import rough from "roughjs";
import { evolvePath } from "@remotion/paths";
import { KineticBlur } from "../../core/GpuEffects";
import { SafeBox } from "../../core/SafeBox";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../core/WebGLStage";
import {
  FPS,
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
import { BaselineGlide, KerningSettle } from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #16 · CIN-16-Magnum-Contact-Sheet-Witnesses
// Hebrews 11:32–12:2 · Vertical 35mm Ilford HP5 contact-sheet proof strips
// advancing down both outer wings (x ∈ [54, 396] & x ∈ [1504, 1846]) under
// <KineticBlur active={frame < 42}> (0–1.4s), locking on mechanical detent,
// seeded roughjs #D43728 China-marker circling Frame 24A (1.4–2.4s) & underlining
// "so great a cloud of witnesses" (1.8–3.1s), plus darkroom glass-loupe sheen.
// ═══════════════════════════════════════════════════════════════════════════════

const CIN16_PALETTE = {
  barytaWhite: "#EFECE5",
  seleniumSilver: "#75726C",
  archivalBlack: "#0D0D0C",
  safelight: "#2B140E",
  vermilion: "#D43728",
} as const;

const STRIP_W = 342;
const REBATE_W = 48;
const NEG_W = 246; // 342 - 2 * 48 = 246px (exact 3:2 35mm frame ratio with 164px height)
const NEG_H = 164;
const CELL_PITCH = 182; // 164px negative + 18px inter-frame black septum

interface ContactFrameCell {
  k: number;
  label: string;
  sceneKind: number;
  isHeroSelect?: boolean;
}

const LEFT_STRIP_CELLS: ContactFrameCell[] = [
  { k: -2, label: "22A", sceneKind: 0 },
  { k: -1, label: "23A", sceneKind: 1 },
  { k: 0, label: "24A", sceneKind: 2, isHeroSelect: true },
  { k: 1, label: "25A", sceneKind: 3 },
  { k: 2, label: "26A", sceneKind: 4 },
  { k: 3, label: "26B", sceneKind: 5 },
  { k: 4, label: "27", sceneKind: 6 },
  { k: 5, label: "27A", sceneKind: 7 },
  { k: 6, label: "28", sceneKind: 1 },
];

const RIGHT_STRIP_CELLS: ContactFrameCell[] = [
  { k: -2, label: "28A", sceneKind: 5 },
  { k: -1, label: "29A", sceneKind: 6 },
  { k: 0, label: "30A", sceneKind: 7 },
  { k: 1, label: "31A", sceneKind: 4 },
  { k: 2, label: "32A", sceneKind: 0 },
  { k: 3, label: "33A", sceneKind: 3 },
  { k: 4, label: "34A", sceneKind: 1 },
  { k: 5, label: "35A", sceneKind: 5 },
  { k: 6, label: "36A", sceneKind: 6 },
];

/**
 * High-contrast silver-gelatin monochrome documentary vignette silhouettes inside
 * each 35mm contact frame (`246×164`). Frame 24A (`sceneKind === 2`) depicts a
 * wind-swept horizon crest crowded with standing witness silhouettes under a
 * luminous baryta-silver sky dome.
 */
const SilverGelatinVignette: React.FC<{
  sceneKind: number;
  uid: string;
  cellKey: string;
}> = ({ sceneKind, uid, cellKey }) => {
  const skyGradId = `${uid}-sky-${cellKey}`;
  const vigGradId = `${uid}-vig-${cellKey}`;

  // Precomputed deterministic witness ridge silhouettes for Frame 24A
  const witnesses = React.useMemo(() => {
    return Array.from({ length: 19 }, (_, i) => {
      const s = 2400 + i * 31;
      const x = 18 + i * 11.8 + (pr(s + 1) - 0.5) * 4.5;
      const ridgeY =
        112 -
        Math.sin((x / NEG_W) * Math.PI) * 20 -
        Math.cos((x / NEG_W) * 5.2) * 3.5;
      const h = 15 + pr(s + 2) * 14 + (i === 9 ? 7 : 0);
      const w = 4.6 + pr(s + 3) * 2.4;
      const cloakTilt = (pr(s + 4) - 0.42) * 2.4;
      return { x, ridgeY, h, w, cloakTilt };
    });
  }, []);

  return (
    <svg
      width={NEG_W}
      height={NEG_H}
      viewBox={`0 0 ${NEG_W} ${NEG_H}`}
      style={{ display: "block", background: CIN16_PALETTE.archivalBlack }}
    >
      <defs>
        <linearGradient id={skyGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={CIN16_PALETTE.seleniumSilver} stopOpacity="0.65" />
          <stop offset="48%" stopColor={CIN16_PALETTE.barytaWhite} stopOpacity="0.92" />
          <stop offset="82%" stopColor={CIN16_PALETTE.seleniumSilver} stopOpacity="0.48" />
          <stop offset="100%" stopColor={CIN16_PALETTE.archivalBlack} stopOpacity="1" />
        </linearGradient>
        <radialGradient id={vigGradId} cx="50%" cy="46%" r="68%">
          <stop offset="52%" stopColor={CIN16_PALETTE.archivalBlack} stopOpacity="0" />
          <stop offset="100%" stopColor={CIN16_PALETTE.archivalBlack} stopOpacity="0.62" />
        </radialGradient>
      </defs>

      {/* Base silver-gelatin tonal emulsion */}
      <rect width={NEG_W} height={NEG_H} fill={`url(#${skyGradId})`} />

      {sceneKind === 0 && (
        // Stone Romanesque archway & solitary pilgrim entering raking light
        <g>
          <rect width={NEG_W} height={NEG_H} fill={CIN16_PALETTE.archivalBlack} />
          <path
            d="M 74 164 L 74 72 A 49 49 0 0 1 172 72 L 172 164 Z"
            fill={CIN16_PALETTE.barytaWhite}
            opacity={0.86}
          />
          <polygon
            points="74,164 172,164 232,164 156,128"
            fill={CIN16_PALETTE.seleniumSilver}
            opacity={0.52}
          />
          <path
            d="M 118 148 L 122 106 L 130 106 L 134 148 Z"
            fill={CIN16_PALETTE.archivalBlack}
          />
          <circle cx={126} cy={99} r={4.4} fill={CIN16_PALETTE.archivalBlack} />
          <polygon
            points="126,148 134,148 198,164 156,164"
            fill={CIN16_PALETTE.archivalBlack}
            opacity={0.85}
          />
        </g>
      )}

      {sceneKind === 1 && (
        // Raking clerestory window shaft illuminating an open manuscript folio on dark table
        <g>
          <rect width={NEG_W} height={NEG_H} fill={CIN16_PALETTE.archivalBlack} />
          <polygon
            points="22,0 92,0 206,138 78,138"
            fill={CIN16_PALETTE.barytaWhite}
            opacity={0.22}
          />
          <polygon
            points="38,0 74,0 176,138 104,138"
            fill={CIN16_PALETTE.barytaWhite}
            opacity={0.34}
          />
          <rect x={0} y={128} width={NEG_W} height={36} fill={CIN16_PALETTE.seleniumSilver} opacity={0.24} />
          <path
            d="M 86 128 Q 112 118 132 127 Q 152 118 178 128 L 186 138 Q 154 131 132 138 Q 110 131 78 138 Z"
            fill={CIN16_PALETTE.barytaWhite}
            opacity={0.9}
          />
        </g>
      )}

      {sceneKind === 2 && (
        // HERO FRAME 24A: Great Cloud of Witnesses standing along a wind-swept ridge under luminous mist
        <g>
          {/* Dramatic silver-gelatin cloud bands */}
          <ellipse
            cx={124}
            cy={46}
            rx={118}
            ry={34}
            fill={CIN16_PALETTE.barytaWhite}
            opacity={0.44}
          />
          <ellipse
            cx={88}
            cy={28}
            rx={90}
            ry={18}
            fill={CIN16_PALETTE.seleniumSilver}
            opacity={0.45}
          />
          {/* Far misty mountain tier */}
          <path
            d="M 0 108 Q 58 76 122 86 T 246 96 L 246 164 L 0 164 Z"
            fill={CIN16_PALETTE.seleniumSilver}
            opacity={0.55}
          />
          {/* Standing multitude silhouettes along the ridge crest */}
          {witnesses.map((w, idx) => (
            <g key={idx}>
              <circle
                cx={w.x + w.cloakTilt * 0.3}
                cy={w.ridgeY - w.h - 3.2}
                r={2.5}
                fill={CIN16_PALETTE.archivalBlack}
              />
              <path
                d={`M ${(w.x - w.w * 0.5).toFixed(1)} ${(w.ridgeY + 3).toFixed(1)} L ${(
                  w.x -
                  w.w * 0.36 +
                  w.cloakTilt
                ).toFixed(1)} ${(w.ridgeY - w.h).toFixed(1)} L ${(
                  w.x +
                  w.w * 0.38 +
                  w.cloakTilt
                ).toFixed(1)} ${(w.ridgeY - w.h).toFixed(1)} L ${(
                  w.x +
                  w.w * 0.62
                ).toFixed(1)} ${(w.ridgeY + 3).toFixed(1)} Z`}
                fill={CIN16_PALETTE.archivalBlack}
              />
            </g>
          ))}
          {/* Deep D-Max foreground hillside */}
          <path
            d="M 0 114 Q 123 70 246 112 L 246 164 L 0 164 Z"
            fill={CIN16_PALETTE.archivalBlack}
          />
          {/* Subtle silver horizon rim-light */}
          <path
            d="M 4 113 Q 123 70 242 111"
            fill="none"
            stroke={CIN16_PALETTE.barytaWhite}
            strokeWidth={1.1}
            opacity={0.65}
          />
        </g>
      )}

      {sceneKind === 3 && (
        // Ancient stone colonnade casting long diagonal raking shadows
        <g>
          <rect width={NEG_W} height={112} fill={CIN16_PALETTE.seleniumSilver} opacity={0.32} />
          <rect y={110} width={NEG_W} height={54} fill={CIN16_PALETTE.barytaWhite} opacity={0.76} />
          {[28, 76, 124, 172, 214].map((px, i) => (
            <g key={i}>
              <rect x={px} y={14} width={16} height={98} fill={CIN16_PALETTE.archivalBlack} />
              <polygon
                points={`${px},112 ${px + 16},112 ${px + 72},164 ${px + 42},164`}
                fill={CIN16_PALETTE.archivalBlack}
                opacity={0.86}
              />
            </g>
          ))}
          <rect x={0} y={0} width={NEG_W} height={22} fill={CIN16_PALETTE.archivalBlack} />
        </g>
      )}

      {sceneKind === 4 && (
        // Straight desert road / race path converging toward bright dawn break between dark hills
        <g>
          <rect y={68} width={NEG_W} height={96} fill={CIN16_PALETTE.archivalBlack} />
          <path
            d="M 0 82 Q 66 54 116 74 Q 174 50 246 78 L 246 92 L 0 92 Z"
            fill={CIN16_PALETTE.archivalBlack}
          />
          <polygon
            points="119,74 127,74 176,164 68,164"
            fill={CIN16_PALETTE.barytaWhite}
            opacity={0.78}
          />
          <line
            x1={123}
            y1={74}
            x2={123}
            y2={164}
            stroke={CIN16_PALETTE.seleniumSilver}
            strokeWidth={1.2}
            strokeDasharray="6 5"
          />
        </g>
      )}

      {sceneKind === 5 && (
        // Ascending stone steps cut into shadowed canyon wall
        <g>
          <rect width={NEG_W} height={NEG_H} fill={CIN16_PALETTE.archivalBlack} />
          <polygon
            points="58,0 166,0 198,164 38,164"
            fill={CIN16_PALETTE.seleniumSilver}
            opacity={0.46}
          />
          {Array.from({ length: 9 }, (_, sIdx) => {
            const sy = 26 + sIdx * 15;
            const sw = 54 + sIdx * 11;
            const sx = 118 - sw * 0.5;
            return (
              <rect
                key={sIdx}
                x={sx}
                y={sy}
                width={sw}
                height={5.5}
                fill={CIN16_PALETTE.barytaWhite}
                opacity={0.78 - sIdx * 0.04}
              />
            );
          })}
        </g>
      )}

      {sceneKind === 6 && (
        // Harbor beacon & wooden mast silhouette over calm silver water reflections
        <g>
          <rect y={94} width={NEG_W} height={70} fill={CIN16_PALETTE.archivalBlack} opacity={0.88} />
          {[102, 110, 119, 130, 143].map((wy, idx) => (
            <line
              key={idx}
              x1={78 - idx * 6}
              y1={wy}
              x2={148 + idx * 6}
              y2={wy}
              stroke={CIN16_PALETTE.barytaWhite}
              strokeWidth={1.6}
              opacity={0.72 - idx * 0.1}
            />
          ))}
          <rect x={166} y={22} width={5} height={142} fill={CIN16_PALETTE.archivalBlack} />
          <line x1={142} y1={52} x2={194} y2={48} stroke={CIN16_PALETTE.archivalBlack} strokeWidth={3.2} />
          <circle cx={112} cy={78} r={7} fill={CIN16_PALETTE.barytaWhite} opacity={0.94} />
        </g>
      )}

      {sceneKind === 7 && (
        // Catacomb niche oil-lamp illuminating hewn rock wall
        <g>
          <rect width={NEG_W} height={NEG_H} fill={CIN16_PALETTE.archivalBlack} />
          <circle cx={128} cy={88} r={58} fill={CIN16_PALETTE.seleniumSilver} opacity={0.32} />
          <circle cx={128} cy={88} r={28} fill={CIN16_PALETTE.barytaWhite} opacity={0.58} />
          <path
            d="M 106 106 Q 128 118 148 104 L 154 98 L 138 98 Q 124 94 106 106 Z"
            fill={CIN16_PALETTE.archivalBlack}
          />
          <path
            d="M 152 96 Q 156 85 152 78 Q 148 85 152 96 Z"
            fill={CIN16_PALETTE.barytaWhite}
          />
        </g>
      )}

      {/* Optical lens vignette + subtle film scratch hairline */}
      <rect width={NEG_W} height={NEG_H} fill={`url(#${vigGradId})`} />
      <rect
        x={0.75}
        y={0.75}
        width={NEG_W - 1.5}
        height={NEG_H - 1.5}
        fill="none"
        stroke={CIN16_PALETTE.seleniumSilver}
        strokeWidth={1}
        opacity={0.42}
      />
    </svg>
  );
};

const ContactStrip35mm: React.FC<{
  x: number;
  advanceY: number;
  cells: ContactFrameCell[];
  stripId: string;
  uid: string;
}> = ({ x, advanceY, cells, stripId, uid }) => {
  // 5 KS-1870 sprocket perforations per 182px frame pitch (every 36.4px)
  const sprockets = React.useMemo(() => {
    const list: number[] = [];
    for (let y = -440; y <= 1560; y += 36.4) {
      list.push(y);
    }
    return list;
  }, []);

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: 0,
        width: STRIP_W,
        height: WALL_H,
        overflow: "hidden",
        borderLeft: `1px solid rgba(117, 114, 108, 0.28)`,
        borderRight: `1px solid rgba(117, 114, 108, 0.28)`,
        background: "#131210",
        boxShadow: "0 0 34px rgba(13, 13, 12, 0.92)",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: STRIP_W,
          transform: `translate3d(0, ${advanceY.toFixed(2)}px, 0)`,
        }}
      >
        {/* Left & Right 35mm Sprocket Perforation Tracks */}
        <svg
          width={STRIP_W}
          height={2040}
          viewBox={`0 -460 ${STRIP_W} 2040`}
          style={{ position: "absolute", left: 0, top: -460, pointerEvents: "none" }}
        >
          {sprockets.map((sy, idx) => (
            <g key={idx}>
              <rect
                x={19}
                y={sy}
                width={13}
                height={19}
                rx={3}
                fill={CIN16_PALETTE.archivalBlack}
                stroke={CIN16_PALETTE.seleniumSilver}
                strokeWidth={0.75}
                strokeOpacity={0.45}
              />
              <rect
                x={STRIP_W - 32}
                y={sy}
                width={13}
                height={19}
                rx={3}
                fill={CIN16_PALETTE.archivalBlack}
                stroke={CIN16_PALETTE.seleniumSilver}
                strokeWidth={0.75}
                strokeOpacity={0.45}
              />
            </g>
          ))}
        </svg>

        {/* Individual 35mm Negative Frames + Ilford HP5 Edge Rebate Markings */}
        {cells.map((cell) => {
          const cy = 350 + cell.k * CELL_PITCH;
          const top = cy - NEG_H / 2;
          return (
            <div
              key={cell.label}
              style={{
                position: "absolute",
                left: 0,
                top,
                width: STRIP_W,
                height: NEG_H,
              }}
            >
              {/* Left Rebate: ILFORD HP5 PLUS */}
              <div
                style={{
                  position: "absolute",
                  left: -46,
                  top: 72,
                  width: 112,
                  transform: "rotate(-90deg)",
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 8.5,
                  letterSpacing: "0.18em",
                  color: CIN16_PALETTE.barytaWhite,
                  opacity: 0.54,
                  textAlign: "center",
                  whiteSpace: "nowrap",
                }}
              >
                ILFORD HP5 PLUS
              </div>

              {/* Negative Emulsion Frame */}
              <div style={{ position: "absolute", left: REBATE_W, top: 0 }}>
                <SilverGelatinVignette
                  sceneKind={cell.sceneKind}
                  uid={uid}
                  cellKey={`${stripId}-${cell.label}`}
                />
              </div>

              {/* Right Rebate: Triangle Index & Frame Number (22A..26A) */}
              <div
                style={{
                  position: "absolute",
                  right: -36,
                  top: 72,
                  width: 96,
                  transform: "rotate(-90deg)",
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontSize: 9.5,
                  fontWeight: 600,
                  letterSpacing: "0.14em",
                  color: cell.isHeroSelect
                    ? CIN16_PALETTE.barytaWhite
                    : CIN16_PALETTE.seleniumSilver,
                  opacity: cell.isHeroSelect ? 0.92 : 0.72,
                  textAlign: "center",
                  whiteSpace: "nowrap",
                }}
              >
                ▶ {cell.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const Cin16MagnumContactSheetWitnesses: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // 0–1.4s (frames 0..42): Rapid 35mm contact-sheet advance downward onto mechanical detent
  // Left strip advances 638px downward; right strip advances 710px with slight gate stagger,
  // arresting cleanly at 0.0px by frame 41 so KineticBlur disengages smoothly at frame 42.
  const leftRaw = interpolate(frame, [0, 38], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.14, 0.92, 0.24, 1.0),
  });
  const rightRaw = interpolate(frame, [0, 40], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 0.9, 0.26, 1.0),
  });

  // Subtle 2.5px mechanical claw detent lock between frames 36..41
  const detentBumpL =
    frame >= 35 && frame < 42
      ? Math.sin(((frame - 35) / 7) * Math.PI) * 2.6
      : 0;
  const detentBumpR =
    frame >= 37 && frame < 42
      ? Math.sin(((frame - 37) / 5) * Math.PI) * 2.2
      : 0;

  const leftAdvanceY = -(1 - leftRaw) * 638 + detentBumpL;
  const rightAdvanceY = -(1 - rightRaw) * 710 + detentBumpR;

  // 1.4–2.4s (frames 42..72): Seeded roughjs wax China-marker (#D43728) circles Frame 24A
  const circleProgress = interpolate(frame, [42, 72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.18, 0.88, 0.28, 1),
  });

  // 1.8–3.1s (frames 54..93): Seeded roughjs wax China-marker underlines thesis in SafeBox
  const underlineProgress = interpolate(frame, [54, 93], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.18, 0.86, 0.28, 1),
  });

  const chinaCirclePaths = React.useMemo(() => {
    const gen = rough.generator();
    const primary = gen.ellipse(225, 350, 286, 198, {
      seed: 1624,
      roughness: 1.55,
      bowing: 1.85,
      stroke: CIN16_PALETTE.vermilion,
      strokeWidth: 3.8,
    });
    const waxFilament = gen.ellipse(226, 351, 292, 204, {
      seed: 1688,
      roughness: 1.9,
      bowing: 2.1,
      stroke: CIN16_PALETTE.vermilion,
      strokeWidth: 1.9,
    });
    return {
      main: gen.toPaths(primary).map((p) => p.d),
      filament: gen.toPaths(waxFilament).map((p) => p.d),
    };
  }, []);

  const chinaUnderlinePaths = React.useMemo(() => {
    const gen = rough.generator();
    const lineA = gen.line(6, 10, 814, 7, {
      seed: 1201,
      roughness: 1.4,
      bowing: 1.6,
      stroke: CIN16_PALETTE.vermilion,
      strokeWidth: 3.8,
    });
    const lineB = gen.line(18, 16, 804, 14, {
      seed: 1209,
      roughness: 1.75,
      bowing: 1.9,
      stroke: CIN16_PALETTE.vermilion,
      strokeWidth: 2.0,
    });
    return {
      main: gen.toPaths(lineA).map((p) => p.d),
      second: gen.toPaths(lineB).map((p) => p.d),
    };
  }, []);

  // Darkroom 8x glass-loupe specular sheen gliding smoothly over the left contact strip
  const loupeEnter = easeOutCubic((frame - 44) / 28);
  const loupeX = 225 + Math.sin(TAU * t) * 16;
  const loupeY = 350 + Math.cos(TAU * t) * 28;

  const clauseP = easeOutCubic((frame - 26) / 30);

  return (
    <AbsoluteFill
      style={{
        background: CIN16_PALETTE.archivalBlack,
        overflow: "hidden",
      }}
    >
      {/* Subtle darkroom safelight (#2B140E) peripheral falloff behind outer proof strips */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 12% 50%, ${CIN16_PALETTE.safelight} 0%, transparent 34%), radial-gradient(circle at 88% 50%, ${CIN16_PALETTE.safelight} 0%, transparent 34%)`,
          opacity: 0.72,
          pointerEvents: "none",
        }}
      />

      {/* Archival Baryta Proof Sheet Margin Registration Rules (strictly outside SafeBox) */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <line
          x1={418}
          y1={36}
          x2={418}
          y2={664}
          stroke={CIN16_PALETTE.seleniumSilver}
          strokeWidth={1}
          opacity={0.26}
        />
        <line
          x1={1482}
          y1={36}
          x2={1482}
          y2={664}
          stroke={CIN16_PALETTE.seleniumSilver}
          strokeWidth={1}
          opacity={0.26}
        />
      </svg>

      {/* Advancing 35mm Ilford HP5 Contact Strips under 180° Shutter KineticBlur */}
      <KineticBlur active={frame < 42} shutterAngle={180} samples={8}>
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          <ContactStrip35mm
            x={54}
            advanceY={leftAdvanceY}
            cells={LEFT_STRIP_CELLS}
            stripId="L"
            uid={uid}
          />
          <ContactStrip35mm
            x={1504}
            advanceY={rightAdvanceY}
            cells={RIGHT_STRIP_CELLS}
            stripId="R"
            uid={uid}
          />
        </AbsoluteFill>
      </KineticBlur>

      {/* Wax China-Marker Circle around Frame 24A + Darkroom Glass-Loupe Specular Glide */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id={`${uid}-loupe-sheen`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={CIN16_PALETTE.barytaWhite} stopOpacity="0.16" />
            <stop offset="38%" stopColor={CIN16_PALETTE.barytaWhite} stopOpacity="0.03" />
            <stop offset="68%" stopColor={CIN16_PALETTE.safelight} stopOpacity="0.18" />
            <stop offset="100%" stopColor={CIN16_PALETTE.barytaWhite} stopOpacity="0.1" />
          </linearGradient>
          <filter id={`${uid}-wax-tooth`} x="-8%" y="-8%" width="116%" height="116%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.55"
              numOctaves={2}
              seed={24}
              result="waxNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="waxNoise"
              scale={1.6}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>

        {circleProgress > 0.002 && (
          <g filter={`url(#${uid}-wax-tooth)`}>
            {chinaCirclePaths.main.map((d, idx) => {
              const subP = clamp01(circleProgress * chinaCirclePaths.main.length - idx);
              if (subP <= 0.001) return null;
              const ev = evolvePath(subP, d);
              return (
                <path
                  key={`cm-${idx}`}
                  d={d}
                  fill="none"
                  stroke={CIN16_PALETTE.vermilion}
                  strokeWidth={3.8}
                  strokeLinecap="round"
                  strokeDasharray={ev.strokeDasharray}
                  strokeDashoffset={ev.strokeDashoffset}
                />
              );
            })}
            {chinaCirclePaths.filament.map((d, idx) => {
              const filP = clamp01((circleProgress - 0.12) / 0.88);
              const subP = clamp01(filP * chinaCirclePaths.filament.length - idx);
              if (subP <= 0.001) return null;
              const ev = evolvePath(subP, d);
              return (
                <path
                  key={`cf-${idx}`}
                  d={d}
                  fill="none"
                  stroke={CIN16_PALETTE.vermilion}
                  strokeWidth={1.8}
                  opacity={0.72}
                  strokeLinecap="round"
                  strokeDasharray={ev.strokeDasharray}
                  strokeDashoffset={ev.strokeDashoffset}
                />
              );
            })}
          </g>
        )}

        {/* Darkroom 8x Glass-Loupe Optical Specular Sheen over Left Strip */}
        {loupeEnter > 0.01 && (
          <g
            transform={`translate(${loupeX.toFixed(2)} ${loupeY.toFixed(2)})`}
            opacity={loupeEnter}
          >
            <circle
              r={122}
              fill={`url(#${uid}-loupe-sheen)`}
              stroke={CIN16_PALETTE.barytaWhite}
              strokeOpacity={0.22}
              strokeWidth={1.4}
            />
            <circle
              r={115}
              fill="none"
              stroke={CIN16_PALETTE.seleniumSilver}
              strokeOpacity={0.28}
              strokeWidth={0.9}
            />
            <path
              d="M -82 -58 A 98 98 0 0 1 46 -88"
              fill="none"
              stroke={CIN16_PALETTE.barytaWhite}
              strokeWidth={2.2}
              strokeLinecap="round"
              opacity={0.24}
            />
          </g>
        )}
      </svg>

      {/* Center Editorial Typography on #0D0D0C Archival Contact Ground */}
      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "40px 52px",
        }}
      >
        {/* Darkroom Contact Sheet Technical Kicker (>= 22px) */}
        <KerningSettle delay={4} duration={24} fromEm={0.26} toEm={0.18}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 12,
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontVariationSettings: '"wght" 500',
              fontSize: 22,
              lineHeight: 1.1,
              color: CIN16_PALETTE.seleniumSilver,
              textTransform: "uppercase",
              marginBottom: 24,
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                background: CIN16_PALETTE.vermilion,
                display: "inline-block",
              }}
            />
            <span>TRI-X 400 · FRAME 24A · HEBREWS 12:1–2</span>
          </div>
        </KerningSettle>

        {/* SWITZER wght 350 + wght 600 Thesis */}
        <BaselineGlide delay={10} duration={24}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SWITZER,
              fontVariationSettings: '"wght" 350',
              fontSize: 48,
              lineHeight: 1.16,
              letterSpacing: "-0.015em",
              color: CIN16_PALETTE.barytaWhite,
              opacity: 0.9,
              marginBottom: 4,
            }}
          >
            Since we are surrounded by
          </div>
        </BaselineGlide>

        <div style={{ position: "relative", marginBottom: 30 }}>
          <BaselineGlide delay={17} duration={26}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.SWITZER,
                fontVariationSettings: '"wght" 600',
                fontSize: 60,
                lineHeight: 1.14,
                letterSpacing: "-0.022em",
                color: CIN16_PALETTE.barytaWhite,
              }}
            >
              so great a cloud of witnesses,
            </div>
          </BaselineGlide>

          {/* Seeded roughjs Wax China-Marker Underline (1.8–3.1s) */}
          {underlineProgress > 0.002 && (
            <svg
              width={820}
              height={24}
              viewBox="0 0 820 24"
              style={{
                display: "block",
                margin: "4px auto 0",
                overflow: "visible",
                pointerEvents: "none",
              }}
            >
              <g filter={`url(#${uid}-wax-tooth)`}>
                {chinaUnderlinePaths.main.map((d, idx) => {
                  const subP = clamp01(
                    underlineProgress * chinaUnderlinePaths.main.length - idx
                  );
                  if (subP <= 0.001) return null;
                  const ev = evolvePath(subP, d);
                  return (
                    <path
                      key={`um-${idx}`}
                      d={d}
                      fill="none"
                      stroke={CIN16_PALETTE.vermilion}
                      strokeWidth={3.8}
                      strokeLinecap="round"
                      strokeDasharray={ev.strokeDasharray}
                      strokeDashoffset={ev.strokeDashoffset}
                    />
                  );
                })}
                {chinaUnderlinePaths.second.map((d, idx) => {
                  const secP = clamp01((underlineProgress - 0.16) / 0.84);
                  const subP = clamp01(
                    secP * chinaUnderlinePaths.second.length - idx
                  );
                  if (subP <= 0.001) return null;
                  const ev = evolvePath(subP, d);
                  return (
                    <path
                      key={`us-${idx}`}
                      d={d}
                      fill="none"
                      stroke={CIN16_PALETTE.vermilion}
                      strokeWidth={2.0}
                      opacity={0.76}
                      strokeLinecap="round"
                      strokeDasharray={ev.strokeDasharray}
                      strokeDashoffset={ev.strokeDashoffset}
                    />
                  );
                })}
              </g>
            </svg>
          )}
        </div>

        {/* NEWSREADER_ITALIC Endurance Clause (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
            fontOpticalSizing: "none",
            fontVariationSettings: '"opsz" 36, "wght" 400',
            fontSize: 33,
            lineHeight: 1.38,
            color: CIN16_PALETTE.barytaWhite,
            maxWidth: 830,
            opacity: clauseP * 0.88,
            transform: `translateY(${(1 - clauseP) * 18}px)`,
          }}
        >
          let us run with endurance the race that is set before us,
          <br />
          looking to Jesus, the founder and perfecter of our faith.
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #17 · CIN-17-Tarkovsky-Silent-Oak-Taper
// 1 Kings 19:11–12 · 88%-negative-space Tier-0/1 Visual-Silence plate:
// Slow 3.2s darkroom emergence revealing a razor-thin waxed bog-oak table
// horizon at y = 585px and a single lonely beeswax taper at x = 1675px whose
// laminar teardrop flame SDF sways gently (±1.8° via sin(TAU * t)) and smears
// a warm anisotropic #C48536 reflection across the wood-grain normal map, with
// blue-noise fragment dithering & left-aligned museum restraint inside SafeBox.
// ═══════════════════════════════════════════════════════════════════════════════

const TARKOVSKY_BOG_OAK_TAPER_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uTime;
uniform float uLumaCap;

const float TAU = 6.28318530718;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.03;
    a *= 0.5;
  }
  return v;
}

// High-frequency blue-noise-like Interleaved Gradient Noise (Jimenez) for zero 8-bit LED banding
float ign(vec2 p) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(p, magic.xy)));
}

// Procedural horizontal waxed bog-oak grain heightfield
float oakGrainHeight(vec2 tableUv) {
  float ringWarp = fbm(vec2(tableUv.x * 2.4, tableUv.y * 8.5));
  float fineFibers = vnoise(vec2(tableUv.x * 16.0, tableUv.y * 165.0 + ringWarp * 6.5));
  float medPores = vnoise(vec2(tableUv.x * 7.5 + 3.1, tableUv.y * 68.0 + ringWarp * 4.0));
  return 0.58 * fineFibers + 0.42 * medPores;
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  // Convert to canonical top-left 1900x700 wall coordinates (y = 0 top, y = 700 bottom)
  float xPx = uv.x * 1900.0;
  float yPx = (1.0 - uv.y) * 700.0;
  float ang = TAU * uLoopT;

  // Palette (Tarkovsky Bog-Oak Visual Silence)
  vec3 bogOak       = vec3(0.0667, 0.0588, 0.0510); // #110F0D
  vec3 waxedGrain   = vec3(0.1176, 0.0980, 0.0784); // #1E1914
  vec3 beeswax      = vec3(0.9255, 0.8941, 0.8314); // #ECE4D4
  vec3 tallowFlame  = vec3(1.0000, 0.9608, 0.8627); // #FFF5DC
  vec3 oakSpecular  = vec3(0.7686, 0.5216, 0.2118); // #C48536

  // Slow 3.2s darkroom emergence (already ~51% perceptible at f36 = 1.2s, 100% settled at 3.2s)
  float rawEmerge = clamp(uTime / 3.20, 0.0, 1.0);
  float emerge = smoothstep(0.0, 1.0, pow(rawEmerge, 0.68));

  // Laminar teardrop flame gentle sway (±1.8° = ±0.031416 rad via sin(TAU * t))
  float swayRad = 0.031416 * sin(ang) + 0.0065 * sin(2.0 * ang + 0.9);
  float flameBreath = 1.0 + 0.025 * cos(ang) + 0.012 * sin(2.0 * ang);

  vec2 wickBase = vec2(1675.0, 452.0);
  vec2 flameCenter = vec2(1675.0 + sin(swayRad) * 20.0, 434.0);

  // ── 1. Vast 88%-Negative-Space Monastery Darkness (#110F0D) ────────────────
  vec3 col = bogOak;

  // Restrained inverse-square atmospheric tallow glow strictly around far-right taper
  vec2 dAtm = (vec2(xPx, yPx) - flameCenter) * vec2(0.88, 1.0);
  float rAtm = length(dAtm);
  float airHalo = exp(-rAtm / 105.0) * 0.16 + exp(-rAtm / 36.0) * 0.28;
  col += mix(oakSpecular, tallowFlame, exp(-rAtm / 42.0)) * airHalo * emerge;

  // ── 2. Razor-Thin Waxed Bog-Oak Table Horizon at y = 585px ─────────────────
  if (yPx >= 585.0) {
    float tableDepth = (yPx - 585.0) / 115.0; // 0 at horizon (585px), 1 at bottom (700px)
    // Perspective foreshortening across the tabletop
    float perspZ = 1.0 / (0.28 + tableDepth * 1.45);
    vec2 tableUv = vec2((xPx - 1200.0) * 0.0014 * (0.72 + 0.28 * tableDepth), perspZ * 0.55);

    float hC = oakGrainHeight(tableUv);
    float hX = oakGrainHeight(tableUv + vec2(0.0025, 0.0));
    float hY = oakGrainHeight(tableUv + vec2(0.0, 0.0035));

    // Wood-grain normal perturbations (strong micro-ridges across Y, long fibers along X)
    float nPerturbX = (hC - hX) * 4.5;
    float nPerturbY = (hC - hY) * 14.0;

    // Base dark waxed wood grain (#110F0D -> #1E1914)
    vec3 woodCol = mix(bogOak * 0.94, waxedGrain, smoothstep(0.25, 0.82, hC));

    // Anisotropic reflection smear (vertical streak beneath x = 1675 + horizontal horizon sheen)
    float reflCenterX = flameCenter.x + nPerturbX * 26.0 + nPerturbY * 8.5;
    float dxFlame = (xPx - reflCenterX);

    // Vertical anisotropic specular column smeared down the wood-grain normal map
    float sigmaX = 16.0 + tableDepth * 34.0;
    float vertSmear = exp(-(dxFlame * dxFlame) / (2.0 * sigmaX * sigmaX));
    float grainGlint = smoothstep(0.32, 0.86, hC + nPerturbY * 0.22);
    float vertAniso = vertSmear * (0.38 + 0.88 * grainGlint) * (1.0 - tableDepth * 0.24);

    // Horizontal anisotropic raking smear stretching gently leftward along waxed oak fibers
    float dyHorizon = yPx - (592.0 + nPerturbY * 3.2);
    float horizBand = exp(-(dyHorizon * dyHorizon) / (2.0 * 14.0 * 14.0));
    float horizDecay = exp(-abs(xPx - 1675.0) / 290.0);
    float horizAniso = horizBand * horizDecay * (0.32 + 0.68 * smoothstep(0.4, 0.85, hC));

    // Ambient occlusion directly beneath the taper base at (1675, 610)
    float baseDist = length((vec2(xPx, yPx) - vec2(1675.0, 611.0)) * vec2(1.0, 2.6));
    float taperAO = 1.0 - 0.55 * smoothstep(26.0, 6.0, baseDist);

    woodCol *= mix(0.78, 1.0, emerge) * taperAO;
    woodCol += oakSpecular * (vertAniso * 0.62 + horizAniso * 0.34) * emerge * flameBreath;
    woodCol += tallowFlame * pow(vertSmear * grainGlint, 2.2) * 0.34 * emerge * flameBreath;

    // Razor-thin 1.3px bog-oak horizon rim highlight at y = 585px
    float horizonEdge = exp(-pow((yPx - 585.4) / 0.95, 2.0));
    float horizonFalloff = 0.14 + 0.86 * exp(-abs(xPx - 1675.0) / 480.0);
    woodCol += mix(waxedGrain, oakSpecular, 0.68) * horizonEdge * horizonFalloff * 0.58 * emerge;

    col = woodCol;
  }

  // ── 3. Single Lonely Unbleached Beeswax Taper at x = 1675px ────────────────
  // Taper column stands from y = 456 (cup shoulder) down to y = 610 (resting on bog-oak table)
  float taperTop = 456.0;
  float taperBot = 610.0;
  if (yPx >= taperTop - 3.0 && yPx <= taperBot + 3.0 && abs(xPx - 1675.0) < 16.0) {
    float vT = clamp((yPx - taperTop) / (taperBot - taperTop), 0.0, 1.0);
    float halfW = mix(6.6, 8.6, vT);
    // Subtle organic hand-dipped beeswax profile
    halfW += 0.35 * sin(vT * 22.0);
    float dx = xPx - 1675.0;

    // Concave melted wax cup rim at top
    float topCupY = taperTop + 1.6 * (1.0 - clamp((dx * dx) / (halfW * halfW), 0.0, 1.0));
    float botEllipse = taperBot + 2.1 * sqrt(max(0.0, 1.0 - (dx * dx) / (halfW * halfW)));

    float maskX = 1.0 - smoothstep(halfW - 0.8, halfW + 0.5, abs(dx));
    float maskY = smoothstep(topCupY - 0.8, topCupY + 0.6, yPx)
                * (1.0 - smoothstep(botEllipse - 0.8, botEllipse + 0.6, yPx));
    float waxMask = maskX * maskY;

    if (waxMask > 0.001) {
      float uCyl = clamp(dx / max(halfW, 0.01), -1.0, 1.0);
      float nz = sqrt(max(0.0, 1.0 - uCyl * uCyl));
      // Warm subsurface translucency glowing down the upper 42px of beeswax
      float sss = exp(-(yPx - taperTop) / 22.0);
      float cylShade = 0.28 + 0.56 * nz + 0.16 * max(0.0, -uCyl);

      vec3 waxBody = mix(bogOak, beeswax * 0.76, cylShade);
      waxBody = mix(waxBody, oakSpecular * 0.95, sss * 0.58);
      waxBody += tallowFlame * pow(sss, 2.1) * (0.45 + 0.35 * nz) * 0.62 * flameBreath;

      col = mix(col, waxBody * emerge, waxMask);
    }
  }

  // Charred braided linen wick (y = 447..457)
  {
    vec2 wRel = vec2(xPx, yPx) - wickBase;
    float cS = cos(-swayRad * 0.35);
    float sS = sin(-swayRad * 0.35);
    vec2 wRot = vec2(cS * wRel.x - sS * wRel.y, sS * wRel.x + cS * wRel.y);
    float wickMask = (1.0 - smoothstep(0.65, 1.25, abs(wRot.x)))
                   * smoothstep(-7.5, -6.2, wRot.y)
                   * (1.0 - smoothstep(4.5, 5.8, wRot.y));
    vec3 wickCol = waxedGrain * 0.55;
    // Tiny incandescent ember tip on wick
    float emberTip = exp(-length(wRot - vec2(0.0, -5.5)) / 1.6);
    wickCol += oakSpecular * emberTip * 1.15 * emerge;
    col = mix(col, wickCol, wickMask * emerge);
  }

  // ── 4. Laminar Teardrop Flame SDF (swaying ±1.8° at x = 1675px) ────────────
  {
    vec2 fRel = vec2(xPx, yPx) - (wickBase + vec2(0.0, -2.0));
    float cF = cos(-swayRad);
    float sF = sin(-swayRad);
    // Rotate around wick pivot; negative fRot.y goes UPWARD toward flame tip
    vec2 fRot = vec2(cF * fRel.x - sF * fRel.y, sF * fRel.x + cF * fRel.y);
    float hUp = -fRot.y; // 0 at wick base -> 35px at acute laminar tip
    float flameH = 35.0 * flameBreath;

    if (hUp > -5.0 && hUp < flameH + 8.0 && abs(fRot.x) < 20.0) {
      float tF = clamp(hUp / flameH, 0.0, 1.0);
      // Authentic laminar teardrop half-width envelope: rounded base, pinched acute apex
      float envW = 6.4 * pow(max(0.0, sin(pow(tF, 0.66) * 3.14159265)), 0.82) * (1.0 - 0.24 * tF);
      float sdf = abs(fRot.x) - envW;
      if (hUp < 0.0) sdf = length(vec2(fRot.x, hUp * 1.4)) - 1.5;
      if (hUp > flameH) sdf = length(vec2(fRot.x, hUp - flameH));

      float outerFlame = 1.0 - smoothstep(-0.9, 1.3, sdf);
      float innerCore  = 1.0 - smoothstep(-2.4, -0.4, sdf);
      // Darker pyrolysis inner cone right around the wick base
      float wickHollow = exp(-pow((tF - 0.16) / 0.14, 2.0)) * (1.0 - smoothstep(0.5, 2.6, abs(fRot.x)));

      vec3 fCol = mix(oakSpecular, tallowFlame, clamp(innerCore * 0.88 + tF * 0.35, 0.0, 1.0));
      fCol = mix(fCol, bogOak + oakSpecular * 0.25, wickHollow * 0.65);

      // Soft tight luminous corona immediately around the teardrop
      float tightGlow = exp(-max(sdf, 0.0) / 4.8) * smoothstep(-4.0, 3.0, hUp) * (1.0 - smoothstep(flameH - 2.0, flameH + 7.0, hUp));
      col += mix(oakSpecular, tallowFlame, 0.55) * tightGlow * 0.42 * emerge;
      col = mix(col, fCol, outerFlame * emerge);
    }
  }

  // Enforce strict center SafeBox luminance cap (<= 14%)
  col = applyCenterLumaCap(col, uv, uLumaCap);

  // Integer-periodic triangular blue-noise / IGN dithering to eliminate 8-bit shadow banding
  float ditherPhase = mod(floor(uLoopT * 30.0 + 1e-4), 30.0);
  float d1 = ign(gl_FragCoord.xy + vec2(ditherPhase * 5.0, ditherPhase * 3.0));
  float d2 = ign(gl_FragCoord.xy + vec2(19.7 - ditherPhase * 3.0, 41.3 + ditherPhase * 7.0));
  float triDither = (d1 - d2) * (1.35 / 255.0);

  outColor = vec4(clamp(col + triDither, 0.0, 1.0), 1.0);
}`;

const CIN17_PALETTE = {
  bogOak: "#110F0D",
  ashLinen: "#EAE3D7",
  oakSpecular: "#C48536",
} as const;

export const Cin17TarkovskySilentOakTaper: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();

  // Zero wipes or bounces — slow darkroom luminance emergence matching the 3.2s shader lift
  const hebAlpha = easeInOutCubic(clamp01((frame - 8) / 72));
  const verseAlpha = easeInOutCubic(clamp01((frame - 14) / 80));
  const refAlpha = easeInOutCubic(clamp01((frame - 32) / 68));

  // Imperceptible contemplative breath during settled hold
  const quietBreath = 0.94 + 0.06 * Math.sin(TAU * t);

  return (
    <AbsoluteFill
      style={{
        background: CIN17_PALETTE.bogOak,
        overflow: "hidden",
      }}
    >
      <ShaderStage
        fragmentShader={TARKOVSKY_BOG_OAK_TAPER_SHADER}
        lumaCap={0.14}
      />

      <SafeBox
        showGuides={showGuides}
        style={{
          alignItems: "flex-start",
          justifyContent: "center",
          textAlign: "left",
          padding: "48px 72px",
        }}
      >
        {/* Quiet RTL Hebrew Margin Gloss: דְּמָמָה דַקָּה — demāmāh daqqāh ("a thin silence") */}
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 16,
            marginBottom: 28,
            opacity: hebAlpha * quietBreath,
          }}
        >
          <bdi
            dir="rtl"
            style={{
              fontFamily: FOUNDRY_FONTS.HEBREW,
              fontWeight: 500,
              fontSize: 31,
              lineHeight: 1.2,
              color: CIN17_PALETTE.ashLinen,
              letterSpacing: "0.02em",
            }}
          >
            דְּמָמָה דַקָּה
          </bdi>
          <span
            style={{
              color: CIN17_PALETTE.oakSpecular,
              fontSize: 22,
              opacity: 0.72,
            }}
          >
            ·
          </span>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontOpticalSizing: "none",
              fontVariationSettings: '"opsz" 36, "wght" 340',
              fontSize: 23,
              lineHeight: 1.2,
              color: CIN17_PALETTE.ashLinen,
              opacity: 0.64,
            }}
          >
            demāmāh daqqāh — a thin silence
          </span>
        </div>

        {/* NEWSREADER (wght 300, "opsz" 60, 56px, left-aligned museum restraint) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.NEWSREADER,
            fontOpticalSizing: "none",
            fontVariationSettings: '"opsz" 60, "wght" 300',
            fontSize: 56,
            lineHeight: 1.24,
            letterSpacing: "-0.008em",
            color: CIN17_PALETTE.ashLinen,
            maxWidth: 740,
            opacity: verseAlpha,
            marginBottom: 34,
          }}
        >
          And after the fire,
          <br />
          the sound of a low whisper.
        </div>

        {/* Whisper-quiet GEIST_MONO Reference (>= 22px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontVariationSettings: '"wght" 400',
            fontSize: 22,
            lineHeight: 1.1,
            letterSpacing: "0.22em",
            color: CIN17_PALETTE.ashLinen,
            opacity: refAlpha * 0.56,
            textTransform: "uppercase",
          }}
        >
          1 KINGS 19:12 · ESV
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 03B (Designs #16–#17) Anthology Registry Specs ───────────

export const CINEMA_B_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "CIN-16-Magnum-Contact-Sheet-Witnesses",
    world: "W03",
    number: 16,
    title: "Ilford HP5 35mm Darkroom Contact Sheet & China-Marker Crop",
    component: Cin16MagnumContactSheetWitnesses,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "CIN-17-Tarkovsky-Silent-Oak-Taper",
    world: "W03",
    number: 17,
    title: "88%-Negative-Space Bog-Oak Single Taper Visual-Silence Plate",
    component: Cin17TarkovskySilentOakTaper,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
