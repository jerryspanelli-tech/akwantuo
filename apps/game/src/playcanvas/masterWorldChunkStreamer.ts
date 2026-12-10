import { AppBase, Asset, Entity, Vec3 } from "playcanvas";

type ChunkContainer = {
  renders?: unknown[];
  instantiateRenderEntity: (options?: { castShadows?: boolean; receiveShadows?: boolean }) => Entity;
};

export type MasterWorldChunkRecord = {
  id: string;
  file: string;
  bytes: number;
  geometryBounds: { min: [number, number, number]; max: [number, number, number] };
  mergedPrimitiveCount: number;
};

export type MasterWorldChunksManifest = {
  exportedChunks: number;
  totalBytes: number;
  chunks: MasterWorldChunkRecord[];
};

export type MasterWorldChunkStreamerOptions = {
  /** Source-space distance from the camera to retain a chunk. */
  loadDistance?: number;
  /** Extra distance beyond loadDistance before an already-loaded chunk unloads. */
  unloadHysteresis?: number;
  /** Maximum simultaneous GLB requests. Keep this low on mobile networks. */
  maxConcurrentLoads?: number;
  /** Interval in seconds between camera-distance passes. */
  updateInterval?: number;
  /** Optional cap prevents accidental activation of an unexpectedly large manifest. */
  maxManifestBytes?: number;
};

export type MasterWorldChunkStreamer = {
  readonly loadedChunkIds: string[];
  readonly loadingChunkIds: string[];
  readonly loadedBytes: number;
  updateNow: () => void;
  destroy: () => void;
};

type RuntimeChunk = {
  record: MasterWorldChunkRecord;
  center: Vec3;
  radius: number;
  root?: Entity;
  asset?: Asset;
  loading: boolean;
  wanted: boolean;
  generation: number;
  distance: number;
};

/**
 * Distance-based static GLB chunk streaming.
 *
 * Exported chunk positions are baked into source-world coordinates. The
 * supplied parent must be the already-positioned Master World transform root.
 * The camera is converted into that parent's local coordinate space before
 * testing chunk bounds, so a uniform parent scale/translation is respected.
 *
 * This controller only handles static render chunks. Animated characters,
 * road/access infrastructure, collision and navigation remain separate.
 */
