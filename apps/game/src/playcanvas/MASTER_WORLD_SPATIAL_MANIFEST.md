# Master-world spatial manifest

## Purpose

The source GLB's horizontal axes are local X/Z only; geographic north/east orientation is not assumed. See [MASTER_WORLD_COORDINATE_RECONCILIATION.md](./MASTER_WORLD_COORDINATE_RECONCILIATION.md) before changing the preview transform or rebuilding the legacy map.

The supplied master-world GLB is mostly flat at the node level. This generator computes each mesh node's world-space AABB by applying the complete glTF parent transform chain, then indexes the result into X/Z grid cells. It is the groundwork for spatial chunk planning; it does not enable runtime streaming.

## Reproduce the audit

Place the original GLB at the repository root (or supply another path) and run:

```bash
node scripts/build-master-world-spatial-manifest.mjs \
  --input "preview 2.glb" \
  --output apps/game/src/playcanvas/master-world-spatial-manifest.generated.json \
  --cell-size 250 \
  --chunk-size 150 \
  --max-static-nodes-per-chunk 96
```

The script uses only Node built-ins. It validates the GLB 2.0 container, detects multiple parents and hierarchy cycles, reads POSITION accessor min/max (with a FLOAT VEC3 fallback), composes node transforms, transforms all eight local AABB corners, and emits node records plus grid-cell membership. Unsupported accessors are reported as skipped rather than silently assigned incorrect bounds.

## Audit results for the supplied revision 121 GLB

- 4,325 nodes, 3,996 meshes, 4,098 mesh-bearing nodes.
- 70 occupied 250-unit X/Z cells.
- 0 mesh nodes skipped and 0 nodes exceeding the configured cell-coverage limit.
- Global source bounds: X -1,270 to 1,009.25; Y -15 to 119; Z -940 to 623.2.
- The densest cell references 561 mesh nodes. Therefore a cell is only a spatial index, not a suitable one-to-one draw batch or streaming unit.
- Animation audit: 334 channels target 194 unique nodes; 205 mesh nodes are classified animated through direct or ancestor animation channels, leaving 3,893 static-classified nodes before the road/access protection filter.
- Cell density: 4,921 node-to-cell references; 6 cells exceed 300 mesh nodes, 10 exceed 200 and 13 exceed 100. The densest cell contains 561 nodes, which is why static chunk planning uses smaller centroid cells and a hard per-candidate node cap instead of treating each broad spatial cell as one batch.
- Static chunk plan (150-unit X/Z centroid cells, grouped by reviewed semantic ownership and capped at 96 nodes per candidate): 3,893 static mesh nodes are classified; 144 road/access infrastructure nodes are deliberately kept independent, leaving 3,749 static merge candidates. These form 94 spatial/semantic groups and 111 bounded chunk candidates. The largest initial group has 309 nodes and is split into four candidates. The remaining 205 animated mesh nodes are listed separately and never enter static chunk candidates.
- Protected infrastructure inventory: 47 curb nodes, 41 named road-network features, 19 road-surface nodes, 15 road-marking nodes, 14 named access-road features (including driveways/drop-off/local streets), 6 roadside-detail nodes and 2 streetlight groups. These remain separate for future road collision, navigation, traffic and lighting integration.
- Independent grouping estimate for revision 121: the 3,749 static scenery nodes contain 3,803 primitive instances. Grouping by the manifest's material, triangle mode and vertex-layout signature predicts 878 merged primitive batches across the 111 candidates (about 77% fewer static mesh primitives before chunk visibility is considered). This is an offline estimate, not a measured PlayCanvas draw-call count; material passes, transparency and engine behavior can change the runtime result.
- Estimated uncompressed geometry payload for those 111 chunks is approximately 52.7 MB in total (about 0.47 MB average; largest candidate about 3.1 MB, before GLB JSON/headers). This is close to the source GLB's 50.7 MB BIN payload: chunking is for selective loading and fewer mesh primitives, not a meaningful total-size reduction. LODs and geometry compression remain necessary for a mobile-first delivery budget.
## Static GLB chunk export (experimental)

A conservative offline geometry exporter is available at `scripts/export-master-world-static-chunks.mjs`. It consumes the generated spatial manifest and emits one GLB per static candidate. It bakes complete node transforms into vertex data and combines compatible triangle-list primitives:

```bash
node scripts/build-master-world-spatial-manifest.mjs \
  --input "preview 2.glb" \
  --output /tmp/akwantuo-master-manifest.json \
  --chunk-size 150 \
  --max-static-nodes-per-chunk 96

node scripts/export-master-world-static-chunks.mjs \
  --input "preview 2.glb" \
  --manifest /tmp/akwantuo-master-manifest.json \
  --output-dir /tmp/akwantuo-master-chunks
```

