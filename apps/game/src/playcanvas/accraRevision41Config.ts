/** Stable, public project asset. The original studio export is retained separately. */
export const ACCRA_REVISION_41_ASSET_URL =
  "https://d2ol7oe51mr4n9.cloudfront.net/user_3N7f1eVvg4kZjzg1caFz3EyXTz7/0713e7a5-4d99-4390-9888-8d8b77028bbf.glb?download=akwantuo-accra-revision41-optimized.glb";

/** Measured from the optimized GLB's POSITION accessors, in glTF metres (Y up). */
export const ACCRA_REVISION_41_MAP_BOUNDS = {
  minX: -975.06,
  maxX: 1850,
  minZ: -1550,
  maxZ: 621,
  width: 2825.06,
  depth: 2171
} as const;

export function getAccraRevision41CenteringOffset() {
  return {
    x: -Number(((ACCRA_REVISION_41_MAP_BOUNDS.minX + ACCRA_REVISION_41_MAP_BOUNDS.maxX) / 2).toFixed(2)),
    y: 0,
    z: -Number(((ACCRA_REVISION_41_MAP_BOUNDS.minZ + ACCRA_REVISION_41_MAP_BOUNDS.maxZ) / 2).toFixed(2))
  };
}

export const ACCRA_REVISION_41_PLAYER_SPAWN = { x: -300, z: 665 } as const;
export const ACCRA_REVISION_41_TAXI_SPAWN = { x: -275, z: 640 } as const;
