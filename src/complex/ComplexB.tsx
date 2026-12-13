import React, { useEffect, useRef } from "react";
import { AbsoluteFill, Img, interpolate, staticFile } from "remotion";
import { AdventBackdrop, ADVENT_COLORS } from "../core/AdventBackdrop";
import { FONTS } from "../core/fonts";
import { SafeBox } from "../core/SafeBox";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
  PaperPrintOverlay,
  TornPaperSheet,
} from "../core/Materials";
import { ParticleWings, ShaderStage } from "../core/WebGLStage";
import {
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  pr,
  useTimeline,
} from "../core/constants";
import {
  BAPTISM_CAUSTICS_SHADER,
  NEBULA_DEEP_SKY,
  STAINED_GLASS_SHADER,
} from "./shaders";

const actEnvelope = (
  frame: number,
  enter: number,
  exit: number | null,
  fadeIn = 26,
  fadeOut = 24
): number => {
  const inP = easeOutCubic((frame - enter) / fadeIn);
  if (exit === null) return inP;
  const outP = 1 - easeInOutCubic((frame - (exit - fadeOut)) / fadeOut);
  return clamp01(Math.min(inP, outP));
};

/**
 * X06 — Cathedral Stained Glass Mosaic + Sweeping Volumetric Sunbeam (30s / 900f)
 * WebGL2 jewel-toned glass facets with lead cames & moving diagonal sunlight,
 * paired with a dark-velvet sanctuary panel and self-drawing Gothic borders (Psalm 19).
 */
export const X06_StainedGlassCathedral: React.FC = () => {
  const { frame } = useTimeline();
  const frameDraw = easeOutExpo((frame - 6) / 56);
  const b1 = actEnvelope(frame, 20, 290, 32, 26);
  const b2 = actEnvelope(frame, 290, 560, 32, 26);
  const b3 = actEnvelope(frame, 560, null, 38, 0);

  return (
    <AbsoluteFill style={{ background: "#09080c", overflow: "hidden" }}>
      <ShaderStage fragmentShader={STAINED_GLASS_SHADER} />

      {/* Subtle golden sunbeam dust floating in front of the glass */}
      <ParticleWings count={95} color="255, 232, 174" wingsOnly maxRadius={6} opacity={0.46} seed={606} />

      <SafeBox>
        <div
          style={{
            position: "relative",
            width: 970,
            height: 460,
            borderRadius: 16,
            background:
              "linear-gradient(160deg, rgba(14, 12, 18, 0.86) 0%, rgba(18, 15, 22, 0.90) 100%)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            boxShadow: "0 32px 72px rgba(0, 0, 0, 0.68)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "40px 64px",
            boxSizing: "border-box",
          }}
        >
          {/* Self-drawing double Gothic hairline border */}
          <svg
            width={970}
            height={460}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            <DrawPath
              d="M 18 18 L 952 18 L 952 442 L 18 442 Z"
              progress={frameDraw}
              stroke="#e5bd70"
              strokeWidth={1.6}
              opacity={0.78}
              spark
            />
            <DrawPath
              d="M 28 28 L 942 28 L 942 432 L 28 432 Z"
              progress={easeOutExpo((frame - 18) / 56)}
              stroke="#e5bd70"
              strokeWidth={0.8}
              opacity={0.36}
            />
          </svg>

          <div style={{ position: "relative", width: "100%", height: "100%" }}>
            {b1 > 0.005 && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: b1,
                }}
              >
                <div
                  style={{
                    font: `600 17px/1 ${FONTS.CINEMA}`,
                    letterSpacing: 9,
                    color: "#e6c072",
                    marginBottom: 22,
                  }}
                >
                  PSALM 19:1
                </div>
                <div
                  style={{
                    font: `600 56px/1.22 ${FONTS.CINEMA}`,
                    color: "#faf5ea",
                    letterSpacing: 3,
                  }}
                >
                  THE HEAVENS DECLARE
                  <br />
                  <GoldFoilText>THE GLORY OF GOD</GoldFoilText>
                </div>
              </div>
            )}

            {b2 > 0.005 && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: b2,
                }}
              >
                <div
                  style={{
                    font: `500 52px/1.32 ${FONTS.EDITORIAL_ITALIC}`,
                    color: "#fbf6ec",
                  }}
                >
                  “and the sky above proclaims His handiwork.
                  <br />
                  Day to day pours out speech,
                  <br />
                  and night to night reveals knowledge.”
                </div>
              </div>
            )}

            {b3 > 0.005 && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: b3,
                }}
              >
                <CalligraphyWrite
                  text="to the ends of the world"
                  size={66}
                  delay={568}
                  duration={48}
                  variant="gold"
                  style={{ marginBottom: 14 }}
                />
                <MaskedLine delay={586} duration={34} distance={48}>
                  <div
                    style={{
                      font: `600 46px/1.25 ${FONTS.CINEMA}`,
                      color: "#faf5ea",
                      letterSpacing: 3,
                    }}
                  >
                    THEIR VOICE GOES OUT THROUGH ALL THE EARTH
                  </div>
                </MaskedLine>
                <div
                  style={{
                    marginTop: 24,
                    font: `600 18px/1 ${FONTS.CINEMA}`,
                    letterSpacing: 8,
                    color: "#e4bc6e",
                    opacity: easeOutCubic((frame - 626) / 28),
                  }}
                >
                  PSALM 19:1–4 · ESV
                </div>
              </div>
            )}
          </div>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * X07 — Living Underwater Caustics & Dark-to-Dawn Baptism (Romans 6:4 — 30s / 900f)
 * WebGL2 physically-inspired underwater caustics transitioning from submerged
 * deep twilight blue into golden sunlit turquoise, paired with rising bubble physics.
 */
