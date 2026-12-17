import type { WorldRoadPoint } from "../world/approvedMapRoads";

export type AmbientTrafficRoutes = Readonly<{
  spawnRoad: readonly WorldRoadPoint[];
  beachRoad: readonly WorldRoadPoint[];
}>;

function interpolate(a: WorldRoadPoint, b: WorldRoadPoint, t: number): WorldRoadPoint {
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t
  };
}

/**
 * The ambient fleet starts around Osu, so it must use the approved coastal
 * arterial whose fourth/fifth authored points bracket the Osu anchor. Using
 * the first (west-east northern) arterial put the vehicles kilometres away
 * from the starter area and on the wrong road.
 */
export function getAmbientTrafficRoutes(
  coastalRoadPoints: readonly WorldRoadPoint[]
): AmbientTrafficRoutes {
  if (coastalRoadPoints.length < 6 ||
      coastalRoadPoints.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.z))) {
    throw new Error("Ambient traffic requires the approved coastal arterial route.");
  }
  const westApproach = interpolate(coastalRoadPoints[3], coastalRoadPoints[4], 0.85);
  const eastApproach = interpolate(coastalRoadPoints[4], coastalRoadPoints[5], 0.15);
  return {
    spawnRoad: [westApproach, coastalRoadPoints[4], eastApproach],
    beachRoad: [coastalRoadPoints[4], eastApproach, coastalRoadPoints[5]]
  };
}

/**
 * Sample a closed ambient traffic loop with Catmull–Rom interpolation.
 * The returned points retain the authored route order while rounding sharp
 * control-point corners, avoiding the abrupt heading changes of straight
 * point-to-point interpolation.
 */
export function sampleAmbientTrafficRoute(
  route: readonly WorldRoadPoint[],
  subdivisionsPerSegment = 8
): readonly WorldRoadPoint[] {
  if (route.length < 3 ||
      !Number.isInteger(subdivisionsPerSegment) ||
      subdivisionsPerSegment < 2 ||
      route.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.z))) {
    throw new Error("Ambient traffic smoothing requires at least three finite route points and two subdivisions.");
  }

  const count = route.length;
  const approach: WorldRoadPoint[] = [];
  const departure: WorldRoadPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    const previous = route[(index - 1 + count) % count];
    const current = route[index];
    const next = route[(index + 1) % count];
    const incomingLength = Math.hypot(current.x - previous.x, current.z - previous.z);
    const outgoingLength = Math.hypot(next.x - current.x, next.z - current.z);
    if (incomingLength <= 1e-6 || outgoingLength <= 1e-6) {
      throw new Error("Ambient traffic route cannot contain duplicate adjacent points.");
    }
    const cut = Math.min(20, incomingLength * 0.2, outgoingLength * 0.2);
    approach.push({
      x: current.x + ((previous.x - current.x) / incomingLength) * cut,
      z: current.z + ((previous.z - current.z) / incomingLength) * cut
    });
    departure.push({
      x: current.x + ((next.x - current.x) / outgoingLength) * cut,
      z: current.z + ((next.z - current.z) / outgoingLength) * cut
    });
  }

  const sampled: WorldRoadPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    const current = route[index];
    const start = approach[index];
    const end = departure[index];
    for (let step = 0; step <= subdivisionsPerSegment; step += 1) {
      const t = step / subdivisionsPerSegment;
      const inverse = 1 - t;
      sampled.push({
        x: inverse * inverse * start.x + 2 * inverse * t * current.x + t * t * end.x,
        z: inverse * inverse * start.z + 2 * inverse * t * current.z + t * t * end.z
      });
    }
    const nextStart = approach[(index + 1) % count];
    for (let step = 1; step < subdivisionsPerSegment; step += 1) {
      const t = step / subdivisionsPerSegment;
      sampled.push({
        x: end.x + (nextStart.x - end.x) * t,
        z: end.z + (nextStart.z - end.z) * t
      });
    }
  }
  return sampled;
}
