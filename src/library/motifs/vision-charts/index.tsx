import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { scaleBand, scaleLinear } from "d3-scale";
import { arc as d3Arc, line as d3Line, curveCatmullRom } from "d3-shape";
import { evolvePath } from "@remotion/paths";
import { SafeBox } from "../../../core/SafeBox";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

export interface VisionBarItem {
  label: string;
  value: number;
  highlight?: boolean;
}

export interface VisionChartsProps {
  kicker?: string;
  headline?: string;
  bars?: VisionBarItem[];
  ringPercent?: number;
  ringLabel?: string;
  ringValueText?: string;
  milestones?: { year: string; note: string }[];
  showGuides?: boolean;
}

const DEFAULT_BARS: VisionBarItem[] = [
  { label: "2023", value: 145 },
  { label: "2024", value: 218 },
  { label: "2025", value: 312 },
  { label: "2026", value: 420, highlight: true },
];

const DEFAULT_MILESTONES = [
  { year: "Q1", note: "12 Home Groups" },
  { year: "Q2", note: "Youth Wing Launch" },
  { year: "Q3", note: "Sample Pantry" },
  { year: "Q4", note: "Church Plant" },
];

/**
 * Vision Sunday / Annual Report Deterministic D3 + React SVG Dashboard
 * Uses `d3-scale` + `d3-shape` + `@remotion/paths` (`evolvePath`) with zero D3 DOM mutations.
 * Strictly follows Sample LED readability rules: strokes >= 4px, labels >= 24px, zero per-bar blur filters.
 */
