# AKWANTUO — Greater Accra Architecture Standard

Status: first visual direction and first reusable asset prototype  
Engine target: PlayCanvas / GLB  
Primary performance target: iPhone 8 Plus (WebGL2)

## Design intent

Replace the repeated generic block-building look with recognisable Ghanaian urban architecture. Buildings should read as lived-in, climate-aware, properly constructed places: shaded openings, believable floor heights, roof edges, service areas, balconies, verandas, shopfronts, compound walls, gates and varied materials. Do not use one facade kit across every district.

## District identity

- **Airport City:** contemporary commercial towers, curtain-wall and bronze-glass facades, podiums, shaded drop-offs, landscaped forecourts and rooftop plant screens.
- **East Legon:** premium detached homes, modern villas and low-rise apartments; varied rooflines, garages, boundary walls, gates, pools and mature tropical landscaping.
- **Osu:** compact mixed-use streets, shopfronts, upper-floor balconies, shaded verandas, older masonry beside newer infill.
- **Accra Central / Makola:** dense commercial blocks, market halls, awnings, loading/service access and varied shop signage.
- **Kaneshie:** busy mixed commercial frontage, market structures, transport-facing shop rows and practical upper-floor residences.
- **Madina / Nima:** dense, varied residential fabric with compound houses, incremental extensions, balconies, water tanks and narrow local streets.
- **Labadi:** coastal hospitality, beach facilities, low-rise residences, shaded outdoor spaces and tropical planting.
- **Tema / Spintex:** industrial compounds, warehouses, workshops, logistics yards and newer commercial buildings.

## First generated reusable asset

Creations3D model: Aa2K6gKHUkjsJlubXAjh  
Asset: contemporary Accra mixed-use apartment / retail block  
Format: GLB  
Measured geometry: 20,140 triangles  
Measured dimensions: 9.54 m × 12.27 m × 20.00 m  
Export size: 470,576 bytes  
Export budget: 22,000 triangles  
Intended use: one reusable PlayCanvas building asset after the GLB is added to the repository's stable asset storage.

The first generation attempt failed and was refunded. The successful second attempt used 4 credits. The asset's current signed download URL is temporary; do not put that expiring URL into production game code.

## Mobile asset budgets

- Prefer reusable GLB assets with shared materials and texture atlases.
- Keep ordinary repeated buildings in low-cost LODs; reserve higher detail for visible landmarks and nearby hero buildings.
- Target 20k–25k triangles for a hero mid-rise prototype, then produce lower LODs before wide deployment.
- Use 512–1024 px textures for common buildings; reserve 2K for exceptional close-up landmarks.
- Avoid many unique real-time lights, transparent facade layers and expensive per-building shadow casters.
- Stream assets by district/chunk and release distant instances; do not load the whole city at startup.
- Preserve existing road alignments, road clearances, collision blockers, landmarks and gameplay routes.

## Integration gate

Before integrating the generated GLB, place the binary in stable repository or CDN storage. The current Creations3D download link is signed and expires, so it is not a production-safe asset URL. Once stored, load it through PlayCanvas' container asset loader, check its root scale/orientation/materials, create a mobile LOD, and verify it on the iPhone 8 Plus viewport.

## Visual reference

The first JANCTION Render showcase established the material direction: warm sandstone and plaster, terracotta sun-shading, dark bronze glazing, concrete sidewalks, asphalt, tropical planting and human-scaled street furniture. This is a direction study, not a replacement for the in-game Greater Accra world.


## Second generated reusable asset

Creations3D model: GJLQuYDd75XyvPeQKkCl  
Asset: premium contemporary East Legon family villa  
Format: GLB  
Measured geometry: 12,516 triangles  
Measured dimensions: 20.00 m × 14.41 m × 18.72 m  
Export size: 296,148 bytes  
Target budget: 18,000 triangles  
Intended use: a reusable East Legon residential hero asset, pending stable project storage and PlayCanvas validation.

The villa includes a two-storey massing, broad frontage, shaded veranda, warm ivory/sand finishes, terracotta privacy screens, bronze-framed dark glazing, cantilevered roof edges, recessed entrance, two-car garage, balcony and rooftop service screen. Its JANCTION turntable preview passed the visual critic with a score of 100 and used 4.33 GPU-seconds. The preview is a render review, not proof of in-game integration.

The two successful Creations3D generations used the available 8 credits. Do not queue further paid/credit-consuming model generations without checking the balance and getting approval.


## Procedural district facade pass — Dec 7, 2026

The PlayCanvas world builder now assigns district-specific architectural accents while retaining the existing landmark footprint placement and road system:

- Airport City: office podiums, bronze solar fins and rooftop plant screens.
- East Legon: deep terrace canopies, entrance portals and rooftop pergola beams.
- Accra Central / Makola and Kaneshie: market awnings, glazed shopfront arcades and selected loading shutters.
- Tema / Spintex: industrial loading bays, raised docks and ribbed roof strips.
- Labadi: coastal veranda canopies and supporting columns.
- Madina / Dansoman / Achimota / Legon residential areas: selected incremental upper-room additions and rooftop water tanks.

This is a procedural geometry enhancement, not yet a replacement of the whole city with scanned or authored GLB assets. It intentionally reuses the existing world builder materials and footprint placements to avoid moving buildings into roads or changing landmark collision bounds. The new geometry increases scene complexity; the preview build and device performance checks remain required before considering it production-ready.

## University of Ghana, Legon campus core — Dec 7, 2026

The existing University of Ghana landmark has been expanded from a Main Hall-only composition into a compact campus core: Main Hall and clock tower, Balme Library-inspired academic wing, lecture theatre, north academic block, student centre, two student-residence blocks, formal gate/signage, forecourt, walkways and landscaped shade trees. The campus remains within its registered landmark footprint so it does not silently expand into nearby roads or neighbouring sites.

The current geometry is a gameplay-scale architectural interpretation, not a surveyed or exact recreation of the full University of Ghana campus. Building placement, campus boundaries, internal circulation and the future school-system interaction points still need reference-photo/GIS review before being described as geographically exact or used for formal campus navigation.
