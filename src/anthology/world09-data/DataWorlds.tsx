import React from "react";
import { AbsoluteFill, interpolate, interpolateColors } from "remotion";
import { Audio } from "@remotion/media";
import { useAudioData, visualizeAudio } from "@remotion/media-utils";
import { evolvePath, getLength, getPointAtLength } from "@remotion/paths";
import {
  geoGraticule,
  geoInterpolate,
  geoNaturalEarth1,
  geoPath,
} from "d3-geo";
import { scaleBand, scaleSqrt } from "d3-scale";
import { arc, curveCatmullRom, line, linkHorizontal } from "d3-shape";
import { feature } from "topojson-client";
import worldAtlas from "world-atlas/countries-110m.json";
import { DrawPath, MaskedLine, OpticalGlow } from "../../core/Materials";
import { SafeBox } from "../../core/SafeBox";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../core/WebGLStage";
import {
  FPS,
  SAFE,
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
import {
  BaselineGlide,
  KerningSettle,
} from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #41 · DAT-41-Chladni-Cymatics-Psalm150
// Psalm 150:3–6 / Job 38:7 ("When the Morning Stars Sang Together")
// WebGL2 2D Chladni standing-wave brass-plate PDE:
//   a * sin(PI * n * x) * sin(PI * m * y) + b * sin(PI * m * x) * sin(PI * n * y) = 0
// Morphs smoothly across sacred eigenmodes (3, 5) at 0–1.5s (f36) -> (4, 7) -> (5, 8) (f180),
// driven by a deterministic periodic harmonic chord envelope with optional live
// @remotion/media-utils 16-band visualizeAudio FFT spectral-centroid driver.
// ═══════════════════════════════════════════════════════════════════════════════

const DAT41_PALETTE = {
  acousticMahogany: "#0A0806",
  soundboardBronze: "#17120C",
  silicaSand: "#EFE3C8",
  nodalCopper: "#C47D38",
} as const;

const CHLADNI_CYMATICS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uLoopT;
uniform float uTime;
uniform float uLumaCap;
uniform vec3 uModeWeights;
uniform vec2 uHarmonicAB;
uniform float uSaltation;
uniform float uAudioEnergy;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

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

// Exact 2D Chladni standing-wave PDE mode evaluator:
// a * sin(PI * n * x) * sin(PI * m * y) + b * sin(PI * m * x) * sin(PI * n * y)
float chladniPDE(vec2 q, float n, float m, float a, float b) {
  return a * sin(PI * n * q.x) * sin(PI * m * q.y)
       + b * sin(PI * m * q.x) * sin(PI * n * q.y);
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 centered = uv - 0.5;
  float ang = TAU * uLoopT;

  // Palette colors
  vec3 mahogany    = vec3(0.0392, 0.0314, 0.0235); // #0A0806
  vec3 bronzePlate = vec3(0.0902, 0.0706, 0.0471); // #17120C
  vec3 silicaSand  = vec3(0.9373, 0.8902, 0.7843); // #EFE3C8
  vec3 nodalCopper = vec3(0.7686, 0.4902, 0.2196); // #C47D38

  // Symmetrical aspect-balanced brass soundboard coordinates centered on clamped post
  // Preserves exact bilateral mandala symmetry across both 437px wings & rims
  float sx = 0.5 + sqrt(centered.x * centered.x + 0.00018) * 1.96;
  float sy = 0.5 + sqrt(centered.y * centered.y + 0.00018) * 1.06;
  vec2 plateCoord = vec2(sx, sy);

  float a = uHarmonicAB.x;
  float b = uHarmonicAB.y;

  // Superposition of the three sacred Chladni eigenmodes: (3,5), (4,7), (5,8)
  float f35 = chladniPDE(plateCoord, 3.0, 5.0, a, b);
  float f47 = chladniPDE(plateCoord, 4.0, 7.0, a, b);
  float f58 = chladniPDE(plateCoord, 5.0, 8.0, a, b);

  float normW = max(length(uModeWeights), 0.001);
  float field = (uModeWeights.x * f35 + uModeWeights.y * f47 + uModeWeights.z * f58) / normW;

  // Screen-space gradient normalization so zero-crossing sand ridges keep crisp physical width
  vec2 gradF = vec2(dFdx(field), dFdy(field));
  float gradMag = max(length(gradF), 0.0040);
  float nodalPx = abs(field) / gradMag;

  // Anisotropic brushed soundboard bronze & mahogany grain
  float brushFine = vnoise(vec2(uv.x * 42.0, uv.y * 290.0));
  float brushMacro = vnoise(vec2(uv.x * 7.0 + 1.4, uv.y * 22.0));
  float radialRosette = 0.5 + 0.5 * cos(length(centered * vec2(aspect, 1.0)) * 34.0);
  float rakingSheen = 0.5 + 0.5 * cos((centered.x * 1.7 + centered.y * 0.8) * 2.6 - ang);

  vec3 boardCol = mix(mahogany, bronzePlate, 0.36 + 0.44 * brushMacro + 0.14 * brushFine);
  boardCol += nodalCopper * (0.025 * rakingSheen + 0.014 * smoothstep(0.92, 1.0, radialRosette));

  // Center resonance well attenuation:
  // Blazes prominently across outer 437px wings (|uv.x - 0.5| > 0.27) & upper/lower rims,
  // cushioned deeply over the center SafeBox typography well for > 11:1 contrast
  float safeWellX = smoothstep(0.58, 0.34, abs(centered.x) * 2.0);
  float safeWellY = smoothstep(0.84, 0.46, abs(centered.y) * 2.0);
  float centerCushion = 1.0 - 0.82 * (safeWellX * safeWellY);

  // Multi-scale procedural silica sand particles coalescing along nodal zero-crossings
  vec2 pix = gl_FragCoord.xy;
  float jitterPhase = floor(uLoopT * 30.0 + 1e-4);
  vec2 saltOffset = vec2(
    sin(ang * 3.0 + pix.y * 0.13),
    cos(ang * 3.0 + pix.x * 0.11)
  ) * (1.2 + 2.6 * uSaltation);

  float coarseSand = hash21(floor(pix * 0.62));
  float fineSand = hash21(floor(pix * 1.18 + 19.3));
  float liveSalt = hash21(floor((pix + saltOffset) * 0.72 + mod(jitterPhase, 30.0) * 0.01));

  // Copper vibration skirt (nodalPx < 15px) + sharp silica sand ridge crest (nodalPx < 4.8px)
  float ridgeWidthBoost = 1.0 + 0.22 * uAudioEnergy;
  float copperSkirt = exp(-nodalPx / (10.5 * ridgeWidthBoost));
  float sandPile = smoothstep(6.2 * ridgeWidthBoost, 0.75, nodalPx);
  float sandCore = smoothstep(2.6 * ridgeWidthBoost, 0.15, nodalPx);

  // Granular particle threshold: dense packed grains at nodal center, sparse grains on slopes
  float grainDensity = smoothstep(1.0 - copperSkirt * 0.92, 1.0, coarseSand * 0.68 + fineSand * 0.32);
  float saltationScatter = uSaltation * smoothstep(24.0, 4.0, nodalPx) * step(0.955, liveSalt);

  vec3 col = boardCol;

  // Warm nodal copper acoustic slope & metallic soundboard resonance
  col = mix(col, nodalCopper * (0.68 + 0.34 * fineSand), copperSkirt * 0.68 * centerCushion);

  // Illuminated granular silica sand crest (#EFE3C8)
  float sandMask = clamp(sandPile * (0.58 + 0.56 * grainDensity) + sandCore * 0.55 + saltationScatter * 0.72, 0.0, 1.0);
  vec3 litSand = mix(nodalCopper, silicaSand, clamp(0.45 + 0.55 * sandCore + 0.25 * fineSand, 0.0, 1.0));
  col = mix(col, litSand, sandMask * centerCushion);

  // Subtle brass soundboard bevel frame near outer LED edges
  float outerRim = smoothstep(0.955, 0.992, max(abs(centered.x) * 2.0, abs(centered.y) * 2.0));
  col = mix(col, nodalCopper * 0.28, outerRim * 0.45);

  // Enforce strict Rec.709 SafeBox luma ceiling (lumaCap = 0.16)
  col = applyCenterLumaCap(col, uv, uLumaCap);

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

interface ChladniAudioMetrics {
  bands: number[];
  centroid: number;
  rms: number;
}

const Dat41LiveAudioProbe: React.FC<{
  audioSrc: string;
  onMetrics: (m: ChladniAudioMetrics | null) => void;
}> = ({ audioSrc, onMetrics }) => {
  const { frame, fps } = useTimeline();
  const audioData = useAudioData(audioSrc);

  const metrics = React.useMemo<ChladniAudioMetrics | null>(() => {
    if (!audioData) return null;
    const raw = visualizeAudio({
      audioData,
      frame,
      fps,
      numberOfSamples: 16,
      smoothing: true,
    });
    let weightedSum = 0;
    let totalAmp = 0;
    let sqSum = 0;
    for (let i = 0; i < raw.length; i++) {
      const v = clamp01(raw[i] ?? 0);
      weightedSum += v * (i / Math.max(1, raw.length - 1));
      totalAmp += v;
      sqSum += v * v;
    }
    const centroid = totalAmp > 0.001 ? weightedSum / totalAmp : 0.45;
    const rms = Math.sqrt(sqSum / Math.max(1, raw.length));
    return { bands: raw, centroid, rms };
  }, [audioData, frame, fps]);

  React.useLayoutEffect(() => {
    onMetrics(metrics);
  }, [metrics, onMetrics]);

  return <Audio src={audioSrc} />;
};

function computeFallbackSpectrum(sec: number, t: number): ChladniAudioMetrics {
  // Deterministic 16-band harmonic overtone chord envelope matching (3,5) -> (4,7) -> (5,8)
  const stageShift = clamp01((sec - 1.35) / 2.6);
  const peakBand = 3.5 + stageShift * 6.5 + Math.sin(TAU * t * 2) * 1.1;
  const bands: number[] = [];
  let weightedSum = 0;
  let totalAmp = 0;
  let sqSum = 0;

  for (let i = 0; i < 16; i++) {
    const dist = Math.abs(i - peakBand);
    const fundamental = Math.exp(-(dist * dist) / 7.5);
    const overtone =
      0.28 *
      (0.5 + 0.5 * Math.sin(TAU * t * (2 + (i % 3)) + i * 0.72)) *
      (0.4 + 0.6 * pr(410 + i * 13));
    const amp = clamp01(0.16 + fundamental * 0.64 + overtone);
    bands.push(amp);
    weightedSum += amp * (i / 15);
    totalAmp += amp;
    sqSum += amp * amp;
  }

  return {
    bands,
    centroid: totalAmp > 0 ? weightedSum / totalAmp : 0.5,
    rms: Math.sqrt(sqSum / 16),
  };
}

export const Dat41ChladniCymaticsPsalm150: React.FC<AnthologyCompProps> = ({
  showGuides = false,
  audioSrc,
}) => {
  const { sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const cleanAudioSrc =
    typeof audioSrc === "string" && audioSrc.trim().length > 0
      ? audioSrc.trim()
      : null;

  const [liveMetrics, setLiveMetrics] =
    React.useState<ChladniAudioMetrics | null>(null);

  const fallbackMetrics = React.useMemo(
    () => computeFallbackSpectrum(sec, t),
    [sec, t]
  );
  const activeSpectrum =
    cleanAudioSrc && liveMetrics ? liveMetrics : fallbackMetrics;

  // Deterministic sacred eigenmode morphing schedule:
  // 0–1.5s (including f36 = 1.2s): Mode (n=3, m=5)
  // 1.5–3.6s: Smooth bifurcation through Mode (n=4, m=7)
  // 3.6–10.0s (including f180 = 6.0s): Mode (n=5, m=8)
  const morphTo47 = easeInOutCubic(clamp01((sec - 1.48) / 0.92));
  const morphTo58 = easeInOutCubic(clamp01((sec - 3.35) / 1.05));

  let w35 = 1 - morphTo47;
  let w47 = morphTo47 * (1 - morphTo58);
  let w58 = morphTo58;

  // If live audioSrc is active after reveal, allow spectral centroid to subtly bias harmonic blend
  if (cleanAudioSrc && liveMetrics && sec > 4.6) {
    const c = clamp01(liveMetrics.centroid);
    w35 = clamp01((0.36 - c) * 1.4);
    w47 = clamp01(1 - Math.abs(c - 0.48) * 2.4) * 0.45;
    w58 = clamp01(0.45 + c * 0.85);
  }

  // Sand saltation energy peaks naturally during eigenmode transitions + audio swells
  const transitionPulse =
    Math.sin(morphTo47 * Math.PI) * 0.85 + Math.sin(morphTo58 * Math.PI) * 0.9;
  const saltation = clamp01(
    transitionPulse + (activeSpectrum.rms - 0.35) * 0.55
  );

  // Periodic harmonic chord coefficients (a, b) with opposite signs for closed Chladni mandala petals
  const chordDrift = Math.sin(TAU * t * 2) * 0.14;
  const harmA = 0.86 + chordDrift;
  const harmB = -0.74 + Math.cos(TAU * t * 2) * 0.14;

  // Active live telemetry display mode (n, m) and resonant pitch Hz
  const activeMode =
    w58 >= w47 && w58 >= w35
      ? { n: 5, m: 8, hz: 720 }
      : w47 >= w35
        ? { n: 4, m: 7, hz: 576 }
        : { n: 3, m: 5, hz: 432 };

  const uniforms = React.useMemo(
    () => ({
      uModeWeights: [w35, w47, w58],
      uHarmonicAB: [harmA, harmB],
      uSaltation: saltation,
      uAudioEnergy: activeSpectrum.rms,
    }),
    [w35, w47, w58, harmA, harmB, saltation, activeSpectrum.rms]
  );

  const headerOpacity = easeOutCubic(clamp01(sec / 0.7));
  const dividerScale = easeOutExpo(clamp01((sec - 0.35) / 0.9));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: DAT41_PALETTE.acousticMahogany,
        overflow: "hidden",
      }}
    >
      {cleanAudioSrc && (
        <Dat41LiveAudioProbe
          audioSrc={cleanAudioSrc}
          onMetrics={setLiveMetrics}
        />
      )}

      {/* WebGL2 2D Chladni Standing-Wave Brass Soundboard (lumaCap = 0.16) */}
      <ShaderStage
        fragmentShader={CHLADNI_CYMATICS_SHADER}
        uniforms={uniforms}
        lumaCap={0.16}
      />

      {/* Subtle acoustic rosette calibration marks in far outer corners */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <radialGradient id={`${uid}-well`} cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor={DAT41_PALETTE.acousticMahogany}
              stopOpacity="0.82"
            />
            <stop
              offset="68%"
              stopColor={DAT41_PALETTE.acousticMahogany}
              stopOpacity="0.46"
            />
            <stop
              offset="100%"
              stopColor={DAT41_PALETTE.acousticMahogany}
              stopOpacity="0"
            />
          </radialGradient>
        </defs>
        <ellipse
          cx={WALL_W / 2}
          cy={WALL_H / 2}
          rx={535}
          ry={245}
          fill={`url(#${uid}-well)`}
        />
      </svg>

      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "center",
          alignItems: "center",
          padding: "28px 44px",
          gap: 18,
        }}
      >
        {/* Live Eigenmode Telemetry Pill + 16-Band FFT Spectral Meter */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "8px 18px",
            borderRadius: 999,
            backgroundColor: "rgba(10, 8, 6, 0.88)",
            border: "1px solid rgba(196, 125, 56, 0.42)",
            boxShadow: "0 8px 28px rgba(10, 8, 6, 0.72)",
            opacity: headerOpacity,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "flex-end",
              gap: 2.5,
              height: 16,
            }}
          >
            {activeSpectrum.bands.map((amp, idx) => (
              <span
                key={idx}
                style={{
                  width: 3,
                  height: `${Math.round(4 + clamp01(amp) * 12)}px`,
                  borderRadius: 1.5,
                  backgroundColor:
                    idx >= 5 && idx <= 11
                      ? DAT41_PALETTE.silicaSand
                      : DAT41_PALETTE.nodalCopper,
                  opacity: 0.88,
                }}
              />
            ))}
          </div>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 17,
              fontWeight: 600,
              letterSpacing: "0.14em",
              fontVariantNumeric: "tabular-nums",
              color: DAT41_PALETTE.nodalCopper,
              textTransform: "uppercase",
            }}
          >
            EIGENMODE (n={activeMode.n}, m={activeMode.m}) · {activeMode.hz} HZ
            · PSALM 150:3–6 · JOB 38:7
          </span>
        </div>

        {/* Cushioned Resonance Well Sanctuary Plaque for Effortless 80-ft Legibility */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "22px 38px 26px",
            borderRadius: 18,
            backgroundColor: "rgba(10, 8, 6, 0.80)",
            border: "1px solid rgba(196, 125, 56, 0.24)",
            boxShadow: "0 16px 48px rgba(10, 8, 6, 0.76)",
            maxWidth: 940,
          }}
        >
          <KerningSettle delay={4} duration={28} fromEm={0.045} toEm={-0.012}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.BOSKA,
                fontVariationSettings: '"wght" 650',
                fontWeight: 650,
                fontSize: 64,
                lineHeight: 1.08,
                color: DAT41_PALETTE.silicaSand,
                textShadow: "0 4px 24px rgba(10, 8, 6, 0.9)",
              }}
            >
              When the Morning Stars Sang Together
            </div>
          </KerningSettle>

          {/* Nodal Copper Standing-Wave Divider */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              margin: "18px 0 16px",
              width: 320,
              justifyContent: "center",
              opacity: dividerScale,
              transform: `scaleX(${0.35 + 0.65 * dividerScale})`,
            }}
          >
            <div
              style={{
                flex: 1,
                height: 1.5,
                background: `linear-gradient(90deg, rgba(196,125,56,0), ${DAT41_PALETTE.nodalCopper})`,
              }}
            />
            <div
              style={{
                width: 7,
                height: 7,
                transform: "rotate(45deg)",
                backgroundColor: DAT41_PALETTE.silicaSand,
                border: `1.5px solid ${DAT41_PALETTE.nodalCopper}`,
              }}
            />
            <div
              style={{
                flex: 1,
                height: 1.5,
                background: `linear-gradient(90deg, ${DAT41_PALETTE.nodalCopper}, rgba(196,125,56,0))`,
              }}
            />
          </div>

          <BaselineGlide delay={12} duration={24}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.SATOSHI,
                fontVariationSettings: '"wght" 500',
                fontWeight: 500,
                fontSize: 29,
                lineHeight: 1.34,
                color: DAT41_PALETTE.silicaSand,
                opacity: 0.95,
                maxWidth: 850,
              }}
            >
              “Let everything that has breath praise the Lord! Praise the Lord!”
            </div>
          </BaselineGlide>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #42 · DAT-42-Unreached-Geodesic-Sending-Arcs
