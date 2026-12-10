import type { AppBase, Entity } from "playcanvas";

type MeshBounds = {
  center: { x: number; y: number; z: number };
  halfExtents?: { x: number; y: number; z: number };
};

type CullableMesh = {
  visible: boolean;
  aabb: MeshBounds;
  __akwantuoInitiallyVisible: boolean;
};

export type MasterWorldCullingOptions = {
  /** Maximum camera-to-mesh distance in world metres. */
  maxDistance?: number;
  /** Distance band that prevents rapid visibility toggling at the cutoff. */
  hysteresis?: number;
  /** Run the visibility pass at this interval instead of every rendered frame. */
  updateInterval?: number;
};

export type MasterWorldCullingController = {
  readonly visibleMeshCount: number;
  readonly culledMeshCount: number;
  updateNow: () => void;
  destroy: () => void;
};

/**
 * Lightweight render-only distance culling for the authored master scene.
 *
 * This reduces submitted visible mesh instances, but does NOT unload geometry,
 * textures, materials or animation data from memory. It is not a substitute
 * for real district chunking, LODs or mobile profiling. Collision and gameplay
 * systems must never use render visibility as their source of truth.
 */
export function createMasterWorldDistanceCulling(
  app: AppBase,
  renderEntity: Entity,
  cameraEntity: Entity,
  options: MasterWorldCullingOptions = {}
): MasterWorldCullingController {
  const maxDistance = options.maxDistance ?? 1100;
  const hysteresis = options.hysteresis ?? 120;
  const updateInterval = options.updateInterval ?? 0.25;

  if (!Number.isFinite(maxDistance) || maxDistance <= 0) {
    throw new Error("Master World culling maxDistance must be a positive number.");
  }
  if (!Number.isFinite(hysteresis) || hysteresis < 0 || hysteresis >= maxDistance) {
    throw new Error("Master World culling hysteresis must be non-negative and smaller than maxDistance.");
  }
  if (!Number.isFinite(updateInterval) || updateInterval <= 0) {
    throw new Error("Master World culling updateInterval must be a positive number.");
  }

  const meshes: CullableMesh[] = [];
  const collect = (node: Entity) => {
    const render = (node as Entity & { render?: { meshInstances?: CullableMesh[] } }).render;
    for (const mesh of render?.meshInstances ?? []) {
      mesh.__akwantuoInitiallyVisible = mesh.visible;
      if (mesh.visible && mesh.aabb?.center) meshes.push(mesh);
    }
    for (const child of node.children) collect(child as Entity);
  };
  collect(renderEntity);

  let elapsed = 0;
  let visibleMeshCount = meshes.length;
  let culledMeshCount = 0;
  let destroyed = false;

  const updateNow = () => {
    if (destroyed) return;
    const cameraPosition = cameraEntity.getPosition();
    let visible = 0;

    for (const mesh of meshes) {
      const bounds = mesh.aabb;
      const center = bounds.center;
      const half = bounds.halfExtents;
      const radius = half ? Math.hypot(half.x, half.y, half.z) : 0;
      const dx = center.x - cameraPosition.x;
      const dy = center.y - cameraPosition.y;
      const dz = center.z - cameraPosition.z;
      // Use distance to a conservative bounding sphere so large buildings
      // remain visible when their centre is just outside the cutoff.
      const nearestDistance = Math.max(0, Math.hypot(dx, dy, dz) - radius);
      const threshold = mesh.visible ? maxDistance : maxDistance - hysteresis;
      mesh.visible = mesh.__akwantuoInitiallyVisible && nearestDistance <= threshold;
      if (mesh.visible) visible++;
    }

    visibleMeshCount = visible;
    culledMeshCount = meshes.length - visible;
    document.documentElement.dataset.akwantuoMasterWorldVisibleMeshes = String(visibleMeshCount);
    document.documentElement.dataset.akwantuoMasterWorldCulledMeshes = String(culledMeshCount);
  };

  const onUpdate = (dt: number) => {
    elapsed += dt;
    if (elapsed < updateInterval) return;
    elapsed = 0;
    updateNow();
  };

  app.on("update", onUpdate);
  updateNow();

  return {
    get visibleMeshCount() { return visibleMeshCount; },
    get culledMeshCount() { return culledMeshCount; },
    updateNow,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      app.off("update", onUpdate);
      for (const mesh of meshes) mesh.visible = mesh.__akwantuoInitiallyVisible;
      delete document.documentElement.dataset.akwantuoMasterWorldVisibleMeshes;
      delete document.documentElement.dataset.akwantuoMasterWorldCulledMeshes;
    }
  };
}