export function createMasterWorldChunkStreamer(
  app: AppBase,
  parent: Entity,
  cameraEntity: Entity,
  baseUrl: string,
  manifest: MasterWorldChunksManifest,
  options: MasterWorldChunkStreamerOptions = {}
): MasterWorldChunkStreamer {
  const loadDistance = options.loadDistance ?? 850;
  const unloadHysteresis = options.unloadHysteresis ?? 180;
  const maxConcurrentLoads = options.maxConcurrentLoads ?? 2;
  const updateInterval = options.updateInterval ?? 0.5;
  const maxManifestBytes = options.maxManifestBytes ?? 80 * 1024 * 1024;

  if (!baseUrl.trim()) throw new Error("A hosted static-chunk base URL is required.");
  if (!Array.isArray(manifest.chunks) || manifest.chunks.length === 0) {
    throw new Error("The static-chunk manifest contains no chunks.");
  }
  if (!Number.isFinite(manifest.totalBytes) || manifest.totalBytes < 0 || manifest.totalBytes > maxManifestBytes) {
    throw new Error("The static-chunk manifest exceeds the configured byte budget.");
  }
  if (manifest.exportedChunks !== manifest.chunks.length) {
    throw new Error("The static-chunk manifest count does not match its chunk list.");
  }
  if (!Number.isFinite(loadDistance) || loadDistance <= 0) {
    throw new Error("Chunk loadDistance must be a positive number.");
  }
  if (!Number.isFinite(unloadHysteresis) || unloadHysteresis < 0) {
    throw new Error("Chunk unloadHysteresis must be non-negative.");
  }
  if (!Number.isInteger(maxConcurrentLoads) || maxConcurrentLoads < 1 || maxConcurrentLoads > 4) {
    throw new Error("Chunk maxConcurrentLoads must be an integer from 1 to 4.");
  }
  if (!Number.isFinite(updateInterval) || updateInterval <= 0) {
    throw new Error("Chunk updateInterval must be a positive number.");
  }

  const ids = new Set<string>();
  const chunks: RuntimeChunk[] = manifest.chunks.map((record) => {
    const fileSegments = typeof record.file === "string" ? record.file.split("/") : [];
    if (!record.id || ids.has(record.id) || fileSegments.length === 0 ||
        fileSegments.some((part) => !part || part === "." || part === "..") ||
        record.file.startsWith("/") || record.file.includes("\\\\") ||
        record.file.includes("?") || record.file.includes("#") ||
        !Number.isSafeInteger(record.bytes) || record.bytes <= 0 ||
        !Number.isInteger(record.mergedPrimitiveCount) || record.mergedPrimitiveCount <= 0) {
      throw new Error("The static-chunk manifest contains an invalid or duplicate chunk entry.");
    }
    ids.add(record.id);
    const bounds = record.geometryBounds;
    if (!bounds || bounds.min.length !== 3 || bounds.max.length !== 3 ||
        [...bounds.min, ...bounds.max].some((value) => !Number.isFinite(value)) ||
        bounds.min.some((value, axis) => value > bounds.max[axis])) {
      throw new Error("Chunk " + record.id + " has invalid geometry bounds.");
    }
    const center = new Vec3(
      (bounds.min[0] + bounds.max[0]) / 2,
      (bounds.min[1] + bounds.max[1]) / 2,
      (bounds.min[2] + bounds.max[2]) / 2
    );
    const radius = Math.hypot(
      (bounds.max[0] - bounds.min[0]) / 2,
      (bounds.max[1] - bounds.min[1]) / 2,
      (bounds.max[2] - bounds.min[2]) / 2
    );
    return { record, center, radius, loading: false, wanted: false, generation: 0, distance: Number.POSITIVE_INFINITY };
  });

  const loaded = new Set<string>();
  let destroyed = false;
  let elapsed = 0;
  let activeLoads = 0;

  const localCamera = new Vec3();
  const updateNow = () => {
    if (destroyed) return;
    const inverseParent = parent.getWorldTransform().clone().invert();
    inverseParent.transformPoint(cameraEntity.getPosition(), localCamera);

    for (const chunk of chunks) {
      const distance = Math.max(0, chunk.center.distance(localCamera) - chunk.radius);
      chunk.distance = distance;
      chunk.wanted = distance <= (chunk.root ? loadDistance + unloadHysteresis : loadDistance);
      if (!chunk.wanted && chunk.root) {
        chunk.root.destroy();
        chunk.root = undefined;
        if (chunk.asset) {
          app.assets.remove(chunk.asset);
          chunk.asset.unload();
          chunk.asset = undefined;
        }
        loaded.delete(chunk.record.id);
      }
      if (!chunk.wanted && chunk.loading) chunk.generation++;
    }

    pumpLoads();
    document.documentElement.dataset.akwantuoMasterWorldLoadedChunks = String(loaded.size);
    document.documentElement.dataset.akwantuoMasterWorldLoadingChunks = String(activeLoads);
  };

  const loadChunk = (chunk: RuntimeChunk) => {
    if (destroyed || !chunk.wanted || chunk.loading || chunk.root) return;
    chunk.loading = true;
    activeLoads++;
    const generation = ++chunk.generation;
    const url = baseUrl.replace(/\/$/, "") + "/" + encodeURIComponent(chunk.record.file);

    app.assets.loadFromUrl(url, "container", (error, asset) => {
      activeLoads = Math.max(0, activeLoads - 1);
      chunk.loading = false;
      const stale = destroyed || generation !== chunk.generation || !chunk.wanted;
      if (error || !asset?.resource || stale) {
        if (asset) {
          app.assets.remove(asset);
          asset.unload();
        }
        if (error && !destroyed && chunk.wanted) {
          console.warn("[AKWANTUO] Static chunk failed to load:", chunk.record.id, error);
          document.documentElement.dataset.akwantuoMasterWorldChunkError = chunk.record.id;
        }
        pumpLoads();
        return;
      }

      try {
        const container = asset.resource as ChunkContainer;
        if (!Array.isArray(container.renders) || container.renders.length === 0) {
          throw new Error("Chunk container has no render assets.");
        }
        const root = container.instantiateRenderEntity({ castShadows: true, receiveShadows: true });
        root.name = "AKWANTUO static chunk " + chunk.record.id;
        root.enabled = true;
        parent.addChild(root);
        root.syncHierarchy();
        chunk.root = root;
        chunk.asset = asset;
        loaded.add(chunk.record.id);
        delete document.documentElement.dataset.akwantuoMasterWorldChunkError;
      } catch (instantiateError) {
        app.assets.remove(asset);
        asset.unload();
        console.warn("[AKWANTUO] Static chunk could not be instantiated:", chunk.record.id, instantiateError);
        document.documentElement.dataset.akwantuoMasterWorldChunkError = chunk.record.id;
      }
      pumpLoads();
    });
  };

  function pumpLoads() {
    if (destroyed) return;
    // Prioritize the nearest eligible chunks so the first visible area is
    // populated quickly, regardless of manifest serialization order.
    const candidates = chunks
      .filter((chunk) => chunk.wanted && !chunk.loading && !chunk.root)
      .sort((a, b) => a.distance - b.distance);
    for (const chunk of candidates) {
      if (activeLoads >= maxConcurrentLoads) break;
      loadChunk(chunk);
    }
  }

  const onUpdate = (dt: number) => {
    elapsed += dt;
    if (elapsed < updateInterval) return;
    elapsed = 0;
    updateNow();
  };

  app.on("update", onUpdate);
  updateNow();

  return {
    get loadedChunkIds() { return [...loaded]; },
    get loadingChunkIds() { return chunks.filter((chunk) => chunk.loading).map((chunk) => chunk.record.id); },
    get loadedBytes() {
      return chunks.reduce((sum, chunk) => sum + (chunk.root ? chunk.record.bytes : 0), 0);
    },
    updateNow,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      app.off("update", onUpdate);
      for (const chunk of chunks) {
        chunk.wanted = false;
        chunk.generation++;
        chunk.root?.destroy();
        chunk.root = undefined;
        if (chunk.asset) {
          app.assets.remove(chunk.asset);
          chunk.asset.unload();
          chunk.asset = undefined;
        }
      }
      loaded.clear();
      delete document.documentElement.dataset.akwantuoMasterWorldLoadedChunks;
      delete document.documentElement.dataset.akwantuoMasterWorldLoadingChunks;
      delete document.documentElement.dataset.akwantuoMasterWorldChunkError;
    }
  };
}
