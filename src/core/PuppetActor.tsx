import React from "react";
import { Img, staticFile } from "remotion";
import { z } from "zod";
import { useHoldMode } from "./choreography";
import { TAU, clamp01, pr, useTimeline } from "./constants";

/**
 * Analytic 2-Bone Inverse Kinematics Solver (Law of Cosines).
 * Deterministically computes shoulder/hip angle (deg) and elbow/knee bend (deg)
 * so hands, staffs, and feet plant cleanly without sliding or ad-hoc trigonometry.
 */
export function solveTwoBoneIK(
  tx: number,
  ty: number,
  L1: number,
  L2: number,
  bendDir: 1 | -1 = 1
): { upperDeg: number; lowerDeg: number } {
  const rawDist = Math.hypot(tx, ty);
  const minReach = Math.abs(L1 - L2) + 0.5;
  const maxReach = L1 + L2 - 0.5;
  const d = Math.max(minReach, Math.min(maxReach, rawDist));

  const baseAngle = Math.atan2(ty, tx);
  const cosA = clamp01((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)) * 2 - 1;
  // Recompute clamped cosine safely in [-1, 1]
  const safeCosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const safeCosB = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)));
  void cosA;

  const angleA = Math.acos(safeCosA);
  const angleB = Math.acos(safeCosB);

  const upperRad = baseAngle - bendDir * angleA;
  const lowerRad = bendDir * (Math.PI - angleB);

  return {
    upperDeg: (upperRad * 180) / Math.PI - 90,
    lowerDeg: (lowerRad * 180) / Math.PI,
  };
}

export const PuppetArchetypeSchema = z.enum(["shepherd", "lamb", "dove", "custom"]);
export type PuppetArchetype = z.infer<typeof PuppetArchetypeSchema>;

export const PuppetActionSchema = z.enum([
  "idle-breathe",
  "walk",
  "shepherd-staff",
  "prayer-lift",
  "graze",
  "soar",
]);
export type PuppetAction = z.infer<typeof PuppetActionSchema>;

export const CustomRigPartSchema = z.object({
  id: z.string(),
  src: z.string().describe("Path under public/, e.g. 'local/characters/david/torso.png'"),
  pivotX: z.number().default(0.5),
  pivotY: z.number().default(0.5),
  offsetX: z.number().default(0),
  offsetY: z.number().default(0),
  width: z.number(),
  height: z.number(),
  role: z.enum(["back-limb", "cloak", "torso", "head", "front-limb", "prop"]).default("torso"),
  phaseLag: z.number().default(0),
  ampDeg: z.number().default(6),
});

export interface PuppetActorProps {
  archetype?: PuppetArchetype;
  action?: PuppetAction;
  x: number;
  y: number;
  scale?: number;
  flipX?: boolean;
  /** Quantize pose updates to 12fps handcrafted storybook cadence (BibleProject / stop-motion aesthetic) */
  storybook12fps?: boolean;
  /** Style palette: warm chiaroscuro woodcut or silhouette rim-lit */
  palette?: "storybook-warm" | "chiaroscuro-silhouette";
  speed?: number;
  phaseOffset?: number;
  opacity?: number;
  /** Optional custom PNG/SVG layered rig forged via `npm run char:forge` */
  customParts?: z.infer<typeof CustomRigPartSchema>[];
}

/**
 * Consistent 2D Skeletal & 2-Bone IK Character/Creature Actor (<PuppetActor>).
 * - Zero shot-to-shot AI face/costume drift: locks character geometry across an entire series
 * - Supports 12fps handcrafted storybook quantization (`storybook12fps`), secondary cloak/feather
 *   spring follow-through, deterministic blinking, and analytic 2-bone IK limbs
 * - Ships with 3 built-in sacred storybook archetypes (`shepherd`, `lamb`, `dove`) AND loads custom
 *   layered Character Bible rigs (`public/local/characters/<slug>/rig.json`) forged via `npm run char:forge`
 */
