import React, { useMemo } from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { z } from "zod";
import { useHoldMode } from "../core/choreography";
import { TAU, clamp01, easeOutCubic, easeOutExpo, useTimeline } from "../core/constants";
import { SlideDesignContext } from "../core/ContextDesignEngine";
import { DrawPath, OpticalGlow } from "../core/Materials";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import { ShaderStage } from "../core/WebGLStage";
import {
  ADVENT_HOPE,
  AdventHopeBG,
  buildLivingTornEdge,
  HopeBurst,
  HopeScript,
  HopeSparkle,
  StaggerGloock,
  TornRagSheet,
} from "../library/stages/AdventHopeTheme";

const { DISPLAY, BODY } = ADVENT_HOPE.FONTS;

// ═════════════════════════════════════════════════════════════════════════════
// WARM GOLD & BURNT-ORANGE WEBGL2 SHADERS (NATIVE TO ADVENT-HOPE PALETTE!)
// ═════════════════════════════════════════════════════════════════════════════

/** Warm Golden Acoustic Ripple Aura radiating rightward across Burnt-Orange Paper */
const GOLD_ACOUSTIC_RIPPLE_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uSeamX;
uniform float uEnter;

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  float ang = 6.2831853 * uLoopT;

  vec2 d = (uv - vec2(uSeamX, 0.50)) * vec2(aspect, 1.0);
  float r = length(d);
  float rightOnly = smoothstep(-0.01, 0.08, uv.x - uSeamX);
  float wave = 0.5 + 0.5 * sin(r * 30.0 - ang * 3.0);
  float glow = exp(-r * 2.1) * rightOnly * uEnter;

  vec3 gold = vec3(0.98, 0.88, 0.60);
  vec3 col = gold * glow * (0.14 + 0.22 * wave);
  outColor = vec4(col, clamp(glow * 0.45, 0.0, 0.55));
}`;

/** Warm Golden Forge-Ember Shimmer for Swords-Into-Plowshares Morph on Burnt-Orange */
const FORGE_GOLD_EMBER_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uMorph;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 forgeCenter = vec2(0.32, 0.50);
  vec2 d = (uv - forgeCenter) * vec2(aspect, 1.0);
  float r = length(d);

  float n = noise(uv * vec2(12.0, 8.0) - vec2(0.0, uLoopT * 3.0));
  float aura = exp(-r * 2.6) * (0.65 + 0.35 * n) * (0.4 + 0.6 * uMorph);
  vec3 gold = vec3(1.0, 0.90, 0.62);
  outColor = vec4(gold * aura * 0.42, clamp(aura * 0.42, 0.0, 0.48));
}`;

