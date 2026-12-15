/**
 * Geographic control points for the Accra world calibration.
 *
 * Coordinates are WGS84 latitude/longitude reference points. The projected
 * game-world positions are deliberately compressed to 55% of ground distance
 * to fit the existing first-release world footprint; they are not survey-grade
 * engineering coordinates. OSM-derived records require OSM attribution and
 * ODbL compliance. Source URLs are retained per point for review.
 */
export type GeographicAccraPoint = Readonly<{
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  source: "OpenStreetMap" | "Overture Maps" | "Ghana Ports and Harbours Authority" | "Wikidata" | "WorldPlaces" | "Third-party location directory" | "GeoNames";
  sourceUrl: string;
  osmId?: string;
}>;

export type GeographicWorldPoint = Readonly<{ x: number; z: number }>;

export const ACCRA_GEOGRAPHIC_PROJECTION = {
  origin: { latitude: 5.60392, longitude: -0.16829 },
  originWorld: { x: 1700, z: 950 },
  metresPerDegreeLatitude: 111320,
  metresPerDegreeLongitudeAtOrigin: 111320 * Math.cos(5.60392 * Math.PI / 180),
  scale: 0.55,
  axis: { east: "+X", north: "+Z" }
} as const;

/** Stable named anchors used to validate the corrected Accra geography. */
export const ACCRA_GEOGRAPHIC_CONTROL_POINTS: readonly GeographicAccraPoint[] = [
  {
    id: "kotoka-airport",
    label: "Kotoka International Airport",
    latitude: 5.60392,
    longitude: -0.16829,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/16944254",
    osmId: "way/167081531"
  },
  {
    id: "accra-mall",
    label: "Accra Mall",
    latitude: 5.62228,
    longitude: -0.17345,
    source: "Overture Maps",
    sourceUrl: "https://exploreghanaguide.com/directory/shopping-and-markets/accra/accra-mall-limited"
  },
  {
    id: "airport-city",
    label: "Airport City",
    latitude: 5.5987522,
    longitude: -0.1768105,
    source: "Wikidata",
    sourceUrl: "https://www.wikidata.org/wiki/Q20088952"
  },
  {
    id: "kwame-nkrumah-circle",
    label: "Kwame Nkrumah Circle",
    latitude: 5.56922,
    longitude: -0.21528,
    source: "OpenStreetMap",
    sourceUrl: "https://gh.geoview.info/kwame_nkrumah_circle,11664610w",
    osmId: "way/11664610"
  },
  {
    id: "mallam-junction",
    label: "Mallam Junction",
    latitude: 5.56983,
    longitude: -0.28595,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/N4739884021",
    osmId: "node/4739884021"
  },
  {
    id: "37-military-hospital",
    label: "37 Military Hospital",
    latitude: 5.58691,
    longitude: -0.18471,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/W786143438",
    osmId: "way/786143438"
  },
  {
    id: "osu-castle",
    label: "Osu Castle (Christiansborg Castle)",
    latitude: 5.54743,
    longitude: -0.18473,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/16937224",
    osmId: "way/11827738"
  },
  {
    id: "makola-market",
    label: "Makola Market",
    latitude: 5.54807,
    longitude: -0.20693,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/N7514623108",
    osmId: "node/7514623108"
  },
  {
    id: "jamestown-lighthouse",
    label: "Jamestown Lighthouse",
    latitude: 5.53309,
    longitude: -0.21213,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/W316143859",
    osmId: "way/316143859"
  },
  {
    id: "labadi-beach",
    label: "Labadi Beach",
    latitude: 5.56391,
    longitude: -0.13797,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/32273832",
    osmId: "way/11949352"
  },
  {
    id: "university-of-ghana",
    label: "University of Ghana, Legon",
    latitude: 5.64942,
    longitude: -0.18674,
    source: "Overture Maps",
    sourceUrl: "https://exploreghanaguide.com/directory/universities/accra/university-of-ghana-legon"
  },
  {
    id: "east-legon",
    label: "East Legon",
    latitude: 5.63548,
    longitude: -0.16172,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/N373823745",
    osmId: "node/373823745"
  },
  {
    id: "tetteh-quarshie-interchange",
    label: "Tetteh Quarshie Interchange",
    latitude: 5.62427,
    longitude: -0.17304,
    source: "OpenStreetMap",
    sourceUrl: "https://gh.geoview.info/tetteh_quarshie_interchange,1014251583n",
    osmId: "node/1014251583"
  },
  {
    id: "jubilee-house",
    label: "Jubilee House",
    latitude: 5.57975,
    longitude: -0.18845,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/W33912638",
    osmId: "way/33912638"
  },
  {
    id: "nungua",
    label: "Nungua",
    latitude: 5.6011,
    longitude: -0.0704,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/16939616",
    osmId: "node/2629102452"
  },
  {
    id: "tema",
    label: "Tema",
    latitude: 5.6596,
    longitude: -0.0097,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/Tema",
    osmId: "node/735505132"
  },
  {
    id: "villaggio-vista",
    label: "Villaggio Vista",
    latitude: 5.6205,
    longitude: -0.17809,
    source: "WorldPlaces",
    sourceUrl: "https://ghana.worldplaces.me/real-estate-agents-in-accra/39249518-villaggio-vista.html"
  },
  {
    id: "the-signature",
    label: "The Signature Apartments",
    latitude: 5.635828,
    longitude: -0.161359,
    source: "Third-party location directory",
    sourceUrl: "https://www.ehotelsreviews.com/the-signature-12250158-en"
  },
  {
    id: "accra-sports-stadium",
    label: "Accra Sports Stadium",
    latitude: 5.55145,
    longitude: -0.19234,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/25585136",
    osmId: "way/11526929"
  },
  {
    id: "kwame-nkrumah-memorial",
    label: "Kwame Nkrumah Memorial Park",
    latitude: 5.54459,
    longitude: -0.20287,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/W13787230",
    osmId: "way/13787230"
  },
  {
    id: "national-theatre",
    label: "National Theatre of Ghana",
    latitude: 5.55367,
    longitude: -0.20059,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/N107538150",
    osmId: "node/107538150"
  },
  {
    id: "black-star-square",
    label: "Black Star Square",
    latitude: 5.54745,
    longitude: -0.19257,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/25585134",
    osmId: "way/11529315"
  },
  {
    id: "accra-arts-centre",
    label: "Accra Arts Centre",
    latitude: 5.545627,
    longitude: -0.2014851,
    source: "Third-party location directory",
    sourceUrl: "https://evendo.com/locations/ghana/greater-accra-region/attraction/accra-arts-centre"
  },
  {
    id: "achimota",
    label: "Achimota",
    latitude: 5.6242,
    longitude: -0.22768,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/16957770",
    osmId: "node/373425495"
  },
  {
    id: "madina",
    label: "Madina",
    latitude: 5.6865,
    longitude: -0.1677,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/16942338",
    osmId: "node/4509337287"
  },
  {
    id: "adenta",
    label: "Adenta",
    latitude: 5.71417,
    longitude: -0.15418,
    source: "GeoNames",
    sourceUrl: "https://www.geonames.org/7648641/adenta.html"
  },
  {
    id: "dansoman",
    label: "Dansoman",
    latitude: 5.54485,
    longitude: -0.26807,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/16945754",
    osmId: "node/132395712"
  },
  {
    id: "kaneshie",
    label: "Kaneshie",
    latitude: 5.56658,
    longitude: -0.23446,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/29260090",
    osmId: "node/132399025"
  },
  {
    id: "spintex",
    label: "Spintex Road",
    latitude: 5.62883,
    longitude: -0.0902,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/29259668",
    osmId: "node/6614171807"
  },
  {
    id: "nima",
    label: "Nima",
    latitude: 5.58203,
    longitude: -0.19877,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/16940438",
    osmId: "node/105938734"
  },
  {
    id: "ofankor",
    label: "Ofankor",
    latitude: 5.66365,
    longitude: -0.26523,
    source: "OpenStreetMap",
    sourceUrl: "https://mapcarta.com/16938586",
    osmId: "node/8768636604"
  },
  {
    id: "tema-port",
    label: "Port of Tema",
    latitude: 5.63333,
    longitude: 0.01667,
    source: "Ghana Ports and Harbours Authority",
    sourceUrl: "https://www.ghanaports.gov.gh/page/index/7/9YTNXVYZ/Navigation-Information"
  }
] as const;

