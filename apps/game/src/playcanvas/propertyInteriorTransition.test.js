import test from "node:test";
import assert from "node:assert/strict";
import { createPropertyInteriorTransition } from "./propertyInteriorTransitionRuntime.js";

function setup() {
  const player = {
    position: { x: 10, y: 0, z: 20 },
    getPosition() { return { ...this.position }; },
    setPosition(x, y, z) { this.position = { x, y, z }; }
  };
  const interiorRoot = {
    enabled: false,
    setEnabled(value) { this.enabled = value; }
  };
  return { player, interiorRoot, transition: createPropertyInteriorTransition() };
}

const input = (state, overrides = {}) => ({
  authorization: { status: "authorized" },
  propertyId: "royal-crest-estate",
  entranceId: "main-gate",
  player: state.player,
  interiorRoot: state.interiorRoot,
  interiorSpawn: { x: 500, y: 0, z: 700 },
  exteriorReturnPosition: { x: 45, y: 0, z: 60 },
  ...overrides
});

test("enters only after authorization and uses supplied authored transforms", () => {
  const state = setup();
  const result = state.transition.enter(input(state));
  assert.equal(result.status, "entered");
  assert.deepEqual(state.player.position, { x: 500, y: 0, z: 700 });
  assert.equal(state.interiorRoot.enabled, true);
  assert.deepEqual(state.transition.activeProperty, {
    propertyId: "royal-crest-estate", entranceId: "main-gate"
  });
});

test("does not enter without an authorized result", () => {
  const state = setup();
  const result = state.transition.enter(input(state, { authorization: { status: "denied" } }));
  assert.equal(result.status, "unauthorized");
  assert.deepEqual(state.player.position, { x: 10, y: 0, z: 20 });
  assert.equal(state.interiorRoot.enabled, false);
});

test("rejects missing or non-finite authored positions without guessing", () => {
  const state = setup();
  assert.equal(state.transition.enter(input(state, { interiorSpawn: null })).status, "invalid_transition_data");
  assert.equal(state.transition.enter(input(state, { exteriorReturnPosition: { x: 1, y: 0, z: NaN } })).status, "invalid_transition_data");
  assert.deepEqual(state.player.position, { x: 10, y: 0, z: 20 });
});

test("prevents a second entry while already inside", () => {
  const state = setup();
  assert.equal(state.transition.enter(input(state)).status, "entered");
  assert.equal(state.transition.enter(input(state)).status, "already_inside");
});

test("exits to the authored exterior return point and restores root visibility", () => {
  const state = setup();
  assert.equal(state.transition.enter(input(state)).status, "entered");
  const result = state.transition.exit();
  assert.equal(result.status, "exited");
  assert.deepEqual(state.player.position, { x: 45, y: 0, z: 60 });
  assert.equal(state.interiorRoot.enabled, false);
  assert.equal(state.transition.activeProperty, null);
});

test("does not exit when no interior is active", () => {
  const state = setup();
  assert.equal(state.transition.exit().status, "not_inside");
});
