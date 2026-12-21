import { GREATER_ACCRA_MAP_NODES, GREATER_ACCRA_ROAD_PATHS } from "../world/greaterAccraLayout";

export type PedestrianCrossingStripe = Readonly<{
  x: number;
  z: number;
  yaw: number;
  width: number;
  depth: number;
}>;

export type PedestrianCrossingApproach = Readonly<{
  name: string;
  nodeId: string;
  roadSegmentId: string;
  setbackM: number;
  stripeCount?: number;
  stripeSpacingM?: number;
  stripeDepthM?: number;
}>;

function roadWidth(roadId: string): number {
  return roadId.startsWith("n1-tema") ? 23 :
    roadId.startsWith("n1") ? 19 :
    roadId.startsWith("n6") ? 19 :
    roadId.startsWith("n4") ? 17 :
    roadId.includes("spintex") ? 14 :
    roadId.includes("ring-road") ? 13 :
    roadId === "la-beach-road" ? 10 : 12;
}

/**
 * Builds zebra bars perpendicular to the selected road approach. The approach
 * direction is read from the authored road path endpoint, not a world-axis
 * assumption, so angled approaches remain aligned with their carriageway.
 */
export function buildPedestrianCrossing(
  approach: PedestrianCrossingApproach
): PedestrianCrossingStripe[] {
  const node = GREATER_ACCRA_MAP_NODES.find((item) => item.nodeId === approach.nodeId);
  const path = GREATER_ACCRA_ROAD_PATHS.find((item) => item.roadSegmentId === approach.roadSegmentId);
  if (!node || !path || path.points.length < 2 || !Number.isFinite(approach.setbackM) || approach.setbackM < 0) {
    return [];
  }

  const startsAtNode = path.points[0].x === node.x && path.points[0].z === node.z;
  const endsAtNode = path.points[path.points.length - 1].x === node.x &&
    path.points[path.points.length - 1].z === node.z;
  if (startsAtNode === endsAtNode) return [];

  const adjacent = startsAtNode ? path.points[1] : path.points[path.points.length - 2];
  const dx = adjacent.x - node.x;
  const dz = adjacent.z - node.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.001) return [];

  const forwardX = dx / length;
  const forwardZ = dz / length;
  // Local X is rotated onto the road's lateral axis by this yaw.
  const yaw = Math.atan2(forwardX, forwardZ) * 180 / Math.PI;
  const count = Math.max(3, Math.floor(approach.stripeCount ?? 7));
  const spacing = Math.max(1.1, approach.stripeSpacingM ?? 1.7);
  const depth = Math.max(0.45, approach.stripeDepthM ?? 0.9);
  const width = Math.max(5, roadWidth(approach.roadSegmentId) - 1.2);
  const centerX = node.x + forwardX * approach.setbackM;
  const centerZ = node.z + forwardZ * approach.setbackM;

  return Array.from({ length: count }, (_, index) => {
    const along = (index - (count - 1) / 2) * spacing;
    return {
      x: centerX + forwardX * along,
      z: centerZ + forwardZ * along,
      yaw,
      width,
      depth
    };
  });
}

export function isPedestrianCrossingGeometryValid(stripes: readonly PedestrianCrossingStripe[]): boolean {
  return stripes.length >= 3 && stripes.every((stripe) =>
    Number.isFinite(stripe.x) && Number.isFinite(stripe.z) &&
    Number.isFinite(stripe.yaw) && Number.isFinite(stripe.width) &&
    Number.isFinite(stripe.depth) && stripe.width > stripe.depth && stripe.depth > 0
  );
}

export type RoadsideSignalPosition = Readonly<{ x: number; z: number; yaw: number }>;

/** Places signal poles outside the carriageway using the same road-aligned frame. */
export function buildRoadsideSignalPositions(
  approach: PedestrianCrossingApproach,
  setbackM = 10,
  shoulderClearanceM = 1.8
): RoadsideSignalPosition[] {
  const node = GREATER_ACCRA_MAP_NODES.find((item) => item.nodeId === approach.nodeId);
  const path = GREATER_ACCRA_ROAD_PATHS.find((item) => item.roadSegmentId === approach.roadSegmentId);
  if (!node || !path || path.points.length < 2) return [];
  const startsAtNode = path.points[0].x === node.x && path.points[0].z === node.z;
  const endsAtNode = path.points[path.points.length - 1].x === node.x &&
    path.points[path.points.length - 1].z === node.z;
  if (startsAtNode === endsAtNode) return [];
  const adjacent = startsAtNode ? path.points[1] : path.points[path.points.length - 2];
  const dx = adjacent.x - node.x, dz = adjacent.z - node.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.001) return [];
  const forwardX = dx / length, forwardZ = dz / length;
  const lateralX = forwardZ, lateralZ = -forwardX;
  const yaw = Math.atan2(forwardX, forwardZ) * 180 / Math.PI;
  const lateralOffset = roadWidth(approach.roadSegmentId) / 2 + shoulderClearanceM;
  return [-1, 1].map((side) => ({
    x: node.x + forwardX * setbackM + lateralX * side * lateralOffset,
    z: node.z + forwardZ * setbackM + lateralZ * side * lateralOffset,
    yaw
  }));
}
