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
