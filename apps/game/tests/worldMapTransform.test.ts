import assert from "node:assert/strict";
import test from "node:test";
import { mapScreenToWorld, panMapCenter, worldToMapScreen } from "../src/playcanvas/worldMapTransform.ts";

test("player stays at the map centre while the world rotates with heading", () => {
  const viewport = { width: 960, height: 620, centerX: 120, centerZ: -80, headingRadians: Math.PI / 2, scale: 0.04 };
  const point = worldToMapScreen({ x: 120, z: -80 }, viewport);
  assert.deepEqual(point, { x: 480, y: 310 });
});

test("north appears left when the player faces east", () => {
  const viewport = { width: 960, height: 620, centerX: 0, centerZ: 0, headingRadians: Math.PI / 2, scale: 1 };
  const north = worldToMapScreen({ x: 0, z: 10 }, viewport);
  assert.ok(north.x < 480);
  assert.ok(Math.abs(north.y - 310) < 1e-9);
});

test("screen selection resolves to the exact world coordinate under the cursor", () => {
  const viewport = { width: 960, height: 620, centerX: 125, centerZ: -240, headingRadians: Math.PI / 3, scale: 0.08 };
  const expected = { x: 4300, z: 1750 };
  const screen = worldToMapScreen(expected, viewport);
  const actual = mapScreenToWorld(screen, viewport);
  assert.ok(Math.abs(actual.x - expected.x) < 1e-8);
  assert.ok(Math.abs(actual.z - expected.z) < 1e-8);
});

test("dragging the map moves its geographic centre opposite to the finger", () => {
  const center = { x: 0, z: 0 };
  const next = panMapCenter(center, 80, 0, Math.PI / 2, 0.1);
  assert.ok(next.z > center.z);
  assert.ok(Math.abs(next.x) < 1e-9);
});