The exporter writes baked world-space positions, inverse-transpose transformed normals, re-orthogonalized tangents, concatenated/rebased 32-bit indices and separate glTF primitives for each compatible material/vertex-layout batch. Reflections reverse triangle winding and tangent handedness. It preserves material definitions and source-world proportions. The generated `chunks-manifest.json` records relative chunk filenames, conservative source bounds, exact transformed vertex `geometryBounds`, aggregate vertex/index counts across all material batches, semantic group, X/Z grid coordinates, chunk sizing/part metadata, material IDs and source node indices so a later runtime streamer can locate and inspect each asset. It independently checks the manifest's static classification, rejects animated nodes/ancestors, protected infrastructure, skins, morph targets, unsupported node/primitive extensions, non-triangle-list topology, singular transforms, sparse accessors and texture-bearing GLBs rather than silently producing incomplete assets. The current source audit reports no embedded images or textures.

This is an experimental offline export path. A separate opt-in runtime streamer now consumes the resulting manifest, but remains disabled in the game entry point. Fixture-based regression tests verify transform baking, index rebasing, separate material batches, inverse-transpose normals under rotated non-uniform scale, tangent orthogonalization, reflected winding/handedness, and safe rejection of triangle strips. The supplied 54 MB revision-121 GLB is not committed or hosted, so the full real-world export has **not** yet been run or visually inspected. Before using generated chunks, validate every output with an independent glTF validator and visual inspection, check material appearance and normals, profile chunk sizes/draw calls, and complete the real export, visual review, and collision/navigation integration. Do not replace the procedural scene yet.

- Each static candidate retains its node IDs, source mesh count, primitive count, material IDs and combined bounds. Its `batchGroups` partition source primitives by material index, glTF primitive mode and vertex-attribute layout (semantic, component type, accessor type and normalization), with exact node/mesh/primitive references. The exporter now performs the offline triangle geometry merge for those compatible groups. It does not yet create LODs, collision/navigation assets, district ownership, or a runtime streaming controller.
- Rig audit: 4 skin definitions contain 68 joints, but no node uses a glTF skin binding. However, 68 character mesh nodes are parented beneath those joint nodes across four named rig roots (hero 15, Adwoa 15, Kwame 15, Yaa 23). This points to a rigid part-per-joint character setup rather than GPU skinning; validate pivots, seams and animation visually before runtime use. No mesh-bearing node uses morph targets.
- A compact checked-in summary is in `master-world-spatial-manifest.summary.json`. The full generated node/cell manifest is intentionally generated from the original GLB rather than checked in as a large derived artifact.

## Explicit semantic groups

The generator only assigns semantic groups for explicit, reviewed name prefixes:

| Group | Mesh nodes | Source bounds (X, Y, Z) |
|---|---:|---|
| University of Ghana campus | 467 | X -500..-241; Y -0.125..26; Z -530..-307.6 |
| Airport campus | 107 | X 279..750; Y -0.175..62; Z -610..-359 |
| Stadium complex | 79 | X 79..301; Y 0..54.6; Z -574..-388.97 |
| Makola market complex | 129 | X -201..-129; Y 0.4..13.525; Z -275..-209.5 |
| Residential Gardens precinct | 9 | X -485..-215; Y 0..8; Z -10..240 |
| Automotive Mile precinct | 9 | X 45..265; Y 0..8; Z -290..-140 |
| Hospitality and Nightlife precinct | 9 | X 65..275; Y 0..8; Z -10..140 |
| Island resort zone | 8 | X 567.5..857.5; Y -3.5..14.25; Z -190..-26 |
| Beach facilities | 4 | X 564..651.5; Y 1..10; Z 8..40 |
| Marina facilities | 6 | X 592.5..707.5; Y 0..2.7; Z -25..9 |
| Jet-ski facilities | 2 | X 575.08..619; Y 0.675..7.76; Z -38.01..39 |
| Heritage fort museum | 72 | X 673.1..726.9; Y 4.275..22.85; Z -167.9..-123 |
| Shopping mall complex | 210 | X -210..-100; Y 0.325..25.5; Z -146.5..-101 |
| Resort complex | 119 | X 378..480.75; Y 0.8..25.5; Z 319..386.6 |
| Motora dealership | 78 | X 69..141; Y 0.8..20.8; Z -236..-178 |
| Nightlife club | 6 | X 141..199; Y 1..21.7; Z 48..85.5 |

The University of Ghana is represented as a substantial campus group, not a locator pin. Other prefixes such as fashion labels, vehicle brands, retail names and asset categories are not automatically treated as districts.

A name-level presence check also confirms authored campus components including `UG_MAIN_GATE_SIGN`, `UG_GATE_ARRIVAL_FORECOURT`, `UG_BALME_LIBRARY_ENTRY_CANOPY`, `UG_LECTURE_HALL_COMPLEX_ENTRY_CANOPY`, `UG_CENTRAL_ADMINISTRATION_ENTRY_CANOPY`, `UG_AKUAFO_HALL_ENTRY_CANOPY`, `UG_COMMONWEALTH_HALL_ENTRY_CANOPY`, `UG_GREAT_HALL_ENTRY_CANOPY`, `UG_CAMPUS_CROSS_DRIVE`, `UG_LEGON_ACCESS_ROAD`, `UG_MULTIUSE_SPORTS_COURT`, `UG_CAMPUS_HEALTH_CENTRE_BASE` and `UG_PARKING_ACCESSIBLE_BAY`. This is evidence of campus-scale authored content in the GLB; it is not yet a visual QA pass or proof that every building interior is playable.

