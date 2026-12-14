# AKWANTUO approved Accra map build

## Source of truth
- Reference: the user's approved `IMG_0368.jpeg` screenshot.
- The editable vector drawing is `akwantuo-accra-approved-layout.svg`.
- The screenshot remains the authority for the location list, relative arrangement, road pattern, coastline, legend and landmarks.

## Scope of this first build
- Redraw the reference as editable SVG paths, labels, road strokes and landmark markers.
- Apply a centered 12.5% footprint expansion to open district spacing while keeping the same overall arrangement and coastline.
- Keep the same named areas and landmarks visible in the reference. Do not add cities, districts, neighbourhoods or named destinations.
- Preserve the broad north/south/east/west arrangement and coastline.

## Important limitations
- The reference scale is explicitly illustrative and marked “Not calibrated pending”.
- This is a layout drawing, not a surveyed GIS dataset, not a road-network routing graph, and not approved game-world coordinates.
- Do not use these SVG coordinates as real-world distances or directly convert them into PlayCanvas world coordinates.
- The existing playable world and its region/landmark data are unchanged by this documentation-only map build.

## Next production steps
1. Review the SVG against the reference screenshot and correct any tracing differences without changing the approved location set.
2. Obtain/verify suitable geographic control data before assigning real distances, boundaries or travel times.
3. Prepare a calibrated GIS/vector master while preserving this layout.
4. Only after the user reviews and approves that master, translate its verified geometry into game-world coordinates and test travel spacing.


## Expanded landmark and area pass (draft)
- The SVG now has 17 individually named, editable illustrative neighbourhood/zone footprints: Achimota, Legon, Madina/Adenta, Kaneshie, Airport City, East Legon, Dansoman, Accra Central, Osu, Spintex, Tema, Labadi, West Coast, Nima/Mamobi and Nungua/Sakumono.
- The map includes a numbered landmark key with all 27 names: Achimota Forest, Legon Botanical Gardens, National Museum of Ghana, Kwame Nkrumah Memorial Park, National Theatre, Independence/Black Star Square, Accra Arts Centre, Jamestown Lighthouse, Ussher Fort, Greater Accra Regional Hospital, Korle Bu Teaching Hospital, Nubuke Foundation, Artists Alliance Gallery, Kane Kwei Carpentry Workshop, Sakumono Ramsar Site, Accra Zoo, Accra Mall, 37 Military Hospital, Villaggio Vista, The Signature, Flagstaff House/Jubilee House and Tema Port terminals & harbour.
- The six original reference landmarks remain represented: University of Ghana, Kotoka Airport, Makola, Osu Castle, Labadi Beach and Tema Port area.
- The district footprints and numbered landmark dots are schematic planning annotations. Accra Central has been given a roomier footprint for its dense civic/historic landmark cluster; Osu is visually smaller; Labadi is a distinct coastal footprint. This is a visual balance pass, not a claim that district size should be determined by landmark count. Precise boundaries, coordinates, current public access, facility status and game-world footprint must be checked before production placement. Do not interpret their positions as surveyed.
- Landmark research references: Visit Ghana's Greater Accra guide (https://visitghana.com/greater-accra/), Accra Metropolitan Assembly (https://www.ama.gov.gh/), Ghana Museums and Monuments Board (https://gmmb.gov.gh/the-national-museum-accra-1957/), and Ghana Health Service Greater Accra regional overview (https://ghs.gov.gh/regions/greater-accra-region).


## District balance revision (approved draft)
- Replaced 11 broad, unnamed land shapes with 17 individually identified neighbourhood/zone footprint paths so district scale and adjacency can be reviewed separately.
- Accra Central is intentionally roomier than Osu to make its cluster of civic and historic sites legible; Osu has a tighter footprint, and Labadi is separated as its own coastal district.
- All 17 mapped neighbourhood/zone labels remain; no new city or named district has been introduced. The road network and landmark inventory remain in place.
- This revision remains an illustrative SVG draft on the review branch. It has not changed the playable game world, GIS data, or game coordinates.


