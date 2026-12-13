import React, { useMemo } from "react";
import { AbsoluteFill } from "remotion";
import { GPU_FX, GpuLayer } from "../../core/GpuEffects";
import { DrawPath, MaskedLine } from "../../core/Materials";
import { SafeBox } from "../../core/SafeBox";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../core/WebGLStage";
import {
  FPS,
  SAMPLE_FRAMES,
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  pr,
  useTimeline,
} from "../../core/constants";
import { BaselineGlide, KerningSettle } from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const k = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return k * k * (3 - 2 * k);
}

// ═════════════════════════════════════════════════════════════════════════════
// #13 · CIN-13-Rembrandt-Impasto-Chiaroscuro
// Luke 15:20–24 · Dutch Lead-White Impasto #F0E6D1 · Venetian Red-Ochre #7C291C
// Golden Ochre Glaze #C48F37 · Translucent Burnt Umber #281810 · Asphaltum #0B0806
// 2.5D Raking-Light Oil-on-Linen Impasto Study (Left Wing x < 420px) + 4px Parallax
// ═════════════════════════════════════════════════════════════════════════════

const REMBRANDT_IMPASTO_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uLoopT;
uniform vec3 uLightPos;
uniform vec2 uParallax;
uniform float uLumaCap;

const float PI = 3.14159265359;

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

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Euclidean Voronoi border distance for 17th-century varnish micro-craquelure
float craquelureDist(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  ivec2 mb = ivec2(0);
  vec2 mr = vec2(0.0);
  float res = 8.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 o = hash22(n + vec2(float(i), float(j)));
      vec2 r = vec2(float(i), float(j)) + (0.15 + 0.70 * o) - f;
      float d = dot(r, r);
      if (d < res) {
        res = d;
        mr = r;
        mb = ivec2(i, j);
      }
    }
  }

  res = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      ivec2 b = ivec2(mb.x + i, mb.y + j);
      vec2 o = hash22(n + vec2(float(b.x), float(b.y)));
      vec2 r = vec2(float(b.x), float(b.y)) + (0.15 + 0.70 * o) - f;
      vec2 diff = r - mr;
      float dLen = length(diff);
      if (dLen > 0.0001) {
        res = min(res, dot(0.5 * (mr + r), diff / dLen));
      }
    }
  }
  return res;
}

// Evaluates painted composition of The Prodigal's Embrace strictly in left outer wing (uv.x < 0.221)
// Returns vec4(height, impastoLoad, cloakWeight, handOchreWeight)
vec4 evaluatePaintingField(vec2 uv) {
  float aspect = uRes.x / uRes.y;
  // Local painting coordinates inside left wing (x: 0..0.22 -> 0..0.60, y: 0..1)
  vec2 q = vec2(uv.x * aspect, uv.y);

  // Strict left-wing boundary feather (x < 420px => uv.x < 0.221 => q.x < 0.60)
  float wingEnvelope = smoothstep(0.61, 0.43, q.x) * smoothstep(0.01, 0.08, q.x);

  // Anisotropic hog-bristle brushstroke domain warp
  vec2 brushWarp = vec2(
    fbm(q * vec2(7.5, 4.5) + vec2(1.7, 3.2)) - 0.5,
    fbm(q * vec2(5.5, 8.5) + vec2(5.1, 0.9)) - 0.5
  ) * 0.036;
  vec2 qp = q + brushWarp;

  // 1. Father's Bowed Venetian Red-Ochre Mantle / Cloak sweeping down from upper-left
  float dMantleA = sdSegment(qp, vec2(0.09, 0.90), vec2(0.24, 0.56));
  float dMantleB = sdSegment(qp, vec2(0.14, 0.76), vec2(0.18, 0.14));
  float cloakMask = max(
    smoothstep(0.20, 0.04, dMantleA),
    smoothstep(0.18, 0.03, dMantleB)
  ) * wingEnvelope;

  // Heavy draped wool folds along cloak
  float cloakFolds = 0.5 + 0.5 * sin((qp.x * 36.0 + qp.y * 14.0) + fbm(qp * 9.0) * 2.8);
  cloakMask *= 0.72 + 0.28 * cloakFolds;

  // 2. Son's Bowed Shoulder nestled in lower-left umber shadow
  float dShoulder = sdSegment(qp, vec2(0.20, 0.10), vec2(0.35, 0.46));
  float shoulderMask = smoothstep(0.16, 0.03, dShoulder) * wingEnvelope;

  // 3. Painterly Golden-Ochre & Lead-White Chiaroscuro Impasto Masses (Rembrandt broad-brush study)
  float dBrushMassA = sdSegment(qp, vec2(0.18, 0.56), vec2(0.36, 0.50));
  float dBrushMassB = sdSegment(qp, vec2(0.24, 0.52), vec2(0.39, 0.46));
  float dBrushMassC = sdSegment(qp, vec2(0.14, 0.44), vec2(0.35, 0.37));
  float dBrushMassD = sdSegment(qp, vec2(0.22, 0.40), vec2(0.37, 0.34));
  float painterlyBreakup = 0.62 + 0.38 * fbm(qp * 18.0 + 1.9);

  float upperHand = max(
    smoothstep(0.085, 0.018, dBrushMassA),
    smoothstep(0.068, 0.016, dBrushMassB)
  ) * painterlyBreakup;

  float lowerHand = max(
    smoothstep(0.082, 0.018, dBrushMassC) * 0.88,
    smoothstep(0.064, 0.015, dBrushMassD)
  ) * painterlyBreakup;

  float handsMask = clamp(max(upperHand, lowerHand), 0.0, 1.0) * wingEnvelope;

  // Directional hog-bristle & palette-knife impasto ridges
  float strokeAngle = mix(0.95, -0.32, handsMask);
  vec2 strokeDir = vec2(cos(strokeAngle), sin(strokeAngle));
  vec2 strokeOrtho = vec2(-strokeDir.y, strokeDir.x);
  float bristleFurrow = fbm(vec2(dot(qp, strokeDir) * 14.0, dot(qp, strokeOrtho) * 72.0));
  float paletteKnife = pow(fbm(qp * vec2(19.0, 24.0) + 2.4), 1.6);

  // Woven Belgian linen canvas thread micro-grid (strongest in thin umber ground, buried under thick impasto)
  float impastoLoad = clamp(handsMask * 0.95 + cloakMask * 0.48 + shoulderMask * 0.25, 0.0, 1.0);
  float linenWarp = sin(q.x * 520.0) * 0.5 + 0.5;
  float linenWeft = sin(q.y * 520.0) * 0.5 + 0.5;
  float linenRelief = (linenWarp * 0.5 + linenWeft * 0.5) * 0.08 * (1.0 - impastoLoad * 0.76);

  // Age varnish micro-craquelure cracks across painted wing study
  float crackD = craquelureDist(q * 24.0 + brushWarp * 3.5);
  float craquelure = -0.15 * (1.0 - smoothstep(0.012, 0.036, crackD)) * (0.35 + 0.65 * impastoLoad) * wingEnvelope;

  // Composite 2.5D physical heightfield
  float height =
    linenRelief +
    cloakMask * (0.24 + 0.22 * bristleFurrow) +
    shoulderMask * (0.14 + 0.12 * bristleFurrow) +
    handsMask * (0.48 + 0.36 * paletteKnife + 0.18 * bristleFurrow) +
    craquelure;

  return vec4(height, impastoLoad, cloakMask, handsMask);
}

