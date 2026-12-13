/**
 * Motion maths — the pure functions behind `src/core/motion.ts` (see that file for the ideas).
 * No imports, no React, no time or randomness: every value depends only on its arguments, so
 * these can be unit-tested and evaluated at fractional frames.
 *
 * Units: `p`/`x` is progress 0→1, time is seconds unless a name says frames, speeds are per frame.
 */
export type Pose = {
  /** Position: 0 at the start, 1 at rest (may pass 1 briefly when the move overshoots). */
  x: number;
  /** Velocity in progress units per second. */
  v: number;
};

/** Step response of a damped spring released at 0 towards 1. `omega` in rad/s, `zeta` = damping ratio. */
export const springPose = (tSec: number, omega: number, zeta: number): Pose => {
  if (tSec <= 0 || omega <= 0) return { x: 0, v: 0 };
  const t = tSec;
  if (Math.abs(zeta - 1) < 1e-4) {
    const e = Math.exp(-omega * t);
    return { x: 1 - e * (1 + omega * t), v: omega * omega * t * e };
  }
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const e = Math.exp(-zeta * omega * t);
    const s = Math.sin(wd * t);
    return { x: 1 - e * (Math.cos(wd * t) + ((zeta * omega) / wd) * s), v: (e * omega * omega * s) / wd };
  }
  const r = Math.sqrt(zeta * zeta - 1);
  const a = -omega * (zeta - r);
  const b = -omega * (zeta + r);
  return { x: 1 + (b * Math.exp(a * t) - a * Math.exp(b * t)) / (a - b), v: (a * b * (Math.exp(a * t) - Math.exp(b * t))) / (a - b) };
};

const SETTLED_WITHIN = 0.01;
const cache = new Map<string, number>();

/** Natural frequency that brings a spring of this damping within 1% of rest in `settleSec`. */
export const omegaForSettle = (zeta: number, settleSecRaw: number): number => {
  // A settle time must be a real, positive duration; anything else is treated as "very quick".
  const settleSec = Number.isFinite(settleSecRaw) && settleSecRaw > 0.03 ? settleSecRaw : 0.03;
  const key = `w|${zeta}|${settleSec}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let omega: number;
  if (zeta < 0.999) {
    omega = Math.log(1 / (SETTLED_WITHIN * Math.sqrt(1 - zeta * zeta))) / (zeta * settleSec);
  } else {
    // No closed form worth having: find the frequency whose position reaches 99% at settleSec.
    let lo = 0.01;
    let hi = 400;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (springPose(settleSec, mid, zeta).x < 1 - SETTLED_WITHIN) lo = mid;
      else hi = mid;
    }
    omega = hi;
  }
  cache.set(key, omega);
  return omega;
};

/** Peak speed of a unit spring of this damping, in progress units per radian of natural phase. */
const peakSpeedFactor = (zeta: number): number => {
  const key = `p|${zeta}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let peak = 0;
  for (let i = 1; i <= 600; i++) peak = Math.max(peak, springPose(i / 100, 1, zeta).v);
  cache.set(key, peak);
  return peak;
};

/**
 * Weight classes. `zeta` below 1 overshoots a little (lighter, livelier); `settle` is the time
 * to come to rest when nothing limits the speed. Heavier things are slower and overshoot less.
 */
export const WEIGHTS = {
  /** Words and lines of text: quick, never overshoot (they must be readable at once). */
  text: { zeta: 1, settle: 0.5 },
  /** Small paper labels, highlight strips, numerals: a quick snap with a visible overshoot. */
  label: { zeta: 0.58, settle: 0.5 },
  /** Cards, marks, medium pieces: a gentle overshoot. */
  card: { zeta: 0.7, settle: 0.7 },
  /** Large paper sheets: heavy, the faintest overshoot. */
  sheet: { zeta: 0.86, settle: 0.95 },
  /** Whole-frame walls and curtains: heaviest, no overshoot. */
  wall: { zeta: 1, settle: 1.2 },
} as const;
export type Weight = keyof typeof WEIGHTS;

/**
 * Fastest a large shape may travel, as a share of the canvas width per second.
 * 1.05 means: at its fastest it would still take about a second to cross the whole wall.
 */
export const MAX_TRAVEL_PER_SECOND = 1.05;

export type MoveOptions = {
  /** Frames to wait before starting. */
  delay?: number;
  /** How far the shape physically moves, in px. Turns on the speed limit and `speedPx`. */
  travelPx?: number;
  /** Canvas width in px (the speed limit is relative to it). */
  canvasWidth?: number;
  /** Multiplies the settle time: 2 = twice as heavy/slow. */
  heaviness?: number;
};

export type Move = {
  /** Progress 0→1 (can pass 1 briefly on an overshoot). */
  p: number;
  /** Progress clamped to 0…1, for opacity and anything that must not overshoot. */
  clamped: number;
  /** Current speed of the shape in px per frame (0 when `travelPx` was not given). */
  speedPx: number;
  /** True once the move is within 1% of rest for good. */
  settled: boolean;
  /** Frames from its start until it settles. */
  settleFrames: number;
};

