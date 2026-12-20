# AKWANTUO Property Ownership Integration

## Scope

This contract connects the existing reusable property-security system to legitimate residential ownership. It supports both residential purchases and trusted game-management assignments. Neither path may create ownership from client-supplied claims.

## Existing verified state

- public.player_properties, public.property_entrances, and public.property_access_grants are deployed with RLS.
- The existing public.akwantuo_purchase_asset(text) purchase RPC handles only rows in public.game_assets.
- The current game_assets.asset_type constraint permits only private_island, boat, yacht, and jet_ski.
- The live `public.residential_property_catalog` table is now deployed with RLS. It contains zero active listings until actual assets and approved prices are ready.
- `public.akwantuo_purchase_property(text)` is the authenticated purchase RPC. Its public wrapper is SECURITY INVOKER and calls a private SECURITY DEFINER transaction function; owner identity is taken from `auth.uid()`, never from client input.
- A successful purchase locks the listing and wallet rows, checks availability and funds, debits the wallet, writes a `property_purchase` transaction, and creates the `player_properties` ownership/security row with the property locked. Any failure rolls the transaction back.
- The purchase function does not invent or create entrance records. Entrances are registered only after the actual residential asset is placed and its authored door/gate transforms are available.
- The existing live project currently has zero property records, entrance records, access grants, and active residential listings.
- No Supabase Edge Functions are currently deployed in the AKWANTUO project; the purchase transaction is implemented inside Postgres.

## Ownership pathways

### 1. Residential purchase

1. A player selects an active residential listing from `public.residential_property_catalog`.
2. The authenticated client requests purchase by listing ID only. It cannot submit an owner ID, price, transaction amount, or arbitrary property metadata as trusted values.
3. A server-authoritative database transaction locks the listing and the player's wallet, verifies listing availability and funds, debits the wallet, writes the game transaction, records ownership, and creates the security property record.
4. The transaction must roll back completely if any step fails.
5. A unique ownership constraint prevents duplicate ownership of a single-instance property.
6. The server returns the authoritative purchase receipt and property ID.

The residential catalogue schema is deployed but intentionally empty. Each `property_id` represents one sellable physical home or apartment unit; a multi-unit building must therefore receive distinct stable IDs for its individual units. Listings remain inactive until the actual world asset key, property type, display name, and approved in-game price are authored. Do not reuse or broaden the existing island/watercraft catalogue constraint.

### 2. Trusted assignment or transfer

1. A trusted backend operation authenticates the game-management authority using server-held credentials or a separately verified administrative authorization.
2. The operation records the assignment/transfer and creates or updates the property ownership record in one transaction.
3. A normal player session must never be able to invoke an administrative assignment path by supplying an owner UUID or an is_admin value from browser data.
4. Transfers must define whether existing guest grants are revoked, retained, or explicitly migrated. Default policy: revoke old-owner grants on transfer.
5. The operation must be idempotent and produce an auditable ownership event.

No administrative role claim or management credential is assumed to exist yet. Do not deploy an assignment endpoint until its trusted authorization source is established.

## Asset-to-entrance manifest

Every placed residential asset must provide an authored manifest containing:
- stable property ID;
- asset/catalogue ID;
- property type and display name;
- each entrance's stable ID and display name;
- each entrance's actual world transform or interaction-target coordinates;
- optional interaction radius within an approved range.

The game must derive interaction targets from these authored transforms. It must not guess door/gate positions from a building's centre, invent coordinates, or register a district building as a player-owned property.

The manifest must reject missing coordinates, non-finite coordinates, duplicate property/entrance identities, invalid radii, and collisions with existing interaction IDs. Entrance IDs must remain stable across asset updates so persisted locks continue to refer to the same door or gate.

The PlayCanvas runtime now includes `createPropertyInteractablesFromAsset(root, manifest)`. It resolves each entrance from a named node in the instantiated asset hierarchy after `syncHierarchy()`, then uses that node's world position to create the interaction target. Missing node names or invalid transforms fail closed; there is no fallback to the building centre. The manifest adapter is covered by automated tests, but no existing villa/apartment GLB is registered until its actual door/gate nodes have been inspected and authored.

## Runtime access sequence

1. Load the property and entrance security state from Supabase when the owned property enters the loaded world.
2. Approach-and-interact identifies the exact property and entrance ID from the authored manifest.
3. The client calls akwantuo_check_property_access(property_id, entrance_id).
4. The server's decision is authoritative. Missing sessions, RPC failures, malformed responses, or denied decisions fail closed.
5. Physical door/gate interaction and collision state must follow the authoritative decision; hiding a prompt alone is not an access-control boundary.
6. Owner lock changes and guest grants/revocations refresh the local property state after the server confirms success.

## Required integration tests

- purchase succeeds: wallet debit, transaction, ownership, and property security record all commit together;
- insufficient funds or unavailable listing: no partial writes;
- duplicate purchase: no duplicate ownership or debit;
- trusted assignment: only authorized backend path can create ownership;
- transfer: new owner receives control and old-owner grants follow the documented transfer policy;
- owner can enter locked property;
- trusted guest can enter according to grant and lock override;
- untrusted player is denied;
- locked entrance blocks access independently of property lock;
- stale or missing session and RPC errors fail closed;
- entrance manifest rejects invalid/missing coordinates and duplicate IDs;
- property lock and entrance state persist after reload and across sessions.

## Current implementation boundary

The security tables, owner controls, access-check RPC, data-driven entrance registry, empty residential catalogue, and atomic residential purchase RPC are implemented. No live listing, price, property ownership row, or entrance has been fabricated. Remaining work is to author real property catalogue entries from placed assets, connect their authored entrance transforms to the registry, and add the trusted assignment/transfer pathway.