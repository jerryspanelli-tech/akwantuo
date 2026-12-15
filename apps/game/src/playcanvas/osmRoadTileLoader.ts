export type OSMRoadTileRoad = Readonly<{
  id: string;
  name?: string | null;
  highway: string;
  width: number;
  oneway?: string | null;
  bridge?: string | null;
  tunnel?: string | null;
  lanes?: string | null;
  segments: readonly (readonly [number, number, number, number])[];
}>;

export type OSMRoadTile = Readonly<{
  tile: readonly [number, number];
  chunk_size: number;
  attribution: string;
  copyright_url: string;
  license: "ODbL-1.0";
  roads: readonly OSMRoadTileRoad[];
}>;

export async function loadOSMRoadTile(
  chunkKey: string,
  fetcher: typeof fetch = fetch
): Promise<OSMRoadTile | null> {
  const [tileX, tileZ] = chunkKey.split(":").map(Number);
  if (!Number.isInteger(tileX) || !Number.isInteger(tileZ)) {
    throw new Error(`Invalid OSM road chunk key: ${chunkKey}`);
  }

  const response = await fetcher(`/data/accra-osm-tiles/${tileX}_${tileZ}.json`, {
    cache: "force-cache"
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Unable to load OSM road tile ${chunkKey}: HTTP ${response.status}`);
  }

  const tile = await response.json() as Partial<OSMRoadTile>;
  if (tile.license !== "ODbL-1.0") {
    throw new Error(`OSM road tile ${chunkKey} is missing its ODbL-1.0 license metadata`);
  }
  if (tile.attribution !== "© OpenStreetMap contributors" ||
      tile.copyright_url !== "https://www.openstreetmap.org/copyright") {
    throw new Error(`OSM road tile ${chunkKey} is missing required OpenStreetMap attribution`);
  }
  if (!Array.isArray(tile.roads)) {
    throw new Error(`OSM road tile ${chunkKey} has no road list`);
  }

  for (const road of tile.roads) {
    if (!road || typeof road.id !== "string" || typeof road.highway !== "string" ||
        !Number.isFinite(road.width) || !Array.isArray(road.segments)) {
      throw new Error(`OSM road tile ${chunkKey} contains an invalid road record`);
    }
    for (const segment of road.segments) {
      if (!Array.isArray(segment) || segment.length !== 4 ||
          !segment.every((coordinate) => Number.isFinite(coordinate))) {
        throw new Error(`OSM road tile ${chunkKey} contains non-finite segment coordinates`);
      }
    }
  }

  return tile as OSMRoadTile;
}
