import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill, Easing, interpolate, spring } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import "@react-three/fiber";
import * as THREE from "three";
import { SafeBox } from "../../core/SafeBox";
import { CalligraphyWrite, MaskedLine, MetallicFoilText } from "../../core/Materials";
import { ShaderStage } from "../../core/WebGLStage";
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

// ─── Shared Deterministic PBR Environment & Procedural Normal Utilities ──────
// Camera geometry invariant across all 4 scenes:
// camera = [0, 0, 11.5], fov = 34° -> at z = 0:
//   halfHeight = 3.5159 world units (350px), halfWidth = 9.5432 world units (950px)
//   1 world unit ≈ 99.55px; SafeBox x ∈ [-5.153, +5.153], outer wings |x| ∈ [5.153, 9.543].

const NSCALE_035 = new THREE.Vector2(0.35, 0.35);
const NSCALE_040 = new THREE.Vector2(0.4, 0.4);
const NSCALE_045 = new THREE.Vector2(0.45, 0.45);
const NSCALE_065 = new THREE.Vector2(0.65, 0.65);
const NSCALE_075 = new THREE.Vector2(0.75, 0.75);
const NSCALE_085 = new THREE.Vector2(0.85, 0.85);

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function mix3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp01(t);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/**
 * Builds a deterministic 128x64 equirectangular studio reflection DataTexture.
 * Three.js r187 automatically generates a cached PMREM CubeUV chain when assigned
 * to `scene.environment`, giving metallic bronze, brass, limestone, and alabaster
 * authentic 360-degree museum softbox and sanctuary reflections with $0 network I/O.
 */
function createStudioEnvTexture(opts: {
  zenith: string;
  horizon: string;
  nadir: string;
  keyLight: string;
  rimLight: string;
  keyAzimuth?: number;
}): THREE.DataTexture {
  const w = 128;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  const cZenith = hexToRgb01(opts.zenith);
  const cHorizon = hexToRgb01(opts.horizon);
  const cNadir = hexToRgb01(opts.nadir);
  const cKey = hexToRgb01(opts.keyLight);
  const cRim = hexToRgb01(opts.rimLight);
  const keyAz = opts.keyAzimuth ?? 0.28;

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1); // 0 = nadir, 1 = zenith in DataTexture row order
    const phi = (v - 0.5) * Math.PI;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const theta = u * TAU;

      let base =
        v >= 0.5
          ? mix3(cHorizon, cZenith, Math.pow((v - 0.5) * 2, 0.75))
          : mix3(cNadir, cHorizon, Math.pow(v * 2, 1.15));

      // Primary architectural softbox key panel
      const dKey = Math.cos(theta - keyAz * TAU) * Math.cos(phi - 0.36);
      const keyPanel = Math.pow(Math.max(0, dKey), 7) * 0.92;

      // Secondary clerestory specular strip
      const strip =
        Math.exp(-Math.pow((v - 0.74) / 0.06, 2)) *
        Math.pow(Math.max(0, Math.cos(theta - (keyAz + 0.12) * TAU)), 4) *
        0.65;

      // Opposite rim backlight panel
      const dRim = Math.cos(theta - (keyAz + 0.52) * TAU) * Math.cos(phi + 0.08);
      const rimPanel = Math.pow(Math.max(0, dRim), 6) * 0.72;

      const r = clamp01(base[0] + cKey[0] * (keyPanel + strip) + cRim[0] * rimPanel);
      const g = clamp01(base[1] + cKey[1] * (keyPanel + strip) + cRim[1] * rimPanel);
      const b = clamp01(base[2] + cKey[2] * (keyPanel + strip) + cRim[2] * rimPanel);

      const idx = (y * w + x) * 4;
      data[idx] = Math.round(r * 255);
      data[idx + 1] = Math.round(g * 255);
      data[idx + 2] = Math.round(b * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deterministic periodic tangent-space normal map generator for hewn Meleke limestone,
 * hammered foundry cast-bronze, and veined Egyptian calcite-alabaster.
 */
function createProceduralNormalMap(
  kind: "limestone" | "bronze" | "alabaster",
  seed: number
): THREE.DataTexture {
  const size = 128;
  const heights = new Float32Array(size * size);
  const p1 = pr(seed + 1) * TAU;
  const p2 = pr(seed + 2) * TAU;
  const p3 = pr(seed + 3) * TAU;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let hVal = 0;
      if (kind === "limestone") {
        // Sedimentary bedding + mason's comb-chisel diagonal dressing + fossil oolites
        const bedding = Math.sin(TAU * (v * 3 + Math.sin(TAU * u * 2 + p1) * 0.18)) * 0.35;
        const chisel = Math.sin(TAU * (u * 18 + v * 14) + p2) * 0.22;
        const grain =
          Math.sin(TAU * u * 29 + p3) * Math.cos(TAU * v * 31 + p1) * 0.24 +
          Math.sin(TAU * (u * 43 - v * 37) + p2) * 0.14;
        hVal = bedding + chisel + grain;
      } else if (kind === "bronze") {
        // Sand-cast foundry micro-pitting + hammered metalpeen facets
        const peen =
          Math.sin(TAU * u * 7 + p1) * Math.cos(TAU * v * 8 + p2) * 0.42 +
          Math.sin(TAU * (u * 13 + v * 11) + p3) * 0.26;
        const pits =
          Math.pow(0.5 + 0.5 * Math.sin(TAU * u * 27 + p2) * Math.sin(TAU * v * 29 + p1), 3) *
          -0.38;
        const striation = Math.sin(TAU * (u * 5 - v * 22) + p3) * 0.14;
        hVal = peen + pits + striation;
      } else {
        // Smooth polished banded travertine/calcite veins
        const wave = Math.sin(TAU * (v * 4 + Math.sin(TAU * u * 2 + p1) * 0.25)) * 0.45;
        const fineVein = Math.sin(TAU * (v * 11 + Math.cos(TAU * u * 3 + p2) * 0.22)) * 0.2;
        hVal = wave + fineVein;
      }
      heights[y * size + x] = hVal;
    }
  }

  const strength = kind === "bronze" ? 2.4 : kind === "limestone" ? 2.0 : 1.1;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const nx = -dx * invLen * 0.5 + 0.5;
      const ny = -dy * invLen * 0.5 + 0.5;
      const nz = invLen * 0.5 + 0.5;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(nx * 255);
      data[idx + 1] = Math.round(ny * 255);
      data[idx + 2] = Math.round(nz * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deterministic banded Egyptian calcite-alabaster diffuse color texture
 * (#EFE6D4 alabaster cream, #DDA96B subsurface beeswax, #B8644F spikenard amber vein).
 */
function createAlabasterColorMap(seed: number): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const cAlabaster = hexToRgb01("#EFE6D4");
  const cBeeswax = hexToRgb01("#DDA96B");
  const cAmber = hexToRgb01("#B8644F");
  const p1 = pr(seed + 11) * TAU;
  const p2 = pr(seed + 23) * TAU;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp =
        Math.sin(TAU * u * 2 + p1) * 0.11 + Math.cos(TAU * (u * 3 - v * 2) + p2) * 0.05;
      const bandA = 0.5 + 0.5 * Math.sin(TAU * (v * 3.0 + warp));
      const bandB = Math.pow(0.5 + 0.5 * Math.sin(TAU * (v * 7.0 + warp * 1.7) + p2), 4);
      let col = mix3(cAlabaster, cBeeswax, bandA * 0.58);
      col = mix3(col, cAmber, bandB * 0.34);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(col[0] * 255);
      data[idx + 1] = Math.round(col[1] * 255);
      data[idx + 2] = Math.round(col[2] * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ═════════════════════════════════════════════════════════════════════════════
// #07 · DIM-07-Jerusalem-Limestone-Epigraphy
// Warm Daylight Jerusalem Meleke Limestone (#E8DFCC / #F6F2E8 / #45392D / #8F5238)
// Hybrid Normal-Mapped WebGL2 Limestone Slab + <ThreeCanvas> Herodian Ashlar Wing
// Relief Blocks + 1:1 Grazing Sun (8° -> 22° ± 2.5°) Synchronized V-Cut Epigraphy
// ═════════════════════════════════════════════════════════════════════════════

const MELEKE_LIMESTONE_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uLoopT;
uniform vec3 uSunDir;
uniform float uCloudDapple;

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
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.84, 0.54, -0.54, 0.84);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p * 2.04;
    a *= 0.5;
  }
  return v;
}

