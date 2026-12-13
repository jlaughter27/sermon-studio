/**
 * Bespoke WebGL2 (GLSL 300 es) shaders for the 10 Complex 30-Second Showcase pieces.
 * All shaders are purely deterministic functions of uLoopT ∈ [0, 1] and uTime.
 */

/**
 * X02 — 3D Raymarched Cathedral Monolith Cross + Volumetric God Rays
 * Real signed-distance-field (SDF) 3D beveled cross suspended in dark cathedral
 * mist with marching volumetric light beams and slow 30s camera drift.
 */
export const CATHEDRAL_CROSS_RAYMARCH = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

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
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = m * p * 2.04;
    a *= 0.5;
  }
  return v;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// Sculpted monumental cross placed slightly off-center-left & mirrored faint depth pillar
float sdCross(vec3 p) {
  float vert = sdRoundBox(p - vec3(0.0, 0.05, 0.0), vec3(0.11, 0.72, 0.09), 0.025);
  float horiz = sdRoundBox(p - vec3(0.0, 0.28, 0.0), vec3(0.46, 0.10, 0.09), 0.025);
  return min(vert, horiz);
}

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float map(vec3 p) {
  // Two monumental crosses flanking the far wings in 3D space so the center stays clean & majestic
  vec3 pL = p - vec3(-2.15, -0.05, 0.45);
  pL.xz *= rot(0.32 + sin(uLoopT * 6.2831853) * 0.14);
  float dL = sdCross(pL);

  vec3 pR = p - vec3(2.15, -0.05, 0.45);
  pR.xz *= rot(-0.32 - sin(uLoopT * 6.2831853) * 0.14);
  float dR = sdCross(pR);

  // Distant central silhouette cross deep behind the cathedral veil
  vec3 pC = p - vec3(0.0, 0.02, 2.35);
  pC.xz *= rot(sin(uLoopT * 6.2831853) * 0.06);
  float dC = sdCross(pC * 0.52) / 0.52;

  return min(min(dL, dR), dC);
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.004, -0.004);
  return normalize(
    e.xyy * map(p + e.xyy) +
    e.yyx * map(p + e.yyx) +
    e.yxy * map(p + e.yxy) +
    e.xxx * map(p + e.xxx)
  );
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = uLoopT * 6.2831853;

  // Slow 30s camera dolly & gentle breathing sway
  vec3 ro = vec3(sin(ang) * 0.18, cos(ang) * 0.04, -2.65 + smoothstep(0.0, 1.0, uLoopT) * 0.35);
  vec3 rd = normalize(vec3(p * 1.15, 1.35));

  // Orbiting warm sanctuary rim light
  vec3 lightPos = vec3(sin(ang * 0.5 - 0.6) * 1.8, 1.8, 0.2);

  // Volumetric god-rays & mist accumulation during march
  float t = 0.0;
  float hit = 0.0;
  float glowAccum = 0.0;
  for (int i = 0; i < 64; i++) {
    vec3 pos = ro + rd * t;
    float d = map(pos);
    glowAccum += exp(-abs(d) * 5.2) * 0.014;
    if (d < 0.003) {
      hit = 1.0;
      break;
    }
    t += clamp(d, 0.03, 0.35);
    if (t > 7.5) break;
  }

  // Deep atmospheric cathedral backdrop with volumetric radial light shafts
  vec2 lightUv = vec2(0.5 + sin(ang) * 0.06, 1.15);
  vec2 ld = vUv - lightUv;
  float theta = atan(ld.y, ld.x);
  float shafts = 0.0;
  shafts += 0.50 * pow(0.5 + 0.5 * sin(theta * 16.0 + ang * 0.5), 3.0);
  shafts += 0.35 * pow(0.5 + 0.5 * sin(theta * 29.0 - ang * 0.8 + 1.1), 4.0);
  float mist = fbm(p * 1.8 + vec2(uLoopT * 0.45, -uLoopT * 0.25));
  float shaftFalloff = exp(-length(ld) * 1.15) * (0.45 + 0.55 * mist);

  vec3 bg = vec3(0.035, 0.032, 0.042);
  vec3 warmGold = vec3(0.96, 0.74, 0.38);
  vec3 deepAmber = vec3(0.62, 0.34, 0.12);
  vec3 col = bg + warmGold * shafts * shaftFalloff * 0.42 + deepAmber * mist * 0.09;

  if (hit > 0.5) {
    vec3 pos = ro + rd * t;
    vec3 n = calcNormal(pos);
    vec3 l = normalize(lightPos - pos);
    vec3 v = -rd;
    vec3 h = normalize(l + v);

    float diff = max(dot(n, l), 0.0);
    float spec = pow(max(dot(n, h), 0.0), 42.0);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.2);

    vec3 stone = vec3(0.11, 0.095, 0.085);
    vec3 mat = stone * (0.18 + 0.85 * diff) + warmGold * (spec * 0.85 + fres * 0.75);
    float fog = exp(-t * 0.28);
    col = mix(col, mat, fog);
  }

  col += warmGold * glowAccum * 0.55;

  // Vignette & fine film grain
  float vig = 1.0 - smoothstep(0.42, 1.38, length(p * vec2(0.52, 0.95)));
  col *= (0.58 + 0.42 * vig);
  float grain = (hash(gl_FragCoord.xy + floor(uLoopT * 120.0)) - 0.5) * 0.022;
  outColor = vec4(col + grain, 1.0);
}`;

/**
 * X03 — Deep Celestial Nebula (Midnight Indigo, Sapphire & Warm Champagne Dust)
 */
export const NEBULA_DEEP_SKY = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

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
    p = m * p * 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = uLoopT * 6.2831853;
  vec2 drift = vec2(cos(ang) * 0.16, sin(ang) * 0.12);

  float n1 = fbm(p * 1.45 + drift);
  float n2 = fbm(p * 2.2 - drift * 0.8 + vec2(n1 * 1.3, -n1 * 0.9));
  float band = exp(-pow(p.y * 1.9 + sin(p.x * 1.2) * 0.25, 2.0) * 1.8);

  vec3 space = vec3(0.022, 0.032, 0.068);
  vec3 indigo = vec3(0.075, 0.125, 0.255);
  vec3 cosmicGold = vec3(0.74, 0.54, 0.27);
  vec3 dustLight = vec3(0.98, 0.88, 0.68);

  vec3 col = mix(space, indigo, smoothstep(0.22, 0.82, n1) * (0.45 + 0.55 * band));
  float goldCloud = pow(smoothstep(0.45, 0.88, n2 * (0.55 + 0.55 * band)), 1.8);
  col += cosmicGold * goldCloud * 0.44;
  col += dustLight * pow(goldCloud, 2.5) * 0.28;

  // Keep center slightly deeper for supreme text legibility
  float centerQuiet = smoothstep(0.18, 0.88, abs(p.x));
  col *= (0.72 + 0.28 * centerQuiet);
  outColor = vec4(col, 1.0);
}`;

