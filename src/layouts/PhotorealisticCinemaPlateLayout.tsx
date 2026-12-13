import React from "react";
import { AutoFitHeadline, RichText } from "../core/AutoFitText";
import { useHoldMode } from "../core/choreography";
import { CinemaPlateStage } from "../core/CinemaPlateStage";
import { DepthPlateStage } from "../core/DepthPlateStage";
import { easeOutCubic, easeOutExpo, useTimeline } from "../core/constants";
import { FONTS } from "../core/fonts";
import { CalligraphyWrite, DrawPath, MaskedLine } from "../core/Materials";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import type { LayoutProps } from "./TitleAndTeachingLayouts";

/**
 * First-class data-driven Photorealistic 2.5D Cinema Plate layout.
 * Works with any 1900×700 wing-framed plate in public/plates/ (generated in chat,
 * via Nano Banana `npm run gen:plate`, or ingested via `npm run ingest:plates`).
 */
export const PhotorealisticCinemaPlateLayout: React.FC<LayoutProps> = ({ slide }) => {
  const { frame, width, height } = useTimeline();
  const holdOnly = useHoldMode();
  const box = useSafeBox();
  const lighting = slide.plateLighting ?? "candlelight";
  const isLightSurface = lighting === "dawn-rays" || lighting === "warm-desk";
  const scrim =
    slide.plateScrim ?? (lighting === "warm-desk" ? "none" : isLightSurface ? "light" : "dark");
  const plateSrc = slide.mediaSrc ?? "plates/bethlehem-lantern.jpg";
  const ruleP = holdOnly ? 1 : easeOutExpo((frame - 16) / 38);
  const ruleY = Math.round(box.bottomY - box.height * 0.14);
  const ruleHalfW = Math.round(Math.min(280, box.width * 0.28));
  const cx = Math.round(width * 0.5);

  const inkPrimary = isLightSurface ? "#2a1c10" : "#fbf7ef";
  const inkSecondary = isLightSurface ? "#6b441c" : "#e6c278";
  const accentColor = isLightSurface ? "#9c3912" : "#f3d286";
  const scriptVariant = isLightSurface ? "terracotta" : "gold";

  const mainLines =
    slide.lines && slide.lines.length > 0
      ? slide.lines
      : slide.headline
        ? [slide.headline]
        : slide.body
          ? [slide.body]
          : [];

  const useTrueDepth = Boolean(slide.depthSrc || slide.plateParallax != null || plateSrc.startsWith("plates/"));
  const StageWrap: React.FC<{ children: React.ReactNode }> = ({ children }) =>
    useTrueDepth ? (
      <DepthPlateStage
        plate={plateSrc}
        depthMap={slide.depthSrc}
        parallax={slide.plateParallax ?? 0.026}
        focusDepth={slide.plateFocusDepth ?? 0.52}
        aperture={slide.plateAperture ?? 0.004}
        lighting={lighting}
        centerScrim={scrim}
        particles
      >
        {children}
      </DepthPlateStage>
    ) : (
      <CinemaPlateStage
        plate={plateSrc}
        lighting={lighting}
        centerScrim={scrim}
        particles
      >
        {children}
      </CinemaPlateStage>
    );

  return (
    <StageWrap>
      {!isLightSurface && (
        <svg
          width={width}
          height={height}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <DrawPath
            d={`M ${cx - ruleHalfW} ${ruleY} L ${cx + ruleHalfW} ${ruleY}`}
            progress={ruleP}
            stroke="#e8c376"
            strokeWidth={1.3}
            opacity={0.55}
            spark
          />
        </svg>
      )}

      <SafeBox
        showGuides={slide.showGuides}
        style={{ padding: lighting === "warm-desk" ? "0 96px" : "0 24px" }}
      >
        {slide.kicker && (
          <MaskedLine delay={4} duration={24} distance={20}>
            <div
              style={{
                font: `600 18px/1 ${FONTS.CINEMA}`,
                letterSpacing: 9,
                color: inkSecondary,
                textTransform: "uppercase",
                marginBottom: 16,
              }}
            >
              {slide.kicker}
            </div>
          </MaskedLine>
        )}

        {slide.script && (
          <CalligraphyWrite
            text={slide.script}
            size={lighting === "warm-desk" ? 72 : 66}
            delay={8}
            duration={50}
            variant={scriptVariant}
            style={{ marginBottom: 14 }}
          />
        )}

        {mainLines.length === 1 && lighting !== "warm-desk" ? (
          <MaskedLine delay={24} duration={32} distance={52}>
            <AutoFitHeadline
              text={mainLines[0]}
              fontFamily={FONTS.CINEMA}
              fontWeight={700}
              minSize={40}
              maxSize={84}
              letterSpacing="4px"
              accentMode={isLightSurface ? "color" : "foil"}
              accentColor={accentColor}
              style={{
                color: inkPrimary,
                textShadow: isLightSurface
                  ? "0 3px 18px rgba(255, 244, 222, 0.55)"
                  : "0 10px 34px rgba(0, 0, 0, 0.78)",
              }}
            />
          </MaskedLine>
        ) : (
          mainLines.map((line, i) => (
            <MaskedLine key={i} delay={24 + i * 12} duration={32} distance={52}>
              <div
                style={{
                  font:
                    lighting === "warm-desk"
                      ? `500 44px/1.32 ${FONTS.EDITORIAL}`
                      : `700 ${mainLines.length > 1 ? 54 : 68}px/1.16 ${FONTS.CINEMA}`,
                  color: inkPrimary,
                  letterSpacing: lighting === "warm-desk" ? 0 : 4,
                  textWrap: "balance",
                  textShadow: isLightSurface
                    ? "0 3px 18px rgba(255, 244, 222, 0.55)"
                    : "0 10px 34px rgba(0, 0, 0, 0.78)",
                }}
              >
                <RichText
                  text={line}
                  accentMode={isLightSurface ? "color" : "foil"}
                  accentColor={accentColor}
                />
              </div>
            </MaskedLine>
          ))
        )}

        {slide.body && slide.headline && (
          <MaskedLine delay={40} duration={28} distance={28}>
            <div
              style={{
                font: `500 32px/1.35 ${FONTS.EDITORIAL_ITALIC}`,
                color: isLightSurface ? "#5a3a1d" : "#f2e7d4",
                marginTop: 14,
                maxWidth: 880,
              }}
            >
              <RichText text={slide.body} accentMode="color" accentColor={accentColor} />
            </div>
          </MaskedLine>
        )}

        {slide.reference && (
          <div
            style={{
              marginTop: 26,
              display: "flex",
              alignItems: "center",
              gap: 14,
              opacity: holdOnly ? 1 : easeOutCubic((frame - 50) / 24),
            }}
          >
            {isLightSurface && (
              <div style={{ width: 46, height: 1.2, background: "#8c612a" }} />
            )}
            <span
              style={{
                font: `600 18px/1 ${FONTS.CINEMA}`,
                letterSpacing: 8,
                color: inkSecondary,
              }}
            >
              {slide.reference}
            </span>
            {isLightSurface && (
              <div style={{ width: 46, height: 1.2, background: "#8c612a" }} />
            )}
          </div>
        )}
      </SafeBox>
    </StageWrap>
  );
};