const BubblePhysicsCanvas: React.FC = () => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { frame, t } = useTimeline();

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, WALL_W, WALL_H);

    // Burst intensity climbs sharply during the "raised" transition (frames 320..580)
    const rise = smoothstepJS(320, 560, frame);

    for (let i = 0; i < 150; i++) {
      const s = 7000 + i * 17;
      const isBurst = i >= 65;
      const depth = 0.25 + pr(s + 1) * 0.75;
      const xBase = pr(s + 2) * WALL_W;
      const speed = (0.35 + pr(s + 3) * 0.95) * (isBurst ? 1.4 : 0.75);
      const phase = pr(s + 4);

      const yNorm = isBurst
        ? 1.15 - ((frame - 300) / 420) * speed - phase * 0.85
        : (1.1 - ((t * speed + phase) % 1.25));

      const y = yNorm * WALL_H;
      if (y < -40 || y > WALL_H + 40) continue;

      const wobble = Math.sin(t * TAU * (2 + (i % 3)) + phase * TAU) * (10 + 18 * depth);
      const x = xBase + wobble;
      const r = (2 + Math.pow(depth, 2.2) * 11) * (isBurst ? 0.95 : 0.75);
      const alpha = (isBurst ? rise * 0.52 : 0.26 + 0.25 * rise) * (0.4 + 0.6 * depth);
      if (alpha <= 0.01) continue;

      // Translucent bubble rim + crisp upper-left specular highlight
      ctx.strokeStyle =
        rise > 0.45
          ? `rgba(255, 244, 206, ${alpha * 0.75})`
          : `rgba(176, 224, 255, ${alpha * 0.68})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.65})`;
      ctx.beginPath();
      ctx.arc(x - r * 0.32, y - r * 0.32, Math.max(1, r * 0.22), 0, TAU);
      ctx.fill();
    }
  }, [frame, t]);

  return (
    <canvas
      ref={ref}
      width={WALL_W}
      height={WALL_H}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
};

const smoothstepJS = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

