/**
 * Coordinate contract for the AKWANTUO Master Open World GLB.
 *
 * IMPORTANT: the exported scene is a compact, authored 2.28 km x 1.56 km
 * world region. Do not stretch it to fill the legacy 21 km x 13.5 km map:
 * that would make horizontal geometry 8.6x wider while leaving building
 * heights unchanged. Keep a uniform 1:1 world scale for the first preview.
 *
 * The GLB's local X/Z orientation has not been georeferenced against its
 * named landmarks, road network and Gulf water/coastal geometry. Do not infer
 * east/north from this preview placement or add a blind axis flip/rotation.
 *
 * This is a placement transform only. It does not claim that the GLB's
 * landmarks, roads, collision or spawn points are aligned with the legacy
 * Greater Accra road graph. Those systems must be reconciled separately.
 */
export const MASTER_WORLD_SOURCE_BOUNDS = {
  minX: -1270,
  maxX: 1009.25000026,
  minY: -15,
  maxY: 119,
  minZ: -940,
  maxZ: 623.20000005
} as const;

/** Legacy map limits, used only to ensure the preview remains inside the map. */
export const MASTER_WORLD_LEGACY_MAP_BOUNDS = {
  minX: -8000,
  maxX: 13000,
  minZ: -5000,
  maxZ: 8500
} as const;

/** Place the compact GLB region near the centre of the legacy map for preview. */
export const MASTER_WORLD_TARGET_CENTER = {
  x: 2500,
  z: 1750
} as const;

export const MASTER_WORLD_UNIFORM_SCALE = 1;

export const MASTER_WORLD_SOURCE_CENTER = {
  x: (MASTER_WORLD_SOURCE_BOUNDS.minX + MASTER_WORLD_SOURCE_BOUNDS.maxX) / 2,
  z: (MASTER_WORLD_SOURCE_BOUNDS.minZ + MASTER_WORLD_SOURCE_BOUNDS.maxZ) / 2
} as const;

/** Convert a point in the exported GLB's X/Z space into preview world metres. */
export function masterWorldToGamePoint(point: Readonly<{ x: number; z: number }>) {
  return {
    x: (point.x - MASTER_WORLD_SOURCE_CENTER.x) * MASTER_WORLD_UNIFORM_SCALE +
      MASTER_WORLD_TARGET_CENTER.x,
    z: (point.z - MASTER_WORLD_SOURCE_CENTER.z) * MASTER_WORLD_UNIFORM_SCALE +
      MASTER_WORLD_TARGET_CENTER.z
  };
}

/**
 * Parent transform for a PlayCanvas entity containing the unmodified GLB.
 * All three axes use the same scale, preserving authored proportions.
 * The vertical offset places the source's lowest bound at the existing
 * ground plane (-0.22).
 */
export const MASTER_WORLD_PARENT_TRANSFORM = {
  x: MASTER_WORLD_TARGET_CENTER.x - MASTER_WORLD_SOURCE_CENTER.x * MASTER_WORLD_UNIFORM_SCALE,
  y: -0.22 - MASTER_WORLD_SOURCE_BOUNDS.minY,
  z: MASTER_WORLD_TARGET_CENTER.z - MASTER_WORLD_SOURCE_CENTER.z * MASTER_WORLD_UNIFORM_SCALE,
  scaleX: MASTER_WORLD_UNIFORM_SCALE,
  scaleY: MASTER_WORLD_UNIFORM_SCALE,
  scaleZ: MASTER_WORLD_UNIFORM_SCALE
} as const;

/** Bounds after placement, useful for import-time assertions and QA. */
export const MASTER_WORLD_EXPECTED_GAME_BOUNDS = {
  minX: masterWorldToGamePoint({ x: MASTER_WORLD_SOURCE_BOUNDS.minX, z: 0 }).x,
  maxX: masterWorldToGamePoint({ x: MASTER_WORLD_SOURCE_BOUNDS.maxX, z: 0 }).x,
  minZ: masterWorldToGamePoint({ x: 0, z: MASTER_WORLD_SOURCE_BOUNDS.minZ }).z,
  maxZ: masterWorldToGamePoint({ x: 0, z: MASTER_WORLD_SOURCE_BOUNDS.maxZ }).z
} as const;

export function isMasterWorldTransformValid(): boolean {
  const values = [
    MASTER_WORLD_UNIFORM_SCALE,
    MASTER_WORLD_PARENT_TRANSFORM.x,
    MASTER_WORLD_PARENT_TRANSFORM.y,
    MASTER_WORLD_PARENT_TRANSFORM.z,
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.minX,
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.maxX,
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.minZ,
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.maxZ
  ];
  const finite = values.every(Number.isFinite);
  const fits = MASTER_WORLD_EXPECTED_GAME_BOUNDS.minX >= MASTER_WORLD_LEGACY_MAP_BOUNDS.minX &&
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.maxX <= MASTER_WORLD_LEGACY_MAP_BOUNDS.maxX &&
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.minZ >= MASTER_WORLD_LEGACY_MAP_BOUNDS.minZ &&
    MASTER_WORLD_EXPECTED_GAME_BOUNDS.maxZ <= MASTER_WORLD_LEGACY_MAP_BOUNDS.maxZ;
  return finite && MASTER_WORLD_UNIFORM_SCALE > 0 && fits;
}
