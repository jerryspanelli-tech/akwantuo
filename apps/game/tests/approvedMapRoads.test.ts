import test from "node:test";
import assert from "node:assert/strict";
import {
  APPROVED_MAP_ROAD_PATHS,
  APPROVED_MAP_OVERPASSES,
  approvedMapPointToWorld,
  getRoadMarkingPlan
} from "../src/world/approvedMapRoads.ts";
import { ROAD_SURFACE_CENTER_Y, ROAD_SURFACE_THICKNESS, ROAD_GROUND_Y } from "../src/playcanvas/roadStreaming.ts";

test("approved map roads retain a primary, collector and local street hierarchy", () => {
  const primary = APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "primary");
  const collectors = APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "collector");
  const local = APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "local");
  assert.equal(primary.length, 4);
  assert.equal(collectors.length, 9);
  assert.equal(local.length, 8);
  assert.ok(primary.every((road) => road.rightOfWayM === 60));
  assert.ok(collectors.every((road) => road.rightOfWayM === 45));
  assert.ok(local.every((road) => road.rightOfWayM === 30));
  assert.deepEqual(primary[0].mapPoints, [
    { x: 51, y: 252 }, { x: 138, y: 244 }, { x: 219, y: 253 },
    { x: 300, y: 261 }, { x: 387, y: 263 }, { x: 478, y: 307 }, { x: 587, y: 377 }
  ]);
});

test("approved map coordinate transform applies the SVG footprint transform uniformly", () => {
  const westNorth = approvedMapPointToWorld({ x: 0, y: 0 });
  const eastSouth = approvedMapPointToWorld({ x: 646, y: 499 });
  assert.ok(westNorth.x < eastSouth.x);
  assert.ok(westNorth.z > eastSouth.z);
  const xStep = approvedMapPointToWorld({ x: 1, y: 0 }).x - approvedMapPointToWorld({ x: 0, y: 0 }).x;
  const zStep = approvedMapPointToWorld({ x: 0, y: 1 }).z - approvedMapPointToWorld({ x: 0, y: 0 }).z;
  assert.equal(Math.abs(xStep), Math.abs(zStep));
  assert.ok(eastSouth.x - westNorth.x > 18000);
  assert.deepEqual(approvedMapPointToWorld({ x: 300, y: 261 }), { x: 1450, z: -1350 });
});

test("the three approved overpasses retain their exact map crossing positions", () => {
  assert.equal(APPROVED_MAP_OVERPASSES.length, 3);
  assert.deepEqual(APPROVED_MAP_OVERPASSES.map((item) => item.mapCenter), [
    { x: 300, y: 261 }, { x: 479.5, y: 306.5 }, { x: 555.5, y: 356 }
  ]);
  assert.ok(APPROVED_MAP_OVERPASSES.every((item) => item.deckLengthM >= 50 && item.deckLengthM <= 160));
});


test("road slabs sit flush with the terrain instead of floating above it", () => {
  const roadBottom = ROAD_SURFACE_CENTER_Y - ROAD_SURFACE_THICKNESS / 2;
  const roadTop = ROAD_SURFACE_CENTER_Y + ROAD_SURFACE_THICKNESS / 2;
  assert.ok(roadBottom <= ROAD_GROUND_Y + 0.02, "road slab must meet the ground plane");
  assert.ok(roadTop >= ROAD_GROUND_Y + 0.12, "road top must remain visibly above the ground plane");
  assert.ok(roadBottom >= ROAD_GROUND_Y - 0.03, "road slab must not be buried under terrain");
});


test("neighbourhood connectors have unique IDs, usable widths and connected centreline geometry", () => {
  const ids = APPROVED_MAP_ROAD_PATHS.map((road) => road.id);
  assert.equal(new Set(ids).size, ids.length, "road IDs must be unique");
  assert.ok(APPROVED_MAP_ROAD_PATHS.every((road) =>
    road.points.length >= 2 &&
    Number.isFinite(road.widthM) &&
    Number.isFinite(road.rightOfWayM) &&
    road.widthM >= 8 &&
    road.widthM <= 20 &&
    road.points.every((point) => Number.isFinite(point.x) && Number.isFinite(point.z))
  ));
});


test("local access streets stay unpainted while higher-order roads receive lane guidance", () => {
  assert.deepEqual(getRoadMarkingPlan("primary"), { centerLine: true, edgeLines: true });
  assert.deepEqual(getRoadMarkingPlan("collector"), { centerLine: true, edgeLines: true });
  assert.deepEqual(getRoadMarkingPlan("local"), { centerLine: false, edgeLines: false });
});
