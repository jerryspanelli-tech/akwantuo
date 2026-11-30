# AKWANTUO technical architecture

## Production client status

The browser game lives in `apps/game` and is built with TypeScript and Vite. The public root page redirects to `/playcanvas.html`, which loads the active PlayCanvas runtime at `apps/game/src/playcanvas/main.ts`.

PlayCanvas is the primary production engine. A separate Three.js experiment is not the production base. Legacy Babylon.js source, preview pages, Vite entries and package dependencies still remain in the repository; they must be migrated, intentionally archived or retired as a coordinated change. Do not remove the packages while retained source or routes still depend on them.

The active PlayCanvas client currently contains a third-person player controller, mobile controls, a Greater Accra authored road/district scene, landmarks, a full-screen map/route HUD, a drivable imported sports-car visual, a small route-following traffic/pedestrian pass, an accelerated day/night cycle and a bounded rain effect. These are prototype foundations, not proof of a complete open-world simulation.

The PlayCanvas scene is currently constructed as a broad scene during startup. A complete PlayCanvas chunk-streaming pipeline with priority loading, cancellation, deterministic disposal and LOD remains outstanding. Ambient NPC schedules, full traffic rules, wet-road simulation, complete building interiors, jobs, relationships and persistent business/property systems are not established in the active runtime.

## Persistent services

Supabase is the intended account and persistence service. The repository contains browser-side auth/profile/economy service code and a migration defining player profiles, wallets, shop products, inventory, transactions and owned assets, with row-level security and transactional database functions.

The active PlayCanvas entry point is not yet connected to those service functions. Existing service code must be adapted through a small service boundary; do not let renderer/gameplay code issue arbitrary privileged database writes. The current profile-save helper stores appearance and a save timestamp, not a complete authoritative world state.

The browser may use only public/anonymous Supabase credentials. Service-role keys and private credentials must remain on trusted servers. Currency is stored as integer pesewas and displayed as GH₵.

## Multiplayer and authority

A dedicated Colyseus server is a planned future component, not a currently connected multiplayer service. The architecture must remain multiplayer-ready without pretending that networking is already implemented.

The client is responsible for rendering, input, audio presentation and non-authoritative interface state. Trusted server/database functions must validate valuable outcomes such as currency rewards, inventory, vehicle ownership, property, staff permissions and business transactions. Validate and rate-limit network messages; enforce ownership through database policies and trusted server code.

## World and assets

Canonical road, district, landmark and route data must remain engine-agnostic. PlayCanvas renderers consume this data but do not own it. World content must be streamed in manageable spatial chunks with prioritised loading, cancellation, deterministic unload/disposal, frustum culling and LOD.

Prefer optimised GLB assets, compressed textures, sensible collision meshes and documented LOD variants. Record the source and licence for every external asset. Use original game assets and intellectual property; GTA VI is a quality benchmark, not a source of copied content.

## Required implementation stages

1. Audit and preserve the current production route, legacy routes, data and services.
2. Modularise the PlayCanvas runtime and introduce lifecycle/input/graphics boundaries.
3. Build deterministic world streaming and migrate Greater Accra renderers incrementally.
4. Connect Supabase authentication, profile, complete save/load and server-authoritative economy to PlayCanvas.
5. Deliver a reliable player/vehicle/interaction/job vertical slice.
6. Expand NPC schedules, traffic rules, interiors, businesses, properties, audio and weather.
7. Add multiplayer authority boundaries and release hardening; expand to Kumasi only after Accra is stable.

## Verification

Every meaningful change must pass TypeScript checks and a production build. Browser smoke tests must cover startup, player visibility, movement, camera, map, vehicle enter/drive/exit and persistence. Measure mobile performance and verify on iPhone 8 Plus Safari and desktop browsers where supported. Report build, deployment, browser and physical-device evidence separately; never treat a successful build or deployment as proof of gameplay quality.