// Romans 15:20–21 / Acts 13:2–3 ("Where Christ Has Not Already Been Named")
// d3-geo geoNaturalEarth1().scale(335).translate([950, 385]) + topojson-client
// countries-110m world landmasses + 10°N–40°N shaded latitude window + pulsing
// brass origin pin at Your City, ST [-98.58, 39.83] launching 7 spherical geodesic
// arcs (geoInterpolate, 4.2px DrawPath with head sparks) into 7 partner hubs,
// igniting area-true d3-scale scaleSqrt vermilion sonar beacon rings.
// ═══════════════════════════════════════════════════════════════════════════════

const DAT42_PALETTE = {
  pineOcean: "#0A1713",
  mossLand: "#172E26",
  coastlineRule: "#2D5245",
  burnishedBrass: "#D9A85B",
  beaconVermilion: "#D94E34",
  ivory: "#F4EFE6",
} as const;

const SAMPLE_ORIGIN: [number, number] = [-98.58, 39.83];

interface SendingPartnerHub {
  id: string;
  name: string;
  coords: [number, number];
  gateway: [number, number];
  unreachedWeight: number;
  launchDelaySec: number;
  labelDx: number;
  labelDy: number;
  labelAnchor: "start" | "middle" | "end";
}

const PARTNER_HUBS_1040: SendingPartnerHub[] = [
  {
    id: "casablanca",
    name: "Casablanca",
    coords: [-7.59, 33.57],
    gateway: [-52.0, 32.5],
    unreachedWeight: 42,
    launchDelaySec: 0.6,
    labelDx: -12,
    labelDy: 24,
    labelAnchor: "end",
  },
  {
    id: "cairo",
    name: "Cairo",
    coords: [31.24, 30.04],
    gateway: [-34.0, 29.0],
    unreachedWeight: 68,
    launchDelaySec: 0.74,
    labelDx: 12,
    labelDy: 22,
    labelAnchor: "start",
  },
  {
    id: "addis-ababa",
    name: "Addis Ababa",
    coords: [38.76, 9.03],
    gateway: [-30.0, 14.0],
    unreachedWeight: 58,
    launchDelaySec: 0.88,
    labelDx: 0,
    labelDy: 28,
    labelAnchor: "middle",
  },
  {
    id: "tashkent",
    name: "Tashkent",
    coords: [69.24, 41.3],
    gateway: [-16.0, 36.5],
    unreachedWeight: 52,
    launchDelaySec: 1.02,
    labelDx: 14,
    labelDy: 14,
    labelAnchor: "start",
  },
  {
    id: "delhi",
    name: "Delhi",
    coords: [77.21, 28.61],
    gateway: [-10.0, 25.5],
    unreachedWeight: 100,
    launchDelaySec: 1.16,
    labelDx: 16,
    labelDy: 6,
    labelAnchor: "start",
  },
  {
    id: "bangkok",
    name: "Bangkok",
    coords: [100.5, 13.76],
    gateway: [8.0, 7.5],
    unreachedWeight: 74,
    launchDelaySec: 1.3,
    labelDx: -16,
    labelDy: -10,
    labelAnchor: "end",
  },
  {
    id: "jakarta",
    name: "Jakarta",
    coords: [106.85, -6.21],
    gateway: [16.0, -13.0],
    unreachedWeight: 86,
    launchDelaySec: 1.44,
    labelDx: -42,
    labelDy: 6,
    labelAnchor: "end",
  },
];

export const Dat42UnreachedGeodesicSendingArcs: React.FC<
  AnthologyCompProps
