import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCRA_REVISION_41_MAP_BOUNDS, getAccraRevision41CenteringOffset } from '../src/playcanvas/accraRevision41Config.ts';

test('Revision 41 map is centered from its measured glTF bounds', () => {
  assert.deepEqual(getAccraRevision41CenteringOffset(), { x: -437.47, y: 0, z: 464.5 });
});

test('Revision 41 map bounds retain the measured 2.8km by 2.2km footprint', () => {
  assert.equal(ACCRA_REVISION_41_MAP_BOUNDS.width, 2825.06);
  assert.equal(ACCRA_REVISION_41_MAP_BOUNDS.depth, 2171);
});

test('hosted optimized Revision 41 GLB is reachable and mobile-sized', async () => {
  const { ACCRA_REVISION_41_ASSET_URL } = await import('../src/playcanvas/accraRevision41Config.ts');
  const response = await fetch(ACCRA_REVISION_41_ASSET_URL);
  assert.equal(response.status, 200);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString('ascii'), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.ok(bytes.length < 3 * 1024 * 1024, `optimized GLB is ${bytes.length} bytes`);
  const jsonLength = bytes.readUInt32LE(12);
  const document = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'));
  assert.ok(document.meshes.length <= 150, `mesh count ${document.meshes.length}`);
  assert.equal(document.images?.length ?? 0, 0);
  assert.ok(document.materials.length <= 100, `material count ${document.materials.length}`);
});

import {
  ACCRA_REVISION_41_MAP_EXTENT,
  ACCRA_REVISION_41_REGION_ANCHORS,
  ACCRA_REVISION_41_ROAD_PATHS,
  ACCRA_REVISION_41_SIGNALIZED_CROSSINGS,
  isAccraRevision41PointInBounds
} from '../src/world/accraRevision41Layout.ts';

test('Revision 41 road network contains unique, in-bounds sampled centreline paths', () => {
  assert.equal(ACCRA_REVISION_41_ROAD_PATHS.length, 60);
  const ids = new Set(ACCRA_REVISION_41_ROAD_PATHS.map(path => path.roadSegmentId));
  assert.equal(ids.size, ACCRA_REVISION_41_ROAD_PATHS.length);
  for (const path of ACCRA_REVISION_41_ROAD_PATHS) {
    assert.ok(path.points.length >= 2, path.roadSegmentId + ' has too few points');
    assert.ok(path.widthM > 0, path.roadSegmentId + ' has invalid width');
    for (const point of path.points) assert.ok(isAccraRevision41PointInBounds(point), path.roadSegmentId + ' point outside map bounds: ' + JSON.stringify(point));
  }
  assert.equal(ACCRA_REVISION_41_MAP_EXTENT.width, 2825.06);
  assert.equal(ACCRA_REVISION_41_MAP_EXTENT.depth, 2171);
});

test('Revision 41 district anchors and all four signalized crossings are inside the map', () => {
  assert.equal(ACCRA_REVISION_41_REGION_ANCHORS.length, 10);
  assert.equal(ACCRA_REVISION_41_SIGNALIZED_CROSSINGS.length, 4);
  for (const point of [...ACCRA_REVISION_41_REGION_ANCHORS, ...ACCRA_REVISION_41_SIGNALIZED_CROSSINGS]) {
    assert.ok(isAccraRevision41PointInBounds(point), 'anchor/crossing outside map: ' + JSON.stringify(point));
  }
  for (const crossing of ACCRA_REVISION_41_SIGNALIZED_CROSSINGS) {
    const nearest = Math.min(...ACCRA_REVISION_41_ROAD_PATHS.flatMap(path => path.points.map(point => Math.hypot(point.x - crossing.x, point.z - crossing.z))));
    assert.ok(nearest <= 8, crossing.id + ' is not near a road centreline: ' + nearest);
  }
});

import { ACCRA_REVISION_41_WORLD_BLOCKERS } from '../src/world/accraRevision41Blockers.ts';
import { ACCRA_REVISION_41_SIGNAL_POLES } from '../src/world/accraRevision41Signals.ts';
import { ACCRA_REVISION_41_PLAYER_SPAWN, ACCRA_REVISION_41_TAXI_SPAWN } from '../src/playcanvas/accraRevision41Config.ts';

test('Revision 41 collision footprints are unique, valid and contained in the map', () => {
  assert.equal(ACCRA_REVISION_41_WORLD_BLOCKERS.length, 97);
  const ids = new Set(ACCRA_REVISION_41_WORLD_BLOCKERS.map(item => item.id));
  assert.equal(ids.size, ACCRA_REVISION_41_WORLD_BLOCKERS.length);
  for (const item of ACCRA_REVISION_41_WORLD_BLOCKERS) {
    assert.ok(item.hx > 0 && item.hz > 0, item.id + ' has invalid footprint');
    assert.ok(item.x - item.hx >= ACCRA_REVISION_41_MAP_EXTENT.minX, item.id + ' extends beyond west map edge');
    assert.ok(item.x + item.hx <= ACCRA_REVISION_41_MAP_EXTENT.maxX, item.id + ' extends beyond east map edge');
    assert.ok(item.z - item.hz >= ACCRA_REVISION_41_MAP_EXTENT.minZ, item.id + ' extends beyond south map edge');
    assert.ok(item.z + item.hz <= ACCRA_REVISION_41_MAP_EXTENT.maxZ, item.id + ' extends beyond north map edge');
  }
});

test('Revision 41 player and taxi spawn positions are clear of building footprints', () => {
  for (const spawn of [ACCRA_REVISION_41_PLAYER_SPAWN, ACCRA_REVISION_41_TAXI_SPAWN]) {
    assert.ok(isAccraRevision41PointInBounds(spawn));
    const blocked = ACCRA_REVISION_41_WORLD_BLOCKERS.some(item => Math.abs(spawn.x - item.x) < item.hx && Math.abs(spawn.z - item.z) < item.hz);
    assert.equal(blocked, false, 'spawn overlaps a building footprint: ' + JSON.stringify(spawn));
  }
});

test('Revision 41 has eight signal poles paired to the four extracted crossings', () => {
  assert.equal(ACCRA_REVISION_41_SIGNAL_POLES.length, 8);
  for (const pole of ACCRA_REVISION_41_SIGNAL_POLES) {
    assert.ok(isAccraRevision41PointInBounds(pole));
    const crossing = ACCRA_REVISION_41_SIGNALIZED_CROSSINGS.find(item => item.id === pole.crossingId);
    assert.ok(crossing, 'missing crossing for signal pole ' + pole.id);
    assert.ok(Math.hypot(pole.x - crossing.x, pole.z - crossing.z) < 20, 'signal pole too far from crossing ' + pole.id);
  }
});
