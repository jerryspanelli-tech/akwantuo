import test from "node:test";
import assert from "node:assert/strict";
import { waitForNextFrame } from "../src/playcanvas/startupRecovery.ts";

test("waitForNextFrame yields control until the next animation frame", async () => {
  let scheduled = false;
  let framePainted = false;
  const waiting = waitForNextFrame((callback) => {
    scheduled = true;
    queueMicrotask(() => {
      framePainted = true;
      callback(0);
    });
    return 1;
  });

  assert.equal(scheduled, true);
  assert.equal(framePainted, false);
  await waiting;
  assert.equal(framePainted, true);
});
