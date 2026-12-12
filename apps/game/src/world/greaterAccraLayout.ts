import type { RoadNetworkSegment } from "@akwantuo/shared";
import { GREATER_ACCRA_ROAD_NETWORK } from "./roadNetwork";
import { GREATER_ACCRA_REGIONS } from "./regions";

/**
 * First spatial layout for the Greater Accra game world.
 *
 * Local map coordinates are metres: +X east, +Z north, Y elevation.
 * The layout is intentionally compressed and stylised for gameplay. It is
 * not a GPS survey, official boundary dataset or engineering alignment.
 */
export type MapPoint = Readonly<{ x: number; z: number }>;
export type MapNodePosition = Readonly<MapPoint & { nodeId: string }>;
export type MapRegionAnchor = Readonly<MapPoint & { regionId: string }>;
export type CoastlinePoint = Readonly<MapPoint & { order: number }>;
export type MapRoadPath = Readonly<{
  roadSegmentId: string;
  points: readonly MapPoint[];
  playableInFirstRelease: boolean;
  designNote: string;
}>;

export const GREATER_ACCRA_MAP_EXTENT = {
  minX: -8000,
  maxX: 13000,
  minZ: -5000,
  maxZ: 8500,
  widthM: 21000,
  depthM: 13500,
  coordinateUnit: "metres",
  orientation: { east: "+X", north: "+Z", south: "coastline / Gulf of Guinea" }
} as const;

/** Approximate district anchors used to organise later streets and landmarks. */
export const GREATER_ACCRA_REGION_ANCHORS: readonly MapRegionAnchor[] = [
  { regionId: "greater-accra", x: 2200, z: 900 },
  { regionId: "airport-city", x: 1100, z: 350 },
  { regionId: "east-legon", x: 3900, z: 2100 },
  { regionId: "legon", x: 3300, z: 3400 },
  { regionId: "madina-adenta", x: 5700, z: 1700 },
  { regionId: "achimota", x: -1800, z: 2200 },
  { regionId: "accra-central-makola", x: -500, z: 350 },
  { regionId: "osu", x: 1100, z: -1250 },
  { regionId: "labadi", x: 2550, z: -1950 },
  { regionId: "dansoman", x: -5100, z: -850 },
  { regionId: "kaneshie", x: -2800, z: -250 },
  { regionId: "spintex", x: 5400, z: -1200 },
  { regionId: "tema", x: 8700, z: -850 }
] as const;

/** Major road-network nodes positioned in the same local coordinate system. */
export const GREATER_ACCRA_MAP_NODES: readonly MapNodePosition[] = [
  { nodeId: "mallam-junction", x: -6100, z: -700 },
  { nodeId: "kaneshie-interchange", x: -2850, z: -250 },
  { nodeId: "circle-junction", x: -450, z: 450 },
  { nodeId: "37-junction", x: 1250, z: -350 },
  { nodeId: "airport-city-anchor", x: 1050, z: 850 },
  { nodeId: "tetteh-quarshie-interchange", x: 3650, z: 1750 },
  { nodeId: "achimota-interchange", x: -1750, z: 2100 },
  { nodeId: "ofankor-junction", x: -2150, z: 3950 },
  { nodeId: "nsawam-expansion-gateway", x: -2550, z: 7200 },
  { nodeId: "madina-junction", x: 5000, z: 1750 },
  { nodeId: "adenta-gateway", x: 6550, z: 950 },
  { nodeId: "osu-junction", x: 1450, z: -1350 },
  { nodeId: "labadi-anchor", x: 2750, z: -2100 },
  { nodeId: "spintex-junction", x: 5600, z: -1150 },
  { nodeId: "tema-motorway-junction", x: 9000, z: -750 },
  { nodeId: "prampram-expansion-gateway", x: 12200, z: -350 }
] as const;

/**
 * Stylised southern shoreline. It is a coastline guide for terrain shaping,
 * not a claim about exact shoreline coordinates or tidal conditions.
 */
