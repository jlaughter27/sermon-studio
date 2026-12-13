import React, { useEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { SafeBox } from "../../../core/SafeBox";
import { GoldFoilText, OpticalGlow } from "../../../core/Materials";
import { TAU, WALL_H, WALL_W, clamp01, easeOutCubic, pr, useTimeline } from "../../../core/constants";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import { BaselineGlide, EmphasisBloom, KerningSettle } from "../../primitives/WordMotion";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface AxonEdge {
  a: number;
  b: number;
  ctrl: Vec3;
  fireDelay: number;
  fireSpeed: number;
  seed: number;
}

/**
 * Generates a deterministic 3D anatomical cerebral hemisphere point cloud +
 * curved branching axon network spanning the ultra-wide 1900x700 wall.
 */
function buildNeuralGraph() {
  const nodes: (Vec3 & { lobe: number; depthBias: number })[] = [];
  const N = 220;

  for (let i = 0; i < N; i++) {
    const s = i * 41 + 7;
    // Parametric sculpted dual-lobe cerebral profile (side/3/4 perspective)
    const u = pr(s + 1) * Math.PI * 2;
    const v = Math.acos(2 * pr(s + 2) - 1);
    const shell = 0.52 + 0.48 * Math.pow(pr(s + 3), 0.45);

    // Ellipsoidal cortex with frontal/occipital sweep & temporal curve
    let x = Math.sin(v) * Math.cos(u) * 1.48 * shell;
    let y = Math.cos(v) * 0.96 * shell;
    let z = Math.sin(v) * Math.sin(u) * 1.12 * shell;

    // Cortical gyri folding undulation + subtle longitudinal fissure indentation
    const fold = 1 + 0.085 * Math.sin(x * 5.2 + y * 4.1) * Math.cos(z * 4.8);
    x *= fold;
    y *= fold;
    // Slight brainstem / temporal notch at lower back
    if (y < -0.35 && x > 0.2) {
      y *= 0.72;
    }
    // Center fissure indent
    z += (z >= 0 ? 0.06 : -0.06);

    nodes.push({ x, y, z, lobe: z >= 0 ? 1 : -1, depthBias: shell });
  }

  // Connect nearby cortical nodes into organic curved branching axon pathways
  const edges: AxonEdge[] = [];
  for (let i = 0; i < N; i++) {
    const a = nodes[i];
    let links = 0;
    for (let j = i + 1; j < N && links < 3; j++) {
      const b = nodes[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dz = a.z - b.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 0.24 && dist < 0.62) {
        const midX = (a.x + b.x) * 0.5;
        const midY = (a.y + b.y) * 0.5;
        const midZ = (a.z + b.z) * 0.5;
        const bow = 1.14 + pr(i * 19 + j) * 0.14;
        // Signal wave ripples outward from core/frontal cortex
        const radial = Math.hypot(midX, midY, midZ);
        edges.push({
          a: i,
          b: j,
          ctrl: { x: midX * bow, y: midY * bow, z: midZ * bow },
          fireDelay: 0.25 + radial * 0.85 + pr(i * 7 + j * 13) * 0.9,
          fireSpeed: 0.55 + pr(i * 23 + j) * 0.45,
          seed: i * 97 + j,
        });
        links++;
      }
    }
  }
  return { nodes, edges };
}

const GRAPH = buildNeuralGraph();

/**
 * Dimensional 3D Neural Pathways Canvas — 100% deterministic, zero ANGLE/WebGL
 * context loss, blazing 12-core speed with true 3D perspective camera orbit,
 * curved glowing axons, and cascading golden action-potential signal pulses!
 */
const NeuralBrainCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { sec, t } = useTimeline();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WALL_W, WALL_H);

    // Slow, reverent 3D orbital camera drift (seamless on t ∈ [0,1])
    const yaw = 0.28 + Math.sin(TAU * t) * 0.22;
    const pitch = -0.14 + Math.cos(TAU * t) * 0.08;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const camDist = 3.85;
    const scale = 720;
    const cx = WALL_W * 0.5;
    const cy = WALL_H * 0.51;

    const project = (v: Vec3) => {
      const rx = v.x * cosY - v.z * sinY;
      const rz1 = v.x * sinY + v.z * cosY;
      const ry = v.y * cosP - rz1 * sinP;
      const rz = v.y * sinP + rz1 * cosP;
      const persp = scale / (camDist - rz);
      return {
        x: cx + rx * persp,
        y: cy - ry * persp,
        z: rz,
        persp,
        depthNorm: clamp01((rz + 1.5) / 3.0),
      };
    };

    const projNodes = GRAPH.nodes.map(project);

    // Transformation wave: shifts dormant cool slate pathways into radiant living gold
    const globalAwaken = easeOutCubic(clamp01(sec / 2.8));

    // 1. Draw subtle 3D curved axon pathways (sorted back-to-front by depth)
    ctx.lineCap = "round";
    for (const edge of GRAPH.edges) {
      const pA = projNodes[edge.a];
      const pB = projNodes[edge.b];
      const pC = project(edge.ctrl);
      const depth = (pA.depthNorm + pB.depthNorm) * 0.5;

      // Dormant neural filament (cool blue-slate) + awakened golden glow
      const lit = easeOutCubic(clamp01((sec - edge.fireDelay) / 1.4));
      const baseAlpha = (0.06 + 0.16 * depth) * (0.55 + 0.45 * globalAwaken);

      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.quadraticCurveTo(pC.x, pC.y, pB.x, pB.y);
      ctx.strokeStyle =
        lit > 0.05
          ? `rgba(232, 186, 102, ${(baseAlpha + lit * 0.24 * depth).toFixed(3)})`
          : `rgba(118, 152, 198, ${baseAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.7 + depth * 1.45;
      ctx.stroke();

      // 2. Firing Action-Potential Light Pulse travelling smoothly along the curved Bezier axon!
      if (sec > edge.fireDelay) {
        const cycle = ((sec - edge.fireDelay) * edge.fireSpeed) % 1.35;
        if (cycle >= 0 && cycle <= 1.0) {
          const u = cycle;
          const inv = 1 - u;
          const px = inv * inv * pA.x + 2 * inv * u * pC.x + u * u * pB.x;
          const py = inv * inv * pA.y + 2 * inv * u * pC.y + u * u * pB.y;

          // Trailing comet tail (previous 8% of curve)
          const uTail = Math.max(0, u - 0.12);
          const invT = 1 - uTail;
          const tx = invT * invT * pA.x + 2 * invT * uTail * pC.x + uTail * uTail * pB.x;
          const ty = invT * invT * pA.y + 2 * invT * uTail * pC.y + uTail * uTail * pB.y;

          const pulseAlpha = Math.sin(Math.PI * u) * (0.45 + 0.55 * depth);
          const gradLine = ctx.createLinearGradient(tx, ty, px, py);
          gradLine.addColorStop(0, "rgba(244, 188, 78, 0)");
          gradLine.addColorStop(1, `rgba(255, 240, 196, ${pulseAlpha.toFixed(3)})`);

          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(px, py);
          ctx.strokeStyle = gradLine;
          ctx.lineWidth = 1.6 + depth * 2.4;
          ctx.stroke();

          // Soft optical radial flare on the firing impulse head
          const rad = (5 + depth * 11) * (0.7 + 0.3 * Math.sin(Math.PI * u));
          const radGrad = ctx.createRadialGradient(px, py, 0, px, py, rad);
          radGrad.addColorStop(0, `rgba(255, 250, 224, ${(pulseAlpha * 0.95).toFixed(3)})`);
          radGrad.addColorStop(0.35, `rgba(246, 194, 88, ${(pulseAlpha * 0.45).toFixed(3)})`);
          radGrad.addColorStop(1, "rgba(246, 194, 88, 0)");
          ctx.fillStyle = radGrad;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, TAU);
          ctx.fill();
        }
      }
    }

    // 3. Draw glowing cortical synapse nodes with perspective depth attenuation
    for (let i = 0; i < projNodes.length; i++) {
      const p = projNodes[i];
      const firePhase = 0.5 + 0.5 * Math.sin(sec * 2.2 + i * 0.7);
      const r = (1.4 + p.depthNorm * 3.8) * (0.85 + 0.3 * firePhase);
      const alpha = (0.22 + 0.72 * p.depthNorm) * (0.45 + 0.55 * globalAwaken);
      const isLit = sec > 0.3 + pr(i * 11) * 1.8;

      const rgb = isLit ? "255, 218, 134" : "134, 174, 224";
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.8);
      g.addColorStop(0, `rgba(255, 252, 236, ${(alpha * 0.95).toFixed(3)})`);
      g.addColorStop(0.35, `rgba(${rgb}, ${(alpha * 0.52).toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.8, 0, TAU);
      ctx.fill();
    }
  }, [sec, t]);

  return (
    <canvas
      ref={canvasRef}
      width={WALL_W}
      height={WALL_H}
      style={{
        position: "absolute",
        inset: 0,
        width: WALL_W,
        height: WALL_H,
        mixBlendMode: "screen",
        pointerEvents: "none",
      }}
    />
  );
};

