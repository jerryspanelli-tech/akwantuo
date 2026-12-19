export type RoadGeometryPoint = Readonly<{ x: number; z: number }>;

export type RoadRibbonGeometry = Readonly<{
  sampledPoints: readonly RoadGeometryPoint[];
  positions: number[];
  indices: number[];
}>;

const distance = (a: RoadGeometryPoint, b: RoadGeometryPoint) =>
  Math.hypot(b.x - a.x, b.z - a.z);

function catmullRom(p0: RoadGeometryPoint, p1: RoadGeometryPoint,
  p2: RoadGeometryPoint, p3: RoadGeometryPoint, t: number): RoadGeometryPoint {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    z: 0.5 * (2 * p1.z + (-p0.z + p2.z) * t +
      (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
      (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3)
  };
}

/** Samples authored road control points into one smooth, endpoint-preserving centreline. */
export function sampleRoadCenterline(
  controlPoints: readonly RoadGeometryPoint[], maxSpacingM = 4
): RoadGeometryPoint[] {
  if (controlPoints.length < 2) throw new Error("Road centerline requires at least two points");
  if (!(maxSpacingM > 0) || !Number.isFinite(maxSpacingM)) {
    throw new Error("Road sample spacing must be positive");
  }
  const points = controlPoints.filter((point, index) =>
    index === 0 || distance(point, controlPoints[index - 1]) > 0.001);
  if (points.length < 2) throw new Error("Road centerline requires two distinct points");

  const sampled: RoadGeometryPoint[] = [points[0]];
  for (let index = 0; index < points.length - 1; index++) {
    const p1 = points[index], p2 = points[index + 1];
    const p0 = points[Math.max(0, index - 1)];
    const p3 = points[Math.min(points.length - 1, index + 2)];
    const steps = Math.max(1, Math.ceil(distance(p1, p2) / maxSpacingM) * 4);
    for (let step = 1; step <= steps; step++) {
      const point = catmullRom(p0, p1, p2, p3, step / steps);
      if (distance(sampled[sampled.length - 1], point) > 0.001) sampled.push(point);
    }
  }
  sampled[sampled.length - 1] = points[points.length - 1];
  return sampled;
}

/** Creates a continuous ribbon with two vertices per station and shared triangle edges. */
export function buildRoadRibbonGeometry(
  controlPoints: readonly RoadGeometryPoint[], widthM: number, maxSpacingM = 4
): RoadRibbonGeometry {
  if (!(widthM > 0) || !Number.isFinite(widthM)) throw new Error("Road width must be positive");
  const sampledPoints = sampleRoadCenterline(controlPoints, maxSpacingM);
  const halfWidth = widthM / 2;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let index = 0; index < sampledPoints.length; index++) {
    const previous = sampledPoints[Math.max(0, index - 1)];
    const next = sampledPoints[Math.min(sampledPoints.length - 1, index + 1)];
    let dx = next.x - previous.x, dz = next.z - previous.z;
    const length = Math.hypot(dx, dz);
    if (length < 1e-6) throw new Error("Road centerline contains a degenerate tangent");
    dx /= length;
    dz /= length;
    const nx = -dz, nz = dx;
    const point = sampledPoints[index];
    positions.push(point.x + nx * halfWidth, 0, point.z + nz * halfWidth);
    positions.push(point.x - nx * halfWidth, 0, point.z - nz * halfWidth);
  }

  for (let index = 0; index < sampledPoints.length - 1; index++) {
    const left = index * 2, right = left + 1, nextLeft = left + 2, nextRight = left + 3;
    indices.push(left, nextLeft, right, right, nextLeft, nextRight);
  }

  return { sampledPoints, positions, indices };
}

/** Builds smooth left/right edge-line centrelines offset from the sampled road path. */
export function buildRoadEdgeLinePaths(sampledPoints: readonly RoadGeometryPoint[], offsetM: number): [RoadGeometryPoint[], RoadGeometryPoint[]] {
  if (sampledPoints.length < 2) throw new Error("Road edge lines require at least two points");
  if (!(offsetM > 0) || !Number.isFinite(offsetM)) throw new Error("Road edge offset must be positive");
  const left: RoadGeometryPoint[] = [], right: RoadGeometryPoint[] = [];
  for (let index = 0; index < sampledPoints.length; index++) {
    const previous = sampledPoints[Math.max(0, index - 1)], next = sampledPoints[Math.min(sampledPoints.length - 1, index + 1)];
    const dx = next.x - previous.x, dz = next.z - previous.z, length = Math.hypot(dx, dz);
    if (length < 1e-6) throw new Error("Road edge path contains a degenerate tangent");
    const nx = -dz / length, nz = dx / length, point = sampledPoints[index];
    left.push({ x: point.x + nx * offsetM, z: point.z + nz * offsetM });
    right.push({ x: point.x - nx * offsetM, z: point.z - nz * offsetM });
  }
  return [left, right];
}