> = ({ showGuides = false }) => {
  const { sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  const geoData = React.useMemo(() => {
    const proj = geoNaturalEarth1().scale(335).translate([950, 412]);
    const pathGen = geoPath(proj);

    const sphereD = pathGen({ type: "Sphere" }) ?? "";
    const graticuleD = pathGen(geoGraticule().step([20, 20])()) ?? "";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const countriesObj = (worldAtlas as any).objects.countries;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const countriesGeo = feature(worldAtlas as any, countriesObj) as any;
    const landPaths: string[] = (countriesGeo.features ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((f: any) => pathGen(f) ?? "")
      .filter(Boolean);

    // Build curved 10°N–40°N latitude window band across Africa & Asia (lon -18° to +146°)
    const lonMin = -18;
    const lonMax = 146;
    const topEdge: [number, number][] = [];
    const bottomEdge: [number, number][] = [];
    for (let lon = lonMin; lon <= lonMax; lon += 2) {
      const pTop = proj([lon, 40]);
      const pBot = proj([lon, 10]);
      if (pTop) topEdge.push(pTop);
      if (pBot) bottomEdge.push(pBot);
    }

    const fmtLine = (pts: [number, number][]) =>
      pts
        .map(
          ([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`
        )
        .join(" ");

    const topLatD = fmtLine(topEdge);
    const botLatD = fmtLine(bottomEdge);
    const bandPolyD = [
      topLatD,
      ...bottomEdge
        .slice()
        .reverse()
        .map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`),
      "Z",
    ].join(" ");

    const samplePt = proj(SAMPLE_ORIGIN) ?? [482, 175];

    // Area-true d3-scale scaleSqrt beacon radius scale
    const rScale = scaleSqrt().domain([0, 100]).range([8, 22]);

    const smoothSpline = line<[number, number]>()
      .x((d) => d[0])
      .y((d) => d[1])
      .curve(curveCatmullRom.alpha(0.5));

    // Spherical great-circle geodesic sending arcs computed via d3-geo geoInterpolate
    const hubs = PARTNER_HUBS_1040.map((hub) => {
      const leg1 = geoInterpolate(SAMPLE_ORIGIN, hub.gateway);
      const leg2 = geoInterpolate(hub.gateway, hub.coords);
      const pts: [number, number][] = [];
      const stepsPerLeg = 28;

      for (let i = 0; i <= stepsPerLeg; i++) {
        const s = i / stepsPerLeg;
        const p = proj(leg1(s));
        if (p) pts.push(p);
      }
      for (let i = 1; i <= stepsPerLeg; i++) {
        const s = i / stepsPerLeg;
        const p = proj(leg2(s));
        if (p) pts.push(p);
      }

      const arcD = smoothSpline(pts) ?? "";
      const arcLen = arcD ? getLength(arcD) : 1;
      const destPt = proj(hub.coords) ?? pts[pts.length - 1] ?? [1100, 250];
      const beaconR = rScale(hub.unreachedWeight);

      return {
        ...hub,
        arcD,
        arcLen,
        destPt,
        beaconR,
      };
    });

    return {
      sphereD,
      graticuleD,
      landPaths,
      bandPolyD,
      topLatD,
      botLatD,
      lat40TagPt: proj([112, 40]) ?? [1432, 149],
      lat10TagPt: bottomEdge[0] ?? [858, 326],
      samplePt,
      hubs,
    };
  }, []);

  // 0–0.8s: Sample brass origin pin blooms & pulses
  const originReveal = easeOutExpo(clamp01(sec / 0.75));
  const originPulse = 0.5 + 0.5 * Math.sin(TAU * t * 3);
  const mapFade = easeOutCubic(clamp01(sec / 0.65));
  const bandReveal = easeOutCubic(clamp01((sec - 0.25) / 0.85));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: DAT42_PALETTE.pineOcean,
        overflow: "hidden",
      }}
    >
      {/* Subtle Deep Pine Ocean Vignette & Warm Geodesic Glow */}
      <OpticalGlow
        x={geoData.samplePt[0]}
        y={geoData.samplePt[1]}
        radius={210}
        color="217, 168, 91"
        intensity={0.18 * originReveal}
      />
      <OpticalGlow
        x={1240}
        y={285}
        radius={390}
        color="217, 78, 52"
        intensity={0.13 * bandReveal}
      />

      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{
          position: "absolute",
          inset: 0,
          opacity: mapFade,
        }}
      >
        <defs>
          <linearGradient
            id={`${uid}-band-grad`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <stop
              offset="0%"
              stopColor={DAT42_PALETTE.beaconVermilion}
              stopOpacity="0.06"
            />
            <stop
              offset="45%"
              stopColor={DAT42_PALETTE.beaconVermilion}
              stopOpacity="0.17"
            />
            <stop
              offset="100%"
              stopColor={DAT42_PALETTE.beaconVermilion}
              stopOpacity="0.09"
            />
          </linearGradient>
          <filter
            id={`${uid}-arc-glow`}
            x="-15%"
            y="-25%"
            width="130%"
            height="150%"
          >
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation="4"
              floodColor={DAT42_PALETTE.burnishedBrass}
              floodOpacity="0.38"
            />
          </filter>
        </defs>

        {/* Natural Earth Globe Horizon & Graticule Mesh */}
        <path
          d={geoData.sphereD}
          fill="rgba(23, 46, 38, 0.20)"
          stroke={DAT42_PALETTE.coastlineRule}
          strokeWidth={1.6}
          opacity={0.55}
        />
        <path
          d={geoData.graticuleD}
          fill="none"
          stroke={DAT42_PALETTE.coastlineRule}
          strokeWidth={0.9}
          opacity={0.28}
        />

        {/* World Landmasses (countries-110m) */}
        <g>
          {geoData.landPaths.map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill={DAT42_PALETTE.mossLand}
              stroke={DAT42_PALETTE.coastlineRule}
              strokeWidth={1.15}
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Shaded 10°N–40°N Latitude Window Band Across Africa & Asia */}
        <g opacity={bandReveal}>
          <path d={geoData.bandPolyD} fill={`url(#${uid}-band-grad)`} />
          <path
            d={geoData.topLatD}
            fill="none"
            stroke={DAT42_PALETTE.beaconVermilion}
            strokeWidth={1.8}
            strokeDasharray="8 6"
            opacity={0.62}
          />
          <path
            d={geoData.botLatD}
            fill="none"
            stroke={DAT42_PALETTE.beaconVermilion}
            strokeWidth={1.8}
            strokeDasharray="8 6"
            opacity={0.62}
          />
          {/* Unobstructed Latitude Telemetry Tags Inside SafeBox */}
          <text
            x={geoData.lat40TagPt[0]}
            y={geoData.lat40TagPt[1] - 7}
            textAnchor="middle"
            fill={DAT42_PALETTE.beaconVermilion}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={14.5}
            fontWeight={700}
            opacity={0.9}
          >
            40°N
          </text>
          <text
            x={geoData.lat10TagPt[0] - 8}
            y={geoData.lat10TagPt[1] + 5}
            textAnchor="end"
            fill={DAT42_PALETTE.beaconVermilion}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={14.5}
            fontWeight={700}
            opacity={0.9}
          >
            10°N
          </text>
        </g>

        {/* 7 Spherical Great-Circle Geodesic Sending Arcs (0.6–2.8s) */}
        <g filter={`url(#${uid}-arc-glow)`}>
          {geoData.hubs.map((hub, idx) => {
            const drawP = easeInOutCubic(
              clamp01((sec - hub.launchDelaySec) / 1.32)
            );
            // Periodic photon packet gliding along each established geodesic arc
            const packetActive = sec > hub.launchDelaySec + 1.05;
            const packetPhase = (t * 2 + idx * 0.143) % 1;
            const packetPt =
              packetActive && hub.arcD
                ? getPointAtLength(hub.arcD, hub.arcLen * packetPhase)
                : null;

            return (
              <g key={hub.id}>
                {/* Subtle Pine Casing Underneath Arc for Clean Continent Separation */}
                {drawP > 0.01 && (
                  <DrawPath
                    d={hub.arcD}
                    progress={drawP}
                    stroke={DAT42_PALETTE.pineOcean}
                    strokeWidth={7.4}
                    opacity={0.72}
                  />
                )}
                <DrawPath
                  d={hub.arcD}
                  progress={drawP}
                  stroke={DAT42_PALETTE.burnishedBrass}
                  strokeWidth={4.2}
                  spark={true}
                  sparkColor={DAT42_PALETTE.ivory}
                />
                {packetPt && (
                  <g
                    transform={`translate(${packetPt.x.toFixed(1)} ${packetPt.y.toFixed(1)})`}
                  >
                    <circle
                      r={8.5}
                      fill={DAT42_PALETTE.burnishedBrass}
                      opacity={0.34}
                    />
                    <circle
                      r={3.6}
                      fill={DAT42_PALETTE.ivory}
                      opacity={0.96}
                    />
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* 7 Area-True scaleSqrt Vermilion Sonar Beacon Rings + Hub Labels */}
        <g>
          {geoData.hubs.map((hub, idx) => {
            const arriveT = hub.launchDelaySec + 1.18;
            const beaconIn = easeOutCubic(clamp01((sec - arriveT) / 0.42));
            if (beaconIn <= 0.01) return null;

            const sonarCycle = (t * 2 + idx * 0.17) % 1;
            const sonarR = hub.beaconR * (0.9 + sonarCycle * 1.35);
            const sonarAlpha = (1 - sonarCycle) * 0.65 * beaconIn;

            const [hx, hy] = hub.destPt;
            const lx = hx + hub.labelDx;
            const ly = hy + hub.labelDy;
            const pillW = hub.name.length * 9.8 + 18;
            const pillX =
              hub.labelAnchor === "start"
                ? lx - 8
                : hub.labelAnchor === "end"
                  ? lx - pillW + 8
                  : lx - pillW / 2;

            return (
              <g key={`beacon-${hub.id}`} opacity={beaconIn}>
                {/* Expanding Vermilion Sonar Pulse */}
                <circle
                  cx={hx}
                  cy={hy}
                  r={sonarR}
                  fill="none"
                  stroke={DAT42_PALETTE.beaconVermilion}
                  strokeWidth={2.2}
                  opacity={sonarAlpha}
                />
                {/* Area-True scaleSqrt Vermilion Disc & Rim */}
                <circle
                  cx={hx}
                  cy={hy}
                  r={hub.beaconR * beaconIn}
                  fill={DAT42_PALETTE.beaconVermilion}
                  fillOpacity={0.24}
                  stroke={DAT42_PALETTE.beaconVermilion}
                  strokeWidth={2.6}
                />
                <circle
                  cx={hx}
                  cy={hy}
                  r={4.6}
                  fill={DAT42_PALETTE.ivory}
                  stroke={DAT42_PALETTE.beaconVermilion}
                  strokeWidth={2}
                />

                {/* Translucent Pine Label Plaque Preventing Any Coastline Text Collision */}
                {Math.abs(hub.labelDx) > 28 && (
                  <line
                    x1={hx - 6}
                    y1={hy}
                    x2={pillX + pillW}
                    y2={ly - 3}
                    stroke={DAT42_PALETTE.beaconVermilion}
                    strokeWidth={1.4}
                    opacity={0.75}
                  />
                )}
                <rect
                  x={pillX}
                  y={ly - 14}
                  width={pillW}
                  height={21}
                  rx={5}
                  fill="rgba(10, 23, 19, 0.90)"
                  stroke="rgba(45, 82, 69, 0.72)"
                  strokeWidth={1}
                />
                <text
                  x={lx}
                  y={ly + 1}
                  textAnchor={hub.labelAnchor}
                  fill={DAT42_PALETTE.ivory}
                  fontFamily={FOUNDRY_FONTS.SATOSHI}
                  fontSize={14.5}
                  fontWeight={700}
                  letterSpacing="0.03em"
                >
                  {hub.name}
                </text>
              </g>
            );
          })}
        </g>

        {/* Your City Pulsing Burnished Brass Origin Pin [-98.58, 39.83] */}
        <g
          transform={`translate(${geoData.samplePt[0].toFixed(1)} ${geoData.samplePt[1].toFixed(1)})`}
          opacity={originReveal}
        >
          <circle
            r={16 + originPulse * 14}
            fill="none"
            stroke={DAT42_PALETTE.burnishedBrass}
            strokeWidth={2.2}
            opacity={0.55 - originPulse * 0.32}
          />
          <circle
            r={12}
            fill={DAT42_PALETTE.burnishedBrass}
            fillOpacity={0.26}
            stroke={DAT42_PALETTE.burnishedBrass}
            strokeWidth={2.6}
          />
          <circle r={5.4} fill={DAT42_PALETTE.ivory} />

          {/* Origin Callout Badge Positioned Cleanly Inside SafeBox Below Sample Pin */}
          <rect
            x={-26}
            y={15}
            width={112}
            height={24}
            rx={6}
            fill="rgba(10, 23, 19, 0.92)"
            stroke={DAT42_PALETTE.burnishedBrass}
            strokeWidth={1.3}
          />
          <text
            x={30}
            y={31}
            textAnchor="middle"
            fill={DAT42_PALETTE.burnishedBrass}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={13.5}
            fontWeight={700}
            letterSpacing="0.06em"
          >
            YOUR CITY, ST
          </text>
        </g>
      </svg>

      {/* SafeBox Top Editorial Plaque & Bottom 4-Column Tabular Metrics HUD */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "space-between",
          alignItems: "stretch",
          padding: "18px 28px",
          textAlign: "left",
        }}
      >
        {/* Top Translucent Editorial Header Plaque (Left-Aligned so Tashkent at x=1273 Shines Clear) */}
        <div
          style={{
            alignSelf: "flex-start",
            backgroundColor: "rgba(10, 23, 19, 0.90)",
            border: `1px solid ${DAT42_PALETTE.coastlineRule}`,
            borderLeft: `4px solid ${DAT42_PALETTE.burnishedBrass}`,
            borderRadius: 12,
            padding: "10px 22px 12px",
            boxShadow: "0 12px 34px rgba(5, 12, 10, 0.68)",
          }}
        >
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: DAT42_PALETTE.burnishedBrass,
              marginBottom: 4,
            }}
          >
            ROMANS 15:20–21 · ACTS 13:2–3
          </div>
          <MaskedLine delay={4} duration={24} distance={34}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.ZODIAK,
                fontVariationSettings: '"wght" 620',
                fontWeight: 620,
                fontSize: 46,
                lineHeight: 1.06,
                letterSpacing: "-0.016em",
                color: DAT42_PALETTE.ivory,
                whiteSpace: "nowrap",
              }}
            >
              Where Christ Has Not Already Been Named
            </div>
          </MaskedLine>
        </div>

        {/* Bottom 4-Column Tabular Metrics HUD Bar */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, auto)",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor: "rgba(10, 23, 19, 0.92)",
            border: `1px solid ${DAT42_PALETTE.coastlineRule}`,
            borderRadius: 10,
            padding: "12px 22px",
            boxShadow: "0 10px 30px rgba(5, 12, 10, 0.72)",
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 22,
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            letterSpacing: "0.02em",
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ color: DAT42_PALETTE.burnishedBrass }}>
            ORIGIN: YOUR CITY, ST
          </span>
          <span style={{ color: DAT42_PALETTE.ivory }}>3.42B UNREACHED</span>
          <span style={{ color: DAT42_PALETTE.burnishedBrass }}>
            7 SENDING HUBS
          </span>
          <span style={{ color: DAT42_PALETTE.beaconVermilion }}>
            10/40 WINDOW
          </span>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #43 · DAT-43-Ninety-Nine-Waffle-Matrix
