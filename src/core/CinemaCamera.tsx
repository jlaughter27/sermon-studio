import React from "react";
import { AbsoluteFill, interpolate, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { clamp01, easeInOutCubic, pr, useTimeline } from "./constants";

export type CameraMoveId =
  | "push-in"
  | "pull-reveal"
  | "truck-right"
  | "truck-left"
  | "crane-rise"
  | "still";

export type CinemaGradePreset =
  | "golden-hour"
  | "moonlit-slate"
  | "kodak-warm"
  | "parchment-archival";

export interface CinemaCameraTelemetry {
  /** Normalized parallax offset in [-0.06, 0.06] for 2.5D DepthPlateStage */
  parallaxOffset: [number, number];
  /** Continuous lens zoom multiplier */
  zoom: number;
  /** Normalized shot progress in [0, 1] */
  progress: number;
}

const CameraContext = React.createContext<CinemaCameraTelemetry | null>(null);
export const useCinemaCamera = () => React.useContext(CameraContext);

/**
 * Virtual 70mm Cinema Camera Rig.
 * Provides deterministic camera trajectory (`push-in`, `pull-reveal`, `truck-right`, `crane-rise`)
 * plus subtle organic Perlin handheld breathing (`@remotion/noise`) and exposes parallax vectors
 * to nested `<DepthPlateStage>` and `<PuppetActor>` layers via React context.
 */
export const CinemaCamera: React.FC<{
  move?: CameraMoveId;
  intensity?: number;
  handheld?: number;
  seed?: number;
  children: React.ReactNode;
}> = ({
  move = "push-in",
  intensity = 1,
  handheld = 0.14,
  seed = 101,
  children,
}) => {
  const { frame, durationInFrames, sec } = useTimeline();
  const p = clamp01(frame / Math.max(1, durationInFrames - 1));
  const smoothP = easeInOutCubic(p);

  // Subtle organic 70mm cinema handheld breath (strictly deterministic via @remotion/noise)
  const breathX = noise2D(`cam-x-${seed}`, sec * 0.42, 0.3) * 10 * handheld;
  const breathY = noise2D(`cam-y-${seed}`, 0.7, sec * 0.38) * 7 * handheld;
  const breathRot = noise2D(`cam-r-${seed}`, sec * 0.3, sec * 0.3) * 0.28 * handheld;

  let moveX = 0;
  let moveY = 0;
  let zoom = 1.02;

  switch (move) {
    case "push-in":
      zoom = interpolate(smoothP, [0, 1], [1.01, 1.01 + 0.085 * intensity]);
      break;
    case "pull-reveal":
      zoom = interpolate(smoothP, [0, 1], [1.02 + 0.085 * intensity, 1.01]);
      break;
    case "truck-right":
      zoom = 1.055;
      moveX = interpolate(smoothP, [0, 1], [24 * intensity, -24 * intensity]);
      break;
    case "truck-left":
      zoom = 1.055;
      moveX = interpolate(smoothP, [0, 1], [-24 * intensity, 24 * intensity]);
      break;
    case "crane-rise":
      zoom = interpolate(smoothP, [0, 1], [1.04, 1.07]);
      moveY = interpolate(smoothP, [0, 1], [-18 * intensity, 18 * intensity]);
      break;
    case "still":
    default:
      zoom = 1.02;
      break;
  }

  const totalX = moveX + breathX;
  const totalY = moveY + breathY;
  const parallaxOffset: [number, number] = [
    (totalX / 620) * 0.85,
    (totalY / 620) * 0.85,
  ];

  return (
    <CameraContext.Provider value={{ parallaxOffset, zoom, progress: p }}>
      <AbsoluteFill
        style={{
          overflow: "hidden",
          transform: `translate3d(${(totalX * 0.45).toFixed(2)}px, ${(totalY * 0.45).toFixed(2)}px, 0) scale(${zoom.toFixed(4)}) rotate(${breathRot.toFixed(3)}deg)`,
          transformOrigin: "50% 50%",
        }}
      >
        {children}
      </AbsoluteFill>
    </CameraContext.Provider>
  );
};

/**
 * True 1:1 Sub-Pixel Tiled 128×128 35mm Film Grain Overlay (never stretched!).
 */
const TiledFilmGrain: React.FC<{ opacity?: number }> = ({ opacity = 0.038 }) => {
  const { frame } = useTimeline();
  const filmStep = Math.floor(frame * 0.8) % 24;

  const tileDataUrl = React.useMemo(() => {
    if (typeof document === "undefined") return "";
    const sz = 128;
    const c = document.createElement("canvas");
    c.width = sz;
    c.height = sz;
    const ctx = c.getContext("2d");
    if (!ctx) return "";
    const img = ctx.createImageData(sz, sz);
    const d = img.data;
    for (let i = 0; i < sz * sz; i++) {
      const v = Math.round(pr(filmStep * 9973 + i * 13) * 255);
      d[i * 4] = v;
      d[i * 4 + 1] = v;
      d[i * 4 + 2] = v;
      d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  }, [filmStep]);

  if (!tileDataUrl) return null;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundImage: `url("${tileDataUrl}")`,
        backgroundRepeat: "repeat",
        backgroundSize: "128px 128px",
        mixBlendMode: "overlay",
        opacity,
        pointerEvents: "none",
      }}
    />
  );
};

