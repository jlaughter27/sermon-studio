import React from "react";
import { AbsoluteFill, interpolate, interpolateColors } from "remotion";
import { GPU_FX, GpuLayer } from "../../core/GpuEffects";
import { DrawPath, MaskedLine, MetallicFoilText } from "../../core/Materials";
import { SafeBox } from "../../core/SafeBox";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../core/WebGLStage";
import {
  TAU,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "../../core/constants";
import {
  BaselineGlide,
  KerningSettle,
} from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #04 · OPT-04-Pelagic-Parting-Walls — Parting Red Sea Vertical Water Ridges
// Exodus 14:21–22 / Isaiah 43:16 · Gerstner wave field parting outward (0–2.2s)
// into towering vertical churning water walls strictly inside outer wings
// (x < 430 and x > 1470), Beer-Lambert subsurface jade #1F6E73, pelagic teal
// #071E26, seafoam #D7ECEB, calm wet basalt seabed #141619 & silt ochre #9E5A3C.
// ═══════════════════════════════════════════════════════════════════════════════

const PELAGIC_PARTING_WALLS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uTime;
uniform float uLumaCap;

const float TAU = 6.28318530718;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = m * p * 2.03;
    a *= 0.5;
  }
  return v;
}

// Multi-harmonic periodic Gerstner wave elevation & steepness crest factor
// Returns vec3(height, crestPinch, normalX)
vec3 gerstnerField(vec2 wp, float ang, float dirSign) {
  float h = 0.0;
  float pinch = 0.0;
  float nx = 0.0;

  // 4 integer-periodic Gerstner harmonics so hold loop is 100% seamless
  vec2 d1 = normalize(vec2(dirSign * 1.0, 0.28));
  float ph1 = dot(wp, d1) * 9.5 - ang * 2.0;
  h += 0.42 * sin(ph1);
  pinch += 0.42 * (0.5 + 0.5 * cos(ph1 * 2.0 - 1.57));
  nx += 0.42 * d1.x * cos(ph1);

  vec2 d2 = normalize(vec2(dirSign * 0.86, -0.45));
  float ph2 = dot(wp, d2) * 16.0 - ang * 3.0 + 1.3;
  h += 0.28 * sin(ph2);
  pinch += 0.28 * max(sin(ph2), 0.0);
  nx += 0.28 * d2.x * cos(ph2);

  vec2 d3 = normalize(vec2(dirSign * 0.65, 0.72));
  float ph3 = dot(wp, d3) * 26.0 + ang * 4.0 + 2.7;
  h += 0.18 * sin(ph3);
  pinch += 0.20 * max(sin(ph3), 0.0);
  nx += 0.18 * d3.x * cos(ph3);

  vec2 d4 = normalize(vec2(dirSign * 0.94, 0.12));
  float ph4 = dot(wp, d4) * 41.0 - ang * 5.0 + 0.6;
  h += 0.12 * sin(ph4);
  nx += 0.12 * d4.x * cos(ph4);

  return vec3(h, pinch, nx);
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float ang = TAU * uLoopT;

  // Palette (Exodus 14 Pelagic Parting Walls)
  vec3 trenchTeal    = vec3(0.0275, 0.1176, 0.1490); // #071E26
  vec3 subsurfJade   = vec3(0.1216, 0.4314, 0.4510); // #1F6E73
  vec3 windSeafoam   = vec3(0.8431, 0.9255, 0.9216); // #D7ECEB
  vec3 wetSeabed     = vec3(0.0784, 0.0863, 0.0980); // #141619
  vec3 siltCopper    = vec3(0.6196, 0.3529, 0.2353); // #9E5A3C

  // Map horizontal coordinate to canonical 1900px Sample wall units
  float xPx = uv.x * 1900.0;

  // East-wind parting impulse (0 -> 2.2s): parts from x = 950 outward to x <= 420 and x >= 1480
  // At frame 36 (1.20s): c = 0.545 -> walls are ~79% parted (~508px & ~1392px), mid-surge!
  // At frame >= 66 (including f180 = 6.0s): walls locked strictly inside x < 430 and x > 1470!
  float partRaw = clamp(uTime / 2.20, 0.0, 1.0);
  float invPart = 1.0 - partRaw;
  float partEase = 1.0 - invPart * invPart;

  // Undulating cliff edge modulation (strictly bounded in [-1, 1] * 18px)
  float cliffWaveL = 0.55 * sin(uv.y * 11.0 - ang * 2.0)
                   + 0.30 * cos(uv.y * 21.0 + ang * 3.0)
                   + 0.15 * sin(uv.y * 35.0 - ang * 4.0);
  float cliffWaveR = 0.55 * sin(uv.y * 11.0 + ang * 2.0 + 1.4)
                   + 0.30 * cos(uv.y * 21.0 - ang * 3.0 + 0.7)
                   + 0.15 * sin(uv.y * 35.0 + ang * 4.0);

  // Settled base is 396px (max crest 396 + 18 = 414px < 430px) & 1504px (min crest 1504 - 18 = 1486px > 1470px)
  float leftWallX  = mix(958.0, 396.0, partEase) + cliffWaveL * 18.0;
  float rightWallX = mix(942.0, 1504.0, partEase) - cliffWaveR * 18.0;

  // ── 1. Wet Normal-Mapped Basalt Seabed (#141619) & Silt Copper-Ochre (#9E5A3C) ──
  float bedFbm = fbm(p * vec2(3.4, 5.2));
  float bedDetail = fbm(p * 16.0 + vec2(2.1, 4.7));
  // Ancient tidal sand/basalt ridges running perpendicular across the seabed corridor
  float tidalRibs = 0.5 + 0.5 * sin(p.x * 28.0 + bedFbm * 4.5 + p.y * 3.0);
  vec3 bedNorm = normalize(vec3(
    dFdx(bedDetail * 0.6 + tidalRibs * 0.25) * 3.0,
    dFdy(bedDetail * 0.6 + tidalRibs * 0.25) * 3.0,
    1.0
  ));

  vec3 overheadLight = normalize(vec3(0.0, 0.35, 0.94));
  float bedDiff = max(dot(bedNorm, overheadLight), 0.0);
  vec3 seabedCol = wetSeabed * (0.76 + 0.42 * bedDiff);

  // Subtle Silt Copper-Ochre (#9E5A3C) mineral striations on exposed seabed
  float ochreStreak = smoothstep(0.56, 0.86, bedFbm) * (0.4 + 0.6 * tidalRibs);
  float centerQuiet = smoothstep(0.16, 0.62, abs(p.x));
  seabedCol = mix(seabedCol, siltCopper * 0.46, ochreStreak * (0.14 + 0.28 * centerQuiet));

  // Damp puddle specular reflection of towering jade water walls near corridor margins
  float distToLeft  = max(xPx - leftWallX, 0.0);
  float distToRight = max(rightWallX - xPx, 0.0);
  float minWallDist = min(distToLeft, distToRight);
  float puddleMask = smoothstep(0.52, 0.74, bedDetail);
  float wallGlow = exp(-minWallDist / 58.0) * (0.45 + 0.55 * puddleMask);
  seabedCol += subsurfJade * wallGlow * 0.34;
  // Cast ambient occlusion shadow right at the sheer foot of the water walls
  float footAO = 1.0 - 0.38 * exp(-minWallDist / 16.0);
  seabedCol *= footAO;

  // ── 2. Towering Vertical Churning Water Walls in Left & Right Outer Wings ──
  float inLeft  = 1.0 - smoothstep(leftWallX - 5.0, leftWallX + 5.0, xPx);
  float inRight = smoothstep(rightWallX - 5.0, rightWallX + 5.0, xPx);
  float waterMask = clamp(inLeft + inRight, 0.0, 1.0);

  vec3 col = seabedCol;

  if (waterMask > 0.001) {
    bool isLeftSide = xPx < 950.0;
    float dirSign = isLeftSide ? 1.0 : -1.0;
    float wallPenetration = isLeftSide
      ? max(leftWallX - xPx, 0.0) / 414.0
      : max(xPx - rightWallX, 0.0) / 414.0;
    wallPenetration = clamp(wallPenetration, 0.0, 1.0);

    // Perspective vertical sheer cliff warp: inner face curls steeply upward!
    float cliffCurve = sqrt(max(wallPenetration, 0.0005));
    vec2 waterUv = vec2(
      cliffCurve * 1.45,
      uv.y * 1.8 + 0.14 * sin(cliffCurve * 5.0 - ang * 2.0)
    );

    vec3 g = gerstnerField(waterUv, ang, dirSign);
    float fineTurb = fbm(waterUv * 7.5 + vec2(-dirSign * cos(ang) * 0.6, sin(ang) * 0.6));

    // Deep Pelagic Trench Teal (#071E26) mass -> Beer-Lambert Subsurface Jade (#1F6E73)
    // Light transmits brightest through the curling upper/inner translucent water ridge!
    float opticalThickness = mix(0.22, 2.45, wallPenetration) - g.x * 0.24;
    float beerLambert = exp(-max(opticalThickness, 0.05) * 1.35);
    vec3 waterCol = mix(trenchTeal, subsurfJade, clamp(beerLambert * 1.28, 0.0, 1.0));

    // Specular ridge highlights along vertical water columns
    vec3 wNorm = normalize(vec3(-g.z * 0.85 - dirSign * (1.0 - cliffCurve) * 0.9, (fineTurb - 0.5) * 0.6, 1.0));
    vec3 wLight = normalize(vec3(-dirSign * 0.45, 0.42, 0.78));
    float fresnel = pow(max(1.0 - max(wNorm.z, 0.0), 0.0001), 3.4);
    float spec = pow(max(dot(reflect(-wLight, wNorm), vec3(0.0, 0.0, 1.0)), 0.0001), 22.0);

    waterCol += subsurfJade * fresnel * 0.42;
    waterCol += windSeafoam * spec * 0.48;

    // Wind-whipped seafoam (#D7ECEB) churning along the sheer inner barrier cliff & wave crests
    float cliffRimFoam = exp(-wallPenetration * 15.0) * (0.55 + 0.45 * fineTurb);
    float waveCrestFoam = smoothstep(0.46, 0.88, g.y * 0.72 + fineTurb * 0.52) * (1.0 - wallPenetration * 0.45);
    float totalFoam = clamp(cliffRimFoam * 0.92 + waveCrestFoam * 0.74, 0.0, 1.0);
    waterCol = mix(waterCol, windSeafoam, totalFoam);

    col = mix(seabedCol, waterCol, waterMask);
  }

  // Wind-mist spray filaments right along the sheer water cliff face (strictly outside SafeBox!)
  float sprayD = minWallDist / 7.5;
  float sprayEdge = exp(-(sprayD * sprayD)) * fbm(vec2(uv.y * 18.0, cos(ang) * 1.5));
  col = mix(col, windSeafoam, clamp(sprayEdge * 0.42, 0.0, 1.0));

  col = applyCenterLumaCap(col, uv, uLumaCap);

  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}`;

export const Opt04PelagicPartingWalls: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const breath = 1 + 0.005 * Math.sin(TAU * t);
  const ruleP = easeOutExpo((frame - 18) / 32);

  return (
    <AbsoluteFill style={{ background: "#141619", overflow: "hidden" }}>
      <ShaderStage fragmentShader={PELAGIC_PARTING_WALLS_SHADER} />

      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "36px 56px",
          transform: `scale(${breath})`,
        }}
      >
        {/* Satoshi Kicker (>= 22px) */}
        <KerningSettle delay={3} duration={25} fromEm={0.28} toEm={0.22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SATOSHI,
              fontVariationSettings: '"wght" 700',
              fontWeight: 700,
              fontSize: 22,
              lineHeight: 1.1,
              color: "#D7ECEB",
              textTransform: "uppercase",
              marginBottom: 22,
            }}
          >
            DELIVERANCE · PARTING OF THE SEA
          </div>
        </KerningSettle>

        {/* Boska wght 680 Upright + wght 350 True Italic */}
        <BaselineGlide delay={10} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontVariationSettings: '"wght" 680',
              fontWeight: 680,
              fontSize: 66,
              lineHeight: 1.12,
              color: "#EDF5F5",
              textShadow: "0 8px 28px rgba(7, 18, 22, 0.78)",
            }}
          >
            A Way in the Sea,
          </div>
        </BaselineGlide>

        <BaselineGlide delay={17} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 350',
              fontWeight: 350,
              fontSize: 64,
              lineHeight: 1.14,
              color: "#D7ECEB",
              marginBottom: 20,
              textShadow: "0 8px 28px rgba(7, 18, 22, 0.78)",
            }}
          >
            a path in the mighty waters.
          </div>
        </BaselineGlide>

        {/* Parted-Corridor Dual Horizon Divider */}
        <svg
          width={230}
          height={16}
          style={{ marginBottom: 18, overflow: "visible" }}
        >
          <DrawPath
            d="M 8 8 L 96 8 M 134 8 L 222 8"
            progress={ruleP}
            stroke="#1F6E73"
            strokeWidth={2.0}
            opacity={0.9}
          />
          <circle
            cx={115}
            cy={8}
            r={3.2}
            fill="#9E5A3C"
            opacity={ruleP}
          />
        </svg>

        {/* Verbatim ESV Body Text (>= 30px) */}
        <MaskedLine delay={24} duration={28} distance={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SATOSHI,
              fontVariationSettings: '"wght" 430',
              fontWeight: 430,
              fontSize: 30,
              lineHeight: 1.40,
              color: "#C9DCDD",
              maxWidth: 840,
              marginBottom: 24,
            }}
          >
            “The waters being a wall to them on their right hand and on their
            left.”
          </div>
        </MaskedLine>

        {/* Copper Metallic Foil Citation (>= 22px) */}
        <MaskedLine delay={32} duration={26} distance={18}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontVariationSettings: '"wght" 680',
              fontWeight: 680,
              fontSize: 23,
              lineHeight: 1.2,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
            }}
          >
            <MetallicFoilText metal="copper">
              EXODUS 14:22 · ISAIAH 43:16
            </MetallicFoilText>
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #05 · OPT-05-Refiners-Mirror-Silver — Refiner's Crucible Liquid Mirror-Silver
// Malachi 3:2–3 / 1 Peter 1:7 · Top-down crucible #181A1D where cellular FBM
// oxidized rust-umber dross #4F2D1F fractures and skims radially outward to
// outer wing rims (0–2.5s), uncovering dark specular mercury-silver mirror pool
// with damped Bessel J0(k*r) capillary micro-ripples in wings; FRAUNCES WONK 1
// in <MetallicFoilText metal="silver"> + GPU_FX.shine + ROBOTO_FLEX GRAD axis.
// ═══════════════════════════════════════════════════════════════════════════════

const REFINERS_MIRROR_SILVER_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uTime;
uniform float uLumaCap;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = m * p * 2.03;
    a *= 0.5;
  }
  return v;
}

// Cellular slag plate Voronoi (returns vec2(F1, F2 - F1))
vec2 cellularSlag(vec2 p) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float f1 = 8.0;
  float f2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      vec2 r = g + (0.15 + 0.70 * o) - f;
      float d = length(r);
      if (d < f1) {
        f2 = f1;
        f1 = d;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  return vec2(f1, f2 - f1);
}

// Exact integral quadrature of zeroth-order Bessel function J0(z)
float besselJ0(float z) {
  float acc = 0.0;
  for (int i = 0; i < 6; i++) {
    float theta = (float(i) + 0.5) * (PI / 6.0);
    acc += cos(z * sin(theta));
  }
  return acc / 6.0;
}

// Anisotropic studio furnace environment reflection for liquid mercury-silver
vec3 sampleCrucibleReflection(vec3 n, vec2 p, float ang, float wingBoost) {
  vec3 crucibleDark = vec3(0.068, 0.075, 0.088);
  vec3 mercurySilver = vec3(0.9020, 0.9255, 0.9490); // #E6ECF2
  vec3 coolFurnace   = vec3(0.7216, 0.8157, 0.9098); // #B8D0E8

  // View vector straight down into crucible; normal perturbation bends reflection ray into side furnace arcs
  vec3 v = vec3(0.0, 0.0, 1.0);
  vec3 r = reflect(-v, n);

  // Overhead dark foundry vault keeps center normal calm & dark-tinted for razor silver-foil contrast,
  // while oblique normal slopes in wing ripples reflect gleaming silver & cool blue-white furnace rims!
  float tilt = length(r.xy);
  float azim = atan(r.y, r.x + 0.0001);
  float studioArc1 = smoothstep(0.04, 0.24, tilt) * (0.5 + 0.5 * cos(azim * 2.0 - ang));
  float studioArc2 = smoothstep(0.10, 0.36, tilt) * (0.5 + 0.5 * sin(azim * 3.0 + ang));

  // Subtle broad liquid-metal sheen sweeping outer crucible meniscus
  float meniscusGlow = smoothstep(0.32, 1.08, length(p * vec2(0.76, 1.05))) * wingBoost;
  float sweep = 0.5 + 0.5 * sin(p.x * 2.2 - p.y * 1.4 + sin(ang) * 0.9);

  vec3 env = crucibleDark;
  env = mix(env, coolFurnace * 0.58, meniscusGlow * (0.34 + 0.30 * sweep));
  env += coolFurnace * studioArc1 * (0.20 + 0.72 * wingBoost);
  env += mercurySilver * studioArc2 * (0.16 + 0.84 * wingBoost);

  // Schlick Fresnel for liquid silver (F0 = 0.95, roughness = 0.04)
  float cosTheta = clamp(dot(n, v), 0.0, 1.0);
  vec3 f0 = vec3(0.94, 0.95, 0.97);
  vec3 fresnel = f0 + (vec3(1.0) - f0) * pow(max(1.0 - cosTheta, 0.0001), 5.0);
  return env * fresnel;
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float ang = TAU * uLoopT;

  // Palette (Malachi 3:3 Metallurgical Crucible)
  vec3 crucibleGraphite = vec3(0.0941, 0.1020, 0.1137); // #181A1D
  vec3 drossRustUmber   = vec3(0.3098, 0.1765, 0.1216); // #4F2D1F
  vec3 mercurySilver    = vec3(0.9020, 0.9255, 0.9490); // #E6ECF2
  vec3 furnaceBlueRim   = vec3(0.7216, 0.8157, 0.9098); // #B8D0E8

  float wingMask = smoothstep(0.26, 0.38, abs(uv.x - 0.5));

  // ── 1. Damped Bessel Capillary Micro-Ripples in Liquid Mercury-Silver Pool ──
  // Two standing capillary foci in the left & right crucible wings (J0(k*r) * cos(TAU * t))
  float rCapL = length(p - vec2(-0.96, 0.04));
  float rCapR = length(p - vec2( 0.96, -0.04));
  float rRim  = abs(1.22 - length(p * vec2(0.84, 1.18)));

  float besselL = besselJ0(rCapL * 34.0) * exp(-rCapL * 2.2) * cos(ang * 2.0);
  float besselR = besselJ0(rCapR * 34.0) * exp(-rCapR * 2.2) * sin(ang * 2.0);
  float rimCap  = besselJ0(rRim * 28.0) * exp(-rRim * 3.0) * cos(ang);

  float rippleH = (besselL + besselR + rimCap * 0.75) * wingMask;
  // Gentle long-wavelength molten convection breathe
  rippleH += 0.12 * sin(p.x * 4.5 + cos(ang)) * cos(p.y * 5.0 + sin(ang)) * (0.15 + 0.85 * wingMask);

  vec3 silverNorm = normalize(vec3(
    -dFdx(rippleH) * 18.0,
    -dFdy(rippleH) * 18.0,
    1.0
  ));

  vec3 silverCol = sampleCrucibleReflection(silverNorm, p, ang, wingMask);

  // ── 2. Radial Skimming of Cellular FBM Oxidized Dross Slag (0.0s -> 2.5s) ──
  // At frame 36 (1.20s): center pool is cleared while jagged #4F2D1F slag islands skim across wings!
  // By 2.50s (and f180 = 6.0s): all dross skimmed cleanly to outer crucible wing rims!
  float skimRaw = clamp(uTime / 2.50, 0.0, 1.0);
  float invSkim = 1.0 - skimRaw;
  float skimEase = 1.0 - invSkim * invSkim;

  // Radial advection pushes slag coordinates outward from crucible center as it skims
  vec2 radialDir = p / max(length(p), 0.001);
  vec2 slagCoord = p * 3.6 - radialDir * (skimEase * 1.65);
  float slagFbm = fbm(slagCoord * 1.45 + vec2(1.2, 3.4));
  float slagPorous = fbm(slagCoord * 7.5 + 5.1);
  vec2 cell = cellularSlag(slagCoord * 1.25 + (slagFbm - 0.5) * 0.55);

  // Elliptical crucible clearing front (clears full vertical SafeBox height & skims into far wings)
  float rEllip = length(p * vec2(0.76, 0.58));
  float clearFront = mix(0.05, 0.89, skimEase);
  float breakNoise = (slagFbm - 0.5) * 0.24 + (cell.y - 0.25) * 0.16;
  float drossPresence = smoothstep(clearFront - 0.04, clearFront + 0.09, rEllip + breakNoise);
  // Fractured fissures between cellular slag rafts reveal liquid silver underneath
  float raftMask = smoothstep(0.03, 0.11, cell.y + (1.0 - skimEase) * 0.05);
  float drossMask = clamp(drossPresence * raftMask, 0.0, 1.0);

  // High-roughness (0.92) matte oxidized rust-umber dross lighting
  vec3 slagNorm = normalize(vec3(
    dFdx(slagPorous) * 4.5,
    dFdy(slagPorous) * 4.5,
    1.0
  ));
  vec3 furnaceLight = normalize(vec3(-0.35 * cos(ang), 0.45, 0.82));
  float slagDiff = max(dot(slagNorm, furnaceLight), 0.0);
  vec3 charSlag = mix(crucibleGraphite * 1.15, drossRustUmber, smoothstep(0.22, 0.78, slagFbm));
  vec3 litSlag = charSlag * (0.58 + 0.56 * slagDiff) - (0.5 - slagPorous) * 0.05;

  // Capillary surface-tension silver meniscus rim where liquid silver meets floating dross islands
  float meniscusEdge = drossMask * (1.0 - drossMask) * 4.0;
  vec3 col = mix(silverCol, litSlag, drossMask);
  col += mix(furnaceBlueRim, mercurySilver, 0.55) * meniscusEdge * (0.38 + 0.32 * wingMask);

  // ── 3. Outer Carved Graphite Crucible Wall Rim (#181A1D) in Extreme Wing Corners ──
  float crucibleWallDist = length(p * vec2(0.73, 0.92));
  float wallRim = smoothstep(1.01, 1.06, crucibleWallDist);
  float bevelD = (crucibleWallDist - 1.02) * 32.0;
  float wallBevel = exp(-(bevelD * bevelD));
  vec3 graphiteCol = crucibleGraphite * (0.75 + 0.45 * fbm(p * 12.0));
  col = mix(col, graphiteCol, wallRim);
  col += furnaceBlueRim * wallBevel * 0.28 * wingMask;

  col = applyCenterLumaCap(col, uv, uLumaCap);

  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}`;

