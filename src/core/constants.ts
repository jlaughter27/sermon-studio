import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CHURCH_CONFIG, computeSafeBox } from "./churchConfig";

export const WALL_W = CHURCH_CONFIG.screen.width;
export const WALL_H = CHURCH_CONFIG.screen.height;
export const FPS = CHURCH_CONFIG.screen.fps;
export const SAMPLE_FRAMES = Math.round(
  (CHURCH_CONFIG.proPresenter.loopHoldSeconds || 10) * FPS
);

// Derived dynamically from church.config.json (Sample default: 1900×700 → x ∈ [437, 1463], y ∈ [70, 630])
export const SAFE = computeSafeBox(WALL_W, WALL_H);

export const TAU = Math.PI * 2;

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/** Cross-platform bit-identical 32-bit integer mulberry32 PRNG in [0, 1). Never use Math.random(). */
export const pr = (seed: number): number => {
  let t = (Math.imul(Math.floor(seed * 1000), 0x6d2b79f5) + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const easeOutCubic = (x: number): number => {
  const c = clamp01(x);
  return 1 - Math.pow(1 - c, 3);
};

export const easeOutExpo = (x: number): number => {
  const c = clamp01(x);
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
};

export const easeInOutCubic = (x: number): number => {
  const c = clamp01(x);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

export const useTimeline = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const t = frame / durationInFrames;
  const sec = frame / fps;

  const springIn = (
    delayFrames = 0,
    config: { damping?: number; stiffness?: number; mass?: number } = {
      damping: 18,
      stiffness: 110,
      mass: 0.9,
    }
  ) =>
    spring({
      frame: Math.max(0, frame - delayFrames),
      fps,
      config,
    });

  return { frame, fps, durationInFrames, width, height, t, sec, springIn };
};
