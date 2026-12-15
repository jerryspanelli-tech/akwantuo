# AKWANTUO Accra geographic calibration reference

## Purpose

This file records the first WGS84 geographic control-point layer for the Greater Accra world. It is the geographic reference for correcting the schematic approved-map drawing. It does **not** by itself replace the road graph, certify official neighbourhood boundaries, or authorize a final game-world road layout.

## Coordinate model

- Geographic source coordinates use WGS84 latitude/longitude.
- Local game axes are east = +X and north = +Z.
- The projection origin is Kotoka International Airport (5.60392, -0.16829), anchored to the existing game-world point (1700, 950).
- Longitude is converted using the cosine of the origin latitude.
- The local tangent-plane distances are compressed by 0.55 for the first playable-world footprint.
- This is a game-scale projection for a compact open world, not a cadastral, engineering or navigation survey.

The projection and all point records are implemented in `apps/game/src/world/geographicAccraReference.ts`.

## Geographic controls

| Control | Latitude | Longitude | Source |
|---|---:|---:|---|
| Kotoka International Airport | 5.60392 | -0.16829 | OpenStreetMap-derived Mapcarta record |
| Accra Mall | 5.62228 | -0.17345 | Overture Maps record |
| Airport City | 5.5987522 | -0.1768105 | Wikidata |
| Kwame Nkrumah Circle | 5.56922 | -0.21528 | OpenStreetMap way 11664610 |
| Mallam Junction | 5.56983 | -0.28595 | OpenStreetMap node 4739884021 |
| 37 Military Hospital | 5.58691 | -0.18471 | OpenStreetMap way 786143438 |
| Osu Castle | 5.54743 | -0.18473 | OpenStreetMap way 11827738 |
| Makola Market | 5.54807 | -0.20693 | OpenStreetMap node 7514623108 |
| Jamestown Lighthouse | 5.53309 | -0.21213 | OpenStreetMap way 316143859 |
| Labadi Beach | 5.56391 | -0.13797 | OpenStreetMap way 11949352 |
| University of Ghana, Legon | 5.64942 | -0.18674 | Overture Maps record |
| East Legon | 5.63548 | -0.16172 | OpenStreetMap node 373823745 |
| Tetteh Quarshie Interchange | 5.62427 | -0.17304 | OpenStreetMap node 1014251583 |
| Jubilee House | 5.57975 | -0.18845 | OpenStreetMap way 33912638 |
| Nungua | 5.60110 | -0.07040 | OpenStreetMap node 2629102452 |
| Tema | 5.65960 | -0.00970 | OpenStreetMap node 735505132 |
| Port of Tema | 5.63333 | 0.01667 | Ghana Ports and Harbours Authority |

Every point stores its own source URL in the TypeScript data file. Some points are representative centre/reference points rather than building entrance coordinates; polygon geometry must be used where a footprint matters.

## Verified directional constraints

The regression tests assert the following real-world relationships:

- Accra Mall is west and north of Kotoka Airport.
- Labadi Beach is east and north of Osu Castle.
- Tema is substantially east of Mallam Junction.
- Kotoka remains at the chosen legacy world anchor.

These checks specifically prevent the prior schematic map from being treated as a geographically valid coordinate plane.

## Repeatable OSM import pipeline

The repository now includes `apps/game/scripts/import-accra-osm.py`. It uses the locally installed `osmium-tool` to filter road, waterway and coastline ways from a Geofabrik Ghana `.osm.pbf` extract, exports GeoJSON Text Sequences, clips line segments to the Greater Accra working bounds, and projects the retained geometry with the same Kotoka anchor and 0.55 world scale as the TypeScript control-point layer. Each output feature retains its OSM source ID, selected road/water tags, source and ODbL licence metadata. The output collection includes the attribution text and copyright URL.

Run it from the repository root after downloading the Ghana extract:

```bash
python3 apps/game/scripts/import-accra-osm.py /path/to/ghana-latest.osm.pbf
```

The default output is `apps/game/public/data/accra-osm-network.geojson`; pass `--output` to choose another destination. The script has no network access and does not download data. Its standard-library unit tests run in CI. This is an import-preparation tool only: it does not yet replace `roadStreaming.ts`, rebuild the road graph, or move landmark footprints.

## Next integration stages

1. Extract the Greater Accra road and water geometry from the public Ghana OpenStreetMap extract.
2. Clip the extract to the approved game-world coverage, retaining the OSM feature IDs and attribution.
3. Match major game roads and junctions to the OSM network, then simplify the geometry for PlayCanvas streaming.
4. Place all 26 approved landmarks using sourced point/polygon geometry; keep uncertain sites flagged rather than guessed.
5. Rebuild the coast, road graph, landmark footprints, junctions, traffic controls and streaming bounds from the same projected reference.
6. Run route connectivity, landmark clearance, collision, minimap and desktop/mobile visual checks before presenting one combined preview.

The five approved fictional game districts and all approved landmark names remain unchanged. Detached neighbourhood areas stay detached where real geography requires it; no artificial land corridor should be drawn to make a parent district continuous.

## Data source, attribution and licence

The road/POI base data is OpenStreetMap, © OpenStreetMap contributors. OpenStreetMap data is available under the Open Database License (ODbL) 1.0. Derived databases must comply with the ODbL share-alike requirements where applicable. Visible attribution should read “© OpenStreetMap contributors” and link to https://www.openstreetmap.org/copyright.

For production bulk extraction, use the public Geofabrik Ghana extract rather than systematic requests to the public Nominatim or Overpass services:

- Ghana extract: https://download.geofabrik.de/africa/ghana.html
- Geofabrik data and licence notes: https://www.geofabrik.de/en/data/download.html
- OpenStreetMap copyright and licence: https://www.openstreetmap.org/copyright

Do not use the public Nominatim endpoint for bulk geocoding or repeated background lookups. Its published usage policy restricts request rates and discourages bulk/systematic use.

## Current implementation status

- [x] Separate geographic calibration branch created from the approved-map-roads draft.
- [x] WGS84 control-point dataset and compressed local projection added.
- [x] Regression tests added for key east/west and north/south relationships.
- [x] Duplicate-centreline audit added for the currently authored road paths; it checks near-parallel overlapping segments across different road IDs while allowing point intersections and separated carriageways.
- [x] Duplicate-centreline test passed in CI on the calibration branch.
- [x] Complete CI build confirmation for the latest duplicate-audit commit.
- [x] Add a reproducible OSM extraction, clipping and projection script with standard-library regression tests.
- [ ] Run the import pipeline against the real Geofabrik Ghana extract.
- [ ] Repeat duplicate and connectivity checks after importing the real Greater Accra road network.
- [ ] Import full Greater Accra road/water geometry from the public Ghana extract.
- [ ] Replace the schematic road geometry and reposition all dependent world systems.
- [ ] Inspect the complete world preview.
- [ ] User review and approval before merge.

The current duplicate-centreline check found no duplicate alignments in the authored schematic road paths at its configured tolerance. This is not a visual audit and does not certify the future OSM-derived network; both must be checked after geographic road geometry is imported. No production branch has been changed, no PR has been merged, and no manual Vercel deployment has been triggered by this calibration pass.
