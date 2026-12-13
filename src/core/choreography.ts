import React from "react";
import { spring } from "remotion";
import {
  TAU,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  useTimeline,
} from "./constants";

/**
 * Context flag for ProPresenter `Intro -> Living Hold` seamless loop mode (`holdOnly: true`).
 * When active, all entrance reveals start settled (`1.0`) while periodic hold harmonics
 * (`holdBreath`, `foilSweep`, shaders, particles, candlelight) loop seamlessly (`frame 0 === frame N`).
 */
const HoldModeContext = React.createContext<boolean>(false);
export const HoldModeProvider = HoldModeContext.Provider;
export const useHoldMode = (): boolean => React.useContext(HoldModeContext);

export type MotionProfile = "reverent" | "editorial" | "kinetic" | "tactile";

interface ProfileSpec {
  spring: { damping: number; stiffness: number; mass: number };
  speed: number; // multiplier on beat durations (higher = calmer/slower)
  distance: number; // px baseline mask rise distance
  breathAmp: number; // subtle hold breathing scale amplitude
  posterizeFps: number | null; // e.g. 12fps stop-motion cadence for "tactile"
}

export const MOTION_PROFILES: Record<MotionProfile, ProfileSpec> = {
  reverent: {
    spring: { damping: 24, stiffness: 82, mass: 1.1 },
    speed: 1.18,
    distance: 40,
    breathAmp: 0.009,
    posterizeFps: null,
  },
  editorial: {
    spring: { damping: 20, stiffness: 120, mass: 0.9 },
    speed: 1.0,
    distance: 56,
    breathAmp: 0.011,
    posterizeFps: null,
  },
  kinetic: {
    spring: { damping: 14, stiffness: 155, mass: 0.8 },
    speed: 0.82,
    distance: 76,
    breathAmp: 0.013,
    posterizeFps: null,
  },
  tactile: {
    spring: { damping: 16, stiffness: 135, mass: 0.85 },
    speed: 0.95,
    distance: 52,
    breathAmp: 0.006,
    posterizeFps: 12,
  },
};

export type BeatName =
  | "wake"
  | "kicker"
  | "hero"
  | "script"
  | "body"
  | "detail"
  | "secondary"
  | "climax";

const BEAT_STARTS_SEC: Record<BeatName, number> = {
  wake: 0.0,
  kicker: 0.15,
  hero: 0.32,
  script: 0.72,
  body: 0.92,
  detail: 1.25,
  secondary: 1.65,
  climax: 2.15,
};

/**
 * Declarative 4-Beat Motion Grammar Hook.
 * Enforces the "Pulpit Motion Budget": all expressive choreography settles cleanly
 * by ~3.2s, transitioning into a mathematically seamless, near-still ambient hold.
 */
export const useChoreography = (profile: MotionProfile = "editorial") => {
  const tl = useTimeline();
  const holdOnly = useHoldMode();
  const spec = MOTION_PROFILES[profile];

  // Optional 12fps posterization for stop-motion / storybook tactile series
  const effectiveFrame = spec.posterizeFps
    ? Math.floor((tl.frame / tl.fps) * spec.posterizeFps) *
      (tl.fps / spec.posterizeFps)
    : tl.frame;

  const beatStart = (name: BeatName, extraDelaySec = 0) =>
    Math.round((BEAT_STARTS_SEC[name] + extraDelaySec) * spec.speed * tl.fps);

  const beat = (name: BeatName, durationSec = 0.9, extraDelaySec = 0): number => {
    if (holdOnly) return 1;
    const start = beatStart(name, extraDelaySec);
    const dur = Math.max(1, durationSec * spec.speed * tl.fps);
    return easeOutExpo((effectiveFrame - start) / dur);
  };

  const beatCubic = (name: BeatName, durationSec = 0.8, extraDelaySec = 0): number => {
    if (holdOnly) return 1;
    const start = beatStart(name, extraDelaySec);
    const dur = Math.max(1, durationSec * spec.speed * tl.fps);
    return easeOutCubic((effectiveFrame - start) / dur);
  };

  const beatSpring = (name: BeatName, extraDelaySec = 0): number => {
    if (holdOnly) return 1;
    const start = beatStart(name, extraDelaySec);
    return spring({
      frame: Math.max(0, effectiveFrame - start),
      fps: tl.fps,
      config: spec.spring,
    });
  };

  const springIn = (
    delayFrames = 0,
    config?: { damping?: number; stiffness?: number; mass?: number }
  ): number => (holdOnly ? 1 : tl.springIn(delayFrames, config));

  const stagger = (
    base: BeatName,
    index: number,
    stepSec = 0.14,
    durationSec = 0.75
  ): number => (holdOnly ? 1 : beat(base, durationSec, index * stepSec));

  // Seamless living hold harmonics (strictly C1-periodic on t ∈ [0, 1))
  const holdBreath = 1 + spec.breathAmp * Math.sin(TAU * tl.t);
  const foilSweep = easeInOutCubic(0.5 - 0.5 * Math.cos(TAU * tl.t));
  const wakeBlurPx = holdOnly ? 0 : (1 - beat("wake", 0.55)) * 7;

  return {
    ...tl,
    springIn,
    holdOnly,
    spec,
    profile,
    effectiveFrame,
    beatStart,
    beat,
    beatCubic,
    beatSpring,
    stagger,
    holdBreath,
    foilSweep,
    wakeBlurPx,
  };
};
