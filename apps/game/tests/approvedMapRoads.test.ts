import test from "node:test";
import { formatSpeedometerKmh, isVehicleGlassMaterialName } from "../src/playcanvas/vehicleFeedback.ts";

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
import { ROAD_SURFACE_CENTER_Y, ROAD_SURFACE_THICKNESS, ROAD_GROUND_Y } from "../src/playcanvas/roadSurfaceConfig.ts";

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


test("new neighbourhood streets keep clear space around named landmark pins", () => {
  const protectedLandmarks = [
    { x: 111, y: 105 }, { x: 130, y: 119 }, { x: 348, y: 115 },
    { x: 367, y: 132 }, { x: 228, y: 290 }, { x: 292, y: 278 },
    { x: 244, y: 355 }, { x: 400, y: 420 }, { x: 612, y: 463 },
    { x: 265, y: 316 }
  ];
  const newStreets = APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "local");
  const distanceToSegment = (point: {x:number;y:number}, a: {x:number;y:number}, b: {x:number;y:number}) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared));
    return Math.hypot(point.x - (a.x + dx * t), point.y - (a.y + dy * t));
  };
  for (const road of newStreets) {
    for (let index = 0; index < road.mapPoints.length - 1; index++) {
      const a = road.mapPoints[index], b = road.mapPoints[index + 1];
      for (const landmark of protectedLandmarks) {
        assert.ok(
          distanceToSegment(landmark, a, b) > 4,
          `${road.id} must not crowd the landmark at ${landmark.x},${landmark.y}`
        );
      }
    }
  }
});


test("speedometer formats reverse and forward speed as non-negative km/h", () => {
  assert.equal(formatSpeedometerKmh(0), "0");
  assert.equal(formatSpeedometerKmh(10), "36");
  assert.equal(formatSpeedometerKmh(-5), "18");
});

test("vehicle glass detection includes common windscreen and window material names", () => {
  assert.equal(isVehicleGlassMaterialName("Car_Windshield_Glass"), true);
  assert.equal(isVehicleGlassMaterialName("side_window"), true);
  assert.equal(isVehicleGlassMaterialName("Body_Paint"), false);
});


test("Osu taxi spawns on the approved road centreline and the player starts nearby", () => {
  const osuRoad = APPROVED_MAP_ROAD_PATHS[0].points;
  const distanceToSegment = (point: {x:number;z:number}, a: {x:number;z:number}, b: {x:number;z:number}) => {
    const dx=b.x-a.x, dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(point.x-a.x-dx*t,point.z-a.z-dz*t);
  };
  const taxiDistance=Math.min(...osuRoad.slice(0,-1).map((a,i)=>distanceToSegment(OSU_TAXI_SPAWN,a,osuRoad[i+1])));
  assert.ok(taxiDistance < 1, "taxi must spawn on the approved Osu road centreline");
  assert.ok(Math.hypot(OSU_PLAYER_SPAWN.x-OSU_TAXI_SPAWN.x,OSU_PLAYER_SPAWN.z-OSU_TAXI_SPAWN.z) >= 12);
  assert.ok(Math.hypot(OSU_PLAYER_SPAWN.x-OSU_TAXI_SPAWN.x,OSU_PLAYER_SPAWN.z-OSU_TAXI_SPAWN.z) <= 30);
});


test("overpass ramps rise gradually from the terrain to the deck", () => {
  const ramp = getOverpassRampPlan(5.5);
  assert.equal(ramp.lengthM, 45);
  assert.ok(ramp.riseM > 5.5);
  assert.ok(ramp.pitchDegrees > 6 && ramp.pitchDegrees < 8);
  assert.ok(ramp.centerY > 2.5 && ramp.centerY < 2.7);
});


test("road network contains no duplicate or near-identical overlapping centreline segments", () => {
  const roads = APPROVED_MAP_ROAD_PATHS;
  const duplicatePairs: string[] = [];
  const minOverlap = 18;
  const parallelTolerance = 0.012;
  const lateralTolerance = 1.5;

  const segments = roads.flatMap((road) => road.mapPoints.slice(0, -1).map((a, index) => ({
    roadId: road.id,
    a,
    b: road.mapPoints[index + 1]
  })));

  for (let firstIndex = 0; firstIndex < segments.length; firstIndex++) {
    const first = segments[firstIndex];
    const ax = first.b.x - first.a.x;
    const ay = first.b.y - first.a.y;
    const firstLength = Math.hypot(ax, ay);
    if (firstLength < 1) continue;
    const ux = ax / firstLength;
    const uy = ay / firstLength;

    for (let secondIndex = firstIndex + 1; secondIndex < segments.length; secondIndex++) {
      const second = segments[secondIndex];
      if (first.roadId === second.roadId) continue;
      const bx = second.b.x - second.a.x;
      const by = second.b.y - second.a.y;
      const secondLength = Math.hypot(bx, by);
      if (secondLength < 1) continue;

      const cross = Math.abs(ux * (by / secondLength) - uy * (bx / secondLength));
      if (cross > parallelTolerance) continue;

      const lateralDistance = Math.abs(
        (second.a.x - first.a.x) * uy - (second.a.y - first.a.y) * ux
      );
      if (lateralDistance > lateralTolerance) continue;

      const secondStart = (second.a.x - first.a.x) * ux + (second.a.y - first.a.y) * uy;
      const secondEnd = (second.b.x - first.a.x) * ux + (second.b.y - first.a.y) * uy;
      const overlap = Math.min(firstLength, Math.max(secondStart, secondEnd))
        - Math.max(0, Math.min(secondStart, secondEnd));
      if (overlap >= minOverlap) {
        duplicatePairs.push(first.roadId + " overlaps " + second.roadId
          + " by " + overlap.toFixed(1) + " map units");
      }
    }
  }

  assert.deepEqual(duplicatePairs, [], "remove duplicate road alignments; preserve point intersections and separated carriageways");
});
