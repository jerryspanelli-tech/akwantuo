import type { PropertyEntranceInteractable } from "./propertyEntranceRegistryRuntime.js";

export type PropertyAssetEntranceManifest = Readonly<{
  entranceId: string;
  entranceName: string;
  nodeName: string;
  radius?: number;
}>;
export type PropertyAssetManifest = Readonly<{
  propertyId: string;
  propertyName: string;
  entrances: readonly PropertyAssetEntranceManifest[];
}>;
export type PropertyAssetNode = Readonly<{
  findByName(name: string): { getPosition(): { x: number; z: number } } | null;
}>;
export function createPropertyInteractablesFromAsset(
  root: PropertyAssetNode,
  manifest: PropertyAssetManifest,
  existingIds?: ReadonlySet<string>
): PropertyEntranceInteractable[];
