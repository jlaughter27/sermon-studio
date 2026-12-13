import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { AbsoluteFill } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import "@react-three/fiber";
import { noise3D } from "@remotion/noise";
import * as THREE from "three";
import { SafeBox } from "../../core/SafeBox";
import { DrawPath, MaskedLine, MetallicFoilText } from "../../core/Materials";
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

// ─── Shared Deterministic PBR Environment & Procedural Stone Utilities ───────
// Camera geometry invariant across World 02 scenes:
// camera = [0, 0, 11.5], fov = 34° -> at z = 0:
//   halfHeight = 3.5159 world units (350px), halfWidth = 9.5432 world units (950px)
//   SafeBox x ∈ [-5.153, +5.153] (|x_ndc| <= 0.54); outer wings |x| ∈ [5.153, 9.543].

const NSCALE_TRAVERTINE = new THREE.Vector2(0.72, 0.72);
const NSCALE_MOSS = new THREE.Vector2(0.52, 0.52);

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const k = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return k * k * (3 - 2 * k);
}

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
 * Deterministic 128x64 equirectangular reflection DataTexture for Three.js PMREM.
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
    const v = y / (h - 1);
    const phi = (v - 0.5) * Math.PI;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const theta = u * TAU;

      const base =
        v >= 0.5
          ? mix3(cHorizon, cZenith, Math.pow((v - 0.5) * 2, 0.78))
          : mix3(cNadir, cHorizon, Math.pow(v * 2, 1.15));

      const dKey = Math.cos(theta - keyAz * TAU) * Math.cos(phi - 0.34);
      const keyPanel = Math.pow(Math.max(0, dKey), 7) * 0.9;

      const strip =
        Math.exp(-Math.pow((v - 0.75) / 0.06, 2)) *
        Math.pow(Math.max(0, Math.cos(theta - (keyAz + 0.1) * TAU)), 4) *
        0.62;

      const dRim = Math.cos(theta - (keyAz + 0.52) * TAU) * Math.cos(phi + 0.06);
      const rimPanel = Math.pow(Math.max(0, dRim), 6) * 0.7;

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
 * Procedural Weathered Travertine (#C7B8A3) + Cloister Moss Celadon (#586B5A)
 * paired diffuse & tangent-space normal maps for Romanesque cloister masonry.
 */
function createTravertineTextures(seed: number): {
  normalMap: THREE.DataTexture;
  diffuseMap: THREE.DataTexture;
} {
  const size = 128;
  const heights = new Float32Array(size * size);
  const diffData = new Uint8Array(size * size * 4);

  const cTravertine = hexToRgb01("#C7B8A3");
  const cChalk = hexToRgb01("#FAF6EE");
  const cShadowPore = hexToRgb01("#6E6354");
  const cMoss = hexToRgb01("#586B5A");

  const p1 = pr(seed + 3) * TAU;
  const p2 = pr(seed + 7) * TAU;
  const p3 = pr(seed + 13) * TAU;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Sedimentary porous travertine vugs + dressed ashlar bedding
      const bedding = Math.sin(TAU * (v * 4 + Math.sin(TAU * u * 2 + p1) * 0.14)) * 0.36;
      const vugRaw =
        0.5 +
        0.5 *
          Math.sin(TAU * (u * 7 + v * 19) + p2) *
          Math.cos(TAU * (u * 13 - v * 23) + p3);
      const porePit = vugRaw > 0.78 ? -Math.pow((vugRaw - 0.78) / 0.22, 1.6) * 0.65 : 0;
      const fineGrain =
        Math.sin(TAU * u * 31 + p3) * Math.cos(TAU * v * 29 + p1) * 0.16 +
        Math.sin(TAU * (u * 17 + v * 15) + p2) * 0.11;

      const hVal = bedding + porePit + fineGrain;
      heights[y * size + x] = hVal;

      let col = mix3(cTravertine, cChalk, clamp01(0.28 + bedding * 0.45 + fineGrain * 0.35));
      if (porePit < -0.05) {
        col = mix3(col, cShadowPore, clamp01(-porePit * 1.15));
      }
      // Subtle cloister moss celadon damp lichen settling into horizontal bedding crevices
      const mossMask =
        clamp01(0.5 + 0.5 * Math.sin(TAU * (v * 2 + u * 1) + p2) - 0.42) *
        clamp01(-porePit * 0.9 + (0.35 - bedding) * 0.55);
      col = mix3(col, cMoss, clamp01(mossMask * 0.68));

      const idx = (y * size + x) * 4;
      diffData[idx] = Math.round(col[0] * 255);
      diffData[idx + 1] = Math.round(col[1] * 255);
      diffData[idx + 2] = Math.round(col[2] * 255);
      diffData[idx + 3] = 255;
    }
  }

  const strength = 2.15;
  const normData = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      normData[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normData[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normData[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      normData[idx + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(
    normData,
    size,
    size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.minFilter = THREE.LinearFilter;
  normalMap.needsUpdate = true;

  const diffuseMap = new THREE.DataTexture(
    diffData,
    size,
    size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  diffuseMap.wrapS = THREE.RepeatWrapping;
  diffuseMap.wrapT = THREE.RepeatWrapping;
  diffuseMap.colorSpace = THREE.SRGBColorSpace;
  diffuseMap.magFilter = THREE.LinearFilter;
  diffuseMap.minFilter = THREE.LinearFilter;
  diffuseMap.needsUpdate = true;

  return { normalMap, diffuseMap };
}

// ═════════════════════════════════════════════════════════════════════════════
// #11 · DIM-11-Obsidian-Dry-Bones-Ruach
// Ezekiel 37:1–10 · Volcanic Obsidian #0C0D10 · Sun-Bleached Bone #E6E0D3
// Desert Flint #6C6861 · Living Sinew Terracotta #C97B63 · Silver-Chalk #F4F2EC
// Stateless 4,500-Instance <ThreeCanvas> InstancedMesh Twin Wing Ruach Vortices
// ═════════════════════════════════════════════════════════════════════════════

const OBSIDIAN_VALLEY_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uLoopT;
uniform float uRuachAwake;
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
  mat2 m = mat2(0.82, 0.57, -0.57, 0.82);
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
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float ang = 6.2831853 * uLoopT;

  vec3 obsidian = vec3(0.0471, 0.0510, 0.0627);   // #0C0D10
  vec3 flint = vec3(0.4235, 0.4078, 0.3804);      // #6C6861
  vec3 terracotta = vec3(0.7882, 0.4824, 0.3882); // #C97B63
  vec3 bone = vec3(0.9020, 0.8784, 0.8275);       // #E6E0D3

  // Confine atmospheric valley basalt ridges & vortex updraft glow strictly to outer wings
  float absX = abs(uv.x - 0.5);
  float wingMask = smoothstep(0.285, 0.365, absX);

  // Striated volcanic obsidian valley floor in lower outer wings
  float floorFade = smoothstep(0.44, 0.0, uv.y) * wingMask;
  float basalt = fbm(vec2(p.x * 3.4, p.y * 8.5 + 0.18 * fbm(p * 4.0)));
  vec3 col = obsidian + flint * (basalt * 0.11 * floorFade);

  // Twin ascending Ruach breath columns glowing subtly in left & right outer wings
  float vortexCenterL = length(vec2((uv.x - 0.115) * 2.4, (uv.y - 0.46) * 0.72));
  float vortexCenterR = length(vec2((uv.x - 0.885) * 2.4, (uv.y - 0.46) * 0.72));
  float vortexField = exp(-vortexCenterL * vortexCenterL * 2.8) + exp(-vortexCenterR * vortexCenterR * 2.8);

  float swirlNoise = fbm(vec2(p.x * 2.8 + cos(ang) * 0.24, p.y * 2.2 - sin(ang) * 0.32));
  float breathPulse = 0.86 + 0.14 * sin(ang);
  float updraft = vortexField * wingMask * uRuachAwake * breathPulse * (0.65 + 0.55 * swirlNoise);

  col += terracotta * updraft * 0.16;
  col += bone * pow(clamp(updraft, 0.0, 1.0), 2.2) * 0.07;

  // Deep Volcanic Obsidian #0C0D10 sanctuary quietness inside SafeBox
  col = applyCenterLumaCap(col, uv, uLumaCap);

  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}
`;

const BONE_SHARD_COUNT = 4500;

/**
 * Builds an elongated sculpted osteological bone shard BufferGeometry (24 triangles)
 * with fluted diaphysis facets and tapered fracture tips so raking light catches
 * genuine 3D calcified bone ridges across all 4,500 instances.
 */
function buildCalcifiedBoneShardGeometry(): THREE.BufferGeometry {
  const sides = 6;
  const ringRadii = [
    [0.065, 0.042],
    [0.088, 0.054],
  ];
  const ringY = [-0.23, 0.21];

  const verts: number[] = [];
  // 0: bottom fracture point
  verts.push(-0.012, -0.54, 0.008);

  // 1..6: lower diaphysis ring, 7..12: upper diaphysis ring
  for (let r = 0; r < 2; r++) {
    const [rx, rz] = ringRadii[r];
    const twist = r * 0.34;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + twist;
      // Subtle concave osteon marrow flute on one face
      const flute = s === 2 ? 0.64 : s === 5 ? 1.18 : 1.0;
      verts.push(Math.cos(a) * rx * flute, ringY[r], Math.sin(a) * rz * flute);
    }
  }

  // 13: top fracture point
  verts.push(0.018, 0.56, -0.01);

  const indices: number[] = [];
  // Bottom cone
  for (let s = 0; s < sides; s++) {
    const next = (s + 1) % sides;
    indices.push(0, 1 + next, 1 + s);
  }
  // Mid fluted shaft
  for (let s = 0; s < sides; s++) {
    const next = (s + 1) % sides;
    const a0 = 1 + s;
    const a1 = 1 + next;
    const b0 = 7 + s;
    const b1 = 7 + next;
    indices.push(a0, a1, b1);
    indices.push(a0, b1, b0);
  }
  // Upper fracture tip
  for (let s = 0; s < sides; s++) {
    const next = (s + 1) % sides;
    indices.push(13, 7 + s, 7 + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface BoneShardSeed {
  side: -1 | 1;
  // Resting valley floor pose (0–1.0s) strictly in outer wings
  floorX: number;
  floorY: number;
  floorZ: number;
  floorYaw: number;
  floorPitch: number;
  floorRoll: number;
  // Ascending wing vortex helical target parameters
  vortexCenterX: number;
  vortexCenterZ: number;
  vortexRadius: number;
  vortexY: number;
  vortexTheta0: number;
  spinHarmonic: number;
  liftStartSec: number;
  liftDurSec: number;
  //Shard osteological proportions & material variation
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  noiseX: number;
  noiseY: number;
  noiseZ: number;
  toneBias: number;
  sinewAffinity: number;
}

const DryBonesRuachScene: React.FC<{ sec: number; t: number }> = ({ sec, t }) => {
  const { envTex, shardGeo, shardMat, instancedMesh, seeds } = useMemo(() => {
    const env = createStudioEnvTexture({
      zenith: "#252830",
      horizon: "#0C0D10",
      nadir: "#181312",
      keyLight: "#F4F2EC",
      rimLight: "#C97B63",
      keyAzimuth: 0.22,
    });

    const geo = buildCalcifiedBoneShardGeometry();
    const mat = new THREE.MeshStandardMaterial({
      color: "#F4F2EC",
      roughness: 0.66,
      metalness: 0.08,
      flatShading: true,
      envMapIntensity: 1.15,
    });

    const im = new THREE.InstancedMesh(geo, mat, BONE_SHARD_COUNT);
    im.frustumCulled = false;

    const list: BoneShardSeed[] = new Array(BONE_SHARD_COUNT);
    const dummy = new THREE.Object3D();
    const initColor = new THREE.Color();
    const cFlint = hexToRgb01("#6C6861");
    const cDarkFlint = hexToRgb01("#494641");

    for (let i = 0; i < BONE_SHARD_COUNT; i++) {
      const s = 11000 + i * 19;
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;

      // Normalized vertical stratum in ascending vortex [0..1]
      const hNorm = pr(s + 1);
      // Funnel profile: tighter bone funnel near valley floor, majestic crown flare aloft
      const funnelR = 0.42 + Math.pow(hNorm, 0.85) * 1.18;
      const radialJit = (0.38 + 0.62 * Math.sqrt(pr(s + 2))) * funnelR;

      // Vortex axes centered squarely in outer left/right wings (|X| = 7.48)
      const vortexCenterX = side * 7.48;
      const vortexCenterZ = -0.55;
      const vortexY = -3.05 + hNorm * 6.18;
      const vortexTheta0 = pr(s + 3) * TAU + hNorm * TAU * 1.65 * side;

      // Resting valley floor scatter across dark obsidian outer-wing dunes
      const floorZ = -2.9 + pr(s + 4) * 3.9;
      const camDistFloor = 11.5 - floorZ;
      const halfWFloor = camDistFloor * 0.82984;
      // Keep resting shards strictly in outer wings (|x_ndc| ∈ [0.60, 0.98])
      const floorNdcAbs = 0.6 + pr(s + 5) * 0.375;
      const floorX = side * floorNdcAbs * halfWFloor;
      const floorY =
        -3.28 +
        pr(s + 6) * 0.92 +
        Math.sin(floorNdcAbs * 9.0 + floorZ * 1.5) * 0.14;

      // Staggered awakening: core lower shards stir at ~0.96s so by frame 36 (1.20s)
      // the twin wing vortices are visibly rising off the valley floor, completing <= 3.18s
      const radialOrder = clamp01(hNorm * 0.62 + pr(s + 7) * 0.38);
      const liftStartSec = 0.95 + radialOrder * 0.56;
      const liftDurSec = 1.38 + pr(s + 8) * 0.28;

      const lenScale = 0.22 + Math.pow(pr(s + 9), 1.5) * 0.42;
      const thickScale = 0.72 + pr(s + 10) * 0.85;

      const seedItem: BoneShardSeed = {
        side,
        floorX,
        floorY,
        floorZ,
        floorYaw: pr(s + 11) * TAU,
        floorPitch: Math.PI * 0.5 + (pr(s + 12) - 0.5) * 0.46,
        floorRoll: pr(s + 13) * TAU,
        vortexCenterX,
        vortexCenterZ,
        vortexRadius: radialJit,
        vortexY,
        vortexTheta0,
        spinHarmonic: pr(s + 14) > 0.35 ? 1 : 2,
        liftStartSec,
        liftDurSec,
        scaleX: lenScale * thickScale,
        scaleY: lenScale,
        scaleZ: lenScale * (0.68 + pr(s + 15) * 0.62),
        noiseX: pr(s + 16) * 6.0,
        noiseY: hNorm * 3.5,
        noiseZ: pr(s + 17) * 6.0,
        toneBias: pr(s + 18),
        sinewAffinity: pr(s + 19),
      };
      list[i] = seedItem;

      // Synchronous frame-0 initialization so USE_INSTANCING_COLOR compiles immediately
      dummy.position.set(floorX, floorY, floorZ);
      dummy.rotation.set(seedItem.floorPitch, seedItem.floorYaw, seedItem.floorRoll);
      dummy.scale.set(seedItem.scaleX, seedItem.scaleY, seedItem.scaleZ);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);

      const flintRgb = mix3(cDarkFlint, cFlint, 0.35 + seedItem.toneBias * 0.65);
      initColor.setRGB(flintRgb[0], flintRgb[1], flintRgb[2]);
      im.setColorAt(i, initColor);
    }

    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;

    return {
      envTex: env,
      shardGeo: geo,
      shardMat: mat,
      instancedMesh: im,
      seeds: list,
    };
  }, []);

  useEffect(() => {
    return () => {
      envTex.dispose();
      shardGeo.dispose();
      shardMat.dispose();
    };
  }, [envTex, shardGeo, shardMat]);

  // Purely stateless scrub-safe frame evaluation (zero delta state; bit-identical across workers)
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    const cDarkFlint = hexToRgb01("#4B4843");
    const cFlint = hexToRgb01("#6C6861");
    const cTerracotta = hexToRgb01("#C97B63");
    const cBone = hexToRgb01("#E6E0D3");
    const cSilverChalk = hexToRgb01("#F4F2EC");

    const phaseAng = TAU * t;
    const respSin = Math.sin(phaseAng);
    const respCos = Math.cos(phaseAng);

    // Periodic 3D noise phase coordinates for seamless hold breathing
    const windCos = respCos * 0.65;
    const windSin = respSin * 0.65;

    for (let i = 0; i < BONE_SHARD_COUNT; i++) {
      const sd = seeds[i];
      const rawLift = clamp01((sec - sd.liftStartSec) / sd.liftDurSec);
      // Smooth S-curve peel from floor into strong updraft spiral
      const liftP = rawLift * rawLift * (3 - 2 * rawLift);
      const liftOut = 1 - Math.pow(1 - rawLift, 2.6);

      // @remotion/noise 3D curl-wind displacement (evaluated purely from static seed + periodic phase)
      const curlA = noise3D(
        "ruach-curl-a",
        sd.noiseX + windCos,
        sd.noiseY + liftOut * 0.85,
        sd.noiseZ + windSin
      );
      const curlB = noise3D(
        "ruach-curl-b",
        sd.noiseX - windSin + 4.2,
        sd.noiseY + 2.7,
        sd.noiseZ + windCos
      );

      // Helical vortex angle: rapid updraft swirl during 1.0–3.2s settling into gentle periodic orbit
      const swirlSweep = liftOut * TAU * 1.15 * sd.side;
      const holdOrbit = phaseAng * sd.side;
      const theta = sd.vortexTheta0 + swirlSweep + holdOrbit * 0.5 * liftP + curlA * 0.42;

      // Respiratory inhale/exhale chest expansion on the living bone column
      const breathRadius =
        sd.vortexRadius * (1 + 0.085 * respSin * liftP) + curlB * 0.24 * liftP;

      const vx = sd.vortexCenterX + Math.cos(theta) * breathRadius;
      const vz = sd.vortexCenterZ + Math.sin(theta) * breathRadius * 1.12;
      const vy =
        sd.vortexY +
        0.16 * Math.sin(phaseAng + sd.vortexTheta0) * liftP +
        curlA * 0.26 * liftP;

      let px = sd.floorX + (vx - sd.floorX) * liftP;
      const py = sd.floorY + (vy - sd.floorY) * liftOut;
      const pz = sd.floorZ + (vz - sd.floorZ) * liftP;

      // Strict perspective SafeBox corridor guardrail: keep every shard strictly in outer wings!
      const camDist = Math.max(2.5, 11.5 - pz);
      const minSafeAbsX = 0.595 * camDist * 0.82984;
      const maxWallAbsX = 0.975 * camDist * 0.82984;
      const clampedAbsX = Math.max(minSafeAbsX, Math.min(maxWallAbsX, Math.abs(px)));
      px = sd.side * clampedAbsX;

      // Align shard long-axis tangentially along the ascending Ruach helix stream
      const tangentPitch = -0.36 * sd.side + curlB * 0.35;
      const tangentYaw = -theta + Math.PI * 0.5 * sd.side;
      const tangentRoll = 0.28 * Math.sin(phaseAng * sd.spinHarmonic + sd.vortexTheta0);

      const rx = sd.floorPitch + (tangentPitch - sd.floorPitch) * liftP;
      const ry = sd.floorYaw + (tangentYaw - sd.floorYaw) * liftP;
      const rz = sd.floorRoll + (tangentRoll - sd.floorRoll) * liftP;

      dummy.position.set(px, py, pz);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(sd.scaleX, sd.scaleY, sd.scaleZ);
      dummy.updateMatrix();
      instancedMesh.setMatrixAt(i, dummy.matrix);

      // Osteological revival palette warming:
      // Cold #6C6861 flint -> #C97B63 Living Sinew Terracotta ignition -> #E6E0D3 Calcified Bone & #F4F2EC Silver-Chalk
      const baseFlint = mix3(cDarkFlint, cFlint, 0.32 + sd.toneBias * 0.68);
      const sinewSurge = Math.sin(clamp01(rawLift * 1.15) * Math.PI);
      const livingTarget =
        sd.sinewAffinity < 0.28
          ? mix3(cTerracotta, cBone, 0.22 + 0.18 * respSin)
          : sd.sinewAffinity > 0.86
            ? cSilverChalk
            : mix3(cBone, cSilverChalk, sd.toneBias * 0.35);

      let rgb = mix3(baseFlint, livingTarget, liftP);
      rgb = mix3(rgb, cTerracotta, clamp01(sinewSurge * 0.72));
      // Subtle respiratory heartbeat warmth during hold
      const pulseWarmth = 0.08 * (0.5 + 0.5 * Math.sin(phaseAng - sd.noiseY * 1.1)) * liftP;
      rgb = mix3(rgb, cTerracotta, pulseWarmth);

      tmpColor.setRGB(rgb[0], rgb[1], rgb[2]);
      instancedMesh.setColorAt(i, tmpColor);
    }

    instancedMesh.instanceMatrix.needsUpdate = true;
    if (instancedMesh.instanceColor) {
      instancedMesh.instanceColor.needsUpdate = true;
    }
  }, [instancedMesh, seeds, sec, t]);

  const ruachGlow = smoothstepJS(0.95, 2.8, sec) * (0.9 + 0.1 * Math.sin(TAU * t));

  return (
    <>
      <primitive object={envTex} attach="environment" />
      <ambientLight color="#6C6861" intensity={0.48} />
      <hemisphereLight args={["#F4F2EC", "#0C0D10", 0.58]} />
      {/* High silver-chalk prophetic moon/wind key raking both wing columns */}
      <directionalLight position={[-9.5, 7.5, 6.5]} color="#F4F2EC" intensity={2.25} />
      <directionalLight position={[9.5, 6.5, 6.0]} color="#E6E0D3" intensity={2.05} />
      {/* Warm Living Sinew Terracotta updraft lights rising inside left & right wing vortices */}
      <pointLight
        position={[-7.4, -1.2 + ruachGlow * 1.4, 1.8]}
        color="#C97B63"
        intensity={8 + 26 * ruachGlow}
        distance={11}
        decay={2}
      />
      <pointLight
        position={[7.4, -1.2 + ruachGlow * 1.4, 1.8]}
        color="#C97B63"
        intensity={8 + 26 * ruachGlow}
        distance={11}
        decay={2}
      />

      <primitive object={instancedMesh} />
    </>
  );
};

export const Dim11ObsidianDryBonesRuach: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, sec, t } = useTimeline();

  // Right-to-left prophetic illumination of Hebrew רוּחַ over 0.1s -> 1.35s
  const rtlSweepP = easeOutCubic(clamp01((frame - 3) / 38));
  const rtlMaskLeftPct = (1 - rtlSweepP) * 100;

  const ruachAwake = smoothstepJS(0.95, 2.9, sec);
  const breathScale = 1 + 0.006 * Math.sin(TAU * t) * ruachAwake;
  const ruleP = easeOutExpo(clamp01((frame - 18) / 34));
  const bodyP = easeOutCubic(clamp01((frame - 32) / 28));

  const valleyUniforms = useMemo(
    () => ({
      uRuachAwake: ruachAwake,
    }),
    [ruachAwake]
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0C0D10", overflow: "hidden" }}>
      {/* Layer 1: Volcanic Obsidian Valley Floor & Wing Updraft Shader (SafeBox luma <= 6%) */}
      <ShaderStage
        fragmentShader={OBSIDIAN_VALLEY_SHADER}
        uniforms={valleyUniforms}
        lumaCap={0.06}
      />

      {/* Layer 2: Stateless 4,500-Instance <ThreeCanvas> Calcified Bone Shard Wing Vortices */}
      <ThreeCanvas
        width={WALL_W}
        height={WALL_H}
        camera={{ position: [0, 0, 11.5], fov: 34, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: true }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <DryBonesRuachScene sec={sec} t={t} />
      </ThreeCanvas>

      {/* Soft Volcanic Obsidian Sanctuary Cushion protecting > 15:1 center contrast */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 36% 62% at 50% 50%, rgba(12, 13, 16, 0.92) 0%, rgba(12, 13, 16, 0.68) 65%, rgba(12, 13, 16, 0) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Layer 3: Monumental RTL Hebrew רוּחַ + CABINET wght 800 + NEWSREADER inside SafeBox */}
      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "22px 44px",
          transform: `scale(${breathScale.toFixed(5)})`,
        }}
      >
        {/* Reference Kicker (>= 22px) */}
        <KerningSettle delay={2} duration={24} fromEm={0.25} toEm={0.18}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CABINET,
              fontVariationSettings: '"wght" 700',
              fontWeight: 700,
              fontSize: 22,
              lineHeight: 1.15,
              color: "#C97B63",
              textTransform: "uppercase",
              marginBottom: 10,
            }}
          >
            EZEKIEL 37:1–10 <span style={{ color: "#6C6861" }}>·</span> FOUR WINDS OF REVIVAL
          </div>
        </KerningSettle>

        {/* Monumental 96px RTL Hebrew רוּחַ (Frank Ruhl Libre 700) illuminating Right-to-Left */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <div
            dir="rtl"
            lang="he"
            style={{
              direction: "rtl",
              unicodeBidi: "isolate",
              fontFamily: FOUNDRY_FONTS.HEBREW,
              fontWeight: 700,
              fontSize: 96,
              lineHeight: 1.04,
              color: "#F4F2EC",
              padding: "0 18px",
              WebkitMaskImage: `linear-gradient(270deg, #000 ${Math.max(
                0,
                100 - rtlMaskLeftPct
              ).toFixed(1)}%, transparent ${Math.min(
                100,
                118 - rtlMaskLeftPct
              ).toFixed(1)}%)`,
              maskImage: `linear-gradient(270deg, #000 ${Math.max(
                0,
                100 - rtlMaskLeftPct
              ).toFixed(1)}%, transparent ${Math.min(
                100,
                118 - rtlMaskLeftPct
              ).toFixed(1)}%)`,
              textShadow: `0 4px 28px rgba(201, 123, 99, ${(0.22 + 0.24 * ruachAwake).toFixed(
                3
              )}), 0 2px 12px rgba(12, 13, 16, 0.9)`,
            }}
          >
            רוּחַ
          </div>

          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 420, "opsz" 36',
              fontSize: 23,
              lineHeight: 1.25,
              letterSpacing: "0.04em",
              color: "#C97B63",
              opacity: clamp01(rtlSweepP * 1.2),
              marginTop: 2,
            }}
          >
            rûaḥ — breath, wind, living Spirit of God
          </div>
        </div>

        {/* Terracotta & Calcified Bone Wind Hairline */}
        <svg width={240} height={14} style={{ marginBottom: 16, overflow: "visible" }}>
          <DrawPath
            d="M 228 7 C 174 3, 66 11, 12 7"
            progress={ruleP}
            stroke="#C97B63"
            strokeWidth={1.7}
            opacity={0.85}
            spark
            sparkColor="#E6E0D3"
          />
        </svg>

        {/* CABINET wght 800 Monumental Prophetic Command */}
        <BaselineGlide delay={14} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CABINET,
              fontVariationSettings: '"wght" 800',
              fontWeight: 800,
              fontSize: 52,
              lineHeight: 1.08,
              letterSpacing: "0.03em",
              textTransform: "uppercase",
              color: "#E6E0D3",
              textShadow: "0 8px 28px rgba(12, 13, 16, 0.88)",
            }}
          >
            BREATHE ON THESE SLAIN,
          </div>
        </BaselineGlide>

        <BaselineGlide delay={20} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CABINET,
              fontVariationSettings: '"wght" 800',
              fontWeight: 800,
              fontSize: 52,
              lineHeight: 1.08,
              letterSpacing: "0.03em",
              textTransform: "uppercase",
              color: "#F4F2EC",
              marginTop: 4,
              marginBottom: 18,
              textShadow: "0 8px 28px rgba(12, 13, 16, 0.88)",
            }}
          >
            THAT THEY MAY <span style={{ color: "#C97B63" }}>LIVE.</span>
          </div>
        </BaselineGlide>

        {/* Verbatim ESV Supporting Scripture in NEWSREADER (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.NEWSREADER,
            fontVariationSettings: '"wght" 400, "opsz" 36',
            fontWeight: 400,
            fontSize: 30,
            lineHeight: 1.35,
            color: "#E6E0D3",
            maxWidth: 860,
            opacity: bodyP,
            transform: `translateY(${((1 - bodyP) * 14).toFixed(2)}px)`,
          }}
        >
          “Thus says the Lord God to these bones: Behold, I will cause breath to enter you, and
          you shall live.”
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// #12 · DIM-12-Romanesque-Cloister-Colonnade
// Psalm 84:1–4 / Psalm 27:4 · Weathered Travertine #C7B8A3 · Cloister Moss #586B5A
// Deep Nave Shadow #161512 · Clerestory Chalk #FAF6EE · Tarnished Pewter silver Foil
// Receding Wing Colonnades (|x| >= 6.48 > 5.6) + 18cm Nave Glide + 320 Cone-Occluded Motes
// ═════════════════════════════════════════════════════════════════════════════

const CLOISTER_NAVE_BACKDROP_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uLoopT;
uniform float uShutterOpen;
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
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float ang = 6.2831853 * uLoopT;

  vec3 naveShadow = vec3(0.0863, 0.0824, 0.0706); // #161512
  vec3 travertine = vec3(0.7804, 0.7216, 0.6392); // #C7B8A3
  vec3 mossCeladon = vec3(0.3451, 0.4196, 0.3529); // #586B5A
  vec3 chalkBeam = vec3(0.9804, 0.9647, 0.9333);  // #FAF6EE

  float absX = abs(uv.x - 0.5);
  float wingMask = smoothstep(0.28, 0.36, absX);

  // Subtle dressed stone texture in outer ambulatory aisles
  float stoneTex = fbm(p * vec2(5.5, 7.0));
  vec3 col = naveShadow + travertine * (stoneTex * 0.055 * wingMask);
  col += mossCeladon * (smoothstep(0.35, 0.0, uv.y) * 0.075 * wingMask);

  // Diagonal clerestory ambient bounce strictly in outer left & right cloister wings
  float leftRay = exp(-pow(((1.0 - uv.y) * 0.42 + uv.x - 0.24) * 5.2, 2.0));
  float rightRay = exp(-pow(((1.0 - uv.y) * 0.42 + (1.0 - uv.x) - 0.24) * 5.2, 2.0));
  float rayBounce = (leftRay + rightRay) * wingMask * uShutterOpen * (0.92 + 0.08 * sin(ang));

  col += mix(travertine, chalkBeam, 0.65) * rayBounce * 0.16;
  col = applyCenterLumaCap(col, uv, uLumaCap);

  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}
`;