/** Expanding Golden Stillness Wave calming the storm across Burnt-Orange Sky */
const GOLDEN_STILLNESS_WAVE_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uCalm;

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  float ang = 6.2831853 * uLoopT;
  vec2 starPos = vec2(0.5, 0.78);
  vec2 d = (uv - starPos) * vec2(aspect, 1.0);
  float r = length(d);

  float horizRay = exp(-abs(d.y) * 32.0) * exp(-abs(d.x) * 1.4) * uCalm;
  float ring = exp(-abs(r - uCalm * 0.95) * 18.0) * (1.0 - uCalm * 0.65);
  float core = exp(-r * 4.2) * (0.88 + 0.12 * sin(ang * 2.0)) * uCalm;

  vec3 gold = vec3(1.0, 0.92, 0.68);
  vec3 col = gold * (core * 0.42 + horizRay * 0.35 + ring * 0.45);
  outColor = vec4(col, clamp(max(col.r, col.g), 0.0, 0.55));
}`;

// ═════════════════════════════════════════════════════════════════════════════
// AH-11: TORN CREAM SILENCE -> VIBRATING GOLD HYMNAL STRINGS ON BURNT-ORANGE
// Context: Malachi 4 -> Luke 2:13-14 (400 Silent Years Ruptured Into Song)
// ═════════════════════════════════════════════════════════════════════════════

export const AH11_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "Four hundred silent years on muted cream paper ripped open by a torn burnt-orange seam where five staff lines ignite into vibrating metallic-gold strings",
  sensoryAnchors: ["torn cream-to-orange seam", "muted flatline staff", "vibrating gold strings", "4-point star noteheads"],
  visualMetaphor:
    "Full-bleed torn paper transition at x=38% where five dead-flat terracotta staff lines on Warm Cream cross into Burnt-Orange paper and vibrate in standing transverse waves studded with 4-point gold star notes",
  spatialTopology: "horizontal-musical-staff",
  kineticMechanism:
    "Spring-driven jagged torn-paper reveal + damped standing-wave string harmonics + sequential diamond-star note crystallization",
  allowReferenceReuse: false,
};

export const AH11Schema = z.object({
  silentScript: z.string().default("Four hundred silent years"),
  silentCaption: z.string().default("No prophet. No open vision."),
  headline: z.string().default("Heaven broke the"),
  headlineScript: z.string().default("silence"),
  scripture: z
    .string()
    .default(
      "“Glory to God in the highest, and on earth peace among those with whom he is pleased!”"
    ),
  reference: z.string().default("LUKE 2:14"),
  showGuides: z.boolean().default(false),
});

export const AH11_TornSilenceToGloriaStrings: React.FC<z.infer<typeof AH11Schema>> = (raw) => {
  const props = AH11Schema.parse(raw);
  const { width, height, fps } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const tear = holdOnly
    ? 1
    : spring({ frame: frame - 10, fps, config: { damping: 13, stiffness: 90 } });

  const targetSeamX = safe.left + safe.width * 0.34;
  const seamX = interpolate(tear, [0, 1], [24, targetSeamX]);
  const seamEdge = buildLivingTornEdge(seamX, -14, seamX - 18, height + 14, t, 211, 48, 16);

  const staffTop = height * 0.455;
  const lineGap = 19;
  const safeRightX = safe.left + safe.width;
  const activeSpanW = Math.max(120, width - 24 - targetSeamX);

  const starNotes = [0.08, 0.19, 0.30, 0.41, 0.52, 0.63, 0.74, 0.85, 0.94];
  const noteSteps = [3.5, 2.5, 1.5, 1.5, 2.0, 1.0, 1.5, 2.5, 2.0];

  const wireY = (x: number, wIdx: number) => {
    const base = staffTop + wIdx * lineGap;
    if (x <= targetSeamX) return base;
    const u = (x - targetSeamX) / activeSpanW;
    const env = Math.sin(u * Math.PI) * Math.exp(-u * 0.75);
    const wave = Math.sin(u * Math.PI * (3 + (wIdx % 3)) - TAU * t * (2 + (wIdx % 2)));
    const amp = (holdOnly ? 5.2 : 5.2 + (1 - tear) * 9) * tear;
    return base + env * wave * amp;
  };

  return (
    <AdventHopeBG tone="orange" sparkles={14} seed={211}>
      {/* Left 38% Torn Warm-Cream Rag Sheet (The 400-Year Silent Era) */}
      <TornRagSheet
        tone="cream"
        poly={[[-20, -20], ...seamEdge, [-20, height + 20]]}
        tornEdges={[seamEdge]}
      />

      {/* Warm Golden Acoustic Wavefronts Radiating Across Burnt-Orange Right Side */}
      <ShaderStage
        fragmentShader={GOLD_ACOUSTIC_RIPPLE_SHADER}
        uniforms={{ uSeamX: targetSeamX / width, uEnter: tear }}
        mixBlendMode="screen"
      />

      {/* Full-Width 5-String Staff: Muted Terracotta Flatline (Cream Left) -> Vibrating Gold Strings (Orange Right) */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Left Dead-Flat Muted Terracotta Lines */}
        {[0, 1, 2, 3, 4].map((wi) => (
          <line
            key={`l-${wi}`}
            x1={0}
            y1={staffTop + wi * lineGap}
            x2={seamX}
            y2={staffTop + wi * lineGap}
            stroke="rgba(122, 42, 16, 0.32)"
            strokeWidth={1.7}
          />
        ))}

        {/* Whole-Rest Block & Fermata on Left Silent Side */}
        {tear > 0.4 && (
          <g opacity={tear * 0.72}>
            <rect
              x={safe.left + (targetSeamX - safe.left) * 0.45 - 14}
              y={staffTop + lineGap}
              width={28}
              height={9}
              fill={ADVENT_HOPE.TERRACOTTA}
            />
            <path
              d={`M ${safe.left + (targetSeamX - safe.left) * 0.45 - 18} ${staffTop - 12} A 18 13 0 0 1 ${safe.left + (targetSeamX - safe.left) * 0.45 + 18} ${staffTop - 12}`}
              fill="none"
              stroke={ADVENT_HOPE.TERRACOTTA}
              strokeWidth={2}
            />
            <circle cx={safe.left + (targetSeamX - safe.left) * 0.45} cy={staffTop - 14} r={2.8} fill={ADVENT_HOPE.TERRACOTTA} />
          </g>
        )}

        {/* Right Vibrating Metallic-Gold Strings */}
        {[0, 1, 2, 3, 4].map((wi) => {
          const samples = 54;
          const pts: string[] = [];
          for (let s = 0; s <= samples; s++) {
            const x = targetSeamX + (activeSpanW * s) / samples;
            pts.push(`${s === 0 ? "M" : "L"} ${x.toFixed(1)} ${wireY(x, wi).toFixed(1)}`);
          }
          return (
            <path
              key={`r-${wi}`}
              d={pts.join(" ")}
              fill="none"
              stroke={wi % 2 === 0 ? ADVENT_HOPE.GOLD_BRIGHT : ADVENT_HOPE.GOLD}
              strokeWidth={2.2}
              opacity={tear}
            />
          );
        })}

        {/* 9 Twinkling 4-Point Gold Star Noteheads Dancing Along the Singing Right Strings */}
        {starNotes.map((frac, ni) => {
          const nx = targetSeamX + 36 + (safeRightX - targetSeamX - 54) * frac;
          const st = noteSteps[ni];
          const wFloor = Math.min(4, Math.max(0, Math.round(st)));
          const ny = wireY(nx, wFloor) + (st - wFloor) * lineGap;
          const np = holdOnly ? 1 : easeOutExpo(clamp01((frame - (20 + ni * 3.5)) / 22));
          return (
            <g key={ni} opacity={np}>
              <line x1={nx} y1={ny} x2={nx} y2={ny - 28} stroke={ADVENT_HOPE.GOLD_BRIGHT} strokeWidth={1.8} />
              <HopeSparkle x={nx} y={ny} r={14} o={0.96} color={ni % 3 === 0 ? ADVENT_HOPE.CREAM : ADVENT_HOPE.GOLD_BRIGHT} />
            </g>
          );
        })}

        <HopeBurst x={targetSeamX} y={staffTop + lineGap * 2} at={16} n={16} spread={250} />
      </svg>

      {/* Sanctuary-Scale Typography Split Cleanly Across the Torn Seam */}
      <SafeBox showGuides={props.showGuides} style={{ justifyContent: "space-between", padding: "14px 0" }}>
        {/* Upper Band */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", width: "100%" }}>
          <div style={{ width: "31%", textAlign: "left", paddingRight: 16 }}>
            <HopeScript size={52} onCream delay={6}>
              {props.silentScript}
            </HopeScript>
            <div style={{ font: `500 28px/1.22 ${BODY}`, color: ADVENT_HOPE.TERRACOTTA, marginTop: 4 }}>
              {props.silentCaption}
            </div>
          </div>

          <div style={{ width: "63%", textAlign: "left", paddingLeft: 18 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18, flexWrap: "wrap" }}>
              <span style={{ font: `400 62px/1.08 ${DISPLAY}`, color: ADVENT_HOPE.CREAM }}>
                {props.headline}
              </span>
              <HopeScript size={76} delay={22}>
                {props.headlineScript}
              </HopeScript>
            </div>
          </div>
        </div>

        {/* Middle Staff Spacer */}
        <div style={{ height: 118, flexShrink: 0 }} />

        {/* Lower Band */}
        <div style={{ display: "flex", justifyContent: "flex-end", width: "100%" }}>
          <div style={{ width: "63%", textAlign: "left", paddingLeft: 18 }}>
            <div
              style={{
                font: `500 35px/1.28 ${BODY}`,
                color: ADVENT_HOPE.CREAM,
                opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 32) / 26)),
              }}
            >
              {props.scripture}
            </div>
            <div
              style={{
                marginTop: 10,
                font: `600 23px/1 ${BODY}`,
                letterSpacing: 7,
                color: ADVENT_HOPE.CREAM_SOFT,
                opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 42) / 22)),
              }}
            >
              {props.reference}
            </div>
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-12: INTERLACED RAG-PAPER TAPESTRY WEAVE (LUKE 24:27 — PROPHETIC THREADS)
// ═════════════════════════════════════════════════════════════════════════════

export const AH12_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "Dozens of centuries-apart promises physically woven over-and-under into a single living garment of fulfillment",
  sensoryAnchors: ["interlaced burnt-orange paper strips", "gold foil warp ribbons", "over-under paper shadows"],
  visualMetaphor:
    "Ten tactile Burnt-Orange, Terracotta, and Metallic-Gold paper ribbons sliding from opposing axes to weave an authentic over-and-under rag-paper tapestry swatch studded with 4-point gold stars",
  spatialTopology: "wing-loom-convergence",
  kineticMechanism:
    "Orthogonal spring-driven paper strip insertion with true checkerboard over-under z-depth shadows",
  allowReferenceReuse: false,
};

export const AH12Schema = z.object({
  word: z.string().default("WOVEN"),
  script: z.string().default("every promise kept"),
  body: z
    .string()
    .default(
      "“And beginning with Moses and all the Prophets, he interpreted to them in all the Scriptures the things concerning himself.”"
    ),
  reference: z.string().default("LUKE 24:27"),
  showGuides: z.boolean().default(false),
});

export const AH12_WovenRagTapestryProphecy: React.FC<z.infer<typeof AH12Schema>> = (raw) => {
  const props = AH12Schema.parse(raw);
  const { width, height, fps } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const cols = 5;
  const rows = 5;
  const gridX = safe.left + 12;
  const gridY = safe.top + 48;
  const gridW = 370;
  const gridH = safe.height - 96;
  const stripW = 46;
  const stripH = 46;

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={14} seed={212}>
      {/* Tactile Over-Under Rag-Paper Ribbon Tapestry extending from Left & Top/Bottom Edges */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Incoming Horizontal Weft Ribbons from Left Edge (x = -20 -> gridX + gridW) */}
        {Array.from({ length: rows }, (_, ri) => {
          const p = holdOnly
            ? 1
            : spring({ frame: frame - (4 + ri * 4), fps, config: { damping: 14, stiffness: 95 } });
          const cy = gridY + ((ri + 0.5) * gridH) / rows;
          const endX = interpolate(p, [0, 1], [-40, gridX + gridW + 14]);
          const fill = ri % 2 === 0 ? ADVENT_HOPE.ORANGE : "#b83812";
          return (
            <rect
              key={`h-base-${ri}`}
              x={-20}
              y={cy - stripH * 0.5}
              width={Math.max(0, endX + 20)}
              height={stripH}
              rx={3}
              fill={fill}
              opacity={0.94}
            />
          );
        })}

        {/* Incoming Vertical Warp Ribbons from Top/Bottom Edges */}
        {Array.from({ length: cols }, (_, ci) => {
          const p = holdOnly
            ? 1
            : spring({ frame: frame - (10 + ci * 4), fps, config: { damping: 14, stiffness: 95 } });
          const cx = gridX + ((ci + 0.5) * gridW) / cols;
          const curH = interpolate(p, [0, 1], [0, height + 40]);
          const fill = ci === 2 ? ADVENT_HOPE.GOLD : ci % 2 === 0 ? ADVENT_HOPE.CREAM : "#e8ab5a";
          return (
            <rect
              key={`v-base-${ci}`}
              x={cx - stripW * 0.5}
              y={ci % 2 === 0 ? -20 : height + 20 - curH}
              width={stripW}
              height={curH}
              fill={fill}
              stroke="rgba(90, 20, 0, 0.22)"
              strokeWidth={1}
            />
          );
        })}

        {/* True Over-Under Interlaced Patches where Horizontal Weft Passes OVER Vertical Warp! */}
        {Array.from({ length: rows }, (_, ri) =>
          Array.from({ length: cols }, (_, ci) => {
            if ((ri + ci) % 2 !== 0) return null;
            const p = holdOnly ? 1 : clamp01((frame - (18 + (ri + ci) * 2.5)) / 14);
            const cx = gridX + ((ci + 0.5) * gridW) / cols;
            const cy = gridY + ((ri + 0.5) * gridH) / rows;
            const fill = ri % 2 === 0 ? ADVENT_HOPE.ORANGE : "#b83812";
            const tw = 0.65 + 0.35 * Math.sin(TAU * t * 2 + ri + ci);
            return (
              <g key={`over-${ri}-${ci}`} opacity={p}>
                <rect
                  x={cx - stripW * 0.5 - 5}
                  y={cy - stripH * 0.5}
                  width={stripW + 10}
                  height={stripH}
                  fill={fill}
                />
                {/* Shadow lines on left & right of vertical warp underpass */}
                <line
                  x1={cx - stripW * 0.5}
                  y1={cy - stripH * 0.5}
                  x2={cx - stripW * 0.5}
                  y2={cy + stripH * 0.5}
                  stroke="rgba(60, 12, 0, 0.42)"
                  strokeWidth={2.5}
                />
                <line
                  x1={cx + stripW * 0.5}
                  y1={cy - stripH * 0.5}
                  x2={cx + stripW * 0.5}
                  y2={cy + stripH * 0.5}
                  stroke="rgba(60, 12, 0, 0.42)"
                  strokeWidth={2.5}
                />
                <HopeSparkle x={cx} y={cy} r={11} o={tw} color={ADVENT_HOPE.GOLD_BRIGHT} />
              </g>
            );
          })
        )}
      </svg>

      {/* Right-Column Sanctuary-Scale Typography */}
      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div style={{ width: "57%", textAlign: "left", paddingLeft: 20 }}>
          <StaggerGloock word={props.word} size={114} color={ADVENT_HOPE.ORANGE} seed={12} delay={8} dropPhysics />
          <div>
            <HopeScript size={68} onCream delay={24} style={{ marginTop: 4 }}>
              {props.script}
            </HopeScript>
          </div>
          <div
            style={{
              font: `500 39px/1.3 ${BODY}`,
              color: ADVENT_HOPE.TERRACOTTA,
              marginTop: 14,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 30) / 24)),
            }}
          >
            {props.body}
          </div>
          <div
            style={{
              marginTop: 18,
              font: `600 25px/1 ${BODY}`,
              letterSpacing: 8,
              color: ADVENT_HOPE.ORANGE,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 40) / 20)),
            }}
          >
            {props.reference}
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-13: SWORDS INTO PLOWSHARES — CONTINUOUS SPLINE MORPH & FORGE SPARKS
// Context: Micah 4:3 / Isaiah 2:4 ("Neither shall they learn war anymore")
// ═════════════════════════════════════════════════════════════════════════════

export const AH13_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "Christ's reign does not merely declare a fragile truce; it melts the geometry of violence into an instrument of harvest",
  sensoryAnchors: ["golden forge embers", "iron war-blade", "curved harvest plowshare", "sprouting golden wheat"],
  visualMetaphor:
    "Engraved metallic-gold iron war-blade heated by a WebGL2 golden forge aura that erupts in 4-point sparks and spline-morphs continuously into a sweeping harvest plowshare & wheat stalk",
  spatialTopology: "cantilever-counterweight",
  kineticMechanism:
    "Vertex-matched cubic-spline geometric interpolation (sword -> plowshare) + radial 4-point forge burst + unfurling golden grain",
  allowReferenceReuse: false,
};

export const AH13Schema = z.object({
  script: z.string().default("Swords into plowshares"),
  statement: z.string().default("He doesn’t just pause the war. He remakes the weapon."),
  scripture: z
    .string()
    .default(
      "“They shall beat their swords into plowshares, and their spears into pruning hooks... neither shall they learn war anymore.”"
    ),
  reference: z.string().default("MICAH 4:3"),
  showGuides: z.boolean().default(false),
});

export const AH13_SwordsToPlowsharesForge: React.FC<z.infer<typeof AH13Schema>> = (raw) => {
  const props = AH13Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const morph = holdOnly ? 1 : easeOutExpo(clamp01((frame - 18) / 48));
  const wheatP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 44) / 34));

  // Vertex-matched 10-anchor polygon morphing an upright Sword into an unmistakable Antique Curved Harvest Plow!
  const swordPts: [number, number][] = [
    [0, -185],    // Sword tip
    [16, -120],   // Upper right blade
    [20, 36],     // Lower right blade
    [68, 36],     // Right crossguard
    [22, 56],     // Hilt right
    [16, 138],    // Pommel right
    [-16, 138],   // Pommel left
    [-22, 56],    // Hilt left
    [-68, 36],    // Left crossguard
    [-16, -120],  // Upper left blade
  ];

  const plowPts: [number, number][] = [
    [-92, -134],  // Sweeping left plow-handle grip
    [-58, -118],  // Handle inner neck
    [-22, 18],    // Plow beam elbow
    [54, 48],     // Moldboard upper crest
    [138, 118],   // Forward soil-slicing plowshare point!
    [46, 136],    // Curved share sole
    [-42, 128],   // Share heel
    [-54, 72],    // Beam lower knee
    [-82, -32],   // Lower handle curve
    [-114, -118], // Outer handle grip
  ];

  const cx = safe.left + 148;
  const cy = height * 0.51;

  const morphedD =
    "M " +
    swordPts
      .map((sp, i) => {
        const pp = plowPts[i];
        const x = cx + sp[0] + (pp[0] - sp[0]) * morph;
        const y = cy + sp[1] + (pp[1] - sp[1]) * morph;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" L ") +
    " Z";

  const sway = Math.sin(TAU * t) * 5;

  return (
    <AdventHopeBG tone="orange" sparkles={16} seed={213}>
      <ShaderStage
        fragmentShader={FORGE_GOLD_EMBER_SHADER}
        uniforms={{ uMorph: morph }}
        mixBlendMode="screen"
      />

      <OpticalGlow x={cx + 20} y={cy + 20} radius={185} color="255, 224, 140" intensity={0.34} />

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Morphing Metallic-Gold Sword -> Harvest Plowshare */}
        <path
          d={morphedD}
          fill="rgba(246, 226, 168, 0.22)"
          stroke={ADVENT_HOPE.GOLD_BRIGHT}
          strokeWidth={3.6}
          strokeLinejoin="round"
        />

        {/* Golden Harvest Furrow & Arching Wheat Stalks Blooming out of the Plowshare! */}
        {wheatP > 0.02 && (
          <g opacity={wheatP}>
            <DrawPath
              d={`M ${(cx - 65).toFixed(1)} ${(cy + 144).toFixed(1)} Q ${(cx + 45).toFixed(1)} ${(cy + 158).toFixed(1)} ${(cx + 165).toFixed(1)} ${(cy + 132).toFixed(1)}`}
              progress={wheatP}
              stroke={ADVENT_HOPE.GOLD_BRIGHT}
              strokeWidth={2.6}
            />
            <DrawPath
              d={`M ${(cx + 68).toFixed(1)} ${(cy + 96).toFixed(1)} Q ${(cx + 95 + sway * 0.5).toFixed(1)} ${(cy - 20).toFixed(1)} ${(cx + 124 + sway).toFixed(1)} ${(cy - 128).toFixed(1)}`}
              progress={wheatP}
              stroke={ADVENT_HOPE.GOLD_BRIGHT}
              strokeWidth={2.6}
            />
            {[0, 1, 2, 3, 4].map((gi) => {
              const gx = cx + 88 + gi * 7.5 + sway * (0.3 + gi * 0.14);
              const gy = cy - 18 - gi * 22;
              return (
                <g key={gi}>
                  <ellipse cx={gx - 9} cy={gy} rx={5} ry={10} transform={`rotate(-28 ${gx - 9} ${gy})`} fill={ADVENT_HOPE.GOLD_BRIGHT} />
                  <ellipse cx={gx + 9} cy={gy - 4} rx={5} ry={10} transform={`rotate(28 ${gx + 9} ${gy - 4})`} fill={ADVENT_HOPE.GOLD_BRIGHT} />
                </g>
              );
            })}
          </g>
        )}

        <HopeBurst x={cx + 24} y={cy + 30} at={22} n={20} spread={240} />
      </svg>

      {/* Right-Column Sanctuary Typography */}
      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div style={{ width: "65%", textAlign: "left", paddingLeft: 18 }}>
          <HopeScript size={74} delay={6}>
            {props.script}
          </HopeScript>
          <div
            style={{
              font: `400 54px/1.15 ${DISPLAY}`,
              color: ADVENT_HOPE.CREAM,
              marginTop: 6,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 16) / 26)),
            }}
          >
            {props.statement}
          </div>
          <div
            style={{
              font: `500 33px/1.3 ${BODY}`,
              color: ADVENT_HOPE.CREAM_SOFT,
              marginTop: 18,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 32) / 24)),
            }}
          >
            {props.scripture}
          </div>
          <div
            style={{
              marginTop: 14,
              font: `600 23px/1 ${BODY}`,
              letterSpacing: 7,
              color: ADVENT_HOPE.GOLD_BRIGHT,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 40) / 20)),
            }}
          >
            {props.reference}
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-14: STUMP OF JESSE — TERRACOTTA & GOLD WOODCUT TREE RINGS ON WARM CREAM
// Context: Isaiah 11:1 ("A shoot from the stump of Jesse")
// ═════════════════════════════════════════════════════════════════════════════

export const AH14_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "After royal history is chopped down to a seasoned stump, new messianic life sprouts straight out of the deadwood center",
  sensoryAnchors: ["terracotta woodcut growth rings", "heartwood cracks", "burnt-orange & gold living shoot"],
  visualMetaphor:
    "Twenty-six Perlin-warped terracotta and metallic-gold woodcut growth rings on Warm Cream rag paper with a vibrant Burnt-Orange and 24k-Gold shoot unfurling straight out of the heartwood pith",
  spatialTopology: "macro-specimen-split",
  kineticMechanism:
    "Radial concentric ring etching + organic stem growth + periodic breeze leaf sway & Bethlehem star bud",
  allowReferenceReuse: false,
};

export const AH14Schema = z.object({
  headline: z.string().default("OUT OF THE STUMP"),
  script: z.string().default("a living branch"),
  scripture: z
    .string()
    .default(
      "“There shall come forth a shoot from the stump of Jesse, and a branch from his roots shall bear fruit.”"
    ),
  reference: z.string().default("ISAIAH 11:1"),
  showGuides: z.boolean().default(false),
});

export const AH14_StumpOfJesseWoodcutShoot: React.FC<z.infer<typeof AH14Schema>> = (raw) => {
  const props = AH14Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const ringEnter = holdOnly ? 1 : easeOutCubic(clamp01(frame / 36));
  const shootP = holdOnly ? 1 : easeOutExpo(clamp01((frame - 22) / 44));

  const cx = safe.left + 196;
  const cy = height * 0.54;
  const maxR = 186;

  const woodcutRings = useMemo(() => {
    const makeRing = (radius: number, idx: number, outer = false) => {
      const steps = 80;
      const pts: string[] = [];
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * TAU;
        const warp = noise2D(`ah-rc-${idx}`, Math.cos(a) * 1.7 + idx * 0.08, Math.sin(a) * 1.7);
        const bark = outer ? noise2D("ah-bark", Math.cos(a) * 8, Math.sin(a) * 8) * 6 : 0;
        const r = radius * (1 + 0.065 * warp) + bark;
        pts.push(
          `${s === 0 ? "M" : "L"} ${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r * 0.96).toFixed(1)}`
        );
      }
      return pts.join(" ") + " Z";
    };
    return {
      barkD: makeRing(maxR, 99, true),
      rings: Array.from({ length: 24 }, (_, i) => ({
        d: makeRing((maxR * 0.9 * (i + 1)) / 24, i + 1),
        gold: (i + 1) % 4 === 0,
        idx: i,
      })),
    };
  }, [cx, cy]);

  const sway = Math.sin(TAU * t) * 5;
  const stemD = `M ${cx} ${cy} C ${cx - 12} ${cy - 70}, ${cx + 14 + sway * 0.5} ${cy - 140}, ${cx + 24 + sway} ${cy - 212}`;
  const leaves = [
    { x: cx - 1 + sway * 0.18, y: cy - 52, ang: -42 + sway * 0.4, sc: 0.92, d: 28 },
    { x: cx + 4 + sway * 0.35, y: cy - 88, ang: 38 + sway * 0.5, sc: 1.1, d: 33 },
    { x: cx + 10 + sway * 0.55, y: cy - 126, ang: -34 + sway * 0.6, sc: 1.2, d: 38 },
    { x: cx + 17 + sway * 0.75, y: cy - 164, ang: 32 + sway * 0.7, sc: 1.12, d: 43 },
  ];

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={14} seed={214}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Warm Woodcut Cedar Stump Cross-Section on Cream Paper */}
        <g opacity={ringEnter}>
          <path d={woodcutRings.barkD} fill="rgba(217, 70, 26, 0.08)" stroke={ADVENT_HOPE.TERRACOTTA} strokeWidth={3} />
          {woodcutRings.rings.map((rg) => (
            <path
              key={rg.idx}
              d={rg.d}
              fill="none"
              stroke={rg.gold ? "#c99238" : "rgba(122, 42, 16, 0.34)"}
              strokeWidth={rg.gold ? 1.7 : 1}
              opacity={holdOnly ? 1 : clamp01((frame - rg.idx * 0.9) / 16)}
            />
          ))}
          {/* Radial Heartwood Drying Checks */}
          {[0.5, 1.8, 3.1, 4.6].map((ang, ci) => (
            <line
              key={ci}
              x1={cx + Math.cos(ang) * 44}
              y1={cy + Math.sin(ang) * 44}
              x2={cx + Math.cos(ang) * (maxR * 0.88)}
              y2={cy + Math.sin(ang) * (maxR * 0.88)}
              stroke={ADVENT_HOPE.TERRACOTTA}
              strokeWidth={2.2}
              opacity={0.42}
            />
          ))}
        </g>

        {/* Living Burnt-Orange & Gold Shoot Sprouting Out of the Center Pith! */}
        <circle cx={cx} cy={cy} r={7 * shootP} fill={ADVENT_HOPE.ORANGE} />
        <DrawPath d={stemD} progress={shootP} stroke={ADVENT_HOPE.ORANGE} strokeWidth={4.2} />

        {leaves.map((lf, li) => {
          const lp = holdOnly ? 1 : easeOutExpo(clamp01((frame - lf.d) / 22));
          return (
            <g
              key={li}
              transform={`translate(${lf.x.toFixed(1)} ${lf.y.toFixed(1)}) rotate(${lf.ang.toFixed(1)}) scale(${(lf.sc * lp).toFixed(3)})`}
              opacity={lp}
            >
              <path
                d="M 0 0 C 12 -18, 34 -20, 48 -4 C 34 12, 14 10, 0 0 Z"
                fill={ADVENT_HOPE.ORANGE}
                stroke={ADVENT_HOPE.GOLD}
                strokeWidth={1.6}
              />
              <path d="M 3 0 Q 24 -4 42 -3.5" fill="none" stroke={ADVENT_HOPE.CREAM} strokeWidth={1.2} />
            </g>
          );
        })}

        {/* Apex 4-Point Bethlehem Star Bloom */}
        <HopeSparkle
          x={cx + 24 + sway}
          y={cy - 222}
          r={28 * shootP}
          o={shootP}
          color={ADVENT_HOPE.ORANGE}
        />
        <HopeBurst x={cx} y={cy} at={24} n={12} spread={170} color={ADVENT_HOPE.ORANGE} />
      </svg>

      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div style={{ width: "56%", textAlign: "left", paddingLeft: 12 }}>
          <StaggerGloock word={props.headline} size={64} color={ADVENT_HOPE.ORANGE} seed={14} delay={8} />
          <div>
            <HopeScript size={72} onCream delay={22} style={{ marginTop: 4 }}>
              {props.script}
            </HopeScript>
          </div>
          <div
            style={{
              font: `500 40px/1.3 ${BODY}`,
              color: ADVENT_HOPE.TERRACOTTA,
              marginTop: 12,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 28) / 24)),
            }}
          >
            {props.scripture}
          </div>
          <div
            style={{
              marginTop: 18,
              font: `600 24px/1 ${BODY}`,
              letterSpacing: 8,
              color: ADVENT_HOPE.ORANGE,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 38) / 20)),
            }}
          >
            {props.reference}
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AH-15: TURBULENT TORN-PAPER STORM WAVES STILLED BY HIS VOICE (MARK 4:39)
// Context: "Peace! Be still! And the wind ceased, and there was a great calm."
// ═════════════════════════════════════════════════════════════════════════════

export const AH15_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "Violent, tossing chaos physically bowing flat into mirror-still calm at a single spoken word from Christ",
  sensoryAnchors: ["tossing torn-paper storm waves", "spoken golden command", "expanding stillness ring", "calm cream sea"],
  visualMetaphor:
    "Four overlapping Burnt-Orange and Warm-Cream torn rag-paper storm waves pitching violently across the wall until a spoken gold script command and WebGL2 stillness ring damp them into a calm horizon",
  spatialTopology: "radial-horizon-threshold",
  kineticMechanism:
    "Exponential wave-amplitude damping envelope driven by radial golden stillness wave propagation",
  allowReferenceReuse: false,
};

export const AH15Schema = z.object({
  commandScript: z.string().default("Peace! Be still!"),
  headline: z.string().default("PRINCE OF PEACE"),
  scripture: z
    .string()
    .default(
      "“And he awoke and rebuked the wind and said to the sea, ‘Peace! Be still!’ And the wind ceased, and there was a great calm.”"
    ),
  reference: z.string().default("MARK 4:39"),
  showGuides: z.boolean().default(false),
});

export const AH15_StormRagWavesStilled: React.FC<z.infer<typeof AH15Schema>> = (raw) => {
  const props = AH15Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  // From f=0..34 storm waves pitch wildly; from f=34..82 the spoken word damps the storm into a gentle breath!
  const calm = holdOnly ? 1 : easeOutCubic(clamp01((frame - 28) / 54));
  const stormAmp = holdOnly ? 4.5 : interpolate(calm, [0, 1], [58, 4.5]);

  const buildWaveEdge = (baseY: number, freq: number, speed: number, seed: number): [number, number][] => {
    const n = 64;
    return Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n;
      const x = -20 + u * (width + 40);
      const chop =
        Math.sin(u * Math.PI * freq + (holdOnly ? TAU * t : frame * speed) + seed) * stormAmp +
        noise2D(`wv-${seed}`, u * 7, Math.cos(TAU * t)) * (6 + (1 - calm) * 18);
      return [x, baseY + chop];
    });
  };

  const wave1 = buildWaveEdge(355, 4.5, 0.22, 1);
  const wave2 = buildWaveEdge(392, 5.5, -0.26, 4);
  const wave3 = buildWaveEdge(432, 3.8, 0.19, 9);

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={16} seed={215}>
      <ShaderStage
        fragmentShader={GOLDEN_STILLNESS_WAVE_SHADER}
        uniforms={{ uCalm: calm }}
        mixBlendMode="screen"
      />

      {/* 3 Overlapping Torn Rag-Paper Wave Layers Calming into a Tranquil Cream Sea */}
      <TornRagSheet
        tone="cream"
        poly={[...wave1, [width + 20, height + 20], [-20, height + 20]]}
        tornEdges={[wave1]}
        shadowOpacity={0.32}
      />
      <TornRagSheet
        tone="orange"
        poly={[...wave2, [width + 20, height + 20], [-20, height + 20]]}
        tornEdges={[wave2]}
        shadowOpacity={0.34}
      />
      <TornRagSheet
        tone="cream"
        poly={[...wave3, [width + 20, height + 20], [-20, height + 20]]}
        tornEdges={[wave3]}
        shadowOpacity={0.42}
      />

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <HopeSparkle x={width * 0.5} y={62} r={30 * calm} o={0.92 * calm} />
        <HopeBurst x={width * 0.5} y={62} at={28} n={18} spread={260} />
      </svg>

      <SafeBox showGuides={props.showGuides} style={{ justifyContent: "space-between", padding: "26px 0 14px" }}>
        {/* Upper Burnt-Orange Vault: Spoken Command & Staggered Gloock Title */}
        <div style={{ paddingTop: 42 }}>
          <HopeScript size={74} delay={12}>
            {props.commandScript}
          </HopeScript>
          <div style={{ marginTop: 4 }}>
            <StaggerGloock word={props.headline} size={86} color={ADVENT_HOPE.CREAM} seed={15} delay={22} />
          </div>
        </div>

        {/* Lower Stilled Warm-Cream Sea: Verbatim Mark 4:39 */}
        <div style={{ paddingTop: 36 }}>
          <div
            style={{
              font: `500 37px/1.28 ${BODY}`,
              color: ADVENT_HOPE.TERRACOTTA,
              maxWidth: 980,
              opacity: calm,
            }}
          >
            {props.scripture}
          </div>
          <div
            style={{
              marginTop: 12,
              font: `600 24px/1 ${BODY}`,
              letterSpacing: 8,
              color: ADVENT_HOPE.ORANGE,
              opacity: calm,
            }}
          >
            {props.reference}
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

export const ADVENT_HOPE_5_HEROES = [
  {
    id: "AH-11-Torn-Silence-To-Gloria-Strings",
    comp: AH11_TornSilenceToGloriaStrings,
    schema: AH11Schema,
    designContext: AH11_DESIGN_CONTEXT,
  },
  {
    id: "AH-12-Woven-Rag-Tapestry-Prophecy",
    comp: AH12_WovenRagTapestryProphecy,
    schema: AH12Schema,
    designContext: AH12_DESIGN_CONTEXT,
  },
  {
    id: "AH-13-Swords-To-Plowshares-Forge",
    comp: AH13_SwordsToPlowsharesForge,
    schema: AH13Schema,
    designContext: AH13_DESIGN_CONTEXT,
  },
  {
    id: "AH-14-Stump-Of-Jesse-Woodcut-Shoot",
    comp: AH14_StumpOfJesseWoodcutShoot,
    schema: AH14Schema,
    designContext: AH14_DESIGN_CONTEXT,
  },
  {
    id: "AH-15-Storm-Rag-Waves-Stilled",
    comp: AH15_StormRagWavesStilled,
    schema: AH15Schema,
    designContext: AH15_DESIGN_CONTEXT,
  },
] as const;
