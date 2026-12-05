import { AppBase, Color, Entity, StandardMaterial } from "playcanvas";
import { GREATER_ACCRA_ROAD_PATHS, GREATER_ACCRA_UNRESOLVED_ROAD_CROSSINGS } from "../world/greaterAccraLayout";
import { GREATER_ACCRA_LANDMARK_FOOTPRINTS } from "../world/greaterAccraLandmarkData";

type Point = { x: number; z: number };
type Street = { name: string; width: number; points: readonly Point[] };

// Local streets attach to the existing primary-road nodes. Coordinates use the
// same compressed game-space grid as greaterAccraLayout.ts; they are not GPS data.
export const GREATER_ACCRA_LOCAL_STREETS: readonly Street[] = [
  { name: "Dansoman market street", width: 12, points: [{ x: -6100, z: -700 }, { x: -5900, z: -1050 }, { x: -5200, z: -1050 }, { x: -4300, z: -1050 }] },
  { name: "Dansoman inner connector", width: 10, points: [{ x: -5200, z: -1050 }, { x: -5350, z: -1450 }, { x: -4850, z: -1500 }, { x: -4300, z: -1050 }] },
  { name: "Kaneshie market street", width: 12, points: [{ x: -2850, z: -250 }, { x: -3200, z: -470 }, { x: -2700, z: -470 }, { x: -2200, z: -470 }] },
  { name: "Kaneshie Abossey Okai connector", width: 10, points: [{ x: -2850, z: -250 }, { x: -2550, z: 80 }, { x: -2150, z: 300 }, { x: -1800, z: 300 }] },
  // Divert the through-road north of the Arts Centre footprint; the short spur
  // below provides a dedicated entrance instead of routing asphalt through
  // the market courtyard and stalls.
  { name: "Accra Arts Centre market link", width: 10, points: [{ x: -450, z: 450 }, { x: -900, z: 400 }, { x: -875, z: 170 }, { x: -1050, z: 370 }, { x: -1250, z: 370 }, { x: -1500, z: 370 }, { x: -1800, z: 300 }] },
  { name: "Accra Arts Centre entrance spur", width: 8, points: [{ x: -1250, z: 370 }, { x: -1250, z: 322 }] },
  // End the market street at its authored Ring Road Central junction;
  // avoid carrying the local road across the arterial into an unplanned stub.
  { name: "Makola market street", width: 11, points: [{ x: -450, z: 450 }, { x: -450, z: 80 }, { x: 100, z: 80 }, { x: 438, z: 80 }] },
  { name: "Accra central grid road", width: 10, points: [{ x: -450, z: 450 }, { x: -100, z: 700 }, { x: 250, z: 700 }, { x: 650, z: 450 }, { x: 900, z: 450 }, { x: 1150, z: 450 }] },
  { name: "Nima Mamobi connector", width: 11, points: [{ x: -450, z: 450 }, { x: -650, z: 750 }, { x: -950, z: 1100 }, { x: -1250, z: 1350 }] },
  { name: "Airport City access loop", width: 12, points: [{ x: 1050, z: 850 }, { x: 800, z: 1050 }, { x: 650, z: 850 }, { x: 800, z: 600 }, { x: 1150, z: 450 }] },
  { name: "Independence Square approach", width: 13, points: [{ x: 1450, z: -1350 }, { x: 1000, z: -1500 }, { x: 450, z: -1600 }, { x: -110, z: -1550 }] },
  { name: "Jamestown coastal connector", width: 11, points: [{ x: -110, z: -1550 }, { x: -100, z: -1710 }, { x: -900, z: -1710 }, { x: -1600, z: -1750 }, { x: -2258, z: -1850 }] },
  { name: "Osu Castle seafront approach", width: 11, points: [{ x: 1450, z: -1350 }, { x: 1350, z: -1700 }, { x: 1185, z: -2030 }] },
  { name: "Osu residential connector", width: 12, points: [{ x: 1150, z: -1450 }, { x: 1180, z: -1450 }, { x: 1450, z: -1450 }] },
  // Give the initial Osu spawn a real neighbourhood street between the player and the shop frontage.
  // Both ends tie into existing Osu roads; the route remains schematic pending GIS alignment.
  { name: "Osu neighbourhood frontage road", width: 10, points: [{ x: 1150, z: -1450 }, { x: 1120, z: -1535 }, { x: 1250, z: -1535 }, { x: 1180, z: -1450 }] },
  { name: "Osu Oxford Street", width: 12, points: [{ x: 1450, z: -1450 }, { x: 1450, z: -1600 }, { x: 1783.333, z: -1600 }] },
  { name: "Cantonments residential link", width: 10, points: [{ x: 1250, z: -350 }, { x: 1600, z: -650 }, { x: 1950, z: -900 }, { x: 1850, z: -1650 }] },
  { name: "Labone neighbourhood street", width: 10, points: [{ x: 1850, z: -1650 }, { x: 2150, z: -1450 }, { x: 2550, z: -1450 }, { x: 2750, z: -1750 }, { x: 2750, z: -2100 }] },
  { name: "Labadi beach road local", width: 12, points: [{ x: 2300, z: -1900 }, { x: 2450, z: -2250 }, { x: 3387.5, z: -2250 }] },
  { name: "Teshie Nungua connector", width: 11, points: [{ x: 2750, z: -2100 }, { x: 3600, z: -2300 }, { x: 4450, z: -2050 }, { x: 5000, z: -1650 }, { x: 5600, z: -1150 }] },
  { name: "Spintex commercial street", width: 12, points: [{ x: 5600, z: -1150 }, { x: 5600, z: -1450 }, { x: 6200, z: -1450 }] },
  { name: "Spintex warehouse access", width: 10, points: [{ x: 5600, z: -1150 }, { x: 5900, z: -900 }, { x: 6300, z: -850 }, { x: 6800, z: -1000 }] },
  { name: "Tema community street", width: 12, points: [{ x: 9000, z: -750 }, { x: 9000, z: -1100 }, { x: 9500, z: -1100 }] },
  { name: "Tema community inner road", width: 10, points: [{ x: 9000, z: -750 }, { x: 9200, z: -350 }, { x: 9600, z: -100 }, { x: 10000, z: -250 }] },
  { name: "Achimota residential street", width: 11, points: [{ x: -1750, z: 2100 }, { x: -2000, z: 1900 }, { x: -1600, z: 1900 }, { x: -1200, z: 1900 }] },
  { name: "Achimota Taifa connector", width: 10, points: [{ x: -1750, z: 2100 }, { x: -1450, z: 2450 }, { x: -1000, z: 2700 }, { x: -500, z: 2850 }] },
  { name: "Madina commercial street", width: 12, points: [{ x: 5000, z: 1750 }, { x: 5000, z: 1500 }, { x: 5500, z: 1500 }, { x: 6000, z: 1500 }] },
  { name: "Adenta community connector", width: 11, points: [{ x: 6550, z: 950 }, { x: 6600, z: 1300 }, { x: 6250, z: 1600 }, { x: 6000, z: 1500 }] },
  { name: "East Legon access street", width: 12, points: [{ x: 3650, z: 1750 }, { x: 3900, z: 1950 }, { x: 4200, z: 2100 }, { x: 4550, z: 2050 }, { x: 5000, z: 1750 }] },
  { name: "East Legon residential loop", width: 10, points: [{ x: 3900, z: 1950 }, { x: 4050, z: 2350 }, { x: 4450, z: 2500 }, { x: 4750, z: 2250 }, { x: 4550, z: 2050 }] },
  { name: "Legon campus avenue", width: 12, points: [{ x: 3560, z: 3550 }, { x: 3560, z: 3100 }, { x: 3900, z: 3100 }] },
  { name: "Legon campus access road", width: 11, points: [{ x: 3650, z: 1750 }, { x: 3500, z: 2250 }, { x: 3560, z: 2700 }, { x: 3560, z: 3100 }] }
];

