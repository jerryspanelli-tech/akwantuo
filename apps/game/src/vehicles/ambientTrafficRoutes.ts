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

  const sampled: WorldRoadPoint[] = [];
  const count = route.length;
  for (let index = 0; index < count; index += 1) {
    const p0 = route[(index - 1 + count) % count];
    const p1 = route[index];
    const p2 = route[(index + 1) % count];
    const p3 = route[(index + 2) % count];
    for (let step = 0; step < subdivisionsPerSegment; step += 1) {
      const t = step / subdivisionsPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      sampled.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        z: 0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t +
          (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
          (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3)
      });
    }
  }
  return sampled;
}
