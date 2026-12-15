import test from "node:test";
import assert from "node:assert/strict";
import { isWorldBlockerActive } from "../src/world/worldBlocker.ts";

test("keeps non-streamed world blockers active regardless of chunk state", () => {
  const blocker = { x: 10, z: 20, hx: 4, hz: 5, yaw: 0 };
  assert.equal(isWorldBlockerActive(blocker, () => false), true);
});

test("activates streamed blockers only after their visual chunk is loaded", () => {
  const blocker = { x: 10, z: 20, hx: 4, hz: 5, yaw: 0, streamed: true };
  assert.equal(isWorldBlockerActive(blocker, () => false), false);
  assert.equal(isWorldBlockerActive(blocker, () => true), true);
});
