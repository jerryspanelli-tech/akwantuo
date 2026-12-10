import assert from "node:assert/strict";
import test from "node:test";
import { Vec3 } from "playcanvas";
import { createMasterWorldChunkStreamer } from "../../apps/game/src/playcanvas/masterWorldChunkStreamer.ts";

function makeRecord(id, x, bytes = 10, file = id + ".glb") {
  return {
    id, file, bytes, mergedPrimitiveCount: 1,
    geometryBounds: { min: [x, 0, 0], max: [x + 1, 1, 1] }
  };
}

function makeHarness(records, overrides = {}) {
  const requests = [];
  const listeners = new Map();
  const app = {
    assets: {
      loadFromUrl(url, type, callback) { requests.push({ url, type, callback }); },
      remove() {}
    },
    on(name, callback) { listeners.set(name, callback); },
    off(name) { listeners.delete(name); }
  };
  const parent = {
    getWorldTransform() {
      return {
        clone() { return this; },
        invert() { return this; },
        transformPoint(point, out) { return out.copy(point); }
      };
    }
  };
  const camera = { getPosition: () => new Vec3(0, 0, 0) };
  const manifest = {
    exportedChunks: records.length,
    totalBytes: records.reduce((sum, record) => sum + record.bytes, 0),
    chunks: records
  };
  const streamer = createMasterWorldChunkStreamer(
    app, parent, camera, "https://cdn.example.test/world", manifest, overrides
  );
  return { streamer, requests, listeners };
}

test("streamer rejects manifest byte totals that do not match chunk records", () => {
  const records = [makeRecord("a", 0)];
  const { streamer } = (() => {
    const manifest = { exportedChunks: 1, totalBytes: 11, chunks: records };
    const app = { assets: {}, on() {}, off() {} };
    const parent = { getWorldTransform: () => ({ clone() { return this; }, invert() { return this; }, transformPoint(p, out) { return out.copy(p); } }) };
    const camera = { getPosition: () => new Vec3() };
    assert.throws(() => createMasterWorldChunkStreamer(app, parent, camera, "https://cdn.example.test", manifest));
    return { streamer: null };
  })();
  assert.equal(streamer, null);
});

test("streamer rejects duplicate IDs, traversal paths, and invalid bounds", () => {
  const duplicate = [makeRecord("same", 0), makeRecord("same", 2)];
  assert.throws(() => makeHarness(duplicate));
  assert.throws(() => makeHarness([makeRecord("bad", 0, 10, "../escape.glb")]));
  assert.throws(() => makeHarness([makeRecord("bad\\u0000id", 0)]));
  const numericId = makeRecord("numeric-id", 0);
  numericId.id = 42;
  assert.throws(() => makeHarness([numericId]));
  const badBounds = makeRecord("bad-bounds", 0);
  badBounds.geometryBounds.max[1] = Number.NaN;
  assert.throws(() => makeHarness([badBounds]));
});

test("streamer rejects an invalid manifest byte-budget configuration", () => {
  const record = makeRecord("a", 0);
  const app = { assets: {}, on() {}, off() {} };
  const parent = { getWorldTransform: () => ({ clone() { return this; }, invert() { return this; }, transformPoint(p, out) { return out.copy(p); } }) };
  const camera = { getPosition: () => new Vec3() };
  const manifest = { exportedChunks: 1, totalBytes: 10, chunks: [record] };
  assert.throws(() => createMasterWorldChunkStreamer(app, parent, camera, "https://cdn.example.test", manifest, { maxManifestBytes: 0 }));
});

test("streamer starts the nearest chunks first and respects concurrent-load limit", () => {
  const { streamer, requests } = makeHarness([
    makeRecord("far", 500),
    makeRecord("near", 0),
    makeRecord("middle", 100)
  ], { maxConcurrentLoads: 2 });
  assert.deepEqual(streamer.loadingChunkIds, ["near", "middle"]);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, "https://cdn.example.test/world/near.glb");
  assert.equal(requests[1].url, "https://cdn.example.test/world/middle.glb");
  assert.ok(requests.every((request) => request.type === "container"));
  streamer.destroy();
});

test("streamer encodes each safe path segment without flattening folders", () => {
  const { streamer, requests } = makeHarness([makeRecord("nested", 0, 10, "district one/chunk one.glb")]);
  assert.equal(requests[0].url, "https://cdn.example.test/world/district%20one/chunk%20one.glb");
  streamer.destroy();
});

test("streamer refuses a chunk larger than its resident payload budget", () => {
  const { streamer, requests } = makeHarness(
    [makeRecord("oversized", 0, 50)],
    { maxLoadedBytes: 32 }
  );
  assert.equal(requests.length, 0);
  assert.deepEqual(streamer.loadingChunkIds, []);
  streamer.destroy();
});