// Luke 15:4–7 ("Leaves the ninety-nine in the open country and goes after the one")
// Emotional narrative-timed 10×10 Swiss unit matrix (28×28px rx=6 cells, 10px gap):
//   - f0..31 (0–1.05s): cells 01..99 illuminate diagonally in #647488 silver-slate
//     while slot #100 ([9,9]) pulses as an empty dashed #F2B138 outline.
//   - f36 (1.2s): wandered #F2B138 marigold 100th dot sits visibly out in far-right
//     outer wing (x = 1660, y = 260) with a soft shepherd-search beacon; counter = 99.
//   - f45..86 (1.5–2.87s): marigold 100th dot arcs home along a quadratic Bezier
//     trail from (1660, 260) right into slot #100, locking in at f86 -> counter = 100
//     with warm golden rejoice ripple across neighboring cells!
// ═══════════════════════════════════════════════════════════════════════════════

const DAT43_PALETTE = {
  limestoneNight: "#11151C",
  pastureSage: "#2A3B34",
  flockSlate: "#647488",
  radiantMarigold: "#F2B138",
  fleeceIvory: "#F4F0E6",
} as const;

// Exact global coordinates aligning 1:1 with SafeBox right column (width: 396, padding: 32px 42px)
const MATRIX_FRAME_W = 396;
const MATRIX_FRAME_H = 396;
const MATRIX_FRAME_X = SAFE.left + SAFE.width - 42 - MATRIX_FRAME_W; // 1025
const MATRIX_FRAME_Y = SAFE.top + (SAFE.height - MATRIX_FRAME_H) / 2; // 152
const CELL_SIZE = 28;
const CELL_GAP = 10;

const WANDERED_POS: [number, number] = [1660, 260];

function evalQuadBezier(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  u: number
): [number, number] {
  const inv = 1 - u;
  return [
    inv * inv * p0[0] + 2 * inv * u * p1[0] + u * u * p2[0],
    inv * inv * p0[1] + 2 * inv * u * p1[1] + u * u * p2[1],
  ];
}

