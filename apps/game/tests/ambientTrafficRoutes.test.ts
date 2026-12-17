import test from "node:test";
import assert from "node:assert/strict";
import { APPROVED_MAP_ROAD_PATHS, OSU_TAXI_SPAWN } from "../src/world/approvedMapRoads.ts";
import { getAmbientTrafficRoutes, getAmbientTrafficSpeedFactor } from "../src/vehicles/ambientTrafficRoutes.ts";

test("ambient traffic uses the approved coastal arterial through the Osu taxi spawn", () => {
  const coastal = APPROVED_MAP_ROAD_PATHS.find((road) => road.id === "approved-primary-coastal");
  assert.ok(coastal);
  const routes = getAmbientTrafficRoutes(coastal.points);

  assert.equal(routes.spawnRoad.length, 3);
  assert.equal(routes.beachRoad.length, 3);
  assert.deepEqual(routes.spawnRoad[1], OSU_TAXI_SPAWN);
  assert.deepEqual(routes.beachRoad[0], OSU_TAXI_SPAWN);
});

test("ambient traffic routes are non-zero and remain in the approved coastal corridor", () => {
  const coastal = APPROVED_MAP_ROAD_PATHS.find((road) => road.id === "approved-primary-coastal");
  assert.ok(coastal);
  const routes = getAmbientTrafficRoutes(coastal.points);
  for (const route of [routes.spawnRoad, routes.beachRoad]) {
    for (let index = 1; index < route.length; index += 1) {
      assert.ok(Math.hypot(route[index].x - route[index - 1].x, route[index].z - route[index - 1].z) > 1);
    }
    for (const point of route) {
      assert.ok(Math.min(...coastal.points.map((roadPoint) => Math.hypot(point.x - roadPoint.x, point.z - roadPoint.z))) < 500);
    }
  }
});

test("ambient traffic route sampling rounds corners into continuous smooth curves", async () => {
  const { sampleAmbientTrafficRoute } = await import("../src/vehicles/ambientTrafficRoutes.ts");
  const route = sampleAmbientTrafficRoute([
    { x: 0, z: 0 },
    { x: 100, z: 0 },
    { x: 100, z: 100 }
  ], 8);
  assert.ok(route.length >= 24);
  assert.ok(route.every((point) => Number.isFinite(point.x) && Number.isFinite(point.z)));
  const firstTurn = route.findIndex((point) => point.x > 95 && point.z > 5);
  assert.ok(firstTurn > 0, "curve should begin before the sharp corner");
  assert.ok(route[firstTurn].x < 100 && route[firstTurn].z < 25);
});

test("ambient traffic reverses at route endpoints instead of cutting directly back to its start", async () => {
  const { advanceAmbientTrafficRoute } = await import("../src/vehicles/ambientTrafficRoutes.ts");
  const route = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }];
  const atEnd = advanceAmbientTrafficRoute(route, { segment: 1, progress: 0.9, direction: 1 }, 2);
  assert.deepEqual(atEnd, { segment: 1, progress: 0.9, direction: -1 });
  const returning = advanceAmbientTrafficRoute(route, atEnd, 4);
  assert.deepEqual(returning, { segment: 1, progress: 0.5, direction: -1 });
  const atStart = advanceAmbientTrafficRoute(route, { segment: 0, progress: 0.1, direction: -1 }, 2);
  assert.deepEqual(atStart, { segment: 0, progress: 0.1, direction: 1 });
});

test("ambient traffic slows for a same-lane vehicle ahead", () => {
  const factor = getAmbientTrafficSpeedFactor(
    { x: 0, z: 0 }, { x: 0, z: 1 }, 4.2,
    [{ x: 0.4, z: 12, headingX: 0, headingZ: 1, lengthM: 4.2 }, { x: 0.2, z: -8, headingX: 0, headingZ: 1, lengthM: 4.2 }]
  );
  assert.ok(factor > 0 && factor < 1);
});

test("ambient traffic ignores opposing-lane and opposing-direction vehicles", () => {
  const factor = getAmbientTrafficSpeedFactor(
    { x: 0, z: 0 }, { x: 0, z: 1 }, 4.2,
    [
      { x: 4.5, z: 8, headingX: 0, headingZ: 1, lengthM: 4.2 },
      { x: 0, z: 8, headingX: 0, headingZ: -1, lengthM: 4.2 }
    ]
  );
  assert.equal(factor, 1);
});

test("ambient traffic stops if the same-lane gap is critically short", () => {
  const factor = getAmbientTrafficSpeedFactor(
    { x: 0, z: 0 }, { x: 0, z: 1 }, 4.2,
    [{ x: 0, z: 4, headingX: 0, headingZ: 1, lengthM: 4.2 }]
  );
  assert.equal(factor, 0);
});

test("opposing traffic directions occupy opposite sides of the same road", async () => {
  const { getAmbientTrafficLanePosition } = await import("../src/vehicles/ambientTrafficRoutes.ts");
  const forward = getAmbientTrafficLanePosition({ x: 0, z: 0 }, { x: 0, z: 1 }, -2.2);
  const reverse = getAmbientTrafficLanePosition({ x: 0, z: 0 }, { x: 0, z: -1 }, -2.2);
  assert.ok(forward.x * reverse.x + forward.z * reverse.z < 0);
  assert.ok(Math.abs(Math.hypot(forward.x, forward.z) - 2.2) < 1e-6);
  assert.ok(Math.abs(Math.hypot(reverse.x, reverse.z) - 2.2) < 1e-6);
});
