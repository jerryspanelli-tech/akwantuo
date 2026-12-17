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

export type AmbientTrafficRouteCursor = Readonly<{
  segment: number;
  progress: number;
  direction: 1 | -1;
}>;

/** Advance along an open route and reverse at its endpoints without a shortcut. */
export function advanceAmbientTrafficRoute(
  route: readonly WorldRoadPoint[],
  cursor: AmbientTrafficRouteCursor,
  distanceM: number
): AmbientTrafficRouteCursor {
  if (route.length < 2 ||
      route.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.z)) ||
      !Number.isInteger(cursor.segment) || cursor.segment < 0 || cursor.segment >= route.length - 1 ||
      !Number.isFinite(cursor.progress) || cursor.progress < 0 || cursor.progress > 1 ||
      (cursor.direction !== 1 && cursor.direction !== -1) ||
      !Number.isFinite(distanceM) || distanceM < 0 ||
      route.slice(1).some((point, index) => Math.hypot(point.x - route[index].x, point.z - route[index].z) <= 1e-6)) {
    throw new Error("Invalid ambient traffic route cursor or movement distance.");
  }
  let segment = cursor.segment;
  let progress = cursor.progress;
  let direction = cursor.direction;
  let remaining = distanceM;
  while (remaining > 1e-8) {
    const a = route[segment];
    const b = route[segment + 1];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const available = (direction === 1 ? 1 - progress : progress) * length;
    if (remaining < available - 1e-8) {
      progress += direction * remaining / length;
      remaining = 0;
    } else {
      remaining = Math.max(0, remaining - available);
      if (direction === 1) {
        progress = 1;
        if (segment === route.length - 2) direction = -1;
        else { segment += 1; progress = 0; }
      } else {
        progress = 0;
        if (segment === 0) direction = 1;
        else { segment -= 1; progress = 1; }
      }
    }
  }
  return { segment, progress, direction };
}

/**
 * Sample an open ambient route. Interior corners are rounded with quadratic
 * fillets; endpoints remain endpoints so traffic can reverse there safely.
 */
export function sampleAmbientTrafficRoute(
  route: readonly WorldRoadPoint[],
  subdivisionsPerSegment = 8
): readonly WorldRoadPoint[] {
  if (route.length < 2 ||
      !Number.isInteger(subdivisionsPerSegment) ||
      subdivisionsPerSegment < 2 ||
      route.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.z)) ||
      route.slice(1).some((point, index) => Math.hypot(point.x - route[index].x, point.z - route[index].z) <= 1e-6)) {
    throw new Error("Ambient traffic smoothing requires a finite open route with non-zero segments.");
  }
  const sampled: WorldRoadPoint[] = [route[0]];
  let current = route[0];
  for (let index = 1; index < route.length - 1; index += 1) {
    const previous = route[index - 1];
    const corner = route[index];
    const next = route[index + 1];
    const incomingLength = Math.hypot(corner.x - previous.x, corner.z - previous.z);
    const outgoingLength = Math.hypot(next.x - corner.x, next.z - corner.z);
    const cut = Math.min(20, incomingLength * 0.2, outgoingLength * 0.2);
    const approach = {
      x: corner.x - (corner.x - previous.x) / incomingLength * cut,
      z: corner.z - (corner.z - previous.z) / incomingLength * cut
    };
    const departure = {
      x: corner.x + (next.x - corner.x) / outgoingLength * cut,
      z: corner.z + (next.z - corner.z) / outgoingLength * cut
    };
    for (let step = 1; step <= subdivisionsPerSegment; step += 1) {
      const t = step / subdivisionsPerSegment;
      sampled.push({ x: current.x + (approach.x - current.x) * t, z: current.z + (approach.z - current.z) * t });
    }
    for (let step = 1; step <= subdivisionsPerSegment; step += 1) {
      const t = step / subdivisionsPerSegment;
      const inverse = 1 - t;
      sampled.push({
        x: inverse * inverse * approach.x + 2 * inverse * t * corner.x + t * t * departure.x,
        z: inverse * inverse * approach.z + 2 * inverse * t * corner.z + t * t * departure.z
      });
    }
    current = departure;
  }
  const endpoint = route[route.length - 1];
  for (let step = 1; step <= subdivisionsPerSegment; step += 1) {
    const t = step / subdivisionsPerSegment;
    sampled.push({ x: current.x + (endpoint.x - current.x) * t, z: current.z + (endpoint.z - current.z) * t });
  }
  return sampled;
}