/** Explicitly planned at-grade joins in the schematic first-release street layout. */
export const GREATER_ACCRA_PLANNED_LOCAL_JUNCTIONS = [
  { id: "achimota-residential-n1-connector", roadIds: ["n1-achimota-connector", "Achimota residential street"], point: { x: -1844.1, z: 1900 } },
  { id: "arts-centre-link-n1-central", roadIds: ["n1-central-approach", "Accra Arts Centre market link"], point: { x: -875, z: 170 } },
  { id: "arts-centre-entrance-spur", roadIds: ["Accra Arts Centre market link", "Accra Arts Centre entrance spur"], point: { x: -1250, z: 370 } },
  { id: "madina-commercial-n4", roadIds: ["n4-adenta-corridor", "Madina commercial street"], point: { x: 5641.7, z: 1500 } },
  { id: "madina-adenta-community-link", roadIds: ["Madina commercial street", "Adenta community connector"], point: { x: 6000, z: 1500 } },
  { id: "makola-market-ring-road", roadIds: ["ring-road-central", "Makola market street"], point: { x: 438, z: 80 } },
  { id: "independence-osu-residential", roadIds: ["Independence Square approach", "Osu residential connector"], point: { x: 1150, z: -1450 } },
  { id: "independence-osu-frontage-road", roadIds: ["Independence Square approach", "Osu neighbourhood frontage road"], point: { x: 1150, z: -1450 } },
  { id: "osu-castle-residential", roadIds: ["Osu Castle seafront approach", "Osu residential connector"], point: { x: 1421.4, z: -1450 } },
  { id: "osu-residential-oxford", roadIds: ["Osu residential connector", "Osu Oxford Street"], point: { x: 1450, z: -1450 } },
  { id: "osu-oxford-la-beach-road", roadIds: ["Osu Oxford Street", "la-beach-road"], point: { x: 1783.333, z: -1600 } },
  { id: "labadi-beach-teshie-connector", roadIds: ["Labadi beach road local", "Teshie Nungua connector"], point: { x: 3387.5, z: -2250 } },
  { id: "labone-la-beach-road", roadIds: ["la-beach-road", "Labone neighbourhood street"], point: { x: 1850, z: -1650 } }
] as const;

