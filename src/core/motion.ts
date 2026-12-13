/**
 * Motion library — how things move in this studio.
 *
 * Five ideas, each a small pure function so any scene can use them and every frame is
 * reproducible (no timers, no randomness, safe at fractional frames for motion blur):
 *
 *   1. WEIGHT        Named moves. Words are light and never overshoot; a label snaps; a paper
 *                    sheet is heavy; a whole-frame wall is heaviest. `useMotion().move("sheet")`.
 *   2. SPEED LIMIT   Tell a move how far the shape travels and it slows itself so a large shape
 *                    never crosses the wall faster than the eye (or an LED panel) can follow.
 *                    The move also reports its speed, which `<MotionBlur>` uses.
 *   3. FOLLOW-THROUGH  Things carried by a moving piece trail it slightly (`drag`) and give a
 *                    small damped wobble when it stops (`impulse`).
 *   4. REST          Ambient motion eases to stillness before the last frame (`rest`), because
 *                    the booth holds that frame. In loop/hold mode it stays periodic instead.
 *   5. REAL PHYSICS  Closed-form pendulum, drop-and-bounce and spring models for moments where
 *                    the metaphor is physical (something hangs, falls, tears, lands).
 *
 * Units: `p` is progress 0→1, time is seconds unless a name says frames, speeds are per frame.
 */
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useHoldMode } from "./choreography";
import { moveAt, restEnvelope, type Move, type MoveOptions, type Weight } from "./motionMath";

export * from "./motionMath";

const AT_REST: Move = { p: 1, clamped: 1, speedPx: 0, settled: true, settleFrames: 0 };

/** The motion helpers bound to the current frame, canvas and playback mode. */
export const useMotion = () => {
  const frame = useCurrentFrame();
  const { fps, width, durationInFrames } = useVideoConfig();
  const hold = useHoldMode();
  /** A named move. In hold/loop mode everything is already at rest. */
  const move = (weight: Weight, opts: MoveOptions = {}): Move => (hold ? AT_REST : moveAt(weight, frame, fps, { canvasWidth: width, ...opts }));
  /** Seconds since `atFrame` (negative before it); in hold mode, long ago. */
  const since = (atFrame: number): number => (hold ? 1e3 : (frame - atFrame) / fps);
  return { frame, fps, hold, move, since, rest: restEnvelope(frame, durationInFrames, hold) };
};
