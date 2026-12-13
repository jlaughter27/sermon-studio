import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { useHoldMode } from "../core/choreography";
import { TAU, clamp01, easeOutCubic, easeOutExpo, pr, useTimeline } from "../core/constants";
import { DrawPath, OpticalGlow } from "../core/Materials";
import { useMotion } from "../core/motion";
import { MotionBlur } from "../core/MotionBlur";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import { ShaderStage } from "../core/WebGLStage";
import {
  ADVENT_HOPE,
  AdventHopeBG,
  buildLivingTornEdge,
  HopeBurst,
  HopeScript,
  HopeSparkle,
  StaggerGloock,
  TornRagSheet,
} from "../library/stages/AdventHopeTheme";

const { DISPLAY, BODY } = ADVENT_HOPE.FONTS;

/** Warm Golden Dawn Renewal Shader for PEACE-11 & PEACE-19 */
const WARM_GOLD_RENEWAL_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uProgress;

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  float ang = 6.2831853 * uLoopT;
  vec2 d = (uv - vec2(0.5, 0.48)) * vec2(aspect, 1.0);
  float r = length(d);

  float pulse = 0.88 + 0.12 * sin(ang * 2.0);
  float core = exp(-r * 2.2) * uProgress * pulse;
  float rays = (0.5 + 0.5 * sin(atan(d.y, d.x) * 14.0 + sin(ang) * 0.4)) * exp(-r * 1.8) * uProgress;

  vec3 gold = vec3(1.0, 0.90, 0.62);
  vec3 col = gold * (core * 0.34 + rays * 0.16);
  outColor = vec4(col, clamp(max(col.r, col.g), 0.0, 0.48));
}`;

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-11: HERO CENTERPIECE — THE WALL SHATTERED & TORN DOWN
// "He himself is our peace. He broke down the wall and brought you near.
//  Peace is accepting that the wall has been torn down."
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE11_WallTornDown: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height, fps } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  // 8 fractured masonry blocks fly outward from center into the outer wings and settle as broken rubble at the borders!
  const collapse = holdOnly
    ? 1
    : spring({ frame: frame - 6, fps, config: { damping: 13, stiffness: 80, mass: 1.0 } });

  const blocks = [
    { side: -1, row: 0, rot: -18, dy: -35 },
    { side: -1, row: 1, rot: 14, dy: 12 },
    { side: -1, row: 2, rot: -22, dy: 42 },
    { side: -1, row: 3, rot: 11, dy: 75 },
    { side: 1, row: 0, rot: 19, dy: -28 },
    { side: 1, row: 1, rot: -15, dy: 18 },
    { side: 1, row: 2, rot: 24, dy: 48 },
    { side: 1, row: 3, rot: -12, dy: 82 },
  ];

  const textP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 20) / 26));

  return (
    <AdventHopeBG tone="orange" sparkles={18} seed={411}>
      <ShaderStage
        fragmentShader={WARM_GOLD_RENEWAL_SHADER}
        uniforms={{ uProgress: collapse }}
        mixBlendMode="screen"
      />

      {/* Shattered Masonry Rubble Tumbling Outward Into the Left & Right Wings (Clear of SafeBox!) */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {blocks.map((b, i) => {
          const startX = width * 0.5 + b.side * 160;
          const endX = b.side < 0 ? 155 + (i % 2) * 85 : width - 155 - (i % 2) * 85;
          const startY = 145 + b.row * 125;
          const endY = startY + b.dy + Math.sin(TAU * t + i) * 4;
          const cx = interpolate(collapse, [0, 1], [startX, endX]);
          const cy = interpolate(collapse, [0, 1], [startY, endY]);
          const rot = interpolate(collapse, [0, 1], [0, b.rot]);
          return (
            <g
              key={i}
              transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot.toFixed(1)})`}
              opacity={0.85 - collapse * 0.35}
            >
              <rect
                x={-95}
                y={-40}
                width={190}
                height={80}
                rx={4}
                fill={ADVENT_HOPE.CREAM}
                stroke={ADVENT_HOPE.GOLD}
                strokeWidth={2}
              />
            </g>
          );
        })}
        <HopeBurst x={safe.left + 80} y={height * 0.5} at={10} n={18} spread={260} />
        <HopeBurst x={safe.left + safe.width - 80} y={height * 0.5} at={12} n={18} spread={260} />
      </svg>

      <SafeBox showGuides={showGuides} style={{ gap: 10 }}>
        <HopeScript size={80} delay={10}>
          He himself is our peace.
        </HopeScript>

        <div
          style={{
            font: `400 54px/1.16 ${DISPLAY}`,
            color: ADVENT_HOPE.CREAM,
            maxWidth: 980,
            opacity: textP,
            transform: `translateY(${((1 - textP) * 20).toFixed(1)}px)`,
          }}
        >
          He broke down the wall and brought you near.
        </div>

        <div
          style={{
            font: `400 48px/1.18 ${DISPLAY}`,
            color: ADVENT_HOPE.GOLD_BRIGHT,
            maxWidth: 980,
            marginTop: 8,
            opacity: textP,
            transform: `translateY(${((1 - textP) * 24).toFixed(1)}px)`,
          }}
        >
          Peace is accepting that the wall has been torn down.
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-12: EPHESIANS 2:16–18 (NIV) — THE CROSS & OPEN ARCHWAY TO THE FATHER
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE12_Eph21618CrossAccess: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();

  const archDraw = holdOnly ? 1 : easeOutCubic(clamp01((frame - 4) / 40));
  const textP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 14) / 26));

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={14} seed={412}>
      {/* Open Golden Cathedral Threshold Archway & Cross Framing the Sanctuary SafeBox */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <DrawPath
          d="M 380 650 L 380 230 A 570 195 0 0 1 1520 230 L 1520 650"
          progress={archDraw}
          stroke="#d69442"
          strokeWidth={2.4}
          opacity={0.55}
        />
        <DrawPath
          d="M 396 650 L 396 238 A 554 185 0 0 1 1504 238 L 1504 650"
          progress={archDraw}
          stroke={ADVENT_HOPE.ORANGE}
          strokeWidth={1.4}
          opacity={0.35}
        />
        {/* Subtle Engraved Keystone Cross at Apex of Open Archway */}
        <g transform="translate(950 54)" opacity={archDraw}>
          <line x1={0} y1={-22} x2={0} y2={28} stroke={ADVENT_HOPE.ORANGE} strokeWidth={3} />
          <line x1={-16} y1={-6} x2={16} y2={-6} stroke={ADVENT_HOPE.ORANGE} strokeWidth={3} />
        </g>
      </svg>

      <SafeBox showGuides={showGuides} style={{ paddingTop: 28 }}>
        <div
          style={{
            font: `500 40px/1.31 ${BODY}`,
            color: ADVENT_HOPE.TERRACOTTA,
            maxWidth: 960,
            opacity: textP,
            transform: `translateY(${((1 - textP) * 16).toFixed(1)}px)`,
          }}
        >
          “and in one body to reconcile both of them to God through the cross, by which he put to death their hostility. He came and preached peace to you who were far away and peace to those who were near. For through him we both have{" "}
          <span style={{ color: ADVENT_HOPE.ORANGE, fontWeight: 600 }}>
            access to the Father by one Spirit.
          </span>
          ”
        </div>

        <div
          style={{
            marginTop: 22,
            font: `600 24px/1 ${BODY}`,
            letterSpacing: 8,
            color: ADVENT_HOPE.ORANGE,
            opacity: textP,
          }}
        >
          EPHESIANS 2:16–18 · NIV
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-13: VERTICAL RECONCILIATION -> HORIZONTAL COURAGE TO TEAR DOWN WALLS
// "Because God tore down the wall between you and Him, you can have the courage..."
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE13_CourageTearDown: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();

  const vertP = holdOnly ? 1 : easeOutExpo(clamp01((frame - 4) / 28));
  const horizP = holdOnly ? 1 : easeOutExpo(clamp01((frame - 20) / 34));
  const textP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 16) / 28));

  const crossX = safe.left + 94;
  const crossY = height * 0.46;

  return (
    <AdventHopeBG tone="orange" sparkles={14} seed={413}>
      <OpticalGlow x={crossX} y={crossY} radius={175} color="255, 224, 140" intensity={0.35 * vertP} />

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* 1. Vertical Reconciliation Beam (God -> You) */}
        <DrawPath
          d={`M ${crossX} 24 V ${height - 24}`}
          progress={vertP}
          stroke={ADVENT_HOPE.GOLD_BRIGHT}
          strokeWidth={4}
        />
        {/* 2. Horizontal Reconciliation Beam sweeping outward into the wings (You -> Others) */}
        <DrawPath
          d={`M ${crossX} ${crossY} H 28`}
          progress={horizP}
          stroke={ADVENT_HOPE.GOLD_BRIGHT}
          strokeWidth={3.5}
        />
        <DrawPath
          d={`M ${crossX} ${crossY} H ${crossX + 95}`}
          progress={horizP}
          stroke={ADVENT_HOPE.GOLD_BRIGHT}
          strokeWidth={3.5}
        />
        <HopeSparkle x={crossX} y={crossY} r={32 * vertP} o={0.95} />
        <HopeBurst x={crossX} y={crossY} at={18} n={14} spread={190} />
      </svg>

      <SafeBox
        showGuides={showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div style={{ width: "77%", textAlign: "left", paddingLeft: 12 }}>
          <HopeScript size={68} delay={6}>
            Vertical peace creates horizontal courage
          </HopeScript>
          <div
            style={{
              font: `400 45px/1.22 ${DISPLAY}`,
              color: ADVENT_HOPE.CREAM,
              marginTop: 8,
              opacity: textP,
              transform: `translateY(${((1 - textP) * 18).toFixed(1)}px)`,
            }}
          >
            Because God tore down the wall between you and Him, you can have the courage to make peace with your conflict and tear down the wall that is dividing you from others.
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-14: UNWALLED SANCTUARY — "A church where the walls are down..."
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE14_ChurchWallsDown: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const openP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 6) / 36));
  const cx = width * 0.5;
  const cy = height * 0.5;

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={14} seed={414}>
      {/* Open-Doorway Architectural Floorplan Ring with 12 Unobstructed Hospitality Gateways & Radiating Gold Rays */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <g transform={`translate(${cx} ${cy}) rotate(${(t * 24).toFixed(2)})`} opacity={openP}>
          {Array.from({ length: 12 }, (_, i) => {
            const a0 = (i / 12) * TAU + 0.08;
            const a1 = ((i + 0.45) / 12) * TAU;
            const r = 315;
            return (
              <path
                key={i}
                d={`M ${(Math.cos(a0) * r).toFixed(1)} ${(Math.sin(a0) * r * 0.78).toFixed(1)} A ${r} ${r * 0.78} 0 0 1 ${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r * 0.78).toFixed(1)}`}
                fill="none"
                stroke={ADVENT_HOPE.ORANGE}
                strokeWidth={2.4}
                opacity={0.28}
              />
            );
          })}
          {Array.from({ length: 12 }, (_, i) => {
            const a = ((i + 0.72) / 12) * TAU;
            return (
              <line
                key={`ray-${i}`}
                x1={Math.cos(a) * 265}
                y1={Math.sin(a) * 205}
                x2={Math.cos(a) * 440}
                y2={Math.sin(a) * 320}
                stroke="#d89c46"
                strokeWidth={1.6}
                opacity={0.32}
              />
            );
          })}
        </g>
      </svg>

      <SafeBox showGuides={showGuides}>
        <HopeScript size={74} onCream delay={4} style={{ marginBottom: 8 }}>
          Open doors, open lives
        </HopeScript>
        <div
          style={{
            font: `400 58px/1.18 ${DISPLAY}`,
            color: ADVENT_HOPE.ORANGE,
            maxWidth: 920,
            opacity: openP,
            transform: `translateY(${((1 - openP) * 18).toFixed(1)}px)`,
          }}
        >
          A church where the walls are down is a church where lives are transformed.
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-15: WOODEN X-FRAME MANGER CASTING THE SHADOW OF THE CROSS
// "Peace was promised at the manger and finished at the cross."
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE15_MangerToCross: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const drawManger = holdOnly ? 1 : easeOutCubic(clamp01((frame - 4) / 30));
  const castCross = holdOnly ? 1 : easeOutExpo(clamp01((frame - 22) / 38));

  const mx = safe.left + 84;
  const my = height * 0.56;
  const starPulse = 1 + 0.05 * Math.sin(TAU * t * 2);

  return (
    <AdventHopeBG tone="orange" sparkles={16} seed={415}>
      <OpticalGlow x={mx} y={135} radius={165} color="255, 230, 150" intensity={0.38 * drawManger} />

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* 4-Point Bethlehem Star Shining Above the Wooden Manger */}
        <g transform={`translate(${mx} 135) scale(${starPulse.toFixed(3)})`} opacity={drawManger}>
          <HopeSparkle x={0} y={0} r={46} o={0.96} color={ADVENT_HOPE.GOLD_BRIGHT} />
        </g>

        {/* Long Golden Shadow / Floor Projection Stretching Rightward from Manger Legs into the CROSS! */}
        <g opacity={castCross}>
          {/* Upright Cross Beam projected diagonally across floor */}
          <polygon
            points={`${mx - 12},${my + 68} ${mx + 14},${my + 68} ${mx + 235},${my + 118} ${mx + 205},${my + 128}`}
            fill="rgba(90, 18, 2, 0.38)"
            stroke={ADVENT_HOPE.GOLD}
            strokeWidth={1.6}
          />
          {/* Crossbar of the Projected Cross Shadow */}
          <polygon
            points={`${mx + 92},${my + 124} ${mx + 178},${my + 66} ${mx + 198},${my + 72} ${mx + 112},${my + 132}`}
            fill="rgba(90, 18, 2, 0.38)"
            stroke={ADVENT_HOPE.GOLD}
            strokeWidth={1.6}
          />
        </g>

        {/* Engraved Metallic-Gold Wooden X-Legged Bethlehem Manger Crib */}
        <g opacity={drawManger}>
          {/* Crib Trough */}
          <path
            d={`M ${mx - 68} ${my - 38} L ${mx - 42} ${my + 8} L ${mx + 42} ${my + 8} L ${mx + 68} ${my - 38} Z`}
            fill="rgba(246, 226, 168, 0.18)"
            stroke={ADVENT_HOPE.GOLD_BRIGHT}
            strokeWidth={3.2}
            strokeLinejoin="round"
          />
          {/* Golden Hay Wisps */}
          <path
            d={`M ${mx - 54} ${my - 38} Q ${mx} ${my - 54} ${mx + 54} ${my - 38}`}
            fill="none"
            stroke={ADVENT_HOPE.GOLD_BRIGHT}
            strokeWidth={2.5}
          />
          {/* Crossed X-Frame Wooden Trestle Legs */}
          <line x1={mx - 36} y1={my + 8} x2={mx + 48} y2={my + 68} stroke={ADVENT_HOPE.GOLD_BRIGHT} strokeWidth={3.6} strokeLinecap="round" />
          <line x1={mx + 36} y1={my + 8} x2={mx - 48} y2={my + 68} stroke={ADVENT_HOPE.GOLD_BRIGHT} strokeWidth={3.6} strokeLinecap="round" />
        </g>
      </svg>

      <SafeBox
        showGuides={showGuides}
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <div style={{ width: "68%", textAlign: "left", paddingLeft: 20 }}>
          <HopeScript size={74} delay={8}>
            From Bethlehem to Calvary
          </HopeScript>
          <div
            style={{
              font: `400 58px/1.16 ${DISPLAY}`,
              color: ADVENT_HOPE.CREAM,
              marginTop: 8,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 16) / 26)),
            }}
          >
            Peace was promised at the manger and finished at the cross.
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-16: LUKE 2:14 — HEAVENLY STAR-VAULT MEETING TORN EARTH HORIZON
// ═════════════════════════════════════════════════════════════════════════════

