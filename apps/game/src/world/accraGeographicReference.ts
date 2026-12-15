/**
 * OpenStreetMap-derived geographic control points for the AKWANTUO Accra map.
 *
 * This is a reference layer only. It does NOT move existing game entities,
 * road geometry, district polygons, spawn points or PlayCanvas coordinates.
 *
 * Coordinates were transcribed from OSM-linked Mapcarta feature pages. The
 * listed OSM element IDs are included so the source geometry can be checked
 * directly in OpenStreetMap before any production alignment is approved.
 *
 * Projection: local equirectangular metres around the Accra city control point.
 * Suitable for regional visual alignment checks; not a cadastral/survey-grade
 * projection. Use the original latitude/longitude for authoritative references.
 */

export type GeographicControlPoint = Readonly<{
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  osmType: "node" | "way";
  osmId: number;
  osmUrl: string;
  sourceUrl: string;
  confidence: "high" | "medium";
  note?: string;
}>;

export const ACCRA_GEO_REFERENCE_ORIGIN = {
  id: "accra-city",
  name: "Accra city reference origin",
  latitude: 5.5571,
  longitude: -0.2012,
  osmType: "node",
  osmId: 27565080,
  osmUrl: "https://www.openstreetmap.org/node/27565080",
  sourceUrl: "https://mapcarta.com/Accra"
} as const;

/**
 * Verified named geographic controls, not district boundaries.
 * Coordinates are WGS84 latitude/longitude in decimal degrees.
 */
export const ACCRA_OSM_CONTROL_POINTS: readonly GeographicControlPoint[] = [
  {
    id: "accra-city",
    name: "Accra",
    latitude: 5.5571,
    longitude: -0.2012,
    osmType: "node",
    osmId: 27565080,
    osmUrl: "https://www.openstreetmap.org/node/27565080",
    sourceUrl: "https://mapcarta.com/Accra",
    confidence: "high",
    note: "City place node; projection origin only, not a district centroid."
  },
  {
    id: "osu",
    name: "Osu",
    latitude: 5.56059,
    longitude: -0.18244,
    osmType: "node",
    osmId: 102778320,
    osmUrl: "https://www.openstreetmap.org/node/102778320",
    sourceUrl: "https://mapcarta.com/29259622",
    confidence: "high",
    note: "OSM place=suburb node."
  },
  {
    id: "kotoka-airport",
    name: "Kotoka International Airport",
    latitude: 5.60392,
    longitude: -0.16829,
    osmType: "way",
    osmId: 167081531,
    osmUrl: "https://www.openstreetmap.org/way/167081531",
    sourceUrl: "https://mapcarta.com/16944254",
    confidence: "high",
    note: "Aerodrome feature; coordinate is the mapped feature reference point."
  },
  {
    id: "korle-bu-teaching-hospital",
    name: "Korle-Bu Teaching Hospital",
    latitude: 5.53808,
    longitude: -0.2272,
    osmType: "way",
    osmId: 303162760,
    osmUrl: "https://www.openstreetmap.org/way/303162760",
    sourceUrl: "https://mapcarta.com/35530168",
    confidence: "high",
    note: "Hospital feature; use feature geometry for footprint alignment."
  },
  {
    id: "kwame-nkrumah-memorial-park",
    name: "Kwame Nkrumah Memorial Park",
    latitude: 5.54459,
    longitude: -0.20287,
    osmType: "way",
    osmId: 13787230,
    osmUrl: "https://www.openstreetmap.org/way/13787230",
    sourceUrl: "https://mapcarta.com/W13787230",
    confidence: "high",
    note: "Park/attraction feature."
  },
  {
    id: "jamestown-lighthouse",
    name: "Jamestown Lighthouse",
    latitude: 5.53309,
    longitude: -0.21213,
    osmType: "way",
    osmId: 316143859,
    osmUrl: "https://www.openstreetmap.org/way/316143859",
    sourceUrl: "https://mapcarta.com/W316143859",
    confidence: "high",
    note: "Lighthouse building feature."
  },
  {
    id: "labadi-beach",
    name: "Labadi Beach",
    latitude: 5.56391,
    longitude: -0.13797,
    osmType: "way",
    osmId: 11949352,
    osmUrl: "https://www.openstreetmap.org/way/11949352",
    sourceUrl: "https://mapcarta.com/32273832",
    confidence: "medium",
    note: "Mapped hotel/commercial feature associated with the Labadi Beach place; verify the beach shoreline separately."
  },
  {
    id: "legon",
    name: "Legon",
    latitude: 5.64766,
    longitude: -0.19603,
    osmType: "node",
    osmId: 8404233112,
    osmUrl: "https://www.openstreetmap.org/node/8404233112",
    sourceUrl: "https://mapcarta.com/16942524",
    confidence: "high",
    note: "OSM place=town node; separate from the full University of Ghana campus boundary."
  },
  {
    id: "tema-harbour",
    name: "Tema Harbour",
    latitude: 5.63333,
    longitude: 0.01667,
    osmType: "node",
    osmId: 0,
    osmUrl: "https://www.openstreetmap.org/",
    sourceUrl: "https://mapcarta.com/16935074",
    confidence: "medium",
    note: "Mapcarta identifies this as a GeoNames harbour point, not a verified OSM element. Do not use as an OSM geometry control until the harbour polygon is fetched."
  },
  {
    id: "makola",
    name: "Makola Shopping Mall / Market area",
    latitude: 5.54695,
    longitude: -0.20669,
    osmType: "way",
    osmId: 775919000,
    osmUrl: "https://www.openstreetmap.org/way/775919000",
    sourceUrl: "https://mapcarta.com/W775919000",
    confidence: "medium",
    note: "OSM feature is Makola Shopping Mall; use as a local control near Makola, not as the full market boundary."
  },
  {
    id: "37-military-hospital",
    name: "37 Military Hospital",
    latitude: 5.58691,
    longitude: -0.18471,
    osmType: "way",
    osmId: 786143438,
    osmUrl: "https://www.openstreetmap.org/way/786143438",
    sourceUrl: "https://mapcarta.com/W786143438",
    confidence: "high",
    note: "Hospital polygon feature."
  }
] as const;

