import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { TAU } from "../core/constants";
import {
  PeriodicBokeh,
  PeriodicConfetti,
  PeriodicParticles,
  PeriodicSheen,
  PeriodicSteam,
  PeriodicTwinkles,
  SoftLightCone,
} from "../core/PeriodicMotion";

export const CinemagraphLoopSchema = z.object({
  mediaSrc: z.string().default("plates/bethlehem-lantern.jpg"),
  preset: z.enum(["christmas", "worship", "stage", "cafe", "kids", "hearth"]).default("christmas"),
  intensity: z.enum(["subtle", "lively"]).default("lively"),
  darkBg: z.boolean().default(true),
  steamOrigin: z
    .object({
      xPct: z.number().min(0).max(1),
      yPct: z.number().min(0).max(1),
    })
    .optional(),
  twinklePoints: z
    .array(
      z.object({
        xPct: z.number().min(0).max(1),
        yPct: z.number().min(0).max(1),
        size: z.number().default(16),
      })
    )
    .optional(),
});

export type CinemagraphLoopProps = z.infer<typeof CinemagraphLoopSchema>;

/**
 * Sermon Studio V5.1 — Zero-Jump Seamless Cinemagraph Loop.
 *
 * Turns any static artwork (Canva slide, Photoshop graphic, or extracted last frame
 * of an intro MP4) into a 100% mathematically seamless 30s/60s ambient LED wall loop.
 * `frame 0 === frame N` pixel-for-pixel, with `scale = 1.000` and `translate = (0, 0)`
 * at loop boundaries so ProPresenter handoffs from intro videos have ZERO jump.
 */
export const CinemagraphLoop: React.FC<CinemagraphLoopProps> = ({
  mediaSrc,
  preset = "christmas",
  intensity = "lively",
  darkBg = true,
  steamOrigin,
  twinklePoints,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const t = (frame % durationInFrames) / durationInFrames;
  const phase = t * TAU;

  const isLively = intensity === "lively";
  const breath = (1 - Math.cos(phase * 2)) / 2; // exact 0 at t=0 and t=1
  const scale = 1 + breath * (isLively ? 0.028 : 0.012);
  const panX = Math.sin(phase) * (isLively ? width * 0.006 : width * 0.0025);
  const panY = Math.sin(phase * 2) * (isLively ? height * 0.004 : height * 0.0015);

  const resolvedTwinkles = (twinklePoints ?? []).map((pt, i) => ({
    x: pt.xPct * width,
    y: pt.yPct * height,
    size: pt.size,
    freq: 3 + (i % 3),
    offset: i * 1.3,
  }));

  return (
    <AbsoluteFill style={{ backgroundColor: darkBg ? "#0c0a09" : "#e6dccd", overflow: "hidden" }}>
      <Img
        src={staticFile(mediaSrc)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `translate(${panX}px, ${panY}px) scale(${scale})`,
          transformOrigin: "50% 50%",
        }}
      />

      {/* Preset-specific zero-blur periodic atmosphere */}
      {preset === "stage" && (
        <svg width={width} height={height} style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}>
          <SoftLightCone
            id="cl_stage_l"
            originX={width * 0.14}
            originY={-40}
            angleDeg={-15 + Math.sin(phase * 2) * 9}
            length={height * 1.2}
            spreadWidth={width * 0.24}
            color="#ffeba8"
            opacity={isLively ? 0.24 : 0.14}
          />
          <SoftLightCone
            id="cl_stage_r"
            originX={width * 0.86}
            originY={-40}
            angleDeg={15 + Math.sin(phase * 2 + 1.4) * 9}
            length={height * 1.2}
            spreadWidth={width * 0.24}
            color="#e2ffc7"
            opacity={isLively ? 0.22 : 0.14}
          />
        </svg>
      )}

      {(preset === "worship" || preset === "stage" || preset === "hearth" || preset === "cafe") && (
        <PeriodicBokeh
          t={t}
          width={width}
          height={height}
          seed={71}
          colors={
            preset === "hearth"
              ? ["#ffd47a", "#e87e38", "#c43b2b"]
              : ["#fff0b8", "#e5b854", "#c67134"]
          }
          count={isLively ? 24 : 14}
        />
      )}

      {preset === "cafe" && steamOrigin && (
        <PeriodicSteam
          t={t}
          width={width}
          height={height}
          cx={steamOrigin.xPct * width}
          cy={steamOrigin.yPct * height}
        />
      )}

      {preset === "kids" && (
        <PeriodicConfetti t={t} width={width} height={height} count={isLively ? 52 : 26} />
      )}

      <PeriodicSheen
        t={t}
        width={width}
        height={height}
        intensity={isLively ? (darkBg ? 0.15 : 0.11) : 0.08}
        sweeps={isLively ? 2 : 1}
      />

      <PeriodicParticles
        t={t}
        width={width}
        height={height}
        seed={73}
        count={isLively ? 88 : 48}
        direction={preset === "hearth" ? "up" : "down"}
        primaryColor={darkBg ? "#fff6dc" : "#ffffff"}
        secondaryColor={preset === "hearth" ? "#e87431" : "#e5b854"}
        darkBg={darkBg}
      />

      {resolvedTwinkles.length > 0 && (
        <PeriodicTwinkles t={t} width={width} height={height} points={resolvedTwinkles} />
      )}
    </AbsoluteFill>
  );
};
