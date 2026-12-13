import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  OffthreadVideo,
  interpolate,
  interpolateColors,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";
import { createTikTokStyleCaptions, type Caption } from "@remotion/captions";
import { Audio } from "@remotion/media";
import { useAudioData, visualizeAudioWaveform } from "@remotion/media-utils";
import { evolvePath } from "@remotion/paths";
import {
  TransitionSeries,
  linearTiming,
  type TransitionPresentation,
  type TransitionPresentationComponentProps,
} from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { GoldFoilText } from "../../core/Materials";
import { QrCodeSvg } from "../../core/QrCodeSvg";
import { SafeBox } from "../../core/SafeBox";
import { GLSL_LUMA_CAP_FN, ShaderStage } from "../../core/WebGLStage";
import {
  FPS,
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
import { BaselineGlide, KerningSettle, RoughAnnotation } from "../../library/primitives/WordMotion";
import { FOUNDRY_FONTS } from "../../library/tokens/foundryFonts";
import { type AnthologyCompProps, type AnthologyDesignSpec } from "../types";

// ═══════════════════════════════════════════════════════════════════════════════
// #46 · BRD-46-Liturgical-Countdown-5Min-QR
// Habakkuk 2:20 ("The Lord is in his holy temple; let all the earth keep silence before him.")
// 1900×700 Wall · 9,000f (5:00 @ 30fps, configurable via `minutes?: number` prop).
// Time-of-Day Sanctuary Color Arc smoothly interpolates from Warm Travertine Morning
// (#2B251F + #D49B54 amber at 05:00) to Hushed Sanctuary Dusk (#0B0A0C + #9E7A48
// muted bronze by 00:30) and #050507 downbeat stillness at 00:00.
// Outer wings (x < 420, x > 1480): Swiss horological 60-tick sanctuary dial &
// pendulum escapement stepping crisply every 30 frames (1.0s) with damped spring.
// SafeBox: Left tabular ZODIAK 128px MM:SS + 45s rotating preparatory scriptures;
// Right travertine Digital Bulletin QR card that auto-tucks during final 30s.
// ═══════════════════════════════════════════════════════════════════════════════

interface PreparatoryScripture {
  verse: string;
  reference: string;
}

const PREPARATORY_SCRIPTURES: readonly PreparatoryScripture[] = [
  {
    verse: "“The Lord is in his holy temple; let all the earth keep silence before him.”",
    reference: "HABAKKUK 2:20 · ESV",
  },
  {
    verse:
      "“Be still, and know that I am God. I will be exalted among the nations, I will be exalted in the earth!”",
    reference: "PSALM 46:10 · ESV",
  },
  {
    verse: "“Oh come, let us worship and bow down; let us kneel before the Lord, our Maker!”",
    reference: "PSALM 95:6 · ESV",
  },
  {
    verse:
      "“In returning and rest you shall be saved; in quietness and in trust shall be your strength.”",
    reference: "ISAIAH 30:15 · ESV",
  },
];

export const calculateBrd46Metadata: CalculateMetadataFunction<AnthologyCompProps> = ({
  props,
}) => {
  const rawMinutes =
    typeof props.minutes === "number" && Number.isFinite(props.minutes) && props.minutes > 0
      ? props.minutes
      : 5;
  return {
    durationInFrames: Math.max(FPS, Math.round(rawMinutes * 60 * FPS)),
  };
};

function describeArcSvg(
  cx: number,
  cy: number,
  r: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const span = Math.max(0.01, Math.min(359.9, endAngleDeg - startAngleDeg));
  const sRad = ((startAngleDeg - 90) * Math.PI) / 180;
  const eRad = ((startAngleDeg + span - 90) * Math.PI) / 180;
  const x1 = cx + Math.cos(sRad) * r;
  const y1 = cy + Math.sin(sRad) * r;
  const x2 = cx + Math.cos(eRad) * r;
  const y2 = cy + Math.sin(eRad) * r;
  const largeArc = span > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export const Brd46LiturgicalCountdown5MinQr: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, fps, durationInFrames } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const bgGlowId = `brd46-glow-${uid}`;
  const dialGlowId = `brd46-dial-${uid}`;
  const bobGradId = `brd46-bob-${uid}`;

  // Time-of-Day Sanctuary Color Arc: 05:00 Travertine Morning -> 00:30 Hushed Dusk -> 00:00 Stillness
  const progress = clamp01(frame / Math.max(1, durationInFrames - 1));
  const duskStop = Math.max(0.55, Math.min(0.96, (durationInFrames - 30 * fps) / Math.max(1, durationInFrames)));
  const midStop = duskStop * 0.52;

  const groundCol = interpolateColors(
    progress,
    [0, midStop, duskStop, 1],
    ["#2B251F", "#1B1715", "#0B0A0C", "#050507"]
  );
  const centerWashCol = interpolateColors(
    progress,
    [0, midStop, duskStop, 1],
    ["#382F27", "#231E1A", "#100E12", "#050507"]
  );
  const accentCol = interpolateColors(
    progress,
    [0, duskStop, 1],
    ["#D49B54", "#9E7A48", "#3D3122"]
  );
  const subtleRuleCol = interpolateColors(
    progress,
    [0, duskStop, 1],
    ["#6B5A49", "#352E2B", "#161417"]
  );
  const secondaryInkCol = interpolateColors(
    progress,
    [0, duskStop, 1],
    ["#DDD3C3", "#B9AFA1", "#6D675F"]
  );

  // Live tabular countdown calculation (`04:59` at f36, `04:54` at f180, `00:00` at final frame)
  const remainingFrames = Math.max(0, durationInFrames - frame);
  const remainingSec =
    frame >= durationInFrames - 1 ? 0 : Math.max(0, Math.ceil((durationInFrames - frame) / fps));
  const mm = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const ss = String(remainingSec % 60).padStart(2, "0");

  // Final downbeat stillness fade across last 18 frames (`0.6s`) into `#050507`
  const downbeatOpacity = interpolate(remainingFrames, [1, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const entrance = easeOutCubic(frame / 24);
  const masterContentOpacity = entrance * downbeatOpacity;

  // Damped Swiss horological escapement stepping crisply every 30 frames (1.0s)
  const secStepIndex = Math.floor(frame / fps);
  const subStepFrame = frame - secStepIndex * fps;
  const escapementSpring = spring({
    frame: subStepFrame,
    fps,
    config: { damping: 14, stiffness: 265, mass: 0.52 },
  });
  const steppedSeconds = secStepIndex === 0 ? 0 : secStepIndex - 1 + escapementSpring;
  const dialTickPos = steppedSeconds % 60;
  const secondHandDeg = dialTickPos * 6;
  const totalMinutes = Math.max(1, durationInFrames / (60 * fps));
  const minuteArcDeg = clamp01(1 - progress) * 359.6;

  // Sanctuary pendulum harmonic in right wing (2.0s period, strictly inside x > 1480)
  const pendulumDeg = Math.sin((frame / (fps * 2)) * TAU) * 6.8;
  const balanceWheelDeg = Math.sin((frame / fps) * Math.PI) * 22;

  // 45-second rotating preparatory scripture slot (1350 frames per passage)
  const slotFrames = 45 * fps;
  const slotIdx = Math.floor(frame / slotFrames) % PREPARATORY_SCRIPTURES.length;
  const frameInSlot = frame % slotFrames;
  const slotFadeIn = frame < 24 ? 1 : easeOutCubic(frameInSlot / 22);
  const slotFadeOut = easeOutCubic((slotFrames - frameInSlot) / 22);
  const scriptureOpacity = Math.min(slotFadeIn, slotFadeOut);
  const activeScripture = PREPARATORY_SCRIPTURES[slotIdx];

  // Auto-tucking Digital Bulletin QR card during final 30 seconds (`remainingSec <= 30`)
  const qrEntrance = easeOutExpo((frame - 6) / 28);
  const tuckRaw = clamp01((30 * fps - remainingFrames) / 42);
  const tuckEased = easeInOutCubic(tuckRaw);
  const qrOpacity = qrEntrance * (1 - tuckEased);
  const qrTranslateY = (1 - qrEntrance) * 16 + tuckEased * 18;

  const leftDialCx = 216;
  const leftDialCy = 350;
  const rightPivotX = 1686;
  const rightPivotY = 96;
  const pendulumLen = 404;

  return (
    <AbsoluteFill style={{ backgroundColor: groundCol, overflow: "hidden" }}>
      {/* Sanctuary Travertine-to-Dusk Atmospheric Field + Wing Horology */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <radialGradient id={bgGlowId} cx="46%" cy="48%" r="64%">
            <stop offset="0%" stopColor={centerWashCol} stopOpacity={0.92} />
            <stop offset="62%" stopColor={groundCol} stopOpacity={0.96} />
            <stop offset="100%" stopColor="#050507" stopOpacity={0.98} />
          </radialGradient>
          <radialGradient id={dialGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accentCol} stopOpacity={0.16} />
            <stop offset="72%" stopColor={accentCol} stopOpacity={0.04} />
            <stop offset="100%" stopColor={accentCol} stopOpacity={0} />
          </radialGradient>
          <radialGradient id={bobGradId} cx="38%" cy="34%" r="65%">
            <stop offset="0%" stopColor="#F0CFA0" stopOpacity={0.95} />
            <stop offset="55%" stopColor={accentCol} stopOpacity={0.9} />
            <stop offset="100%" stopColor="#3B2B1A" stopOpacity={0.95} />
          </radialGradient>
        </defs>

        <rect width={WALL_W} height={WALL_H} fill={`url(#${bgGlowId})`} />

        {/* Subtle travertine architectural datum lines in top/bottom bands */}
        <line
          x1={56}
          y1={54}
          x2={WALL_W - 56}
          y2={54}
          stroke={subtleRuleCol}
          strokeWidth={1}
          opacity={0.48 * downbeatOpacity}
        />
        <line
          x1={56}
          y1={WALL_H - 54}
          x2={WALL_W - 56}
          y2={WALL_H - 54}
          stroke={subtleRuleCol}
          strokeWidth={1}
          opacity={0.48 * downbeatOpacity}
        />

        {/* LEFT WING (x ∈ [36, 396] < 420): 60-Tick Swiss Sanctuary Horological Dial */}
        <g opacity={0.94 * masterContentOpacity}>
          <circle cx={leftDialCx} cy={leftDialCy} r={176} fill={`url(#${dialGlowId})`} />
          <circle
            cx={leftDialCx}
            cy={leftDialCy}
            r={168}
            fill="none"
            stroke={subtleRuleCol}
            strokeWidth={1.2}
          />
          <circle
            cx={leftDialCx}
            cy={leftDialCy}
            r={156}
            fill="none"
            stroke={accentCol}
            strokeWidth={0.9}
            opacity={0.34}
          />
          <circle
            cx={leftDialCx}
            cy={leftDialCy}
            r={118}
            fill="none"
            stroke={subtleRuleCol}
            strokeWidth={1}
            strokeDasharray="3 5"
            opacity={0.62}
          />

          {/* Remaining sanctuary countdown sector arc */}
          {minuteArcDeg > 0.5 && (
            <path
              d={describeArcSvg(leftDialCx, leftDialCy, 156, 0, minuteArcDeg)}
              fill="none"
              stroke={accentCol}
              strokeWidth={2.4}
              strokeLinecap="round"
              opacity={0.78}
            />
          )}

          {/* 60 perimeter horological ticks */}
          {Array.from({ length: 60 }, (_, i) => {
            const isCardinal = i % 15 === 0;
            const isFive = i % 5 === 0;
            const angRad = ((i * 6 - 90) * Math.PI) / 180;
            const rOuter = 150;
            const rInner = isCardinal ? 131 : isFive ? 136 : 142;
            const x1 = leftDialCx + Math.cos(angRad) * rInner;
            const y1 = leftDialCy + Math.sin(angRad) * rInner;
            const x2 = leftDialCx + Math.cos(angRad) * rOuter;
            const y2 = leftDialCy + Math.sin(angRad) * rOuter;
            const activeTick = i === secStepIndex % 60;
            const passedInMinute = i <= secStepIndex % 60;

            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={activeTick || passedInMinute ? accentCol : subtleRuleCol}
                strokeWidth={isCardinal ? 2.4 : isFive ? 1.6 : 1.0}
                opacity={activeTick ? 1 : passedInMinute ? 0.78 : 0.42}
                strokeLinecap="round"
              />
            );
          })}

          {/* Cardinal horological chapter indices */}
          {[
            { label: "60", deg: 0 },
            { label: "15", deg: 90 },
            { label: "30", deg: 180 },
            { label: "45", deg: 270 },
          ].map((c) => {
            const rad = ((c.deg - 90) * Math.PI) / 180;
            const tx = leftDialCx + Math.cos(rad) * 102;
            const ty = leftDialCy + Math.sin(rad) * 102 + 4;
            return (
              <text
                key={c.label}
                x={tx}
                y={ty}
                textAnchor="middle"
                fill={secondaryInkCol}
                fontFamily={FOUNDRY_FONTS.GEIST_MONO}
                fontSize={11}
                fontWeight={600}
                letterSpacing="0.12em"
                opacity={0.74}
              >
                {c.label}
              </text>
            );
          })}

          {/* Inner oscillating horological balance wheel */}
          <g transform={`translate(${leftDialCx} ${leftDialCy}) rotate(${balanceWheelDeg.toFixed(2)})`}>
            <circle r={44} fill="none" stroke={accentCol} strokeWidth={1} opacity={0.34} />
            <line x1={-44} y1={0} x2={44} y2={0} stroke={accentCol} strokeWidth={1} opacity={0.34} />
            <line x1={0} y1={-44} x2={0} y2={44} stroke={accentCol} strokeWidth={1} opacity={0.34} />
          </g>

          {/* Minute hand (tracks remaining proportion of countdown) */}
          <g
            transform={`translate(${leftDialCx} ${leftDialCy}) rotate(${(
              (1 - progress) *
              360
            ).toFixed(2)})`}
          >
            <line
              x1={0}
              y1={16}
              x2={0}
              y2={-88}
              stroke={secondaryInkCol}
              strokeWidth={2.6}
              strokeLinecap="round"
              opacity={0.78}
            />
          </g>

          {/* Stepped Swiss Escapement Second Hand (steps every 30f with damped spring!) */}
          <g transform={`translate(${leftDialCx} ${leftDialCy}) rotate(${secondHandDeg.toFixed(2)})`}>
            <line
              x1={0}
              y1={28}
              x2={0}
              y2={-138}
              stroke={accentCol}
              strokeWidth={1.9}
              strokeLinecap="round"
            />
            <circle cx={0} cy={-114} r={3.4} fill={groundCol} stroke={accentCol} strokeWidth={1.6} />
            <circle cx={0} cy={22} r={4.2} fill={accentCol} opacity={0.85} />
          </g>

          {/* Center jewel cap */}
          <circle cx={leftDialCx} cy={leftDialCy} r={6.5} fill={accentCol} />
          <circle cx={leftDialCx} cy={leftDialCy} r={2.6} fill={groundCol} />

          <text
            x={leftDialCx}
            y={leftDialCy + 198}
            textAnchor="middle"
            fill={secondaryInkCol}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={11}
            letterSpacing="0.22em"
            opacity={0.62}
          >
            ESCAPEMENT · {totalMinutes.toFixed(0)}M
          </text>
        </g>

        {/* RIGHT WING (x ∈ [1496, 1852] > 1480): Sanctuary Pendulum Arc & 60-Step Vernier */}
        <g opacity={0.94 * masterContentOpacity}>
          {/* Upper architectural suspension bridge */}
          <line
            x1={rightPivotX - 88}
            y1={rightPivotY}
            x2={rightPivotX + 88}
            y2={rightPivotY}
            stroke={subtleRuleCol}
            strokeWidth={1.2}
          />
          <circle
            cx={rightPivotX}
            cy={rightPivotY}
            r={16}
            fill="none"
            stroke={accentCol}
            strokeWidth={1.1}
            opacity={0.55}
          />

          {/* Escapement fork ticks around top pivot */}
          {Array.from({ length: 15 }, (_, i) => {
            const deg = -28 + i * 4;
            const rad = ((deg + 90) * Math.PI) / 180;
            const r1 = 56;
            const r2 = i % 2 === 0 ? 66 : 62;
            const activeEsc = i === secStepIndex % 15;
            return (
              <line
                key={i}
                x1={rightPivotX + Math.cos(rad) * r1}
                y1={rightPivotY + Math.sin(rad) * r1}
                x2={rightPivotX + Math.cos(rad) * r2}
                y2={rightPivotY + Math.sin(rad) * r2}
                stroke={activeEsc ? accentCol : subtleRuleCol}
                strokeWidth={activeEsc ? 2 : 1.1}
                opacity={activeEsc ? 1 : 0.48}
              />
            );
          })}

          {/* Graduated lower pendulum degree scale (y ≈ 534, x ∈ [1546, 1826]) */}
          <path
            d={describeArcSvg(rightPivotX, rightPivotY, pendulumLen + 34, 166, 194)}
            fill="none"
            stroke={subtleRuleCol}
            strokeWidth={1.2}
          />
          {Array.from({ length: 21 }, (_, i) => {
            const deg = 170 + i * 1.0;
            const rad = ((deg - 90) * Math.PI) / 180;
            const isMajor = i % 5 === 0;
            const r1 = pendulumLen + 26;
            const r2 = pendulumLen + (isMajor ? 41 : 34);
            return (
              <line
                key={i}
                x1={rightPivotX + Math.cos(rad) * r1}
                y1={rightPivotY + Math.sin(rad) * r1}
                x2={rightPivotX + Math.cos(rad) * r2}
                y2={rightPivotY + Math.sin(rad) * r2}
                stroke={isMajor ? accentCol : subtleRuleCol}
                strokeWidth={isMajor ? 1.6 : 1}
                opacity={isMajor ? 0.78 : 0.46}
              />
            );
          })}

          {/* Swinging sanctuary brass pendulum */}
          <g transform={`translate(${rightPivotX} ${rightPivotY}) rotate(${pendulumDeg.toFixed(3)})`}>
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={pendulumLen + 18}
              stroke={accentCol}
              strokeWidth={2}
              opacity={0.86}
            />
            <circle
              cx={0}
              cy={pendulumLen - 22}
              r={34}
              fill={`url(#${bobGradId})`}
              stroke={accentCol}
              strokeWidth={1.5}
            />
            <circle
              cx={0}
              cy={pendulumLen - 22}
              r={22}
              fill="none"
              stroke="#221B15"
              strokeWidth={1}
              opacity={0.55}
            />
          </g>
          <circle cx={rightPivotX} cy={rightPivotY} r={5} fill={accentCol} />

          {/* Far-right vertical liturgy dimming gauge (x = 1824) */}
          <line
            x1={1824}
            y1={144}
            x2={1824}
            y2={534}
            stroke={subtleRuleCol}
            strokeWidth={1.2}
          />
          {Array.from({ length: 11 }, (_, i) => {
            const gy = 144 + i * 39;
            return (
              <line
                key={i}
                x1={1814}
                y1={gy}
                x2={1824}
                y2={gy}
                stroke={i % 5 === 0 ? accentCol : subtleRuleCol}
                strokeWidth={i % 5 === 0 ? 1.6 : 1}
                opacity={0.68}
              />
            );
          })}
          {/* Live Time-of-Day Vernier marker */}
          <g transform={`translate(1824 ${(144 + progress * 390).toFixed(1)})`}>
            <polygon points="-14,0 -4,-5 -4,5" fill={accentCol} />
            <circle cx={0} cy={0} r={3.5} fill={accentCol} />
          </g>

          <text
            x={rightPivotX}
            y={578}
            textAnchor="middle"
            fill={secondaryInkCol}
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={11}
            letterSpacing="0.22em"
            opacity={0.62}
          >
            {remainingSec <= 30 ? "SANCTUARY HUSH" : "GATHERING CALL"}
          </text>
        </g>
      </svg>

      {/* CENTER SAFEBOX: Tabular Zodiak Countdown + Rotating Scripture + Auto-Tucking QR */}
      <SafeBox
        showGuides={showGuides}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "36px 52px",
          textAlign: "left",
          opacity: masterContentOpacity,
        }}
      >
        {/* Left Liturgical Timer & Preparatory Scripture Block */}
        <div
          style={{
            maxWidth: 660,
            flex: "1 1 auto",
            paddingRight: 28,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginBottom: 14,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: accentCol,
                boxShadow: `0 0 12px ${accentCol}`,
                opacity: 0.55 + 0.45 * escapementSpring,
              }}
            />
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.22em",
                color: accentCol,
                textTransform: "uppercase",
              }}
            >
              WORSHIP BEGINS IN · HABAKKUK 2:20
            </span>
          </div>

          {/* Monumental 128px Tabular ZODIAK Live MM:SS Readout */}
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.ZODIAK,
              fontSize: 128,
              fontWeight: 600,
              fontVariationSettings: '"wght" 600',
              fontVariantNumeric: "tabular-nums",
              lineHeight: 0.95,
              letterSpacing: "-0.02em",
              color: "#F5EFE4",
              whiteSpace: "nowrap",
              textShadow: "0 14px 36px rgba(5, 5, 7, 0.55)",
            }}
          >
            {mm}
            <span
              style={{
                color: accentCol,
                margin: "0 4px",
                opacity: 0.68 + 0.32 * escapementSpring,
              }}
            >
              :
            </span>
            {ss}
          </div>

          {/* Subtle Sanctuary Dimming Progress Bar */}
          <div
            style={{
              width: 420,
              height: 2,
              backgroundColor: "rgba(245, 239, 228, 0.12)",
              marginTop: 18,
              marginBottom: 22,
              borderRadius: 2,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${((1 - progress) * 100).toFixed(2)}%`,
                height: "100%",
                backgroundColor: accentCol,
              }}
            />
          </div>

          {/* 45-Second Rotating Preparatory Sanctuary Scripture */}
          <div
            style={{
              opacity: scriptureOpacity,
              transition: "none",
              maxWidth: 636,
            }}
          >
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
                fontSize: 28,
                fontWeight: 400,
                lineHeight: 1.34,
                color: "#EDE5D7",
              }}
            >
              {activeScripture.verse}
            </div>
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 13,
                fontWeight: 500,
                letterSpacing: "0.2em",
                color: secondaryInkCol,
                marginTop: 10,
              }}
            >
              {activeScripture.reference}
            </div>
          </div>
        </div>

        {/* Right Auto-Tucking Travertine Digital Bulletin QR Card */}
        <div
          style={{
            flexShrink: 0,
            width: 214,
            padding: "18px 24px 16px",
            borderRadius: 18,
            backgroundColor: "rgba(248, 246, 240, 0.06)",
            border: "1px solid rgba(212, 155, 84, 0.32)",
            boxShadow: "0 20px 48px rgba(5, 5, 7, 0.44)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            opacity: qrOpacity,
            transform: `translateY(${qrTranslateY.toFixed(2)}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: "0.2em",
              color: accentCol,
              marginBottom: 12,
              whiteSpace: "nowrap",
            }}
          >
            DIGITAL BULLETIN
          </div>
          <div
            style={{
              width: 164,
              height: 164,
              padding: 6,
              borderRadius: 14,
              backgroundColor: "#F8F6F0",
              boxSizing: "content-box",
              boxShadow: "0 8px 22px rgba(5, 5, 7, 0.32)",
            }}
          >
            <QrCodeSvg
              value="https://yourchurch.org/sunday"
              size={164}
              fgColor="#161412"
              bgColor="#F8F6F0"
            />
          </div>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 12,
              fontWeight: 500,
              letterSpacing: "0.16em",
              color: "#EAE2D4",
              marginTop: 12,
              whiteSpace: "nowrap",
            }}
          >
            YOURCHURCH.ORG
          </div>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #47 · BRD-47-Pentecost-Nations-Bumper-20s
