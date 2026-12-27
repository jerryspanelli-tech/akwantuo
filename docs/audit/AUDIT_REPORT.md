# AKWANTUO audit (static review)

Scope: repo `jerryspanelli-tech/akwantuo`, Vercel project `akwantuo`, Supabase project AKWANTUO.
Limits: I could not run the game in a browser, so every item below is **found in code or logs**, not reproduced on a device. Items marked "suspected" need a test on a real phone.

## Status today
- Production deployment is **READY** (commit `677642b`, "close world map before account panel browser check"). No Vercel runtime errors in the last 7 days (the game is static, so this only rules out server errors).
- CI is good: typecheck, property security tests, account tests, approved-map road tests, build, and a Supabase connectivity check.
- 12 earlier deployments show ERROR (Nov to Dec). The one I opened failed with `STATIC_BUILD_NO_OUT_DIR` (Vercel looked for `dist` in the wrong place). Later commits fixed it, which shows the build setup is fragile (see item 3).

## What can make the game "not open properly" (ranked)

1. **Startup depends on four outside websites (suspected cause of odd openings).** `main.ts` loads, at runtime:
   - the mesh decoder from `cdn.jsdelivr.net`;
   - the texture transcoder from `raw.githubusercontent.com` (GitHub does not support hot-linking from games, and rate-limits it);
   - the sports car (1.9 MB) from `tevy.dev`, a personal site with no uptime promise;
   - two buildings from `3dcms.info`.
   If one is slow or down the world still opens, but with a box instead of the car, missing buildings, or a slow start on mobile data.
   **Fix:** copy these files into `apps/game/public/vendor` and `public/assets`, serve them from your own domain, and record their licences in `ASSET-LICENSES.md`.

2. **The loading screen says "ready" too early (confirmed in code).** It hides 400 ms after the world is built, but the player, car and buildings are still downloading, so players see an empty world, then models popping in. **Fix:** hold the loading screen until the player model and car are ready, show real progress, and add a Retry button and a clear message when WebGL is not supported.

3. **The build downloads a tool from the internet every time (confirmed).** `prebuild` runs `npx --yes ara3d@0.9.0 ...` to make `player.glb`, which is not stored in the repo. If npm or the tool is unavailable, the deploy fails. It also runs someone else's code during your build. **Fix:** commit the generated `player.glb` (or build it in a separate workflow and attach it), and keep `build-character-assets.yml` for regeneration.

4. **The character model is cached for a year under a fixed name (confirmed).** `vercel.json` sets `max-age=31536000, immutable` on `/assets/characters/generated/player.glb`. If the model is rebuilt, players who already visited keep the old one. **Fix:** put a version or hash in the filename.

5. **Big unused weight in the repo (confirmed).** The build produces a **6 MB** script (Babylon.js, 1.3 MB compressed) plus a 1.3 MB PlayCanvas script. No file in `src/playcanvas` imports Babylon, so the game page should not download the 6 MB, but the old Babylon game (`src/main.ts`), the preview pages and the older world code are still built and shipped. **Fix:** confirm in a browser's Network tab that the game page does not load the 6 MB file, then move the Babylon code and the five preview pages out of the production build.

6. **Per-frame allocations (confirmed, matters on older phones).** The update loop creates new `Color` objects every frame (ambient light and sky) and reads `getEulerAngles()` every frame. That causes small stutters from garbage collection. **Fix:** reuse two `Color` objects and write into them.

7. **`/` redirects to `/playcanvas.html` with a meta refresh and JavaScript.** In-app browsers (WhatsApp, Facebook) can show the "Tap here" page instead. **Fix:** a real redirect in `vercel.json`, or make the game the homepage.

## Smaller findings
- `vercel.json` has CORS rules for `akwantuo-male.glb` and `akwantuo-female.glb`, which do not exist in `public`. Remove or restore them.
- There are no security headers (Content-Security-Policy, `X-Content-Type-Options`, `Referrer-Policy`). Add them once assets are self-hosted.
- The database has **12 recorded migrations; the repo's `supabase/migrations` has 3** (some with different version numbers). The database cannot be rebuilt from git. Export the missing ones.
- The phone migration `20261223002521_add_phone_app_tables` is already applied to the database and is added to the repo in the same pull request as this report.
- Both `playcanvas` and `@babylonjs/*` are dependencies.

## What I need from you to find the real cause
Tell me, on the device where it fails: which phone and browser; the exact loading message you see (for example "Starting WebGL / WebGPU renderer…", "Building Greater Accra…", or "The world could not start"); and whether it is blank, stuck, or opens with missing objects. A screenshot is best. If you can, open the browser console and copy any red lines.

## Suggested order of work
1. Items 1, 2 and 3 (self-host assets, honest loading screen, no network tool in the build). A ready patch is in `tools/startup-fixes/`.
2. Item 4 and the `vercel.json` clean-up (also in the patch).
3. Item 5 and 6 (bundle and performance), after measuring on a phone.
4. Export the missing migrations.
