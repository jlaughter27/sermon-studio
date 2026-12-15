import React from "react";
import { useVideoConfig } from "remotion";
import { resolveTypeMinimums } from "../../core/churchConfig";

/** Length of every slide showcase: 7 s at 30 fps. Entrances finish by ~3 s; the last ~2 s are still. */
export const SLIDE_SHOWCASE_FRAMES = 210;

/** Anti-halation warm whites for dark walls. */
export const WARM_WHITE = "#f8f3e8";
export const WARM_WHITE_DIM = "#e9e1d0";

/** Minimum readable sizes for this canvas (from church.config.json). */
export const useTypeMins = () => {
  const { width, height } = useVideoConfig();
  return React.useMemo(() => resolveTypeMinimums(width, height), [width, height]);
};

/** 0 → 1 between two seconds, smoothstep-eased. */
export const window01 = (sec: number, from: number, to: number): number => {
  const k = Math.max(0, Math.min(1, (sec - from) / Math.max(1e-6, to - from)));
  return k * k * (3 - 2 * k);
};
