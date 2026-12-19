import test from "node:test";
import assert from "node:assert/strict";
import {
  ROAD_SURFACE_RENDER_OPTIONS, ROAD_SURFACE_CULL_MODE,
  ROAD_SURFACE_CENTER_Y, ROAD_JUNCTION_SURFACE_Y
} from "../src/playcanvas/roadSurfaceConfig.ts";

test("road asphalt, junctions and edge markings disable shadow casting and receiving", () => {
  assert.equal(ROAD_SURFACE_RENDER_OPTIONS.castShadows, false);
  assert.equal(ROAD_SURFACE_RENDER_OPTIONS.receiveShadows, false);
});

test("road ribbons and edge lines disable material face culling", () => {
  assert.equal(ROAD_SURFACE_CULL_MODE, 0);
});

test("junction apron is visibly above asphalt to prevent coplanar depth fighting", () => {
  assert.ok(ROAD_JUNCTION_SURFACE_Y - ROAD_SURFACE_CENTER_Y >= 0.03);
  assert.ok(ROAD_JUNCTION_SURFACE_Y < 0, "junction asphalt remains close to ground level");
});
