import React from "react";
import { AbsoluteFill } from "remotion";
import { GPU_FX, GpuLayer } from "../../core/GpuEffects";
import { DrawPath, MaskedLine, MetallicFoilText } from "../../core/Materials";
import { SafeBox } from "../../core/SafeBox";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../core/WebGLStage";
import {
  TAU,
  clamp01,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "../../core/constants";
import {
  BaselineGlide,
  KerningSettle,
  LuminanceWave,
} from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #01 · OPT-01-Kintsugi-Stoneware — Kintsugi Molten-Gold Fracture Mending
// 2 Corinthians 4:7–9 · Voronoi Bizen basalt stoneware, Urushi crimson under-
// lacquer (0–1.1s), upward capillary Kintsugi gold (1.1–3.2s) with dFdx/dFdy/
// fwidth convex half-cylinder meniscus & periodic GGX raking softbox.
// ═══════════════════════════════════════════════════════════════════════════════

const KINTSUGI_STONEWARE_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uTime;
uniform float uLumaCap;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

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
  float s = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = rot * p * 2.04;
    a *= 0.5;
  }
  return s;
}

// Exact Euclidean distance to Voronoi cell borders (IQ two-pass method)
// Returns vec2(borderDistance, cellIdHash)
vec2 voronoiBorder(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);

  ivec2 mb = ivec2(0);
  vec2 mr = vec2(0.0);
  float res = 8.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      ivec2 b = ivec2(i, j);
      vec2 o = hash22(n + vec2(float(i), float(j)));
      vec2 r = vec2(float(i), float(j)) + (0.14 + 0.72 * o) - f;
      float d = dot(r, r);
      if (d < res) {
        res = d;
        mr = r;
        mb = b;
      }
    }
  }

  res = 8.0;
  for (int j = -2; j <= 2; j++) {
    for (int i = -2; i <= 2; i++) {
      ivec2 b = ivec2(mb.x + i, mb.y + j);
      vec2 o = hash22(n + vec2(float(b.x), float(b.y)));
      vec2 r = vec2(float(b.x), float(b.y)) + (0.14 + 0.72 * o) - f;
      vec2 diff = r - mr;
      float diffLen = length(diff);
      if (diffLen > 0.0001) {
        res = min(res, dot(0.5 * (mr + r), diff / diffLen));
      }
    }
  }
  float cid = hash21(n + vec2(float(mb.x), float(mb.y)));
  return vec2(res, cid);
}

