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
  const removedAssets = [];
  const listeners = new Map();
  const app = {
    assets: {
      loadFromUrl(url, type, callback) { requests.push({ url, type, callback }); },
      remove(asset) { removedAssets.push(asset); }
    },
    on(name, callback) { listeners.set(name, callback); },
    off(name) { listeners.delete(name); }
  };
  const cameraPosition = new Vec3(0, 0, 0);
  const parent = {
    addChild() {},
    getWorldTransform() {
      return {
        clone() { return this; },
        invert() { return this; },
        transformPoint(point, out) { return out.copy(point); }
      };
    }
  };
  const camera = { getPosition: () => cameraPosition };
  const manifest = {
    exportedChunks: records.length,
    totalBytes: records.reduce((sum, record) => sum + record.bytes, 0),
    chunks: records
  };
  const streamer = createMasterWorldChunkStreamer(
    app, parent, camera, "https://cdn.example.test/world", manifest, overrides
  );
  return {
    streamer, requests, listeners, removedAssets,
    setCameraPosition(x, y = 0, z = 0) { cameraPosition.set(x, y, z); }
  };
}

test("streamer rejects manifest byte totals that do not match chunk records", () => {
  const records = [makeRecord("a", 0)];
  const manifest = { exportedChunks: 1, totalBytes: 11, chunks: records };
  const app = { assets: {}, on() {}, off() {} };
  const parent = { getWorldTransform: () => ({ clone() { return this; }, invert() { return this; }, transformPoint(p, out) { return out.copy(p); } }) };
  const camera = { getPosition: () => new Vec3() };
  assert.throws(() => createMasterWorldChunkStreamer(app, parent, camera, "https://cdn.example.test", manifest));
});

test("streamer rejects duplicate IDs, traversal paths, and invalid bounds", () => {
  const duplicate = [makeRecord("same", 0), makeRecord("same", 2)];
  assert.throws(() => makeHarness(duplicate));
  assert.throws(() => makeHarness([makeRecord("bad", 0, 10, "../escape.glb")]));
  assert.throws(() => makeHarness([makeRecord("bad\u0000id", 0)]));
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


function makeContainerAsset() {
  const root = {
    name: "",
    enabled: false,
    destroyed: false,
    destroy() { this.destroyed = true; },
    syncHierarchy() {}
  };
  const asset = {
    resource: {
      renders: [{}],
      instantiateRenderEntity() { return root; }
    },
    unloaded: false,
    unload() { this.unloaded = true; }
  };
  return { asset, root };
}

test("streamer instantiates a completed chunk and releases it outside the unload radius", () => {
  const { streamer, requests, setCameraPosition, removedAssets } = makeHarness(
    [makeRecord("near", 0, 10)],
    { loadDistance: 100, unloadHysteresis: 20 }
  );
  const { asset, root } = makeContainerAsset();
  requests[0].callback(null, asset);
  assert.deepEqual(streamer.loadedChunkIds, ["near"]);
  assert.equal(streamer.loadedBytes, 10);
  assert.equal(root.enabled, true);
  assert.equal(root.name, "AKWANTUO static chunk near");

  setCameraPosition(500, 0, 0);
  streamer.updateNow();
  assert.deepEqual(streamer.loadedChunkIds, []);
  assert.equal(streamer.loadedBytes, 0);
  assert.equal(root.destroyed, true);
  assert.equal(removedAssets.includes(asset), true);
  assert.equal(asset.unloaded, true);
  streamer.destroy();
});

test("streamer discards a request that finishes after its chunk is no longer wanted", () => {
  const { streamer, requests, setCameraPosition, removedAssets } = makeHarness(
    [makeRecord("stale", 0, 10)],
    { loadDistance: 100 }
  );
  const { asset, root } = makeContainerAsset();
  setCameraPosition(500, 0, 0);
  streamer.updateNow();
  requests[0].callback(null, asset);
  assert.deepEqual(streamer.loadedChunkIds, []);
  assert.equal(streamer.loadedBytes, 0);
  assert.equal(root.destroyed, false);
  assert.equal(removedAssets.includes(asset), true);
  assert.equal(asset.unloaded, true);
  streamer.destroy();
});


test("streamer evicts a farther resident chunk when a nearer chunk enters range", () => {
  const { streamer, requests, setCameraPosition, removedAssets } = makeHarness(
    [makeRecord("near-at-origin", 0, 10), makeRecord("far-at-eighty", 80, 10)],
    { loadDistance: 100, unloadHysteresis: 30, maxLoadedBytes: 10 }
  );
  const first = makeContainerAsset();
  requests[0].callback(null, first.asset);
  assert.deepEqual(streamer.loadedChunkIds, ["near-at-origin"]);
  assert.equal(streamer.loadedBytes, 10);

  setCameraPosition(80, 0, 0);
  streamer.updateNow();
  assert.equal(first.root.destroyed, true);
  assert.equal(first.asset.unloaded, true);
  assert.equal(removedAssets.includes(first.asset), true);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].url, "https://cdn.example.test/world/far-at-eighty.glb");

  const second = makeContainerAsset();
  requests[1].callback(null, second.asset);
  assert.deepEqual(streamer.loadedChunkIds, ["far-at-eighty"]);
  assert.equal(streamer.loadedBytes, 10);
  streamer.destroy();
});


