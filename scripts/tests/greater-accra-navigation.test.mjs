import test from "node:test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Node's built-in TypeScript stripping needs explicit extensions. This
// test-only resolver keeps the production source imports bundler-friendly.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !/\\.(?:js|mjs|cjs|ts|json|node)$/i.test(specifier)) {
      try {
        return nextResolve(`${specifier}.ts`, context);
      } catch {
        // Keep Node's normal directory/package resolution as the fallback.
      }
    }
    return nextResolve(specifier, context);
  }
});

const [
  { GREATER_ACCRA_REGION_ANCHORS, GREATER_ACCRA_ROAD_PATHS },
  { GREATER_ACCRA_LANDMARK_FOOTPRINTS },
  { GREATER_ACCRA_LOCAL_STREETS },
  { findGreaterAccraRoadRoute }
] = await Promise.all([
  import("../../apps/game/src/world/greaterAccraLayout.ts"),
  import("../../apps/game/src/world/greaterAccraLandmarkData.ts"),
  import("../../apps/game/src/playcanvas/localStreets.ts"),
  import("../../apps/game/src/world/greaterAccraNavigation.ts")
]);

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


test("authored local neighbourhood streets are instantiated in the PlayCanvas world", async () => {
  const source = await readFile(new URL("../../apps/game/src/playcanvas/main.ts", import.meta.url), "utf8");
  const worldCreation = source.indexOf("const world = createGreaterAccraWorld(app)");
  const localStreetRender = source.indexOf("addGreaterAccraLocalStreets(app)");
  assert.ok(worldCreation >= 0, "PlayCanvas world creation must exist");
  assert.ok(localStreetRender > worldCreation, "local streets must be rendered after the world is created");
});


test("both ends of every local street connect to the first-release road graph", () => {
  const disconnected = GREATER_ACCRA_LOCAL_STREETS
    .filter((street) => {
      const first = street.points[0];
      const last = street.points[street.points.length - 1];
      return !findGreaterAccraRoadRoute(playerSpawn, first, roads) ||
        !findGreaterAccraRoadRoute(playerSpawn, last, roads);
    })
    .map((street) => street.name);

  assert.deepEqual(disconnected, [], `Local streets disconnected from the road graph: ${disconnected.join(", ")}`);
});