// Acts 2:1–11 · 5-Scene Series Opener (1900×700, 600f = 20.0s @ 30fps)
// Exact TransitionSeries accounting: 150 + 125 + 115 + 105 + 165 - 4 * 15 = 600f!
// Features custom `windVortexPresentation()` SVG swirling radial vortex blades
// alongside `wipe()`, `slide()`, and `fade()`.
// ═══════════════════════════════════════════════════════════════════════════════

function buildSwirlingVortexBladesPath(progress: number): string {
  const p = easeInOutCubic(clamp01(progress));
  const bladeCount = 8;
  const maxRadius = 0.04 + p * 1.14;
  const baseTwist = (1 - p) * 1.25;
  const halfSpan = (TAU / bladeCount) * (0.04 + p * 0.56);
  const cmds: string[] = [];

  for (let k = 0; k < bladeCount; k++) {
    const centerAng = (k / bladeCount) * TAU + baseTwist;
    const a0 = centerAng - halfSpan;
    const a1 = centerAng + halfSpan;
    const spiralCurl = (1 - p) * 0.34;
    const midR = maxRadius * 0.54;

    const c1x = 0.5 + Math.cos(a0 + spiralCurl) * midR;
    const c1y = 0.5 + Math.sin(a0 + spiralCurl) * midR;
    const p1x = 0.5 + Math.cos(a0) * maxRadius;
    const p1y = 0.5 + Math.sin(a0) * maxRadius;
    const arcMidX = 0.5 + Math.cos(centerAng) * (maxRadius * 1.06);
    const arcMidY = 0.5 + Math.sin(centerAng) * (maxRadius * 1.06);
    const p2x = 0.5 + Math.cos(a1) * maxRadius;
    const p2y = 0.5 + Math.sin(a1) * maxRadius;
    const c2x = 0.5 + Math.cos(a1 + spiralCurl) * midR;
    const c2y = 0.5 + Math.sin(a1 + spiralCurl) * midR;

    cmds.push(
      `M 0.5 0.5 Q ${c1x.toFixed(4)} ${c1y.toFixed(4)} ${p1x.toFixed(4)} ${p1y.toFixed(4)} Q ${arcMidX.toFixed(4)} ${arcMidY.toFixed(4)} ${p2x.toFixed(4)} ${p2y.toFixed(4)} Q ${c2x.toFixed(4)} ${c2y.toFixed(4)} 0.5 0.5 Z`
    );
  }
  return cmds.join(" ");
}

