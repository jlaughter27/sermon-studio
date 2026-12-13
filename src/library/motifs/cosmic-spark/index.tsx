import React, { useEffect, useRef } from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import { noise2D } from "@remotion/noise";
import { SafeBox } from "../../../core/SafeBox";
import { GoldFoilText, OpticalGlow } from "../../../core/Materials";
import { ShaderStage } from "../../../core/WebGLStage";
import { TAU, WALL_H, WALL_W, clamp01, pr, useTimeline } from "../../../core/constants";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, KerningSettle } from "../../primitives/WordMotion";

/**
 * Stateless, zero-leak WebGL2 GLSL shader:
 * Evolves smoothly from a single breathing golden spark (uTime < 1.2s) through
 * a radiant shockwave into a full-horizon volumetric spiral cosmos & nebula.
 */
const COSMIC_UNIVERSE_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uTime;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0,0.0)), hash(i + vec2(1.0,0.0)), u.x),
    mix(hash(i + vec2(0.0,1.0)), hash(i + vec2(1.0,1.0)), u.x),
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
  float r = length(p);
  float theta = atan(p.y, p.x);

  // Expansion curve: 0..1.0s spark -> 1.0..3.6s cosmic unfolding -> calm rotation
  float expand = smoothstep(0.95, 3.6, uTime);
  float expEase = 1.0 - pow(1.0 - expand, 3.0);

  // Shockwave ring travelling outward on ignition
  float waveR = (uTime - 0.95) * 1.15;
  float shock = exp(-pow((r - waveR) * 14.0, 2.0)) * smoothstep(0.9, 1.2, uTime) * exp(-max(0.0, uTime - 1.1) * 1.1);

  // Logarithmic spiral galaxy arms slowly drifting
  float spin = uTime * 0.07;
  float spiralAngle = theta + log(r + 0.14) * 3.1 - spin;
  float arms = pow(0.5 + 0.5 * cos(spiralAngle * 2.0), 2.4);

  // Volumetric nebula fbm warped by spiral coordinates
  vec2 nebulaUv = vec2(p.x * 1.25, p.y * 1.65) * (1.8 - 0.65 * expEase);
  float n1 = fbm(nebulaUv + vec2(cos(spin), sin(spin)) * 0.45);
  float n2 = fbm(nebulaUv * 2.1 + vec2(n1 * 1.5, -n1 * 1.2));
  float cloud = smoothstep(0.22, 0.86, n1 * 0.65 + n2 * 0.55) * exp(-r * (1.35 - 0.45 * expEase));

  // Color palette: deep cathedral obsidian -> cosmic indigo -> warm gold dust -> white-gold core
  vec3 voidCol = vec3(0.022, 0.027, 0.044);
  vec3 deepTeal = vec3(0.055, 0.145, 0.240);
  vec3 nebulaAmber = vec3(0.84, 0.54, 0.22);
  vec3 starGold = vec3(1.0, 0.90, 0.68);

  vec3 col = voidCol;
  // Reveal nebula & galaxy arms strictly as the universe expands outward from the spark
  float revealMask = smoothstep(waveR + 0.12, max(0.0, waveR - 0.35), r) * expEase;
  col += deepTeal * cloud * (0.45 + 0.55 * arms) * revealMask * 1.25;
  col += nebulaAmber * pow(cloud, 1.45) * (0.35 + 0.95 * arms) * revealMask * 1.1;

  // Shockwave luminous rim
  col += starGold * shock * 0.85;

  // Breathing genesis spark at center (bright before ignition, softens into galactic core)
  float sparkPulse = 0.85 + 0.15 * sin(uTime * 5.0);
  float coreSize = mix(0.018, 0.18, expEase);
  float coreGlow = exp(-r / coreSize) * mix(1.35, 0.48, expEase) * sparkPulse;
  float pinpoint = exp(-r * 65.0) * mix(1.6, 0.35, expEase);
  col += starGold * (coreGlow + pinpoint);

  // Keep center text corridor slightly restrained for sanctuary legibility (<= 28% luminance)
  float vig = 1.0 - smoothstep(0.55, 1.55, r);
  col *= (0.58 + 0.42 * vig);

  // Fine film grain
  float g = (hash(gl_FragCoord.xy + floor(uTime * 30.0)) - 0.5) * 0.018;
  outColor = vec4(clamp(col + g, 0.0, 1.0), 1.0);
}`;

/**
 * 1,200 stateless analytical 3D spiral starfield & golden stardust particles
 * expanding deterministically from the genesis spark into the full 1900x700 wall.
 */
const ExpandingStarfield: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { sec, t } = useTimeline();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WALL_W, WALL_H);

    const expand = clamp01((sec - 0.92) / 2.9);
    const e = 1 - Math.pow(1 - expand, 3.2);
    const cx = WALL_W / 2;
    const cy = WALL_H / 2;
    const count = 900;

    for (let i = 0; i < count; i++) {
      const s = i * 29 + 13;
      const arm = i % 2;
      const radial = Math.pow(pr(s + 1), 0.72); // 0..1
      const baseAngle = arm * Math.PI + radial * 4.4 + (pr(s + 2) - 0.5) * 1.45;
      const spin = sec * (0.055 + (1 - radial) * 0.04);
      const ang = baseAngle + spin;

      const maxX = radial * (WALL_W * 0.56);
      const maxY = radial * (WALL_H * 0.58);
      const n = noise2D(`cos-${i}`, Math.cos(TAU * t) * 0.3, Math.sin(TAU * t) * 0.3);

      const x = cx + Math.cos(ang) * maxX * e + n * 10 * e;
      const y = cy + Math.sin(ang) * maxY * e + n * 8 * e;

      const depth = 0.25 + pr(s + 3) * 0.75;
      const r = (0.65 + Math.pow(depth, 2.4) * 3.1) * (0.3 + 0.7 * e);
      const twinkle = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(sec * (1.8 + pr(s + 4) * 3) + s), 2);
      const isWarm = pr(s + 5) > 0.32;
      const rgb = isWarm ? "255, 224, 162" : "186, 218, 255";
      const alpha = twinkle * e * (0.22 + 0.68 * depth);

      if (alpha < 0.02) continue;

      if (r > 1.8) {
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 2.8);
        grad.addColorStop(0, `rgba(${rgb}, ${alpha})`);
        grad.addColorStop(0.4, `rgba(${rgb}, ${alpha * 0.42})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.8, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    }
  }, [sec, t]);

  return (
    <canvas
      ref={canvasRef}
      width={WALL_W}
      height={WALL_H}
      style={{ position: "absolute", inset: 0, width: WALL_W, height: WALL_H, pointerEvents: "none" }}
    />
  );
};

