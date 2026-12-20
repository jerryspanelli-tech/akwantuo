export type ApprovedMapPoint = Readonly<{ x: number; y: number }>;
export type WorldRoadPoint = Readonly<{ x: number; z: number }>;

export const OSU_PLAYER_SPAWN: WorldRoadPoint = { x: 1450, z: -1329 };
export const OSU_TAXI_SPAWN: WorldRoadPoint = { x: 1450, z: -1350 };

export type ApprovedMapRoadPath = Readonly<{
  id: string;
  name: string;
  class: "primary" | "collector" | "local";
  rightOfWayM: number;
  widthM: number;
  mapPoints: readonly ApprovedMapPoint[];
  points: readonly WorldRoadPoint[];
}>;


export function getRoadMarkingPlan(roadClass: "primary" | "collector" | "local") {
  return roadClass === "local"
    ? { centerLine: false, edgeLines: false }
    : { centerLine: true, edgeLines: true };
}

export function getOverpassRampPlan(deckHeightM: number, lowerSurfaceCenterY = -0.22, horizontalRunM = 45) {
  const riseM = Math.max(0, deckHeightM - lowerSurfaceCenterY);
  return {
    runM: horizontalRunM,
    lengthM: Math.hypot(horizontalRunM, riseM),
    riseM,
    lowerSurfaceCenterY,
    centerY: (deckHeightM + lowerSurfaceCenterY) / 2,
    pitchDegrees: Math.atan2(riseM, horizontalRunM) * 180 / Math.PI
  };
}


/** Horizontal centre offset from the deck centre to either ramp centre. */
export function getOverpassRampCenterOffset(deckLengthM: number, horizontalRunM: number): number {
  return deckLengthM / 2 + horizontalRunM / 2;
}

/** Returns the correct yaw and signed pitch for either side of an elevated crossing. */
export function getOverpassRampRotation(
  headingDegrees: number, pitchDegrees: number, end: -1 | 1
) {
  return {
    yawDegrees: headingDegrees + (end > 0 ? 180 : 0),
    // Both ramp local +Z axes point toward the deck after the yaw is applied.
    // PlayCanvas positive X pitch lowers local +Z, so both approaches use
    // negative pitch to rise toward the deck.
    pitchDegrees: -pitchDegrees
  };
}

export type ApprovedMapOverpass = Readonly<{
  id: string;
  name: string;
  mapCenter: ApprovedMapPoint;
  center: WorldRoadPoint;
  headingDegrees: number;
  deckLengthM: number;
  deckWidthM: number;
  deckHeightM: number;
}>;

/**
 * The approved SVG's road geometry is inside:
 * translate(-53.125 -37.5) scale(1.125)
 *
 * The SVG explicitly marks its scale as illustrative, not distance-calibrated.
 * Use a uniform 24 m per transformed map unit as a gameplay scale; this keeps
 * the approved road corridors inside the current Greater Accra playable bounds.
 *
 * Map point (380,455) is the Osu coastal junction where the approved coastal
 * arterial and central-coast connector meet. Anchor that junction to the
 * existing Osu taxi spawn. Point (300,261) is the Kotoka Airport pin, not Osu.
 */
export const APPROVED_MAP_METRES_PER_UNIT = 24;
export const APPROVED_MAP_OSU_ANCHOR: ApprovedMapPoint = { x: 380, y: 455 };

export function approvedMapPointToWorld(point: ApprovedMapPoint): WorldRoadPoint {
  const expandedX = point.x * 1.125 - 53.125;
  const expandedY = point.y * 1.125 - 37.5;
  const anchorX = APPROVED_MAP_OSU_ANCHOR.x * 1.125 - 53.125;
  const anchorY = APPROVED_MAP_OSU_ANCHOR.y * 1.125 - 37.5;
  return {
    x: OSU_TAXI_SPAWN.x + (expandedX - anchorX) * APPROVED_MAP_METRES_PER_UNIT,
    z: OSU_TAXI_SPAWN.z - (expandedY - anchorY) * APPROVED_MAP_METRES_PER_UNIT
  };
}

const defineRoad = (
  id: string,
  name: string,
  roadClass: "primary" | "collector" | "local",
  widthM: number,
  mapPoints: readonly ApprovedMapPoint[]
): ApprovedMapRoadPath => ({
  id, name, class: roadClass, widthM,
  rightOfWayM: roadClass === "primary" ? 60 : roadClass === "collector" ? 45 : 30,
  mapPoints,
  points: mapPoints.map(approvedMapPointToWorld)
});

/** Road hierarchy follows Ghana Road Design Guide right-of-way classes:
 * urban major arterial 60m, urban collector 45m, local/access 30m.
 * widthM is the playable asphalt surface width, not the right-of-way width.
 * Added neighbourhood streets are gameplay extensions, not surveyed alignments. */
