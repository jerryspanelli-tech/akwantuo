# AKWANTUO — Accra revision 41 world replacement

Status: migration branch / audit record. This is not a completed runtime import.

## Source of truth

- New map project: `AKWANTUO — Accra 2D City Map (Separate Build)`
- Project ID: `d608fe1a-0022-459b-b28f-195d932b3531`
- Committed source revision: `41`
- GLB size reported by the scene service: 16,069,108 bytes
- Scene object count: 1,735
- Source scene footprint: X -975..1850, Y -621..1550 (Blender XY ground plane, Z elevation)
- Ground-plane footprint: 2,825 × 2,171 scene units
- Includes Accra district zones and landmarks, Tema port/industrial/community areas, Akosombo/Volta countryside, road networks, crossings, city blocks, Labadi beach and streetlights.

## Existing PlayCanvas map to retire

The current PlayCanvas map is procedurally created by `apps/game/src/playcanvas/world.ts`. It uses `GREATER_ACCRA_MAP_EXTENT` from `apps/game/src/world/greaterAccraLayout.ts` (21,000 × 13,500 game units), then streams its generated district visuals through `apps/game/src/playcanvas/roadStreaming.ts`.

The old Babylon.js world generators under `apps/game/src/world/greaterAccraPlayableWorld.ts` and related files are legacy code paths; do not confuse them with the active PlayCanvas map. Remove or archive them only after checking all imports and build entrypoints.

## Coordinate and gameplay migration

The new source uses Blender XY for the ground plane and Blender Z for elevation. PlayCanvas is Y-up, so the GLB import transform must be inspected in the browser before mapping player/game coordinates. Do not assume a simple axis swap or apply a guessed uniform scale.

The existing PlayCanvas map extent (21,000 × 13,500) is much larger than the new scene footprint (2,825 × 2,171). Rebase all gameplay coordinates to named anchors in revision 41 rather than allowing old coordinates to place the player, vehicles, traffic, pedestrians, missions or map HUD off-world.

Coordinate-dependent modules found during audit include:
- `apps/game/src/playcanvas/main.ts`
- `apps/game/src/playcanvas/world.ts`
- `apps/game/src/playcanvas/roadStreaming.ts`
- `apps/game/src/playcanvas/worldMapHud.ts`
- `apps/game/src/world/greaterAccraLayout.ts`
- `apps/game/src/world/greaterAccraLandmarkData.ts`
- `apps/game/src/world/roadNetwork.ts`
- `apps/game/src/world/roadNavigation.ts`
- `apps/game/src/world/railNetwork.ts`
- `apps/game/src/world/junctionLayouts.ts`
- `apps/game/src/world/railRoadCrossings.ts`
- `apps/game/src/world/transportSmokeChecks.ts`
- `apps/game/src/greaterAccraTransportPreview.ts`

## Required cutover sequence

1. Put the exact revision-41 GLB in stable, versioned application asset storage. Do not use a short-lived signed download URL in production.
2. Load the GLB through PlayCanvas' supported container/GLB asset pipeline; verify axes, scale, ground contact, materials and mobile memory.
3. Build collision/navigation metadata from the new road and landmark geometry or an explicit companion manifest. Keep visual mesh and gameplay collision separate.
4. Rebase spawn points, taxi/vehicle routes, traffic lights, pedestrian crossings, interactables, mission anchors and minimap bounds to the new map.
5. Switch the PlayCanvas boot path to the new map and assert that the legacy procedural map is not created.
6. Run desktop and iPhone browser tests for load, player movement, collisions, driving, traffic, pedestrians, map HUD and reload.
7. Only after the new world passes those checks, delete the old PlayCanvas map generator and unused old-map data. Preserve reusable gameplay systems and the protected studio master project.

## Safety invariant

Never remove the active old map before the revision-41 asset is stably available in the app and the replacement has passed the runtime smoke tests. Never edit the protected `AKWANTUO — Master Open World` studio project.
