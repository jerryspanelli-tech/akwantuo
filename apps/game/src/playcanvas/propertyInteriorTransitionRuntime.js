/**
 * Engine-agnostic stateful interior transition for the PlayCanvas property flow.
 * The caller must supply authored spawn/return transforms and a successful
 * authorization result. This module never invents world coordinates.
 */
const finitePosition = (value) => value && Number.isFinite(value.x) &&
  Number.isFinite(value.y) && Number.isFinite(value.z);

const copyPosition = (value) => ({ x: value.x, y: value.y, z: value.z });

export function createPropertyInteriorTransition() {
  let active = null;

  return {
    get activeProperty() {
      return active ? { propertyId: active.propertyId, entranceId: active.entranceId } : null;
    },

    enter({
      authorization, propertyId, entranceId, player, interiorRoot,
      interiorSpawn, exteriorReturnPosition
    }) {
      const id = String(propertyId ?? "").trim();
      const entrance = String(entranceId ?? "").trim();
      if (active) return { status: "already_inside" };
      if (authorization?.status !== "authorized") return { status: "unauthorized" };
      if (!id || !entrance || !player || typeof player.getPosition !== "function" ||
          typeof player.setPosition !== "function" || !interiorRoot ||
          typeof interiorRoot.enabled !== "boolean" ||
          typeof interiorRoot.setEnabled !== "function" ||
          !finitePosition(interiorSpawn) || !finitePosition(exteriorReturnPosition)) {
        return { status: "invalid_transition_data" };
      }

      const previousPosition = player.getPosition();
      if (!finitePosition(previousPosition)) return { status: "invalid_player_position" };
      const previousRootEnabled = interiorRoot.enabled;
      const returnPosition = copyPosition(exteriorReturnPosition);
      const spawn = copyPosition(interiorSpawn);

      try {
        interiorRoot.setEnabled(true);
        player.setPosition(spawn.x, spawn.y, spawn.z);
        active = {
          propertyId: id,
          entranceId: entrance,
          player,
          interiorRoot,
          returnPosition,
          previousRootEnabled
        };
        return { status: "entered", propertyId: id, entranceId: entrance };
      } catch (error) {
        try { player.setPosition(previousPosition.x, previousPosition.y, previousPosition.z); } catch {}
        try { interiorRoot.setEnabled(previousRootEnabled); } catch {}
        return { status: "transition_error", error };
      }
    },

    exit() {
      if (!active) return { status: "not_inside" };
      const current = active;
      try {
        current.interiorRoot.setEnabled(current.previousRootEnabled);
        current.player.setPosition(
          current.returnPosition.x,
          current.returnPosition.y,
          current.returnPosition.z
        );
        active = null;
        return { status: "exited", propertyId: current.propertyId };
      } catch (error) {
        // Keep the session active so the player is not left without a valid
        // retry path if the exterior restore operation fails.
        try { current.interiorRoot.setEnabled(true); } catch {}
        return { status: "transition_error", error };
      }
    }
  };
}
