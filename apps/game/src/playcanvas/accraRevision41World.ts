import { AppBase } from "playcanvas";
import { ACCRA_REVISION_41_WORLD_BLOCKERS } from "../world/accraRevision41Blockers";
import type { GreaterAccraWorld, WorldBlocker } from "./world";
import { loadAccraRevision41Map } from "./accraRevision41Asset";

/** Builds the separate Revision 41 world without creating any legacy map geometry. */
export async function createAccraRevision41World(app: AppBase): Promise<GreaterAccraWorld> {
  await loadAccraRevision41Map(app, { castShadows: false });

  const blockers: WorldBlocker[] = ACCRA_REVISION_41_WORLD_BLOCKERS.map(
    ({ id: _id, name: _name, ...footprint }) => footprint
  );

  return {
    blockers,
    // Osu access road: the player and taxi begin on separate, clear road-side positions.
    spawn: { x: -300, z: 665 },
    taxiSpawn: { x: -275, z: 640 },
    interactables: [],
    districtVisuals: [],
    heroArchitecture: []
  };
}
