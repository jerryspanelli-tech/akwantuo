export type VehicleFootprint = Readonly<{
  x: number;
  z: number;
  radiusM: number;
}>;

function distanceToSegment(point: Readonly<{ x: number; z: number }>, start: Readonly<{ x: number; z: number }>, end: Readonly<{ x: number; z: number }>): number {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared <= 1e-9) return Math.hypot(point.x - start.x, point.z - start.z);
  const amount = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.z - start.z) * dz) / lengthSquared));
  const nearestX = start.x + dx * amount;
  const nearestZ = start.z + dz * amount;
  return Math.hypot(point.x - nearestX, point.z - nearestZ);
}

export function isVehicleFootprintValid(value: VehicleFootprint): boolean {
  return [value.x, value.z, value.radiusM].every(Number.isFinite) && value.radiusM > 0;
}

/**
 * Conservative circular footprint test for the prototype vehicle collision
 * layer. The moving vehicle is swept along its proposed frame segment so a
 * low frame rate cannot skip through another vehicle.
 */
export function isVehiclePathClear(
  movingFrom: VehicleFootprint,
  movingTo: VehicleFootprint,
  stationary: VehicleFootprint
): boolean {
  if (![movingFrom, movingTo, stationary].every(isVehicleFootprintValid)) {
    throw new Error("Invalid vehicle footprint supplied to collision test.");
  }
  const requiredClearance = movingTo.radiusM + stationary.radiusM;
  return distanceToSegment(stationary, movingFrom, movingTo) >= requiredClearance;
}


export type MovementPoint = Readonly<{ x: number; z: number }>;

/**
 * Samples a proposed movement segment so a fast frame cannot tunnel through
 * a thin blocker. Returns the furthest safe sample, or null when the start
 * point is already blocked.
 */
export function findLastSafePathPosition(
  from: MovementPoint,
  to: MovementPoint,
  maxStepM: number,
  isBlocked: (point: MovementPoint) => boolean
): MovementPoint | null {
  if (![from.x, from.z, to.x, to.z, maxStepM].every(Number.isFinite) || maxStepM <= 0) {
    throw new Error("Invalid swept movement path or step size.");
  }
  if (isBlocked(from)) return null;
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(distance / maxStepM));
  let lastSafe = from;
  for (let index = 1; index <= steps; index++) {
    const amount = index / steps;
    const point = {
      x: from.x + (to.x - from.x) * amount,
      z: from.z + (to.z - from.z) * amount
    };
    if (isBlocked(point)) return lastSafe;
    lastSafe = point;
  }
  return lastSafe;
}
