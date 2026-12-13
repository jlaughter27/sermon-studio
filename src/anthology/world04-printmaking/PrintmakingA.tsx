import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { noise2D } from "@remotion/noise";
import { evolvePath } from "@remotion/paths";
import { GPU_FX, GpuLayer } from "../../core/GpuEffects";
import { MetallicFoilText } from "../../core/Materials";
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
  KerningSettle,
  LuminanceWave,
} from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #18 · PRT-18-Durer-Copperplate-Apocalypse
// Revelation 1:8 / Isaiah 6 · Albrecht Dürer intaglio copperplate triptych:
// Debossed 2px intaglio plate-marks at x = 418 and x = 1482; Gothic pointed-arch
// copperplate panels in outer wings (x < 410, x > 1490) engraving 48 radial &
// parallel burin cross-hatch rays (#EAE0CE 1.35px) + #2F6358 verdigris spandrel
// filigree + #C87547 7-lampstand / 7-star geometric apocalypse medallions via
// evolvePath (0–1.5s), Greek τὸ Ἄλφα καὶ τὸ Ὦ medallion, and ZODIAK hammered
// copper foil headline under GpuLayer GPU_FX.shine sweep (1.4–3.2s).
// ═══════════════════════════════════════════════════════════════════════════════

const PRT18_PALETTE = {
  walnutBlack: "#110D0B",
  burinRag: "#EAE0CE",
  copperFoil: "#C87547",
  verdigris: "#2F6358",
  debossUmber: "#2A1F1A",
} as const;

interface BurinStrokeSpec {
  d: string;
  delayFrac: number;
  stroke: string;
  width: number;
  opacity: number;
}

function buildEightPointStarPath(cx: number, cy: number, rOuter: number, rInner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 8;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return `${pts.join(" ")} Z`;
}

