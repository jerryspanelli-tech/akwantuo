# AKWANTUO Accra coordinate and duplicate-road audit

Date: 2026-12-15  
Scope: static audit and limited gameplay-anchor correction on the approved-road branch. SVG road centreline shapes and Osu spawn values are preserved; their world-space road placement changes under the corrected transform.

## Findings

### 1. Approved-road centreline duplicate check

A static exact-segment comparison of `APPROVED_MAP_ROAD_PATHS` found:

- 21 road paths
- 61 unique centreline segments
- 0 exact duplicate segments, including reversed endpoint order

This rules out literal duplicate line segments inside the approved-road array. It does **not** rule out near-parallel roads, accidental crossings, overlapping road-width meshes, or duplicate roads rendered by a second runtime layer. Those require visual/runtime inspection.

The paths intentionally meet at shared junction coordinates. Shared endpoints are not treated as duplicate roads.

### 2. Approved SVG-to-world transform and gameplay bounds

`approvedMapPointToWorld` now:
- applies the SVG group transform `translate(-53.125 -37.5) scale(1.125)`;
- uses a uniform 24 metres per transformed map unit as a gameplay scale only;
- anchors map point (380, 455), the Osu coastal junction shared by the approved coastal arterial and central-coast connector, to `OSU_TAXI_SPAWN` at (1450, -1350).

The corrected transform places all 82 authored road points from the 21 approved paths inside the current gameplay bounds: X -7,433m to 7,390m and Z -2,025m to 7,830m. The approved road centreline shapes are unchanged; only their world-space placement has been corrected. The same transform is used for the 11 existing 3D landmark pins and the 17 neighbourhood polygon-centroid anchors.

This remains a gameplay transform, not a WGS84 georeference. The SVG explicitly labels its scale illustrative and uncalibrated.

### 3. Existing Greater Accra layout is also described as stylised

`greaterAccraLayout.ts` explicitly describes its local coordinates as a compressed/stylised gameplay layout, not a GPS survey or official boundary dataset. The region anchors, coastline, district footprints and road network must therefore not be treated as geographic ground truth.

### 4. Geographic controls need source-geometry verification

The geographic reference layer records candidate point coordinates and OSM element identifiers, with source links to Mapcarta pages that reference OSM. These are useful starting controls, but the current layer does not contain downloaded OSM way/node geometry, verified district boundaries, or full OSM source geometry for the approved map's named features.

In particular:
- the Labadi point is a nearby mapped feature, not a surveyed beach shoreline;
- the Makola point is a mapped mall feature, not the full market boundary;
- the Legon place node is not the University of Ghana campus boundary;
- point coordinates alone cannot define road centreline geometry.

Do not use these candidate points to automatically move production landmarks or roads.


### 5. The approved map source and former world-anchor mismatch

The exact editable approved map is `docs/maps/akwantuo-accra-approved-layout.svg` on the repository's `main` branch (merged via PR #49) and has now been copied unchanged into this review branch. It defines a 12.5% footprint expansion, five game districts, 17 neighbourhood areas and 26 named landmark pins. Its description explicitly says the boundaries and landmark placements are illustrative, not surveyed GIS coordinates; the scale key also says there is no distance calibration.

The approved SVG labels map point (300, 261) as landmark #23, Kotoka International Airport. The earlier transform incorrectly mapped that airport pin to world coordinate (1450, -1350), which is the Osu player/taxi spawn. This branch corrects the anchor to the Osu coastal road junction at map point (380, 455), leaving the Osu spawn values unchanged. This is a semantic gameplay-anchor correction, not proof of exact GPS placement: the SVG itself is schematic and uncalibrated.

The SVG source was on `main` but absent from the older `feat/approved-map-roads` base branch used by this draft PR; it has now been copied unchanged into this review branch. The corrected transform is covered by the Osu anchor and taxi-on-coastal-road regression tests.

## Required next alignment pass

1. Extract the approved SVG's 26 landmark pin coordinates, five district footprints, 17 neighbourhood areas and road paths into a structured comparison against the game-world data.
2. Fetch and retain source OSM geometry (nodes, ways and relevant relation boundaries) for named landmarks, road corridors and shoreline.
3. Match at least four well-distributed, unambiguous map controls to their WGS84 locations.
4. Fit and report a transform with per-control residuals; reject it if errors exceed the agreed visual/gameplay tolerance.
5. Check district boundaries, road junctions, duplicate/near-duplicate road corridors and the remaining 15 landmark pins against the transformed source.
6. Inspect the full PlayCanvas scene to ensure only one road-rendering layer is active in each area.
7. Keep any proposed coordinate migration in a separate reviewable change, with before/after screenshots and regression tests.

## Safety decision

A limited gameplay-anchor correction is applied in this branch: the approved SVG road shapes are unchanged, the Osu spawn values are unchanged, and the world-space road placement now anchors at the Osu coastal junction. The five game districts and 17 neighbourhood areas are now represented in the region hierarchy. Their anchors are derived from the approved SVG polygon centroids, with district anchors reserved for map/UI grouping and neighbourhood anchors used for procedural building clusters.

Eleven existing 3D landmark footprints are now aligned to their matching approved SVG pins: Villaggio Vista, The Signature, Accra Mall, Kotoka Airport, University of Ghana, Kwame Nkrumah Memorial Park, National Theatre, Black Star Square, Jamestown Lighthouse, Osu Castle and Accra Arts Centre. Their collision footprints were translated without changing their dimensions. The other 15 SVG pins do not yet have corresponding 3D landmark footprints in this branch. Terrain has not been migrated. The five district and 17 neighbourhood hierarchy/anchors are now aligned to the approved SVG, but polygon boundary meshes are not yet rendered as in-game district boundaries. No WGS84/geographic coordinate migration is approved by this audit.
