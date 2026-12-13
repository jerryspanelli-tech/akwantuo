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

## Asset recovery and preview harness — 2026-12-13

- Recovered the exact Revision 41 GLB from the separate studio project; original size: 16,069,108 bytes.
- Created a lossless-detail optimization pass (no geometry simplification): 1,716 meshes / 115 materials became 128 meshes / 78 materials. Meshopt-compressed GLB size: 1,920,152 bytes. No image textures are embedded.
- Stored the optimized GLB in the existing separate map project's asset folder. The game loader references its durable CloudFront asset URL; the original export remains preserved separately.
- Added `accraRevision41Asset.ts` and `accraRevision41Config.ts`, a standalone PlayCanvas preview page at `/accra-revision41-preview.html`, and a regression test command `npm run test:accra-revision41`.
- Verification completed locally: the GLB responds successfully, parses as glTF 2.0, contains at most 150 meshes and 100 materials, and the PlayCanvas preview reports `MAP LOADED`. Game TypeScript typecheck passes.
- Preview inspection shows the scene is a broad schematic city layout with substantial open ground and sparse 3D clusters at the current full-map camera scale. This must be evaluated against the intended playable-world quality before cutover.
- The active PlayCanvas game still uses the old map. No map cutover or deletion has occurred. Coordinate alignment remains unresolved: Revision 41 spans approximately 2,825 × 2,171 metres, while the old game world uses 21,000 × 13,500 units. Spawn, road graph, traffic, pedestrian routes, collisions, missions and minimap must be reconciled before replacing the old map.

## Revision 41 navigation extraction — 2026-12-13

- Extracted 60 sampled road centreline paths (772 points) from the Blender collections `03_ROADS`, `14_REGIONAL_ROAD_NETWORK`, `15_DISTRICT_ACCESS_NETWORK`, `21_ROAD_NETWORK_CONNECTORS` and `24_LANDMARK_ACCESS_ROADS`.
- Coordinates are converted from Blender XY ground-plane coordinates to centered PlayCanvas X/Z coordinates using the measured Revision 41 bounds.
- Added ten district anchors derived from the actual building clusters and four signalized crossing anchors (Dzorwulu/Airport Link, Nima Commercial Loop, Osu Commercial Loop and East Legon West–East Spine).
- Added `apps/game/src/world/accraRevision41Layout.ts` with the extracted road paths, widths, district anchors, map bounds and crossing locations.
- Expanded `npm run test:accra-revision41`: five checks now pass, including unique road IDs, valid path lengths and widths, all points/anchors inside map bounds, and every signalized crossing within 8 metres of an extracted road centreline.
- The new road data is not yet wired into traffic, pedestrian, collision, mission or minimap systems. The old map remains active until those systems are migrated and verified.


## Runtime cutover wiring audit — 2026-12-13

A fresh source inspection confirms the migration is still a preparation branch, not an active map replacement:

- `apps/game/src/playcanvas/accraRevision41Asset.ts` exists and defines a PlayCanvas container loader for the optimized GLB.
- `apps/game/src/playcanvas/accraRevision41Config.ts` exists and defines the stable CloudFront asset URL, measured GLB bounds, centering offset and initial spawn coordinates.
- `apps/game/src/world/accraRevision41Layout.ts` exists and contains the extracted Revision 41 road paths, district anchors and signalized crossings.
- **The active boot path has not been switched:** `apps/game/src/playcanvas/main.ts` still imports `createGreaterAccraWorld` from `./world` and calls `createGreaterAccraWorld(app)`. It does not import or call `loadAccraRevision41Map`, and does not yet use the Revision 41 road layout.
- Therefore the current playable game still creates the legacy procedural map. The loader/config/layout files are preparatory only; they do not prove the replacement map is visible in the live game.

Next implementation gate: wire Revision 41 into a separate test boot path first, verify the model's rendered orientation, elevation, scale and actual road alignment, then connect gameplay systems. Keep the existing production boot path untouched until the new path passes desktop and iPhone checks. Only then perform the already-approved full map cutover and remove old map generation.