export const Dat43NinetyNineWaffleMatrix: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // Deterministic 10x10 Swiss grid layout computed via d3-scale scaleBand
  const gridSpec = React.useMemo(() => {
    const indices = Array.from({ length: 10 }, (_, i) => String(i));
    const innerSpan = 10 * CELL_SIZE + 9 * CELL_GAP; // 370px
    const insetX = MATRIX_FRAME_X + (MATRIX_FRAME_W - innerSpan) / 2; // 1038
    const insetY = MATRIX_FRAME_Y + (MATRIX_FRAME_H - innerSpan) / 2; // 165

    const bandScale = scaleBand<string>()
      .domain(indices)
      .range([0, innerSpan])
      .paddingInner(CELL_GAP / (CELL_SIZE + CELL_GAP));

    const cells: Array<{
      index: number;
      row: number;
      col: number;
      x: number;
      y: number;
      cx: number;
      cy: number;
      diag: number;
      distTo100: number;
    }> = [];

    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        const ox = bandScale(String(col)) ?? col * (CELL_SIZE + CELL_GAP);
        const oy = bandScale(String(row)) ?? row * (CELL_SIZE + CELL_GAP);
        const x = insetX + ox;
        const y = insetY + oy;
        cells.push({
          index: row * 10 + col,
          row,
          col,
          x,
          y,
          cx: x + CELL_SIZE / 2,
          cy: y + CELL_SIZE / 2,
          diag: row + col,
          distTo100: Math.hypot(9 - col, 9 - row),
        });
      }
    }

    const slot100 = cells[99];
    const controlPt: [number, number] = [1558, 566];
    const trailD = `M ${WANDERED_POS[0]} ${WANDERED_POS[1]} Q ${controlPt[0]} ${controlPt[1]} ${slot100.cx.toFixed(1)} ${slot100.cy.toFixed(1)}`;

    // Deterministic outer-wing pasture topographic contour arcs
    const leftContours: string[] = [];
    const rightContours: string[] = [];
    for (let k = 0; k < 7; k++) {
      const rx = 110 + k * 46;
      const ry = 140 + k * 54;
      leftContours.push(
        `M 0 ${(350 - ry).toFixed(1)} A ${rx} ${ry} 0 0 1 0 ${(350 + ry).toFixed(1)}`
      );
      const wr = 52 + k * 38;
      rightContours.push(
        `M ${(WANDERED_POS[0] - wr).toFixed(1)} ${WANDERED_POS[1].toFixed(1)} a ${wr} ${(wr * 0.82).toFixed(1)} 0 1 0 ${(wr * 2).toFixed(1)} 0 a ${wr} ${(wr * 0.82).toFixed(1)} 0 1 0 ${(-wr * 2).toFixed(1)} 0`
      );
    }

    return {
      cells,
      slot100,
      controlPt,
      trailD,
      leftContours,
      rightContours,
    };
  }, []);

  // Choreography timing gates:
  // f0..31: diagonal illumination of 01..99
  // f31..45: rhetorical ache at 99 while 100th sheep pulses at (1660, 260) (includes f36!)
  // f45..86: quadratic Bezier homecoming arc into slot #100
  // f86+: reunited! Counter = 100, warm golden ripple across neighboring cells (includes f180!)
  const isReunited = frame >= 86;
  const arcRaw = clamp01((frame - 45) / 41);
  const arcEase = easeInOutCubic(arcRaw);
  const controlPt = gridSpec.controlPt;
  const homePos: [number, number] = [
    gridSpec.slot100.cx,
    gridSpec.slot100.cy,
  ];
  const sheepPos = evalQuadBezier(WANDERED_POS, controlPt, homePos, arcEase);

  // Shepherd search beacon intensity in right wing before & during rescue
  const wingBeaconFade =
    easeOutCubic(clamp01(frame / 16)) * (1 - clamp01((frame - 62) / 22));
  const searchSonar = (t * 3) % 1;

  // Trail draw-on during flight (f45..86), then settles into a subtle 0.28 memory arc
  const trailFade =
    frame < 45
      ? 0
      : frame <= 86
        ? 0.88
        : interpolate(frame, [86, 130], [0.88, 0.24], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });

  // Post-reunion golden rejoice wave expanding from [9,9] across neighboring cells
  const reunionFrames = Math.max(0, frame - 86);
  const rippleFront = (reunionFrames / 38) * 13.5;
  const reunionGlow = isReunited
    ? easeOutCubic(clamp01((frame - 86) / 14))
    : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: DAT43_PALETTE.limestoneNight,
        overflow: "hidden",
      }}
    >
      {/* Shepherd Search-Lantern Glow in Far-Right Wing (f36) */}
      {wingBeaconFade > 0.01 && (
        <OpticalGlow
          x={WANDERED_POS[0]}
          y={WANDERED_POS[1]}
          radius={195}
          color="242, 177, 56"
          intensity={0.28 * wingBeaconFade}
        />
      )}

      {/* Reunited Slot #100 Warm Golden Glow (f86..f300, blazing at f180) */}
      {reunionGlow > 0.01 && (
        <OpticalGlow
          x={gridSpec.slot100.cx}
          y={gridSpec.slot100.cy}
          radius={180}
          color="242, 177, 56"
          intensity={0.34 * reunionGlow}
        />
      )}

      {/* Full-Wall Topography, 10x10 Swiss Unit Matrix & 100th Sheep Bezier Homecoming */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <clipPath id={`${uid}-left-wing`}>
            <rect x={0} y={0} width={SAFE.left - 14} height={WALL_H} />
          </clipPath>
          <clipPath id={`${uid}-right-wing`}>
            <rect
              x={SAFE.left + SAFE.width + 14}
              y={0}
              width={SAFE.right - 14}
              height={WALL_H}
            />
          </clipPath>
          <filter
            id={`${uid}-marigold-bloom`}
            x="-40%"
            y="-40%"
            width="180%"
            height="180%"
          >
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation="6"
              floodColor={DAT43_PALETTE.radiantMarigold}
              floodOpacity="0.65"
            />
          </filter>
        </defs>

        {/* Left Outer-Wing Pasture Sage Topographic Ridges */}
        <g clipPath={`url(#${uid}-left-wing)`} opacity={0.55}>
          {gridSpec.leftContours.map((d, idx) => (
            <path
              key={`lc-${idx}`}
              d={d}
              fill="none"
              stroke={DAT43_PALETTE.pastureSage}
              strokeWidth={idx % 2 === 0 ? 2.1 : 1.4}
              strokeDasharray={idx % 3 === 2 ? "8 6" : undefined}
            />
          ))}
        </g>

        {/* Right Outer-Wing Wilderness Topography Centered Around (1660, 260) */}
        <g clipPath={`url(#${uid}-right-wing)`} opacity={0.62}>
          {gridSpec.rightContours.map((d, idx) => (
            <path
              key={`rc-${idx}`}
              d={d}
              fill="none"
              stroke={DAT43_PALETTE.pastureSage}
              strokeWidth={idx % 2 === 0 ? 2.1 : 1.4}
              strokeDasharray={idx === 1 ? "6 5" : undefined}
            />
          ))}
        </g>

        {/* Pasture-Sage Fold Frame Around the 10×10 Flock Matrix */}
        <rect
          x={MATRIX_FRAME_X}
          y={MATRIX_FRAME_Y}
          width={MATRIX_FRAME_W}
          height={MATRIX_FRAME_H}
          rx={14}
          fill="rgba(17, 21, 28, 0.86)"
          stroke={
            isReunited
              ? interpolateColors(
                  reunionGlow,
                  [0, 1],
                  [DAT43_PALETTE.pastureSage, "rgba(242, 177, 56, 0.52)"]
                )
              : DAT43_PALETTE.pastureSage
          }
          strokeWidth={2}
        />

        {/* 10 × 10 Swiss Unit Matrix (Cells 01..99 + Slot #100) */}
        <g>
          {gridSpec.cells.map((cell) => {
            if (cell.index === 99) {
              // Slot #100 ([9,9]): Empty dashed marigold outline before f86 -> blazing marigold at f86+
              const dashPulse = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(TAU * t * 4));
              return (
                <g key={cell.index}>
                  {!isReunited ? (
                    <rect
                      x={cell.x}
                      y={cell.y}
                      width={CELL_SIZE}
                      height={CELL_SIZE}
                      rx={6}
                      fill="rgba(242, 177, 56, 0.07)"
                      stroke={DAT43_PALETTE.radiantMarigold}
                      strokeWidth={2.2}
                      strokeDasharray="5 4"
                      opacity={dashPulse}
                    />
                  ) : (
                    <g filter={`url(#${uid}-marigold-bloom)`}>
                      <rect
                        x={cell.x - 2}
                        y={cell.y - 2}
                        width={CELL_SIZE + 4}
                        height={CELL_SIZE + 4}
                        rx={7}
                        fill="none"
                        stroke={DAT43_PALETTE.radiantMarigold}
                        strokeWidth={1.8}
                        opacity={0.45 + 0.35 * Math.sin(TAU * t * 2)}
                      />
                      <rect
                        x={cell.x}
                        y={cell.y}
                        width={CELL_SIZE}
                        height={CELL_SIZE}
                        rx={6}
                        fill={DAT43_PALETTE.radiantMarigold}
                      />
                      <rect
                        x={cell.x + 7}
                        y={cell.y + 7}
                        width={CELL_SIZE - 14}
                        height={CELL_SIZE - 14}
                        rx={3}
                        fill={DAT43_PALETTE.fleeceIvory}
                        opacity={0.55}
                      />
                    </g>
                  )}
                </g>
              );
            }

            // Cells 01..99: Diagonal reveal over frames 0..31 (0–1.05s)
            const cellDelay = (cell.diag / 17) * 21;
            const reveal = easeOutCubic(clamp01((frame - cellDelay) / 10));

            // Warm golden ripple passing over neighboring cells once #100 arrives home
            const waveBand = isReunited
              ? Math.exp(-Math.pow(cell.distTo100 - rippleFront, 2) / 3.2)
              : 0;
            const neighborWarmth = isReunited
              ? Math.exp(-(cell.distTo100 * cell.distTo100) / 16) *
                (0.28 + 0.14 * Math.sin(TAU * t * 2 - cell.distTo100 * 0.5)) *
                reunionGlow
              : 0;
            const goldenTint = clamp01(waveBand * 0.85 + neighborWarmth);

            const fillCol =
              goldenTint > 0.01
                ? interpolateColors(
                    goldenTint,
                    [0, 1],
                    [DAT43_PALETTE.flockSlate, DAT43_PALETTE.radiantMarigold]
                  )
                : DAT43_PALETTE.flockSlate;

            return (
              <rect
                key={cell.index}
                x={cell.x}
                y={cell.y}
                width={CELL_SIZE}
                height={CELL_SIZE}
                rx={6}
                fill={fillCol}
                opacity={0.14 + 0.82 * reveal}
                stroke={
                  goldenTint > 0.12
                    ? DAT43_PALETTE.fleeceIvory
                    : "rgba(244, 240, 230, 0.14)"
                }
                strokeWidth={goldenTint > 0.12 ? 1.4 : 0.8}
              />
            );
          })}
        </g>

        {/* Faint Sighting Guide Line + Quadratic Bezier Homecoming Trail */}
        {frame >= 18 && !isReunited && (
          <path
            d={gridSpec.trailD}
            fill="none"
            stroke={DAT43_PALETTE.radiantMarigold}
            strokeWidth={1.6}
            strokeDasharray="6 7"
            opacity={0.28}
          />
        )}
        {trailFade > 0.01 && (
          <DrawPath
            d={gridSpec.trailD}
            progress={isReunited ? 1 : arcEase}
            stroke={DAT43_PALETTE.radiantMarigold}
            strokeWidth={3.6}
            opacity={trailFade}
            spark={!isReunited}
            sparkColor={DAT43_PALETTE.fleeceIvory}
          />
        )}

        {/* Wandered #100 Marigold Sheep Out in Right Wing (f0..85, Prominent at f36!) */}
        {!isReunited && (
          <g
            transform={`translate(${sheepPos[0].toFixed(1)} ${sheepPos[1].toFixed(1)})`}
            opacity={easeOutCubic(clamp01(frame / 12))}
          >
            {/* Shepherd-Search Sonar Rings While Out in the Wilderness */}
            {wingBeaconFade > 0.02 && (
              <>
                <circle
                  r={22 + searchSonar * 34}
                  fill="none"
                  stroke={DAT43_PALETTE.radiantMarigold}
                  strokeWidth={2}
                  opacity={(1 - searchSonar) * 0.65 * wingBeaconFade}
                />
                <circle
                  r={24}
                  fill={DAT43_PALETTE.radiantMarigold}
                  fillOpacity={0.14 * wingBeaconFade}
                  stroke={DAT43_PALETTE.radiantMarigold}
                  strokeWidth={1.4}
                  strokeDasharray="4 4"
                  opacity={0.7 * wingBeaconFade}
                />
                <circle
                  r={38}
                  fill="none"
                  stroke={DAT43_PALETTE.radiantMarigold}
                  strokeWidth={1.1}
                  opacity={0.32 * wingBeaconFade}
                />
              </>
            )}

            {/* The Wandered 28×28 rx=6 Marigold Cell */}
            <g filter={`url(#${uid}-marigold-bloom)`}>
              <rect
                x={-CELL_SIZE / 2}
                y={-CELL_SIZE / 2}
                width={CELL_SIZE}
                height={CELL_SIZE}
                rx={6}
                fill={DAT43_PALETTE.radiantMarigold}
              />
              <rect
                x={-7}
                y={-7}
                width={14}
                height={14}
                rx={3}
                fill={DAT43_PALETTE.fleeceIvory}
                opacity={0.62}
              />
            </g>
          </g>
        )}
      </svg>

      {/* SafeBox Split Layout: Left Narrative Column (500px) + Right Matrix Column (396px) */}
      <SafeBox
        showGuides={showGuides}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "32px 42px",
          textAlign: "left",
        }}
      >
        <div
          style={{
            width: 500,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 14,
          }}
        >
          {/* Kicker */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 15.5,
              fontWeight: 600,
              letterSpacing: "0.13em",
              color: DAT43_PALETTE.radiantMarigold,
              textTransform: "uppercase",
            }}
          >
            LUKE 15:4–7 · THE PARABLE OF THE LOST SHEEP
          </div>

          {/* Giant 96px Tabular BOSKA Live Counter (99 -> 100 with Marigold Glow) */}
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 16,
              marginTop: 2,
            }}
          >
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.BOSKA,
                fontVariationSettings: '"wght" 720',
                fontWeight: 720,
                fontSize: 96,
                lineHeight: 0.94,
                fontVariantNumeric: "tabular-nums",
                color: isReunited
                  ? DAT43_PALETTE.radiantMarigold
                  : DAT43_PALETTE.fleeceIvory,
                textShadow: isReunited
                  ? "0 0 34px rgba(242, 177, 56, 0.52)"
                  : "none",
              }}
            >
              {isReunited ? "100" : "99"}
            </span>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 22,
                fontWeight: 600,
                fontVariantNumeric: "tabular-nums",
                letterSpacing: "0.06em",
                color: isReunited
                  ? DAT43_PALETTE.radiantMarigold
                  : DAT43_PALETTE.flockSlate,
              }}
            >
              / 100 {isReunited ? "CARRIED HOME" : "IN THE FOLD"}
            </span>
          </div>

          {/* BOSKA Italic Pastoral Subhead */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontStyle: "italic",
              fontVariationSettings: '"wght" 520',
              fontWeight: 520,
              fontSize: 32,
              lineHeight: 1.18,
              color: DAT43_PALETTE.fleeceIvory,
              marginTop: 4,
            }}
          >
            {isReunited
              ? "Rejoice with me, for I have found my sheep."
              : "Ninety-nine safe, yet one remains out in the night."}
          </div>

          {/* Pasture-Sage & Marigold Rule */}
          <div
            style={{
              width: 168,
              height: 2.5,
              borderRadius: 2,
              background: isReunited
                ? `linear-gradient(90deg, ${DAT43_PALETTE.radiantMarigold}, rgba(242,177,56,0.1))`
                : `linear-gradient(90deg, ${DAT43_PALETTE.flockSlate}, rgba(100,116,136,0.1))`,
            }}
          />

          {/* Verbatim Luke 15:4 Narrative in SATOSHI 26px (Zero Ellipses!) */}
          <BaselineGlide delay={8} duration={24}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.SATOSHI,
                fontVariationSettings: '"wght" 500',
                fontWeight: 500,
                fontSize: 26,
                lineHeight: 1.38,
                color: DAT43_PALETTE.fleeceIvory,
                opacity: 0.92,
              }}
            >
              “Leaves the ninety-nine in the open country and goes after the one
              that is lost, until he finds it.”
            </div>
          </BaselineGlide>
        </div>

        {/* Exact 396×396 Flex Spacer Aligning 1:1 with the SVG Matrix Above */}
        <div style={{ width: MATRIX_FRAME_W, height: MATRIX_FRAME_H, flexShrink: 0 }} />
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #44 · DAT-44-Generosity-Ripple-Impact
// 2 Corinthians 9:6–11 ("Sowing Generously, Reaping Thanksgiving")
// Quantitative area-true (d3-scale scaleSqrt) radial stewardship breakdown:
//   - Hydro-impact focal well centered at (cx = 640, cy = 385) inside SafeBox,
//     with phase-locked sinusoidal water-crest ripple rings propagating seamlessly
//     across both 437px outer wings (#144552 / #E8CC94).
//   - 0–0.55s: luminous #E8CC94 champagne seed drops into (640, 385), expanding
//     4 concentric d3-shape arc() rings (stroke/band >= 14px, sized via
//     scaleSqrt().domain([0, 100]).range([36, 175])).
//   - 3.5px horizontal leader lines extend right to 4 stacked non-overlapping
//     callout shelves (x ∈ [870, 1435], y = 245, 330, 415, 500).
// ═══════════════════════════════════════════════════════════════════════════════

