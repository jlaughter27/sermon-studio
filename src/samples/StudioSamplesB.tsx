import React from "react";
import { AbsoluteFill, Img, Loop, OffthreadVideo, staticFile } from "remotion";
import { FONTS } from "../core/fonts";
import { QrCodeSvg } from "../core/QrCodeSvg";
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
  ParticleWings,
  ShaderStage,
} from "../core/WebGLStage";
import {
  TAU,
  WALL_H,
  WALL_W,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "../core/constants";

/**
 * S12 — Fine-Art Botanical Woodcut Print
 * Showcases: bespoke generated olive & wheat etching wings (zero Veo spend!),
 * ultra-clean warm rag parchment center, deep sepia-charcoal letterpress type,
 * and Tegaki terracotta script accent.
 */
export const S12_WoodcutBotanicalStatement: React.FC = () => {
  const { frame, t } = useTimeline();
  const bgScale = 1.0 + 0.022 * (0.5 - 0.5 * Math.cos(TAU * t));
  const ruleP = easeOutExpo((frame - 8) / 34);

  return (
    <AbsoluteFill style={{ background: "#f4ede0", overflow: "hidden" }}>
      {/* Bespoke botanical engraving strictly framing the 23% wings */}
      <Img
        src={staticFile("textures/botanical-wings.jpg")}
        style={{
          position: "absolute",
          inset: 0,
          width: WALL_W,
          height: WALL_H,
          objectFit: "cover",
          transform: `scale(${bgScale})`,
        }}
      />

      {/* Soft warm center luminance */}
      <OpticalGlow x={950} y={350} radius={520} color="255, 250, 238" intensity={0.45} screen={false} />

      <SafeBox style={{ padding: "0 36px" }}>
        <CalligraphyWrite
          text="Living Hope"
          size={78}
          delay={6}
          duration={46}
          variant="terracotta"
          style={{ marginBottom: 14 }}
        />

        <MaskedLine delay={20} duration={30} distance={54}>
          <div
            style={{
              font: `400 62px/1.18 ${FONTS.DISPLAY}`,
              color: "#2a2018",
              letterSpacing: -0.5,
            }}
          >
            Hope is easy when you know
          </div>
        </MaskedLine>
        <MaskedLine delay={30} duration={30} distance={54}>
          <div
            style={{
              font: `400 62px/1.18 ${FONTS.DISPLAY}`,
              color: "#b83a14",
              letterSpacing: -0.5,
            }}
          >
            the end of the story.
          </div>
        </MaskedLine>

        {/* Fine antique botanical rule */}
        <div
          style={{
            marginTop: 32,
            display: "flex",
            alignItems: "center",
            gap: 16,
            opacity: easeOutCubic((frame - 40) / 24),
          }}
        >
          <div style={{ width: 90 * ruleP, height: 1.5, background: "#9b7a52" }} />
          <span
            style={{
              font: `600 18px/1 ${FONTS.CINEMA}`,
              letterSpacing: 6,
              color: "#5f4934",
            }}
          >
            1 PETER 1:3
          </span>
          <div style={{ width: 90 * ruleP, height: 1.5, background: "#9b7a52" }} />
        </div>
      </SafeBox>

      <PaperPrintOverlay src="media/advent-cream.jpg" opacity={0.07} vignette={0.14} />
    </AbsoluteFill>
  );
};

/**
 * S13 — Documentary Editorial Photo Story Frame
 * Showcases: real photography (hand-light.jpg) inside an asymmetric editorial
 * matte frame with slow Ken Burns push, drawing gold accents, and modern story
 * typography — ideal for testimonies, baptisms, and missions stories.
 */
export const S13_EditorialPhotoStory: React.FC = () => {
  const { frame, t } = useTimeline();
  const imgReveal = easeOutExpo((frame - 4) / 36);
  const kenBurns = 1.04 + 0.05 * (0.5 - 0.5 * Math.cos(TAU * t));
  const frameP = easeOutExpo((frame - 16) / 40);

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(125deg, #16120f 0%, #0e0b09 100%)",
        overflow: "hidden",
      }}
    >
      {/* Subtle warm blurred photo echo in the far wings for cohesive color harmony */}
      <Img
        src={staticFile("media/hand-light.jpg")}
        style={{
          position: "absolute",
          inset: 0,
          width: WALL_W,
          height: WALL_H,
          objectFit: "cover",
          opacity: 0.14,
          filter: "blur(36px) saturate(1.2)",
        }}
      />

      <OpticalGlow x={680} y={350} radius={460} color="244, 174, 92" intensity={0.22} />

      <SafeBox
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 44,
          textAlign: "left",
        }}
      >
        {/* Left: Editorial Photo Card with Ken Burns + Gold Corner Brackets */}
        <div
          style={{
            position: "relative",
            width: 430,
            height: 460,
            flexShrink: 0,
            opacity: imgReveal,
            transform: `translateX(${(1 - imgReveal) * -32}px)`,
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              borderRadius: 12,
              overflow: "hidden",
              boxShadow: "0 28px 60px rgba(0, 0, 0, 0.62)",
              border: "1px solid rgba(242, 206, 134, 0.25)",
            }}
          >
            <Img
              src={staticFile("media/hand-light.jpg")}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: `scale(${kenBurns})`,
                filter: "contrast(1.06) saturate(1.05)",
              }}
            />
          </div>

          {/* Drawing gold editorial corner brackets */}
          <svg
            width={454}
            height={484}
            style={{ position: "absolute", left: -12, top: -12, pointerEvents: "none" }}
          >
            <DrawPath d="M 0 42 L 0 0 L 42 0" progress={frameP} stroke="#e7be6a" strokeWidth={2.2} />
            <DrawPath
              d="M 454 442 L 454 484 L 412 484"
              progress={frameP}
              stroke="#e7be6a"
              strokeWidth={2.2}
            />
          </svg>
        </div>

        {/* Right: Story Copy */}
        <div style={{ flex: 1 }}>
          <MaskedLine delay={12} duration={24} distance={22}>
            <div
              style={{
                font: `600 16px/1 ${FONTS.MONO}`,
                letterSpacing: 5,
                color: "#e6b863",
                textTransform: "uppercase",
                marginBottom: 18,
              }}
            >
              STORY OF LIFE CHANGE
            </div>
          </MaskedLine>

          <MaskedLine delay={20} duration={30} distance={48}>
            <div
              style={{
                font: `400 48px/1.2 ${FONTS.DISPLAY}`,
                color: "#faf5ec",
                marginBottom: 18,
              }}
            >
              “Even when I couldn’t see the next step,{" "}
              <GoldFoilText>He hadn’t lost His place.</GoldFoilText>”
            </div>
          </MaskedLine>

          <MaskedLine delay={36} duration={26} distance={26}>
            <div
              style={{
                font: `500 24px/1.45 ${FONTS.EDITORIAL_ITALIC}`,
                color: "rgba(240, 228, 208, 0.78)",
              }}
            >
              Real stories of grace, endurance, and new life in our church family.
            </div>
          </MaskedLine>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S14 — Candlelight Reflective Prayer Atmosphere
 * Showcases: real flame footage softly feathered into the 437px wings + 160-particle
 * warm bokeh ember field + ultra-calm breathing serif reflection for sanctuary prayer.
 */