const WindVortexPresentationComp: React.FC<
  TransitionPresentationComponentProps<Record<string, unknown>>
> = ({ children, presentationDirection, presentationProgress }) => {
  const uid = React.useId().replace(/:/g, "");
  const clipId = `wind-vortex-clip-${uid}`;
  const p = clamp01(presentationProgress);

  const bladePath = useMemo(() => buildSwirlingVortexBladesPath(p), [p]);

  if (presentationDirection === "exiting") {
    const exitScale = 1 + easeInOutCubic(p) * 0.032;
    return (
      <AbsoluteFill
        style={{
          transform: `scale(${exitScale.toFixed(4)})`,
          transformOrigin: "50% 50%",
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  const fullyOpen = p >= 0.995;
  const ribbonAlpha = Math.sin(p * Math.PI) * 0.72;
  const swirlRot = (1 - easeOutCubic(p)) * -48;

  return (
    <AbsoluteFill style={{ opacity: p <= 0.002 ? 0 : 1 }}>
      {!fullyOpen && (
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <path d={bladePath} />
            </clipPath>
          </defs>
        </svg>
      )}
      <AbsoluteFill
        style={{
          clipPath: fullyOpen ? undefined : `url(#${clipId})`,
        }}
      >
        {children}
      </AbsoluteFill>
      {ribbonAlpha > 0.02 && (
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 1900 700"
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            opacity: ribbonAlpha,
          }}
        >
          <g transform={`translate(950 350) rotate(${swirlRot.toFixed(2)})`}>
            {Array.from({ length: 8 }, (_, idx) => {
              const ang = (idx / 8) * 360;
              const r = 90 + p * 860;
              return (
                <path
                  key={idx}
                  d={`M 0 0 Q ${(r * 0.45).toFixed(1)} ${(-r * 0.22).toFixed(1)} ${r.toFixed(1)} 0`}
                  transform={`rotate(${ang})`}
                  fill="none"
                  stroke="#DCE6F2"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  opacity={0.62}
                />
              );
            })}
          </g>
        </svg>
      )}
    </AbsoluteFill>
  );
};

export function windVortexPresentation(): TransitionPresentation<Record<string, unknown>> {
  return {
    component: WindVortexPresentationComp,
    props: {},
  };
}

// Scene 1 (150f, frames 0..150 — captured at f36!): Upper-Room Slate #0B0E14
const PentecostScene1UpperRoom: React.FC<{ showGuides: boolean }> = ({ showGuides }) => {
  const frame = useCurrentFrame();
  const uid = React.useId().replace(/:/g, "");
  const emberGlowId = `p47-s1-ember-${uid}`;
  const breath = 0.5 + 0.5 * Math.sin((frame / 150) * TAU * 2);
  const rayProgress = easeOutCubic(frame / 28);

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 84% 92% at 50% 50%, #131924 0%, #0B0E14 62%, #07090D 100%)",
        overflow: "hidden",
      }}
    >
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <radialGradient id={emberGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F2A950" stopOpacity={0.44 + breath * 0.16} />
            <stop offset="46%" stopColor="#D95B26" stopOpacity={0.16 + breath * 0.08} />
            <stop offset="100%" stopColor="#0B0E14" stopOpacity={0} />
          </radialGradient>
        </defs>

        {/* Left & Right Wing Breathing Radial Ember Sparks (x < 420 and x > 1480) */}
        {[214, 1686].map((cx, sideIdx) => (
          <g key={cx}>
            <circle cx={cx} cy={350} r={195 + breath * 22} fill={`url(#${emberGlowId})`} />
            <circle
              cx={cx}
              cy={350}
              r={126}
              fill="none"
              stroke="#E6A14E"
              strokeWidth={1}
              opacity={0.28 + breath * 0.12}
              strokeDasharray="4 7"
            />
            {Array.from({ length: 16 }, (_, i) => {
              const ang = ((i / 16) * TAU + (sideIdx === 0 ? 1 : -1) * frame * 0.003);
              const r1 = 22;
              const r2 = (86 + (i % 3) * 34) * rayProgress;
              return (
                <line
                  key={i}
                  x1={cx + Math.cos(ang) * r1}
                  y1={350 + Math.sin(ang) * r1}
                  x2={cx + Math.cos(ang) * r2}
                  y2={350 + Math.sin(ang) * r2}
                  stroke={i % 2 === 0 ? "#F2B666" : "#D96A32"}
                  strokeWidth={i % 4 === 0 ? 1.8 : 1.1}
                  opacity={0.34 + 0.24 * Math.sin(frame * 0.08 + i)}
                  strokeLinecap="round"
                />
              );
            })}
            <circle cx={cx} cy={350} r={7 + breath * 2.5} fill="#F5CA7B" opacity={0.92} />
            {/* Deterministic drifting upper-room ember motes in wing */}
            {Array.from({ length: 12 }, (_, m) => {
              const seed = sideIdx * 100 + m * 13;
              const mx = cx - 140 + pr(seed + 1) * 280;
              const my = 120 + ((pr(seed + 2) * 460 - frame * (0.55 + pr(seed + 3) * 0.65) + 920) % 460);
              const mr = 1.6 + pr(seed + 4) * 2.8;
              return (
                <circle
                  key={m}
                  cx={mx}
                  cy={my}
                  r={mr}
                  fill="#F2B463"
                  opacity={0.32 + 0.45 * pr(seed + 5)}
                />
              );
            })}
          </g>
        ))}
      </svg>

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={4} duration={20} fromEm={0.32} toEm={0.22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 18,
              fontWeight: 600,
              color: "#E8AE5C",
              textTransform: "uppercase",
              marginBottom: 22,
            }}
          >
            ACTS 2:1–11 · JERUSALEM
          </div>
        </KerningSettle>

        <BaselineGlide delay={8} duration={22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CLASH,
              fontWeight: 650,
              fontVariationSettings: '"wght" 650',
              fontSize: 74,
              lineHeight: 1.04,
              letterSpacing: "-0.015em",
              color: "#F4EFE6",
              maxWidth: 940,
              textShadow: "0 14px 38px rgba(4, 6, 10, 0.72)",
            }}
          >
            WHEN THE DAY OF PENTECOST ARRIVED
          </div>
        </BaselineGlide>

        <BaselineGlide delay={16} duration={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontSize: 27,
              lineHeight: 1.38,
              color: "#C8C1B4",
              marginTop: 22,
            }}
          >
            “They were all together in one place.”
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};