float ggxDistribution(float nDotH, float rough) {
  float a = rough * rough;
  float a2 = a * a;
  float d = nDotH * nDotH * (a2 - 1.0) + 1.0;
  return a2 / max(PI * d * d, 0.0001);
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float ang = TAU * uLoopT;

  // Palette (Bizen stoneware & Kintsugi metallurgy)
  vec3 centerBasalt = vec3(0.0784, 0.0706, 0.0627); // #141210
  vec3 matteBasalt  = vec3(0.0863, 0.0784, 0.0706); // #161412
  vec3 rawUmber     = vec3(0.1686, 0.1451, 0.1255); // #2B2520
  vec3 urushiRed    = vec3(0.3608, 0.1137, 0.0784); // #5C1D14
  vec3 goldBase     = vec3(0.9098, 0.7255, 0.2824); // #E8B948
  vec3 goldSpec     = vec3(1.0000, 0.9412, 0.7216); // #FFF0B8

  // Strictly confine fractures to outer 437px wings (|uv.x - 0.5| > 0.27)
  float absX = abs(uv.x - 0.5);
  float wingMask = smoothstep(0.272, 0.302, absX);

  // Tactile Bizen stoneware clay micro-pitting & subtle wheel-turn rings
  float clayFbm = fbm(p * 3.8);
  float clayFine = fbm(p * 18.0 + 4.3);
  float wheelRing = 0.5 + 0.5 * sin(length(p * vec2(0.75, 1.15)) * 62.0 + clayFbm * 3.2);
  vec3 stoneCol = mix(matteBasalt, rawUmber, smoothstep(0.24, 0.82, clayFbm * 0.78 + wheelRing * 0.14));
  stoneCol -= (0.5 - clayFine) * 0.022;

  // Periodic grazing softbox across matte ceramic + gold veins
  vec3 lightPos = vec3(0.82 * cos(ang), 0.36 + 0.34 * sin(ang), 0.62);
  vec3 lDir = normalize(lightPos);
  vec3 vDir = vec3(0.0, 0.0, 1.0);
  vec3 hDir = normalize(lDir + vDir);

  // Micro-normal of stoneware surface
  vec3 stoneNorm = normalize(vec3(
    dFdx(clayFine) * 2.2,
    dFdy(clayFine) * 2.2,
    1.0
  ));
  float stoneDiff = max(dot(stoneNorm, lDir), 0.0);
  stoneCol *= 0.84 + 0.28 * stoneDiff;

  // Blend center SafeBox cleanly into quiet undisturbed #141210 dark basalt
  vec3 baseCol = mix(centerBasalt, stoneCol, wingMask);

  // Organic domain-warped ceramic Voronoi fracture graph in outer wings
  vec2 warp = vec2(fbm(p * 2.7 + vec2(1.4, 3.1)), fbm(p * 2.7 + vec2(6.2, 0.8))) - 0.5;
  vec2 vCoord1 = p * 3.15 + warp * 0.34;
  vec2 vCoord2 = p * 6.40 - warp * 0.26 + vec2(2.7, 1.9);

  vec2 vor1 = voronoiBorder(vCoord1);
  vec2 vor2 = voronoiBorder(vCoord2);

  // Slight cell-to-cell fracture tilt shading so broken shards feel truly separate
  float shardTilt = (vor1.y - 0.5) * 0.045 * wingMask;
  baseCol += shardTilt * vec3(1.0, 0.88, 0.74);

  // Sub-pixel derivative anti-aliasing (fwidth) for primary & secondary veins
  float w1 = 0.020 + 0.006 * clayFbm;
  float w2 = 0.009 + 0.003 * clayFbm;
  float fw1 = max(fwidth(vor1.x), 0.0005);
  float fw2 = max(fwidth(vor2.x), 0.0005);

  float crack1 = 1.0 - smoothstep(w1 - fw1, w1 + fw1, vor1.x);
  // Secondary cracks appear near primary stress zones
  float nearPrimary = 1.0 - smoothstep(0.04, 0.34, vor1.x);
  float crack2 = (1.0 - smoothstep(w2 - fw2, w2 + fw2, vor2.x)) * nearPrimary;

  float crackMask = max(crack1, crack2 * 0.88) * wingMask;

  // Beat 1 (0.0s -> 1.1s): Hairline ceramic fractures split open revealing Urushi crimson
  float splitProgress = clamp(uTime / 1.10, 0.0, 1.0);
  float invSplit = 1.0 - splitProgress;
  float splitEase = 1.0 - invSplit * invSplit * invSplit;
  float splitCoord = uv.y * 0.72 + (0.5 - absX) * 0.38;
  float splitOpen = smoothstep(splitCoord - 0.08, splitCoord + 0.05, splitEase * 0.98);
  float activeCrack = crackMask * splitOpen;

  // Ceramic edge cavity bevel shadow along fracture lips
  float lipHalo = (1.0 - smoothstep(w1, w1 * 2.5, vor1.x)) * splitOpen * wingMask;
  baseCol *= 1.0 - lipHalo * 0.36;

  // Exposed Urushi crimson under-lacquer (#5C1D14) inside raw open cleft
  float cleftDepth = mix(0.45, 1.0, crack1);
  vec3 urushiFill = urushiRed * (0.68 + 0.52 * cleftDepth + 0.25 * stoneDiff);
  vec3 col = mix(baseCol, urushiFill, activeCrack);

  // Beat 2 (1.05s -> 3.20s): Viscous molten Kintsugi gold capillaries upward
  // At frame 36 (1.20s), gold fills lower ~35% of wing cracks while upper ~65% shows Urushi crimson!
  float goldRaw = clamp((uTime - 1.05) / 2.15, 0.0, 1.0);
  float goldCapillary = goldRaw >= 1.0 ? 1.0 : 1.0 - pow(2.0, -8.8 * goldRaw);
  float tortuosity = (clayFbm - 0.5) * 0.14;
  float capillaryHeight = goldCapillary * 1.18 - 0.06;
  float goldFrontDist = capillaryHeight - (uv.y + tortuosity);
  float goldFill = smoothstep(-0.025, 0.025, goldFrontDist) * activeCrack;

  // Raised 3D convex half-cylinder gold meniscus profile + dFdx/dFdy normal
  float normDist1 = clamp(vor1.x / max(w1, 0.0001), 0.0, 1.0);
  float normDist2 = clamp(vor2.x / max(w2, 0.0001), 0.0, 1.0);
  float h1 = sqrt(max(0.0, 1.0 - normDist1 * normDist1)) * crack1;
  float h2 = sqrt(max(0.0, 1.0 - normDist2 * normDist2)) * crack2 * 0.72;
  float meniscusH = max(h1, h2) * goldFill;

  vec3 goldNorm = normalize(vec3(
    -dFdx(meniscusH) * 24.0,
    -dFdy(meniscusH) * 24.0,
    1.0
  ));

  // Metallic GGX microfacet BRDF with gold Fresnel (zero LED moiré shimmer via fwidth softening)
  float derivMag = length(vec2(dFdx(meniscusH), dFdy(meniscusH)));
  float rough = clamp(0.13 + clayFine * 0.08 + derivMag * 0.22, 0.10, 0.36);
  float nDotL = max(dot(goldNorm, lDir), 0.0);
  float nDotV = max(dot(goldNorm, vDir), 0.05);
  float nDotH = max(dot(goldNorm, hDir), 0.0);
  float vDotH = max(dot(vDir, hDir), 0.0);

  vec3 f0 = goldBase;
  vec3 fresnel = f0 + (goldSpec - f0) * pow(max(1.0 - vDotH, 0.0001), 5.0);
  float dTerm = ggxDistribution(nDotH, rough);
  vec3 specBrdf = fresnel * dTerm * 0.28;

  // Warm ambient workshop bounce + directional metallic sheen
  vec3 goldAmbient = goldBase * (0.46 + 0.38 * meniscusH + 0.24 * goldNorm.y);
  vec3 goldLit = goldAmbient + goldBase * nDotL * 0.52 + specBrdf * nDotL;
  goldLit = mix(goldLit, goldSpec, clamp(dTerm * 0.12 * nDotL, 0.0, 0.68));

  // Incandescent molten leading tip while capillary is actively climbing (1.05s - 3.15s)
  float isFlowing = step(0.001, goldRaw) * (1.0 - smoothstep(0.94, 1.0, goldRaw));
  float tipD = goldFrontDist * 26.0;
  float moltenTip = exp(-(tipD * tipD)) * activeCrack * isFlowing;
  goldLit += goldSpec * moltenTip * 0.85;

  col = mix(col, goldLit, goldFill);
  // Subtle warm gold bounce halo onto immediate 3px stoneware lip
  float goldBounce = lipHalo * smoothstep(-0.04, 0.06, goldFrontDist) * 0.16;
  col += goldBase * goldBounce * (0.55 + 0.45 * stoneDiff);

  // Museum vignette + anti-banding dither
  float vig = 1.0 - smoothstep(0.55, 1.48, length(p * vec2(0.54, 0.92)));
  col *= 0.78 + 0.22 * vig;
  col = applyCenterLumaCap(col, uv, uLumaCap);

  float dither = ( fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5 ) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}`;

export const Opt01KintsugiStoneware: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const breath = 1 + 0.005 * Math.sin(TAU * t);
  const ruleP = easeOutExpo((frame - 16) / 34);

  return (
    <AbsoluteFill style={{ background: "#141210", overflow: "hidden" }}>
      <ShaderStage fragmentShader={KINTSUGI_STONEWARE_SHADER} />

      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "36px 56px",
          transform: `scale(${breath})`,
        }}
      >
        {/* Geist Mono Kicker (+0.18em tracking, >= 22px) */}
        <KerningSettle delay={4} duration={26} fromEm={0.25} toEm={0.18}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 22,
              fontWeight: 500,
              lineHeight: 1.1,
              color: "#E8B948",
              textTransform: "uppercase",
              marginBottom: 22,
            }}
          >
            2 CORINTHIANS 4:7 · SANCTIFICATION
          </div>
        </KerningSettle>

        {/* Erode wght 420 Upright + True Italic + Gold Foil "treasure" */}
        <BaselineGlide delay={10} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontVariationSettings: '"wght" 420',
              fontWeight: 420,
              fontSize: 68,
              lineHeight: 1.13,
              color: "#F2ECE1",
              textShadow: "0 8px 28px rgba(10, 8, 6, 0.65)",
            }}
          >
            We have this{" "}
            <MetallicFoilText metal="gold">treasure</MetallicFoilText>
          </div>
        </BaselineGlide>

        <BaselineGlide delay={18} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontVariationSettings: '"wght" 420',
              fontWeight: 420,
              fontSize: 68,
              lineHeight: 1.13,
              color: "#F2ECE1",
              marginBottom: 22,
              textShadow: "0 8px 28px rgba(10, 8, 6, 0.65)",
            }}
          >
            in{" "}
            <em
              style={{
                fontFamily: FOUNDRY_FONTS.ERODE,
                fontStyle: "italic",
                fontVariationSettings: '"wght" 420',
                color: "#E8D8BA",
              }}
            >
              jars of clay,
            </em>
          </div>
        </BaselineGlide>

        {/* Delicate Kintsugi Gold Vein Hairline Divider */}
        <svg
          width={220}
          height={18}
          style={{ marginBottom: 20, overflow: "visible" }}
        >
          <DrawPath
            d="M 8 9 L 94 7 L 110 11 L 128 7 L 212 9"
            progress={ruleP}
            stroke="#E8B948"
            strokeWidth={1.8}
            opacity={0.82}
            spark
            sparkColor="#FFF0B8"
          />
        </svg>

        {/* Verbatim ESV Body Clause (>= 30px) */}
        <MaskedLine delay={26} duration={28} distance={32}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontVariationSettings: '"wght" 420',
              fontWeight: 420,
              fontSize: 32,
              lineHeight: 1.38,
              color: "#DDD4C6",
              maxWidth: 820,
              marginBottom: 24,
            }}
          >
            to show that the surpassing power belongs to God and not to us.
          </div>
        </MaskedLine>

        {/* Geist Mono Reference Coda (vv. 8-9) */}
        <MaskedLine delay={34} duration={26} distance={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 22,
              fontWeight: 500,
              letterSpacing: "0.18em",
              color: "#B99A64",
              textTransform: "uppercase",
            }}
          >
            AFFLICTED, NOT CRUSHED · VV. 7–9 ESV
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #02 · OPT-02-Horeb-Mirage-Ember — High-Key Sinai Heat-Shimmer & Unconsumed Embers
// Exodus 3:2–5 · Bleached alkali sand #E8DEC8, raw sienna #B86B35, horizon slate
// #3B4D63, acacia silhouettes & 3D curl-noise #D9411E embers in outer wings,
// calm #EFE6D2 SafeBox with zero UV refraction, GpuLayer lensBlur rack-focus,
// ZODIAK wght 540 in #1D1916 charcoal + RTL Hebrew אַדְמַת־קֹדֶשׁ + SWITZER.
// ═══════════════════════════════════════════════════════════════════════════════

const HOREB_MIRAGE_EMBER_SHADER = `#version 300 es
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