## Important integration gates

1. **Campus alignment is not yet correct.** With the current uniform-scale preview placement, the UG group's computed center lands around game X=2,259.9 / Z=1,489.6, while the legacy Legon map anchor is X=3,300 / Z=3,400. This is evidence of a coordinate mismatch, not permission to move the campus blindly. Reconcile the master-world road network, campus access and minimap together before activation.
2. **Character deformation needs visual QA.** The export contains four unused glTF skin definitions, but the character meshes are parented beneath the joint hierarchy (rigid part-per-joint setup). Check pivot placement, shoulder/hip seams, and animation transitions in PlayCanvas before production use; do not assume GPU skinning is active.
3. The bounds are rest-pose POSITION AABBs. Animated and morph-target geometry can move outside them; add conservative runtime envelopes before visibility decisions.
4. The generator emits 111 static chunk candidates, 205 animated instances and 144 protected road/access infrastructure instances. The next build step is running the exporter against the original revision-121 GLB, auditing every generated chunk with an independent glTF validator, checking visual fidelity and chunk sizes, then planning LOD and conservative bounds. Interactive doors/props, road collision surfaces, route features and named landmark components must remain independently addressable.
5. The master GLB is not hosted or loaded by PlayCanvas. The existing procedural world remains the active fallback. No collision, navigation, spawn or minimap behavior is changed by this manifest.

## Status

Spatial audit, static chunk-candidate generator, offline static geometry exporter, independent chunk validator, fixture-based geometry/transform safety tests, and an opt-in runtime chunk streamer are implemented on the test branch. The original GLB has not yet been exported or visually inspected; runtime streaming is not active. This is an asset-pipeline milestone, not proof of an integrated playable master world.


## Static chunk validation

After exporting chunks, run the independent validator before using them:

```bash
node scripts/validate-master-world-static-chunks.mjs --input-dir master-world-chunks
```

The validator reopens every emitted GLB and checks file/header integrity, embedded buffer ranges, supported static geometry attributes, triangle-list topology, index bounds, material references, geometry counts, and recomputed position bounds against `chunks-manifest.json`. CI also tests rejection of incorrect manifest counts and out-of-range indices. This verifies structural integrity only; it does not replace visual review, material/render testing, geographic alignment, or mobile-device performance testing.

## Opt-in runtime static chunk streamer (not activated)

A camera-distance streamer is available in `masterWorldChunkStreamer.ts`. It consumes the `chunks-manifest.json` written by the exporter and loads individual GLBs as the player approaches them. It uses the chunk's baked geometry bounds, converts the camera into the transformed master-root's local space, prioritizes the nearest eligible chunks, limits concurrent requests, validates manifest byte counts and safe relative paths, and unloads chunks after they pass the unload hysteresis distance. Stale in-flight requests are discarded if the player moves away before they finish. It also enforces a default 32 MiB resident-payload budget (configurable up to the manifest cap), reserves bytes for concurrent in-flight requests, and evicts farther resident chunks before admitting nearer ones. Browser diagnostics report loaded chunk count, in-flight count, resident payload bytes and the most recent chunk error; diagnostics are guarded for non-browser test contexts. The byte budget is a network/container-payload estimate, not a measurement of decoded CPU or GPU memory; device profiling is still required before choosing production limits.

Example integration after the master-world transform root exists and after the chunk manifest has been fetched and parsed:

```ts
import { createMasterWorldChunkStreamer } from "./masterWorldChunkStreamer";

const streamer = createMasterWorldChunkStreamer(
  app,
  masterWorldRoot, // the transformed parent used by the master-world preview loader
  cameraEntity,
  "/assets/akwantuo/master-world-chunks",
  chunksManifest,
  {
    loadDistance: 850,
    unloadHysteresis: 180,
    maxConcurrentLoads: 2,
    updateInterval: 0.5
  }
);

// On scene/game teardown:
streamer.destroy();
```

The folder URL must contain each manifest-listed GLB filename. Host the manifest JSON alongside the chunk files and pass the parsed JSON as `chunksManifest`. The streamer's default total-manifest budget is 80 MB; this is a guardrail, not a target download budget. Tune the distance and concurrency only after profiling representative mobile devices and network conditions.

This controller is deliberately **not imported by the game entry point**. It does not stream animated characters or protected roads/access infrastructure, and it does not provide collision, navigation, LOD, occlusion, or geographic alignment. Keep the procedural world active until the actual source GLB has been exported, all chunks independently validated and visually inspected, the road/campus coordinate system reconciled, and collision/navigation plus mobile performance checks completed.