export const S14_ReflectivePrayerAtmosphere: React.FC = () => {
  const { frame, t } = useTimeline();
  const breath = 1 + 0.012 * Math.sin(TAU * t);

  return (
    <AbsoluteFill style={{ background: "#0b0806", overflow: "hidden" }}>
      {/* Soft flame footage subtly blended into the wings */}
      <Loop durationInFrames={240}>
        <OffthreadVideo
          src={staticFile("media/pexels-flame.mp4")}
          muted
          style={{
            width: WALL_W,
            height: WALL_H,
            objectFit: "cover",
            opacity: 0.34,
            filter: "blur(6px) contrast(1.15) saturate(1.15)",
            WebkitMaskImage:
              "radial-gradient(ellipse 42% 66% at 50% 50%, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.92) 100%)",
            maskImage:
              "radial-gradient(ellipse 42% 66% at 50% 50%, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.92) 100%)",
          }}
        />
      </Loop>

      {/* Warm hearth glow */}
      <OpticalGlow x={950} y={370} radius={580} color="245, 162, 68" intensity={0.28} />

      {/* 160 depth-layered floating warm candlelight bokeh & dust */}
      <ParticleWings
        count={160}
        color="255, 206, 128"
        wingsOnly={false}
        maxRadius={8.5}
        opacity={0.55}
        seed={14}
      />

      <SafeBox style={{ transform: `scale(${breath})` }}>
        <MaskedLine delay={8} duration={28} distance={20}>
          <div
            style={{
              font: `600 18px/1 ${FONTS.CINEMA}`,
              letterSpacing: 9,
              color: "#e8be76",
              marginBottom: 28,
            }}
          >
            PAUSE & REFLECT
          </div>
        </MaskedLine>

        <MaskedLine delay={18} duration={34} distance={48}>
          <div
            style={{
              font: `500 54px/1.28 ${FONTS.EDITORIAL}`,
              color: "#fbf6ee",
              maxWidth: 940,
            }}
          >
            When God is quiet, another voice gets loud.
          </div>
        </MaskedLine>

        <div
          style={{
            width: 120 * easeOutExpo((frame - 34) / 36),
            height: 1.5,
            background: "linear-gradient(90deg, transparent, #e8be76, transparent)",
            margin: "28px 0",
          }}
        />

        <MaskedLine delay={42} duration={36} distance={40}>
          <div
            style={{
              font: `500 52px/1.25 ${FONTS.EDITORIAL_ITALIC}`,
            }}
          >
            <GoldFoilText>Whose voice do you replay at 2 a.m.?</GoldFoilText>
          </div>
        </MaskedLine>
      </SafeBox>
    </AbsoluteFill>
  );
};

