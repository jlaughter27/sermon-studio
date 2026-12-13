import React from "react";
import { AbsoluteFill } from "remotion";
import { SafeBox } from "../../../core/SafeBox";
import { GoldFoilText } from "../../../core/Materials";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../../core/WebGLStage";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

const TORN_VEIL_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uTime;
uniform float uLumaCap;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
  return v;
}
${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = 6.2831853 * uLoopT;

  // Veil parts smoothly from top to bottom during 0.5s..2.6s, then breathes gently
  float open = smoothstep(0.4, 2.5, uTime);
  float easeOpen = 1.0 - pow(1.0 - open, 3.0);
  float tearProgress = smoothstep(1.0 - easeOpen * 1.18, 1.0 - easeOpen * 1.18 + 0.35, uv.y);
  float gapHalf = (0.005 + 0.24 * easeOpen * tearProgress) + 0.008 * sin(ang);

  float jagged = (fbm(vec2(uv.y * 14.0, 2.3)) - 0.5) * 0.045;
  float distFromSeam = abs(uv.x - 0.5 + jagged);

  // Heavy woven temple damask fabric (orthogonal warp/weft)
  float weave = 0.5 + 0.5 * sin(uv.x * 420.0) * sin(uv.y * 160.0);
  float drape = 0.72 + 0.28 * sin(uv.x * 24.0 + sin(ang) * 0.5 + fbm(uv * 3.0) * 2.0);
  vec3 clothBase = mix(vec3(0.14, 0.035, 0.045), vec3(0.26, 0.075, 0.068), drape) * (0.86 + 0.14 * weave);

  // Volumetric golden sanctuary light pouring through the torn rift
  float rayTheta = atan(p.y, p.x);
  float rays = pow(0.5 + 0.5 * sin(rayTheta * 18.0 + sin(ang) * 0.4), 3.0);
  float riftGlow = exp(-max(0.0, distFromSeam - gapHalf) * 14.0);
  vec3 sanctuaryGold = mix(vec3(0.76, 0.46, 0.16), vec3(1.0, 0.90, 0.66), exp(-distFromSeam * 5.0));
  vec3 lightBehind = sanctuaryGold * (0.58 + 0.42 * rays) * (0.45 + 0.55 * easeOpen);

  // Frayed linen edge mask
  float clothMask = smoothstep(gapHalf - 0.006, gapHalf + 0.012, distFromSeam);
  vec3 col = mix(lightBehind, clothBase + sanctuaryGold * riftGlow * 0.52, clothMask);

  // Dark vignette & readable center cushion
  float vig = 1.0 - smoothstep(0.45, 1.45, length(p * vec2(0.55, 0.9)));
  col *= (0.52 + 0.48 * vig);
  col = applyCenterLumaCap(col, uv, uLumaCap);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export const TornVeilLightMotif: React.FC<{
  kicker?: string;
  headline?: string;
  subtitle?: string;
  lumaCap?: number;
  showGuides?: boolean;
}> = ({
  kicker = "HEBREWS 10:19–20 · THE NEW & LIVING WAY",
  headline = "The Veil Was Torn",
  subtitle = "From top to bottom, unmediated access into the presence of God.",
  lumaCap = 0.34,
  showGuides = false,
}) => (
  <AbsoluteFill style={{ background: "#140608", overflow: "hidden" }}>
    <ShaderStage fragmentShader={TORN_VEIL_SHADER} lumaCap={lumaCap} />
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "radial-gradient(ellipse 38% 46% at 50% 50%, rgba(16,6,6,0.58) 0%, transparent 100%)",
        pointerEvents: "none",
      }}
    />
    <SafeBox showGuides={showGuides}>
      <KerningSettle delay={22} duration={26} fromEm={0.26} toEm={0.18}>
        <div style={{ font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, color: "#f2d288", textTransform: "uppercase", marginBottom: 22 }}>
          {kicker}
        </div>
      </KerningSettle>
      <BaselineGlide delay={32} duration={28}>
        <div style={{ font: `400 96px/1.02 ${FOUNDRY_FONTS.BOSKA}`, textShadow: "0 10px 36px rgba(0,0,0,0.72)" }}>
          <GoldFoilText>{headline}</GoldFoilText>
        </div>
      </BaselineGlide>
      <BaselineGlide delay={50} duration={26}>
        <div style={{ font: `400 28px/1.38 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`, color: "#f5f1e8", marginTop: 20, maxWidth: 780 }}>
          {subtitle}
        </div>
      </BaselineGlide>
    </SafeBox>
  </AbsoluteFill>
);
