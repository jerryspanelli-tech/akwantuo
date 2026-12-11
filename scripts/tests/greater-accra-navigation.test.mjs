import test from "node:test";
import assert from "node:assert/strict";

import {
  GREATER_ACCRA_REGION_ANCHORS,
  GREATER_ACCRA_ROAD_PATHS
} from "../../apps/game/src/world/greaterAccraLayout.ts";
import { GREATER_ACCRA_LANDMARK_FOOTPRINTS } from "../../apps/game/src/world/greaterAccraLandmarkData.ts";
import { GREATER_ACCRA_LOCAL_STREETS } from "../../apps/game/src/playcanvas/localStreets.ts";
import { findGreaterAccraRoadRoute } from "../../apps/game/src/world/greaterAccraNavigation.ts";

const roads = [
  ...GREATER_ACCRA_ROAD_PATHS,
  ...GREATER_ACCRA_LOCAL_STREETS.map((street, index) => ({
    roadSegmentId: `local-street-${index}`,
    points: street.points,
    playableInFirstRelease: true,
    designNote: street.name
  }))
];
const playerSpawn = { x: 1180, z: -1500 };

test("every authored first-release district and landmark is reachable from player spawn", () => {
  const destinations = [
    ...GREATER_ACCRA_REGION_ANCHORS.filter((region) => region.regionId !== "greater-accra")
      .map((region) => ({ id: region.regionId, x: region.x, z: region.z })),
    ...GREATER_ACCRA_LANDMARK_FOOTPRINTS.map((landmark) => ({
      id: landmark.id, x: landmark.x, z: landmark.z
    }))
  ];
  const unreachable = destinations
    .filter((destination) => !findGreaterAccraRoadRoute(playerSpawn, destination, roads))
    .map((destination) => destination.id);

  assert.deepEqual(unreachable, [], `Missing drivable map routes to: ${unreachable.join(", ")}`);
});

test("future expansion gateway remains outside first-release navigation", () => {
  const futureGateway = { x: 12200, z: -350 };
  assert.equal(findGreaterAccraRoadRoute(playerSpawn, futureGateway, roads), null);
});
