import React, { useMemo } from "react";
import { useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { z } from "zod";
import { useHoldMode } from "../core/choreography";
import { TAU, clamp01, easeOutCubic, easeOutExpo, pr, useTimeline } from "../core/constants";
import { SlideDesignContext } from "../core/ContextDesignEngine";
import { FONTS } from "../core/fonts";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
} from "../core/Materials";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import { MeasuredScriptureBlock } from "../core/TypeSystem";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../core/WebGLStage";
import { FOUNDRY_FONTS } from "../library/tokens/foundryFonts";
import {
  ADVENT_TYPE,
  AdventTypeStage,
  buildFourSidedDecklePath,
} from "../library/stages/AdventTypeStage";

// ═════════════════════════════════════════════════════════════════════════════
// BESPOKE CONTEXT-BORN WEBGL2 SHADERS (AT-11, AT-13, AT-15)
// ═════════════════════════════════════════════════════════════════════════════

/**
 * AT-11 Shader: Acoustic Golden Resonance Wavefronts radiating strictly rightward
 * from the Incarnation Strike Bar while keeping the left 400-year silence zone muted.
 */
const ACOUSTIC_STRIKE_AURA_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uStrikeX;
uniform float uEnter;
uniform float uLumaCap;
${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  float ang = 6.2831853 * uLoopT;

  // Left of uStrikeX = cold silent 400-year void; Right of uStrikeX = warm resonant choir aura
  vec2 strikePos = vec2(uStrikeX, 0.50);
  vec2 d = (uv - strikePos) * vec2(aspect, 1.0);
  float r = length(d);

  float rightMask = smoothstep(-0.02, 0.09, uv.x - uStrikeX);
  float ripples = 0.5 + 0.5 * sin(r * 34.0 - ang * 3.0);
  float env = exp(-r * 1.95) * rightMask * uEnter;

  vec3 warmGold = vec3(0.95, 0.78, 0.40);
  vec3 deepTeal = vec3(0.04, 0.36, 0.38);

  vec3 col = deepTeal * (env * 0.42) + warmGold * (env * (0.20 + 0.24 * ripples));
  // Bright vertical strike-line ignition right at uStrikeX
  float barGlow = exp(-abs(uv.x - uStrikeX) * 85.0) * exp(-abs(uv.y - 0.5) * 3.2) * uEnter;
  col += vec3(1.0, 0.90, 0.64) * barGlow * 0.45;

  col = applyCenterLumaCap(col, uv, uLumaCap);
  float alpha = clamp(max(max(col.r, col.g), col.b) * 1.25, 0.0, 0.85);
  outColor = vec4(col, alpha);
}`;

/**
 * AT-13 Shader: Gravity-Fed Luminous 24k Gold Kenosis Stream pouring diagonally
 * downward from upper-left divine glory into lower-right humble crimson earth.
 */
const KENOSIS_CASCADE_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uPour;
uniform float uLumaCap;
${GLSL_LUMA_CAP_FN}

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
  float ang = 6.2831853 * uLoopT;

  // Diagonal descent corridor from top-left (0.24, 0.88) to bottom-right (0.76, 0.16)
  // Note: WebGL vUv.y = 1.0 at top, 0.0 at bottom
  float expectedY = mix(0.88, 0.16, clamp((uv.x - 0.22) / 0.56, 0.0, 1.0));
  float distDiag = abs(uv.y - expectedY);

  // Flowing downward gold filaments
  float flowPhase = uv.y * 9.0 + uLoopT * 3.0;
  float n1 = noise(vec2(uv.x * 14.0, flowPhase));
  float n2 = noise(vec2(uv.x * 28.0 - 3.1, flowPhase * 1.6));
  float filaments = pow(n1 * 0.65 + n2 * 0.35, 2.2);

  float progMask = smoothstep(1.0 - uPour, 1.0 - uPour + 0.18, 1.0 - uv.y + 0.15);
  float corridor = exp(-distDiag * 7.5) * progMask;

  // Upper-left crown radiance transitioning into warm crimson-earth glow below
  float crownGlow = exp(-length((uv - vec2(0.24, 0.86)) * vec2(1.6, 1.0)) * 3.4);
  vec3 celestialGold = vec3(0.98, 0.86, 0.54);
  vec3 humbleEmber = vec3(0.78, 0.22, 0.14);
  vec3 streamTint = mix(humbleEmber, celestialGold, clamp(uv.y * 1.15, 0.0, 1.0));

  vec3 col = celestialGold * crownGlow * 0.36 + streamTint * corridor * (0.22 + 0.55 * filaments);
  col += vec3(0.95, 0.78, 0.42) * (0.04 * sin(ang) + 0.04) * corridor;
  col = applyCenterLumaCap(col, uv, uLumaCap);

  float alpha = clamp(max(max(col.r, col.g), col.b) * 1.15, 0.0, 0.88);
  outColor = vec4(col, alpha);
}`;

/**
 * AT-15 Shader: Physical Snell's-Law Slit-Beam & Crown-Glass Prism Dispersion
 * on Obsidian Charcoal. A single razor-thin beam pierces vast darkness from upper-left,
 * strikes an off-axis prism at (0.355, 0.50), and unpacks into the 4 Advent-Type color bands!
 */
const ADVENT_PRISM_DISPERSION_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uBeam;
uniform float uLumaCap;
${GLSL_LUMA_CAP_FN}

// Distance from point p to segment a->b
float segDist(vec2 p, vec2 a, vec2 b, out float hOut) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  hOut = clamp(dot(pa, ba) / max(0.0001, dot(ba, ba)), 0.0, 1.0);
  return length(pa - ba * hOut);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  float ang = 6.2831853 * uLoopT;

  // Deep obsidian-charcoal chamber ground
  vec3 chamber = vec3(0.072, 0.074, 0.064);

  // Subtle prism breathing tilt
  float tilt = 0.016 * sin(ang);
  vec2 srcPos = vec2(0.025, 0.77);
  vec2 hitPos = vec2(0.342, 0.505);
  vec2 exitPos = vec2(0.376, 0.492);

  // 1. Incoming razor-thin coherent white-gold slit beam (srcPos -> hitPos)
  vec2 pA = uv * vec2(aspect, 1.0);
  float hIn = 0.0;
  float dIn = segDist(pA, srcPos * vec2(aspect, 1.0), hitPos * vec2(aspect, 1.0), hIn);
  float inReach = smoothstep(hIn - 0.05, hIn, clamp(uBeam * 1.8, 0.0, 1.0));
  float laserCore = exp(-dIn * 210.0) * inReach;
  float laserHalo = exp(-dIn * 36.0) * 0.30 * inReach;

  vec3 col = chamber;
  col += vec3(0.98, 0.95, 0.84) * (laserCore * 0.95 + laserHalo);

  // Internal glass caustic bridge inside prism (hitPos -> exitPos)
  float hMid = 0.0;
  float dMid = segDist(pA, hitPos * vec2(aspect, 1.0), exitPos * vec2(aspect, 1.0), hMid);
  float midReach = smoothstep(0.45, 0.62, uBeam);
  col += vec3(0.96, 0.86, 0.62) * exp(-dMid * 80.0) * 0.65 * midReach;

  // 2. Refracted Snell Dispersion Fan exiting right face (uv.x > exitPos.x)
  if (uv.x > exitPos.x - 0.01) {
    float dx = max(0.001, uv.x - exitPos.x);
    float fanReach = smoothstep(dx - 0.08, dx, max(0.0, (uBeam - 0.45) * 1.25));
    float slope = (uv.y - exitPos.y) / dx;

    // 4 distinct Advent-Type wavelength slopes (Crimson, 24k Gold, Cotton Ivory, Peacock Teal)
    float sCrimson =  0.25 + tilt;
    float sGold    =  0.07 + tilt * 0.9;
    float sIvory   = -0.11 + tilt * 0.8;
    float sTeal    = -0.30 + tilt * 0.7;

    // Bandwidth widens smoothly with distance dx while intensity attenuates gently so text stays super legible
    float bw = 9.5 / (0.35 + dx * 1.45);
    float atten = exp(-dx * 0.95) * fanReach * smoothstep(-0.005, 0.02, uv.x - exitPos.x);

    float b1 = exp(-abs(slope - sCrimson) * bw);
    float b2 = exp(-abs(slope - sGold) * bw);
    float b3 = exp(-abs(slope - sIvory) * bw);
    float b4 = exp(-abs(slope - sTeal) * bw);

    vec3 cCrimson = vec3(0.82, 0.18, 0.12);
    vec3 cGold    = vec3(0.94, 0.77, 0.38);
    vec3 cIvory   = vec3(0.95, 0.94, 0.84);
    vec3 cTeal    = vec3(0.06, 0.56, 0.58);

    vec3 spectrum = (cCrimson * b1 * 0.54 + cGold * b2 * 0.56 + cIvory * b3 * 0.42 + cTeal * b4 * 0.58) * atten;
    col += spectrum;
  }

  // Pinpoint aperture glint on upper-left border
  float apDist = length((uv - srcPos) * vec2(aspect, 1.0));
  col += vec3(1.0, 0.94, 0.75) * exp(-apDist * 55.0) * 0.85 * clamp(uBeam * 3.0, 0.0, 1.0);

  col = applyCenterLumaCap(col, uv, uLumaCap);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

