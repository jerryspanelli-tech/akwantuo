import test from "node:test";
import assert from "node:assert/strict";
import {
  UNIVERSITY_OF_GHANA_CAMPUS,
  shouldLoadUniversityCampus
} from "../src/playcanvas/universityCampus.ts";

test("University of Ghana uses the approved northern campus anchor and recovered GLB", () => {
  assert.equal(UNIVERSITY_OF_GHANA_CAMPUS.assetUrl,
    "https://3dcms.info/assets/73f7de97-0c40-401e-93f8-aa9dfe10351e.glb");
  assert.deepEqual(
    { x: UNIVERSITY_OF_GHANA_CAMPUS.x, z: UNIVERSITY_OF_GHANA_CAMPUS.z },
    { x: 586, z: 7830 }
  );
});

test("large campus GLB is only requested when the player approaches the campus", () => {
  assert.equal(shouldLoadUniversityCampus(1800), true);
  assert.equal(shouldLoadUniversityCampus(1799), true);
  assert.equal(shouldLoadUniversityCampus(1801), false);
  assert.equal(shouldLoadUniversityCampus(Number.POSITIVE_INFINITY), false);
});

test("campus GLB retry waits for its cooldown and only retries near campus", async () => {
  const { canRetryUniversityCampus } = await import("../src/playcanvas/universityCampus.ts");
  assert.equal(canRetryUniversityCampus(1200, 14999, 15000), false);
  assert.equal(canRetryUniversityCampus(1200, 15000, 15000), true);
  assert.equal(canRetryUniversityCampus(1801, 20000, 15000), false);
  assert.equal(canRetryUniversityCampus(1200, Number.NaN, 15000), false);
});
