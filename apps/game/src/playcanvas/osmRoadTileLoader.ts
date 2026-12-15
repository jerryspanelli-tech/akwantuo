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

export async function loadOSMRoadTilesForPoints(
  points: readonly Readonly<{ x: number; z: number }>[],
  radius = 220,
  fetcher: typeof fetch = fetch
): Promise<OSMRoadTile[]> {
  if (!Number.isFinite(radius) || radius < 0 || radius > 1200) {
    throw new RangeError("OSM road clearance radius must be between 0 and 1200 metres.");
  }
  const chunkSize = 600;
  const chunkKeys = new Set<string>();
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) {
      throw new Error("OSM road clearance points must be finite.");
    }
    const minX = Math.floor((point.x - radius) / chunkSize);
    const maxX = Math.floor((point.x + radius) / chunkSize);
    const minZ = Math.floor((point.z - radius) / chunkSize);
    const maxZ = Math.floor((point.z + radius) / chunkSize);
    for (let tileX = minX; tileX <= maxX; tileX += 1) {
      for (let tileZ = minZ; tileZ <= maxZ; tileZ += 1) {
        chunkKeys.add(`${tileX}:${tileZ}`);
      }
    }
  }
  const keys = [...chunkKeys].sort();
  const tiles = await Promise.all(keys.map((key) => loadOSMRoadTile(key, fetcher)));
  return tiles.filter((tile): tile is OSMRoadTile => tile !== null);
}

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
  if (!Array.isArray(tile.tile) || tile.tile[0] !== tileX || tile.tile[1] !== tileZ ||
      tile.chunk_size !== 600) {
    throw new Error(`OSM road tile ${chunkKey} has mismatched tile coordinates or chunk size`);
  }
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