/**
 * X04 — Kintsugi Redemption Shader
 * Dark ceramic basalt fractured by Voronoi cells; over 30s, glowing molten
 * 24k gold flows outward through every crack with specular metallic sheen.
 */
export const KINTSUGI_GOLD_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
float hash1(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash1(i), hash1(i + vec2(1.0, 0.0)), u.x),
    mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Voronoi edge distance for realistic ceramic fracture lines
vec3 voronoiEdge(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  vec2 mg, mr;
  float md = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash2(n + g);
      vec2 r = g + (0.15 + 0.7 * o) - f;
      float d = dot(r, r);
      if (d < md) {
        md = d;
        mr = r;
        mg = g;
      }
    }
  }
  md = 8.0;
  for (int j = -2; j <= 2; j++) {
    for (int i = -2; i <= 2; i++) {
      vec2 g = mg + vec2(float(i), float(j));
      vec2 o = hash2(n + g);
      vec2 r = g + (0.15 + 0.7 * o) - f;
      if (dot(mr - r, mr - r) > 0.0001) {
        md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
      }
    }
  }
  return vec3(md, mr);
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  // Organic wobble so fracture lines look like hand-cracked stoneware, not straight polygons
  vec2 warp = vec2(noise(p * 5.2), noise(p * 5.2 + 13.7)) * 0.14;
  vec3 v1 = voronoiEdge(p * 3.1 + warp);
  vec3 v2 = voronoiEdge(p * 6.4 - warp * 0.7 + 4.2);

  // Act I (0..0.28): dark ceramic cracks open; Act II (0.28..0.75): molten gold floods outward
  float crackReveal = smoothstep(0.03, 0.26, uLoopT);
  float distCenter = length(p * vec2(0.65, 1.0));
  float goldWave = smoothstep(distCenter * 0.62 - 0.12, distCenter * 0.62 + 0.18, (uLoopT - 0.24) * 1.85);
  float goldFront = exp(-pow((uLoopT - 0.24) * 1.85 - distCenter * 0.62, 2.0) * 28.0);

  // Primary & secondary hairline cracks
  float crack1 = 1.0 - smoothstep(0.006, 0.044, v1.x);
  float crack2 = (1.0 - smoothstep(0.003, 0.022, v2.x)) * 0.55;
  float crack = clamp(crack1 + crack2, 0.0, 1.0) * crackReveal;

  // Textured dark volcanic ceramic glaze
  float grain = noise(p * 42.0) * 0.06 + noise(p * 110.0) * 0.03;
  vec3 ceramic = vec3(0.065, 0.062, 0.068) + vec3(grain * 0.75, grain * 0.68, grain * 0.64);
  // Subtle facet shading per ceramic shard
  ceramic *= (0.85 + 0.28 * hash1(floor(p * 3.1 + warp + v1.yz)));

  // Dark crevice shadow before gold fills
  vec3 col = mix(ceramic, vec3(0.015, 0.012, 0.01), crack * (1.0 - goldWave * 0.85));

  // Molten 24k gold seam with moving specular glint
  float glint = 0.55 + 0.45 * sin(p.x * 4.5 - p.y * 3.0 - uLoopT * 12.566);
  vec3 goldBase = mix(vec3(0.76, 0.52, 0.16), vec3(1.0, 0.89, 0.56), glint);
  vec3 moltenHot = vec3(1.0, 0.96, 0.78);

  float goldFill = crack * goldWave;
  col = mix(col, goldBase, clamp(goldFill * 1.35, 0.0, 1.0));
  // Radiant glowing wavefront where liquid gold is actively pouring into cracks
  col += moltenHot * crack * goldFront * 1.15;

  // Soft warm glow radiating onto surrounding dark ceramic near gold seams
  float halo = (1.0 - smoothstep(0.02, 0.16, v1.x)) * goldWave * 0.16;
  col += vec3(0.88, 0.58, 0.18) * halo;

  // Soft dark center quiet zone so typography stays razor legible
  float centerDim = mix(0.68, 1.0, smoothstep(0.15, 0.75, abs(p.x)));
  col *= centerDim;

  float vig = 1.0 - smoothstep(0.48, 1.4, length(p * vec2(0.54, 0.95)));
  col *= (0.68 + 0.32 * vig);
  outColor = vec4(col, 1.0);
}`;

/**
 * X06 — Cathedral Stained Glass Mosaic + Sweeping Sunbeam
 */
export const STAINED_GLASS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
float hash1(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash1(i), hash1(i + vec2(1.0, 0.0)), u.x),
    mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  // Subtle cathedral lancet-arch coordinate symmetry
  vec2 gp = p * 5.2;
  vec2 n = floor(gp);
  vec2 f = fract(gp);

  float md = 8.0;
  vec2 bestId = vec2(0.0);
  vec2 mr = vec2(0.0);
  vec2 mg = vec2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash2(n + g);
      vec2 r = g + (0.2 + 0.6 * o) - f;
      float d = dot(r, r);
      if (d < md) {
        md = d;
        mr = r;
        mg = g;
        bestId = n + g;
      }
    }
  }
  // Exact edge distance for dark lead cames
  float edge = 8.0;
  for (int j = -2; j <= 2; j++) {
    for (int i = -2; i <= 2; i++) {
      vec2 g = mg + vec2(float(i), float(j));
      vec2 o = hash2(n + g);
      vec2 r = g + (0.2 + 0.6 * o) - f;
      if (dot(mr - r, mr - r) > 0.0001) {
        edge = min(edge, dot(0.5 * (mr + r), normalize(r - mr)));
      }
    }
  }

  // Jewel-toned cathedral palette per pane
  float cid = hash1(bestId);
  vec3 ruby = vec3(0.68, 0.16, 0.11);
  vec3 amber = vec3(0.86, 0.56, 0.14);
  vec3 sapphire = vec3(0.11, 0.24, 0.54);
  vec3 teal = vec3(0.09, 0.38, 0.42);
  vec3 goldGlass = vec3(0.94, 0.78, 0.34);

  vec3 pane = cid < 0.22 ? sapphire
            : cid < 0.44 ? amber
            : cid < 0.64 ? ruby
            : cid < 0.82 ? teal
            : goldGlass;

  // Internal glass wave texture
  float glassTex = 0.78 + 0.34 * noise(gp * 3.8 + bestId * 2.1);
  pane *= glassTex;

  // Sweeping diagonal cathedral sunbeam across 30s
  float beamPos = -1.6 + uLoopT * 3.2;
  float diag = p.x * 0.85 - p.y * 0.55;
  float sun1 = exp(-pow(diag - beamPos, 2.0) * 3.4);
  float sun2 = exp(-pow(diag - (beamPos - 2.4), 2.0) * 2.6) * 0.55;
  float shimmer = 0.38 + 0.95 * (sun1 + sun2);

  // Specular bevel highlight near lead edges
  float bevel = smoothstep(0.04, 0.11, edge) * (1.0 - smoothstep(0.11, 0.22, edge));
  vec3 col = pane * shimmer + vec3(1.0, 0.94, 0.78) * (sun1 * 0.32 + bevel * (sun1 * 0.45 + 0.08));

  // Dark lead cames between panes
  float lead = smoothstep(0.025, 0.055, edge);
  col = mix(vec3(0.03, 0.028, 0.035), col, lead);

  float vig = 1.0 - smoothstep(0.55, 1.48, length(p * vec2(0.52, 0.92)));
  col *= (0.55 + 0.45 * vig);
  outColor = vec4(col, 1.0);
}`;