/** Places broken centre-line dashes by cumulative distance along the rendered curve. */
export type RoadCenterlineDash = Readonly<{ x: number; z: number; yawDegrees: number }>;

export function buildRoadCenterlineDashes(
  sampledPoints: readonly RoadGeometryPoint[],
  initialOffsetM = 12,
  repeatM = 34,
  dashLengthM = 8
): RoadCenterlineDash[] {
  if (sampledPoints.length < 2) return [];
  if (!(initialOffsetM >= 0) || !(repeatM > 0) || !(dashLengthM > 0) ||
      ![initialOffsetM, repeatM, dashLengthM].every(Number.isFinite) ||
      dashLengthM > repeatM) {
    throw new Error("Road centre-line dash spacing is invalid");
  }
  const cumulative = [0];
  for (let index = 1; index < sampledPoints.length; index++) {
    cumulative.push(cumulative[index - 1] + distance(sampledPoints[index - 1], sampledPoints[index]));
  }
  const totalLength = cumulative[cumulative.length - 1];
  const dashes: RoadCenterlineDash[] = [];
  // Dash targets increase monotonically, so advance through the path only once.
  let index = 1;
  for (let start = initialOffsetM; start + dashLengthM <= totalLength; start += repeatM) {
    const target = start + dashLengthM / 2;
    while (index < cumulative.length - 1 && cumulative[index] < target) index++;
    const a = sampledPoints[index - 1], b = sampledPoints[index];
    const segmentLength = cumulative[index] - cumulative[index - 1];
    if (segmentLength < 1e-6) continue;
    const t = (target - cumulative[index - 1]) / segmentLength;
    const dx = b.x - a.x, dz = b.z - a.z;
    dashes.push({
      x: a.x + dx * t,
      z: a.z + dz * t,
      yawDegrees: Math.atan2(dx, dz) * 180 / Math.PI
    });
  }
  return dashes;
}


export type RoadJunctionArm = Readonly<{
  direction: RoadGeometryPoint;
  widthM: number;
}>;

export type RoadJunction = Readonly<{
  center: RoadGeometryPoint;
  arms: readonly RoadJunctionArm[];
}>;

export type RoadJunctionGeometry = Readonly<{
  positions: number[];
  indices: number[];
}>;

type RoadJunctionPath = Readonly<{
  id: string;
  widthM: number;
  points: readonly RoadGeometryPoint[];
}>;

const cross2 = (a: RoadGeometryPoint, b: RoadGeometryPoint) => a.x * b.z - a.z * b.x;
const dot2 = (a: RoadGeometryPoint, b: RoadGeometryPoint) => a.x * b.x + a.z * b.z;

function addJunctionArms(
  arms: RoadJunctionArm[], direction: RoadGeometryPoint, widthM: number
) {
  const length = Math.hypot(direction.x, direction.z);
  if (length < 1e-6) return;
  const unit = { x: direction.x / length, z: direction.z / length };
  const existing = arms.find(arm => dot2(arm.direction, unit) > 0.985);
  if (existing) return;
  arms.push({ direction: unit, widthM });
}

