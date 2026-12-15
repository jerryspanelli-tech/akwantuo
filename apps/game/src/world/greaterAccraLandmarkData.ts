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
    "x": -143,
    "z": 4401,
    "minX": -213,
    "maxX": -73,
    "minZ": 4341,
    "maxZ": 4461
  },
  {
    "id": "the-signature",
    "label": "The Signature",
    "x": 3016,
    "z": 5481,
    "minX": 2946,
    "maxX": 3086,
    "minZ": 5411,
    "maxZ": 5561
  },
  {
    "id": "accra-mall",
    "label": "Accra Mall",
    "x": 2530,
    "z": 5886,
    "minX": 2430,
    "maxX": 2630,
    "minZ": 5786,
    "maxZ": 5986
  },
  {
    "id": "kotoka-airport",
    "label": "Kotoka Airport",
    "x": -710,
    "z": 3888,
    "minX": -830,
    "maxX": -280,
    "minZ": 3838,
    "maxZ": 4028
  },
  {
    "id": "accra-sports-stadium",
    "label": "Accra Sports Stadium",
    "x": -150,
    "z": -820,
    "minX": -260,
    "maxX": -40,
    "minZ": -920,
    "maxZ": -720
  },
  {
    "id": "university-of-ghana",
    "label": "University of Ghana",
    "x": 586,
    "z": 7830,
    "minX": 516,
    "maxX": 776,
    "minZ": 7760,
    "maxZ": 7900
  },
  {
    "id": "kwame-nkrumah-memorial",
    "label": "Kwame Nkrumah Memorial Park",
    "x": -2168,
    "z": 837,
    "minX": -2228,
    "maxX": -2108,
    "minZ": 777,
    "maxZ": 897
  },
  {
    "id": "national-theatre",
    "label": "National Theatre",
    "x": -1169,
    "z": 675,
    "minX": -1239,
    "maxX": -1099,
    "minZ": 605,
    "maxZ": 745
  },
  {
    "id": "black-star-square",
    "label": "Black Star Square / Independence Square",
    "x": -359,
    "z": 216,
    "minX": -439,
    "maxX": -279,
    "minZ": 76,
    "maxZ": 156
  },
  {
    "id": "jamestown-lighthouse",
    "label": "Jamestown Lighthouse",
    "x": -3815,
    "z": -999,
    "minX": -3835,
    "maxX": -3795,
    "minZ": -1019,
    "maxZ": -979
  },
  {
    "id": "osu-castle",
    "label": "Osu Castle (Christiansborg Castle)",
    "x": 1990,
    "z": -405,
    "minX": 1910,
    "maxX": 2070,
    "minZ": -465,
    "maxZ": -345
  }
  ,
  {
    "id": "accra-arts-centre",
    "label": "Accra Arts Centre",
    "x": -1709,
    "z": 216,
    "minX": -1739,
    "maxX": -1679,
    "minZ": 176,
    "maxZ": 256
  }

];