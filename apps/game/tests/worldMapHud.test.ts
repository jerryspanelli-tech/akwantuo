import assert from "node:assert/strict";
import test from "node:test";
import { formatRemainingDistance } from "../src/playcanvas/navigationDistance.ts";

test("navigation countdown displays metres for the final kilometre", () => {
  assert.equal(formatRemainingDistance(84.2), "85 M REMAINING");
  assert.equal(formatRemainingDistance(999), "999 M REMAINING");
});

test("navigation countdown displays kilometres while destination is farther away", () => {
  assert.equal(formatRemainingDistance(7200), "7.2 KM REMAINING");
});

test("navigation countdown rejects invalid distances", () => {
  assert.equal(formatRemainingDistance(Number.NaN), "—");
  assert.equal(formatRemainingDistance(-1), "—");
});
