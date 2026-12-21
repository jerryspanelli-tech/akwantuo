import test from "node:test";
import assert from "node:assert/strict";
import {
  APPROVED_MAP_ROAD_PATHS,
  APPROVED_MAP_OVERPASSES,
  approvedMapPointToWorld,
  getRoadMarkingPlan,
  OSU_PLAYER_SPAWN,
  OSU_TAXI_SPAWN,
  getOverpassRampPlan
} from "../src/world/approvedMapRoads.ts";

const PLAYABLE_BOUNDS = { minX: -8000, maxX: 13000, minZ: -4050, maxZ: 8500 };

function distanceToSegment(point: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(point.x - (a.x + dx * t), point.z - (a.z + dz * t));
}

test("approved road geometry preserves the four primary routes, nine collectors and eight local streets", () => {
  assert.equal(APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "primary").length, 4);
  assert.equal(APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "collector").length, 9);
  assert.equal(APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "local").length, 8);
  assert.equal(new Set(APPROVED_MAP_ROAD_PATHS.map((road) => road.id)).size, APPROVED_MAP_ROAD_PATHS.length);
  assert.ok(APPROVED_MAP_ROAD_PATHS.every((road) => road.points.length >= 2 && road.widthM >= 8 && road.widthM <= 20));
});

test("SVG-to-world transform is uniform and keeps all approved roads inside the existing playable bounds", () => {
  const origin = approvedMapPointToWorld({ x: 0, y: 0 });
  const xStep = approvedMapPointToWorld({ x: 1, y: 0 }).x - origin.x;
  const zStep = approvedMapPointToWorld({ x: 0, y: 1 }).z - origin.z;
  assert.ok(Math.abs(Math.abs(xStep) - Math.abs(zStep)) < 1e-9);
  for (const road of APPROVED_MAP_ROAD_PATHS) {
    for (const point of road.points) {
      assert.ok(point.x >= PLAYABLE_BOUNDS.minX && point.x <= PLAYABLE_BOUNDS.maxX, road.id + " exceeds east/west world bounds");
      assert.ok(point.z >= PLAYABLE_BOUNDS.minZ && point.z <= PLAYABLE_BOUNDS.maxZ, road.id + " exceeds north/south playable bounds");
    }
  }
});

test("approved Osu start is on the connector and the taxi waits nearby on the same carriageway", () => {
  const connector = APPROVED_MAP_ROAD_PATHS.find((road) => road.id === "approved-primary-central-connector");
  assert.ok(connector);
  const playerDistance = Math.min(...connector.points.slice(0, -1).map((a, i) => distanceToSegment(OSU_PLAYER_SPAWN, a, connector.points[i + 1])));
  const taxiDistance = Math.min(...connector.points.slice(0, -1).map((a, i) => distanceToSegment(OSU_TAXI_SPAWN, a, connector.points[i + 1])));
  assert.ok(playerDistance < 1, "player should start at the approved connector endpoint");
  assert.ok(taxiDistance < connector.widthM / 2, "taxi should be on the approved road surface");
  const separation = Math.hypot(OSU_PLAYER_SPAWN.x - OSU_TAXI_SPAWN.x, OSU_PLAYER_SPAWN.z - OSU_TAXI_SPAWN.z);
  assert.ok(separation >= 12 && separation <= 30, "taxi should be visible and reachable from the starting point");
});

test("the three approved overpasses retain their map positions and fit the playable region", () => {
  assert.equal(APPROVED_MAP_OVERPASSES.length, 3);
  assert.deepEqual(APPROVED_MAP_OVERPASSES.map((item) => item.mapCenter), [
    { x: 300, y: 261 }, { x: 479.5, y: 306.5 }, { x: 555.5, y: 356 }
  ]);
  for (const bridge of APPROVED_MAP_OVERPASSES) {
    assert.ok(bridge.deckLengthM >= 50 && bridge.deckLengthM <= 160);
    assert.ok(bridge.center.x >= PLAYABLE_BOUNDS.minX && bridge.center.x <= PLAYABLE_BOUNDS.maxX);
    assert.ok(bridge.center.z >= PLAYABLE_BOUNDS.minZ && bridge.center.z <= PLAYABLE_BOUNDS.maxZ);
  }
});

test("neighbourhood streets keep clear space around the approved landmark pins", () => {
  const protectedLandmarks = [
    { x: 111, y: 105 }, { x: 130, y: 119 }, { x: 348, y: 115 },
    { x: 367, y: 132 }, { x: 228, y: 290 }, { x: 292, y: 278 },
    { x: 244, y: 355 }, { x: 400, y: 420 }, { x: 612, y: 463 },
    { x: 265, y: 316 }
  ];
  const newStreets = APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "local");
  for (const road of newStreets) {
    for (let index = 0; index < road.mapPoints.length - 1; index++) {
      const a = road.mapPoints[index], b = road.mapPoints[index + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      for (const landmark of protectedLandmarks) {
        const t = Math.max(0, Math.min(1, ((landmark.x - a.x) * dx + (landmark.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        const distance = Math.hypot(landmark.x - (a.x + dx * t), landmark.y - (a.y + dy * t));
        assert.ok(distance > 4, road.id + " must not crowd landmark " + landmark.x + "," + landmark.y);
      }
    }
  }
});

test("local streets remain unpainted while primary and collector roads receive lane guidance", () => {
  assert.deepEqual(getRoadMarkingPlan("primary"), { centerLine: true, edgeLines: true });
  assert.deepEqual(getRoadMarkingPlan("collector"), { centerLine: true, edgeLines: true });
  assert.deepEqual(getRoadMarkingPlan("local"), { centerLine: false, edgeLines: false });
});

test("overpass ramps rise gradually from terrain to deck height", () => {
  const ramp = getOverpassRampPlan(5.5);
  assert.equal(ramp.lengthM, 45);
  assert.ok(ramp.pitchDegrees > 6 && ramp.pitchDegrees < 8);
  assert.ok(ramp.centerY > 2.5 && ramp.centerY < 2.7);
});
