import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { useHoldMode } from "../core/choreography";
import { TAU, useTimeline } from "../core/constants";

export type DesignRole = "text" | "headline" | "subject" | "badge" | "qr" | "decor";

export interface GridMetrics {
  cols: number;
  rows: number;
  bleedPx: number;
  marginX: number;
  marginY: number;
  gutter: number;
  innerW: number;
  innerH: number;
  colW: number;
  rowH: number;
}

const GridContext = React.createContext<GridMetrics | null>(null);
export const useSwissGrid = () => {
  const ctx = React.useContext(GridContext);
  if (!ctx) throw new Error("GridCell must be rendered inside <SwissGrid>");
  return ctx;
};

/**
 * Josef Müller-Brockmann Modular Swiss Grid & Prepress Trim/Bleed Container.
 * Breaks graphic design out of centered-only boxes into structured asymmetric 12×8,
 * 6×6 Bento, or 8×10 poster grids across any digital or 300-DPI print canvas.
 */
export const SwissGrid: React.FC<{
  cols?: number;
  rows?: number;
  marginPctX?: number;
  marginPctY?: number;
  gutterRatio?: number;
  /** Physical print bleed padding in pixels (e.g. 38px = 0.125in @ 300 DPI) */
  bleedPx?: number;
  showHairlines?: boolean;
  hairlineColor?: string;
  showCropMarks?: boolean;
  cropMarkColor?: string;
  background?: string;
  children: React.ReactNode;
}> = ({
  cols = 12,
  rows = 8,
  marginPctX = 0.065,
  marginPctY = 0.065,
  gutterRatio = 0.016,
  bleedPx = 0,
  showHairlines = false,
  hairlineColor = "rgba(128, 128, 128, 0.22)",
  showCropMarks = false,
  cropMarkColor = "#1b1b1a",
  background,
  children,
}) => {
  const { width, height } = useVideoConfig();
  const minDim = Math.min(width, height);
  const gutter = Math.max(8, Math.round(minDim * gutterRatio));
  const trimW = width - bleedPx * 2;
  const trimH = height - bleedPx * 2;
  const marginX = bleedPx + Math.round(trimW * marginPctX);
  const marginY = bleedPx + Math.round(trimH * marginPctY);
  const innerW = width - marginX * 2;
  const innerH = height - marginY * 2;
  const colW = (innerW - gutter * (cols - 1)) / cols;
  const rowH = (innerH - gutter * (rows - 1)) / rows;

  const metrics = React.useMemo<GridMetrics>(
    () => ({ cols, rows, bleedPx, marginX, marginY, gutter, innerW, innerH, colW, rowH }),
    [cols, rows, bleedPx, marginX, marginY, gutter, innerW, innerH, colW, rowH]
  );

  const markLen = Math.max(18, Math.round(bleedPx * 0.72));
  const markGap = Math.max(6, Math.round(bleedPx * 0.22));

  return (
    <GridContext.Provider value={metrics}>
      <AbsoluteFill style={{ background, overflow: "hidden" }}>
        {showHairlines && (
          <svg
            width={width}
            height={height}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            {/* Outer Grid Frame */}
            <rect
              x={marginX}
              y={marginY}
              width={innerW}
              height={innerH}
              fill="none"
              stroke={hairlineColor}
              strokeWidth={1}
            />
            {/* Vertical Column Rules */}
            {Array.from({ length: cols - 1 }).map((_, c) => {
              const x = marginX + (c + 1) * colW + c * gutter + gutter * 0.5;
              return (
                <line
                  key={`c-${c}`}
                  x1={x}
                  y1={marginY}
                  x2={x}
                  y2={marginY + innerH}
                  stroke={hairlineColor}
                  strokeWidth={1}
                />
              );
            })}
            {/* Horizontal Modular Row Rules */}
            {Array.from({ length: rows - 1 }).map((_, r) => {
              const y = marginY + (r + 1) * rowH + r * gutter + gutter * 0.5;
              return (
                <line
                  key={`r-${r}`}
                  x1={marginX}
                  y1={y}
                  x2={marginX + innerW}
                  y2={y}
                  stroke={hairlineColor}
                  strokeWidth={1}
                />
              );
            })}
          </svg>
        )}

        {children}

        {/* Prepress 0.125" Corner Trim / Crop Marks & Registration Crosshairs */}
        {showCropMarks && bleedPx >= 16 && (
          <svg
            width={width}
            height={height}
            style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 9998 }}
          >
            {[
              // Top-Left
              `M ${bleedPx - markGap - markLen} ${bleedPx} L ${bleedPx - markGap} ${bleedPx}`,
              `M ${bleedPx} ${bleedPx - markGap - markLen} L ${bleedPx} ${bleedPx - markGap}`,
              // Top-Right
              `M ${width - bleedPx + markGap} ${bleedPx} L ${width - bleedPx + markGap + markLen} ${bleedPx}`,
              `M ${width - bleedPx} ${bleedPx - markGap - markLen} L ${width - bleedPx} ${bleedPx - markGap}`,
              // Bottom-Left
              `M ${bleedPx - markGap - markLen} ${height - bleedPx} L ${bleedPx - markGap} ${height - bleedPx}`,
              `M ${bleedPx} ${height - bleedPx + markGap} L ${bleedPx} ${height - bleedPx + markGap + markLen}`,
              // Bottom-Right
              `M ${width - bleedPx + markGap} ${height - bleedPx} L ${width - bleedPx + markGap + markLen} ${height - bleedPx}`,
              `M ${width - bleedPx} ${height - bleedPx + markGap} L ${width - bleedPx} ${height - bleedPx + markGap + markLen}`,
            ].map((d, idx) => (
              <path key={idx} d={d} stroke={cropMarkColor} strokeWidth={1.2} fill="none" />
            ))}
          </svg>
        )}
      </AbsoluteFill>
    </GridContext.Provider>
  );
};

