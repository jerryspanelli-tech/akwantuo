# AKWANTUO — PlayCanvas Production Architecture and World Foundation

## Current production truth (audited 2026-11-30)

- Repository: `jerryspanelli-tech/akwantuo`; production branch: `main`.
- The root page redirects to `/playcanvas.html`; that page loads `apps/game/src/playcanvas/main.ts` and is the active browser game route.
- The active runtime imports PlayCanvas 2.24.1. The separate Three.js experiment is not the production runtime.
- Legacy Babylon.js source modules, preview pages, build entries and dependencies still exist on `main`. They are not the root game route, but they are not yet fully retired. Do not remove Babylon packages or legacy source piecemeal until all retained routes/features have been migrated, archived intentionally, or removed with a verified replacement.
- The current production deployment for `main` was reported READY for commit `d389e60` on 2026-11-26. This confirms deployment/build completion only; it is not evidence of in-browser gameplay quality or physical-device performance.
- Supabase auth/profile/economy service code and a player-economy migration exist. The active PlayCanvas entry point has not yet been integrated with those services.
- The PlayCanvas world currently constructs a broad Greater Accra scene during startup. Deterministic chunk streaming, prioritised loading, cancellation, disposal and LOD are not yet established in that runtime.
- Ambient pedestrians and a small number of route-following traffic vehicles exist. This is a first ambient-life pass, not a complete independent city simulation with schedules, traffic rules, collision-aware routing or emergency-service behaviour.
- The current weather pass includes an accelerated Accra day/night cycle and bounded rain streaks. Wet-road response, puddles, advanced cloud systems and full seasonal simulation are not yet established.
- Current roads, landmarks and much of the district architecture are game-scale authored/procedural geometry. They are not photogrammetry or surveyed GIS.

## Product target

Build an original, Ghanaian open-world life simulator. GTA VI is a quality benchmark only. AKWANTUO must own its characters, story, world, assets, mechanics, visual identity and intellectual property.

The first release should be a coherent, dense and explorable Greater Accra region rather than an enormous empty map. Expand to Kumasi and other Ghanaian cities after the Accra simulation is stable.

## World identity and geographic scope

Prioritise connected, recognisable districts and corridors:
- Osu, Labadi, Makola / Accra Central, Nima, Airport City, East Legon and Legon.
- Kotoka International Airport, Accra Mall, University of Ghana and other recognisable public landmarks.
- Achimota, Kaneshie, Dansoman, Spintex and Tema as the connected world expands.
- Akwaaba Cay remains a fictional offshore destination.

Use real Ghanaian place references for geography, architecture, road hierarchy, signage conventions, vegetation, coastline and transport culture. Mark game-scale approximations honestly; do not describe authored coordinates as surveyed GIS.

## Runtime architecture target

Keep the engine thin and gameplay systems independent:
- `engine/`: PlayCanvas bootstrap, graphics profiles, lifecycle, capability detection and context-loss recovery.
- `world/data/`: engine-agnostic coordinates, roads, districts, landmarks, coastline, signage and spawn definitions.
- `world/render/`: terrain, roads, markings, buildings, interiors, beach/ocean, vegetation and landmark renderers.
- `world/streaming/`: deterministic spatial chunks, prioritised queue, cancellation, unload/disposal, preload and LOD.
- `player/`: character assets, animation state machine, input abstraction, movement, collision and third-person camera.
- `vehicles/`: vehicle definitions, handling, damage, collision, enter/exit, lights, sound and camera handoff.
- `traffic/` and `npc/`: route graphs, schedules, pedestrian navigation, traffic rules, local routines and event behaviours.
- `interaction/`: proximity queries, prompt arbitration, usable objects, doors and activity state.
- `simulation/`: world clock, weather, economy, jobs, properties, business operations and persistence boundaries.
- `ui/`: touch controls, contextual actions, map/GPS, smartphone, inventory, banking, business and accessibility.
- `services/`: adapters for Supabase auth/profile/save and trusted server APIs. Engine code must not own database rules.
- `shared/`: versioned, validated world/player contracts shared by client and server.

No renderer may own canonical road/district data. No UI component may mutate authoritative player state directly. Inputs feed one action state; gameplay systems consume it. Use fixed-step simulation for movement/vehicle physics and render interpolation. Clamp frame delta after tab suspension.

## Performance and device budget

- WebGL2 is mandatory fallback; never require WebGPU.
- Include iPhone 8 Plus Safari in the low-memory test matrix, alongside desktop Chrome/Safari where supported.
- Use conservative pixel ratio, capped shadow maps, limited dynamic lights, compressed textures, GLB assets, instancing/material reuse, spatial chunking, frustum culling, LOD and texture atlases.
- Do not build the entire city in one startup frame. Stream nearby chunks, preload likely next chunks and dispose far chunks deterministically.
- Include low-memory graphics profile and WebGL context-loss recovery.
- Measure cold start, memory, draw calls, frame time and touch-to-motion latency. Do not claim a performance target passed without browser/device evidence.

## Implementation order

### Stage 1 — production architecture and runtime truth
Map all routes and entry points; identify active and legacy engine imports; map data ownership and Supabase boundaries; record current build/deployment state. Preserve working routes until replacements are verified.

### Stage 2 — PlayCanvas runtime foundation
Extract bootstrap, graphics profile, lifecycle/disposal, input abstraction, player controller, camera, interaction and save adapters from the monolithic entry point. Keep the public route working after each change.

### Stage 3 — streaming and world rendering
Separate world data from renderers. Introduce deterministic chunks with cancellation, disposal, preload and LOD. Convert roads, district buildings, landmarks, coastline and vegetation incrementally; compare output against the current world before retiring old paths.

### Stage 4 — reliable life loop
Connect account/profile/save to PlayCanvas. Persist player position, appearance and progression. Add reliable interactions, one complete job, vehicle ownership/use, a shop transaction and a return-to-world loop.

### Stage 5 — living city
Expand pedestrian navigation and schedules, traffic routing/rules, trotro/taxi/bus behaviours, market/shop routines, emergency services, dynamic events and audio zones.

### Stage 6 — economy and interiors
Add enterable, meaningful interiors; GH₵ wallet and transaction history; jobs/salaries; inventory; property rental/purchase; business ownership and customer operations. Valuable outcomes must be server-authoritative.

### Stage 7 — hardening and expansion
Browser automation, asset/licence audit, performance profiling, iPhone/desktop tests, accessibility, error reporting, multiplayer-ready authority boundaries, then Kumasi expansion.

## Data and security rules

- Supabase browser clients may use only public/anonymous keys; never expose service-role credentials.
- Never trust the client to award currency, items, vehicles, property or privileges.
- Validate and rate-limit server messages and use database RLS for ownership.
- Keep currency as integer pesewas in storage; display GH₵ to players.
- Every imported asset records source, licence, scale, origin/pivot, collision proxy, LODs and texture budget.
- Prefer GLB with meshopt/Draco geometry compression and KTX2/Basis textures where supported.
- Use original Ghana-inspired signage and fictional in-world brands unless a real public landmark is deliberately represented.

## Definition of done

A stage is done only when its code is committed, typechecked, production-built, browser-smoke-tested where applicable, and accompanied by truthful evidence. A successful deployment alone is not proof of working gameplay. Physical iPhone 8 Plus and desktop tests are required before release sign-off.
