import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio } from "@remotion/media";
import { z } from "zod";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import { TAU, clamp01, easeInOutCubic, easeOutCubic, pr } from "../core/constants";
import {
  ADVENT_HOPE,
  AdventHopeBG,
  HopeBurst,
  HopeScript,
  HopeSparkle,
  StaggerGloock,
  TornRagSheet,
  buildLivingTornEdge,
} from "../library/stages/AdventHopeTheme";
import {
  BUMPER_DURATION_FRAMES,
  sampleBumperAudio,
} from "./adventBumperAudioData";

export const ADVENT_BUMPER_FRAMES = BUMPER_DURATION_FRAMES; // 2700 frames = 90.0s @ 30fps

export const AdventSeriesBumperSchema = z.object({
  showGuides: z.boolean().default(false),
  musicVolume: z.number().min(0).max(1.5).default(1),
});

export type AdventSeriesBumperProps = z.infer<typeof AdventSeriesBumperSchema>;

/** Smooth crossfade window opacity helper (0 -> 1 -> 1 -> 0). */
function windowAlpha(
  frame: number,
  start: number,
  fadeIn: number,
  end: number,
  fadeOut: number
): number {
  if (frame <= start || frame >= end) return 0;
  const aIn = fadeIn > 0 ? easeInOutCubic(clamp01((frame - start) / fadeIn)) : 1;
  const aOut = fadeOut > 0 ? easeInOutCubic(clamp01((end - frame) / fadeOut)) : 1;
  return aIn * aOut;
}

/**
 * Seamlessly feathered series artwork plate (`hope/peace/joy/love/christ/advent-title-1.jpg`)
 * using nested orthogonal soft alpha masks so the Burnt-Orange rag texture melts invisibly
 * into the living animated stage underneath while keeping 100% crisp cream & gold-foil type.
 */
const FeatheredPackPlate: React.FC<{
  src: string;
  boxWidth: number;
  boxHeight: number;
  imgTop: number;
  edgeX?: number;
  edgeY?: number;
  scale?: number;
  opacity?: number;
  glow?: number;
}> = ({
  src,
  boxWidth,
  boxHeight,
  imgTop,
  edgeX = 5.5,
  edgeY = 8.5,
  scale = 1,
  opacity = 1,
  glow = 0.22,
}) => {
  const imgHeight = Math.round(boxWidth * 0.75); // 4:3 natural aspect (1440x1080)
  const maskX = `linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) ${edgeX}%, rgba(0,0,0,1) ${100 - edgeX}%, rgba(0,0,0,0) 100%)`;
  const maskY = `linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) ${edgeY}%, rgba(0,0,0,1) ${100 - edgeY}%, rgba(0,0,0,0) 100%)`;

  return (
    <div
      style={{
        position: "relative",
        width: boxWidth,
        height: boxHeight,
        opacity,
        transform: `scale(${scale.toFixed(4)})`,
        transformOrigin: "center center",
      }}
    >
      {glow > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: "-12% -10%",
            background: `radial-gradient(ellipse 52% 48% at 50% 50%, rgba(246, 226, 168, ${(glow * 0.34).toFixed(3)}) 0%, rgba(217, 70, 26, 0) 74%)`,
            pointerEvents: "none",
          }}
        />
      )}
      <div
        style={{
          width: boxWidth,
          height: boxHeight,
          overflow: "hidden",
          WebkitMaskImage: maskX,
          maskImage: maskX,
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            overflow: "hidden",
            WebkitMaskImage: maskY,
            maskImage: maskY,
          }}
        >
          <Img
            src={staticFile(src)}
            style={{
              position: "absolute",
              left: 0,
              top: imgTop,
              width: boxWidth,
              height: imgHeight,
              objectFit: "cover",
            }}
          />
        </div>
      </div>
    </div>
  );
};

/** Liturgical small-caps gold/terracotta kicker rail inside `<SafeBox>`. */
const LiturgicalKicker: React.FC<{
  label: string;
  onCream?: boolean;
  opacity?: number;
}> = ({ label, onCream = false, opacity = 1 }) => {
  const ink = onCream ? ADVENT_HOPE.TERRACOTTA : ADVENT_HOPE.GOLD_BRIGHT;
  const line = onCream ? "rgba(122, 42, 16, 0.34)" : "rgba(246, 226, 168, 0.42)";
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        opacity,
      }}
    >
      <div style={{ width: 64, height: 1.5, background: line }} />
      <span
        style={{
          font: `600 17px/1 ${ADVENT_HOPE.FONTS.BODY}`,
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          color: ink,
        }}
      >
        {label}
      </span>
      <div style={{ width: 64, height: 1.5, background: line }} />
    </div>
  );
};

/**Rotating audio-reactive tapered golden cathedral rays across the full 1900x700 canvas. */
const GoldenCathedralRays: React.FC<{
  cx: number;
  cy: number;
  rayCount?: number;
  rotationDeg: number;
  reach?: number;
  opacity?: number;
  uidSeed: string;
}> = ({
  cx,
  cy,
  rayCount = 20,
  rotationDeg,
  reach = 1320,
  opacity = 0.45,
  uidSeed,
}) => {
  const { width, height } = useVideoConfig();
  const gradId = `bumper-ray-${uidSeed}`;
  const haloId = `bumper-halo-${uidSeed}`;

  return (
    <svg
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity }}
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={ADVENT_HOPE.GOLD_BRIGHT} stopOpacity={0.55} />
          <stop offset="38%" stopColor={ADVENT_HOPE.GOLD} stopOpacity={0.22} />
          <stop offset="100%" stopColor={ADVENT_HOPE.ORANGE} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={ADVENT_HOPE.GOLD_BRIGHT} stopOpacity={0.44} />
          <stop offset="45%" stopColor={ADVENT_HOPE.GOLD} stopOpacity={0.16} />
          <stop offset="100%" stopColor={ADVENT_HOPE.GOLD} stopOpacity={0} />
        </linearGradient>
      </defs>
      <circle cx={cx} cy={cy} r={460} fill={`url(#${haloId})`} />
      <g transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rotationDeg.toFixed(2)})`}>
        {Array.from({ length: rayCount }, (_, i) => {
          const ang = (i / rayCount) * 360;
          const halfSpread = i % 2 === 0 ? 3.2 : 1.7;
          const len = i % 2 === 0 ? reach : reach * 0.78;
          const y1 = Math.tan((halfSpread * Math.PI) / 180) * len;
          return (
            <polygon
              key={i}
              transform={`rotate(${ang.toFixed(2)})`}
              points={`0,0 ${len.toFixed(1)},${(-y1).toFixed(1)} ${len.toFixed(1)},${y1.toFixed(1)}`}
              fill={`url(#${gradId})`}
            />
          );
        })}
      </g>
    </svg>
  );
};

