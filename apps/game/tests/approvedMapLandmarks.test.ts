import test from "node:test";
import assert from "node:assert/strict";
import { approvedMapPointToWorld } from "../src/world/approvedMapRoads.ts";
import { GREATER_ACCRA_LANDMARK_FOOTPRINTS } from "../src/world/greaterAccraLandmarkData.ts";

const approvedPinControls = [
  { id: "villaggio-vista", mapPoint: { x: 321, y: 242 } },
  { id: "the-signature", mapPoint: { x: 438, y: 202 } },
  { id: "accra-mall", mapPoint: { x: 420, y: 187 } },
  { id: "kotoka-airport", mapPoint: { x: 300, y: 261 } },
  { id: "university-of-ghana", mapPoint: { x: 348, y: 115 } },
  { id: "kwame-nkrumah-memorial", mapPoint: { x: 246, y: 374 } },
  { id: "national-theatre", mapPoint: { x: 283, y: 380 } },
  { id: "black-star-square", mapPoint: { x: 313, y: 397 } },
  { id: "jamestown-lighthouse", mapPoint: { x: 185, y: 442 } },
  { id: "osu-castle", mapPoint: { x: 400, y: 420 } },
  { id: "accra-arts-centre", mapPoint: { x: 263, y: 397 } }
] as const;

test("existing 3D landmark footprints align to their approved SVG landmark pins", () => {
  for (const control of approvedPinControls) {
    const footprint = GREATER_ACCRA_LANDMARK_FOOTPRINTS.find((item) => item.id === control.id);
    assert.ok(footprint, `missing 3D footprint for approved pin ${control.id}`);
    const expected = approvedMapPointToWorld(control.mapPoint);
    assert.deepEqual(
      { x: footprint.x, z: footprint.z },
      expected,
      `${control.id} footprint must match its approved SVG pin`
    );
  }
});

test("approved landmark footprints retain positive, finite collision bounds", () => {
  const ids = GREATER_ACCRA_LANDMARK_FOOTPRINTS.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const footprint of GREATER_ACCRA_LANDMARK_FOOTPRINTS) {
    assert.ok(Number.isFinite(footprint.x) && Number.isFinite(footprint.z));
    assert.ok(footprint.minX < footprint.maxX, `${footprint.id} needs positive X bounds`);
    assert.ok(footprint.minZ < footprint.maxZ, `${footprint.id} needs positive Z bounds`);
    assert.ok(footprint.x >= footprint.minX && footprint.x <= footprint.maxX);
    assert.ok(footprint.z >= footprint.minZ && footprint.z <= footprint.maxZ);
  }
});
