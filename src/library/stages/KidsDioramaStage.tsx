import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { AutoFitHeadline } from "../../core/AutoFitText";
import { SafeBox } from "../../core/SafeBox";
import { WALL_H, WALL_W } from "../../core/constants";
import { FOUNDRY_FONTS } from "../tokens/foundryFonts";

export interface KidsDioramaStageProps {
  kicker?: string;
  headline?: string;
  subtitle?: string;
  showGuides?: boolean;
}

/**
 * Tactile 12fps Cut-Paper Diorama Stage for Family / Kids / VBS Sundays.
 * Quantizes animation to 12fps stepped motion (`Math.floor(frame / 2.5)`) inside a
 * 30fps container to create warm handcrafted stop-motion paper charm while keeping
 * every word crisp inside the Sample 1026x560 SafeBox.
 */
export const KidsDioramaStage: React.FC<KidsDioramaStageProps> = ({
  kicker = "FAMILY SUNDAY · STORYBOOK SERIES",
  headline = "God Keeps Every Promise",
  subtitle = "Handcrafted tactile cut-paper layers quantized to warm 12fps stop-motion.",
  showGuides = false,
}) => {
  const rawFrame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const uid = React.useId().replace(/:/g, "");
  const shadowFilterId = `paperShadow-${uid}`;

  // Quantize to 12fps tactile steps (2.5 frames per step at 30fps)
  const stepFrame = Math.floor(rawFrame / 2.5) * 2.5;
  const loopPhase = (stepFrame / Math.max(1, durationInFrames)) * Math.PI * 2;

  const enterP = interpolate(stepFrame, [0, 32], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const subP = interpolate(stepFrame, [18, 46], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cloudDrift = Math.sin(loopPhase) * 24;
  const sunBob = Math.cos(loopPhase) * 8;
  const hillBackY = interpolate(enterP, [0, 1], [54, 0]);
  const hillFrontY = interpolate(enterP, [0, 1], [86, 0]);

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(180deg, #1b365d 0%, #2b547e 48%, #4d7ea8 100%)",
        overflow: "hidden",
      }}
    >
      {/* Layered Tactile Cut-Paper SVG Diorama */}
      <svg
        width={WALL_W}
        height={WALL_H}
        viewBox={`0 0 ${WALL_W} ${WALL_H}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <filter id={shadowFilterId} x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="-6" stdDeviation="8" floodColor="#091526" floodOpacity="0.34" />
          </filter>
        </defs>

        {/* Warm paper sun in left wing */}
        <g transform={`translate(215, ${155 + sunBob})`} filter={`url(#${shadowFilterId})`}>
          <circle cx="0" cy="0" r="64" fill="#f6c75a" />
          <circle cx="0" cy="0" r="46" fill="#fae199" opacity="0.65" />
        </g>

        {/* Tactile cut-paper clouds strictly inside outer wings (clear of x ∈ [437, 1463]) */}
        <g transform={`translate(${1502 + cloudDrift}, 135)`} filter={`url(#${shadowFilterId})`}>
          <path
            d="M 0 42 C 0 18 22 4 46 10 C 60 -10 104 -10 118 12 C 144 8 168 24 168 42 Z"
            fill="#faf4e8"
          />
        </g>
        <g transform={`translate(${240 - cloudDrift * 0.7}, 240)`} filter={`url(#${shadowFilterId})`}>
          <path
            d="M 0 34 C 0 14 18 4 36 8 C 48 -8 82 -8 94 10 C 114 8 132 20 132 34 Z"
            fill="#f2e9d8"
            opacity="0.88"
          />
        </g>

        {/* Distant paper mountain range */}
        <path
          d="M -20 720 L -20 515 Q 240 430 520 505 Q 950 595 1380 495 Q 1660 425 1920 510 L 1920 720 Z"
          fill="#2d6a62"
          filter={`url(#${shadowFilterId})`}
          transform={`translate(0, ${hillBackY})`}
        />

        {/* Midground rolling paper hill */}
        <path
          d="M -20 720 L -20 580 Q 340 495 760 590 Q 1240 675 1620 545 Q 1790 498 1920 555 L 1920 720 Z"
          fill="#4a8c6f"
          filter={`url(#${shadowFilterId})`}
          transform={`translate(0, ${hillFrontY * 0.65})`}
        />

        {/* Foreground warm terracotta storybook ridge */}
        <path
          d="M -20 720 L -20 635 Q 260 580 540 645 Q 980 710 1460 630 Q 1740 588 1920 638 L 1920 720 Z"
          fill="#c96843"
          filter={`url(#${shadowFilterId})`}
          transform={`translate(0, ${hillFrontY})`}
        />
      </svg>

      {/* Crisp Storybook Typography inside Sample SafeBox */}
      <SafeBox showGuides={showGuides} style={{ paddingBottom: 72 }}>
        <div
          style={{
            display: "inline-block",
            padding: "10px 22px",
            borderRadius: 999,
            background: "#f6c75a",
            color: "#1b2a41",
            font: `700 17px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            marginBottom: 24,
            opacity: enterP,
            transform: `translateY(${(1 - enterP) * 18}px)`,
            boxShadow: "0 8px 20px rgba(9, 21, 38, 0.28)",
          }}
        >
          {kicker}
        </div>

        <div
          style={{
            opacity: enterP,
            transform: `translateY(${(1 - enterP) * 26}px)`,
          }}
        >
          <AutoFitHeadline
            text={headline}
            fontFamily={FOUNDRY_FONTS.CABINET}
            fontWeight={700}
            maxWidth={980}
            minSize={42}
            maxSize={80}
            accentMode="color"
            accentColor="#f6c75a"
            style={{
              color: "#faf6ee",
              letterSpacing: "-0.02em",
              textShadow: "0 10px 26px rgba(9, 21, 38, 0.45)",
            }}
          />
        </div>

        <div
          style={{
            font: `500 28px/1.36 ${FOUNDRY_FONTS.SATOSHI}`,
            color: "#f5efe2",
            marginTop: 18,
            maxWidth: 760,
            opacity: subP,
            transform: `translateY(${(1 - subP) * 16}px)`,
          }}
        >
          {subtitle}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
