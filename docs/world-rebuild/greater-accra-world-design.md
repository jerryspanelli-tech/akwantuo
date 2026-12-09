# AKWANTUO Greater Accra World Rebuild

Status: design baseline in progress  
Target branch: `feature/akwantuo-world-rebuild`  
Engine: PlayCanvas  
Coordinates: existing game-world metres (+X east, +Z north, Y elevation)

## Direction

Replace the current road/map presentation as a coordinated world rebuild. Do not continue layering local patches onto the old road meshes. Keep the existing playable branch intact while the replacement is developed independently.

The game map is a curated, playable interpretation of Greater Accra, not a full 1:1 reproduction of every neighbourhood. Districts are selected for gameplay variety and connected by a deliberate road hierarchy.

## First playable districts

- Dansoman / western residential
- Kaneshie
- Accra Central / Makola
- Airport City
- Osu
- Labadi coast and beach leisure
- Achimota
- East Legon
- Legon
- Madina / Adenta
- Spintex
- Tema

Each district receives a clear identity and a useful gameplay footprint: residential streets, commercial streets, mixed-use blocks, leisure frontage, service access and landmark locations. Avoid filling the entire map with generic buildings.

## Road system — rebuild requirements

1. Author roads as connected centreline corridors with explicit junction nodes, road class, lane count, direction, width, elevation profile and connection metadata.
2. Generate road surfaces as continuous triangulated ribbons with shared junction aprons. Do not build the primary network from overlapping box segments.
3. Keep divided carriageways separate only where the real-world route/gameplay design calls for them. Define direction and median explicitly.
4. Model ramps as continuous elevation profiles that meet both the upper deck and lower road without abrupt steps.
5. Keep bridge piers outside vehicle swept paths and maintain a verified clearance envelope.
6. Generate lane markings from the same road surface/elevation data. Markings must not float, cut through vehicles or cross junctions incorrectly.
7. Build kerbs, shoulders, gutters, drains and pedestrian crossings as connected roadside geometry.
8. Give every junction a single surface ownership strategy to prevent gaps, overlaps and z-fighting.
9. NPC traffic and player navigation must consume the same road graph and lane-direction data.
10. Add collision/navigation surfaces that match the rendered road geometry.

## 3D asset and studio workflow

Use external 3D studio assets for distinctive architecture and landmarks, but keep road topology and terrain generated from the measured world layout. A studio model is not a substitute for a connected, drivable road graph. Imported assets must be checked for scale, origin, orientation, polygon count, materials, collision proxy and mobile memory cost.

Known pending models (not yet integrated; binary GLB files are still needed):
- East Legon family villa
- Accra mixed-use apartment block

## Performance targets

- Stream road and district chunks through one bounded queue.
- Avoid per-frame allocations and unbounded draw-call growth.
- Use collision proxies rather than detailed render meshes for buildings.
- Keep the baseline usable on older iPhones: controlled pixel ratio, sensible LODs, compressed textures and capped shadow cost.
- Test chunk boundaries, fast vehicle travel and unload/reload behaviour.

## Validation gates before replacing the old map

- Road graph has no dangling playable endpoints except declared map gateways.
- Every playable junction has a connected surface and valid lane transitions.
- Vehicle-scale checks pass for lane width, turning radius, ramps and bridge clearance.
- No road markings intersect the player vehicle or disappear at chunk boundaries.
- No visible road seams, z-fighting or floating geometry at junctions.
- Player and NPC vehicles can traverse every first-release route in both permitted directions.
- Mobile performance and memory remain stable during a continuous drive across multiple districts.
- A visual review of the complete map and key junctions is completed before any merge.

## Current concept render

A first Blender masterplan concept has been rendered through JANCTION Render. It is a composition/layout study only, not a surveyed road design and not yet imported into PlayCanvas. The concept must be reconciled to the game's existing metre-based coordinate system before implementation.

## Safety of delivery

All work stays on `feature/akwantuo-world-rebuild` until reviewed. Do not merge to `main`, replace the existing preview branch, or deploy to production without explicit user approval.
