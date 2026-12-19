import test from "node:test";
import assert from "node:assert/strict";
import { ROAD_SURFACE_RENDER_OPTIONS } from "../src/playcanvas/roadSurfaceConfig.ts";

test("road asphalt, junctions and edge markings disable shadow casting and receiving", () => {
  assert.equal(ROAD_SURFACE_RENDER_OPTIONS.castShadows, false);
  assert.equal(ROAD_SURFACE_RENDER_OPTIONS.receiveShadows, false);
});
