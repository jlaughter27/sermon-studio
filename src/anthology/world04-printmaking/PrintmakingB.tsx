import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { evolvePath, getLength, getPointAtLength } from "@remotion/paths";
import { KineticBlur } from "../../core/GpuEffects";
import { GoldFoilText } from "../../core/Materials";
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
  pr,
  useTimeline,
} from "../../core/constants";
import { BaselineGlide, KerningSettle } from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #21 · PRT-21-Lindisfarne-Lapis-Knotwork
// Colossians 1:15–17 / Trinity Sunday · 8th-Century Celtic Lindisfarne Carpet-Page:
// Chalk-gesso calfskin folio (#F6F1E3) flanked by interlaced carpet-page wings
// (x ∈ [34, 412] and x ∈ [1488, 1866]) where dual mathematical ribbon paths
// (Crushed Afghan Lapis #1B3B7B & Malachite Verdigris #297A65 with Lampblack
// #171514 casings and #E2B44F gold cores) genuinely weave over-and-under via
// topological crossing-bridge strokes, framed by Red-Lead Minium (#C94928)
// stipple-dot borders and continuous golden light tracers.
// ═══════════════════════════════════════════════════════════════════════════════

const PRT21_PALETTE = {
  calfskin: "#F6F1E3",
  calfskinEdge: "#EAE1CD",
  calfskinRule: "#D5C9B1",
  lapis: "#1B3B7B",
  verdigris: "#297A65",
  minium: "#C94928",
  lampblack: "#171514",
  goldCore: "#E2B44F",
  goldBright: "#F5D98B",
} as const;

interface KnotPoint {
  x: number;
  y: number;
}

interface CrossingBridgeSpec {
  d: string;
  strand: "lapis" | "verdigris";
  uOver: number;
  uUnder: number;
}

interface StippleDotSpec {
  cx: number;
  cy: number;
  r: number;
  delayFrac: number;
}

function buildSampledClosedPath(fn: (u: number) => KnotPoint, samples: number): {
  pts: KnotPoint[];
  d: string;
} {
  const pts: KnotPoint[] = [];
  const cmds: string[] = [];
  for (let i = 0; i < samples; i++) {
    const p = fn(i / samples);
    pts.push(p);
    cmds.push(`${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`);
  }
  return { pts, d: `${cmds.join(" ")} Z` };
}

function buildBridgeSubPath(
  fn: (u: number) => KnotPoint,
  uCenter: number,
  halfSpan = 0.021,
  steps = 14
): string {
  const cmds: string[] = [];
  for (let k = 0; k <= steps; k++) {
    const rawU = uCenter - halfSpan + (2 * halfSpan * k) / steps;
    const wrappedU = ((rawU % 1) + 1) % 1;
    const p = fn(wrappedU);
    cmds.push(`${k === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`);
  }
  return cmds.join(" ");
}