// ═════════════════════════════════════════════════════════════════════════════
// AT-11: HYMNAL CARILLON — 400 YEARS OF SILENCE SHATTERED BY SONG (LUKE 2:13–14)
// Context-Born Spatial Topology: "horizontal-musical-staff"
// ═════════════════════════════════════════════════════════════════════════════

export const AT11_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "Four hundred years of intertestamental prophetic flatline between Malachi and Luke rupturing into the angelic Gloria",
  sensoryAnchors: ["taut brass staff wires", "muted whole rest", "harmonic string pluck", "Gregorian Veni Emmanuel neumes"],
  visualMetaphor:
    "Five taut 24k-gold musical staff strings dead-flat across the left 400-year silent span, struck at the Incarnation double-barline into standing transverse harmonic waves with square Gregorian neumes crystallizing along the vibrating wires",
  spatialTopology: "horizontal-musical-staff",
  kineticMechanism:
    "Damped transverse standing-wave string physics + sequential medieval square-neume crystallization over the pack's authentic hymnal folio",
  allowReferenceReuse: false,
};

export const AT11Schema = z.object({
  silentEraLabel: z.string().default("400 YEARS · PROPHETIC FLATLINE"),
  silentNote: z
    .string()
    .default("Malachi sealed the scroll. Four empires rose and fell without a single prophetic word."),
  kicker: z.string().default("LUKE 2:13–14 · THE RUPTURE OF GLORIA"),
  leadScript: z.string().default("Then suddenly—"),
  headlinePrefix: z.string().default("SILENCE BECAME A"),
  headlineAccent: z.string().default("SONG"),
  scripture: z
    .string()
    .default(
      "And suddenly there was with the angel a multitude of the heavenly host praising God and saying, “Glory to God in the highest, and on earth peace!”"
    ),
  reference: z.string().default("LUKE 2:13–14 · ESV"),
  showGuides: z.boolean().default(false),
});