const INCENSE_MOTE_COUNT = 320;
const CLOISTER_Z_BAYS = [3.3, 1.5, -0.3, -2.1] as const;

interface LightConeSpec {
  side: -1 | 1;
  origin: [number, number, number];
  dir: [number, number, number];
  length: number;
  startRadius: number;
  endRadius: number;
  centerPos: [number, number, number];
  quaternion: THREE.Quaternion;
}

interface IncenseMoteSeed {
  side: -1 | 1;
  baseX: number;
  baseY: number;
  baseZ: number;
  driftAmpX: number;
  driftAmpY: number;
  driftAmpZ: number;
  phase: number;
  baseScale: number;
  noiseSeed: number;
}

/**
 * Builds an open-ended volumetric Tyndall light-shaft cone geometry with smooth
 * vertex-color intensity tapering from clerestory window down to the aisle stones.
 */
function buildVolumetricConeGeometry(
  topRadius: number,
  bottomRadius: number,
  length: number,
  radialSegs = 28
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, radialSegs, 16, true);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cChalk = hexToRgb01("#FAF6EE");
  const cWarm = hexToRgb01("#C7B8A3");

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // +length/2 is clerestory aperture, -length/2 is floor termination
    const v = clamp01((y + length * 0.5) / length);
    const axialEnvelope = Math.pow(v, 0.65) * smoothstepJS(0.0, 0.22, v) * smoothstepJS(1.0, 0.86, v);
    const rgb = mix3(cWarm, cChalk, v);
    colors[i * 3] = rgb[0] * axialEnvelope;
    colors[i * 3 + 1] = rgb[1] * axialEnvelope;
    colors[i * 3 + 2] = rgb[2] * axialEnvelope;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Analytical ray-to-cylinder shadow check: tests whether the light ray from a high
 * clerestory aperture `origin` to an incense mote `P` is occluded in Z-depth / 3D space
 * by any Romanesque travertine column shaft before reaching `P`.
 */