export interface NeuralPathwaysProps {
  kicker?: string;
  headline?: string;
  subtitle?: string;
  line1?: string;
  accentWord?: string;
  line2?: string;
  reference?: string;
  showGuides?: boolean;
}

export const NeuralPathwaysMotif: React.FC<NeuralPathwaysProps> = ({
  kicker = "ROMANS 12:2 · METAMORPHOO",
  headline,
  subtitle,
  line1 = "Be transformed by the",
  accentWord = "renewal",
  line2 = "of your mind.",
  reference = "ROMANS 12:2 · ESV",
  showGuides = false,
}) => {
  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(ellipse 75% 90% at 50% 50%, #101624 0%, #07090f 100%)",
        overflow: "hidden",
      }}
    >
      {/* Warm neural hearth glow behind 3D cortex */}
      <OpticalGlow x={WALL_W / 2} y={WALL_H / 2} radius={480} color="236, 178, 86" intensity={0.22} />

      {/* 3D Firing Neural Network Brain */}
      <NeuralBrainCanvas />

      {/* Subtle reading scrim keeping center text effortless to read at 80 ft */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 35% 42% at 50% 50%, rgba(7,10,16,0.68) 0%, rgba(7,10,16,0) 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={8} duration={26} fromEm={0.26} toEm={0.18}>
          <div
            style={{
              font: `500 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              color: "#ecc978",
              textTransform: "uppercase",
              marginBottom: 22,
            }}
          >
            {kicker}
          </div>
        </KerningSettle>

        {headline !== undefined ? (
          <>
            <BaselineGlide delay={18} duration={26}>
              <div
                style={{
                  font: `500 68px/1.12 ${FOUNDRY_FONTS.ZODIAK}`,
                  color: "#f5f1e8",
                  textShadow: "0 8px 30px rgba(0,0,0,0.8)",
                }}
              >
                <GoldFoilText>{headline}</GoldFoilText>
              </div>
            </BaselineGlide>
            {subtitle && (
              <BaselineGlide delay={32} duration={26}>
                <div
                  style={{
                    font: `400 28px/1.38 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                    color: "#f3efe6",
                    marginTop: 18,
                    maxWidth: 780,
                  }}
                >
                  {subtitle}
                </div>
              </BaselineGlide>
            )}
          </>
        ) : (
          <>
            <BaselineGlide delay={18} duration={26}>
              <div
                style={{
                  font: `500 62px/1.18 ${FOUNDRY_FONTS.ZODIAK}`,
                  color: "#f5f1e8",
                  textShadow: "0 8px 30px rgba(0,0,0,0.8)",
                }}
              >
                {line1}{" "}
                <EmphasisBloom delay={40} duration={22} fromColor="#f5f1e8" toColor="#f4d482">
                  {accentWord}
                </EmphasisBloom>
              </div>
            </BaselineGlide>

            <BaselineGlide delay={28} duration={26}>
              <div
                style={{
                  font: `500 62px/1.18 ${FOUNDRY_FONTS.ZODIAK}`,
                  color: "#f5f1e8",
                  textShadow: "0 8px 30px rgba(0,0,0,0.8)",
                }}
              >
                <GoldFoilText>{line2}</GoldFoilText>
              </div>
            </BaselineGlide>
          </>
        )}

        <BaselineGlide delay={52} duration={24}>
          <div
            style={{
              marginTop: 26,
              font: `500 18px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              letterSpacing: 6,
              color: "rgba(243, 239, 230, 0.72)",
            }}
          >
            {reference}
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};
