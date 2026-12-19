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


test("startup failures identify the stage and preserve a useful error message", async () => {
  const { formatStartupFailure } = await import("../src/playcanvas/startupRecovery.ts");
  assert.equal(
    formatStartupFailure("starting-road", new Error("chunk timed out")),
    "Startup stopped during starting-road: chunk timed out"
  );
});

test("startup failures handle non-Error rejection values", async () => {
  const { formatStartupFailure } = await import("../src/playcanvas/startupRecovery.ts");
  assert.equal(
    formatStartupFailure("renderer", "WebGL context unavailable"),
    "Startup stopped during renderer: WebGL context unavailable"
  );
});
