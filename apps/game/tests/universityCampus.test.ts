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
