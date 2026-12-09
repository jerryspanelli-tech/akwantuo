import { AppBase, Asset, Color, Entity, StandardMaterial } from "playcanvas";

// User-exported 3D Jutsu revision 81, hosted as a stable GLB asset.
// The source GLB is 37.16 MB and contains 2,143 meshes across 2,406 nodes.
const STUDIO_SCENE_URL =
  "https://d2ol7oe51mr4n9.cloudfront.net/user_3N7f1eVvg4kZjzg1caFz3EyXTz7/f494266a-4e3e-4222-a0de-88bf7b66b075.glb";

// The scene origin is registered at the Circle / Accra Central map anchor.
// glTF is Y-up; the exported Blender scene's north axis is opposite the
// PlayCanvas world +Z axis, so the root applies a Z reflection.
const ANCHOR_X = -500;
const ANCHOR_Z = 350;
const CHUNK_SIZE = 50;
const LOAD_RADIUS = 200;
const UNLOAD_RADIUS = 270;
const PRELOAD_RADIUS = 2300;

type Chunk = {
  x: number;
  z: number;
  entities: Entity[];
  enabled: boolean;
};

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

export type StudioSceneController = {
  update(position: { x: number; z: number }): void;
  dispose(): void;
};

function getEntityBounds(entity: Entity): Bounds | null {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  let found = false;

  const visit = (node: any) => {
    for (const meshInstance of node.render?.meshInstances ?? []) {
      const box = meshInstance.aabb;
      const center = box?.center;
      const half = box?.halfExtents;
      if (!center || !half) continue;
      minX = Math.min(minX, center.x - half.x);
      maxX = Math.max(maxX, center.x + half.x);
      minZ = Math.min(minZ, center.z - half.z);
      maxZ = Math.max(maxZ, center.z + half.z);
      found = true;
    }
    for (const child of node.children ?? []) visit(child);
  };

  visit(entity);
  if (found) return { minX, maxX, minZ, maxZ };

  const position = entity.getPosition();
  return {
    minX: position.x, maxX: position.x,
    minZ: position.z, maxZ: position.z
  };
}

function chunkKey(x: number, z: number): string {
  return `${Math.floor(x / CHUNK_SIZE)}:${Math.floor(z / CHUNK_SIZE)}`;
}

