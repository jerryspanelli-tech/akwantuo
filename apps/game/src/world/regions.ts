import type { WorldRegion } from "@akwantuo/shared";

/**
 * Approved Accra game hierarchy: five named game districts containing the
 * 17 neighbourhood areas shown in the approved editable SVG.
 * The hierarchy is gameplay organization, not an official administrative map.
 */
export const GREATER_ACCRA_REGIONS: readonly WorldRegion[] = [
  { id: "greater-accra", name: "Greater Accra", kind: "metropolitan_area", parentId: null, status: "planned" },

  { id: "westhaven-district", name: "Westhaven District", kind: "district", parentId: "greater-accra", status: "planned" },
  { id: "northridge-district", name: "Northridge District", kind: "district", parentId: "greater-accra", status: "planned" },
  { id: "crown-city-district", name: "Crown City District", kind: "district", parentId: "greater-accra", status: "planned" },
  { id: "golden-heights-district", name: "Golden Heights District", kind: "district", parentId: "greater-accra", status: "planned" },
  { id: "azure-coast-district", name: "Azure Coast District", kind: "district", parentId: "greater-accra", status: "planned" },

  { id: "kaneshie", name: "Kaneshie", kind: "neighbourhood", parentId: "westhaven-district", status: "planned" },
  { id: "dansoman", name: "Dansoman", kind: "neighbourhood", parentId: "westhaven-district", status: "planned" },
  { id: "west-coast", name: "West Coast", kind: "neighbourhood", parentId: "westhaven-district", status: "planned" },

  { id: "achimota", name: "Achimota", kind: "neighbourhood", parentId: "northridge-district", status: "planned" },
  { id: "legon", name: "Legon", kind: "neighbourhood", parentId: "northridge-district", status: "planned" },
  { id: "madina-adenta", name: "Madina / Adenta", kind: "neighbourhood", parentId: "northridge-district", status: "planned" },
  { id: "nima-mamobi", name: "Nima / Mamobi", kind: "neighbourhood", parentId: "northridge-district", status: "planned" },

  { id: "accra-central-makola", name: "Accra Central / Makola", kind: "neighbourhood", parentId: "crown-city-district", status: "planned" },
  { id: "osu", name: "Osu — West of Oxford Street", kind: "neighbourhood", parentId: "crown-city-district", status: "planned" },
  { id: "osu-oxford-environs", name: "Osu — Oxford Street and Environs", kind: "neighbourhood", parentId: "crown-city-district", status: "planned" },
  { id: "osu-colonial-township", name: "Osu Colonial Township", kind: "neighbourhood", parentId: "crown-city-district", status: "planned" },

  { id: "airport-city", name: "Airport City", kind: "neighbourhood", parentId: "golden-heights-district", status: "planned" },
  { id: "east-legon", name: "East Legon", kind: "neighbourhood", parentId: "golden-heights-district", status: "planned" },

  { id: "spintex", name: "Spintex", kind: "neighbourhood", parentId: "azure-coast-district", status: "planned" },
  { id: "tema", name: "Tema", kind: "neighbourhood", parentId: "azure-coast-district", status: "planned" },
  { id: "labadi", name: "Labadi", kind: "neighbourhood", parentId: "azure-coast-district", status: "planned" },
  { id: "nungua", name: "Nungua", kind: "neighbourhood", parentId: "azure-coast-district", status: "planned" }
] as const;

export const GREATER_ACCRA_REGION_IDS = GREATER_ACCRA_REGIONS.map((region) => region.id);

export function getWorldRegion(regionId: string): WorldRegion | undefined {
  return GREATER_ACCRA_REGIONS.find((region) => region.id === regionId);
}

export function getChildRegions(parentId: string): WorldRegion[] {
  return GREATER_ACCRA_REGIONS.filter((region) => region.parentId === parentId);
}