/**
 * S15 — Broadcast-Grade QR & Next-Step Response Slide
 * Showcases: real story-qr.png inside an animated gold viewfinder scanner frame,
 * WebGL2 aurora backdrop, crisp left-aligned CTA typography — strictly inside
 * the [437, 1463] safe box.
 */
export const S15_ModernQRNextStep: React.FC = () => {
  const { frame, t, springIn } = useTimeline();
  const qrPop = springIn(16, { damping: 16, stiffness: 120, mass: 0.85 });
  const bracketP = easeOutExpo((frame - 22) / 36);
  const scanY = 26 + (0.5 - 0.5 * Math.cos(TAU * t * 2)) * 276;

  return (
    <AbsoluteFill style={{ background: "#0a101b", overflow: "hidden" }}>
      <ShaderStage fragmentShader={AURORA_SILK_SHADER} opacity={0.78} />
      <ParticleWings count={80} color="246, 214, 152" wingsOnly maxRadius={6} opacity={0.44} seed={15} />

      <SafeBox
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 48,
          textAlign: "left",
        }}
      >
        {/* Left: Crisp Next-Step CTA */}
        <div style={{ flex: 1 }}>
          <MaskedLine delay={6} duration={24} distance={20}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                padding: "8px 16px",
                borderRadius: 999,
                background: "rgba(242, 206, 134, 0.14)",
                border: "1px solid rgba(242, 206, 134, 0.35)",
                marginBottom: 22,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "#f4d284",
                }}
              />
              <span
                style={{
                  font: `600 14px/1 ${FONTS.MONO}`,
                  letterSpacing: 3,
                  color: "#f4d284",
                }}
              >
                NEXT STEP · THIS WEEK
              </span>
            </div>
          </MaskedLine>

          <MaskedLine delay={12} duration={30} distance={54}>
            <div
              style={{
                font: `800 64px/1.08 ${FONTS.SANS}`,
                color: "#fbfaf6",
                letterSpacing: -1.5,
                marginBottom: 18,
              }}
            >
              Share Your{" "}
              <GoldFoilText>Story</GoldFoilText>
            </div>
          </MaskedLine>

          <MaskedLine delay={24} duration={28} distance={30}>
            <div
              style={{
                font: `400 26px/1.45 ${FONTS.SANS}`,
                color: "rgba(232, 237, 246, 0.84)",
                marginBottom: 26,
              }}
            >
              Scan the code to share how God has met you in the waiting — or request prayer from our team.
            </div>
          </MaskedLine>

          <MaskedLine delay={36} duration={24} distance={20}>
            <div
              style={{
                font: `600 20px/1 ${FONTS.MONO}`,
                color: "#f2ce86",
                letterSpacing: 1.5,
              }}
            >
              POINT YOUR CAMERA TO BEGIN →
            </div>
          </MaskedLine>
        </div>

        {/* Right: Animated Gold Viewfinder QR Card */}
        <div
          style={{
            position: "relative",
            width: 344,
            height: 344,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${0.86 + 0.14 * qrPop})`,
            opacity: easeOutCubic((frame - 12) / 22),
          }}
        >
          {/* Soft golden halo behind QR card */}
          <OpticalGlow x={172} y={172} radius={210} color="244, 206, 130" intensity={0.34} />

          {/* Warm anti-halation scannable ISO/IEC 18004 QR card */}
          <div
            style={{
              position: "relative",
              width: 300,
              height: 300,
              borderRadius: 22,
              background: "#f8f6f0",
              padding: 16,
              boxSizing: "border-box",
              boxShadow: "0 24px 56px rgba(0,0,0,0.52)",
              overflow: "hidden",
            }}
          >
            <QrCodeSvg value="https://example.org/story" size={268} />
          </div>

          {/* Drawing gold viewfinder corners */}
          <svg
            width={344}
            height={344}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            <DrawPath d="M 4 46 L 4 4 L 46 4" progress={bracketP} stroke="#f5d58a" strokeWidth={3.5} />
            <DrawPath d="M 298 4 L 340 4 L 340 46" progress={bracketP} stroke="#f5d58a" strokeWidth={3.5} />
            <DrawPath d="M 4 298 L 4 340 L 46 340" progress={bracketP} stroke="#f5d58a" strokeWidth={3.5} />
            <DrawPath d="M 298 340 L 340 340 L 340 298" progress={bracketP} stroke="#f5d58a" strokeWidth={3.5} />
          </svg>
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
