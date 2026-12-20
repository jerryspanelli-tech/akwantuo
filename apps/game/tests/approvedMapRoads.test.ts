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
  getOverpassRampCenterOffset,
  getOverpassRampPlan,
  getOverpassDrivingHeight
} from "../src/world/approvedMapRoads.ts";
import { ROAD_SURFACE_CENTER_Y, ROAD_SURFACE_THICKNESS, ROAD_GROUND_Y } from "../src/playcanvas/roadSurfaceConfig.ts";

test("approved map roads retain a primary, collector and local street hierarchy", () => {
  const primary = APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "primary");
  const collectors = APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "collector");
  const local = APPROVED_MAP_ROAD_PATHS.filter((road) => road.class === "local");
  assert.equal(primary.length, 4);
  assert.equal(collectors.length, 9);
  assert.equal(local.length, 10);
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
  assert.ok(eastSouth.x - westNorth.x > 17000);
  assert.deepEqual(approvedMapPointToWorld({ x: 380, y: 455 }), { x: 1450, z: -1350 });
  assert.notDeepEqual(approvedMapPointToWorld({ x: 300, y: 261 }), { x: 1450, z: -1350 },
    "Kotoka Airport pin must not be placed at the Osu spawn");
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
    road.widthM >= (road.id === "east-legon-villa-driveway" ? 5.5 : 8) &&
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
  const osuRoad = APPROVED_MAP_ROAD_PATHS.find((road) => road.id === "approved-primary-coastal")!.points;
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


test("overpass ramp center offset uses the same horizontal run on both axes", () => {
  const offset = getOverpassRampCenterOffset(110, 45);
  assert.equal(offset, 77.5);
  const heading = 30 * Math.PI / 180;
  const x = Math.sin(heading) * offset;
  const z = Math.cos(heading) * offset;
  assert.ok(Math.abs(Math.hypot(x, z) - offset) < 1e-9);
});

test("overpass ramps rise gradually from the terrain to the deck", () => {
  const ramp = getOverpassRampPlan(5.5);
  assert.equal(ramp.runM, 45);
  assert.ok(ramp.lengthM > ramp.runM, "sloped ramp length must include its vertical rise");
  assert.ok(ramp.riseM > 5.5);
  assert.ok(ramp.pitchDegrees > 6 && ramp.pitchDegrees < 8);
  assert.ok(ramp.centerY > 2.5 && ramp.centerY < 2.7);
});


test("approved map roads contain no exact duplicate centreline segments", () => {
  const segmentKey = (a: {x:number;y:number}, b: {x:number;y:number}) => {
    const ends = [[a.x, a.y], [b.x, b.y]].sort((left, right) =>
      left[0] - right[0] || left[1] - right[1]
    );
    return ends.map(([x, y]) => `${x},${y}`).join("|");
  };
  const seen = new Map<string, string>();
  for (const road of APPROVED_MAP_ROAD_PATHS) {
    for (let index = 0; index < road.mapPoints.length - 1; index++) {
      const key = segmentKey(road.mapPoints[index], road.mapPoints[index + 1]);
      const previous = seen.get(key);
      assert.equal(previous, undefined,
        `duplicate centreline segment shared by ${previous} and ${road.id}`);
      seen.set(key, road.id);
    }
  }
});


test("overpass driving height climbs the authored ramp and reaches the elevated deck", () => {
  const bridge = APPROVED_MAP_OVERPASSES[0];
  const heading = bridge.headingDegrees * Math.PI / 180;
  const pointAt = (along: number, across = 0) => ({
    x: bridge.center.x + Math.sin(heading) * along + Math.cos(heading) * across,
    z: bridge.center.z + Math.cos(heading) * along - Math.sin(heading) * across
  });
  const outer = getOverpassDrivingHeight(pointAt(-95), bridge.headingDegrees, bridge);
  const middle = getOverpassDrivingHeight(pointAt(-72.5), bridge.headingDegrees, bridge);
  const deck = getOverpassDrivingHeight(pointAt(0), bridge.headingDegrees, bridge);
  const oppositeRamp = getOverpassDrivingHeight(pointAt(72.5), bridge.headingDegrees, bridge);
  assert.ok(outer !== null && Math.abs(outer) < 1e-8, "ramp toe must meet ground-level vehicle height");
  assert.ok(middle !== null && middle > 2 && middle < 4, "ramp midpoint must rise smoothly");
  assert.equal(deck, bridge.deckHeightM + 0.58);
  assert.ok(oppositeRamp !== null && Math.abs(oppositeRamp - middle) < 1e-8);
});

test("overpass height query leaves perpendicular underpass traffic at ground level", () => {
  const bridge = APPROVED_MAP_OVERPASSES[0];
  const perpendicularHeading = bridge.headingDegrees + 90;
  const onDeck = { x: bridge.center.x, z: bridge.center.z };
  assert.equal(getOverpassDrivingHeight(onDeck, perpendicularHeading, bridge), null);
});

test("overpass height query does not snap a vehicle outside the ramp or deck corridor", () => {
  const bridge = APPROVED_MAP_OVERPASSES[0];
  const heading = bridge.headingDegrees * Math.PI / 180;
  const farAway = {
    x: bridge.center.x + Math.sin(heading) * 140,
    z: bridge.center.z + Math.cos(heading) * 140
  };
  assert.equal(getOverpassDrivingHeight(farAway, bridge.headingDegrees, bridge), null);
});


test("central coast and Nungua T-junctions use separate, near-perpendicular approaches", () => {
  const coast = APPROVED_MAP_ROAD_PATHS.find((road) => road.id === "approved-local-central-coast-link")!;
  const coastal = APPROVED_MAP_ROAD_PATHS.find((road) => road.id === "approved-primary-coastal")!;
  const nungua = APPROVED_MAP_ROAD_PATHS.find((road) => road.id === "approved-local-nungua-collector")!;
  const coastJoin = coast.mapPoints.at(-1)!;
  const coastApproach = coast.mapPoints.at(-2)!;
  const coastalTangent = {
    x: coastal.mapPoints[5].x - coastal.mapPoints[4].x,
    y: coastal.mapPoints[5].y - coastal.mapPoints[4].y
  };
  const coastTangent = { x: coastJoin.x - coastApproach.x, y: coastJoin.y - coastApproach.y };
  const angle = (a: {x:number;y:number}, b: {x:number;y:number}) =>
    Math.acos(Math.min(1, Math.abs((a.x*b.x+a.y*b.y) /
      (Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y))))) * 180 / Math.PI;
  assert.ok(angle(coastTangent, coastalTangent) >= 75,
    "central–coast connector should enter the coastal arterial close to perpendicular");
  assert.notDeepEqual(nungua.mapPoints[0], coastJoin,
    "Nungua must not share the central–coast connector's exact coastal junction");
  const nunguaApproach = {
    x: nungua.mapPoints[1].x - nungua.mapPoints[0].x,
    y: nungua.mapPoints[1].y - nungua.mapPoints[0].y
  };
  const coastalAtNungua = {
    x: coastal.mapPoints[5].x - coastal.mapPoints[4].x,
    y: coastal.mapPoints[5].y - coastal.mapPoints[4].y
  };
  assert.ok(angle(nunguaApproach, coastalAtNungua) >= 75,
    "Nungua collector should form a clear T-entry instead of a shallow merge");
  assert.deepEqual(nungua.mapPoints.at(-1), { x: 430, y: 480 },
    "keep the existing Nungua-side destination");
});
