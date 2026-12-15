import test from "node:test";
import assert from "node:assert/strict";
import { GREATER_ACCRA_REGIONS } from "../src/world/regions.ts";
import { APPROVED_MAP_REGION_ANCHORS } from "../src/world/approvedMapRegionAnchors.ts";

test("approved Accra hierarchy contains five game districts and 17 neighbourhoods", () => {
  const districts = GREATER_ACCRA_REGIONS.filter((region) => region.kind === "district");
  const neighbourhoods = GREATER_ACCRA_REGIONS.filter((region) => region.kind === "neighbourhood");
  assert.equal(districts.length, 5);
  assert.equal(neighbourhoods.length, 17);
  assert.equal(GREATER_ACCRA_REGIONS.length, 23);
});

test("every approved neighbourhood belongs to exactly one approved game district", () => {
  const districts = new Set(
    GREATER_ACCRA_REGIONS.filter((region) => region.kind === "district").map((region) => region.id)
  );
  const neighbourhoods = GREATER_ACCRA_REGIONS.filter((region) => region.kind === "neighbourhood");
  assert.ok(neighbourhoods.every((region) => region.parentId !== null && districts.has(region.parentId)));
  assert.equal(new Set(neighbourhoods.map((region) => region.id)).size, 17);
});

test("all five approved game districts belong directly to Greater Accra", () => {
  const districts = GREATER_ACCRA_REGIONS.filter((region) => region.kind === "district");
  assert.ok(districts.every((region) => region.parentId === "greater-accra"));
  assert.ok(GREATER_ACCRA_REGIONS.some((region) =>
    region.id === "greater-accra" && region.kind === "metropolitan_area" && region.parentId === null
  ));
});


test("all 23 approved district and neighbourhood anchors have unique region references", () => {
  const regionIds = new Set(GREATER_ACCRA_REGIONS.map((region) => region.id));
  const anchorIds = APPROVED_MAP_REGION_ANCHORS.map((anchor) => anchor.regionId);
  assert.equal(APPROVED_MAP_REGION_ANCHORS.length, GREATER_ACCRA_REGIONS.length);
  assert.equal(new Set(anchorIds).size, anchorIds.length);
  assert.deepEqual([...anchorIds].sort(), [...regionIds].sort());
});

test("approved region anchors remain inside the current playable world bounds", () => {
  assert.ok(APPROVED_MAP_REGION_ANCHORS.every((anchor) =>
    Number.isFinite(anchor.x) &&
    Number.isFinite(anchor.z) &&
    anchor.x >= -8000 && anchor.x <= 13000 &&
    anchor.z >= -5000 && anchor.z <= 8500
  ));
});