/**
 * Authored road ends that are intentionally not connected to another street.
 * These are landmark, market, campus or neighbourhood access termini in the
 * compressed game-space layout, not claims about surveyed real-world roads.
 * Registering them prevents a future endpoint cleanup from blindly extending
 * a road through a landmark or across a controlled-access arterial.
 */
type IntentionalRoadTerminus = { id: string; roadId: string; point: Point; evidenceStatus: "schematic-only" | "source-verified"; reason: string };

export const GREATER_ACCRA_INTENTIONAL_ROAD_TERMINI: readonly IntentionalRoadTerminus[] = [
  { id: "kaneshie-market-terminus", roadId: "Kaneshie market street", point: { x: -2200, z: -470 }, evidenceStatus: "schematic-only", reason: "Neighbourhood market-street terminus; no verified continuation authored." },
  { id: "arts-centre-entrance-terminus", roadId: "Accra Arts Centre entrance spur", point: { x: -1250, z: 322 }, evidenceStatus: "schematic-only", reason: "Short access spur stops outside the market footprint; not a surveyed driveway." },
  { id: "jamestown-lighthouse-terminus", roadId: "Jamestown coastal connector", point: { x: -2258, z: -1850 }, evidenceStatus: "schematic-only", reason: "Coastal landmark approach terminates near the lighthouse area." },
  { id: "osu-castle-approach-terminus", roadId: "Osu Castle seafront approach", point: { x: 1185, z: -2030 }, evidenceStatus: "schematic-only", reason: "Landmark access approach ends outside the castle footprint." },
  { id: "spintex-commercial-terminus", roadId: "Spintex commercial street", point: { x: 6200, z: -1450 }, evidenceStatus: "schematic-only", reason: "Local commercial-street end; no verified safe connection across the arterial." },
  { id: "tema-community-street-terminus", roadId: "Tema community street", point: { x: 9500, z: -1100 }, evidenceStatus: "schematic-only", reason: "Community street terminus pending verified neighbourhood continuation." },
  { id: "tema-community-inner-terminus", roadId: "Tema community inner road", point: { x: 10000, z: -250 }, evidenceStatus: "schematic-only", reason: "Inner-road neighbourhood terminus pending verified continuation." },
  { id: "achimota-taifa-terminus", roadId: "Achimota Taifa connector", point: { x: -500, z: 2850 }, evidenceStatus: "schematic-only", reason: "Northern community connector terminus; no verified next street segment." },
  { id: "achimota-residential-terminus", roadId: "Achimota residential street", point: { x: -1200, z: 1900 }, evidenceStatus: "schematic-only", reason: "Residential access street terminus; no verified continuation is authored in this first-release neighbourhood layout." },
  { id: "legon-campus-avenue-north-terminus", roadId: "Legon campus avenue", point: { x: 3560, z: 3550 }, evidenceStatus: "schematic-only", reason: "Campus avenue endpoint; do not extend beyond the authored campus area without a verified campus layout." },
  { id: "legon-campus-avenue-east-terminus", roadId: "Legon campus avenue", point: { x: 3900, z: 3100 }, evidenceStatus: "schematic-only", reason: "Campus avenue endpoint; its connection to the access road is intentionally explicit at the opposite end." },
  { id: "nima-mamobi-terminus", roadId: "Nima Mamobi connector", point: { x: -1250, z: 1350 }, evidenceStatus: "schematic-only", reason: "Neighbourhood connector terminus; no verified street continuation." }
] as const;