const LindisfarneCarpetWing: React.FC<{
  side: "left" | "right";
  frame: number;
  t: number;
  uid: string;
}> = ({ side, frame, t, uid }) => {
  // Strictly inside x ∈ [34, 412] (left) and x ∈ [1488, 1866] (right)
  const x0 = side === "left" ? 38 : 1492;
  const x1 = x0 + 370; // 408 or 1862
  const y0 = 36;
  const y1 = 664;
  const cx = (x0 + x1) / 2; // 223 or 1677
  const cy = 350;
  const dir = side === "left" ? 1 : -1;

  const {
    pathLapis,
    pathVerdigris,
    lenLapis,
    lenVerdigris,
    bridges,
    stippleDots,
    cornerBoxes,
    outerFrameD,
    innerFrameD,
  } = React.useMemo(() => {
    const SAMPLES = 192;

    // Strand A: 3-harmonic Crushed Afghan Lapis closed interlace loop
    const ptLapis = (u: number): KnotPoint => {
      const th = u * TAU;
      return {
        x: cx + dir * 108 * Math.sin(3 * th),
        y: cy - 242 * Math.cos(th),
      };
    };

    // Strand B: 4-harmonic Malachite Verdigris closed interlace loop
    const ptVerdigris = (u: number): KnotPoint => {
      const ph = u * TAU;
      return {
        x: cx - dir * 92 * Math.sin(4 * ph),
        y: cy - 224 * Math.cos(ph),
      };
    };

    const sampledA = buildSampledClosedPath(ptLapis, SAMPLES);
    const sampledB = buildSampledClosedPath(ptVerdigris, SAMPLES);

    // Find all transverse intersections between closed loops A and B
    const rawHits: Array<{ uA: number; uB: number }> = [];
    for (let i = 0; i < SAMPLES; i++) {
      const a0 = sampledA.pts[i];
      const a1 = sampledA.pts[(i + 1) % SAMPLES];
      const dax = a1.x - a0.x;
      const day = a1.y - a0.y;

      for (let j = 0; j < SAMPLES; j++) {
        const b0 = sampledB.pts[j];
        const b1 = sampledB.pts[(j + 1) % SAMPLES];
        const dbx = b1.x - b0.x;
        const dby = b1.y - b0.y;

        const denom = dax * dby - day * dbx;
        if (Math.abs(denom) < 1e-6) continue;

        const s = ((b0.x - a0.x) * dby - (b0.y - a0.y) * dbx) / denom;
        const w = ((b0.x - a0.x) * day - (b0.y - a0.y) * dax) / denom;
        if (s >= 0 && s < 1 && w >= 0 && w < 1) {
          rawHits.push({
            uA: (i + s) / SAMPLES,
            uB: (j + w) / SAMPLES,
          });
        }
      }
    }

    rawHits.sort((p, q) => p.uA - q.uA);
    const uniqueHits: Array<{ uA: number; uB: number }> = [];
    for (const h of rawHits) {
      const prev = uniqueHits[uniqueHits.length - 1];
      if (!prev || Math.abs(h.uA - prev.uA) > 0.018) {
        uniqueHits.push(h);
      }
    }

    // Build alternating topological over-bridges:
    // 1. Even-indexed A×B intersections lift Lapis OVER Verdigris (odd ones keep Verdigris OVER Lapis)
    // 2. Self-crossing bridge on Lapis at u = 2/6 alternates Lapis's two spine self-crossings
    // 3. Self-crossing bridge on Verdigris at u = 2/8 alternates Verdigris's three spine self-crossings
    const bridgeList: CrossingBridgeSpec[] = [];

    uniqueHits.forEach((hit, idx) => {
      if (idx % 2 === 0) {
        bridgeList.push({
          d: buildBridgeSubPath(ptLapis, hit.uA, 0.022),
          strand: "lapis",
          uOver: hit.uA,
          uUnder: hit.uB,
        });
      }
    });

    bridgeList.push({
      d: buildBridgeSubPath(ptLapis, 2 / 6, 0.022),
      strand: "lapis",
      uOver: 2 / 6,
      uUnder: 4 / 6,
    });

    bridgeList.push({
      d: buildBridgeSubPath(ptVerdigris, 2 / 8, 0.02),
      strand: "verdigris",
      uOver: 2 / 8,
      uUnder: 6 / 8,
    });

    // Red-Lead Minium (#C94928) stipple-dot perimeter border around carpet frame
    const dots: StippleDotSpec[] = [];
    const mx0 = x0 + 9;
    const mx1 = x1 - 9;
    const my0 = y0 + 9;
    const my1 = y1 - 9;

    const topCount = 28;
    for (let i = 0; i <= topCount; i++) {
      const px = mx0 + ((mx1 - mx0) * i) / topCount;
      dots.push({ cx: px, cy: my0, r: i % 4 === 0 ? 2.5 : 1.85, delayFrac: (i / topCount) * 0.4 });
      dots.push({
        cx: px,
        cy: my1,
        r: i % 4 === 0 ? 2.5 : 1.85,
        delayFrac: 0.25 + (i / topCount) * 0.4,
      });
    }
    const sideCount = 48;
    for (let j = 1; j < sideCount; j++) {
      const py = my0 + ((my1 - my0) * j) / sideCount;
      dots.push({ cx: mx0, cy: py, r: j % 4 === 0 ? 2.5 : 1.85, delayFrac: (j / sideCount) * 0.5 });
      dots.push({
        cx: mx1,
        cy: py,
        r: j % 4 === 0 ? 2.5 : 1.85,
        delayFrac: 0.18 + (j / sideCount) * 0.5,
      });
    }

    // Internal interstices minium triad clusters in the open carpet chambers
    const triadOffsets: Array<[number, number]> = [
      [0, -168],
      [0, 168],
      [-68, -76],
      [68, -76],
      [-68, 76],
      [68, 76],
    ];
    triadOffsets.forEach(([ox, oy], idx) => {
      const bx = cx + ox;
      const by = cy + oy;
      dots.push({ cx: bx, cy: by - 4.5, r: 2.1, delayFrac: 0.55 + idx * 0.05 });
      dots.push({ cx: bx - 4.2, cy: by + 3.2, r: 2.1, delayFrac: 0.57 + idx * 0.05 });
      dots.push({ cx: bx + 4.2, cy: by + 3.2, r: 2.1, delayFrac: 0.59 + idx * 0.05 });
    });

    // Stepped Celtic corner trumpet-box terminals
    const corners = [
      { bx: x0, by: y0, sx: 1, sy: 1 },
      { bx: x1, by: y0, sx: -1, sy: 1 },
      { bx: x0, by: y1, sx: 1, sy: -1 },
      { bx: x1, by: y1, sx: -1, sy: -1 },
    ];

    const outerD = `M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z`;
    const innerD = `M ${x0 + 18} ${y0 + 18} L ${x1 - 18} ${y0 + 18} L ${x1 - 18} ${y1 - 18} L ${x0 + 18} ${y1 - 18} Z`;

    return {
      pathLapis: sampledA.d,
      pathVerdigris: sampledB.d,
      lenLapis: getLength(sampledA.d),
      lenVerdigris: getLength(sampledB.d),
      bridges: bridgeList,
      stippleDots: dots,
      cornerBoxes: corners,
      outerFrameD: outerD,
      innerFrameD: innerD,
    };
  }, [cx, cy, dir, x0, x1, y0, y1]);

  // 0–1.8s (frames 0..54): interlace ribbons evolve smoothly down both wings
  const frameDrawP = easeOutCubic(frame / 30);
  const drawLapisP = easeInOutCubic(clamp01(frame / 52));
  const drawVerdigrisP = easeInOutCubic(clamp01((frame - 4) / 52));

  const evOuterFrame = evolvePath(frameDrawP, outerFrameD);
  const evInnerFrame = evolvePath(frameDrawP, innerFrameD);
  const evLapis = evolvePath(drawLapisP, pathLapis);
  const evVerdigris = evolvePath(drawVerdigrisP, pathVerdigris);

  // Continuous golden light tracers gliding seamlessly around closed loops (periodic over t ∈ [0, 1])
  const tracerAppear = easeOutCubic((frame - 44) / 22);
  const uTraceA1 = (t * 2 + (side === "left" ? 0.08 : 0.58)) % 1;
  const uTraceA2 = (uTraceA1 + 0.5) % 1;
  const uTraceB1 = (1 - ((t * 2 + (side === "left" ? 0.31 : 0.81)) % 1)) % 1;

  const ptTraceA1 = getPointAtLength(pathLapis, uTraceA1 * lenLapis);
  const ptTraceA2 = getPointAtLength(pathLapis, uTraceA2 * lenLapis);
  const ptTraceB1 = getPointAtLength(pathVerdigris, uTraceB1 * lenVerdigris);

  const tracerGlowId = `${uid}-lindisfarne-tracer-${side}`;
  const panelGradId = `${uid}-lindisfarne-ground-${side}`;

  return (
    <g>
      <defs>
        <radialGradient id={panelGradId} cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor={PRT21_PALETTE.calfskinEdge} stopOpacity={0.62} />
          <stop offset="100%" stopColor={PRT21_PALETTE.calfskinRule} stopOpacity={0.38} />
        </radialGradient>
        <radialGradient id={tracerGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={PRT21_PALETTE.goldBright} stopOpacity={0.95} />
          <stop offset="48%" stopColor={PRT21_PALETTE.goldCore} stopOpacity={0.55} />
          <stop offset="100%" stopColor={PRT21_PALETTE.goldCore} stopOpacity={0} />
        </radialGradient>
      </defs>

      {/* Illuminated Carpet Ground Field */}
      <rect
        x={x0 + 18}
        y={y0 + 18}
        width={x1 - x0 - 36}
        height={y1 - y0 - 36}
        fill={`url(#${panelGradId})`}
        opacity={frameDrawP}
      />

      {/* Subtle Manuscript Cross-Axis Guides Behind Interlace */}
      <line
        x1={cx}
        y1={y0 + 26}
        x2={cx}
        y2={y1 - 26}
        stroke={PRT21_PALETTE.calfskinRule}
        strokeWidth={1.1}
        opacity={frameDrawP * 0.7}
      />
      <line
        x1={x0 + 26}
        y1={cy}
        x2={x1 - 26}
        y2={cy}
        stroke={PRT21_PALETTE.calfskinRule}
        strokeWidth={1.1}
        opacity={frameDrawP * 0.7}
      />

      {/* Outer & Inner Carpet Rules */}
      <path
        d={outerFrameD}
        fill="none"
        stroke={PRT21_PALETTE.lampblack}
        strokeWidth={2.4}
        strokeDasharray={evOuterFrame.strokeDasharray}
        strokeDashoffset={evOuterFrame.strokeDashoffset}
      />
      <path
        d={innerFrameD}
        fill="none"
        stroke={PRT21_PALETTE.lapis}
        strokeWidth={1.8}
        strokeDasharray={evInnerFrame.strokeDasharray}
        strokeDashoffset={evInnerFrame.strokeDashoffset}
      />

      {/* Red-Lead Minium (#C94928) Stipple-Dot Carpet Perimeter & Chamber Triads */}
      {stippleDots.map((dot, idx) => {
        const dp = easeOutCubic((frame - 16 - dot.delayFrac * 26) / 16);
        if (dp <= 0.01) return null;
        return (
          <circle
            key={`minium-${idx}`}
            cx={dot.cx}
            cy={dot.cy}
            r={dot.r * dp}
            fill={PRT21_PALETTE.minium}
            opacity={0.9 * dp}
          />
        );
      })}

      {/* ── Base Continuous Strand A: Crushed Afghan Lapis (#1B3B7B) ── */}
      <path
        d={pathLapis}
        fill="none"
        stroke={PRT21_PALETTE.lampblack}
        strokeWidth={19}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={evLapis.strokeDasharray}
        strokeDashoffset={evLapis.strokeDashoffset}
      />
      <path
        d={pathLapis}
        fill="none"
        stroke={PRT21_PALETTE.lapis}
        strokeWidth={13}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={evLapis.strokeDasharray}
        strokeDashoffset={evLapis.strokeDashoffset}
      />
      <path
        d={pathLapis}
        fill="none"
        stroke={PRT21_PALETTE.goldCore}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={evLapis.strokeDasharray}
        strokeDashoffset={evLapis.strokeDashoffset}
      />

      {/* ── Base Continuous Strand B: Malachite Verdigris (#297A65) ── */}
      <path
        d={pathVerdigris}
        fill="none"
        stroke={PRT21_PALETTE.lampblack}
        strokeWidth={19}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={evVerdigris.strokeDasharray}
        strokeDashoffset={evVerdigris.strokeDashoffset}
      />
      <path
        d={pathVerdigris}
        fill="none"
        stroke={PRT21_PALETTE.verdigris}
        strokeWidth={13}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={evVerdigris.strokeDasharray}
        strokeDashoffset={evVerdigris.strokeDashoffset}
      />
      <path
        d={pathVerdigris}
        fill="none"
        stroke={PRT21_PALETTE.goldCore}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={evVerdigris.strokeDasharray}
        strokeDashoffset={evVerdigris.strokeDashoffset}
      />

      {/* ── Topological Over-Crossing Bridges (Genuine Over/Under Weave!) ── */}
      {bridges.map((br, idx) => {
        const overStreamP = br.strand === "lapis" ? drawLapisP : drawVerdigrisP;
        const underStreamP =
          br.strand === "lapis" && idx < bridges.length - 2
            ? drawVerdigrisP
            : br.strand === "lapis"
              ? drawLapisP
              : drawVerdigrisP;
        const ready = Math.min(overStreamP - br.uOver, underStreamP - br.uUnder);
        const bridgeAlpha = clamp01(ready / 0.035);
        if (bridgeAlpha <= 0.01) return null;

        const pigment =
          br.strand === "lapis" ? PRT21_PALETTE.lapis : PRT21_PALETTE.verdigris;

        return (
          <g key={`bridge-${idx}`} opacity={bridgeAlpha}>
            {/* Authentic Lindisfarne calfskin reserve gap separating over-ribbon from under-ribbon */}
            <path
              d={br.d}
              fill="none"
              stroke={PRT21_PALETTE.calfskin}
              strokeWidth={23.5}
              strokeLinecap="butt"
              strokeLinejoin="round"
            />
            <path
              d={br.d}
              fill="none"
              stroke={PRT21_PALETTE.lampblack}
              strokeWidth={19}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={br.d}
              fill="none"
              stroke={pigment}
              strokeWidth={13}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={br.d}
              fill="none"
              stroke={PRT21_PALETTE.goldCore}
              strokeWidth={2.7}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}

      {/* Stepped Celtic Lindisfarne Corner Terminals */}
      {cornerBoxes.map((cb, idx) => {
        const cp = easeOutCubic((frame - 12 - idx * 3) / 20);
        if (cp <= 0.01) return null;
        const rx = cb.sx > 0 ? cb.bx - 4 : cb.bx - 24;
        const ry = cb.sy > 0 ? cb.by - 4 : cb.by - 24;
        return (
          <g key={`corner-${idx}`} opacity={cp}>
            <rect
              x={rx}
              y={ry}
              width={28}
              height={28}
              fill={PRT21_PALETTE.lapis}
              stroke={PRT21_PALETTE.lampblack}
              strokeWidth={2}
            />
            <rect
              x={rx + 5}
              y={ry + 5}
              width={18}
              height={18}
              fill={PRT21_PALETTE.goldCore}
              stroke={PRT21_PALETTE.lampblack}
              strokeWidth={1.3}
            />
            <circle cx={rx + 14} cy={ry + 14} r={3.6} fill={PRT21_PALETTE.minium} />
          </g>
        );
      })}

      {/* Continuous Golden Light Tracers Gliding Around Closed Interlace Loops */}
      {tracerAppear > 0.01 &&
        [ptTraceA1, ptTraceA2, ptTraceB1].map((pt, idx) => {
          if (!pt) return null;
          return (
            <g key={`tracer-${idx}`} opacity={tracerAppear}>
              <circle cx={pt.x} cy={pt.y} r={12} fill={`url(#${tracerGlowId})`} />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={3.2}
                fill={PRT21_PALETTE.calfskin}
                stroke={PRT21_PALETTE.goldCore}
                strokeWidth={1.4}
              />
            </g>
          );
        })}
    </g>
  );
};

export const Prt21LindisfarneLapisKnotwork: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  const cartoucheP = easeOutCubic((frame - 6) / 24);
  const rubricP = easeOutCubic((frame - 14) / 24);
  const greekP = easeOutCubic((frame - 26) / 24);
  const verseP = easeOutCubic((frame - 34) / 26);

  // Subtle manuscript calfskin grain dots (deterministic pr)
  const vellumPores = React.useMemo(() => {
    return Array.from({ length: 42 }, (_, i) => ({
      x: 430 + pr(2101 + i * 7) * 1040,
      y: 44 + pr(2102 + i * 11) * 612,
      r: 0.9 + pr(2103 + i * 13) * 1.3,
      op: 0.09 + pr(2104 + i * 17) * 0.11,
    }));
  }, []);

  const gessoGradId = `${uid}-calfskin-gesso`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PRT21_PALETTE.calfskin,
        overflow: "hidden",
      }}
    >
      {/* Chalk-Gesso Calfskin Radial Warmth + Interlaced Lindisfarne Carpet Wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <radialGradient id={gessoGradId} cx="50%" cy="50%" r="64%">
            <stop offset="0%" stopColor={PRT21_PALETTE.calfskin} />
            <stop offset="76%" stopColor={PRT21_PALETTE.calfskin} />
            <stop offset="100%" stopColor={PRT21_PALETTE.calfskinEdge} />
          </radialGradient>
        </defs>

        <rect x={0} y={0} width={WALL_W} height={WALL_H} fill={`url(#${gessoGradId})`} />

        {/* Subtle Calfskin Folium Pores */}
        {vellumPores.map((vp, idx) => (
          <circle
            key={`pore-${idx}`}
            cx={vp.x}
            cy={vp.y}
            r={vp.r}
            fill={PRT21_PALETTE.calfskinRule}
            opacity={vp.op}
          />
        ))}

        {/* Blind-Stylus Folio Column Rules Flanking SafeBox (x = 426 and x = 1474) */}
        <line
          x1={426}
          y1={36}
          x2={426}
          y2={664}
          stroke={PRT21_PALETTE.calfskinRule}
          strokeWidth={1.3}
        />
        <line
          x1={1474}
          y1={36}
          x2={1474}
          y2={664}
          stroke={PRT21_PALETTE.calfskinRule}
          strokeWidth={1.3}
        />

        <LindisfarneCarpetWing side="left" frame={frame} t={t} uid={uid} />
        <LindisfarneCarpetWing side="right" frame={frame} t={t} uid={uid} />
      </svg>

      {/* Clean Chalk-Gesso Calfskin Folio Center Inside SafeBox */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "center",
          alignItems: "center",
          gap: 14,
          padding: "16px 36px",
        }}
      >
        {/* Illuminated <GoldFoilText onLight> Incipit Cartouche */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "8px 24px",
            borderRadius: 999,
            border: `1.8px solid ${PRT21_PALETTE.lapis}`,
            backgroundColor: PRT21_PALETTE.calfskinEdge,
            boxShadow: `0 0 0 3px ${PRT21_PALETTE.calfskin}, 0 0 0 4.2px ${PRT21_PALETTE.minium}`,
            opacity: cartoucheP,
            transform: `translateY(${(1 - cartoucheP) * 10}px)`,
          }}
        >
          <span style={{ color: PRT21_PALETTE.minium, fontSize: 20, lineHeight: 1 }}>✠</span>
          <GoldFoilText
            onLight
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontVariationSettings: '"wght" 800',
              fontSize: 23,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            COLOSSIANS 1:15–17 · TRINITY SUNDAY
          </GoldFoilText>
          <span style={{ color: PRT21_PALETTE.minium, fontSize: 20, lineHeight: 1 }}>✠</span>
        </div>

        {/* Red-Lead Minium (#C94928) Rubric Italic */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.BOSKA,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 640',
            fontSize: 28,
            lineHeight: 1.22,
            color: PRT21_PALETTE.minium,
            opacity: rubricP,
            transform: `translateY(${(1 - rubricP) * 10}px)`,
          }}
        >
          Firstborn of all creation — before all things:
        </div>

        {/* Monumental Boska wght 800 Crushed Afghan Lapis Headline */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <BaselineGlide delay={10} duration={24}>
            <KerningSettle
              delay={10}
              duration={28}
              fromEm={0.045}
              toEm={-0.012}
              style={{
                fontFamily: FOUNDRY_FONTS.BOSKA,
                fontVariationSettings: '"wght" 800',
                fontSize: 68,
                lineHeight: 1.04,
                color: PRT21_PALETTE.lapis,
              }}
            >
              In Him All Things
            </KerningSettle>
          </BaselineGlide>
          <BaselineGlide delay={16} duration={24}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.BOSKA,
                fontVariationSettings: '"wght" 800',
                fontSize: 68,
                lineHeight: 1.06,
                letterSpacing: "-0.012em",
                color: PRT21_PALETTE.lapis,
              }}
            >
              Hold <GoldFoilText onLight>Together</GoldFoilText>
            </div>
          </BaselineGlide>
        </div>

        {/* Polytonic Greek Lemma Bar: συνέστηκεν — synestēken */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "4px 22px",
            borderTop: `1.2px solid ${PRT21_PALETTE.calfskinRule}`,
            borderBottom: `1.2px solid ${PRT21_PALETTE.calfskinRule}`,
            opacity: greekP,
            transform: `translateY(${(1 - greekP) * 10}px)`,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              backgroundColor: PRT21_PALETTE.verdigris,
              display: "inline-block",
            }}
          />
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GREEK,
              fontWeight: 700,
              fontSize: 36,
              lineHeight: 1.24,
              color: PRT21_PALETTE.verdigris,
            }}
          >
            συνέστηκεν
          </span>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontVariationSettings: '"opsz" 36, "wght" 460',
              fontSize: 25,
              color: PRT21_PALETTE.minium,
            }}
          >
            synestēken
          </span>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 18,
              letterSpacing: "0.1em",
              color: PRT21_PALETTE.lampblack,
              opacity: 0.78,
            }}
          >
            PERF.ACT.IND · COHERE AS ONE
          </span>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              backgroundColor: PRT21_PALETTE.verdigris,
              display: "inline-block",
            }}
          />
        </div>

        {/* Verbatim Colossians 1:17 ESV in NEWSREADER ("opsz" 36) */}
        <div
          style={{
            maxWidth: 850,
            fontFamily: FOUNDRY_FONTS.NEWSREADER,
            fontVariationSettings: '"opsz" 36, "wght" 460',
            fontSize: 30,
            lineHeight: 1.36,
            color: PRT21_PALETTE.lampblack,
            opacity: verseP,
            transform: `translateY(${(1 - verseP) * 12}px)`,
          }}
        >
          “And he is before all things, and in him all things hold together.”
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #22 · PRT-22-Risograph-TwoInk-Gospel-Zine
// Romans 1:16 · Authentic Two-Drum Soy-Ink Risograph Zine:
// Pass 1 (0–0.9s): Federal Teal Drum (#0076BE) strikes vertically under
// KineticBlur (frame < 28), laying stochastic halftone starbursts, diagonal zine
// grid screens, and bullseye crop marks in outer wings (x < 420, x > 1480).
// Pass 2 (0.85–1.9s): Fluoro Coral Drum (#FF4656, mixBlendMode: "multiply")
// snaps into registration overtop, synthesizing deep #211B38 aubergine where
// coral & teal overlap, followed by quantized 6fps (±0.6px) drum breathe.
// ═══════════════════════════════════════════════════════════════════════════════

