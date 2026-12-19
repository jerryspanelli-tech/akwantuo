import assert from "node:assert/strict";
import test from "node:test";
import { getMobilePerformanceProfile } from "../src/playcanvas/mobilePerformance.ts";

test("mobile profile lowers framebuffer and texture cost", () => {
  const profile = getMobilePerformanceProfile(true);
  assert.equal(profile.maxPixelRatio, 0.65);
  assert.equal(profile.worldTextureSize, 128);
  assert.equal(profile.castDistrictShadows, false);
});

test("mobile profile keeps a small rigged pedestrian population and serial road loading", () => {
  const profile = getMobilePerformanceProfile(true);
  assert.equal(profile.maxRiggedPedestrians, 3);
  assert.equal(profile.maxDetailedTrafficModels, 2);
  assert.equal(profile.roadLoadRadius, 550);
  assert.equal(profile.roadUnloadRadius, 850);
  assert.equal(profile.maxConcurrentRoadLoads, 1);
});

test("desktop profile retains full world visual quality and population", () => {
  const profile = getMobilePerformanceProfile(false);
  assert.equal(profile.maxPixelRatio, 1.6);
  assert.equal(profile.worldTextureSize, 256);
  assert.equal(profile.castDistrictShadows, true);
  assert.equal(profile.maxRiggedPedestrians, 6);
  assert.equal(profile.maxDetailedTrafficModels, 4);
  assert.equal(profile.roadLoadRadius, 850);
  assert.equal(profile.roadUnloadRadius, 1250);
});
