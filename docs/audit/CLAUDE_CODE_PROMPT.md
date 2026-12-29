Read README.md, docs/architecture.md, docs/maps/README.md, docs/audit/AUDIT_REPORT.md and docs/maps/MAP_V6_SWAP_SPEC.md.

Rules: AKWANTUO only. No secrets in code or git. Never change or delete Supabase data. Work on a new branch, never on main.
Test before claiming anything works. Stop for CEO approval at the end of each part.

Part 1: Reproduce the opening problem.
Open the deployed game in a mobile-size browser (Playwright), record the loading messages, console errors and failed network requests,
and report them before changing code. Then fix, in this order, items 1 to 4 of the audit report (self-host the outside assets, an honest
loading screen with Retry and a WebGL check, no network tool in the build, a versioned player.glb filename). Test on a phone-size viewport.
(tools/startup-fixes/ contains a ready patch for these. Review it, apply it with its dry run first, then typecheck, build and test.)

Part 2: Swap in the v6 map.
Follow MAP_V6_SWAP_SPEC.md. Start by reporting the CEO decisions that are still open. Do not guess them.

Part 3: Export the missing Supabase migrations into supabase/migrations so the database can be rebuilt from git.
Do not apply anything to the database.