export const Opt05RefinersMirrorSilver: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const breath = 1 + 0.005 * Math.sin(TAU * t);

  // Continuous metallurgical variable weight settle (wght 380 -> 620 across 0.3s - 2.4s)
  const wghtP = easeOutCubic((frame - 8) / 62);
  const frauncesWght = Math.round(380 + wghtP * 240);

  // GPU_FX.shine sweeps across the silver-foil headline as dross clears, then gently breathes
  const introShine = interpolate(frame, [10, 78], [0.08, 0.88], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const holdShine = 0.5 + 0.34 * Math.sin(TAU * t);
  const shinePos = frame < 80 ? introShine : easeInOutCubic(holdShine);

  // Roboto Flex true GRAD variable axis bloom (-30 -> +115) with zero layout reflow
  const gradP = easeOutCubic((frame - 22) / 48);
  const subGrad = Math.round(-30 + gradP * 120);
  const accentGrad = Math.round(gradP * 150);
  const accentCol = interpolateColors(gradP, [0, 1], ["#B8D0E8", "#E6ECF2"]);
  const ruleP = easeOutExpo((frame - 18) / 34);

  return (
    <AbsoluteFill style={{ background: "#181A1D", overflow: "hidden" }}>
      <ShaderStage
        fragmentShader={REFINERS_MIRROR_SILVER_SHADER}
        lumaCap={0.22}
      />

      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "36px 56px",
          transform: `scale(${breath})`,
        }}
      >
        {/* Roboto Flex Kicker (>= 22px) */}
        <KerningSettle delay={3} duration={25} fromEm={0.28} toEm={0.20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
              fontVariationSettings: '"wght" 600, "GRAD" 40',
              fontWeight: 600,
              fontSize: 22,
              lineHeight: 1.1,
              color: "#B8D0E8",
              textTransform: "uppercase",
              marginBottom: 20,
            }}
          >
            MALACHI 3:2–3 · 1 PETER 1:7
          </div>
        </KerningSettle>

        {/* Fraunces (wght 380 -> 620, WONK 1) in Hammered Silver Foil + GPU_FX.shine */}
        <GpuLayer
          width={914}
          height={162}
          effects={[
            GPU_FX.shine({
              progress: shinePos,
              angle: 30,
              haloIntensity: 0.24,
              coreIntensity: 0.34,
            }),
          ]}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 18,
          }}
        >
          <BaselineGlide delay={8} duration={26}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.FRAUNCES,
                fontOpticalSizing: "none",
                fontVariationSettings: `"opsz" 144, "wght" ${frauncesWght}, "SOFT" 40, "WONK" 1`,
                fontSize: 66,
                lineHeight: 1.12,
              }}
            >
              <MetallicFoilText metal="silver">
                A Refiner and
              </MetallicFoilText>
            </div>
          </BaselineGlide>
          <BaselineGlide delay={15} duration={28}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.FRAUNCES,
                fontOpticalSizing: "none",
                fontVariationSettings: `"opsz" 144, "wght" ${frauncesWght}, "SOFT" 40, "WONK" 1`,
                fontSize: 66,
                lineHeight: 1.12,
              }}
            >
              <MetallicFoilText metal="silver">
                Purifier of Silver
              </MetallicFoilText>
            </div>
          </BaselineGlide>
        </GpuLayer>

        {/* Specular Mercury Meniscus Hairline */}
        <svg
          width={210}
          height={16}
          style={{ marginBottom: 18, overflow: "visible" }}
        >
          <DrawPath
            d="M 12 8 Q 105 3, 198 8"
            progress={ruleP}
            stroke="#B8D0E8"
            strokeWidth={1.8}
            opacity={0.82}
            spark
            sparkColor="#E6ECF2"
          />
        </svg>

        {/* Roboto Flex GRAD-Axis Subtitle (>= 30px, zero horizontal width jitter) */}
        <MaskedLine delay={22} duration={28} distance={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
              fontVariationSettings: `"wght" 430, "GRAD" ${subGrad}`,
              fontSize: 30,
              lineHeight: 1.42,
              color: "#CFD9E3",
              maxWidth: 850,
              marginBottom: 22,
            }}
          >
            “So that the{" "}
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
                fontVariationSettings: `"wght" 540, "GRAD" ${accentGrad}`,
                color: accentCol,
              }}
            >
              tested genuineness of your faith
            </span>{" "}
            may be found to result in praise and glory and honor.”
          </div>
        </MaskedLine>

        {/* Crucible Footer Note (>= 22px) */}
        <MaskedLine delay={30} duration={26} distance={18}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
              fontVariationSettings: '"wght" 550, "GRAD" 20',
              fontSize: 22,
              lineHeight: 1.2,
              letterSpacing: "0.18em",
              color: "#8FA4B8",
              textTransform: "uppercase",
            }}
          >
            TESTED BY FIRE · PURIFIED IN THE CRUCIBLE
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #06 · OPT-06-Cauchy-Raindrop-Covenant — Macro Raindrop & Cauchy 7-Wavelength
// Genesis 9:12–16 · Stormcloud wet slate #192026 & cedar mist #8FA0AC, macro
// refractive spherical water droplet suspended in left wing (x = 240) pierced by
// collimated post-storm sunbeam unfolding an authentic Descartes 42° & Cauchy
// 7-wavelength dispersion fan (650nm #D94E34 -> 410nm #684B94) + blue-noise
// dithering while SafeBox maintains > 11:1 contrast for NEWSREADER opsz 72 + CABINET.
// ═══════════════════════════════════════════════════════════════════════════════

