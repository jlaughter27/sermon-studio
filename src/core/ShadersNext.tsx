// Bespoke seamless WebGL2 GLSL fragment shaders for Next-Gen Capabilities (S16–S25).
// Every shader loops seamlessly on uLoopT in [0, 1) via sin/cos(TAU * uLoopT).

export const WATER_CAUSTICS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

const float TAU = 6.2831853;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

// Seamless animated cellular caustic field
float causticLayer(vec2 uv, float ang, float scale) {
  vec2 p = uv * scale;
  vec2 id = floor(p);
  vec2 gv = fract(p) - 0.5;
  float minD = 9.0;
  float secD = 9.0;

  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 offs = vec2(float(x), float(y));
      float h = hash21(id + offs);
      float ph = h * TAU;
      vec2 pt = offs + 0.36 * vec2(sin(ang + ph), cos(ang * 2.0 + ph * 1.3));
      float d = length(gv - pt);
      if (d < minD) {
        secD = minD;
        minD = d;
      } else if (d < secD) {
        secD = d;
      }
    }
  }
  float edge = secD - minD;
  return pow(1.0 - smoothstep(0.0, 0.34, edge), 2.8);
}

void main() {
  vec2 uv = vUv;
  vec2 aspect = vec2(uRes.x / uRes.y, 1.0);
  vec2 p = (uv - 0.5) * aspect;
  float ang = TAU * uLoopT;

  // Dual overlapping optical caustic sheets with subtle chromatic dispersion
  vec2 drift1 = vec2(cos(ang) * 0.14, sin(ang) * 0.11);
  vec2 drift2 = vec2(-sin(ang) * 0.12, cos(ang) * 0.09);

  float cR = causticLayer(p + drift1 + vec2(0.004, 0.0), ang, 4.6) * 0.65
           + causticLayer(p * 1.45 + drift2, -ang, 5.2) * 0.45;
  float cG = causticLayer(p + drift1, ang, 4.6) * 0.65
           + causticLayer(p * 1.45 + drift2, -ang, 5.2) * 0.45;
  float cB = causticLayer(p + drift1 - vec2(0.004, 0.0), ang, 4.6) * 0.65
           + causticLayer(p * 1.45 + drift2, -ang, 5.2) * 0.45;

  // Deep Aegean sapphire -> turquoise shallows gradient
  vec3 abyss = vec3(0.018, 0.068, 0.128);
  vec3 deepSea = vec3(0.032, 0.165, 0.258);
  vec3 shallows = vec3(0.075, 0.335, 0.425);

  float depthGrad = smoothstep(-0.55, 0.55, uv.y - 0.15 * length(p * vec2(0.45, 0.8)));
  vec3 col = mix(abyss, deepSea, depthGrad);
  col = mix(col, shallows, pow(uv.y, 2.2) * 0.65);

  // Subtle surface sunbeam entering from top center
  float sunShaft = exp(-abs(p.x - sin(ang) * 0.08) * 1.45) * smoothstep(0.0, 0.95, uv.y);
  col += vec3(0.16, 0.44, 0.52) * sunShaft * 0.48;

  // Add bright refracted caustics, slightly quieter in the center reading zone
  float centerMask = mix(0.58, 1.05, smoothstep(0.18, 0.92, abs(p.x)));
  vec3 causticCol = vec3(cR * 0.72, cG * 0.94, cB * 1.0) * vec3(0.58, 0.92, 0.98);
  col += causticCol * (0.28 + 0.42 * pow(uv.y, 1.1)) * centerMask;

  // Specular champagne shimmer on strongest caustic nodes
  float peak = pow(clamp(cG, 0.0, 1.0), 3.4);
  col += vec3(0.96, 0.90, 0.74) * peak * 0.32 * centerMask;

  // Soft deep edge vignette
  float vig = 1.0 - smoothstep(0.42, 1.38, length(p * vec2(0.55, 0.95)));
  col *= 0.68 + 0.32 * vig;

  outColor = vec4(col, 1.0);
}`;

export const PRISM_BEAM_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

const float TAU = 6.2831853;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = TAU * uLoopT;

  // Dark cathedral limestone base
  vec3 stone = vec3(0.042, 0.036, 0.052);
  float stoneTex = (hash(floor(gl_FragCoord.xy * 0.5)) - 0.5) * 0.018;
  vec3 col = stone + stoneTex;

  // Sweeping diagonal stained-glass prism bands across left & right cathedral nave
  float sweep = sin(ang) * 0.14;
  float d1 = p.x * 0.62 - p.y * 0.78 + sweep;
  float d2 = -p.x * 0.62 - p.y * 0.78 - sweep;

  float rubyL = exp(-pow((d1 + 0.52) * 3.8, 2.0));
  float amberL = exp(-pow((d1 + 0.24) * 4.4, 2.0));
  float cobaltL = exp(-pow((d1 - 0.08) * 3.6, 2.0));

  float cobaltR = exp(-pow((d2 + 0.50) * 3.8, 2.0));
  float emeraldR = exp(-pow((d2 + 0.22) * 4.2, 2.0));
  float goldR = exp(-pow((d2 - 0.08) * 3.8, 2.0));

  float yFade = smoothstep(-0.1, 0.85, uv.y) * 0.9 + 0.1;
  col += vec3(0.46, 0.08, 0.16) * rubyL * 0.34 * yFade;
  col += vec3(0.74, 0.44, 0.12) * amberL * 0.28 * yFade;
  col += vec3(0.10, 0.28, 0.62) * cobaltL * 0.32 * yFade;

  col += vec3(0.10, 0.26, 0.58) * cobaltR * 0.30 * yFade;
  col += vec3(0.08, 0.38, 0.34) * emeraldR * 0.24 * yFade;
  col += vec3(0.80, 0.58, 0.20) * goldR * 0.26 * yFade;

  // Soft warm lantern sanctuary halo behind SafeBox center
  float halo = exp(-dot(p * vec2(0.75, 1.3), p * vec2(0.75, 1.3)) * 1.9);
  col += vec3(0.28, 0.20, 0.11) * halo * (0.65 + 0.12 * cos(ang));

  outColor = vec4(col, 1.0);
}`;

