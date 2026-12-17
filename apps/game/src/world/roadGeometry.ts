export type RoadGeometryPoint = Readonly<{ x: number; z: number }>;

export type RoadRibbonGeometry = Readonly<{
  sampledPoints: readonly RoadGeometryPoint[];
  positions: number[];
  indices: number[];
}>;

const distance = (a: RoadGeometryPoint, b: RoadGeometryPoint) =>
  Math.hypot(b.x - a.x, b.z - a.z);

function catmullRom(
  p0: RoadGeometryPoint, p1: RoadGeometryPoint,
  p2: RoadGeometryPoint, p3: RoadGeometryPoint, t: number
): RoadGeometryPoint {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    z: 0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t +
      (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
      (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3)
  };
}

/** Samples authored road control points into one smooth, endpoint-preserving centreline. */
export function sampleRoadCenterline(
  controlPoints: readonly RoadGeometryPoint[],
  maxSpacingM = 4
): RoadGeometryPoint[] {
  if (controlPoints.length < 2) {
    throw new Error("Road centerline requires at least two points");
  }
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
    const chord = distance(p1, p2);
    const steps = Math.max(1, Math.ceil(chord / maxSpacingM) * 4);
    for (let step = 1; step <= steps; step++) {
      const point = catmullRom(p0, p1, p2, p3, step / steps);
      if (distance(sampled[sampled.length - 1], point) > 0.001) sampled.push(point);
    }
  }
  sampled[sampled.length - 1] = points[points.length - 1];
  return sampled;
}

/** Creates one continuous two-sided road ribbon; adjacent spans share vertices. */
export function buildRoadRibbonGeometry(
  controlPoints: readonly RoadGeometryPoint[],
  widthM: number,
  maxSpacingM = 4
): RoadRibbonGeometry {
  if (!(widthM > 0) || !Number.isFinite(widthM)) {
    throw new Error("Road width must be positive");
  }
  const sampledPoints = sampleRoadCenterline(controlPoints, maxSpacingM);
  const halfWidth = widthM / 2;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let index = 0; index < sampledPoints.length; index++) {
    const previous = sampledPoints[Math.max(0, index - 1)];
    const next = sampledPoints[Math.min(sampledPoints.length - 1, index + 1)];
    let dx = next.x - previous.x;
    let dz = next.z - previous.z;
    const tangentLength = Math.hypot(dx, dz);
    if (tangentLength < 1e-6) {
      dx = 1;
      dz = 0;
    } else {
      dx /= tangentLength;
      dz /= tangentLength;
    }

    // The perpendicular is a miter direction. Limit its scale at tight bends
    // to avoid spikes while retaining a continuous, fixed-width surface.
    let nx = -dz, nz = dx;
    if (index > 0 && index < sampledPoints.length - 1) {
      const before = sampledPoints[index - 1], current = sampledPoints[index], after = sampledPoints[index + 1];
      const t0x = current.x - before.x, t0z = current.z - before.z;
      const t1x = after.x - current.x, t1z = after.z - current.z;
      const l0 = Math.hypot(t0x, t0z) || 1, l1 = Math.hypot(t1x, t1z) || 1;
      const n0x = -t0z / l0, n0z = t0x / l0;
      const n1x = -t1z / l1, n1z = t1x / l1;
      const mx = n0x + n1x, mz = n0z + n1z;
      const ml = Math.hypot(mx, mz);
      if (ml > 1e-5) {
        nx = mx / ml;
        nz = mz / ml;
        const denominator = Math.max(0.25, Math.abs(nx * n1x + nz * n1z));
        const scale = Math.min(halfWidth * 2, halfWidth / denominator);
        positions.push(current.x + nx * scale, 0, current.z + nz * scale);
        positions.push(current.x - nx * scale, 0, current.z - nz * scale);
        continue;
      }
    }
    positions.push(sampledPoints[index].x + nx * halfWidth, 0, sampledPoints[index].z + nz * halfWidth);
    positions.push(sampledPoints[index].x - nx * halfWidth, 0, sampledPoints[index].z - nz * halfWidth);
  }

  for (let index = 0; index < sampledPoints.length - 1; index++) {
    const left = index * 2, right = left + 1;
    const nextLeft = left + 2, nextRight = left + 3;
    indices.push(left, right, nextLeft, right, nextRight, nextLeft);
  }
  return { sampledPoints, positions, indices };
}