// Scene 2 (125f, global frames 135..260 — captured at f180 / local f45!): Rushing-Wind Indigo & Silver
const PentecostScene2RushingWind: React.FC<{ showGuides: boolean }> = ({ showGuides }) => {
  const frame = useCurrentFrame();
  const drawP = easeOutCubic(Math.min(1, (frame + 6) / 30));

  const wingStreams = useMemo(() => {
    const leftPaths: string[] = [];
    const rightPaths: string[] = [];
    for (let i = 0; i < 9; i++) {
      const y0 = 96 + i * 64;
      const amp = 34 + (i % 3) * 18;
      const sway = Math.sin((frame * 0.055) + i * 0.8) * 18;
      leftPaths.push(
        `M -20 ${y0} C 120 ${(y0 - amp + sway).toFixed(1)}, 265 ${(y0 + amp - sway).toFixed(1)}, 412 ${(y0 - 12 + sway * 0.5).toFixed(1)}`
      );
      rightPaths.push(
        `M 1920 ${y0} C 1780 ${(y0 + amp - sway).toFixed(1)}, 1635 ${(y0 - amp + sway).toFixed(1)}, 1488 ${(y0 + 12 - sway * 0.5).toFixed(1)}`
      );
    }
    return { leftPaths, rightPaths };
  }, [frame]);

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 88% 95% at 50% 48%, #1C2D42 0%, #132030 60%, #0C1520 100%)",
        overflow: "hidden",
      }}
    >
      {/* Sweeping Aerodynamic Wind Streamlines in Left & Right Wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {wingStreams.leftPaths.map((d, i) => {
          const ev = evolvePath(drawP, d);
          return (
            <path
              key={`L-${i}`}
              d={d}
              fill="none"
              stroke={i % 2 === 0 ? "#DCE6F2" : "#88ACC9"}
              strokeWidth={i % 3 === 0 ? 2.4 : 1.4}
              strokeLinecap="round"
              opacity={0.28 + (i % 3) * 0.16}
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}
        {wingStreams.rightPaths.map((d, i) => {
          const ev = evolvePath(drawP, d);
          return (
            <path
              key={`R-${i}`}
              d={d}
              fill="none"
              stroke={i % 2 === 0 ? "#DCE6F2" : "#88ACC9"}
              strokeWidth={i % 3 === 0 ? 2.4 : 1.4}
              strokeLinecap="round"
              opacity={0.28 + (i % 3) * 0.16}
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}
      </svg>

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={3} duration={18} fromEm={0.3} toEm={0.22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 17,
              fontWeight: 600,
              color: "#B9CFE6",
              textTransform: "uppercase",
              marginBottom: 16,
            }}
          >
            ACTS 2:2 · SOUND FROM HEAVEN
          </div>
        </KerningSettle>

        {/* Original-Language Breath Pair: Greek πνεῦμα + Hebrew רוּחַ */}
        <BaselineGlide delay={6} duration={20}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 22,
              padding: "8px 26px",
              borderRadius: 999,
              backgroundColor: "rgba(220, 230, 242, 0.09)",
              border: "1px solid rgba(220, 230, 242, 0.26)",
              marginBottom: 20,
            }}
          >
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GREEK,
                fontSize: 34,
                fontWeight: 700,
                color: "#DCE6F2",
              }}
            >
              πνεῦμα
            </span>
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 13,
                letterSpacing: "0.18em",
                color: "#9BB6D1",
              }}
            >
              BREATH · WIND · SPIRIT
            </span>
            <span
              dir="rtl"
              style={{
                fontFamily: FOUNDRY_FONTS.HEBREW,
                fontSize: 36,
                fontWeight: 700,
                color: "#F0D796",
              }}
            >
              רוּחַ
            </span>
          </div>
        </BaselineGlide>

        <BaselineGlide delay={10} duration={22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CLASH,
              fontWeight: 650,
              fontVariationSettings: '"wght" 650',
              fontSize: 78,
              lineHeight: 1.02,
              letterSpacing: "-0.015em",
              color: "#F4F7FB",
              textShadow: "0 14px 36px rgba(8, 14, 24, 0.68)",
            }}
          >
            A MIGHTY RUSHING WIND
          </div>
        </BaselineGlide>

        <BaselineGlide delay={16} duration={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontSize: 27,
              lineHeight: 1.38,
              color: "#DCE6F2",
              marginTop: 18,
            }}
          >
            “And it filled the entire house where they were sitting.”
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};

