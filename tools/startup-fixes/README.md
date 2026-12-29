# AKWANTUO startup fixes

Fixes audit items 1, 2, 3, 4, 6 and 7 from `docs/audit/AUDIT_REPORT.md`.

## What it changes
| File | Change |
|---|---|
| `apps/game/src/playcanvas/main.ts` | Checks the browser can render before starting. Loads the decoders, the car and two buildings from **this site first**, falling back to the old web addresses if a local file is missing. Keeps the loading screen until the player and car finish (8 s cap). Shows a clear message and a **Retry** button on failure, and after 25 s of loading. Reuses two `Color` objects instead of making new ones every frame. |
| `apps/game/package.json` | `prebuild` now runs `scripts/prepare-player-glb.mjs`: no network when `player.glb` is already in the repo, otherwise the same ara3d command as before. Adds `npm run fetch:vendor`. |
| `vercel.json` | `player.glb` is revalidated instead of cached for a year. Removes rules for two files that do not exist. Adds `X-Content-Type-Options` and `Referrer-Policy`. Real redirect from `/` to `/playcanvas.html`. |
| new `apps/game/scripts/prepare-player-glb.mjs` | See above. |
| new `apps/game/scripts/fetch-vendor-assets.mjs` | Copies the 7 outside files into `public/` once. |

Nothing in the game's behaviour or look changes. The `akwantuoPlayCanvasReady` flag is still set at the same moment, so existing browser tests should not notice.

## How to apply (on a new branch, never on main)
```
git checkout -b fix/startup-hardening
node tools/startup-fixes/apply-startup-fixes.mjs --dry-run     # shows every edit, writes nothing
node tools/startup-fixes/apply-startup-fixes.mjs               # applies them (all or nothing)
npm install
npm run typecheck && npm run build
cd apps/game && npm run fetch:vendor && cd ../..     # downloads the 7 outside files (needs internet, run once)
```
Then:
1. Check the licence of each downloaded file and record it in `ASSET-LICENSES.md`. The sports car (tevy.dev) and the two 3dcms buildings must be allowed to be hosted by you. If you are not sure, do not commit them.
2. Run the game (`npm run dev`) and open DevTools, Network tab. You should see the models and decoders served from your own address.
3. Run `npm run build` once, then commit `apps/game/public/assets/characters/generated/player.glb` so deployments stop downloading the character tool.
4. Run the existing CI tests and open a Vercel preview. Test on a real phone, with Wi-Fi and with mobile data.
5. Merge only after the phone test passes.

## If something goes wrong
The script writes nothing if any edit does not match, so a failed run changes nothing. To undo a successful run: `git checkout -- .` and delete the two new files.

## What was tested here, and what was not
Tested: the patch script on a copy built from the real code snippets and configs (applies, refuses to run twice, refuses if anything does not match); the patched TypeScript parses; the local-first logic picks local files when present and the web address when the file is missing, the server returns a web page, or the network fails; the render check; the build script skips the network when the model exists.
**Not tested:** the full real `main.ts` (I could not run your repo here), `npm run typecheck`, the Vite build, your CI, and a real phone. Run those before merging.

## Not fixed by this patch
Babylon.js leftovers in the build (item 5), the missing database migrations in `supabase/migrations`, and the map swap (see `docs/maps/MAP_V6_SWAP_SPEC.md`).
