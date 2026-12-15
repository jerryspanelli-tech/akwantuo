# AKWANTUO Accra coordinate and duplicate-road audit

Date: 2026-12-15  
Scope: read-only audit of the approved-road branch. No production coordinates or road geometry were changed.

## Findings

### 1. Approved-road centreline duplicate check

A static exact-segment comparison of `APPROVED_MAP_ROAD_PATHS` found:

- 21 road paths
- 61 unique centreline segments
- 0 exact duplicate segments, including reversed endpoint order

This rules out literal duplicate line segments inside the approved-road array. It does **not** rule out near-parallel roads, accidental crossings, overlapping road-width meshes, or duplicate roads rendered by a second runtime layer. Those require visual/runtime inspection.

The paths intentionally meet at shared junction coordinates. Shared endpoints are not treated as duplicate roads.

### 2. The approved SVG-to-world transform is illustrative, not geographic

`approvedMapPointToWorld` currently:
- applies the SVG group transform `translate(-53.125 -37.5) scale(1.125)`;
- uses a uniform scale of 26 metres per transformed map unit;
- anchors map point (300, 261) to world coordinate (1450, -1350), the Osu playable junction.

This preserves the drawing's proportions and places it in the playable world. It does not georeference the map to WGS84. A visually correct transform cannot be inferred from this anchor alone.

### 3. Existing Greater Accra layout is also described as stylised

`greaterAccraLayout.ts` explicitly describes its local coordinates as a compressed/stylised gameplay layout, not a GPS survey or official boundary dataset. The region anchors, coastline, district footprints and road network must therefore not be treated as geographic ground truth.

### 4. Geographic controls need source-geometry verification

The geographic reference layer records candidate point coordinates and OSM element identifiers, with source links to Mapcarta pages that reference OSM. These are useful starting controls, but the current layer does not contain downloaded OSM way/node geometry, verified district boundaries, or the approved map's original SVG source file.

In particular:
- the Labadi point is a nearby mapped feature, not a surveyed beach shoreline;
- the Makola point is a mapped mall feature, not the full market boundary;
- the Legon place node is not the University of Ghana campus boundary;
- point coordinates alone cannot define road centreline geometry.

Do not use these candidate points to automatically move production landmarks or roads.


### 5. The approved map source exists on main, and the current world anchor conflicts with its labels

The exact editable approved map is `docs/maps/akwantuo-accra-approved-layout.svg` on the repository's `main` branch (merged via PR #49). It defines a 12.5% footprint expansion, five game districts, 17 neighbourhood areas and 26 named landmark pins. Its description explicitly says the boundaries and landmark placements are illustrative, not surveyed GIS coordinates; the scale key also says there is no distance calibration.

The approved SVG labels map point (300, 261) as landmark #23, Kotoka International Airport. The current `approvedMapPointToWorld` transform maps that exact point to world coordinate (1450, -1350), which is also the Osu player/taxi spawn. The existing world landmark footprint data separately places Kotoka Airport at (1700, 950). This is a semantic anchor mismatch, not proof of an exact GPS error: the SVG itself is schematic and uncalibrated.

The SVG source is on `main` but is absent from the older `feat/approved-map-roads` base branch used by this draft PR. The source must be brought into the integration branch before a final visual comparison. Do not silently change the anchor or scale: the current spawn/road-centreline tests depend on the existing mapping, and moving it affects the entire road network and playable bounds.

## Required next alignment pass

1. Bring the exact approved SVG from main into the map-integration review context and record its control-point pixel coordinates, landmark pin IDs and named district boundaries.
2. Fetch and retain source OSM geometry (nodes, ways and relevant relation boundaries) for named landmarks, road corridors and shoreline.
3. Match at least four well-distributed, unambiguous map controls to their WGS84 locations.
4. Fit and report a transform with per-control residuals; reject it if errors exceed the agreed visual/gameplay tolerance.
5. Check district boundaries, road junctions, duplicate/near-duplicate road corridors and landmark footprints against the transformed source.
6. Inspect the full PlayCanvas scene to ensure only one road-rendering layer is active in each area.
7. Keep any proposed coordinate migration in a separate reviewable change, with before/after screenshots and regression tests.

## Safety decision

No map-to-world coordinate migration is approved by this audit. Existing roads, landmarks, spawns, terrain and gameplay coordinates remain unchanged.