export const LIQUID_MARBLE_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

const float TAU = 6.2831853;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 6; i++) {
    v += a * noise(p);
    p = m * p * 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = TAU * uLoopT;
  vec2 drift = vec2(cos(ang) * 0.16, sin(ang) * 0.12);

  // Domain-warped Carrara alabaster veining
  vec2 q = vec2(
    fbm(p * 1.45 + drift),
    fbm(p * 1.45 + vec2(5.2, 1.3) - drift * 0.8)
  );
  vec2 r = vec2(
    fbm(p * 1.9 + 2.4 * q + vec2(1.7, 9.2) + drift * 0.5),
    fbm(p * 1.9 + 2.4 * q + vec2(8.3, 2.8) - drift * 0.6)
  );
  float f = fbm(p * 1.55 + 2.2 * r);

  // Soft mineral slate veins & delicate gold leaf fissures
  float slateVein = pow(1.0 - abs(sin((p.x * 1.8 + p.y * 0.9 + f * 3.8) * 3.14159)), 6.0);
  float goldFissure = pow(1.0 - abs(sin((p.x * 1.2 - p.y * 1.4 + r.x * 3.4) * 3.14159)), 18.0);

  vec3 alabaster = vec3(0.968, 0.955, 0.930);
  vec3 warmStone = vec3(0.885, 0.862, 0.824);
  vec3 charcoalVein = vec3(0.42, 0.41, 0.40);
  vec3 goldLeaf = vec3(0.82, 0.63, 0.25);

  vec3 col = mix(alabaster, warmStone, smoothstep(0.28, 0.82, f));

  // Keep veins lush in the 23% wings and whisper-quiet under center typography
  float wingBoost = mix(0.32, 1.0, smoothstep(0.26, 0.82, abs(p.x)));
  col = mix(col, charcoalVein, slateVein * 0.36 * wingBoost);
  col = mix(col, goldLeaf, goldFissure * 0.88 * (0.45 + 0.55 * wingBoost));

  // Subtle champagne specular sheen across gold veins
  float spec = pow(goldFissure, 1.5) * (0.5 + 0.5 * sin(ang + p.x * 4.0));
  col += vec3(0.25, 0.19, 0.06) * spec * wingBoost;

  // Soft museum-gallery border shade
  float vig = 1.0 - smoothstep(0.55, 1.45, length(p * vec2(0.52, 0.95)));
  col *= 0.91 + 0.09 * vig;

  outColor = vec4(col, 1.0);
}`;

export const TOPO_CONTOUR_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

const float TAU = 6.2831853;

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

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = TAU * uLoopT;

  // Dual ridge elevation field (high peaks framing left & right wings, saddle valley center)
  vec2 drift = vec2(cos(ang) * 0.07, sin(ang) * 0.05);
  float ridgeL = exp(-length((p - vec2(-1.05, -0.05)) * vec2(1.1, 1.6)) * 1.45);
  float ridgeR = exp(-length((p - vec2(1.05, 0.06)) * vec2(1.1, 1.6)) * 1.45);
  float elev = fbm(p * 1.45 + drift) * 0.72 + (ridgeL + ridgeR) * 0.62;

  // Anti-aliased topographic contour isolines using screen-space derivatives
  float majorFreq = 7.0;
  float minorFreq = 21.0;

  float mj = abs(fract(elev * majorFreq - 0.5) - 0.5) / max(fwidth(elev * majorFreq), 0.001);
  float mn = abs(fract(elev * minorFreq - 0.5) - 0.5) / max(fwidth(elev * minorFreq), 0.001);

  float majorLine = 1.0 - smoothstep(0.0, 1.65, mj);
  float minorLine = 1.0 - smoothstep(0.0, 1.25, mn);

  // Deep alpine sage-slate base with subtle elevation shading
  vec3 valley = vec3(0.055, 0.078, 0.074);
  vec3 slope = vec3(0.095, 0.138, 0.128);
  vec3 peakTint = vec3(0.165, 0.215, 0.185);
  vec3 col = mix(valley, slope, smoothstep(0.2, 0.72, elev));
  col = mix(col, peakTint, smoothstep(0.68, 1.12, elev));

  // Center calm mask so scripture reads cleanly while wing terrain glows vividly
  float wingPresence = mix(0.26, 1.0, smoothstep(0.32, 0.85, abs(p.x)));

  vec3 minorCol = vec3(0.45, 0.60, 0.54);
  vec3 majorCol = vec3(0.91, 0.72, 0.39);
  col = mix(col, minorCol, minorLine * 0.28 * wingPresence);
  col = mix(col, majorCol, majorLine * 0.62 * (0.4 + 0.6 * wingPresence));

  // Soft sunlit elevation pulse climbing the ridges
  float waveBand = exp(-pow((elev - (0.55 + 0.28 * sin(ang))) * 8.0, 2.0));
  col += vec3(0.95, 0.76, 0.42) * waveBand * majorLine * 0.55 * wingPresence;

  float vig = 1.0 - smoothstep(0.50, 1.45, length(p * vec2(0.52, 0.95)));
  col *= 0.72 + 0.28 * vig;

  outColor = vec4(col, 1.0);
}`;

