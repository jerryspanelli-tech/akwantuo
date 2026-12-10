/**
 * Coordinate contract for the AKWANTUO Master Open World GLB.
 *
 * The source GLB is authored in its own local coordinate system. This maps
 * its horizontal bounds into the existing Greater Accra playable footprint
 * without changing the existing road graph, spawn locations or minimap
 * coordinate system. Y is deliberately not scaled.
 */
export const MASTER_WORLD_SOURCE_BOUNDS = {
  minX: -1270,
  maxX: 1009.25000026,
  minY: -15,
  maxY: 119,
  minZ: -940,
  maxZ: 623.20000005
} as const;

export const MASTER_WORLD_TARGET_BOUNDS = {
  minX: -8000,
  maxX: 13000,
  minZ: -5000,
  maxZ: 8500
} as const;

const sourceWidth = MASTER_WORLD_SOURCE_BOUNDS.maxX - MASTER_WORLD_SOURCE_BOUNDS.minX;
const sourceDepth = MASTER_WORLD_SOURCE_BOUNDS.maxZ - MASTER_WORLD_SOURCE_BOUNDS.minZ;
const targetWidth = MASTER_WORLD_TARGET_BOUNDS.maxX - MASTER_WORLD_TARGET_BOUNDS.minX;
const targetDepth = MASTER_WORLD_TARGET_BOUNDS.maxZ - MASTER_WORLD_TARGET_BOUNDS.minZ;

export const MASTER_WORLD_HORIZONTAL_SCALE = Math.min(
  targetWidth / sourceWidth,
  targetDepth / sourceDepth
);

export const MASTER_WORLD_SOURCE_CENTER = {
  x: (MASTER_WORLD_SOURCE_BOUNDS.minX + MASTER_WORLD_SOURCE_BOUNDS.maxX) / 2,
  z: (MASTER_WORLD_SOURCE_BOUNDS.minZ + MASTER_WORLD_SOURCE_BOUNDS.maxZ) / 2
} as const;

export const MASTER_WORLD_TARGET_CENTER = {
  x: (MASTER_WORLD_TARGET_BOUNDS.minX + MASTER_WORLD_TARGET_BOUNDS.maxX) / 2,
  z: (MASTER_WORLD_TARGET_BOUNDS.minZ + MASTER_WORLD_TARGET_BOUNDS.maxZ) / 2
} as const;

/** Convert a point in the exported GLB's X/Z space into game-world metres. */
export function masterWorldToGamePoint(point: Readonly<{ x: number; z: number }>) {
  return {
    x: (point.x - MASTER_WORLD_SOURCE_CENTER.x) * MASTER_WORLD_HORIZONTAL_SCALE +
      MASTER_WORLD_TARGET_CENTER.x,
    z: (point.z - MASTER_WORLD_SOURCE_CENTER.z) * MASTER_WORLD_HORIZONTAL_SCALE +
      MASTER_WORLD_TARGET_CENTER.z
  };
}

/**
 * Parent transform for a PlayCanvas entity containing the unmodified GLB.
 * The vertical offset places the source's lowest bound at the existing
 * ground plane (-0.22); vertical scale remains 1 to preserve building heights.
 */
export const MASTER_WORLD_PARENT_TRANSFORM = {
  x: MASTER_WORLD_TARGET_CENTER.x - MASTER_WORLD_SOURCE_CENTER.x * MASTER_WORLD_HORIZONTAL_SCALE,
  y: -0.22 - MASTER_WORLD_SOURCE_BOUNDS.minY,
  z: MASTER_WORLD_TARGET_CENTER.z - MASTER_WORLD_SOURCE_CENTER.z * MASTER_WORLD_HORIZONTAL_SCALE,
  scaleX: MASTER_WORLD_HORIZONTAL_SCALE,
  scaleY: 1,
  scaleZ: MASTER_WORLD_HORIZONTAL_SCALE
} as const;

/** Bounds after transformation, useful for import-time assertions and QA. */
export const MASTER_WORLD_EXPECTED_GAME_BOUNDS = {
  minX: masterWorldToGamePoint({ x: MASTER_WORLD_SOURCE_BOUNDS.minX, z: 0 }).x,
  maxX: masterWorldToGamePoint({ x: MASTER_WORLD_SOURCE_BOUNDS.maxX, z: 0 }).x,
  minZ: masterWorldToGamePoint({ x: 0, z: MASTER_WORLD_SOURCE_BOUNDS.minZ }).z,
  maxZ: masterWorldToGamePoint({ x: 0, z: MASTER_WORLD_SOURCE_BOUNDS.maxZ }).z
} as const;

export function isMasterWorldTransformValid(): boolean {
  const values = [
    MASTER_WORLD_HORIZONTAL_SCALE,
    MASTER_WORLD_PARENT_TRANSFORM.x,
    MASTER_WORLD_PARENT_TRANSFORM.y,
    MASTER_WORLD_PARENT_TRANSFORM.z,
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.minX,
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.maxX,
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.minZ,
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.maxZ
  ];
  const finite = values.every(Number.isFinite);
  const fits = MASTER_WORLD_EXPECTED_GAME_BOUNDS.minX >= MASTER_WORLD_TARGET_BOUNDS.minX &&
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.maxX <= MASTER_WORLD_TARGET_BOUNDS.maxX &&
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.minZ >= MASTER_WORLD_TARGET_BOUNDS.minZ &&
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.maxZ <= MASTER_WORLD_TARGET_BOUNDS.maxZ;
  return finite && MASTER_WORLD_HORIZONTAL_SCALE > 0 && fits;
}
