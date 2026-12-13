import React from "react";
import { AbsoluteFill } from "remotion";
import { EmblemVault } from "../../../core/EmblemVault";
import { SafeBox } from "../../../core/SafeBox";
import { MetallicFoilText } from "../../../core/Materials";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../../core/WebGLStage";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

const WATER_CAUSTICS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uLumaCap;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}

// Strictly periodic Voronoi ridge caustics (frame 0 === frame N)
float causticLayer(vec2 uv, float ang) {
  vec2 i = floor(uv);
  vec2 f = fract(uv);
  float md1 = 8.0, md2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 nb = vec2(float(x), float(y));
      vec2 rnd = hash2(i + nb);
      vec2 pt = nb + 0.5 + 0.42 * vec2(sin(ang + rnd.x * 6.2831), cos(ang + rnd.y * 6.2831)) - f;
      float d = length(pt);
      if (d < md1) { md2 = md1; md1 = d; }
      else if (d < md2) { md2 = d; }
    }
  }
  return pow(1.0 - smoothstep(0.0, 0.24, md2 - md1), 2.4);
}
${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = 6.2831853 * uLoopT;

  vec2 q = p * 3.2;
  // Subtle RGB chromatic dispersion across refracted underwater caustics
  float cR = causticLayer(q + vec2(0.015, 0.0), ang) * 0.65 + causticLayer(q * 1.7 - vec2(0.0, 0.01), -ang) * 0.45;
  float cG = causticLayer(q, ang) * 0.65 + causticLayer(q * 1.7, -ang) * 0.45;
  float cB = causticLayer(q - vec2(0.015, 0.0), ang) * 0.65 + causticLayer(q * 1.7 + vec2(0.0, 0.01), -ang) * 0.45;

  vec3 abyss = vec3(0.025, 0.055, 0.095);
  vec3 deepTeal = vec3(0.055, 0.145, 0.215);
  vec3 base = mix(abyss, deepTeal, smoothstep(-0.5, 0.6, p.y));

  vec3 caustics = vec3(cR * 0.62, cG * 0.84, cB * 0.96) * smoothstep(-0.6, 0.55, p.y) * 0.58;
  vec3 col = base + caustics;

  float vig = 1.0 - smoothstep(0.45, 1.45, length(p * vec2(0.55, 0.95)));
  col *= (0.58 + 0.42 * vig);
  col = applyCenterLumaCap(col, uv, uLumaCap);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export const WaterCausticsAnchorMotif: React.FC<{
  kicker?: string;
  headline?: string;
  subtitle?: string;
  lumaCap?: number;
  showGuides?: boolean;
}> = ({
  kicker = "HEBREWS 6:19 · SURE & STEADFAST",
  headline = "Anchor of the Soul",
  subtitle = "Steadfast hope holding firm beneath the surface of every storm.",
  lumaCap = 0.28,
  showGuides = false,
}) => (
  <AbsoluteFill style={{ background: "#06101a", overflow: "hidden" }}>
    <ShaderStage fragmentShader={WATER_CAUSTICS_SHADER} lumaCap={lumaCap} />

    {/* Subtle refracted architectural anchor in outer left wing */}
    <div style={{ position: "absolute", left: 118, top: 235, opacity: 0.72, pointerEvents: "none" }}>
      <EmblemVault emblem="anchor" color="#d8e6f2" glowColor="148, 212, 245" size={210} delayFrames={10} />
    </div>

    <SafeBox showGuides={showGuides}>
      <KerningSettle delay={8} duration={24} fromEm={0.26} toEm={0.18}>
        <div style={{ font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, color: "#b6d8ee", textTransform: "uppercase", marginBottom: 22 }}>
          {kicker}
        </div>
      </KerningSettle>
      <BaselineGlide delay={18} duration={28}>
        <div style={{ font: `500 84px/1.05 ${FOUNDRY_FONTS.ZODIAK}`, textShadow: "0 10px 32px rgba(0,0,0,0.68)" }}>
          <MetallicFoilText metal="silver">{headline}</MetallicFoilText>
        </div>
      </BaselineGlide>
      <BaselineGlide delay={34} duration={26}>
        <div style={{ font: `400 28px/1.38 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`, color: "#f3efe6", marginTop: 20, maxWidth: 760 }}>
          {subtitle}
        </div>
      </BaselineGlide>
    </SafeBox>
  </AbsoluteFill>
);