## Geographic correction pass (review draft)
- Rebalanced the 17 mapped neighbourhood/zone footprints into a clearer north/inland-to-south/coast arrangement while retaining the existing approved area list and centered 12.5% expansion.
- Moved Nima/Mamobi inland, north of Accra Central; expanded the Accra Central footprint around its historic/civic landmark cluster; reduced Osu's footprint; and separated Labadi as a distinct coastal area.
- Moved the Labadi Beach marker to the southern shoreline and Jamestown Lighthouse to the western shoreline. Shifted the Tema Port graphic to the eastern coastal/harbour edge.
- Reworked the principal east-west, north-south and coastal road strokes to better connect the western, central, Airport City/East Legon, Labadi/Nungua and Tema areas.
- Kept the 27-item landmark index, all 17 neighbourhood/zone labels, proposed overpass overlays and streaming-zone overlays. Some numbered landmark positions remain schematic and require a dedicated coordinate-by-coordinate geographic verification before game-world use.
- Geographic cross-check references: Ghana Statistical Service Greater Accra map (https://census2020.statsghana.gov.gh/gssmain/fileUpload/pressrelease/2021%20PHC%20Media%20Kit%20May.pdf), Local Government Service Greater Accra MMDA listing (https://lgs.gov.gh/greater-accra/), and Ministry of Food and Agriculture Greater Accra regional profile (https://mofa.gov.gh/site/directorates/48-regional-directorates/greater-accra-region).
- This remains a schematic map review draft, not an official boundary map, surveyed GIS layer, navigable road graph or approved PlayCanvas world geometry. No playable game files were changed and nothing was merged or deployed.


## Osu and western-coast correction (review draft)
- Split the compact Osu footprint into three editable subdistricts: West of Oxford Street, Oxford Street and environs, and Osu Colonial Township. The subdivision is a planning interpretation of the documented three-part Osu study-area structure; it is not an official boundary dataset.
- Shifted the Labadi district footprint and Labadi Beach marker to the western coastal side of this illustrative map, clearly separated from the Nungua/Sakumono footprint farther east, following the user's latest map-direction correction.
- Added direct text labels beside every distinct landmark marker on the map, while retaining the numbered landmark index as a secondary reference. Tema Port is shown once as one distinct named site.
- Added schematic road-corridor labels to clarify the primary connections. Road names and alignments remain illustrative and require geographic verification before routing or PlayCanvas implementation.
- No additional cities or destinations were added. The 12.5% expansion and approved overall Greater Accra map scope remain unchanged.
- This is still a documentation-only draft on the review branch. It has not changed the playable world, GIS data, or PlayCanvas game coordinates; it has not been merged or deployed.


## District proportion and separation correction (review draft)
- Reduced the overall Osu footprint substantially and kept its three named subareas compact within the southeastern urban zone; it is now intentionally much smaller than Accra Central.
- Moved the Nima/Mamobi footprint north and reduced its depth. A visible separation is now left between Nima/Mamobi and Accra Central rather than allowing their illustrative polygons to overlap.
- Kept Accra Central as the larger central civic/historic core, with the dense landmark cluster accommodated inside it.
- This is a schematic spacing correction, not a surveyed boundary adjustment. The neighborhood relationship is supported by published Accra neighborhood mapping, which places Nima north of Asylum Down/central areas and Osu in the southern coastal part of the city. See the peer-reviewed Accra neighborhood maps and research: https://pmc.ncbi.nlm.nih.gov/articles/PMC7615188/ and https://link.springer.com/content/pdf/10.1007/s12132-019-09364-6.pdf.
- No playable game code or world coordinates were changed; the draft remains unmerged and undeployed.


## Osu unassigned-space correction (review draft)
- Reassigned the previously unfilled space inside the Osu area to the three Osu subdistrict footprints instead of leaving it as an unassigned gap.
- Restored a continuous Osu outline and partitioned it into West of Oxford Street, Oxford Street and environs, and Osu Colonial Township.
- Kept Osu's combined illustrative footprint below Accra Central's footprint; the geometry check confirms the combined Osu area remains substantially smaller.
- No additional district or destination was added. No game code, GIS layer, PlayCanvas world coordinates, merge or deployment was changed.


## Five fictional AKWANTUO game districts (approved)
The user approved five original district names for the Greater Accra game-world structure. These are fictional in-game district identities, not official Ghanaian administrative districts.

1. **Westhaven District** — West Coast, Dansoman and Kaneshie neighbourhood areas.
2. **Northridge District** — Achimota, Legon, Madina/Adenta and Nima/Mamobi neighbourhood areas.
3. **Crown City District** — Accra Central and the three Osu subareas: West of Oxford Street, Oxford Street and environs, and Osu Colonial Township.
4. **Golden Heights District** — Airport City and East Legon neighbourhood areas.
5. **Azure Coast District** — Labadi, Spintex, Nungua/Sakumono and Tema neighbourhood areas.

The 17 mapped area polygons remain neighbourhood/zone footprints. Their `data-district` attributes record the approved parent-district assignment. The five parent districts are not yet fully designed or geographically calibrated as continuous playable territories. In particular, the current schematic map has some grouped neighbourhoods that are not contiguous; this must be resolved during the boundary/layout design rather than hidden by drawing arbitrary connecting borders.

### District creation rules
- Keep the five approved district names and the existing approved city/neighbourhood/landmark inventory. Do not invent additional cities or named destinations.
- Design five legible parent-district territories, then place the existing neighbourhoods inside them. Where the approved neighbourhood grouping conflicts with geographic continuity, flag the issue for review instead of stretching or connecting land unrealistically.
- Give every district adequate room for its roads, buildings, landmark clusters, green/open space and transitions to neighbouring districts. Do not pack all landmarks tightly together.
- Maintain the approved overall map footprint and 12.5% expansion. Do not expand further without user approval.
- Preserve the user's approved reference screenshot as the baseline. No boundary, neighbourhood reassignment, landmark relocation, road redesign or playable-world integration is authorized merely by approving district names.
- First prepare and review the five-district master layout. Only after explicit user approval should its calibrated geometry be translated into PlayCanvas world coordinates.
- This remains a map/design planning task. It does not change the playable world, GIS routing data, or game coordinates and is not merged or deployed.


## Five-district territory feasibility audit (planning pass)
This pass checks whether the approved neighbourhood membership can be drawn as five believable parent territories without moving any existing area or landmark. It is a design audit, not permission to alter the approved map.

| Parent district | Approved neighbourhood areas | Territory planning focus | Continuity assessment |
|---|---|---|---|
| Westhaven District | West Coast, Dansoman, Kaneshie | Western urban neighbourhoods, local-road links and clear transition space toward the central city. | The three schematic footprints appear to connect or touch; verify the boundary at larger scale before final tracing. |
| Northridge District | Achimota, Legon, Madina/Adenta, Nima/Mamobi | Broad inland district with distinct neighbourhood centres and open/green buffers; avoid treating every named area as continuously built-up. | Nima/Mamobi is spatially detached from the northern footprints in the current drawing. A single continuous parent outline cannot be assumed. |
| Crown City District | Accra Central, Osu West of Oxford Street, Osu Oxford Street & environs, Osu Colonial Township | Dense central civic/commercial core, with Accra Central remaining larger than the combined Osu footprint and enough room for landmark clusters. | The central and Osu footprints are adjacent in the schematic; check for clean shared edges and no accidental overlaps. |
| Golden Heights District | Airport City, East Legon | Premium mixed-use/business and residential neighbourhoods, with legible road connections and room for larger building plots. | The two footprints appear adjacent; verify their join without compressing either neighbourhood. |
| Azure Coast District | Labadi, Spintex, Nungua/Sakumono, Tema | Coastal district identity with separate beach/coastal, urban and port-side zones; preserve breathing room and long east-west travel transitions. | Labadi is intentionally on the western coast and is far from the eastern Spintex/Nungua/Tema cluster. The approved grouping is therefore geographically discontinuous on this schematic. |

### Non-negotiable spatial findings
- Do not draw a long, thin parent-district boundary corridor across unrelated neighbourhoods just to make Azure Coast look like one continuous polygon. Preserve Labadi's approved western-coast placement and its separation from Nungua.
- Do not pull Nima/Mamobi toward Achimota, Legon or Madina/Adenta merely to make Northridge one continuous polygon. Preserve its separation from Accra Central.
- Treat the five names as parent game-district identities with multiple neighbourhood zones where needed. A parent identity can contain separated sub-zones; the map must show that honestly rather than imply false land continuity.
- Do not change the five approved memberships, move landmarks, add destinations, redraw roads or adjust the 12.5% map expansion in this pass.
- The current SVG uses illustrative polygons and has not yet had a rendered, coordinate-by-coordinate boundary QA. These continuity observations are based on the existing footprint geometry and must be rechecked visually before any master-layout approval.

### Next layout sequence
1. Keep the existing 17 neighbourhood footprints fixed and create a clean visual hierarchy for the five parent-district identities.
2. Show detached neighbourhood zones as separate pieces carrying the same parent-district identity, with a clear legend convention; do not connect them with invented territory.
3. Check shared edges, gaps, overlaps, landmark containment, labels and road access at full map scale.
4. Present the complete master SVG for review. No PlayCanvas coordinates, playable-world integration, merge or deployment until the user explicitly approves the master.


## Documentation consistency correction (2026-12-14)
- Corrected the map inventory count to 17 editable neighbourhood/zone footprints. The three Osu subareas are counted separately as mapped zones; they remain part of Crown City District.
- Corrected the landmark index count to 27 entries, matching the numbered SVG key.
- The five approved parent game districts remain unchanged. The 17 mapped footprints are not 17 parent districts.
- No map geometry, landmark coordinates, roads, boundaries, playable-world files, GIS data or PlayCanvas coordinates were changed in this documentation-only update.