function getIntentionalRoadTerminiAudit() {
  const ids = new Set<string>();
  const endpoints = new Set<string>();
  const allRoads = [
    ...GREATER_ACCRA_ROAD_PATHS.filter((path) => path.playableInFirstRelease).map((path) => ({
      id: path.roadSegmentId, points: path.points
    })),
    ...GREATER_ACCRA_LOCAL_STREETS.map((street) => ({ id: street.name, points: street.points }))
  ];
  const distanceToSegment = (point: Point, a: Point, b: Point): number => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const lengthSquared = dx * dx + dz * dz;
    if (lengthSquared <= 1e-8) return Math.hypot(point.x - a.x, point.z - a.z);
    const t = Math.max(0, Math.min(1,
      ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSquared
    ));
    return Math.hypot(point.x - (a.x + t * dx), point.z - (a.z + t * dz));
  };
  const invalidTermini: string[] = [];
  const unaccountedEndpoints: string[] = [];
  const unverifiedTermini = GREATER_ACCRA_INTENTIONAL_ROAD_TERMINI
    .filter((terminal) => terminal.evidenceStatus !== "source-verified")
    .map((terminal) => terminal.id);

  for (const terminal of GREATER_ACCRA_INTENTIONAL_ROAD_TERMINI) {
    const street = GREATER_ACCRA_LOCAL_STREETS.find((item) => item.name === terminal.roadId);
    const label = terminal.id || terminal.roadId + " (unnamed)";
    if (!terminal.id.trim() || ids.has(terminal.id) || !terminal.reason.trim() || !street) {
      invalidTermini.push(label + ": missing/duplicate ID, reason, or street");
      continue;
    }
    ids.add(terminal.id);
    const first = street.points[0], last = street.points[street.points.length - 1];
    const isEndpoint = [first, last].some((point) =>
      Math.hypot(point.x - terminal.point.x, point.z - terminal.point.z) <= 0.01
    );
    const key = terminal.roadId + ":" + terminal.point.x + ":" + terminal.point.z;
    if (!isEndpoint || endpoints.has(key)) {
      invalidTermini.push(label + ": does not identify a unique street endpoint");
      continue;
    }
    endpoints.add(key);

    for (const road of allRoads) {
      if (road.id === terminal.roadId) continue;
      for (let i = 0; i < road.points.length - 1; i++) {
        if (distanceToSegment(terminal.point, road.points[i], road.points[i + 1]) <= 8) {
          invalidTermini.push(label + ": overlaps road " + road.id);
          break;
        }
      }
      if (invalidTermini[invalidTermini.length - 1]?.startsWith(label + ": overlaps")) break;
    }
  }

  for (const street of GREATER_ACCRA_LOCAL_STREETS) {
    for (const point of [street.points[0], street.points[street.points.length - 1]]) {
      const key = street.name + ":" + point.x + ":" + point.z;
      if (endpoints.has(key)) continue;
      const hasRoadConnection = allRoads.some((road) => {
        if (road.id === street.name) return false;
        for (let i = 0; i < road.points.length - 1; i++) {
          if (distanceToSegment(point, road.points[i], road.points[i + 1]) <= 8) return true;
        }
        return false;
      });
      if (!hasRoadConnection) unaccountedEndpoints.push(
        street.name + " @ (" + point.x + ", " + point.z + ")"
      );
    }
  }

  return {
    registeredTerminiValid: invalidTermini.length === 0,
    localEndpointCoverageValid: unaccountedEndpoints.length === 0,
    invalidTermini,
    unaccountedEndpoints,
    unverifiedTermini
  };
}

