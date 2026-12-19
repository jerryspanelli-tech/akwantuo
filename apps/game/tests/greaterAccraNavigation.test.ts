import assert from "node:assert/strict";
import test from "node:test";
import { findGreaterAccraRoadRoute } from "../src/world/greaterAccraNavigation.ts";
import type { MapRoadPath } from "../src/world/greaterAccraLayout.ts";

const roads: readonly MapRoadPath[] = [
  {
    roadSegmentId: "east-west",
    points: [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 200, z: 0 }],
    playableInFirstRelease: true,
    designNote: "Test road"
  },
  {
    roadSegmentId: "north-south",
    points: [{ x: 100, z: 0 }, { x: 100, z: 100 }],
    playableInFirstRelease: true,
    designNote: "Test connector"
  }
];

test("route includes the player and exact destination connectors", () => {
  const route = findGreaterAccraRoadRoute({ x: 20, z: 8 }, { x: 100, z: 80 }, roads);
  assert.ok(route);
  assert.deepEqual(route.points[0], { x: 20, z: 8 });
  assert.deepEqual(route.points.at(-1), { x: 100, z: 80 });
  assert.ok(route.distanceM >= 152);
  assert.ok(route.startSnapM > 0);
  assert.ok(route.destinationSnapM > 0);
});

test("route chooses the shorter path along a connected road polyline", () => {
  const route = findGreaterAccraRoadRoute({ x: 25, z: 0 }, { x: 175, z: 0 }, roads);
  assert.ok(route);
  assert.ok(Math.abs(route.distanceM - 150) < 0.01);
  assert.deepEqual(route.roadPoints, [{ x: 25, z: 0 }, { x: 100, z: 0 }, { x: 175, z: 0 }]);
});

test("route refuses a destination outside the road snapping radius", () => {
  const route = findGreaterAccraRoadRoute({ x: 20, z: 0 }, { x: 20, z: 900 }, roads, 100);
  assert.equal(route, null);
});

test("route refuses disconnected road components", () => {
  const disconnected: readonly MapRoadPath[] = [
    ...roads,
    {
      roadSegmentId: "isolated",
      points: [{ x: 1000, z: 1000 }, { x: 1100, z: 1000 }],
      playableInFirstRelease: true,
      designNote: "Disconnected test road"
    }
  ];
  const route = findGreaterAccraRoadRoute({ x: 20, z: 0 }, { x: 1050, z: 1000 }, disconnected, 100);
  assert.equal(route, null);
});
