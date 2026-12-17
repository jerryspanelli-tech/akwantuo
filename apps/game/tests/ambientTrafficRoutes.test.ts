import test from "node:test";
import assert from "node:assert/strict";
import { APPROVED_MAP_ROAD_PATHS, OSU_TAXI_SPAWN } from "../src/world/approvedMapRoads.ts";
import { getAmbientTrafficRoutes } from "../src/vehicles/ambientTrafficRoutes.ts";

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