// ============================================================================
// ACT I (f = 0..540 | 0:00 - 0:18): 400 YEARS OF SILENCE & THE RIFT OF DAWN
// ============================================================================
const CHIME_STRIKES: readonly { frame: number; wireIdx: number }[] = [
  { frame: 25, wireIdx: 1 },
  { frame: 82, wireIdx: 6 },
  { frame: 107, wireIdx: 2 },
  { frame: 136, wireIdx: 5 },
  { frame: 171, wireIdx: 0 },
  { frame: 188, wireIdx: 7 },
  { frame: 231, wireIdx: 3 },
  { frame: 402, wireIdx: 4 },
  { frame: 449, wireIdx: 2 },
];

const Act1SilenceAndRift: React.FC<{ frame: number }> = ({ frame }) => {
  const { width, height, fps } = useVideoConfig();
  const alpha = windowAlpha(frame, -1, 0, 545, 35);
  if (alpha <= 0) return null;

  const audio = sampleBumperAudio(frame);
  const t = frame / 300;
  const wireXs = [105, 200, 295, 385, 1515, 1605, 1700, 1795];

  // Concert bass-drum rift @ f = 242 (8.07s)!
  const riftSpring =
    frame < 240
      ? 0
      : spring({
          frame: frame - 240,
          fps,
          config: { damping: 14, stiffness: 95, mass: 1.0 },
        });
  const peelWide = easeInOutCubic(clamp01((frame - 435) / 95));
  const halfGap = riftSpring * 495 + peelWide * 560; // Opens to ~990px wide for Isaiah 9:2, then full 1900px peel!

  const leftEdge = buildLivingTornEdge(950 - halfGap, -20, 950 - halfGap, height + 20, t, 11, 40, 26);
  const rightEdge =
    halfGap < 1
      ? leftEdge
      : buildLivingTornEdge(950 + halfGap, -20, 950 + halfGap, height + 20, t, 23, 40, 26);

  const leftDarkPoly: [number, number][] =
    halfGap < 1
      ? [
          [-40, -30],
          [width + 40, -30],
          [width + 40, height + 30],
          [-40, height + 30],
        ]
      : [[-40, -30], ...leftEdge, [-40, height + 30]];
  const rightDarkPoly: [number, number][] =
    halfGap < 1
      ? [
          [width + 40, -30],
          [width + 45, -30],
          [width + 45, height + 30],
          [width + 40, height + 30],
        ]
      : [[width + 40, -30], [width + 40, height + 30], ...[...rightEdge].reverse()];

  const beat1Alpha = windowAlpha(frame, 14, 24, 244, 10);
  const beat2Alpha = windowAlpha(frame, 246, 20, 515, 28);

  return (
    <AbsoluteFill style={{ opacity: alpha }}>
      {/* Radiant Burnt-Orange Dawn Core Revealed Inside the Rift */}
      <AdventHopeBG tone="orange" sparkles={16} seed={7}>
        <GoldenCathedralRays
          cx={950}
          cy={350}
          rayCount={22}
          rotationDeg={frame * 0.045}
          reach={1150 + audio.low * 260}
          opacity={0.34 + audio.rms * 0.28}
          uidSeed="act1"
        />
      </AdventHopeBG>

      {/* Deep Roasted-Ember Rag Curtains (Before & Flanking the f=242 Rift) */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="act1-dark-left">
            <path d={`M ${leftDarkPoly.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")} Z`} />
          </clipPath>
          <clipPath id="act1-dark-right">
            <path d={`M ${rightDarkPoly.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")} Z`} />
          </clipPath>
          <radialGradient id="act1-ember-vig" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#6b1b07" stopOpacity={0.86} />
            <stop offset="100%" stopColor="#350b02" stopOpacity={0.95} />
          </radialGradient>
        </defs>

        {["act1-dark-left", "act1-dark-right"].map((cid) => (
          <g key={cid} clipPath={`url(#${cid})`}>
            <image
              href={staticFile("local/advent-hope/advent-title-3.jpg")}
              x={-20}
              y={-220}
              width={width + 40}
              height={height * 1.8}
              preserveAspectRatio="xMidYMid slice"
            />
            <rect x={0} y={0} width={width} height={height} fill="url(#act1-ember-vig)" />
          </g>
        ))}

        {/* Torn Molten-Gold Fiber Lips Along the Rift */}
        {halfGap > 2 && halfGap < 980 && (
          <>
            <path
              d={`M ${leftEdge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")}`}
              stroke={ADVENT_HOPE.GOLD_BRIGHT}
              strokeWidth={4.2}
              fill="none"
              opacity={0.92}
            />
            <path
              d={`M ${rightEdge.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L ")}`}
              stroke={ADVENT_HOPE.GOLD_BRIGHT}
              strokeWidth={4.2}
              fill="none"
              opacity={0.92}
            />
          </>
        )}

        {/* 8 Audio-Synchronized Vertical Cathedral Chime Wires in Outer Wings */}
        {wireXs.map((wx, wi) => {
          let pluckAmp = 0;
          let ringProg = -1;
          for (const strike of CHIME_STRIKES) {
            if (strike.wireIdx === wi && frame >= strike.frame) {
              const dt = frame - strike.frame;
              pluckAmp += 14 * Math.exp(-dt * 0.065) * Math.sin(dt * 0.92);
              if (dt < 54) ringProg = dt / 54;
            }
          }
          const pts = Array.from({ length: 25 }, (_, si) => {
            const sy = (si / 24) * height;
            const env = Math.sin((si / 24) * Math.PI);
            return `${(wx + pluckAmp * env).toFixed(1)},${sy.toFixed(1)}`;
          }).join(" L ");
          const nodeY = 175 + (wi % 4) * 110;

          return (
            <g key={wi} opacity={1 - peelWide * 0.7}>
              <path
                d={`M ${pts}`}
                stroke={ADVENT_HOPE.GOLD}
                strokeWidth={Math.abs(pluckAmp) > 0.8 ? 2.4 : 1.2}
                fill="none"
                opacity={0.38 + Math.min(0.55, Math.abs(pluckAmp) * 0.06)}
              />
              <HopeSparkle
                x={wx + pluckAmp * 0.7}
                y={nodeY}
                r={9 + Math.abs(pluckAmp) * 1.1}
                o={0.42 + Math.min(0.58, Math.abs(pluckAmp) * 0.08)}
                color={ADVENT_HOPE.GOLD_BRIGHT}
              />
              {ringProg >= 0 && (
                <circle
                  cx={wx}
                  cy={nodeY}
                  r={12 + ringProg * 125}
                  stroke={ADVENT_HOPE.GOLD_BRIGHT}
                  strokeWidth={2 * (1 - ringProg)}
                  fill="none"
                  opacity={(1 - ringProg) * 0.72}
                />
              )}
            </g>
          );
        })}

        {/* Concert Bass-Drum Impact Sparkle Burst @ f = 242 */}
        <HopeBurst x={950} y={350} at={242} n={24} spread={420} color={ADVENT_HOPE.GOLD_BRIGHT} />
      </svg>

      {/* SafeBox Narrative Typography */}
      <SafeBox>
        {beat1Alpha > 0.01 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 18,
              opacity: beat1Alpha,
              textAlign: "center",
            }}
          >
            <LiturgicalKicker label="Four Hundred Years of Silence" />
            <div
              style={{
                font: `400 66px/1.1 ${ADVENT_HOPE.FONTS.DISPLAY}`,
                color: ADVENT_HOPE.CREAM,
                letterSpacing: "-0.01em",
                maxWidth: 920,
              }}
            >
              A weary world waiting in the night.
            </div>
            <HopeScript size={64} delay={34} duration={36}>
              O Come, O Come, Emmanuel
            </HopeScript>
          </div>
        )}

        {beat2Alpha > 0.01 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 20,
              opacity: beat2Alpha,
              textAlign: "center",
            }}
          >
            <LiturgicalKicker label="Isaiah 9 : 2  ·  The Dawn Breaks" />
            <div
              style={{
                font: `400 64px/1.12 ${ADVENT_HOPE.FONTS.DISPLAY}`,
                color: ADVENT_HOPE.CREAM,
                maxWidth: 940,
                textShadow: "0 4px 18px rgba(90, 20, 4, 0.36)",
              }}
            >
              The people who walked in darkness
              <br />
              have seen a{" "}
              <span style={{ color: ADVENT_HOPE.GOLD_BRIGHT, fontStyle: "italic" }}>
                great light.
              </span>
            </div>
            <HopeScript size={62} delay={262} duration={32}>
              The promise is already in motion
            </HopeScript>
          </div>
        )}
      </SafeBox>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT II (f = 510..1080 | 0:17 - 0:36): WEEK 1 — HOPE ("A thrill of HOPE")
