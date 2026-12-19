import assert from "node:assert/strict";
import test from "node:test";
import { getMapPlayerMarkerRotation, getNavigationArrowRotation, getNavigationGuidanceTarget } from "../src/playcanvas/navigationDirection.ts";

test("map marker points north when player faces world north", () => {
  assert.equal(getMapPlayerMarkerRotation(0), 0);
});

test("map marker rotates clockwise with the player's eastward heading", () => {
  assert.equal(getMapPlayerMarkerRotation(Math.PI / 2), Math.PI / 2);
});

test("right-facing navigation glyph turns upward for a northbound route", () => {
  assert.equal(getNavigationArrowRotation(0, 0), -Math.PI / 2);
});

test("navigation glyph stays aligned when player and route share a heading", () => {
  assert.equal(getNavigationArrowRotation(Math.PI / 2, Math.PI / 2), -Math.PI / 2);
});

test("navigation glyph points behind when route is directly behind the player", () => {
  assert.equal(getNavigationArrowRotation(Math.PI, 0), Math.PI / 2);
});

test("navigation follows the next road waypoint instead of pointing back to the nearest road snap", () => {
  const position = { x: 0, z: 0 };
  const roadPoints = [{ x: 0, z: -4 }, { x: 0, z: 80 }, { x: 60, z: 80 }];
  const target = getNavigationGuidanceTarget(position, roadPoints, 4, { x: 60, z: 80 });
  assert.deepEqual(target, { x: 0, z: 80 });
});

test("navigation guides toward a distant road snap when the player is off-road", () => {
  const position = { x: 0, z: 0 };
  const roadPoints = [{ x: 35, z: 0 }, { x: 80, z: 0 }];
  const target = getNavigationGuidanceTarget(position, roadPoints, 35, { x: 80, z: 0 });
  assert.deepEqual(target, { x: 35, z: 0 });
});

test("map marker cardinal headings match north, east, south and west", () => {
  assert.equal(getMapPlayerMarkerRotation(0), 0);
  assert.equal(getMapPlayerMarkerRotation(Math.PI / 2), Math.PI / 2);
  assert.equal(getMapPlayerMarkerRotation(Math.PI), Math.PI);
  assert.equal(getMapPlayerMarkerRotation(-Math.PI / 2), -Math.PI / 2);
});

test("navigation arrow points correctly to all cardinal destinations while facing north", () => {
  assert.equal(getNavigationArrowRotation(0, 0), -Math.PI / 2); // north: up
  assert.equal(getNavigationArrowRotation(Math.PI / 2, 0), 0); // east: right
  assert.equal(getNavigationArrowRotation(Math.PI, 0), Math.PI / 2); // south: down
  assert.equal(getNavigationArrowRotation(-Math.PI / 2, 0), -Math.PI); // west: left
});

test("navigation arrow remains forward for all four matching player headings", () => {
  for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    assert.equal(getNavigationArrowRotation(heading, heading), -Math.PI / 2);
  }
});
