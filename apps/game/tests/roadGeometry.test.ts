import test from "node:test";
import assert from "node:assert/strict";
import { buildRoadRibbonGeometry, sampleRoadCenterline } from "../src/world/roadGeometry.ts";
import { APPROVED_MAP_ROAD_PATHS, getOverpassRampPlan, getOverpassRampRotation } from "../src/world/approvedMapRoads.ts";

test("samples a straight road without changing its endpoints", () => {
  const points = sampleRoadCenterline([{ x: 0, z: 0 }, { x: 100, z: 0 }], 10);
  assert.deepEqual(points[0], { x: 0, z: 0 });
  assert.deepEqual(points.at(-1), { x: 100, z: 0 });
  assert.ok(points.length >= 11);
});

test("turns authored corners into a smooth continuous curve", () => {
  const points = sampleRoadCenterline([
    { x: 0, z: 0 }, { x: 50, z: 0 }, { x: 50, z: 50 }
  ], 4);
  assert.ok(points.length > 20);
  const largestStep = Math.max(...points.slice(1).map((p, i) =>
    Math.hypot(p.x - points[i].x, p.z - points[i].z)));
  assert.ok(largestStep <= 4.01);
  const corner = points.find(p => p.x > 50 && p.z > 0);
  assert.ok(corner, "curve should round the authored right-angle corner");
});

test("builds a constant-width ribbon with connected triangle indices", () => {
  const geometry = buildRoadRibbonGeometry([
    { x: 0, z: 0 }, { x: 30, z: 0 }, { x: 50, z: 20 }
  ], 12, 3);
  assert.equal(geometry.positions.length, geometry.sampledPoints.length * 2 * 3);
  assert.equal(geometry.indices.length, (geometry.sampledPoints.length - 1) * 6);
  assert.ok(geometry.positions.every(Number.isFinite));
  assert.ok(geometry.indices.every(index => index >= 0 && index < geometry.positions.length / 3));
  const [ia, ib, ic] = geometry.indices;
  const ax = geometry.positions[ia * 3], az = geometry.positions[ia * 3 + 2];
  const bx = geometry.positions[ib * 3], bz = geometry.positions[ib * 3 + 2];
  const cx = geometry.positions[ic * 3], cz = geometry.positions[ic * 3 + 2];
  const upNormalY = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  assert.ok(upNormalY > 0, "road triangles must face upward");
  for (let i = 0; i < geometry.sampledPoints.length; i++) {
    const left = geometry.positions.slice(i * 6, i * 6 + 3);
    const right = geometry.positions.slice(i * 6 + 3, i * 6 + 6);
    assert.ok(Math.abs(Math.hypot(left[0] - right[0], left[2] - right[2]) - 12) < 0.02);
  }
});

test("rejects invalid widths and paths too short to form a road", () => {
  assert.throws(() => buildRoadRibbonGeometry([{ x: 0, z: 0 }], 8), /at least two points/);
  assert.throws(() => buildRoadRibbonGeometry([{ x: 0, z: 0 }, { x: 1, z: 0 }], 0), /width/);
});


import { buildRoadJunctionGeometry, findRoadJunctions, isWithinRoadJunctionClearance } from "../src/world/roadGeometry.ts";

test("detects a perpendicular four-way junction and builds one connected plus-shaped patch", () => {
  const junctions = findRoadJunctions([
    { id: "north-south", widthM: 12, points: [{ x: 0, z: -100 }, { x: 0, z: 100 }] },
    { id: "west-east", widthM: 20, points: [{ x: -100, z: 0 }, { x: 100, z: 0 }] }
  ]);
  assert.equal(junctions.length, 1);
  assert.ok(Math.abs(junctions[0].center.x) < 1e-6);
  assert.ok(Math.abs(junctions[0].center.z) < 1e-6);
  assert.equal(junctions[0].arms.length, 4);

  const patch = buildRoadJunctionGeometry(junctions[0], 0.75);
  assert.ok(patch.positions.length >= 3 * 3);
  assert.ok(patch.indices.length > 0);
  assert.ok(patch.positions.every(Number.isFinite));
  assert.ok(patch.indices.every(index => index >= 0 && index < patch.positions.length / 3));
  const xs = patch.positions.filter((_, index) => index % 3 === 0);
  const zs = patch.positions.filter((_, index) => index % 3 === 2);
  assert.ok(Math.max(...xs) > 6 && Math.min(...xs) < -6);
  assert.ok(Math.max(...zs) > 10 && Math.min(...zs) < -10);
});