// ============================================================================
const Act2Hope: React.FC<{ frame: number }> = ({ frame }) => {
  const { width, height } = useVideoConfig();
  const alpha = windowAlpha(frame, 510, 32, 1080, 30);
  if (alpha <= 0) return null;

  const localF = frame - 510;
  const audio = sampleBumperAudio(frame);
  const t = frame / 240;

  // Breathing Warm Cream torn scroll wings framing the Burnt-Orange center sanctuary
  const wingSlide = easeOutCubic(clamp01(localF / 42));
  const wingDriftY = Math.sin(TAU * (localF / 180)) * 22;
  const leftWingX = -40 + wingSlide * 355;
  const rightWingX = width + 40 - wingSlide * 355;

  const leftTear = buildLivingTornEdge(leftWingX, -30 + wingDriftY, leftWingX - 28, height + 30 + wingDriftY, t, 31, 38, 22);
  const rightTear = buildLivingTornEdge(rightWingX - 28, -30 - wingDriftY, rightWingX, height + 30 - wingDriftY, t, 47, 38, 22);

  const beatA = windowAlpha(frame, 535, 24, 836, 22);
  const beatB = windowAlpha(frame, 824, 24, 1072, 24);
  const plateScale = 0.94 + 0.06 * easeOutCubic(clamp01((frame - 824) / 48)) + audio.rms * 0.015;

  return (
    <AbsoluteFill style={{ opacity: alpha }}>
      <AdventHopeBG tone="orange" sparkles={18} seed={19}>
        <GoldenCathedralRays
          cx={950}
          cy={590}
          rayCount={24}
          rotationDeg={-12 + localF * 0.055}
          reach={1380 + audio.rms * 240}
          opacity={0.32 + audio.rms * 0.34}
          uidSeed="act2"
        />

        {/* Astrolabe Dawn Rings in Center & Wings */}
        <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {[320, 470, 640].map((rad, ri) => (
            <circle
              key={ri}
              cx={950}
              cy={610}
              r={rad + audio.rms * 14}
              stroke={ADVENT_HOPE.GOLD_BRIGHT}
              strokeWidth={ri === 1 ? 1.8 : 1.1}
              strokeDasharray={ri === 1 ? "10 8" : undefined}
              fill="none"
              opacity={0.22 + audio.high * 0.18}
            />
          ))}
          <HopeBurst x={610} y={240} at={842} n={16} spread={250} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={1290} y={240} at={879} n={18} spread={270} color={ADVENT_HOPE.GOLD_BRIGHT} />
        </svg>

        <TornRagSheet
          tone="cream"
          poly={[[-50, -40], ...leftTear, [-50, height + 40]]}
          tornEdges={[leftTear]}
        />
        <TornRagSheet
          tone="cream"
          poly={[[width + 50, -40], [width + 50, height + 40], ...[...rightTear].reverse()]}
          tornEdges={[rightTear]}
        />

        <SafeBox>
          {beatA > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 18,
                opacity: beatA,
                textAlign: "center",
              }}
            >
              <LiturgicalKicker label="Week One  ·  The Promise Spoken" />
              <StaggerGloock
                word="HOPE RISES"
                size={112}
                color={ADVENT_HOPE.CREAM}
                seed={12}
                delay={542}
                staggerAmt={0.14}
              />
              <div
                style={{
                  font: `500 34px/1.3 ${ADVENT_HOPE.FONTS.BODY}`,
                  color: ADVENT_HOPE.CREAM,
                  maxWidth: 820,
                }}
              >
                God finishes the story He starts — from the garden promise to all things made new.
              </div>
              <HopeScript size={60} delay={562} duration={30}>
                Revelation 22 : 20 — Surely I am coming soon
              </HopeScript>
            </div>
          )}

          {beatB > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                opacity: beatB,
              }}
            >
              <LiturgicalKicker label="Advent Movement I  ·  Revelation 22 : 20" />
              <FeatheredPackPlate
                src="local/advent-hope/hope-title-1.jpg"
                boxWidth={790}
                boxHeight={390}
                imgTop={-98}
                scale={plateScale}
                glow={0.28 + audio.rms * 0.35}
              />
              <div
                style={{
                  font: `600 18px/1 ${ADVENT_HOPE.FONTS.BODY}`,
                  letterSpacing: "0.24em",
                  textTransform: "uppercase",
                  color: ADVENT_HOPE.GOLD_BRIGHT,
                  opacity: 0.9,
                }}
              >
                The Weary World Rejoices
              </div>
            </div>
          )}
        </SafeBox>
      </AdventHopeBG>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT III (f = 1050..1485 | 0:35 - 0:49.5): WEEK 2 — PEACE ("PEACE on earth")