/** Detects true centreline crossings and shared-node joins between different roads. */
export function findRoadJunctions(paths: readonly RoadJunctionPath[]): RoadJunction[] {
  const found: RoadJunction[] = [];
  // Sample once per road. Index segment bounds so distant roads do not
  // require billions of exact intersection tests during game startup.
  const cellSize = 100;
  const sampled = paths.map(path => sampleRoadCenterline(path.points, 4));
  const cellsFor = (a: RoadGeometryPoint, b: RoadGeometryPoint): string[] => {
    // Match the intersection test's endpoint tolerance on both segments.
    const pad = Math.max(0.001, Math.hypot(b.x - a.x, b.z - a.z) * 0.00002);
    const keys: string[] = [];
    for (let x = Math.floor((Math.min(a.x, b.x) - pad) / cellSize);
      x <= Math.floor((Math.max(a.x, b.x) + pad) / cellSize); x++) {
      for (let z = Math.floor((Math.min(a.z, b.z) - pad) / cellSize);
        z <= Math.floor((Math.max(a.z, b.z) + pad) / cellSize); z++) keys.push(x + ":" + z);
    }
    return keys;
  };
  const indexes = sampled.map(points => {
    const cells = new Map<string, number[]>();
    for (let i = 0; i < points.length - 1; i++) {
      for (const key of cellsFor(points[i], points[i + 1])) {
        const bucket = cells.get(key);
        if (bucket) bucket.push(i); else cells.set(key, [i]);
      }
    }
    return cells;
  });
  for (let first = 0; first < paths.length; first++) {
    for (let second = first + 1; second < paths.length; second++) {
      const roadA = paths[first], roadB = paths[second];
      // Junctions must be detected against the exact smoothed centreline used
      // by buildRoadRibbonGeometry; authored control segments can miss curve
      // crossings or report intersections that disappear after smoothing.
      const sampledA = sampled[first];
      const sampledB = sampled[second];
      for (let aIndex = 0; aIndex < sampledA.length - 1; aIndex++) {
        const a = sampledA[aIndex], b = sampledA[aIndex + 1];
        const r = { x: b.x - a.x, z: b.z - a.z };
        const candidates = new Set<number>();
        for (const key of cellsFor(a, b)) {
          for (const index of indexes[second].get(key) ?? []) candidates.add(index);
        }
        // Preserve the original traversal order for deterministic clustering.
        for (const bIndex of [...candidates].sort((a, b) => a - b)) {
          const c = sampledB[bIndex], d = sampledB[bIndex + 1];
          const s = { x: d.x - c.x, z: d.z - c.z };
          const denominator = cross2(r, s);
          if (Math.abs(denominator) < 1e-6) continue;
          const offset = { x: c.x - a.x, z: c.z - a.z };
          const t = cross2(offset, s) / denominator;
          const u = cross2(offset, r) / denominator;
          if (t < -1e-5 || t > 1.00001 || u < -1e-5 || u > 1.00001) continue;

          const rLength = Math.hypot(r.x, r.z), sLength = Math.hypot(s.x, s.z);
          if (rLength < 1e-6 || sLength < 1e-6) continue;
          const alignment = Math.abs(dot2(r, s) / (rLength * sLength));
          if (alignment > 0.94) continue;

          const center = { x: a.x + r.x * t, z: a.z + r.z * t };
          let junction = found.find(item =>
            Math.hypot(item.center.x - center.x, item.center.z - center.z) < 2
          );
          if (!junction) {
            junction = { center, arms: [] };
            found.push(junction);
          }

          const addSegmentArms = (segment: RoadGeometryPoint, amount: number, at: number, width: number) => {
            if (at > 1e-4) addJunctionArms(junction!.arms as RoadJunctionArm[], { x: -segment.x, z: -segment.z }, width);
            if (at < 0.9999) addJunctionArms(junction!.arms as RoadJunctionArm[], segment, width);
          };
          addSegmentArms(r, rLength, t, roadA.widthM);
          addSegmentArms(s, sLength, u, roadB.widthM);
        }
      }
    }
  }
  return found.filter(junction => junction.arms.length >= 2);
}

/**
 * Builds a single radial boundary around the union of finite road arms. The
 * resulting patch follows a plus/T/crossing footprint instead of a circular
 * blob, covering the scissor-like overlaps while retaining each road's width.
 */