test("detects crossings on the rendered smoothed centreline, not only raw control segments", () => {
  const junctions = findRoadJunctions([
    { id: "curved-road", widthM: 12, points: [
      { x: 0, z: 0 }, { x: 50, z: 0 }, { x: 50, z: 50 }
    ] },
    { id: "cross-street", widthM: 10, points: [
      { x: 52, z: -5 }, { x: 52, z: 5 }
    ] }
  ]);
  assert.equal(junctions.length, 1,
    "the road ribbons cross after Catmull-Rom smoothing even though raw control segments do not");
  assert.ok(junctions[0].arms.length >= 3);
});


test("junction patch extends only to the half-width of the crossing road", () => {
  const [junction] = findRoadJunctions([
    { id: "north-south", widthM: 12, points: [{ x: 0, z: -100 }, { x: 0, z: 100 }] },
    { id: "west-east", widthM: 20, points: [{ x: -100, z: 0 }, { x: 100, z: 0 }] }
  ]);
  const patch = buildRoadJunctionGeometry(junction, 0.75);
  const xs = patch.positions.filter((_, index) => index % 3 === 0);
  const zs = patch.positions.filter((_, index) => index % 3 === 2);
  assert.ok(Math.max(...xs) <= 7 && Math.min(...xs) >= -7,
    "east/west arms should extend only across half the north/south road width");
  assert.ok(Math.max(...zs) <= 11 && Math.min(...zs) >= -11,
    "north/south arms should extend only across half the east/west road width");
});

test("does not create junctions where roads merely pass close and parallel", () => {
  const junctions = findRoadJunctions([
    { id: "a", widthM: 10, points: [{ x: 0, z: 0 }, { x: 100, z: 0 }] },
    { id: "b", widthM: 10, points: [{ x: 0, z: 12 }, { x: 100, z: 12 }] }
  ]);
  assert.equal(junctions.length, 0);
});


test("provides a clearance zone around the junction for markings and kerbs", () => {
  const [junction] = findRoadJunctions([
    { id: "north-south", widthM: 12, points: [{ x: 0, z: -100 }, { x: 0, z: 100 }] },
    { id: "west-east", widthM: 20, points: [{ x: -100, z: 0 }, { x: 100, z: 0 }] }
  ]);
  assert.equal(isWithinRoadJunctionClearance({ x: 0, z: 0 }, junction), true);
  assert.equal(isWithinRoadJunctionClearance({ x: 10, z: 0 }, junction), true);
  assert.equal(isWithinRoadJunctionClearance({ x: 40, z: 0 }, junction), false);
});


test("finds real intersections in the approved Greater Accra road network", () => {
  const junctions = findRoadJunctions(APPROVED_MAP_ROAD_PATHS.map(path => ({
    id: path.id, widthM: path.widthM, points: path.points
  })));
  assert.ok(junctions.length > 0, "approved Accra roads should contain connected junctions");
  assert.ok(junctions.every(junction => junction.arms.length >= 2));
  assert.ok(junctions.every(junction =>
    Number.isFinite(junction.center.x) && Number.isFinite(junction.center.z)
  ));
});


