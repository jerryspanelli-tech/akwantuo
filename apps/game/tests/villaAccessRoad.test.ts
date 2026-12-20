import test from "node:test";
import assert from "node:assert/strict";
import { APPROVED_MAP_ROAD_PATHS, approvedMapPointToWorld } from "../src/world/approvedMapRoads.ts";

test("East Legon villa access road joins the existing approved East Legon link", () => {
  const access = APPROVED_MAP_ROAD_PATHS.find(path => path.id === "east-legon-villa-access-road");
  assert.ok(access, "the villa must have a dedicated local access road");
  const approvedJunction = approvedMapPointToWorld({ x: 480, y: 307 });
  assert.ok(Math.hypot(access.points[0].x - approvedJunction.x, access.points[0].z - approvedJunction.z) < 0.01,
    "the new access road must start at the existing approved East Legon / Spintex connection");
  assert.equal(access.class, "local");
  assert.equal(access.widthM, 8.5);
});

test("villa access road approaches the north-facing entrance from the north", () => {
  const access = APPROVED_MAP_ROAD_PATHS.find(path => path.id === "east-legon-villa-access-road");
  assert.ok(access);
  const frontage connection = access.points.at(-1)!;
  assert.ok(Math.abs(frontage connection.x - 4600) < 0.1);
  assert.ok(frontage connection.z > 2300, "the approach must reach the villa's north-facing frontage");
  assert.ok(access.points.at(-2)!.z > frontage connection.z,
    "the final approach must travel south toward the north-facing entrance");
});

test("villa driveway continues from the access-road frontage connection to the villa frontage", () => {
  const access = APPROVED_MAP_ROAD_PATHS.find(path => path.id === "east-legon-villa-access-road");
  const driveway = APPROVED_MAP_ROAD_PATHS.find(path => path.id === "east-legon-villa-driveway");
  assert.ok(access, "the access road must exist");
  assert.ok(driveway, "the property driveway must exist");
  const frontage connection = access.points.at(-1)!;
  const drivewayStart = driveway.points[0];
  const frontage = driveway.points.at(-1)!;
  assert.ok(Math.hypot(frontage connection.x - drivewayStart.x, frontage connection.z - drivewayStart.z) < 0.01,
    "the driveway must connect continuously to the access-road frontage connection");
  assert.ok(Math.abs(frontage.x - 4600) < 0.1);
  assert.ok(frontage.z < frontage connection.z && frontage.z > 2300,
    "the driveway must continue south from the frontage connection but stop at the villa frontage");
  assert.equal(driveway.class, "local");
  assert.equal(driveway.widthM, 5.5);
});
