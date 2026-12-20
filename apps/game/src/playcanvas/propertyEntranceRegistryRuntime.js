/**
 * Convert asset-authored entrance placements into PlayCanvas interaction targets.
 * Coordinates must come from the placed property asset; this function never guesses them.
 */
export function createPropertyEntranceInteractables(placements, existingIds = new Set()) {
  const seen = new Set();
  return placements.map((placement) => {
    const propertyId = String(placement.propertyId ?? "").trim();
    const entranceId = String(placement.entranceId ?? "").trim();
    const propertyName = String(placement.propertyName ?? "").trim();
    const entranceName = String(placement.entranceName ?? "").trim();
    if (!propertyId || !entranceId || !propertyName || !entranceName) {
      throw new Error("Property entrance identity and display names are required.");
    }
    const id = `property:${propertyId}:${entranceId}`;
    if (seen.has(id)) throw new Error(`Duplicate property entrance: ${id}`);
    if (existingIds.has(id)) throw new Error(`Property entrance interaction already exists: ${id}`);
    seen.add(id);
    if (!Number.isFinite(placement.x) || !Number.isFinite(placement.z)) {
      throw new Error(`Property entrance ${id} must have finite world coordinates.`);
    }
    const radius = placement.radius ?? 3;
    if (!Number.isFinite(radius) || radius <= 0 || radius > 12) {
      throw new Error(`Property entrance ${id} has an invalid interaction radius.`);
    }
    return {
      id,
      label: `ENTER ${propertyName.toUpperCase()} · ${entranceName.toUpperCase()}`,
      x: placement.x,
      z: placement.z,
      radius,
      property: { propertyId, entranceId }
    };
  });
}