/**
 * Unified Cinema Mastering Grade Pass (<CinemaGrade>).
 * Glues 2.5D AI plates, 3D meshes, 2D puppet rigs, and typography under one coherent
 * optical lens look: color LUT wash, warm highlight halation, anamorphic vignette,
 * optional 2.39:1 letterbox bars, and 24fps 35mm grain — with ZERO CSS blur filters.
 */
export const CinemaGrade: React.FC<{
  preset?: CinemaGradePreset;
  grain?: number;
  vignette?: number;
  letterbox?: "none" | "2.39";
  children: React.ReactNode;
}> = ({
  preset = "kodak-warm",
  grain = 0.042,
  vignette = 0.42,
  letterbox = "none",
  children,
}) => {
  const { width, height } = useVideoConfig();

  const gradeWash: Record<CinemaGradePreset, { tint: string; halation: string }> = {
    "golden-hour": {
      tint: "linear-gradient(180deg, rgba(255, 198, 118, 0.10) 0%, rgba(42, 20, 8, 0.14) 100%)",
      halation: "radial-gradient(ellipse 62% 48% at 50% 34%, rgba(255, 208, 132, 0.12) 0%, transparent 72%)",
    },
    "moonlit-slate": {
      tint: "linear-gradient(180deg, rgba(112, 158, 214, 0.11) 0%, rgba(8, 14, 26, 0.22) 100%)",
      halation: "radial-gradient(ellipse 58% 46% at 50% 36%, rgba(168, 206, 255, 0.09) 0%, transparent 70%)",
    },
    "kodak-warm": {
      tint: "linear-gradient(165deg, rgba(248, 206, 144, 0.07) 0%, rgba(18, 24, 34, 0.14) 100%)",
      halation: "radial-gradient(ellipse 64% 52% at 50% 42%, rgba(255, 214, 152, 0.08) 0%, transparent 74%)",
    },
    "parchment-archival": {
      tint: "linear-gradient(180deg, rgba(236, 214, 174, 0.09) 0%, rgba(36, 24, 14, 0.18) 100%)",
      halation: "radial-gradient(ellipse 60% 50% at 50% 48%, rgba(245, 222, 178, 0.09) 0%, transparent 70%)",
    },
  };

  const look = gradeWash[preset];
  // Only apply 2.39:1 scope bars when canvas is taller than 2.35:1 (e.g. 16:9 broadcast)
  const targetH = Math.round(width / 2.39);
  const barH = letterbox === "2.39" && height > targetH + 16 ? Math.round((height - targetH) / 2) : 0;

  return (
    <AbsoluteFill style={{ background: "#080706", overflow: "hidden" }}>
      {children}

      {/* Highlight Halation Wash */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: look.halation,
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      {/* Unified Split-Tone Film LUT Wash */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: look.tint,
          mixBlendMode: "soft-light",
          pointerEvents: "none",
        }}
      />

      {/* Anamorphic Optical Vignette */}
      {vignette > 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(ellipse 76% 86% at 50% 50%, transparent 52%, rgba(5, 4, 4, ${vignette}) 100%)`,
            pointerEvents: "none",
          }}
        />
      )}

      {/* 24fps Tiled 35mm Film Grain */}
      {grain > 0 && <TiledFilmGrain opacity={grain} />}

      {/* Optional 2.39:1 Cinema Scope Matte Bars */}
      {barH > 0 && (
        <>
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: barH, background: "#050505", pointerEvents: "none" }} />
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: barH, background: "#050505", pointerEvents: "none" }} />
        </>
      )}
    </AbsoluteFill>
  );
};
