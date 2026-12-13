import React from "react";
import { AbsoluteFill, Img, Loop, OffthreadVideo, staticFile } from "remotion";
import { FONTS } from "../core/fonts";
import { SafeBox } from "../core/SafeBox";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
  OpticalGlow,
  PaperPrintOverlay,
} from "../core/Materials";
import {
  AURORA_SILK_SHADER,
  GOD_RAYS_SHADER,
  ParticleWings,
  ShaderStage,
} from "../core/WebGLStage";
import {
  TAU,
  WALL_H,
  WALL_W,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "../core/constants";

/**
 * S07 — Dark Anamorphic Cinema Title
 * Showcases: real footage (sinai.mp4) + WebGL2 volumetric god rays + horizontal
 * anamorphic lens flare + wing dust motes + wide-tracked monumental Cinzel type.
 */
export const S07_CinemaAnamorphicTitle: React.FC = () => {
  const { frame, t } = useTimeline();
  const flareP = easeOutExpo((frame - 16) / 42);
  const flareBreath = 0.85 + 0.15 * Math.sin(TAU * t * 2);
  const tracking = 24 - 8 * easeOutExpo(frame / 48);

  return (
    <AbsoluteFill style={{ background: "#090807", overflow: "hidden" }}>
      {/* Cinematic desert footage graded to deep warm obsidian-bronze */}
      <Loop durationInFrames={240}>
        <OffthreadVideo
          src={staticFile("media/cleft-of-rock.mp4")}
          muted
          style={{
            width: WALL_W,
            height: WALL_H,
            objectFit: "cover",
            filter: "brightness(0.42) contrast(1.22) saturate(0.72) sepia(0.28)",
            transform: `scale(${1.04 + 0.02 * Math.sin(TAU * t)})`,
          }}
        />
      </Loop>

      {/* Fixed WebGL2 volumetric cathedral god rays */}
      <ShaderStage fragmentShader={GOD_RAYS_SHADER} opacity={0.78} mixBlendMode="screen" />

      {/* Cinematic letterbox vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 64% 78% at 50% 50%, rgba(10,8,6,0.18) 0%, rgba(6,5,4,0.82) 100%)",
        }}
      />

      {/* Floating canyon dust motes in the 437px wings */}
      <ParticleWings count={120} color="255, 214, 146" wingsOnly maxRadius={5.5} opacity={0.62} seed={7} />

      {/* Horizontal anamorphic gold lens flare */}
      <div
        style={{
          position: "absolute",
          left: 350,
          top: 348,
          width: 1200,
          height: 3,
          background:
            "linear-gradient(90deg, transparent 0%, rgba(255,210,130,0.22) 22%, rgba(255,244,210,0.88) 50%, rgba(255,210,130,0.22) 78%, transparent 100%)",
          transform: `scaleX(${flareP})`,
          opacity: 0.72 * flareBreath,
          filter: "blur(1.2px)",
          mixBlendMode: "screen",
        }}
      />

      <SafeBox>
        <MaskedLine delay={6} duration={26} distance={24}>
          <div
            style={{
              font: `600 18px/1 ${FONTS.SANS}`,
              letterSpacing: 10,
              color: "#e8c488",
              textTransform: "uppercase",
              marginBottom: 24,
            }}
          >
            New Teaching Series · Winter 2027
          </div>
        </MaskedLine>

        <MaskedLine delay={12} duration={38} distance={90}>
          <div
            style={{
              font: `700 128px/1 ${FONTS.CINEMA}`,
              letterSpacing: tracking,
              paddingLeft: tracking,
              textShadow: "0 12px 44px rgba(0, 0, 0, 0.72)",
            }}
          >
            <GoldFoilText>HEBREWS</GoldFoilText>
          </div>
        </MaskedLine>

        <MaskedLine delay={34} duration={30} distance={28}>
          <div
            style={{
              font: `500 32px/1.2 ${FONTS.EDITORIAL_ITALIC}`,
              color: "#f4ede2",
              letterSpacing: 2,
              marginTop: 22,
              textShadow: "0 4px 16px rgba(0,0,0,0.8)",
            }}
          >
            Jesus is greater than everything you’re holding onto.
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S08 — Illuminated Sacred Manuscript Spread (John 1:1–5 ESV)
 * Showcases: warm antique parchment, self-drawing ornate filigree frame corners
 * (@remotion/paths), giant 24k gold-foil illuminated drop cap "I", and crisp
 * sanctuary-legible book typography.
 */
export const S08_SacredManuscriptDropCap: React.FC = () => {
  const { frame, t } = useTimeline();
  const borderP = easeOutExpo((frame - 4) / 48);
  const capP = easeOutExpo((frame - 12) / 34);
  const lines = [
    "n the beginning was the Word, and the Word was with God,",
    "and the Word was God. He was in the beginning with God.",
    "All things were made through him, and without him was not",
    "any thing made that was made. In him was life, and the life",
    "was the light of men. The light shines in the darkness,",
    "and the darkness has not overcome it.",
  ];

  return (
    <AbsoluteFill style={{ background: "#f2e9d6", overflow: "hidden" }}>
      <Img
        src={staticFile("media/advent-cream.jpg")}
        style={{
          position: "absolute",
          left: -30 + Math.sin(TAU * t) * 8,
          top: -360 + Math.cos(TAU * t) * 5,
          width: WALL_W + 60,
          height: 1450,
          objectFit: "cover",
          filter: "brightness(0.97) sepia(0.22) saturate(1.18)",
        }}
      />

      {/* Luminous center reading wash so antique parchment stays crisp */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 56% 78% at 50% 50%, rgba(253,248,236,0.52) 0%, rgba(238,224,196,0.22) 68%, rgba(88,58,24,0.34) 100%)",
        }}
      />

      {/* Architectural double hairline & filigree corners framing the safe box */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {/* Outer fine gold frame just outside the text block */}
        <DrawPath
          d="M 416 112 L 416 62 L 486 62"
          progress={borderP}
          stroke="#b38232"
          strokeWidth={2}
        />
        <DrawPath
          d="M 1484 112 L 1484 62 L 1414 62"
          progress={borderP}
          stroke="#b38232"
          strokeWidth={2}
        />
        <DrawPath
          d="M 416 588 L 416 638 L 486 638"
          progress={borderP}
          stroke="#b38232"
          strokeWidth={2}
        />
        <DrawPath
          d="M 1484 588 L 1484 638 L 1414 638"
          progress={borderP}
          stroke="#b38232"
          strokeWidth={2}
        />
        {/* Subtle wing vertical accent lines */}
        <DrawPath
          d="M 218 170 L 218 530"
          progress={easeOutExpo((frame - 18) / 42)}
          stroke="#b38232"
          strokeWidth={1}
          opacity={0.35}
        />
        <DrawPath
          d="M 1682 170 L 1682 530"
          progress={easeOutExpo((frame - 18) / 42)}
          stroke="#b38232"
          strokeWidth={1}
          opacity={0.35}
        />
      </svg>

      <SafeBox style={{ alignItems: "flex-start", textAlign: "left", padding: "0 26px" }}>
        <MaskedLine delay={6} duration={24} distance={20}>
          <div
            style={{
              font: `600 18px/1 ${FONTS.CINEMA}`,
              letterSpacing: 7,
              color: "#9a661e",
              marginBottom: 24,
            }}
          >
            THE GOSPEL OF JOHN · 1:1–5
          </div>
        </MaskedLine>

        <div style={{ display: "flex", alignItems: "flex-start", gap: 26, width: "100%" }}>
          {/* Illuminated Gold-Foil Drop Cap Rubric Box */}
          <div
            style={{
              width: 118,
              height: 134,
              flexShrink: 0,
              border: "2px solid rgba(179, 130, 50, 0.72)",
              background: "linear-gradient(145deg, #2d1f14 0%, #1a120b 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 14px 32px rgba(56, 36, 12, 0.24)",
              opacity: capP,
              transform: `scale(${0.92 + 0.08 * capP})`,
              marginTop: 6,
            }}
          >
            <GoldFoilText style={{ font: `700 94px/1 ${FONTS.CINEMA}` }}>I</GoldFoilText>
          </div>

          {/* Crisp rhythmic lines of ESV scripture */}
          <div style={{ flex: 1 }}>
            {lines.map((line, i) => {
              const p = easeOutCubic((frame - (14 + i * 14)) / 22);
              const isFinal = i === lines.length - 1;
              return (
                <div
                  key={i}
                  style={{
                    font: `500 34px/1.44 ${FONTS.EDITORIAL}`,
                    color: isFinal ? "#7c2e0e" : "#2c2015",
                    fontStyle: isFinal ? "italic" : "normal",
                    fontWeight: isFinal ? 600 : 500,
                    opacity: 0.25 + 0.75 * p,
                    transform: `translateY(${(1 - p) * 10}px)`,
                  }}
                >
                  {line}
                </div>
              );
            })}
          </div>
        </div>
      </SafeBox>

      <PaperPrintOverlay src="media/advent-cream.jpg" opacity={0.07} vignette={0.14} />
    </AbsoluteFill>
  );
};

/**
 * S09 — Modern Editorial Kinetic Big Stat ("2,000+")
 * Showcases: razor-sharp Swiss grid, animated tabular-nums odometer counter,
 * kinetic hairline accent bar, and crisp modern Plus Jakarta Sans hierarchy.
 */
export const S09_KineticBigStat: React.FC = () => {
  const { frame, t, springIn } = useTimeline();
  const countP = easeOutExpo((frame - 8) / 56);
  const count = Math.round(2000 * countP);
  const plusS = springIn(46, { damping: 12, stiffness: 160, mass: 0.7 });
  const barP = easeOutExpo((frame - 22) / 38);

  return (
    <AbsoluteFill style={{ background: "#0e1015", overflow: "hidden" }}>
      {/* Warm architectural rim glow */}
      <OpticalGlow x={950} y={290} radius={540} color="214, 146, 62" intensity={0.22} />

      {/* Subtle architectural dot-matrix & hairline grid in wings */}
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <pattern id="swiss-dots" width="32" height="32" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="rgba(255,255,255,0.12)" />
          </pattern>
        </defs>
        <rect
          width={WALL_W}
          height={WALL_H}
          fill="url(#swiss-dots)"
          opacity={0.7 + 0.15 * Math.sin(TAU * t)}
        />
        <DrawPath
          d="M 437 96 L 1463 96"
          progress={easeOutExpo(frame / 36)}
          stroke="rgba(232,188,108,0.35)"
          strokeWidth={1}
        />
        <DrawPath
          d="M 437 604 L 1463 604"
          progress={easeOutExpo(frame / 36)}
          stroke="rgba(232,188,108,0.35)"
          strokeWidth={1}
        />
      </svg>

      <SafeBox style={{ alignItems: "flex-start", textAlign: "left", padding: "0 18px" }}>
        <MaskedLine delay={4} duration={22} distance={20}>
          <div
            style={{
              font: `600 16px/1 ${FONTS.MONO}`,
              letterSpacing: 5,
              color: "#e2b261",
              textTransform: "uppercase",
              marginBottom: 14,
            }}
          >
            BIBLICAL PROPHECY · RECORDED & FULFILLED
          </div>
        </MaskedLine>

        {/* Animated Odometer Counter */}
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            fontVariantNumeric: "tabular-nums",
            marginBottom: 18,
          }}
        >
          <span
            style={{
              font: `800 182px/0.92 ${FONTS.SANS}`,
              letterSpacing: -6,
              color: "#f8f6f0",
            }}
          >
            {count.toLocaleString("en-US")}
          </span>
          <span
            style={{
              display: "inline-block",
              transform: `scale(${plusS})`,
              transformOrigin: "left center",
              marginLeft: 8,
            }}
          >
            <GoldFoilText style={{ font: `800 156px/0.92 ${FONTS.SANS}` }}>
              +
            </GoldFoilText>
          </span>
        </div>

        {/* Kinetic amber rule */}
        <div
          style={{
            width: 980 * barP,
            height: 3,
            background: "linear-gradient(90deg, #e7b963 0%, rgba(231,185,99,0.12) 100%)",
            marginBottom: 24,
          }}
        />

        <MaskedLine delay={32} duration={28} distance={36}>
          <div
            style={{
              font: `500 38px/1.3 ${FONTS.SANS}`,
              color: "#d9dde6",
              maxWidth: 920,
              letterSpacing: -0.4,
            }}
          >
            Specific prophecies fulfilled across Scripture.{" "}
            <span style={{ color: "#f6e0a8", fontWeight: 700 }}>
              God can be trusted to finish His story.
            </span>
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S10 — Modern Architectural Glass & Light Pull Quote (C.S. Lewis)
 * Showcases: fixed zero-leak WebGL2 flowing Aurora Silk shader behind a frosted
 * translucent glass card with moving specular rim highlight + refined serif typography.
 */
export const S10_GlassLightQuote: React.FC = () => {
  const { frame, t } = useTimeline();
  const cardP = easeOutExpo((frame - 4) / 36);
  const sheenX = -40 + ((t * 220) % 220);

  return (
    <AbsoluteFill style={{ background: "#0b111d", overflow: "hidden" }}>
      {/* Live WebGL2 flowing aurora silk shader */}
      <ShaderStage fragmentShader={AURORA_SILK_SHADER} />

      {/* Subtle bokeh particles in the 437px wings */}
      <ParticleWings count={85} color="248, 224, 174" wingsOnly maxRadius={7} opacity={0.45} seed={10} />

      <SafeBox>
        <div
          style={{
            position: "relative",
            width: 980,
            padding: "56px 68px",
            borderRadius: 24,
            background:
              "linear-gradient(135deg, rgba(255,255,255,0.11) 0%, rgba(16,24,38,0.52) 100%)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            border: "1px solid rgba(250, 226, 174, 0.28)",
            boxShadow:
              "0 30px 70px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
            overflow: "hidden",
            opacity: cardP,
            transform: `translateY(${(1 - cardP) * 28}px) scale(${0.97 + 0.03 * cardP})`,
          }}
        >
          {/* Subtle animated glass specular sheen */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(115deg, transparent ${sheenX - 18}%, rgba(255,244,218,0.08) ${sheenX}%, transparent ${
                sheenX + 18
              }%)`,
              pointerEvents: "none",
            }}
          />

          {/* Giant watermark opening quote mark */}
          <div
            style={{
              position: "absolute",
              left: 34,
              top: -12,
              font: `600 170px/1 ${FONTS.EDITORIAL}`,
              color: "rgba(246, 214, 148, 0.14)",
              pointerEvents: "none",
            }}
          >
            “
          </div>

          <MaskedLine delay={14} duration={30} distance={40}>
            <div
              style={{
                font: `500 50px/1.28 ${FONTS.EDITORIAL_ITALIC}`,
                color: "#fcfaf5",
                position: "relative",
              }}
            >
              Aim at Heaven and you will get{" "}
              <GoldFoilText>earth thrown in:</GoldFoilText>
            </div>
          </MaskedLine>

          <MaskedLine delay={28} duration={30} distance={40}>
            <div
              style={{
                font: `500 50px/1.28 ${FONTS.EDITORIAL_ITALIC}`,
                color: "rgba(246, 240, 228, 0.88)",
                position: "relative",
                marginTop: 4,
              }}
            >
              aim at earth and you will get neither.
            </div>
          </MaskedLine>

          <MaskedLine delay={44} duration={24} distance={20}>
            <div
              style={{
                marginTop: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 18,
              }}
            >
              <div style={{ width: 44, height: 1, background: "rgba(242, 206, 134, 0.65)" }} />
              <span
                style={{
                  font: `600 20px/1 ${FONTS.CINEMA}`,
                  letterSpacing: 7,
                  color: "#f2ce86",
                }}
              >
                C.S. LEWIS
              </span>
              <div style={{ width: 44, height: 1, background: "rgba(242, 206, 134, 0.65)" }} />
            </div>
          </MaskedLine>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S11 — Rhythmic 3-Point Architectural Monolith Build
 * Showcases: 3 sequentially illuminated sermon pillars (01 WAIT · 02 TRUST · 03 LIVE)
 * with drawing gold top bars, depth elevation, and clean modern sanctuary legibility.
 */
const PILLARS = [
  {
    num: "01",
    title: "WAIT",
    body: "Hold steady in the four hundred silent years without losing heart.",
  },
  {
    num: "02",
    title: "TRUST",
    body: "Anchor your soul to what God said, not only to what you see.",
  },
  {
    num: "03",
    title: "LIVE",
    body: "Let the certainty of the coming city reshape how you love today.",
  },
];

export const S11_ThreePointBuild: React.FC = () => {
  const { frame, t } = useTimeline();

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(180deg, #171412 0%, #0e0c0a 100%)",
        overflow: "hidden",
      }}
    >
      <OpticalGlow x={950} y={110} radius={640} color="232, 168, 86" intensity={0.22} />
      <ParticleWings count={70} color="236, 198, 128" wingsOnly maxRadius={5} opacity={0.42} seed={11} />

      <SafeBox style={{ justifyContent: "center" }}>
        <MaskedLine delay={4} duration={24} distance={22}>
          <div
            style={{
              font: `600 17px/1 ${FONTS.MONO}`,
              letterSpacing: 6,
              color: "#d9a959",
              textTransform: "uppercase",
              marginBottom: 30,
            }}
          >
            HOW PEOPLE OF HOPE WALK
          </div>
        </MaskedLine>

        <div
          style={{
            display: "flex",
            gap: 24,
            width: 1008,
            justifyContent: "center",
          }}
        >
          {PILLARS.map((item, idx) => {
            const start = 14 + idx * 24;
            const p = easeOutExpo((frame - start) / 30);
            const bar = easeInOutCubic((frame - (start + 8)) / 24);
            const pulse = 0.92 + 0.08 * Math.sin(TAU * t + idx * 1.6);

            return (
              <div
                key={item.num}
                style={{
                  width: 320,
                  padding: "36px 28px 34px",
                  borderRadius: 16,
                  background:
                    "linear-gradient(180deg, rgba(255,248,236,0.07) 0%, rgba(255,248,236,0.025) 100%)",
                  border: "1px solid rgba(235, 194, 122, 0.22)",
                  boxShadow: "0 24px 48px rgba(0,0,0,0.45)",
                  textAlign: "left",
                  position: "relative",
                  overflow: "hidden",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 34}px)`,
                }}
              >
                {/* Drawing gold top highlight bar */}
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    height: 3.5,
                    width: `${bar * 100}%`,
                    background: "linear-gradient(90deg, #f5dc9a 0%, #c88d32 100%)",
                    opacity: pulse,
                  }}
                />

                <div
                  style={{
                    font: `600 18px/1 ${FONTS.MONO}`,
                    color: "#e2b261",
                    letterSpacing: 3,
                    marginBottom: 16,
                  }}
                >
                  {item.num}
                </div>
                <div
                  style={{
                    font: `400 54px/1 ${FONTS.DISPLAY}`,
                    color: "#fbf7ef",
                    marginBottom: 16,
                  }}
                >
                  {item.title}
                </div>
                <div
                  style={{
                    font: `400 22px/1.45 ${FONTS.SANS}`,
                    color: "rgba(236, 228, 214, 0.78)",
                  }}
                >
                  {item.body}
                </div>
              </div>
            );
          })}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
