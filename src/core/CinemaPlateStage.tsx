import React from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { TAU, useTimeline } from "./constants";
import { OpticalGlow } from "./Materials";
import { GOD_RAYS_SHADER, ParticleWings, ShaderStage } from "./WebGLStage";

export type CinemaPlateLighting = "candlelight" | "dawn-rays" | "warm-desk";

/**
 * Reusable 2.5D Photorealistic Plate Engine (Setup #3).
 * Takes ANY ultra-realistic still plate (generated here in Antigravity, via Nano Banana 3,
 * or dropped in public/plates/) and brings it to life with cinema dolly drift,
 * optical lighting, WebGL2 volumetric shafts, and depth-layered dust motes.
 */
export const CinemaPlateStage: React.FC<{
  plate: string;
  lighting?: CinemaPlateLighting;
  centerScrim?: "dark" | "light" | "none";
  particles?: boolean;
  children?: React.ReactNode;
}> = ({
  plate,
  lighting = "candlelight",
  centerScrim = "dark",
  particles = true,
  children,
}) => {
  const { t } = useTimeline();
  const { width, height } = useVideoConfig();

  // Subtle 30s cinema dolly + micro camera breath (strictly smooth & seamless)
  const scale = 1.05 + 0.045 * (0.5 - 0.5 * Math.cos(TAU * t));
  const panX = Math.sin(TAU * t) * 18;
  const panY = Math.cos(TAU * t) * 8;

  // Organic candlelight flicker when lighting === "candlelight" or "warm-desk"
  const flicker =
    0.88 +
    0.12 * noise2D("plate-flick", Math.cos(TAU * t * 5) * 1.6, Math.sin(TAU * t * 5) * 1.6);

  return (
    <AbsoluteFill style={{ background: "#0b0908", overflow: "hidden" }}>
      {/* Ultra-realistic photographic plate with subtle 2.5D cinema camera drift */}
      <Img
        src={staticFile(plate)}
        style={{
          position: "absolute",
          inset: 0,
          width,
          height,
          objectFit: "cover",
          transform: `translate(${panX}px, ${panY}px) scale(${scale})`,
          filter:
            lighting === "warm-desk"
              ? "contrast(1.03) saturate(1.02)"
              : "contrast(1.08) saturate(1.06)",
        }}
      />

      {/* Living lighting layer matched to the scene */}
      {lighting === "candlelight" && (
        <>
          <OpticalGlow
            x={Math.round(width * 0.11) + panX * 0.8}
            y={Math.round(height * 0.53) + panY * 0.6}
            radius={Math.round(height * 0.6) * flicker}
            color="255, 186, 88"
            intensity={0.44 * flicker}
          />
          <OpticalGlow
            x={Math.round(width * 0.89) + panX * 0.8}
            y={Math.round(height * 0.48) + panY * 0.6}
            radius={Math.round(height * 0.48) * flicker}
            color="255, 196, 110"
            intensity={0.28 * flicker}
          />
        </>
      )}

      {lighting === "dawn-rays" && (
        <ShaderStage fragmentShader={GOD_RAYS_SHADER} opacity={0.62} mixBlendMode="screen" />
      )}

      {lighting === "warm-desk" && (
        <OpticalGlow
          x={Math.round(width * 0.14)}
          y={Math.round(height * 0.4)}
          radius={Math.round(height * 0.74) * flicker}
          color="255, 204, 122"
          intensity={0.34 * flicker}
        />
      )}

      {/* Center reading cushion so ultra-realistic details stay lush in the wings without fighting words */}
      {centerScrim === "dark" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 38% 64% at 50% 50%, rgba(10, 8, 7, 0.56) 0%, rgba(10, 8, 7, 0.24) 60%, rgba(8, 6, 5, 0.32) 100%)",
            pointerEvents: "none",
          }}
        />
      )}

      {centerScrim === "light" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 34% 58% at 50% 50%, rgba(250, 244, 232, 0.36) 0%, rgba(250, 244, 232, 0.08) 64%, transparent 100%)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Depth-layered floating dust motes / bokeh */}
      {particles && (
        <ParticleWings
          count={lighting === "warm-desk" ? 65 : 115}
          color={lighting === "dawn-rays" ? "255, 234, 178" : "255, 212, 138"}
          wingsOnly={lighting === "warm-desk"}
          maxRadius={lighting === "warm-desk" ? 4.5 : 6.5}
          opacity={lighting === "warm-desk" ? 0.34 : 0.54}
          seed={lighting === "dawn-rays" ? 302 : lighting === "warm-desk" ? 303 : 301}
        />
      )}

      {/* Subtle cinema letterbox edge vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 74% 88% at 50% 50%, transparent 52%, rgba(8, 6, 4, 0.44) 100%)",
          pointerEvents: "none",
        }}
      />

      {children}
    </AbsoluteFill>
  );
};