function hasValidIntentionalRoadTermini(): boolean {
  const audit = getIntentionalRoadTerminiAudit();
  return audit.registeredTerminiValid && audit.localEndpointCoverageValid;
}

function hasValidRoadCrossingAudit(): boolean {
  type Line = { id: string; points: readonly Point[] };
  const lines: Line[] = [
    ...GREATER_ACCRA_ROAD_PATHS.filter((path) => path.playableInFirstRelease).map((path) => ({ id: path.roadSegmentId, points: path.points })),
    ...GREATER_ACCRA_LOCAL_STREETS.map((street) => ({ id: street.name, points: street.points }))
  ];
  const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;
  const intersect = (a: Point, b: Point, c: Point, d: Point): Point | null => {
    const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z;
    const denominator = cross(rx, rz, sx, sz);
    if (Math.abs(denominator) < 1e-8) return null;
    const qx = c.x - a.x, qz = c.z - a.z;
    const t = cross(qx, qz, sx, sz) / denominator, u = cross(qx, qz, rx, rz) / denominator;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + t * rx, z: a.z + t * rz } : null;
  };
  const distanceToLine = (point: Point, line: Line): number => {
    let nearest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < line.points.length - 1; i++) {
      const a = line.points[i], b = line.points[i + 1], dx = b.x - a.x, dz = b.z - a.z;
      const lengthSquared = dx * dx + dz * dz;
      const t = lengthSquared > 0 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSquared)) : 0;
      nearest = Math.min(nearest, Math.hypot(point.x - a.x - dx * t, point.z - a.z - dz * t));
    }
    return nearest;
  };
  const ids = new Set<string>();
  for (const junction of GREATER_ACCRA_PLANNED_LOCAL_JUNCTIONS) {
    if (!junction.id.trim() || ids.has(junction.id) || junction.roadIds[0] === junction.roadIds[1] ||
      !Number.isFinite(junction.point.x) || !Number.isFinite(junction.point.z)) return false;
    ids.add(junction.id);
    const pair = junction.roadIds.map((id) => lines.find((line) => line.id === id));
    if (!pair[0] || !pair[1] || distanceToLine(junction.point, pair[0]) > 8 || distanceToLine(junction.point, pair[1]) > 8) return false;
  }
  const audited = (a: string, b: string, point: Point): boolean =>
    GREATER_ACCRA_UNRESOLVED_ROAD_CROSSINGS.some((item) =>
      item.roadSegmentIds.includes(a) && item.roadSegmentIds.includes(b) &&
      Math.hypot(point.x - item.approximatePoint.x, point.z - item.approximatePoint.z) <= 8
    ) || GREATER_ACCRA_PLANNED_LOCAL_JUNCTIONS.some((item) =>
      (item.roadIds as readonly string[]).includes(a) && (item.roadIds as readonly string[]).includes(b) &&
      Math.hypot(point.x - item.point.x, point.z - item.point.z) <= 8
    );
  // A single authored road must not cross itself at non-adjacent segments.
  for (const line of lines) {
    for (let first = 0; first < line.points.length - 1; first++) {
      for (let second = first + 2; second < line.points.length - 1; second++) {
        if (intersect(
          line.points[first], line.points[first + 1],
          line.points[second], line.points[second + 1]
        )) return false;
      }
    }
  }
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const first = lines[i], second = lines[j];
    for (let a = 0; a < first.points.length - 1; a++) for (let b = 0; b < second.points.length - 1; b++) {
      const a0 = first.points[a], a1 = first.points[a + 1], b0 = second.points[b], b1 = second.points[b + 1];
      const point = intersect(a0, a1, b0, b1);
      if (!point) {
        // Parallel, collinear road paths must not run on top of one another.
        // A shared endpoint is fine; a shared stretch creates duplicate asphalt.
        const dx = a1.x - a0.x, dz = a1.z - a0.z, length = Math.hypot(dx, dz);
        if (length > 1e-6) {
          const offset = (p: Point) => ((p.x - a0.x) * dz - (p.z - a0.z) * dx) / length;
          const along = (p: Point) => ((p.x - a0.x) * dx + (p.z - a0.z) * dz) / length;
          const bStart = offset(b0), bEnd = offset(b1);
          if (Math.abs(bStart) <= 0.1 && Math.abs(bEnd) <= 0.1) {
            const overlap = Math.min(length, Math.max(along(b0), along(b1))) -
              Math.max(0, Math.min(along(b0), along(b1)));
            if (overlap > 2) return false;
          }
        }
        continue;
      }
      const sharedEndpoint = first.points.some((p) => Math.hypot(p.x - point.x, p.z - point.z) <= 0.01) &&
        second.points.some((p) => Math.hypot(p.x - point.x, p.z - point.z) <= 0.01);
      if (!sharedEndpoint && !audited(first.id, second.id, point)) return false;
    }
  }
  return true;
}