export const AT11_HymnalCarillonSilence: React.FC<z.infer<typeof AT11Schema>> = (raw) => {
  const props = AT11Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const strikeEnter = holdOnly ? 1 : easeOutExpo(clamp01((frame - 14) / 38));
  const silentEnter = holdOnly ? 1 : easeOutCubic(clamp01(frame / 26));

  // Incarnation Strike Coordinate sits 35% inside SafeBox, dividing Silence (left) from Song (right)
  const safeRightX = safe.left + safe.width;
  const strikeX = safe.left + safe.width * 0.35;
  const staffTop = height * 0.455;
  const lineGap = Math.max(15, height * 0.025);
  const staffMidY = staffTop + lineGap * 2;
  const deckleD = useMemo(
    () => buildFourSidedDecklePath(width, height, 24, 311, 5.2),
    [width, height]
  );

  // Veni, Veni Emmanuel opening melody notes placed on the 5 vibrating lines/spaces (0 = top wire, 4 = bottom wire)
  const neumes = useMemo(
    () => [
      { step: 4.0, lyric: "Ve-", frac: 0.07 },
      { step: 3.0, lyric: "ni,", frac: 0.15 },
      { step: 2.0, lyric: "Ve-", frac: 0.23 },
      { step: 2.0, lyric: "ni", frac: 0.31 },
      { step: 2.0, lyric: "Em-", frac: 0.40 },
      { step: 2.5, lyric: "ma-", frac: 0.49 },
      { step: 1.5, lyric: "nu-", frac: 0.58 },
      { step: 2.0, lyric: "el", frac: 0.67 },
      { step: 2.5, lyric: "Glo-", frac: 0.77 },
      { step: 3.0, lyric: "ria", frac: 0.87 },
    ],
    []
  );

  const rightSpanEnd = width - 30;
  const activeSpanW = Math.max(100, rightSpanEnd - strikeX);

  const computeWireY = (x: number, wireIdx: number) => {
    const baseY = staffTop + wireIdx * lineGap;
    if (x <= strikeX) return baseY;
    const u = (x - strikeX) / activeSpanW;
    const standingEnv = Math.sin(u * Math.PI) * Math.exp(-u * 0.85);
    const harmonic = Math.sin(u * Math.PI * (3 + (wireIdx % 3)) - TAU * t * (2 + (wireIdx % 2)));
    const pluckAmp = (holdOnly ? 4.8 : 4.8 + (1 - strikeEnter) * 9.0) * strikeEnter;
    return baseY + standingEnv * harmonic * pluckAmp;
  };

  return (
    <AdventTypeStage ground="hymnal-charcoal" goldDeckleFrame frameInset={24} stars={false} seed={311} vignette={0.42}>
      {/* Faint Charcoal-Teal Veil over the pack's authentic Veni Emmanuel sheet-music print (clipped to 4-sided torn deckle edge) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          clipPath: `path("${deckleD}")`,
          background:
            "linear-gradient(90deg, rgba(20, 21, 18, 0.86) 0%, rgba(18, 22, 20, 0.82) 38%, rgba(6, 46, 48, 0.72) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* WebGL2 Acoustic Harmonic Resonance Wavefronts strictly to the right of strikeX */}
      <ShaderStage
        fragmentShader={ACOUSTIC_STRIKE_AURA_SHADER}
        uniforms={{
          uStrikeX: strikeX / Math.max(1, width),
          uEnter: strikeEnter,
        }}
        mixBlendMode="screen"
        opacity={0.85}
        lumaCap={0.28}
      />

      <OpticalGlow
        x={strikeX}
        y={staffMidY}
        radius={150}
        color="245, 225, 164"
        intensity={0.34 * strikeEnter}
      />

      {/* Full-Span 5-Wire Brass Musical Staff: Flatline Silence (Left) -> Vibrating Harmonic Song (Right) */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Century Flatline Tick Marks along the Left 400-Year Silence Zone */}
        {["400 BC", "300 BC", "200 BC", "100 BC", "4 BC"].map((era, ei) => {
          const tx = 64 + ((strikeX - 96) * ei) / 4;
          return (
            <g key={era} opacity={silentEnter * 0.55}>
              <line
                x1={tx}
                y1={staffTop - 10}
                x2={tx}
                y2={staffTop + lineGap * 4 + 10}
                stroke="#9e9a89"
                strokeWidth={1}
                strokeDasharray="2 3"
              />
              <text
                x={tx}
                y={staffTop + lineGap * 4 + 26}
                textAnchor="middle"
                fill="#b0ac99"
                style={{ font: `600 10px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, letterSpacing: "0.14em" }}
              >
                {era}
              </text>
            </g>
          );
        })}

        {/* Muted Whole-Rest Block hanging from Wire 2 in the Silent Zone */}
        <g opacity={silentEnter * 0.72}>
          <rect
            x={safe.left + (strikeX - safe.left) * 0.46 - 13}
            y={staffTop + lineGap}
            width={26}
            height={lineGap * 0.48}
            fill="#8e8a79"
          />
          <path
            d={`M ${safe.left + (strikeX - safe.left) * 0.46 - 16} ${staffTop - 12} A 16 12 0 0 1 ${safe.left + (strikeX - safe.left) * 0.46 + 16} ${staffTop - 12}`}
            fill="none"
            stroke="#8e8a79"
            strokeWidth={1.6}
          />
          <circle cx={safe.left + (strikeX - safe.left) * 0.46} cy={staffTop - 14} r={2.4} fill="#8e8a79" />
        </g>

        {/* Left Dead-Flat Iron Wires (x = 28 -> strikeX) */}
        {[0, 1, 2, 3, 4].map((wIdx) => {
          const y = staffTop + wIdx * lineGap;
          return (
            <line
              key={`flat-${wIdx}`}
              x1={28}
              y1={y}
              x2={strikeX}
              y2={y}
              stroke="rgba(196, 191, 172, 0.34)"
              strokeWidth={1.35}
              opacity={silentEnter}
            />
          );
        })}

        {/* Right Vibrating 24k-Gold Harmonic Wires (x = strikeX -> width - 28) */}
        {[0, 1, 2, 3, 4].map((wIdx) => {
          const samples = 56;
          const pts: string[] = [];
          for (let s = 0; s <= samples; s++) {
            const x = strikeX + (activeSpanW * s) / samples;
            const y = computeWireY(x, wIdx);
            pts.push(`${s === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
          }
          return (
            <path
              key={`vib-${wIdx}`}
              d={pts.join(" ")}
              fill="none"
              stroke={wIdx % 2 === 0 ? ADVENT_TYPE.GOLD_BRIGHT : ADVENT_TYPE.GOLD}
              strokeWidth={1.85}
              opacity={0.3 + 0.7 * strikeEnter}
            />
          );
        })}

        {/* Measure Barlines across the Singing Right Staff */}
        {[0.34, 0.68].map((mf, mi) => {
          const mx = strikeX + (safeRightX - strikeX) * mf;
          return (
            <line
              key={`mbar-${mi}`}
              x1={mx}
              y1={staffTop}
              x2={mx}
              y2={staffTop + lineGap * 4}
              stroke="rgba(245, 225, 164, 0.32)"
              strokeWidth={1.1}
              opacity={strikeEnter}
            />
          );
        })}

        {/* Incarnation Double-Barline & Golden Tuning Strike Bar at strikeX */}
        <g opacity={strikeEnter}>
          <line
            x1={strikeX - 5}
            y1={staffTop - 18}
            x2={strikeX - 5}
            y2={staffTop + lineGap * 4 + 18}
            stroke={ADVENT_TYPE.GOLD}
            strokeWidth={1.6}
          />
          <line
            x1={strikeX}
            y1={staffTop - 26}
            x2={strikeX}
            y2={staffTop + lineGap * 4 + 26}
            stroke={ADVENT_TYPE.GOLD_BRIGHT}
            strokeWidth={4}
          />
          <circle cx={strikeX + 9} cy={staffTop + lineGap * 1.5} r={2.6} fill={ADVENT_TYPE.GOLD_BRIGHT} />
          <circle cx={strikeX + 9} cy={staffTop + lineGap * 2.5} r={2.6} fill={ADVENT_TYPE.GOLD_BRIGHT} />
        </g>

        {/* Crystallizing Square & Diamond Gregorian Neumes riding the Vibrating Gold Wires (STRICTLY right of strikeX!) */}
        {neumes.map((n, ni) => {
          const nx = strikeX + 34 + (safeRightX - strikeX - 58) * n.frac;
          const wireFloor = Math.min(4, Math.max(0, Math.round(n.step)));
          const baseWireY = computeWireY(nx, wireFloor);
          const ny = baseWireY + (n.step - wireFloor) * lineGap;
          const np = holdOnly ? 1 : easeOutExpo(clamp01((frame - (20 + ni * 3.5)) / 22));
          const isAccent = ni === 4 || ni === 6 || ni === 8;

          return (
            <g
              key={ni}
              transform={`translate(${nx.toFixed(1)} ${(ny + (1 - np) * 14).toFixed(1)})`}
              opacity={np}
            >
              {/* Vertical Gregorian Stem */}
              <line
                x1={6}
                y1={0}
                x2={6}
                y2={-24}
                stroke={ADVENT_TYPE.GOLD_BRIGHT}
                strokeWidth={1.6}
              />
              {/* Authentic Square / Diamond Chant Punctum Notehead */}
              <rect
                x={-6.5}
                y={-5.5}
                width={13}
                height={11}
                rx={1.5}
                transform={isAccent ? "rotate(45)" : undefined}
                fill={isAccent ? ADVENT_TYPE.CRIMSON : ADVENT_TYPE.GOLD_BRIGHT}
                stroke={ADVENT_TYPE.CREAM}
                strokeWidth={1.1}
              />
              {ni < neumes.length - 1 && (
                <text
                  x={0}
                  y={lineGap * 2.6}
                  textAnchor="middle"
                  fill="rgba(246, 247, 226, 0.58)"
                  style={{ font: `500 11px/1 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}` }}
                >
                  {n.lyric}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Asymmetric Horizontal-Staff Typography inside SafeBox */}
      <SafeBox
        showGuides={props.showGuides}
        style={{
          justifyContent: "space-between",
          alignItems: "stretch",
          padding: "16px 0",
        }}
      >
        {/* TOP BAND (above the 5-wire staff): Left Muted Silence vs Right Rupture of Song */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", width: "100%" }}>
          {/* Left 32%: Silent Era */}
          <div style={{ width: "32%", textAlign: "left", paddingRight: 16, opacity: silentEnter }}>
            <div
              style={{
                font: `600 11.5px/1.2 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.2em",
                color: "#b8b4a0",
                marginBottom: 8,
              }}
            >
              {props.silentEraLabel}
            </div>
            <div
              style={{
                font: `400 17px/1.38 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                color: "rgba(232, 229, 204, 0.72)",
              }}
            >
              {props.silentNote}
            </div>
          </div>

          {/* Right 63%: Flush-Left Proclamation aligned to the Incarnation Double-Barline */}
          <div style={{ width: "63%", textAlign: "left", paddingLeft: 10 }}>
            <MaskedLine delay={12} duration={22} distance={14}>
              <div
                style={{
                  font: `600 12.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                  letterSpacing: "0.24em",
                  color: ADVENT_TYPE.GOLD_BRIGHT,
                  marginBottom: 4,
                }}
              >
                {props.kicker}
              </div>
            </MaskedLine>

            <div style={{ marginBottom: -8 }}>
              <CalligraphyWrite text={props.leadScript} size={44} delay={16} duration={32} variant="gold" />
            </div>

            <MaskedLine delay={20} duration={28} distance={28}>
              <div
                style={{
                  font: `700 50px/1.06 ${FONTS.CINEMA}`,
                  letterSpacing: "0.03em",
                  color: ADVENT_TYPE.CREAM,
                }}
              >
                {props.headlinePrefix} <GoldFoilText>{props.headlineAccent}</GoldFoilText>
              </div>
            </MaskedLine>
          </div>
        </div>

        {/* Spacer reserving the exact vertical band occupied by the 5-wire vibrating brass staff */}
        <div style={{ height: lineGap * 4 + 54, flexShrink: 0 }} />

        {/* BOTTOM BAND (beneath the 5-wire staff): Left Historical Span Tag + Right Verbatim Luke 2:13-14 */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", width: "100%" }}>
          <div style={{ width: "32%", textAlign: "left", opacity: silentEnter * 0.82 }}>
            <div
              style={{
                display: "inline-block",
                padding: "6px 12px",
                border: "1px solid rgba(184, 180, 160, 0.32)",
                font: `600 10.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.18em",
                color: "#c5c1ae",
              }}
            >
              MALACHI 4:6 → LUKE 2:13
            </div>
          </div>

          <div style={{ width: "63%", textAlign: "left", paddingLeft: 10 }}>
            <MaskedLine delay={32} duration={26} distance={18}>
              <MeasuredScriptureBlock
                text={props.scripture}
                fontFamily={FOUNDRY_FONTS.NEWSREADER_ITALIC}
                minSize={19}
                maxSize={25}
                maxWidth={630}
                maxHeight={102}
                align="left"
                quotes={false}
                color={ADVENT_TYPE.CREAM}
                accentColor={ADVENT_TYPE.GOLD_BRIGHT}
              />
            </MaskedLine>
            <MaskedLine delay={42} duration={20} distance={12}>
              <div
                style={{
                  marginTop: 8,
                  font: `700 12px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                  letterSpacing: "0.22em",
                  color: ADVENT_TYPE.GOLD_BRIGHT,
                }}
              >
                {props.reference}
              </div>
            </MaskedLine>
          </div>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AT-12: THE JACQUARD LOOM OF PROPHECY — WARP & WEFT CONVERGENCE (LUKE 24:27)
// Context-Born Spatial Topology: "wing-loom-convergence"
// ═════════════════════════════════════════════════════════════════════════════

export const AT12_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "Centuries-apart Hebrew prophecies across Law, Prophets, and Psalms pulled taut into one seamless woven fulfillment in Christ",
  sensoryAnchors: ["catenary warp threads", "prophecy bobbins", "Jacquard brass shuttle", "over-under woven tapestry"],
  visualMetaphor:
    "Thirty-two catenary warp and weft threads anchored to Old Testament prophecy bobbins in the outer wings converging into a live Jacquard weaver's frame interlacing crimson, peacock-teal, and 24k-gold cloth",
  spatialTopology: "wing-loom-convergence",
  kineticMechanism:
    "Self-threading catenary Bézier tension lines feeding an over-under basketweave grid with a reciprocating brass weaver's shuttle",
  allowReferenceReuse: false,
};

export const AT12Schema = z.object({
  kicker: z.string().default("PROPHETIC CONVERGENCE · 300+ THREADS, ONE GARMENT"),
  leadScript: z.string().default("Not coincidence, but tapestry"),
  headlineTop: z.string().default("WOVEN ACROSS"),
  headlineBottom: z.string().default("THE CENTURIES"),
  scripture: z
    .string()
    .default(
      "And beginning with Moses and all the Prophets, he interpreted to them in all the Scriptures the things concerning *himself*."
    ),
  reference: z.string().default("LUKE 24:27 · ESV"),
  showGuides: z.boolean().default(false),
});

export const AT12_PropheticWarpWeftLoom: React.FC<z.infer<typeof AT12Schema>> = (raw) => {
  const props = AT12Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const threadDraw = holdOnly ? 1 : easeOutExpo(clamp01(frame / 44));
  const weaveReveal = holdOnly ? 1 : easeOutCubic(clamp01((frame - 14) / 48));

  // Loom Frame occupies the left 38% of SafeBox
  const loomX = safe.left + 8;
  const loomW = Math.round(safe.width * 0.37);
  const loomY = safe.top + 28;
  const loomH = safe.height - 56;

  const prophecyBobbins = [
    { ref: "GEN 3:15", color: ADVENT_TYPE.CRIMSON },
    { ref: "GEN 22:18", color: ADVENT_TYPE.TEAL },
    { ref: "2 SAM 7:12", color: ADVENT_TYPE.GOLD_DEEP },
    { ref: "PSA 22:16", color: ADVENT_TYPE.CRIMSON },
    { ref: "ISA 7:14", color: ADVENT_TYPE.TEAL },
    { ref: "ISA 9:6", color: ADVENT_TYPE.GOLD_DEEP },
    { ref: "MIC 5:2", color: ADVENT_TYPE.CRIMSON },
    { ref: "ZEC 9:9", color: ADVENT_TYPE.TEAL },
  ];

  // Swatch interior coordinates inside the brass Jacquard frame
  const swX = loomX + 96;
  const swY = loomY + 40;
  const swW = loomW - 116;
  const swH = loomH - 84;
  const cols = 13;
  const rows = 15;

  // Reciprocating brass shuttle gliding across the lower active shed
  const shuttlePhase = Math.cos(TAU * t);
  const shuttleCenterX = swX + swW * 0.5 + shuttlePhase * (swW * 0.36);
  const shuttleY = swY + swH + 16;

  return (
    <AdventTypeStage ground="cream" goldDeckleFrame frameInset={24} stars={false} seed={312} vignette={0.2}>
      {/* Full-Canvas SVG: Wing Catenary Threads + Brass Jacquard Loom + Over-Under Woven Cloth */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* 18 Left-Wing Catenary Weft Threads sweeping from Left Gold Deckle Edge into the Loom */}
        {Array.from({ length: 18 }, (_, i) => {
          const u = i / 17;
          const startY = 58 + u * (height - 116);
          const endY = swY + 8 + u * (swH - 16);
          const hum = Math.sin(TAU * t * 2 + i * 0.7) * 2.2;
          const col =
            i % 3 === 0 ? ADVENT_TYPE.CRIMSON : i % 3 === 1 ? ADVENT_TYPE.TEAL : ADVENT_TYPE.GOLD_DEEP;
          const d = `M 28 ${startY.toFixed(1)} C ${(loomX * 0.42).toFixed(1)} ${(startY + hum * 2).toFixed(1)}, ${(loomX * 0.76).toFixed(1)} ${(endY - hum).toFixed(1)}, ${swX.toFixed(1)} ${endY.toFixed(1)}`;
          return (
            <DrawPath
              key={`lw-${i}`}
              d={d}
              progress={threadDraw}
              stroke={col}
              strokeWidth={i % 2 === 0 ? 1.55 : 1.05}
              opacity={0.44}
            />
          );
        })}

        {/* 10 Faint Right-Wing Counter-Tension Guide Threads anchoring the Loom to the Right Border */}
        {Array.from({ length: 10 }, (_, i) => {
          const u = i / 9;
          const startY = 92 + u * (height - 184);
          const midY = loomY + 50 + u * (loomH - 100);
          const d = `M ${(width - 28).toFixed(1)} ${startY.toFixed(1)} C ${(width - 180).toFixed(1)} ${(startY + 14).toFixed(1)}, ${(safe.right + 20).toFixed(1)} ${midY.toFixed(1)}, ${(safe.right - 24).toFixed(1)} ${midY.toFixed(1)}`;
          return (
            <path
              key={`rw-${i}`}
              d={d}
              fill="none"
              stroke={i % 2 === 0 ? "rgba(156, 120, 52, 0.22)" : "rgba(6, 89, 92, 0.16)"}
              strokeWidth={1.1}
              opacity={threadDraw}
            />
          );
        })}

        {/* Outer Brass & Walnut Jacquard Weaver's Frame */}
        <g opacity={weaveReveal}>
          <rect
            x={loomX}
            y={loomY}
            width={loomW}
            height={loomH}
            fill="rgba(242, 239, 216, 0.88)"
            stroke={ADVENT_TYPE.GOLD_DEEP}
            strokeWidth={2}
          />
          {/* Top & Bottom Brass Heddle Rollers */}
          <rect x={loomX - 4} y={loomY - 6} width={loomW + 8} height={12} rx={3} fill={ADVENT_TYPE.CHARCOAL} stroke={ADVENT_TYPE.GOLD} strokeWidth={1.2} />
          <rect x={loomX - 4} y={loomY + loomH - 6} width={loomW + 8} height={12} rx={3} fill={ADVENT_TYPE.CHARCOAL} stroke={ADVENT_TYPE.GOLD} strokeWidth={1.2} />

          {/* 8 Micro-Labeled Old Testament Prophecy Bobbin Tags inside Left Gutter of Loom */}
          {prophecyBobbins.map((b, bi) => {
            const by = swY + 10 + (bi * (swH - 20)) / (prophecyBobbins.length - 1);
            return (
              <g key={b.ref}>
                <line x1={loomX + 82} y1={by} x2={swX} y2={by} stroke={b.color} strokeWidth={1.6} />
                <circle cx={loomX + 82} cy={by} r={3} fill={b.color} />
                <text
                  x={loomX + 74}
                  y={by + 3.5}
                  textAnchor="end"
                  fill={ADVENT_TYPE.INK_DARK}
                  style={{ font: `700 9.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, letterSpacing: "0.08em" }}
                >
                  {b.ref}
                </text>
              </g>
            );
          })}

          {/* Continuous Vertical Warp Threads (stretched between top & bottom brass rollers) */}
          {Array.from({ length: cols }, (_, ci) => {
            const cx = swX + ((ci + 0.5) * swW) / cols;
            return (
              <line
                key={`warp-${ci}`}
                x1={cx}
                y1={loomY + 6}
                x2={cx}
                y2={loomY + loomH - 6}
                stroke={ci % 2 === 0 ? ADVENT_TYPE.TEAL : ADVENT_TYPE.GOLD_DEEP}
                strokeWidth={2.2}
                opacity={0.45}
              />
            );
          })}

          {/* True Over-Under Interlaced Woven Brocade Capsules (Star-Cross Jacquard Motif!) */}
          {Array.from({ length: rows }, (_, ri) => {
            const rowP = holdOnly ? 1 : clamp01((frame - (16 + ri * 2.4)) / 16);
            const ry = swY + ((ri + 0.5) * swH) / rows;
            const cellW = swW / cols;
            const cellH = swH / rows;
            const midC = Math.floor(cols / 2);
            const midR = Math.floor(rows / 2);

            return (
              <g key={`row-${ri}`} opacity={rowP}>
                {Array.from({ length: cols }, (_, ci) => {
                  const cx = swX + (ci + 0.5) * cellW;
                  const dx = Math.abs(ci - midC);
                  const dy = Math.abs(ri - midR);
                  // Sacred diamond/cross brocade gold figure woven into the center of the swatch!
                  const isGoldFigure =
                    (dx === 0 && dy <= 5) ||
                    (dy === 0 && dx <= 4) ||
                    dx + dy === 3 ||
                    (dx === 2 && dy === 2);
                  const warpOver = (ri + ci) % 2 === 0;

                  const weftColor = isGoldFigure
                    ? ADVENT_TYPE.GOLD
                    : ri % 2 === 0
                      ? ADVENT_TYPE.CRIMSON
                      : ADVENT_TYPE.CRIMSON_DEEP;
                  const warpColor = isGoldFigure
                    ? ADVENT_TYPE.GOLD_BRIGHT
                    : ci % 2 === 0
                      ? ADVENT_TYPE.TEAL
                      : ADVENT_TYPE.CHARCOAL;

                  return warpOver ? (
                    <g key={ci}>
                      <rect
                        x={cx - cellW * 0.48}
                        y={ry - cellH * 0.24}
                        width={cellW * 0.96}
                        height={cellH * 0.48}
                        rx={2}
                        fill={weftColor}
                      />
                      <rect
                        x={cx - cellW * 0.24}
                        y={ry - cellH * 0.46}
                        width={cellW * 0.48}
                        height={cellH * 0.92}
                        rx={2}
                        fill={warpColor}
                        stroke="rgba(24, 20, 14, 0.22)"
                        strokeWidth={0.6}
                      />
                    </g>
                  ) : (
                    <g key={ci}>
                      <rect
                        x={cx - cellW * 0.24}
                        y={ry - cellH * 0.46}
                        width={cellW * 0.48}
                        height={cellH * 0.92}
                        rx={2}
                        fill={warpColor}
                      />
                      <rect
                        x={cx - cellW * 0.48}
                        y={ry - cellH * 0.24}
                        width={cellW * 0.96}
                        height={cellH * 0.48}
                        rx={2}
                        fill={weftColor}
                        stroke="rgba(24, 20, 14, 0.22)"
                        strokeWidth={0.6}
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Active Golden Weft Thread & Reciprocating Walnut/Brass Weaver's Shuttle */}
          <line
            x1={swX}
            y1={shuttleY}
            x2={shuttleCenterX}
            y2={shuttleY}
            stroke={ADVENT_TYPE.CRIMSON}
            strokeWidth={2}
          />
          <g transform={`translate(${shuttleCenterX.toFixed(1)} ${shuttleY.toFixed(1)})`}>
            <path
              d="M -28 0 Q -14 -7 0 -7 Q 14 -7 28 0 Q 14 7 0 7 Q -14 7 -28 0 Z"
              fill={ADVENT_TYPE.CHARCOAL}
              stroke={ADVENT_TYPE.GOLD}
              strokeWidth={1.5}
            />
            <rect x={-10} y={-2.5} width={20} height={5} rx={2} fill={ADVENT_TYPE.CRIMSON} />
          </g>
        </g>
      </svg>

      {/* Right-Column Swiss Editorial Typography inside SafeBox (Strictly clear of Left Loom Frame!) */}
      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: "57%",
            textAlign: "left",
            paddingLeft: 18,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
          }}
        >
          <MaskedLine delay={8} duration={22} distance={14}>
            <div
              style={{
                font: `700 12px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.22em",
                color: ADVENT_TYPE.TEAL,
                marginBottom: 6,
              }}
            >
              {props.kicker}
            </div>
          </MaskedLine>

          <div style={{ marginBottom: -4 }}>
            <CalligraphyWrite text={props.leadScript} size={42} delay={14} duration={36} variant="terracotta" />
          </div>

          <MaskedLine delay={18} duration={28} distance={26}>
            <div
              style={{
                font: `700 54px/1.04 ${FONTS.CINEMA}`,
                letterSpacing: "0.02em",
                color: ADVENT_TYPE.INK_DARK,
              }}
            >
              <div>{props.headlineTop}</div>
              <div style={{ color: ADVENT_TYPE.CRIMSON }}>{props.headlineBottom}</div>
            </div>
          </MaskedLine>

          {/* Textile Warp/Weft Spec Bar */}
          <MaskedLine delay={26} duration={22} distance={14}>
            <div
              style={{
                margin: "16px 0 14px",
                padding: "7px 0",
                borderTop: `1.5px solid ${ADVENT_TYPE.GOLD_DEEP}`,
                borderBottom: `1px solid rgba(156, 120, 52, 0.35)`,
                width: "100%",
                font: `600 11px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.18em",
                color: ADVENT_TYPE.GOLD_DEEP,
              }}
            >
              WARP: TORAH & COVENANT   ·   WEFT: PROPHETS & PSALMS
            </div>
          </MaskedLine>

          <MaskedLine delay={32} duration={26} distance={18}>
            <MeasuredScriptureBlock
              text={props.scripture}
              fontFamily={FOUNDRY_FONTS.BOSKA}
              fontWeight={500}
              minSize={22}
              maxSize={29}
              maxWidth={555}
              maxHeight={135}
              align="left"
              quotes
              accentMode="color"
              accentColor={ADVENT_TYPE.CRIMSON}
              color={ADVENT_TYPE.INK_DARK}
            />
          </MaskedLine>

          <MaskedLine delay={42} duration={20} distance={12}>
            <div
              style={{
                marginTop: 14,
                font: `700 12.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.22em",
                color: ADVENT_TYPE.TEAL,
              }}
            >
              {props.reference}
            </div>
          </MaskedLine>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AT-13: THE DOWNWARD STAIRCASE OF KENOSIS (PHILIPPIANS 2:6–8)
// Context-Born Spatial Topology: "diagonal-kenosis-staircase"
// ═════════════════════════════════════════════════════════════════════════════

export const AT13_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "Omnipotent divine majesty voluntarily stepping downward across five stages of self-emptying (kenosis) into humble human flesh",
  sensoryAnchors: ["five cantilevered steps", "poured liquid-gold cascade", "crinkled gold tread", "humble crimson earth"],
  visualMetaphor:
    "Five cantilevered architectural slabs descending diagonally top-left to bottom-right from radiant 24k gold leaf down to humble crimson clay as a WebGL2 liquid-gold stream pours down each stair riser",
  spatialTopology: "diagonal-kenosis-staircase",
  kineticMechanism:
    "Staggered downward stair-tread cantilever reveal + continuous gravity-fed golden riser waterfall",
  allowReferenceReuse: false,
};

export const AT13Schema = z.object({
  kicker: z.string().default("PHILIPPIANS 2:6–8 · THE HYMN OF KENOSIS"),
  leadScript: z.string().default("The God who stepped down"),
  steps: z
    .array(
      z.object({
        roman: z.string(),
        title: z.string(),
        greek: z.string(),
      })
    )
    .default([
      { roman: "I", title: "IN THE FORM OF GOD", greek: "μορφῇ Θεοῦ" },
      { roman: "II", title: "DID NOT CLING TO EQUALITY", greek: "οὐχ ἁρπαγμὸν" },
      { roman: "III", title: "EMPTIED HIMSELF", greek: "ἑαυτὸν ἐκένωσεν" },
      { roman: "IV", title: "FORM OF A SERVANT", greek: "μορφὴν δούλου" },
      { roman: "V", title: "BORN IN HUMAN LIKENESS", greek: "ὁμοιώματι ἀνθρώπων" },
    ]),
  scripture: z
    .string()
    .default(
      "Though he was in the form of God, he did not count equality with God a thing to be grasped, but *emptied* himself."
    ),
  reference: z.string().default("PHILIPPIANS 2:6–7 · ESV"),
  showGuides: z.boolean().default(false),
});

export const AT13_KenosisDescendingSteps: React.FC<z.infer<typeof AT13Schema>> = (raw) => {
  const props = AT13Schema.parse(raw);
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const pourP = holdOnly ? 1 : easeOutCubic(clamp01(frame / 64));

  // Collision-free diagonal stair geometry inside SafeBox (width = safe.width, height = safe.height)
  const stepW = Math.round(safe.width * 0.44);
  const stepH = Math.round(safe.height * 0.112);
  const stepStrideX = Math.round((safe.width - stepW) / 4);
  const stepStrideY = Math.round((safe.height - 96 - stepH) / 4);

  const stepPalettes = [
    { bg: "linear-gradient(90deg, #e8c97a 0%, #cfa550 100%)", ink: ADVENT_TYPE.CHARCOAL_DEEP, sub: "#3e2e0c", border: "#faf0c8" },
    { bg: "linear-gradient(90deg, #3c3528 0%, #2b2720 100%)", ink: ADVENT_TYPE.CREAM, sub: ADVENT_TYPE.GOLD_BRIGHT, border: ADVENT_TYPE.GOLD },
    { bg: "linear-gradient(90deg, #23241f 0%, #191a16 100%)", ink: ADVENT_TYPE.GOLD_BRIGHT, sub: ADVENT_TYPE.CREAM_MUTED, border: ADVENT_TYPE.GOLD },
    { bg: "linear-gradient(90deg, #075d60 0%, #044043 100%)", ink: ADVENT_TYPE.CREAM, sub: ADVENT_TYPE.GOLD_BRIGHT, border: ADVENT_TYPE.GOLD },
    { bg: "linear-gradient(90deg, #b82718 0%, #86180d 100%)", ink: ADVENT_TYPE.CREAM, sub: ADVENT_TYPE.GOLD_BRIGHT, border: ADVENT_TYPE.GOLD_BRIGHT },
  ];

  return (
    <AdventTypeStage ground="charcoal" goldDeckleFrame frameInset={24} stars={false} seed={313} vignette={0.44}>
      {/* WebGL2 Poured Liquid-Gold Kenosis Stream flowing diagonally down the stair trajectory */}
      <ShaderStage
        fragmentShader={KENOSIS_CASCADE_SHADER}
        uniforms={{ uPour: pourP }}
        mixBlendMode="screen"
        opacity={0.9}
        lumaCap={0.3}
      />

      <SafeBox showGuides={props.showGuides} style={{ position: "relative" }}>
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
          {/* UPPER-RIGHT OPEN ARCHITECTURAL TRIANGLE: Kicker & Brushed Gold Lead */}
          <div
            style={{
              position: "absolute",
              right: 0,
              top: 10,
              width: "41%",
              textAlign: "right",
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
            }}
          >
            <MaskedLine delay={6} duration={22} distance={14}>
              <div
                style={{
                  font: `700 12px/1.2 ${FOUNDRY_FONTS.GEIST_MONO}`,
                  letterSpacing: "0.22em",
                  color: ADVENT_TYPE.GOLD_BRIGHT,
                  marginBottom: 4,
                }}
              >
                {props.kicker}
              </div>
            </MaskedLine>
            <CalligraphyWrite text={props.leadScript} size={44} delay={12} duration={36} variant="gold" />
          </div>

          {/* GOLDEN RISER WATERFALL CONNECTORS BETWEEN STEPS */}
          <svg
            width={safe.width}
            height={safe.height}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            {[0, 1, 2, 3].map(( idx ) => {
              const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - (14 + idx * 9)) / 24));
              const xSpill = idx * stepStrideX + stepW * 0.72;
              const yFrom = 22 + idx * stepStrideY + stepH;
              const yTo = 22 + (idx + 1) * stepStrideY;
              const shimmer = 0.65 + 0.35 * Math.sin(TAU * t * 2 - idx * 0.9);
              return (
                <g key={idx} opacity={p * shimmer}>
                  <line
                    x1={xSpill}
                    y1={yFrom}
                    x2={xSpill}
                    y2={yTo}
                    stroke={ADVENT_TYPE.GOLD_BRIGHT}
                    strokeWidth={3}
                  />
                  <circle cx={xSpill} cy={yTo} r={3.5} fill={ADVENT_TYPE.GOLD_BRIGHT} />
                </g>
              );
            })}
          </svg>

          {/* 5 CANTILEVERED DESCENDING ARCHITECTURAL STEPS (TOP-LEFT -> BOTTOM-RIGHT) */}
          {props.steps.slice(0, 5).map((st, idx) => {
            const pal = stepPalettes[idx];
            const p = holdOnly ? 1 : easeOutExpo(clamp01((frame - (6 + idx * 8)) / 28));
            const left = idx * stepStrideX;
            const top = 22 + idx * stepStrideY;

            return (
              <div
                key={idx}
                style={{
                  position: "absolute",
                  left,
                  top,
                  width: stepW,
                  height: stepH,
                  background: pal.bg,
                  borderTop: `2.5px solid ${pal.border}`,
                  borderLeft: `1.5px solid ${pal.border}`,
                  borderRight: "1px solid rgba(245, 225, 164, 0.35)",
                  borderBottom: "1px solid rgba(0, 0, 0, 0.55)",
                  boxShadow: "0 14px 28px rgba(0, 0, 0, 0.52)",
                  padding: "0 18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  opacity: p,
                  transform: `translateY(${((1 - p) * -22).toFixed(1)}px)`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span
                    style={{
                      font: `700 11.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                      letterSpacing: "0.14em",
                      color: pal.sub,
                      minWidth: 24,
                    }}
                  >
                    {st.roman}
                  </span>
                  <span
                    style={{
                      font: `700 18.5px/1.1 ${FONTS.CINEMA}`,
                      letterSpacing: "0.04em",
                      color: pal.ink,
                    }}
                  >
                    {st.title}
                  </span>
                </div>
                <span
                  style={{
                    font: `500 14.5px/1 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                    color: pal.sub,
                    whiteSpace: "nowrap",
                    marginLeft: 10,
                  }}
                >
                  {st.greek}
                </span>
              </div>
            );
          })}

          {/* LOWER-LEFT ARCHITECTURAL VAULT UNDER THE STAIRS: Verbatim Philippians 2:6-7 */}
          <div
            style={{
              position: "absolute",
              left: 0,
              bottom: 12,
              width: "45%",
              textAlign: "left",
              borderLeft: `2.5px solid ${ADVENT_TYPE.CRIMSON}`,
              paddingLeft: 16,
            }}
          >
            <MaskedLine delay={38} duration={26} distance={18}>
              <MeasuredScriptureBlock
                text={props.scripture}
                fontFamily={FOUNDRY_FONTS.NEWSREADER_ITALIC}
                minSize={18}
                maxSize={23}
                maxWidth={435}
                maxHeight={108}
                align="left"
                quotes
                color={ADVENT_TYPE.CREAM}
                accentColor={ADVENT_TYPE.GOLD_BRIGHT}
              />
            </MaskedLine>
            <MaskedLine delay={46} duration={20} distance={10}>
              <div
                style={{
                  marginTop: 8,
                  font: `700 11.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                  letterSpacing: "0.22em",
                  color: ADVENT_TYPE.GOLD_BRIGHT,
                }}
              >
                {props.reference}
              </div>
            </MaskedLine>
          </div>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AT-14: STUMP OF JESSE — DENDROCHRONOLOGY RINGS & LIVING SHOOT (ISAIAH 11:1)
// Context-Born Spatial Topology: "macro-specimen-split"
// ═════════════════════════════════════════════════════════════════════════════

export const AT14_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "When the royal house of David is chopped down to a seasoned winter stump, God sprouts a living messianic shoot directly out of the dead heartwood pith",
  sensoryAnchors: ["felled cedar stump", "32 dendrochronology growth rings", "radial heartwood drying cracks", "unfurling gold-veined shoot"],
  visualMetaphor:
    "Macro woodcut dendrochronology cross-section of a felled cedar stump with dated historical rings and heartwood splits, sprouting a luminous emerald-teal and 24k-gold botanical shoot straight from the innermost Jesse pith",
  spatialTopology: "macro-specimen-split",
  kineticMechanism:
    "Concentric Perlin-warped tree-ring reveal + organic stem growth and periodic breeze leaf unfurling",
  allowReferenceReuse: false,
};

export const AT14Schema = z.object({
  kicker: z.string().default("ISAIAH 11:1 · ROYAL REMNANT & NEW CREATION"),
  leadScript: z.string().default("When the family tree looks finished"),
  headlineTop: z.string().default("LIFE FROM THE"),
  headlineAccent: z.string().default("DEADWOOD"),
  scripture: z
    .string()
    .default(
      "There shall come forth a *shoot* from the stump of Jesse, and a *branch* from his roots shall bear fruit."
    ),
  reference: z.string().default("ISAIAH 11:1 · ESV   ·   HEBREW: חֹטֶר (ḤŌṬER)"),
  showGuides: z.boolean().default(false),
});

export const AT14_StumpOfJesseGrowthRings: React.FC<z.infer<typeof AT14Schema>> = (raw) => {
  const props = AT14Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const stumpEnter = holdOnly ? 1 : easeOutCubic(clamp01(frame / 36));
  const shootGrow = holdOnly ? 1 : easeOutExpo(clamp01((frame - 22) / 46));

  const cx = safe.left + safe.width * 0.215;
  const cy = height * 0.545;
  const maxR = Math.min(200, height * 0.285);

  // Precompute 30 Perlin-warped organic woodcut growth rings + outer furrowed bark ring
  const ringPaths = useMemo(() => {
    const buildRing = (radius: number, ringIdx: number, bark = false) => {
      const steps = 84;
      const pts: string[] = [];
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * TAU;
        const nCoarse = noise2D(`rc-${ringIdx}`, Math.cos(a) * 1.7 + ringIdx * 0.08, Math.sin(a) * 1.7);
        const nFine = bark
          ? noise2D("rbark", Math.cos(a) * 8.5, Math.sin(a) * 8.5) * 6.5
          : noise2D(`rf-${ringIdx}`, Math.cos(a) * 4.5, Math.sin(a) * 4.5) * 1.8;
        const r = radius * (1 + 0.065 * nCoarse) + nFine;
        // Slight natural pith eccentricity
        const px = cx + Math.cos(a) * r + (radius / maxR) * 6;
        const py = cy + Math.sin(a) * r * 0.96;
        pts.push(`${s === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`);
      }
      pts.push("Z");
      return pts.join(" ");
    };

    const rings: { d: string; major: boolean; idx: number }[] = [];
    const total = 28;
    for (let i = 1; i <= total; i++) {
      const r = (maxR * 0.91 * i) / total;
      rings.push({ d: buildRing(r, i, false), major: i % 5 === 0, idx: i });
    }
    return {
      barkD: buildRing(maxR, 99, true),
      sapD: buildRing(maxR * 0.93, 98, false),
      rings,
    };
  }, [cx, cy, maxR]);

  const sway = Math.sin(TAU * t) * 4.5;
  const shootStemD = `M ${cx.toFixed(1)} ${cy.toFixed(1)} C ${(cx - 10).toFixed(1)} ${(cy - 68).toFixed(1)}, ${(cx + 12 + sway * 0.5).toFixed(1)} ${(cy - 138).toFixed(1)}, ${(cx + 24 + sway).toFixed(1)} ${(cy - 208).toFixed(1)}`;

  const leaves = [
    { x: cx - 1 + sway * 0.15, y: cy - 46, ang: -48 + sway * 0.4, sc: 0.78, delay: 26 },
    { x: cx + 2 + sway * 0.28, y: cy - 78, ang: 40 + sway * 0.5, sc: 1.02, delay: 31 },
    { x: cx + 7 + sway * 0.48, y: cy - 114, ang: -36 + sway * 0.6, sc: 1.16, delay: 36 },
    { x: cx + 14 + sway * 0.68, y: cy - 150, ang: 34 + sway * 0.7, sc: 1.22, delay: 41 },
    { x: cx + 20 + sway * 0.86, y: cy - 182, ang: -28 + sway * 0.8, sc: 1.04, delay: 46 },
  ];

  return (
    <AdventTypeStage ground="teal" goldDeckleFrame frameInset={24} stars={false} seed={314} vignette={0.36}>
      {/* Golden Heartwood Emergence Radiance */}
      <OpticalGlow
        x={cx}
        y={cy - 24}
        radius={175}
        color="245, 225, 164"
        intensity={0.38 * shootGrow}
      />

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Macro Felled Cedar Stump Cross-Section */}
        <g opacity={stumpEnter}>
          {/* Furrowed Dark Charcoal-Walnut Outer Bark */}
          <path d={ringPaths.barkD} fill="#1b1612" stroke={ADVENT_TYPE.GOLD_DEEP} strokeWidth={1.8} />
          {/* Seasoned Heartwood Disc */}
          <path d={ringPaths.sapD} fill="#2a2119" />

          {/* 28 Concentric Woodcut Growth Rings */}
          {ringPaths.rings.map((rg) => {
            const rp = holdOnly ? 1 : clamp01((frame - rg.idx * 0.9) / 18);
            return (
              <path
                key={rg.idx}
                d={rg.d}
                fill="none"
                stroke={rg.major ? ADVENT_TYPE.GOLD : "rgba(223, 194, 125, 0.28)"}
                strokeWidth={rg.major ? 1.35 : 0.8}
                opacity={rp}
              />
            );
          })}

          {/* 5 Radial Heartwood Drying Cracks (Seasoned Winter Felled Stump) */}
          {[0.45, 1.35, 2.45, 3.65, 5.1].map((ang, ci) => {
            const r0 = maxR * (0.22 + (ci % 2) * 0.14);
            const r1 = maxR * 0.91;
            const x0 = cx + Math.cos(ang) * r0;
            const y0 = cy + Math.sin(ang) * r0;
            const xm = cx + Math.cos(ang + 0.04) * ((r0 + r1) * 0.5);
            const ym = cy + Math.sin(ang + 0.04) * ((r0 + r1) * 0.5);
            const x1 = cx + Math.cos(ang) * r1;
            const y1 = cy + Math.sin(ang) * r1;
            return (
              <path
                key={ci}
                d={`M ${x0.toFixed(1)} ${y0.toFixed(1)} L ${(xm + 3).toFixed(1)} ${(ym - 2).toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} L ${(xm - 2).toFixed(1)} ${(ym + 2).toFixed(1)} Z`}
                fill="#120e0b"
                opacity={0.88}
              />
            );
          })}

          {/* Specimen Chronology Callout Pins inside SafeBox */}
          <g opacity={0.9}>
            {/* Outer Ring Callout: 586 BC Exile */}
            <circle cx={cx - maxR * 0.58} cy={cy + maxR * 0.62} r={3} fill={ADVENT_TYPE.CRIMSON} />
            <line
              x1={cx - maxR * 0.58}
              y1={cy + maxR * 0.62}
              x2={cx - maxR * 0.25}
              y2={cy + maxR + 24}
              stroke={ADVENT_TYPE.GOLD}
              strokeWidth={1}
            />
            <text
              x={cx - maxR * 0.22}
              y={cy + maxR + 28}
              fill={ADVENT_TYPE.GOLD_BRIGHT}
              style={{ font: `600 10.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, letterSpacing: "0.14em" }}
            >
              586 B.C. · FELLED IN EXILE
            </text>

            {/* Upper-Left Mid-Ring Callout: 1010 BC Throne of David */}
            <circle cx={cx - maxR * 0.44} cy={cy - maxR * 0.34} r={2.8} fill={ADVENT_TYPE.GOLD_BRIGHT} />
            <line
              x1={cx - maxR * 0.44}
              y1={cy - maxR * 0.34}
              x2={cx - maxR * 0.68}
              y2={cy - maxR - 20}
              stroke="rgba(245, 225, 164, 0.65)"
              strokeWidth={1}
            />
            <text
              x={cx - maxR * 0.68}
              y={cy - maxR - 26}
              fill={ADVENT_TYPE.GOLD_BRIGHT}
              style={{ font: `600 10.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, letterSpacing: "0.14em" }}
            >
              1010 B.C. · HOUSE OF DAVID
            </text>
          </g>
        </g>

        {/* Living Emerald-Teal & 24k-Gold Shoot Sprouting Directly from the Heartwood Center Pith */}
        <circle cx={cx} cy={cy} r={6.5 * shootGrow} fill={ADVENT_TYPE.GOLD_BRIGHT} />
        <DrawPath
          d={shootStemD}
          progress={shootGrow}
          stroke={ADVENT_TYPE.GOLD_BRIGHT}
          strokeWidth={3.6}
          spark
          sparkColor="#faf4d4"
        />

        {/* Unfurling Gold-Veined Botanical Leaves along the New Shoot */}
        {leaves.map((lf, li) => {
          const lp = holdOnly ? 1 : easeOutExpo(clamp01((frame - lf.delay) / 24));
          const sc = lf.sc * lp;
          return (
            <g
              key={li}
              transform={`translate(${lf.x.toFixed(1)} ${lf.y.toFixed(1)}) rotate(${lf.ang.toFixed(1)}) scale(${sc.toFixed(3)})`}
              opacity={lp}
            >
              <path
                d="M 0 0 C 12 -18, 34 -20, 46 -4 C 34 12, 14 10, 0 0 Z"
                fill="#0e7d78"
                stroke={ADVENT_TYPE.GOLD_BRIGHT}
                strokeWidth={1.6}
              />
              <path
                d="M 2 0 Q 22 -4 41 -3.5"
                fill="none"
                stroke={ADVENT_TYPE.GOLD_BRIGHT}
                strokeWidth={1.1}
              />
            </g>
          );
        })}

        {/* Glowing Apex Messianic Bud */}
        <g
          transform={`translate(${(cx + 24 + sway).toFixed(1)} ${(cy - 212).toFixed(1)}) scale(${shootGrow.toFixed(3)})`}
          opacity={shootGrow}
        >
          <path d="M 0 -12 C 7 -4, 7 5, 0 10 C -7 5, -7 -4, 0 -12 Z" fill={ADVENT_TYPE.GOLD_BRIGHT} />
        </g>
      </svg>

      {/* Right-Half Botanical Specimen Typography inside SafeBox */}
      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: "53%",
            textAlign: "left",
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
          }}
        >
          <MaskedLine delay={8} duration={22} distance={14}>
            <div
              style={{
                font: `600 12px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.22em",
                color: ADVENT_TYPE.GOLD_BRIGHT,
                marginBottom: 6,
              }}
            >
              {props.kicker}
            </div>
          </MaskedLine>

          <div style={{ marginBottom: -4 }}>
            <CalligraphyWrite text={props.leadScript} size={42} delay={14} duration={36} variant="gold" />
          </div>

          <MaskedLine delay={20} duration={28} distance={26}>
            <div
              style={{
                font: `700 54px/1.05 ${FONTS.CINEMA}`,
                letterSpacing: "0.03em",
                color: ADVENT_TYPE.CREAM,
              }}
            >
              <div>{props.headlineTop}</div>
              <div>
                <GoldFoilText>{props.headlineAccent}</GoldFoilText>
              </div>
            </div>
          </MaskedLine>

          <MaskedLine delay={30} duration={26} distance={18}>
            <div style={{ marginTop: 18 }}>
              <MeasuredScriptureBlock
                text={props.scripture}
                fontFamily={FOUNDRY_FONTS.NEWSREADER_ITALIC}
                minSize={22}
                maxSize={28}
                maxWidth={520}
                maxHeight={125}
                align="left"
                quotes
                color={ADVENT_TYPE.CREAM}
                accentColor={ADVENT_TYPE.GOLD_BRIGHT}
              />
            </div>
          </MaskedLine>

          <MaskedLine delay={40} duration={20} distance={12}>
            <div
              style={{
                marginTop: 16,
                paddingTop: 10,
                borderTop: "1px solid rgba(245, 225, 164, 0.32)",
                width: "100%",
                font: `600 12px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.2em",
                color: ADVENT_TYPE.GOLD_BRIGHT,
              }}
            >
              {props.reference}
            </div>
          </MaskedLine>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// AT-15: UNCONQUERED SLIT-BEAM & SNELL PRISM DISPERSION (JOHN 1:5)
// Context-Born Spatial Topology: "asymmetric-negative-void"
// ═════════════════════════════════════════════════════════════════════════════

export const AT15_DESIGN_CONTEXT: SlideDesignContext = {
  theologicalTension:
    "Vast monolith darkness (72% negative space) unable to extinguish or comprehend a single razor-thin coherent beam of divine light",
  sensoryAnchors: ["pinpoint slit beam", "bevel-cut crown glass prism", "Snell spectral dispersion", "beam-gated airborne dust"],
  visualMetaphor:
    "Obsidian charcoal chamber pierced by a pinpoint slit-beam striking an off-axis cut-glass prism, refracting via WebGL2 Snell dispersion into the four Advent color bands while airborne dust motes ignite strictly when crossing the light cone",
  spatialTopology: "asymmetric-negative-void",
  kineticMechanism:
    "Crystalline prism breathing oscillation shifting Snell refraction fan + geometric ray-cone visibility gating on drifting dust motes",
  allowReferenceReuse: false,
};

export const AT15Schema = z.object({
  kicker: z.string().default("JOHN 1:5 · UNCONQUERED LIGHT"),
  headlineTop: z.string().default("DARKNESS CANNOT"),
  headlineAccent: z.string().default("EXTINGUISH IT"),
  scripture: z
    .string()
    .default("The light shines in the darkness, and the darkness has not *overcome* it."),
  reference: z.string().default("JOHN 1:5 · ESV   ·   GREEK: ΟΥ ΚΑΤΕΛΑΒΕΝ"),
  showGuides: z.boolean().default(false),
});

export const AT15_OpticalPrismJohn1Refraction: React.FC<z.infer<typeof AT15Schema>> = (raw) => {
  const props = AT15Schema.parse(raw);
  const { width, height } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const beamP = holdOnly ? 1 : easeOutCubic(clamp01(frame / 48));
  const deckleD = useMemo(
    () => buildFourSidedDecklePath(width, height, 24, 315, 5.2),
    [width, height]
  );

  // Prism coordinates matching WebGL shader (WebGL vUv.y = 1.0 - screenY/height)
  const prismCx = width * 0.358;
  const prismCy = height * 0.5;
  const prismR = Math.min(82, height * 0.118);
  const prismRotDeg = Math.sin(TAU * t) * 2.4;

  // 52 Airborne Dust Motes — visible STRICTLY when inside the incoming beam or refracted light cone!
  const motes = useMemo(
    () =>
      Array.from({ length: 52 }, (_, i) => ({
        ux: 0.06 + pr(i * 13 + 3) * 0.88,
        uy: 0.14 + pr(i * 19 + 7) * 0.72,
        r: 1.1 + pr(i * 23 + 11) * 1.9,
        ph: pr(i * 29 + 5) * TAU,
      })),
    []
  );

  return (
    <AdventTypeStage ground="charcoal" goldDeckleFrame frameInset={24} stars={false} seed={315} vignette={0}>
      {/* Full-Bleed WebGL2 Snell Dispersion Prism Shader clipped organically to the 4-Sided Torn Gold Deckle Edge */}
      <div style={{ position: "absolute", inset: 0, clipPath: `path("${deckleD}")` }}>
        <ShaderStage
          fragmentShader={ADVENT_PRISM_DISPERSION_SHADER}
          uniforms={{ uBeam: beamP }}
          lumaCap={0.32}
        />
      </div>

      {/* Precision Bevel-Cut Crown-Glass Prism Vector Facets + Beam-Gated Dust Motes */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Beam-Gated Dust Motes: invisible in darkness (0.0), glowing solely inside the light path! */}
        {motes.map((m, mi) => {
          const ux = m.ux + Math.cos(TAU * t + m.ph) * 0.014;
          const uy = m.uy + Math.sin(TAU * t + m.ph) * 0.02;
          const glUvY = 1 - uy;

          let lit = 0;
          if (ux < 0.355) {
            const lineY = 0.77 + ((0.505 - 0.77) * (ux - 0.025)) / (0.342 - 0.025);
            lit = Math.exp(-Math.abs(glUvY - lineY) * 55) * clamp01(beamP * 1.6);
          } else {
            const dx = Math.max(0.01, ux - 0.376);
            const slope = (glUvY - 0.492) / dx;
            if (slope > -0.36 && slope < 0.31) {
              lit = Math.exp(-dx * 1.1) * clamp01((beamP - 0.4) * 2);
            }
          }

          if (lit < 0.04) return null;
          return (
            <circle
              key={mi}
              cx={ux * width}
              cy={uy * height}
              r={m.r}
              fill={ADVENT_TYPE.GOLD_BRIGHT}
              opacity={Math.min(0.9, lit * 0.95)}
            />
          );
        })}

        {/* Faceted Bevel-Cut Crown Glass Equilateral Prism at (prismCx, prismCy) */}
        <g
          transform={`translate(${prismCx.toFixed(1)} ${prismCy.toFixed(1)}) rotate(${prismRotDeg.toFixed(2)})`}
          opacity={holdOnly ? 1 : easeOutCubic(clamp01(frame / 28))}
        >
          {/* Outer Glass Triangle */}
          <polygon
            points={`0,${(-prismR).toFixed(1)} ${(prismR * 0.92).toFixed(1)},${(prismR * 0.68).toFixed(1)} ${(-prismR * 0.92).toFixed(1)},${(prismR * 0.68).toFixed(1)}`}
            fill="rgba(246, 247, 226, 0.06)"
            stroke={ADVENT_TYPE.GOLD_BRIGHT}
            strokeWidth={2}
          />
          {/* Inner Bevel Chamfer Triangle */}
          <polygon
            points={`0,${(-prismR * 0.64).toFixed(1)} ${(prismR * 0.6).toFixed(1)},${(prismR * 0.46).toFixed(1)} ${(-prismR * 0.6).toFixed(1)},${(prismR * 0.46).toFixed(1)}`}
            fill="none"
            stroke="rgba(245, 225, 164, 0.38)"
            strokeWidth={1}
          />
          {/* Corner Bevel Miters */}
          <line x1={0} y1={-prismR} x2={0} y2={-prismR * 0.64} stroke="rgba(245, 225, 164, 0.42)" strokeWidth={1} />
          <line
            x1={prismR * 0.92}
            y1={prismR * 0.68}
            x2={prismR * 0.6}
            y2={prismR * 0.46}
            stroke="rgba(245, 225, 164, 0.42)"
            strokeWidth={1}
          />
          <line
            x1={-prismR * 0.92}
            y1={prismR * 0.68}
            x2={-prismR * 0.6}
            y2={prismR * 0.46}
            stroke="rgba(245, 225, 164, 0.42)"
            strokeWidth={1}
          />

          {/* Micro Optical Dispersion Spec Label under Prism Base */}
          <text
            x={0}
            y={prismR * 0.68 + 22}
            textAnchor="middle"
            fill="rgba(245, 225, 164, 0.62)"
            style={{ font: `600 10px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, letterSpacing: "0.18em" }}
          >
            n = 1.52 · DISPERSED LIGHT
          </text>
        </g>
      </svg>

      {/* Flush-Right Asymmetric Typography Illuminated by the Refracted Spectrum inside SafeBox */}
      <SafeBox
        showGuides={props.showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: "52%",
            textAlign: "right",
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
          }}
        >
          <MaskedLine delay={18} duration={22} distance={14}>
            <div
              style={{
                font: `600 12px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.24em",
                color: ADVENT_TYPE.GOLD_BRIGHT,
                marginBottom: 10,
              }}
            >
              {props.kicker}
            </div>
          </MaskedLine>

          <MaskedLine delay={24} duration={28} distance={26}>
            <div
              style={{
                font: `700 50px/1.08 ${FONTS.CINEMA}`,
                letterSpacing: "0.03em",
                color: ADVENT_TYPE.CREAM,
              }}
            >
              <div>{props.headlineTop}</div>
              <div>
                <GoldFoilText>{props.headlineAccent}</GoldFoilText>
              </div>
            </div>
          </MaskedLine>

          <MaskedLine delay={34} duration={26} distance={18}>
            <div style={{ marginTop: 18 }}>
              <MeasuredScriptureBlock
                text={props.scripture}
                fontFamily={FOUNDRY_FONTS.NEWSREADER_ITALIC}
                minSize={22}
                maxSize={29}
                maxWidth={510}
                maxHeight={120}
                align="right"
                quotes
                color={ADVENT_TYPE.CREAM}
                accentColor={ADVENT_TYPE.GOLD_BRIGHT}
              />
            </div>
          </MaskedLine>

          <MaskedLine delay={44} duration={20} distance={12}>
            <div
              style={{
                marginTop: 18,
                padding: "7px 16px",
                border: "1px solid rgba(245, 225, 164, 0.42)",
                background: "rgba(18, 19, 16, 0.72)",
                font: `600 11.5px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
                letterSpacing: "0.2em",
                color: ADVENT_TYPE.GOLD_BRIGHT,
              }}
            >
              {props.reference}
            </div>
          </MaskedLine>
        </div>
      </SafeBox>
    </AdventTypeStage>
  );
};

export const ADVENT_TYPE_5_COMPLEX = [
  {
    id: "AT-11-Hymnal-Carillon-400Yr-Silence",
    comp: AT11_HymnalCarillonSilence,
    schema: AT11Schema,
    designContext: AT11_DESIGN_CONTEXT,
  },
  {
    id: "AT-12-Prophetic-Warp-Weft-Loom",
    comp: AT12_PropheticWarpWeftLoom,
    schema: AT12Schema,
    designContext: AT12_DESIGN_CONTEXT,
  },
  {
    id: "AT-13-Kenosis-Descending-Steps",
    comp: AT13_KenosisDescendingSteps,
    schema: AT13Schema,
    designContext: AT13_DESIGN_CONTEXT,
  },
  {
    id: "AT-14-Stump-Of-Jesse-Growth-Rings",
    comp: AT14_StumpOfJesseGrowthRings,
    schema: AT14Schema,
    designContext: AT14_DESIGN_CONTEXT,
  },
  {
    id: "AT-15-Optical-Prism-John1-5-Refraction",
    comp: AT15_OpticalPrismJohn1Refraction,
    schema: AT15Schema,
    designContext: AT15_DESIGN_CONTEXT,
  },
] as const;
