import React from "react";
import { AbsoluteFill } from "remotion";
import { OpticalGlow } from "../../../core/Materials";
import { SafeBox } from "../../../core/SafeBox";
import { TAU, WALL_W, useTimeline } from "../../../core/constants";
import { FOUNDRY_FONTS } from "../../tokens/foundryFonts";
import {
  BaselineGlide,
  EmphasisBloom,
  KerningSettle,
  LuminanceWave,
  RoughAnnotation,
} from "../../primitives/WordMotion";

/**
 * Tier-1 Foundry Subtle Word Motion Showcase
 * Proves that restrained, foundry-grade typography + subtle word micro-motions
 * (zero heavy 3D!) feels museum-grade and deeply reverent on a 1900x700 LED wall.
 */
export const FoundryWordWhisperMotif: React.FC<{
  kicker?: string;
  headline?: string;
  subtitle?: string;
  reference?: string;
  showGuides?: boolean;
}> = ({
  kicker = "PSALM 46:10 · STILLNESS",
  headline,
  subtitle = "that I am God. I will be exalted among the nations, I will be exalted in the earth.",
  showGuides = false,
}) => {
  const { t } = useTimeline();
  const breath = 1 + 0.008 * Math.sin(TAU * t);

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(180deg, #101218 0%, #090b0f 100%)",
        overflow: "hidden",
      }}
    >
      {/* Ultra-quiet top stage wash (strictly <= 16% wall luminance) */}
      <OpticalGlow x={WALL_W / 2} y={180} radius={540} color="232, 194, 128" intensity={0.14} />

      <SafeBox showGuides={showGuides} style={{ transform: `scale(${breath})` }}>
        {/* 1. A24 Kerning-Compression Settle Kicker */}
        <KerningSettle delay={4} duration={28} fromEm={0.32} toEm={0.20}>
          <div
            style={{
              font: `500 16px/1 ${FOUNDRY_FONTS.GEIST_MONO}`,
              color: "#d4b472",
              textTransform: "uppercase",
              marginBottom: 34,
            }}
          >
            {kicker}
          </div>
        </KerningSettle>

        {/* 2. BaselineGlide + Zero-Reflow Variable EmphasisBloom + Seeded RoughJS Underline */}
        <BaselineGlide delay={14} duration={26} style={{ paddingBottom: "0.24em", marginBottom: "-0.12em" }}>
          <div
            style={{
              font: `400 84px/1.12 ${FOUNDRY_FONTS.BOSKA}`,
              color: "#f5f1e8",
              display: "flex",
              alignItems: "baseline",
              justifyContent: "center",
              flexWrap: "wrap",
              gap: "0 20px",
            }}
          >
            {headline !== undefined ? (
              <span>{headline}</span>
            ) : (
              <>
                <span>Be</span>
                <EmphasisBloom delay={36} duration={20} fromColor="#f5f1e8" toColor="#f0cf80">
                  still,
                </EmphasisBloom>
                <span>and</span>
                <span style={{ position: "relative", display: "inline-block" }}>
                  know
                  <RoughAnnotation
                    kind="underline"
                    width={196}
                    height={14}
                    color="#ecc978"
                    strokeWidth={2.6}
                    seed={42}
                    delay={52}
                    duration={24}
                    style={{ position: "absolute", left: -2, bottom: -6 }}
                  />
                </span>
              </>
            )}
          </div>
        </BaselineGlide>

        {/* 3. Luminance-Wave Reading Cadence in Newsreader Italic */}
        {subtitle && (
          <div style={{ marginTop: 30, maxWidth: 840 }}>
            <LuminanceWave
              text={subtitle}
              delay={64}
              framesPerWord={4}
              baseOpacity={0.32}
              baseColor="#c9c3b8"
              highlightColor="#f5f1e8"
              accentWord="exalted"
              accentColor="#ecc978"
              style={{
                font: `400 34px/1.44 ${FOUNDRY_FONTS.NEWSREADER_ITALIC}`,
                textAlign: "center",
              }}
            />
          </div>
        )}
      </SafeBox>
    </AbsoluteFill>
  );
};