/** Convert WGS84 coordinates to the compressed local game-world metric plane. */
export function geographicAccraPointToWorld(point: Pick<GeographicAccraPoint, "latitude" | "longitude">): GeographicWorldPoint {
  const projection = ACCRA_GEOGRAPHIC_PROJECTION;
  const eastMetres =
    (point.longitude - projection.origin.longitude) *
    projection.metresPerDegreeLongitudeAtOrigin;
  const northMetres =
    (point.latitude - projection.origin.latitude) *
    projection.metresPerDegreeLatitude;
  return {
    x: projection.originWorld.x + eastMetres * projection.scale,
    z: projection.originWorld.z + northMetres * projection.scale
  };
}

export function getAccraGeographicControlPoint(id: string): GeographicAccraPoint | undefined {
  return ACCRA_GEOGRAPHIC_CONTROL_POINTS.find((point) => point.id === id);
}

/** Reject duplicate IDs, invalid WGS84 values and missing provenance. */
export function isAccraGeographicControlSetValid(): boolean {
  const ids = ACCRA_GEOGRAPHIC_CONTROL_POINTS.map((point) => point.id);
  return ids.length >= 10 &&
    new Set(ids).size === ids.length &&
    ACCRA_GEOGRAPHIC_CONTROL_POINTS.every((point) =>
      point.id.trim().length > 0 &&
      point.label.trim().length > 0 &&
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude) &&
      point.latitude >= -90 && point.latitude <= 90 &&
      point.longitude >= -180 && point.longitude <= 180 &&
      point.sourceUrl.startsWith("https://")
    );
}
