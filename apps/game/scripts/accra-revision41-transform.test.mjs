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