const METRES_PER_DEGREE_LATITUDE = 111_320;
const ORIGIN_LATITUDE_RADIANS = ACCRA_GEO_REFERENCE_ORIGIN.latitude * Math.PI / 180;
const METRES_PER_DEGREE_LONGITUDE =
  METRES_PER_DEGREE_LATITUDE * Math.cos(ORIGIN_LATITUDE_RADIANS);

export type AccraReferenceMetres = Readonly<{ eastM: number; northM: number }>;

/** Convert WGS84 controls to local metres (+east, +north) around central Accra. */
export function toAccraReferenceMetres(
  latitude: number,
  longitude: number
): AccraReferenceMetres {
  return {
    eastM: (longitude - ACCRA_GEO_REFERENCE_ORIGIN.longitude) * METRES_PER_DEGREE_LONGITUDE,
    northM: (latitude - ACCRA_GEO_REFERENCE_ORIGIN.latitude) * METRES_PER_DEGREE_LATITUDE
  };
}

export const ACCRA_OSM_CONTROL_POINTS_LOCAL = ACCRA_OSM_CONTROL_POINTS.map((point) => ({
  ...point,
  ...toAccraReferenceMetres(point.latitude, point.longitude)
}));

export function isAccraOsmReferenceValid(): boolean {
  const ids = ACCRA_OSM_CONTROL_POINTS.map((point) => point.id);
  return new Set(ids).size === ids.length &&
    ACCRA_OSM_CONTROL_POINTS.every((point) =>
      point.id.length > 0 &&
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude) &&
      point.latitude >= 5.3 && point.latitude <= 5.8 &&
      point.longitude >= -0.4 && point.longitude <= 0.2 &&
      point.osmId >= 0
    );
}
