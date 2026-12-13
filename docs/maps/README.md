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
- The SVG now carries the full reviewed area-name inventory from the user's prior map review, including Weija/Gbawe/Mallam, Abelemkpe/Abeka, North Kaneshie, New Town/Kanda, Adabraka/Ridge, Tudu/Makola, Airport Residential/Dzorwulu, Cantonments/Labone, La, Teshie, Ashaiman and the other approved areas.
- The map includes a numbered landmark key with all 22 names: Achimota Forest, Legon Botanical Gardens, National Museum of Ghana, Kwame Nkrumah Memorial Park, National Theatre, Independence/Black Star Square, Accra Arts Centre, Jamestown Lighthouse, Ussher Fort, Greater Accra Regional Hospital, Korle Bu Teaching Hospital, Nubuke Foundation, Artists Alliance Gallery, Kane Kwei Carpentry Workshop, Sakumono Ramsar Site, Accra Zoo, Accra Mall, 37 Military Hospital, Villaggio Vista, The Signature, Flagstaff House/Jubilee House and Tema Port terminals & harbour.
- The six original reference landmarks remain represented: University of Ghana, Kotoka Airport, Makola, Osu Castle, Labadi Beach and Tema Port area.
- The expanded area labels and numbered landmark dots are schematic planning annotations. Their precise coordinates, current public access, facility status and game-world footprint must be checked before production placement. Do not interpret their positions as surveyed.
- Landmark research references: Visit Ghana's Greater Accra guide (https://visitghana.com/greater-accra/), Accra Metropolitan Assembly (https://www.ama.gov.gh/), Ghana Museums and Monuments Board (https://gmmb.gov.gh/the-national-museum-accra-1957/), and Ghana Health Service Greater Accra regional overview (https://ghs.gov.gh/regions/greater-accra-region).
