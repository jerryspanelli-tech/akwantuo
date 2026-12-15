import test from "node:test";
import assert from "node:assert/strict";
import { buildRoadMeshData, buildRoadMarkingSegments } from "../src/playcanvas/roadMeshGeometry.ts";

test("road mesh emits one four-vertex quad per centreline segment", () => {
  const mesh = buildRoadMeshData([{ width: 8, segments: [[0, 0, 0, 10]] }], -0.13);
  assert.equal(mesh.positions.length, 12);
  assert.equal(mesh.normals.length, 12);
  assert.equal(mesh.indices.length, 6);
  assert.deepEqual(Array.from(mesh.normals), [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
});

test("road mesh uses the source road width and follows curved segment direction", () => {
  const mesh = buildRoadMeshData([{ width: 12, segments: [[0, 0, 10, 0]] }]);
  const xs = [mesh.positions[0], mesh.positions[3], mesh.positions[6], mesh.positions[9]];
  assert.ok(Math.max(...xs) - Math.min(...xs) > 10);
  const zs = [mesh.positions[2], mesh.positions[5], mesh.positions[8], mesh.positions[11]];
  assert.ok(Math.abs(Math.max(...zs) - Math.min(...zs) - 12) < 0.001);
});

test("road mesh ignores zero-length segments and returns empty typed arrays", () => {
  const mesh = buildRoadMeshData([{ width: 8, segments: [[2, 2, 2, 2]] }]);
  assert.equal(mesh.positions.length, 0);
  assert.equal(mesh.indices.length, 0);
});

test("road mesh keeps all vertices local to the supplied chunk origin", () => {
  const mesh = buildRoadMeshData([{ width: 8, segments: [[1202, 1804, 1212, 1804]] }], -0.13, { x: 1200, z: 1800 });
  assert.ok(mesh.positions.every((value, index) => index % 3 !== 0 || Math.abs(value) < 20));
  assert.ok(mesh.positions.every((value, index) => index % 3 !== 2 || Math.abs(value) < 20));
});

test("major two-way roads receive dashed yellow centre markings and both white edges", () => {
  const markings = buildRoadMarkingSegments([{
    id: "w-primary", highway: "primary", width: 18,
    segments: [[0, 0, 30, 0]]
  }]);
  assert.equal(markings.yellowCentre.length, 1);
  assert.equal(markings.whiteCentre.length, 0);
  assert.equal(markings.whiteEdges.length, 1);
  assert.equal(markings.yellowCentre[0].segments.length, 3);
  assert.equal(markings.whiteEdges[0].segments.length, 6);
});

test("one-way roads receive white centre dashes rather than two-way yellow markings", () => {
  const markings = buildRoadMarkingSegments([{
    id: "w-oneway", highway: "secondary", width: 14, oneway: "yes",
    segments: [[0, 0, 30, 0]]
  }]);
  assert.equal(markings.yellowCentre.length, 0);
  assert.equal(markings.whiteCentre.length, 1);
  assert.equal(markings.whiteCentre[0].segments.length, 3);
});

test("local residential streets do not receive unnecessary painted centre lines", () => {
  const markings = buildRoadMarkingSegments([{
    id: "w-local", highway: "residential", width: 8,
    segments: [[0, 0, 30, 0]]
  }]);
  assert.equal(markings.yellowCentre.length, 0);
  assert.equal(markings.whiteCentre.length, 0);
  assert.equal(markings.whiteEdges.length, 0);
});