// Scene 3 (115f): Divided-Tongues Saffron & Cinnabar (#2A0D08 / #D94E28 / #F5B841)
const PentecostScene3DividedFire: React.FC<{ showGuides: boolean }> = ({ showGuides }) => {
  const frame = useCurrentFrame();
  const uid = React.useId().replace(/:/g, "");
  const flameGradId = `p47-s3-flame-${uid}`;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 86% 94% at 50% 56%, #3A120A 0%, #2A0D08 56%, #140503 100%)",
        overflow: "hidden",
      }}
    >
      {/* Ascending Flame Ribbons in Outer Wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id={flameGradId} x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#D94E28" stopOpacity={0.08} />
            <stop offset="52%" stopColor="#D94E28" stopOpacity={0.72} />
            <stop offset="100%" stopColor="#F5B841" stopOpacity={0.95} />
          </linearGradient>
        </defs>

        {Array.from({ length: 14 }, (_, i) => {
          const isLeft = i < 7;
          const localIdx = i % 7;
          const baseX = isLeft ? 74 + localIdx * 48 : 1516 + localIdx * 48;
          const sway1 = Math.sin(frame * 0.09 + i * 1.1) * 26;
          const sway2 = Math.cos(frame * 0.07 + i * 1.7) * 22;
          const topY = 95 + (localIdx % 3) * 48 - Math.sin(frame * 0.06 + i) * 16;
          const d = `M ${baseX} 710 C ${(baseX + sway1).toFixed(1)} 520, ${(baseX - sway2).toFixed(1)} 300, ${(baseX + sway1 * 0.45).toFixed(1)} ${topY.toFixed(1)}`;
          return (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={`url(#${flameGradId})`}
              strokeWidth={3.2 + (localIdx % 3) * 1.6}
              strokeLinecap="round"
              opacity={0.54 + (localIdx % 2) * 0.24}
            />
          );
        })}
      </svg>

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={3} duration={18} fromEm={0.3} toEm={0.22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 17,
              fontWeight: 600,
              color: "#F5B841",
              textTransform: "uppercase",
              marginBottom: 20,
            }}
          >
            ACTS 2:3–4 · ANOINTED PRESENCE
          </div>
        </KerningSettle>

        <BaselineGlide delay={8} duration={22}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CLASH,
              fontWeight: 650,
              fontVariationSettings: '"wght" 650',
              fontSize: 76,
              lineHeight: 1.03,
              letterSpacing: "-0.015em",
              color: "#FAF2E4",
              maxWidth: 940,
              textShadow: "0 14px 36px rgba(18, 4, 2, 0.72)",
            }}
          >
            DIVIDED TONGUES AS OF FIRE
          </div>
        </BaselineGlide>

        <BaselineGlide delay={15} duration={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontSize: 27,
              lineHeight: 1.38,
              color: "#F3D3A6",
              marginTop: 20,
            }}
          >
            “And they were all filled with the Holy Spirit.”
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};

// Scene 4 (105f): Multilingual Parchment & Cobalt (#F4EFE4 / #1D3E6E)
const MULTILINGUAL_RING_TOKENS = [
  "πνεῦμα · רוּחַ · Spiritus · Espíritu · Roh · Ruach",
  "Espírito · Esprit · Geist · Spirito · Upepo · Ruh",
  "Spirit · Πνεῦμα · רוּחַ · Spiritus · Espíritu · Roh",
] as const;

const PentecostScene4MultilingualNations: React.FC<{ showGuides: boolean }> = ({ showGuides }) => {
  const frame = useCurrentFrame();
  const uid = React.useId().replace(/:/g, "");
  const leftArcId1 = `p47-s4-la1-${uid}`;
  const leftArcId2 = `p47-s4-la2-${uid}`;
  const rightArcId1 = `p47-s4-ra1-${uid}`;
  const rightArcId2 = `p47-s4-ra2-${uid}`;
  const rotDeg = frame * 0.22;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 90% 95% at 50% 50%, #F7F3EA 0%, #F4EFE4 64%, #E8DFCE 100%)",
        overflow: "hidden",
      }}
    >
      {/* Concentric Multilingual Typographic Streams in Outer Wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <path id={leftArcId1} d={describeArcSvg(180, 350, 178, 12, 168)} />
          <path id={leftArcId2} d={describeArcSvg(180, 350, 134, 8, 172)} />
          <path id={rightArcId1} d={describeArcSvg(1720, 350, 178, 192, 348)} />
          <path id={rightArcId2} d={describeArcSvg(1720, 350, 134, 188, 352)} />
        </defs>

        <g transform={`rotate(${rotDeg.toFixed(2)} 180 350)`} opacity={0.44}>
          <circle cx={180} cy={350} r={196} fill="none" stroke="#1D3E6E" strokeWidth={0.9} opacity={0.35} />
          <circle cx={180} cy={350} r={114} fill="none" stroke="#9C6F2B" strokeWidth={0.9} opacity={0.4} />
          <text
            fill="#1D3E6E"
            fontFamily={FOUNDRY_FONTS.NEWSREADER_ITALIC}
            fontSize={16}
            letterSpacing="0.14em"
          >
            <textPath href={`#${leftArcId1}`}>{MULTILINGUAL_RING_TOKENS[0]}</textPath>
          </text>
          <text
            fill="#8D6222"
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={13}
            letterSpacing="0.16em"
          >
            <textPath href={`#${leftArcId2}`}>{MULTILINGUAL_RING_TOKENS[1]}</textPath>
          </text>
        </g>

        <g transform={`rotate(${(-rotDeg).toFixed(2)} 1720 350)`} opacity={0.44}>
          <circle cx={1720} cy={350} r={196} fill="none" stroke="#1D3E6E" strokeWidth={0.9} opacity={0.35} />
          <circle cx={1720} cy={350} r={114} fill="none" stroke="#9C6F2B" strokeWidth={0.9} opacity={0.4} />
          <text
            fill="#1D3E6E"
            fontFamily={FOUNDRY_FONTS.NEWSREADER_ITALIC}
            fontSize={16}
            letterSpacing="0.14em"
          >
            <textPath href={`#${rightArcId1}`}>{MULTILINGUAL_RING_TOKENS[0]}</textPath>
          </text>
          <text
            fill="#8D6222"
            fontFamily={FOUNDRY_FONTS.GEIST_MONO}
            fontSize={13}
            letterSpacing="0.16em"
          >
            <textPath href={`#${rightArcId2}`}>{MULTILINGUAL_RING_TOKENS[2]}</textPath>
          </text>
        </g>
      </svg>

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={2} duration={18} fromEm={0.28} toEm={0.2}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 16,
              fontWeight: 600,
              color: "#8D6222",
              textTransform: "uppercase",
              marginBottom: 14,
            }}
          >
            ACTS 2:5–8 · PARTHIANS · MEDES · ELAMITES
          </div>
        </KerningSettle>

        <BaselineGlide delay={5} duration={18}>
          <div
            style={{
              fontSize: 23,
              color: "#2B518A",
              marginBottom: 16,
              letterSpacing: "0.06em",
            }}
          >
            <span style={{ fontFamily: FOUNDRY_FONTS.GREEK, fontWeight: 700 }}>πνεῦμα</span>
            {" · "}
            <span style={{ fontFamily: FOUNDRY_FONTS.HEBREW, fontWeight: 700 }}>רוּחַ</span>
            <span style={{ fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC }}>
              {" · Spiritus · Espíritu · Roh · Ruach"}
            </span>
          </div>
        </BaselineGlide>

        <BaselineGlide delay={9} duration={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.CLASH,
              fontWeight: 650,
              fontVariationSettings: '"wght" 650',
              fontSize: 74,
              lineHeight: 1.03,
              letterSpacing: "-0.015em",
              color: "#1D3E6E",
              maxWidth: 960,
            }}
          >
            EVERY NATION UNDER HEAVEN
          </div>
        </BaselineGlide>

        <BaselineGlide delay={15} duration={18}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontSize: 26,
              lineHeight: 1.38,
              color: "#334D73",
              marginTop: 18,
            }}
          >
            “Each one was hearing them speak in his own language.”
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};

// Scene 5 (165f): Radiant Kingdom Gold & Obsidian (#0E0C0A / #F2C96B)
const PentecostScene5KingdomLockup: React.FC<{ showGuides: boolean }> = ({ showGuides }) => {
  const frame = useCurrentFrame();
  const sheen = interpolate(frame, [0, 140], [-20, 120], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 88% 94% at 50% 48%, #221A10 0%, #0E0C0A 60%, #070605 100%)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: `linear-gradient(108deg, transparent ${sheen - 14}%, rgba(242, 201, 107, 0.10) ${sheen}%, transparent ${sheen + 14}%)`,
        }}
      />

      {/* Crown-of-Nations Golden Meridian Arcs in Outer Wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {[205, 1695].map((cx, sIdx) => (
          <g key={cx} opacity={0.58}>
            <circle cx={cx} cy={350} r={176} fill="none" stroke="#F2C96B" strokeWidth={1.1} opacity={0.36} />
            <circle cx={cx} cy={350} r={134} fill="none" stroke="#F2C96B" strokeWidth={0.9} strokeDasharray="4 6" opacity={0.44} />
            {Array.from({ length: 12 }, (_, k) => {
              const ang = ((k / 12) * TAU) + (sIdx === 0 ? 1 : -1) * frame * 0.0025;
              return (
                <line
                  key={k}
                  x1={cx + Math.cos(ang) * 96}
                  y1={350 + Math.sin(ang) * 96}
                  x2={cx + Math.cos(ang) * 176}
                  y2={350 + Math.sin(ang) * 176}
                  stroke="#F2C96B"
                  strokeWidth={1.1}
                  opacity={0.32}
                />
              );
            })}
          </g>
        ))}
        <line x1={96} y1={56} x2={WALL_W - 96} y2={56} stroke="#F2C96B" strokeWidth={1} opacity={0.28} />
        <line
          x1={96}
          y1={WALL_H - 56}
          x2={WALL_W - 96}
          y2={WALL_H - 56}
          stroke="#F2C96B"
          strokeWidth={1}
          opacity={0.28}
        />
      </svg>

      <SafeBox showGuides={showGuides}>
        <KerningSettle delay={5} duration={24} fromEm={0.34} toEm={0.24}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 17,
              fontWeight: 600,
              color: "#F2C96B",
              textTransform: "uppercase",
              marginBottom: 20,
            }}
          >
            PENTECOST SERIES · GLOBAL CHURCH
          </div>
        </KerningSettle>

        <BaselineGlide delay={12} duration={26}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.BOSKA,
              fontWeight: 700,
              fontVariationSettings: '"wght" 700',
              fontSize: 90,
              lineHeight: 1.0,
              letterSpacing: "-0.015em",
              textShadow: "0 16px 42px rgba(5, 4, 3, 0.75)",
            }}
          >
            <GoldFoilText>ALL NATIONS, ONE SPIRIT</GoldFoilText>
          </div>
        </BaselineGlide>

        <BaselineGlide delay={24} duration={24}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.SATOSHI,
              fontWeight: 500,
              fontSize: 26,
              lineHeight: 1.4,
              color: "#F2ECE0",
              maxWidth: 830,
              marginTop: 22,
            }}
          >
            “We hear them telling in our own tongues the mighty works of God.”
          </div>
        </BaselineGlide>

        <BaselineGlide delay={32} duration={20}>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.22em",
              color: "#D9B25F",
              marginTop: 14,
            }}
          >
            ACTS 2:11 ESV
          </div>
        </BaselineGlide>
      </SafeBox>
    </AbsoluteFill>
  );
};

export const Brd47PentecostNationsBumper20s: React.FC<AnthologyCompProps> = ({
  showGuides = false,
  audioSrc,
}) => {
  const resolvedAudio =
    typeof audioSrc === "string" && audioSrc.trim().length > 0
      ? /^https?:\/\/|^data:|^blob:|^\//.test(audioSrc)
        ? audioSrc
        : staticFile(audioSrc)
      : null;

  // Exact TransitionSeries frame accounting: 150 + 125 + 115 + 105 + 165 - 4 * 15 = 600f (20.0s @ 30fps)
  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0E14", overflow: "hidden" }}>
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={150}>
          <PentecostScene1UpperRoom showGuides={showGuides} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={windVortexPresentation()}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        <TransitionSeries.Sequence durationInFrames={125}>
          <PentecostScene2RushingWind showGuides={showGuides} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        <TransitionSeries.Sequence durationInFrames={115}>
          <PentecostScene3DividedFire showGuides={showGuides} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        <TransitionSeries.Sequence durationInFrames={105}>
          <PentecostScene4MultilingualNations showGuides={showGuides} />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: 15 })}
        />

        <TransitionSeries.Sequence durationInFrames={165}>
          <PentecostScene5KingdomLockup showGuides={showGuides} />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {resolvedAudio ? <Audio src={resolvedAudio} volume={0.88} /> : null}
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #48 · BRD-48-Communion-Wine-Ember-Plate
// Luke 22:19–20 · Strictly Textless Low-Luma (<= 0.15) ProPresenter 7+ Worship Plate.
// Palette: Sanctum Ash Black #070506 · Deep Chalice Burgundy #2B0910 ·
// Crushed Pomegranate #4D111E · Dying Cedar Ember #82331C · Wing Myrrh Flecks #9E6B3B.
// CRITICAL SEAMLESS LOOP + LUMA INVARIANT:
// - Driven strictly by periodic functions of TAU * uLoopT + sin^2(PI * fract(seed + uLoopT))
//   envelope so particles fade smoothly to 0.000 at wrap seam (seamMAE < 0.002).
// - Zero uTime, zero frame-stepping grain; static spatial blue-noise dither eliminates banding.
// - SafeBox Rec.709 luminance stays strictly <= 0.14 via applyCenterLumaCap(col, uv, uLumaCap).
// ═══════════════════════════════════════════════════════════════════════════════

const COMMUNION_WINE_EMBER_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uLumaCap;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float ang = TAU * uLoopT;

  // Exact Luke 22:19-20 Communion palette
  vec3 ashBlack = vec3(0.0275, 0.0196, 0.0235);          // #070506
  vec3 chaliceBurgundy = vec3(0.1686, 0.0353, 0.0627);   // #2B0910
  vec3 crushedPomegranate = vec3(0.3020, 0.0667, 0.1176);// #4D111E
  vec3 cedarEmber = vec3(0.5098, 0.2000, 0.1098);        // #82331C
  vec3 wingMyrrh = vec3(0.6196, 0.4196, 0.2314);         // #9E6B3B

  // Viscous chalice-wine silk waves undulating softly across the lower field
  float fold1 = sin(p.x * 2.4 + ang) * 0.14 + cos(p.x * 3.8 - ang) * 0.055;
  float fold2 = cos(p.x * 1.75 - ang) * 0.16 + sin(p.x * 4.5 + ang * 2.0) * 0.04;
  float fold3 = sin(p.x * 3.1 + p.y * 2.6 + ang) * 0.08;

  float lowerBasin = smoothstep(0.82, 0.02, uv.y + fold1 * 0.55);
  float silkRibbonA = exp(-pow((uv.y - (0.24 + fold1 * 0.65)) * 4.2, 2.0));
  float silkRibbonB = exp(-pow((uv.y - (0.16 + fold2 * 0.60)) * 5.0, 2.0));
  float silkCrest = pow(0.5 + 0.5 * sin(p.x * 3.4 - p.y * 4.2 + ang + fold3 * 3.0), 4.0);

  // Richer presence in outer 437px wings (uv.x < 0.23 or uv.x > 0.77), hushed center SafeBox
  float wingPresence = smoothstep(0.20, 0.46, abs(uv.x - 0.5));
  float fieldGain = mix(0.70, 1.18, wingPresence);

  vec3 col = ashBlack;
  col = mix(col, chaliceBurgundy, clamp(lowerBasin * 0.76 * fieldGain, 0.0, 1.0));
  col = mix(col, crushedPomegranate, clamp((silkRibbonA * 0.54 + silkRibbonB * 0.38) * fieldGain, 0.0, 0.88));
  col += crushedPomegranate * silkCrest * lowerBasin * 0.18 * fieldGain;
  col += cedarEmber * silkRibbonB * silkCrest * 0.24 * wingPresence;

  // 28 analytical cedar & myrrh embers drifting upward strictly inside outer 437px wings
  float wingMask = smoothstep(0.226, 0.194, uv.x) + smoothstep(0.774, 0.806, uv.x);
  if (wingMask > 0.001) {
    vec3 emberGlow = vec3(0.0);
    for (int i = 0; i < 28; i++) {
      float fi = float(i);
      float isRight = mod(fi, 2.0);
      float xSeed = hash11(fi * 13.73 + 1.19);
      float baseX = isRight < 0.5
        ? (0.030 + 0.166 * xSeed)
        : (0.804 + 0.166 * xSeed);

      float phaseSeed = hash11(fi * 29.41 + 5.17);
      float life = fract(phaseSeed + uLoopT);

      // C1-smooth periodic envelope: vanishes to 0.0 with 0.0 slope at life = 0 and life = 1
      float sEnv = sin(PI * life);
      float env = sEnv * sEnv;

      float yPos = -0.05 + life * 1.10;
      float xSway = sin(TAU * life + fi * 2.17) * 0.014;
      vec2 emberUv = vec2(baseX + xSway, yPos);

      vec2 diff = (uv - emberUv) * vec2(aspect, 1.0);
      float distSq = dot(diff, diff);
      float radius = 0.0075 + 0.0105 * hash11(fi * 43.13 + 2.61);
      float rSq = radius * radius;

      float core = exp(-distSq / rSq);
      float halo = exp(-distSq / (rSq * 10.5)) * 0.28;
      float pulse = 0.80 + 0.20 * sin(ang * 2.0 + fi * 1.7);

      vec3 tint = mix(cedarEmber, wingMyrrh, hash11(fi * 59.07 + 7.31));
      emberGlow += tint * (core * 0.88 + halo) * env * pulse;
    }
    col += emberGlow * wingMask;
  }

  // Soft cathedral vignette + strict center SafeBox luminance ceiling
  float vig = 1.0 - smoothstep(0.52, 1.52, length(p * vec2(0.54, 0.96)));
  col *= (0.72 + 0.28 * vig);
  col = applyCenterLumaCap(col, uv, uLumaCap);

  // Time-invariant spatial interleaved-gradient dither (zero seam drift, zero 8-bit banding)
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float dither = (ign - 0.5) * (1.4 / 255.0);

  outColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}
`;

export const Brd48CommunionWineEmberPlate: React.FC<AnthologyCompProps> = ({
  showGuides = false,
  lumaCap,
}) => {
  const effectiveCap =
    typeof lumaCap === "number" && Number.isFinite(lumaCap)
      ? Math.min(0.16, Math.max(0.08, lumaCap))
      : 0.15;

  return (
    <AbsoluteFill style={{ backgroundColor: "#070506", overflow: "hidden" }}>
      <ShaderStage fragmentShader={COMMUNION_WINE_EMBER_SHADER} lumaCap={effectiveCap} />
      {showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #49 · BRD-49-ProRes4444-Bilingual-LowerThird
// John 1:14 · 1920×1080 ProRes 4444 Alpha Livestream Key+Fill Overlay (240f / 8.0s).
// TRUE TRANSPARENT ALPHA CANVAS (`backgroundColor: "transparent"` — upper 75%+ is
// pure rgba(0,0,0,0) for ATEM / vMix / OBS keyers).
// Reversible broadcast state machine inside SMPTE RP 2046-2 safe margins:
// - 0–21f: 6px Celadon Jade (#5FA88E) vertical key rule scales open & wipes Smoked
//   Broadcast Glass bilingual bar open left-to-right.
// - 14–33f: Top exegetical drawer glides upward out of top seam (`ἐσκήνωσεν` + G4637).
// - 33–210f (covers f36 & f180): Serene hold with English ESV + Spanish NBLA + QR badge.
// - 210–240f: Drawer tucks back down and bar wipes cleanly closed to 0 alpha.
// ═══════════════════════════════════════════════════════════════════════════════

export const Brd49ProRes4444BilingualLowerThird: React.FC<AnthologyCompProps> = ({
  showGuides = false,
}) => {
  const { frame, width, height } = useTimeline();

  // Reversible broadcast state machine across 0..240f
  const ruleIn = easeOutCubic(clamp01(frame / 11));
  const ruleOut = 1 - easeInOutCubic(clamp01((frame - 228) / 11));
  const ruleScale = Math.min(ruleIn, ruleOut);

  const barIn = easeOutExpo(clamp01((frame - 4) / 17));
  const barOut = 1 - easeInOutCubic(clamp01((frame - 218) / 16));
  const barWipe = Math.min(barIn, barOut);

  const drawerIn = easeOutExpo(clamp01((frame - 14) / 19));
  const drawerOut = 1 - easeInOutCubic(clamp01((frame - 210) / 13));
  const drawerOpen = Math.min(drawerIn, drawerOut);

  const masterAlpha = frame >= 239 ? 0 : clamp01(ruleScale * 1.25);

  return (
    <AbsoluteFill style={{ backgroundColor: "transparent", overflow: "hidden" }}>
      {/* Optional SMPTE RP 2046-2 Action/Title Safe Guide Overlay */}
      {showGuides && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 9999 }}
        >
          <rect
            x={68}
            y={38}
            width={width - 136}
            height={height - 76}
            fill="none"
            stroke="#5FA88E"
            strokeWidth={1.5}
            strokeDasharray="8 6"
            opacity={0.55}
          />
          <rect
            x={132}
            y={72}
            width={width - 264}
            height={height - 164}
            fill="none"
            stroke="#DFC286"
            strokeWidth={1.5}
            strokeDasharray="10 6"
            opacity={0.75}
          />
        </svg>
      )}

      {/* SMPTE RP 2046-2 Lower-Third Super Container */}
      {masterAlpha > 0.001 && (
        <div
          style={{
            position: "absolute",
            left: 132,
            right: 132,
            bottom: 92,
            display: "flex",
            flexDirection: "column",
            alignItems: "stretch",
            opacity: masterAlpha,
          }}
        >
          {/* Top Slide-Out Exegetical Drawer (glides out of the bar's top seam!) */}
          <div
            style={{
              overflow: "hidden",
              marginLeft: 22,
              marginRight: 260,
              marginBottom: -1,
              zIndex: 1,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 16,
                padding: "9px 22px 10px",
                backgroundColor: "rgba(20, 26, 31, 0.95)",
                borderTop: "1px solid rgba(223, 194, 134, 0.34)",
                borderLeft: "1px solid rgba(223, 194, 134, 0.26)",
                borderRight: "1px solid rgba(223, 194, 134, 0.26)",
                borderTopLeftRadius: 9,
                borderTopRightRadius: 9,
                transform: `translateY(${((1 - drawerOpen) * 106).toFixed(2)}%)`,
                opacity: clamp01(drawerOpen * 1.25),
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  backgroundColor: "#5FA88E",
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GREEK,
                  fontWeight: 700,
                  fontSize: 26,
                  lineHeight: 1.05,
                  color: "#F5F2EB",
                }}
              >
                ἐσκήνωσεν
              </span>
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
                  fontSize: 19,
                  lineHeight: 1,
                  color: "#C9C2B3",
                }}
              >
                eskēnōsen
              </span>
              <span
                style={{
                  width: 1,
                  height: 18,
                  backgroundColor: "rgba(223, 194, 134, 0.3)",
                }}
              />
              <span
                style={{
                  fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                  fontWeight: 500,
                  fontSize: 20,
                  lineHeight: 1,
                  letterSpacing: "0.08em",
                  color: "#DFC286",
                  whiteSpace: "nowrap",
                }}
              >
                JOHN 1:14 · G4637 · “PITCHED HIS TABERNACLE”
              </span>
            </div>
          </div>

          {/* Main Smoked Broadcast Glass Bilingual Bar + 6px Celadon Jade Key Rule */}
          <div style={{ position: "relative", zIndex: 2 }}>
            {/* Wiped Bilingual Glass Body */}
            <div
              style={{
                backgroundColor: "rgba(14, 17, 20, 0.92)",
                border: "1px solid rgba(223, 194, 134, 0.24)",
                borderRadius: 10,
                padding: "18px 24px 18px 30px",
                boxShadow: "0 14px 34px rgba(6, 8, 10, 0.36)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 26,
                clipPath: `inset(0 ${((1 - barWipe) * 100).toFixed(2)}% 0 0 round 10px)`,
              }}
            >
              {/* Parallel Bilingual Scripture Lines */}
              <div
                style={{
                  flex: "1 1 auto",
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                }}
              >
                {/* Line 1: English ESV */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 14,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: "0.16em",
                      color: "#5FA88E",
                      padding: "3px 8px",
                      borderRadius: 4,
                      backgroundColor: "rgba(95, 168, 142, 0.14)",
                      border: "1px solid rgba(95, 168, 142, 0.32)",
                      flexShrink: 0,
                    }}
                  >
                    ESV
                  </span>
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.SWITZER,
                      fontWeight: 500,
                      fontVariationSettings: '"wght" 500',
                      fontSize: 29,
                      lineHeight: 1.26,
                      letterSpacing: "-0.008em",
                      color: "#F5F2EB",
                    }}
                  >
                    “And the Word became flesh and dwelt among us, and we have seen his glory.”
                  </span>
                </div>

                <div
                  style={{
                    height: 1,
                    background:
                      "linear-gradient(90deg, rgba(223, 194, 134, 0.24) 0%, rgba(223, 194, 134, 0.08) 85%, transparent 100%)",
                  }}
                />

                {/* Line 2: Parallel Spanish NBLA */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 14,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: "0.14em",
                      color: "#DFC286",
                      padding: "3px 8px",
                      borderRadius: 4,
                      backgroundColor: "rgba(223, 194, 134, 0.12)",
                      border: "1px solid rgba(223, 194, 134, 0.28)",
                      flexShrink: 0,
                    }}
                  >
                    NBLA
                  </span>
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
                      fontWeight: 400,
                      fontSize: 25,
                      lineHeight: 1.28,
                      color: "#D5CFC2",
                    }}
                  >
                    “Y el Verbo se hizo carne, y habitó entre nosotros, y vimos Su gloria.”
                  </span>
                </div>
              </div>

              {/* Right-Side Compact Broadcast QR + Bilingual Scripture Badge */}
              <div
                style={{
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  paddingLeft: 20,
                  borderLeft: "1px solid rgba(223, 194, 134, 0.22)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    textAlign: "right",
                    gap: 5,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 15,
                      fontWeight: 600,
                      letterSpacing: "0.14em",
                      color: "#F5F2EB",
                      whiteSpace: "nowrap",
                    }}
                  >
                    JOHN 1:14
                  </span>
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 14,
                      fontWeight: 500,
                      letterSpacing: "0.14em",
                      color: "#DFC286",
                      whiteSpace: "nowrap",
                    }}
                  >
                    JUAN 1:14
                  </span>
                  <span
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 11,
                      fontWeight: 500,
                      letterSpacing: "0.16em",
                      color: "#5FA88E",
                      whiteSpace: "nowrap",
                    }}
                  >
                    STUDY NOTES
                  </span>
                </div>

                <div
                  style={{
                    width: 78,
                    height: 78,
                    padding: 4,
                    borderRadius: 8,
                    backgroundColor: "#F8F6F0",
                    boxSizing: "content-box",
                  }}
                >
                  <QrCodeSvg
                    value="https://yourchurch.org/john1-14"
                    size={78}
                    fgColor="#0E1114"
                    bgColor="#F8F6F0"
                    borderModules={2}
                  />
                </div>
              </div>
            </div>

            {/* 6px Celadon Jade Vertical Key Rule on Left Seam */}
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: 6,
                borderTopLeftRadius: 10,
                borderBottomLeftRadius: 10,
                backgroundColor: "#5FA88E",
                transform: `scaleY(${ruleScale.toFixed(4)})`,
                transformOrigin: "center center",
                boxShadow: "0 0 14px rgba(95, 168, 142, 0.45)",
              }}
            />
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// #50 · BRD-50-SplitCam-Greek-Exegesis-Reel
// Romans 8:37 (`ὑπερνικῶμεν` — "we are more than conquerors")
// 1080×1920 9:16 Vertical Social Reel (210f / 7.0s @ 30fps).
// Palette: Editorial Cream Paper #F3EDE0 · Roasted Espresso Ink #1A1614 ·
// Exegetical Ultramarine Cobalt #224D8C · Morphological Stem Ochre #D99B26.
// - Top 42% (top: 140, left: 68, right: 68, height: 680): Pastor-Cam Teaching
//   Viewport (#161412 sanctuary stage + optional <OffthreadVideo>).
// - Middle Seam (top: 842, left: 68, right: 68, height: 36): Live 48-bar
//   deterministic espresso/ochre audio waveform oscilloscope.
// - Bottom 52% (top: 896, left: 68, right: 136, bottom: 210): Sequential 3-morpheme
//   cards (`ὑπερ` @ 0.3s, `νικῶ` @ 1.1s — active at f36!, `μεν` @ 2.2s — all 3 lit
//   with #D99B26 RoughAnnotation underlines at f180!) + @remotion/captions synced
//   teaching captions.
// ═══════════════════════════════════════════════════════════════════════════════

