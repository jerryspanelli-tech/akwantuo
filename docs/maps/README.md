# AKWANTUO approved Accra map build

## Source of truth
- Reference: the user's approved `IMG_0368.jpeg` screenshot.
- The editable vector drawing is `akwantuo-accra-approved-layout.svg`.
- The screenshot remains the authority for the location list, relative arrangement, road pattern, coastline, legend and landmarks.

## Scope of this first build
- Redraw the reference as editable SVG paths, labels, road strokes and landmark markers.
- Give the existing area footprints and connecting corridors only a very modest amount of breathing room to reduce crowding.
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
