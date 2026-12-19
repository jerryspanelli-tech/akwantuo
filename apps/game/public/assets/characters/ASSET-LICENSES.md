# AKWANTUO character asset provenance

This file distinguishes the character asset currently used by the PlayCanvas game from the separately archived models.

## Current PlayCanvas player model

The active game loads:

`/assets/characters/generated/player.glb`

The file is generated during the game prebuild by `ara3d@0.9.0` using `character-configs/player.json`, with idle, walk and run animations at low detail. It is a build output and is not currently committed as a binary asset. A fresh build therefore regenerates it. Keep the generator version and configuration under source control; verify the generated GLB and its licence/provenance before redistribution.

## Archived character models (not wired into runtime)

Four GLB files are preserved under `assets/archive/characters/`:
- `akwantuo-male.glb`
- `akwantuo-female.glb`
- `idle.glb`
- `walk.glb`

They originate from [Mesh2Motion/mesh2motion-app](https://github.com/Mesh2Motion/mesh2motion-app):
- Male source: `static/assets/human/variations/psx-28-hm.glb`
- Female source: `static/assets/human/variations/psx-28-female-hm.glb`
- Idle source: `static/assets/human/animations/idle-a.glb`
- Walk source: `static/assets/human/animations/walk.glb`

The source repository dedicates its 3D models, rigs and animations to **CC0 1.0 Universal** in `LICENSE-CC0.MD`; its credits identify Quaternius as the source of the base human model, rig and animations. See `assets/archive/characters/README.md`.

These archived files are backups only. They have not been tested as drop-in replacements for the current generated player asset.

## Outstanding asset provenance

The current traffic and sports-car models are loaded from external `tevy.dev` GLB URLs. Their licence terms and a permanent local backup have not yet been verified. Do not redistribute those model files until the applicable licence is confirmed.
