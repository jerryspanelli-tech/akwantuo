import test from "node:test";
import assert from "node:assert/strict";
import { findLastSafePathPosition } from "../src/vehicles/vehicleCollision.ts";

test("swept movement stops before a thin obstacle between frame endpoints", () => {
  const result = findLastSafePathPosition(
    { x: 0, z: 0 },
    { x: 10, z: 0 },
    0.25,
    (point) => point.x >= 4.1 && point.x <= 4.4
  );
  assert.ok(result);
  assert.ok(result.x < 4.1);
  assert.ok(result.x >= 3.75);
});

test("swept movement reaches the destination when the path is clear", () => {
  assert.deepEqual(
    findLastSafePathPosition({ x: 1, z: 2 }, { x: 4, z: 6 }, 0.5, () => false),
    { x: 4, z: 6 }
  );
});

test("swept movement returns null when its starting point is blocked", () => {
  assert.equal(
    findLastSafePathPosition({ x: 1, z: 2 }, { x: 4, z: 6 }, 0.5, () => true),
    null
  );
});

test("swept movement rejects invalid step sizes", () => {
  assert.throws(
    () => findLastSafePathPosition({ x: 0, z: 0 }, { x: 1, z: 1 }, 0, () => false),
    /step size/
  );
});

import { findSafeVehicleExitPosition } from "../src/vehicles/vehicleCollision.ts";

test("vehicle exit chooses the first clear side when the preferred side is blocked", () => {
  const result = findSafeVehicleExitPosition({ x: 10, z: 20 }, 0, (point) => point.x < 10);
  assert.deepEqual(result, { x: 12.4, z: 20 });
});

test("vehicle exit checks forward and rear positions when both sides are blocked", () => {
  const result = findSafeVehicleExitPosition({ x: 10, z: 20 }, 0, (point) => point.z === 20);
  assert.deepEqual(result, { x: 10, z: 23 });
});

test("vehicle exit returns null when every candidate position is blocked", () => {
  assert.equal(findSafeVehicleExitPosition({ x: 10, z: 20 }, 0, () => true), null);
});
