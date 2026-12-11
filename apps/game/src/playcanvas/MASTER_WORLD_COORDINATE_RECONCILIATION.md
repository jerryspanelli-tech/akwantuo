# Master-world coordinate reconciliation

## Decision

Do **not** change the master-world rotation, flip an axis, or align it to the legacy map using a single landmark yet. The source GLB is a compact authored scene, and its local X/Z axes have not been georeferenced. A simple translation cannot reconcile its named landmark relationships with the old Greater Accra map.

## Scale mismatch

| Coordinate source | Horizontal width | Horizontal depth |
|---|---:|---:|
| Master GLB source bounds | 2,279.25 units | 1,563.20 units |
| Legacy PlayCanvas map | 21,000 m | 13,500 m |

The legacy map is roughly 9.2 times wider and 8.6 times deeper than the source GLB. Uniformly scaling the GLB to fill the old map would also multiply its 134-unit vertical range by the same factor, producing implausible building heights. Keep the 1:1 preview scale until the game map is redesigned around the actual master-world footprint or the asset is authoritatively rescaled.

## Source landmark bounds

The following centres are calculated from the transformed mesh-node AABBs in the supplied revision 121 GLB. They are local source coordinates, not GPS positions.

| Authored group | Mesh nodes | Centre X | Centre Z |
|---|---:|---:|---:|
| University of Ghana campus | 467 | -370.5 | -418.8 |
| Airport campus | 107 | 514.5 | -484.5 |
| Airport City | 53 | 210.0 | -343.2 |
| Makola market | 129 | -165.0 | -242.2 |
| Mall complex | 210 | -155.0 | -123.8 |
| Resort complex | 119 | 429.4 | 352.8 |

Additional orientation evidence:
- `GULF_COAST_WATER` occupies source X 510..930 and Z -560..560.
- `ROAD_SURFACE_COASTAL_BOULEVARD` occupies X 293.5..517.6 and Z 125.3..472.5.
- `ROAD_SURFACE_MARINA_ACCESS_SPINE` occupies X 500..650 and Z -41..-29.
- The legacy map's coastline is authored along the southern, negative-Z edge.

The water and coastal road geometry suggest a different coastal orientation from the legacy map. Some named landmark relationships appear compatible with +X east / +Z south, but that alone is not enough to prove a complete world-axis mapping. A blind Z flip or 90-degree rotation could place the airport, campus, roads and coastline incorrectly.

## Why a single translation is insufficient

Using the current *stylised legacy anchors* as tentative correspondences (UG campus → Legon, Makola → Makola, Airport City → Airport City), the pairwise distances do not share one uniform scale:

| Anchor pair | Source GLB distance | Legacy map distance | Implied scale |
|---|---:|---:|---:|
| UG–Makola | 271 | 4,873 | 17.98× |
| Makola–Airport City | 388 | 1,600 | 4.12× |
| UG–Airport City | 585 | 3,761 | 6.42× |

A least-squares 2D similarity fit (uniform scale + rotation + translation) gives an approximate scale of 4.64× but still leaves about 1,772 legacy map units RMS anchor error. The legacy anchors are explicitly stylised rather than surveyed, so this is a compatibility diagnostic—not a geographic accuracy claim. It nevertheless confirms that forcing the compact GLB onto the old layout with one uniform transform will not align all three areas.

The legacy map places Legon at (3300, 3400), Makola at (-500, 350), and Airport City at (1100, 350). The source GLB has the campus, Makola and Airport City at substantially different relative offsets. Translating the source campus centre onto the legacy Legon anchor would not simultaneously align Makola, Airport City, the road corridors and the coast.

The old Greater Accra layout is explicitly a stylised 21 km x 13.5 km first-pass map, while the GLB is a compact authored region. They should not be treated as if they already share a surveyed coordinate system.

## Integration plan

1. Preserve the source GLB coordinates and current 1:1 proportions for preview.
2. Use the GLB's own named road surfaces and access routes as the source of truth for the master-world road layout.
3. Reconcile a set of independent landmark anchors (UG campus, Makola, Airport City, stadium, coastal boulevard and island/marina) against a reviewed map orientation before applying any rotation or translation.
4. Build the master-world map extent, player/vehicle spawn, collision, navigation, district HUD and minimap from the same approved transform.
5. Keep road surfaces, curbs, route connectors, road markings, streetlights and access roads as separate infrastructure entities; do not absorb them into static scenery batches.

## Current safe state

- Preview transform remains uniform scale 1 and placement-only.
- No geographic rotation or axis flip has been applied.
- Existing procedural map remains the active runtime.
- The master GLB is not hosted or loaded in PlayCanvas.