export const VisionChartsMotif: React.FC<VisionChartsProps> = ({
  kicker = "VISION SUNDAY · 2026 KINGDOM IMPACT",
  headline = "Growing Together in Sample",
  bars = DEFAULT_BARS,
  ringPercent = 0.84,
  ringLabel = "BUILDING FUND GOAL",
  ringValueText,
  milestones = DEFAULT_MILESTONES,
  showGuides = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Normalize ringPercent whether passed as 0..1 fraction (0.84) or 0..100 percentage (84)
  const normalizedRingPct = Math.max(0, Math.min(1, ringPercent > 1 ? ringPercent / 100 : ringPercent));
  const safeBars = bars.map((b) => ({ ...b, value: Math.max(0, b.value) }));

  // Bar Chart Scales (left column of safe box)
  const chartW = 540;
  const chartH = 250;
  const maxVal = Math.max(...safeBars.map((b) => b.value), 1) * 1.12;

  const { xScale, yScale, trendPath } = useMemo(() => {
    const xs = scaleBand<string>()
      .domain(safeBars.map((b) => b.label))
      .range([24, chartW - 24])
      .padding(0.32);

    const ys = scaleLinear().domain([0, maxVal]).range([chartH - 42, 56]);

    const lineGen = d3Line<VisionBarItem>()
      .x((d) => (xs(d.label) ?? 0) + xs.bandwidth() / 2)
      .y((d) => ys(d.value) - 8)
      .curve(curveCatmullRom.alpha(0.5));

    return {
      xScale: xs,
      yScale: ys,
      trendPath: safeBars.length >= 2 ? lineGen(safeBars) ?? "" : "",
    };
  }, [safeBars, maxVal]);

  const trendProgress = interpolate(frame, [26, 74], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const evolvedTrend = trendPath ? evolvePath(trendProgress, trendPath) : null;

  // Radial Impact Ring (right column of safe box)
  const ringProgress = spring({
    frame: Math.max(0, frame - 22),
    fps,
    config: { damping: 24, stiffness: 90, mass: 1.0 },
  });

  const ringRadius = 92;
  const ringThickness = 18;
  const bgArc = useMemo(
    () =>
      d3Arc<unknown>()
        .innerRadius(ringRadius - ringThickness)
        .outerRadius(ringRadius)
        .startAngle(0)
        .endAngle(Math.PI * 2)({}) ?? "",
    []
  );

  const fgArc = useMemo(
    () =>
      d3Arc<unknown>()
        .innerRadius(ringRadius - ringThickness)
        .outerRadius(ringRadius)
        .cornerRadius(9)
        .startAngle(0)
        .endAngle(Math.PI * 2 * normalizedRingPct * ringProgress)({}) ?? "",
    [normalizedRingPct, ringProgress]
  );
  const displayRingText = ringValueText ?? `${Math.round(normalizedRingPct * ringProgress * 100)}%`;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 96% 96% at 50% 42%, #132032 0%, #0a111c 58%, #05080e 100%)",
        overflow: "hidden",
      }}
    >
      {/* Subtle architectural blueprint hairlines in outer wings */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(230,199,129,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(230,199,129,0.04) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          pointerEvents: "none",
        }}
      />

      <SafeBox showGuides={showGuides} style={{ padding: "10px 8px" }}>
        <KerningSettle delay={6} duration={22} fromEm={0.24} toEm={0.18}>
          <div
            style={{
              font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              color: "#e6c781",
              textTransform: "uppercase",
              marginBottom: 10,
            }}
          >
            {kicker}
          </div>
        </KerningSettle>

        <BaselineGlide delay={14} duration={24}>
          <div
            style={{
              font: `500 54px/1.06 ${FOUNDRY_FONTS.ZODIAK}`,
              color: "#f5f1e8",
              marginBottom: 24,
            }}
          >
            {headline}
          </div>
        </BaselineGlide>

        {/* Two-Column Deterministic D3 SVG Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: 980,
            gap: 28,
          }}
        >
          {/* Left: Growth Bars + Catmull-Rom Trend Ribbon */}
          <div
            style={{
              flex: "0 0 560px",
              padding: "16px 14px 10px",
              borderRadius: 16,
              background: "rgba(255, 255, 255, 0.03)",
              border: "1.5px solid rgba(230, 199, 129, 0.22)",
            }}
          >
            <svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
              {/* Baseline */}
              <line
                x1={20}
                y1={chartH - 42}
                x2={chartW - 20}
                y2={chartH - 42}
                stroke="rgba(245, 241, 232, 0.25)"
                strokeWidth={4}
              />

              {safeBars.map((item, idx) => {
                const grow = spring({
                  frame: Math.max(0, frame - (16 + idx * 7)),
                  fps,
                  config: { damping: 20, stiffness: 110, mass: 0.9 },
                });
                const x = xScale(item.label) ?? 0;
                const w = xScale.bandwidth();
                const fullH = chartH - 42 - yScale(item.value);
                const curH = Math.max(4, fullH * grow);
                const y = chartH - 42 - curH;

                return (
                  <g key={item.label}>
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={curH}
                      rx={8}
                      fill={item.highlight ? "#e6c781" : "#3a6ea5"}
                    />
                    <text
                      x={x + w / 2}
                      y={y - 22}
                      textAnchor="middle"
                      fill={item.highlight ? "#f4d58d" : "#f3efe6"}
                      fontSize={24}
                      fontWeight={600}
                      fontFamily={FOUNDRY_FONTS.SATOSHI}
                      opacity={grow}
                    >
                      {Math.round(item.value * grow)}
                    </text>
                    <text
                      x={x + w / 2}
                      y={chartH - 10}
                      textAnchor="middle"
                      fill="rgba(243, 239, 230, 0.85)"
                      fontSize={24}
                      fontWeight={500}
                      fontFamily={FOUNDRY_FONTS.GEIST_MONO}
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })}

              {/* Smooth D3 Trend Arc */}
              {evolvedTrend && (
                <path
                  d={trendPath}
                  fill="none"
                  stroke="#f4d58d"
                  strokeWidth={4.5}
                  strokeLinecap="round"
                  strokeDasharray={evolvedTrend.strokeDasharray}
                  strokeDashoffset={evolvedTrend.strokeDashoffset}
                />
              )}
            </svg>
          </div>

          {/* Right: Radial Impact Ring */}
          <div
            style={{
              flex: 1,
              height: 278,
              padding: "18px 20px",
              borderRadius: 16,
              background: "rgba(255, 255, 255, 0.03)",
              border: "1.5px solid rgba(230, 199, 129, 0.22)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width={210} height={204} viewBox="-105 -102 210 204">
              <path d={bgArc} fill="rgba(245, 241, 232, 0.12)" />
              <path d={fgArc} fill="#e6c781" />
              <text
                x={0}
                y={14}
                textAnchor="middle"
                fill="#f5f1e8"
                fontSize={44}
                fontWeight={600}
                fontFamily={FOUNDRY_FONTS.BOSKA}
              >
                {displayRingText}
              </text>
            </svg>
            <div
              style={{
                font: `500 20px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.12em",
                color: "#e6c781",
                marginTop: 6,
              }}
            >
              {ringLabel}
            </div>
          </div>
        </div>

        {/* Bottom Milestone Timeline Ribbon */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            width: 980,
            marginTop: 22,
            gap: 14,
          }}
        >
          {milestones.map((m, idx) => {
            const p = spring({
              frame: Math.max(0, frame - (38 + idx * 6)),
              fps,
              config: { damping: 22, stiffness: 130 },
            });
            return (
              <div
                key={m.year}
                style={{
                  flex: 1,
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "rgba(230, 199, 129, 0.08)",
                  borderLeft: "4px solid #e6c781",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 14}px)`,
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    font: `600 18px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                    color: "#e6c781",
                    marginBottom: 4,
                  }}
                >
                  {m.year}
                </div>
                <div
                  style={{
                    font: `500 22px/1.15 ${FOUNDRY_FONTS.SATOSHI}`,
                    color: "#f3efe6",
                  }}
                >
                  {m.note}
                </div>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