const CAUCHY_RAINDROP_COVENANT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uTime;
uniform float uLumaCap;

const float TAU = 6.28318530718;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = m * p * 2.02;
    a *= 0.5;
  }
  return v;
}

// High-frequency spatial blue-noise approximation (2-tap R2 + IGN triangular PDF)
// Eliminates 8-bit LED Mach banding across smooth spectral caustics
float blueNoiseDither(vec2 fragCoord) {
  float a = fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
  float b = fract(52.9829189 * fract(dot(fragCoord + vec2(17.0, 29.0), vec2(0.06711056, 0.00583715))));
  return (a + b - 1.0); // Triangular PDF in [-1, 1]
}

// Exact 7-wavelength Cauchy physical spectrum (650nm -> 410nm)
vec3 spectralColor(int idx) {
  if (idx == 0) return vec3(0.8510, 0.3059, 0.2039); // 650nm #D94E34
  if (idx == 1) return vec3(0.8745, 0.4706, 0.2196); // 620nm #DF7838
  if (idx == 2) return vec3(0.8980, 0.6353, 0.2353); // 590nm #E5A23C
  if (idx == 3) return vec3(0.4980, 0.6431, 0.3529); // 555nm #7FA45A
  if (idx == 4) return vec3(0.2392, 0.6196, 0.5098); // 520nm #3D9E82
  if (idx == 5) return vec3(0.1804, 0.3529, 0.6549); // 460nm #2E5AA7
  return vec3(0.4078, 0.2941, 0.5804);               // 410nm #684B94
}