float hash31(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise2(p);
    p = m * p * 2.02;
    a *= 0.5;
  }
  return v;
}

// 2D slice of 3D divergence-free curl vector field for buoyant ember advection
vec2 curl3D(vec3 p) {
  float e = 0.08;
  float nY1 = vnoise3(p + vec3(0.0, e, 0.0)) + 0.5 * vnoise3(p * 2.1 + vec3(0.0, e, 0.0));
  float nY0 = vnoise3(p - vec3(0.0, e, 0.0)) + 0.5 * vnoise3(p * 2.1 - vec3(0.0, e, 0.0));
  float nX1 = vnoise3(p + vec3(e, 0.0, 0.0)) + 0.5 * vnoise3(p * 2.1 + vec3(e, 0.0, 0.0));
  float nX0 = vnoise3(p - vec3(e, 0.0, 0.0)) + 0.5 * vnoise3(p * 2.1 - vec3(e, 0.0, 0.0));
  return vec2(nY1 - nY0, -(nX1 - nX0)) / (2.0 * e);
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

// Procedural gnarled Sinai Acacia (shittim) bush silhouette in local wing coords
float acaciaDensity(vec2 q, float flip) {
  q.x *= flip;
  float warp = (vnoise2(q * 22.0) - 0.5) * 0.012;
  vec2 qw = q + vec2(warp, warp * 0.7);

  // Gnarled desert trunk & forked thorny branches
  float d = sdSegment(qw, vec2(0.0, -0.34), vec2(-0.02, -0.11)) - 0.016;
  d = min(d, sdSegment(qw, vec2(-0.02, -0.13), vec2(-0.15, 0.05)) - 0.011);
  d = min(d, sdSegment(qw, vec2(-0.01, -0.11), vec2(0.13, 0.04)) - 0.011);
  d = min(d, sdSegment(qw, vec2(-0.02, -0.09), vec2(0.01, 0.11)) - 0.009);
  d = min(d, sdSegment(qw, vec2(-0.15, 0.05), vec2(-0.24, 0.16)) - 0.007);
  d = min(d, sdSegment(qw, vec2(-0.14, 0.04), vec2(-0.08, 0.18)) - 0.006);
  d = min(d, sdSegment(qw, vec2(0.13, 0.04), vec2(0.22, 0.15)) - 0.007);
  d = min(d, sdSegment(qw, vec2(0.12, 0.04), vec2(0.07, 0.17)) - 0.006);
  d = min(d, sdSegment(qw, vec2(0.01, 0.11), vec2(-0.03, 0.22)) - 0.005);

  float branchMask = 1.0 - smoothstep(-0.003, 0.004, d);

  // Flat-topped thorny acacia foliage pads (lacy twigs, never consumed)
  float fNoise = fbm2(q * 28.0 + vec2(3.1, 1.7));
  float pad1 = length((q - vec2(-0.15, 0.15)) * vec2(0.85, 1.95));
  float pad2 = length((q - vec2(0.13, 0.14)) * vec2(0.90, 2.05));
  float pad3 = length((q - vec2(-0.01, 0.21)) * vec2(0.78, 2.15));
  float canopyField = min(pad1, min(pad2, pad3));
  float lacy = smoothstep(0.22, 0.08, canopyField - (fNoise - 0.46) * 0.18);
  float thornHoles = smoothstep(0.36, 0.62, vnoise2(q * 68.0));

  // Rocky Horeb desert mound at base
  float qxScaled = q.x * 2.1;
  float mound = 1.0 - smoothstep(0.0, 0.02, q.y + 0.31 + (qxScaled * qxScaled) * 0.28 - fNoise * 0.04);

  return clamp(max(branchMask, lacy * thornHoles * 0.88) + mound, 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  float ang = TAU * uLoopT;

  // Palette (High-Key Daylight Sinai Desert)
  vec3 sandBleached = vec3(0.9098, 0.8706, 0.7843); // #E8DEC8
  vec3 safeSand     = vec3(0.9373, 0.9020, 0.8235); // #EFE6D2
  vec3 rawSienna    = vec3(0.7216, 0.4196, 0.2078); // #B86B35
  vec3 horizonSlate = vec3(0.2314, 0.3020, 0.3882); // #3B4D63
  vec3 charcoalInk  = vec3(0.1137, 0.0980, 0.0863); // #1D1916
  vec3 emberCinnabar= vec3(0.8510, 0.2549, 0.1176); // #D9411E
  vec3 emberCore    = vec3(0.9800, 0.7100, 0.3200);

  // Strict zero-distortion SafeBox mask: 0.0 inside SafeBox x in [437, 1463], 1.0 in outer wings
  float absX = abs(uv.x - 0.5);
  float wingMask = smoothstep(0.274, 0.325, absX);

  // Schlieren refractive heat-wave settles 0 -> 1.6s into gentle periodic desert convection
  float settleP = clamp(uTime / 1.60, 0.0, 1.0);
  float invSettle = 1.0 - settleP;
  float shimmerAmp = mix(0.015, 0.0045, 1.0 - invSettle * invSettle) * wingMask;
  float schlierenA = sin(uv.y * 46.0 - ang * 3.0 + fbm2(uv * vec2(8.0, 14.0)) * 5.0);
  float schlierenB = cos(uv.y * 78.0 - ang * 5.0 + uv.x * 19.0);
  vec2 rUv = uv + vec2(schlierenA * 0.65 + schlierenB * 0.35, schlierenA * 0.28) * shimmerAmp;

  vec2 pRef = (rUv - 0.5) * vec2(aspect, 1.0);
  vec2 pClean = (uv - 0.5) * vec2(aspect, 1.0);

  // High-key bleached alkali desert sky & distant Sinai ridge (#3B4D63)
  float ridgeProfile = 0.66 + 0.07 * fbm2(vec2(pRef.x * 1.9 + 2.4, 0.5))
                     + 0.04 * sin(pRef.x * 3.4 + 1.1) * wingMask;
  float distHaze = smoothstep(0.52, 0.94, rUv.y);
  vec3 col = mix(sandBleached, mix(sandBleached, horizonSlate, 0.22), distHaze);

  // Distant Sinai mountain massif + optical inferior-mirage reflection shimmer along desert floor
  float mountainMask = smoothstep(ridgeProfile + 0.012, ridgeProfile - 0.018, rUv.y)
                     * smoothstep(0.54, 0.60, rUv.y);
  float mBand = (rUv.y - 0.555) * 44.0;
  float mirageInvert = exp(-(mBand * mBand)) * wingMask;
  col = mix(col, mix(horizonSlate, sandBleached, 0.38), mountainMask * (0.28 + 0.58 * wingMask));
  col = mix(col, mix(sandBleached, vec3(0.80, 0.84, 0.86), 0.55), mirageInvert * 0.45);

  // Wind-rippled alkali dunes & parched raw sienna (#B86B35) mineral strata in foreground wings
  float duneFbm = fbm2(pRef * vec2(2.1, 4.6) + vec2(0.8, 0.2));
  float windRipple = 0.5 + 0.5 * sin(pRef.y * 92.0 + pRef.x * 14.0 + duneFbm * 5.5);
  float floorZone = smoothstep(0.60, 0.14, rUv.y);
  float siennaVeins = smoothstep(0.36, 0.78, duneFbm) * (0.68 + 0.32 * windRipple);
  col = mix(col, rawSienna, floorZone * siennaVeins * (0.12 + 0.52 * wingMask));

  // Optical Schlieren caustic bright/dark air-density striations in outer wings
  float sBand = (uv.y - 0.48) * 2.4;
  float schlierenLight = (schlierenA * 0.5 + 0.5) * exp(-(sBand * sBand));
  col += vec3(0.045, 0.032, 0.015) * (schlierenLight - 0.45) * wingMask;

  // Calm center SafeBox (#EFE6D2) with zero UV distortion for crisp charcoal & RTL Hebrew reading
  float safeCalm = (1.0 - wingMask) * smoothstep(0.96, 0.78, abs(uv.y - 0.5) * 2.0);
  float subtleGrain = (hash21(floor(gl_FragCoord.xy * 0.5)) - 0.5) * 0.012;
  col = mix(col, safeSand + subtleGrain, safeCalm * 0.90);

  // Wing Acacia (burning bush) silhouettes anchored at x ~ 200px and x ~ 1700px
  vec2 qL = pRef - vec2(-1.08, -0.06);
  vec2 qR = pRef - vec2( 1.08, -0.06);
  float bushL = acaciaDensity(qL, 1.0) * wingMask;
  float bushR = acaciaDensity(qR, -1.0) * wingMask;
  float bush = clamp(bushL + bushR, 0.0, 1.0);

  // 3D Curl-Noise Unconsumed Embers (ignite 0.75s -> 3.0s; visibly kindling at f36 = 1.2s!)
  float igniteRaw = clamp((uTime - 0.75) / 2.25, 0.0, 1.0);
  float invIgnite = 1.0 - igniteRaw;
  float ignite = 1.0 - invIgnite * invIgnite;

  // Dual-phase periodic 3D curl advection so embers float in unconsumed buoyancy
  vec3 cyc = vec3(cos(ang) * 0.85, sin(ang) * 0.85, cos(ang * 2.0) * 0.45);
  vec2 cFlowL = curl3D(vec3(qL * 5.2, 1.3) + cyc);
  vec2 cFlowR = curl3D(vec3(qR * 5.2, 4.7) - cyc);

  float canopyAuraL = exp(-dot((qL - vec2(-0.02, 0.14)) * vec2(3.1, 2.4), (qL - vec2(-0.02, 0.14)) * vec2(3.1, 2.4)));
  float canopyAuraR = exp(-dot((qR - vec2( 0.02, 0.14)) * vec2(3.1, 2.4), (qR - vec2( 0.02, 0.14)) * vec2(3.1, 2.4)));
  float aura = (canopyAuraL + canopyAuraR) * wingMask * ignite;

  // Warm radiant heat-bloom around acacia branches on daylight sand
  col = mix(col, mix(rawSienna, emberCinnabar, 0.62), aura * 0.42);

  // Composite intact unconsumed #1D1916 charcoal acacia branches, warming bark rim near embers
  vec3 barkCol = mix(charcoalInk, mix(charcoalInk, emberCinnabar, 0.52), aura * 0.65);
  col = mix(col, barkCol, bush * 0.94);

  // Discrete glowing curl-advected ember sparks rising through & above wing canopies
  vec2 eUvL = (qL - vec2(0.0, 0.12)) * 22.0 + cFlowL * 2.4 + vec2(0.0, -sin(ang) * 1.4);
  vec2 eUvR = (qR - vec2(0.0, 0.12)) * 22.0 + cFlowR * 2.4 + vec2(0.0, -cos(ang) * 1.4);

  vec2 idL = floor(eUvL);
  vec2 fL = fract(eUvL) - 0.5;
  vec2 jitL = (vec2(hash21(idL), hash21(idL + 19.3)) - 0.5) * 0.56;
  float sparkL = smoothstep(0.22, 0.03, length(fL - jitL))
               * step(0.42, hash21(idL + 7.1))
               * exp(-dot((qL - vec2(-0.02, 0.18)) * vec2(3.4, 2.1), (qL - vec2(-0.02, 0.18)) * vec2(3.4, 2.1)));

  vec2 idR = floor(eUvR);
  vec2 fR = fract(eUvR) - 0.5;
  vec2 jitR = (vec2(hash21(idR + 3.7), hash21(idR + 23.9)) - 0.5) * 0.56;
  float sparkR = smoothstep(0.22, 0.03, length(fR - jitR))
               * step(0.42, hash21(idR + 11.4))
               * exp(-dot((qR - vec2(0.02, 0.18)) * vec2(3.4, 2.1), (qR - vec2(0.02, 0.18)) * vec2(3.4, 2.1)));

  float embers = clamp(sparkL + sparkR, 0.0, 1.0) * wingMask * ignite;
  vec3 emberCol = mix(emberCinnabar, emberCore, clamp(embers * 1.25, 0.0, 1.0));
  col = mix(col, emberCol, embers * 0.95);

  // Subtle sun-parched border vignette
  float vig = 1.0 - smoothstep(0.65, 1.52, length(pClean * vec2(0.52, 0.94)));
  col *= 0.92 + 0.08 * vig;

  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}`;

export const Opt02HorebMirageEmber: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const breath = 1 + 0.004 * Math.sin(TAU * t);

  // Refractive rack-focus pull (14px -> 0px across 0 - 1.6s = 48 frames; ~1.8px at f36, 0px at f180)
  const focusProgress = clamp01(frame / 48);
  const blurRadius = 14 * Math.pow(1 - focusProgress, 1.45);
  const ruleP = easeOutCubic((frame - 18) / 30);

  return (
    <AbsoluteFill style={{ background: "#E8DEC8", overflow: "hidden" }}>
      <ShaderStage fragmentShader={HOREB_MIRAGE_EMBER_SHADER} />

      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "36px 56px",
          transform: `scale(${breath})`,
        }}
      >
        {/* Switzer High-Key Desert Kicker (>= 22px) */}
        <KerningSettle delay={2} duration={24} fromEm={0.28} toEm={0.20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SWITZER,
              fontVariationSettings: '"wght" 600',
              fontWeight: 600,
              fontSize: 22,
              lineHeight: 1.1,
              color: "#3B4D63",
              textTransform: "uppercase",
              marginBottom: 18,
            }}
          >
            EXODUS 3:2–5 · MOUNT HOREB
          </div>
        </KerningSettle>

        {/* RTL Hebrew Nikud Display + Switzer Transliteration */}
        <BaselineGlide delay={8} duration={26}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginBottom: 18,
            }}
          >
            <bdi
              dir="rtl"
              lang="he"
              style={{
                display: "inline-block",
                fontFamily: FOUNDRY_FONTS.HEBREW,
                fontSize: 58,
                fontWeight: 700,
                lineHeight: 1.16,
                color: "#B53518",
                unicodeBidi: "isolate",
                fontFeatureSettings: '"kern" 1, "ccmp" 1, "mark" 1, "mkmk" 1',
                textRendering: "optimizeLegibility",
                fontSynthesis: "none",
              }}
            >
              אַדְמַת־קֹדֶשׁ
            </bdi>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.SWITZER,
                fontVariationSettings: '"wght" 500',
                fontWeight: 500,
                fontSize: 23,
                lineHeight: 1.2,
                letterSpacing: "0.08em",
                color: "#3B4D63",
                marginTop: 4,
              }}
            >
              <em style={{ fontStyle: "italic" }}>admat-qōdesh</em> · “holy
              ground”
            </div>
          </div>
        </BaselineGlide>

        {/* GpuLayer LensBlur Rack-Focus Headline in Zodiak wght 540 (#1D1916 Charcoal) */}
        <GpuLayer
          width={914}
          height={92}
          effects={[
            GPU_FX.lensBlur({
              radius: Number(blurRadius.toFixed(2)),
              samples: 64,
              disabled: blurRadius <= 0.08,
            }),
          ]}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <BaselineGlide delay={12} duration={26}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.ZODIAK,
                fontVariationSettings: '"wght" 540',
                fontWeight: 540,
                fontSize: 64,
                lineHeight: 1.12,
                color: "#1D1916",
                letterSpacing: "-0.01em",
              }}
            >
              Burning, yet not consumed.
            </div>
          </BaselineGlide>
        </GpuLayer>

        {/* Raw Sienna Horizon Hairline */}
        <svg
          width={180}
          height={12}
          style={{ marginBottom: 16, overflow: "visible" }}
        >
          <DrawPath
            d="M 10 6 L 170 6"
            progress={ruleP}
            stroke="#B86B35"
            strokeWidth={1.8}
            opacity={0.78}
          />
        </svg>

        {/* Verbatim ESV Scripture Text in Switzer (>= 30px) */}
        <MaskedLine delay={22} duration={28} distance={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SWITZER,
              fontVariationSettings: '"wght" 440',
              fontWeight: 440,
              fontSize: 30,
              lineHeight: 1.40,
              color: "#1D1916",
              maxWidth: 850,
            }}
          >
            “Take your sandals off your feet, for the place on which you are
            standing is holy ground.”
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #03 · OPT-03-Empty-Tomb-Eclipse-Dawn — SDF Rolling-Stone Eclipse to Dawn
// Luke 24:1–6 · 64-step sphere-traced SDF view from inside hewn basalt tomb
// #0E0D12 looking out circular entrance as displaced stone rolls laterally into
// left wing x ~ 220–240 (0–2.4s), breaking eclipse into 24-tap volumetric
// crepuscular #F2B880 / #FFFDF9 dawn shafts across #2B1F38 violet while keeping
// center SafeBox luma <= 0.28 behind CLASH wght 600 + GAMBETTA true italic.
// ═══════════════════════════════════════════════════════════════════════════════

const EMPTY_TOMB_ECLIPSE_SHADER = `#version 300 es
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

float hash31(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), u.x),
      mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), u.x),
      u.y
    ),
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), u.x),
      mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), u.x),
      u.y
    ),
    u.z
  );
}

float rockFbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise3(p);
    p = p * 2.07 + vec3(1.7, 3.1, 2.3);
    a *= 0.5;
  }
  return v;
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

// Portal & rolling millstone parameters in world space (camera at z = -2.15 looking +z)
// Portal projects to x ~ 345px in left wing; stone rolls from eclipse (-1.32) to x ~ 235px (-1.57)
const vec2 PORTAL_C = vec2(-1.15, 0.02);
const float PORTAL_R = 0.34;
const float STONE_R = 0.415;

// SDF of hewn basalt tomb interior + circular entrance aperture + rolling stone disk
vec2 mapTomb(vec3 pos, float stoneX, float stoneAngle, float stoneVibY) {
  // 1. Tomb front entrance wall slab (z in [-0.22, 0.22]) pierced by rock-cut circular portal
  float slabZ = abs(pos.z) - 0.22;
  vec2 dPortalVec = pos.xy - PORTAL_C;
  float angP = atan(dPortalVec.y, dPortalVec.x + 0.0001);
  float chiselRim = 0.024 * sin(angP * 7.0 + 1.2) + 0.014 * cos(angP * 13.0);
  float portalHole = length(dPortalVec) - (PORTAL_R + chiselRim);
  float entranceWall = max(slabZ, -portalHole);

  // Outer vaulted tomb cavern ceiling, floor trough & right-wing burial bench (strictly inside tomb z < 0.20!)
  float rightBench = max(max(0.88 - pos.x, pos.y + 0.24), abs(pos.z + 1.05) - 0.68);
  float interiorBounds = min(0.76 - pos.y, min(pos.y + 0.62, min(1.74 - pos.x, rightBench)));
  float interiorShell = max(interiorBounds, pos.z - 0.20);
  float tombStruct = min(entranceWall, interiorShell);

  // Add hand-hewn basalt rock displacement when close to surface
  if (tombStruct < 0.22) {
    tombStruct -= (rockFbm(pos * 3.6) - 0.5) * 0.065;
  }

  // 2. Heavy displaced-cylinder rolling stone SDF (z centered at 0.30 just outside portal trough)
  vec3 sp = pos - vec3(stoneX, PORTAL_C.y + stoneVibY, 0.31);
  sp.xy = rot2(stoneAngle) * sp.xy;
  float cylR = length(sp.xy) - STONE_R;
  float cylZ = abs(sp.z) - 0.13;
  vec2 dCyl = vec2(cylR, cylZ);
  float stoneDist = min(max(dCyl.x, dCyl.y), 0.0) + length(max(dCyl, 0.0)) - 0.025;

  if (stoneDist < 0.18) {
    float rAng = atan(sp.y, sp.x + 0.0001);
    float radialChisel = 0.010 * sin(rAng * 19.0) + (rockFbm(sp * 6.5) - 0.5) * 0.042;
    stoneDist -= radialChisel;
  }

  if (stoneDist < tombStruct) {
    return vec2(stoneDist, 2.0); // material 2 = rolling millstone
  }
  return vec2(tombStruct, 1.0);   // material 1 = hewn tomb basalt
}