export const X07_LivingWaterBaptism: React.FC = () => {
  const { frame } = useTimeline();
  const b1 = actEnvelope(frame, 18, 330, 34, 28);
  const b2 = actEnvelope(frame, 330, 565, 34, 28);
  const b3 = actEnvelope(frame, 565, null, 38, 0);
  const dawnFlash =
    frame > 340 && frame < 520
      ? Math.sin(Math.PI * clamp01((frame - 340) / 180)) * 0.42
      : 0;

  return (
    <AbsoluteFill style={{ background: "#05101e", overflow: "hidden" }}>
      <ShaderStage fragmentShader={BAPTISM_CAUSTICS_SHADER} />
      <BubblePhysicsCanvas />

      {dawnFlash > 0.01 && (
        <OpticalGlow x={950} y={120} radius={760} color="255, 236, 180" intensity={dawnFlash} />
      )}

      {/* Subtle deep-water center contrast cushion so bright sunlit caustics never wash out white/gold script */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 40% 52% at 50% 50%, rgba(4, 24, 38, 0.42) 0%, rgba(4, 24, 38, 0.16) 62%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      <SafeBox>
        <div style={{ position: "relative", width: "100%", height: 420 }}>
          {b1 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b1,
              }}
            >
              <div
                style={{
                  font: `600 17px/1 ${FONTS.SANS}`,
                  letterSpacing: 8,
                  color: "#9fd6f5",
                  marginBottom: 20,
                }}
              >
                ROMANS 6:4
              </div>
              <div
                style={{
                  font: `400 84px/1.05 ${FONTS.DISPLAY}`,
                  color: "#eef7fc",
                  textShadow: "0 10px 32px rgba(2, 14, 28, 0.72)",
                }}
              >
                Buried with Him
              </div>
              <div
                style={{
                  font: `500 32px/1.35 ${FONTS.EDITORIAL_ITALIC}`,
                  color: "#c2e2f5",
                  marginTop: 16,
                  maxWidth: 820,
                }}
              >
                “We were buried therefore with him by baptism into death,”
              </div>
            </div>
          )}

          {b2 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b2,
              }}
            >
              <div
                style={{
                  font: `500 54px/1.28 ${FONTS.EDITORIAL}`,
                  color: "#fffcf5",
                  textShadow: "0 8px 30px rgba(4, 24, 34, 0.65)",
                  maxWidth: 920,
                }}
              >
                “in order that, just as Christ was{" "}
                <GoldFoilText>raised from the dead</GoldFoilText>
                <br />
                by the glory of the Father,”
              </div>
            </div>
          )}

          {b3 > 0.005 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: b3,
              }}
            >
              <CalligraphyWrite
                text="raised to life"
                size={76}
                delay={574}
                duration={48}
                variant="gold"
                style={{ marginBottom: 12 }}
              />
              <MaskedLine delay={592} duration={34} distance={56}>
                <div
                  style={{
                    font: `700 66px/1.14 ${FONTS.CINEMA}`,
                    color: "#fffdf8",
                    letterSpacing: 4,
                    textShadow: "0 10px 36px rgba(4, 22, 32, 0.62)",
                  }}
                >
                  WE TOO MIGHT WALK IN{" "}
                  <GoldFoilText>NEWNESS OF LIFE</GoldFoilText>
                </div>
              </MaskedLine>
              <div
                style={{
                  marginTop: 26,
                  font: `600 18px/1 ${FONTS.CINEMA}`,
                  letterSpacing: 9,
                  color: "#f6dfa4",
                  opacity: easeOutCubic((frame - 636) / 28),
                }}
              >
                ROMANS 6:4 · ESV
              </div>
            </div>
          )}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * X08 — 5-Scene Kinetic Typography Sermon Bumper Film (30s / 900f)
 * Fast-paced editorial bumper with 5 distinct visual worlds (180f each):
 * 0–6s Orange Silence → 6–12s Torn Cream Promise → 12–18s Midnight Bethlehem →
 * 18–24s Bethlehem Star Burst → 24–30s Full Advent "HOPE HAS A NAME" Lockup.
 */
