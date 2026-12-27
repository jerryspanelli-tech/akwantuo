# Phone and Supabase integration brief (for Claude Code)

Read `README.md` and `docs/architecture.md` first. These rules apply to all of this work: AKWANTUO only (never bring in Accra Life code), no credentials in code or git, test before claiming anything works, never destroy Supabase data, and wait for CEO approval at each stage gate.

## Goal
Turn the prototype `nkwa-phone.html` into a real module of the game that saves and loads from the existing AKWANTUO Supabase project. The prototype is the design reference: screens, behaviour and copy. It is not production code. Rebuild it cleanly in the repo as modules, not one file. Put it in `apps/game/src/phone/`, next to the PlayCanvas runtime in `apps/game/src/playcanvas`, and show it as a DOM overlay on top of the game canvas. The prototype file is `nkwa-phone.html` (the CEO will add a copy to `docs/phone/` for reference; it was too large to include in this pull request).

## Project
- Supabase project: **AKWANTUO**, ref `zqdxorjlmwaqyxtguqpb`, region eu-west-1.
- Do **not** use or touch any other Supabase project in the same account (for example `atsu-hair-bliss`).
- Client code uses only the project URL and the **publishable** key from environment variables (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`). Never use or expose the service-role key in client code.
- Use the game's existing Supabase Auth session. Do not build a second account system.

## Already in the database (reuse it, do not duplicate)
| Phone feature | Use this |
|---|---|
| Player identity, ID card | `player_profiles` (display_name, gender, age, look) |
| Phone number | `akwantuo_chale_get_my_number()` returns text; table `player_phone_numbers` |
| Bank balance, transactions | `akwantuo_get_economy_state()` returns jsonb (read its shape first), `player_wallets`, `game_transactions` |
| Chale chat between players | `akwantuo_chale_add_contact(p_phone_number, p_label)`, `akwantuo_chale_list_contacts()`, `akwantuo_chale_list_messages(p_other_player_id)`, `akwantuo_chale_send_message(p_recipient_id, p_body)`, `akwantuo_chale_block_player(p_other_player_id)` |
| Buy boats, jet skis, yacht, island | `akwantuo_purchase_asset(p_asset_id)`; catalog `game_assets`; owned `player_owned_assets` |
| Buy houses | `akwantuo_purchase_property(p_property_id)`; catalog `residential_property_catalog` (currently empty) |
| Shop orders | `akwantuo_purchase_retail(p_items jsonb)`; catalog `shop_products`; stock `player_inventory` |
| News | `game_news`, `game_notifications` |
| Game save | `akwantuo_load_world_save()`, `akwantuo_save_world_save(p_save)` |

## Added by migration `add_phone_app_tables` (already applied)
`phone_settings`, `phone_notes`, `phone_alarms`, `phone_calls`, `phone_photos`, `phone_social` (Vibes profile), `phone_posts`, `phone_follows`, and private storage buckets `phone-photos` (own folder only) and `vibes-posts` (readable by signed-in players, write own folder). Files go under `{auth.uid()}/{file}`.

## Repo and database must stay in step
- The migration for the phone tables is `supabase/migrations/20261223002521_add_phone_app_tables.sql`. It is **already applied** to the AKWANTUO database (version `20261223002521`). Do not apply it again.
- Warning: the database has 12 recorded migrations but this repo's `supabase/migrations` folder holds only 3 files (plus this one), and some version numbers differ. Before adding more schema, export the missing migrations from the database into the repo so the database can be rebuilt from git. Ask the CEO before changing existing migration files.

## Do first (stage 0)
1. Confirm the CEO has a Supabase backup. Wait for confirmation.
2. Create a branch `phone/supabase`. Read the real definitions of the functions above (`pg_get_functiondef`) so you know exact inputs and outputs. Do not guess return shapes.
3. Set up Supabase typed client, error handling and a `phoneApi` layer. Components never call Supabase directly.

## Build order (one pull request per step, each tested before the next)
1. **Session and ID.** Replace the prototype's local sign-up with the game's Supabase session. ID card from `player_profiles` plus the phone number. Setup screen only handles passcode and Face ID.
2. **Settings and installed apps.** Load and save `phone_settings` (debounce 500 ms). Store only a salted hash of the passcode in `settings`, never the passcode. Face ID is a game feature, store only the on/off flag.
3. **Notes, alarms, call log.** CRUD against their tables.
4. **Photos.** Camera captures the real game canvas (`toDataURL`), uploads to `phone-photos/{uid}/{uuid}.jpg`, writes a `phone_photos` row. Show with signed URLs. Favourite and delete.
5. **Bank.** Show balance and history from the economy state and `game_transactions`. Remove "test money".
6. **Chale.** Real chat through the `akwantuo_chale_*` functions with Supabase Realtime for new messages. Remove the fake contacts, fake replies and the fake verification code (the game's sign-in replaces it). Online/offline comes from a Realtime Presence channel.
7. **Calls.** Calling a player who is offline plays the "not available" voice message from the prototype. Calling an online player uses Realtime signalling (ringing, accept, decline, missed). Real voice or video needs WebRTC and is a later stage. Log every call in `phone_calls`.
8. **Vibes.** `phone_social` is created at first sign-in to Vibes (unique lowercase username, 3 to 20 letters, numbers or underscores). Feed = own posts plus followed players' posts. Follow/unfollow through `phone_follows`. Search players by username (`ilike`, limit 20). Post images go to `vibes-posts/{uid}/`.
9. **Market and Shop.** Market uses `game_assets` and `akwantuo_purchase_asset`. Shop uses `shop_products` and `akwantuo_purchase_retail`. Never send prices from the client.
10. **News.** Show `game_news` and `game_notifications`. Remove the fake headline generator.

## Not built on the server yet (do NOT fake these, show "coming soon" or leave hidden until the CEO approves a design)
- Sending money to another player (needs a new server function).
- Jobs and pay.
- Trading shares and betting. If these ever return, all prices, odds and winnings must be decided on the server, and every function must be reviewed for security first.
- Cars, and the house catalogue (decision pending, see below).
- Eating, drinking, hunger and thirst (no table or function yet).
- Player-to-player listings in Market.
- Real voice and video calls.

## Decisions waiting for the CEO
1. Cars and houses: add them to `game_assets` or the property catalogue, or have the phone sell only boats, jet skis, the yacht and the island?
2. Starting cash and welcome bonus: today decided by `akwantuo_create_player_economy`. Keep as is?
3. Do hunger and thirst belong in the phone, and where are they stored?

## Remove from the prototype
Test money button, the local account and password storage, fake verification code, made-up contacts, fake incoming calls, simulated news, simulated likes and followers, the fake Trade and Bet data, the "Build" label.

## Security rules for this work
- Row Level Security stays on for every table. Never disable it to fix an error.
- Money, ownership and prices change only through the server functions. No client-side updates to wallets, transactions or owned assets.
- No secrets in code, logs or git. Scan for them before every commit.
- Escape all player text before displaying it (names, bios, captions, messages).
- Any new table or function goes in a migration file in the repo and is reviewed before it is applied. Test on a Supabase branch or local stack first.

## Tests required before each step is reported done
- Unit tests for the `phoneApi` layer with Supabase mocked.
- Integration tests with **two test users**: user B cannot read or change user A's notes, alarms, calls, photos or settings; a Vibes post by A is readable by B; B cannot delete A's post; buying with too little money is refused and the balance is unchanged; a player cannot message someone who blocked them.
- Run `npm run build`, `npm test`, lint, and a Vercel preview deployment.
- Run the Supabase security advisor after any schema change and report new warnings.

## Definition of done
The phone loads a player's saved data after a refresh and on another device, every action in the list above works against the real project, the tests pass, and the CEO has approved the preview. Report what was tested and what failed. Do not claim a feature works without a test.