export const PuppetActor: React.FC<PuppetActorProps> = ({
  archetype = "shepherd",
  action = "shepherd-staff",
  x,
  y,
  scale = 1,
  flipX = false,
  storybook12fps = true,
  palette = "storybook-warm",
  speed = 1,
  phaseOffset = 0,
  opacity = 1,
  customParts,
}) => {
  const { frame, fps, t } = useTimeline();
  const holdOnly = useHoldMode();
  if (opacity <= 0.01) return null;

  // Optional 12fps tactile quantization (2.5 frames per step at 30fps)
  const qFrame = storybook12fps ? Math.floor(frame / 2.5) * 2.5 : frame;
  // In holdOnly mode, lock frequency to exact integer harmonics on `t` so frame 0 === frame N!
  const cycle = holdOnly
    ? TAU * t * Math.max(1, Math.round(speed * 2)) + phaseOffset
    : (qFrame / fps) * TAU * 0.85 * speed + phaseOffset;

  const isSil = palette === "chiaroscuro-silhouette";
  const robeMain = isSil ? "#151210" : "#5a3928";
  const robeShadow = isSil ? "#0d0b0a" : "#3b2419";
  const cloakFill = isSil ? "#1e1915" : "#8c4a27";
  const skinFill = isSil ? "#1a1613" : "#d9a97c";
  const woolMain = isSil ? "#26221d" : "#f2eadc";
  const woolShade = isSil ? "#171411" : "#d8ccb8";
  const rimStroke = isSil ? "#ecc978" : "#f3d58d";
  const staffStroke = isSil ? "#ecc978" : "#b88746";

  // Deterministic natural blink every ~3.8 seconds
  const blinkSlot = Math.floor((qFrame + phaseOffset * 30) / 8);
  const isBlinking = pr(blinkSlot * 31 + 7) > 0.92;

  // ── Custom Character Bible PNG/SVG Layered Rig Mode ──
  if (archetype === "custom" && customParts && customParts.length > 0) {
    const bobY = Math.sin(cycle) * 4;
    return (
      <div
        style={{
          position: "absolute",
          left: x,
          top: y + bobY * scale,
          transform: `translate(-50%, -100%) scale(${flipX ? -scale : scale}, ${scale})`,
          opacity,
          pointerEvents: "none",
        }}
      >
        {customParts.map((part) => {
          const rot = Math.sin(cycle - part.phaseLag) * part.ampDeg;
          return (
            <Img
              key={part.id}
              src={staticFile(part.src)}
              style={{
                position: "absolute",
                left: part.offsetX - part.width * part.pivotX,
                top: part.offsetY - part.height * part.pivotY,
                width: part.width,
                height: part.height,
                transformOrigin: `${part.pivotX * 100}% ${part.pivotY * 100}%`,
                transform: `rotate(${rot.toFixed(2)}deg)`,
              }}
            />
          );
        })}
      </div>
    );
  }

  // ── Built-In Archetype 1: Articulated Soaring Dove ──
  if (archetype === "dove") {
    const flap = Math.sin(cycle * 2.1);
    const wingUpper = flap * 32;
    const wingTip = Math.sin(cycle * 2.1 - 0.55) * 22; // Secondary feather lag!
    const bob = -flap * 7;

    return (
      <svg
        width={180 * scale}
        height={140 * scale}
        viewBox="-90 -70 180 140"
        style={{
          position: "absolute",
          left: x - 90 * scale,
          top: y - 70 * scale + bob * scale,
          transform: flipX ? "scaleX(-1)" : undefined,
          opacity,
          overflow: "visible",
          pointerEvents: "none",
        }}
      >
        {/* Far Wing (2-joint articulated feather chain) */}
        <g transform={`translate(-4, -6) rotate(${(-wingUpper * 0.82 - 12).toFixed(2)})`}>
          <path d="M 0 0 C -14 -24, -36 -38, -54 -34 C -44 -14, -22 -4, 0 4 Z" fill={woolShade} stroke={rimStroke} strokeWidth={0.8} />
          <g transform={`translate(-48, -30) rotate(${(-wingTip * 0.7).toFixed(2)})`}>
            <path d="M 0 0 C -16 -10, -28 -8, -34 2 C -20 8, -8 6, 2 2 Z" fill={woolMain} />
          </g>
        </g>

        {/* Dove Body & Tail Fan */}
        <path
          d="M -48 8 L -74 22 L -68 4 L -42 0 C -22 -14, 14 -14, 34 -2 C 44 4, 48 10, 42 16 C 22 24, -18 22, -48 8 Z"
          fill={woolMain}
          stroke={rimStroke}
          strokeWidth={1.1}
        />
        {/* Olive Twig in Beak */}
        <path d="M 46 6 L 54 8 L 46 11 Z" fill="#d9a14a" />
        <path d="M 52 8 Q 66 2 74 10" fill="none" stroke="#7fa668" strokeWidth={1.6} />
        <ellipse cx={68} cy={5} rx={5} ry={2.4} transform="rotate(-22 68 5)" fill="#8fb874" />
        {!isBlinking && <circle cx={34} cy={4} r={2} fill="#1d1916" />}

        {/* Near Wing (2-joint articulated feather chain with follow-through) */}
        <g transform={`translate(2, -2) rotate(${wingUpper.toFixed(2)})`}>
          <path d="M 0 0 C -10 -30, -34 -48, -58 -42 C -48 -18, -24 -4, 4 6 Z" fill={woolMain} stroke={rimStroke} strokeWidth={1.1} />
          <g transform={`translate(-52, -38) rotate(${wingTip.toFixed(2)})`}>
            <path d="M 0 0 C -18 -14, -32 -10, -38 2 C -22 10, -8 8, 4 2 Z" fill="#faf6ee" stroke={rimStroke} strokeWidth={0.9} />
          </g>
        </g>
      </svg>
    );
  }

  // ── Built-In Archetype 2: Storybook Lamb (4-Leg IK + Grazing/Walking Neck) ──
  if (archetype === "lamb") {
    const isWalk = action === "walk";
    const isGraze = action === "graze";
    const stride = isWalk ? Math.sin(cycle * 1.6) * 14 : 0;
    const liftA = isWalk ? Math.max(0, -Math.cos(cycle * 1.6)) * 8 : 0;
    const liftB = isWalk ? Math.max(0, Math.cos(cycle * 1.6)) * 8 : 0;
    const frontLegA = solveTwoBoneIK(stride, 36 - liftA, 19, 19, 1);
    const frontLegB = solveTwoBoneIK(-stride, 36 - liftB, 19, 19, 1);
    const neckDeg = isGraze ? 48 + Math.sin(cycle) * 5 : -12 + Math.sin(cycle) * 4;
    const earDeg = Math.sin(cycle - 0.7) * 8;
    const bodyBob = isWalk ? Math.abs(Math.sin(cycle * 1.6)) * -3 : Math.sin(cycle) * 1.5;

    const renderLambLeg = (ox: number, oy: number, ik: { upperDeg: number; lowerDeg: number }, color: string) => (
      <g transform={`translate(${ox}, ${oy}) rotate(${ik.upperDeg.toFixed(2)})`}>
        <line x1={0} y1={0} x2={0} y2={19} stroke={color} strokeWidth={6} strokeLinecap="round" />
        <g transform={`translate(0, 19) rotate(${ik.lowerDeg.toFixed(2)})`}>
          <line x1={0} y1={0} x2={0} y2={18} stroke={color} strokeWidth={4.8} strokeLinecap="round" />
        </g>
      </g>
    );

    return (
      <svg
        width={160 * scale}
        height={130 * scale}
        viewBox="-80 -95 160 115"
        style={{
          position: "absolute",
          left: x - 80 * scale,
          top: y - 110 * scale + bodyBob * scale,
          transform: flipX ? "scaleX(-1)" : undefined,
          opacity,
          overflow: "visible",
          pointerEvents: "none",
        }}
      >
        {/* Far Legs */}
        {renderLambLeg(-22, -32, frontLegB, "#2b231d")}
        {renderLambLeg(18, -32, frontLegA, "#2b231d")}

        {/* Sculpted Wool Cloud Body */}
        <path
          d="M -38 -42 C -46 -56, -30 -70, -14 -66 C -4 -74, 16 -74, 26 -64 C 40 -66, 48 -50, 38 -38 C 42 -26, 26 -20, 12 -24 C -4 -18, -28 -22, -38 -42 Z"
          fill={woolMain}
          stroke={rimStroke}
          strokeWidth={1.3}
        />

        {/* Near Legs */}
        {renderLambLeg(-16, -30, frontLegA, "#3d3128")}
        {renderLambLeg(24, -30, frontLegB, "#3d3128")}

        {/* Articulated Neck, Head & Secondary-Motion Ear */}
        <g transform={`translate(30, -52) rotate(${neckDeg.toFixed(2)})`}>
          <ellipse cx={12} cy={-8} rx={16} ry={11} fill={woolShade} stroke={rimStroke} strokeWidth={1} />
          <ellipse cx={22} cy={-7} rx={12} ry={8.5} fill="#3a2e25" />
          {!isBlinking && <circle cx={24} cy={-9} r={1.8} fill="#f5efe4" />}
          <g transform={`translate(10, -13) rotate(${earDeg.toFixed(2)})`}>
            <ellipse cx={-6} cy={2} rx={7} ry={3.2} transform="rotate(-18 -6 2)" fill="#3a2e25" />
          </g>
        </g>
      </svg>
    );
  }

  // ── Built-In Archetype 3: Shepherd / Biblical Narrator (2-Bone IK Arms & Legs + Flowing Cloak) ──
  const isWalk = action === "walk";
  const isPray = action === "prayer-lift";
  const breath = Math.sin(cycle);
  const stride = isWalk ? Math.sin(cycle * 1.4) * 20 : 0;
  const stepLiftL = isWalk ? Math.max(0, -Math.cos(cycle * 1.4)) * 11 : 0;
  const stepLiftR = isWalk ? Math.max(0, Math.cos(cycle * 1.4)) * 11 : 0;
  const hipBob = isWalk ? Math.abs(Math.sin(cycle * 1.4)) * -4.5 : breath * 1.8;

  // 2-Bone IK Legs (upper=36, lower=36)
  const legL = solveTwoBoneIK(-6 + stride, 70 - stepLiftL, 36, 36, -1);
  const legR = solveTwoBoneIK(8 - stride, 70 - stepLiftR, 36, 36, -1);

  // 2-Bone IK Arms (upper=28, lower=27)
  const leadArmTarget: [number, number] = isPray
    ? [26, -26 + breath * 3]
    : [30 + (isWalk ? stride * 0.25 : 0), -4 + breath * 2];
  const backArmTarget: [number, number] = isPray
    ? [22, -30 + breath * 3]
    : isWalk
      ? [-stride * 0.5, 38]
      : [-12, 34 + breath * 2];

  const armFront = solveTwoBoneIK(leadArmTarget[0], leadArmTarget[1], 28, 27, 1);
  const armBack = solveTwoBoneIK(backArmTarget[0], backArmTarget[1], 28, 27, 1);

  // Secondary spring follow-through on flowing wool cloak
  const cloakWave = Math.sin(cycle - 0.65) * (isWalk ? 9 : 4.5);

  const renderLimb = (
    ox: number,
    oy: number,
    L1: number,
    L2: number,
    w1: number,
    w2: number,
    ik: { upperDeg: number; lowerDeg: number },
    sleeveCol: string,
    handCol: string
  ) => (
    <g transform={`translate(${ox}, ${oy}) rotate(${ik.upperDeg.toFixed(2)})`}>
      <line x1={0} y1={0} x2={0} y2={L1} stroke={sleeveCol} strokeWidth={w1} strokeLinecap="round" />
      <g transform={`translate(0, ${L1}) rotate(${ik.lowerDeg.toFixed(2)})`}>
        <line x1={0} y1={0} x2={0} y2={L2} stroke={sleeveCol} strokeWidth={w2} strokeLinecap="round" />
        <circle cx={0} cy={L2 + 2} r={w2 * 0.45} fill={handCol} />
      </g>
    </g>
  );

  return (
    <svg
      width={220 * scale}
      height={260 * scale}
      viewBox="-110 -225 220 240"
      style={{
        position: "absolute",
        left: x - 110 * scale,
        top: y - 245 * scale + hipBob * scale,
        transform: flipX ? "scaleX(-1)" : undefined,
        opacity,
        overflow: "visible",
        pointerEvents: "none",
      }}
    >
      {/* Ground Contact Shadow */}
      <ellipse cx={2} cy={4} rx={36} ry={7} fill="rgba(0, 0, 0, 0.36)" />

      {/* Flowing Back Cloak with Secondary Phase-Lag Physics */}
      <g transform={`translate(-6, -158) rotate(${cloakWave.toFixed(2)})`}>
        <path
          d="M 0 0 C -26 32, -42 86, -48 134 C -28 138, -6 134, 12 128 L 14 6 Z"
          fill={cloakFill}
          stroke={rimStroke}
          strokeWidth={1.2}
        />
      </g>

      {/* Back Leg & Back Arm */}
      {renderLimb(-4, -72, 36, 36, 12, 10, legL, robeShadow, "#2b1d14")}
      {renderLimb(-2, -152, 28, 27, 11, 9.5, armBack, robeShadow, skinFill)}

      {/* Woven Tunic / Robe Torso */}
      <path
        d="M -18 -162 L 18 -162 L 28 -58 C 10 -52, -14 -52, -26 -58 Z"
        fill={robeMain}
        stroke={rimStroke}
        strokeWidth={1.3}
      />

      {/* Front Leg */}
      {renderLimb(6, -72, 36, 36, 12.5, 10.5, legR, robeMain, "#38261a")}

      {/* Articulated Head & Headscarf / Hood */}
      <g transform={`translate(2, -168) rotate(${(breath * 2.4 + (isPray ? -14 : 2)).toFixed(2)})`}>
        <circle cx={2} cy={-16} r={16} fill={skinFill} />
        {/* Draped Shepherd Keffiyeh / Hood with Warm Rim Highlight */}
        <path
          d="M -16 -14 C -18 -34, 12 -38, 18 -22 C 12 -24, 2 -20, -4 -8 L -16 6 Z"
          fill={cloakFill}
          stroke={rimStroke}
          strokeWidth={1.3}
        />
        {/* Beard & Gentle Eye */}
        <path d="M 2 -10 C 6 -2, 16 -2, 18 -10 C 15 -4, 8 -4, 2 -10 Z" fill={robeShadow} />
        {!isBlinking && <circle cx={11} cy={-17} r={1.7} fill="#1c1510" />}
      </g>

      {/* Shepherd's Curved Wooden Crook Staff (when in shepherd-staff or walk action) */}
      {!isPray && (
        <g transform={`translate(${32 + (isWalk ? stride * 0.25 : 0)}, ${-154 + breath * 2}) rotate(${(isWalk ? stride * 0.18 : 2).toFixed(2)})`}>
          <path
            d="M 0 156 L 0 -24 C 0 -46, 26 -46, 26 -28 C 26 -16, 12 -14, 10 -22"
            fill="none"
            stroke={staffStroke}
            strokeWidth={4.2}
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Front 2-Bone IK Arm gripping staff or lifted in prayer */}
      {renderLimb(4, -152, 28, 27, 11.5, 10, armFront, cloakFill, skinFill)}
    </svg>
  );
};
