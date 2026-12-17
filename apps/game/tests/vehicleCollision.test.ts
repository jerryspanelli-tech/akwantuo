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
