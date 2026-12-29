# Map swap: use `akwantuo-accra-approved-layout-v6.svg`

The CEO approved this file in chat as the map to use. It replaces `docs/maps/akwantuo-accra-approved-layout.svg`
as the source for the game map. Keep the old file in git history; do not delete other map documents.

## What changed from the current repo map (compared by reading both files)
Same: canvas 850 x 603, the 12.5% footprint expansion transform, the four primary roads, the coastline, the local road group,
and the 17 neighbourhood outlines for Achimota, Legon, Madina/Adenta, Kaneshie, Airport City, East Legon, Dansoman, Accra Central, Spintex, Tema, West Coast and Nima/Mamobi.

Changed:
1. **Labadi** is a smaller shape (it now stops near x150 instead of running to x245).
2. **Nungua** becomes **Nungua / Sakumono** (id `district-nungua-sakumono`) and moves east, between Spintex and Tema.
3. **Osu West of Oxford St** and **Osu Oxford St and Environs** outlines are slightly reshaped.
4. **Proposed overpass 3** moved: `M545 372 L566 340` becomes `M544 396 L583 412`.
5. **Landmarks:** 22 numbered pins instead of 26. The unnumbered pin at (550,480) is now **15 Sakumono Ramsar Site**.
   University of Ghana, Kotoka Airport, Makola Market, Osu Castle and Labadi Beach stay on the map as named labels but are no longer numbered.
   **Numbers 15 to 22 shifted** (Accra Zoo 15 to 16, Accra Mall 16 to 17, 37 Military Hospital 17 to 18, Villaggio Vista 18 to 19,
   The Signature 19 to 20, Flagstaff House 20 to 21, Tema Port 21 to 22). **Never key game data by pin number. Key it by name.**
6. The **"five game districts"** key (Westhaven, Northridge, Crown City, Golden Heights, Azure Coast) and the `data-district` attributes are gone from the SVG.

## Decisions needed from the CEO before coding
- Keep the five-district grouping in the game (menus, streaming, the HUD)? If yes, restore `data-district` on each path or keep the grouping in code.
- Are the five landmarks that lost numbers (University of Ghana, Kotoka Airport, Makola, Osu Castle, Labadi Beach) still real game landmarks? (Assumed yes.)

## Rules that stay in force (see `docs/maps/README.md`)
No claim of geographic accuracy: the map is still "illustrative, not calibrated". Keep the approved-road tests. Update them, do not delete them.

## Work, in order (each step tested before the next)
1. Read `docs/maps/README.md`, `src/world/approvedMapRoads.ts`, `greaterAccraLayout.ts`, the landmark data files, `worldMapHud.ts` and the approved-map tests. Write down which data comes from the SVG today.
2. Add a script `scripts/importApprovedMap.ts` that reads the SVG and writes the TypeScript data (districts, primary and local roads, landmarks by name, overpasses, streaming zones). A future map change then costs one command.
3. Regenerate the data from v6. Keep the existing world coordinates and calibration. Show a diff of roads (expected: none) and districts (expected: Labadi, Nungua/Sakumono, Osu outlines).
4. Update the world map panel so it shows v6 (district outlines, pins, labels, the landmark list).
5. Update the tests to v6: road geometry unchanged, 17 neighbourhoods, 22 numbered landmarks keyed by name, overpass 3 at the new position, no duplicate ids.
6. Run `npm run typecheck`, the map tests, `npm run build`, and a Vercel preview. Check the map panel on a phone.
7. Update `docs/maps/README.md` with the v6 changes. Report what changed and what was tested. Wait for CEO approval.

## Acceptance
- The world map shows the v6 layout on desktop and phone, and roads in the world match the SVG.
- All map tests pass; no existing road moved.
- A new import script regenerates the data from the SVG with no manual edits.
