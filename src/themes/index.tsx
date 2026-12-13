import React from "react";
import { AbsoluteFill, Img, Loop, OffthreadVideo, staticFile } from "remotion";
import { AdventBackdrop } from "../core/AdventBackdrop";
import { FONTS } from "../core/fonts";
import { OpticalGlow, PaperPrintOverlay } from "../core/Materials";
import {
  AURORA_SILK_SHADER,
  GOD_RAYS_SHADER,
  ParticleWings,
  ShaderStage,
} from "../core/WebGLStage";
import { SlideTone, ThemeId } from "../core/schema";
import { TAU, WALL_H, WALL_W, useTimeline } from "../core/constants";

export interface ThemeTokens {
  id: ThemeId;
  name: string;
  isDark: (tone: SlideTone) => boolean;
  bg: (tone: SlideTone) => string;
  ink: (tone: SlideTone) => string;
  inkMuted: (tone: SlideTone) => string;
  accent: (tone: SlideTone) => string;
  scriptVariant: (tone: SlideTone) => "gold" | "terracotta" | "cream" | "ink";
  accentMode: (tone: SlideTone) => "foil" | "color" | "italic";
  cardBg: (tone: SlideTone) => string;
  cardBorder: (tone: SlideTone) => string;
  displayFont: string;
  bodyFont: string;
  italicFont: string;
  kickerFont: string;
  monoFont: string;
}

