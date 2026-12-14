import test from "node:test";
import assert from "node:assert/strict";
import { getLightingState } from "../src/playcanvas/lighting.ts";

test("night lighting keeps the world readable without turning night into daylight", () => {
  const state = getLightingState(0);
  assert.equal(state.daylight, 0);
  assert.ok(state.ambient.r >= 0.52);
  assert.ok(state.ambient.g >= 0.56);
  assert.ok(state.ambient.b >= 0.68);
  assert.ok(state.moonIntensity >= 0.8);
  assert.ok(state.sunIntensity <= 0.03);
});

test("daylight retains the established warm daytime lighting", () => {
  const state = getLightingState(12);
  assert.equal(state.daylight, 1);
  assert.ok(state.sunIntensity >= 1.4);
  assert.ok(state.moonIntensity <= 0.03);
  assert.ok(state.ambient.r >= 0.47);
});