function computeColumnShadowFactor(
  px: number,
  pz: number,
  ox: number,
  oz: number,
  colCenters: ReadonlyArray<[number, number]>,
  colRadius: number
): number {
  const dx = px - ox;
  const dz = pz - oz;
  const segLenSq = dx * dx + dz * dz;
  if (segLenSq < 1e-5) return 0;

  let maxOcc = 0;
  for (let c = 0; c < colCenters.length; c++) {
    const [cx, cz] = colCenters[c];
    const projT = ((cx - ox) * dx + (cz - oz) * dz) / segLenSq;
    if (projT > 0.04 && projT < 0.98) {
      const nearX = ox + dx * projT;
      const nearZ = oz + dz * projT;
      const dist = Math.hypot(cx - nearX, cz - nearZ);
      const occ = 1 - smoothstepJS(colRadius * 0.78, colRadius * 1.28, dist);
      if (occ > maxOcc) maxOcc = occ;
    }
  }
  return maxOcc;
}

const RomanesqueCloisterScene: React.FC<{ sec: number; t: number }> = ({ sec, t }) => {
  // 18cm (0.18 world unit) gentle forward nave camera glide over 0–2.8s + micro periodic hold
  const glideP = easeInOutCubic(clamp01(sec / 2.8));
  const shutterP = easeInOutCubic(clamp01((sec - 0.12) / 2.68));
  const holdFade = smoothstepJS(2.2, 3.1, sec);
  const naveAdvanceZ = 0.18 * glideP + 0.02 * Math.sin(TAU * t) * holdFade;

  const {
    envTex,
    travNormal,
    travDiffuse,
    lightCones,
    coneOuterGeo,
    coneCoreGeo,
    moteMesh,
    moteGeo,
    moteMat,
    moteSeeds,
    columnOccludersLeft,
    columnOccludersRight,
  } = useMemo(() => {
    const env = createStudioEnvTexture({
      zenith: "#434039",
      horizon: "#23211D",
      nadir: "#161512",
      keyLight: "#FAF6EE",
      rimLight: "#586B5A",
      keyAzimuth: 0.31,
    });
    const { normalMap, diffuseMap } = createTravertineTextures(1204);
    normalMap.repeat.set(2, 3);
    diffuseMap.repeat.set(2, 3);

    // Build 3 diagonal clerestory Tyndall light-shaft cones per wing (6 total)
    // All cones remain strictly inside outer wings (|X| >= 6.18)
    const cones: LightConeSpec[] = [];
    const bayMidZ = [2.4, 0.6, -1.2];
    const upAxis = new THREE.Vector3(0, 1, 0);

    for (const side of [-1, 1] as const) {
      bayMidZ.forEach((zMid, bIdx) => {
        const origin = new THREE.Vector3(side * 9.05, 3.45, zMid - 0.18);
        const target = new THREE.Vector3(side * 6.28, -2.85, zMid + 0.34 + bIdx * 0.05);
        const vec = new THREE.Vector3().subVectors(target, origin);
        const length = vec.length();
        const dir = vec.clone().normalize();
        const mid = new THREE.Vector3().addVectors(origin, target).multiplyScalar(0.5);
        // CylinderGeometry has top (+Y) at origin and bottom (-Y) at target -> +Y aligns with -dir
        const quat = new THREE.Quaternion().setFromUnitVectors(upAxis, dir.clone().negate());

        cones.push({
          side,
          origin: [origin.x, origin.y, origin.z],
          dir: [dir.x, dir.y, dir.z],
          length,
          startRadius: 0.28,
          endRadius: 0.86,
          centerPos: [mid.x, mid.y, mid.z],
          quaternion: quat,
        });
      });
    }

    const outerCone = buildVolumetricConeGeometry(0.28, 0.86, 6.92, 28);
    const coreCone = buildVolumetricConeGeometry(0.14, 0.46, 6.88, 24);

    // Precompute twin Romanesque column shaft XY/Z centers for true 3D light-cone occlusion
    const occL: Array<[number, number]> = [];
    const occR: Array<[number, number]> = [];
    for (const zBay of CLOISTER_Z_BAYS) {
      occL.push([-6.82, zBay], [-7.34, zBay]);
      occR.push([6.82, zBay], [7.34, zBay]);
    }

    // 320 micro-incense motes drifting through the left and right wing colonnades
    const mGeo = new THREE.IcosahedronGeometry(0.036, 1);
    const mMat = new THREE.MeshBasicMaterial({
      color: "#FAF6EE",
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const im = new THREE.InstancedMesh(mGeo, mMat, INCENSE_MOTE_COUNT);
    im.frustumCulled = false;

    const seeds: IncenseMoteSeed[] = new Array(INCENSE_MOTE_COUNT);
    const dummy = new THREE.Object3D();
    const initCol = new THREE.Color("#262520");

    for (let i = 0; i < INCENSE_MOTE_COUNT; i++) {
      const s = 12400 + i * 23;
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const baseX = side * (6.15 + pr(s + 1) * 2.55);
      const baseY = -2.45 + pr(s + 2) * 5.05;
      const baseZ = -2.15 + pr(s + 3) * 5.55;

      seeds[i] = {
        side,
        baseX,
        baseY,
        baseZ,
        driftAmpX: 0.22 + pr(s + 4) * 0.28,
        driftAmpY: 0.34 + pr(s + 5) * 0.42,
        driftAmpZ: 0.24 + pr(s + 6) * 0.32,
        phase: pr(s + 7) * TAU,
        baseScale: 0.55 + pr(s + 8) * 0.78,
        noiseSeed: pr(s + 9) * 10,
      };

      dummy.position.set(baseX, baseY, baseZ);
      dummy.scale.setScalar(seeds[i].baseScale * 0.5);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, initCol);
    }

    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;

    return {
      envTex: env,
      travNormal: normalMap,
      travDiffuse: diffuseMap,
      lightCones: cones,
      coneOuterGeo: outerCone,
      coneCoreGeo: coreCone,
      moteMesh: im,
      moteGeo: mGeo,
      moteMat: mMat,
      moteSeeds: seeds,
      columnOccludersLeft: occL,
      columnOccludersRight: occR,
    };
  }, []);

  useEffect(() => {
    return () => {
      envTex.dispose();
      travNormal.dispose();
      travDiffuse.dispose();
      coneOuterGeo.dispose();
      coneCoreGeo.dispose();
      moteGeo.dispose();
      moteMat.dispose();
    };
  }, [envTex, travNormal, travDiffuse, coneOuterGeo, coneCoreGeo, moteGeo, moteMat]);

  // Stateless per-frame evaluation of all 320 Z-depth & cone-intersected incense motes
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    const cShadowMote = hexToRgb01("#272621");
    const cMossDim = hexToRgb01("#4B594D");
    const cTravWarm = hexToRgb01("#DECFA8");
    const cChalkGold = hexToRgb01("#FAF6EE");

    const ang = TAU * t;
    const cosA = Math.cos(ang) * 0.55;
    const sinA = Math.sin(ang) * 0.55;

    for (let i = 0; i < INCENSE_MOTE_COUNT; i++) {
      const m = moteSeeds[i];
      const nX = noise3D("mote-x", m.noiseSeed + cosA, m.baseY * 0.5, sinA);
      const nY = noise3D("mote-y", m.noiseSeed, m.baseZ * 0.5 + cosA, sinA + 3.1);

      let px = m.baseX + Math.sin(ang + m.phase) * m.driftAmpX + nX * 0.18;
      const py = m.baseY + Math.cos(ang + m.phase * 0.8) * m.driftAmpY + nY * 0.22;
      const pz = m.baseZ + Math.sin(ang + m.phase * 1.3) * m.driftAmpZ;

      // Enforce wing containment so motes never drift across center SafeBox typography
      const minWingX = 6.02;
      if (Math.abs(px) < minWingX) {
        px = m.side * minWingX;
      }

      // Evaluate intersection with 3D diagonal clerestory light-shaft cones + column Z-occlusion
      let maxConeLit = 0;
      const occluders = m.side < 0 ? columnOccludersLeft : columnOccludersRight;

      for (let c = 0; c < lightCones.length; c++) {
        const cone = lightCones[c];
        if (cone.side !== m.side) continue;

        const vx = px - cone.origin[0];
        const vy = py - cone.origin[1];
        const vz = pz - cone.origin[2];

        const axialS = vx * cone.dir[0] + vy * cone.dir[1] + vz * cone.dir[2];
        if (axialS <= 0.1 || axialS >= cone.length) continue;

        const perpX = vx - cone.dir[0] * axialS;
        const perpY = vy - cone.dir[1] * axialS;
        const perpZ = vz - cone.dir[2] * axialS;
        const radialDist = Math.hypot(perpX, perpY, perpZ);

        const sFrac = axialS / cone.length;
        const coneR = cone.startRadius + (cone.endRadius - cone.startRadius) * sFrac;

        if (radialDist < coneR * 1.18) {
          const radialFalloff = 1 - smoothstepJS(coneR * 0.32, coneR * 1.15, radialDist);
          const axialFalloff = smoothstepJS(0.02, 0.16, sFrac) * smoothstepJS(1.0, 0.84, sFrac);
          const colShadow = computeColumnShadowFactor(
            px,
            pz,
            cone.origin[0],
            cone.origin[2],
            occluders,
            0.22
          );
          const lit = radialFalloff * axialFalloff * (1 - colShadow * 0.88) * shutterP;
          if (lit > maxConeLit) maxConeLit = lit;
        }
      }

      // Dark in nave shadow; illuminates radiant #FAF6EE chalk-gold ONLY inside light cones!
      const shadowRgb = mix3(cShadowMote, cMossDim, 0.25);
      const litMid = mix3(shadowRgb, cTravWarm, clamp01(maxConeLit * 1.45));
      const finalRgb = mix3(litMid, cChalkGold, Math.pow(clamp01(maxConeLit), 1.35));

      const opticalScale = m.baseScale * (0.48 + 0.96 * maxConeLit);
      dummy.position.set(px, py, pz);
      dummy.scale.setScalar(opticalScale);
      dummy.updateMatrix();
      moteMesh.setMatrixAt(i, dummy.matrix);

      tmpColor.setRGB(finalRgb[0], finalRgb[1], finalRgb[2]);
      moteMesh.setColorAt(i, tmpColor);
    }

    moteMesh.instanceMatrix.needsUpdate = true;
    if (moteMesh.instanceColor) {
      moteMesh.instanceColor.needsUpdate = true;
    }
  }, [
    moteMesh,
    moteSeeds,
    lightCones,
    columnOccludersLeft,
    columnOccludersRight,
    shutterP,
    t,
  ]);

  const beamPulse = shutterP * (0.93 + 0.07 * Math.sin(TAU * t));

  return (
    <>
      <primitive object={envTex} attach="environment" />
      <ambientLight color="#38352E" intensity={0.55} />
      <hemisphereLight args={["#C7B8A3", "#161512", 0.52]} />

      {/* High Clerestory Directional Sunbeams raking across Left & Right Cloister Colonnades */}
      <directionalLight
        position={[-11.0, 8.5, 4.2]}
        color="#FAF6EE"
        intensity={0.45 + 2.35 * beamPulse}
      />
      <directionalLight
        position={[11.0, 8.5, 4.2]}
        color="#FAF6EE"
        intensity={0.45 + 2.35 * beamPulse}
      />
      {/* Subtle Cloister Garden Celadon Bounce from Outer Ambulatory */}
      <pointLight position={[-8.8, -1.6, 1.5]} color="#586B5A" intensity={9} distance={10} decay={2} />
      <pointLight position={[8.8, -1.6, 1.5]} color="#586B5A" intensity={9} distance={10} decay={2} />

      <group position={[0, 0, naveAdvanceZ]}>
        {/* Left & Right Wing Receding Romanesque Travertine Cloister Arcades (|X| >= 6.48 > 5.6) */}
        {([-1, 1] as const).map((side) => {
          const innerColX = side * 6.82;
          const outerColX = side * 7.34;
          const archCenterX = side * 7.08;
          const aisleWallX = side * 9.18;

          return (
            <group key={side}>
              {/* Continuous Cloister Stylobate Parapet Curb & Moss-Patinated Base Plinth */}
              <mesh position={[archCenterX, -2.86, 0.6]}>
                <boxGeometry args={[1.08, 0.44, 7.6]} />
                <meshStandardMaterial
                  color="#586B5A"
                  map={travDiffuse}
                  normalMap={travNormal}
                  normalScale={NSCALE_MOSS}
                  roughness={0.88}
                  metalness={0.03}
                />
              </mesh>
              <mesh position={[archCenterX, -2.58, 0.6]}>
                <boxGeometry args={[1.16, 0.14, 7.65]} />
                <meshStandardMaterial
                  color="#C7B8A3"
                  map={travDiffuse}
                  normalMap={travNormal}
                  normalScale={NSCALE_TRAVERTINE}
                  roughness={0.8}
                  metalness={0.04}
                />
              </mesh>

              {/* Upper Romanesque Spandrel Frieze & Clerestory Cornice */}
              <mesh position={[archCenterX, 2.08, 0.6]}>
                <boxGeometry args={[0.82, 0.62, 7.6]} />
                <meshStandardMaterial
                  color="#C7B8A3"
                  map={travDiffuse}
                  normalMap={travNormal}
                  normalScale={NSCALE_TRAVERTINE}
                  roughness={0.82}
                  metalness={0.04}
                />
              </mesh>
              <mesh position={[side * 6.66, 2.42, 0.6]}>
                <boxGeometry args={[0.98, 0.14, 7.7]} />
                <meshStandardMaterial
                  color="#DED2BF"
                  map={travDiffuse}
                  normalMap={travNormal}
                  normalScale={NSCALE_TRAVERTINE}
                  roughness={0.76}
                  metalness={0.05}
                />
              </mesh>

              {/* 4 Receding Paired Romanesque Twin-Column Piers per Wing */}
              {CLOISTER_Z_BAYS.map((zPos, idx) => (
                <group key={idx} position={[0, 0, zPos]}>
                  {/* Shared Attic Stone Base Block */}
                  <mesh position={[archCenterX, -2.42, 0]}>
                    <boxGeometry args={[0.94, 0.18, 0.56]} />
                    <meshStandardMaterial
                      color="#8B9180"
                      map={travDiffuse}
                      normalMap={travNormal}
                      roughness={0.84}
                    />
                  </mesh>

                  {/* Twin Travertine Colonnette Shafts (Inner & Outer) */}
                  {[innerColX, outerColX].map((cx, cIdx) => (
                    <group key={cIdx} position={[cx, 0, 0]}>
                      {/* Moulded Torus Collar Base */}
                      <mesh position={[0, -2.26, 0]} rotation={[Math.PI * 0.5, 0, 0]}>
                        <torusGeometry args={[0.17, 0.055, 12, 24]} />
                        <meshStandardMaterial
                          color="#C7B8A3"
                          map={travDiffuse}
                          normalMap={travNormal}
                          roughness={0.78}
                        />
                      </mesh>
                      {/* Cylindrical Travertine Shaft */}
                      <mesh position={[0, -0.88, 0]}>
                        <cylinderGeometry args={[0.155, 0.175, 2.68, 24]} />
                        <meshStandardMaterial
                          color="#D5C7B3"
                          map={travDiffuse}
                          normalMap={travNormal}
                          normalScale={NSCALE_TRAVERTINE}
                          roughness={0.77}
                          metalness={0.04}
                        />
                      </mesh>
                      {/* Astragal Necking Ring */}
                      <mesh position={[0, 0.48, 0]} rotation={[Math.PI * 0.5, 0, 0]}>
                        <torusGeometry args={[0.165, 0.035, 10, 24]} />
                        <meshStandardMaterial color="#FAF6EE" roughness={0.72} />
                      </mesh>
                      {/* Romanesque Cushion Capital */}
                      <mesh position={[0, 0.65, 0]} rotation={[0, Math.PI * 0.25, 0]}>
                        <cylinderGeometry args={[0.29, 0.16, 0.3, 4]} />
                        <meshStandardMaterial
                          color="#C7B8A3"
                          map={travDiffuse}
                          normalMap={travNormal}
                          normalScale={NSCALE_TRAVERTINE}
                          roughness={0.8}
                        />
                      </mesh>
                    </group>
                  ))}

                  {/* Shared Sculpted Impost Abacus Block (innermost X edge = ±6.54 > 5.6!) */}
                  <mesh position={[archCenterX, 0.85, 0]}>
                    <boxGeometry args={[1.06, 0.14, 0.62]} />
                    <meshStandardMaterial
                      color="#DED2BF"
                      map={travDiffuse}
                      normalMap={travNormal}
                      roughness={0.75}
                    />
                  </mesh>

                  {/* Outward Transverse Cloister Vault Rib springing away from SafeBox to Outer Wall */}
                  <mesh position={[(outerColX + aisleWallX) * 0.5, 0.92, 0]}>
                    <torusGeometry args={[0.92, 0.11, 14, 32, Math.PI]} />
                    <meshStandardMaterial
                      color="#A69986"
                      map={travDiffuse}
                      normalMap={travNormal}
                      roughness={0.84}
                    />
                  </mesh>
                </group>
              ))}

              {/* 3 Longitudinal Semicircular Romanesque Arcade Arches connecting bays along Z */}
              {[0, 1, 2].map((bIdx) => {
                const zMid = (CLOISTER_Z_BAYS[bIdx] + CLOISTER_Z_BAYS[bIdx + 1]) * 0.5;
                return (
                  <group
                    key={bIdx}
                    position={[archCenterX, 0.9, zMid]}
                    rotation={[0, Math.PI * 0.5, 0]}
                  >
                    {/* Outer Dressed Archivolt Voussoir Ring */}
                    <mesh>
                      <torusGeometry args={[0.9, 0.165, 16, 44, Math.PI]} />
                      <meshStandardMaterial
                        color="#D2C3AE"
                        map={travDiffuse}
                        normalMap={travNormal}
                        normalScale={NSCALE_TRAVERTINE}
                        roughness={0.78}
                        metalness={0.04}
                      />
                    </mesh>
                    {/* Inner Recessed Celadon-Tinted Soffit Order */}
                    <mesh>
                      <torusGeometry args={[0.74, 0.095, 14, 38, Math.PI]} />
                      <meshStandardMaterial
                        color="#B3A592"
                        map={travDiffuse}
                        normalMap={travNormal}
                        roughness={0.82}
                      />
                    </mesh>
                  </group>
                );
              })}
            </group>
          );
        })}

        {/* Diagonal High-Clerestory Volumetric Tyndall Light-Shaft Cones */}
        {lightCones.map((cone, idx) => (
          <group key={idx} position={cone.centerPos} quaternion={cone.quaternion}>
            <mesh geometry={coneOuterGeo}>
              <meshBasicMaterial
                vertexColors
                transparent
                opacity={0.095 * beamPulse}
                blending={THREE.AdditiveBlending}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            <mesh geometry={coneCoreGeo}>
              <meshBasicMaterial
                vertexColors
                transparent
                opacity={0.135 * beamPulse}
                blending={THREE.AdditiveBlending}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        ))}

        {/* 320 Z-Depth & Light-Cone Evaluated Micro-Incense Motes */}
        <primitive object={moteMesh} />
      </group>
    </>
  );
};