export const GREATER_ACCRA_COASTLINE: readonly CoastlinePoint[] = [
  { order: 0, x: -8000, z: -3050 },
  { order: 1, x: -6500, z: -2850 },
  { order: 2, x: -5000, z: -3150 },
  { order: 3, x: -3600, z: -2900 },
  { order: 4, x: -2200, z: -3250 },
  { order: 5, x: -700, z: -3000 },
  { order: 6, x: 900, z: -3350 },
  { order: 7, x: 2500, z: -3150 },
  { order: 8, x: 4100, z: -3450 },
  { order: 9, x: 5700, z: -3200 },
  { order: 10, x: 7400, z: -3500 },
  { order: 11, x: 9200, z: -3250 },
  { order: 12, x: 10800, z: -3550 },
  { order: 13, x: 13000, z: -3350 }
] as const;

/** Road centreline guide paths, connecting exactly to their network nodes. */
export const GREATER_ACCRA_ROAD_PATHS: readonly MapRoadPath[] = [
  {
    roadSegmentId: "n1-west-approach",
    points: [{ x: -6100, z: -700 }, { x: -4700, z: -500 }, { x: -3550, z: -350 }, { x: -2850, z: -250 }],
    playableInFirstRelease: true,
    designNote: "Western approach from Mallam toward Kaneshie; reserve frontage roads and local access."
  },
  {
    roadSegmentId: "n1-achimota-connector",
    points: [{ x: -2850, z: -250 }, { x: -2600, z: 450 }, { x: -2150, z: 1250 }, { x: -1750, z: 2100 }],
    playableInFirstRelease: true,
    designNote: "Connector linking Kaneshie to the Achimota interchange and the N6 corridor; junction ramps remain a separate detail pass."
  },
  {
    roadSegmentId: "n1-central-approach",
    // Keep the central approach south of the Arts Centre and Kwame Nkrumah
    // Memorial footprints, with a narrow shared access junction west of the park.
    points: [{ x: -2850, z: -250 }, { x: -1900, z: 0 }, { x: -1350, z: 90 }, { x: -1000, z: 170 }, { x: -850, z: 170 }, { x: -600, z: 170 }, { x: -450, z: 450 }],
    playableInFirstRelease: true,
    designNote: "Central approach into the Circle interchange; detailed ramps and local links remain to be designed."
  },
  {
    roadSegmentId: "n1-tema-corridor",
    points: [{ x: -450, z: 450 }, { x: 1600, z: 250 }, { x: 3650, z: 50 }, { x: 5900, z: -250 }, { x: 7600, z: -550 }, { x: 9000, z: -750 }],
    playableInFirstRelease: true,
    designNote: "Eastern corridor toward Tema; local geometry must distinguish highway carriageways from urban frontage."
  },
  {
    roadSegmentId: "n6-achimota-ofankor",
    points: [{ x: -1750, z: 2100 }, { x: -1900, z: 2750 }, { x: -2050, z: 3400 }, { x: -2150, z: 3950 }],
    playableInFirstRelease: true,
    designNote: "Northbound Achimota–Ofankor corridor."
  },
  {
    roadSegmentId: "n6-nsawam-expansion",
    points: [{ x: -2150, z: 3950 }, { x: -2250, z: 5000 }, { x: -2400, z: 6100 }, { x: -2550, z: 7200 }],
    playableInFirstRelease: false,
    designNote: "Future Nsawam/Kumasi expansion stub; visible gateway only, not a first-release drivable route."
  },
  {
    roadSegmentId: "n4-madina-approach",
    points: [{ x: 3650, z: 1750 }, { x: 4150, z: 1800 }, { x: 4600, z: 1775 }, { x: 5000, z: 1750 }],
    playableInFirstRelease: true,
    designNote: "N4 approach from Tetteh Quarshie toward Madina."
  },
  {
    roadSegmentId: "n4-adenta-corridor",
    points: [{ x: 5000, z: 1750 }, { x: 5550, z: 1550 }, { x: 6100, z: 1250 }, { x: 6550, z: 950 }],
    playableInFirstRelease: true,
    designNote: "Eastern N4 corridor toward Adenta."
  },
  {
    roadSegmentId: "liberation-road",
    points: [{ x: 1050, z: 850 }, { x: 1150, z: 450 }, { x: 1250, z: -350 }],
    playableInFirstRelease: true,
    designNote: "Airport City connection to the 37 / Ridge junction."
  },
  {
    roadSegmentId: "ring-road-central",
    points: [{ x: -450, z: 450 }, { x: 150, z: 200 }, { x: 750, z: -50 }, { x: 1250, z: -350 }],
    playableInFirstRelease: true,
    designNote: "Central Ring Road connection; detailed urban turns and intersections are separate layout work."
  },
  {
    roadSegmentId: "ring-road-coastal",
    points: [{ x: 1250, z: -350 }, { x: 1450, z: -700 }, { x: 1450, z: -1050 }, { x: 1450, z: -1350 }],
    playableInFirstRelease: true,
    designNote: "Coastal-side connection from 37 / Ridge toward Osu."
  },
  {
    roadSegmentId: "la-beach-road",
    points: [{ x: 1450, z: -1350 }, { x: 1850, z: -1650 }, { x: 2300, z: -1900 }, { x: 2750, z: -2100 }],
    playableInFirstRelease: true,
    designNote: "Osu–Labadi coastal urban connector."
  },
  {
    roadSegmentId: "spintex-road",
    points: [{ x: 3650, z: 1750 }, { x: 4150, z: 1050 }, { x: 4750, z: 100 }, { x: 5600, z: -1150 }],
    playableInFirstRelease: true,
    designNote: "South-east corridor from Tetteh Quarshie toward Spintex."
  },
  {
    roadSegmentId: "spintex-tema-connection",
    points: [{ x: 5600, z: -1150 }, { x: 6800, z: -1000 }, { x: 7900, z: -900 }, { x: 9000, z: -750 }],
    playableInFirstRelease: true,
    designNote: "Spintex–Tema connection; final junction and coastal access geometry remains open."
  },
  {
    roadSegmentId: "n2-prampram-expansion",
    points: [{ x: 9000, z: -750 }, { x: 10300, z: -600 }, { x: 11200, z: -450 }, { x: 12200, z: -350 }],
    playableInFirstRelease: false,
    designNote: "Future eastern expansion toward Prampram; keep beyond the first-release playable boundary."
  }
] as const;