export const X08_KineticSermonBumper: React.FC = () => {
  const { frame, t } = useTimeline();
  const { ORANGE, CREAM, INK_ON_CREAM, GOLD } = ADVENT_COLORS;

  // Scene 1: 0..180 | Scene 2: 180..360 | Scene 3: 360..540 | Scene 4: 540..720 | Scene 5: 720..900
  const s1Count = Math.round(400 * easeOutExpo(frame / 110));
  const tearSweep = easeInOutCubic((frame - 172) / 34);
  const s3Fade = easeOutCubic((frame - 354) / 24);
  const s4Fade = easeOutCubic((frame - 534) / 24);
  const s5Fade = easeOutCubic((frame - 714) / 26);

  return (
    <AbsoluteFill style={{ background: ORANGE, overflow: "hidden" }}>
      {/* SCENE 1 (0–180f): 400 YEARS OF SILENCE on burnt orange */}
      {frame < 215 && (
        <AdventBackdrop tone="orange" lyrics={false}>
          <SafeBox>
            <div
              style={{
                font: `800 186px/0.9 ${FONTS.SANS}`,
                color: CREAM,
                letterSpacing: -6,
                fontVariantNumeric: "tabular-nums",
                transform: `scale(${0.92 + 0.08 * easeOutExpo(frame / 42)})`,
              }}
            >
              {s1Count}
            </div>
            <MaskedLine delay={34} duration={24} distance={38}>
              <div
                style={{
                  font: `600 32px/1.2 ${FONTS.CINEMA}`,
                  letterSpacing: 11,
                  color: "#fae1bd",
                  marginTop: 14,
                }}
              >
                YEARS OF SILENCE
              </div>
            </MaskedLine>
          </SafeBox>
        </AdventBackdrop>
      )}

      {/* SCENE 2 (172–380f): Torn cream paper sweeps full-width across the wall */}
      {frame >= 170 && frame < 385 && (
        <AbsoluteFill>
          <TornPaperSheet
            id="x08-tear"
            seamX={interpolate(tearSweep, [0, 1], [1980, -80])}
            seed={88}
            motionBlurPx={tearSweep > 0.05 && tearSweep < 0.95 ? 5 : 0}
          />
          <SafeBox>
            <MaskedLine delay={196} duration={24} distance={48}>
              <div
                style={{
                  font: `400 78px/1.1 ${FONTS.DISPLAY}`,
                  color: ORANGE,
                }}
              >
                No prophet. No sign.
              </div>
            </MaskedLine>
            <MaskedLine delay={226} duration={26} distance={36}>
              <div
                style={{
                  font: `500 50px/1.25 ${FONTS.EDITORIAL_ITALIC}`,
                  color: INK_ON_CREAM,
                  marginTop: 16,
                }}
              >
                Only a promise God refused to forget.
              </div>
            </MaskedLine>
          </SafeBox>
        </AbsoluteFill>
      )}

      {/* SCENE 3 (354–565f): Midnight Bethlehem Nebula */}
      {frame >= 352 && frame < 565 && (
        <AbsoluteFill style={{ opacity: s3Fade }}>
          <ShaderStage fragmentShader={NEBULA_DEEP_SKY} />
          <ParticleWings count={130} color="255, 232, 178" wingsOnly={false} maxRadius={5.5} opacity={0.62} seed={803} />
          <SafeBox>
            <MaskedLine delay={374} duration={28} distance={30}>
              <div
                style={{
                  font: `600 18px/1 ${FONTS.MONO}`,
                  letterSpacing: 7,
                  color: "#e8c274",
                  marginBottom: 20,
                }}
              >
                LUKE 2 · BETHLEHEM
              </div>
            </MaskedLine>
            <MaskedLine delay={388} duration={32} distance={54}>
              <div
                style={{
                  font: `500 58px/1.26 ${FONTS.EDITORIAL_ITALIC}`,
                  color: "#fcf8f0",
                }}
              >
                Then, on an ordinary night,
                <br />
                <GoldFoilText>the silence broke.</GoldFoilText>
              </div>
            </MaskedLine>
          </SafeBox>
        </AbsoluteFill>
      )}

      {/* SCENE 4 (534–745f): Golden Bethlehem Star Burst — THE WORD BECAME FLESH */}
      {frame >= 532 && frame < 745 && (
        <AbsoluteFill
          style={{
            background: "radial-gradient(circle at 50% 45%, #3d1d08 0%, #120804 100%)",
            opacity: s4Fade,
          }}
        >
          <OpticalGlow
            x={950}
            y={350}
            radius={520 * easeOutExpo((frame - 538) / 48)}
            color="255, 220, 134"
            intensity={0.58}
          />
          <svg width={WALL_W} height={WALL_H} style={{ position: "absolute", inset: 0 }}>
            <g transform={`translate(950 350) scale(${0.8 + 0.35 * easeOutExpo((frame - 538) / 56)})`}>
              <DrawPath
                d="M 0 -220 L 14 -16 L 190 0 L 14 16 L 0 220 L -14 16 L -190 0 L -14 -16 Z"
                progress={easeOutExpo((frame - 540) / 46)}
                stroke={GOLD}
                strokeWidth={2}
                opacity={0.42}
              />
            </g>
          </svg>
          <SafeBox>
            <MaskedLine delay={554} duration={30} distance={64}>
              <div
                style={{
                  font: `700 78px/1.12 ${FONTS.CINEMA}`,
                  letterSpacing: 6,
                }}
              >
                <GoldFoilText>THE WORD BECAME FLESH</GoldFoilText>
              </div>
            </MaskedLine>
            <MaskedLine delay={584} duration={28} distance={26}>
              <div
                style={{
                  font: `500 34px/1.3 ${FONTS.EDITORIAL_ITALIC}`,
                  color: "#fae5c2",
                  marginTop: 16,
                }}
              >
                and dwelt among us. · John 1:14
              </div>
            </MaskedLine>
          </SafeBox>
        </AbsoluteFill>
      )}

      {/* SCENE 5 (714–900f): Final Hero Lockup — HOPE HAS A NAME */}
      {frame >= 712 && (
        <AbsoluteFill style={{ opacity: s5Fade }}>
          <AdventBackdrop tone="orange">
            <SafeBox style={{ transform: `scale(${1 + 0.012 * Math.sin(TAU * t * 2)})` }}>
              <MaskedLine delay={724} duration={26} distance={26}>
                <div
                  style={{
                    font: `600 20px/1 ${FONTS.EDITORIAL}`,
                    letterSpacing: 9,
                    color: "#fae0bc",
                    marginBottom: 18,
                  }}
                >
                  ADVENT 2026
                </div>
              </MaskedLine>
              <MaskedLine delay={732} duration={32} distance={86}>
                <div
                  style={{
                    font: `400 116px/0.96 ${FONTS.DISPLAY}`,
                    color: CREAM,
                    textShadow: "0 10px 28px rgba(72,14,2,0.34)",
                  }}
                >
                  HOPE HAS A NAME
                </div>
              </MaskedLine>
              <div style={{ marginTop: 18 }}>
                <CalligraphyWrite
                  text="Emmanuel · God with us"
                  size={84}
                  delay={748}
                  duration={58}
                  variant="gold"
                />
              </div>
            </SafeBox>
          </AdventBackdrop>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/**
 * X09 — Continuous 3D-Parallax Redemptive History Timeline (30s / 900f)
 * Smooth virtual camera glides across 6 biblical eras (Creation → New Jerusalem)
 * with multi-plane parallax and a dramatic Act VI zoom-out uniting the entire arc.
 */
const ERAS = [
  { era: "GENESIS 1", title: "CREATION", note: "God spoke light into the void and called it very good." },
  { era: "GENESIS 12", title: "COVENANT", note: "A promise sworn to Abraham to bless every nation." },
  { era: "MALACHI 4", title: "WAITING", note: "Four hundred quiet years holding fast to the Word." },
  { era: "LUKE 2", title: "MANGER", note: "The eternal Son enters history in Bethlehem." },
  { era: "JOHN 19", title: "CROSS", note: "“It is finished.” Sin defeated, grace poured out." },
  { era: "REVELATION 21", title: "NEW CITY", note: "“Behold, I am making all things new.”" },
];

export const X09_ParallaxRedemptiveTimeline: React.FC = () => {
  const { frame } = useTimeline();

  // Camera pans steadily across the 6 eras (0..670f), then pulls back cleanly (670..750f)
  const STEP_PX = 960;
  const panIdx = interpolate(
    frame,
    [0, 60, 150, 260, 370, 480, 590, 675],
    [0, 0, 1, 2, 3, 4, 5, 5],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const pullback = easeInOutCubic((frame - 675) / 68);
  const camX = panIdx * STEP_PX;
  const trackScale = interpolate(pullback, [0, 1], [1, 0.21]);
  const centerWorldX = interpolate(pullback, [0, 1], [camX, 2.5 * STEP_PX]);
  const finaleOpacity = easeOutCubic((frame - 728) / 36);

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(180deg, #0d1018 0%, #15120e 100%)",
        overflow: "hidden",
      }}
    >
      <OpticalGlow x={950} y={350} radius={580} color="232, 174, 88" intensity={0.24} />

      {/* Far parallax architectural tick grid (moves at 0.35x camera speed) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(90deg, rgba(238,196,120,0.06) 1px, transparent 1px), linear-gradient(0deg, rgba(238,196,120,0.04) 1px, transparent 1px)",
          backgroundSize: "110px 110px",
          backgroundPosition: `${-centerWorldX * 0.35}px 0px`,
          pointerEvents: "none",
        }}
      />

      {/* Foreground depth particles */}
      <ParticleWings count={90} color="248, 212, 138" wingsOnly maxRadius={5.5} opacity={0.42} seed={909} />

      {/* Continuous Golden Horizon Rail & 6 Milestone Nodes */}
      <div
        style={{
          position: "absolute",
          left: 950,
          top: interpolate(pullback, [0, 1], [350, 452]),
          transform: `scale(${trackScale}) translateX(${-centerWorldX}px)`,
          transformOrigin: "0 0",
        }}
      >
        {/* Full-span golden timeline spine */}
        <div
          style={{
            position: "absolute",
            left: -400,
            top: -1.5,
            width: STEP_PX * 5 + 800,
            height: 3,
            background: "rgba(235, 192, 114, 0.28)",
          }}
        />
        {/* Illuminated active comet trail up to current camera progress */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: -2.5,
            width: Math.max(0, panIdx * STEP_PX),
            height: 5,
            background: "linear-gradient(90deg, #b88026 0%, #fae4a6 100%)",
            boxShadow: "0 0 24px rgba(250, 220, 146, 0.72)",
          }}
        />

        {ERAS.map((item, idx) => {
          const x = idx * STEP_PX;
          const dist = Math.abs(panIdx - idx);
          const focus = clamp01(1 - dist * 1.15);
          const lit = panIdx >= idx - 0.25;

          return (
            <div key={item.title} style={{ position: "absolute", left: x, top: 0 }}>
              {/* Glowing milestone node */}
              <div
                style={{
                  position: "absolute",
                  left: -14,
                  top: -14,
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: lit ? "#fce6aa" : "#2b251c",
                  border: "3px solid #d9a446",
                  boxShadow: lit ? "0 0 32px rgba(252, 224, 148, 0.85)" : "none",
                }}
              />

              {/* Milestone label card (fades gently when pulling back for grand overview) */}
              <div
                style={{
                  position: "absolute",
                  left: -380,
                  width: 760,
                  top: -210,
                  textAlign: "center",
                  opacity: (0.25 + 0.75 * focus) * (1 - pullback * 0.92),
                  transform: `translateY(${(1 - focus) * 18}px)`,
                }}
              >
                <div
                  style={{
                    font: `600 20px/1 ${FONTS.MONO}`,
                    letterSpacing: 6,
                    color: "#e4b968",
                    marginBottom: 14,
                  }}
                >
                  {item.era}
                </div>
                <div
                  style={{
                    font: `700 84px/1 ${FONTS.CINEMA}`,
                    color: "#fcf8f0",
                    letterSpacing: 6,
                  }}
                >
                  {item.title}
                </div>
              </div>

              <div
                style={{
                  position: "absolute",
                  left: -380,
                  width: 760,
                  top: 56,
                  textAlign: "center",
                  opacity: focus * (1 - pullback * 0.92),
                }}
              >
                <div
                  style={{
                    font: `500 32px/1.35 ${FONTS.EDITORIAL_ITALIC}`,
                    color: "#e8decb",
                  }}
                >
                  {item.note}
                </div>
              </div>

              {/* Crisp zoomed-out pill label visible in Act VI pullback */}
              {pullback > 0.35 && (
                <div
                  style={{
                    position: "absolute",
                    left: -340,
                    width: 680,
                    top: 66,
                    textAlign: "center",
                    font: `700 88px/1 ${FONTS.CINEMA}`,
                    letterSpacing: 5,
                    color: "#f8df9c",
                    opacity: pullback,
                  }}
                >
                  {item.title}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Act VI Grand Pullback Lockup */}
      {finaleOpacity > 0.01 && (
        <SafeBox style={{ justifyContent: "flex-start", paddingTop: 46, opacity: finaleOpacity }}>
          <CalligraphyWrite
            text="from Genesis to Revelation"
            size={64}
            delay={732}
            duration={44}
            variant="gold"
            style={{ marginBottom: 12 }}
          />
          <MaskedLine delay={746} duration={34} distance={48}>
            <div
              style={{
                font: `700 46px/1.15 ${FONTS.CINEMA}`,
                letterSpacing: 4,
                whiteSpace: "nowrap",
              }}
            >
              <GoldFoilText>ONE AUTHOR · ONE FINISHED STORY</GoldFoilText>
            </div>
          </MaskedLine>
        </SafeBox>
      )}
    </AbsoluteFill>
  );
};

/**
 * X10 — Illuminated Psalm 23 Meditation Scroll (30s / 900f)
 * Warm tactile parchment with gently drifting candlelight radiance, sequential
 * self-drawing golden marginalia in both 437px wings (@remotion/paths), and
 * 4 serene movements of Psalm 23 (ESV).
 */
const PSALM_MOVEMENTS = [
  {
    enter: 18,
    exit: 235,
    verse: "PSALM 23:1–2",
    lines: ["The LORD is my shepherd; I shall not want.", "He makes me lie down in green pastures."],
  },
  {
    enter: 235,
    exit: 455,
    verse: "PSALM 23:2–3",
    lines: ["He leads me beside still waters.", "He restores my soul."],
  },
  {
    enter: 455,
    exit: 675,
    verse: "PSALM 23:4",
    lines: ["Even though I walk through the valley of the shadow of death,", "I will fear no evil, for you are with me."],
  },
  {
    enter: 675,
    exit: null,
    verse: "PSALM 23:6",
    lines: ["Surely goodness and mercy shall follow me", "all the days of my life."],
  },
];

export const X10_IlluminatedPsalm23Scroll: React.FC = () => {
  const { frame, t } = useTimeline();

  // Gently drifting warm lamp-light across the antique parchment
  const lampX = 950 + Math.sin(TAU * t) * 180;
  const lampY = 320 + Math.cos(TAU * t * 2) * 55;

  return (
    <AbsoluteFill style={{ background: "#f5eee0", overflow: "hidden" }}>
      <Img
        src={staticFile("media/advent-cream.jpg")}
        style={{
          position: "absolute",
          left: -25 + Math.sin(TAU * t) * 6,
          top: -360 + Math.cos(TAU * t) * 4,
          width: WALL_W + 50,
          height: 1460,
          objectFit: "cover",
          filter: "brightness(0.98) sepia(0.18) saturate(1.12)",
        }}
      />

      {/* Warm breathing lamplight radiance */}
      <OpticalGlow x={lampX} y={lampY} radius={580} color="255, 224, 154" intensity={0.42} screen={false} />

      {/* Sequential Self-Drawing Golden Marginalia in Left & Right 437px Wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {/* Vertical manuscript margin rules */}
        <DrawPath
          d="M 392 92 L 392 608"
          progress={easeOutExpo(frame / 48)}
          stroke="#b98938"
          strokeWidth={1.3}
          opacity={0.55}
        />
        <DrawPath
          d="M 1508 92 L 1508 608"
          progress={easeOutExpo(frame / 48)}
          stroke="#b98938"
          strokeWidth={1.3}
          opacity={0.55}
        />

        {/* Act I Left Marginalia: Shepherd's Crook */}
        <DrawPath
          d="M 214 505 L 214 235 C 214 168 294 168 294 224 C 294 260 258 268 250 242"
          progress={easeOutExpo((frame - 22) / 68)}
          stroke="#9e6d22"
          strokeWidth={3.2}
          opacity={0.78}
          spark
        />
        {/* Act II Left Marginalia: Still Waters Waves */}
        <DrawPath
          d="M 110 546 Q 158 526 206 546 T 302 546"
          progress={easeOutExpo((frame - 245) / 56)}
          stroke="#9e6d22"
          strokeWidth={2.2}
          opacity={0.68}
        />
        <DrawPath
          d="M 134 574 Q 178 558 222 574 T 310 574"
          progress={easeOutExpo((frame - 268) / 56)}
          stroke="#b8893a"
          strokeWidth={1.6}
          opacity={0.55}
        />

        {/* Act III Right Marginalia: Guiding Lantern Star & Valley Arch */}
        <DrawPath
          d="M 1686 156 L 1694 218 L 1756 226 L 1694 234 L 1686 296 L 1678 234 L 1616 226 L 1678 218 Z"
          progress={easeOutExpo((frame - 462) / 62)}
          stroke="#9e6d22"
          strokeWidth={2.2}
          opacity={0.78}
          spark
        />
        {/* Act IV Right Marginalia: Overflowing Cup / Chalice */}
        <DrawPath
          d="M 1626 392 C 1626 468 1656 496 1686 496 C 1716 496 1746 468 1746 392 Z M 1686 496 L 1686 558 M 1646 558 L 1726 558"
          progress={easeOutExpo((frame - 682) / 66)}
          stroke="#9e6d22"
          strokeWidth={2.6}
          opacity={0.82}
          spark
        />
      </svg>

      <SafeBox style={{ padding: "0 34px" }}>
        <div style={{ position: "relative", width: "100%", height: 420 }}>
          {PSALM_MOVEMENTS.map((mv, idx) => {
            const env = actEnvelope(frame, mv.enter, mv.exit, 30, 26);
            if (env <= 0.005) return null;
            const isLast = idx === PSALM_MOVEMENTS.length - 1;
            return (
              <div
                key={mv.verse}
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: env,
                }}
              >
                <div
                  style={{
                    font: `600 18px/1 ${FONTS.CINEMA}`,
                    letterSpacing: 8,
                    color: "#9c681c",
                    marginBottom: 24,
                  }}
                >
                  {mv.verse}
                </div>
                {mv.lines.map((line, li) => (
                  <MaskedLine key={li} delay={mv.enter + 10 + li * 16} duration={32} distance={40}>
                    <div
                      style={{
                        font: `500 ${isLast ? 52 : 46}px/1.34 ${
                          li === 1 ? FONTS.EDITORIAL_ITALIC : FONTS.EDITORIAL
                        }`,
                        color: li === 1 ? "#8c3512" : "#2b2116",
                        fontWeight: isLast ? 600 : 500,
                      }}
                    >
                      {line}
                    </div>
                  </MaskedLine>
                ))}
                {isLast && (
                  <div style={{ marginTop: 22 }}>
                    <CalligraphyWrite
                      text="Psalm 23"
                      size={74}
                      delay={mv.enter + 40}
                      duration={46}
                      variant="terracotta"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </SafeBox>

      <PaperPrintOverlay src="media/advent-cream.jpg" opacity={0.08} vignette={0.18} />
    </AbsoluteFill>
  );
};