test("overpass ramp length and upper faces meet the road and deck surfaces", () => {
  const deckCenterY = 5.5;
  const roadSurfaceCenterY = -0.13;
  const rampThicknessM = 0.9;
  const plan = getOverpassRampPlan(deckCenterY, roadSurfaceCenterY - rampThicknessM / 2, 45);
  const pitch = plan.pitchDegrees * Math.PI / 180;
  const verticalRiseAlongSlope = plan.lengthM * Math.sin(pitch);
  assert.ok(Math.abs(plan.lengthM ** 2 - (plan.runM ** 2 + plan.riseM ** 2)) < 1e-6);
  assert.ok(Math.abs(verticalRiseAlongSlope - plan.riseM) < 1e-6);
  const lowerCenterAtEnd = plan.centerY - verticalRiseAlongSlope / 2;
  const upperCenterAtEnd = plan.centerY + verticalRiseAlongSlope / 2;
  assert.ok(Math.abs(lowerCenterAtEnd - plan.lowerSurfaceCenterY) < 1e-6);
  assert.ok(Math.abs(upperCenterAtEnd - deckCenterY) < 1e-6);
  assert.ok(Math.abs(lowerCenterAtEnd + rampThicknessM / 2 - roadSurfaceCenterY) < 1e-6);
  assert.ok(Math.abs(upperCenterAtEnd + rampThicknessM / 2 - (deckCenterY + rampThicknessM / 2)) < 1e-6);
});

test("both overpass approach ramps rise toward the elevated deck", () => {
  const heading = 37;
  const pitch = 7.25;
  const near = getOverpassRampRotation(heading, pitch, -1);
  const far = getOverpassRampRotation(heading, pitch, 1);
  assert.equal(near.yawDegrees, heading);
  assert.equal(far.yawDegrees, heading + 180);
  assert.equal(near.pitchDegrees, -pitch);
  assert.equal(far.pitchDegrees, -pitch);
  // After yaw, each ramp's local +Z points inward toward the deck.
  // A negative X pitch raises local +Z in PlayCanvas on both approaches.
  const risesTowardDeck = (rotation: { yawDegrees: number; pitchDegrees: number }, inwardHeading: number) => {
    const yaw = rotation.yawDegrees * Math.PI / 180;
    const pitchRadians = rotation.pitchDegrees * Math.PI / 180;
    const localPositiveZ = { x: Math.sin(yaw) * Math.cos(pitchRadians), y: -Math.sin(pitchRadians), z: Math.cos(yaw) * Math.cos(pitchRadians) };
    const inward = { x: Math.sin(inwardHeading * Math.PI / 180), z: Math.cos(inwardHeading * Math.PI / 180) };
    return localPositiveZ.x * inward.x + localPositiveZ.z * inward.z > 0 && localPositiveZ.y > 0;
  };
  assert.equal(risesTowardDeck(near, heading), true);
  assert.equal(risesTowardDeck(far, heading + 180), true);
});


test("T-junction patch keeps the through-road width across the closed side", () => {
  const [junction] = findRoadJunctions([
    { id: "through-road", widthM: 12, points: [{ x: -100, z: 0 }, { x: 100, z: 0 }] },
    { id: "north-approach", widthM: 8, points: [{ x: 0, z: 0 }, { x: 0, z: 100 }] }
  ]);
  const patch = buildRoadJunctionGeometry(junction, 0.75);
  const southCentrelineBoundary = patch.positions.reduce((maximum, _, index, positions) => {
    if (index % 3 !== 0) return maximum;
    const x = positions[index], z = positions[index + 2];
    return Math.abs(x) < 0.01 && z < 0 ? Math.max(maximum, Math.abs(z)) : maximum;
  }, 0);
  assert.ok(southCentrelineBoundary >= 5.9,
    "the through road must remain connected across its full half-width even where the T has no south arm");
});


import { buildRoadCenterlineDashes } from "../src/world/roadGeometry.ts";

test("places broken centre-line dashes along cumulative distance on the smoothed curve", () => {
  const curve = buildRoadRibbonGeometry([
    { x: 0, z: 0 }, { x: 70, z: 0 }, { x: 70, z: 70 }
  ], 12, 4).sampledPoints;
  const dashes = buildRoadCenterlineDashes(curve, 12, 26, 8);
  assert.ok(dashes.length >= 3, "a long curved road must retain its centre-line dashes");
  assert.ok(dashes.every(dash => Number.isFinite(dash.x) && Number.isFinite(dash.z) && Number.isFinite(dash.yawDegrees)));
  assert.ok(dashes.some(dash => dash.x > 70 && dash.z > 0),
    "dashes must follow the rounded curve rather than the original straight control-point chords");
  const distances = dashes.slice(1).map((dash, index) =>
    Math.hypot(dash.x - dashes[index].x, dash.z - dashes[index].z));
  assert.ok(distances.every(distance => distance > 20 && distance < 40),
    "dash centres should retain the authored 34m repeat along the route");
});