function hasClearRoadLandmarkSeparation(): boolean {
  const primaryRoads = GREATER_ACCRA_ROAD_PATHS.filter((road) => road.playableInFirstRelease).map((road) => ({
    name: road.roadSegmentId,
    width: road.roadSegmentId.startsWith("n1-tema") ? 23 :
      road.roadSegmentId.startsWith("n1") || road.roadSegmentId.startsWith("n6") ? 19 :
      road.roadSegmentId.startsWith("n4") ? 17 :
      road.roadSegmentId.includes("spintex") ? 14 :
      road.roadSegmentId.includes("ring-road") ? 13 :
      road.roadSegmentId === "la-beach-road" ? 10 : 12,
    points: road.points
  }));
  const allRoads = [...primaryRoads, ...GREATER_ACCRA_LOCAL_STREETS];
  const segmentIntersectsExpandedFootprint = (a: Point, b: Point, footprint: typeof GREATER_ACCRA_LANDMARK_FOOTPRINTS[number], padding: number): boolean => {
    const minX = footprint.minX - padding, maxX = footprint.maxX + padding;
    const minZ = footprint.minZ - padding, maxZ = footprint.maxZ + padding;
    const dx = b.x - a.x, dz = b.z - a.z;
    let enter = 0, leave = 1;
    for (const [p, q] of [
      [-dx, a.x - minX], [dx, maxX - a.x],
      [-dz, a.z - minZ], [dz, maxZ - a.z]
    ]) {
      if (Math.abs(p) < 1e-9) {
        if (q < 0) return false;
        continue;
      }
      const t = q / p;
      if (p < 0) {
        if (t > leave) return false;
        enter = Math.max(enter, t);
      } else {
        if (t < enter) return false;
        leave = Math.min(leave, t);
      }
    }
    return enter <= leave;
  };
  return allRoads.every((road) => road.points.every((point, index) => {
    if (index === 0) return true;
    const previous = road.points[index - 1];
    return GREATER_ACCRA_LANDMARK_FOOTPRINTS.every((footprint) =>
      !segmentIntersectsExpandedFootprint(previous, point, footprint, road.width / 2)
    );
  }));
}

function hasClearArtsCentreRoadAccess(): boolean {
  const footprint = GREATER_ACCRA_LANDMARK_FOOTPRINTS.find((item) => item.id === "accra-arts-centre");
  const throughRoad = GREATER_ACCRA_LOCAL_STREETS.find((street) => street.name === "Accra Arts Centre market link");
  const entranceSpur = GREATER_ACCRA_LOCAL_STREETS.find((street) => street.name === "Accra Arts Centre entrance spur");
  if (!footprint || !throughRoad || !entranceSpur) return false;
  // Conservative segment-AABB check with half road width as clearance. The
  // through-road must stay outside the market site; the spur must terminate
  // outside its northern boundary rather than cutting across the courtyard.
  const clearOfFootprint = (street: Street): boolean => street.points.every((point, index) => {
    if (index === 0) return true;
    const previous = street.points[index - 1];
    const margin = street.width / 2;
    const overlapsX = Math.min(previous.x, point.x) - margin < footprint.maxX &&
      Math.max(previous.x, point.x) + margin > footprint.minX;
    const overlapsZ = Math.min(previous.z, point.z) - margin < footprint.maxZ &&
      Math.max(previous.z, point.z) + margin > footprint.minZ;
    return !(overlapsX && overlapsZ);
  });
  const roadEnd = throughRoad.points[throughRoad.points.length - 1];
  const spurStart = entranceSpur.points[0];
  const spurEnd = entranceSpur.points[entranceSpur.points.length - 1];
  const connected = Math.hypot(roadEnd.x - spurStart.x, roadEnd.z - spurStart.z) <= 0.01 ||
    throughRoad.points.some((point) => Math.hypot(point.x - spurStart.x, point.z - spurStart.z) <= 0.01);
  return clearOfFootprint(throughRoad) && clearOfFootprint(entranceSpur) && connected &&
    spurEnd.z > footprint.maxZ + entranceSpur.width / 2;
}