export const STAGE_WASH_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

const float TAU = 6.2831853;

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = TAU * uLoopT;

  // Subtle 92-BPM worship pulse (~15.3 beats across 10s; use 15 integer beats for seamless loop!)
  float beat = pow(0.5 + 0.5 * sin(ang * 15.0), 4.0);

  vec3 base = vec3(0.032, 0.042, 0.072);
  vec3 col = base;

  // Three symmetric stage floodlights washing upward from the horizon
  vec2 srcL = vec2(-1.12 + 0.08 * sin(ang), -0.62);
  vec2 srcR = vec2(1.12 - 0.08 * sin(ang), -0.62);
  vec2 srcC = vec2(0.0, -0.78);

  float dL = length(p - srcL);
  float dR = length(p - srcR);
  float dC = length(p - srcC);

  col += vec3(0.14, 0.36, 0.78) * exp(-dL * 1.45) * (0.55 + 0.14 * beat);
  col += vec3(0.14, 0.36, 0.78) * exp(-dR * 1.45) * (0.55 + 0.14 * beat);
  col += vec3(0.88, 0.56, 0.22) * exp(-dC * 1.55) * (0.42 + 0.16 * beat);

  // Diagonal overhead stage spotlights
  float beamL = exp(-pow((p.x + 0.75 - p.y * 0.55 + 0.06 * cos(ang)) * 3.4, 2.0)) * smoothstep(-0.2, 0.9, uv.y);
  float beamR = exp(-pow((p.x - 0.75 + p.y * 0.55 - 0.06 * cos(ang)) * 3.4, 2.0)) * smoothstep(-0.2, 0.9, uv.y);
  col += vec3(0.95, 0.80, 0.52) * (beamL + beamR) * 0.16;

  // Fine horizontal LED scanline micro-texture
  float scan = 0.97 + 0.03 * sin(gl_FragCoord.y * 1.5);
  col *= scan;

  outColor = vec4(col, 1.0);
}`;
