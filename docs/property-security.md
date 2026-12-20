# AKWANTUO player-owned property security

## Current implementation

The reusable security data model and owner controls are in place:

- `player_properties` stores owner, property identity and whole-property lock state.
- `property_entrances` stores each independently lockable entrance.
- `property_access_grants` stores trusted guest permissions.
- The PlayCanvas interaction handler calls the server-side access-check RPC and fails closed if a session or a valid decision is unavailable.
- The owner panel loads only rows owned by the signed-in player and exposes whole-property lock, entrance locks, and trusted-player grant/revoke controls.

## Connecting a placed property asset

`src/playcanvas/propertyEntranceRegistry.ts` converts explicit asset-authored placement data into the interaction targets consumed by `world.interactables`.

The property scene/asset integration must supply, for every real entrance:

- the database `propertyId`;
- the database `entranceId`;
- property and entrance display names;
- the actual placed entrance centre in world `x` and `z` coordinates;
- an optional interaction radius.

Do not estimate, derive from a district label, or invent door/gate coordinates. Duplicate property/entrance identities, invalid coordinates, and collisions with existing interaction IDs are rejected.

Once a property asset loader has its real transform data, it can append the returned targets to the existing world interaction list. The existing `enter()` handler then calls `checkPropertyAccess` before allowing the player to proceed.

## Ownership and registration boundary

The current district property catalogue is descriptive world content; it is not a player ownership ledger. It must not be copied into `player_properties` or treated as player-owned homes.

The game repository does not yet have a trusted property purchase/transfer service or a live placed-house ownership registry. Therefore, no placeholder homes, guessed entrance locations, or browser-authorized property registrations are created by this feature. A trusted server-side ownership/purchase flow must register the property and its entrances before the owner panel can manage it.

## Verification

Run from the repository root: `npm run typecheck`

Run the property security unit tests from the game workspace: `npm run test:property-security --workspace @akwantuo/game`

The unit tests cover fail-closed access decisions and explicit entrance placement validation.