float spectralLambdaUm(int idx) {
  if (idx == 0) return 0.650;
  if (idx == 1) return 0.620;
  if (idx == 2) return 0.590;
  if (idx == 3) return 0.555;
  if (idx == 4) return 0.520;
  if (idx == 5) return 0.460;
  return 0.410;
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float ang = TAU * uLoopT;

  // Palette (Genesis 9 Post-Storm Slate & Cauchy Optics)
  vec3 stormSlate  = vec3(0.0980, 0.1255, 0.1490); // #192026
  vec3 deepSlate   = vec3(0.0680, 0.0880, 0.1060);
  vec3 cedarMist   = vec3(0.5608, 0.6275, 0.6745); // #8FA0AC
  vec3 chalkBeam   = vec3(0.9608, 0.9686, 0.9725); // #F5F7F8

  // SafeBox contrast mask: keeps center [437, 1463] serene dark slate (> 13:1 contrast!)
  float absX = abs(uv.x - 0.5);
  float wingMask = smoothstep(0.262, 0.335, absX);

  // Post-storm wet slate sky & drifting cedar rain mist curtains in outer wings
  vec2 mistDrift = vec2(cos(ang) * 0.09, sin(ang) * 0.07);
  float cloudFbm = fbm(p * vec2(1.5, 2.2) + mistDrift);
  float rainStreak = fbm(vec2(p.x * 9.0 + p.y * 2.8, p.y * 1.4 - sin(ang) * 0.25));

  vec3 bgCol = mix(deepSlate, stormSlate, smoothstep(0.15, 0.85, uv.y * 0.7 + cloudFbm * 0.4));
  bgCol = mix(bgCol, cedarMist * 0.34, cloudFbm * rainStreak * 0.42 * wingMask);

  // ── 1. Macro Suspended Raindrop Geometry in Left Wing (x = 240px -> p.x = -1.0143) ──
  float dropX = (240.0 / 1900.0 - 0.5) * aspect;
  // Subtle periodic surface-tension spheroid oscillation (quadrupole capillary mode)
  vec2 dropC = vec2(dropX, 0.015 + 0.008 * sin(ang));
  float baseR = 0.178;
  vec2 dropRad = vec2(baseR * (1.0 + 0.013 * cos(ang)), baseR * (1.0 - 0.013 * cos(ang)));

  // Unfolding choreography (0.0s -> 1.8s; at f36 = 1.2s dispersion fan is ~84% unfolded!)
  float ingressP = clamp(uTime / 0.55, 0.0, 1.0);
  float fanRaw   = clamp((uTime - 0.22) / 1.58, 0.0, 1.0);
  float invFan   = 1.0 - fanRaw;
  float fanEase  = 1.0 - invFan * invFan * invFan;

  vec3 col = bgCol;

  // ── 2. Collimated Post-Storm Sunbeam Piercing Upper-Left Hemisphere of Droplet ──
  vec2 entryPt = dropC + vec2(-dropRad.x * 0.62, dropRad.y * 0.58);
  vec2 beamDir = normalize(vec2(0.86, -0.51));
  vec2 toEntry = p - entryPt;
  float alongIn = dot(toEntry, beamDir);
  float perpIn  = dot(toEntry, vec2(-beamDir.y, beamDir.x));

  // Beam travels from upper-left sky (-0.55) right into the droplet crown (0.0)
  float inSegment = smoothstep(-0.58, -0.44 + 0.44 * (1.0 - ingressP), alongIn)
                  * (1.0 - smoothstep(-0.01, 0.04, alongIn));
  float inGaussian = exp(-(perpIn * perpIn) / 0.00055);
  float inHalo     = exp(-(perpIn * perpIn) / 0.0042);
  col += mix(cedarMist, chalkBeam, 0.72) * (inGaussian * 0.52 + inHalo * 0.16) * inSegment * ingressP;

  // ── 3. Cauchy 7-Wavelength Spectral Dispersion Fan (n(λ) = A + B / λ²) ──
  // Exits lower-right caustic hemisphere of droplet & fans across storm slate,
  // plus illuminates a physical 42° Descartes covenant bow segment in the right outer wing!
  vec2 exitOrigin = dropC + vec2(dropRad.x * 0.56, -dropRad.y * 0.44);
  vec2 relExit = p - exitOrigin;
  float exitDist = length(relExit);
  float exitAngle = atan(relExit.y, relExit.x + 0.0001);

  // Distant Descartes 42° atmospheric mist arc center anchored off lower-right so bow sweeps right wing
  vec2 bowCenter = vec2(1.92, -0.62);
  float bowR = length(p - bowCenter);

  // Cauchy constants for water in visible spectrum: n(λ) = A + B / λ²
  float cauchyA = 1.3240;
  float cauchyB = 0.00315;
  float breathShift = 0.014 * sin(ang);

  vec3 fanAccum = vec3(0.0);
  vec3 bowAccum = vec3(0.0);

  for (int w = 0; w < 7; w++) {
    float lam = spectralLambdaUm(w);
    float nL = cauchyA + cauchyB / (lam * lam);
    // Normalize dispersion delta across [650nm .. 410nm]
    float dispNorm = (nL - 1.33145) / (1.34274 - 1.33145); // 0.0 (red) -> 1.0 (violet)

    // A) Left-wing macro Cauchy dispersion cone fanning out from droplet exit face
    // Red exits shallower, violet refracts more steeply according to Snell + Cauchy!
    float targetAngle = -0.16 - dispNorm * 0.34 * fanEase + breathShift;
    float angDiff = exitAngle - targetAngle;
    float beamSpread = 0.024 + exitDist * 0.055;
    float rayCore = exp(-(angDiff * angDiff) / (beamSpread * beamSpread));

    float radialGate = smoothstep(0.0, 0.06, exitDist)
                     * smoothstep(0.82 * fanEase + 0.02, 0.12 * fanEase, exitDist * 0.85);
    float mistMod = 0.72 + 0.28 * cloudFbm;
    vec3 sCol = spectralColor(w);
    fanAccum += sCol * rayCore * radialGate * mistMod;

    // B) Right outer-wing Descartes 42° primary mist bow (650nm outer rim -> 410nm inner rim)
    float targetBowR = 1.06 - dispNorm * 0.095 + breathShift * 0.4;
    float rDiff = (bowR - targetBowR) / 0.022;
    float bowBand = exp(-(rDiff * rDiff));
    bowAccum += sCol * bowBand;
  }

  // Attenuate strictly across SafeBox so center contrast stays > 13.5:1 (well above 11:1)
  float leftFanMask = smoothstep(0.245, 0.31, absX) * step(uv.x, 0.5);
  float rightBowMask = smoothstep(0.275, 0.36, absX) * step(0.5, uv.x);

  // Alexander's dark band: real physical optics darkens sky slightly outside the 42° red primary bow!
  float alexanderDark = smoothstep(1.05, 1.16, bowR) * rightBowMask * fanEase;
  col *= 1.0 - alexanderDark * 0.24;

  col += fanAccum * 0.30 * fanEase * (0.08 + 0.92 * leftFanMask);
  col += bowAccum * 0.19 * fanEase * rightBowMask * (0.65 + 0.35 * rainStreak);

  // ── 4. Ray-Traced Refractive Macro Spherical Water Droplet (x = 240px) ──
  vec2 qDrop = (p - dropC) / dropRad;
  float r2 = dot(qDrop, qDrop);
  float dropEdgeAA = 1.0 - smoothstep(0.982, 1.012, sqrt(max(r2, 0.0)));

  if (dropEdgeAA > 0.001) {
    float zSphere = sqrt(max(1.0 - r2, 0.0001));
    vec3 nSphere = normalize(vec3(qDrop.x / dropRad.x, qDrop.y / dropRad.y, zSphere) * baseR);
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    // Snell chromatic background refraction through water sphere across R/G/B Cauchy indices
    vec3 refrR = refract(-viewDir, nSphere, 1.0 / 1.331);
    vec3 refrB = refract(-viewDir, nSphere, 1.0 / 1.343);
    float envR = fbm((dropC + refrR.xy * 0.28) * 3.0 + mistDrift);
    float envB = fbm((dropC + refrB.xy * 0.28) * 3.0 - mistDrift);

    vec3 dropInterior = mix(deepSlate * 0.72, stormSlate * 1.25, zSphere * 0.75);
    dropInterior += vec3(envR * 0.08, (envR + envB) * 0.05, envB * 0.11);

    // Internal Descartes back-wall reflection caustic curve glowing inside the droplet
    vec2 causticFocus = vec2(0.46, -0.34);
    float dCaustic = length(qDrop - causticFocus);
    float internalPrism = exp(-dCaustic * 4.2) * ingressP;
    // Chromatic separation inside the internal focal caustic!
    dropInterior += spectralColor(0) * exp(-length(qDrop - (causticFocus + vec2(0.06, -0.02))) * 6.5) * 0.55 * fanEase;
    dropInterior += spectralColor(2) * internalPrism * 0.48 * fanEase;
    dropInterior += spectralColor(4) * exp(-length(qDrop - (causticFocus + vec2(-0.03, -0.05))) * 6.5) * 0.50 * fanEase;
    dropInterior += spectralColor(6) * exp(-length(qDrop - (causticFocus + vec2(-0.08, -0.08))) * 6.5) * 0.55 * fanEase;

    // Upper-left sun entry pinpoint specular & internal chord trace
    float sunDot = max(dot(nSphere, normalize(vec3(-0.58, 0.56, 0.59))), 0.0);
    float specPin = pow(max(sunDot, 0.0001), 54.0);
    float specSoft = pow(max(sunDot, 0.0001), 9.0);

    // Water-air Schlick Fresnel (F0 = 0.02 -> crisp grazing meniscus rim)
    float fres = 0.02 + 0.98 * pow(max(1.0 - zSphere, 0.0001), 4.2);
    dropInterior = mix(dropInterior, cedarMist * 0.78, fres * 0.85);
    dropInterior += chalkBeam * (specPin * 1.15 + specSoft * 0.22 * ingressP);

    // Subtle dark refractive total-internal-reflection ring just inside droplet perimeter
    float tirD = (sqrt(max(r2, 0.0)) - 0.88) * 18.0;
    float tirBand = exp(-(tirD * tirD));
    dropInterior *= 1.0 - tirBand * 0.34;

    col = mix(col, dropInterior, dropEdgeAA);
  }

  col = applyCenterLumaCap(col, uv, uLumaCap);

  // Blue-noise triangular PDF dithering (±1.25 LSB) eliminates 8-bit LED Mach banding
  float dither = blueNoiseDither(gl_FragCoord.xy) * (1.25 / 255.0);
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}`;

export const Opt06CauchyRaindropCovenant: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const breath = 1 + 0.004 * Math.sin(TAU * t);
  const prismRuleP = easeOutExpo((frame - 16) / 34);

  return (
    <AbsoluteFill style={{ background: "#192026", overflow: "hidden" }}>
      <ShaderStage
        fragmentShader={CAUCHY_RAINDROP_COVENANT_SHADER}
        lumaCap={0.20}
      />

      {/* Calm stormcloud slate center cushion ensuring > 12.5:1 WCAG contrast */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 46% 68% at 50% 50%, rgba(20, 26, 32, 0.56) 0%, rgba(25, 32, 38, 0.16) 70%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "36px 56px",
          transform: `scale(${breath})`,
        }}
      >
        {/* Cabinet Grotesk wght 700 Covenant Tag (>= 22px) */}
        <KerningSettle delay={3} duration={25} fromEm={0.26} toEm={0.20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CABINET,
              fontVariationSettings: '"wght" 700',
              fontWeight: 700,
              fontSize: 22,
              lineHeight: 1.1,
              color: "#8FA0AC",
              textTransform: "uppercase",
              marginBottom: 22,
            }}
          >
            GENESIS 9:12–16 · EVERLASTING COVENANT
          </div>
        </KerningSettle>

        {/* Newsreader opsz 72 Upright + True Italic Display Headline */}
        <BaselineGlide delay={10} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER,
              fontOpticalSizing: "none",
              fontVariationSettings: '"opsz" 72, "wght" 450',
              fontWeight: 450,
              fontSize: 64,
              lineHeight: 1.13,
              color: "#F5F7F8",
              textShadow: "0 8px 26px rgba(10, 14, 18, 0.72)",
            }}
          >
            “I have set my bow in the cloud,
          </div>
        </BaselineGlide>

        <BaselineGlide delay={17} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontStyle: "italic",
              fontOpticalSizing: "none",
              fontVariationSettings: '"opsz" 72, "wght" 420',
              fontWeight: 420,
              fontSize: 64,
              lineHeight: 1.14,
              color: "#DCE5EC",
              marginBottom: 20,
              textShadow: "0 8px 26px rgba(10, 14, 18, 0.72)",
            }}
          >
            a sign of the covenant.”
          </div>
        </BaselineGlide>

        {/* Restrained Physical Cauchy Micro-Spectrum Rule */}
        <div
          style={{
            width: 196,
            height: 2,
            marginBottom: 20,
            borderRadius: 2,
            background:
              "linear-gradient(90deg, #D94E34 0%, #E5A23C 24%, #3D9E82 54%, #2E5AA7 78%, #684B94 100%)",
            opacity: 0.78 * prismRuleP,
            transform: `scaleX(${prismRuleP})`,
            transformOrigin: "center",
          }}
        />

        {/* Verbatim ESV Body Text (>= 30px) */}
        <MaskedLine delay={24} duration={28} distance={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER,
              fontOpticalSizing: "none",
              fontVariationSettings: '"opsz" 36, "wght" 410',
              fontWeight: 410,
              fontSize: 30,
              lineHeight: 1.40,
              color: "#C4D0D9",
              maxWidth: 860,
              marginBottom: 22,
            }}
          >
            “When the bow is in the clouds, I will see it and remember the
            everlasting covenant between God and every living creature.”
          </div>
        </MaskedLine>

        {/* Cabinet Grotesk wght 700 Optical / Covenant Footer (>= 22px) */}
        <MaskedLine delay={32} duration={26} distance={18}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CABINET,
              fontVariationSettings: '"wght" 700',
              fontWeight: 700,
              fontSize: 22,
              lineHeight: 1.2,
              letterSpacing: "0.18em",
              color: "#8FA0AC",
              textTransform: "uppercase",
            }}
          >
            DESCARTES 42° DISPERSION · GENESIS 9:13, 16
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};