// ============================================================================
const Act3Peace: React.FC<{ frame: number }> = ({ frame }) => {
  const { width, height } = useVideoConfig();
  const alpha = windowAlpha(frame, 1050, 30, 1485, 28);
  if (alpha <= 0) return null;

  const localF = frame - 1050;
  const audio = sampleBumperAudio(frame);
  const t = frame / 240;

  // Beat A on unbroken Warm Cream sanctuary; at f=1285 Warm Cream curtains tear & part outward to reveal Burnt-Orange PEACE hero!
  const curtainOpen = easeInOutCubic(clamp01((frame - 1285) / 42));
  const leftCurtainX = 950 - curtainOpen * 640; // 950 -> 310 (open wing!)
  const rightCurtainX = 950 + curtainOpen * 640; // 950 -> 1590

  const leftCurtainEdge = buildLivingTornEdge(leftCurtainX, -30, leftCurtainX, height + 30, t, 61, 36, 20);
  const rightCurtainEdge =
    curtainOpen < 0.01
      ? leftCurtainEdge
      : buildLivingTornEdge(rightCurtainX, -30, rightCurtainX, height + 30, t, 73, 36, 20);

  // Six courses of dividing masonry blocks sliding outward into the wings
  const wallPart = easeOutCubic(clamp01((localF - 12) / 70));
  const beatA = windowAlpha(frame, 1074, 22, 1300, 18);
  const beatB = windowAlpha(frame, 1296, 24, 1478, 22);

  return (
    <AbsoluteFill style={{ opacity: alpha }}>
      <AdventHopeBG tone="orange" sparkles={16} seed={37}>
        {/* Warm Cream Parting Sanctuary Sheets */}
        {curtainOpen < 0.01 ? (
          <TornRagSheet
            tone="cream"
            poly={[
              [-50, -40],
              [width + 50, -40],
              [width + 50, height + 40],
              [-50, height + 40],
            ]}
            shadowOpacity={0}
          />
        ) : (
          <>
            <TornRagSheet
              tone="cream"
              poly={[[-50, -40], ...leftCurtainEdge, [-50, height + 40]]}
              tornEdges={[leftCurtainEdge]}
            />
            <TornRagSheet
              tone="cream"
              poly={[[width + 50, -40], [width + 50, height + 40], ...[...rightCurtainEdge].reverse()]}
              tornEdges={[rightCurtainEdge]}
            />
          </>
        )}

        {/* Parting Terracotta Masonry Blocks & Golden Suture Threads Across Full 1900px Span */}
        <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {Array.from({ length: 6 }, (_, row) => {
            const ry = 56 + row * 102;
            const slide = 210 + wallPart * (165 + (row % 2) * 38);
            const lx = 380 - slide;
            const rx = width - 380 + slide - 220;
            const blockColor = curtainOpen > 0.5 ? ADVENT_HOPE.TERRACOTTA_DEEP : ADVENT_HOPE.ORANGE;
            return (
              <g key={row} opacity={0.28}>
                <rect x={lx} y={ry} width={220} height={74} rx={4} fill={blockColor} stroke={ADVENT_HOPE.GOLD} strokeWidth={1.4} />
                <rect x={rx} y={ry} width={220} height={74} rx={4} fill={blockColor} stroke={ADVENT_HOPE.GOLD} strokeWidth={1.4} />
              </g>
            );
          })}

          {/* 5 Golden Suture Filaments Weaving Left & Right Together */}
          {Array.from({ length: 5 }, (_, si) => {
            const baseY = 135 + si * 108;
            const amp = 14 + audio.rms * 18;
            const phase = localF * 0.055 + si * 1.1;
            const d = Array.from({ length: 39 }, (_, xi) => {
              const px = (xi / 38) * width;
              const py = baseY + Math.sin((xi / 38) * TAU * 2 + phase) * amp;
              return `${xi === 0 ? "M" : "L"} ${px.toFixed(1)},${py.toFixed(1)}`;
            }).join(" ");
            return (
              <path
                key={si}
                d={d}
                stroke={curtainOpen > 0.5 ? ADVENT_HOPE.GOLD_BRIGHT : ADVENT_HOPE.GOLD_DEEP}
                strokeWidth={1.6}
                fill="none"
                opacity={0.26 + curtainOpen * 0.16}
              />
            );
          })}

          <HopeBurst x={950} y={350} at={1304} n={20} spread={340} color={ADVENT_HOPE.GOLD_BRIGHT} />
        </svg>

        <SafeBox>
          {beatA > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 18,
                opacity: beatA,
                textAlign: "center",
              }}
            >
              <LiturgicalKicker label="Week Two  ·  Ephesians 2 : 14" onCream />
              <div
                style={{
                  font: `400 72px/1.06 ${ADVENT_HOPE.FONTS.DISPLAY}`,
                  color: ADVENT_HOPE.TERRACOTTA,
                  maxWidth: 920,
                }}
              >
                Every dividing wall
                <br />
                torn down in Christ.
              </div>
              <HopeScript size={64} delay={1092} duration={30} onCream>
                For He Himself is our peace
              </HopeScript>
            </div>
          )}

          {beatB > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                opacity: beatB,
              }}
            >
              <LiturgicalKicker label="Advent Movement II  ·  Ephesians 2 : 14" />
              <FeatheredPackPlate
                src="local/advent-hope/peace-title-1.jpg"
                boxWidth={810}
                boxHeight={390}
                imgTop={-106}
                scale={0.95 + 0.05 * easeOutCubic(clamp01((frame - 1296) / 42)) + audio.rms * 0.015}
                glow={0.3 + audio.rms * 0.3}
              />
              <div
                style={{
                  font: `600 18px/1 ${ADVENT_HOPE.FONTS.BODY}`,
                  letterSpacing: "0.24em",
                  textTransform: "uppercase",
                  color: ADVENT_HOPE.GOLD_BRIGHT,
                }}
              >
                No More Hostility  ·  Reconciled to God
              </div>
            </div>
          )}
        </SafeBox>
      </AdventHopeBG>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT IV (f = 1465..1875 | 0:48.8 - 1:02.5): WEEK 3 — JOY ("JOY to the world")