/**
 * X07 — Living Underwater Caustics & Dark-to-Dawn Baptism Transition
 */
export const BAPTISM_CAUSTICS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

float causticLayer(vec2 uv, float time) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.0055;
  for (int n = 0; n < 4; n++) {
    float t = time * (1.0 - (3.2 / float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 7.5), 0.0, 1.0);
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  // Smooth 30s rise from submerged deep indigo (0..0.38) → golden sunlit water (0.48..1.0)
  float rise = smoothstep(0.36, 0.64, uLoopT);
  float time = uLoopT * 6.2831853;

  float c1 = causticLayer(vUv * vec2(1.85, 0.85) + vec2(uLoopT * 0.08, -uLoopT * 0.14), time);
  float c2 = causticLayer(vUv * vec2(1.3, 0.65) - vec2(uLoopT * 0.05, uLoopT * 0.09) + 0.37, time * 0.8 + 1.4);
  float caustics = c1 * 0.65 + c2 * 0.45;

  // Deep submerged palette → radiant dawn-water palette
  vec3 deepBg = mix(vec3(0.018, 0.045, 0.095), vec3(0.045, 0.14, 0.24), vUv.y);
  vec3 dawnBg = mix(vec3(0.04, 0.18, 0.26), vec3(0.14, 0.42, 0.52), vUv.y);
  vec3 base = mix(deepBg, dawnBg, rise);

  vec3 causticCol = mix(vec3(0.35, 0.68, 0.92), vec3(1.0, 0.91, 0.68), rise);
  float surfaceGlow = exp(-pow(1.05 - vUv.y, 2.0) * 3.2) * (0.28 + 0.72 * rise);

  vec3 col = base + causticCol * caustics * (0.35 + 0.55 * rise) * (0.45 + 0.55 * vUv.y);
  col += vec3(1.0, 0.88, 0.62) * surfaceGlow * 0.48;

  // Gentle vignette keeping center clean for typography
  float vig = 1.0 - smoothstep(0.45, 1.38, length(p * vec2(0.52, 0.95)));
  col *= (0.64 + 0.36 * vig);
  outColor = vec4(col, 1.0);
}`;