export function getGreaterAccraLocalStreetNetworkAudit() {
  const names = new Set<string>();
  const streetGeometryValid = GREATER_ACCRA_LOCAL_STREETS.every((street) => {
    if (!street.name.trim() || names.has(street.name) || street.width < 7 || street.width > 18 || street.points.length < 2) return false;
    names.add(street.name);
    const coordinatesValid = street.points.every((point) =>
      Number.isFinite(point.x) && Number.isFinite(point.z) &&
      point.x >= -8000 && point.x <= 13000 && point.z >= -5000 && point.z <= 8500
    );
    if (!coordinatesValid) return false;
    return street.points.every((point, index) => {
      if (index === 0) return true;
      const previous = street.points[index - 1];
      return Math.hypot(point.x - previous.x, point.z - previous.z) >= 2;
    });
  });
  const terminiAudit = getIntentionalRoadTerminiAudit();
  return {
    streetGeometryValid,
    intentionalTerminiValid: terminiAudit.registeredTerminiValid && terminiAudit.localEndpointCoverageValid,
    registeredTerminiValid: terminiAudit.registeredTerminiValid,
    localEndpointCoverageValid: terminiAudit.localEndpointCoverageValid,
    invalidTermini: terminiAudit.invalidTermini,
    unaccountedEndpoints: terminiAudit.unaccountedEndpoints,
    unverifiedTermini: terminiAudit.unverifiedTermini,
    roadCrossingAuditValid: hasValidRoadCrossingAudit(),
    landmarkClearanceValid: hasClearRoadLandmarkSeparation(),
    artsCentreAccessValid: hasClearArtsCentreRoadAccess()
  };
}

export function isGreaterAccraLocalStreetNetworkValid(): boolean {
  return Object.values(getGreaterAccraLocalStreetNetworkAudit()).every(Boolean);
}

/** Return clipped broken-line dash pieces for one route-relative segment. */
export function getLocalStreetMarkSegments(
  segmentStartDistance: number,
  segmentLength: number,
  dashLength = 7,
  dashGap = 9
): Array<{ offset: number; length: number }> {
  if (![segmentStartDistance, segmentLength, dashLength, dashGap].every(Number.isFinite) ||
      segmentStartDistance < 0 || segmentLength < 0 || dashLength <= 0 || dashGap < 0) {
    throw new Error("Invalid local street marking distance configuration");
  }
  const period = dashLength + dashGap;
  const segmentEnd = segmentStartDistance + segmentLength;
  const pieces: Array<{ offset: number; length: number }> = [];
  for (let dashStart = Math.floor(segmentStartDistance / period) * period;
       dashStart < segmentEnd; dashStart += period) {
    const clippedStart = Math.max(segmentStartDistance, dashStart);
    const clippedEnd = Math.min(segmentEnd, dashStart + dashLength);
    if (clippedEnd > clippedStart) {
      pieces.push({ offset: clippedStart - segmentStartDistance, length: clippedEnd - clippedStart });
    }
  }
  return pieces;
}

