# AKWANTUO

**A World of Your Own.**  
A Ghana-inspired open-world life simulation, built around the places, streets, transport and everyday atmosphere of Greater Accra.

**Play the game:** https://akwantuo-jerry-03e4.vercel.app/playcanvas.html  
**Main branch:** https://github.com/jerryspanelli-tech/akwantuo/tree/main

AKWANTUO is a browser-first 3D game for phones and computers. The current focus is a coherent, explorable Accra region and a reliable single-player foundation before online multiplayer expansion.

## Project principles

- Ghanaian identity comes first: places, architecture, transport, clothing, language, sound and everyday life.
- Mobile-first performance without abandoning desktop quality.
- Secure, server-authoritative handling of valuable online state.
- Original or properly licensed art, audio and other assets.
- Build in tested stages; do not add features at the expense of stability.
- Keep development costs low until the project genuinely needs paid infrastructure.

## Technology and runtime

- **Primary game runtime:** PlayCanvas Engine, TypeScript and Vite.
- **World data and gameplay systems:** TypeScript modules, with engine-specific rendering kept separate where practical.
- **Persistent services:** Supabase modules and database functions exist in the repository; their integration into the active PlayCanvas runtime is a separate migration task.
- **Multiplayer:** Colyseus is a planned server direction, not a currently running game service.

The default `apps/game/index.html` route redirects to `/playcanvas.html`, which loads `apps/game/src/playcanvas/main.ts`. The older Babylon.js client and its preview pages remain in the repository for reference and feature migration. Babylon dependencies must not be removed until those remaining imports and preview entry points have been deliberately migrated or retired.

## Current PlayCanvas work

The active route includes a Greater Accra world scene, a generated player GLB, third-person movement and camera controls, touch controls, vehicle controls, the full-screen world map and an initial exploration objective. The obsolete minimap has been removed.

The current environment-streaming work moves authored arterial roads, neighbourhood streets, selected district visuals, schematic rail sections and coastline berms into nearby 600m chunks. A shared queue prioritises nearby chunks and unloads distant visuals. This is a first streaming slice, not complete city streaming: some world foundations, landmarks and other props still load outside that chunk lifecycle.

## Development

Requirements: Node.js 22.12 or newer and npm 10 or newer.

```bash
npm install
npm run dev
```

Vite opens the default route, which redirects to the PlayCanvas game. Additional authored preview routes include `/circle-preview.html`, `/station-preview.html`, `/transport-preview.html` and `/greater-accra-transport-preview.html`.

## Repository map

- `apps/game/src/playcanvas` — active PlayCanvas runtime, world rendering, controls and streamed environment.
- `apps/game/src/world` — authored Greater Accra world data and engine-independent systems, plus some legacy engine-specific modules.
- `apps/game/src/vehicles` — vehicle systems and supporting modules.
- `apps/game/src/main.ts` — legacy Babylon.js client entry; not the default route.
- `apps/game` — browser client, assets and preview pages.
- `packages/shared` — shared client/server message contracts and validation.
- `docs` — architecture, world data and migration notes.

## Verification and release status

The latest PlayCanvas main-branch changes include removal of the obsolete minimap, corrected mobile movement and steering directions, and safer taxi exit placement. Automated build/deployment verification for the latest main commit is still being completed. This does not establish physical-device performance, browser visual correctness, full-city streaming, multiplayer readiness or official release readiness.

Browser/mobile smoke testing, memory and frame-time profiling, save integration in the active PlayCanvas runtime, and remaining engine-migration decisions still need to be completed. Do not describe AKWANTUO as production-ready until its release acceptance checks have evidence.

## Security

- Never ship private API keys or database service-role credentials to the browser.
- Do not trust browser state to grant currency, inventory, vehicles, property or privileges.
- Validate valuable state changes in trusted server-side code and enforce ownership with database policies.
- Record asset sources and licences.