/**
 * Road-network reference catalogue for the future GIS alignment pass.
 * Source coordinates must be transformed into this compressed game grid;
 * do not copy projected coordinates directly into MapPoint values.
 */
export type GreaterAccraRoadReferenceSource = Readonly<{
  id: string;
  publisher: string;
  dataset: string;
  vintage: string;
  coverage: string;
  geometryRole: "trunk-network" | "urban-road-network";
  coordinateReference: string;
  limitations: readonly string[];
  sourceUrl: string;
}>;

export const GREATER_ACCRA_ROAD_REFERENCE_SOURCES: readonly GreaterAccraRoadReferenceSource[] = [
  {
    id: "ghana-highway-authority-greater-accra-2020",
    publisher: "Ghana Highway Authority",
    dataset: "Greater Accra Regional Trunk Road Map, sheet 706",
    vintage: "2020",
    coverage: "Greater Accra regional trunk roads",
    geometryRole: "trunk-network",
    coordinateReference: "Ghana Metre Grid / Transverse Mercator / Leigon datum",
    limitations: [
      "Regional trunk-road map; not a detailed urban street centreline dataset.",
      "Map projection and datum differ from the game-space coordinate grid.",
      "Map sheet must be georeferenced before extracting game-space geometry."
    ],
    sourceUrl: "https://static-gha.s3.amazonaws.com/static/pdf/road_network/GHA%20GREATER%20ACCRA%202020_CE.pdf"
  },
  {
    id: "ghana-open-data-gama-roads-2016",
    publisher: "Ghana Open Data Initiative",
    dataset: "Shapefiles of Roads in Greater Accra Metropolitan Area (GAMA) 2016",
    vintage: "2016",
    coverage: "Greater Accra Metropolitan Area",
    geometryRole: "urban-road-network",
    coordinateReference: "Confirm from shapefile .prj metadata before transforming",
    limitations: [
      "2016 dataset; use as historical coverage reference, not current ground truth.",
      "Download and inspect the shapefile metadata and geometry before importing.",
      "Do not assume every mapped road remains open, public or drivable."
    ],
    sourceUrl: "https://data.gov.gh/dataset/shapefiles-roads-greater-accra-metropolitan-area-gama-2016/resource/61b5e55f-918f-42b9-8fcb"
  },
  {
    id: "hotosm-ghana-roads-2021",
    publisher: "Humanitarian OpenStreetMap Team / OpenStreetMap contributors",
    dataset: "Ghana roads polyline feature layer",
    vintage: "2021 layer snapshot",
    coverage: "Ghana, including Greater Accra",
    geometryRole: "urban-road-network",
    coordinateReference: "ArcGIS layer spatial reference 104257; query and verify output SR explicitly",
    limitations: [
      "Community-mapped and explicitly not guaranteed exhaustive.",
      "Layer metadata reports a 2021 snapshot and last data edit in July 2021.",
      "OpenStreetMap ODbL attribution and share-alike obligations apply to derived database data."
    ],
    sourceUrl: "https://services6.arcgis.com/C0HVLQJI37vYnazu/ArcGIS/rest/services/Roads/FeatureServer/3"
  },
  {
    id: "geofabrik-ghana-latest-osm-pbf",
    publisher: "Geofabrik / OpenStreetMap contributors",
    dataset: "Ghana latest OpenStreetMap raw PBF extract",
    vintage: "Daily rolling snapshot; record retrieval timestamp when importing",
    coverage: "Entire Ghana; must be spatially clipped to Greater Accra before conversion",
    geometryRole: "urban-road-network",
    coordinateReference: "EPSG:4326 (WGS 84); project to a suitable local metric CRS before fitting the game-space transform",
    limitations: [
      "Country-wide raw PBF extract; not a Greater Accra-only road layer and requires a GIS extraction step.",
      "OpenStreetMap community data is not authoritative or guaranteed exhaustive; validate important roads and junction topology against independent references.",
      "PBF contains OSM tags and geometry, but road width, lane count, bridge and layer attributes may be absent; do not infer missing values.",
      "Record the exact retrieval timestamp and file checksum so the imported snapshot is reproducible.",
      "ODbL attribution and share-alike obligations apply to derived database data; retain source attribution."
    ],
    sourceUrl: "https://download.geofabrik.de/africa/ghana-latest.osm.pbf"
  },
  {
    id: "hotosm-ghana-roads-2026-12-01",
    publisher: "Humanitarian OpenStreetMap Team / OpenStreetMap contributors",
    dataset: "Roads of Ghana, HOT/HDX GeoParquet and GeoPackage export",
    vintage: "OpenStreetMap snapshot 2026-12-01",
    coverage: "Ghana; catalogue reports 107,706 features tagged Greater Accra",
    geometryRole: "urban-road-network",
    coordinateReference: "EPSG:4326 (WGS 84); project to a suitable local metric CRS before fitting the game-space transform",
    limitations: [
      "Community-mapped road geometry; coverage is not guaranteed exhaustive or authoritative.",
      "Only highway classification is consistently populated; 95.27% of names, 98.80% of lane counts, 99.88% of widths and 99.38% of bridge tags are missing.",
      "Do not infer road width, lane count, bridge status, ramp geometry or grade separation from absent tags.",
      "ODbL attribution and share-alike obligations apply to derived database data; retain source snapshot and attribution."
    ],
    sourceUrl: "https://data.humdata.org/dataset/hotosm_gha_roads"
  }
] as const;