export const THEMES: Record<ThemeId, ThemeTokens> = {
  "advent-2026": {
    id: "advent-2026",
    name: "Advent 2026 — Burnt Orange, Cream & 24k Foil",
    isDark: (tone) => tone !== "light",
    bg: (tone) => (tone === "light" ? "#fbf7e2" : "#d9461a"),
    ink: (tone) => (tone === "light" ? "#6f210a" : "#fbf7e2"),
    inkMuted: (tone) => (tone === "light" ? "#a83816" : "#fae1bf"),
    accent: (tone) => (tone === "light" ? "#d9461a" : "#f0d284"),
    scriptVariant: (tone) => (tone === "light" ? "terracotta" : "gold"),
    accentMode: (tone) => (tone === "light" ? "color" : "foil"),
    cardBg: (tone) =>
      tone === "light" ? "rgba(217,70,26,0.06)" : "rgba(56,14,2,0.28)",
    cardBorder: (tone) =>
      tone === "light" ? "rgba(217,70,26,0.26)" : "rgba(240,210,132,0.34)",
    displayFont: FONTS.DISPLAY,
    bodyFont: FONTS.EDITORIAL,
    italicFont: FONTS.EDITORIAL_ITALIC,
    kickerFont: FONTS.CINEMA,
    monoFont: FONTS.MONO,
  },
  "cinema-hebrews": {
    id: "cinema-hebrews",
    name: "Anamorphic Cinema — Bronze, Canyon & God Rays",
    isDark: () => true,
    bg: () => "#090807",
    ink: () => "#faf5ec",
    inkMuted: () => "#e8c488",
    accent: () => "#f0d284",
    scriptVariant: () => "gold",
    accentMode: () => "foil",
    cardBg: () => "rgba(20,16,12,0.58)",
    cardBorder: () => "rgba(240,210,132,0.28)",
    displayFont: FONTS.CINEMA,
    bodyFont: FONTS.EDITORIAL,
    italicFont: FONTS.EDITORIAL_ITALIC,
    kickerFont: FONTS.SANS,
    monoFont: FONTS.MONO,
  },
  "editorial-swiss": {
    id: "editorial-swiss",
    name: "Editorial Swiss — Obsidian, Amber & Crisp Sans",
    isDark: (tone) => tone !== "light",
    bg: (tone) => (tone === "light" ? "#f4f2ec" : "#0e1015"),
    ink: (tone) => (tone === "light" ? "#15171d" : "#f8f6f0"),
    inkMuted: (tone) => (tone === "light" ? "#5a5f6d" : "#d9dde6"),
    accent: (tone) => (tone === "light" ? "#b8741e" : "#e7b963"),
    scriptVariant: (tone) => (tone === "light" ? "ink" : "gold"),
    accentMode: (tone) => (tone === "light" ? "color" : "foil"),
    cardBg: (tone) =>
      tone === "light" ? "rgba(18,20,28,0.05)" : "rgba(255,248,236,0.05)",
    cardBorder: (tone) =>
      tone === "light" ? "rgba(18,20,28,0.16)" : "rgba(235,194,122,0.24)",
    displayFont: FONTS.SANS,
    bodyFont: FONTS.SANS,
    italicFont: FONTS.EDITORIAL_ITALIC,
    kickerFont: FONTS.MONO,
    monoFont: FONTS.MONO,
  },
  "glass-aurora": {
    id: "glass-aurora",
    name: "Glass & Aurora — Midnight Teal, Amber Silk & Frosted Glass",
    isDark: () => true,
    bg: () => "#0a101b",
    ink: () => "#fcfaf5",
    inkMuted: () => "#dce4f0",
    accent: () => "#f2ce86",
    scriptVariant: () => "gold",
    accentMode: () => "foil",
    cardBg: () =>
      "linear-gradient(135deg, rgba(255,255,255,0.11) 0%, rgba(16,24,38,0.52) 100%)",
    cardBorder: () => "rgba(250,226,174,0.28)",
    displayFont: FONTS.EDITORIAL,
    bodyFont: FONTS.SANS,
    italicFont: FONTS.EDITORIAL_ITALIC,
    kickerFont: FONTS.CINEMA,
    monoFont: FONTS.MONO,
  },
  "botanical-woodcut": {
    id: "botanical-woodcut",
    name: "Botanical Woodcut — Cotton Rag, Olive Etching & Terracotta",
    isDark: () => false,
    bg: () => "#f4ede0",
    ink: () => "#2a2018",
    inkMuted: () => "#5f4934",
    accent: () => "#b83a14",
    scriptVariant: () => "terracotta",
    accentMode: () => "color",
    cardBg: () => "rgba(42,32,24,0.04)",
    cardBorder: () => "rgba(155,122,82,0.42)",
    displayFont: FONTS.DISPLAY,
    bodyFont: FONTS.EDITORIAL,
    italicFont: FONTS.EDITORIAL_ITALIC,
    kickerFont: FONTS.CINEMA,
    monoFont: FONTS.MONO,
  },
  "illuminated-codex": {
    id: "illuminated-codex",
    name: "Illuminated Codex — Warm Vellum, Obsidian & Gold Leaf",
    isDark: () => false,
    bg: () => "#f2e9d6",
    ink: () => "#2c2015",
    inkMuted: () => "#7a5320",
    accent: () => "#9a661e",
    scriptVariant: () => "terracotta",
    accentMode: () => "color",
    cardBg: () => "rgba(45,31,20,0.06)",
    cardBorder: () => "rgba(179,130,50,0.55)",
    displayFont: FONTS.DISPLAY,
    bodyFont: FONTS.EDITORIAL,
    italicFont: FONTS.EDITORIAL_ITALIC,
    kickerFont: FONTS.CINEMA,
    monoFont: FONTS.MONO,
  },
};

/**
 * Unified Theme Stage Backdrop.
 * Renders the appropriate series-level atmosphere (paper stock, botanical wings,
 * WebGL2 shader, or pre-baked 30s Series Plate via <OffthreadVideo>).
 */