/** One named move evaluated at a frame (fractional frames are fine). */
export const moveAt = (weight: Weight, frame: number, fps: number, opts: MoveOptions = {}): Move => {
  const spec = WEIGHTS[weight];
  const heaviness = Number.isFinite(opts.heaviness) && (opts.heaviness as number) > 0 ? (opts.heaviness as number) : 1;
  const settleSec = spec.settle * heaviness;
  let omega = omegaForSettle(spec.zeta, settleSec);
  const travel = Math.abs(opts.travelPx ?? 0);
  if (travel > 0) {
    // Slow the spring until its peak speed is inside the limit for a shape travelling this far.
    // (Without a canvas width the limit assumes an ordinary 1920px-wide screen.)
    const limitPxPerSec = MAX_TRAVEL_PER_SECOND * (opts.canvasWidth && opts.canvasWidth > 0 ? opts.canvasWidth : 1920);
    omega = Math.min(omega, limitPxPerSec / (travel * peakSpeedFactor(spec.zeta)));
  }
  // Settle time scales with 1/omega: a spring slowed by the speed limit takes proportionally longer.
  const settleFrames = Math.ceil((omegaForSettle(spec.zeta, 1) / omega) * fps);
  const tSec = (frame - (opts.delay ?? 0)) / fps;
  // Before its start — or given a frame that is not a number — the move has simply not begun.
  if (!(tSec > 0)) return { p: 0, clamped: 0, speedPx: 0, settled: false, settleFrames };
  const pose = springPose(tSec, omega, spec.zeta);
  return {
    p: pose.x,
    clamped: Math.max(0, Math.min(1, pose.x)),
    speedPx: (Math.abs(pose.v) * travel) / fps,
    settled: tSec * fps >= settleFrames,
    settleFrames,
  };
};

/**
 * How far a carried thing trails the piece carrying it: `frames` of the carrier's current motion.
 * At rest the trail is zero, so the pair always lands together.
 */
export const drag = (speedPx: number, frames = 0.6, maxPx = 40): number => Math.max(-maxPx, Math.min(maxPx, speedPx * frames));

/** A damped wobble starting at `tSec = 0` (0 before it): what a piece does just after it stops. */
export const impulse = (tSec: number, opts: { amplitude: number; hz?: number; decayPerSec?: number }): number => {
  if (tSec <= 0) return 0;
  const { amplitude, hz = 3.2, decayPerSec = 5.5 } = opts;
  return amplitude * Math.exp(-decayPerSec * tSec) * Math.sin(2 * Math.PI * hz * tSec);
};

/**
 * Angle of something hanging and released from `fromDeg`: it swings past centre, back, and dies
 * away. `periodSec` is one full swing; `zeta` how quickly it loses energy (0.12 lazy … 0.4 stiff).
 */
export const pendulum = (tSec: number, opts: { fromDeg: number; periodSec?: number; zeta?: number }): number => {
  const { fromDeg, periodSec = 0.9, zeta = 0.22 } = opts;
  if (tSec <= 0) return fromDeg;
  return fromDeg * (1 - springPose(tSec, (2 * Math.PI) / periodSec, zeta).x);
};

/**
 * Height of something dropped from 1 that lands on 0 and bounces: gravity gives the parabolas,
 * `restitution` the share of speed kept at each landing. After `bounces` rebounds it lies still.
 */
export const dropAndBounce = (tSec: number, opts: { fallSec?: number; restitution?: number; bounces?: number } = {}): number => {
  const { fallSec = 0.28, restitution = 0.34, bounces = 2 } = opts;
  if (tSec <= 0) return 1;
  if (tSec <= fallSec) return 1 - (tSec / fallSec) ** 2;
  let start = fallSec;
  for (let k = 1; k <= bounces; k++) {
    const half = fallSec * restitution ** k; // time up (and down) for this rebound
    const end = start + 2 * half;
    if (tSec <= end) {
      const u = (tSec - start) / half - 1; // −1 … 1 across the rebound
      return restitution ** (2 * k) * (1 - u * u);
    }
    start = end;
  }
  return 0;
};

/**
 * Multiplier for ambient motion: 1 through the slide, easing to 0 before the final frame so the
 * held last frame is a picture at rest. In hold/loop mode it stays 1 (the loop must stay periodic).
 */
export const restEnvelope = (frame: number, durationInFrames: number, hold: boolean, fromRaw = 0.78): number => {
  if (hold || durationInFrames <= 1) return 1;
  const from = Math.max(0, Math.min(0.95, fromRaw));
  const k = Math.max(0, Math.min(1, (frame / (durationInFrames - 1) - from) / (0.98 - from)));
  return 1 - k * k * (3 - 2 * k);
};