float ggxSpec(float nDotH, float rough) {
  float a = rough * rough;
  float a2 = a * a;
  float d = nDotH * nDotH * (a2 - 1.0) + 1.0;
  return a2 / max(PI * d * d, 0.0001);
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;

  // Palette: Rembrandt 17th-century Dutch Chiaroscuro
  vec3 leadWhite    = vec3(0.9412, 0.9020, 0.8196); // #F0E6D1
  vec3 venetianRed  = vec3(0.4863, 0.1608, 0.1098); // #7C291C
  vec3 goldenOchre  = vec3(0.7686, 0.5608, 0.2157); // #C48F37
  vec3 burntUmber   = vec3(0.1569, 0.0941, 0.0627); // #281810
  vec3 asphaltum    = vec3(0.0431, 0.0314, 0.0235); // #0B0806

  // 4px 2.5D relief parallax offset modulated by coarse paint thickness
  vec4 coarseSample = evaluatePaintingField(uv);
  vec2 pUv = uv + uParallax * (0.25 + coarseSample.x * 1.35);

  float epsX = 1.35 / uRes.x;
  float epsY = 1.35 / uRes.y;
  vec4 cSample = evaluatePaintingField(pUv);
  vec4 xSample = evaluatePaintingField(pUv + vec2(epsX, 0.0));
  vec4 ySample = evaluatePaintingField(pUv + vec2(0.0, epsY));

  float hC = cSample.x;
  float impastoLoad = cSample.y;
  float cloakW = cSample.z;
  float handsW = cSample.w;

  // Tangent-space oil relief normal
  vec3 normal = normalize(vec3(
    -(xSample.x - hC) * 4.2,
    -(ySample.x - hC) * 4.2,
    1.0
  ));

  // Gallery raking point-light vector in aspect-corrected canvas space
  vec3 fragPos = vec3(pUv.x * aspect, pUv.y, hC * 0.04);
  vec3 lightVec = uLightPos - fragPos;
  float lightDist = length(lightVec);
  vec3 lDir = lightVec / max(lightDist, 0.001);
  vec3 vDir = vec3(0.0, 0.0, 1.0);
  vec3 hDir = normalize(lDir + vDir);

  float nDotL = max(dot(normal, lDir), 0.0);
  float nDotH = max(dot(normal, hDir), 0.0);

  // Distance attenuation confining warm gallery raking beam to left-wing study
  float atten = 1.0 / (1.0 + 2.4 * lightDist * lightDist);
  float leftGallerySpot = smoothstep(0.95, 0.18, fragPos.x);

  // Pigment stratification: Asphaltum & Burnt Umber ground -> Venetian Red Cloak -> Golden Ochre & Lead-White Impasto
  float umberScumble = fbm(vec2(pUv.x * aspect, pUv.y) * 3.8);
  vec3 pigment = mix(asphaltum, burntUmber, umberScumble * 0.65 * smoothstep(1.35, 0.1, fragPos.x));
  pigment = mix(pigment, venetianRed, clamp(cloakW * 1.12, 0.0, 1.0));
  pigment = mix(pigment, goldenOchre, clamp(handsW * 0.92, 0.0, 1.0));

  // Thick lead-white highlights crowned on the highest impasto ridges of the embracing hands
  float crestWhite = smoothstep(0.56, 0.88, hC) * handsW;
  pigment = mix(pigment, leadWhite, crestWhite * 0.72);

  // Warm linseed-oil subsurface glaze wrap + glossy impasto GGX specular vs matte umber shadow
  float wrapDiff = clamp((dot(normal, lDir) + 0.22) / 1.22, 0.0, 1.0);
  float roughness = mix(0.68, 0.21, impastoLoad);
  float spec = ggxSpec(nDotH, roughness) * (0.04 + 0.14 * impastoLoad);

  vec3 warmGalleryLight = mix(goldenOchre, leadWhite, 0.76);
  vec3 litCol =
    pigment * (0.14 + 1.58 * wrapDiff * atten * leftGallerySpot) +
    venetianRed * (0.12 * cloakW * atten * leftGallerySpot) +
    warmGalleryLight * (spec * nDotL * atten * leftGallerySpot * 1.45);

  // 75%+ of center & right canvas settles into hushed museum Asphaltum / Burnt Umber stillness
  float stillnessMask = smoothstep(0.46, 0.78, fragPos.x);
  vec3 museumVoid = mix(asphaltum, burntUmber * 0.52, umberScumble * 0.35);
  vec3 col = mix(litCol, museumVoid, stillnessMask);

  col = applyCenterLumaCap(col, uv, uLumaCap);

  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}
