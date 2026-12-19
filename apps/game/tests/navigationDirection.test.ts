import assert from "node:assert/strict";
import test from "node:test";
import { getMapPlayerMarkerRotation, getNavigationArrowRotation } from "../src/playcanvas/navigationDirection.ts";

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
