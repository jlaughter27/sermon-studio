import React from "react";
import { HtmlInCanvas, useVideoConfig, type EffectDescriptor } from "remotion";
import { HtmlInCanvasMotionBlur } from "@remotion/motion-blur";
import { glow } from "@remotion/effects/glow";
import { shine } from "@remotion/effects/shine";
import { lightLeak } from "@remotion/effects/light-leak";
import { roughenEdges } from "@remotion/effects/roughen-edges";
import { lensBlur } from "@remotion/effects/lens-blur";

/**
 * Safely wraps arbitrary React/HTML motion layers in Remotion 4.x's GPU
 * `<HtmlInCanvas>` pipeline (`@remotion/effects`). Automatically falls back to
 * standard DOM composition if previewed in a browser without HTML-in-Canvas.
 */
export const GpuLayer: React.FC<{
  width: number;
  height: number;
  growBounds?: number;
  effects?: readonly EffectDescriptor<unknown>[];
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ width, height, growBounds, effects, style, children }) => {
  const supported = React.useMemo(() => {
    try {
      return HtmlInCanvas.isSupported();
    } catch {
      return false;
    }
  }, []);

  if (!supported || !effects || effects.length === 0) {
    return (
      <div style={{ position: "relative", width, height, ...style }}>
        {children}
      </div>
    );
  }

  return (
    <HtmlInCanvas
      width={width}
      height={height}
      growBounds={growBounds}
      style={{ position: "relative", width, height, ...style }}
      effects={effects as EffectDescriptor<unknown>[]}
    >
      {children}
    </HtmlInCanvas>
  );
};

/**
 * Cinema 180° shutter motion blur wrapper for fast kinetic sweeps/entrances.
 * Checks `HtmlInCanvas.isSupported()`, preserves DOM mounting via `disabled={!active}`,
 * and adapts dimensions dynamically via `useVideoConfig()`.
 */
export const KineticBlur: React.FC<{
  active?: boolean;
  width?: number;
  height?: number;
  shutterAngle?: number;
  samples?: number;
  children: React.ReactNode;
}> = ({
  active = true,
  width,
  height,
  shutterAngle = 180,
  samples = 6,
  children,
}) => {
  const vc = useVideoConfig();
  const supported = React.useMemo(() => {
    try {
      return HtmlInCanvas.isSupported();
    } catch {
      return false;
    }
  }, []);

  if (!supported || !active) return <>{children}</>;

  return (
    <HtmlInCanvasMotionBlur
      width={width ?? vc.width}
      height={height ?? vc.height}
      shutterAngle={shutterAngle}
      samples={samples}
      disabled={!active}
      disabledInPreview
    >
      {children}
    </HtmlInCanvasMotionBlur>
  );
};

export const GPU_FX = {
  glow,
  shine,
  lightLeak,
  roughenEdges,
  lensBlur,
} as const;