export function buildRoadJunctionGeometry(
  junction: RoadJunction, extensionMarginM = 0.75, angularSteps = 128
): RoadJunctionGeometry {
  if (junction.arms.length < 2) throw new Error("Road junction requires at least two arms");
  if (!(extensionMarginM >= 0) || !Number.isFinite(extensionMarginM)) {
    throw new Error("Junction extension margin must be non-negative");
  }
  if (!Number.isInteger(angularSteps) || angularSteps < 16) {
    throw new Error("Junction boundary requires at least 16 angular steps");
  }
  const positions = [junction.center.x, 0, junction.center.z];
  const boundary: RoadGeometryPoint[] = [];

  for (let step = 0; step < angularSteps; step++) {
    const angle = step / angularSteps * Math.PI * 2;
    const ray = { x: Math.cos(angle), z: Math.sin(angle) };
    let radius = 0;
    for (const arm of junction.arms) {
      const along = dot2(ray, arm.direction);
      // A T-junction has no arm on its closed side, but the through road still
      // occupies its full width there. Keep the perpendicular ray in the arm's
      // cross-section instead of collapsing the apron boundary back to centre.
      if (along < -1e-6) continue;
      const across = Math.abs(cross2(arm.direction, ray));
      // Each arm reaches only as far as the half-width of the crossing road.
      // Using the full widest road width here creates an oversized asphalt blob.
      const crossingWidth = Math.max(0, ...junction.arms
        .filter(other => Math.abs(dot2(arm.direction, other.direction)) < 0.94)
        .map(other => other.widthM));
      const extension = crossingWidth / 2 + extensionMarginM;
      const lengthLimit = along <= 1e-6 ? Number.POSITIVE_INFINITY : extension / along;
      const widthLimit = across < 1e-6 ? Number.POSITIVE_INFINITY : arm.widthM / 2 / across;
      radius = Math.max(radius, Math.min(lengthLimit, widthLimit));
    }
    // Some valid endpoint/shared-node joins have no arm pointing into a
    // portion of the angular sweep. A zero radius would duplicate the fan
    // centre as a boundary vertex and create zero-area triangles (visible as
    // cracks or alternating ground-coloured slivers on mobile GPUs). Keep a
    // conservative central apron at least as wide as the narrowest arm.
    if (!Number.isFinite(radius) || radius < 1e-4) {
      radius = Math.min(...junction.arms.map(arm => arm.widthM / 2));
    }
    boundary.push({
      x: junction.center.x + ray.x * radius,
      z: junction.center.z + ray.z * radius
    });
  }

  for (const point of boundary) positions.push(point.x, 0, point.z);
  const indices: number[] = [];
  for (let index = 0; index < boundary.length; index++) {
    const current = index + 1;
    const next = (index + 1) % boundary.length + 1;
    indices.push(0, next, current);
  }
  return { positions, indices };
}


/** True inside the shared junction apron footprint used by the rendered patch. */
export function isRoadPointWithinJunctionApron(
  point: RoadGeometryPoint,
  junction: RoadJunction,
  marginM = 0
): boolean {
  if (!(marginM >= 0) || !Number.isFinite(marginM)) {
    throw new Error("Junction clearance margin must be non-negative");
  }
  const dx = point.x - junction.center.x, dz = point.z - junction.center.z;
  const distanceFromCenter = Math.hypot(dx, dz);
  if (distanceFromCenter < 1e-6) return true;
  const ray = { x: dx / distanceFromCenter, z: dz / distanceFromCenter };
  let boundaryRadius = 0;
  for (const arm of junction.arms) {
    const along = dot2(ray, arm.direction);
    if (along < -1e-6) continue;
    const across = Math.abs(cross2(arm.direction, ray));
    const crossingWidth = Math.max(0, ...junction.arms
      .filter(other => Math.abs(dot2(arm.direction, other.direction)) < 0.94)
      .map(other => other.widthM));
    const extension = crossingWidth / 2 + marginM;
    const lengthLimit = along <= 1e-6 ? Number.POSITIVE_INFINITY : extension / along;
    const widthLimit = across < 1e-6 ? Number.POSITIVE_INFINITY : arm.widthM / 2 / across;
    boundaryRadius = Math.max(boundaryRadius, Math.min(lengthLimit, widthLimit));
  }
  if (!Number.isFinite(boundaryRadius) || boundaryRadius < 1e-4) {
    boundaryRadius = Math.min(...junction.arms.map(arm => arm.widthM / 2));
  }
  return distanceFromCenter <= boundaryRadius;
}

/** True when a road ribbon segment is covered by the shared junction apron. */
export function isRoadSegmentWithinJunctionClearance(
  a: RoadGeometryPoint,
  b: RoadGeometryPoint,
  junction: RoadJunction,
  marginM = 0
): boolean {
  const midpoint = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  // Remove a complete quad only when both ends are also inside the apron.
  // This prevents trimming a segment across the apron boundary and exposing
  // a hairline gap just outside the shared junction mesh.
  return isRoadPointWithinJunctionApron(a, junction, marginM) &&
    isRoadPointWithinJunctionApron(midpoint, junction, marginM) &&
    isRoadPointWithinJunctionApron(b, junction, marginM);
}

/** True inside the central junction apron, where lane markings and kerbs must stop. */
export function isWithinRoadJunctionClearance(
  point: RoadGeometryPoint, junction: RoadJunction, marginM = 0
): boolean {
  if (!(marginM >= 0) || !Number.isFinite(marginM)) {
    throw new Error("Junction clearance margin must be non-negative");
  }
  const radius = Math.max(0, ...junction.arms.map(arm => arm.widthM / 2)) + marginM;
  return distance(point, junction.center) <= radius;
}
