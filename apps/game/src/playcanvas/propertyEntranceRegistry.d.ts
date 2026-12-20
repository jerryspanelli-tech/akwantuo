export type PropertyEntrancePlacement = Readonly<{
  propertyId: string; propertyName: string; entranceId: string; entranceName: string;
  x: number; z: number; radius?: number;
}>;
export type PropertyEntranceInteractable = Readonly<{
  id: string; label: string; x: number; z: number; radius: number;
  property: Readonly<{ propertyId: string; entranceId: string }>;
}>;
export function createPropertyEntranceInteractables(
  placements: readonly PropertyEntrancePlacement[],
  existingIds?: ReadonlySet<string>
): PropertyEntranceInteractable[];
