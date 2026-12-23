# AKWANTUO technical architecture

## Active browser runtime

The default `apps/game/index.html` route redirects to `/playcanvas.html`. That page loads `apps/game/src/playcanvas/main.ts`, the active PlayCanvas Engine runtime. The client supports touch-first phones as well as keyboard and mouse input on desktop.

The Babylon.js client entry (`apps/game/src/main.ts`) and Babylon-based preview modules remain in the repository as legacy/reference code while functionality is migrated. They are not the default game route. Do not remove Babylon packages or shared modules until all remaining imports and preview entry points have been migrated or intentionally retired.

The active PlayCanvas runtime owns rendering, input, camera presentation and non-authoritative interface state. Keep canonical world data and gameplay rules independent of renderer-specific entities where practical.

## World and streaming

Greater Accra geography, roads, districts, coastline, landmarks and transport data are authored in TypeScript world modules. PlayCanvas renderers consume that data. The current streaming layer uses a shared chunk queue for selected road, district-street, rail and coastline visuals, with near-player loading and distant visual disposal. It is a first streaming slice: base landmass, some landmarks and other props are not yet fully chunk-streamed.

Future work should add measured LOD, asset budgets, cancellation-safe asynchronous loading, streamed collision data where appropriate, and browser profiling. Do not claim full-city streaming or a performance target without runtime evidence.

## Persistent services

Supabase schema, database functions and client service modules exist in the repository. The active PlayCanvas entry now includes an account panel for sign-in, registration, password recovery and confirmation-email resend. It reads the existing player profile and economy summary (wallet, inventory and owned assets) through the same Supabase session used by the property-security panel. Session refresh is coordinated within the tab, and sign-out ends only the current device session. The account panel does not yet apply the saved character appearance to the PlayCanvas player or migrate all legacy gameplay save, shop and purchase flows; those remain separate work and must be verified before being described as complete.

Use only a public/publishable browser key with row-level security. Service-role keys and other private credentials must remain on trusted servers.

## Multiplayer

A dedicated Colyseus server is a planned direction for live rooms, movement replication and authoritative gameplay checks. A production multiplayer server is not currently implemented or running. The server must validate valuable state changes such as currency rewards, inventory, vehicle ownership, property and staff permissions.

## Shared rules

Reusable types, protocol messages and deterministic game rules belong in `packages/shared`. Client and server should use the same contracts rather than duplicating message shapes.

## Security rules

- Never ship private API keys or database service-role credentials to the browser.
- Never trust the client to award currency, items, vehicles, property or privileges.
- Validate and rate-limit network messages on the server.
- Enforce ownership and permissions in database policies and trusted server code.
- Keep moderation and administrator actions auditable.

## Delivery stages

1. **Engine foundation:** active PlayCanvas browser runtime, responsive renderer, player controls and authored world.
2. **World streaming:** move remaining large world systems into measured, deterministic chunks; add LOD and lifecycle tests.
3. **Core persistence:** connect PlayCanvas to existing Supabase auth/profile/save/economy services with verified ownership and recovery paths.
4. **Playable Ghana slice:** validate one complete district loop, vehicle interactions, shops/interiors, save/restore and mobile controls.
5. **Multiplayer foundation:** implement and secure Colyseus rooms, player presence and server-validated gameplay.
6. **Release hardening:** automated browser smoke tests, asset/licence audit, memory and frame-time profiling, physical iPhone/desktop tests, accessibility, error reporting and rollback plan.

This document distinguishes implemented runtime work from planned services. A successful typecheck or deployment alone is not proof of working gameplay.
