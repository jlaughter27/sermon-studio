import React, { useLayoutEffect, useRef } from "react";
import { continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Paper Shaders (@paper-design/shaders-react, Apache-2.0) driven by the Remotion frame.
 *
 *   const time = usePaperTime();
 *   <PaperStage><MeshGradient {...time} colors={COLORS} style={{ width: "100%", height: "100%" }} /></PaperStage>
 *
 * `usePaperTime(rate, restAtSeconds)` stops Paper's own clock (speed 0) and sets its time from the frame
 * number, so every render of a frame is identical. With `restAtSeconds` (about 3 for a play-once clip)
 * the motion eases to a stop there, so the held frame is still. `<PaperStage>` holds each frame until the shader has drawn: Paper
 * mounts asynchronously and redraws after React commits. Define colour arrays outside the component
 * (or with useMemo) so Paper does not re-process its uniforms every frame.
 * Paper's animations are not periodic: for a seamless loop, use a forge loop or ping-pong the time.
 */
export function usePaperTime(rate = 1, restAtSeconds?: number): { speed: 0; frame: number } {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;
  if (!restAtSeconds) return { speed: 0, frame: seconds * 1000 * rate };
  // Eases the shader's motion to a full stop at restAtSeconds, so the held last frame is still.
  const u = Math.min(1, seconds / restAtSeconds);
  return { speed: 0, frame: restAtSeconds * (1 - (1 - u) * (1 - u)) * 0.5 * 1000 * rate * 2 };
}

export const PaperStage: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    const handle = delayRender(`Paper shader drawing frame ${frame}`);
    let done = false;
    let tries = 0;
    const finish = () => {
      if (done) return;
      done = true;
      continueRender(handle);
    };
    const check = () => {
      if (done) return;
      if (ref.current?.querySelector("canvas") || tries > 240) {
        // Two animation frames: React's passive effects (Paper's setFrame) run, then the canvas paints.
        requestAnimationFrame(() => requestAnimationFrame(finish));
        return;
      }
      tries += 1;
      requestAnimationFrame(check);
    };
    check();
    return finish;
  }, [frame]);
  return (
    <div ref={ref} style={{ position: "absolute", inset: 0, ...style }}>
      {children}
    </div>
  );
};
