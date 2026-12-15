export type OSMRoadSegment = Readonly<{
  width: number;
  segments: readonly (readonly [number, number, number, number])[];
}>;

export type RoadMeshGeometry = Readonly<{
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}>;

/**
 * Build a single batched asphalt mesh from all road centreline segments in a
 * streamed chunk. Coordinates are converted to chunk-local space so large
 * Greater Accra world positions retain float precision on mobile GPUs.
 */
export function buildRoadMeshData(
  roads: readonly OSMRoadSegment[],
  y = -0.13,
  origin: Readonly<{ x: number; z: number }> = { x: 0, z: 0 }
): RoadMeshGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (const road of roads) {
    const halfWidth = Math.max(0.1, Math.min(30, road.width)) / 2;
    for (const [ax, az, bx, bz] of road.segments) {
      const dx = bx - ax;
      const dz = bz - az;
      const length = Math.hypot(dx, dz);
      if (!Number.isFinite(length) || length < 0.05) continue;

      const nx = -dz / length;
      const nz = dx / length;
      const base = positions.length / 3;
      const aX = ax - origin.x;
      const aZ = az - origin.z;
      const bX = bx - origin.x;
      const bZ = bz - origin.z;

      // Extend ends slightly so adjacent OSM line segments do not expose
      // hairline terrain gaps at joins after float conversion.
      const extension = Math.min(0.35, length * 0.02);
      const ux = dx / length * extension;
      const uz = dz / length * extension;
      positions.push(
        aX - ux + nx * halfWidth, y, aZ - uz + nz * halfWidth,
        aX - ux - nx * halfWidth, y, aZ - uz - nz * halfWidth,
        bX + ux + nx * halfWidth, y, bZ + uz + nz * halfWidth,
        bX + ux - nx * halfWidth, y, bZ + uz - nz * halfWidth
      );
      normals.push(
        0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0
      );
      indices.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices)
  };
}
