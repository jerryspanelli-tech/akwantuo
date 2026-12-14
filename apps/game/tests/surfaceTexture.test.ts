import test from "node:test";
import assert from "node:assert/strict";
import { getSurfaceGrainChannel } from "../src/playcanvas/surfaceTexture.ts";

test("surface grain texture stays near-neutral so it does not halve material albedo", () => {
  assert.equal(getSurfaceGrainChannel(14, 0), 241);
  assert.equal(getSurfaceGrainChannel(14, 1), 255);
  assert.ok(getSurfaceGrainChannel(14, 0.5) >= 248);
});