export function createStudioScene(app: AppBase): StudioSceneController {
  let asset: Asset | null = null;
  let sceneRoot: Entity | null = null;
  let loading = false;
  let failed = false;
  let disposed = false;
  let lastFocus = { x: Number.NaN, z: Number.NaN };
  let latestPosition = { x: 1180, z: -1500 };
  let chunks = new Map<string, Chunk>();

  const refreshChunks = (position: { x: number; z: number }) => {
    if (!sceneRoot) return;
    const movedEnough =
      !Number.isFinite(lastFocus.x) ||
      Math.hypot(position.x - lastFocus.x, position.z - lastFocus.z) >= 20;
    if (!movedEnough) return;
    lastFocus = { ...position };

    for (const chunk of chunks.values()) {
      const dx = Math.max(Math.abs(position.x - chunk.x) - CHUNK_SIZE / 2, 0);
      const dz = Math.max(Math.abs(position.z - chunk.z) - CHUNK_SIZE / 2, 0);
      const distance = Math.hypot(dx, dz);
      const shouldEnable = chunk.enabled
        ? distance <= UNLOAD_RADIUS
        : distance <= LOAD_RADIUS;
      if (shouldEnable === chunk.enabled) continue;
      chunk.enabled = shouldEnable;
      for (const entity of chunk.entities) entity.enabled = shouldEnable;
    }
  };

  const load = () => {
    if (loading || failed || disposed) return;
    loading = true;
    document.documentElement.dataset.akwantuoStudioScene = "loading";
    console.info("[AKWANTUO] Loading 3D Jutsu world export (revision 81)…");

    app.assets.loadFromUrl(STUDIO_SCENE_URL, "container", (error, loadedAsset) => {
      loading = false;
      if (disposed) return;
      if (error || !loadedAsset?.resource) {
        failed = true;
        document.documentElement.dataset.akwantuoStudioScene = "failed";
        console.error("[AKWANTUO] Studio GLB failed to load:", error ?? "No container resource");
        return;
      }

      try {
        asset = loadedAsset;
        const container = loadedAsset.resource as any;
        if (typeof container.instantiateRenderEntity !== "function") {
          throw new Error("The studio GLB did not expose a PlayCanvas render container.");
        }

        const root = container.instantiateRenderEntity({ castShadows: false });
        root.name = "AKWANTUO 3D Jutsu World — revision 81";
        root.setPosition(ANCHOR_X, 0, ANCHOR_Z);
        root.setEulerAngles(0, 180, 0);
        root.setLocalScale(-1, 1, 1);
        app.root.addChild(root);
        root.syncHierarchy();
        // Apply conservative material corrections to the imported source scene.
        // Match both node and material names; leave all unrelated materials untouched.
        let glassMaterials = 0;
        let roadMaterials = 0;
        const visitedMaterials = new Set<any>();
        const tuneImportedMaterials = (node: any) => {
          const nodeName = String(node.name ?? "").toLowerCase();
          for (const instance of node.render?.meshInstances ?? []) {
            const material = instance.material as any;
            if (!material || visitedMaterials.has(material)) continue;
            visitedMaterials.add(material);
            const materialName = String(material.name ?? "").toLowerCase();
            const label = nodeName + " " + materialName;
            if (/(windshield|windscreen|glass|glazing|window)/.test(label) && material instanceof StandardMaterial) {
              material.diffuse = new Color(0.055, 0.09, 0.105);
              material.specular = new Color(0.34, 0.40, 0.43);
              material.gloss = Math.max(38, material.gloss ?? 0);
              material.opacity = Math.min(material.opacity ?? 1, 0.78);
              material.blendType = material.opacity < 1 ? 2 : material.blendType;
              material.update();
              glassMaterials++;
            } else if (/(asphalt|road|street|carriageway|pavement)/.test(label) && material instanceof StandardMaterial) {
              material.diffuse = new Color(0.16, 0.17, 0.18);
              material.specular = new Color(0.035, 0.035, 0.035);
              material.gloss = Math.min(material.gloss ?? 24, 24);
              material.update();
              roadMaterials++;
            }
          }
          for (const child of node.children ?? []) tuneImportedMaterials(child);
        };
        tuneImportedMaterials(root);
        console.info("[AKWANTUO] Imported material pass", { glassMaterials, roadMaterials });
        sceneRoot = root;

        const grouped = new Map<string, Chunk>();
        for (const child of root.children.slice()) {
          const bounds = getEntityBounds(child);
          if (!bounds) {
            child.enabled = false;
            continue;
          }
          const centerX = (bounds.minX + bounds.maxX) / 2;
          const centerZ = (bounds.minZ + bounds.maxZ) / 2;
          const key = chunkKey(centerX, centerZ);
          let chunk = grouped.get(key);
          if (!chunk) {
            const cellX = Math.floor(centerX / CHUNK_SIZE);
            const cellZ = Math.floor(centerZ / CHUNK_SIZE);
            chunk = {
              x: (cellX + 0.5) * CHUNK_SIZE,
              z: (cellZ + 0.5) * CHUNK_SIZE,
              entities: [],
              enabled: false
            };
            grouped.set(key, chunk);
          }
          child.enabled = false;
          chunk.entities.push(child);
        }
        chunks = grouped;
        document.documentElement.dataset.akwantuoStudioScene = "ready";
        console.info("[AKWANTUO] Studio GLB attached and spatially chunked", {
          topLevelGroups: root.children.length,
          streamedChunks: chunks.size,
          renderAssets: container.renders?.length ?? 0,
          animationClips: container.animations?.length ?? 0,
          anchor: { x: ANCHOR_X, z: ANCHOR_Z }
        });
        refreshChunks(latestPosition);
      } catch (attachError) {
        sceneRoot?.destroy();
        sceneRoot = null;
        failed = true;
        document.documentElement.dataset.akwantuoStudioScene = "failed";
        console.error("[AKWANTUO] Studio GLB loaded but could not be attached:", attachError);
      }
    });
  };

  return {
    update(position) {
      if (disposed) return;
      latestPosition = position;
      if (!sceneRoot) {
        const distanceToAnchor = Math.hypot(position.x - ANCHOR_X, position.z - ANCHOR_Z);
        if (distanceToAnchor <= PRELOAD_RADIUS) load();
        return;
      }
      refreshChunks(position);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      sceneRoot?.destroy();
      sceneRoot = null;
      chunks.clear();
      if (asset) {
        try { asset.unload(); } catch { /* App teardown may already have released it. */ }
        asset = null;
      }
    }
  };
}
