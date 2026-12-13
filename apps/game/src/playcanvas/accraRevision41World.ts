import { AppBase } from "playcanvas";
import { ACCRA_REVISION_41_WORLD_BLOCKERS } from "../world/accraRevision41Blockers";
import type { GreaterAccraWorld, WorldBlocker } from "./world";
import { loadAccraRevision41Map } from "./accraRevision41Asset";

export const ACCRA_REVISION_41_PLAYER_SPAWN = { x: -300, z: 665 } as const;
export const ACCRA_REVISION_41_TAXI_SPAWN = { x: -275, z: 640 } as const;

/** Builds the separate Revision 41 world without creating any legacy map geometry. */
export async function createAccraRevision41World(app: AppBase): Promise<GreaterAccraWorld> {
  await loadAccraRevision41Map(app, { castShadows: false });

  const blockers: WorldBlocker[] = ACCRA_REVISION_41_WORLD_BLOCKERS.map(
    ({ id: _id, name: _name, ...footprint }) => footprint
  );

  return {
    blockers,
    // Osu access road: the player and taxi begin on separate, clear road-side positions.
    spawn: { ...ACCRA_REVISION_41_PLAYER_SPAWN },
    taxiSpawn: { ...ACCRA_REVISION_41_TAXI_SPAWN },
    interactables: [],
    districtVisuals: [],
    heroArchitecture: []
  };
}
