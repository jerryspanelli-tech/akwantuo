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
