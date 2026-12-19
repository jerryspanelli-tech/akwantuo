import test from "node:test";
import assert from "node:assert/strict";
import { WorldChunkManager } from "../src/world/chunkManager.ts";

const tick = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

test("loads nearby chunks and retains them until the unload radius is crossed", async () => {
  const unloaded: string[] = [];
  const manager = new WorldChunkManager({
    chunkSize: 600,
    loadRadius: 0,
    unloadRadius: 1250,
    loadChunk: () => ({ dispose() {} }),
    onChunkUnloaded: (key) => unloaded.push(key)
  });

  manager.update({ x: 0, z: 0 });
  await tick();
  assert.ok(manager.getLoadedChunkKeys().includes("0:0"));
  assert.equal(manager.isChunkLoaded("0:0"), true);

  manager.update({ x: 1300, z: 0 });
  assert.ok(manager.getLoadedChunkKeys().includes("0:0"));

  manager.update({ x: 2000, z: 0 });
  await tick();
  assert.ok(!manager.getLoadedChunkKeys().includes("0:0"));
  assert.equal(manager.isChunkLoaded("0:0"), false);
  assert.ok(unloaded.includes("0:0"));
  manager.dispose();
});

test("disposes a chunk that finishes after the player has moved away", async () => {
  let resolveLoad!: (value: { dispose(): void }) => void;
  let disposed = 0;
  const manager = new WorldChunkManager({
    loadRadius: 0,
    loadChunk: () => new Promise((resolve) => { resolveLoad = resolve; })
  });

  manager.update({ x: 0, z: 0 });
  manager.update({ x: 5000, z: 5000 });
  resolveLoad({ dispose() { disposed += 1; } });
  await tick();

  assert.equal(disposed, 1);
  assert.deepEqual(manager.getLoadedChunkKeys(), []);
  manager.dispose();
});

test("backs off failed loads and stops after the configured attempt limit", async () => {
  let now = 0;
  let attempts = 0;
  const manager = new WorldChunkManager({
    loadRadius: 0,
    maxLoadAttempts: 3,
    retryBaseDelayMs: 100,
    now: () => now,
    loadChunk: () => {
      attempts += 1;
      throw new Error("temporary chunk failure");
    }
  });

  manager.update({ x: 0, z: 0 });
  await tick();
  assert.equal(attempts, 1);

  manager.update({ x: 0, z: 0 });
  await tick();
  assert.equal(attempts, 1);

  now = 100;
  manager.update({ x: 0, z: 0 });
  await tick();
  assert.equal(attempts, 2);

  now = 299;
  manager.update({ x: 0, z: 0 });
  await tick();
  assert.equal(attempts, 2);

  now = 300;
  manager.update({ x: 0, z: 0 });
  await tick();
  assert.equal(attempts, 3);

  now = 10000;
  manager.update({ x: 0, z: 0 });
  await tick();
  assert.equal(attempts, 3);
  assert.equal(manager.getChunkFailureCount("0:0"), 3);
  manager.dispose();
});

test("does not retain a completed load after manager disposal", async () => {
  let resolveLoad!: (value: { dispose(): void }) => void;
  let disposed = 0;
  const manager = new WorldChunkManager({
    loadRadius: 0,
    loadChunk: () => new Promise((resolve) => { resolveLoad = resolve; })
  });

  manager.update({ x: 0, z: 0 });
  manager.dispose();
  resolveLoad({ dispose() { disposed += 1; } });
  await tick();

  assert.equal(disposed, 1);
  assert.deepEqual(manager.getLoadedChunkKeys(), []);
});
