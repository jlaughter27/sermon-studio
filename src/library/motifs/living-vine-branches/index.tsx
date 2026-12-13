import React from "react";
import { AbsoluteFill } from "remotion";
import { DrawPath, OpticalGlow } from "../../../core/Materials";
import { SafeBox } from "../../../core/SafeBox";
import { TAU, WALL_H, WALL_W, clamp01, easeOutExpo, pr, useTimeline } from "../../../core/constants";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, EmphasisBloom, KerningSettle } from "../../primitives/WordMotion";

interface VineBranch {
  d: string;
  depth: number;
  delay: number;
}

function buildWingVines(): VineBranch[] {
  const branches: VineBranch[] = [];
  const grow = (x: number, y: number, angle: number, len: number, depth: number, seed: number, side: number) => {
    if (depth > 3 || len < 26) return;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    const cx = (x + x2) / 2 + Math.sin(angle) * (pr(seed + 1) - 0.5) * len * 0.45;
    const cy = (y + y2) / 2 - Math.cos(angle) * (pr(seed + 2) - 0.5) * len * 0.45;
    // Strictly keep inside left [0..418] or right [1482..1900] wings
    const clampedX2 = side < 0 ? Math.min(418, Math.max(12, x2)) : Math.max(1482, Math.min(1888, x2));
    branches.push({
      d: `M ${x.toFixed(1)} ${y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${clampedX2.toFixed(1)} ${y2.toFixed(1)}`,
      depth,
      delay: 6 + depth * 18 + Math.round(pr(seed + 3) * 14),
    });
    const spread = 0.42 + pr(seed + 4) * 0.25;
    grow(clampedX2, y2, angle - spread, len * 0.72, depth + 1, seed * 13 + 5, side);
    grow(clampedX2, y2, angle + spread, len * 0.72, depth + 1, seed * 17 + 9, side);
  };

  // Left wing organic vine growing up from lower-left
  grow(56, 680, -1.25, 165, 0, 11, -1);
  grow(165, 690, -1.48, 140, 0, 37, -1);
  // Right wing mirrored organic vine
  grow(1844, 680, -Math.PI + 1.25, 165, 0, 53, 1);
  grow(1735, 690, -Math.PI + 1.48, 140, 0, 79, 1);
  return branches;
}

const VINES = buildWingVines();

export const LivingVineBranchesMotif: React.FC<{
  kicker?: string;
  headline?: string;
  subtitle?: string;
  showGuides?: boolean;
}> = ({
  kicker = "JOHN 15:5 · ABIDE IN ME",
  headline = "I Am the Vine",
  subtitle = "Whoever abides in me and I in him, he it is that bears much fruit.",
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const sapPulse = 0.65 + 0.35 * Math.sin(TAU * t * 2);

  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #101713 0%, #080d0a 100%)", overflow: "hidden" }}>
      <OpticalGlow x={210} y={420} radius={320} color="186, 212, 134" intensity={0.14 * sapPulse} />
      <OpticalGlow x={1690} y={420} radius={320} color="186, 212, 134" intensity={0.14 * sapPulse} />

      {/* Recursive living botanical vines strictly in outer 437px wings */}
      <svg width={WALL_W} height={WALL_H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {VINES.map((b, i) => {
          const p = easeOutExpo(clamp01((frame - b.delay) / 34));
          const isLeaf = b.depth >= 2;
          return (
            <DrawPath
              key={i}
              d={b.d}
              progress={p}
              stroke={isLeaf ? "#d8bc74" : "#8fae76"}
              strokeWidth={Math.max(1.2, 4.2 - b.depth * 0.95)}
              opacity={(isLeaf ? 0.65 : 0.8) * (0.82 + 0.18 * sapPulse)}
              spark={b.depth === 1}
              sparkColor="#f7e29c"
            />
          );
        })}
      </svg>

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={8} duration={24} fromEm={0.26} toEm={0.18}>
          <div style={{ font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, color: "#c2d49a", textTransform: "uppercase", marginBottom: 22 }}>
            {kicker}
          </div>
        </KerningSettle>
        <BaselineGlide delay={18} duration={28}>
          <div style={{ font: `500 84px/1.05 ${FOUNDRY_FONTS.ERODE}`, color: "#f5f1e8" }}>
            {headline.split(" ").slice(0, -1).join(" ")}{" "}
            <EmphasisBloom delay={38} duration={20} fromColor="#f5f1e8" toColor="#ecc978">
              {headline.split(" ").slice(-1)[0]}
            </EmphasisBloom>
          </div>
        </BaselineGlide>
        <BaselineGlide delay={36} duration={26}>
          <div style={{ font: `400 29px/1.4 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`, color: "#dde3d5", marginTop: 22, maxWidth: 800 }}>
            {subtitle}
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};