export const ROMANS_837_REEL_CAPTIONS: Caption[] = [
  { text: "In", startMs: 80, endMs: 280, timestampMs: 180, confidence: 0.99 },
  { text: " all", startMs: 280, endMs: 520, timestampMs: 400, confidence: 0.99 },
  { text: " these", startMs: 520, endMs: 820, timestampMs: 670, confidence: 0.99 },
  { text: " things", startMs: 820, endMs: 1120, timestampMs: 970, confidence: 0.99 },
  { text: " we", startMs: 1120, endMs: 1340, timestampMs: 1200, confidence: 0.99 },
  { text: " are", startMs: 1340, endMs: 1580, timestampMs: 1460, confidence: 0.99 },
  { text: " super-abundantly", startMs: 1580, endMs: 2560, timestampMs: 2070, confidence: 0.99 },
  { text: " conquering", startMs: 2560, endMs: 3420, timestampMs: 2990, confidence: 0.99 },
  { text: " together", startMs: 3420, endMs: 4160, timestampMs: 3790, confidence: 0.99 },
  { text: " through", startMs: 4160, endMs: 4680, timestampMs: 4420, confidence: 0.99 },
  { text: " Him", startMs: 4680, endMs: 5180, timestampMs: 4930, confidence: 0.99 },
  { text: " who", startMs: 5180, endMs: 5640, timestampMs: 5410, confidence: 0.99 },
  { text: " loved", startMs: 5640, endMs: 6260, timestampMs: 5950, confidence: 0.99 },
  { text: " us.", startMs: 6260, endMs: 6760, timestampMs: 6510, confidence: 0.99 },
];

