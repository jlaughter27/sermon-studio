import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CHURCH_CONFIG, computeSafeBox, resolveTypeMinimums } from "./churchConfig";

/**
 * Screen test pattern — put this on the real screen once, during setup.
 *
 * It answers three questions no config file can:
 *   1. Is anything cut off?        The outer frame and corner marks must all be visible.
 *   2. Where is the safe area?     The dashed box is where words go; move it in church.config.json.
 *   3. How big must text be?       Walk to the back row and find the smallest line you can read
 *                                  comfortably. That number becomes the scripture minimum.
 * A slow bar sweeps across so stutter or tearing in playback is easy to see.
 */
const LADDER = [28, 36, 44, 54, 64, 80];
const INK = "#f4efe2";
const DIM = "rgba(244,239,226,0.55)";
const ACCENT = "#ffd27a";
const SAFE = "#58e0c8";

export const ScreenTest: React.FC = () => {
  const { width, height, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const safe = computeSafeBox(width, height);
  const mins = resolveTypeMinimums(width, height);
  const unit = safe.height / 560;
  const sweepX = (frame / durationInFrames) * width;
  const corner = Math.round(46 * unit);
  const sizes = LADDER.map((s) => Math.round(s * unit));
  const ladderHeight = sizes.reduce((a, s) => a + s * 1.22, 0);
  const fitScale = Math.min(1, (safe.height - 150 * unit) / ladderHeight);
  const font = "Georgia, 'Times New Roman', serif";
  const label = "ui-monospace, Menlo, Consolas, monospace";

  return (
    <AbsoluteFill style={{ background: "#14161b", color: INK, fontFamily: font }}>
      {/* 1. Edge frame: every side and all four corners must be visible on the real screen */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="grid" width={100 * unit} height={100 * unit} patternUnits="userSpaceOnUse">
            <path d={`M ${100 * unit} 0 L 0 0 0 ${100 * unit}`} fill="none" stroke="rgba(244,239,226,0.08)" strokeWidth={1} />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#grid)" />
        <rect x={1} y={1} width={width - 2} height={height - 2} fill="none" stroke={ACCENT} strokeWidth={2} />
        <rect x={6 * unit} y={6 * unit} width={width - 12 * unit} height={height - 12 * unit} fill="none" stroke="rgba(255,210,122,0.4)" strokeWidth={1} />
        {[
          [0, 0, 1, 1],
          [width, 0, -1, 1],
          [0, height, 1, -1],
          [width, height, -1, -1],
        ].map(([x, y, dx, dy], i) => (
          <path key={i} d={`M ${x} ${y + dy * corner} L ${x} ${y} L ${x + dx * corner} ${y} L ${x} ${y + dy * corner} Z`} fill={ACCENT} />
        ))}
        <line x1={width / 2} y1={0} x2={width / 2} y2={height} stroke="rgba(244,239,226,0.18)" strokeWidth={1} />
        <line x1={0} y1={height / 2} x2={width} y2={height / 2} stroke="rgba(244,239,226,0.18)" strokeWidth={1} />
        {/* 2. Safe area */}
        <rect x={safe.left} y={safe.top} width={safe.width} height={safe.height} fill="rgba(88,224,200,0.05)" stroke={SAFE} strokeWidth={Math.max(2, 2 * unit)} strokeDasharray={`${14 * unit} ${8 * unit}`} />
        {/* playback smoothness sweep */}
        <rect x={sweepX - 3 * unit} y={0} width={6 * unit} height={height} fill="rgba(255,210,122,0.5)" />
      </svg>

      {/* Outside the safe area: what the wings are for */}
      {safe.left > 180 * unit && (
        <>
          {[safe.left / 2, width - safe.left / 2].map((cx, i) => (
            <div key={i} style={{ position: "absolute", left: cx - safe.left / 2, width: safe.left, top: height / 2 - 40 * unit, textAlign: "center", fontFamily: label, fontSize: 20 * unit, lineHeight: 1.3, color: DIM }}>
              OUTSIDE SAFE AREA
              <br />
              texture only, no words
            </div>
          ))}
        </>
      )}

      <div style={{ position: "absolute", left: safe.left, top: safe.top, width: safe.width, height: safe.height, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: `${14 * unit}px 0`, boxSizing: "border-box" }}>
        <div style={{ fontFamily: label, fontSize: 22 * unit, color: SAFE, letterSpacing: "0.08em", textAlign: "center" }}>
          SAFE AREA · {safe.width} × {safe.height} px · {CHURCH_CONFIG.churchName}
        </div>
        {/* 3. Size ladder */}
        <div style={{ transform: `scale(${fitScale})`, transformOrigin: "center", textAlign: "center" }}>
          {sizes.map((size) => {
            const isMin = size === sizes.find((x) => x >= mins.scripture);
            return (
              <div key={size} style={{ fontSize: size, lineHeight: 1.22, whiteSpace: "nowrap", color: size < mins.scripture ? DIM : INK }}>
                <span style={{ fontFamily: label, fontSize: Math.max(16 * unit, size * 0.42), color: isMin ? ACCENT : DIM, marginRight: size * 0.5 }}>{size}px</span>
                Come, Lord Jesus!
              </div>
            );
          })}
        </div>
        <div style={{ fontFamily: label, fontSize: 20 * unit, color: DIM, textAlign: "center", lineHeight: 1.35 }}>
          Canvas {width} × {height} · From the back row, the smallest line you can read easily = your scripture minimum (now {mins.scripture}px)
        </div>
      </div>
    </AbsoluteFill>
  );
};