float stoneHeight(vec2 p, float centerCalm) {
  // Sedimentary Judean Meleke oolitic bedding planes + fine quarry grain
  float bed = fbm(vec2(p.x * 1.45, p.y * 4.2 + 0.25 * fbm(p * 2.1)));
  float pores = fbm(p * 16.0) * 0.22 + noise(p * 42.0) * 0.07;

  // Comb-chisel mason dressing concentrated outside central inscription tablet
  float chiselMask = 1.0 - centerCalm * 0.82;
  float chisel = sin((p.x * 68.0 + p.y * 52.0) + fbm(p * 6.0) * 2.2) * 0.045 * chiselMask;

  // Recessed classical lapidary border groove framing the central tablet
  vec2 boxD = abs(p) - vec2(0.69, 0.37);
  float frameDist = abs(max(boxD.x, boxD.y));
  float vGroove = -0.24 * exp(-pow(frameDist / 0.0085, 2.0));

  return (bed * 0.58 + pores) * (1.0 - centerCalm * 0.46) + chisel + vGroove;
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2((uv.x - 0.5) * aspect * 0.52, uv.y - 0.5);

  // Dress-polished calm zone inside SafeBox for crisp V-groove epigraphy legibility
  float centerCalm = smoothstep(0.64, 0.42, abs(uv.x - 0.5) * 2.0)
                   * smoothstep(0.88, 0.66, abs(uv.y - 0.5) * 2.0);

  float eps = 0.0022;
  float hC = stoneHeight(p, centerCalm);
  float hX = stoneHeight(p + vec2(eps, 0.0), centerCalm);
  float hY = stoneHeight(p + vec2(0.0, eps), centerCalm);

  vec3 normal = normalize(vec3(-(hX - hC) / eps * 0.055, -(hY - hC) / eps * 0.055, 1.0));
  vec3 sunDir = normalize(uSunDir);

  float nDotL = clamp(dot(normal, sunDir), 0.0, 1.0);
  float grazing = clamp(dot(normal.xy, sunDir.xy) * 1.65, -1.0, 1.0);

  // Palette: Meleke Cream #E8DFCC, Quarry Chalk #F6F2E8, V-Groove Shadow #45392D
  vec3 melekeCream = vec3(0.9098, 0.8745, 0.8000);
  vec3 quarryChalk = vec3(0.9647, 0.9490, 0.9098);
  vec3 warmShadow = vec3(0.2706, 0.2235, 0.1765);

  float mineralVar = fbm(p * 2.6 + 3.1);
  vec3 baseStone = mix(melekeCream * 0.965, quarryChalk, mineralVar * 0.48 + 0.18);

  // Gentle cloud-dappled Judean daylight sweep across slab
  float cloudWave = 0.94 + 0.06 * sin(p.x * 2.4 - p.y * 1.7 + uCloudDapple);
  float lit = clamp(0.56 + 0.52 * nDotL + 0.24 * grazing, 0.18, 1.15) * cloudWave;

  vec3 col = mix(mix(warmShadow, baseStone, 0.72), quarryChalk, clamp((lit - 0.58) * 1.35, 0.0, 1.0));
  col = mix(warmShadow * 1.12, col, smoothstep(0.22, 0.68, lit));

  // Soft architectural sun falloff toward lower-right corner & outer ashlar wings
  float sunGrad = 1.0 - 0.11 * ((uv.x - 0.22) * 0.55 + (1.0 - uv.y) * 0.45);
  col *= sunGrad;

  float grainPhase = mod(floor(uLoopT * 30.0 + 1e-4), 30.0);
  float grain = (hash(gl_FragCoord.xy + grainPhase) - 0.5) * 0.012;
  outColor = vec4(clamp(col + grain, 0.0, 1.0), 1.0);
}
`;

interface AshlarCourseSpec {
  id: string;
  pos: [number, number, number];
  size: [number, number, number];
  bossSize: [number, number, number];
  hasCopperClamp: boolean;
  clampYOffset: number;
}

const LimestoneReliefScene: React.FC<{
  sunPos: [number, number, number];
  sunIntensity: number;
}> = ({ sunPos, sunIntensity }) => {
  const { envTex, stoneNormal, courses } = useMemo(() => {
    const env = createStudioEnvTexture({
      zenith: "#F6F2E8",
      horizon: "#E8DFCC",
      nadir: "#8B7963",
      keyLight: "#F6F2E8",
      rimLight: "#C8A882",
      keyAzimuth: 0.36,
    });
    const normal = createProceduralNormalMap("limestone", 701);
    normal.repeat.set(2, 2);

    // Herodian drafted-margin ashlar monolith courses strictly in left & right wings (|x| >= 6.15)
    const list: AshlarCourseSpec[] = [];
    const rows = [
      { y: 2.38, h: 1.52 },
      { y: 0.78, h: 1.56 },
      { y: -0.82, h: 1.52 },
      { y: -2.4, h: 1.48 },
    ];
    rows.forEach((row, rIdx) => {
      const stagger = (rIdx % 2) * 0.34;
      const leftX = -7.85 - stagger * 0.5;
      const rightX = 7.85 + stagger * 0.5;
      const w = 3.45;
      const d = 0.62 + (rIdx % 2) * 0.14;
      list.push({
        id: `L-${rIdx}`,
        pos: [leftX, row.y, -0.18],
        size: [w, row.h, d],
        bossSize: [w - 0.36, row.h - 0.28, d + 0.18],
        hasCopperClamp: rIdx === 1 || rIdx === 2,
        clampYOffset: row.h * 0.5,
      });
      list.push({
        id: `R-${rIdx}`,
        pos: [rightX, row.y, -0.18],
        size: [w, row.h, d],
        bossSize: [w - 0.36, row.h - 0.28, d + 0.18],
        hasCopperClamp: rIdx === 1 || rIdx === 2,
        clampYOffset: row.h * 0.5,
      });
    });

    return { envTex: env, stoneNormal: normal, courses: list };
  }, []);

  useEffect(() => {
    return () => {
      envTex.dispose();
      stoneNormal.dispose();
    };
  }, [envTex, stoneNormal]);

  return (
    <>
      <primitive object={envTex} attach="environment" />
      <ambientLight color="#E8DFCC" intensity={0.78} />
      <hemisphereLight args={["#F6F2E8", "#6B5A48", 0.65]} />
      <directionalLight position={sunPos} color="#F6F2E8" intensity={sunIntensity} />
      <directionalLight position={[6.5, -3.2, 4.0]} color="#D6C6AC" intensity={0.42} />

      {/* Architectural Herodian Ashlar Courses & Patinated Copper Dovetail Clamps in Outer Wings */}
      {courses.map((c) => {
        const isLeft = c.pos[0] < 0;
        const innerEdgeX = isLeft ? c.pos[0] + c.size[0] * 0.5 : c.pos[0] - c.size[0] * 0.5;
        return (
          <group key={c.id}>
            {/* Drafted ashlar margin block */}
            <mesh position={c.pos}>
              <boxGeometry args={c.size} />
              <meshStandardMaterial
                color="#DED3BC"
                roughness={0.86}
                metalness={0.04}
                normalMap={stoneNormal}
                normalScale={NSCALE_085}
              />
            </mesh>
            {/* Raised Herodian dressed stone boss */}
            <mesh position={[c.pos[0], c.pos[1], c.pos[2] + 0.04]}>
              <boxGeometry args={c.bossSize} />
              <meshStandardMaterial
                color="#EAE1CE"
                roughness={0.78}
                metalness={0.03}
                normalMap={stoneNormal}
                normalScale={NSCALE_065}
              />
            </mesh>
            {/* Patinated copper (#8F5238) Roman mason's tenon inlay at inner architectural plumb joint */}
            {c.hasCopperClamp && (
              <mesh
                position={[
                  isLeft ? innerEdgeX - 0.42 : innerEdgeX + 0.42,
                  c.pos[1] + c.clampYOffset,
                  c.pos[2] + c.size[2] * 0.5 + 0.11,
                ]}
              >
                <boxGeometry args={[0.48, 0.085, 0.06]} />
                <meshStandardMaterial
                  color="#8F5238"
                  roughness={0.42}
                  metalness={0.78}
                  envMapIntensity={1.15}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Vertical Chiseled Cornerstone Plumb Pilasters framing the outer wing edges (x = ±6.02) */}
      {[-6.02, 6.02].map((px, idx) => (
        <group key={idx} position={[px, 0, -0.05]}>
          <mesh>
            <boxGeometry args={[0.16, 6.45, 0.44]} />
            <meshStandardMaterial
              color="#E8DFCC"
              roughness={0.76}
              metalness={0.04}
              normalMap={stoneNormal}
            />
          </mesh>
          <mesh position={[px < 0 ? 0.09 : -0.09, 0, 0.16]}>
            <boxGeometry args={[0.035, 5.6, 0.08]} />
            <meshStandardMaterial color="#8F5238" roughness={0.38} metalness={0.82} />
          </mesh>
        </group>
      ))}
    </>
  );
};

export const Dim07JerusalemLimestoneEpigraphy: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t, sec } = useTimeline();

  // Grazing directional sun sweeps 8° -> 22° over 0–2.4s, then ±2.5° periodic cloud-dappled breath
  const sweepP = easeInOutCubic(clamp01(sec / 2.4));
  const breathFade = smoothstepJS(0.9, 2.5, sec);
  const cloudBreathDeg = Math.sin(TAU * t) * 2.5 * breathFade;
  const elevationDeg = 8 + 14 * sweepP + cloudBreathDeg;
  const elevRad = (elevationDeg * Math.PI) / 180;

  // Raking sun azimuth from upper-left Judean morning sky
  const azimuthRad = (-38 + Math.cos(TAU * t) * 4 * breathFade) * (Math.PI / 180);
  const horiz = Math.cos(elevRad);
  const sunDirX = -Math.cos(azimuthRad) * horiz;
  const sunDirY = -Math.sin(azimuthRad) * horiz;
  const sunDirZ = Math.sin(elevRad);

  // 3D directional light position matching exact sun ray vector
  const sunPos: [number, number, number] = [sunDirX * 14, sunDirY * 14, sunDirZ * 14];
  const sunIntensity = 2.45 + 0.22 * Math.sin(TAU * t);

  // 1:1 synchronized chiseled 60° V-groove shadow vector on DOM Roman lapidary epigraphy:
  // Lower grazing angle (8°) -> longer dramatic V-cut groove shadow; higher sun (22°) -> tighter cut.
  const grooveDepthPx = interpolate(elevationDeg, [7, 25], [5.4, 2.35], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shadowDx = -sunDirX * grooveDepthPx;
  const shadowDy = sunDirY * grooveDepthPx;

  const vCutHeadlineShadow = [
    `${(-shadowDx * 0.42).toFixed(2)}px ${(-shadowDy * 0.42).toFixed(2)}px 0px #F6F2E8`,
    `${(shadowDx * 0.45).toFixed(2)}px ${(shadowDy * 0.45).toFixed(2)}px 0px #33291F`,
    `${shadowDx.toFixed(2)}px ${shadowDy.toFixed(2)}px 1.5px rgba(45, 34, 24, 0.62)`,
    `${(shadowDx * 1.45).toFixed(2)}px ${(shadowDy * 1.45).toFixed(2)}px 5px rgba(69, 57, 45, 0.26)`,
  ].join(", ");

  const vCutSubtleShadow = [
    `${(-shadowDx * 0.32).toFixed(2)}px ${(-shadowDy * 0.32).toFixed(2)}px 0px #F6F2E8`,
    `${(shadowDx * 0.55).toFixed(2)}px ${(shadowDy * 0.55).toFixed(2)}px 1px rgba(69, 57, 45, 0.32)`,
  ].join(", ");

  const ruleExpand = easeOutExpo(clamp01((frame - 6) / 38));
  const bodyReveal = easeOutCubic(clamp01((frame - 22) / 32));

  const shaderUniforms = useMemo(
    () => ({
      uSunDir: [sunDirX, sunDirY, sunDirZ],
      uCloudDapple: TAU * t,
    }),
    [sunDirX, sunDirY, sunDirZ, t]
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#E8DFCC", overflow: "hidden" }}>
      {/* Layer 1: Normal-mapped Jerusalem Meleke Limestone Slab relit in real time */}
      <ShaderStage fragmentShader={MELEKE_LIMESTONE_SHADER} uniforms={shaderUniforms} />

      {/* Layer 2: Live <ThreeCanvas> Herodian Ashlar Relief Blocks in Left/Right Outer Wings */}
      <ThreeCanvas
        width={WALL_W}
        height={WALL_H}
        camera={{ position: [0, 0, 11.5], fov: 34, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: true }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <LimestoneReliefScene sunPos={sunPos} sunIntensity={sunIntensity} />
      </ThreeCanvas>

      {/* Subtle warm grazing daylight edge wash */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 62% 76% at 48% 48%, rgba(246, 242, 232, 0.18) 0%, rgba(69, 57, 45, 0.14) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Layer 3: Roman Lapidary ZODIAK & Polytonic Greek Epigraphy inside Sample SafeBox */}
      <SafeBox showGuides={showGuides} style={{ padding: "24px 44px" }}>
        {/* Patinated Copper Reference Kicker (>= 22px) */}
        <BaselineGlide delay={2} duration={24}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
              marginBottom: 14,
            }}
          >
            <span
              style={{
                width: 44 * ruleExpand,
                height: 2,
                backgroundColor: "#8F5238",
                display: "inline-block",
              }}
            />
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.ZODIAK,
                fontVariationSettings: '"wght" 600',
                fontWeight: 600,
                fontSize: 22,
                lineHeight: 1.15,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: "#8F5238",
                textShadow: "0 1px 0 #F6F2E8",
              }}
            >
              ISAIAH 28:16 · 1 PETER 2:4–6
            </span>
            <span
              style={{
                width: 44 * ruleExpand,
                height: 2,
                backgroundColor: "#8F5238",
                display: "inline-block",
              }}
            />
          </div>
        </BaselineGlide>

        {/* Original Polytonic Greek Chiseled Word Study: ἀκρογωνιαῖος */}
        <BaselineGlide delay={8} duration={26}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginBottom: 18,
            }}
          >
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GREEK,
                fontWeight: 700,
                fontSize: 42,
                lineHeight: 1.14,
                letterSpacing: "0.04em",
                color: "#45392D",
                textShadow: vCutHeadlineShadow,
              }}
            >
              ἀκρογωνιαῖος
            </div>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.ZODIAK,
                fontStyle: "italic",
                fontVariationSettings: '"wght" 500',
                fontWeight: 500,
                fontSize: 22,
                lineHeight: 1.25,
                letterSpacing: "0.06em",
                color: "#8F5238",
                marginTop: 4,
              }}
            >
              akrogōniaios — chief cornerstone of the sanctuary
            </div>
          </div>
        </BaselineGlide>

        {/* Incised Patinated Copper Plumb Divider */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            marginBottom: 20,
            opacity: clamp01(ruleExpand * 1.2),
          }}
        >
          <div
            style={{
              width: 180 * ruleExpand,
              height: 1.5,
              background: "linear-gradient(90deg, transparent 0%, #8F5238 100%)",
            }}
          />
          <div
            style={{
              width: 8,
              height: 8,
              transform: "rotate(45deg)",
              backgroundColor: "#8F5238",
              boxShadow: "1px 1px 0 #F6F2E8",
            }}
          />
          <div
            style={{
              width: 180 * ruleExpand,
              height: 1.5,
              background: "linear-gradient(90deg, #8F5238 0%, transparent 100%)",
            }}
          />
        </div>

        {/* Monumental Roman Lapidary ZODIAK V-Cut Inscription (58px–64px, +0.09em tracking) */}
        <BaselineGlide delay={13} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ZODIAK,
              fontVariationSettings: '"wght" 600',
              fontWeight: 600,
              fontSize: 64,
              lineHeight: 1.1,
              letterSpacing: "0.09em",
              paddingLeft: "0.09em",
              textTransform: "uppercase",
              color: "#45392D",
              textShadow: vCutHeadlineShadow,
            }}
          >
            A CORNERSTONE
          </div>
        </BaselineGlide>

        <BaselineGlide delay={18} duration={30}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ZODIAK,
              fontVariationSettings: '"wght" 600',
              fontWeight: 600,
              fontSize: 58,
              lineHeight: 1.12,
              letterSpacing: "0.09em",
              paddingLeft: "0.09em",
              textTransform: "uppercase",
              color: "#45392D",
              textShadow: vCutHeadlineShadow,
              marginTop: 6,
              marginBottom: 22,
            }}
          >
            CHOSEN <span style={{ color: "#8F5238" }}>AND</span> PRECIOUS
          </div>
        </BaselineGlide>

        {/* Verbatim Supporting Scripture Body (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.ZODIAK,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 460',
            fontWeight: 460,
            fontSize: 31,
            lineHeight: 1.34,
            color: "#45392D",
            maxWidth: 860,
            textShadow: vCutSubtleShadow,
            opacity: bodyReveal,
            transform: `translateY(${(1 - bodyReveal) * 14}px)`,
          }}
        >
          “Behold, I am laying in Zion a stone, a cornerstone chosen and precious, and whoever
          believes in him will not be put to shame.”
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// #08 · DIM-08-Solomonic-Armillary-Rings
// Crushed Lapis Lazuli #0D213B · Phosphor-Bronze #A88346 · Verdigris #3B7A6C
// Specular Brass #F0D596 · Vellum Ivory #F3ECDC
// 5 Nested 3D TorusGeometry Armillary Rings + Instanced Vernier Degree Ticks
// ═════════════════════════════════════════════════════════════════════════════

interface ArmillaryRingSpec {
  radius: number;
  tube: number;
  tickCount: number;
  color: string;
  innerColor: string;
  metalness: number;
  roughness: number;
  startEuler: [number, number, number];
  alignedEuler: [number, number, number];
  harmonicSpin: number;
  delayFrames: number;
}

const ARMILLARY_RINGS: ArmillaryRingSpec[] = [
  {
    radius: 7.72,
    tube: 0.115,
    tickCount: 120,
    color: "#A88346",
    innerColor: "#3B7A6C",
    metalness: 0.9,
    roughness: 0.28,
    startEuler: [0.88, -0.64, 0.42],
    alignedEuler: [0.14, 0.08, 0.0],
    harmonicSpin: 1,
    delayFrames: 0,
  },
  {
    radius: 7.16,
    tube: 0.095,
    tickCount: 96,
    color: "#F0D596",
    innerColor: "#A88346",
    metalness: 0.93,
    roughness: 0.22,
    startEuler: [-1.12, 0.78, -0.55],
    alignedEuler: [-0.22, -0.18, 0.06],
    harmonicSpin: -1,
    delayFrames: 3,
  },
  {
    radius: 6.62,
    tube: 0.105,
    tickCount: 90,
    color: "#A88346",
    innerColor: "#3B7A6C",
    metalness: 0.88,
    roughness: 0.31,
    startEuler: [1.34, 0.92, -0.74],
    alignedEuler: [0.38, 0.26, -0.08],
    harmonicSpin: 1,
    delayFrames: 6,
  },
  {
    radius: 6.08,
    tube: 0.085,
    tickCount: 72,
    color: "#3B7A6C",
    innerColor: "#F0D596",
    metalness: 0.62,
    roughness: 0.42,
    startEuler: [-0.96, -1.08, 0.68],
    alignedEuler: [-0.46, 0.32, 0.12],
    harmonicSpin: -2,
    delayFrames: 8,
  },
  {
    radius: 5.54,
    tube: 0.092,
    tickCount: 72,
    color: "#F0D596",
    innerColor: "#A88346",
    metalness: 0.94,
    roughness: 0.2,
    startEuler: [1.18, -0.86, -0.62],
    alignedEuler: [0.24, -0.34, 0.0],
    harmonicSpin: 2,
    delayFrames: 10,
  },
];

const ArmillaryRingAssembly: React.FC<{
  spec: ArmillaryRingSpec;
  rotation: [number, number, number];
  axialSpin: number;
  bronzeNormal: THREE.DataTexture;
}> = ({ spec, rotation, axialSpin, bronzeNormal }) => {
  // Pre-build InstancedMesh vernier degree ticks synchronously in useMemo so frame 0 renders every tick
  const { tickMesh, tickGeo, tickMat } = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.026, 0.16, 0.048);
    const mat = new THREE.MeshStandardMaterial({
      color: "#F0D596",
      metalness: 0.94,
      roughness: 0.22,
      envMapIntensity: 1.35,
    });
    const im = new THREE.InstancedMesh(geo, mat, spec.tickCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < spec.tickCount; i++) {
      const ang = (i / spec.tickCount) * TAU;
      const isMajor = i % 10 === 0;
      const isMedium = i % 5 === 0;
      const radialR = spec.radius + spec.tube * 0.88;
      dummy.position.set(Math.cos(ang) * radialR, Math.sin(ang) * radialR, 0);
      dummy.rotation.set(0, 0, ang - Math.PI * 0.5);
      dummy.scale.set(
        isMajor ? 1.55 : 1.0,
        isMajor ? 1.65 : isMedium ? 1.25 : 0.82,
        isMajor ? 1.35 : 1.0
      );
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    return { tickMesh: im, tickGeo: geo, tickMat: mat };
  }, [spec.radius, spec.tickCount, spec.tube]);

  useEffect(() => {
    return () => {
      tickGeo.dispose();
      tickMat.dispose();
    };
  }, [tickGeo, tickMat]);

  return (
    <group rotation={rotation}>
      <group rotation={[0, 0, axialSpin]}>
        {/* Outer Engraved Phosphor-Bronze / Specular Brass Armillary Torus */}
        <mesh>
          <torusGeometry args={[spec.radius, spec.tube, 24, 160]} />
          <meshStandardMaterial
            color={spec.color}
            metalness={spec.metalness}
            roughness={spec.roughness}
            normalMap={bronzeNormal}
            normalScale={NSCALE_035}
            envMapIntensity={1.35}
          />
        </mesh>

        {/* Recessed Oxidized Verdigris / Brass Patina Inner Channel Ring */}
        <mesh>
          <torusGeometry args={[spec.radius - spec.tube * 0.78, spec.tube * 0.36, 16, 140]} />
          <meshStandardMaterial
            color={spec.innerColor}
            metalness={0.72}
            roughness={0.38}
            envMapIntensity={1.15}
          />
        </mesh>

        {/* Instanced Vernier Degree Graduation Ticks */}
        <primitive object={tickMesh} />

        {/* Gimbal Trunnion Finials at Cardinal Meridian Quadrants */}
        {[0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((ang, qIdx) => (
          <mesh
            key={qIdx}
            position={[Math.cos(ang) * spec.radius, Math.sin(ang) * spec.radius, 0]}
            rotation={[0, 0, ang]}
          >
            <cylinderGeometry args={[spec.tube * 1.35, spec.tube * 1.35, spec.tube * 2.5, 16]} />
            <meshStandardMaterial
              color="#F0D596"
              metalness={0.95}
              roughness={0.2}
              envMapIntensity={1.4}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};

const SolomonicArmillaryScene: React.FC = () => {
  const { frame, fps, t } = useTimeline();

  const { envTex, bronzeNormal } = useMemo(() => {
    const env = createStudioEnvTexture({
      zenith: "#244875",
      horizon: "#0D213B",
      nadir: "#06101E",
      keyLight: "#F0D596",
      rimLight: "#3B7A6C",
      keyAzimuth: 0.18,
    });
    const norm = createProceduralNormalMap("bronze", 808);
    norm.repeat.set(8, 2);
    return { envTex: env, bronzeNormal: norm };
  }, []);

  useEffect(() => {
    return () => {
      envTex.dispose();
      bronzeNormal.dispose();
    };
  }, [envTex, bronzeNormal]);

  // Equatorial colure band settle (heavy mass: 1.8 spring into 0° meridian alignment by 2.8s = 84f)
  const colureSettle = spring({
    frame,
    fps,
    config: { mass: 1.8, damping: 24, stiffness: 70 },
    durationInFrames: 84,
  });

  return (
    <>
      <primitive object={envTex} attach="environment" />
      <ambientLight color="#1C3A63" intensity={0.75} />
      <directionalLight position={[-8.5, 5.5, 8.0]} color="#F0D596" intensity={2.75} />
      <directionalLight position={[9.0, -3.5, 6.5]} color="#3B7A6C" intensity={1.45} />
      <pointLight position={[-6.8, 0.5, 4.5]} color="#F0D596" intensity={26} distance={18} decay={2} />
      <pointLight position={[6.8, -0.5, 4.5]} color="#A88346" intensity={24} distance={18} decay={2} />

      <group position={[0, 0, -0.35]}>
        {/* 5 Nested 3D Gimbaled Phosphor-Bronze Armillary Rings */}
        {ARMILLARY_RINGS.map((spec, idx) => {
          const s = spring({
            frame: Math.max(0, frame - spec.delayFrames),
            fps,
            config: { mass: 1.8, damping: 23, stiffness: 68 },
            durationInFrames: Math.max(1, 84 - spec.delayFrames),
          });

          // Gentle integer-harmonic sidereal counter-rotation (strictly periodic TAU * t)
          const siderealTilt = Math.sin(TAU * t + idx * 1.1) * 0.045;
          const rx =
            spec.startEuler[0] + (spec.alignedEuler[0] - spec.startEuler[0]) * s + siderealTilt;
          const ry =
            spec.startEuler[1] +
            (spec.alignedEuler[1] - spec.startEuler[1]) * s +
            Math.cos(TAU * t + idx * 0.8) * 0.04;
          const rz = spec.startEuler[2] + (spec.alignedEuler[2] - spec.startEuler[2]) * s;

          // True periodic axial rotation around each ring's own polar axis
          const axialSpin = (TAU * t * spec.harmonicSpin) / 6;

          return (
            <ArmillaryRingAssembly
              key={idx}
              spec={spec}
              rotation={[rx, ry, rz]}
              axialSpin={axialSpin}
              bronzeNormal={bronzeNormal}
            />
          );
        })}

        {/* Outer-Wing Meridian & Solstitial Colure Bands (framed outside SafeBox text corridor) */}
        <group
          rotation={[
            0.96 + (0.32 - 0.96) * colureSettle + Math.sin(TAU * t) * 0.03,
            (1 - colureSettle) * 0.42 - 0.24 + Math.cos(TAU * t) * 0.03,
            0.12,
          ]}
        >
          <mesh>
            <torusGeometry args={[7.42, 0.055, 16, 140]} />
            <meshStandardMaterial
              color="#A88346"
              metalness={0.9}
              roughness={0.26}
              envMapIntensity={1.3}
            />
          </mesh>
        </group>

        <group
          rotation={[
            (1 - colureSettle) * -0.52 - 0.28,
            0.78 + (0.26 - 0.78) * colureSettle + Math.sin(TAU * t) * 0.025,
            -0.08,
          ]}
        >
          <mesh>
            <torusGeometry args={[6.88, 0.052, 16, 140]} />
            <meshStandardMaterial
              color="#3B7A6C"
              metalness={0.68}
              roughness={0.36}
              envMapIntensity={1.2}
            />
          </mesh>
        </group>
      </group>
    </>
  );
};

export const Dim08SolomonicArmillaryRings: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();

  // Foreground optical depth-of-field bokeh rings drifting gently in far left/right outer wings
  const wingBokehRings = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const isLeft = i % 2 === 0;
        const baseX = isLeft ? 48 + pr(810 + i) * 240 : WALL_W - 288 + pr(810 + i) * 240;
        const baseY = 65 + pr(830 + i) * (WALL_H - 130);
        const radius = 26 + pr(850 + i) * 58;
        const phase = pr(870 + i) * TAU;
        const isBrass = i % 3 !== 0;
        return { baseX, baseY, radius, phase, isBrass };
      }),
    []
  );

  const meridianLockP = easeOutExpo(clamp01((frame - 18) / 48));
  const subReveal = easeOutCubic(clamp01((frame - 26) / 32));

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 84% 94% at 50% 50%, #122B4D 0%, #0D213B 54%, #071324 100%)",
        overflow: "hidden",
      }}
    >
      {/* Subtle Celestial Astrolabe Coordinate Etching in Outer Wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, opacity: 0.22, pointerEvents: "none" }}
      >
        <circle
          cx={WALL_W / 2}
          cy={WALL_H / 2}
          r={690}
          fill="none"
          stroke="#A88346"
          strokeWidth={1}
          strokeDasharray="3 9"
        />
        <circle
          cx={WALL_W / 2}
          cy={WALL_H / 2}
          r={790}
          fill="none"
          stroke="#3B7A6C"
          strokeWidth={1}
        />
        <line
          x1={56}
          y1={WALL_H / 2}
          x2={395}
          y2={WALL_H / 2}
          stroke="#F0D596"
          strokeWidth={1}
          opacity={0.55}
        />
        <line
          x1={WALL_W - 395}
          y1={WALL_H / 2}
          x2={WALL_W - 56}
          y2={WALL_H / 2}
          stroke="#F0D596"
          strokeWidth={1}
          opacity={0.55}
        />
      </svg>

      {/* Layer 2: Real <ThreeCanvas> 5-Ring Gimbaled Phosphor-Bronze Armillary Sphere */}
      <ThreeCanvas
        width={WALL_W}
        height={WALL_H}
        camera={{ position: [0, 0, 11.5], fov: 34, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: true }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <SolomonicArmillaryScene />
      </ThreeCanvas>

      {/* Layer 3: Foreground Optical Bokeh Rings in Far Wings + Darkened Lapis SafeBox Vignette */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {wingBokehRings.map((b, i) => {
          const dx = Math.sin(TAU * t + b.phase) * 18;
          const dy = Math.cos(TAU * t + b.phase * 1.2) * 14;
          const col = b.isBrass ? "240, 213, 150" : "59, 122, 108";
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: b.baseX + dx - b.radius,
                top: b.baseY + dy - b.radius,
                width: b.radius * 2,
                height: b.radius * 2,
                borderRadius: "50%",
                border: `2px solid rgba(${col}, 0.24)`,
                background: `radial-gradient(circle, rgba(${col}, 0.02) 45%, rgba(${col}, 0.15) 84%, rgba(${col}, 0) 100%)`,
                filter: "blur(5.5px)",
                mixBlendMode: "screen",
              }}
            />
          );
        })}
      </div>

      {/* Soft Crushed Lapis Lazuli SafeBox Vignette ensuring > 12:1 center typography legibility */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 38% 54% at 50% 50%, rgba(9, 24, 45, 0.95) 0%, rgba(13, 33, 59, 0.84) 58%, rgba(13, 33, 59, 0.0) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Layer 4: GAMBETTA + Gold MetallicFoilText + GEIST_MONO inside SafeBox */}
      <SafeBox showGuides={showGuides} style={{ padding: "28px 46px" }}>
        {/* Monospace Astrolabe Kicker (>= 22px) */}
        <MaskedLine delay={3} duration={26} distance={24}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 22,
              lineHeight: 1.2,
              letterSpacing: "0.17em",
              textTransform: "uppercase",
              color: "#F0D596",
              marginBottom: 18,
            }}
          >
            04° B.C. <span style={{ color: "#3B7A6C" }}>·</span> MERIDIAN 00°00&apos;{" "}
            <span style={{ color: "#3B7A6C" }}>·</span> GALATIANS 4:4
          </div>
        </MaskedLine>

        {/* Vernier Meridian Alignment Hairline */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            marginBottom: 24,
            opacity: meridianLockP,
          }}
        >
          <div
            style={{
              width: 140 * meridianLockP,
              height: 1,
              background: "linear-gradient(90deg, transparent, #A88346)",
            }}
          />
          <div
            style={{
              width: 9,
              height: 9,
              borderRadius: "50%",
              border: "1.5px solid #F0D596",
              backgroundColor: "#3B7A6C",
            }}
          />
          <div
            style={{
              width: 140 * meridianLockP,
              height: 1,
              background: "linear-gradient(90deg, #A88346, transparent)",
            }}
          />
        </div>

        {/* GAMBETTA (wght 500 + true italic) + Gold MetallicFoilText Headline (60px) */}
        <BaselineGlide delay={10} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GAMBETTA,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 60,
              lineHeight: 1.18,
              color: "#F3ECDC",
              maxWidth: 940,
              textShadow: "0 8px 28px rgba(5, 14, 28, 0.75)",
            }}
          >
            “When the{" "}
            <span style={{ fontStyle: "italic", fontVariationSettings: '"wght" 600' }}>
              <MetallicFoilText metal="gold">fullness of time</MetallicFoilText>
            </span>
          </div>
        </BaselineGlide>

        <BaselineGlide delay={16} duration={30}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GAMBETTA,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 60,
              lineHeight: 1.18,
              color: "#F3ECDC",
              maxWidth: 940,
              marginBottom: 24,
              textShadow: "0 8px 28px rgba(5, 14, 28, 0.75)",
            }}
          >
            had come, God sent forth{" "}
            <em style={{ fontStyle: "italic", color: "#F0D596" }}>his Son.</em>”
          </div>
        </BaselineGlide>

        {/* Supporting Companion Scripture (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.GAMBETTA,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 450',
            fontWeight: 450,
            fontSize: 31,
            lineHeight: 1.36,
            color: "#D8CEB8",
            maxWidth: 830,
            marginBottom: 20,
            opacity: subReveal,
            transform: `translateY(${(1 - subReveal) * 14}px)`,
          }}
        >
          “For everything there is a season, and a time for every matter under heaven.”
        </div>

        {/* Bottom Astrolabe Reference Tag (>= 22px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontVariationSettings: '"wght" 500',
            fontWeight: 500,
            fontSize: 22,
            lineHeight: 1.2,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            color: "#A88346",
            opacity: subReveal,
          }}
        >
          ECCLESIASTES 3:1 <span style={{ color: "#3B7A6C" }}>·</span> SOVEREIGN EPOCH FULFILLED
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// #09 · DIM-09-Bronze-Crown-Macro-Bokeh
// Patinated Foundry Bronze #2B221B · Dried Oxblood Glaze #591612
// Tarnished Brass Specular #BFA06D · Golgotha Ash-Bone #DDD7CC · Foundry Void #0F0E0D
// 85mm T1.3 2.0x Anamorphic Macro Braided Cast-Bronze Crown + Rack Focus (14px -> 0px)
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Builds a tapered curved 3D cast-bronze thorn spike along a CatmullRomCurve3
 * so every thorn has a wide organic collar tapering cleanly to a needle-sharp tip.
 */
function buildTaperedThornGeometry(
  curve: THREE.CatmullRomCurve3,
  baseRadius: number,
  lengthSegs = 22,
  radialSegs = 12
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(lengthSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= lengthSegs; i++) {
    const u = i / lengthSegs;
    const pt = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Sculptural concave foundry taper to razor tip
    const r = baseRadius * Math.pow(1 - u, 1.35) + 0.004 * (1 - u);

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * TAU;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const nx = cosT * N.x + sinT * B.x;
      const ny = cosT * N.y + sinT * B.y;
      const nz = cosT * N.z + sinT * B.z;

      positions.push(pt.x + r * nx, pt.y + r * ny, pt.z + r * nz);
      normals.push(nx, ny, nz);
      uvs.push(v, u);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const BronzeCrownMacroScene: React.FC<{ dollyT: number; loopT: number }> = ({
  dollyT,
  loopT,
}) => {
  const { envTex, bronzeNormal, branchGeoA, branchGeoB, thornGeos } = useMemo(() => {
    const env = createStudioEnvTexture({
      zenith: "#3C2D22",
      horizon: "#1B1512",
      nadir: "#0F0E0D",
      keyLight: "#BFA06D",
      rimLight: "#591612",
      keyAzimuth: 0.14,
    });
    const norm = createProceduralNormalMap("bronze", 909);
    norm.repeat.set(10, 3);

    // Two sculptural braided cast-bronze crown arcs strictly in left wing (x_world ∈ [-8.35, -5.75] => x_px ≈ 118..378)
    const ptsA: THREE.Vector3[] = [];
    const ptsB: THREE.Vector3[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const ang = (s - 0.5) * 2.15; // Sweeping crown arc vertically across left wing
      const arcX = -8.35 + Math.cos(ang) * 1.95;
      const arcY = Math.sin(ang) * 3.45;
      const braidTwist = s * TAU * 2.5;
      const rBraid = 0.21;

      ptsA.push(
        new THREE.Vector3(
          arcX + Math.cos(braidTwist) * rBraid,
          arcY + Math.sin(braidTwist) * 0.08,
          Math.sin(braidTwist) * rBraid
        )
      );
      ptsB.push(
        new THREE.Vector3(
          arcX + Math.cos(braidTwist + Math.PI) * rBraid * 0.92,
          arcY - Math.sin(braidTwist) * 0.08,
          Math.sin(braidTwist + Math.PI) * rBraid * 0.92
        )
      );
    }

    const curveA = new THREE.CatmullRomCurve3(ptsA);
    const curveB = new THREE.CatmullRomCurve3(ptsB);
    const gA = new THREE.TubeGeometry(curveA, 128, 0.135, 20, false);
    const gB = new THREE.TubeGeometry(curveB, 128, 0.112, 20, false);

    // 15 sculptural cast-bronze thorns radiating from the braided stems (two hero macro thorn tips near x ≈ -6.35 => x_px ≈ 318!)
    const thorns: THREE.BufferGeometry[] = [];
    const thornCount = 15;
    for (let k = 0; k < thornCount; k++) {
      const u = 0.09 + (k / (thornCount - 1)) * 0.82;
      const srcCurve = k % 2 === 0 ? curveA : curveB;
      const root = srcCurve.getPointAt(u);
      const tangent = srcCurve.getTangentAt(u).normalize();

      // Outward radial direction biased toward right/camera for dramatic macro silhouette in left wing
      const sideSign = k % 3 === 0 ? -0.65 : 1.0;
      const outDir = new THREE.Vector3(
        0.78 * sideSign + (pr(920 + k) - 0.5) * 0.25,
        (pr(940 + k) - 0.5) * 0.52,
        0.42 + (pr(960 + k) - 0.5) * 0.45
      ).normalize();

      // Keep every thorn tip strictly left of x = -5.58 (x_px <= 394, safely clear of 437px SafeBox)
      const isHeroMacro = k === 6 || k === 8;
      const len = isHeroMacro ? 1.05 : 0.62 + pr(980 + k) * 0.36;
      const mid = root
        .clone()
        .addScaledVector(outDir, len * 0.52)
        .addScaledVector(tangent, len * 0.16);
      const tip = root
        .clone()
        .addScaledVector(outDir, len)
        .addScaledVector(tangent, len * 0.34);

      mid.x = Math.min(mid.x, -5.66);
      tip.x = Math.min(tip.x, -5.56);

      const thornCurve = new THREE.CatmullRomCurve3([root, mid, tip]);
      thorns.push(buildTaperedThornGeometry(thornCurve, isHeroMacro ? 0.115 : 0.088));
    }

    return {
      envTex: env,
      bronzeNormal: norm,
      branchGeoA: gA,
      branchGeoB: gB,
      thornGeos: thorns,
    };
  }, []);

  useEffect(() => {
    return () => {
      envTex.dispose();
      bronzeNormal.dispose();
      branchGeoA.dispose();
      branchGeoB.dispose();
      thornGeos.forEach((g) => g.dispose());
    };
  }, [envTex, bronzeNormal, branchGeoA, branchGeoB, thornGeos]);

  // 12mm virtual macro dolly arc + subtle periodic specular breath
  const dollyX = (1 - dollyT) * -0.18 + Math.sin(TAU * loopT) * 0.045;
  const dollyY = (1 - dollyT) * 0.08 + Math.cos(TAU * loopT) * 0.035;
  const rotY = 0.08 + dollyT * 0.11 + Math.sin(TAU * loopT) * 0.032;

  return (
    <>
      <primitive object={envTex} attach="environment" />
      <ambientLight color="#2B221B" intensity={0.55} />
      {/* Tarnished Brass (#BFA06D) grazing key rim light */}
      <directionalLight position={[-2.2, 4.8, 6.2]} color="#BFA06D" intensity={3.35} />
      {/* Dried Oxblood Glaze (#591612) dramatic underside foundry backlight */}
      <directionalLight position={[-9.5, -3.8, -2.5]} color="#8C251E" intensity={2.4} />
      <pointLight
        position={[-5.4, 0.6, 3.2]}
        color="#BFA06D"
        intensity={22}
        distance={12}
        decay={2}
      />
      <pointLight
        position={[-7.6, -1.4, 2.2]}
        color="#591612"
        intensity={28}
        distance={14}
        decay={2}
      />

      <group position={[dollyX, dollyY, 0.15]} rotation={[0.03, rotY, -0.04]}>
        {/* Primary Patinated Foundry Bronze Branch */}
        <mesh geometry={branchGeoA}>
          <meshPhysicalMaterial
            color="#3A2D23"
            metalness={0.89}
            roughness={0.33}
            clearcoat={0.28}
            clearcoatRoughness={0.42}
            normalMap={bronzeNormal}
            normalScale={NSCALE_075}
            envMapIntensity={1.4}
          />
        </mesh>

        {/* Intertwined Oxblood-Glazed Cast-Bronze Secondary Branch */}
        <mesh geometry={branchGeoB}>
          <meshPhysicalMaterial
            color="#2B221B"
            emissive="#591612"
            emissiveIntensity={0.14}
            metalness={0.86}
            roughness={0.38}
            clearcoat={0.34}
            clearcoatRoughness={0.36}
            normalMap={bronzeNormal}
            normalScale={NSCALE_085}
            envMapIntensity={1.3}
          />
        </mesh>

        {/* Sculptural Tapered Cast-Bronze Thorns with Tarnished Brass Specular Tips */}
        {thornGeos.map((geo, idx) => (
          <mesh key={idx} geometry={geo}>
            <meshPhysicalMaterial
              color={idx === 6 || idx === 8 ? "#6E583B" : "#433427"}
              metalness={0.92}
              roughness={idx === 6 || idx === 8 ? 0.23 : 0.29}
              clearcoat={0.25}
              normalMap={bronzeNormal}
              normalScale={NSCALE_045}
              envMapIntensity={1.55}
            />
          </mesh>
        ))}
      </group>
    </>
  );
};

/**
 * Procedural 2.0x Vertical-Oval Anamorphic Aperture Bokeh Layer (85mm T1.3 squeeze = 2.0x).
 * Concentrated strictly in the outer wings so center SafeBox remains calm Foundry Void.
 */
const AnamorphicWingBokehCanvas: React.FC<{ dollyT: number; loopT: number }> = ({
  dollyT,
  loopT,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const discs = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const inLeft = i < 16;
        const x = inLeft
          ? 38 + pr(9100 + i) * 355
          : WALL_W - 395 + pr(9100 + i) * 355;
        const y = 45 + pr(9200 + i) * (WALL_H - 90);
        const rx = 11 + Math.pow(pr(9300 + i), 1.6) * 28;
        const ry = rx * 2.0; // Authentic 2.0x anamorphic vertical oval squeeze
        const isBrass = pr(9400 + i) > 0.46;
        const depth = 0.35 + pr(9500 + i) * 0.65;
        const phase = pr(9600 + i) * TAU;
        return { x, y, rx, ry, isBrass, depth, phase };
      }),
    []
  );

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WALL_W, WALL_H);

    for (const d of discs) {
      const shiftX = (1 - dollyT) * 22 * d.depth + Math.sin(TAU * loopT + d.phase) * 14 * d.depth;
      const shiftY = Math.cos(TAU * loopT + d.phase * 1.15) * 18 * d.depth;
      const cx = d.x + shiftX;
      const cy = d.y + shiftY;
      const pulse = 0.72 + 0.28 * Math.sin(TAU * loopT + d.phase);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 2.0); // 2.0x vertical oval squeeze

      const rgb = d.isBrass ? "191, 160, 109" : "118, 30, 24";
      const alpha = (d.isBrass ? 0.22 : 0.34) * pulse;
      const grad = ctx.createRadialGradient(0, 0, d.rx * 0.1, 0, 0, d.rx);
      grad.addColorStop(0, `rgba(${rgb}, ${alpha * 0.42})`);
      grad.addColorStop(0.72, `rgba(${rgb}, ${alpha * 0.85})`);
      grad.addColorStop(0.92, `rgba(${rgb}, ${alpha})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, d.rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }, [discs, dollyT, loopT]);

  return (
    <canvas
      ref={canvasRef}
      width={WALL_W}
      height={WALL_H}
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        mixBlendMode: "screen",
      }}
    />
  );
};

export const Dim09BronzeCrownMacroBokeh: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t, sec } = useTimeline();

  // Slow cinema rack-focus pull: blur 14px -> 0px over 0–2.4s (frame 0..72)
  const focusProgress = interpolate(sec, [0, 2.4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.2, 0.92, 0.32, 1),
  });
  const rackBlurPx = (1 - focusProgress) * 14;
  const dollyT = easeOutCubic(clamp01(sec / 2.6));

  const bodyReveal = easeOutCubic(clamp01((frame - 22) / 34));
  const ruleReveal = easeOutExpo(clamp01((frame - 10) / 36));

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 58% 82% at 16% 50%, rgba(89, 22, 18, 0.38) 0%, rgba(24, 18, 15, 0.86) 44%, #0F0E0D 82%)",
        overflow: "hidden",
      }}
    >
      {/* Layer 1: Background 2.0x Vertical-Oval Anamorphic Oxblood & Brass Bokeh in Outer Wings */}
      <AnamorphicWingBokehCanvas dollyT={dollyT} loopT={t} />

      {/* Layer 2: <ThreeCanvas> Braided Cast-Bronze Crown Macro in Left Wing with Cinema Rack-Focus Pull */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          filter: rackBlurPx > 0.08 ? `blur(${rackBlurPx.toFixed(2)}px)` : undefined,
          transform: `scale(${(1 + (1 - focusProgress) * 0.025).toFixed(4)})`,
          transformOrigin: "260px 350px",
          pointerEvents: "none",
        }}
      >
        <ThreeCanvas
          width={WALL_W}
          height={WALL_H}
          camera={{ position: [0, 0, 11.5], fov: 34, near: 0.1, far: 100 }}
          gl={{ alpha: true, antialias: true }}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <BronzeCrownMacroScene dollyT={dollyT} loopT={t} />
        </ThreeCanvas>
      </div>

      {/* Subtle Anamorphic Horizontal Specular Graze Streak off Hero Thorn Tip (confined to left wing) */}
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 334,
          width: 325,
          height: 2,
          background:
            "linear-gradient(90deg, transparent 0%, rgba(191, 160, 109, 0.58) 62%, transparent 100%)",
          opacity: focusProgress * (0.65 + 0.2 * Math.sin(TAU * t)),
          filter: "blur(1px)",
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      {/* Calm Foundry Void Center SafeBox Protection Gradient */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 38% 58% at 52% 50%, rgba(15, 14, 13, 0.86) 0%, rgba(15, 14, 13, 0.42) 68%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Layer 3: BOSKA (wght 300, #DDD7CC) KerningSettle + SWITZER (+0.22em) inside SafeBox */}
      <SafeBox showGuides={showGuides} style={{ padding: "28px 48px" }}>
        {/* SWITZER Small-Caps Citation Kicker (>= 22px, +0.22em tracking) */}
        <MaskedLine delay={4} duration={24} distance={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SWITZER,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 22,
              lineHeight: 1.2,
              letterSpacing: "0.22em",
              paddingLeft: "0.22em",
              textTransform: "uppercase",
              color: "#BFA06D",
              marginBottom: 22,
            }}
          >
            JOHN 19:2–5 · ISAIAH 53:5
          </div>
        </MaskedLine>

        {/* Tarnished Brass & Dried Oxblood Hairline Rule */}
        <div
          style={{
            width: 220 * ruleReveal,
            height: 1,
            background: "linear-gradient(90deg, transparent, #591612 24%, #BFA06D 50%, #591612 76%, transparent)",
            marginBottom: 26,
          }}
        />

        {/* BOSKA (wght 300, #DDD7CC Golgotha Ash-Bone) via Zero-Bounce KerningSettle */}
        <KerningSettle
          delay={6}
          duration={46}
          fromEm={0.075}
          toEm={-0.01}
          style={{
            fontFamily: FOUNDRY_FONTS.BOSKA,
            fontVariationSettings: '"wght" 300',
            fontWeight: 300,
            fontSize: 68,
            lineHeight: 1.1,
            color: "#DDD7CC",
            textShadow: "0 10px 32px rgba(8, 6, 5, 0.85)",
          }}
        >
          “He was pierced for
        </KerningSettle>

        <KerningSettle
          delay={11}
          duration={48}
          fromEm={0.075}
          toEm={-0.01}
          style={{
            fontFamily: FOUNDRY_FONTS.BOSKA,
            fontVariationSettings: '"wght" 300',
            fontWeight: 300,
            fontSize: 68,
            lineHeight: 1.1,
            color: "#DDD7CC",
            marginTop: 4,
            marginBottom: 26,
            textShadow: "0 10px 32px rgba(8, 6, 5, 0.85)",
          }}
        >
          our{" "}
          <em style={{ fontStyle: "italic", color: "#BFA06D" }}>transgressions;</em>”
        </KerningSettle>

        {/* Verbatim Companion Clause (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.BOSKA,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 360',
            fontWeight: 360,
            fontSize: 32,
            lineHeight: 1.36,
            color: "#DDD7CC",
            maxWidth: 820,
            marginBottom: 26,
            opacity: bodyReveal * 0.9,
            transform: `translateY(${(1 - bodyReveal) * 14}px)`,
          }}
        >
          he was crushed for our iniquities; upon him was the chastisement that brought us peace,
          and with his wounds we are healed.
        </div>

        {/* SWITZER Small-Caps Footer Tag (>= 22px, +0.22em) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.SWITZER,
            fontVariationSettings: '"wght" 500',
            fontWeight: 500,
            fontSize: 22,
            lineHeight: 1.2,
            letterSpacing: "0.22em",
            paddingLeft: "0.22em",
            textTransform: "uppercase",
            color: "#BFA06D",
            opacity: bodyReveal * 0.82,
          }}
        >
          GOLGOTHA · THE SUFFERING SERVANT
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// #10 · DIM-10-Alabaster-Nard-Vapor
// Banded Egyptian Alabaster #EFE6D4 · Subsurface Beeswax #DDA96B
// Spikenard Amber-Rose #B8644F · Crushed Myrrh Plum #382024 · Bethany Cedar #171110
// Faceted Translucent Calcite-Alabaster Shards + 3D Catmull-Rom Fresnel Silk Ribbons
// ═════════════════════════════════════════════════════════════════════════════

const NARD_RIBBON_VERT = `
uniform float uPhase;
uniform float uRibbonSeed;
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec3 pos = position;

  // Periodic helical 3D undulation (frame 0 === frame N strictly via uPhase = TAU * t)
  float env = smoothstep(0.0, 0.22, uv.y);
  pos.x += sin(uPhase + uv.y * 5.2 + uRibbonSeed) * 0.22 * env;
  pos.z += cos(uPhase + uv.y * 4.3 + uRibbonSeed * 1.37) * 0.26 * env;
  pos.y += sin(uPhase + uv.y * 3.1 + uRibbonSeed * 0.7) * 0.08 * env;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  vWorldNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const NARD_RIBBON_FRAG = `
uniform float uUnfurl;
uniform float uPhase;
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  // Progressive upward unfurl along Catmull-Rom ribbon arc
  float reveal = smoothstep(uUnfurl + 0.01, max(0.0, uUnfurl - 0.22), vUv.y);
  if (reveal <= 0.002) discard;

  // Soft silk cross-ribbon feathering & tapered base/tip
  float across = sin(vUv.x * 3.14159265);
  float edgeSoft = pow(clamp(across, 0.0, 1.0), 0.55);
  float baseFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.84, vUv.y);

  // True 3D Fresnel translucency: sheer plum-rose core, glowing beeswax/alabaster folds
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float facing = abs(dot(N, V));
  float fresnel = pow(1.0 - clamp(facing, 0.0, 1.0), 2.05);

  vec3 myrrhPlum = vec3(0.2196, 0.1255, 0.1412);    // #382024
  vec3 amberRose = vec3(0.7216, 0.3922, 0.3098);    // #B8644F
  vec3 beeswax = vec3(0.8667, 0.6627, 0.4196);      // #DDA96B
  vec3 alabaster = vec3(0.9373, 0.9020, 0.8314);    // #EFE6D4

  float shimmer = 0.5 + 0.5 * sin(uPhase + vUv.y * 7.5 + vUv.x * 3.1);
  vec3 coreCol = mix(myrrhPlum, amberRose, 0.55 + 0.35 * shimmer);
  vec3 rimCol = mix(beeswax, alabaster, clamp(fresnel * 0.72, 0.0, 1.0));
  vec3 col = mix(coreCol, rimCol, clamp(fresnel * 1.18 + 0.16, 0.0, 1.0));

  float alpha = reveal * baseFade * edgeSoft * (0.16 + 0.66 * fresnel);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
}
`;

/**
 * Extrudes a smooth 3D silk ribbon strip along a CatmullRomCurve3 with
 * subtle longitudinal twist so grazing angles catch rich 3D Fresnel highlights.
 */
function buildCatmullRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  halfWidth: number,
  twistTurns: number,
  lengthSegs = 110,
  widthSegs = 8
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(lengthSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= lengthSegs; i++) {
    const v = i / lengthSegs;
    const pt = curve.getPointAt(v);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const twist = v * TAU * twistTurns;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    // Rotated ribbon width axis & surface normal
    const wx = cosT * N.x + sinT * B.x;
    const wy = cosT * N.y + sinT * B.y;
    const wz = cosT * N.z + sinT * B.z;

    const nx = -sinT * N.x + cosT * B.x;
    const ny = -sinT * N.y + cosT * B.y;
    const nz = -sinT * N.z + cosT * B.z;

    // Taper width gently at origin neck and high vapor plume tip
    const taper = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.82 + 0.26;
    const hw = halfWidth * taper;

    for (let j = 0; j <= widthSegs; j++) {
      const u = j / widthSegs;
      const offset = (u - 0.5) * 2 * hw;
      const camber = Math.cos((u - 0.5) * Math.PI) * hw * 0.16;
      positions.push(
        pt.x + wx * offset + nx * camber,
        pt.y + wy * offset + ny * camber,
        pt.z + wz * offset + nz * camber
      );
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    }
  }

  const stride = widthSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface AlabasterShardSpec {
  geo: THREE.BufferGeometry;
  startPos: [number, number, number];
  restPos: [number, number, number];
  startRot: [number, number, number];
  restRot: [number, number, number];
  scale: [number, number, number];
}

interface VaporRibbonSpec {
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  startSec: number;
  endSec: number;
}

const AlabasterNardScene: React.FC<{ sec: number; loopT: number }> = ({ sec, loopT }) => {
  const { envTex, alabasterMap, alabasterNormal, vesselGeo, shards, ribbons } = useMemo(() => {
    const env = createStudioEnvTexture({
      zenith: "#382024",
      horizon: "#241617",
      nadir: "#171110",
      keyLight: "#EFE6D4",
      rimLight: "#DDA96B",
      keyAzimuth: 0.22,
    });
    const colorMap = createAlabasterColorMap(1010);
    const normMap = createProceduralNormalMap("alabaster", 1020);

    // Fractured fluted Egyptian alabasterunguentarium base resting in lower-left wing (x = -7.05, y = -2.28)
    const lathePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.46, 0.0),
      new THREE.Vector2(0.56, 0.22),
      new THREE.Vector2(0.64, 0.62),
      new THREE.Vector2(0.5, 1.05),
      new THREE.Vector2(0.34, 1.32),
    ];
    const vGeo = new THREE.LatheGeometry(lathePts, 24, 0, Math.PI * 1.48);

    // 11 faceted translucent calcite-alabaster shards settling in lower-left wing (x ∈ [-8.55, -5.85])
    const shardList: AlabasterShardSpec[] = Array.from({ length: 11 }, (_, i) => {
      const detail = i % 3 === 0 ? 1 : 0;
      const g =
        i % 2 === 0
          ? new THREE.DodecahedronGeometry(0.28 + pr(1100 + i) * 0.22, detail)
          : new THREE.OctahedronGeometry(0.26 + pr(1120 + i) * 0.24, detail);

      const ang = (i / 11) * TAU + pr(1140 + i) * 0.35;
      const dist = 0.55 + pr(1160 + i) * 1.15;
      const restX = clampNum(-7.05 + Math.cos(ang) * dist, -8.65, -5.82);
      const restZ = Math.sin(ang) * dist * 0.72;
      const restY = -2.32 + pr(1180 + i) * 0.16;

      // High-speed 1000fps->30fps time-remapped fracture settle trajectory
      const startX = -7.05 + Math.cos(ang) * (dist * 0.38);
      const startY = restY + 0.55 + pr(1200 + i) * 0.75;
      const startZ = restZ * 0.4;

      return {
        geo: g,
        startPos: [startX, startY, startZ],
        restPos: [restX, restY, restZ],
        startRot: [pr(1220 + i) * 2.4, pr(1240 + i) * 2.4, pr(1260 + i) * 2.4],
        restRot: [
          0.35 + pr(1280 + i) * 0.9,
          pr(1300 + i) * TAU,
          -0.25 + pr(1320 + i) * 0.5,
        ],
        scale: [
          1.15 + pr(1340 + i) * 0.65,
          0.26 + pr(1360 + i) * 0.24,
          0.78 + pr(1380 + i) * 0.52,
        ],
      };
    });

    // 6 smooth 3D Catmull-Rom Fresnel spikenard vapor ribbons unfurling through BOTH outer wings
    // Strictly outside SafeBox (|x| ∈ [5.75, 8.85]) so center Bethany cedar/plum stays crystal clear!
    const ribbonPaths: {
      pts: [number, number, number][];
      width: number;
      twist: number;
      startSec: number;
      endSec: number;
      seed: number;
    }[] = [
      // Left wing primary ascending spikenard plume from broken flask
      {
        pts: [
          [-7.05, -2.05, 0.1],
          [-6.45, -1.05, 0.55],
          [-7.65, 0.25, -0.35],
          [-6.35, 1.65, 0.45],
          [-7.45, 3.25, -0.15],
        ],
        width: 0.62,
        twist: 1.15,
        startSec: 0.55,
        endSec: 2.85,
        seed: 1.1,
      },
      // Left wing inner amber-rose veil
      {
        pts: [
          [-6.85, -2.1, -0.2],
          [-7.95, -0.85, 0.35],
          [-6.15, 0.55, 0.6],
          [-7.35, 1.95, -0.25],
          [-6.25, 3.4, 0.25],
        ],
        width: 0.48,
        twist: -0.95,
        startSec: 0.85,
        endSec: 3.05,
        seed: 2.7,
      },
      // Left wing outer beeswax wisp
      {
        pts: [
          [-7.35, -2.15, 0.25],
          [-8.45, -0.7, -0.3],
          [-7.75, 0.85, 0.4],
          [-8.55, 2.25, -0.2],
          [-7.85, 3.45, 0.15],
        ],
        width: 0.42,
        twist: 0.85,
        startSec: 1.05,
        endSec: 3.2,
        seed: 4.3,
      },
      // Right wing ascending fragrance response plume ("the house was filled with the fragrance")
      {
        pts: [
          [7.35, -3.15, -0.15],
          [6.35, -1.65, 0.48],
          [7.75, -0.15, -0.32],
          [6.45, 1.45, 0.42],
          [7.55, 3.25, -0.1],
        ],
        width: 0.58,
        twist: -1.1,
        startSec: 0.95,
        endSec: 3.1,
        seed: 5.9,
      },
      // Right wing secondary silk ribbon
      {
        pts: [
          [6.65, -3.25, 0.25],
          [7.95, -1.75, -0.35],
          [6.25, -0.25, 0.52],
          [7.65, 1.35, -0.28],
          [6.45, 3.35, 0.22],
        ],
        width: 0.46,
        twist: 0.95,
        startSec: 1.15,
        endSec: 3.2,
        seed: 7.4,
      },
      // Right wing outer myrrh-amber curl
      {
        pts: [
          [8.15, -3.05, 0.1],
          [8.65, -1.35, 0.38],
          [7.85, 0.35, -0.25],
          [8.55, 1.95, 0.3],
          [7.95, 3.45, -0.15],
        ],
        width: 0.4,
        twist: -0.8,
        startSec: 1.2,
        endSec: 3.2,
        seed: 9.1,
      },
    ];

    const ribbonSpecs: VaporRibbonSpec[] = ribbonPaths.map((rp) => {
      const curve = new THREE.CatmullRomCurve3(rp.pts.map((p) => new THREE.Vector3(...p)));
      const geo = buildCatmullRibbonGeometry(curve, rp.width, rp.twist);
      const mat = new THREE.ShaderMaterial({
        vertexShader: NARD_RIBBON_VERT,
        fragmentShader: NARD_RIBBON_FRAG,
        uniforms: {
          uPhase: { value: 0 },
          uUnfurl: { value: 0 },
          uRibbonSeed: { value: rp.seed },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      return { geo, mat, startSec: rp.startSec, endSec: rp.endSec };
    });

    return {
      envTex: env,
      alabasterMap: colorMap,
      alabasterNormal: normMap,
      vesselGeo: vGeo,
      shards: shardList,
      ribbons: ribbonSpecs,
    };
  }, []);

  useEffect(() => {
    return () => {
      envTex.dispose();
      alabasterMap.dispose();
      alabasterNormal.dispose();
      vesselGeo.dispose();
      shards.forEach((s) => s.geo.dispose());
      ribbons.forEach((r) => {
        r.geo.dispose();
        r.mat.dispose();
      });
    };
  }, [envTex, alabasterMap, alabasterNormal, vesselGeo, shards, ribbons]);

  // Time-remapped slow-motion shard settle (0–1.4s)
  const shardSettleP = easeOutExpo(clamp01(sec / 1.4));
  const sssGlowPulse = 1 + 0.12 * Math.sin(TAU * loopT);

  // Synchronously update ShaderMaterial uniforms during render (strictly declarative frame state)
  for (const r of ribbons) {
    const rawU = clamp01((sec - r.startSec) / (r.endSec - r.startSec));
    r.mat.uniforms.uUnfurl.value = easeInOutCubic(rawU);
    r.mat.uniforms.uPhase.value = TAU * loopT;
  }

  return (
    <>
      <primitive object={envTex} attach="environment" />
      <ambientLight color="#382024" intensity={0.72} />
      <directionalLight position={[-5.5, 5.2, 6.8]} color="#EFE6D4" intensity={1.85} />
      <directionalLight position={[7.0, 3.5, 5.0]} color="#B8644F" intensity={1.15} />

      {/* Warm Subsurface Beeswax (#DDA96B) & Spikenard Amber-Rose (#B8644F) internal point lights */}
      <pointLight
        position={[-7.0, -1.85, 0.35]}
        color="#DDA96B"
        intensity={34 * sssGlowPulse}
        distance={8.5}
        decay={2}
      />
      <pointLight
        position={[-6.4, -2.05, 1.4]}
        color="#B8644F"
        intensity={20 * sssGlowPulse}
        distance={9}
        decay={2}
      />

      {/* Broken Banded Egyptian Alabaster Flask Base in Lower-Left Wing */}
      <mesh
        geometry={vesselGeo}
        position={[-7.08, -2.42 + (1 - shardSettleP) * 0.22, -0.15]}
        rotation={[0.24, 0.65 + (1 - shardSettleP) * 0.25, -0.58]}
      >
        <meshPhysicalMaterial
          color="#EFE6D4"
          map={alabasterMap}
          normalMap={alabasterNormal}
          normalScale={NSCALE_040}
          emissive="#DDA96B"
          emissiveIntensity={0.28 * sssGlowPulse}
          roughness={0.26}
          metalness={0.02}
          transmission={0.34}
          thickness={0.85}
          attenuationColor="#DDA96B"
          attenuationDistance={1.2}
          sheen={0.65}
          sheenColor="#EFE6D4"
          clearcoat={0.45}
          clearcoatRoughness={0.22}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 11 Faceted Translucent Calcite-Alabaster Shards Settling on Bethany Cedar Floor */}
      {shards.map((s, idx) => {
        const px = s.startPos[0] + (s.restPos[0] - s.startPos[0]) * shardSettleP;
        const py = s.startPos[1] + (s.restPos[1] - s.startPos[1]) * shardSettleP;
        const pz = s.startPos[2] + (s.restPos[2] - s.startPos[2]) * shardSettleP;
        const rx = s.startRot[0] + (s.restRot[0] - s.startRot[0]) * shardSettleP;
        const ry = s.startRot[1] + (s.restRot[1] - s.startRot[1]) * shardSettleP;
        const rz = s.startRot[2] + (s.restRot[2] - s.startRot[2]) * shardSettleP;

        return (
          <mesh
            key={idx}
            geometry={s.geo}
            position={[px, py, pz]}
            rotation={[rx, ry, rz]}
            scale={s.scale}
          >
            <meshPhysicalMaterial
              color="#EFE6D4"
              map={alabasterMap}
              normalMap={alabasterNormal}
              normalScale={NSCALE_035}
              emissive={idx % 2 === 0 ? "#DDA96B" : "#B8644F"}
              emissiveIntensity={(0.32 - idx * 0.015) * sssGlowPulse}
              roughness={0.22}
              metalness={0.02}
              transmission={0.42}
              thickness={0.6}
              attenuationColor="#DDA96B"
              attenuationDistance={0.9}
              clearcoat={0.5}
              clearcoatRoughness={0.2}
            />
          </mesh>
        );
      })}

      {/* 3D Catmull-Rom Fresnel Spikenard Vapor Ribbons Ascending Through Outer Wings */}
      {ribbons.map((r, idx) => (
        <mesh key={idx} geometry={r.geo} material={r.mat} />
      ))}
    </>
  );
};

export const Dim10AlabasterNardVapor: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t, sec } = useTimeline();

  const subReveal = easeOutCubic(clamp01((frame - 26) / 34));
  const glowBreath = 0.86 + 0.14 * Math.sin(TAU * t);

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 92% 95% at 50% 52%, #241618 0%, #1B1212 52%, #171110 100%)",
        overflow: "hidden",
      }}
    >
      {/* Warm Subsurface Beeswax & Crushed Myrrh Plum Wing Glow Pools */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: [
            `radial-gradient(circle 340px at 185px 575px, rgba(221, 169, 107, ${(0.28 * glowBreath).toFixed(3)}) 0%, rgba(184, 100, 79, 0.14) 46%, transparent 78%)`,
            `radial-gradient(ellipse 320px 460px at 165px 280px, rgba(56, 32, 36, 0.65) 0%, transparent 75%)`,
            `radial-gradient(ellipse 320px 460px at 1735px 310px, rgba(56, 32, 36, 0.58) 0%, transparent 75%)`,
          ].join(", "),
          pointerEvents: "none",
        }}
      />

      {/* Layer 2: Live <ThreeCanvas> Shattered Alabaster Shards & 3D Fresnel Spikenard Ribbons */}
      <ThreeCanvas
        width={WALL_W}
        height={WALL_H}
        camera={{ position: [0, 0, 11.5], fov: 34, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: true }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <AlabasterNardScene sec={sec} loopT={t} />
      </ThreeCanvas>

      {/* Center Bethany Cedar / Plum Vignette keeping SafeBox crystal clear */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 38% 58% at 50% 50%, rgba(23, 17, 16, 0.88) 0%, rgba(23, 17, 16, 0.56) 66%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Layer 3: FRAUNCES (wght 350, SOFT 100, opsz 144) + Tegaki Parisienne CalligraphyWrite + SWITZER */}
      <SafeBox showGuides={showGuides} style={{ padding: "24px 46px" }}>
        {/* SWITZER Reference Kicker (>= 22px) */}
        <MaskedLine delay={3} duration={24} distance={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SWITZER,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 22,
              lineHeight: 1.2,
              letterSpacing: "0.22em",
              paddingLeft: "0.22em",
              textTransform: "uppercase",
              color: "#DDA96B",
              marginBottom: 8,
            }}
          >
            MARK 14:3 · JOHN 12:3 · BETHANY
          </div>
        </MaskedLine>

        {/* True Stroke-Skeleton Tegaki Parisienne Calligraphy on "extravagant" */}
        <div style={{ marginBottom: 8 }}>
          <CalligraphyWrite
            text="extravagant"
            fontStyle="parisienne"
            variant="gold"
            size={74}
            delay={9}
            duration={48}
          />
        </div>

        {/* FRAUNCES (wght 350, "SOFT" 100, "opsz" 144) Monumental Headline (60px) */}
        <BaselineGlide delay={13} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.FRAUNCES,
              fontOpticalSizing: "none",
              fontVariationSettings: '"wght" 350, "SOFT" 100, "opsz" 144',
              fontWeight: 350,
              fontSize: 60,
              lineHeight: 1.15,
              color: "#EFE6D4",
              maxWidth: 940,
              textShadow: "0 8px 28px rgba(12, 8, 8, 0.82)",
            }}
          >
            “She broke the alabaster flask
          </div>
        </BaselineGlide>

        <BaselineGlide delay={18} duration={30}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.FRAUNCES,
              fontOpticalSizing: "none",
              fontVariationSettings: '"wght" 350, "SOFT" 100, "opsz" 144',
              fontWeight: 350,
              fontSize: 60,
              lineHeight: 1.15,
              color: "#EFE6D4",
              maxWidth: 940,
              marginBottom: 22,
              textShadow: "0 8px 28px rgba(12, 8, 8, 0.82)",
            }}
          >
            and poured the{" "}
            <span style={{ color: "#DDA96B" }}>pure nard</span> over him.”
          </div>
        </BaselineGlide>

        {/* Supporting Verbatim Scripture Body (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.FRAUNCES,
            fontOpticalSizing: "none",
            fontVariationSettings: '"wght" 350, "SOFT" 100, "opsz" 72',
            fontWeight: 350,
            fontSize: 31,
            lineHeight: 1.35,
            color: "#DECDB8",
            maxWidth: 830,
            marginBottom: 22,
            opacity: subReveal,
            transform: `translateY(${(1 - subReveal) * 14}px)`,
          }}
        >
          And the house was filled with the fragrance of the perfume.
        </div>

        {/* SWITZER Devotional Colophon (>= 22px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.SWITZER,
            fontVariationSettings: '"wght" 500',
            fontWeight: 500,
            fontSize: 22,
            lineHeight: 1.2,
            letterSpacing: "0.2em",
            paddingLeft: "0.2em",
            textTransform: "uppercase",
            color: "#B8644F",
            opacity: subReveal,
          }}
        >
          PURE SPIKENARD · WHOLEHEARTED DEVOTION
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Small Pure Numeric Helpers ──────────────────────────────────────────────

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function clampNum(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

// ─── Exported World 02 (Designs #07–#10) Anthology Registry Specs ────────────

export const MONUMENTS_A_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "DIM-07-Jerusalem-Limestone-Epigraphy",
    world: "W02",
    number: 7,
    title: "Daylight Hewn Meleke Limestone V-Cut Inscription & Raking Sun",
    component: Dim07JerusalemLimestoneEpigraphy,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "DIM-08-Solomonic-Armillary-Rings",
    world: "W02",
    number: 8,
    title: "3D Gimbaled Phosphor-Bronze Prophecy Armillary Sphere",
    component: Dim08SolomonicArmillaryRings,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "DIM-09-Bronze-Crown-Macro-Bokeh",
    world: "W02",
    number: 9,
    title: "85mm T1.3 Anamorphic Macro Cast-Bronze Crown of Thorns",
    component: Dim09BronzeCrownMacroBokeh,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "DIM-10-Alabaster-Nard-Vapor",
    world: "W02",
    number: 10,
    title: "Shattered Calcite-Alabaster Flask & 3D Spikenard Vapor Ribbons",
    component: Dim10AlabasterNardVapor,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
