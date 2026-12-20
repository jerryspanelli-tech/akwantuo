export type PropertyEntrancePlacement = Readonly<{
  propertyId: string;
  propertyName: string;
  entranceId: string;
  entranceName: string;
  x: number;
  z: number;
  radius?: number;
}>;

export type PropertyEntranceInteractable = Readonly<{
  id: string;
  label: string;
  x: number;
  z: number;
  radius: number;
  property: Readonly<{ propertyId: string; entranceId: string }>;
}>;

/**
 * Convert asset-authored entrance placements into PlayCanvas interaction targets.
 * Coordinates must come from the placed property asset; this function never guesses them.
 */
export function createPropertyEntranceInteractables(
  placements: readonly PropertyEntrancePlacement[],
  existingIds: ReadonlySet<string> = new Set()
): PropertyEntranceInteractable[] {
  const seen = new Set<string>();
  return placements.map((placement) => {
    const propertyId = placement.propertyId.trim();
    const entranceId = placement.entranceId.trim();
    const propertyName = placement.propertyName.trim();
    const entranceName = placement.entranceName.trim();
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