const DAT44_PALETTE = {
  cedarLake: "#081921",
  submergedTeal: "#144552",
  seafoamMist: "#BEE0DC",
  champagneCrest: "#E8CC94",
  sandInk: "#F4EFE6",
} as const;

const HYDRO_CX = 640;
const HYDRO_CY = 385;

interface StewardshipSlice {
  id: string;
  pct: number;
  cumPct: number;
  label: string;
  shelfY: number;
  ringFill: string;
  delaySec: number;
}

const STEWARDSHIP_SLICES: StewardshipSlice[] = [
  {
    id: "mercy",
    pct: 32,
    cumPct: 100,
    label: "Local Mercy & Hunger Relief",
    shelfY: 245,
    ringFill: "#E8CC94",
    delaySec: 0.9,
  },
  {
    id: "nextgen",
    pct: 28,
    cumPct: 68,
    label: "Next-Gen & Family Discipleship",
    shelfY: 330,
    ringFill: "#BEE0DC",
    delaySec: 0.75,
  },
  {
    id: "planting",
    pct: 22,
    cumPct: 40,
    label: "Regional Church Planting",
    shelfY: 415,
    ringFill: "#6BAEB5",
    delaySec: 0.6,
  },
  {
    id: "missions",
    pct: 18,
    cumPct: 18,
    label: "Global 10/40 Missions",
    shelfY: 500,
    ringFill: "#2A7A8C",
    delaySec: 0.45,
  },
];

export const Dat44GenerosityRippleImpact: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  // 0–0.55s: Luminous Champagne Seed Drops Into (640, 385)
  const dropP = easeInOutCubic(clamp01(sec / 0.52));
  const seedImpacted = sec >= 0.46;
  const seedY = 185 + (HYDRO_CY - 185) * dropP;
  const splashBloom = easeOutExpo(clamp01((sec - 0.45) / 0.65));

  // Precompute area-true scaleSqrt radii & leader line anchor paths
  const ringSpecs = React.useMemo(() => {
    const rScale = scaleSqrt().domain([0, 100]).range([36, 175]);
    const BAND_THICKNESS = 15.5; // >= 14px band thickness requirement

    return STEWARDSHIP_SLICES.map((slice) => {
      const rOuter = rScale(slice.cumPct);
      const rInner = rOuter - BAND_THICKNESS;
      const rMid = (rOuter + rInner) / 2;
      const dy = slice.shelfY - HYDRO_CY;

      let leaderD: string;
      let anchorX: number;
      let anchorY: number;

      if (Math.abs(dy) <= rMid - 4) {
        // Direct horizontal intersection on the right side of the ring
        const dx = Math.sqrt(Math.max(0, rMid * rMid - dy * dy));
        anchorX = HYDRO_CX + dx;
        anchorY = slice.shelfY;
        leaderD = `M ${anchorX.toFixed(1)} ${anchorY.toFixed(1)} L 870 ${slice.shelfY}`;
      } else {
        // Crisp 45-degree architectural elbow into horizontal shelf at y = 500
        const ang = (52 * Math.PI) / 180;
        anchorX = HYDRO_CX + Math.cos(ang) * rMid;
        anchorY = HYDRO_CY + Math.sin(ang) * rMid;
        const elbowX = anchorX + (slice.shelfY - anchorY);
        leaderD = `M ${anchorX.toFixed(1)} ${anchorY.toFixed(1)} L ${elbowX.toFixed(1)} ${slice.shelfY} L 870 ${slice.shelfY}`;
      }

      return {
        ...slice,
        rOuter,
        rInner,
        rMid,
        anchorX,
        anchorY,
        leaderD,
      };
    });
  }, []);

  const arcGenerator = React.useMemo(() => arc().cornerRadius(7.5), []);

  // Phase-locked sinusoidal water-crest ripple rings propagating seamlessly into both 437px wings
  const wingRipples = React.useMemo(
    () => Array.from({ length: 11 }, (_, i) => i),
    []
  );

  // Sinusoidal horizontal hydro-wave filaments in left & right outer wings
  const wingWavePaths = React.useMemo(() => {
    const rows = [148, 226, 304, 385, 466, 544, 616];
    return rows.map((baseY, rIdx) => {
      const buildSide = (x0: number, x1: number) => {
        const cmds: string[] = [];
        const steps = 28;
        for (let i = 0; i <= steps; i++) {
          const s = i / steps;
          const x = x0 + (x1 - x0) * s;
          const y =
            baseY +
            Math.sin(s * Math.PI * 3 + TAU * t * 2 + rIdx * 0.85) * 9.5 +
            Math.cos(s * Math.PI * 5 - TAU * t + rIdx) * 3.5;
          cmds.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
        }
        return cmds.join(" ");
      };
      return {
        leftD: buildSide(-10, SAFE.left - 18),
        rightD: buildSide(SAFE.left + SAFE.width + 18, WALL_W + 10),
        isCrest: rIdx % 2 === 1,
      };
    });
  }, [t]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: DAT44_PALETTE.cedarLake,
        overflow: "hidden",
      }}
    >
      {/* Submerged Teal & Warm Champagne Hydro Focal Glow */}
      <OpticalGlow
        x={HYDRO_CX}
        y={HYDRO_CY}
        radius={270}
        color="20, 69, 82"
        intensity={0.52}
      />
      <OpticalGlow
        x={HYDRO_CX}
        y={HYDRO_CY}
        radius={135}
        color="232, 204, 148"
        intensity={0.25 * splashBloom}
      />

      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          {/* Mask cushioning right-hand SafeBox shelf zone so callout text stays ultra-clean */}
          <mask id={`${uid}-wing-ripple-mask`}>
            <rect x={0} y={0} width={WALL_W} height={WALL_H} fill="#F4EFE6" />
            <rect
              x={838}
              y={70}
              width={625}
              height={560}
              rx={24}
              fill="#081921"
            />
            <rect
              x={437}
              y={70}
              width={1026}
              height={112}
              rx={16}
              fill="#081921"
            />
          </mask>
        </defs>

        {/* Phase-Locked Sinusoidal Water-Crest Waves Across Both 437px Outer Wings */}
        <g opacity={0.44 * clamp01(sec / 0.8)}>
          {wingWavePaths.map((wv, idx) => (
            <g key={`wv-${idx}`}>
              <path
                d={wv.leftD}
                fill="none"
                stroke={
                  wv.isCrest
                    ? DAT44_PALETTE.champagneCrest
                    : DAT44_PALETTE.submergedTeal
                }
                strokeWidth={wv.isCrest ? 1.7 : 2.4}
                opacity={wv.isCrest ? 0.36 : 0.72}
              />
              <path
                d={wv.rightD}
                fill="none"
                stroke={
                  wv.isCrest
                    ? DAT44_PALETTE.champagneCrest
                    : DAT44_PALETTE.submergedTeal
                }
                strokeWidth={wv.isCrest ? 1.7 : 2.4}
                opacity={wv.isCrest ? 0.36 : 0.72}
              />
            </g>
          ))}
        </g>

        {/* Propagating Concentric Water-Crest Ripple Rings Streaming Outward Into Both Wings */}
        <g
          mask={`url(#${uid}-wing-ripple-mask)`}
          opacity={splashBloom}
        >
          {wingRipples.map((idx) => {
            const phase = (idx + ((t * 3) % 1)) / wingRipples.length;
            const radius = 185 + phase * 1140;
            const crestChampagne = idx % 3 === 0;
            const alpha =
              Math.sin(phase * Math.PI) * (crestChampagne ? 0.32 : 0.52);
            return (
              <circle
                key={`rip-${idx}`}
                cx={HYDRO_CX}
                cy={HYDRO_CY}
                r={radius}
                fill="none"
                stroke={
                  crestChampagne
                    ? DAT44_PALETTE.champagneCrest
                    : DAT44_PALETTE.submergedTeal
                }
                strokeWidth={crestChampagne ? 1.9 : 2.6}
                opacity={alpha}
              />
            );
          })}
        </g>

        {/* 4 Area-True scaleSqrt d3-shape arc() Stewardship Rings Centered at (640, 385) */}
        <g transform={`translate(${HYDRO_CX} ${HYDRO_CY})`}>
          {ringSpecs.map((ring) => {
            const expandP = easeOutCubic(
              clamp01((sec - ring.delaySec) / 1.15)
            );
            if (expandP <= 0.005) return null;

            const curOuter = ring.rOuter * (0.42 + 0.58 * expandP);
            const curInner = Math.max(12, curOuter - 15.5 * expandP);

            // Submerged background track annulus
            const trackPath =
              arcGenerator({
                innerRadius: curInner,
                outerRadius: curOuter,
                startAngle: 0,
                endAngle: TAU,
              }) ?? "";

            // Proportional stewardship sweep arc (visually showing share + full ring clarity)
            const sweepSpan = TAU * (0.34 + (ring.pct / 100) * 1.65);
            const startAng = -Math.PI * 0.42;
            const activePath =
              arcGenerator({
                innerRadius: curInner,
                outerRadius: curOuter,
                startAngle: startAng,
                endAngle: startAng + Math.min(TAU * 0.94, sweepSpan) * expandP,
              }) ?? "";

            return (
              <g key={ring.id} opacity={clamp01(expandP * 1.4)}>
                <path
                  d={trackPath}
                  fill={DAT44_PALETTE.submergedTeal}
                  opacity={0.42}
                />
                <path
                  d={activePath}
                  fill={ring.ringFill}
                  opacity={0.94}
                />
              </g>
            );
          })}

          {/* Central Hydro-Impact Seed Core at (640, 385) */}
          {seedImpacted && (
            <g opacity={splashBloom}>
              <circle
                r={22 + Math.sin(TAU * t * 2) * 3}
                fill={DAT44_PALETTE.champagneCrest}
                fillOpacity={0.18}
                stroke={DAT44_PALETTE.champagneCrest}
                strokeWidth={1.8}
              />
              <circle r={9.5} fill={DAT44_PALETTE.champagneCrest} />
              <circle r={4.2} fill={DAT44_PALETTE.sandInk} />
            </g>
          )}
        </g>

        {/* Falling Champagne Seed Droplet (0–0.55s) */}
        {!seedImpacted && (
          <g transform={`translate(${HYDRO_CX} ${seedY.toFixed(1)})`}>
            <line
              x1={0}
              y1={-36}
              x2={0}
              y2={0}
              stroke={DAT44_PALETTE.champagneCrest}
              strokeWidth={3}
              strokeLinecap="round"
              opacity={0.55}
            />
            <circle
              r={14}
              fill={DAT44_PALETTE.champagneCrest}
              opacity={0.28}
            />
            <circle r={6.5} fill={DAT44_PALETTE.champagneCrest} />
          </g>
        )}

        {/* 4 Crisp 3.5px Horizontal Leader Lines From Each Ring to Callout Shelves */}
        <g>
          {ringSpecs.map((ring) => {
            const leaderP = easeOutCubic(
              clamp01((sec - (ring.delaySec + 0.32)) / 0.85)
            );
            if (leaderP <= 0.01) return null;

            return (
              <g key={`ldr-${ring.id}`}>
                {/* Dark Cedar-Lake Casing Bridge So Inner Leaders Cross Outer Rings Cleanly */}
                <DrawPath
                  d={ring.leaderD}
                  progress={leaderP}
                  stroke={DAT44_PALETTE.cedarLake}
                  strokeWidth={8.5}
                  opacity={0.92}
                />
                <DrawPath
                  d={ring.leaderD}
                  progress={leaderP}
                  stroke={DAT44_PALETTE.champagneCrest}
                  strokeWidth={3.5}
                  spark={true}
                  sparkColor={DAT44_PALETTE.sandInk}
                />
                <circle
                  cx={ring.anchorX}
                  cy={ring.anchorY}
                  r={5.2}
                  fill={DAT44_PALETTE.champagneCrest}
                  stroke={DAT44_PALETTE.cedarLake}
                  strokeWidth={2}
                  opacity={clamp01(leaderP * 2)}
                />
              </g>
            );
          })}
        </g>
      </svg>

      {/* 4 Stacked Non-Overlapping Callout Shelves Strictly Inside SafeBox:
          x ∈ [870, 1435], y = 245, 330, 415, 500 */}
      {ringSpecs.map((ring) => {
        const shelfP = easeOutCubic(
          clamp01((sec - (ring.delaySec + 0.55)) / 0.75)
        );
        return (
          <div
            key={`shelf-${ring.id}`}
            style={{
              position: "absolute",
              left: 870,
              top: ring.shelfY - 30,
              width: 565,
              height: 60,
              display: "flex",
              alignItems: "center",
              gap: 18,
              padding: "0 20px",
              boxSizing: "border-box",
              backgroundColor: "rgba(8, 25, 33, 0.90)",
              borderLeft: `4px solid ${ring.ringFill}`,
              borderBottom: "1.5px solid rgba(232, 204, 148, 0.30)",
              borderTop: "1px solid rgba(190, 224, 220, 0.14)",
              borderRight: "1px solid rgba(190, 224, 220, 0.14)",
              borderRadius: "4px 10px 10px 4px",
              boxShadow: "0 10px 26px rgba(4, 13, 18, 0.62)",
              opacity: shelfP,
              transform: `translateX(${(1 - shelfP) * 18}px)`,
            }}
          >
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 24,
                fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
                color: DAT44_PALETTE.champagneCrest,
                minWidth: 64,
              }}
            >
              {ring.pct}%
            </span>
            <span
              style={{
                width: 1.5,
                height: 24,
                backgroundColor: "rgba(190, 224, 220, 0.28)",
              }}
            />
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.SATOSHI,
                fontVariationSettings: '"wght" 620',
                fontWeight: 620,
                fontSize: 25,
                lineHeight: 1.2,
                color: DAT44_PALETTE.sandInk,
                whiteSpace: "nowrap",
              }}
            >
              {ring.label}
            </span>
          </div>
        );
      })}

      {/* SafeBox Top Header & Bottom Scale Integrity Note */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "space-between",
          alignItems: "flex-start",
          padding: "16px 24px",
          textAlign: "left",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            backgroundColor: "rgba(8, 25, 33, 0.88)",
            border: "1px solid rgba(190, 224, 220, 0.22)",
            borderRadius: 12,
            padding: "10px 20px 12px",
          }}
        >
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 15.5,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: DAT44_PALETTE.champagneCrest,
              marginBottom: 4,
            }}
          >
            2 CORINTHIANS 9:6–11 · KINGDOM STEWARDSHIP IMPACT
          </div>
          <MaskedLine delay={3} duration={24} distance={32}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.SATOSHI,
                fontVariationSettings: '"wght" 700',
                fontWeight: 700,
                fontSize: 42,
                lineHeight: 1.08,
                letterSpacing: "-0.015em",
                color: DAT44_PALETTE.sandInk,
                whiteSpace: "nowrap",
              }}
            >
              Sowing Generously, Reaping Thanksgiving
            </div>
          </MaskedLine>
        </div>

        <div
          style={{
            alignSelf: "flex-end",
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 15,
            fontWeight: 500,
            letterSpacing: "0.10em",
            color: DAT44_PALETTE.seafoamMist,
            backgroundColor: "rgba(8, 25, 33, 0.84)",
            padding: "6px 14px",
            borderRadius: 6,
            border: "1px solid rgba(190, 224, 220, 0.18)",
            opacity: easeOutCubic(clamp01((sec - 1.2) / 0.8)),
          }}
        >
          AREA-TRUE RADIAL SCALE (R ∝ √%) · 100% MINISTRY DEPLOYMENT
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #45 · DAT-45-Church-Planting-Constellation-DAG
// 2 Timothy 2:2 ("Entrust to Faithful People Who Will Teach Others")
// Deterministic stateless 53-node / 52-edge 4-generation multiplication DAG:
//   - Gen-0 (01 Hub, #E8C26E) at (950, 385)
//   - Gen-1 (04 Plants, #52B788): 2 left + 2 right
//   - Gen-2 (12 Daughters, #E07A5F): 6 left + 6 right
//   - Gen-3 (36 Micro-Communities, #F1F4F9): 18 across left wing x ∈ [75, 410]
//     + 18 across right wing x ∈ [1490, 1825]
// Linked by smooth d3-shape linkHorizontal cubic Bezier filaments (3.2..4.2px)
// drawing outward in 4 generational waves (0.2s, 0.85s, 1.5s, 2.15s) + continuous
// getPointAtLength photon packets travelling along all 52 edges!
// ═══════════════════════════════════════════════════════════════════════════════

