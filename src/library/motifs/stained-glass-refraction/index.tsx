import React from "react";
import { AbsoluteFill } from "remotion";
import { SafeBox } from "../../../core/SafeBox";
import { GoldFoilText } from "../../../core/Materials";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../../core/WebGLStage";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

const STAINED_GLASS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uLumaCap;

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = 6.2831853 * uLoopT;

  // Cathedral limestone base
  vec3 stone = vec3(0.045, 0.042, 0.048);

  // Diagonal sweeping cathedral prism beams (strictly periodic on uLoopT)
  float tilt = p.x * 0.72 + p.y * 0.68;
  float drift = sin(ang) * 0.14;

  float b1 = exp(-pow((tilt + 0.52 + drift) * 5.2, 2.0));
  float b2 = exp(-pow((tilt + 0.18 + drift * 0.8) * 6.0, 2.0));
  float b3 = exp(-pow((tilt - 0.16 + drift * 1.1) * 5.4, 2.0));
  float b4 = exp(-pow((tilt - 0.52 + drift * 0.7) * 4.8, 2.0));

  // Subtle leadlight facet modulation along beam length
  float facet = 0.72 + 0.28 * sin(p.y * 18.0 - p.x * 8.0);
  float falloff = smoothstep(-0.62, 0.55, p.y);

  vec3 ruby   = vec3(0.72, 0.18, 0.22);
  vec3 amber  = vec3(0.92, 0.62, 0.22);
  vec3 cobalt = vec3(0.18, 0.42, 0.78);
  vec3 gold   = vec3(0.98, 0.84, 0.48);

  vec3 col = stone;
  col += (ruby * b1 + amber * b2 + cobalt * b3 + gold * b4) * facet * falloff * 0.58;

  // Soft sanctuary vignette & center luminance cap
  float vig = 1.0 - smoothstep(0.45, 1.5, length(p * vec2(0.55, 0.95)));
  col *= (0.58 + 0.42 * vig);
  col = applyCenterLumaCap(col, uv, uLumaCap);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export const StainedGlassRefractionMotif: React.FC<{
  kicker?: string;
  headline?: string;
  subtitle?: string;
  lumaCap?: number;
  showGuides?: boolean;
}> = ({
  kicker = "JOHN 8:12 · LIGHT OF THE WORLD",
  headline = "Glory in the Sanctuary",
  subtitle = "Whoever follows me will not walk in darkness, but will have the light of life.",
  lumaCap = 0.26,
  showGuides = false,
}) => (
  <AbsoluteFill style={{ background: "#0b0a0c", overflow: "hidden" }}>
    <ShaderStage fragmentShader={STAINED_GLASS_SHADER} lumaCap={lumaCap} />
    <SafeBox showGuides={showGuides}>
      <KerningSettle delay={8} duration={26} fromEm={0.28} toEm={0.18}>
        <div style={{ font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`, color: "#ecc978", textTransform: "uppercase", marginBottom: 22 }}>
          {kicker}
        </div>
      </KerningSettle>
      <BaselineGlide delay={18} duration={28}>
        <div style={{ font: `400 88px/1.02 ${FOUNDRY_FONTS.BOSKA}`, textShadow: "0 10px 32px rgba(0,0,0,0.72)" }}>
          <GoldFoilText>{headline}</GoldFoilText>
        </div>
      </BaselineGlide>
      <BaselineGlide delay={36} duration={26}>
        <div style={{ font: `400 28px/1.38 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`, color: "#f5f1e8", marginTop: 20, maxWidth: 800 }}>
          {subtitle}
        </div>
      </BaselineGlide>
    </SafeBox>
  </AbsoluteFill>
);