export const APPROVED_MAP_ROAD_PATHS: readonly ApprovedMapRoadPath[] = [
  defineRoad("approved-primary-west-east", "Approved west–east arterial", "primary", 20, [
    { x: 51, y: 252 }, { x: 138, y: 244 }, { x: 219, y: 253 },
    { x: 300, y: 261 }, { x: 387, y: 263 }, { x: 478, y: 307 }, { x: 587, y: 377 }
  ]),
  defineRoad("approved-primary-north-south", "Approved north–south arterial", "primary", 20, [
    { x: 119, y: 349 }, { x: 139, y: 244 }, { x: 176, y: 176 },
    { x: 252, y: 120 }, { x: 348, y: 115 }, { x: 440, y: 149 }, { x: 535, y: 184 }
  ]),
  defineRoad("approved-primary-coastal", "Approved coastal arterial", "primary", 20, [
    { x: 70, y: 405 }, { x: 145, y: 410 }, { x: 220, y: 420 },
    { x: 300, y: 435 }, { x: 380, y: 455 }, { x: 470, y: 465 },
    { x: 560, y: 445 }, { x: 600, y: 420 }
  ]),
  defineRoad("approved-primary-central-connector", "Approved central connector", "primary", 18, [
    { x: 300, y: 261 }, { x: 275, y: 315 }, { x: 255, y: 370 }, { x: 260, y: 420 }
  ]),
  defineRoad("approved-local-west-connector", "Approved west local connector", "collector", 12, [
    { x: 138, y: 244 }, { x: 111, y: 214 }
  ]),
  defineRoad("approved-local-kaneshie-central", "Approved Kaneshie–central connector", "collector", 12, [
    { x: 219, y: 253 }, { x: 228, y: 308 }, { x: 273, y: 342 }
  ]),
  defineRoad("approved-local-east-legon-link", "Approved East Legon link", "collector", 12, [
    { x: 387, y: 263 }, { x: 440, y: 223 }, { x: 480, y: 307 }
  ]),
  defineRoad("approved-local-north-east-link", "Approved north-east link", "collector", 12, [
    { x: 387, y: 263 }, { x: 440, y: 149 }
  ]),
  defineRoad("approved-local-spintex-osu-link", "Approved Spintex–Osu link", "collector", 12, [
    { x: 397, y: 235 }, { x: 480, y: 308 }, { x: 451, y: 398 }
  ]),
  defineRoad("approved-local-central-coast-link", "Approved central–coast link", "collector", 12, [
    { x: 331, y: 298 }, { x: 350, y: 390 }, { x: 378, y: 430 }, { x: 380, y: 455 }
  ]),
  defineRoad("approved-local-dansoman-link", "Approved Dansoman link", "collector", 12, [
    { x: 255, y: 370 }, { x: 220, y: 420 }
  ]),
  defineRoad("approved-local-south-east-link", "Approved south-east local link", "collector", 12, [
    { x: 470, y: 465 }, { x: 500, y: 445 }, { x: 560, y: 445 }
  ]),
  defineRoad("approved-local-tema-link", "Tema collector link", "collector", 12, [
    { x: 587, y: 377 }, { x: 600, y: 420 }
  ]),
  defineRoad("approved-local-achimota-neighbourhood", "Achimota neighbourhood street", "local", 8.5, [
    { x: 53, y: 145 }, { x: 85, y: 155 }, { x: 125, y: 160 }, { x: 160, y: 155 }, { x: 176, y: 176 }
  ]),
  defineRoad("approved-local-kaneshie-east-access", "Kaneshie east neighbourhood street", "local", 9, [
    { x: 55, y: 190 }, { x: 80, y: 170 }, { x: 115, y: 175 }, { x: 150, y: 190 }, { x: 190, y: 235 }
  ]),
  defineRoad("approved-local-madina-neighbourhood", "Madina neighbourhood street", "local", 9, [
    { x: 440, y: 149 }, { x: 470, y: 132 }, { x: 505, y: 145 }, { x: 535, y: 184 }
  ]),
  defineRoad("approved-local-nima-mamobi-grid", "Nima–Mamobi neighbourhood street", "local", 8.5, [
    { x: 175, y: 275 }, { x: 205, y: 265 }, { x: 245, y: 275 }, { x: 275, y: 315 }
  ]),
  defineRoad("approved-local-kaneshie-grid", "Kaneshie neighbourhood street", "local", 8.5, [
    { x: 55, y: 190 }, { x: 85, y: 205 }, { x: 111, y: 214 }
  ]),
  defineRoad("approved-local-dansoman-grid", "Dansoman neighbourhood street", "local", 8.5, [
    { x: 70, y: 405 }, { x: 95, y: 380 }, { x: 135, y: 385 }, { x: 170, y: 405 }, { x: 220, y: 420 }
  ]),
  defineRoad("approved-local-spintex-grid", "Spintex neighbourhood street", "local", 9, [
    { x: 520, y: 335 }, { x: 545, y: 355 }, { x: 560, y: 385 }, { x: 560, y: 420 }
  ]),
  defineRoad("approved-local-nungua-collector", "Nungua neighbourhood collector", "local", 8.5, [
    { x: 390, y: 456 }, { x: 392, y: 471 }, { x: 405, y: 478 }, { x: 430, y: 480 }
  ]),

  // Approved local access to the East Legon Family Villa. The model's saved
  // four-side preview confirms its frontage faces local +Z (north). The access
  // road therefore bends onto the north side and approaches the gate southbound.
  defineRoad("east-legon-villa-access-road", "East Legon villa access road", "local", 8.5, [
    { x: 480, y: 307 },
    { x: 486, y: 310 },
    { x: 492, y: 315 },
    { x: 496.6666667, y: 316.4814815 },
    { x: 496.6666667, y: 318.8888889 }
  ]),
  defineRoad("east-legon-villa-driveway", "East Legon villa private driveway", "local", 5.5, [
    { x: 496.6666667, y: 318.8888889 },
    { x: 496.6666667, y: 319.2962963 }
  ])

];