export const Dim12RomanesqueCloisterColonnade: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, sec, t } = useTimeline();

  const shutterOpen = easeInOutCubic(clamp01((sec - 0.12) / 2.68));
  const archRuleP = easeOutExpo(clamp01((frame - 16) / 34));
  const bodyReveal = easeOutCubic(clamp01((frame - 28) / 30));
  const breathScale = 1 + 0.0035 * Math.sin(TAU * t);

  const naveUniforms = useMemo(
    () => ({
      uShutterOpen: shutterOpen,
    }),
    [shutterOpen]
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#161512", overflow: "hidden" }}>
      {/* Layer 1: Deep Nave Shadow (#161512) Sanctuary Backdrop with Wing Clerestory Bounce */}
      <ShaderStage
        fragmentShader={CLOISTER_NAVE_BACKDROP_SHADER}
        uniforms={naveUniforms}
        lumaCap={0.07}
      />

      {/* Layer 2: <ThreeCanvas> Receding Romanesque Cloister Arches & 320 Cone-Lit Incense Motes */}
      <ThreeCanvas
        width={WALL_W}
        height={WALL_H}
        camera={{ position: [0, 0, 11.5], fov: 34, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: true }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <RomanesqueCloisterScene sec={sec} t={t} />
      </ThreeCanvas>

      {/* Soft Deep Nave Shadow Center Cushion ensuring > 14:1 Sanctuary Contrast */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 37% 64% at 50% 50%, rgba(22, 21, 18, 0.94) 0%, rgba(22, 21, 18, 0.72) 66%, rgba(22, 21, 18, 0) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Layer 3: SATOSHI Rubric + ERODE wght 500 + Tarnished Pewter silver Foil inside SafeBox */}
      <SafeBox
        showGuides={showGuides}
        style={{
          padding: "28px 48px",
          transform: `scale(${breathScale.toFixed(5)})`,
        }}
      >
        {/* SATOSHI (+0.16em rubric kicker, >= 22px) */}
        <MaskedLine delay={3} duration={24} distance={22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SATOSHI,
              fontVariationSettings: '"wght" 600',
              fontWeight: 600,
              fontSize: 22,
              lineHeight: 1.2,
              letterSpacing: "0.16em",
              paddingLeft: "0.16em",
              textTransform: "uppercase",
              color: "#C7B8A3",
              marginBottom: 20,
            }}
          >
            PSALM 84:1–2 <span style={{ color: "#586B5A" }}>·</span> SACRED LITURGY{" "}
            <span style={{ color: "#586B5A" }}>·</span> COURTS OF THE LORD
          </div>
        </MaskedLine>

        {/* Delicate Romanesque Semicircular Arch Rule */}
        <svg width={210} height={24} style={{ marginBottom: 18, overflow: "visible" }}>
          <DrawPath
            d="M 16 18 L 88 18 A 17 17 0 0 1 122 18 L 194 18"
            progress={archRuleP}
            stroke="#C7B8A3"
            strokeWidth={1.5}
            opacity={0.78}
            spark
            sparkColor="#FAF6EE"
          />
          <circle
            cx={105}
            cy={15}
            r={3}
            fill="#586B5A"
            opacity={clamp01(archRuleP * 1.3)}
          />
        </svg>

        {/* ERODE wght 500 Headline + Tarnished Pewter silver MetallicFoilText */}
        <BaselineGlide delay={10} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 58,
              lineHeight: 1.16,
              color: "#FAF6EE",
              textShadow: "0 8px 28px rgba(10, 9, 8, 0.82)",
            }}
          >
            “How lovely is your dwelling place,
          </div>
        </BaselineGlide>

        <BaselineGlide delay={17} duration={28}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ERODE,
              fontVariationSettings: '"wght" 500',
              fontWeight: 500,
              fontSize: 62,
              lineHeight: 1.16,
              color: "#FAF6EE",
              marginTop: 4,
              marginBottom: 24,
              textShadow: "0 8px 28px rgba(10, 9, 8, 0.82)",
            }}
          >
            <MetallicFoilText metal="silver">O Lord of hosts!</MetallicFoilText>”
          </div>
        </BaselineGlide>

        {/* ERODE True Italic Psalm 84:2 Supporting Body (>= 30px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.ERODE,
            fontStyle: "italic",
            fontVariationSettings: '"wght" 430',
            fontWeight: 430,
            fontSize: 31,
            lineHeight: 1.38,
            color: "#DFD4C3",
            maxWidth: 850,
            marginBottom: 22,
            opacity: bodyReveal,
            transform: `translateY(${((1 - bodyReveal) * 14).toFixed(2)}px)`,
          }}
        >
          My soul longs, yes, faints for the courts of the Lord; my heart and flesh sing for joy
          to the living God.
        </div>

        {/* Companion Liturgical Colophon (Psalm 27:4, >= 22px) */}
        <div
          style={{
            fontFamily: FOUNDRY_FONTS.SATOSHI,
            fontVariationSettings: '"wght" 500',
            fontWeight: 500,
            fontSize: 22,
            lineHeight: 1.2,
            letterSpacing: "0.16em",
            paddingLeft: "0.16em",
            textTransform: "uppercase",
            color: "#8E9E8F",
            opacity: bodyReveal,
          }}
        >
          ONE THING HAVE I ASKED <span style={{ color: "#C7B8A3" }}>·</span> PSALM 27:4 ESV
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ─── Exported World 02 (Designs #11–#12) Anthology Registry Specs ────────────

export const MONUMENTS_B_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "DIM-11-Obsidian-Dry-Bones-Ruach",
    world: "W02",
    number: 11,
    title: "4,500-Instance Valley of Dry Bones Ruach Breath Vortex",
    component: Dim11ObsidianDryBonesRuach,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "DIM-12-Romanesque-Cloister-Colonnade",
    world: "W02",
    number: 12,
    title: "Receding Travertine Cloister Arches & Z-Depth Incense Dust",
    component: Dim12RomanesqueCloisterColonnade,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