// ============================================================================
const Act4Joy: React.FC<{ frame: number }> = ({ frame }) => {
  const { width, height } = useVideoConfig();
  const alpha = windowAlpha(frame, 1465, 26, 1875, 26);
  if (alpha <= 0) return null;

  const localF = frame - 1465;
  const audio = sampleBumperAudio(frame);
  const t = frame / 210;

  // Up-and-down breathing Top & Bottom Torn Cream Borders (strictly outside SafeBox y in [70, 630])
  const borderWave = Math.sin(TAU * (localF / 120)) * 12;
  const topY = 40 + borderWave;
  const botY = height - 40 - borderWave;
  const topTear = buildLivingTornEdge(-30, topY, width + 30, topY, t, 89, 52, 16);
  const botTear = buildLivingTornEdge(width + 30, botY, -30, botY, t, 97, 52, 16);

  const beatA = windowAlpha(frame, 1482, 20, 1650, 18);
  const beatB = windowAlpha(frame, 1642, 22, 1868, 22);

  return (
    <AbsoluteFill style={{ opacity: alpha }}>
      <AdventHopeBG tone="orange" sparkles={22} seed={53}>
        {/* Flowing 4-Strand Golden Calligraphic Garlands + Audio Brass Crest Star Bursts */}
        <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {[0, 1, 2, 3].map((ri) => {
            const cy = ri < 2 ? 128 + ri * 44 : 528 + (ri - 2) * 44;
            const amp = 24 + ri * 5 + audio.rms * 22;
            const ph = localF * 0.075 + ri * 1.35;
            const pts = Array.from({ length: 45 }, (_, xi) => {
              const px = (xi / 44) * width;
              const py = cy + Math.sin((xi / 44) * TAU * 2.2 + ph) * amp;
              return `${xi === 0 ? "M" : "L"} ${px.toFixed(1)},${py.toFixed(1)}`;
            }).join(" ");
            return (
              <path
                key={ri}
                d={pts}
                stroke={ri % 2 === 0 ? ADVENT_HOPE.GOLD_BRIGHT : ADVENT_HOPE.CREAM}
                strokeWidth={ri % 2 === 0 ? 2.6 : 1.5}
                fill="none"
                opacity={ri % 2 === 0 ? 0.48 : 0.28}
              />
            );
          })}

          {/* Synchronized to Real Symphonic Brass Crests: f=1519, 1623, 1699, 1803 */}
          <HopeBurst x={310} y={240} at={1519} n={18} spread={250} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={1590} y={240} at={1519} n={18} spread={250} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={950} y={340} at={1623} n={20} spread={330} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={290} y={450} at={1699} n={16} spread={230} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={1610} y={450} at={1803} n={18} spread={250} color={ADVENT_HOPE.GOLD_BRIGHT} />

          {/* Dancing Wing Constellations of 12 Diamond Stars (Strictly Outside SafeBox) */}
          {beatB > 0.02 &&
            Array.from({ length: 12 }, (_, si) => {
              const isLeft = si < 6;
              const idx = si % 6;
              const ang = (idx / 6) * TAU + localF * (isLeft ? 0.022 : -0.022);
              const cx = isLeft ? 235 : width - 235;
              const sx = cx + Math.cos(ang) * 125;
              const sy = 350 + Math.sin(ang) * 185;
              return (
                <HopeSparkle
                  key={si}
                  x={sx}
                  y={sy}
                  r={13 + (si % 3) * 6 + audio.rms * 10}
                  o={beatB * (0.52 + 0.42 * Math.sin(localF * 0.15 + si))}
                  rot={localF * 0.8}
                  color={ADVENT_HOPE.GOLD_BRIGHT}
                />
              );
            })}
        </svg>

        <TornRagSheet
          tone="cream"
          poly={[[-40, -30], [width + 40, -30], ...[...topTear].reverse()]}
          tornEdges={[topTear]}
        />
        <TornRagSheet
          tone="cream"
          poly={[...botTear, [-40, height + 30], [width + 40, height + 30]]}
          tornEdges={[botTear]}
        />

        <SafeBox>
          {beatA > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 18,
                opacity: beatA,
                textAlign: "center",
              }}
            >
              <LiturgicalKicker label="Week Three  ·  Luke 2 : 10" />
              <StaggerGloock
                word="GREAT JOY"
                size={118}
                color={ADVENT_HOPE.CREAM}
                seed={41}
                delay={1488}
                dropPhysics
                staggerAmt={0.18}
              />
              <div
                style={{
                  font: `500 34px/1.28 ${ADVENT_HOPE.FONTS.BODY}`,
                  color: ADVENT_HOPE.CREAM,
                  maxWidth: 820,
                }}
              >
                Behold, I bring you good news of great joy that will be for all the people.
              </div>
              <HopeScript size={62} delay={1512} duration={28}>
                Heaven and nature sing
              </HopeScript>
            </div>
          )}

          {beatB > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                opacity: beatB,
              }}
            >
              <LiturgicalKicker label="Advent Movement III  ·  Luke 2 : 10" />
              <FeatheredPackPlate
                src="local/advent-hope/joy-title-1.jpg"
                boxWidth={770}
                boxHeight={395}
                imgTop={-94}
                scale={0.94 + 0.06 * easeOutCubic(clamp01((frame - 1642) / 40)) + audio.rms * 0.018}
                glow={0.32 + audio.rms * 0.36}
              />
              <div
                style={{
                  font: `600 18px/1 ${ADVENT_HOPE.FONTS.BODY}`,
                  letterSpacing: "0.24em",
                  textTransform: "uppercase",
                  color: ADVENT_HOPE.GOLD_BRIGHT,
                }}
              >
                Let Every Heart Prepare Him Room
              </div>
            </div>
          )}
        </SafeBox>
      </AdventHopeBG>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT V (f = 1855..2215 | 1:01.8 - 1:13.8): WEEK 4 — LOVE ("His law is LOVE")