/**
 * 1-Indexed Inclusive Modular Grid Cell (`col={[1, 6]} row={[2, 5]}`).
 * Tags DOM nodes with `data-design-role` for automated bounding-box & APCA pixel critique.
 */
export const GridCell: React.FC<{
  col: [number, number];
  row: [number, number];
  role?: DesignRole;
  align?: "flex-start" | "center" | "flex-end" | "stretch";
  justify?: "flex-start" | "center" | "flex-end" | "space-between";
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({
  col,
  row,
  role = "text",
  align = "flex-start",
  justify = "flex-start",
  style,
  children,
}) => {
  const g = useSwissGrid();
  const cStart = Math.max(1, Math.min(g.cols, col[0])) - 1;
  const cEnd = Math.max(cStart + 1, Math.min(g.cols, col[1]));
  const rStart = Math.max(1, Math.min(g.rows, row[0])) - 1;
  const rEnd = Math.max(rStart + 1, Math.min(g.rows, row[1]));

  const cSpan = cEnd - cStart;
  const rSpan = rEnd - rStart;

  const left = g.marginX + cStart * (g.colW + g.gutter);
  const top = g.marginY + rStart * (g.rowH + g.gutter);
  const width = cSpan * g.colW + (cSpan - 1) * g.gutter;
  const height = rSpan * g.rowH + (rSpan - 1) * g.gutter;

  return (
    <div
      data-design-role={role}
      style={{
        position: "absolute",
        left: Math.round(left),
        top: Math.round(top),
        width: Math.round(width),
        height: Math.round(height),
        display: "flex",
        flexDirection: "column",
        alignItems: align,
        justifyContent: justify,
        boxSizing: "border-box",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/**
 * Parametric Circular Rotary Typography Seal / Stamp (<RotarySeal>).
 * Curves uppercase tracking text cleanly around a circular SVG path with inner geometric emblem.
 */
export const RotarySeal: React.FC<{
  text: string;
  size?: number;
  color?: string;
  fontFamily?: string;
  spin?: boolean;
  centerLabel?: string;
}> = ({
  text = "ATELIER EDITION · ORIGINAL PRINT ·",
  size = 136,
  color = "#d8341b",
  fontFamily = "ui-monospace, monospace",
  spin = true,
  centerLabel = "№14",
}) => {
  const { t } = useTimeline();
  const holdOnly = useHoldMode();
  const uid = React.useId().replace(/:/g, "");
  const pathId = `rotary-${uid}`;
  const deg = spin ? (holdOnly ? t * 360 : t * 360) : 0;
  const r = 48;

  return (
    <svg
      data-design-role="badge"
      width={size}
      height={size}
      viewBox="0 0 140 140"
      style={{ overflow: "visible", flexShrink: 0 }}
    >
      <defs>
        <path
          id={pathId}
          d={`M 70,70 m -${r},0 a ${r},${r} 0 1,1 ${r * 2},0 a ${r},${r} 0 1,1 -${r * 2},0`}
        />
      </defs>
      <circle cx={70} cy={70} r={64} fill="none" stroke={color} strokeWidth={1.4} opacity={0.85} />
      <circle cx={70} cy={70} r={34} fill="none" stroke={color} strokeWidth={1.1} opacity={0.55} />
      <g transform={`rotate(${deg.toFixed(2)} 70 70)`}>
        <text
          fill={color}
          style={{
            fontFamily,
            fontSize: 9.8,
            fontWeight: 700,
            letterSpacing: "0.19em",
            textTransform: "uppercase",
          }}
        >
          <textPath href={`#${pathId}`} startOffset="0%">
            {text}
          </textPath>
        </text>
      </g>
      <text
        x={70}
        y={74}
        textAnchor="middle"
        fill={color}
        style={{
          fontFamily,
          fontSize: 14,
          fontWeight: 800,
          letterSpacing: "0.06em",
        }}
      >
        {centerLabel}
      </text>
    </svg>
  );
};

/**
 * Swiss / Brutalist Tabular Metadata Specification Block (<EditorialSpecTable>).
 */
export const EditorialSpecTable: React.FC<{
  rows: { label: string; value: string }[];
  inkColor: string;
  mutedColor: string;
  borderColor: string;
  monoFont: string;
}> = ({ rows, inkColor, mutedColor, borderColor, monoFont }) => (
  <div
    data-design-role="text"
    style={{
      width: "100%",
      borderTop: `1.5px solid ${inkColor}`,
      display: "flex",
      flexDirection: "column",
    }}
  >
    {rows.map((r, i) => (
      <div
        key={i}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          padding: "8px 0",
          borderBottom: `1px solid ${borderColor}`,
          gap: 16,
        }}
      >
        <span
          style={{
            font: `600 11px/1.2 ${monoFont}`,
            letterSpacing: "0.16em",
            color: mutedColor,
            textTransform: "uppercase",
          }}
        >
          {r.label}
        </span>
        <span
          style={{
            font: `600 12.5px/1.2 ${monoFont}`,
            letterSpacing: "0.06em",
            color: inkColor,
            textAlign: "right",
          }}
        >
          {r.value}
        </span>
      </div>
    ))}
  </div>
);

/**
 * Modular Bento Card Primitive (<BentoCard>) for SaaS, Product Launches & Infographics.
 */
export const BentoCard: React.FC<{
  kicker?: string;
  metric?: string;
  title: string;
  body?: string;
  surfaceColor: string;
  borderColor: string;
  inkColor: string;
  mutedColor: string;
  accentColor: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  titleSize?: number;
  bodySize?: number;
  children?: React.ReactNode;
}> = ({
  kicker,
  metric,
  title,
  body,
  surfaceColor,
  borderColor,
  inkColor,
  mutedColor,
  accentColor,
  displayFont,
  bodyFont,
  monoFont,
  titleSize = 22,
  bodySize = 15,
  children,
}) => (
  <div
    data-design-role="text"
    style={{
      width: "100%",
      height: "100%",
      background: surfaceColor,
      border: `1px solid ${borderColor}`,
      borderRadius: 20,
      padding: "22px 24px",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      boxSizing: "border-box",
      overflow: "hidden",
    }}
  >
    <div>
      {kicker && (
        <div
          style={{
            font: `700 11px/1 ${monoFont}`,
            letterSpacing: "0.18em",
            color: accentColor,
            textTransform: "uppercase",
            marginBottom: 10,
          }}
        >
          {kicker}
        </div>
      )}
      {metric && (
        <div
          style={{
            font: `700 48px/0.98 ${displayFont}`,
            color: inkColor,
            letterSpacing: "-0.03em",
            fontVariantNumeric: "lining-nums",
            marginBottom: 8,
          }}
        >
          {metric}
        </div>
      )}
      <div
        style={{
          font: `700 ${titleSize}px/1.12 ${displayFont}`,
          color: inkColor,
          letterSpacing: "-0.02em",
        }}
      >
        {title}
      </div>
      {body && (
        <div
          style={{
            font: `450 ${bodySize}px/1.44 ${bodyFont}`,
            color: mutedColor,
            marginTop: titleSize > 32 ? 16 : 8,
            maxWidth: titleSize > 32 ? 620 : undefined,
          }}
        >
          {body}
        </div>
      )}
    </div>
    {children}
  </div>
);