const PEACE16_HORIZON_Y = 348;

/**
 * PEACE-16 horizon: a full-width sheet of earth rising into place. As a "wall" in the motion
 * library it is heavy and does not overshoot; it moves about half as fast at its peak as before.
 */
const usePeace16Rise = () => {
  const { height } = useVideoConfig();
  const travel = height + 30 - PEACE16_HORIZON_Y;
  const move = useMotion().move("wall", { delay: 4, travelPx: travel });
  return { rise: move.clamped, horizonY: height + 30 - move.p * travel, speedPx: move.speedPx };
};

/** The rising horizon sheet. It reads the frame itself so `<MotionBlur>` can sample it while it moves. */
const Peace16Horizon: React.FC = () => {
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();
  const { horizonY } = usePeace16Rise();
  const horizonEdge = buildLivingTornEdge(-20, horizonY, width + 20, horizonY, t, 416, 68, 15);
  return <TornRagSheet tone="cream" poly={[...horizonEdge, [width + 20, height + 20], [-20, height + 20]]} tornEdges={[horizonEdge]} />;
};

export const PEACE16_Luke214GloriaHorizon: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();

  const { rise, horizonY, speedPx } = usePeace16Rise();

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={18} seed={416}>
      {/* Golden Light Ribbons Pouring from Upper Heaven Vault onto Earth */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {[-260, -130, 0, 130, 260].map((dx, i) => (
          <line
            key={i}
            x1={width * 0.5 + dx * 0.35}
            y1={56}
            x2={width * 0.5 + dx}
            y2={horizonY}
            stroke={ADVENT_HOPE.GOLD_BRIGHT}
            strokeWidth={i === 2 ? 2.8 : 1.6}
            opacity={0.28 * rise}
          />
        ))}
        <HopeSparkle x={width * 0.5} y={62} r={32 * rise} o={0.95} color={ADVENT_HOPE.GOLD_BRIGHT} />
      </svg>

      {/* Lower Torn Warm-Cream Earth Horizon */}
      <MotionBlur speedPx={speedPx}>
        <Peace16Horizon />
      </MotionBlur>

      <SafeBox showGuides={showGuides} style={{ justifyContent: "space-between", padding: "36px 0 18px" }}>
        {/* Upper Heaven Clause on Burnt-Orange */}
        <div style={{ paddingTop: 42 }}>
          <div
            style={{
              font: `500 50px/1.24 ${BODY}`,
              color: ADVENT_HOPE.CREAM,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 8) / 24)),
            }}
          >
            “Glory to God in the highest,
          </div>
        </div>

        {/* Lower Earth Clause on Warm Cream */}
        <div style={{ paddingTop: 26 }}>
          <div
            style={{
              font: `500 46px/1.26 ${BODY}`,
              color: ADVENT_HOPE.TERRACOTTA,
              maxWidth: 940,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 22) / 26)),
            }}
          >
            and on earth peace among those with whom he is pleased!”
          </div>
          <div
            style={{
              marginTop: 16,
              font: `600 25px/1 ${BODY}`,
              letterSpacing: 8,
              color: ADVENT_HOPE.ORANGE,
              opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 34) / 20)),
            }}
          >
            LUKE 2:14
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-17: BIRTH (PROMISE) · DEATH (PATH) · RESURRECTION (PROOF) TRIPTYCH
// "Jesus' birth was the promise of peace and his death was the path to peace
//  and his resurrection is proof of peace."
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE17_PromisePathProof: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { height, fps } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const unfold = holdOnly
    ? 1
    : spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 90 } });

  const midL = interpolate(unfold, [0, 1], [safe.left + safe.width * 0.5, safe.left + safe.width * 0.333]);
  const midR = interpolate(unfold, [0, 1], [safe.left + safe.width * 0.5, safe.left + safe.width * 0.667]);
  const edgeL = buildLivingTornEdge(midL, -12, midL, height + 12, t, 417, 44, 13);
  const edgeR = buildLivingTornEdge(midR, height + 12, midR, -12, t, 418, 44, 13);

  const beats = [
    { lead: "Jesus’ birth was the", word: "PROMISE", tail: "of peace", onCream: false },
    { lead: "His death was the", word: "PATH", tail: "to peace", onCream: true },
    { lead: "His resurrection is", word: "PROOF", tail: "of peace", onCream: false },
  ];

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={14} seed={417}>
      <TornRagSheet tone="cream" poly={[...edgeL, ...edgeR]} tornEdges={[edgeL, edgeR]} />

      <SafeBox showGuides={showGuides} style={{ justifyContent: "center" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", width: "100%", alignItems: "center" }}>
          {beats.map((b, idx) => {
            const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - (8 + idx * 14)) / 24));
            const iconColor = b.onCream ? ADVENT_HOPE.ORANGE : ADVENT_HOPE.GOLD_BRIGHT;
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  padding: "0 16px",
                  opacity: p,
                  transform: `translateY(${((1 - p) * 24).toFixed(1)}px)`,
                }}
              >
                {/* Bespoke Sacred Emblem per Beat: 0=Bethlehem Star, 1=Cross, 2=Rolled-Away Empty Tomb */}
                <svg width={68} height={68} viewBox="0 0 68 68" style={{ marginBottom: 14 }}>
                  {idx === 0 && <HopeSparkle x={34} y={34} r={28} o={0.96} color={iconColor} />}
                  {idx === 1 && (
                    <g>
                      <line x1={34} y1={8} x2={34} y2={60} stroke={iconColor} strokeWidth={3.5} strokeLinecap="round" />
                      <line x1={16} y1={24} x2={52} y2={24} stroke={iconColor} strokeWidth={3.5} strokeLinecap="round" />
                    </g>
                  )}
                  {idx === 2 && (
                    <g>
                      <path d="M 10 56 A 20 24 0 0 1 44 56" fill="none" stroke={iconColor} strokeWidth={3} />
                      <circle cx={50} cy={42} r={13} fill="none" stroke={iconColor} strokeWidth={3} />
                    </g>
                  )}
                </svg>

                <div
                  style={{
                    font: `500 26px/1.2 ${BODY}`,
                    color: b.onCream ? ADVENT_HOPE.TERRACOTTA : ADVENT_HOPE.CREAM_SOFT,
                    marginBottom: 12,
                  }}
                >
                  {b.lead}
                </div>

                <StaggerGloock
                  word={b.word}
                  size={66}
                  color={b.onCream ? ADVENT_HOPE.ORANGE : ADVENT_HOPE.CREAM}
                  seed={idx * 5 + 3}
                  delay={10 + idx * 14}
                />

                <HopeScript size={58} onCream={b.onCream} delay={22 + idx * 14} style={{ marginTop: 10 }}>
                  {b.tail}
                </HopeScript>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-18: REVELATION 21:2–3 — NEW JERUSALEM DESCENDING (OPEN GATES, NO WALLS)
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE18_Rev2123NewJerusalem: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const descend = holdOnly ? 1 : easeOutCubic(clamp01(frame / 44));
  const floatY = (1 - descend) * -55 + Math.sin(TAU * t) * 4;

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={14} seed={418}>
      {/* Delicate Engraved Gold New-Jerusalem Open-Gate Skyline Gently Descending in Upper Crown & Wings */}
      <svg
        width={width}
        height={height}
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          transform: `translateY(${floatY.toFixed(1)}px)`,
          opacity: descend * 0.45,
        }}
      >
        <path
          d="M 110 210 V 115 H 165 V 82 H 230 V 145 H 295 V 96 H 360 V 210 M 1540 210 V 104 H 1605 V 148 H 1670 V 78 H 1735 V 124 H 1795 V 210"
          fill="none"
          stroke="#d69442"
          strokeWidth={2}
        />
        {/* Open Archways inside Left & Right City Wings */}
        <path d="M 182 210 V 158 A 16 16 0 0 1 214 158 V 210" fill="none" stroke={ADVENT_HOPE.ORANGE} strokeWidth={1.8} />
        <path d="M 1686 210 V 158 A 16 16 0 0 1 1718 158 V 210" fill="none" stroke={ADVENT_HOPE.ORANGE} strokeWidth={1.8} />
      </svg>

      <SafeBox showGuides={showGuides}>
        <div
          style={{
            font: `500 39px/1.31 ${BODY}`,
            color: ADVENT_HOPE.TERRACOTTA,
            maxWidth: 980,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 10) / 26)),
          }}
        >
          “And I saw the holy city, new Jerusalem, coming down out of heaven from God, prepared as a bride adorned for her husband. And I heard a loud voice from the throne saying, ‘Behold, the dwelling place of God is with man. He will dwell with them, and they will be his people, and God himself will be with them as their God.’”
        </div>

        <div
          style={{
            marginTop: 22,
            font: `600 25px/1 ${BODY}`,
            letterSpacing: 8,
            color: ADVENT_HOPE.ORANGE,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 32) / 22)),
          }}
        >
          REVELATION 21:2–3
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-19: REVELATION 21:4–5 — "BEHOLD, I AM MAKING ALL THINGS NEW"
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE19_Rev2145AllThingsNew: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();
  const p = holdOnly ? 1 : easeOutCubic(clamp01((frame - 8) / 30));

  return (
    <AdventHopeBG tone="orange" sparkles={18} seed={419}>
      <ShaderStage
        fragmentShader={WARM_GOLD_RENEWAL_SHADER}
        uniforms={{ uProgress: p }}
        mixBlendMode="screen"
      />

      <SafeBox showGuides={showGuides}>
        <div
          style={{
            font: `500 37px/1.3 ${BODY}`,
            color: ADVENT_HOPE.CREAM,
            maxWidth: 1000,
            opacity: p,
            transform: `translateY(${((1 - p) * 16).toFixed(1)}px)`,
          }}
        >
          “‘He will wipe away every tear from their eyes, and death shall be no more, neither shall there be mourning, nor crying, nor pain anymore, for the former things have passed away.’ And he who was seated on the throne said,{" "}
          <span style={{ color: ADVENT_HOPE.GOLD_BRIGHT, fontWeight: 600 }}>
            ‘Behold, I am making all things new.’
          </span>{" "}
          Also he said, ‘Write this down, for these words are trustworthy and true.’”
        </div>

        <div
          style={{
            marginTop: 22,
            font: `600 25px/1 ${BODY}`,
            letterSpacing: 8,
            color: ADVENT_HOPE.CREAM_SOFT,
            opacity: p,
          }}
        >
          REVELATION 21:4–5
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-20: GRAND FINALE — "NO MORE DIVIDING WALLS."
// "Isaiah told us the Prince of Peace was coming. Revelation shows us what
//  His kingdom will look like. No more dividing walls."
// ═════════════════════════════════════════════════════════════════════════════

const PEACE20_REMNANT = 92;

/**
 * PEACE-20 walls: two whole-frame curtains tearing apart. As "walls" in the motion library they
 * are heavy, never overshoot, and are speed-limited for the distance each one travels — this was
 * the one clip the motion check flagged for a hard jump.
 */
const usePeace20Walls = () => {
  const { width } = useVideoConfig();
  const travel = width * 0.5 - PEACE20_REMNANT;
  const move = useMotion().move("wall", { delay: 4, travelPx: travel });
  return { part: move.clamped, open: move.p * travel, speedPx: move.speedPx };
};

/** The two curtains. They read the frame themselves so `<MotionBlur>` can sample them while they move. */
const Peace20Walls: React.FC = () => {
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();
  const { open } = usePeace20Walls();
  const leftWallX = width * 0.5 - open;
  const rightWallX = width * 0.5 + open;
  const leftRemnant = buildLivingTornEdge(leftWallX, -14, leftWallX - 24, height + 14, t, 490, 44, 16);
  const rightRemnant = buildLivingTornEdge(rightWallX, height + 14, rightWallX + 24, -14, t, 491, 44, 16);
  return (
    <>
      <TornRagSheet tone="cream" poly={[[-20, -20], ...leftRemnant, [-20, height + 20]]} tornEdges={[leftRemnant]} />
      <TornRagSheet tone="cream" poly={[...rightRemnant, [width + 20, -20], [width + 20, height + 20]]} tornEdges={[rightRemnant]} />
    </>
  );
};

export const PEACE20_NoMoreDividingWalls: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();

  // Left and Right Warm-Cream wall curtains tear completely off into the outer edges, leaving wide-open sunlit Burnt-Orange & Gold!
  const { part, speedPx } = usePeace20Walls();

  const leadP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 14) / 24));

  return (
    <AdventHopeBG tone="orange" sparkles={20} seed={420}>
      <ShaderStage
        fragmentShader={WARM_GOLD_RENEWAL_SHADER}
        uniforms={{ uProgress: part }}
        mixBlendMode="screen"
      />

      <MotionBlur speedPx={speedPx}>
        <Peace20Walls />
      </MotionBlur>

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <HopeBurst x={340} y={height * 0.5} at={14} n={18} spread={260} />
        <HopeBurst x={width - 340} y={height * 0.5} at={16} n={18} spread={260} />
      </svg>

      <SafeBox showGuides={showGuides} style={{ gap: 10 }}>
        <div
          style={{
            font: `500 39px/1.28 ${BODY}`,
            color: ADVENT_HOPE.CREAM_SOFT,
            maxWidth: 940,
            opacity: leadP,
            transform: `translateY(${((1 - leadP) * 16).toFixed(1)}px)`,
          }}
        >
          Isaiah told us the Prince of Peace was coming.
          <br />
          Revelation shows us what His kingdom will look like.
        </div>

        <div style={{ marginTop: 18 }}>
          <StaggerGloock word="NO MORE" size={118} color={ADVENT_HOPE.CREAM} seed={20} delay={24} dropPhysics />
        </div>

        <HopeScript size={88} delay={40} style={{ marginTop: -4 }}>
          dividing walls.
        </HopeScript>
      </SafeBox>
    </AdventHopeBG>
  );
};
