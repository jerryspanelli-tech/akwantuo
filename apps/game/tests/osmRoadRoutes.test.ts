import test from "node:test";
import assert from "node:assert/strict";
import { findNearestOSMRoadPath, offsetOSMRoadPath } from "../src/playcanvas/osmRoadRoutes.ts";
import type { OSMRoadTile } from "../src/playcanvas/osmRoadTileLoader.ts";

function tile(roads: OSMRoadTile["roads"]): OSMRoadTile {
  return {
    tile: [0, 0], chunk_size: 600,
    attribution: "© OpenStreetMap contributors",
    copyright_url: "https://www.openstreetmap.org/copyright",
    license: "ODbL-1.0", roads
  };
}

test("stitches OSM road segments in either direction into a continuous path", () => {
  const path = findNearestOSMRoadPath([
    tile([{ id: "w1", name: "Castle Drive", highway: "residential", width: 8,
      segments: [[10, 0, 20, 0], [0, 0, 10, 0]] }])
  ], "Castle Drive", { x: 4, z: 1 });
  assert.ok(path);
  assert.equal(path.length, 3);
  assert.deepEqual(path[0], { x: 0, z: 0 });
  assert.deepEqual(path[path.length - 1], { x: 20, z: 0 });
});

test("selects the named OSM road path nearest to the requested district", () => {
  const path = findNearestOSMRoadPath([
    tile([
      { id: "w-near", name: "La Road", highway: "primary", width: 18, segments: [[0, 0, 100, 0]] },
      { id: "w-far", name: "La Road", highway: "primary", width: 18, segments: [[0, 400, 100, 400]] }
    ])
  ], "La Road", { x: 50, z: 20 });
  assert.ok(path);
  assert.ok(path.every((point) => point.z === 0));
});

test("returns the explicit fallback only when no named OSM road is available", () => {
  const fallback = [{ x: 1, z: 2 }, { x: 3, z: 4 }];
  assert.equal(findNearestOSMRoadPath([], "missing", { x: 0, z: 0 }, fallback), fallback);
});

test("offsets pedestrian paths away from the road centreline", () => {
  const path = offsetOSMRoadPath([{ x: 0, z: 0 }, { x: 10, z: 0 }], 4);
  assert.deepEqual(path, [{ x: 0, z: -4 }, { x: 10, z: -4 }]);
});
