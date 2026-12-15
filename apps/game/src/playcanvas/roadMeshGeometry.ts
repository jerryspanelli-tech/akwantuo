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

export type OSMRoadMarkingSet = Readonly<{
  yellowCentre: readonly OSMRoadSegment[];
  whiteCentre: readonly OSMRoadSegment[];
  whiteEdges: readonly OSMRoadSegment[];
}>;

/** Generate simple painted markings for major roads only; local streets stay unmarked. */
export function buildRoadMarkingSegments(
  roads: readonly (OSMRoadSegment & Readonly<{ highway: string; oneway?: string | null }>)[],
  dashLength = 5,
  dashGap = 8
): OSMRoadMarkingSet {
  const markedHighways = new Set([
    "motorway", "motorway_link", "trunk", "trunk_link",
    "primary", "primary_link", "secondary", "secondary_link",
    "tertiary", "tertiary_link"
  ]);
  const yellowCentre: OSMRoadSegment[] = [];
  const whiteCentre: OSMRoadSegment[] = [];
  const whiteEdges: OSMRoadSegment[] = [];

  for (const road of roads) {
    if (!markedHighways.has(road.highway)) continue;
    const centreSegments: Array<readonly [number, number, number, number]> = [];
    const edgeSegments: Array<readonly [number, number, number, number]> = [];
    for (const [ax, az, bx, bz] of road.segments) {
      const dx = bx - ax, dz = bz - az;
      const length = Math.hypot(dx, dz);
      if (length < 0.05) continue;
      const ux = dx / length, uz = dz / length;
      const nx = -uz, nz = ux;
      for (let start = 0; start < length; start += dashLength + dashGap) {
        const end = Math.min(length, start + dashLength);
        centreSegments.push([
          ax + ux * start, az + uz * start,
          ax + ux * end, az + uz * end
        ]);
      }
      const edgeOffset = Math.max(0.5, road.width / 2 - 0.45);
      for (const side of [-1, 1]) {
        const ox = nx * edgeOffset * side, oz = nz * edgeOffset * side;
        edgeSegments.push([ax + ox, az + oz, bx + ox, bz + oz]);
      }
    }
    if (centreSegments.length) {
      (road.oneway === "yes" ? whiteCentre : yellowCentre).push({
        width: 0.18, segments: centreSegments
      });
    }
    if (edgeSegments.length) whiteEdges.push({ width: 0.12, segments: edgeSegments });
  }

  return { yellowCentre, whiteCentre, whiteEdges };
}