const PRT22_PALETTE = {
  oatmeal: "#ECE6D7",
  oatmealFiber: "#D6CCB7",
  oatmealSpeck: "#C5B9A1",
  fluoroCoral: "#FF4656",
  federalTeal: "#0076BE",
  aubergine: "#211B38",
  paperKnockout: "#FAF7F0",
} as const;

function buildZineStarburstPath(
  cx: number,
  cy: number,
  spikes: number,
  rOuter: number,
  rInner: number
): string {
  const pts: string[] = [];
  const total = spikes * 2;
  for (let i = 0; i < total; i++) {
    const ang = (i / total) * TAU - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `${pts.join(" ")} Z`;
}

const RisoBullseyeMark: React.FC<{ cx: number; cy: number; stroke: string }> = ({
  cx,
  cy,
  stroke,
}) => (
  <g>
    <circle cx={cx} cy={cy} r={11} fill="none" stroke={stroke} strokeWidth={1.6} />
    <circle cx={cx} cy={cy} r={5} fill="none" stroke={stroke} strokeWidth={1.4} />
    <line x1={cx - 17} y1={cy} x2={cx + 17} y2={cy} stroke={stroke} strokeWidth={1.4} />
    <line x1={cx} y1={cy - 17} x2={cx} y2={cy + 17} stroke={stroke} strokeWidth={1.4} />
  </g>
);

export const Prt22RisographTwoInkGospelZine: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Pass 1 (0–0.9s = frames 0..27): Federal Teal Drum vertical press strike
  const tealStrikeP = interpolate(frame, [0, 26], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.14, 0.94, 0.24, 1),
  });
  const tealOffsetY = (1 - tealStrikeP) * -76;

  // Pass 2 (0.85–1.9s = frames 25..57): Fluoro Coral Drum snaps into registration overtop
  const coralSnapP = interpolate(frame, [25, 55], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const coralSlideX = (1 - coralSnapP) * 24;
  const coralSlideY = (1 - coralSnapP) * 52;

  // Quantized 6fps (every 5 frames, 60 integer steps over 300 frames -> 100% periodic!)
  // ±0.6px mechanical Riso drum registration breathe once Pass 2 locks in
  const qStep = Math.floor(frame / 5);
  const qAngle = (qStep / 60) * TAU;
  const breatheAmp = coralSnapP;
  const regJitterX = Math.sin(qAngle * 7) * 0.6 * breatheAmp;
  const regJitterY = Math.cos(qAngle * 5) * 0.6 * breatheAmp;

  const copyRevealP = easeOutCubic((frame - 30) / 24);
  const metaRevealP = easeOutCubic((frame - 40) / 22);

  // Precomputed stochastic oatmeal chipboard fibers & stochastic halftone dot matrices
  const { chipboardFibers, stochasticHalftoneDots, leftStarD, rightStarD } = React.useMemo(() => {
    const fibers = Array.from({ length: 68 }, (_, i) => {
      const x = pr(2201 + i * 7) * WALL_W;
      const y = pr(2202 + i * 11) * WALL_H;
      const len = 4 + pr(2203 + i * 13) * 8;
      const ang = pr(2204 + i * 17) * TAU;
      return {
        x1: x,
        y1: y,
        x2: x + Math.cos(ang) * len,
        y2: y + Math.sin(ang) * len,
        color: i % 3 === 0 ? PRT22_PALETTE.oatmealSpeck : PRT22_PALETTE.oatmealFiber,
        width: 0.9 + pr(2205 + i * 19) * 0.9,
      };
    });

    // Stochastic FM-screen halftone dots for the 14px SVG pattern tile
    const dots = Array.from({ length: 18 }, (_, i) => ({
      cx: 2 + pr(2250 + i * 5) * 20,
      cy: 2 + pr(2260 + i * 9) * 20,
      r: 1.55 + pr(2270 + i * 13) * 1.35,
    }));

    return {
      chipboardFibers: fibers,
      stochasticHalftoneDots: dots,
      leftStarD: buildZineStarburstPath(218, 286, 14, 144, 78),
      rightStarD: buildZineStarburstPath(1682, 414, 14, 144, 78),
    };
  }, []);

  const tealHalftoneId = `${uid}-riso-teal-halftone`;
  const tealDiagGridId = `${uid}-riso-teal-diag`;
  const coralHalftoneId = `${uid}-riso-coral-halftone`;
  const coralCrossGridId = `${uid}-riso-coral-grid`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PRT22_PALETTE.oatmeal,
        overflow: "hidden",
      }}
    >
      {/* Recycled Oatmeal Chipboard Paper Stock & Organic Soy-Pulp Fibers */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {chipboardFibers.map((fb, idx) => (
          <line
            key={`fiber-${idx}`}
            x1={fb.x1}
            y1={fb.y1}
            x2={fb.x2}
            y2={fb.y2}
            stroke={fb.color}
            strokeWidth={fb.width}
            strokeLinecap="round"
            opacity={0.72}
          />
        ))}
      </svg>

      {/* ── PASS 1: RISO DRUM 01 · FEDERAL TEAL (#0076BE) UNDER KINETIC BLUR ── */}
      <KineticBlur active={frame < 28} width={WALL_W} height={WALL_H} shutterAngle={180}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `translateY(${tealOffsetY.toFixed(2)}px)`,
            opacity: clamp01(tealStrikeP * 1.4),
            pointerEvents: "none",
          }}
        >
          <svg width={WALL_W} height={WALL_H}>
            <defs>
              <pattern
                id={tealHalftoneId}
                width={24}
                height={24}
                patternUnits="userSpaceOnUse"
              >
                {stochasticHalftoneDots.map((d, idx) => (
                  <circle
                    key={`td-${idx}`}
                    cx={d.cx}
                    cy={d.cy}
                    r={d.r}
                    fill={PRT22_PALETTE.federalTeal}
                  />
                ))}
              </pattern>
              <pattern
                id={tealDiagGridId}
                width={14}
                height={14}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={14}
                  stroke={PRT22_PALETTE.federalTeal}
                  strokeWidth={3.2}
                />
              </pattern>
            </defs>

            {/* Left Outer Wing (x < 420): Teal Zine Grid Block, Halftone Starburst & Crop Marks */}
            <rect
              x={48}
              y={94}
              width={344}
              height={512}
              fill="none"
              stroke={PRT22_PALETTE.federalTeal}
              strokeWidth={2.4}
            />
            <rect
              x={64}
              y={112}
              width={164}
              height={224}
              fill={`url(#${tealDiagGridId})`}
              opacity={0.85}
            />
            <path
              d={leftStarD}
              fill={`url(#${tealHalftoneId})`}
              stroke={PRT22_PALETTE.federalTeal}
              strokeWidth={2.5}
            />
            <circle cx={218} cy={286} r={54} fill={PRT22_PALETTE.federalTeal} />
            {/* Solid Teal Overprint Calibration Band (synthesizes #211B38 with Pass 2 Coral!) */}
            <rect x={84} y={456} width={226} height={96} fill={PRT22_PALETTE.federalTeal} />
            <rect
              x={84}
              y={566}
              width={290}
              height={22}
              fill={`url(#${tealHalftoneId})`}
              stroke={PRT22_PALETTE.federalTeal}
              strokeWidth={1.6}
            />

            <RisoBullseyeMark cx={58} cy={54} stroke={PRT22_PALETTE.federalTeal} />
            <RisoBullseyeMark cx={392} cy={54} stroke={PRT22_PALETTE.federalTeal} />
            <RisoBullseyeMark cx={58} cy={646} stroke={PRT22_PALETTE.federalTeal} />
            <RisoBullseyeMark cx={392} cy={646} stroke={PRT22_PALETTE.federalTeal} />

            {/* Right Outer Wing (x > 1480): Mirrored Zine Architecture & Drum Color Step-Wedge */}
            <rect
              x={1508}
              y={94}
              width={344}
              height={512}
              fill="none"
              stroke={PRT22_PALETTE.federalTeal}
              strokeWidth={2.4}
            />
            <rect
              x={1672}
              y={364}
              width={164}
              height={224}
              fill={`url(#${tealDiagGridId})`}
              opacity={0.85}
            />
            <path
              d={rightStarD}
              fill={`url(#${tealHalftoneId})`}
              stroke={PRT22_PALETTE.federalTeal}
              strokeWidth={2.5}
            />
            <circle cx={1682} cy={414} r={54} fill={PRT22_PALETTE.federalTeal} />
            {/* Solid Teal Overprint Venn Disc in Upper Right Wing */}
            <circle cx={1648} cy={204} r={66} fill={PRT22_PALETTE.federalTeal} />

            <RisoBullseyeMark cx={1508} cy={54} stroke={PRT22_PALETTE.federalTeal} />
            <RisoBullseyeMark cx={1842} cy={54} stroke={PRT22_PALETTE.federalTeal} />
            <RisoBullseyeMark cx={1508} cy={646} stroke={PRT22_PALETTE.federalTeal} />
            <RisoBullseyeMark cx={1842} cy={646} stroke={PRT22_PALETTE.federalTeal} />
          </svg>
        </div>
      </KineticBlur>

      {/* ── PASS 2: RISO DRUM 02 · FLUORO CORAL (#FF4656, mixBlendMode: "multiply") ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          mixBlendMode: "multiply",
          opacity: clamp01(coralSnapP * 1.25),
          transform: `translate(${(coralSlideX + regJitterX).toFixed(2)}px, ${(coralSlideY + regJitterY).toFixed(2)}px)`,
          pointerEvents: "none",
        }}
      >
        <svg width={WALL_W} height={WALL_H}>
          <defs>
            <pattern
              id={coralHalftoneId}
              width={24}
              height={24}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(18)"
            >
              {stochasticHalftoneDots.map((d, idx) => (
                <circle
                  key={`cd-${idx}`}
                  cx={24 - d.cx}
                  cy={d.cy}
                  r={d.r * 1.05}
                  fill={PRT22_PALETTE.fluoroCoral}
                />
              ))}
            </pattern>
            <pattern
              id={coralCrossGridId}
              width={16}
              height={16}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-32)"
            >
              <line
                x1={0}
                y1={0}
                x2={0}
                y2={16}
                stroke={PRT22_PALETTE.fluoroCoral}
                strokeWidth={3.4}
              />
            </pattern>
          </defs>

          {/* Left Outer Wing Coral Overprint Layer (synthesizing #211B38 aubergine on overlap!) */}
          <rect
            x={51}
            y={97}
            width={344}
            height={512}
            fill="none"
            stroke={PRT22_PALETTE.fluoroCoral}
            strokeWidth={2.2}
          />
          <circle cx={248} cy={306} r={62} fill={PRT22_PALETTE.fluoroCoral} />
          <rect
            x={152}
            y={434}
            width={216}
            height={96}
            fill={PRT22_PALETTE.fluoroCoral}
          />
          <rect
            x={216}
            y={124}
            width={158}
            height={146}
            fill={`url(#${coralHalftoneId})`}
            stroke={PRT22_PALETTE.fluoroCoral}
            strokeWidth={2}
          />

          {/* Deliberate 2.2px misregistered bullseye marks */}
          <RisoBullseyeMark cx={60.2} cy={55.8} stroke={PRT22_PALETTE.fluoroCoral} />
          <RisoBullseyeMark cx={394.2} cy={55.8} stroke={PRT22_PALETTE.fluoroCoral} />
          <RisoBullseyeMark cx={60.2} cy={647.8} stroke={PRT22_PALETTE.fluoroCoral} />
          <RisoBullseyeMark cx={394.2} cy={647.8} stroke={PRT22_PALETTE.fluoroCoral} />

          {/* Right Outer Wing Coral Overprint Venn & Halftone Layer */}
          <rect
            x={1511}
            y={97}
            width={344}
            height={512}
            fill="none"
            stroke={PRT22_PALETTE.fluoroCoral}
            strokeWidth={2.2}
          />
          <circle cx={1704} cy={224} r={66} fill={PRT22_PALETTE.fluoroCoral} />
          <circle cx={1652} cy={432} r={62} fill={PRT22_PALETTE.fluoroCoral} />
          <rect
            x={1532}
            y={308}
            width={162}
            height={146}
            fill={`url(#${coralCrossGridId})`}
            stroke={PRT22_PALETTE.fluoroCoral}
            strokeWidth={2}
          />
          <rect
            x={1532}
            y={548}
            width={296}
            height={34}
            fill={`url(#${coralHalftoneId})`}
            stroke={PRT22_PALETTE.fluoroCoral}
            strokeWidth={1.8}
          />

          <RisoBullseyeMark cx={1510.2} cy={55.8} stroke={PRT22_PALETTE.fluoroCoral} />
          <RisoBullseyeMark cx={1844.2} cy={55.8} stroke={PRT22_PALETTE.fluoroCoral} />
          <RisoBullseyeMark cx={1510.2} cy={647.8} stroke={PRT22_PALETTE.fluoroCoral} />
          <RisoBullseyeMark cx={1844.2} cy={647.8} stroke={PRT22_PALETTE.fluoroCoral} />
        </svg>
      </div>

      {/* Paper-Knockout Zine Stamps Inside Outer Wing Overprints */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{
          position: "absolute",
          inset: 0,
          opacity: coralSnapP,
          pointerEvents: "none",
        }}
      >
        <rect x={152} y={456} width={158} height={74} fill={PRT22_PALETTE.aubergine} opacity={0.45} />
        <text
          x={231}
          y={499}
          textAnchor="middle"
          fill={PRT22_PALETTE.paperKnockout}
          fontFamily={FOUNDRY_FONTS.GEIST_MONO}
          fontSize={16}
          fontWeight={700}
          letterSpacing="0.14em"
        >
          POWER OF GOD
        </text>
        <text
          x={1676}
          y={219}
          textAnchor="middle"
          fill={PRT22_PALETTE.paperKnockout}
          fontFamily={FOUNDRY_FONTS.GEIST_MONO}
          fontSize={16}
          fontWeight={700}
          letterSpacing="0.14em"
        >
          ROM · 01:16
        </text>
      </svg>

      {/* ── CENTER SAFEBOX ZINE TYPOGRAPHY LOCKUP ── */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "center",
          alignItems: "center",
          gap: 20,
          padding: "18px 28px",
        }}
      >
        {/* Angled Riso Tape Bar with CABINET wght 800 #FAF7F0 Knockout Type */}
        <div
          style={{
            position: "relative",
            transform: `rotate(-1.35deg) translateY(${tealOffsetY * 0.35}px)`,
            opacity: clamp01(tealStrikeP * 1.4),
          }}
        >
          {/* Pass 2 Coral Misregistered Tape Shadow */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: PRT22_PALETTE.fluoroCoral,
              transform: `translate(${(3.2 + regJitterX).toFixed(2)}px, ${(2.6 + regJitterY).toFixed(2)}px)`,
              opacity: coralSnapP,
            }}
          />
          {/* Teal + Aubergine Overprint Tape Strip */}
          <div
            style={{
              position: "relative",
              padding: "9px 28px",
              background: `linear-gradient(90deg, ${PRT22_PALETTE.federalTeal} 0%, ${PRT22_PALETTE.aubergine} 46%, ${PRT22_PALETTE.aubergine} 100%)`,
              fontFamily: FOUNDRY_FONTS.CABINET,
              fontVariationSettings: '"wght" 800',
              fontSize: 24,
              letterSpacing: "0.14em",
              color: PRT22_PALETTE.paperKnockout,
              textTransform: "uppercase",
            }}
          >
            ROMANS 1:16 · UNASHAMED
          </div>
        </div>

        {/* CLASH wght 700 82px #211B38 Overprint Headline + 2.2px #FF4656 Coral Drum Ghost */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          {/* Drum 01 Teal Under-Pass Layer (visible during Pass 1, subtly edges Pass 2) */}
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              fontFamily: FOUNDRY_FONTS.CLASH,
              fontVariationSettings: '"wght" 700',
              fontSize: 82,
              lineHeight: 0.98,
              letterSpacing: "-0.02em",
              textTransform: "uppercase",
              color: PRT22_PALETTE.federalTeal,
              transform: `translate(-1.4px, ${(tealOffsetY * 0.45 - 1.1).toFixed(2)}px)`,
              opacity: clamp01(tealStrikeP * 1.3) * (1 - coralSnapP * 0.55),
              userSelect: "none",
              pointerEvents: "none",
            }}
          >
            <div>NOT ASHAMED</div>
            <div>OF THE GOSPEL</div>
          </div>

          {/* Drum 02 Authentic 2.2px #FF4656 Fluoro Coral Misregistration Ghost Layer */}
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              fontFamily: FOUNDRY_FONTS.CLASH,
              fontVariationSettings: '"wght" 700',
              fontSize: 82,
              lineHeight: 0.98,
              letterSpacing: "-0.02em",
              textTransform: "uppercase",
              color: PRT22_PALETTE.fluoroCoral,
              transform: `translate(${(2.2 + coralSlideX * 0.5 + regJitterX).toFixed(2)}px, ${(1.8 + coralSlideY * 0.35 + regJitterY).toFixed(2)}px)`,
              opacity: coralSnapP * 0.94,
              userSelect: "none",
              pointerEvents: "none",
            }}
          >
            <div>NOT ASHAMED</div>
            <div>OF THE GOSPEL</div>
          </div>

          {/* Primary #211B38 Multiply-Overprint Aubergine Headline */}
          <div
            style={{
              position: "relative",
              fontFamily: FOUNDRY_FONTS.CLASH,
              fontVariationSettings: '"wght" 700',
              fontSize: 82,
              lineHeight: 0.98,
              letterSpacing: "-0.02em",
              textTransform: "uppercase",
              color: PRT22_PALETTE.aubergine,
              opacity: clamp01(coralSnapP * 1.2),
            }}
          >
            <div>NOT ASHAMED</div>
            <div>OF THE GOSPEL</div>
          </div>
        </div>

        {/* Two-Drum Misregistered Divider Rule */}
        <div
          style={{
            position: "relative",
            width: 640,
            height: 6,
            opacity: copyRevealP,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: 2.5,
              backgroundColor: PRT22_PALETTE.federalTeal,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 2.2,
              height: 2.5,
              backgroundColor: PRT22_PALETTE.fluoroCoral,
              mixBlendMode: "multiply",
              transform: `translate(${(2.2 + regJitterX).toFixed(2)}px, ${regJitterY.toFixed(2)}px)`,
            }}
          />
        </div>

        {/* Paper-Knockout Zine Scripture Card in SATOSHI True Italic */}
        <div
          style={{
            maxWidth: 880,
            padding: "14px 28px",
            backgroundColor: PRT22_PALETTE.paperKnockout,
            border: `2px solid ${PRT22_PALETTE.aubergine}`,
            boxShadow: `${(4 + regJitterX).toFixed(2)}px ${(4 + regJitterY).toFixed(2)}px 0px ${PRT22_PALETTE.fluoroCoral}`,
            fontFamily: FOUNDRY_FONTS.SATOSHI,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 560',
            fontSize: 30,
            lineHeight: 1.36,
            color: PRT22_PALETTE.aubergine,
            opacity: copyRevealP,
            transform: `translateY(${(1 - copyRevealP) * 12}px)`,
          }}
        >
          “For I am not ashamed of the gospel, for it is the power of God for salvation to
          everyone who believes.”
        </div>

        {/* GEIST_MONO Drum Registration & Soy-Ink Colophon */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: "0.13em",
            color: PRT22_PALETTE.aubergine,
            opacity: metaRevealP,
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              backgroundColor: PRT22_PALETTE.federalTeal,
              display: "inline-block",
            }}
          />
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              backgroundColor: PRT22_PALETTE.fluoroCoral,
              marginLeft: -7,
              mixBlendMode: "multiply",
              display: "inline-block",
            }}
          />
          <span>DRUM 01 TEAL · DRUM 02 FLUORO CORAL · 300 DPI SOY INK</span>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 04B (Designs #21–#22) Anthology Registry Specs ───────────

export const PRINTMAKING_B_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "PRT-21-Lindisfarne-Lapis-Knotwork",
    world: "W04",
    number: 21,
    title: "8th-Century Celtic Lindisfarne Interlaced Carpet-Page Wings",
    component: Prt21LindisfarneLapisKnotwork,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "PRT-22-Risograph-TwoInk-Gospel-Zine",
    world: "W04",
    number: 22,
    title: "Two-Drum Fluoro-Coral & Federal-Teal Soy-Ink Halftone Zine",
    component: Prt22RisographTwoInkGospelZine,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
