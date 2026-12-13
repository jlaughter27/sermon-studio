import React from "react";
import { noise2D } from "@remotion/noise";
import { DrawPath, OpticalGlow } from "./Materials";
import { EmblemId } from "./schema";
import { TAU, clamp01, easeOutCubic, easeOutExpo, useTimeline } from "./constants";

/**
 * Curated single-stroke centerline SVG Emblem Vault.
 * Engineered specifically for @remotion/paths `evolvePath()` draw-on animations
 * with travelling sparks and soft optical bloom — zero polygon-trace artifacts.
 */
export const EmblemVault: React.FC<{
  emblem: EmblemId;
  color?: string;
  glowColor?: string;
  size?: number;
  delayFrames?: number;
  litCandles?: number;
  style?: React.CSSProperties;
}> = ({
  emblem,
  color = "#f0d284",
  glowColor = "255, 224, 150",
  size = 180,
  delayFrames = 4,
  litCandles = 2,
  style,
}) => {
  const { frame, t } = useTimeline();
  if (emblem === "none") return null;

  const p1 = easeOutExpo((frame - delayFrames) / 46);
  const p2 = easeOutExpo((frame - (delayFrames + 16)) / 38);
  const fillP = easeOutCubic((frame - (delayFrames + 30)) / 24);
  const pulse = 1 + 0.03 * Math.sin(TAU * t * 2);

  const uid = React.useId().replace(/:/g, "");
  if (emblem === "advent-wreath") {
    const hasChristCandle = litCandles >= 5;
    const candleIndices = hasChristCandle ? [0, 1, 2, 3, 4] : [0, 1, 2, 3];
    const cxFor = (idx: number) => (hasChristCandle ? 92 + idx * 94 : 100 + idx * 120);
    const hFor = (idx: number) =>
      hasChristCandle
        ? idx === 2
          ? 132 // Taller center Christmas Eve Christ candle
          : idx % 2 === 1
            ? 110
            : 102
        : idx === 1
          ? 114
          : idx === 0
            ? 102
            : 108;
    const candleGradId = `vault-candle-${uid}`;
    const flameGradId = `vault-flame-${uid}`;
    const scale = size !== 180 ? size / 180 : 1;

    return (
      <div
        style={{
          position: "relative",
          width: 560,
          height: 215,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          ...style,
        }}
      >
        {candleIndices.map((i) => {
          const isLit = i < litCandles;
          if (!isLit) return null;
          const cx = cxFor(i);
          const flick =
            0.92 +
            0.08 *
              noise2D(
                `em-g-${i}`,
                Math.cos(TAU * t * 3) * 1.4,
                Math.sin(TAU * t * 3) * 1.4
              );
          return (
            <OpticalGlow
              key={i}
              x={cx}
              y={54}
              radius={(hasChristCandle && i === 2 ? 112 : 92) * flick}
              color={glowColor}
              intensity={0.44 * easeOutCubic((frame - (delayFrames + 12 + i * 10)) / 22)}
            />
          );
        })}

        <svg width={560} height={215} viewBox="0 0 560 215" style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id={candleGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f3e6c8" />
              <stop offset="45%" stopColor="#fffaf0" />
              <stop offset="100%" stopColor="#dcc49a" />
            </linearGradient>
            <linearGradient id={flameGradId} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#ff9b26" />
              <stop offset="55%" stopColor="#ffd976" />
              <stop offset="100%" stopColor="#fff7d6" />
            </linearGradient>
          </defs>
          <DrawPath
            d="M 28 202 Q 280 184 532 202"
            progress={p1}
            stroke={color}
            strokeWidth={2}
            opacity={0.78}
          />
          {candleIndices.map((i) => {
            const cx = cxFor(i);
            const h = hFor(i);
            const yTop = 194 - h;
            const appear = easeOutExpo((frame - (delayFrames + 4 + i * 6)) / 24);
            const lit = i < litCandles;
            const fA = easeOutCubic((frame - (delayFrames + 18 + i * 10)) / 22);
            const sway =
              noise2D(`em-s-${i}`, Math.cos(TAU * t * 3) * 1.6, Math.sin(TAU * t * 3) * 1.6) * 5;
            const str =
              1 +
              0.08 *
                noise2D(`em-st-${i}`, Math.cos(TAU * t * 4) * 1.8, Math.sin(TAU * t * 4) * 1.8);
            const w = hasChristCandle && i === 2 ? 38 : 34;
            return (
              <g key={i} opacity={appear} transform={`translate(0 ${(1 - appear) * 18})`}>
                <rect
                  x={cx - w / 2}
                  y={yTop}
                  width={w}
                  height={h}
                  rx={4}
                  fill={lit ? `url(#${candleGradId})` : "none"}
                  stroke={color}
                  strokeWidth={lit ? 1.4 : 2}
                  opacity={lit ? 0.96 : 0.52}
                />
                <line x1={cx} y1={yTop} x2={cx} y2={yTop - 10} stroke={color} strokeWidth={2} />
                {lit && fA > 0.01 && (
                  <g transform={`translate(${cx} ${yTop - 10}) scale(${fA} ${fA * str}) rotate(${sway})`}>
                    <path
                      d="M 0 -44 C 13 -27 14 -10 0 0 C -14 -10 -13 -27 0 -44 Z"
                      fill={`url(#${flameGradId})`}
                    />
                    <path
                      d="M 0 -26 C 6 -16 6.5 -6 0 -2 C -6.5 -6 -6 -16 0 -26 Z"
                      fill="#fffef5"
                    />
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // Vector stroke sets centered in a 200×200 viewBox
  const strokeSets: Record<Exclude<EmblemId, "none" | "advent-wreath">, { primary: string[]; secondary?: string[]; fill?: string }> = {
    "bethlehem-star": {
      primary: ["M 100 12 L 109 89 L 172 100 L 109 111 L 100 192 L 91 111 L 28 100 L 91 89 Z"],
      secondary: ["M 64 64 L 136 136", "M 136 64 L 64 136"],
      fill: "M 100 12 L 109 89 L 172 100 L 109 111 L 100 192 L 91 111 L 28 100 L 91 89 Z",
    },
    crown: {
      primary: [
        "M 34 140 L 24 68 L 68 102 L 100 48 L 132 102 L 176 68 L 166 140 Z",
      ],
      secondary: [
        "M 34 156 L 166 156",
        "M 100 34 L 100 42",
      ],
    },
    "olive-branch": {
      primary: ["M 28 158 C 72 132 126 88 172 42"],
      secondary: [
        "M 64 134 C 52 110 64 88 86 92 C 88 112 78 128 64 134",
        "M 96 108 C 118 114 138 104 134 84 C 114 82 100 94 96 108",
        "M 122 82 C 110 58 122 40 144 46 C 144 64 136 76 122 82",
        "M 78 124 C 98 134 118 126 116 108",
      ],
    },
    anchor: {
      primary: [
        "M 100 46 L 100 166",
        "M 42 124 C 48 164 152 164 158 124",
      ],
      secondary: [
        "M 68 74 L 132 74",
        "M 100 24 A 11 11 0 1 0 100.1 24",
        "M 34 132 L 42 120 L 52 130",
        "M 166 132 L 158 120 L 148 130",
      ],
    },
    cross: {
      primary: ["M 100 22 L 100 178", "M 52 72 L 148 72"],
      secondary: ["M 84 56 L 116 88", "M 116 56 L 84 88"],
    },
    compass: {
      primary: [
        "M 100 20 A 80 80 0 1 0 100.1 20",
        "M 100 32 L 112 100 L 100 168 L 88 100 Z",
      ],
      secondary: ["M 32 100 L 168 100", "M 100 84 A 16 16 0 1 0 100.1 84"],
    },
    scroll: {
      primary: [
        "M 52 40 L 152 40 C 166 40 166 64 152 64 L 144 64 L 144 156 C 144 170 124 170 124 156 L 44 156 C 30 156 30 136 44 136 L 52 136 Z",
      ],
      secondary: ["M 70 78 L 124 78", "M 70 100 L 124 100", "M 70 122 L 108 122"],
    },
  };

  const spec = strokeSets[emblem];

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      <OpticalGlow
        x={size / 2}
        y={size / 2}
        radius={size * 0.92}
        color={glowColor}
        intensity={0.38 * p1}
      />
      <svg
        width={size}
        height={size}
        viewBox="0 0 200 200"
        style={{ overflow: "visible", transform: `scale(${pulse})` }}
      >
        {spec.secondary?.map((d, i) => (
          <DrawPath
            key={`s-${i}`}
            d={d}
            progress={p2}
            stroke={color}
            strokeWidth={1.8}
            opacity={0.72}
          />
        ))}
        {spec.primary.map((d, i) => (
          <DrawPath
            key={`p-${i}`}
            d={d}
            progress={p1}
            stroke={color}
            strokeWidth={2.6}
            spark
          />
        ))}
        {spec.fill && (
          <path d={spec.fill} fill={color} opacity={0.85 * clamp01(fillP)} />
        )}
      </svg>
    </div>
  );
};