export const ThemeStage: React.FC<{
  themeId: ThemeId;
  tone?: SlideTone;
  plateVideo?: string;
  plateLoopFrames?: number;
  children?: React.ReactNode;
}> = ({ themeId, tone = "primary", plateVideo, plateLoopFrames, children }) => {
  const { t, width, height, durationInFrames } = useTimeline();
  const uid = React.useId().replace(/:/g, "");
  const effectiveLoop = plateLoopFrames ?? Math.max(durationInFrames, 300);

  // Optional Series Forge pre-baked plate override (Stage 1 → Stage 2 pipeline)
  if (plateVideo) {
    return (
      <AbsoluteFill style={{ background: "#090807", overflow: "hidden" }}>
        <Loop durationInFrames={effectiveLoop}>
          <OffthreadVideo
            src={staticFile(plateVideo)}
            muted
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${1.02 + 0.015 * Math.sin(TAU * t)})`,
            }}
          />
        </Loop>
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 62% 76% at 50% 50%, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.72) 100%)",
          }}
        />
        {children}
      </AbsoluteFill>
    );
  }

  if (themeId === "advent-2026") {
    return (
      <AdventBackdrop tone={tone === "light" ? "cream" : "orange"}>
        {children}
      </AdventBackdrop>
    );
  }

  if (themeId === "cinema-hebrews") {
    return (
      <AbsoluteFill style={{ background: "#090807", overflow: "hidden" }}>
        <Loop durationInFrames={Math.max(durationInFrames, 300)}>
          <OffthreadVideo
            src={staticFile("media/cleft-of-rock.mp4")}
            muted
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: "brightness(0.42) contrast(1.22) saturate(0.72) sepia(0.28)",
              transform: `scale(${1.04 + 0.02 * Math.sin(TAU * t)})`,
            }}
          />
        </Loop>
        <ShaderStage fragmentShader={GOD_RAYS_SHADER} opacity={0.76} mixBlendMode="screen" />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 64% 78% at 50% 50%, rgba(10,8,6,0.18) 0%, rgba(6,5,4,0.82) 100%)",
          }}
        />
        <ParticleWings count={110} color="255, 214, 146" wingsOnly maxRadius={5.5} opacity={0.58} seed={7} />
        {children}
      </AbsoluteFill>
    );
  }

  if (themeId === "glass-aurora") {
    return (
      <AbsoluteFill style={{ background: "#0a101b", overflow: "hidden" }}>
        <ShaderStage fragmentShader={AURORA_SILK_SHADER} />
        <ParticleWings count={85} color="248, 224, 174" wingsOnly maxRadius={6.5} opacity={0.44} seed={10} />
        {children}
      </AbsoluteFill>
    );
  }

  if (themeId === "botanical-woodcut") {
    const sc = 1 + 0.02 * (0.5 - 0.5 * Math.cos(TAU * t));
    return (
      <AbsoluteFill style={{ background: "#f4ede0", overflow: "hidden" }}>
        <Img
          src={staticFile("textures/botanical-wings.jpg")}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${sc})`,
          }}
        />
        <OpticalGlow x={width / 2} y={height * 0.5} radius={Math.max(width, height) * 0.3} color="255, 250, 238" intensity={0.42} screen={false} />
        {children}
        <PaperPrintOverlay src="media/advent-cream.jpg" opacity={0.07} vignette={0.14} />
      </AbsoluteFill>
    );
  }

  if (themeId === "illuminated-codex") {
    return (
      <AbsoluteFill style={{ background: "#f2e9d6", overflow: "hidden" }}>
        <Img
          src={staticFile("media/advent-cream.jpg")}
          style={{
            position: "absolute",
            left: -30 + Math.sin(TAU * t) * 8,
            top: -30 + Math.cos(TAU * t) * 5,
            width: width + 60,
            height: height + 60,
            objectFit: "cover",
            filter: "brightness(0.97) sepia(0.22) saturate(1.18)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 56% 78% at 50% 50%, rgba(253,248,236,0.52) 0%, rgba(238,224,196,0.22) 68%, rgba(88,58,24,0.34) 100%)",
          }}
        />
        {children}
        <PaperPrintOverlay src="media/advent-cream.jpg" opacity={0.07} vignette={0.14} />
      </AbsoluteFill>
    );
  }

  // editorial-swiss default
  const isLight = tone === "light";
  const dotPatternId = `v3-dots-${uid}`;
  return (
    <AbsoluteFill
      style={{
        background: isLight
          ? "linear-gradient(180deg, #f6f4ee 0%, #eae6dc 100%)"
          : "linear-gradient(180deg, #12141a 0%, #0b0d11 100%)",
        overflow: "hidden",
      }}
    >
      <OpticalGlow
        x={width / 2}
        y={height * 0.38}
        radius={Math.max(width, height) * 0.32}
        color={isLight ? "255, 240, 210" : "214, 146, 62"}
        intensity={isLight ? 0.35 : 0.22}
        screen={!isLight}
      />
      <svg
        width="100%"
        height="100%"
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <pattern id={dotPatternId} width="32" height="32" patternUnits="userSpaceOnUse">
            <circle
              cx="2"
              cy="2"
              r="1.2"
              fill={isLight ? "rgba(20,22,28,0.12)" : "rgba(255,255,255,0.11)"}
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${dotPatternId})`} opacity={0.75} />
      </svg>
      {children}
    </AbsoluteFill>
  );
};