export interface CosmicSparkProps {
  kicker?: string;
  headline?: string;
  subtitle?: string;
  showGuides?: boolean;
}

export const CosmicSparkMotif: React.FC<CosmicSparkProps> = ({
  kicker = "GENESIS 1:3 · THE WORD THAT SPOKE CREATION",
  headline = "LET THERE BE LIGHT",
  subtitle = "From a single spoken word, the entire universe unfolded.",
  showGuides = false,
}) => {
  const { frame, sec } = useTimeline();
  // Text arrives right as the cosmic shockwave blooms open (around 1.8s / frame 54)
  const sparkDim = interpolate(sec, [0.9, 1.5, 2.5], [0, 0.72, 0.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ background: "#05060b", overflow: "hidden" }}>
      <ShaderStage fragmentShader={COSMIC_UNIVERSE_SHADER} />
      <ExpandingStarfield />

      {/* Optical flash bloom right at ignition */}
      {sparkDim > 0.02 && (
        <OpticalGlow x={WALL_W / 2} y={WALL_H / 2} radius={460} color="255, 224, 152" intensity={sparkDim} />
      )}

      {/* Subtle center contrast cushion so typography stays WCAG AAA crisp */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 36% 44% at 50% 50%, rgba(6,8,14,0.62) 0%, rgba(6,8,14,0) 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={52} duration={28} fromEm={0.28} toEm={0.18}>
          <div
            style={{
              font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              color: "#ecc978",
              textTransform: "uppercase",
              marginBottom: 24,
            }}
          >
            {kicker}
          </div>
        </KerningSettle>

        <BaselineGlide delay={60} duration={30}>
          <div
            style={{
              font: `400 104px/0.98 ${FOUNDRY_FONTS.BOSKA}`,
              letterSpacing: "-0.01em",
              textShadow: "0 12px 42px rgba(0,0,0,0.75)",
            }}
          >
            <GoldFoilText>{headline}</GoldFoilText>
          </div>
        </BaselineGlide>

        <BaselineGlide delay={82} duration={26}>
          <div
            style={{
              font: `400 28px/1.35 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
              color: "#f3efe6",
              marginTop: 22,
              maxWidth: 780,
              textShadow: "0 4px 18px rgba(0,0,0,0.85)",
              opacity: frame > 80 ? 0.94 : 0,
            }}
          >
            {subtitle}
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};