const DAT45_PALETTE = {
  midnightUltramarine: "#090E1C",
  silverIce: "#7F9EC2",
  gen0Gold: "#E8C26E",
  gen1Emerald: "#52B788",
  gen2Coral: "#E07A5F",
  gen3Frost: "#F1F4F9",
} as const;

interface DagNode {
  id: string;
  gen: 0 | 1 | 2 | 3;
  x: number;
  y: number;
  r: number;
  haloR: number;
  color: string;
  waveSec: number;
}

interface DagEdge {
  id: string;
  fromGen: 0 | 1 | 2;
  d: string;
  len: number;
  strokeWidth: number;
  startSec: number;
  durationSec: number;
  packetColor: string;
  seedPhase: number;
}

function buildConstellationDag(): { nodes: DagNode[]; edges: DagEdge[] } {
  const nodes: DagNode[] = [];
  const edges: DagEdge[] = [];
  const bezierGen = linkHorizontal();

  // Wave 0 (0.20s): Gen-0 Central Sending Hub (1 node)
  const hub: DagNode = {
    id: "g0-0",
    gen: 0,
    x: 950,
    y: 385,
    r: 14,
    haloR: 26,
    color: DAT45_PALETTE.gen0Gold,
    waveSec: 0.2,
  };
  nodes.push(hub);

  const sides: Array<-1 | 1> = [-1, 1];
  const gen1Y = [292, 464];
  const gen2YGroups = [
    [214, 276, 338],
    [406, 466, 526],
  ];

  let edgeIdx = 0;

  sides.forEach((dir, sIdx) => {
    // Wave 1 (0.85s): 2 Gen-1 Plants per side = 4 Gen-1 nodes total
    gen1Y.forEach((y1, pIdx) => {
      const x1 = 950 + dir * 208;
      const g1Node: DagNode = {
        id: `g1-${sIdx}-${pIdx}`,
        gen: 1,
        x: x1,
        y: y1,
        r: 10,
        haloR: 18,
        color: DAT45_PALETTE.gen1Emerald,
        waveSec: 0.85,
      };
      nodes.push(g1Node);

      const d01 =
        bezierGen({
          source: [hub.x, hub.y],
          target: [g1Node.x, g1Node.y],
        }) ?? "";
      edges.push({
        id: `e01-${edgeIdx}`,
        fromGen: 0,
        d: d01,
        len: d01 ? getLength(d01) : 1,
        strokeWidth: 4.2,
        startSec: 0.25 + pIdx * 0.06,
        durationSec: 0.62,
        packetColor: DAT45_PALETTE.gen0Gold,
        seedPhase: pr(4500 + edgeIdx * 19),
      });
      edgeIdx++;

      // Wave 2 (1.50s): 3 Gen-2 Daughters per Gen-1 Plant = 6 per side = 12 Gen-2 nodes total
      const y2List = gen2YGroups[pIdx];
      y2List.forEach((y2, dIdx) => {
        const staggerX = (dIdx % 2 === 0 ? 0 : 22) * dir;
        const x2 = 950 + dir * 422 + staggerX;
        const g2Node: DagNode = {
          id: `g2-${sIdx}-${pIdx}-${dIdx}`,
          gen: 2,
          x: x2,
          y: y2,
          r: 7.4,
          haloR: 13.5,
          color: DAT45_PALETTE.gen2Coral,
          waveSec: 1.5,
        };
        nodes.push(g2Node);

        const d12 =
          bezierGen({
            source: [g1Node.x, g1Node.y],
            target: [g2Node.x, g2Node.y],
          }) ?? "";
        edges.push({
          id: `e12-${edgeIdx}`,
          fromGen: 1,
          d: d12,
          len: d12 ? getLength(d12) : 1,
          strokeWidth: 3.7,
          startSec: 0.85 + dIdx * 0.05,
          durationSec: 0.65,
          packetColor: DAT45_PALETTE.gen1Emerald,
          seedPhase: pr(4600 + edgeIdx * 23),
        });
        edgeIdx++;

        // Wave 3 (2.15s): 3 Gen-3 Micro-Communities per Gen-2 Daughter = 18 per wing = 36 total
        // Left wing x ∈ [75, 410], Right wing x ∈ [1490, 1825], y fanning across [74, 626]
        const globalDaughterSlot = pIdx * 3 + dIdx; // 0..5
        for (let mIdx = 0; mIdx < 3; mIdx++) {
          const leafRank = globalDaughterSlot * 3 + mIdx; // 0..17 across full wing height
          const y3 = 74 + (leafRank / 17) * 552;
          // Three nested constellation tiers across the outer wing [75..410] / [1490..1825]
          const tierDepth =
            mIdx === 0 ? 0.22 : mIdx === 1 ? 0.62 : 0.94;
          const jitter =
            (pr(4700 + sIdx * 97 + leafRank * 17) - 0.5) * 34;
          const wingDistFromEdge = 78 + tierDepth * 314 + jitter;
          const clDist = Math.max(75, Math.min(410, wingDistFromEdge));
          const x3 = dir === -1 ? clDist : WALL_W - clDist;

          const g3Node: DagNode = {
            id: `g3-${sIdx}-${leafRank}`,
            gen: 3,
            x: x3,
            y: y3,
            r: 5.4,
            haloR: 10,
            color: DAT45_PALETTE.gen3Frost,
            waveSec: 2.15,
          };
          nodes.push(g3Node);

          const d23 =
            bezierGen({
              source: [g2Node.x, g2Node.y],
              target: [g3Node.x, g3Node.y],
            }) ?? "";
          edges.push({
            id: `e23-${edgeIdx}`,
            fromGen: 2,
            d: d23,
            len: d23 ? getLength(d23) : 1,
            strokeWidth: 3.2,
            startSec: 1.5 + mIdx * 0.06 + (leafRank % 3) * 0.03,
            durationSec: 0.68,
            packetColor: DAT45_PALETTE.gen2Coral,
            seedPhase: pr(4800 + edgeIdx * 29),
          });
          edgeIdx++;
        }
      });
    });
  });

  return { nodes, edges };
}