export function addGreaterAccraLocalStreets(app: AppBase): void {
  const audit = getGreaterAccraLocalStreetNetworkAudit();
  if (!Object.values(audit).every(Boolean)) {
    throw new Error("Invalid Greater Accra local street network: " +
      Object.entries(audit).filter(([, valid]) => !valid).map(([name]) => name).join(", "));
  }
  const asphalt = makeMaterial(0.11, 0.125, 0.13);
  const yellow = makeMaterial(0.9, 0.72, 0.28);
  const white = makeMaterial(0.82, 0.83, 0.79);
  const concrete = makeMaterial(0.63, 0.61, 0.55);

  function makeMaterial(r: number, g: number, b: number): StandardMaterial {
    const material = new StandardMaterial();
    material.diffuse = new Color(r, g, b);
    material.specular = new Color(0.035, 0.035, 0.035);
    material.gloss = 0.16;
    material.update();
    return material;
  }
  function box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial, yaw: number): void {
    const entity = new Entity(name);
    entity.addComponent("render", { type: "box", material, castShadows: false, receiveShadows: true });
    entity.setPosition(x, y, z);
    entity.setLocalScale(w, h, d);
    entity.setEulerAngles(0, yaw, 0);
    app.root.addChild(entity);
  }

  for (const street of GREATER_ACCRA_LOCAL_STREETS) {
    const markedCollector = /market|Oxford|commercial|beach|Airport City access loop/i.test(street.name);
    let routeDistance = 0;
    for (let index = 0; index < street.points.length - 1; index++) {
      const a = street.points[index];
      const b = street.points[index + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < 2) continue;
      const yaw = Math.atan2(dx, dz) * 180 / Math.PI;
      const x = (a.x + b.x) / 2;
      const z = (a.z + b.z) / 2;
      box(street.name + " asphalt", x, 0.035, z, street.width, 0.14, length + 1, asphalt, yaw);

      // Residential access streets stay unmarked. Wider market/collector
      // streets use short broken centre dashes instead of a continuous line
      // that incorrectly reads as a no-overtaking restriction.
      if (markedCollector) {
        const dashLength = 7;
        const dashGap = 9;
        const ux = dx / length;
        const uz = dz / length;
        // Dash phase follows the complete street route, not each authored
        // segment, and pieces are clipped at bends so spacing stays continuous.
        for (const piece of getLocalStreetMarkSegments(routeDistance, length, dashLength, dashGap)) {
          const midpoint = piece.offset + piece.length / 2;
          box(
            street.name + " broken centre marking",
            a.x + ux * midpoint,
            0.12,
            a.z + uz * midpoint,
            0.16, 0.025, piece.length, yellow, yaw
          );
        }
      }
      if (markedCollector) {
        for (const side of [-1, 1]) {
          const offset = side * (street.width / 2 - 0.32);
          const nx = Math.cos(yaw * Math.PI / 180) * offset;
          const nz = -Math.sin(yaw * Math.PI / 180) * offset;
          box(street.name + " edge marking", x + nx, 0.12, z + nz, 0.12, 0.025, length * 0.92, white, yaw);
        }
      }
      routeDistance += length;
      if (/market|Oxford|beach/i.test(street.name)) {
        for (const side of [-1, 1]) {
          const offset = side * (street.width / 2 + 0.18);
          const nx = Math.cos(yaw * Math.PI / 180) * offset;
          const nz = -Math.sin(yaw * Math.PI / 180) * offset;
          box(street.name + " kerb", x + nx, 0.16, z + nz, 0.28, 0.24, length * 0.98, concrete, yaw);
        }
      }
    }

    // Fill the inside of authored bends with a small asphalt join. Without
    // this, separately rotated road rectangles leave triangular terrain gaps.
    for (let index = 1; index < street.points.length - 1; index++) {
      const previous = street.points[index - 1];
      const corner = street.points[index];
      const next = street.points[index + 1];
      const ax = corner.x - previous.x, az = corner.z - previous.z;
      const bx = next.x - corner.x, bz = next.z - corner.z;
      const al = Math.hypot(ax, az), bl = Math.hypot(bx, bz);
      if (al < 2 || bl < 2) continue;
      const cross = Math.abs(ax * bz - az * bx) / (al * bl);
      if (cross < 0.08) continue;
      box(street.name + " asphalt bend join", corner.x, 0.035, corner.z,
        street.width * 1.04, 0.14, street.width * 1.04, asphalt, 0);
    }
  }
}
