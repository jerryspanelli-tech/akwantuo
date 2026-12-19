import assert from "node:assert/strict";
import test from "node:test";
import { getRotatingMapPoint, getRotatingMapWorldPoint } from "../src/playcanvas/navigationDirection.ts";

const center = { x: 200, y: 150 };
const player = { x: 400, y: 300 };

test("rotating map keeps the live player fixed at the centre of the map slot", () => {
  for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 1.23]) {
    assert.deepEqual(getRotatingMapPoint(player, player, heading, center), center);
  }
});

test("north rotates to the left when the player faces east", () => {
  const north = { x: player.x, y: player.y - 40 };
  const result = getRotatingMapPoint(north, player, Math.PI / 2, center);
  assert.ok(Math.abs(result.x - (center.x - 40)) < 1e-9);
  assert.ok(Math.abs(result.y - center.y) < 1e-9);
});

test("map rotation keeps east at the top when the player faces east", () => {
  const east = { x: player.x + 40, y: player.y };
  const result = getRotatingMapPoint(east, player, Math.PI / 2, center);
  assert.ok(Math.abs(result.x - center.x) < 1e-9);
  assert.ok(Math.abs(result.y - (center.y - 40)) < 1e-9);
});

test("rotated map taps convert back to the correct world-map point", () => {
  const points = [
    { x: 125, y: 95 },
    { x: 400, y: 300 },
    { x: 510, y: 430 }
  ];
  for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.73]) {
    for (const point of points) {
      const screen = getRotatingMapPoint(point, player, heading, center);
      const restored = getRotatingMapWorldPoint(screen, player, heading, center);
      assert.ok(Math.abs(restored.x - point.x) < 1e-9);
      assert.ok(Math.abs(restored.y - point.y) < 1e-9);
    }
  }
});
