import test from "node:test";
import assert from "node:assert/strict";
import { layoutSignature, layoutSimilarity } from "./verify.mjs";

const W = 120;
const H = 45;
/** A dark frame with one bright block, standing in for a line of words. */
const frameWithBlock = (x0, y0, w, h) => {
  const data = new Uint8Array(W * H).fill(20);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) data[y * W + x] = 230;
  return data;
};

test("the same layout scores 1, whatever the brightness", () => {
  const a = layoutSignature(frameWithBlock(30, 5, 60, 8), W, H);
  const b = layoutSignature(frameWithBlock(30, 5, 60, 8).map((v) => (v > 100 ? 180 : 10)), W, H);
  assert.ok(layoutSimilarity(a, b) > 0.99);
});

test("words high versus words low read as different layouts", () => {
  const high = layoutSignature(frameWithBlock(30, 4, 60, 8), W, H);
  const low = layoutSignature(frameWithBlock(30, 33, 60, 8), W, H);
  assert.ok(layoutSimilarity(high, low) < 0.2);
});

test("a blank frame does not crash and shares nothing", () => {
  const blank = layoutSignature(new Uint8Array(W * H).fill(20), W, H);
  const busy = layoutSignature(frameWithBlock(10, 10, 20, 20), W, H);
  assert.equal(layoutSimilarity(blank, busy), 0);
});
