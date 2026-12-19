import test from "node:test";
import assert from "node:assert/strict";
import { ROAD_SURFACE_RENDER_OPTIONS, ROAD_SURFACE_CULL_MODE } from "../src/playcanvas/roadSurfaceConfig.ts";

test("road asphalt, junctions and edge markings disable shadow casting and receiving", () => {
  assert.equal(ROAD_SURFACE_RENDER_OPTIONS.castShadows, false);
  assert.equal(ROAD_SURFACE_RENDER_OPTIONS.receiveShadows, false);
});

test("road ribbons and edge lines disable material face culling", () => {
  assert.equal(ROAD_SURFACE_CULL_MODE, 0);
});
