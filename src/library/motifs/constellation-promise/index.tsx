import React, { useEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { DrawPath, GoldFoilText } from "../../../core/Materials";
import { SafeBox } from "../../../core/SafeBox";
import { SAFE, TAU, WALL_H, WALL_W, clamp01, easeOutExpo, pr, useTimeline } from "../../../core/constants";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

// Golden constellation nodes spanning both outer 437px wings + subtle horizon arc
const LEFT_STARS: [number, number][] = [
  [84, 520],
  [162, 390],
  [248, 430],
  [324, 240],
  [210, 178],
  [124, 260],
];
const RIGHT_STARS: [number, number][] = [
  [1560, 480],
  [1642, 340],
  [1738, 380],
  [1818, 210],
  [1690, 152],
  [1588, 236],
];

const toPath = (pts: [number, number][]) =>
  pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ");

export const ConstellationPromiseMotif: React.FC<{
  kicker?: string;
  headline?: string;
  subtitle?: string;
  showGuides?: boolean;
}> = ({
  kicker = "GENESIS 15:5 · COVENANT PROMISE",
  headline = "Number the Stars",
  subtitle = "Look toward heaven, and number the stars, if you are able to number them.",
  showGuides = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { frame, t } = useTimeline();
  const drawP = easeOutExpo(clamp01((frame - 12) / 56));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WALL_W, WALL_H);

    for (let i = 0; i < 680; i++) {
      const s = i * 31 + 19;
      const x = pr(s + 1) * WALL_W;
      const y = pr(s + 2) * WALL_H;
      const inCenter = x > SAFE.left && x < WALL_W - SAFE.right && y > 130 && y < 570;
      const tw = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (t * (1 + (i % 3))) + pr(s + 3) * TAU), 2);
      const r = 0.6 + Math.pow(pr(s + 4), 2.8) * 2.4;
      const a = tw * (inCenter ? 0.28 : 0.82);
      ctx.fillStyle = pr(s + 5) > 0.35 ? `rgba(255,236,192,${a.toFixed(3)})` : `rgba(188,214,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }, [t]);

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 80% 95% at 50% 48%, #0e1628 0%, #050811 100%)",
        overflow: "hidden",
      }}
    >
      <canvas ref={canvasRef} width={WALL_W} height={WALL_H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />

      {/* Golden constellation vectors connecting wing star clusters */}
      <svg width={WALL_W} height={WALL_H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <DrawPath d={toPath(LEFT_STARS)} progress={drawP} stroke="#ecc978" strokeWidth={1.6} opacity={0.72} spark />
        <DrawPath d={toPath(RIGHT_STARS)} progress={drawP} stroke="#ecc978" strokeWidth={1.6} opacity={0.72} spark />
        {[...LEFT_STARS, ...RIGHT_STARS].map(([x, y], idx) => {
          const pulse = 1 + 0.25 * Math.sin(TAU * t * 2 + idx);
          return (
            <g key={idx} transform={`translate(${x} ${y})`} opacity={clamp01(drawP * 1.4)}>
              <circle r={9 * pulse} fill="#ecc978" opacity={0.18} />
              <circle r={3.2} fill="#fff6db" />
            </g>
          );
        })}
      </svg>

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={8} duration={26} fromEm={0.28} toEm={0.18}>
          <div style={{ font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, color: "#ecc978", textTransform: "uppercase", marginBottom: 22 }}>
            {kicker}
          </div>
        </KerningSettle>
        <BaselineGlide delay={18} duration={28}>
          <div style={{ font: `400 90px/1.02 ${FOUNDRY_FONTS.BOSKA}`, textShadow: "0 10px 34px rgba(0,0,0,0.72)" }}>
            <GoldFoilText>{headline}</GoldFoilText>
          </div>
        </BaselineGlide>
        <BaselineGlide delay={36} duration={26}>
          <div style={{ font: `400 28px/1.38 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`, color: "#f3efe6", marginTop: 20, maxWidth: 800 }}>
            {subtitle}
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};
