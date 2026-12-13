/**
 * Tests for the motion maths (src/core/motionMath.ts). Run with: npm test
 * Node 23.6+ can load the TypeScript file directly; on older Node these tests are skipped.
 */
import test from "node:test";
import assert from "node:assert/strict";

let m = null;
try {
  m = await import("../../src/core/motionMath.ts");
} catch {
  m = null;
}
const it = (name, fn) => test(name, { skip: m ? false : "this Node version cannot load TypeScript directly" }, fn);
const FPS = 30;

it("a spring starts at 0 with no speed and ends at rest on 1", () => {
  for (const zeta of [0.3, 0.58, 0.86, 1, 1.6]) {
    assert.deepEqual(m.springPose(0, 8, zeta), { x: 0, v: 0 });
    const end = m.springPose(20, 8, zeta);
    assert.ok(Math.abs(end.x - 1) < 1e-6 && Math.abs(end.v) < 1e-6, `zeta ${zeta}`);
  }
});

it("spring velocity is the slope of its position", () => {
  for (const zeta of [0.3, 0.86, 1, 1.6]) {
    for (const t of [0.05, 0.2, 0.6]) {
      const h = 1e-5;
      const slope = (m.springPose(t + h, 9, zeta).x - m.springPose(t - h, 9, zeta).x) / (2 * h);
      assert.ok(Math.abs(slope - m.springPose(t, 9, zeta).v) < 1e-3, `zeta ${zeta} t ${t}`);
    }
  }
});

it("each weight settles in its stated time and only the light ones overshoot", () => {
  for (const [name, spec] of Object.entries(m.WEIGHTS)) {
    const frames = Math.round(spec.settle * FPS);
    let peak = 0;
    for (let f = 0; f <= frames * 3; f++) peak = Math.max(peak, m.moveAt(name, f, FPS).p);
    for (let f = frames + 1; f <= frames * 3; f++) {
      assert.ok(Math.abs(m.moveAt(name, f, FPS).p - 1) <= 0.0105, `${name} is still moving at frame ${f}`);
    }
    if (spec.zeta >= 1) assert.ok(peak <= 1 + 1e-9, `${name} must not overshoot`);
    else assert.ok(peak > 1.001 && peak < 1.25, `${name} overshoot ${peak}`);
  }
  assert.ok(m.WEIGHTS.wall.settle > m.WEIGHTS.sheet.settle && m.WEIGHTS.sheet.settle > m.WEIGHTS.text.settle);
});

it("a long journey is slowed until it is inside the speed limit", () => {
  const width = 1900;
  const limit = (m.MAX_TRAVEL_PER_SECOND * width) / FPS;
  for (const weight of ["sheet", "wall", "card"]) {
    let peak = 0;
    let last = null;
    for (let f = 0; f <= 200; f += 0.25) {
      last = m.moveAt(weight, f, FPS, { travelPx: 1010, canvasWidth: width });
      peak = Math.max(peak, last.speedPx);
    }
    assert.ok(peak <= limit * 1.001, `${weight} peaks at ${peak.toFixed(1)} px/frame, limit ${limit.toFixed(1)}`);
    assert.ok(peak > limit * 0.9, `${weight} should use the speed it is allowed`);
    assert.ok(last.settled && Math.abs(last.p - 1) < 0.01);
  }
  // A short hop is not slowed at all.
  const short = m.moveAt("sheet", 6, FPS, { travelPx: 60, canvasWidth: width });
  assert.equal(short.p, m.moveAt("sheet", 6, FPS).p);
});

it("moves wait for their delay and report speed only when told the distance", () => {
  assert.deepEqual(m.moveAt("text", 3, FPS, { delay: 5 }), { p: 0, clamped: 0, speedPx: 0, settled: false, settleFrames: m.moveAt("text", 0, FPS).settleFrames });
  assert.equal(m.moveAt("card", 4, FPS).speedPx, 0);
  assert.ok(m.moveAt("card", 4, FPS, { travelPx: 300, canvasWidth: 1900 }).speedPx > 0);
});

it("follow-through helpers vanish at rest", () => {
  assert.equal(m.drag(0), 0);
  assert.equal(m.drag(1000, 0.6, 40), 40);
  assert.equal(m.impulse(-1, { amplitude: 10 }), 0);
  assert.ok(Math.abs(m.impulse(3, { amplitude: 10 })) < 1e-5);
});

it("a pendulum starts where it is released, swings past centre, and comes to rest", () => {
  assert.equal(m.pendulum(0, { fromDeg: -20 }), -20);
  let crossed = false;
  for (let t = 0; t < 1.2; t += 0.01) if (m.pendulum(t, { fromDeg: -20 }) > 0.5) crossed = true;
  assert.ok(crossed);
  assert.ok(Math.abs(m.pendulum(8, { fromDeg: -20 })) < 0.01);
});

it("a dropped piece lands, rebounds lower each time, then lies still", () => {
  assert.equal(m.dropAndBounce(0), 1);
  assert.ok(Math.abs(m.dropAndBounce(0.28)) < 1e-9);
  const peaks = [];
  let prev = 0;
  let rising = false;
  for (let t = 0.28; t < 1.2; t += 0.002) {
    const h = m.dropAndBounce(t);
    assert.ok(h >= -1e-9 && h <= 1);
    if (h > prev) rising = true;
    else if (rising && h < prev) {
      peaks.push(prev);
      rising = false;
    }
    prev = h;
  }
  assert.equal(peaks.length, 2);
  assert.ok(peaks[0] > peaks[1] && peaks[0] < 0.2);
  assert.equal(m.dropAndBounce(5), 0);
});

it("ambient motion eases to nothing by the last frame, except in a loop", () => {
  assert.equal(m.restEnvelope(0, 300, false), 1);
  assert.equal(m.restEnvelope(150, 300, false), 1);
  assert.equal(m.restEnvelope(299, 300, false), 0);
  let prev = 1;
  for (let f = 0; f < 300; f++) {
    const v = m.restEnvelope(f, 300, false);
    assert.ok(v <= prev + 1e-12);
    prev = v;
  }
  assert.equal(m.restEnvelope(299, 300, true), 1);
});

it("odd inputs never produce NaN or a move that cannot start", () => {
  for (const opts of [{ heaviness: 0 }, { heaviness: -3 }, { heaviness: Number.NaN }, { travelPx: 900 }, { travelPx: 900, canvasWidth: 0 }]) {
    const move = m.moveAt("sheet", 400, FPS, opts);
    assert.ok(Number.isFinite(move.p) && Math.abs(move.p - 1) < 0.01, JSON.stringify(opts));
    assert.ok(Number.isFinite(move.speedPx) && Number.isFinite(move.settleFrames));
  }
  assert.equal(m.moveAt("text", Number.NaN, FPS).p, 0);
  assert.ok(Number.isFinite(m.omegaForSettle(1, 0)) && Number.isFinite(m.omegaForSettle(0.5, -1)));
  for (const from of [0.98, 1.5, -2, 0.5]) {
    assert.equal(m.restEnvelope(299, 300, false, from), 0);
    assert.equal(m.restEnvelope(0, 300, false, from) <= 1, true);
    assert.ok(Number.isFinite(m.restEnvelope(150, 300, false, from)));
  }
  // Without a canvas width the speed limit still applies (assuming a 1920px screen).
  let peak = 0;
  for (let f = 0; f < 200; f += 0.25) peak = Math.max(peak, m.moveAt("wall", f, FPS, { travelPx: 1800 }).speedPx);
  assert.ok(peak <= (m.MAX_TRAVEL_PER_SECOND * 1920) / FPS + 1e-6);
});
