import test from "node:test";
import assert from "node:assert/strict";
import { loadOSMRoadTile, loadOSMRoadTilesForPoints } from "../src/playcanvas/osmRoadTileLoader.ts";

const validTile = {
  tile: [2, -1], chunk_size: 600,
  attribution: "© OpenStreetMap contributors",
  copyright_url: "https://www.openstreetmap.org/copyright",
  license: "ODbL-1.0",
  roads: [{
    id: "w123", highway: "primary", width: 18,
    segments: [[1200, -600, 1210, -600]]
  }]
};

test("loads and validates the OSM road tile for a streamed chunk", async () => {
  const urls: string[] = [];
  const tile = await loadOSMRoadTile("2:-1", async (url) => {
    urls.push(String(url));
    return new Response(JSON.stringify(validTile), { status: 200 });
  });
  assert.equal(urls[0], "/data/accra-osm-tiles/2_-1.json");
  assert.equal(tile?.roads.length, 1);
  assert.equal(tile?.roads[0].id, "w123");
});

test("returns null for a chunk with no imported road tile", async () => {
  const tile = await loadOSMRoadTile("99:99", async () => new Response("", { status: 404 }));
  assert.equal(tile, null);
});

test("rejects road tiles without OpenStreetMap license metadata", async () => {
  const invalid = { ...validTile, license: "unknown" };
  await assert.rejects(
    () => loadOSMRoadTile("2:-1", async () => new Response(JSON.stringify(invalid), { status: 200 })),
    /ODbL-1.0/
  );
});

test("rejects malformed road segment coordinates", async () => {
  const invalid = structuredClone(validTile);
  invalid.roads[0].segments[0][2] = Number.NaN;
  await assert.rejects(
    () => loadOSMRoadTile("2:-1", async () => new Response(JSON.stringify(invalid), { status: 200 })),
    /finite/
  );
});

test("loads only unique road tiles intersecting district-clearance bounds", async () => {
  const urls: string[] = [];
  const tiles = await loadOSMRoadTilesForPoints(
    [{ x: 590, z: 10 }, { x: 595, z: 15 }],
    20,
    async (url) => {
      urls.push(String(url));
      const fileName = String(url).split("/").pop() ?? "";
      const [tileX, tileZ] = fileName.replace(".json", "").split("_").map(Number);
      const tile = { ...validTile, tile: [tileX, tileZ] };
      return new Response(JSON.stringify(tile), { status: 200 });
    }
  );
  assert.equal(urls.length, 4);
  assert.equal(new Set(urls).size, 4);
  assert.equal(tiles.length, 4);
});