const GothicCopperplateWing: React.FC<{
  side: "left" | "right";
  frame: number;
  t: number;
  uid: string;
}> = ({ side, frame, t, uid }) => {
  // Left wing strictly in x ∈ [40, 396] (< 410); Right wing strictly in x ∈ [1504, 1860] (> 1490)
  const x0 = side === "left" ? 40 : 1504;
  const x1 = x0 + 356;
  const cx = (x0 + x1) / 2; // 218 or 1682
  const medY = 264;
  const clipId = `${uid}-gothic-arch-${side}`;

  // Pointed Gothic lancet arch outer & inner vault contours
  const archOuterD = `M ${x0} 654 L ${x0} 238 Q ${x0} 106 ${cx} 44 Q ${x1} 106 ${x1} 238 L ${x1} 654 Z`;
  const archInnerD = `M ${x0 + 10} 644 L ${x0 + 10} 240 Q ${x0 + 10} 116 ${cx} 56 Q ${x1 - 10} 116 ${x1 - 10} 240 L ${x1 - 10} 644 Z`;

  // Precompute 24 radial burin rays per wing (48 total across both wings!) + parallel cross-hatching
  const { radialRays, parallelHatches, spandrelFiligree, sevenStars } = React.useMemo(() => {
    const rays: BurinStrokeSpec[] = [];
    for (let i = 0; i < 24; i++) {
      const theta = (i / 24) * TAU - Math.PI / 2;
      const rStart = 92 + (i % 2) * 8;
      const rEnd = 365;
      const sx = cx + Math.cos(theta) * rStart;
      const sy = medY + Math.sin(theta) * rStart;
      const ex = cx + Math.cos(theta) * rEnd;
      const ey = medY + Math.sin(theta) * rEnd;
      rays.push({
        d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`,
        delayFrac: (i % 8) * 0.035 + pr(1800 + i * 13) * 0.08,
        stroke: i % 4 === 0 ? PRT18_PALETTE.copperFoil : PRT18_PALETTE.burinRag,
        width: i % 4 === 0 ? 1.35 : 1.28,
        opacity: i % 2 === 0 ? 0.82 : 0.56,
      });
    }

    // Parallel intaglio burin cross-hatching in the lower arcade pedestal (y ∈ [424, 640])
    // Spaced 7.5px apart for crisp sub-1.5px anti-aliasing with zero LED moiré
    const hatches: BurinStrokeSpec[] = [];
    for (let row = 0; row < 26; row++) {
      const hy = 438 + row * 7.6;
      const inset = row % 2 === 0 ? 18 : 26;
      hatches.push({
        d: `M ${x0 + inset} ${hy.toFixed(1)} L ${x1 - inset} ${hy.toFixed(1)}`,
        delayFrac: 0.14 + (row / 26) * 0.28,
        stroke: row % 5 === 0 ? PRT18_PALETTE.verdigris : PRT18_PALETTE.burinRag,
        width: 1.25,
        opacity: row % 5 === 0 ? 0.66 : 0.34,
      });
    }
    // Diagonal Dürer cross-hatch counter-strokes in outer lower pilasters
    for (let k = 0; k < 12; k++) {
      const ky = 446 + k * 15.5;
      hatches.push({
        d: `M ${x0 + 18} ${(ky + 18).toFixed(1)} L ${x0 + 76} ${ky.toFixed(1)}`,
        delayFrac: 0.22 + k * 0.02,
        stroke: PRT18_PALETTE.burinRag,
        width: 1.2,
        opacity: 0.42,
      });
      hatches.push({
        d: `M ${x1 - 18} ${(ky + 18).toFixed(1)} L ${x1 - 76} ${ky.toFixed(1)}`,
        delayFrac: 0.22 + k * 0.02,
        stroke: PRT18_PALETTE.burinRag,
        width: 1.2,
        opacity: 0.42,
      });
    }

    // Oxidized Verdigris (#2F6358) Gothic corner spandrel acanthus & trefoil filigree
    const spandrels = [
      // Left upper spandrel scroll
      `M ${x0 + 4} 174 L ${x0 + 4} 44 L ${cx - 38} 44`,
      `M ${x0 + 12} 142 C ${x0 + 12} 84, ${x0 + 52} 54, ${x0 + 104} 52 C ${x0 + 78} 68, ${x0 + 68} 96, ${x0 + 84} 106 C ${x0 + 98} 114, ${x0 + 112} 96, ${x0 + 100} 84`,
      `M ${x0 + 18} 108 C ${x0 + 36} 106, ${x0 + 48} 122, ${x0 + 36} 136 C ${x0 + 24} 146, ${x0 + 14} 132, ${x0 + 24} 122`,
      // Right upper spandrel scroll (mirrored)
      `M ${x1 - 4} 174 L ${x1 - 4} 44 L ${cx + 38} 44`,
      `M ${x1 - 12} 142 C ${x1 - 12} 84, ${x1 - 52} 54, ${x1 - 104} 52 C ${x1 - 78} 68, ${x1 - 68} 96, ${x1 - 84} 106 C ${x1 - 98} 114, ${x1 - 112} 96, ${x1 - 100} 84`,
      `M ${x1 - 18} 108 C ${x1 - 36} 106, ${x1 - 48} 122, ${x1 - 36} 136 C ${x1 - 24} 146, ${x1 - 14} 132, ${x1 - 24} 122`,
    ];

    // 7-Star Apocalypse constellation positions for right wing medallion
    const stars: { sx: number; sy: number; rOut: number; rIn: number; path: string }[] = [
      {
        sx: cx,
        sy: medY,
        rOut: 21,
        rIn: 7.2,
        path: buildEightPointStarPath(cx, medY, 21, 7.2),
      },
    ];
    for (let s = 0; s < 6; s++) {
      const a = -Math.PI / 2 + (s * TAU) / 6;
      const sx = cx + Math.cos(a) * 47;
      const sy = medY + Math.sin(a) * 47;
      stars.push({
        sx,
        sy,
        rOut: 12.5,
        rIn: 4.3,
        path: buildEightPointStarPath(sx, sy, 12.5, 4.3),
      });
    }

    return {
      radialRays: rays,
      parallelHatches: hatches,
      spandrelFiligree: spandrels,
      sevenStars: stars,
    };
  }, [cx, medY, x0, x1]);

  // 0–1.5s (frames 0..45) master burin engraving progress
  const engraveMaster = clamp01(frame / 45);
  const archFrameP = easeOutCubic(frame / 32);
  const medP = easeOutCubic((frame - 8) / 36);
  const archEvOuter = evolvePath(archFrameP, archOuterD);
  const archEvInner = evolvePath(clamp01((frame - 4) / 32), archInnerD);

  // Subtle candle-angle copper micro-shimmer during settled hold
  const copperPulse = 0.86 + 0.14 * Math.sin(TAU * t + (side === "left" ? 0 : 1.6));

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <path d={archInnerD} />
        </clipPath>
      </defs>

      {/* Recessed intaglio plate tone inside the Gothic panel */}
      <path d={archOuterD} fill={PRT18_PALETTE.debossUmber} opacity={0.34} />

      {/* #2F6358 Oxidized Verdigris Corner Spandrel Filigree */}
      {spandrelFiligree.map((d, idx) => {
        const p = easeOutCubic((frame - 6 - idx * 2) / 32);
        if (p <= 0.002) return null;
        const ev = evolvePath(p, d);
        return (
          <path
            key={`sp-${idx}`}
            d={d}
            fill="none"
            stroke={PRT18_PALETTE.verdigris}
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeDasharray={ev.strokeDasharray}
            strokeDashoffset={ev.strokeDashoffset}
          />
        );
      })}
      {/* Spandrel Rose Oculus Medallions */}
      {medP > 0.05 && (
        <g opacity={medP}>
          <circle
            cx={x0 + 34}
            cy={76}
            r={13}
            fill="none"
            stroke={PRT18_PALETTE.verdigris}
            strokeWidth={1.35}
          />
          <circle cx={x0 + 34} cy={76} r={3.5} fill={PRT18_PALETTE.copperFoil} />
          <circle
            cx={x1 - 34}
            cy={76}
            r={13}
            fill="none"
            stroke={PRT18_PALETTE.verdigris}
            strokeWidth={1.35}
          />
          <circle cx={x1 - 34} cy={76} r={3.5} fill={PRT18_PALETTE.copperFoil} />
        </g>
      )}

      {/* Clipped Interior of Gothic Pointed-Arch Panel: Radial & Parallel Burin Cross-Hatching */}
      <g clipPath={`url(#${clipId})`}>
        {radialRays.map((ray, idx) => {
          const p = easeOutCubic((engraveMaster - ray.delayFrac) / (1 - ray.delayFrac));
          if (p <= 0.002) return null;
          const ev = evolvePath(p, ray.d);
          return (
            <path
              key={`ray-${idx}`}
              d={ray.d}
              fill="none"
              stroke={ray.stroke}
              strokeWidth={ray.width}
              opacity={ray.opacity}
              strokeLinecap="round"
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}

        {/* Lower Gothic Triforium Arcade Divider & Parallel Burin Cross-Hatching */}
        <rect
          x={x0 + 12}
          y={422}
          width={332}
          height={222}
          fill={PRT18_PALETTE.walnutBlack}
          opacity={0.76}
        />
        <line
          x1={x0 + 12}
          y1={422}
          x2={x1 - 12}
          y2={422}
          stroke={PRT18_PALETTE.copperFoil}
          strokeWidth={1.5}
          opacity={medP * 0.85}
        />
        {parallelHatches.map((h, idx) => {
          const p = easeOutCubic((engraveMaster - h.delayFrac) / (1 - h.delayFrac));
          if (p <= 0.002) return null;
          const ev = evolvePath(p, h.d);
          return (
            <path
              key={`hat-${idx}`}
              d={h.d}
              fill="none"
              stroke={h.stroke}
              strokeWidth={h.width}
              opacity={h.opacity}
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}

        {/* Engraved Gothic Lancet Triptych Arches in Lower Pedestal */}
        {[0, 1, 2].map((colIdx) => {
          const acx = x0 + 74 + colIdx * 104;
          const archD = `M ${acx - 38} 640 L ${acx - 38} 496 Q ${acx - 38} 450 ${acx} 436 Q ${acx + 38} 450 ${acx + 38} 496 L ${acx + 38} 640`;
          const ap = easeOutCubic((frame - 14 - colIdx * 3) / 28);
          if (ap <= 0.002) return null;
          const ev = evolvePath(ap, archD);
          return (
            <path
              key={`lancet-${colIdx}`}
              d={archD}
              fill="none"
              stroke={PRT18_PALETTE.burinRag}
              strokeWidth={1.35}
              opacity={0.72}
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}
      </g>

      {/* Outer & Inner Pointed-Arch Engraved Copperplate Mouldings */}
      <path
        d={archOuterD}
        fill="none"
        stroke={PRT18_PALETTE.burinRag}
        strokeWidth={1.55}
        opacity={0.9}
        strokeDasharray={archEvOuter.strokeDasharray}
        strokeDashoffset={archEvOuter.strokeDashoffset}
      />
      <path
        d={archInnerD}
        fill="none"
        stroke={PRT18_PALETTE.copperFoil}
        strokeWidth={1.25}
        opacity={0.85 * copperPulse}
        strokeDasharray={archEvInner.strokeDasharray}
        strokeDashoffset={archEvInner.strokeDashoffset}
      />

      {/* #C87547 Geometric Apocalypse Medallion (Left = 7-Lampstand, Right = 7-Star) */}
      {medP > 0.01 && (
        <g opacity={medP}>
          <circle
            cx={cx}
            cy={medY}
            r={86}
            fill={PRT18_PALETTE.walnutBlack}
            stroke={PRT18_PALETTE.copperFoil}
            strokeWidth={1.8}
            opacity={copperPulse}
          />
          <circle
            cx={cx}
            cy={medY}
            r={76}
            fill="none"
            stroke={PRT18_PALETTE.verdigris}
            strokeWidth={1.2}
          />
          <circle
            cx={cx}
            cy={medY}
            r={70}
            fill="none"
            stroke={PRT18_PALETTE.burinRag}
            strokeWidth={1.1}
            strokeDasharray="3 4"
            opacity={0.72}
          />

          {side === "left" ? (
            // 7-Lampstand Geometric Candelabrum (Revelation 1:12–20)
            <g>
              {/* Pedestal & Central Stem */}
              <path
                d={`M ${cx - 26} ${medY + 52} L ${cx + 26} ${medY + 52} L ${cx + 14} ${medY + 42} L ${cx - 14} ${medY + 42} Z`}
                fill="none"
                stroke={PRT18_PALETTE.copperFoil}
                strokeWidth={1.45}
              />
              <line
                x1={cx}
                y1={medY - 30}
                x2={cx}
                y2={medY + 42}
                stroke={PRT18_PALETTE.copperFoil}
                strokeWidth={1.8}
              />
              {/* 3 Nested Parabolic Twin Branches -> 6 outer + 1 center = 7 Lampstands */}
              {[18, 34, 50].map((span, bIdx) => {
                const joinY = medY + 8 + bIdx * 10;
                const branchD = `M ${cx - span} ${medY - 26} Q ${cx - span} ${joinY} ${cx} ${joinY} Q ${cx + span} ${joinY} ${cx + span} ${medY - 26}`;
                const bp = easeOutCubic((frame - 14 - bIdx * 4) / 26);
                const ev = evolvePath(clamp01(bp), branchD);
                return (
                  <path
                    key={`br-${bIdx}`}
                    d={branchD}
                    fill="none"
                    stroke={PRT18_PALETTE.copperFoil}
                    strokeWidth={1.45}
                    strokeDasharray={ev.strokeDasharray}
                    strokeDashoffset={ev.strokeDashoffset}
                  />
                );
              })}
              {/* 7 Geometric Vesica Flame Finials */}
              {[-50, -34, -18, 0, 18, 34, 50].map((dx, fIdx) => {
                const fx = cx + dx;
                const fy = dx === 0 ? medY - 34 : medY - 30;
                return (
                  <g key={`fl-${fIdx}`}>
                    <line
                      x1={fx - 4.5}
                      y1={fy + 4}
                      x2={fx + 4.5}
                      y2={fy + 4}
                      stroke={PRT18_PALETTE.verdigris}
                      strokeWidth={1.4}
                    />
                    <path
                      d={`M ${fx} ${fy - 9} Q ${fx + 4.2} ${fy - 2} ${fx} ${fy + 3} Q ${fx - 4.2} ${fy - 2} ${fx} ${fy - 9} Z`}
                      fill={PRT18_PALETTE.copperFoil}
                      stroke={PRT18_PALETTE.burinRag}
                      strokeWidth={0.95}
                      opacity={0.84 + 0.16 * Math.sin(TAU * t + fIdx * 0.7)}
                    />
                  </g>
                );
              })}
            </g>
          ) : (
            // 7-Star Geometric Apocalypse Constellation (Revelation 1:16, 20)
            <g>
              <circle
                cx={cx}
                cy={medY}
                r={47}
                fill="none"
                stroke={PRT18_PALETTE.verdigris}
                strokeWidth={1.1}
                opacity={0.75}
              />
              {sevenStars.map((st, sIdx) => {
                const sp = easeOutCubic((frame - 14 - sIdx * 2) / 24);
                if (sp <= 0.01) return null;
                const ev = evolvePath(sp, st.path);
                return (
                  <g key={`st-${sIdx}`}>
                    <path
                      d={st.path}
                      fill={sIdx === 0 ? PRT18_PALETTE.debossUmber : "none"}
                      stroke={sIdx === 0 ? PRT18_PALETTE.copperFoil : PRT18_PALETTE.burinRag}
                      strokeWidth={1.3}
                      opacity={0.85 + 0.15 * Math.sin(TAU * t + sIdx)}
                      strokeDasharray={ev.strokeDasharray}
                      strokeDashoffset={ev.strokeDashoffset}
                    />
                    <circle
                      cx={st.sx}
                      cy={st.sy}
                      r={sIdx === 0 ? 3.2 : 2.0}
                      fill={PRT18_PALETTE.copperFoil}
                    />
                  </g>
                );
              })}
            </g>
          )}
        </g>
      )}
    </g>
  );
};

export const Prt18DurerCopperplateApocalypse: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Debossed 2px intaglio plate-marks scoring at x = 418 and x = 1482 (0–1.1s)
  const plateScoreP = easeOutCubic(frame / 33);
  const leftPlateD = "M 32 30 L 418 30 L 418 670 L 32 670";
  const rightPlateD = "M 1868 30 L 1482 30 L 1482 670 L 1868 670";
  const evLeftPlate = evolvePath(plateScoreP, leftPlateD);
  const evRightPlate = evolvePath(plateScoreP, rightPlateD);

  // Polytonic Greek Copper Seal Medallion stamp-in (0.6–1.6s)
  const sealP = easeOutExpo((frame - 16) / 30);

  // GPU_FX.shine sweep across hammered copper letterforms (1.4–3.2s = frames 42..96),
  // transitioning seamlessly into candle-angle copper foil micro-shimmer
  const sweepIntro = interpolate(frame, [42, 96], [0.06, 0.92], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 0.84, 0.32, 1),
  });
  const holdSweep = easeInOutCubic(0.5 + 0.28 * Math.sin(TAU * t));
  const shinePos = frame < 96 ? sweepIntro : holdSweep;

  const clauseP = easeOutCubic((frame - 28) / 30);

  return (
    <AbsoluteFill
      style={{
        background: PRT18_PALETTE.walnutBlack,
        overflow: "hidden",
      }}
    >
      {/* Subtle Smoked Intaglio Plate-Tone Warmth in Wings */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 52% 68% at 50% 50%, ${PRT18_PALETTE.walnutBlack} 58%, ${PRT18_PALETTE.debossUmber} 100%)`,
          opacity: 0.78,
          pointerEvents: "none",
        }}
      />

      {/* Full-Wall Albrecht Dürer Copperplate Engraving & Debossed Plate-Marks */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {/* Debossed 2px Intaglio Plate-Marks at x = 418 and x = 1482 */}
        <path
          d={leftPlateD}
          fill="none"
          stroke={PRT18_PALETTE.debossUmber}
          strokeWidth={4}
          transform="translate(-1.5 1.5)"
          strokeDasharray={evLeftPlate.strokeDasharray}
          strokeDashoffset={evLeftPlate.strokeDashoffset}
        />
        <path
          d={leftPlateD}
          fill="none"
          stroke={PRT18_PALETTE.copperFoil}
          strokeWidth={2}
          opacity={0.62}
          strokeDasharray={evLeftPlate.strokeDasharray}
          strokeDashoffset={evLeftPlate.strokeDashoffset}
        />

        <path
          d={rightPlateD}
          fill="none"
          stroke={PRT18_PALETTE.debossUmber}
          strokeWidth={4}
          transform="translate(1.5 1.5)"
          strokeDasharray={evRightPlate.strokeDasharray}
          strokeDashoffset={evRightPlate.strokeDashoffset}
        />
        <path
          d={rightPlateD}
          fill="none"
          stroke={PRT18_PALETTE.copperFoil}
          strokeWidth={2}
          opacity={0.62}
          strokeDasharray={evRightPlate.strokeDasharray}
          strokeDashoffset={evRightPlate.strokeDashoffset}
        />

        {/* Left & Right Gothic Pointed-Arch Copperplate Wing Triptychs */}
        <GothicCopperplateWing side="left" frame={frame} t={t} uid={uid} />
        <GothicCopperplateWing side="right" frame={frame} t={t} uid={uid} />
      </svg>

      {/* Center Christological Sovereignty Typography inside SafeBox */}
      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "36px 54px",
        }}
      >
        {/* GEIST_MONO Renaissance Plate Kicker (>= 22px) */}
        <KerningSettle delay={4} duration={24} fromEm={0.28} toEm={0.22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontVariationSettings: '"wght" 500',
              fontSize: 22,
              lineHeight: 1.1,
              color: PRT18_PALETTE.copperFoil,
              textTransform: "uppercase",
              marginBottom: 18,
            }}
          >
            TABVLA · APOCALYPSIS · I.VIII
          </div>
        </KerningSettle>

        {/* Polytonic Greek (τὸ Ἄλφα καὶ τὸ Ὦ) Engraved Copper Medallion Cartouche */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "8px 26px",
            border: `1.5px solid ${PRT18_PALETTE.copperFoil}`,
            outline: `1px solid ${PRT18_PALETTE.verdigris}`,
            outlineOffset: 4,
            background: "rgba(42, 31, 26, 0.52)",
            marginBottom: 24,
            opacity: sealP,
            transform: `scale(${0.92 + 0.08 * sealP})`,
          }}
        >
          <span style={{ color: PRT18_PALETTE.copperFoil, fontSize: 18 }}>❖</span>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GREEK,
              fontWeight: 700,
              fontSize: 28,
              lineHeight: 1.15,
              color: PRT18_PALETTE.burinRag,
              letterSpacing: "0.04em",
            }}
          >
            τὸ <span style={{ color: PRT18_PALETTE.copperFoil }}>Ἄλφα</span> καὶ τὸ{" "}
            <span style={{ color: PRT18_PALETTE.copperFoil }}>Ὦ</span>
          </span>
          <span style={{ color: PRT18_PALETTE.copperFoil, fontSize: 18 }}>❖</span>
        </div>

        {/* ZODIAK (wght 380 true italic + wght 650 upright) in Copper Foil + GPU_FX.shine */}
        <GpuLayer
          width={918}
          height={152}
          effects={[
            GPU_FX.shine({
              progress: shinePos,
              angle: 26,
              haloIntensity: 0.24,
              coreIntensity: 0.35,
            }),
          ]}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 18,
          }}
        >
          <BaselineGlide delay={10} duration={24}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.ZODIAK,
                fontStyle: "italic",
                fontVariationSettings: '"wght" 380',
                fontSize: 38,
                lineHeight: 1.15,
                color: PRT18_PALETTE.burinRag,
                marginBottom: 4,
              }}
            >
              “I am the
            </div>
          </BaselineGlide>

          <BaselineGlide delay={16} duration={28}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.ZODIAK,
                fontStyle: "normal",
                fontVariationSettings: '"wght" 650',
                fontSize: 68,
                lineHeight: 1.12,
                letterSpacing: "-0.012em",
              }}
            >
              <MetallicFoilText metal="copper">
                Alpha and the Omega,
              </MetallicFoilText>
              <span style={{ color: PRT18_PALETTE.burinRag }}>”</span>
            </div>
          </BaselineGlide>
        </GpuLayer>

        {/* ZODIAK True Italic wght 380 Throne-Room Clause (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.ZODIAK,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 380',
            fontSize: 32,
            lineHeight: 1.38,
            color: PRT18_PALETTE.burinRag,
            maxWidth: 820,
            opacity: clauseP * 0.9,
            transform: `translateY(${(1 - clauseP) * 16}px)`,
          }}
        >
          says the Lord God, who is and who was
          <br />
          and who is to come, the Almighty.
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #19 · PRT-19-Washi-Sumi-Beatitudes
// Matthew 5:4 · Japanese Kozo Washi paper ground (#F2EDE2) with procedural
// mulberry fibers; expressive tapered sumi-e ensō-arc / vertical calligraphy
// brushstroke sweeping down left outer wing (x ∈ [110, 365], 0–1.5s) with
// React.useId()-isolated <feTurbulence> + <feDisplacementMap> blooming an 18px
// wet capillary ink halo before arresting dry at 1.6s; INSTRUMENT_SERIF (72px)
// + GAMBETTA italic (54px) LuminanceWave + 52×52px #C83223 cinnabar hanko seal.
// ═══════════════════════════════════════════════════════════════════════════════

const PRT19_PALETTE = {
  kozoWashi: "#F2EDE2",
  sumiCore: "#161719",
  midWash: "#595C60",
  capillaryFeather: "#BDB8AE",
  cinnabarSeal: "#C83223",
} as const;

export const Prt19WashiSumiBeatitudes: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Procedural mulberry (kozo) bark & bast fiber inclusions in paper stock (concentrated in wings)
  const kozoFibers = React.useMemo(() => {
    return Array.from({ length: 108 }, (_, i) => {
      const s = 1900 + i * 29;
      const inWing = i < 84;
      let x: number;
      if (inWing) {
        x = i % 2 === 0 ? 28 + pr(s + 1) * 384 : 1488 + pr(s + 1) * 384;
      } else {
        x = 450 + pr(s + 1) * 1000;
      }
      const y = 22 + pr(s + 2) * (WALL_H - 44);
      const len = 11 + pr(s + 3) * 24;
      const ang = pr(s + 4) * TAU;
      const bend = (pr(s + 5) - 0.5) * 11;
      const x2 = x + Math.cos(ang) * len;
      const y2 = y + Math.sin(ang) * len;
      const cx = (x + x2) * 0.5 - Math.sin(ang) * bend;
      const cy = (y + y2) * 0.5 + Math.cos(ang) * bend;
      return {
        d: `M ${x.toFixed(1)} ${y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        stroke: i % 5 === 0 ? PRT19_PALETTE.midWash : PRT19_PALETTE.capillaryFeather,
        width: 0.65 + pr(s + 6) * 0.75,
        opacity: inWing ? 0.24 + pr(s + 7) * 0.26 : 0.12,
      };
    });
  }, []);

  // 0–1.5s (frames 0..45): Expressive sumi-e vertical / ensō-arc brushstroke sweep
  const strokeSweepP = interpolate(frame, [2, 45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.2, 0.88, 0.3, 1),
  });

  // 0.1s–1.6s (frames 3..48): Wet capillary bleed blooms 18px into mulberry fibers,
  // then ARRESTS COMPLETELY DRY at 1.6s (frame >= 48 -> constant values = zero SVG filter flicker!)
  const wetBleedP =
    frame >= 48
      ? 1
      : easeOutCubic(clamp01((frame - 3) / 45));

  // Displacement scale blooms up to 24 (~18px radial capillary feather) & locks dry at 1.6s
  const outerDispScale = Number((3.0 + 21.0 * wetBleedP).toFixed(2));
  const midDispScale = Number((2.0 + 11.5 * wetBleedP).toFixed(2));
  const outerBlurStd = Number((0.9 + 3.4 * wetBleedP).toFixed(2));
  const midBlurStd = Number((0.4 + 1.4 * wetBleedP).toFixed(2));

  // Spine path down left outer wing (strictly inside x ∈ [110, 365])
  const sumiSpineD =
    "M 298 60 C 198 102, 144 214, 160 344 C 176 458, 232 550, 314 632";
  const spineReveal = evolvePath(clamp01(strokeSweepP), sumiSpineD);

  // Sculpted variable-width tapered calligraphy brush silhouette around the spine
  const sumiBodySilhouetteD =
    "M 314 74 C 330 82, 318 106, 286 118 C 222 142, 184 228, 194 338 C 204 442, 248 526, 312 602 C 296 608, 274 592, 246 562 C 178 488, 134 398, 132 302 C 130 192, 188 96, 282 68 C 296 64, 308 68, 314 74 Z";

  // Kasure ("flying white" dry-brush bristle split tails at bottom of stroke, x ∈ [238, 326])
  const kasureTails = [
    "M 226 516 C 254 556, 282 588, 316 616",
    "M 212 508 C 242 552, 270 586, 302 622",
    "M 200 502 C 228 548, 258 584, 288 624",
    "M 238 518 C 266 554, 294 582, 324 606",
  ];

  // 2.4–3.1s (frames 72..93): 52×52px Cinnabar Woodblock Chop Seal stamping into lower-right of SafeBox
  const hankoPress = interpolate(frame, [72, 86], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.18, 0.94, 0.28, 1),
  });
  const hankoScale = 1.16 - 0.16 * hankoPress;

  // Subtle gallery light breath across the right wing wash
  const galleryBreath = 0.88 + 0.12 * Math.sin(TAU * t);

  return (
    <AbsoluteFill
      style={{
        background: PRT19_PALETTE.kozoWashi,
        overflow: "hidden",
      }}
    >
      {/* Subtle Bamboo Sugeta Screen Laid-Lines on Kozo Washi */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent 11px, rgba(189, 184, 174, 0.18) 12px)`,
          pointerEvents: "none",
        }}
      />

      {/* Washi Mulberry Fibers + Wet Sumi-e Capillary Brushstroke Diffusion */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          {/* Isolated zero-flicker capillary diffusion filters (static feTurbulence lattice!) */}
          <filter
            id={`${uid}-sumi-capillary-outer`}
            x="-25%"
            y="-12%"
            width="150%"
            height="124%"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.044 0.062"
              numOctaves={4}
              seed={19}
              result="kozoGrain"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="kozoGrain"
              scale={outerDispScale}
              xChannelSelector="R"
              yChannelSelector="G"
              result="feathered"
            />
            <feGaussianBlur
              in="feathered"
              stdDeviation={outerBlurStd}
            />
          </filter>

          <filter
            id={`${uid}-sumi-capillary-mid`}
            x="-20%"
            y="-10%"
            width="140%"
            height="120%"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.058 0.075"
              numOctaves={3}
              seed={47}
              result="midGrain"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="midGrain"
              scale={midDispScale}
              xChannelSelector="R"
              yChannelSelector="G"
              result="midFeathered"
            />
            <feGaussianBlur
              in="midFeathered"
              stdDeviation={midBlurStd}
            />
          </filter>

          <filter
            id={`${uid}-sumi-core-edge`}
            x="-10%"
            y="-6%"
            width="120%"
            height="112%"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.09"
              numOctaves={2}
              seed={11}
              result="coreGrain"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="coreGrain"
              scale={3.2}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>

          {/* Progressive stroke sweep mask along the brushstroke spine */}
          <mask id={`${uid}-sumi-sweep-mask`}>
            <path
              d={sumiSpineD}
              fill="none"
              stroke="rgb(254, 254, 254)"
              strokeWidth={164}
              strokeLinecap="round"
              strokeDasharray={spineReveal.strokeDasharray}
              strokeDashoffset={spineReveal.strokeDashoffset}
            />
          </mask>
        </defs>

        {/* Procedural Mulberry Kozo Fiber Inclusions */}
        {kozoFibers.map((f, idx) => (
          <path
            key={`kf-${idx}`}
            d={f.d}
            fill="none"
            stroke={f.stroke}
            strokeWidth={f.width}
            opacity={f.opacity}
            strokeLinecap="round"
          />
        ))}

        {/* Whisper-light counter-poise dry wash arc in far-right outer wing (x ∈ [1650, 1815]) */}
        <path
          d="M 1720 128 C 1784 242, 1788 446, 1704 576"
          fill="none"
          stroke={PRT19_PALETTE.capillaryFeather}
          strokeWidth={22}
          strokeLinecap="round"
          opacity={0.22 * wetBleedP * galleryBreath}
          filter={`url(#${uid}-sumi-capillary-outer)`}
        />

        {/* Left Wing Expressive Sumi-e Brushstroke (x ∈ [110, 365]) */}
        {strokeSweepP > 0.002 && (
          <g mask={`url(#${uid}-sumi-sweep-mask)`}>
            {/* 1. Wet Capillary Feather Halo (#BDB8AE blooming 18px into kozo fibers) */}
            <g
              filter={`url(#${uid}-sumi-capillary-outer)`}
              opacity={0.82 * (0.25 + 0.75 * wetBleedP)}
            >
              <path
                d={sumiBodySilhouetteD}
                fill={PRT19_PALETTE.capillaryFeather}
                stroke={PRT19_PALETTE.capillaryFeather}
                strokeWidth={18 * wetBleedP}
                strokeLinejoin="round"
              />
            </g>

            {/* 2. Mid-Dilution Sumi Wash (#595C60) */}
            <g
              filter={`url(#${uid}-sumi-capillary-mid)`}
              opacity={0.74 * (0.35 + 0.65 * wetBleedP)}
            >
              <path
                d={sumiBodySilhouetteD}
                fill={PRT19_PALETTE.midWash}
                stroke={PRT19_PALETTE.midWash}
                strokeWidth={7.5 * wetBleedP}
                strokeLinejoin="round"
              />
            </g>

            {/* 3. Deep Carbon Sumi Core (#161719) + Kasure Bristle Split Filaments */}
            <g filter={`url(#${uid}-sumi-core-edge)`}>
              <path d={sumiBodySilhouetteD} fill={PRT19_PALETTE.sumiCore} />
              {kasureTails.map((kd, kIdx) => (
                <path
                  key={`ks-${kIdx}`}
                  d={kd}
                  fill="none"
                  stroke={PRT19_PALETTE.sumiCore}
                  strokeWidth={2.4 - kIdx * 0.35}
                  strokeLinecap="round"
                  opacity={0.88 - kIdx * 0.12}
                />
              ))}
            </g>
          </g>
        )}
      </svg>

      {/* SafeBox Typography + 52×52px Cinnabar Woodblock Chop Seal */}
      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "44px 64px",
        }}
      >
        {/* SWITZER Reference Kicker (>= 22px) */}
        <KerningSettle delay={4} duration={24} fromEm={0.28} toEm={0.22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SWITZER,
              fontVariationSettings: '"wght" 500',
              fontSize: 22,
              lineHeight: 1.1,
              color: PRT19_PALETTE.midWash,
              textTransform: "uppercase",
              marginBottom: 26,
            }}
          >
            MATTHEW 5:4 · THE BEATITUDES
          </div>
        </KerningSettle>

        {/* INSTRUMENT_SERIF (72px, #161719) Declaration */}
        <BaselineGlide delay={10} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.INSTRUMENT_SERIF,
              fontWeight: 400,
              fontSize: 72,
              lineHeight: 1.12,
              letterSpacing: "-0.012em",
              color: PRT19_PALETTE.sumiCore,
              marginBottom: 14,
            }}
          >
            Blessed are those who mourn,
          </div>
        </BaselineGlide>

        {/* GAMBETTA True Italic (54px) LuminanceWave Resolution */}
        <LuminanceWave
          text="for they shall be comforted."
          delay={24}
          framesPerWord={6}
          baseOpacity={0.44}
          baseColor={PRT19_PALETTE.midWash}
          highlightColor={PRT19_PALETTE.sumiCore}
          accentWord="comforted"
          accentColor={PRT19_PALETTE.sumiCore}
          style={{
            fontFamily: FOUNDRY_FONTS.GAMBETTA,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 460',
            fontSize: 54,
            lineHeight: 1.2,
          }}
        />

        {/* Subtle Sumi Hairline Divider */}
        <div
          style={{
            width: Math.round(140 * easeOutCubic((frame - 34) / 28)),
            height: 1.5,
            background: PRT19_PALETTE.capillaryFeather,
            marginTop: 34,
          }}
        />

        {/* 52×52px Authentic Carved #C83223 Cinnabar Woodblock Chop Seal (2.4–3.1s) */}
        {hankoPress > 0.01 && (
          <div
            style={{
              position: "absolute",
              right: 56,
              bottom: 34,
              width: 52,
              height: 52,
              opacity: hankoPress,
              transform: `scale(${hankoScale.toFixed(4)}) rotate(-1.6deg)`,
              transformOrigin: "center center",
              pointerEvents: "none",
            }}
          >
            <svg width={52} height={52} viewBox="0 0 52 52">
              <defs>
                <filter id={`${uid}-hanko-wood`} x="-8%" y="-8%" width="116%" height="116%">
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.45"
                    numOctaves={2}
                    seed={83}
                    result="chopGrain"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="chopGrain"
                    scale={1.3}
                    xChannelSelector="R"
                    yChannelSelector="G"
                  />
                </filter>
              </defs>
              <g filter={`url(#${uid}-hanko-wood)`}>
                {/* Carved Vermilion Paste Block */}
                <rect
                  x={2}
                  y={2}
                  width={48}
                  height={48}
                  rx={3.5}
                  fill={PRT19_PALETTE.cinnabarSeal}
                />
                {/* Inner Negative-Relief Seal Border */}
                <rect
                  x={5.5}
                  y={5.5}
                  width={41}
                  height={41}
                  rx={1.5}
                  fill="none"
                  stroke={PRT19_PALETTE.kozoWashi}
                  strokeWidth={1.6}
                />
                {/* Authentic 2-Column Carved Seal-Script Geometry ("Comfort / Peace") */}
                <line
                  x1={26}
                  y1={6}
                  x2={26}
                  y2={46}
                  stroke={PRT19_PALETTE.kozoWashi}
                  strokeWidth={1.5}
                />
                {/* Right Seal Column */}
                <path
                  d="M 31 12 L 42 12 M 36.5 9 L 36.5 24 M 31 19 L 42 19 M 31 28 L 42 28 L 42 40 L 31 40 Z M 36.5 28 L 36.5 40"
                  fill="none"
                  stroke={PRT19_PALETTE.kozoWashi}
                  strokeWidth={1.9}
                  strokeLinecap="square"
                />
                {/* Left Seal Column */}
                <path
                  d="M 10 13 L 21 13 L 21 22 L 10 22 Z M 15.5 22 L 15.5 41 M 10 30 L 21 30 M 10 40 L 21 40"
                  fill="none"
                  stroke={PRT19_PALETTE.kozoWashi}
                  strokeWidth={1.9}
                  strokeLinecap="square"
                />
                {/* Washi Fiber Dry-Paste Speckles */}
                <circle cx={12} cy={8.5} r={0.9} fill={PRT19_PALETTE.kozoWashi} opacity={0.75} />
                <circle cx={40} cy={43.5} r={0.8} fill={PRT19_PALETTE.kozoWashi} opacity={0.7} />
                <circle cx={23} cy={35} r={0.75} fill={PRT19_PALETTE.kozoWashi} opacity={0.65} />
              </g>
            </svg>
          </div>
        )}
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #20 · PRT-20-Qumran-Palimpsest-Scroll
// Isaiah 53:5 / Isaiah 40:8 · Authentic Dead Sea Scroll (1QIsaᵃ Great Isaiah
// Scroll) goat-parchment folio (#D8C39E): organic scorched cave deckle edges
// (#5A3E26), vertical hand-sewn flax-thread column seam stitches at x = 412 and
// x = 1488, 14%-opacity scraped palimpsest ghost Hebrew columns in outer wings
// (x < 395, x > 1505), dry-point bone-stylus horizontal rulings (0–1.0s),
// authentic Qumran top-ruled hanging RTL HEBREW (וּבַחֲבֻרָתוֹ נִרְפָּא־לָנוּ)
// hanging right beneath the stylus ruling line + #9E3922 red-ochre scribal mark
// + ERODE (wght 520 upright + true italic, #261A12 >= 9.8:1 contrast).
// ═══════════════════════════════════════════════════════════════════════════════

const PRT20_PALETTE = {
  goatVellum: "#D8C39E",
  scorchedEdge: "#5A3E26",
  palimpsestGhost: "#A78E69",
  ironGallInk: "#261A12",
  redOchreSign: "#9E3922",
} as const;

const LEFT_PALIMPSEST_LINES = [
  "קוֹל אוֹמֵר קְרָא וְאָמַר מָה אֶקְרָא",
  "כָּל־הַבָּשָׂר חָצִיר וְכָל־חַסְדּוֹ",
  "כְּצִיץ הַשָּׂדֶה יָבֵשׁ חָצִיר נָבֵל צִיץ",
  "כִּי רוּחַ יְהוָה נָשְׁבָה בּוֹ אָכֵן",
  "חָצִיר הָעָם יָבֵשׁ חָצִיר נָבֵל צִיץ",
  "וּדְבַר־אֱלֹהֵינוּ יָקוּם לְעוֹלָם",
  "עַל הַר־גָּבֹהַ עֲלִי־לָךְ מְבַשֶּׂרֶת",
];

const RIGHT_PALIMPSEST_LINES = [
  "נִבְזֶה וַחֲדַל אִישִׁים אִישׁ מַכְאֹבוֹת",
  "וִידוּעַ חֹלִי וּכְמַסְתֵּר פָּנִים מִמֶּנּוּ",
  "אָכֵן חֳלָיֵנוּ הוּא נָשָׂא וּמַכְאֹבֵינוּ",
  "סְבָלָם וַאֲנַחְנוּ חֲשַׁבְנֻהוּ נָגוּעַ",
  "מֻכֵּה אֱלֹהִים וּמְעֻנֶּה וְהוּא מְחֹלָל",
  "מִפְּשָׁעֵנוּ מְדֻכָּא מֵעֲוֹנֹתֵינוּ",
  "מוּסַר שְׁלוֹמֵנוּ עָלָיו וּבַחֲבֻרָתוֹ",
];

export const Prt20QumranPalimpsestScroll: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Deterministic organic Qumran Cave 1 scorched deckle parchment contour
  // Strictly stays near outer perimeter (top y ~ 14..28, bottom y ~ 672..686,
  // left x ~ 14..32, right x ~ 1868..1886) so SafeBox [437..1463] × [70..630] is 100% pure vellum!
  const { scorchedOuterPath, vellumInnerPath } = React.useMemo(() => {
    const buildContour = (insetPx: number) => {
      const pts: [number, number][] = [];
      const stepsTop = 120;
      const stepsSide = 52;

      // Top edge (left -> right)
      for (let i = 0; i <= stepsTop; i++) {
        const u = i / stepsTop;
        const x = 18 + u * (WALL_W - 36);
        const inWingNotch =
          (Math.abs(u - 0.16) < 0.035 ? (1 - Math.abs(u - 0.16) / 0.035) * 14 : 0) +
          (Math.abs(u - 0.86) < 0.03 ? (1 - Math.abs(u - 0.86) / 0.03) * 12 : 0);
        const n =
          noise2D("q-top-1", u * 9.5, 0.4) * 6.5 +
          noise2D("q-top-2", u * 32.0, 1.7) * 2.4;
        const y = 16 + insetPx + Math.max(0, n) + inWingNotch;
        pts.push([x, y]);
      }

      // Right edge (top -> bottom)
      for (let i = 1; i <= stepsSide; i++) {
        const v = i / stepsSide;
        const y = 18 + v * (WALL_H - 36);
        const n =
          noise2D("q-right-1", v * 6.5, 2.3) * 7.5 +
          noise2D("q-right-2", v * 22.0, 4.1) * 2.5;
        const x = WALL_W - 16 - insetPx - Math.max(0, n);
        pts.push([x, y]);
      }

      // Bottom edge (right -> left)
      for (let i = 1; i <= stepsTop; i++) {
        const u = 1 - i / stepsTop;
        const x = 18 + u * (WALL_W - 36);
        const inWingNotch =
          (Math.abs(u - 0.11) < 0.032 ? (1 - Math.abs(u - 0.11) / 0.032) * 13 : 0) +
          (Math.abs(u - 0.89) < 0.036 ? (1 - Math.abs(u - 0.89) / 0.036) * 15 : 0);
        const n =
          noise2D("q-bot-1", u * 10.2, 5.1) * 6.8 +
          noise2D("q-bot-2", u * 34.0, 6.4) * 2.4;
        const y = WALL_H - 16 - insetPx - Math.max(0, n) - inWingNotch;
        pts.push([x, y]);
      }

      // Left edge (bottom -> top)
      for (let i = 1; i < stepsSide; i++) {
        const v = 1 - i / stepsSide;
        const y = 18 + v * (WALL_H - 36);
        const n =
          noise2D("q-left-1", v * 6.8, 7.9) * 7.5 +
          noise2D("q-left-2", v * 21.0, 9.2) * 2.5;
        const x = 16 + insetPx + Math.max(0, n);
        pts.push([x, y]);
      }

      return `M ${pts.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join(" L ")} Z`;
    };

    return {
      scorchedOuterPath: buildContour(0),
      vellumInnerPath: buildContour(5.5),
    };
  }, []);

  // Precompute vertical hand-sewn flax-thread column seam stitches at x = 412 and x = 1488
  const seamStitches = React.useMemo(() => {
    const buildSeam = (seamX: number, seedBase: number) => {
      return Array.from({ length: 17 }, (_, i) => {
        const s = seedBase + i * 19;
        const yTop = 58 + i * 35.5;
        const dx = 6.5 + (pr(s + 1) - 0.5) * 1.6;
        const dy = 13.5 + (pr(s + 2) - 0.5) * 2.0;
        const xL = seamX - dx;
        const xR = seamX + dx;
        const yB = yTop + dy;
        return {
          xL,
          xR,
          yTop,
          yB,
          d: `M ${xL.toFixed(1)} ${yTop.toFixed(1)} Q ${seamX.toFixed(1)} ${(
            yTop +
            dy * 0.35
          ).toFixed(1)} ${xR.toFixed(1)} ${yB.toFixed(1)}`,
          crossD: `M ${xR.toFixed(1)} ${(yTop + 2).toFixed(1)} L ${xL.toFixed(1)} ${(
            yB - 2
          ).toFixed(1)}`,
        };
      });
    };
    return {
      left: buildSeam(412, 2010),
      right: buildSeam(1488, 2090),
    };
  }, []);

  // 0–1.0s (frames 0..30): Dry-point bone-stylus horizontal rulings & vertical flax stitches
  const stylusRulingP = easeOutCubic(clamp01(frame / 30));
  // Draw dry-point stylus ruling right-to-left (M 860 -> L 20)
  const mainStylusRuleD = "M 852 16.5 L 24 16.5";
  const evMainRule = evolvePath(stylusRulingP, mainStylusRuleD);

  const lowerStylusRuleD = "M 780 6 L 60 6";
  const evLowerRule = evolvePath(easeOutCubic(clamp01((frame - 8) / 28)), lowerStylusRuleD);

  // 0.7–2.2s (frames 20..66): Right-to-left Hebrew ink reveal
  const hebrewRevealP = interpolate(frame, [18, 64], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.2, 0.86, 0.32, 1),
  });
  const leftInsetPct = ((1 - hebrewRevealP) * 100).toFixed(2);

  // 1.1–2.0s (frames 33..60): #9E3922 Red-Ochre 1QIsaᵃ Scribal Margin Sign
  const ochreSignP = easeOutCubic(clamp01((frame - 32) / 28));
  const scribalHookD = "M 8 18 L 36 18 C 42 18, 42 36, 30 40 L 18 42";
  const evScribalHook = evolvePath(ochreSignP, scribalHookD);

  // Warm Judean oil-lamp raking glow breathing gently across outer leather grain
  const lampBreath = 0.5 + 0.5 * Math.sin(TAU * t);

  const clauseP = easeOutCubic((frame - 36) / 30);

  return (
    <AbsoluteFill
      style={{
        background: PRT20_PALETTE.ironGallInk,
        overflow: "hidden",
      }}
    >
      {/* Aged Qumran Goat Vellum Folio + Scorched Cave Deckle Edges + Flax Seam Stitches */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <clipPath id={`${uid}-vellum-clip`}>
            <path d={vellumInnerPath} />
          </clipPath>
          <radialGradient
            id={`${uid}-oil-lamp`}
            cx={`${(50 + Math.sin(TAU * t) * 4).toFixed(2)}%`}
            cy="46%"
            r="64%"
          >
            <stop offset="0%" stopColor={PRT20_PALETTE.goatVellum} stopOpacity="0" />
            <stop offset="68%" stopColor={PRT20_PALETTE.palimpsestGhost} stopOpacity="0.16" />
            <stop offset="100%" stopColor={PRT20_PALETTE.scorchedEdge} stopOpacity="0.44" />
          </radialGradient>
          <filter id={`${uid}-vellum-pores`} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.065"
              numOctaves={3}
              seed={53}
              result="leatherNoise"
            />
            <feColorMatrix
              in="leatherNoise"
              type="matrix"
              values="0 0 0 0 0.35  0 0 0 0 0.24  0 0 0 0 0.15  0 0 0 0.08 0"
            />
          </filter>
        </defs>

        {/* Scorched Cave-Jar Oxidized Outer Parchment Lip (#5A3E26) */}
        <path d={scorchedOuterPath} fill={PRT20_PALETTE.scorchedEdge} />

        {/* Main Tanned Goat Vellum Sheet (#D8C39E) */}
        <path d={vellumInnerPath} fill={PRT20_PALETTE.goatVellum} />

        <g clipPath={`url(#${uid}-vellum-clip)`}>
          {/* Subtle follicle grain & warm oil-lamp peripheral vignette (keeps SafeBox >= 9.5:1!) */}
          <rect
            x={0}
            y={0}
            width={WALL_W}
            height={WALL_H}
            filter={`url(#${uid}-vellum-pores)`}
            opacity={0.75}
          />
          <rect
            x={0}
            y={0}
            width={WALL_W}
            height={WALL_H}
            fill={`url(#${uid}-oil-lamp)`}
            opacity={0.78 + 0.14 * lampBreath}
          />

          {/* Faint Dry-Point Bone-Stylus Rulings in Left & Right Outer Palimpsest Wings */}
          {Array.from({ length: 7 }, (_, rIdx) => {
            const ry = 122 + rIdx * 72;
            return (
              <g key={`wr-${rIdx}`} opacity={0.28 * stylusRulingP}>
                <line
                  x1={56}
                  y1={ry}
                  x2={384}
                  y2={ry}
                  stroke={PRT20_PALETTE.palimpsestGhost}
                  strokeWidth={1.2}
                />
                <line
                  x1={1516}
                  y1={ry}
                  x2={1844}
                  y2={ry}
                  stroke={PRT20_PALETTE.palimpsestGhost}
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          {/* Vertical Sheet Join Creases at x = 412 and x = 1488 */}
          <line
            x1={412}
            y1={20}
            x2={412}
            y2={680}
            stroke={PRT20_PALETTE.scorchedEdge}
            strokeWidth={1.8}
            opacity={0.46}
          />
          <line
            x1={413.5}
            y1={20}
            x2={413.5}
            y2={680}
            stroke={PRT20_PALETTE.palimpsestGhost}
            strokeWidth={1.1}
            opacity={0.55}
          />
          <line
            x1={1488}
            y1={20}
            x2={1488}
            y2={680}
            stroke={PRT20_PALETTE.scorchedEdge}
            strokeWidth={1.8}
            opacity={0.46}
          />
          <line
            x1={1489.5}
            y1={20}
            x2={1489.5}
            y2={680}
            stroke={PRT20_PALETTE.palimpsestGhost}
            strokeWidth={1.1}
            opacity={0.55}
          />

          {/* Hand-Sewn Flax-Thread Column Seam Stitches (0–1.0s) at x = 412 & x = 1488 */}
          {[...seamStitches.left, ...seamStitches.right].map((st, idx) => {
            const rowIdx = idx % 17;
            const sp = easeOutCubic(clamp01((frame - rowIdx * 1.1) / 14));
            if (sp <= 0.01) return null;
            const ev = evolvePath(sp, st.d);
            return (
              <g key={`st-${idx}`} opacity={sp}>
                {/* Awl pinhole punctures */}
                <circle cx={st.xL} cy={st.yTop} r={1.55} fill={PRT20_PALETTE.scorchedEdge} />
                <circle cx={st.xR} cy={st.yB} r={1.55} fill={PRT20_PALETTE.scorchedEdge} />
                {/* Under-cross thread shadow */}
                <path
                  d={st.crossD}
                  fill="none"
                  stroke={PRT20_PALETTE.palimpsestGhost}
                  strokeWidth={1.4}
                  strokeLinecap="round"
                  opacity={0.62}
                />
                {/* Primary twisted flax stitch cord */}
                <path
                  d={st.d}
                  fill="none"
                  stroke={PRT20_PALETTE.scorchedEdge}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  opacity={0.42}
                  strokeDasharray={ev.strokeDasharray}
                  strokeDashoffset={ev.strokeDashoffset}
                />
                <path
                  d={st.d}
                  fill="none"
                  stroke={PRT20_PALETTE.goatVellum}
                  strokeWidth={1.65}
                  strokeLinecap="round"
                  strokeDasharray={ev.strokeDasharray}
                  strokeDashoffset={ev.strokeDashoffset}
                />
              </g>
            );
          })}
        </g>

        {/* Scorched Edge Inner Char Accent */}
        <path
          d={vellumInnerPath}
          fill="none"
          stroke={PRT20_PALETTE.scorchedEdge}
          strokeWidth={2.2}
          opacity={0.72}
        />
      </svg>

      {/* Faint 14%-Opacity Scraped Palimpsest Ghost Hebrew Columns in Outer Wings (x < 395, x > 1505) */}
      <div
        style={{
          position: "absolute",
          left: 62,
          top: 112,
          width: 320,
          pointerEvents: "none",
          textAlign: "right",
          direction: "rtl",
        }}
      >
        {LEFT_PALIMPSEST_LINES.map((line, idx) => (
          <div
            key={`lp-${idx}`}
            style={{
              height: 72,
              fontFamily: FOUNDRY_FONTS.HEBREW,
              fontWeight: 700,
              fontSize: 19,
              lineHeight: 1.0,
              paddingTop: 5,
              color: PRT20_PALETTE.ironGallInk,
              opacity: 0.14,
              whiteSpace: "nowrap",
              overflow: "hidden",
            }}
          >
            <bdi dir="rtl">{line}</bdi>
          </div>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          left: 1518,
          top: 112,
          width: 320,
          pointerEvents: "none",
          textAlign: "right",
          direction: "rtl",
        }}
      >
        {RIGHT_PALIMPSEST_LINES.map((line, idx) => (
          <div
            key={`rp-${idx}`}
            style={{
              height: 72,
              fontFamily: FOUNDRY_FONTS.HEBREW,
              fontWeight: 700,
              fontSize: 19,
              lineHeight: 1.0,
              paddingTop: 5,
              color: PRT20_PALETTE.ironGallInk,
              opacity: 0.14,
              whiteSpace: "nowrap",
              overflow: "hidden",
            }}
          >
            <bdi dir="rtl">{line}</bdi>
          </div>
        ))}
      </div>

      {/* Central Column XLI / XLIV Folio Typography inside SafeBox */}
      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "36px 56px",
        }}
      >
        {/* GEIST_MONO Scroll Apparatus Kicker (>= 22px) */}
        <KerningSettle delay={3} duration={24} fromEm={0.26} toEm={0.2}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontVariationSettings: '"wght" 500',
              fontSize: 22,
              lineHeight: 1.1,
              color: PRT20_PALETTE.scorchedEdge,
              marginBottom: 24,
            }}
          >
            1QIsaᵃ · COL. XLIV · ISAIAH 53:5
          </div>
        </KerningSettle>

        {/* Dry-Point Bone-Stylus Ruling + Authentic Qumran Top-Ruled Hanging RTL Hebrew */}
        <div
          style={{
            position: "relative",
            width: 880,
            height: 78,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            marginBottom: 24,
          }}
        >
          {/* Bone-Stylus Horizontal Ruling Scored at y = 17px (exact top roof-bar of 50px Frank Ruhl Libre!) */}
          <svg
            width={880}
            height={78}
            viewBox="0 0 880 78"
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            {/* Debossed vellum highlight just beneath stylus groove */}
            <path
              d="M 852 18.6 L 24 18.6"
              fill="none"
              stroke={PRT20_PALETTE.palimpsestGhost}
              strokeWidth={1.6}
              opacity={0.68}
              strokeDasharray={evMainRule.strokeDasharray}
              strokeDashoffset={evMainRule.strokeDashoffset}
            />
            {/* Crisp bone-stylus scored furrow along top roof-bar of Hebrew letters */}
            <path
              d={mainStylusRuleD}
              fill="none"
              stroke={PRT20_PALETTE.scorchedEdge}
              strokeWidth={1.35}
              opacity={0.82}
              strokeDasharray={evMainRule.strokeDasharray}
              strokeDashoffset={evMainRule.strokeDashoffset}
            />
            {/* Vertical column guide ticks at margins of central column */}
            <line
              x1={846}
              y1={6}
              x2={846}
              y2={68}
              stroke={PRT20_PALETTE.palimpsestGhost}
              strokeWidth={1.1}
              opacity={0.55 * stylusRulingP}
            />
            <line
              x1={30}
              y1={6}
              x2={30}
              y2={68}
              stroke={PRT20_PALETTE.palimpsestGhost}
              strokeWidth={1.1}
              opacity={0.55 * stylusRulingP}
            />

            {/* #9E3922 Red-Ochre 1QIsaᵃ Scribal Margin Sign & Supralinear Triad Dots */}
            {ochreSignP > 0.01 && (
              <g transform="translate(794 16)" opacity={ochreSignP}>
                <path
                  d={scribalHookD}
                  fill="none"
                  stroke={PRT20_PALETTE.redOchreSign}
                  strokeWidth={2.3}
                  strokeLinecap="round"
                  strokeDasharray={evScribalHook.strokeDasharray}
                  strokeDashoffset={evScribalHook.strokeDashoffset}
                />
                <circle cx={20} cy={-6} r={2.2} fill={PRT20_PALETTE.redOchreSign} />
                <circle cx={28} cy={-10} r={2.2} fill={PRT20_PALETTE.redOchreSign} />
                <circle cx={36} cy={-6} r={2.2} fill={PRT20_PALETTE.redOchreSign} />
              </g>
            )}
          </svg>

          {/* Hanging RTL Hebrew: positioned at marginTop: 9px so letter roof-bars (~17.4px) hang right beneath y = 16.5px ruling while lamed rises above */}
          <div
            style={{
              position: "relative",
              marginTop: 9,
              clipPath: `inset(-14px 0% -14px ${leftInsetPct}%)`,
            }}
          >
            <bdi
              dir="rtl"
              style={{
                fontFamily: FOUNDRY_FONTS.HEBREW,
                fontWeight: 700,
                fontSize: 50,
                lineHeight: 1.05,
                color: PRT20_PALETTE.ironGallInk,
                letterSpacing: "0.02em",
              }}
            >
              וּבַחֲבֻרָתוֹ נִרְפָּא־לָנוּ
            </bdi>
          </div>
        </div>

        {/* ERODE (wght 520 upright + true italic, #261A12 >= 9.8:1 contrast on #D8C39E) */}
        <BaselineGlide delay={22} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontStyle: "normal",
              fontVariationSettings: '"wght" 520',
              fontSize: 55,
              lineHeight: 1.16,
              letterSpacing: "-0.012em",
              color: PRT20_PALETTE.ironGallInk,
              marginBottom: 4,
            }}
          >
            Pierced for our transgressions,
          </div>
        </BaselineGlide>

        <BaselineGlide delay={29} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 520',
              fontSize: 55,
              lineHeight: 1.16,
              letterSpacing: "-0.01em",
              color: PRT20_PALETTE.ironGallInk,
              marginBottom: 20,
            }}
          >
            and with his wounds we are healed.
          </div>
        </BaselineGlide>

        {/* Lower Dry-Point Stylus Rule + Isaiah 40:8 Preservation Witness (>= 30px) */}
        <svg
          width={840}
          height={14}
          viewBox="0 0 840 14"
          style={{ display: "block", marginBottom: 12, pointerEvents: "none" }}
        >
          <path
            d={lowerStylusRuleD}
            fill="none"
            stroke={PRT20_PALETTE.scorchedEdge}
            strokeWidth={1.15}
            opacity={0.58}
            strokeDasharray={evLowerRule.strokeDasharray}
            strokeDashoffset={evLowerRule.strokeDashoffset}
          />
        </svg>

        <div
          style={{
            fontFamily: FOUNDRY_FONTS.ERODE,
            fontVariationSettings: '"wght" 470',
            fontSize: 30,
            lineHeight: 1.34,
            color: PRT20_PALETTE.ironGallInk,
            opacity: clauseP * 0.9,
            transform: `translateY(${(1 - clauseP) * 14}px)`,
          }}
        >
          The word of our God will stand forever.
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 04A (Designs #18–#20) Anthology Registry Specs ───────────

export const PRINTMAKING_A_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "PRT-18-Durer-Copperplate-Apocalypse",
    world: "W04",
    number: 18,
    title: "Albrecht Dürer Intaglio Copperplate Wing Triptych",
    component: Prt18DurerCopperplateApocalypse,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "PRT-19-Washi-Sumi-Beatitudes",
    world: "W04",
    number: 19,
    title: "Japanese Kozo Washi & Wet Sumi-e Capillary Brushstroke Diffusion",
    component: Prt19WashiSumiBeatitudes,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "PRT-20-Qumran-Palimpsest-Scroll",
    world: "W04",
    number: 20,
    title: "Dead Sea Scroll (1QIsaᵃ) Goat Vellum, Flax Stitches & Hanging RTL Rulings",
    component: Prt20QumranPalimpsestScroll,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
