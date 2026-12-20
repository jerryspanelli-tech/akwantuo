import { createPropertyEntranceInteractables } from "./propertyEntranceRegistryRuntime.js";

/**
 * Resolve authored entrance node names from an instantiated PlayCanvas asset.
 * Call only after the asset hierarchy has been synchronized. No fallback or
 * guessed building-centre coordinates are permitted.
 */
export function createPropertyInteractablesFromAsset(root, manifest, existingIds = new Set()) {
  if (!root || typeof root.findByName !== "function") {
    throw new Error("A loaded property asset root with findByName() is required.");
  }
  if (!manifest || !Array.isArray(manifest.entrances) || manifest.entrances.length === 0) {
    throw new Error("A property asset manifest must define at least one entrance.");
  }

  const placements = manifest.entrances.map((entrance) => {
    const nodeName = String(entrance.nodeName ?? "").trim();
    if (!nodeName) throw new Error("Every authored property entrance needs a node name.");
    const node = root.findByName(nodeName);
    if (!node || typeof node.getPosition !== "function") {
      throw new Error(`Property asset is missing authored entrance node: ${nodeName}`);
    }
    const position = node.getPosition();
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) {
      throw new Error(`Authored entrance node ${nodeName} has invalid world coordinates.`);
    }
    return {
      propertyId: manifest.propertyId,
      propertyName: manifest.propertyName,
      entranceId: entrance.entranceId,
      entranceName: entrance.entranceName,
      x: position.x,
      z: position.z,
      radius: entrance.radius
    };
  });

  return createPropertyEntranceInteractables(placements, existingIds);
}
