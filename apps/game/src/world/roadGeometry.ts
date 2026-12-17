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
    indices.push(left, right, nextLeft, right, nextRight, nextLeft);
  }
  return { sampledPoints, positions, indices };
}