/**
 * Source-backed interchange requirements. These are reference facts for later
 * 3D geometry authoring, not game-space coordinates or a completed model.
 */
export type InterchangeReferenceDesign = Readonly<{
  id: string;
  relatedRoadIds: readonly [string, string];
  geometryStatus: "reference-confirmed-geometry-pending";
  documentedFeatures: readonly string[];
  documentedDimensionsM: readonly Readonly<{ element: string; length: number }>[];
  sourceUrls: readonly string[];
  implementationNote: string;
}>;

export const GREATER_ACCRA_INTERCHANGE_REFERENCE_DESIGNS: readonly InterchangeReferenceDesign[] = [
  {
    id: "flowerpot-martey-tsuru-interchange",
    relatedRoadIds: ["n1-tema-corridor", "spintex-road"],
    geometryStatus: "reference-confirmed-geometry-pending",
    documentedFeatures: [
      "802 m dual-carriageway viaduct from the Palace Mall / Spintex approach to Boundary Road in East Legon",
      "140 m ramp from Shiashie onto the viaduct toward Airport Hills",
      "80 m ramp from the viaduct onto the motorway toward Tema",
      "Motorway slip road to the Boundary Road roundabout",
      "Redesigned Flowerpot roundabout and approaches",
      "East Legon access through the old tunnel",
      "Pedestrian walkways on both sides of the flyover",
      "Street lighting, road markings, traffic signals and drainage"
    ],
    documentedDimensionsM: [
      { element: "dual-carriageway viaduct", length: 802 },
      { element: "Shiashie-to-viaduct ramp", length: 140 },
      { element: "viaduct-to-motorway-Tema ramp", length: 80 }
    ],
    sourceUrls: [
      "https://dur.gov.gh/greater-accra-region/",
      "https://www.myjoyonline.com/akufo-addo-to-commission-flower-pot-interchange-on-november-19/",
      "https://gna.org.gh/2024/11/president-akufo-addo-inaugurates-flower-pot-interchange-14-others-in-progress/"
    ],
    implementationNote: "The published project scope confirms the interchange components and selected lengths, but does not provide a georeferenced alignment in this schematic map coordinate system. Do not place ramps or assign deck elevations until the game-space alignment is reconciled against a suitable plan or aerial reference."
  }
] as const;