test("streamer does not spin on a persistent chunk load failure and retries after re-entry", () => {
  const { streamer, requests, setCameraPosition } = makeHarness(
    [makeRecord("network-failure", 0, 10)],
    { loadDistance: 100 }
  );
  assert.equal(requests.length, 1);
  requests[0].callback(new Error("network unavailable"), null);
  assert.equal(streamer.loadingChunkIds.length, 0);
  assert.equal(requests.length, 1);

  setCameraPosition(500, 0, 0);
  streamer.updateNow();
  setCameraPosition(0, 0, 0);
  streamer.updateNow();
  assert.equal(requests.length, 2);
  streamer.destroy();
});


test("streamer does not spin when a downloaded container has no render assets", () => {
  const { streamer, requests, setCameraPosition } = makeHarness(
    [makeRecord("invalid-container", 0, 10)],
    { loadDistance: 100 }
  );
  const invalidAsset = {
    resource: { renders: [], instantiateRenderEntity() { throw new Error("must not instantiate"); } },
    unload() { this.unloaded = true; }
  };
  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    requests[0].callback(null, invalidAsset);
  } finally {
    console.warn = originalWarn;
  }
  assert.equal(requests.length, 1);
  assert.equal(invalidAsset.unloaded, true);
  assert.equal(streamer.loadingChunkIds.length, 0);

  setCameraPosition(500, 0, 0);
  streamer.updateNow();
  setCameraPosition(0, 0, 0);
  streamer.updateNow();
  assert.equal(requests.length, 2);
  streamer.destroy();
});


test("streamer releases an in-flight asset that resolves after teardown", () => {
  const { streamer, requests, listeners, removedAssets } = makeHarness(
    [makeRecord("pending-at-destroy", 0, 10)],
    { loadDistance: 100 }
  );
  assert.equal(requests.length, 1);
  assert.equal(listeners.has("update"), true);
  streamer.destroy();
  assert.equal(listeners.has("update"), false);
  assert.deepEqual(streamer.loadingChunkIds, []);
  assert.equal(streamer.loadedBytes, 0);

  const { asset } = makeContainerAsset();
  requests[0].callback(null, asset);
  assert.deepEqual(streamer.loadedChunkIds, []);
  assert.deepEqual(streamer.loadingChunkIds, []);
  assert.equal(streamer.loadedBytes, 0);
  assert.equal(removedAssets.includes(asset), true);
  assert.equal(asset.unloaded, true);
  streamer.updateNow();
  assert.equal(requests.length, 1);
});

test("streamer keeps a loaded chunk through the unload hysteresis band", () => {
  const { streamer, requests, setCameraPosition } = makeHarness(
    [makeRecord("hysteresis", 0, 10)],
    { loadDistance: 100, unloadHysteresis: 30 }
  );
  const { asset, root } = makeContainerAsset();
  requests[0].callback(null, asset);

  setCameraPosition(120, 0, 0);
  streamer.updateNow();
  assert.deepEqual(streamer.loadedChunkIds, ["hysteresis"]);
  assert.equal(root.destroyed, false);

  setCameraPosition(132, 0, 0);
  streamer.updateNow();
  assert.deepEqual(streamer.loadedChunkIds, []);
  assert.equal(root.destroyed, true);
  streamer.destroy();
});

import "./greater-accra-navigation.test.mjs";
