import test from "node:test";
import assert from "node:assert/strict";
import { buildRoadRibbonGeometry } from "../src/world/roadGeometry.ts";
import { APPROVED_MAP_ROAD_PATHS } from "../src/world/approvedMapRoads.ts";

function triangleNormalY(positions: number[], indices: number[], offset: number) {
  const [a, b, c] = indices.slice(offset, offset + 3);
  const ax = positions[a * 3], az = positions[a * 3 + 2];
  const bx = positions[b * 3], bz = positions[b * 3 + 2];
  const cx = positions[c * 3], cz = positions[c * 3 + 2];
  return (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
}

test("every streamed triangle on every approved road has positive area and upward winding", () => {
  for (const path of APPROVED_MAP_ROAD_PATHS) {
    const ribbon = buildRoadRibbonGeometry(path.points, path.widthM, 4);
    const batchedPositions: number[] = [];
    const batchedIndices: number[] = [];

    // Mirror the production chunk-batching operation exactly: each sampled
    // quad is copied into its owning chunk with a fresh four-vertex base.
    for (let segment = 0; segment < ribbon.sampledPoints.length - 1; segment++) {
      const start = segment * 6;
      const base = batchedPositions.length / 3;
      batchedPositions.push(...ribbon.positions.slice(start, start + 12));
      batchedIndices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }

    assert.equal(batchedIndices.length, (ribbon.sampledPoints.length - 1) * 6, path.id);
    for (let offset = 0; offset < batchedIndices.length; offset += 3) {
      const normalY = triangleNormalY(batchedPositions, batchedIndices, offset);
      assert.ok(Number.isFinite(normalY) && normalY > 1e-5,
        path.id + " triangle " + offset / 3 + " must have positive area and face upward; got " + normalY);
    }
  }
});

test("streamed quad batches preserve each sampled segment's four original vertices", () => {
  for (const path of APPROVED_MAP_ROAD_PATHS) {
    const ribbon = buildRoadRibbonGeometry(path.points, path.widthM, 4);
    for (let segment = 0; segment < ribbon.sampledPoints.length - 1; segment++) {
      const start = segment * 6;
      const quad = ribbon.positions.slice(start, start + 12);
      assert.equal(quad.length, 12, path.id + " segment " + segment);
      assert.ok(quad.every(Number.isFinite), path.id + " segment " + segment);
      const firstWidth = Math.hypot(quad[0] - quad[3], quad[2] - quad[5]);
      const secondWidth = Math.hypot(quad[6] - quad[9], quad[8] - quad[11]);
      assert.ok(Math.abs(firstWidth - path.widthM) < 0.02, path.id + " first station width");
      assert.ok(Math.abs(secondWidth - path.widthM) < 0.02, path.id + " second station width");
    }
  }
});