`;

export const Cin13RembrandtImpastoChiaroscuro: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, sec, t } = useTimeline();

  // Gallery raking point-light rises along the left-wing oil-on-linen surface over 0–3.0s
  const lightRise = easeInOutCubic(clamp01(sec / 3.0));
  const holdFade = smoothstepJS(2.2, 3.2, sec);
  const ang = TAU * t;

  const lightX = 0.1 + 0.11 * lightRise + 0.025 * Math.cos(ang) * holdFade;
  const lightY = 0.18 + 0.52 * lightRise + 0.035 * Math.sin(ang) * holdFade;
  const lightZ = 0.22 + 0.02 * Math.sin(ang) * holdFade;

  // 4px 2.5D relief parallax breathe
  const parallaxX = (Math.sin(ang) * 4.0) / WALL_W;
  const parallaxY = (Math.cos(ang) * 2.4) / WALL_H;

  const ruleP = easeOutExpo(clamp01((frame - 12) / 34));
  const bodyP = easeOutCubic(clamp01((frame - 26) / 30));

  const uniforms = useMemo(
    () => ({
      uLightPos: [lightX, lightY, lightZ],
      uParallax: [parallaxX, parallaxY],
    }),
    [lightX, lightY, lightZ, parallaxX, parallaxY]
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0806", overflow: "hidden" }}>
      {/* Layer 1: 2.5D Raking-Light Oil-on-Linen Impasto & Craquelure Shader (SafeBox luma <= 11%) */}
      <ShaderStage
        fragmentShader={REMBRANDT_IMPASTO_SHADER}
        uniforms={uniforms}
        lumaCap={0.11}
      />

      {/* Subtle Rijksmuseum Gilt-Edge Frame Hairline Accent strictly in Left Wing (x = 28px) */}
      <div
        style={{
          position: "absolute",
          left: 28,
          top: 44,
          bottom: 44,
          width: 1,
          background:
            "linear-gradient(180deg, rgba(196, 143, 55, 0) 0%, rgba(196, 143, 55, 0.34) 48%, rgba(124, 41, 28, 0) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Layer 2: Museum Monograph GAMBETTA + Rijksmuseum SWITZER Placard inside SafeBox */}
      <SafeBox
        showGuides={showGuides}
        style={{
          alignItems: "flex-start",
          textAlign: "left",
          padding: "34px 58px",
        }}
      >
        {/* SWITZER Rijksmuseum-Style Placard Metadata (>= 22px) */}
        <KerningSettle delay={3} duration={26} fromEm={0.24} toEm={0.18}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontFamily: FOUNDRY_FONTS.SWITZER,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 22,
              lineHeight: 1.2,
              color: "#C48F37",
              textTransform: "uppercase",
              marginBottom: 20,
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                backgroundColor: "#7C291C",
                border: "1px solid #C48F37",
                display: "inline-block",
              }}
            />
            <span>OIL ON LINEN · CHIAROSCURO STUDY · LUKE 15:20</span>
          </div>
        </KerningSettle>

        {/* Fine Venetian Red-Ochre & Golden Ochre Monograph Divider */}
        <svg width={320} height={10} style={{ marginBottom: 24, overflow: "visible" }}>
          <DrawPath
            d="M 0 5 L 308 5"
            progress={ruleP}
            stroke="#C48F37"
            strokeWidth={1.4}
            opacity={0.76}
            spark
            sparkColor="#F0E6D1"
          />
        </svg>

        {/* GAMBETTA wght 400 Upright + True Italic Museum Monograph Setting */}
        <BaselineGlide delay={10} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GAMBETTA,
              fontVariationSettings: '"wght" 400',
              fontWeight: 400,
              fontSize: 52,
              lineHeight: 1.18,
              color: "#F0E6D1",
              textShadow: "0 6px 24px rgba(11, 8, 6, 0.9)",
            }}
          >
            “While he was still a long way off,
          </div>
        </BaselineGlide>

        <BaselineGlide delay={17} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GAMBETTA,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 400',
              fontWeight: 400,
              fontSize: 54,
              lineHeight: 1.18,
              color: "#F0E6D1",
              marginTop: 4,
              marginBottom: 22,
              textShadow: "0 6px 24px rgba(11, 8, 6, 0.9)",
            }}
          >
            his father saw him and{" "}
            <span style={{ color: "#E3B35E" }}>felt compassion,</span>”
          </div>
        </BaselineGlide>

        {/* Verbatim ESV Continuation of Luke 15:20 (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.GAMBETTA,
            fontVariationSettings: '"wght" 400',
            fontWeight: 400,
            fontSize: 32,
            lineHeight: 1.36,
            color: "#D6C9B2",
            maxWidth: 840,
            marginBottom: 26,
            opacity: bodyP,
            transform: `translateY(${((1 - bodyP) * 14).toFixed(2)}px)`,
          }}
        >
          and ran and embraced him and kissed him.
        </div>

        {/* Archival Gallery Colophon (>= 22px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.SWITZER,
            fontVariationSettings: '"wght" 450',
            fontWeight: 450,
            fontSize: 22,
            lineHeight: 1.2,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            color: "#9F783A",
            opacity: bodyP,
          }}
        >
          THE PRODIGAL’S EMBRACE <span style={{ color: "#7C291C" }}>·</span> LUKE 15:20–24 ESV
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// #14 · CIN-14-Kodak-16mm-Halation-Dawn
// Lamentations 3:22–23 · Silver-Halide Cream #F4EFE5 · Wildflower Sage #788770
// Mist Olive-Grey #474E44 · Emulsion Halation #E24A28 · Celluloid Base #1F1D1A
// 16mm Kodak Vision3 250D Overscan Gate + 24fps Weave + +2.2 EV Leader Pull-Down
// ═════════════════════════════════════════════════════════════════════════════

const KODAK_16MM_DAWN_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uLoopT;
uniform float uFlashPull;
uniform float uGrainPhase;
uniform float uLumaCap;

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
  mat2 m = mat2(0.84, 0.54, -0.54, 0.84);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = m * p * 2.03;
    a *= 0.5;
  }
  return v;
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  float ang = 6.2831853 * uLoopT;

  // Kodak Vision3 250D Photochemical Palette
  vec3 silverCream = vec3(0.9569, 0.9373, 0.8980); // #F4EFE5
  vec3 sageField   = vec3(0.4706, 0.5294, 0.4392); // #788770
  vec3 mistOlive   = vec3(0.2784, 0.3059, 0.2667); // #474E44
  vec3 halationRed = vec3(0.8863, 0.2902, 0.1569); // #E24A28
  vec3 celluloid   = vec3(0.1216, 0.1137, 0.1020); // #1F1D1A

  float absX = abs(uv.x - 0.5);
  float wingOpen = smoothstep(0.24, 0.38, absX);

  // Continuous high-key 16mm Kodak Vision3 250D Galilean dawn across the full gate
  float ridgeA = 0.24 + 0.14 * wingOpen + 0.06 * sin(uv.x * 4.8 + 0.6) + 0.04 * fbm(vec2(uv.x * 6.0, 1.4));
  float ridgeB = 0.14 + 0.10 * wingOpen + 0.05 * cos(uv.x * 6.2 - 1.1) + 0.03 * fbm(vec2(uv.x * 9.0, 3.2));

  // Overexposed #F4EFE5 morning sky across upper & center frame, misty sage hills along lower horizon
  float skyMask = smoothstep(ridgeA - 0.08, ridgeA + 0.16, uv.y);
  float midHillMask = smoothstep(ridgeB - 0.05, ridgeB + 0.12, uv.y) * (1.0 - skyMask * 0.88);

  // Drifting Galilean valley mist ribbons (strictly periodic in TAU * uLoopT)
  vec2 mistDrift = vec2(cos(ang) * 0.16, sin(ang) * 0.06);
  float mistLayer = fbm(vec2(uv.x * aspect * 1.8, uv.y * 3.4) + mistDrift);

  vec3 landscape = mix(mistOlive * 0.88, sageField, clamp(midHillMask + mistLayer * 0.38, 0.0, 1.0));
  landscape = mix(landscape, silverCream, clamp(skyMask * (0.86 + 0.14 * mistLayer), 0.0, 1.0));

  // Soft silver-halide center clarity veil so dark #1F1D1A A24 typography has > 11:1 contrast
  float centerMist = (1.0 - wingOpen) * smoothstep(0.08, 0.38, uv.y);
  landscape = mix(landscape, silverCream, centerMist * 0.72);

  // Warm red-orange emulsion halation glow bleeding along the outer Galilean ridge & sun corner
  float horizonEdge = exp(-pow((uv.y - ridgeA) / 0.045, 2.0)) * wingOpen;
  float sunCorner = exp(-length(vec2((uv.x - 0.88) * 1.4, uv.y - 0.76)) * 2.8) * wingOpen;
  landscape += halationRed * (horizonEdge * 0.22 + sunCorner * 0.24);

  // Delicate outer-wing Galilean wildflower stems swaying gently in dawn breeze
  float stemWave = sin(uv.x * 190.0 + sin(ang + uv.x * 8.0) * 1.4);
  float wildStems = smoothstep(0.92, 0.99, stemWave) * smoothstep(0.28, 0.03, uv.y) * wingOpen;
  landscape = mix(landscape, mistOlive * 0.75, wildStems * 0.32);

  vec3 col = landscape;

  // +2.2 EV 16mm Flash-Frame Leader Flare pulling down into photochemical density (0.0s -> 1.2s)
  if (uFlashPull > 0.001) {
    float pullBand = smoothstep(0.0, 1.15, uv.y + uFlashPull * 0.65);
    vec3 leaderBurn = mix(halationRed, silverCream, clamp(uFlashPull * 0.82 + uv.y * 0.25, 0.0, 1.0));
    col = mix(col, leaderBurn, clamp(uFlashPull * pullBand * 0.88, 0.0, 0.92));
  }

  // Midtone-weighted 24fps-quantized 16mm Kodak Vision3 250D silver-halide grain
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float midtoneWeight = 0.35 + 2.6 * luma * (1.0 - luma);
  float g1 = hash21(floor(gl_FragCoord.xy * 0.85) + vec2(uGrainPhase * 13.7, uGrainPhase * 7.3)) - 0.5;
  float g2 = hash21(floor(gl_FragCoord.xy * 0.42) + vec2(uGrainPhase * 5.1, 19.4)) - 0.5;
  float silverGrain = (g1 * 0.68 + g2 * 0.32) * 0.052 * midtoneWeight;

  // Slight warm red-layer halation tint inside grain highlights
  vec3 grainTint = silverGrain * vec3(1.06, 0.98, 0.90);
  outColor = vec4(clamp(col + grainTint, 0.0, 1.0), 1.0);
}
`;

