import React from "react";
import { CinemaPlateStage } from "../core/CinemaPlateStage";
import { FONTS } from "../core/fonts";
import { SafeBox } from "../core/SafeBox";
import {
  CalligraphyWrite,
  DrawPath,
  GoldFoilText,
  MaskedLine,
} from "../core/Materials";
import { WALL_H, WALL_W, easeOutCubic, easeOutExpo, useTimeline } from "../core/constants";

/**
 * P01 — Photorealistic Bethlehem Lantern (Setup #3 Demo)
 * Ultra-realistic ARRI Alexa cinema still + live flickering candlelight on the
 * brass lantern + floating night dust + Tegaki gold calligraphy.
 */
export const P01_PhotoBethlehemLantern: React.FC = () => {
  const { frame } = useTimeline();
  const ruleP = easeOutExpo((frame - 16) / 38);

  return (
    <CinemaPlateStage
      plate="plates/bethlehem-lantern.jpg"
      lighting="candlelight"
      centerScrim="dark"
      particles
    >
      <svg
        width={WALL_W}
        height={WALL_H}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <DrawPath
          d="M 670 538 L 1230 538"
          progress={ruleP}
          stroke="#e8c376"
          strokeWidth={1.3}
          opacity={0.55}
          spark
        />
      </svg>

      <SafeBox>
        <CalligraphyWrite
          text="the light shines in the darkness"
          size={66}
          delay={8}
          duration={54}
          variant="gold"
          style={{ marginBottom: 18 }}
        />

        <MaskedLine delay={28} duration={34} distance={56}>
          <div
            style={{
              font: `600 50px/1.22 ${FONTS.CINEMA}`,
              color: "#fbf7ef",
              letterSpacing: 4,
              textShadow: "0 10px 34px rgba(0,0,0,0.78)",
              whiteSpace: "nowrap",
            }}
          >
            AND THE DARKNESS HAS NOT
          </div>
        </MaskedLine>
        <MaskedLine delay={38} duration={34} distance={56}>
          <div
            style={{
              font: `700 66px/1.15 ${FONTS.CINEMA}`,
              letterSpacing: 6,
              textShadow: "0 10px 34px rgba(0,0,0,0.78)",
            }}
          >
            <GoldFoilText>OVERCOME IT.</GoldFoilText>
          </div>
        </MaskedLine>

        <MaskedLine delay={52} duration={26} distance={22}>
          <div
            style={{
              font: `600 19px/1 ${FONTS.CINEMA}`,
              letterSpacing: 9,
              color: "#e6c278",
              marginTop: 26,
            }}
          >
            JOHN 1:5 · ESV
          </div>
        </MaskedLine>
      </SafeBox>
    </CinemaPlateStage>
  );
};

/**
 * P02 — Photorealistic Limestone Cave Dawn (Setup #3 Demo)
 * 70mm limestone arch sunrise still + live WebGL2 volumetric god rays streaming
 * through the rock opening + slow 2.5D camera push + crisp dark-umber typography.
 */
export const P02_PhotoEmptyTombDawn: React.FC = () => {
  const { frame } = useTimeline();
  const lineP = easeOutExpo((frame - 14) / 36);

  return (
    <CinemaPlateStage
      plate="plates/cave-dawn.jpg"
      lighting="dawn-rays"
      centerScrim="light"
      particles
    >
      <SafeBox>
        <MaskedLine delay={6} duration={26} distance={22}>
          <div
            style={{
              font: `600 18px/1 ${FONTS.CINEMA}`,
              letterSpacing: 9,
              color: "#6b441c",
              marginBottom: 18,
            }}
          >
            MATTHEW 28:6 · EASTER DAWN
          </div>
        </MaskedLine>

        <MaskedLine delay={14} duration={34} distance={74}>
          <div
            style={{
              font: `700 84px/1.05 ${FONTS.CINEMA}`,
              color: "#2a1a0c",
              letterSpacing: 6,
              textShadow: "0 4px 24px rgba(255, 240, 206, 0.72)",
            }}
          >
            HE IS NOT HERE
          </div>
        </MaskedLine>

        <div
          style={{
            width: 240 * lineP,
            height: 2,
            background: "linear-gradient(90deg, transparent, #9c5b18, transparent)",
            margin: "18px 0 14px",
          }}
        />

        <CalligraphyWrite
          text="for He has risen, as He said"
          size={68}
          delay={34}
          duration={52}
          variant="terracotta"
        />
      </SafeBox>
    </CinemaPlateStage>
  );
};

/**
 * P03 — Photorealistic Scholar's Desk & Blank Parchment (Setup #3 Demo)
 * Overhead macro photograph of candlelit walnut study desk + flickering candle
 * glow + live Tegaki calligraphy writing directly onto the center parchment folio.
 */
export const P03_PhotoScholarDesk: React.FC = () => {
  const { frame } = useTimeline();

  return (
    <CinemaPlateStage
      plate="plates/scholar-desk.jpg"
      lighting="warm-desk"
      centerScrim="none"
      particles
    >
      <SafeBox style={{ padding: "0 104px" }}>
        <CalligraphyWrite
          text="Your Word"
          size={78}
          delay={8}
          duration={44}
          variant="terracotta"
          style={{ marginBottom: 10 }}
        />

        <MaskedLine delay={26} duration={30} distance={42}>
          <div
            style={{
              font: `500 44px/1.32 ${FONTS.EDITORIAL}`,
              color: "#2c1e12",
            }}
          >
            is a lamp to my feet
            <br />
            <span style={{ fontStyle: "italic", color: "#8c3310", fontWeight: 600 }}>
              and a light to my path.
            </span>
          </div>
        </MaskedLine>

        <div
          style={{
            marginTop: 24,
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: easeOutCubic((frame - 48) / 24),
          }}
        >
          <div style={{ width: 46, height: 1.2, background: "#8c612a" }} />
          <span
            style={{
              font: `600 17px/1 ${FONTS.CINEMA}`,
              letterSpacing: 7,
              color: "#5d3d1c",
            }}
          >
            PSALM 119:105
          </span>
          <div style={{ width: 46, height: 1.2, background: "#8c612a" }} />
        </div>
      </SafeBox>
    </CinemaPlateStage>
  );
};