interface MorphemeSpec {
  roleTag: string;
  greek: string;
  translit: string;
  gloss: string;
  triggerSec: number;
  seed: number;
}

const HYPERNIKOMEN_MORPHEMES: readonly MorphemeSpec[] = [
  {
    roleTag: "01 · PREFIX",
    greek: "ὑπερ",
    translit: "HYPER",
    gloss: "“over & beyond”",
    triggerSec: 0.3,
    seed: 501,
  },
  {
    roleTag: "02 · ROOT",
    greek: "νικῶ",
    translit: "NIKŌ",
    gloss: "“conquer”",
    triggerSec: 1.1,
    seed: 509,
  },
  {
    roleTag: "03 · ENDING",
    greek: "μεν",
    translit: "-MEN",
    gloss: "“we together”",
    triggerSec: 2.2,
    seed: 521,
  },
];

export const calculateBrd50Metadata: CalculateMetadataFunction<AnthologyCompProps> = ({
  props,
}) => {
  if (Array.isArray(props.captions) && props.captions.length > 0) {
    const last = props.captions[props.captions.length - 1] as Caption;
    if (typeof last?.endMs === "number" && last.endMs > 0) {
      return {
        durationInFrames: Math.max(150, Math.ceil(((last.endMs + 240) / 1000) * FPS)),
      };
    }
  }
  return { durationInFrames: 210 };
};

function syntheticExegesisWaveform(frame: number, fps: number, currentMs: number): number[] {
  const count = 48;
  // Find speech energy from active caption token so pauses dip naturally
  let speechEnergy = 0.28;
  for (const cap of ROMANS_837_REEL_CAPTIONS) {
    if (currentMs >= cap.startMs && currentMs < cap.endMs) {
      const u = (currentMs - cap.startMs) / Math.max(1, cap.endMs - cap.startMs);
      speechEnergy = 0.52 + 0.48 * Math.sin(u * Math.PI);
      break;
    }
  }
  const tSec = frame / fps;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const bell = 0.32 + 0.68 * Math.sin(u * Math.PI);
    const h1 = Math.sin(u * 17.0 + tSec * 13.5) * 0.46;
    const h2 = Math.cos(u * 31.0 - tSec * 19.2) * 0.34;
    const h3 = Math.sin(u * 9.0 + tSec * 7.4) * 0.2;
    const raw = Math.abs(h1 + h2 + h3);
    out.push(clamp01(0.14 + raw * bell * speechEnergy * 1.15));
  }
  return out;
}

const LiveAudioBars: React.FC<{
  audioSrc: string;
  render: (bars: number[]) => React.ReactNode;
}> = ({ audioSrc, render }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const resolved = /^https?:\/\/|^data:|^blob:|^\//.test(audioSrc) ? audioSrc : staticFile(audioSrc);
  const audioData = useAudioData(resolved);
  const currentMs = (frame / fps) * 1000;

  const bars = audioData
    ? visualizeAudioWaveform({
        fps,
        frame,
        audioData,
        numberOfSamples: 48,
        windowInSeconds: 0.25,
        normalize: true,
      }).map((v) => clamp01(0.14 + Math.abs(v) * 0.86))
    : syntheticExegesisWaveform(frame, fps, currentMs);

  return (
    <>
      {render(bars)}
      <Audio src={resolved} />
    </>
  );
};