export const Cin14Kodak16mmHalationDawn: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, sec, t } = useTimeline();

  // Quantized 24fps mechanical projector cadence (240 steps over 300-frame 10s loop -> seamless!)
  const q24 = Math.floor((frame * 24) / 30) % 240;
  const weaveX = (pr(1411 + q24 * 13) - 0.5) * 0.9; // ±0.45px gate weave
  const weaveY = (pr(1429 + q24 * 17) - 0.5) * 0.9; // ±0.45px gate weave

  // +2.2 EV flash-frame leader pull-down over 0.0s -> 1.2s (frames 0..36)
  const flashRaw = 1 - clamp01(sec / 1.2);
  const flashPull = Math.pow(flashRaw, 2.2);

  const ruleP = easeOutExpo(clamp01((frame - 16) / 34));
  const scriptureP = easeOutCubic(clamp01((frame - 22) / 30));
  const halationPulse = 0.92 + 0.08 * Math.sin(TAU * t);

  const uniforms = useMemo(
    () => ({
      uFlashPull: flashPull,
      uGrainPhase: q24,
    }),
    [flashPull, q24]
  );

  // Multi-pass <HtmlInCanvas> photochemical red-orange emulsion halation + initial leader lightLeak
  const halationEffects = useMemo(
    () => [
      GPU_FX.glow({
        color: "#E24A28",
        radius: 18,
        intensity: 0.44 * halationPulse,
        threshold: 0.52,
      }),
      GPU_FX.lightLeak({
        seed: 14,
        hueShift: 10,
        progress: clamp01(0.18 + (1 - flashRaw) * 0.72),
        disabled: sec > 1.25,
      }),
    ],
    [halationPulse, flashRaw, sec]
  );

  // Physical red-layer anti-halation emulsion fringe around high-contrast daylight letter stems
  const emulsionHalationShadow = [
    `0 0 ${(9 * halationPulse).toFixed(1)}px rgba(226, 74, 40, 0.32)`,
    `0 1px ${(18 * halationPulse).toFixed(1)}px rgba(226, 74, 40, 0.18)`,
  ].join(", ");

  return (
    <AbsoluteFill style={{ backgroundColor: "#1F1D1A", overflow: "hidden" }}>
      {/* Quantized 24fps (0.45px) Exposed 16mm Emulsion Plane */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate3d(${weaveX.toFixed(3)}px, ${weaveY.toFixed(3)}px, 0)`,
        }}
      >
        <ShaderStage
          fragmentShader={KODAK_16MM_DAWN_SHADER}
          uniforms={uniforms}
        />

        {/* Live Variable DOM Typography processed through <HtmlInCanvas> Photochemical Halation */}
        <GpuLayer width={WALL_W} height={WALL_H} effects={halationEffects}>
          <SafeBox showGuides={showGuides} style={{ padding: "28px 46px" }}>
            {/* GEIST_MONO Camera Roll Metadata Kicker (>= 22px) */}
            <MaskedLine delay={6} duration={24} distance={20}>
              <div
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontVariationSettings: '"wght" 500',
                  fontWeight: 500,
                  fontSize: 22,
                  lineHeight: 1.2,
                  letterSpacing: "0.2em",
                  paddingLeft: "0.2em",
                  textTransform: "uppercase",
                  color: "#474E44",
                  marginBottom: 18,
                }}
              >
                16MM <span style={{ color: "#E24A28" }}>·</span> KODAK 250D{" "}
                <span style={{ color: "#E24A28" }}>·</span> LAM 3:23
              </div>
            </MaskedLine>

            {/* Monumental 96px Condensed A24 Title Lockup in INSTRUMENT_SERIF */}
            <KerningSettle delay={8} duration={30} fromEm={0.045} toEm={-0.015}>
              <div
                style={{
                  fontFamily: FOUNDRY_FONTS.INSTRUMENT_SERIF,
                  fontWeight: 400,
                  fontSize: 96,
                  lineHeight: 1.02,
                  textTransform: "uppercase",
                  color: "#1F1D1A",
                  textShadow: emulsionHalationShadow,
                  marginBottom: 18,
                }}
              >
                NEW EVERY MORNING
              </div>
            </KerningSettle>

            {/* Red-Orange Emulsion Halation & Sage Registration Hairline */}
            <svg width={220} height={12} style={{ marginBottom: 18, overflow: "visible" }}>
              <DrawPath
                d="M 12 6 L 208 6"
                progress={ruleP}
                stroke="#E24A28"
                strokeWidth={1.6}
                opacity={0.84}
                spark
                sparkColor="#E24A28"
              />
            </svg>

            {/* Verbatim ESV Lamentations 3:22–23 in NEWSREADER_ITALIC (>= 30px) */}
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
                fontStyle: "italic",
                fontVariationSettings: '"wght" 420, "opsz" 36',
                fontWeight: 420,
                fontSize: 30,
                lineHeight: 1.38,
                color: "#2A2722",
                maxWidth: 880,
                marginBottom: 20,
                opacity: scriptureP,
                transform: `translateY(${((1 - scriptureP) * 12).toFixed(2)}px)`,
              }}
            >
              “The steadfast love of the Lord never ceases; his mercies never come to an end;
              they are new every morning; great is your faithfulness.”
            </div>

            {/* Secondary Photochemical Slate Tag (>= 22px) */}
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontVariationSettings: '"wght" 500',
                fontWeight: 500,
                fontSize: 22,
                lineHeight: 1.2,
                letterSpacing: "0.18em",
                paddingLeft: "0.18em",
                textTransform: "uppercase",
                color: "#474E44",
                opacity: scriptureP,
              }}
            >
              LAMENTATIONS 3:22–23 ESV <span style={{ color: "#E24A28" }}>·</span> ROLL A01
            </div>
          </SafeBox>
        </GpuLayer>
      </div>

      {/* Physical 16mm Celluloid Film-Gate Overscan Border, Single-Perf Sprockets & Edge Keycodes */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <mask id="kodak-16mm-gate-mask">
            <rect x={0} y={0} width={WALL_W} height={WALL_H} fill="#F4EFE5" />
            <rect
              x={92}
              y={22}
              width={WALL_W - 168}
              height={WALL_H - 44}
              rx={22}
              ry={22}
              fill="#000000"
            />
          </mask>
        </defs>

        {/* #1F1D1A Outer Celluloid Base Matte with Rounded 16mm Gate Aperture Corners */}
        <rect
          x={0}
          y={0}
          width={WALL_W}
          height={WALL_H}
          fill="#1F1D1A"
          mask="url(#kodak-16mm-gate-mask)"
        />

        {/* Subtle Red-Orange Emulsion Halation Rim along Physical 16mm Gate Edge */}
        <rect
          x={92}
          y={22}
          width={WALL_W - 168}
          height={WALL_H - 44}
          rx={22}
          ry={22}
          fill="none"
          stroke="#E24A28"
          strokeWidth={1.6}
          opacity={0.34 + 0.35 * flashPull}
        />

        {/* Left-Edge 16mm Single-Perf Sprocket Notches (Top, Center Frame-Line, Bottom) */}
        {[96, 350, 604].map((cy, idx) => (
          <g key={idx}>
            <rect
              x={22}
              y={cy - 22}
              width={34}
              height={44}
              rx={6}
              ry={6}
              fill="#0D0C0A"
              stroke="#E24A28"
              strokeWidth={1}
              strokeOpacity={0.38}
            />
            <rect
              x={24}
              y={cy - 20}
              width={30}
              height={40}
              rx={5}
              ry={5}
              fill="none"
              stroke="#F4EFE5"
              strokeWidth={0.6}
              strokeOpacity={0.22}
            />
          </g>
        ))}

        {/* Latent Optical Kodak Keycode & Footage Markings in Outer Celluloid Wings */}
        <g
          transform="translate(74, 560) rotate(-90)"
          style={{
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 13,
            letterSpacing: "0.22em",
          }}
          fill="#C96444"
          opacity={0.72}
        >
          <text>KODAK 250D 7207 · ► KJ 14 8829 +03</text>
        </g>

        <g
          transform={`translate(${WALL_W - 44}, 148) rotate(90)`}
          style={{
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 13,
            letterSpacing: "0.22em",
          }}
          fill="#788770"
          opacity={0.68}
        >
          <text>VISION3 · DAYLIGHT · SAFETY FILM 24A</text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// #15 · CIN-15-Panavision-Split-Diopter-Gethsemane
// Matthew 26:36–42 · Moonlight Silver-Cyan #9BB1C0 · Olive-Bark Slate #1E2529
// Crushed Viridian-Black #0C1311 · Torch Sodium-Amber #DA7A27 · Dewdrop #E2E9EE
// 1970s Panavision Split-Diopter Aligned to x = 425px Seam (0.25m Macro | Infinity)
// ═════════════════════════════════════════════════════════════════════════════

const PANAVISION_SPLIT_DIOPTER_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uLoopT;
uniform float uLumaCap;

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
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p *= 2.02;
    a *= 0.5;
  }
  return v;
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  float ang = 6.2831853 * uLoopT;

  // Palette: Nocturnal Gethsemane Panavision Anamorphic
  vec3 moonlight     = vec3(0.6078, 0.6941, 0.7529); // #9BB1C0
  vec3 barkSlate     = vec3(0.1176, 0.1451, 0.1608); // #1E2529
  vec3 viridianBlack = vec3(0.0471, 0.0745, 0.0667); // #0C1311
  vec3 torchAmber    = vec3(0.8549, 0.4784, 0.1529); // #DA7A27
  vec3 dewPewter     = vec3(0.8863, 0.9137, 0.9333); // #E2E9EE

  // Panavision optical split-diopter seam aligned right at x = 425px (uv.x = 425 / 1900 = 0.22368)
  float seamUvX = 425.0 / uRes.x;
  float distToSeam = uv.x - seamUvX;

  // Optical prism UV refraction jump across the ground-glass diopter boundary
  float prismRefract = exp(-pow(distToSeam / 0.011, 2.0)) * 0.018;
  vec2 uvRef = vec2(uv.x - prismRefract, uv.y);

  // ── Left Plane (x < 425px): 0.25m Macro Diopter Field (background thrown into creamy lunar bokeh)
  vec3 leftField = mix(viridianBlack, barkSlate * 1.18, smoothstep(0.0, 1.0, uvRef.y * 0.85 + 0.15));
  float canopyMist = fbm(vec2(uvRef.x * aspect * 2.2, uvRef.y * 2.6) + vec2(cos(ang) * 0.06, sin(ang) * 0.06));
  leftField += moonlight * (canopyMist * 0.11 * smoothstep(0.18, 0.95, uvRef.y));

  // Creamy defocused Paschal moonlight bokeh discs behind the 0.25m olive bough
  vec2 b1 = vec2((uvRef.x - 0.085) * aspect, (uvRef.y - 0.78) * 0.72);
  vec2 b2 = vec2((uvRef.x - 0.165) * aspect, (uvRef.y - 0.62) * 0.72);
  vec2 b3 = vec2((uvRef.x - 0.055) * aspect, (uvRef.y - 0.34) * 0.72);
  float lunarBokeh =
    smoothstep(0.16, 0.04, length(b1)) * 0.16 +
    smoothstep(0.13, 0.03, length(b2)) * 0.13 +
    smoothstep(0.11, 0.02, length(b3)) * 0.09;
  leftField += mix(moonlight, dewPewter, 0.35) * lunarBokeh;

  // ── Right Plane (x > 425px): Deep Infinity Focus Kidron Valley & Distant Sodium-Amber Torches (x > 1510px)
  float kidronRidge = 0.28 + 0.07 * sin(uvRef.x * 5.2 - 1.4) + 0.03 * fbm(vec2(uvRef.x * 11.0, 2.0));
  float skyGrad = smoothstep(kidronRidge - 0.02, 0.95, uvRef.y);
  vec3 rightField = mix(viridianBlack * 0.86, mix(viridianBlack, barkSlate, 0.42), skyGrad * 0.65);

  // Subtle moonlight haze high above Mount of Olives in far-right sky only
  float farRightMask = smoothstep(1490.0 / uRes.x, 1560.0 / uRes.x, uv.x);
  float nightMist = fbm(vec2(uvRef.x * aspect * 3.0 - cos(ang) * 0.08, uvRef.y * 4.2));
  rightField += moonlight * (nightMist * 0.045 * farRightMask * smoothstep(0.35, 0.95, uv.y));

  // Distant Kidron Valley #DA7A27 sodium-amber torch procession flickering strictly in far-right wing (x > 1510)
  vec3 torchAccum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float tx = (1545.0 + fi * 41.0 + sin(fi * 2.3) * 14.0) / uRes.x;
    float ty = 0.25 + 0.045 * sin(fi * 1.7 + 0.6) + fi * 0.018;
    float flicker = 0.76 + 0.24 * sin(ang * (2.0 + mod(fi, 2.0)) + fi * 1.9);

    // 2.0x Panavision anamorphic vertical-oval bokeh disc (1.8x taller than wide)
    vec2 td = vec2((uv.x - tx) * aspect * 1.35, (uv.y - ty) * 0.74);
    float r = length(td);
    float core = exp(-pow(r / 0.014, 2.0)) * 0.92;
    float anamorphicDisc = smoothstep(0.052, 0.018, r) * (0.22 + 0.24 * smoothstep(0.024, 0.046, r));
    float haze = exp(-r * 11.5) * 0.14;

    torchAccum += mix(torchAmber, dewPewter, core * 0.38) * (core + anamorphicDisc + haze) * flicker;
  }
  rightField += torchAccum * farRightMask;

  // Blend Left (0.25m) and Right (Infinity) optical planes across the x = 425px split-diopter glass seam
  float planeMix = smoothstep(-0.008, 0.008, distToSeam);
  vec3 col = mix(leftField, rightField, planeMix);

  // Authentic vertical blurred optical glass diopter prism seam at x ≈ 425px
  float seamBand = exp(-pow(distToSeam / 0.0068, 2.0));
  float seamWideBlur = exp(-pow(distToSeam / 0.016, 2.0));
  vec3 prismSmear = mix(leftField, rightField, 0.5) * 0.72 + moonlight * 0.16;
  col = mix(col, prismSmear, seamWideBlur * 0.55);
  // Delicate vertical ground-glass lunar Fresnel bevel glint at x = 425px
  col += mix(moonlight, dewPewter, 0.45) * seamBand * (0.22 + 0.12 * uv.y);

  // Enforce hushed #0C1311 Crushed Viridian-Black sanctuary stillness inside SafeBox
  col = applyCenterLumaCap(col, uv, uLumaCap);

  float grainPhase = mod(floor(uLoopT * 30.0 + 1e-4), 30.0);
  float grain = (hash21(gl_FragCoord.xy + grainPhase) - 0.5) * 0.018;
  outColor = vec4(clamp(col + grain, 0.0, 1.0), 1.0);
}
`;

export const Cin15PanavisionSplitDiopterGethsemane: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, sec, t } = useTimeline();

  // Initial 0–1.5s diopter close-focus lock settling to 0.25m razor sharpness in left wing
  const focusSettle = easeOutCubic(clamp01(sec / 1.5));
  const macroBlurPx = (1 - focusSettle) * 3.8;

  // Periodic nocturnal Gethsemane breeze & trembling moonlit dewdrop meniscus physics
  const ang = TAU * t;
  const branchSwayDeg = Math.sin(ang) * 1.15;
  const dewTremorY = Math.sin(ang * 2) * 1.45 + Math.cos(ang * 3) * 0.55;
  const dewStretchY = 1 + 0.028 * Math.sin(ang * 2);
  const dewStretchX = 1 - 0.02 * Math.sin(ang * 2);
  const torchGlintOpacity = 0.48 + 0.26 * Math.sin(ang * 3 + 0.9);

  const ruleP = easeOutExpo(clamp01((frame - 14) / 34));
  const watchReveal = easeOutCubic(clamp01((frame - 28) / 30));

  return (
    <AbsoluteFill style={{ backgroundColor: "#0C1311", overflow: "hidden" }}>
      {/* Layer 1: Dual-Focal-Plane Panavision Split-Diopter Shader (x = 425px Seam + Far-Right Torch Bokeh) */}
      <ShaderStage fragmentShader={PANAVISION_SPLIT_DIOPTER_SHADER} lumaCap={0.065} />

      {/* Layer 2: Extreme 0.25m Macro Gnarled Olive Branch, Silvery Leaves & Trembling Dewdrop (x < 425px) */}
      <svg
        width={436}
        height={WALL_H}
        viewBox="0 0 436 700"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          pointerEvents: "none",
          filter: macroBlurPx > 0.08 ? `blur(${macroBlurPx.toFixed(2)}px)` : undefined,
        }}
      >
        <defs>
          {/* Soft optical fade right at the x = 425px split-diopter prism boundary */}
          <linearGradient id="diopter-left-clip-fade" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E2E9EE" stopOpacity={1} />
            <stop offset="91%" stopColor="#E2E9EE" stopOpacity={1} />
            <stop offset="97.5%" stopColor="#E2E9EE" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#E2E9EE" stopOpacity={0} />
          </linearGradient>
          <mask id="diopter-macro-mask">
            <rect x={0} y={0} width={434} height={700} fill="url(#diopter-left-clip-fade)" />
          </mask>

          {/* Moonlight silver-cyan leaf sheen & bark lighting gradients */}
          <linearGradient id="olive-bark-grad" x1="0%" y1="0%" x2="20%" y2="100%">
            <stop offset="0%" stopColor="#9BB1C0" />
            <stop offset="24%" stopColor="#323F47" />
            <stop offset="68%" stopColor="#1E2529" />
            <stop offset="100%" stopColor="#0C1311" />
          </linearGradient>

          <linearGradient id="olive-leaf-silver" x1="0%" y1="0%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#E2E9EE" />
            <stop offset="38%" stopColor="#9BB1C0" />
            <stop offset="100%" stopColor="#394952" />
          </linearGradient>

          <linearGradient id="olive-leaf-dark" x1="0%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="#5D7482" />
            <stop offset="35%" stopColor="#1E2529" />
            <stop offset="100%" stopColor="#0E1514" />
          </linearGradient>

          <radialGradient id="dewdrop-refraction" cx="38%" cy="34%" r="65%">
            <stop offset="0%" stopColor="#E2E9EE" stopOpacity={0.95} />
            <stop offset="32%" stopColor="#9BB1C0" stopOpacity={0.62} />
            <stop offset="72%" stopColor="#1E2529" stopOpacity={0.82} />
            <stop offset="100%" stopColor="#9BB1C0" stopOpacity={0.88} />
          </radialGradient>
        </defs>

        <g mask="url(#diopter-macro-mask)">
          <g
            transform={`translate(0, 10) rotate(${branchSwayDeg.toFixed(3)}, 18, 250)`}
          >
            {/* Gnarled Ancient Gethsemane Olive Bough (0.25m Macro Focus) */}
            <path
              d="M -18 228 C 52 214, 118 242, 184 236 C 242 230, 294 252, 358 286 C 324 294, 276 276, 224 274 C 154 272, 82 278, -18 286 Z"
              fill="url(#olive-bark-grad)"
            />
            {/* Secondary Knotted Lower Twig */}
            <path
              d="M 126 264 C 178 286, 226 324, 276 354 C 264 360, 218 334, 168 302 C 142 285, 118 274, 104 268 Z"
              fill="url(#olive-bark-grad)"
            />
            {/* Crisp Paschal Moonlight Rim & Fissured Bark Ridges */}
            <path
              d="M -12 230 C 56 217, 120 243, 186 238 C 244 233, 294 253, 354 285"
              fill="none"
              stroke="#E2E9EE"
              strokeWidth={1.8}
              opacity={0.78}
            />
            <path
              d="M 16 254 C 76 244, 136 260, 206 256 M 48 268 C 108 264, 164 268, 238 266"
              fill="none"
              stroke="#0C1311"
              strokeWidth={2.2}
              opacity={0.85}
            />

            {/* Cluster of Lanceolate Mediterranean Olive Leaves (Upper Slate + Silvery Undersides) */}
            {/* Leaf 1: Upper-left dark viridian-slate blade */}
            <g transform="translate(96, 232) rotate(-34)">
              <path
                d="M 0 0 C 26 -18, 78 -16, 118 0 C 78 16, 26 18, 0 0 Z"
                fill="url(#olive-leaf-dark)"
                stroke="#9BB1C0"
                strokeWidth={0.9}
              />
              <path d="M 2 0 L 112 0" stroke="#9BB1C0" strokeWidth={1} opacity={0.65} />
            </g>

            {/* Leaf 2: Turned silvery-pewter underside catching Paschal moon */}
            <g transform="translate(174, 238) rotate(-18)">
              <path
                d="M 0 0 C 30 -17, 88 -15, 132 0 C 88 15, 30 17, 0 0 Z"
                fill="url(#olive-leaf-silver)"
                stroke="#E2E9EE"
                strokeWidth={1.1}
              />
              <path d="M 3 0 L 126 0" stroke="#1E2529" strokeWidth={1.1} opacity={0.55} />
            </g>

            {/* Leaf 3: High sweeping silver-rimmed leaf near diopter edge */}
            <g transform="translate(248, 256) rotate(-8)">
              <path
                d="M 0 0 C 32 -16, 96 -14, 144 2 C 94 16, 32 16, 0 0 Z"
                fill="url(#olive-leaf-dark)"
                stroke="#9BB1C0"
                strokeWidth={1.1}
              />
              <path d="M 4 0 L 138 2" stroke="#9BB1C0" strokeWidth={1.1} opacity={0.72} />
            </g>

            {/* Leaf 4: Mid-lower silver underside leaf */}
            <g transform="translate(152, 286) rotate(38)">
              <path
                d="M 0 0 C 28 -16, 84 -15, 126 0 C 84 15, 28 16, 0 0 Z"
                fill="url(#olive-leaf-silver)"
                stroke="#E2E9EE"
                strokeWidth={1}
              />
              <path d="M 3 0 L 120 0" stroke="#1E2529" strokeWidth={1} opacity={0.5} />
            </g>

            {/* Leaf 5: Background dark leaf */}
            <g transform="translate(74, 272) rotate(52)" opacity={0.86}>
              <path
                d="M 0 0 C 26 -15, 76 -14, 114 0 C 76 14, 26 15, 0 0 Z"
                fill="url(#olive-leaf-dark)"
                stroke="#5D7482"
                strokeWidth={0.8}
              />
            </g>

            {/* Leaf 6: Hero Descending Silver-Rimmed Olive Leaf holding the Trembling Dewdrop */}
            <g transform="translate(226, 322) rotate(54)">
              <path
                d="M 0 0 C 32 -17, 94 -15, 142 0 C 94 15, 32 17, 0 0 Z"
                fill="url(#olive-leaf-silver)"
                stroke="#E2E9EE"
                strokeWidth={1.25}
              />
              <path d="M 3 0 L 138 0" stroke="#1E2529" strokeWidth={1.1} opacity={0.58} />
            </g>

            {/* Extreme 0.25m Macro Trembling Moonlit Dewdrop suspended from Hero Leaf Tip (x ≈ 309, y ≈ 438) */}
            <g
              transform={`translate(309, ${(438 + dewTremorY).toFixed(2)}) scale(${dewStretchX.toFixed(
                4
              )}, ${dewStretchY.toFixed(4)})`}
            >
              {/* Soft Lunar Caustic Glow beneath Dewdrop */}
              <ellipse cx={0} cy={14} rx={15} ry={18} fill="#9BB1C0" opacity={0.18} />
              {/* Teardrop Surface-Tension Meniscus */}
              <path
                d="M 0 -10 C 4 -2, 11 6, 11 14 C 11 21, 6 26, 0 26 C -6 26, -11 21, -11 14 C -11 6, -4 -2, 0 -10 Z"
                fill="url(#dewdrop-refraction)"
                stroke="#E2E9EE"
                strokeWidth={1.15}
              />
              {/* Internal Refracted Lunar Crescent */}
              <path
                d="M -6 17 C -4 22, 4 23, 7 17"
                fill="none"
                stroke="#E2E9EE"
                strokeWidth={1.6}
                strokeLinecap="round"
                opacity={0.88}
              />
              {/* Pinpoint Paschal Full-Moon Specular Glint */}
              <ellipse cx={-3.8} cy={9.5} rx={2.6} ry={3.6} fill="#E2E9EE" />
              {/* Microscopic Refracted Kidron Torch Amber Pinpoint on Right Rim */}
              <circle cx={6.2} cy={15.2} r={1.5} fill="#DA7A27" opacity={torchGlintOpacity} />
            </g>
          </g>
        </g>

        {/* Subtle Vertical Panavision Split-Diopter Glass Prism Edge Line at x = 425px */}
        <line
          x1={425}
          y1={0}
          x2={425}
          y2={700}
          stroke="#9BB1C0"
          strokeWidth={1.4}
          opacity={0.22}
        />
      </svg>

      {/* Layer 3: BOSKA True Italic + ROBOTO_FLEX Condensed + Polytonic GREEK inside SafeBox */}
      <SafeBox showGuides={showGuides} style={{ padding: "26px 48px" }}>
        {/* Polytonic GREEK Word Study: Γεθσημανί ("oil press") + ROBOTO_FLEX Condensed Subtitle */}
        <BaselineGlide delay={4} duration={24}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <div
              lang="el"
              style={{
                fontFamily: FOUNDRY_FONTS.GREEK,
                fontWeight: 700,
                fontSize: 40,
                lineHeight: 1.15,
                letterSpacing: "0.03em",
                color: "#E2E9EE",
                textShadow: "0 4px 20px rgba(12, 19, 17, 0.92)",
              }}
            >
              Γεθσημανί
            </div>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
                fontOpticalSizing: "none",
                fontVariationSettings: '"wght" 500, "wdth" 82',
                fontWeight: 500,
                fontSize: 22,
                lineHeight: 1.2,
                letterSpacing: "0.18em",
                paddingLeft: "0.18em",
                textTransform: "uppercase",
                color: "#9BB1C0",
                marginTop: 6,
              }}
            >
              GETHSĒMANI — “THE OIL PRESS” <span style={{ color: "#DA7A27" }}>·</span> MATTHEW
              26:42
            </div>
          </div>
        </BaselineGlide>

        {/* Moonlight Silver-Cyan & Torch-Amber Split Hairline */}
        <svg width={240} height={14} style={{ marginBottom: 20, overflow: "visible" }}>
          <DrawPath
            d="M 16 7 L 224 7"
            progress={ruleP}
            stroke="#9BB1C0"
            strokeWidth={1.3}
            opacity={0.72}
            spark
            sparkColor="#E2E9EE"
          />
          <circle
            cx={120}
            cy={7}
            r={2.8}
            fill="#DA7A27"
            opacity={clamp01(ruleP * 1.4)}
          />
        </svg>

        {/* BOSKA True Italic (wght 400) Nocturnal Agony Prayer */}
        <BaselineGlide delay={12} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 400',
              fontWeight: 400,
              fontSize: 54,
              lineHeight: 1.18,
              color: "#E2E9EE",
              textShadow: "0 8px 28px rgba(8, 13, 12, 0.92)",
            }}
          >
            “My Father, if this cannot pass
          </div>
        </BaselineGlide>

        <BaselineGlide delay={19} duration={30}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 400',
              fontWeight: 400,
              fontSize: 54,
              lineHeight: 1.18,
              color: "#E2E9EE",
              marginTop: 4,
              marginBottom: 22,
              textShadow: "0 8px 28px rgba(8, 13, 12, 0.92)",
            }}
          >
            unless I drink it,{" "}
            <span style={{ color: "#9BB1C0" }}>your will be done.</span>”
          </div>
        </BaselineGlide>

        {/* Supporting Verbatim ESV Companion Watch Verse (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.BOSKA,
            fontVariationSettings: '"wght" 400',
            fontWeight: 400,
            fontSize: 30,
            lineHeight: 1.36,
            color: "#C2D1DC",
            maxWidth: 830,
            marginBottom: 20,
            opacity: watchReveal,
            transform: `translateY(${((1 - watchReveal) * 14).toFixed(2)}px)`,
          }}
        >
          “Watch and pray that you may not enter into temptation.”
        </div>

        {/* Condensed ROBOTO_FLEX Cinema Subtitle Slate (>= 22px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.ROBOTO_FLEX,
            fontOpticalSizing: "none",
            fontVariationSettings: '"wght" 450, "wdth" 80',
            fontWeight: 450,
            fontSize: 22,
            lineHeight: 1.2,
            letterSpacing: "0.18em",
            paddingLeft: "0.18em",
            textTransform: "uppercase",
            color: "#9BB1C0",
            opacity: watchReveal,
          }}
        >
          KIDRON NIGHT WATCH <span style={{ color: "#DA7A27" }}>·</span> MATTHEW 26:36–42 ESV
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 03 (Designs #13–#15) Anthology Registry Specs ────────────

export const CINEMA_A_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "CIN-13-Rembrandt-Impasto-Chiaroscuro",
    world: "W03",
    number: 13,
    title: "2.5D Raking-Light Oil Impasto Study (The Prodigal's Embrace)",
    component: Cin13RembrandtImpastoChiaroscuro,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "CIN-14-Kodak-16mm-Halation-Dawn",
    world: "W03",
    number: 14,
    title: "16mm Kodak Vision3 250D Title Card with Red-Layer Emulsion Halation",
    component: Cin14Kodak16mmHalationDawn,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "CIN-15-Panavision-Split-Diopter-Gethsemane",
    world: "W03",
    number: 15,
    title: "1970s Panavision Split-Diopter Night Watch",
    component: Cin15PanavisionSplitDiopterGethsemane,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
