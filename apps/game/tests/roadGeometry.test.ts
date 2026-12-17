import test from "node:test";
import assert from "node:assert/strict";
import { buildRoadRibbonGeometry, sampleRoadCenterline } from "../src/world/roadGeometry.ts";

test("samples a straight road without changing its endpoints", () => {
  const points = sampleRoadCenterline([{ x: 0, z: 0 }, { x: 100, z: 0 }], 10);
  assert.deepEqual(points[0], { x: 0, z: 0 });
  assert.deepEqual(points.at(-1), { x: 100, z: 0 });
  assert.ok(points.length >= 11);
});

test("turns authored corners into a smooth continuous curve", () => {
  const points = sampleRoadCenterline([
    { x: 0, z: 0 }, { x: 50, z: 0 }, { x: 50, z: 50 }
  ], 4);
  assert.ok(points.length > 20);
  const largestStep = Math.max(...points.slice(1).map((p, i) =>
    Math.hypot(p.x - points[i].x, p.z - points[i].z)));
  assert.ok(largestStep <= 4.01);
  const corner = points.find(p => p.x > 50 && p.z > 0);
  assert.ok(corner, "curve should round the authored right-angle corner");
});

test("builds a constant-width ribbon with connected triangle indices", () => {
  const geometry = buildRoadRibbonGeometry([
    { x: 0, z: 0 }, { x: 30, z: 0 }, { x: 50, z: 20 }
  ], 12, 3);
  assert.equal(geometry.positions.length, geometry.sampledPoints.length * 2 * 3);
  assert.equal(geometry.indices.length, (geometry.sampledPoints.length - 1) * 6);
  assert.ok(geometry.positions.every(Number.isFinite));
  assert.ok(geometry.indices.every(index => index >= 0 && index < geometry.positions.length / 3));
  const [ia, ib, ic] = geometry.indices;
  const ax = geometry.positions[ia * 3], az = geometry.positions[ia * 3 + 2];
  const bx = geometry.positions[ib * 3], bz = geometry.positions[ib * 3 + 2];
  const cx = geometry.positions[ic * 3], cz = geometry.positions[ic * 3 + 2];
  const upNormalY = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  assert.ok(upNormalY > 0, "road triangles must face upward");
  for (let i = 0; i < geometry.sampledPoints.length; i++) {
    const left = geometry.positions.slice(i * 6, i * 6 + 3);
    const right = geometry.positions.slice(i * 6 + 3, i * 6 + 6);
    assert.ok(Math.abs(Math.hypot(left[0] - right[0], left[2] - right[2]) - 12) < 0.02);
  }
});

test("rejects invalid widths and paths too short to form a road", () => {
  assert.throws(() => buildRoadRibbonGeometry([{ x: 0, z: 0 }], 8), /at least two points/);
  assert.throws(() => buildRoadRibbonGeometry([{ x: 0, z: 0 }, { x: 1, z: 0 }], 0), /width/);
});