vec3 calcNormal(vec3 p, float stoneX, float stoneAngle, float stoneVibY) {
  vec2 e = vec2(0.003, -0.003);
  return normalize(
    e.xyy * mapTomb(p + e.xyy, stoneX, stoneAngle, stoneVibY).x +
    e.yyx * mapTomb(p + e.yyx, stoneX, stoneAngle, stoneVibY).x +
    e.yxy * mapTomb(p + e.yxy, stoneX, stoneAngle, stoneVibY).x +
    e.xxx * mapTomb(p + e.xxx, stoneX, stoneAngle, stoneVibY).x
  );
}

// Closed-form portal & rolling-stone aperture visibility for fast 24-tap volumetric shadow shafts
float samplePortalLight(vec3 samplePos, vec3 sunWorld, float stoneX, float stoneVibY) {
  vec3 dir = sunWorld - samplePos;
  if (dir.z <= 0.01) return 0.0;
  // Project onto portal plane z = 0.0
  float tP = (0.0 - samplePos.z) / dir.z;
  if (tP < 0.0) return 0.0;
  vec2 hitPortal = samplePos.xy + dir.xy * tP;
  vec2 dp = hitPortal - PORTAL_C;
  float angP = atan(dp.y, dp.x + 0.0001);
  float portalRim = PORTAL_R + 0.024 * sin(angP * 7.0 + 1.2) + 0.014 * cos(angP * 13.0);
  float inPortal = 1.0 - smoothstep(portalRim - 0.035, portalRim + 0.015, length(dp));
  if (inPortal <= 0.001) return 0.0;

  // Project onto rolling stone disk plane z = 0.31
  float tS = (0.31 - samplePos.z) / dir.z;
  vec2 hitStone = samplePos.xy + dir.xy * tS;
  float distStone = length(hitStone - vec2(stoneX, PORTAL_C.y + stoneVibY));
  float pastStone = smoothstep(STONE_R - 0.015, STONE_R + 0.045, distStone);
  return inPortal * pastStone;
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float ang = TAU * uLoopT;

  // Palette (Luke 24 Resurrection Dawn)
  vec3 hewnBasalt    = vec3(0.0549, 0.0510, 0.0706); // #0E0D12
  vec3 tyrianViolet  = vec3(0.1686, 0.1216, 0.2196); // #2B1F38
  vec3 chalkDust     = vec3(0.8667, 0.8353, 0.7804); // #DDD5C7
  vec3 dawnApricot   = vec3(0.9490, 0.7216, 0.5020); // #F2B880
  vec3 coronaWhite   = vec3(1.0000, 0.9922, 0.9765); // #FFFDF9

  // Heavy rolling-stone displacement (0 -> 2.4s) from total eclipse (-1.32) to far-left wing (-1.57, x ~ 235px)
  // At frame 36 (1.20s): c = 0.50 -> stone has rolled ~62% open, unleashing vibrant volumetric rays!
  float rollRaw = clamp(uTime / 2.40, 0.0, 1.0);
  float invRoll = 1.0 - rollRaw;
  float rollEase = clamp(1.0 - invRoll * invRoll * (1.0 + 0.6 * rollRaw), 0.0, 1.0);

  float stoneX = mix(-1.28, -1.84, rollEase);
  // True non-slipping angular rotation as cylinder rolls left along floor track
  float stoneAngle = -(stoneX - (-1.28)) / STONE_R;
  // Damped stone-on-stone micro-vibration while rolling (settles to 0.0 by 2.4s)
  float isRolling = sin(rollRaw * 3.14159265);
  float stoneVibY = sin(uTime * 41.0) * 0.0065 * isRolling * exp(-rollRaw * 1.4);

  // Camera inside dark tomb looking outward toward portal & right-wing bench
  vec3 ro = vec3(0.0, -0.02, -2.15);
  vec3 rd = normalize(vec3(p.x * 0.88, p.y * 0.88, 1.42));

  // Dawn sun positioned just beyond right crescent of portal so rays rake diagonally left -> right
  vec3 sunWorld = vec3(-0.92 + 0.025 * sin(ang), 0.05 + 0.02 * cos(ang), 3.6);

  // 64-step sphere-traced SDF raymarching
  float tRay = 0.35;
  float hitMat = 0.0;
  for (int i = 0; i < 64; i++) {
    vec3 pos = ro + rd * tRay;
    vec2 h = mapTomb(pos, stoneX, stoneAngle, stoneVibY);
    if (h.x < 0.0018) {
      hitMat = h.y;
      break;
    }
    tRay += h.x * 0.82;
    if (tRay > 5.2) break;
  }

  // Exterior Judean dawn sky seen through open portal crescent
  float sunAngDist = length(rd.xy - vec2(-0.37, 0.03));
  float skyGrad = clamp(uv.y * 1.15, 0.0, 1.0);
  vec3 skyCol = mix(dawnApricot, tyrianViolet, smoothstep(0.12, 0.84, skyGrad));
  float sunDisc = exp(-sunAngDist * 5.8);
  float sunCore = exp(-sunAngDist * 19.0);
  skyCol = mix(skyCol, dawnApricot, clamp(sunDisc * 0.85, 0.0, 1.0));
  skyCol = mix(skyCol, coronaWhite, clamp(sunCore * 0.96, 0.0, 1.0));

  vec3 col = skyCol;

  if (hitMat > 0.5) {
    vec3 hitPos = ro + rd * tRay;
    vec3 n = calcNormal(hitPos, stoneX, stoneAngle, stoneVibY);
    vec3 toSun = normalize(sunWorld - hitPos);
    float vis = samplePortalLight(hitPos + n * 0.02, sunWorld, stoneX, stoneVibY);

    float rockTex = rockFbm(hitPos * 7.5);
    vec3 baseRock = mix(hewnBasalt, tyrianViolet * 0.55, 0.25 + 0.35 * rockTex);

    if (hitMat > 1.5) {
      // Rolling millstone: dark chiseled Judean limestone with corona eclipse rim-light!
      float rim = pow(max(1.0 - abs(dot(n, -rd)), 0.0001), 3.2);
      float backRim = smoothstep(0.18, -0.35, dot(n, toSun));
      vec3 stoneCol = baseRock * (0.62 + 0.38 * rockTex);
      stoneCol += dawnApricot * rim * (0.45 + 0.55 * backRim) * 1.15;
      stoneCol += coronaWhite * pow(max(rim, 0.0001), 2.4) * 0.55;
      col = stoneCol;
    } else {
      // Hewn basalt tomb chamber & right-wing bench bathed in raking resurrection dawn
      float nDotL = max(dot(n, toSun), 0.0);
      float bounce = 0.08 + 0.14 * max(0.0, -n.x) * rollEase;
      vec3 litTomb = baseRock * (0.48 + bounce);
      litTomb += mix(dawnApricot, chalkDust, 0.28) * nDotL * vis * 0.92;
      // Warm grazed rim around chiseled portal archway
      vec2 archDelta = hitPos.xy - PORTAL_C;
      vec2 archDir = archDelta / max(length(archDelta), 0.0001);
      float archProx = exp(-length(archDelta) * 3.1) * exp(-abs(hitPos.z) * 3.5);
      litTomb += dawnApricot * archProx * (0.22 + 0.46 * rollEase) * max(0.0, -dot(n, vec3(archDir, 0.0)));
      col = litTomb;
    }
  }

  // 24-tap Volumetric Crepuscular Dawn Shafts + Mie-scattering Judean Chalk Dust
  float maxMarch = min(tRay, 3.35);
  float minMarch = 0.42;
  float stepLen = max((maxMarch - minMarch) / 24.0, 0.001);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

  vec3 volAccum = vec3(0.0);
  vec3 dustDrift = vec3(cos(ang) * 0.16, sin(ang) * 0.12, sin(ang) * 0.08);

  for (int i = 0; i < 24; i++) {
    float tS = minMarch + (float(i) + jitter) * stepLen;
    vec3 sp = ro + rd * tS;
    float shaftVis = samplePortalLight(sp, sunWorld, stoneX, stoneVibY);
    if (shaftVis > 0.002) {
      float dust = 0.52 + 0.48 * noise3(sp * 3.4 + dustDrift);
      vec3 dirToSun = normalize(sunWorld - sp);
      float cosTheta = clamp(dot(rd, dirToSun), -1.0, 1.0);
      // Henyey-Greenstein forward Mie scattering (g = 0.62)
      float g = 0.62;
      float mie = (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * cosTheta, 0.02), 1.5);
      float distAtten = exp(-length(sunWorld - sp) * 0.34);
      vec3 rayTint = mix(dawnApricot, coronaWhite, clamp(mie * 0.14, 0.0, 0.65));
      volAccum += rayTint * shaftVis * dust * min(mie, 4.6) * distAtten * stepLen * 0.58;
    }
  }

  // Add subtle pre-dawn Tyrian violet ambient cavern haze + volumetric dawn shafts
  float violetHaze = smoothstep(0.6, 3.2, maxMarch) * 0.24;
  col = mix(col, tyrianViolet, violetHaze);
  col += volAccum;

  // Floating Judean chalk dust motes (#DDD5C7) caught in left & right wing light beams
  float wingPresence = smoothstep(0.24, 0.38, abs(uv.x - 0.5));
  vec2 moteGrid = p * 18.0 + vec2(cos(ang) * 0.45, -sin(ang) * 0.55);
  vec2 mId = floor(moteGrid);
  vec2 mF = fract(moteGrid) - 0.5;
  vec2 mOff = (vec2(hash21(mId), hash21(mId + 13.7)) - 0.5) * 0.58;
  float mote = smoothstep(0.11, 0.02, length(mF - mOff)) * step(0.76, hash21(mId + 5.3));
  col += chalkDust * mote * wingPresence * (0.12 + 0.32 * rollEase);

  // Restrain center SafeBox luma strictly <= uLumaCap (0.28) behind resurrection proclamation
  col = applyCenterLumaCap(col, uv, uLumaCap);

  float dither = (jitter - 0.5) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}`;

export const Opt03EmptyTombEclipseDawn: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const breath = 1 + 0.005 * Math.sin(TAU * t);
  const arcP = easeOutExpo((frame - 22) / 36);

  return (
    <AbsoluteFill style={{ background: "#0E0D12", overflow: "hidden" }}>
      <ShaderStage fragmentShader={EMPTY_TOMB_ECLIPSE_SHADER} lumaCap={0.28} />

      {/* Subtle ambient sanctuary vignette cushion inside SafeBox */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 46% 66% at 52% 50%, rgba(14, 13, 18, 0.58) 0%, rgba(14, 13, 18, 0.18) 68%, transparent 100%)",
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
        {/* Resurrection Dawn Kicker (>= 22px) */}
        <KerningSettle delay={3} duration={26} fromEm={0.28} toEm={0.20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 22,
              fontWeight: 500,
              lineHeight: 1.1,
              color: "#F2B880",
              textTransform: "uppercase",
              marginBottom: 20,
            }}
          >
            LUKE 24:1–6 · RESURRECTION DAWN
          </div>
        </KerningSettle>

        {/* Gambetta True Italic Angelic Question (>= 30px) */}
        <MaskedLine delay={8} duration={26} distance={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GAMBETTA,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 460',
              fontWeight: 460,
              fontSize: 36,
              lineHeight: 1.32,
              color: "#DDD5C7",
              marginBottom: 24,
              textShadow: "0 4px 20px rgba(14, 13, 18, 0.80)",
            }}
          >
            “Why do you seek the living among the dead?”
          </div>
        </MaskedLine>

        {/* Monumental Clash Display wght 600 (+0.04em) Synchronized with Dawn Wave */}
        <div
          style={{
            maxWidth: 880,
            marginBottom: 24,
            textShadow: "0 10px 32px rgba(14, 13, 18, 0.85)",
          }}
        >
          <LuminanceWave
            text="HE IS NOT HERE — HE HAS RISEN"
            delay={12}
            framesPerWord={4}
            baseOpacity={0.32}
            baseColor="#DDD5C7"
            highlightColor="#FFFDF9"
            accentWord="RISEN"
            accentColor="#F2B880"
            style={{
              fontFamily: FOUNDRY_FONTS.CLASH,
              fontVariationSettings: '"wght" 600',
              fontWeight: 600,
              fontSize: 66,
              lineHeight: 1.10,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              textAlign: "center",
            }}
          />
        </div>

        {/* First-Light Eclipse Crescent Hairline */}
        <svg
          width={200}
          height={16}
          style={{ marginBottom: 16, overflow: "visible" }}
        >
          <DrawPath
            d="M 16 11 Q 100 2, 184 11"
            progress={arcP}
            stroke="#F2B880"
            strokeWidth={1.8}
            opacity={0.82}
            spark
            sparkColor="#FFFDF9"
          />
        </svg>

        {/* Gambetta Upright Reference Footer (>= 22px) */}
        <MaskedLine delay={32} duration={26} distance={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GAMBETTA,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 23,
              lineHeight: 1.2,
              letterSpacing: "0.14em",
              color: "#DDD5C7",
              textTransform: "uppercase",
            }}
          >
            ON THE FIRST DAY OF THE WEEK · AT EARLY DAWN
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};
