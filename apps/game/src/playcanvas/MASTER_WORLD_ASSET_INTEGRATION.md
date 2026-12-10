# AKWANTUO Master World GLB integration

## Source asset audit

The supplied `preview 2.glb` is a glTF 2.0 binary scene export (54,246,176 bytes).

- 4,325 named nodes
- 3,996 meshes / 4,124 mesh primitives
- 307 materials
- 130 animation clips and 4 skins
- No embedded images or textures
- Required extension: `KHR_lights_punctual`
- Used material extensions: transmission, emissive strength, IOR and sheen

The scene contains authored districts and landmarks, including the University of Ghana campus (467 `UG_*` nodes), Kotoka airport (107 `ACCRA_AIRPORT_*` nodes), Accra stadium (79 `ACC_STADIUM_*` nodes), Makola (129 `MAKOLA_*` nodes), coastal/island assets, branded retail, hospitality and vehicle-related assets.

## Coordinate contract

`masterWorldTransform.ts` records the measured GLB bounds and maps the horizontal scene into the current Greater Accra map footprint. X/Z are uniformly scaled; Y is not scaled. The lowest source Y is translated to the existing ground plane. The transform is intentionally isolated from the gameplay coordinate system so existing navigation and HUD data remain stable during initial validation.

## Runtime loader

`masterWorldAsset.ts` uses PlayCanvas' registered container loader, instantiates the GLB as one render entity beneath a transformed parent, counts visible mesh instances and exposes DOM diagnostics:

- `data-akwantuo-master-world=loaded|failed`
- `data-akwantuo-master-world-meshes=<count>`

The loader is not automatically invoked. The project still needs a durable, public HTTPS asset URL before the GLB can be requested by the browser. Do not commit a temporary signed URL or embed the 54 MB binary as base64 in source control.

## Activation gates

Before replacing the procedural scene:

1. Put the exact uploaded GLB in durable object storage/CDN with CORS enabled for the game origin and byte-range support where available.
2. Verify the hosted object returns the same 54,246,176-byte file and a GLB-compatible content type.
3. Load it in a separate preview mode and visually compare its shoreline, roads, landmarks and spawn alignment.
4. Profile first load, GPU memory, draw calls and frame time on desktop and older iPhones. The current 4,124 primitives are a material performance risk; create LODs, merge static geometry by material and split the world into streamable district chunks before enabling it on mobile.
5. Rebuild collision/navigation from authored road and building metadata. GLB render meshes alone are not authoritative gameplay collision.
6. Only after those checks, disable the procedural visual layers while retaining gameplay services, map routes, collision and spawn systems.

Until these gates pass, keep the existing procedural world as the playable fallback. No main-branch merge or production deployment is implied by this integration work.