export const Dat45ChurchPlantingConstellationDAG: React.FC<
  AnthologyCompProps
> = ({ showGuides = false }) => {
  const { sec, t } = useTimeline();
  const uid = React.useId().replace(/:/g, "");

  const dag = React.useMemo(() => buildConstellationDag(), []);

  // Deterministic celestial background micro-stars in the outer wings
  const wingStars = React.useMemo(() => {
    return Array.from({ length: 44 }, (_, i) => {
      const left = i % 2 === 0;
      const sx = left
        ? 24 + pr(4510 + i * 11) * 400
        : WALL_W - 424 + pr(4510 + i * 11) * 400;
      const sy = 28 + pr(4520 + i * 13) * (WALL_H - 56);
      const sr = 0.9 + pr(4530 + i * 17) * 1.5;
      const ph = pr(4540 + i * 19) * TAU;
      return { sx, sy, sr, ph };
    });
  }, []);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: DAT45_PALETTE.midnightUltramarine,
        overflow: "hidden",
      }}
    >
      {/* Central Gen-0 Sending Hub Warm Gold Halo + Wing Constellation Glows */}
      <OpticalGlow
        x={950}
        y={385}
        radius={240}
        color="232, 194, 110"
        intensity={0.22 * clamp01(sec / 0.8)}
      />
      <OpticalGlow
        x={245}
        y={350}
        radius={290}
        color="127, 158, 194"
        intensity={0.16 * clamp01((sec - 1.5) / 1.0)}
      />
      <OpticalGlow
        x={1655}
        y={350}
        radius={290}
        color="127, 158, 194"
        intensity={0.16 * clamp01((sec - 1.5) / 1.0)}
      />

      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <filter
            id={`${uid}-node-glow`}
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
          >
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation="4.5"
              floodColor={DAT45_PALETTE.silverIce}
              floodOpacity="0.45"
            />
          </filter>
        </defs>

        {/* Subtle Celestial Astrolabe Rings Around Central Sending Hub */}
        <g opacity={0.18 * clamp01(sec / 1.0)}>
          <circle
            cx={950}
            cy={385}
            r={105}
            fill="none"
            stroke={DAT45_PALETTE.silverIce}
            strokeWidth={1}
            strokeDasharray="4 6"
          />
          <circle
            cx={950}
            cy={385}
            r={215}
            fill="none"
            stroke={DAT45_PALETTE.silverIce}
            strokeWidth={1}
            strokeDasharray="5 8"
          />
        </g>

        {/* Subtle Wing Starfield */}
        <g>
          {wingStars.map((st, idx) => (
            <circle
              key={`ws-${idx}`}
              cx={st.sx}
              cy={st.sy}
              r={st.sr}
              fill={DAT45_PALETTE.silverIce}
              opacity={0.18 + 0.24 * (0.5 + 0.5 * Math.sin(TAU * t * 2 + st.ph))}
            />
          ))}
        </g>

        {/* 52 Cubic Bezier linkHorizontal Filaments + Continuous Photon Packets */}
        <g>
          {dag.edges.map((edge) => {
            const rawP = clamp01((sec - edge.startSec) / edge.durationSec);
            if (rawP <= 0.002) return null;
            const drawP = easeInOutCubic(rawP);
            const evolved = evolvePath(drawP, edge.d);

            // Head spark during wave growth (prominent at f36!)
            const tipPt =
              drawP > 0.03 && drawP < 0.99
                ? getPointAtLength(edge.d, edge.len * drawP)
                : null;

            // Continuous photon packet gliding outward along filament once established (prominent at f180!)
            const packetReady = sec >= edge.startSec + edge.durationSec;
            const packetU = (t * 2 + edge.seedPhase) % 1;
            const packetPt = packetReady
              ? getPointAtLength(edge.d, edge.len * packetU)
              : null;

            return (
              <g key={edge.id}>
                <path
                  d={edge.d}
                  fill="none"
                  stroke={DAT45_PALETTE.silverIce}
                  strokeWidth={edge.strokeWidth}
                  strokeLinecap="round"
                  opacity={
                    edge.fromGen === 0
                      ? 0.82
                      : edge.fromGen === 1
                        ? 0.68
                        : 0.54
                  }
                  strokeDasharray={evolved.strokeDasharray}
                  strokeDashoffset={evolved.strokeDashoffset}
                />
                {tipPt && (
                  <g
                    transform={`translate(${tipPt.x.toFixed(1)} ${tipPt.y.toFixed(1)})`}
                  >
                    <circle
                      r={9}
                      fill={edge.packetColor}
                      opacity={0.34}
                    />
                    <circle
                      r={3.8}
                      fill={DAT45_PALETTE.gen3Frost}
                      opacity={0.96}
                    />
                  </g>
                )}
                {packetPt && (
                  <g
                    transform={`translate(${packetPt.x.toFixed(1)} ${packetPt.y.toFixed(1)})`}
                  >
                    <circle
                      r={7.5}
                      fill={edge.packetColor}
                      opacity={0.32}
                    />
                    <circle
                      r={3.0}
                      fill={DAT45_PALETTE.gen3Frost}
                      opacity={0.95}
                    />
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* 53 Hierarchical Nodes Across 4 Generational Waves (1 + 4 + 12 + 36 = 53) */}
        <g filter={`url(#${uid}-node-glow)`}>
          {dag.nodes.map((node, idx) => {
            const appearP = easeOutExpo(
              clamp01((sec - node.waveSec) / 0.48)
            );
            if (appearP <= 0.01) return null;

            const breathe =
              1 + 0.08 * Math.sin(TAU * t * 2 + idx * 0.41);

            return (
              <g
                key={node.id}
                transform={`translate(${node.x.toFixed(1)} ${node.y.toFixed(1)})`}
                opacity={appearP}
              >
                <circle
                  r={node.haloR * appearP * breathe}
                  fill={node.color}
                  fillOpacity={node.gen === 0 ? 0.24 : 0.16}
                  stroke={node.color}
                  strokeWidth={node.gen === 0 ? 2.2 : 1.4}
                  strokeOpacity={0.62}
                />
                <circle
                  r={node.r * (0.4 + 0.6 * appearP)}
                  fill={node.color}
                  stroke={DAT45_PALETTE.midnightUltramarine}
                  strokeWidth={1.6}
                />
                {node.gen <= 1 && (
                  <circle
                    r={node.gen === 0 ? 4.4 : 2.8}
                    fill={DAT45_PALETTE.gen3Frost}
                  />
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Cushioned Top & Bottom Plaques Inside SafeBox (Zero Filaments Cut Through Letters) */}
      <SafeBox
        showGuides={showGuides}
        style={{
          justifyContent: "space-between",
          alignItems: "center",
          padding: "14px 0",
        }}
      >
        {/* Top Sanctuary Plaque */}
        <div
          style={{
            backgroundColor: "rgba(9, 14, 28, 0.90)",
            border: "1px solid rgba(127, 158, 194, 0.30)",
            borderTop: `3px solid ${DAT45_PALETTE.gen0Gold}`,
            borderRadius: 12,
            padding: "10px 26px 12px",
            boxShadow: "0 12px 34px rgba(4, 7, 15, 0.76)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 15.5,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: DAT45_PALETTE.gen0Gold,
              marginBottom: 4,
            }}
          >
            2 TIMOTHY 2:2 · FOUR-GENERATION MULTIPLICATION
          </div>
          <MaskedLine delay={4} duration={24} distance={34}>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.CABINET,
                fontVariationSettings: '"wght" 700',
                fontWeight: 700,
                fontSize: 48,
                lineHeight: 1.06,
                letterSpacing: "-0.022em",
                color: DAT45_PALETTE.gen3Frost,
                whiteSpace: "nowrap",
              }}
            >
              Entrust to Faithful People Who Will Teach Others
            </div>
          </MaskedLine>
        </div>

        {/* Bottom 4-Generation Tabular Legend Card */}
        <div
          style={{
            width: "100%",
            boxSizing: "border-box",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "rgba(9, 14, 28, 0.92)",
            border: "1px solid rgba(127, 158, 194, 0.30)",
            borderRadius: 10,
            padding: "11px 18px",
            boxShadow: "0 10px 30px rgba(4, 7, 15, 0.78)",
            fontFamily: FOUNDRY_FONTS.GEIST_MONO,
            fontSize: 22,
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            letterSpacing: "-0.032em",
            whiteSpace: "nowrap",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              color: DAT45_PALETTE.gen0Gold,
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                backgroundColor: DAT45_PALETTE.gen0Gold,
              }}
            />
            GEN 01: 01 HUB
          </span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              color: DAT45_PALETTE.gen1Emerald,
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                backgroundColor: DAT45_PALETTE.gen1Emerald,
              }}
            />
            GEN 02: 04 PLANTS
          </span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              color: DAT45_PALETTE.gen2Coral,
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                backgroundColor: DAT45_PALETTE.gen2Coral,
              }}
            />
            GEN 03: 12 DAUGHTERS
          </span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              color: DAT45_PALETTE.gen3Frost,
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                backgroundColor: DAT45_PALETTE.gen3Frost,
              }}
            />
            GEN 04: 36 COMMUNITIES
          </span>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// World 9 Registry Export (`DATA_DESIGNS`, W09, #41..#45)
// ═══════════════════════════════════════════════════════════════════════════════

export const DATA_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "DAT-41-Chladni-Cymatics-Psalm150",
    world: "W09",
    number: 41,
    title: "2D Chladni Standing-Wave Cymatics Sand Mandala",
    component: Dat41ChladniCymaticsPsalm150,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "DAT-42-Unreached-Geodesic-Sending-Arcs",
    world: "W09",
    number: 42,
    title: "Global 10/40 Window Cartogram & Sample Sending Arcs",
    component: Dat42UnreachedGeodesicSendingArcs,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "DAT-43-Ninety-Nine-Waffle-Matrix",
    world: "W09",
    number: 43,
    title: "100-Dot Unit Matrix (The Ninety-Nine & The One)",
    component: Dat43NinetyNineWaffleMatrix,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "DAT-44-Generosity-Ripple-Impact",
    world: "W09",
    number: 44,
    title: "Area-True Hydro-Impact Stewardship Rings",
    component: Dat44GenerosityRippleImpact,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "DAT-45-Church-Planting-Constellation-DAG",
    world: "W09",
    number: 45,
    title: "53-Node 4-Generation Multiplication Network",
    component: Dat45ChurchPlantingConstellationDAG,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: SAMPLE_FRAMES,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
];
