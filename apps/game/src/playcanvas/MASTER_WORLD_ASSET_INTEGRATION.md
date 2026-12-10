# AKWANTUO Master World GLB integration

## Source asset audit

The supplied `preview 2.glb` is a glTF 2.0 binary scene export.

- File size: 54,246,176 bytes
- SHA-256: `399d987131adb5b406e044a5bc90a1d3131dc6fa73fdd6f275bd6112be439f97`
- 4,325 nodes, 3,996 meshes and 4,124 triangle primitives
- 1,469,213 position vertices and 3,891,294 indices
- 307 materials, no embedded images or textures
- 130 animation clips, 334 animation channels and 4 skins
- Required extension: `KHR_lights_punctual`
- Used material extensions: transmission, emissive strength, IOR and sheen

The scene contains authored districts and landmarks, including the University of Ghana campus (467 `UG_*` nodes), Kotoka airport (107 `ACCRA_AIRPORT_*` nodes), Accra stadium (79 `ACC_STADIUM_*` nodes), Makola (129 `MAKOLA_*` nodes), coastal/island assets, branded retail, hospitality and vehicle-related assets.

A reproducible local audit utility is available at `scripts/audit-master-world.mjs`:

```sh
node scripts/audit-master-world.mjs "/path/to/preview 2.glb"
```

The checked-in summary is `masterWorldAssetManifest.json`. The uploaded file's size and SHA-256 were independently rechecked against that manifest.

## Scene hierarchy and streaming readiness

The exported scene is structurally very flat: 4,079 of 4,325 nodes (94.31%) are top-level, with only 82 nodes owning children. The maximum hierarchy depth is 7. Most building, road, prop and landmark meshes are therefore not grouped beneath district parent entities.

Consequences:

- Parent-level enable/disable cannot reliably stream a whole district in this export.
- Prefix-based naming is useful for inventory, but names alone do not prove spatial ownership. Some prefixes identify asset types or brands rather than geographic districts.
- Proper district streaming needs a spatial manifest derived from each node's transformed bounds, then authored district ownership for cross-district assets.
- Character rigs, animated traffic and vehicles must be separated from static district geometry without losing their skins, animation channels or parent transforms.

The audit script now reports structural roots, hierarchy depth and top-level name-prefix counts, and warns when the hierarchy is too flat for parent-based streaming.

## Coordinate contract — corrected after geometry inspection

The source bounds are approximately 2,279.25 units wide, 1,563.20 units deep and 134 units high. The legacy Greater Accra map spans 21,000 by 13,500 units. Filling that legacy extent with X/Z scale 8.636 while leaving Y at 1 would stretch every building and road horizontally without scaling its height.

That earlier fit-to-map transform has been withdrawn. `masterWorldTransform.ts` now uses a uniform 1:1 scale and places the compact authored scene near the legacy map centre for isolated preview only. The resulting region occupies approximately X=1,360–3,640 and Z=968–2,532 in legacy map coordinates.

This placement is not proof that the authored landmarks match the legacy map anchors. The GLB is a compact, deliberately composed region, while the old road graph represents a much wider stylised Greater Accra layout. Their landmark spacing, road network, player spawn and minimap must be reconciled as a separate design/integration task. Do not claim the full Greater Accra map has been replaced.

## Runtime loader and preview culling

`masterWorldAsset.ts` uses PlayCanvas' registered `container` loader and `instantiateRenderEntity()`, parents the scene beneath the measured uniform transform, counts visible render mesh instances and exposes DOM diagnostics:

- `data-akwantuo-master-world=loaded|failed`
- `data-akwantuo-master-world-meshes=<count>`
- `data-akwantuo-master-world-performance=over-budget|within-budget`

The optional `masterWorldVisibility.ts` controller applies camera-distance culling to mesh-instance bounding spheres with hysteresis. It updates four times per second by default and exposes visible/culled counts for QA. It must be explicitly attached to the instantiated render entity and the active camera.

Example after the scene is loaded:

```ts
const culling = createMasterWorldDistanceCulling(app, loaded.renderEntity, camera, {
  maxDistance: 1100,
  hysteresis: 120,
  updateInterval: 0.25
});

// On scene teardown:
culling.destroy();
```

This is a render submission optimisation only. It does not unload GLB data, reduce the initial 54 MB download, release GPU buffers, replace LODs, or provide collision streaming. It must not be used to decide whether gameplay collision or interactions exist.

The loader is not automatically invoked. The project still needs a durable, public HTTPS asset URL before the browser can request the GLB. Do not commit a temporary signed URL or embed the 54 MB binary as base64 in source control.

The PlayCanvas runtime's glTF importer supports `KHR_lights_punctual` and `KHR_materials_*` extensions, including transmission and sheen. The project is pinned to PlayCanvas 2.24.1. Verify the exact material appearance in the actual browser preview before activation.

## Activation gates

Before replacing the procedural scene:

1. Put the exact uploaded GLB in durable object storage/CDN with CORS enabled for the game origin.
2. Verify the hosted object returns the same 54,246,176-byte file and a GLB-compatible content type.
3. Load it in a separate preview mode and visually compare its shoreline, roads, landmarks and spawn alignment.
4. Generate a spatial bounds manifest for all static nodes, then assign them to authored district chunks. Keep dynamic actors/vehicles/traffic in separate groups.
5. Merge static geometry by material where safe, create LODs and split the world into streamable chunks. The current 4,124 primitives exceed the 2,500-mesh preview budget.
6. Profile first load, GPU memory, draw calls and frame time on desktop and older iPhones. Distance culling alone is not a memory optimisation.
7. Preserve the 130 animation clips and 4 skins when preparing character-specific asset splits.
8. Rebuild collision/navigation from authored road and building metadata. GLB render meshes alone are not authoritative gameplay collision.
9. Reconcile the compact GLB coordinate system with the chosen playable map, player/vehicle spawns and minimap. Only then disable procedural visual layers while retaining gameplay services.

Until these gates pass, keep the existing procedural world as the playable fallback. No main-branch merge or production deployment is implied by this integration work.