/**
 * Geometric intersections discovered in the stylised map that do not yet
 * have an authored junction / grade-separation design. Keep these explicit:
 * the road streamer must not infer a flat junction from 2D line crossings.
 */
export type MapRoadCrossingAudit = Readonly<{
  id: string;
  roadSegmentIds: readonly [string, string];
  approximatePoint: MapPoint;
  status: "needs-topology-review";
  note: string;
}>;

export const GREATER_ACCRA_UNRESOLVED_ROAD_CROSSINGS: readonly MapRoadCrossingAudit[] = [
  {
    id: "n1-liberation-road-crossing",
    roadSegmentIds: ["n1-tema-corridor", "liberation-road"],
    approximatePoint: { x: 1169.8, z: 292 },
    status: "needs-topology-review",
    note: "The current schematic centrelines intersect, but the intended junction and elevation relationship are not established."
  },
  {
    id: "n1-spintex-flowerpot-crossing",
    roadSegmentIds: ["n1-tema-corridor", "spintex-road"],
    approximatePoint: { x: 4897.1, z: -116.3 },
    status: "needs-topology-review",
    note: "Flowerpot is a multi-level motorway interchange; the simplified N1 and Spintex paths do not yet encode its ramps, flyover and ground-level connections."
  }
];

/** Returns true when a candidate point lies inside a known unresolved road crossing. */
export function isUnresolvedRoadCrossingPoint(point: MapPoint, toleranceM = 60): boolean {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.z) || !Number.isFinite(toleranceM) || toleranceM < 0) return false;
  return GREATER_ACCRA_UNRESOLVED_ROAD_CROSSINGS.some((crossing) =>
    Math.hypot(point.x - crossing.approximatePoint.x, point.z - crossing.approximatePoint.z) <= toleranceM
  );
}

export function getMapNodePosition(nodeId: string): MapNodePosition | undefined {
  return GREATER_ACCRA_MAP_NODES.find((node) => node.nodeId === nodeId);
}

export function getMapRoadPath(roadSegmentId: string): MapRoadPath | undefined {
  return GREATER_ACCRA_ROAD_PATHS.find((path) => path.roadSegmentId === roadSegmentId);
}