// ============================================================================
const Act5Love: React.FC<{ frame: number }> = ({ frame }) => {
  const { width, height } = useVideoConfig();
  const alpha = windowAlpha(frame, 1855, 26, 2215, 24);
  if (alpha <= 0) return null;

  const localF = frame - 1855;
  const audio = sampleBumperAudio(frame);
  const t = frame / 240;

  // Ascending brass staircase intensity (f = 1917 -> 2185 climbs steadily toward climax!)
  const climb = clamp01((frame - 1900) / 290);
  const wingBreath = Math.sin(TAU * (localF / 150)) * 16;
  const leftAlcove = buildLivingTornEdge(325 + wingBreath, -20, 255 - wingBreath, height + 20, t, 103, 38, 22);
  const rightAlcove = buildLivingTornEdge(width - 255 + wingBreath, -20, width - 325 - wingBreath, height + 20, t, 113, 38, 22);

  const beatA = windowAlpha(frame, 1874, 20, 2040, 18);
  const beatB = windowAlpha(frame, 2032, 22, 2208, 18);

  return (
    <AbsoluteFill style={{ opacity: alpha }}>
      <AdventHopeBG tone="orange" sparkles={20} seed={71}>
        <GoldenCathedralRays
          cx={950}
          cy={64}
          rayCount={20}
          rotationDeg={90 + Math.sin(localF * 0.02) * 8}
          reach={980 + climb * 460 + audio.high * 180}
          opacity={0.3 + climb * 0.28 + audio.onset * 0.16}
          uidSeed="act5"
        />

        {/* Bethlehem Star Crown, Rising Candlelight Embers & Golden X-Cradle Manger */}
        <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <defs>
            <linearGradient id="act5-star-cone" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor={ADVENT_HOPE.GOLD_BRIGHT} stopOpacity={0.36 + climb * 0.22} />
              <stop offset="100%" stopColor={ADVENT_HOPE.ORANGE} stopOpacity={0} />
            </linearGradient>
          </defs>
          <polygon
            points={`950,64 ${610 - climb * 160},700 ${1290 + climb * 160},700`}
            fill="url(#act5-star-cone)"
          />

          {/* 26 Rising Warm Golden Candlelight Embers */}
          {Array.from({ length: 26 }, (_, ei) => {
            const ex =
              ei % 2 === 0
                ? 330 + pr(ei * 11 + 5) * 220
                : width - 330 - pr(ei * 11 + 5) * 220;
            const speed = 1.2 + pr(ei * 7 + 3) * 1.6;
            const ey = ((height + 40 - ((localF * speed + pr(ei * 19) * height) % (height + 80))) + height + 80) % (height + 80) - 40;
            const sway = Math.sin(localF * 0.05 + ei) * 16;
            return (
              <circle
                key={ei}
                cx={ex + sway}
                cy={ey}
                r={2.2 + pr(ei * 3) * 3.4}
                fill={ADVENT_HOPE.GOLD_BRIGHT}
                opacity={0.35 + 0.45 * Math.sin((ey / height) * Math.PI)}
              />
            );
          })}

          {/* Blazing 8-Point Star of Bethlehem at Top Threshold (y = 54) */}
          <HopeSparkle
            x={950}
            y={54}
            r={34 + climb * 18 + audio.high * 14}
            o={0.94}
            rot={0}
            color={ADVENT_HOPE.GOLD_BRIGHT}
          />
          <HopeSparkle
            x={950}
            y={54}
            r={20 + climb * 12}
            o={0.78}
            rot={45}
            color={ADVENT_HOPE.CREAM}
          />

          {/* Delicate Golden X-Legged Manger Cradle at Bottom Threshold (y = 656, outside SafeBox) */}
          <g transform="translate(950 658)" opacity={0.85}>
            <line x1={-54} y1={-16} x2={54} y2={22} stroke={ADVENT_HOPE.GOLD_BRIGHT} strokeWidth={3.2} strokeLinecap="round" />
            <line x1={54} y1={-16} x2={-54} y2={22} stroke={ADVENT_HOPE.GOLD_BRIGHT} strokeWidth={3.2} strokeLinecap="round" />
            <path d="M -66,-18 Q 0,4 66,-18" stroke={ADVENT_HOPE.CREAM} strokeWidth={2.6} fill="none" />
          </g>

          <HopeBurst x={950} y={54} at={1931} n={16} spread={220} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={950} y={54} at={2070} n={18} spread={260} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={950} y={350} at={2185} n={22} spread={360} color={ADVENT_HOPE.GOLD_BRIGHT} />
        </svg>

        <TornRagSheet
          tone="cream"
          poly={[[-50, -40], ...leftAlcove, [-50, height + 40]]}
          tornEdges={[leftAlcove]}
        />
        <TornRagSheet
          tone="cream"
          poly={[[width + 50, -40], [width + 50, height + 40], ...[...rightAlcove].reverse()]}
          tornEdges={[rightAlcove]}
        />

        <SafeBox>
          {beatA > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 18,
                opacity: beatA,
                textAlign: "center",
              }}
            >
              <LiturgicalKicker label="Week Four  ·  John 1 : 14" />
              <div
                style={{
                  font: `400 72px/1.08 ${ADVENT_HOPE.FONTS.DISPLAY}`,
                  color: ADVENT_HOPE.CREAM,
                  maxWidth: 920,
                }}
              >
                And the Word became flesh
                <br />
                and dwelt among us.
              </div>
              <HopeScript size={64} delay={1890} duration={28}>
                Emmanuel — God with us
              </HopeScript>
            </div>
          )}

          {beatB > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                opacity: beatB,
              }}
            >
              <LiturgicalKicker label="Advent Movement IV  ·  John 1 : 14" />
              <FeatheredPackPlate
                src="local/advent-hope/love-title-1.jpg"
                boxWidth={790}
                boxHeight={390}
                imgTop={-98}
                scale={0.95 + 0.05 * easeOutCubic(clamp01((frame - 2032) / 40)) + climb * 0.02}
                glow={0.34 + climb * 0.36}
              />
              <div
                style={{
                  font: `600 18px/1 ${ADVENT_HOPE.FONTS.BODY}`,
                  letterSpacing: "0.24em",
                  textTransform: "uppercase",
                  color: ADVENT_HOPE.GOLD_BRIGHT,
                }}
              >
                Full of Grace and Truth
              </div>
            </div>
          )}
        </SafeBox>
      </AdventHopeBG>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT VI (f = 2195..2700 | 1:13.2 - 1:30.0): GRAND CATHEDRAL CLIMAX — CHRIST & ADVENT
