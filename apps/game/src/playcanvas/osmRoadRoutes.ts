import type { OSMRoadTile, OSMRoadTileRoad } from "./osmRoadTileLoader";

export type RoadRoutePoint = Readonly<{ x: number; z: number }>;

function distance(a: RoadRoutePoint, b: RoadRoutePoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function buildContinuousPaths(
  segments: readonly (readonly [number, number, number, number])[]
): RoadRoutePoint[][] {
  const remaining = segments.map((segment) => [
    { x: segment[0], z: segment[1] },
    { x: segment[2], z: segment[3] }
  ] as [RoadRoutePoint, RoadRoutePoint]);
  const paths: RoadRoutePoint[][] = [];

  while (remaining.length) {
    const first = remaining.pop()!;
    const path = [first[0], first[1]];
    let extended = true;
    while (extended) {
      extended = false;
      const tail = path[path.length - 1];
      const head = path[0];
      for (let index = 0; index < remaining.length; index += 1) {
        const [a, b] = remaining[index];
        if (distance(a, tail) < 0.8) {
          path.push(b); remaining.splice(index, 1); extended = true; break;
        }
        if (distance(b, tail) < 0.8) {
          path.push(a); remaining.splice(index, 1); extended = true; break;
        }
        if (distance(b, head) < 0.8) {
          path.unshift(a); remaining.splice(index, 1); extended = true; break;
        }
        if (distance(a, head) < 0.8) {
          path.unshift(b); remaining.splice(index, 1); extended = true; break;
        }
      }
    }
    if (path.length >= 2) paths.push(path);
  }
  return paths;
}

function pathDistance(path: readonly RoadRoutePoint[], target: RoadRoutePoint): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (let index = 1; index < path.length; index += 1) {
    const a = path[index - 1], b = path[index];
    const dx = b.x - a.x, dz = b.z - a.z;
    const lengthSquared = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((target.x - a.x) * dx + (target.z - a.z) * dz) / lengthSquared));
    nearest = Math.min(nearest, distance(target, { x: a.x + dx * t, z: a.z + dz * t }));
  }
  return nearest;
}

/** Finds and stitches the nearest named OSM way from the loaded district tiles. */
export function findNearestOSMRoadPath(
  tiles: readonly OSMRoadTile[],
  name: string,
  target: RoadRoutePoint,
  fallback?: RoadRoutePoint[]
): RoadRoutePoint[] | null {
  const roads = new Map<string, OSMRoadTileRoad>();
  for (const tile of tiles) for (const road of tile.roads) {
    if (road.name !== name) continue;
    const existing = roads.get(road.id);
    roads.set(road.id, existing
      ? { ...existing, segments: [...existing.segments, ...road.segments] }
      : road);
  }

  let bestPath: RoadRoutePoint[] | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const road of roads.values()) {
    for (const path of buildContinuousPaths(road.segments)) {
      const candidateDistance = pathDistance(path, target);
      if (candidateDistance < bestDistance) {
        bestDistance = candidateDistance;
        bestPath = path;
      }
    }
  }
  return bestPath ?? fallback ?? null;
}

/** Places pedestrian routes parallel to a road without walking in its carriageway. */
export function offsetOSMRoadPath(
  path: readonly RoadRoutePoint[],
  offset: number
): RoadRoutePoint[] {
  if (path.length < 2 || !Number.isFinite(offset)) return path.map((point) => ({ ...point }));
  return path.map((point, index) => {
    const previous = path[Math.max(0, index - 1)];
    const next = path[Math.min(path.length - 1, index + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    return { x: point.x + (dz / length) * offset, z: point.z - (dx / length) * offset };
  });
}
