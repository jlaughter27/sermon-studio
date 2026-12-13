import React from "react";
import { AbsoluteFill } from "remotion";
import rough from "roughjs";
import { DrawPath } from "../../../core/Materials";
import { SafeBox } from "../../../core/SafeBox";
import { WALL_H, WALL_W, clamp01, easeOutExpo, useTimeline } from "../../../core/constants";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

export const ArchitecturalBlueprintMotif: React.FC<{
  kicker?: string;
  headline?: string;
  subtitle?: string;
  showGuides?: boolean;
}> = ({
  kicker = "EPHESIANS 2:20 · CHIEF CORNERSTONE",
  headline = "Built on a Firm Foundation",
  subtitle = "Christ Jesus himself being the cornerstone, in whom the whole structure is joined together.",
  showGuides = false,
}) => {
  const { frame } = useTimeline();
  const drawP = easeOutExpo(clamp01((frame - 4) / 48));
  const detailP = easeOutExpo(clamp01((frame - 22) / 40));

  // Deterministic seeded RoughJS CAD wing blueprints (zero per-frame jitter!)
  const { leftPaths, rightPaths } = React.useMemo(() => {
    const gen = rough.generator();
    const opts = { seed: 77, roughness: 0.9, bowing: 0.8, stroke: "#89b8e6", strokeWidth: 1.5 };
    const lp = [
      ...gen.toPaths(gen.rectangle(64, 150, 290, 400, opts)),
      ...gen.toPaths(gen.line(64, 350, 354, 350, opts)),
      ...gen.toPaths(gen.line(209, 150, 209, 550, opts)),
      ...gen.toPaths(gen.circle(209, 350, 140, opts)),
    ].map((p) => p.d);
    const rp = [
      ...gen.toPaths(gen.rectangle(1546, 150, 290, 400, opts)),
      ...gen.toPaths(gen.polygon([[1691, 185], [1810, 350], [1691, 515], [1572, 350]], opts)),
      ...gen.toPaths(gen.line(1546, 350, 1836, 350, opts)),
    ].map((p) => p.d);
    return { leftPaths: lp, rightPaths: rp };
  }, []);

  const uid = React.useId().replace(/:/g, "");
  const minorId = `bp-minor-${uid}`;
  const majorId = `bp-major-${uid}`;
  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(160deg, #0d223c 0%, #071426 100%)",
        overflow: "hidden",
      }}
    >
      {/* Technical CAD blueprint grid */}
      <svg width={WALL_W} height={WALL_H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <defs>
          <pattern id={minorId} width="25" height="25" patternUnits="userSpaceOnUse">
            <path d="M 25 0 L 0 0 0 25" fill="none" stroke="rgba(142,192,240,0.08)" strokeWidth="0.8" />
          </pattern>
          <pattern id={majorId} width="125" height="125" patternUnits="userSpaceOnUse">
            <rect width="125" height="125" fill={`url(#${minorId})`} />
            <path d="M 125 0 L 0 0 0 125" fill="none" stroke="rgba(142,192,240,0.18)" strokeWidth="1.1" />
          </pattern>
        </defs>
        <rect width={WALL_W} height={WALL_H} fill={`url(#${majorId})`} />

        {/* Self-drawing architectural elevation diagrams in outer 437px wings */}
        {leftPaths.map((d, i) => (
          <DrawPath key={`l-${i}`} d={d} progress={drawP} stroke="#8dc2f2" strokeWidth={1.5} opacity={0.55} />
        ))}
        {rightPaths.map((d, i) => (
          <DrawPath key={`r-${i}`} d={d} progress={drawP} stroke="#8dc2f2" strokeWidth={1.5} opacity={0.55} />
        ))}

        {/* Precision technical callout hairlines framing the center safe zone */}
        <DrawPath d="M 437 92 L 1463 92" progress={detailP} stroke="#ecc978" strokeWidth={1.4} opacity={0.62} spark />
        <DrawPath d="M 437 608 L 1463 608" progress={detailP} stroke="#ecc978" strokeWidth={1.4} opacity={0.62} />

        {/* Cornerstone coordinate stamps */}
        <text x={72} y={134} fill="rgba(182,216,246,0.58)" style={{ font: `500 12px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, letterSpacing: 2 }}>
          SEC 01 · ELEVATION A-A
        </text>
        <text x={1554} y={134} fill="rgba(182,216,246,0.58)" style={{ font: `500 12px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, letterSpacing: 2 }}>
          SCALE 1:100 · CORNERSTONE
        </text>
      </svg>

      <SafeBox showGuides={showGuides} style={{ padding: "0 20px" }}>
        <KerningSettle delay={8} duration={24} fromEm={0.26} toEm={0.18}>
          <div style={{ font: `500 16px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, color: "#ecc978", textTransform: "uppercase", marginBottom: 22 }}>
            {kicker}
          </div>
        </KerningSettle>
        <BaselineGlide delay={18} duration={26}>
          <div style={{ font: `500 74px/1.08 ${FOUNDRY_FONTS.ZODIAK}`, color: "#f5f1e8" }}>
            {headline}
          </div>
        </BaselineGlide>
        <BaselineGlide delay={34} duration={26}>
          <div style={{ font: `400 28px/1.4 ${FOUNDRY_FONTS.SATOSHI}`, color: "#cde0f2", marginTop: 22, maxWidth: 840 }}>
            {subtitle}
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};
