import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCRA_GEO_REFERENCE_ORIGIN,
  ACCRA_OSM_CONTROL_POINTS,
  ACCRA_OSM_CONTROL_POINTS_LOCAL,
  isAccraOsmReferenceValid,
  toAccraReferenceMetres
} from "../src/world/accraGeographicReference.ts";

test("Accra geographic origin projects to local zero", () => {
  assert.deepEqual(
    toAccraReferenceMetres(
      ACCRA_GEO_REFERENCE_ORIGIN.latitude,
      ACCRA_GEO_REFERENCE_ORIGIN.longitude
    ),
    { eastM: 0, northM: 0 }
  );
});

test("local projection keeps east and north directions correctly oriented", () => {
  const east = toAccraReferenceMetres(ACCRA_GEO_REFERENCE_ORIGIN.latitude, -0.19);
  const north = toAccraReferenceMetres(5.57, ACCRA_GEO_REFERENCE_ORIGIN.longitude);
  assert.ok(east.eastM > 0);
  assert.equal(east.northM, 0);
  assert.ok(north.northM > 0);
  assert.equal(north.eastM, 0);
});

test("Osu control lies east and slightly north of the Accra reference origin", () => {
  const osu = ACCRA_OSM_CONTROL_POINTS_LOCAL.find((point) => point.id === "osu");
  assert.ok(osu);
  assert.ok(osu.eastM > 1_800 && osu.eastM < 2_400);
  assert.ok(osu.northM > 250 && osu.northM < 550);
});

test("all geographic controls have unique IDs and valid Greater Accra coordinates", () => {
  assert.equal(new Set(ACCRA_OSM_CONTROL_POINTS.map((point) => point.id)).size,
    ACCRA_OSM_CONTROL_POINTS.length);
  assert.ok(isAccraOsmReferenceValid());
  assert.ok(ACCRA_OSM_CONTROL_POINTS.every((point) =>
    point.osmId > 0 &&
    point.osmUrl.includes(String(point.osmId))
  ));
});

test("regional controls remain within a plausible Accra reference envelope", () => {
  assert.ok(ACCRA_OSM_CONTROL_POINTS_LOCAL.every((point) =>
    Math.abs(point.eastM) < 15_000 && Math.abs(point.northM) < 15_000
  ));
});
