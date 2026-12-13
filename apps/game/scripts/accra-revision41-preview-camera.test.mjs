import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCRA_REVISION_41_PREVIEW_DEFAULT_DISTANCE,
  ACCRA_REVISION_41_PREVIEW_MIN_DISTANCE,
  ACCRA_REVISION_41_PREVIEW_MAX_DISTANCE,
  clampAccraPreviewDistance,
  zoomAccraPreviewDistance,
  getAccraPreviewPinchDistance
} from '../src/playcanvas/accraRevision41PreviewCamera.ts';

test('preview opens closer to the city for a clearer first view', () => {
  assert.equal(ACCRA_REVISION_41_PREVIEW_DEFAULT_DISTANCE, 2500);
  assert.ok(ACCRA_REVISION_41_PREVIEW_DEFAULT_DISTANCE < 3300);
});

test('preview zoom controls stay within safe camera distances', () => {
  assert.equal(zoomAccraPreviewDistance(2500, 0.82), 2050);
  assert.equal(zoomAccraPreviewDistance(500, 0.5), ACCRA_REVISION_41_PREVIEW_MIN_DISTANCE);
  assert.equal(zoomAccraPreviewDistance(7900, 1.5), ACCRA_REVISION_41_PREVIEW_MAX_DISTANCE);
  assert.equal(clampAccraPreviewDistance(2500), 2500);
});

test('pinch distance is measured between two touch points', () => {
  assert.equal(getAccraPreviewPinchDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
});