// ============================================================================
const Act6GrandFinale: React.FC<{ frame: number }> = ({ frame }) => {
  const { width, height } = useVideoConfig();
  const alpha = windowAlpha(frame, 2195, 25, 2705, 0); // Holds cleanly to exact frame 2700!
  if (alpha <= 0) return null;

  const localF = frame - 2195;
  const audio = sampleBumperAudio(frame);
  const t = frame / 260;

  // Gentle breathing top & bottom Warm Cream torn borders framing the full 1900x700 wall
  // Softly settle as the final chord decays after f = 2580 (86.0s)
  const settle = 1 - 0.65 * easeInOutCubic(clamp01((frame - 2570) / 110));
  const wave = Math.sin(TAU * (localF / 160)) * 9 * settle;
  const topEdge = buildLivingTornEdge(-30, 38 + wave, width + 30, 38 - wave, t, 131, 54, 15);
  const botEdge = buildLivingTornEdge(width + 30, height - 38 - wave, -30, height - 38 + wave, t, 149, 54, 15);

  // Stage VI-A (f = 2210..2392): CHRIST — the Savior is born (hits full symphonic eruption @ f = 2220!)
  // Stage VI-B (f = 2380..2700): ADVENT — a season of expectation (locks onto monumental final chord @ f = 2415..2700!)
  const christAlpha = windowAlpha(frame, 2208, 16, 2394, 24);
  const adventAlpha = easeInOutCubic(clamp01((frame - 2376) / 34));

  return (
    <AbsoluteFill style={{ opacity: alpha }}>
      <AdventHopeBG tone="orange" sparkles={26} seed={99}>
        <GoldenCathedralRays
          cx={950}
          cy={350}
          rayCount={28}
          rotationDeg={localF * 0.042}
          reach={1460 + audio.rms * 280}
          opacity={0.34 + audio.rms * 0.34}
          uidSeed="act6"
        />

        {/* Grand Symphonic Climax Starbursts (@ f = 2220, 2287, 2415, 2494) & Wing Filigree */}
        <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <HopeBurst x={950} y={350} at={2220} n={30} spread={540} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={340} y={240} at={2287} n={18} spread={270} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={1560} y={240} at={2287} n={18} spread={270} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={950} y={350} at={2392} n={26} spread={480} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={280} y={350} at={2494} n={16} spread={240} color={ADVENT_HOPE.GOLD_BRIGHT} />
          <HopeBurst x={1620} y={350} at={2494} n={16} spread={240} color={ADVENT_HOPE.GOLD_BRIGHT} />

          {/* Flanking Sacred Gold Medallion Stars in Outer Wings (x = 215 & x = 1685) */}
          {[215, 1685].map((wx, wi) => (
            <g key={wi} transform={`translate(${wx} 350)`} opacity={0.78}>
              <circle r={88 + audio.rms * 10} stroke={ADVENT_HOPE.GOLD} strokeWidth={1.3} fill="none" opacity={0.45} />
              <circle
                r={114 + audio.rms * 14}
                stroke={ADVENT_HOPE.GOLD_BRIGHT}
                strokeWidth={1}
                strokeDasharray="6 8"
                fill="none"
                opacity={0.35}
              />
              <HopeSparkle
                x={0}
                y={0}
                r={36 + audio.rms * 16}
                o={0.85}
                rot={localF * (wi === 0 ? 0.35 : -0.35)}
                color={ADVENT_HOPE.GOLD_BRIGHT}
              />
            </g>
          ))}
        </svg>

        <TornRagSheet
          tone="cream"
          poly={[[-40, -30], [width + 40, -30], ...[...topEdge].reverse()]}
          tornEdges={[topEdge]}
        />
        <TornRagSheet
          tone="cream"
          poly={[...botEdge, [-40, height + 30], [width + 40, height + 30]]}
          tornEdges={[botEdge]}
        />

        <SafeBox>
          {/* Stage VI-A: CHRIST — the Savior is born */}
          {christAlpha > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                opacity: christAlpha,
              }}
            >
              <LiturgicalKicker label="Rejoice! Rejoice!  ·  Emmanuel Has Come" />
              <FeatheredPackPlate
                src="local/advent-hope/christ-title-1.jpg"
                boxWidth={840}
                boxHeight={405}
                imgTop={-112}
                scale={0.93 + 0.07 * easeOutCubic(clamp01((frame - 2208) / 38)) + audio.rms * 0.02}
                glow={0.44 + audio.rms * 0.36}
              />
              <div
                style={{
                  font: `600 18px/1 ${ADVENT_HOPE.FONTS.BODY}`,
                  letterSpacing: "0.26em",
                  textTransform: "uppercase",
                  color: ADVENT_HOPE.GOLD_BRIGHT,
                }}
              >
                The Hopes and Fears of All the Years Are Met in Thee
              </div>
            </div>
          )}

          {/* Stage VI-B: ADVENT — Master Series Title Lockup (Holds serenely through 1:30.0) */}
          {adventAlpha > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                opacity: adventAlpha,
              }}
            >
              <FeatheredPackPlate
                src="local/advent-hope/advent-title-1.jpg"
                boxWidth={940}
                boxHeight={486}
                imgTop={-30}
                edgeX={3.2}
                edgeY={5.0}
                scale={0.96 + 0.04 * easeOutCubic(clamp01((frame - 2376) / 56)) + audio.rms * 0.01}
                glow={0.32 + audio.rms * 0.28}
              />
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 22,
                  marginTop: 2,
                }}
              >
                <div style={{ width: 72, height: 1.4, background: "rgba(246, 226, 168, 0.45)" }} />
                <span
                  style={{
                    font: `600 17px/1 ${ADVENT_HOPE.FONTS.BODY}`,
                    letterSpacing: "0.32em",
                    textTransform: "uppercase",
                    color: ADVENT_HOPE.GOLD_BRIGHT,
                  }}
                >
                  Hope  ·  Peace  ·  Joy  ·  Love  ·  Christ
                </span>
                <div style={{ width: 72, height: 1.4, background: "rgba(246, 226, 168, 0.45)" }} />
              </div>
            </div>
          )}
        </SafeBox>
      </AdventHopeBG>
    </AbsoluteFill>
  );
};

// ============================================================================
// MASTER 1:30 (2,700-FRAME @ 30FPS) SERIES BUMPER COMPOSITION
// ============================================================================
export const AdventSeriesBumper90s: React.FC<AdventSeriesBumperProps> = ({
  showGuides = false,
  musicVolume = 1,
}) => {
  const frame = useCurrentFrame();
  const safe = useSafeBox();

  return (
    <AbsoluteFill style={{ backgroundColor: ADVENT_HOPE.ORANGE, overflow: "hidden" }}>
      {/* Mastered 90.0s Public-Domain Symphonic Score ("O Come, O Come, Emmanuel" — U.S. Army Band) */}
      <Audio
        src={staticFile("local/advent-hope/advent-bumper-score-90s.mp3")}
        volume={musicVolume}
      />

      <Act1SilenceAndRift frame={frame} />
      <Act2Hope frame={frame} />
      <Act3Peace frame={frame} />
      <Act4Joy frame={frame} />
      <Act5Love frame={frame} />
      <Act6GrandFinale frame={frame} />

      {showGuides && (
        <div
          style={{
            position: "absolute",
            left: safe.left,
            top: safe.top,
            width: safe.width,
            height: safe.height,
            border: "2px dashed rgba(246, 226, 168, 0.75)",
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
