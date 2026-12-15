export type MapRegionAnchor = Readonly<{ regionId: string; x: number; z: number }>;

/**
 * Region anchor positions derived from approved SVG neighbourhood polygon
 * centroids and the same gameplay transform used for roads and landmarks.
 */
export const APPROVED_MAP_REGION_ANCHORS: readonly MapRegionAnchor[] = [
  { regionId: "greater-accra", x: 2200, z: 900 },

  // Five district anchors are for map/UI grouping, not building clusters.
  { regionId: "westhaven-district", x: -6349, z: 2699 },
  { regionId: "northridge-district", x: -511, z: 7426 },
  { regionId: "crown-city-district", x: -879, z: 162 },
  { regionId: "golden-heights-district", x: 1222, z: 4199 },
  { regionId: "azure-coast-district", x: 2856, z: -584 },

  // Seventeen neighbourhood anchors use polygon centroids; West Coast is
  // nudged slightly east to remain inside the current playable world bounds.
  { regionId: "kaneshie", x: -6183, z: 4438 },
  { regionId: "dansoman", x: -6380, z: 608 },
  { regionId: "west-coast", x: -7900, z: -1410 },
  { regionId: "achimota", x: -5452, z: 7957 },
  { regionId: "legon", x: -1165, z: 8444 },
  { regionId: "madina-adenta", x: 3576, z: 7517 },
  { regionId: "nima-mamobi", x: -2828, z: 3044 },
  { regionId: "accra-central-makola", x: -1872, z: 236 },
  { regionId: "osu", x: 1188, z: -165 },
  { regionId: "osu-oxford-environs", x: 2147, z: -70 },
  { regionId: "osu-colonial-township", x: 2890, z: 107 },
  { regionId: "airport-city", x: -1056, z: 4406 },
  { regionId: "east-legon", x: 4374, z: 3914 },
  { regionId: "spintex", x: 5856, z: 626 },
  { regionId: "tema", x: 7692, z: -1259 },
  { regionId: "labadi", x: -4854, z: -1893 },
  { regionId: "nungua", x: 255, z: -1870 }
] as const;
