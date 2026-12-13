import React from "react";
import { AbsoluteFill } from "remotion";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../core/WebGLStage";

export type WorshipPlateVariant = "water-caustics" | "stained-glass" | "aurora-silk";

const WORSHIP_WATER_CAUSTICS = `#version 300 es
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

float causticLayer(vec2 uv, float ang) {
  vec2 i = floor(uv);
  vec2 f = fract(uv);
  float md1 = 8.0, md2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 nb = vec2(float(x), float(y));
      vec2 rnd = hash2(i + nb);
      vec2 pt = nb + 0.5 + 0.40 * vec2(sin(ang + rnd.x * 6.2831), cos(ang + rnd.y * 6.2831)) - f;
      float d = length(pt);
      if (d < md1) { md2 = md1; md1 = d; }
      else if (d < md2) { md2 = d; }
    }
  }
  return pow(1.0 - smoothstep(0.0, 0.25, md2 - md1), 2.5);
}
${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = 6.2831853 * uLoopT;

  vec2 q = p * 2.8;
  float cR = causticLayer(q + vec2(0.014, 0.0), ang) * 0.6 + causticLayer(q * 1.6, -ang) * 0.4;
  float cG = causticLayer(q, ang) * 0.6 + causticLayer(q * 1.6, -ang) * 0.4;
  float cB = causticLayer(q - vec2(0.014, 0.0), ang) * 0.6 + causticLayer(q * 1.6, -ang) * 0.4;

  vec3 base = mix(vec3(0.02, 0.045, 0.08), vec3(0.045, 0.11, 0.165), smoothstep(-0.55, 0.6, p.y));
  vec3 caustics = vec3(cR * 0.52, cG * 0.72, cB * 0.85) * 0.42;
  vec3 col = base + caustics;

  float vig = 1.0 - smoothstep(0.45, 1.5, length(p * vec2(0.55, 0.95)));
  col *= (0.55 + 0.45 * vig);
  col = applyCenterLumaCap(col, uv, uLumaCap);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const WORSHIP_STAINED_GLASS = `#version 300 es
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

  vec3 stone = vec3(0.035, 0.032, 0.04);
  float tilt = p.x * 0.68 + p.y * 0.62;
  float drift = sin(ang) * 0.12;

  float b1 = exp(-pow((tilt + 0.55 + drift) * 4.8, 2.0));
  float b2 = exp(-pow((tilt + 0.16 + drift * 0.8) * 5.6, 2.0));
  float b3 = exp(-pow((tilt - 0.18 + drift * 1.1) * 5.2, 2.0));
  float b4 = exp(-pow((tilt - 0.54 + drift * 0.7) * 4.6, 2.0));

  float facet = 0.78 + 0.22 * sin(p.y * 14.0 - p.x * 6.0);
  float falloff = smoothstep(-0.65, 0.6, p.y);

  vec3 col = stone;
  col += (
    vec3(0.62, 0.16, 0.22) * b1 +
    vec3(0.84, 0.54, 0.20) * b2 +
    vec3(0.16, 0.36, 0.68) * b3 +
    vec3(0.88, 0.74, 0.42) * b4
  ) * facet * falloff * 0.46;

  float vig = 1.0 - smoothstep(0.45, 1.5, length(p * vec2(0.55, 0.95)));
  col *= (0.58 + 0.42 * vig);
  col = applyCenterLumaCap(col, uv, uLumaCap);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const WORSHIP_AURORA_SILK = `#version 300 es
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

  // Strictly periodic dual-ribbon silk folds (frame 0 === frame N)
  float wave1 = sin(p.x * 2.2 + ang) * 0.22 + cos(p.x * 3.8 - ang) * 0.09;
  float wave2 = cos(p.x * 1.7 - ang) * 0.26 + sin(p.x * 4.2 + ang) * 0.07;

  float ribbon1 = exp(-pow((p.y - wave1 + 0.08) * 4.4, 2.0));
  float ribbon2 = exp(-pow((p.y - wave2 - 0.12) * 3.8, 2.0));

  // Richer luminance in the outer wings, dark serene bed in the center safe box
  float wingBoost = 0.55 + 0.65 * smoothstep(0.28, 1.15, abs(p.x));

  vec3 base = vec3(0.028, 0.032, 0.055);
  vec3 goldSilk = vec3(0.76, 0.58, 0.26) * ribbon1 * wingBoost * 0.42;
  vec3 indigoSilk = vec3(0.20, 0.44, 0.68) * ribbon2 * wingBoost * 0.44;
  vec3 col = base + goldSilk + indigoSilk;

  col = applyCenterLumaCap(col, uv, uLumaCap);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const VARIANT_SHADERS: Record<WorshipPlateVariant, string> = {
  "water-caustics": WORSHIP_WATER_CAUSTICS,
  "stained-glass": WORSHIP_STAINED_GLASS,
  "aurora-silk": WORSHIP_AURORA_SILK,
};

export interface WorshipLyricPlateProps {
  variant?: WorshipPlateVariant;
  /** Center safe-box luminance ceiling (<= 0.20 guarantees crisp white ProPresenter lyrics) */
  lumaCap?: number;
}

/**
 * Textless, mathematically seamless ambient worship lyric plate for ProPresenter 7+.
 * Guaranteed <= 20% luminance in the center 1026x560 safe box and zero seam drift.
 */
export const WorshipLyricPlate: React.FC<WorshipLyricPlateProps> = ({
  variant = "water-caustics",
  lumaCap = 0.20,
}) => {
  return (
    <AbsoluteFill style={{ background: "#06090f", overflow: "hidden" }}>
      <ShaderStage
        fragmentShader={VARIANT_SHADERS[variant]}
        lumaCap={Math.min(lumaCap, 0.20)}
      />
    </AbsoluteFill>
  );
};