import { buildRoadEdgeLinePaths } from "../src/world/roadGeometry.ts";
test("creates continuous edge-line paths offset along a curved road", () => {
  const centreline = sampleRoadCenterline([{x:0,z:0},{x:60,z:0},{x:60,z:60}],3);
  const [left,right] = buildRoadEdgeLinePaths(centreline,5.8);
  assert.equal(left.length,centreline.length); assert.equal(right.length,centreline.length);
  for(let i=0;i<centreline.length;i++){
    assert.ok(Math.abs(Math.hypot(left[i].x-centreline[i].x,left[i].z-centreline[i].z)-5.8)<0.08);
    assert.ok(Math.abs(Math.hypot(right[i].x-centreline[i].x,right[i].z-centreline[i].z)-5.8)<0.08);
  }
});


import { ROAD_MARKING_Y, ROAD_SURFACE_CENTER_Y } from "../src/playcanvas/roadSurfaceConfig.ts";
test("keeps road markings just above the asphalt surface", () => {
  assert.ok(ROAD_MARKING_Y > ROAD_SURFACE_CENTER_Y);
  assert.ok(Math.abs(ROAD_MARKING_Y - ROAD_SURFACE_CENTER_Y - 0.012) < 1e-9,
    "paint should sit 12mm above asphalt, not float centimetres above it");
});


test("junction fan never emits collapsed zero-area boundary triangles", () => {
  const patch = buildRoadJunctionGeometry({
    center: { x: 0, z: 0 },
    arms: [
      { direction: { x: 1, z: 0 }, widthM: 12 },
      { direction: { x: 0, z: 1 }, widthM: 10 }
    ]
  });
  for (let index = 0; index < patch.indices.length; index += 3) {
    const [a, b, c] = patch.indices.slice(index, index + 3);
    const ax = patch.positions[a * 3], az = patch.positions[a * 3 + 2];
    const bx = patch.positions[b * 3], bz = patch.positions[b * 3 + 2];
    const cx = patch.positions[c * 3], cz = patch.positions[c * 3 + 2];
    const twiceArea = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
    assert.ok(twiceArea > 1e-5, "junction boundary must not collapse onto its fan centre");
  }
});


import { isRoadPointWithinJunctionApron, isRoadSegmentWithinJunctionClearance } from "../src/world/roadGeometry.ts";

test("road ribbons are cut back where the shared junction apron replaces overlapping asphalt", () => {
  const [junction] = findRoadJunctions([
    { id: "main", widthM: 20, points: [{ x: -100, z: 0 }, { x: 100, z: 0 }] },
    { id: "connector", widthM: 12, points: [{ x: 0, z: -100 }, { x: 0, z: 100 }] }
  ]);
  assert.equal(isRoadSegmentWithinJunctionClearance(
    { x: -4, z: 0 }, { x: 4, z: 0 }, junction, 0.75
  ), true, "segments under the junction apron must be omitted from individual road ribbons");
  assert.equal(isRoadSegmentWithinJunctionClearance(
    { x: 20, z: 0 }, { x: 24, z: 0 }, junction, 0.75
  ), false, "road surfaces outside the junction must remain intact");
  assert.equal(isRoadSegmentWithinJunctionClearance(
    { x: 6, z: 0 }, { x: 8, z: 0 }, junction, 0.75
  ), false, "a quad crossing the apron boundary must remain whole to avoid a gap");
});

test("centre-line dashes are suppressed inside the shared junction apron", () => {
  const [junction] = findRoadJunctions([
    { id: "main-dashes", widthM: 20, points: [{ x: -100, z: 0 }, { x: 100, z: 0 }] },
    { id: "cross-dashes", widthM: 12, points: [{ x: 0, z: -100 }, { x: 0, z: 100 }] }
  ]);
  assert.equal(isRoadPointWithinJunctionApron({ x: 0, z: 0 }, junction, 0.75), true);
  assert.equal(isRoadPointWithinJunctionApron({ x: 20, z: 0 }, junction, 0.75), false);
});
