import assert from "node:assert/strict";
import test from "node:test";
import { mapScreenToWorld, panMapCenter, worldToMapScreen } from "../src/playcanvas/worldMapTransform.ts";

test("north stays at the top when the player faces east", () => {
  const viewport = { width: 960, height: 620, centerX: 0, centerZ: 0, headingRadians: Math.PI / 2, scale: 1 };
  const north = worldToMapScreen({ x: 0, z: 10 }, viewport);
  const east = worldToMapScreen({ x: 10, z: 0 }, viewport);
  assert.deepEqual(north, { x: 480, y: 300 });
  assert.deepEqual(east, { x: 490, y: 310 });
});

test("player marker moves to its actual world position on a fixed map", () => {
  const viewport = { width: 960, height: 620, centerX: 0, centerZ: 0, scale: 0.5 };
  const first = worldToMapScreen({ x: 10, z: 20 }, viewport);
  const moved = worldToMapScreen({ x: 30, z: 40 }, viewport);
  assert.deepEqual(first, { x: 485, y: 300 });
  assert.deepEqual(moved, { x: 495, y: 290 });
});

test("screen selection resolves to the exact world coordinate under a north-up cursor", () => {
  const viewport = { width: 960, height: 620, centerX: 125, centerZ: -240, scale: 0.08 };
  const expected = { x: 4300, z: 1750 };
  const screen = worldToMapScreen(expected, viewport);
  const actual = mapScreenToWorld(screen, viewport);
  assert.ok(Math.abs(actual.x - expected.x) < 1e-8);
  assert.ok(Math.abs(actual.z - expected.z) < 1e-8);
});

test("dragging pans the north-up map opposite to the finger", () => {
  const center = { x: 0, z: 0 };
  const next = panMapCenter(center, 80, -40, 0.1);
  assert.deepEqual(next, { x: -800, z: -400 });
});
