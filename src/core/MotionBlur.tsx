import React from "react";
import { AbsoluteFill, HtmlInCanvas, useVideoConfig } from "remotion";
import { HtmlInCanvasMotionBlur } from "@remotion/motion-blur";
import { useHoldMode } from "./choreography";

/**
 * Real motion blur for a fast, large shape — only while it is fast.
 *
 * Give it the shape's current speed (`useMotion().move(…, { travelPx }).speedPx`). Below
 * `threshold` px per frame the children render normally at no extra cost; above it the layer is
 * drawn several times within the frame's exposure and averaged, like a camera shutter.
 * Where the browser cannot do this (older Chrome, some previews) the children simply render
 * un-blurred, so a slide never depends on it. In hold/loop mode nothing moves, so the layer is
 * always drawn the ordinary way. Within a clip the children stay mounted throughout: when the
 * blur is idle the same layer is still drawn through the canvas (one sample), which matches
 * the ordinary drawing to well under one grey level.
 */
export const MotionBlur: React.FC<{
  speedPx: number;
  /** Speed in px per frame at which blur starts to matter. */
  threshold?: number;
  /** 180 = half the frame time exposed (film look). */
  shutterAngle?: number;
  samples?: number;
  children: React.ReactNode;
}> = ({ speedPx, threshold = 14, shutterAngle = 180, samples = 8, children }) => {
  const { width, height } = useVideoConfig();
  const hold = useHoldMode();
  const supported = React.useMemo(() => {
    try {
      return HtmlInCanvas.isSupported();
    } catch {
      return false;
    }
  }, []);
  // The children always sit in one full-frame box, so absolutely-positioned layers (and fragments
  // of several layers) keep their place whether or not the blur is drawing them.
  const layer = <AbsoluteFill>{children}</AbsoluteFill>;
  if (!supported || hold) return layer;
  return (
    <AbsoluteFill>
      <HtmlInCanvasMotionBlur width={width} height={height} shutterAngle={shutterAngle} samples={samples} disabled={speedPx < threshold}>
        {layer}
      </HtmlInCanvasMotionBlur>
    </AbsoluteFill>
  );
};
