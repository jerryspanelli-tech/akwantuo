# AKWANTUO character asset provenance

- Player model: generated from `character-configs/player.json` (medium detail, contemporary Ghanaian streetwear).
- Male pedestrian variant: generated from `character-build/male.params.json` (low detail, Kente tunic and trousers).
- Female pedestrian variant: generated from `character-build/female.params.json` (low detail, Ankara outfit and box braids).
- All exported GLBs embed materials, use a game humanoid rig and include Idle, Walk and Run clips.
- Ara 3D Gen source: https://github.com/olatunde85/3d-gen (MIT).
- MakeHuman base data: CC0 1.0.
- CMU Graphics Lab motion-capture clips permit commercial product use; motion data must not be resold separately.

The player and NPC GLBs are generated and optimized during the game build; generated binary files are not committed to the repository.

## Vehicles

- Player-controlled yellow taxi: [tevy Yellow Taxi Cab](https://tevy.dev/models/yellow-taxi), pinned v1 LOD0 GLB. CC0 1.0 public-domain dedication; 39,690 triangles, approximately 679 KB, 2.13 × 1.67 × 5.05 m. Four wheel pivots are animated from vehicle speed.
- Ambient taxi, city taxi, kei van and pickup traffic use tevy pinned v1 LOD2 GLBs for lower mobile rendering cost. tevy's model catalogue and documentation state that its models are CC0 1.0 and directly downloadable without an account.