export const Brd50SplitCamGreekExegesisReel: React.FC<AnthologyCompProps> = ({
  showGuides = false,
  videoSrc,
  audioSrc,
  captions: customCaptions,
}) => {
  const { frame, fps, width, height } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const stageGlowId = `brd50-stage-${uid}`;
  const rimGlowId = `brd50-rim-${uid}`;

  const currentMs = (frame / fps) * 1000;
  const captionsList: Caption[] =
    Array.isArray(customCaptions) && customCaptions.length > 0
      ? (customCaptions as Caption[])
      : ROMANS_837_REEL_CAPTIONS;

  const { pages } = useMemo(
    () =>
      createTikTokStyleCaptions({
        captions: captionsList,
        combineTokensWithinMilliseconds: 8000,
      }),
    [captionsList]
  );

  const activePage = useMemo(() => {
    for (let i = pages.length - 1; i >= 0; i--) {
      if (currentMs >= pages[i].startMs) {
        return pages[i];
      }
    }
    return pages[0] ?? null;
  }, [pages, currentMs]);

  const resolvedVideo =
    typeof videoSrc === "string" && videoSrc.trim().length > 0
      ? /^https?:\/\/|^data:|^blob:|^\//.test(videoSrc)
        ? videoSrc
        : staticFile(videoSrc)
      : null;

  const fallbackBars = useMemo(
    () => syntheticExegesisWaveform(frame, fps, currentMs),
    [frame, fps, currentMs]
  );

  const meanEnergy =
    fallbackBars.reduce((acc, v) => acc + v, 0) / Math.max(1, fallbackBars.length);

  const renderOscilloscope = (bars: number[]) => (
    <div
      style={{
        position: "absolute",
        top: 842,
        left: 68,
        right: 68,
        height: 36,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
      }}
    >
      {bars.map((amp, idx) => {
        const barH = Math.max(5, Math.round(amp * 34));
        const isPeak = amp > 0.62;
        const isMid = amp > 0.42;
        return (
          <div
            key={idx}
            style={{
              flex: "1 1 0",
              height: barH,
              borderRadius: 999,
              backgroundColor: isPeak ? "#D99B26" : isMid ? "#224D8C" : "#1A1614",
              opacity: isPeak ? 0.96 : isMid ? 0.82 : 0.55,
            }}
          />
        );
      })}
    </div>
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#F3EDE0",
        backgroundImage:
          "radial-gradient(ellipse 95% 70% at 50% 62%, #F6F1E6 0%, #F3EDE0 65%, #E8DFCE 100%)",
        color: "#1A1614",
        overflow: "hidden",
      }}
    >
      {/* Subtle Editorial Paper Architecture Hairlines */}
      <div
        style={{
          position: "absolute",
          top: 108,
          left: 68,
          right: 68,
          height: 1,
          backgroundColor: "rgba(26, 22, 20, 0.12)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 184,
          left: 68,
          right: 136,
          height: 1,
          backgroundColor: "rgba(26, 22, 20, 0.12)",
        }}
      />

      {/* TOP 42% (top: 140, left: 68, right: 68, height: 680): Pastor-Cam Teaching Viewport */}
      <div
        style={{
          position: "absolute",
          top: 140,
          left: 68,
          right: 68,
          height: 680,
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: "#161412",
          border: "2px solid rgba(26, 22, 20, 0.18)",
          boxShadow: "0 22px 46px rgba(26, 22, 20, 0.16)",
        }}
      >
        {/* Deterministic Sanctuary Stage Plate & Acoustic Halo (visible when videoSrc omitted) */}
        <svg
          width={944}
          height={680}
          viewBox="0 0 944 680"
          style={{ position: "absolute", inset: 0 }}
        >
          <defs>
            <radialGradient id={stageGlowId} cx="34%" cy="26%" r="68%">
              <stop offset="0%" stopColor="#D99B26" stopOpacity={0.28} />
              <stop offset="48%" stopColor="#382B1E" stopOpacity={0.24} />
              <stop offset="100%" stopColor="#161412" stopOpacity={0.98} />
            </radialGradient>
            <radialGradient id={rimGlowId} cx="76%" cy="34%" r="55%">
              <stop offset="0%" stopColor="#224D8C" stopOpacity={0.26} />
              <stop offset="100%" stopColor="#161412" stopOpacity={0} />
            </radialGradient>
          </defs>

          <rect width={944} height={680} fill="#161412" />
          <rect width={944} height={680} fill={`url(#${stageGlowId})`} />
          <rect width={944} height={680} fill={`url(#${rimGlowId})`} />

          {/* Sanctuary cedar acoustic wall slats */}
          {Array.from({ length: 22 }, (_, i) => {
            const sx = 34 + i * 42;
            return (
              <line
                key={i}
                x1={sx}
                y1={0}
                x2={sx}
                y2={680}
                stroke="#2C241D"
                strokeWidth={2}
                opacity={0.42}
              />
            );
          })}

          {/* Warm stage bokeh lamps */}
          {[
            { cx: 168, cy: 196, r: 42 },
            { cx: 786, cy: 174, r: 36 },
            { cx: 682, cy: 268, r: 24 },
            { cx: 248, cy: 294, r: 22 },
          ].map((b, idx) => (
            <circle
              key={idx}
              cx={b.cx}
              cy={b.cy}
              r={b.r}
              fill="#D99B26"
              opacity={0.07 + 0.03 * Math.sin(frame * 0.06 + idx)}
            />
          ))}

          {/* Acoustic teaching halo pulsing behind speaker silhouette */}
          <circle
            cx={472}
            cy={346}
            r={148 + meanEnergy * 28}
            fill="none"
            stroke="#D99B26"
            strokeWidth={1.6}
            opacity={0.28 + meanEnergy * 0.22}
          />
          <circle
            cx={472}
            cy={346}
            r={186 + meanEnergy * 38}
            fill="none"
            stroke="#D99B26"
            strokeWidth={1.1}
            strokeDasharray="6 8"
            opacity={0.22}
          />
          <circle
            cx={472}
            cy={346}
            r={112}
            fill="none"
            stroke="#F3EDE0"
            strokeWidth={1}
            opacity={0.14}
          />

          {/* Architectural Speaker & Pulpit Silhouette */}
          <g opacity={0.92}>
            {/* Head & shoulders silhouette */}
            <circle cx={472} cy={272} r={48} fill="#231E1A" stroke="#D99B26" strokeWidth={1.4} strokeOpacity={0.38} />
            <path
              d="M 346 472 C 352 374, 404 338, 472 338 C 540 338, 592 374, 598 472 Z"
              fill="#1E1A17"
              stroke="#D99B26"
              strokeWidth={1.3}
              strokeOpacity={0.32}
            />
            {/* Sanctuary Teaching Lectern & Open Greek New Testament */}
            <path
              d="M 366 468 L 472 448 L 578 468 L 568 484 L 472 466 L 376 484 Z"
              fill="#D99B26"
              opacity={0.78}
            />
            <polygon points="334,478 610,478 584,680 360,680" fill="#12100E" stroke="#3D3226" strokeWidth={1.5} />
            <line x1={472} y1={486} x2={472} y2={668} stroke="#D99B26" strokeWidth={1.4} opacity={0.38} />
          </g>
        </svg>

        {/* Optional Live Pastor-Cam <OffthreadVideo> Feed */}
        {resolvedVideo && (
          <OffthreadVideo
            src={resolvedVideo}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        )}

        {/* Top Pastor-Cam Pill & Scripture Badge */}
        <div
          style={{
            position: "absolute",
            top: 22,
            left: 24,
            right: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "9px 16px",
              borderRadius: 999,
              backgroundColor: "rgba(22, 20, 18, 0.84)",
              border: "1px solid rgba(243, 237, 224, 0.22)",
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                backgroundColor: "#D99B26",
                boxShadow: "0 0 10px rgba(217, 155, 38, 0.8)",
              }}
            />
            <span
              style={{
                fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.14em",
                color: "#F3EDE0",
              }}
            >
              LIVE EXEGESIS · PASTOR SAM
            </span>
          </div>

          <div
            style={{
              padding: "9px 16px",
              borderRadius: 999,
              backgroundColor: "rgba(22, 20, 18, 0.84)",
              border: "1px solid rgba(217, 155, 38, 0.45)",
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.16em",
              color: "#D99B26",
            }}
          >
            ROMANS 8:37
          </div>
        </div>

        {/* Lower Pastor-Cam Lemma Overlay Strip */}
        <div
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            bottom: 20,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 18px",
            borderRadius: 14,
            backgroundColor: "rgba(16, 14, 13, 0.78)",
            border: "1px solid rgba(243, 237, 224, 0.14)",
          }}
        >
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GREEK,
              fontWeight: 700,
              fontSize: 28,
              color: "#F3EDE0",
            }}
          >
            ὑπερνικῶμεν
          </span>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 14,
              letterSpacing: "0.16em",
              color: "#D4CCBE",
            }}
          >
            HYPERNIKŌMEN · “MORE THAN CONQUERORS”
          </span>
        </div>
      </div>

      {/* MIDDLE SEAM (top: 842, left: 68, right: 68, height: 36): 48-Bar Oscilloscope */}
      {typeof audioSrc === "string" && audioSrc.trim().length > 0 ? (
        <LiveAudioBars audioSrc={audioSrc} render={renderOscilloscope} />
      ) : (
        renderOscilloscope(fallbackBars)
      )}

      {/* BOTTOM 52% (top: 896, left: 68, right: 136, bottom: 210): Morphology + TikTok Captions */}
      <div
        style={{
          position: "absolute",
          top: 896,
          left: 68,
          right: 136,
          bottom: 210,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {/* Top Block: Kicker + 3 Sequential Morpheme Cards */}
        <div>
          <div
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 21,
              fontWeight: 600,
              letterSpacing: "0.09em",
              color: "#224D8C",
              marginBottom: 18,
            }}
          >
            COMPOUND VERB MORPHOLOGY · PRES.ACT.IND · G5245
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 14,
            }}
          >
            {HYPERNIKOMEN_MORPHEMES.map((m) => {
              const triggerFrame = Math.round(m.triggerSec * fps);
              const lit = interpolate(frame, [triggerFrame, triggerFrame + 14], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.out(Easing.cubic),
              });
              const popSpring = spring({
                frame: Math.max(0, frame - triggerFrame),
                fps,
                config: { damping: 16, stiffness: 190, mass: 0.7 },
              });
              const liftY = frame >= triggerFrame ? interpolate(popSpring, [0, 1], [8, 0]) : 0;
              const isSpotlightNow = frame >= triggerFrame && frame < triggerFrame + 28;

              return (
                <div
                  key={m.greek}
                  style={{
                    padding: "16px 14px 18px",
                    borderRadius: 18,
                    backgroundColor:
                      lit > 0.05
                        ? `rgba(250, 246, 238, ${(0.55 + 0.42 * lit).toFixed(2)})`
                        : "rgba(26, 22, 20, 0.035)",
                    border: isSpotlightNow
                      ? "2px solid #224D8C"
                      : lit > 0.5
                        ? "1.5px solid rgba(217, 155, 38, 0.65)"
                        : "1.5px solid rgba(26, 22, 20, 0.14)",
                    boxShadow:
                      lit > 0.1
                        ? `0 12px 26px rgba(26, 22, 20, ${(0.08 * lit).toFixed(3)})`
                        : "none",
                    transform: `translateY(${liftY.toFixed(2)}px)`,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 13,
                      fontWeight: 600,
                      letterSpacing: "0.14em",
                      color: lit > 0.3 ? "#224D8C" : "rgba(26, 22, 20, 0.42)",
                      marginBottom: 8,
                    }}
                  >
                    {m.roleTag}
                  </div>

                  {/* Monumental 72px Polytonic Gentium Plus Greek Stem */}
                  <div
                    style={{
                      fontFamily: FOUNDRY_FONTS.GREEK,
                      fontWeight: 700,
                      fontSize: 72,
                      lineHeight: 1.06,
                      color: "#1A1614",
                      opacity: 0.3 + 0.7 * lit,
                    }}
                  >
                    {m.greek}
                  </div>

                  {/* Ochre #D99B26 RoughAnnotation Underline */}
                  <div
                    style={{
                      height: 22,
                      marginTop: -2,
                      marginBottom: 6,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <RoughAnnotation
                      kind="underline"
                      width={172}
                      height={22}
                      color="#D99B26"
                      strokeWidth={3.4}
                      seed={m.seed}
                      delay={triggerFrame + 1}
                      duration={16}
                    />
                  </div>

                  <div
                    style={{
                      fontFamily: FOUNDRY_FONTS.GEIST_MONO,
                      fontSize: 17,
                      fontWeight: 700,
                      letterSpacing: "0.12em",
                      color: lit > 0.3 ? "#224D8C" : "rgba(26, 22, 20, 0.45)",
                      marginBottom: 4,
                    }}
                  >
                    {m.translit}
                  </div>

                  <div
                    style={{
                      fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
                      fontSize: 22,
                      lineHeight: 1.2,
                      color: "#1A1614",
                      opacity: 0.42 + 0.58 * lit,
                    }}
                  >
                    {m.gloss}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Synced @remotion/captions Teaching Captions in SATOSHI 700 42px */}
        <div
          style={{
            padding: "22px 24px",
            borderRadius: 20,
            backgroundColor: "rgba(26, 22, 20, 0.04)",
            border: "1px solid rgba(26, 22, 20, 0.11)",
          }}
        >
          {activePage && (
            <div
              style={{
                fontFamily: FOUNDRY_FONTS.SATOSHI,
                fontWeight: 700,
                fontVariationSettings: '"wght" 700',
                fontSize: 42,
                lineHeight: 1.36,
                letterSpacing: "-0.015em",
                textAlign: "left",
                overflowWrap: "break-word",
              }}
            >
              {activePage.tokens.map((tok, idx) => {
                const isActive = currentMs >= tok.fromMs && currentMs < tok.toMs;
                const isSpoken = currentMs >= tok.toMs;
                const tokStartFrame = Math.floor((tok.fromMs / 1000) * fps);
                const wordLift = spring({
                  frame: Math.max(0, frame - tokStartFrame),
                  fps,
                  config: { damping: 20, stiffness: 210, mass: 0.65 },
                });
                const dy = isActive ? interpolate(wordLift, [0, 1], [4, -2]) : 0;
                const hasLeadSpace = /^\s/.test(tok.text);
                const cleanWord = tok.text.trimStart();

                return (
                  <React.Fragment key={`${tok.fromMs}-${idx}`}>
                    {hasLeadSpace && idx > 0 ? " " : null}
                    <span
                      style={{
                        display: "inline-block",
                        transform: `translateY(${dy.toFixed(2)}px)`,
                        color: isActive
                          ? "#224D8C"
                          : isSpoken
                            ? "#1A1614"
                            : "rgba(26, 22, 20, 0.34)",
                        borderBottom: isActive
                          ? "4px solid #D99B26"
                          : "4px solid transparent",
                        paddingBottom: 1,
                      }}
                    >
                      {cleanWord}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Compact Editorial Citation Strip (strictly above bottom: 210 TikTok chrome) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 6,
          }}
        >
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.GEIST_MONO,
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: "0.16em",
              color: "#224D8C",
            }}
          >
            ROMANS 8:37 · ESV
          </span>
          <span
            style={{
              fontFamily: FOUNDRY_FONTS.NEWSREADER_ITALIC,
              fontSize: 20,
              color: "rgba(26, 22, 20, 0.76)",
            }}
          >
            Your Church · Greek Exegesis
          </span>
        </div>
      </div>

      {/* Optional 9:16 Social UI Safe-Zone Guide Overlay */}
      {showGuides && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 9999 }}
        >
          <rect
            x={68}
            y={140}
            width={width - 204}
            height={height - 350}
            fill="none"
            stroke="#224D8C"
            strokeWidth={2}
            strokeDasharray="10 6"
            opacity={0.75}
          />
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ─── Exported World 10 (Designs #46–#50) Anthology Registry Specs ────────────

export const BROADCAST_DESIGNS: AnthologyDesignSpec[] = [
  {
    id: "BRD-46-Liturgical-Countdown-5Min-QR",
    world: "W10",
    number: 46,
    title: "5-Minute Travertine-to-Dusk Sanctuary Countdown & Auto-Tucking QR",
    component: Brd46LiturgicalCountdown5MinQr,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: 9000,
    fps: FPS,
    defaultProps: { showGuides: false, minutes: 5 },
    calculateMetadata: calculateBrd46Metadata,
  },
  {
    id: "BRD-47-Pentecost-Nations-Bumper-20s",
    world: "W10",
    number: 47,
    title: "Pentecost 20-Second 5-Scene Multilingual TransitionSeries Opener",
    component: Brd47PentecostNationsBumper20s,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: 600,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "BRD-48-Communion-Wine-Ember-Plate",
    world: "W10",
    number: 48,
    title: "Textless Low-Luma Communion Wine & Cedar-Ember Worship Plate",
    component: Brd48CommunionWineEmberPlate,
    width: WALL_W,
    height: WALL_H,
    durationInFrames: 300,
    fps: FPS,
    defaultProps: { showGuides: false, lumaCap: 0.15 },
  },
  {
    id: "BRD-49-ProRes4444-Bilingual-LowerThird",
    world: "W10",
    number: 49,
    title: "1920x1080 ProRes 4444 Alpha Bilingual Scripture & Exegetical Drawer Super",
    component: Brd49ProRes4444BilingualLowerThird,
    width: 1920,
    height: 1080,
    durationInFrames: 240,
    fps: FPS,
    defaultProps: { showGuides: false },
  },
  {
    id: "BRD-50-SplitCam-Greek-Exegesis-Reel",
    world: "W10",
    number: 50,
    title: "1080x1920 Pastor-Cam & Live Morphological Greek Vertical Social Reel",
    component: Brd50SplitCamGreekExegesisReel,
    width: 1080,
    height: 1920,
    durationInFrames: 210,
    fps: FPS,
    defaultProps: { showGuides: false },
    calculateMetadata: calculateBrd50Metadata,
  },
];