export type AmbientTrafficNearbyVehicle = Readonly<{
  x: number;
  z: number;
  headingX: number;
  headingZ: number;
  lengthM: number;
}>;

/**
 * Reduce speed for a vehicle directly ahead in the same lane. Vehicles in
 * opposing lanes or travelling in the opposite direction are not obstacles
 * for this simple local spacing model.
 */
export function getAmbientTrafficSpeedFactor(
  position: WorldRoadPoint,
  heading: WorldRoadPoint,
  vehicleLengthM: number,
  nearbyVehicles: readonly AmbientTrafficNearbyVehicle[],
  laneToleranceM = 2.6,
  comfortableGapM = 10,
  emergencyGapM = 1
): number {
  const headingLength = Math.hypot(heading.x, heading.z);
  if (![position.x, position.z, heading.x, heading.z, vehicleLengthM, laneToleranceM, comfortableGapM, emergencyGapM].every(Number.isFinite) ||
      headingLength <= 1e-6 || vehicleLengthM <= 0 || laneToleranceM <= 0 ||
      comfortableGapM <= emergencyGapM || emergencyGapM < 0 ||
      nearbyVehicles.some((vehicle) => ![vehicle.x, vehicle.z, vehicle.headingX, vehicle.headingZ, vehicle.lengthM].every(Number.isFinite) ||
        Math.hypot(vehicle.headingX, vehicle.headingZ) <= 1e-6 || vehicle.lengthM <= 0)) {
    throw new Error("Invalid ambient traffic spacing input.");
  }
  const forwardX = heading.x / headingLength;
  const forwardZ = heading.z / headingLength;
  let speedFactor = 1;
  for (const vehicle of nearbyVehicles) {
    const otherHeadingLength = Math.hypot(vehicle.headingX, vehicle.headingZ);
    const otherForwardX = vehicle.headingX / otherHeadingLength;
    const otherForwardZ = vehicle.headingZ / otherHeadingLength;
    const directionAlignment = forwardX * otherForwardX + forwardZ * otherForwardZ;
    if (directionAlignment < 0.8) continue;

    const dx = vehicle.x - position.x;
    const dz = vehicle.z - position.z;
    const longitudinalDistance = dx * forwardX + dz * forwardZ;
    if (longitudinalDistance <= 0) continue;
    const lateralDistance = Math.abs(dx * -forwardZ + dz * forwardX);
    if (lateralDistance > laneToleranceM) continue;

    const bumperGap = longitudinalDistance - (vehicleLengthM + vehicle.lengthM) * 0.5;
    const factor = Math.max(0, Math.min(1,
      (bumperGap - emergencyGapM) / (comfortableGapM - emergencyGapM)));
    speedFactor = Math.min(speedFactor, factor);
    if (speedFactor === 0) break;
  }
  return speedFactor;
}

/** Offset a vehicle from a route centreline using its travel-direction normal. */
export function getAmbientTrafficLanePosition(
  centrelinePosition: WorldRoadPoint,
  heading: WorldRoadPoint,
  laneOffsetM: number
): WorldRoadPoint {
  const headingLength = Math.hypot(heading.x, heading.z);
  if (![centrelinePosition.x, centrelinePosition.z, heading.x, heading.z, laneOffsetM].every(Number.isFinite) ||
      headingLength <= 1e-6) {
    throw new Error("Invalid ambient traffic lane position input.");
  }
  return {
    x: centrelinePosition.x + heading.z / headingLength * laneOffsetM,
    z: centrelinePosition.z - heading.x / headingLength * laneOffsetM
  };
}