/** Bridge locations and crossing orientations match the three approved SVG overpass symbols. */
const defineOverpass = (
  id: string, name: string, mapA: ApprovedMapPoint, mapB: ApprovedMapPoint,
  deckLengthM: number, deckWidthM: number, deckHeightM: number
): ApprovedMapOverpass => ({
  id, name,
  mapCenter: { x: (mapA.x + mapB.x) / 2, y: (mapA.y + mapB.y) / 2 },
  center: approvedMapPointToWorld({ x: (mapA.x + mapB.x) / 2, y: (mapA.y + mapB.y) / 2 }),
  headingDegrees: Math.atan2(mapB.x - mapA.x, -(mapB.y - mapA.y)) * 180 / Math.PI,
  deckLengthM, deckWidthM, deckHeightM
});

export const APPROVED_MAP_OVERPASSES: readonly ApprovedMapOverpass[] = [
  defineOverpass("approved-overpass-1", "Kotoka Airport central junction overpass",
    { x: 276, y: 261 }, { x: 324, y: 261 }, 100, 16, 5.5),
  defineOverpass("approved-overpass-2", "East Legon–Spintex junction overpass",
    { x: 456, y: 294 }, { x: 503, y: 319 }, 110, 16, 5.5),
  defineOverpass("approved-overpass-3", "Tema approach junction overpass",
    { x: 545, y: 372 }, { x: 566, y: 340 }, 90, 16, 5.5)
];


/**
 * Returns the vehicle-root Y for a vehicle travelling along an authored
 * overpass. Perpendicular traffic is deliberately excluded so underpass
 * vehicles remain on the ground road. The returned height follows the actual
 * ramp's upper face and the deck's upper face, with the same 0.13m wheel/base
 * clearance as the ground-level vehicle spawn.
 */
export function getOverpassDrivingHeight(
  point: WorldRoadPoint,
  vehicleHeadingDegrees: number,
  overpass: ApprovedMapOverpass,
  rampRunM = 45,
  lowerRampCenterY = -0.58
): number | null {
  if (![point.x, point.z, vehicleHeadingDegrees, rampRunM, lowerRampCenterY].every(Number.isFinite) ||
      rampRunM <= 0) {
    throw new Error("Invalid overpass driving-height query.");
  }

  const heading = overpass.headingDegrees * Math.PI / 180;
  const vehicleHeading = vehicleHeadingDegrees * Math.PI / 180;
  const headingAlignment = Math.abs(Math.sin(heading) * Math.sin(vehicleHeading) +
    Math.cos(heading) * Math.cos(vehicleHeading));
  if (headingAlignment < Math.cos(35 * Math.PI / 180)) return null;

  const dx = point.x - overpass.center.x;
  const dz = point.z - overpass.center.z;
  const along = dx * Math.sin(heading) + dz * Math.cos(heading);
  const across = Math.abs(dx * Math.cos(heading) - dz * Math.sin(heading));
  if (across > overpass.deckWidthM / 2 + 1.5) return null;

  const deckHalfLength = overpass.deckLengthM / 2;
  const distanceAlong = Math.abs(along);
  const wheelBaseClearance = 0.13;
  if (distanceAlong <= deckHalfLength) {
    return overpass.deckHeightM + 0.45 + wheelBaseClearance;
  }
  if (distanceAlong > deckHalfLength + rampRunM) return null;

  const rampProgress = (deckHalfLength + rampRunM - distanceAlong) / rampRunM;
  const rampSurfaceAtToe = lowerRampCenterY + 0.45;
  const rampSurfaceAtDeck = overpass.deckHeightM + 0.45;
  return rampSurfaceAtToe + (rampSurfaceAtDeck - rampSurfaceAtToe) * rampProgress +
    wheelBaseClearance;
}
