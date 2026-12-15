import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCRA_GEOGRAPHIC_CONTROL_POINTS,
  ACCRA_GEOGRAPHIC_PROJECTION,
  geographicAccraPointToWorld,
  isAccraGeographicControlSetValid,
  getAccraGeographicControlPoint
} from "../src/world/geographicAccraReference.ts";
import { GREATER_ACCRA_LANDMARK_FOOTPRINTS } from "../src/world/greaterAccraLandmarkData.ts";

test("geographic reference keeps Kotoka Airport at the chosen legacy anchor", () => {
  assert.deepEqual(geographicAccraPointToWorld({ latitude: 5.60392, longitude: -0.16829 }), {
    x: 1700,
    z: 950
  });
});

test("geographic reference places Accra Mall west and north of Kotoka Airport", () => {
  const airport = geographicAccraPointToWorld({ latitude: 5.60392, longitude: -0.16829 });
  const mall = geographicAccraPointToWorld({ latitude: 5.62228, longitude: -0.17345 });
  assert.ok(mall.x < airport.x);
  assert.ok(mall.z > airport.z);
});

test("geographic reference places Labadi east and north of Osu Castle", () => {
  const osuCastle = geographicAccraPointToWorld({ latitude: 5.54743, longitude: -0.18473 });
  const labadi = geographicAccraPointToWorld({ latitude: 5.56391, longitude: -0.13797 });
  assert.ok(labadi.x > osuCastle.x);
  assert.ok(labadi.z > osuCastle.z);
});

test("geographic reference preserves the real west-to-east order from Mallam to Tema", () => {
  const mallam = geographicAccraPointToWorld({ latitude: 5.56983, longitude: -0.28595 });
  const tema = geographicAccraPointToWorld({ latitude: 5.63333, longitude: 0.01667 });
  assert.ok(tema.x - mallam.x > 17000);
});

test("the control set has unique IDs, valid WGS84 coordinates and documented OSM references", () => {
  assert.equal(isAccraGeographicControlSetValid(), true);
  assert.equal(new Set(ACCRA_GEOGRAPHIC_CONTROL_POINTS.map((point) => point.id)).size,
    ACCRA_GEOGRAPHIC_CONTROL_POINTS.length);
  assert.equal(ACCRA_GEOGRAPHIC_PROJECTION.scale, 0.55);
  assert.ok(ACCRA_GEOGRAPHIC_CONTROL_POINTS.every((point) =>
    point.latitude >= -90 && point.latitude <= 90 &&
    point.longitude >= -180 && point.longitude <= 180 &&
    point.sourceUrl.startsWith("https://")
  ));
});

test("the Azure Coast anchors keep Labadi west of Nungua and Nungua west of Tema", () => {
  const labadi = geographicAccraPointToWorld({ latitude: 5.56391, longitude: -0.13797 });
  const nungua = geographicAccraPointToWorld({ latitude: 5.6011, longitude: -0.0704 });
  const tema = geographicAccraPointToWorld({ latitude: 5.6596, longitude: -0.0097 });
  assert.ok(labadi.x < nungua.x);
  assert.ok(nungua.x < tema.x);
});

test("major landmark footprints use their geographically calibrated control points", () => {
  const ids = [
    "villaggio-vista", "the-signature", "accra-mall", "kotoka-airport",
    "accra-sports-stadium", "university-of-ghana", "kwame-nkrumah-memorial",
    "national-theatre", "black-star-square", "jamestown-lighthouse",
    "osu-castle", "accra-arts-centre"
  ];
  for (const id of ids) {
    const control = getAccraGeographicControlPoint(id);
    const footprint = GREATER_ACCRA_LANDMARK_FOOTPRINTS.find((item) => item.id === id);
    assert.ok(control, `missing geographic control point for ${id}`);
    assert.ok(footprint, `missing landmark footprint for ${id}`);
    const expected = geographicAccraPointToWorld(control);
    assert.ok(Math.abs(footprint.x - expected.x) < 0.01, `${id} must use projected longitude`);
    assert.ok(Math.abs(footprint.z - expected.z) < 0.01, `${id} must use projected latitude`);
  }
});

