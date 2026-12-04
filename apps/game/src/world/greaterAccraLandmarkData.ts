export interface LandmarkFootprint {
  readonly x: number;
  readonly z: number;
  readonly id: string;
  readonly label: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** World-space bounds measured from the existing landmark builder coordinates. */
export const GREATER_ACCRA_LANDMARK_FOOTPRINTS: readonly LandmarkFootprint[] = [
  {
    "id": "villaggio-vista",
    "label": "Villaggio Vista",
    "x": 650,
    "z": 1770,
    "minX": 580,
    "maxX": 720,
    "minZ": 1710,
    "maxZ": 1830
  },
  {
    "id": "the-signature",
    "label": "The Signature",
    "x": 3750,
    "z": 2260,
    "minX": 3680,
    "maxX": 3820,
    "minZ": 2190,
    "maxZ": 2340
  },
  {
    "id": "accra-mall",
    "label": "Accra Mall",
    "x": 3290,
    "z": 2240,
    "minX": 3180,
    "maxX": 3400,
    "minZ": 2090,
    "maxZ": 2390
  },
  {
    "id": "kotoka-airport",
    "label": "Kotoka Airport",
    "x": 1700,
    "z": 950,
    "minX": 1450,
    "maxX": 1950,
    "minZ": 875,
    "maxZ": 1025
  },
  {
    "id": "accra-sports-stadium",
    "label": "Accra Sports Stadium",
    "x": -150,
    "z": -820,
    "minX": -305,
    "maxX": 5,
    "minZ": -920,
    "maxZ": -720
  },
  {
    "id": "university-of-ghana",
    "label": "University of Ghana",
    "x": 3350,
    "z": 3550,
    "minX": 3255,
    "maxX": 3445,
    "minZ": 3480,
    "maxZ": 3620
  },
  {
    "id": "kwame-nkrumah-memorial",
    "label": "Kwame Nkrumah Memorial Park",
    "x": -760,
    "z": 300,
    "minX": -815,
    "maxX": -705,
    "minZ": 244,
    "maxZ": 356
  },
  {
    "id": "national-theatre",
    "label": "National Theatre",
    "x": -80,
    "z": -420,
    "minX": -150,
    "maxX": -10,
    "minZ": -490,
    "maxZ": -345
  },
  {
    "id": "black-star-square",
    "label": "Black Star Square / Independence Square",
    "x": -250,
    "z": -1550,
    "minX": -376,
    "maxX": -124,
    "minZ": -1692,
    "maxZ": -1408
  },
  {
    "id": "jamestown-lighthouse",
    "label": "Jamestown Lighthouse",
    "x": -2300,
    "z": -1850,
    "minX": -2330,
    "maxX": -2270,
    "minZ": -1874,
    "maxZ": -1826
  },
  {
    "id": "osu-castle",
    "label": "Osu Castle (Christiansborg Castle)",
    "x": 1150,
    "z": -2100,
    "minX": 1070,
    "maxX": 1230,
    "minZ": -2160,
    "maxZ": -2040
  },
  {
    "id": "accra-arts-centre",
    "label": "Accra Arts Centre",
    "x": -1250,
    "z": 250,
    "minX": -1340,
    "maxX": -1160,
    "minZ": 185,
    "maxZ": 315
  }

];
/** Guard the single-source landmark collision/streaming footprint registry. */
export function isGreaterAccraLandmarkFootprintRegistryValid(): boolean {
  const ids = new Set<string>();
  const labels = new Set<string>();
  for (const item of GREATER_ACCRA_LANDMARK_FOOTPRINTS) {
    const normalizedId = item.id.trim().toLocaleLowerCase();
    const normalizedLabel = item.label.trim().toLocaleLowerCase();
    if (!normalizedId || ids.has(normalizedId) || !normalizedLabel || labels.has(normalizedLabel)) return false;
    ids.add(normalizedId);
    labels.add(normalizedLabel);
    if (![item.x, item.z, item.minX, item.maxX, item.minZ, item.maxZ].every(Number.isFinite)) return false;
    if (item.maxX <= item.minX || item.maxZ <= item.minZ) return false;
    if (item.x < item.minX || item.x > item.maxX || item.z < item.minZ || item.z > item.maxZ) return false;
  }
  // Distinct landmark collision/streaming footprints must not occupy the
  // same ground area. Touching edges are allowed; positive-area overlap is not.
  for (let first = 0; first < GREATER_ACCRA_LANDMARK_FOOTPRINTS.length; first++) {
    const a = GREATER_ACCRA_LANDMARK_FOOTPRINTS[first];
    for (let second = first + 1; second < GREATER_ACCRA_LANDMARK_FOOTPRINTS.length; second++) {
      const b = GREATER_ACCRA_LANDMARK_FOOTPRINTS[second];
      const overlapsX = a.minX < b.maxX && a.maxX > b.minX;
      const overlapsZ = a.minZ < b.maxZ && a.maxZ > b.minZ;
      if (overlapsX && overlapsZ) return false;
    }
  }
  return ids.size === 12;
}