/** Guards coordinate coverage, map bounds, graph references and path endpoints. */
export function isGreaterAccraMapLayoutValid(): boolean {
  const regionIds = new Set(GREATER_ACCRA_REGIONS.map((region) => region.id));
  const networkNodeIds = new Set(GREATER_ACCRA_ROAD_NETWORK.nodes.map((node) => node.id));
  const networkSegmentIds = new Set(GREATER_ACCRA_ROAD_NETWORK.segments.map((segment) => segment.id));
  const mapPathIds = new Set(GREATER_ACCRA_ROAD_PATHS.map((path) => path.roadSegmentId));
  const crossingIds = new Set<string>();
  const distanceToPath = (point: MapPoint, path: MapRoadPath): number => {
    let nearest = Number.POSITIVE_INFINITY;
    for (let index = 0; index < path.points.length - 1; index++) {
      const a = path.points[index], b = path.points[index + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const lengthSquared = dx * dx + dz * dz;
      const t = lengthSquared > 0
        ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSquared))
        : 0;
      nearest = Math.min(nearest, Math.hypot(point.x - (a.x + dx * t), point.z - (a.z + dz * t)));
    }
    return nearest;
  };
  if (GREATER_ACCRA_UNRESOLVED_ROAD_CROSSINGS.some((crossing) => {
    if (crossingIds.has(crossing.id)) return true;
    crossingIds.add(crossing.id);
    if (crossing.roadSegmentIds[0] === crossing.roadSegmentIds[1]) return true;
    if (crossing.roadSegmentIds.some((roadId) => !networkSegmentIds.has(roadId) || !mapPathIds.has(roadId))) return true;
    const { x, z } = crossing.approximatePoint;
    if (!Number.isFinite(x) || !Number.isFinite(z) ||
      x < GREATER_ACCRA_MAP_EXTENT.minX || x > GREATER_ACCRA_MAP_EXTENT.maxX ||
      z < GREATER_ACCRA_MAP_EXTENT.minZ || z > GREATER_ACCRA_MAP_EXTENT.maxZ) return true;
    return crossing.roadSegmentIds.some((roadId) => {
      const path = GREATER_ACCRA_ROAD_PATHS.find((candidate) => candidate.roadSegmentId === roadId);
      return !path || distanceToPath(crossing.approximatePoint, path) > 8;
    });
  })) return false;

  // Every non-node geometric crossing must be explicitly recorded. This prevents
  // a future road edit from silently creating an unreviewed flat intersection.
  const pathIntersection = (a: MapPoint, b: MapPoint, c: MapPoint, d: MapPoint): MapPoint | null => {
    const abX = b.x - a.x, abZ = b.z - a.z;
    const cdX = d.x - c.x, cdZ = d.z - c.z;
    const denominator = abX * cdZ - abZ * cdX;
    if (Math.abs(denominator) < 1e-8) return null;
    const acX = c.x - a.x, acZ = c.z - a.z;
    const t = (acX * cdZ - acZ * cdX) / denominator;
    const u = (acX * abZ - acZ * abX) / denominator;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: a.x + t * abX, z: a.z + t * abZ };
  };
  for (let firstIndex = 0; firstIndex < GREATER_ACCRA_ROAD_PATHS.length; firstIndex++) {
    const firstPath = GREATER_ACCRA_ROAD_PATHS[firstIndex];
    for (let secondIndex = firstIndex + 1; secondIndex < GREATER_ACCRA_ROAD_PATHS.length; secondIndex++) {
      const secondPath = GREATER_ACCRA_ROAD_PATHS[secondIndex];
      const firstSegment = GREATER_ACCRA_ROAD_NETWORK.segments.find((segment) => segment.id === firstPath.roadSegmentId);
      const secondSegment = GREATER_ACCRA_ROAD_NETWORK.segments.find((segment) => segment.id === secondPath.roadSegmentId);
      if (!firstSegment || !secondSegment) return false;
      const sharedNodeIds = [firstSegment.fromNodeId, firstSegment.toNodeId]
        .filter((nodeId) => nodeId === secondSegment.fromNodeId || nodeId === secondSegment.toNodeId);
      for (let firstPoint = 0; firstPoint < firstPath.points.length - 1; firstPoint++) {
        for (let secondPoint = 0; secondPoint < secondPath.points.length - 1; secondPoint++) {
          const intersection = pathIntersection(
            firstPath.points[firstPoint], firstPath.points[firstPoint + 1],
            secondPath.points[secondPoint], secondPath.points[secondPoint + 1]
          );
          if (!intersection) continue;
          const isSharedNetworkNode = sharedNodeIds.some((nodeId) => {
            const position = getMapNodePosition(nodeId);
            return !!position && Math.hypot(intersection.x - position.x, intersection.z - position.z) <= 0.01;
          });
          if (isSharedNetworkNode) continue;
          const isAudited = GREATER_ACCRA_UNRESOLVED_ROAD_CROSSINGS.some((crossing) =>
            crossing.roadSegmentIds.includes(firstPath.roadSegmentId) &&
            crossing.roadSegmentIds.includes(secondPath.roadSegmentId) &&
            Math.hypot(
              intersection.x - crossing.approximatePoint.x,
              intersection.z - crossing.approximatePoint.z
            ) <= 8
          );
          if (!isAudited) return false;
        }
      }
    }
  }

  const nodeIds = new Set(GREATER_ACCRA_MAP_NODES.map((node) => node.nodeId));
  const regionAnchorIds = new Set(GREATER_ACCRA_REGION_ANCHORS.map((anchor) => anchor.regionId));
  const pathIds = new Set(GREATER_ACCRA_ROAD_PATHS.map((path) => path.roadSegmentId));
  const playableSegments = GREATER_ACCRA_ROAD_NETWORK.segments.filter((segment) => !segment.futureExpansion);
  const connectedNodeIds = new Set<string>();
  const pendingNodeIds = playableSegments.length > 0 ? [playableSegments[0].fromNodeId] : [];
  while (pendingNodeIds.length > 0) {
    const nodeId = pendingNodeIds.pop()!;
    if (connectedNodeIds.has(nodeId)) continue;
    connectedNodeIds.add(nodeId);
    for (const segment of playableSegments) {
      if (segment.fromNodeId === nodeId && !connectedNodeIds.has(segment.toNodeId)) pendingNodeIds.push(segment.toNodeId);
      if (segment.toNodeId === nodeId && !connectedNodeIds.has(segment.fromNodeId)) pendingNodeIds.push(segment.fromNodeId);
    }
  }

  if (playableSegments.some((segment) =>
    !connectedNodeIds.has(segment.fromNodeId) || !connectedNodeIds.has(segment.toNodeId)
  )) return false;

  if (nodeIds.size !== GREATER_ACCRA_MAP_NODES.length ||
      regionAnchorIds.size !== GREATER_ACCRA_REGION_ANCHORS.length ||
      pathIds.size !== GREATER_ACCRA_ROAD_PATHS.length ||
      pathIds.size !== GREATER_ACCRA_ROAD_NETWORK.segments.length) return false;

  if (GREATER_ACCRA_COASTLINE.length < 2 ||
      GREATER_ACCRA_COASTLINE.some((point, index) =>
        point.order !== index || !Number.isFinite(point.x) || !Number.isFinite(point.z) ||
        point.x < GREATER_ACCRA_MAP_EXTENT.minX || point.x > GREATER_ACCRA_MAP_EXTENT.maxX ||
        point.z < GREATER_ACCRA_MAP_EXTENT.minZ || point.z > GREATER_ACCRA_MAP_EXTENT.maxZ
      )) return false;

  if (GREATER_ACCRA_MAP_NODES.some((node) =>
    !networkNodeIds.has(node.nodeId) ||
    !Number.isFinite(node.x) || !Number.isFinite(node.z) ||
    node.x < GREATER_ACCRA_MAP_EXTENT.minX || node.x > GREATER_ACCRA_MAP_EXTENT.maxX ||
    node.z < GREATER_ACCRA_MAP_EXTENT.minZ || node.z > GREATER_ACCRA_MAP_EXTENT.maxZ
  )) return false;

  if (GREATER_ACCRA_MAP_NODES.length !== GREATER_ACCRA_ROAD_NETWORK.nodes.length) return false;

  if (GREATER_ACCRA_REGION_ANCHORS.some((anchor) =>
    !regionIds.has(anchor.regionId) || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.z)
  )) return false;
  if (GREATER_ACCRA_REGION_ANCHORS.length !== GREATER_ACCRA_REGIONS.length) return false;

  return GREATER_ACCRA_ROAD_PATHS.every((path) => {
    if (!networkSegmentIds.has(path.roadSegmentId) || path.points.length < 2) return false;
    const segment = GREATER_ACCRA_ROAD_NETWORK.segments.find((item: RoadNetworkSegment) => item.id === path.roadSegmentId);
    if (!segment) return false;
    const from = getMapNodePosition(segment.fromNodeId);
    const to = getMapNodePosition(segment.toNodeId);
    const first = path.points[0];
    const last = path.points[path.points.length - 1];
    return !!from && !!to &&
      first.x === from.x && first.z === from.z &&
      last.x === to.x && last.z === to.z &&
      path.points.every((point, index) =>
        Number.isFinite(point.x) && Number.isFinite(point.z) &&
        point.x >= GREATER_ACCRA_MAP_EXTENT.minX && point.x <= GREATER_ACCRA_MAP_EXTENT.maxX &&
        point.z >= GREATER_ACCRA_MAP_EXTENT.minZ && point.z <= GREATER_ACCRA_MAP_EXTENT.maxZ &&
        (index === 0 || Math.hypot(
          point.x - path.points[index - 1].x,
          point.z - path.points[index - 1].z
        ) >= 2)
      ) &&
      path.playableInFirstRelease === !segment.futureExpansion;
  });
}
