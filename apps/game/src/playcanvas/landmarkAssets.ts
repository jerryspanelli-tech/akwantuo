import { AppBase, Entity } from "playcanvas";
import type { WorldBlocker } from "./world";

type BuildingAsset = {
  name: string;
  url: string;
  x: number;
  z: number;
  targetWidth: number;
  halfWidth: number;
  halfDepth: number;
};

// These are the two original Creations3D exports approved for AKWANTUO.
// The public 3dCMS asset URLs are used as a temporary CDN until the GLBs are
// copied into the game's permanent asset pipeline.
const BUILDINGS: readonly BuildingAsset[] = [
  {
    name: "AKWANTUO East Legon Family Villa",
    url: "https://3dcms.info/assets/a6a7c87b-626c-449b-8ebd-20e38c3fcbaf.glb",
    x: 4100,
    z: 2550,
    targetWidth: 20,
    halfWidth: 11,
    halfDepth: 10
  },
  {
    name: "AKWANTUO Accra Mixed-Use Apartment",
    url: "https://3dcms.info/assets/16c5423d-91a8-4c0d-bfe0-a4f252444454.glb",
    x: 1450,
    z: 650,
    targetWidth: 9.545,
    halfWidth: 6,
    halfDepth: 11
  }
];

type Bounds = {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
};

function readBounds(root: Entity): Bounds | null {
  const bounds: Bounds = {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    minZ: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
    maxZ: Number.NEGATIVE_INFINITY
  };
  let meshes = 0;

  const visit = (node: Entity) => {
    node.enabled = true;
    for (const mesh of (node as any).render?.meshInstances ?? []) {
      const aabb = mesh.aabb;
      const min = aabb.getMin();
      const max = aabb.getMax();
      bounds.minX = Math.min(bounds.minX, min.x);
      bounds.minY = Math.min(bounds.minY, min.y);
      bounds.minZ = Math.min(bounds.minZ, min.z);
      bounds.maxX = Math.max(bounds.maxX, max.x);
      bounds.maxY = Math.max(bounds.maxY, max.y);
      bounds.maxZ = Math.max(bounds.maxZ, max.z);
      meshes++;
    }
    for (const child of node.children) visit(child);
  };

  visit(root);
  return meshes ? bounds : null;
}

export function loadApprovedBuildingAssets(app: AppBase, blockers: WorldBlocker[]): void {
  for (const building of BUILDINGS) {
    // Collision is present from world startup, even while the GLB downloads.
    blockers.push({
      x: building.x,
      z: building.z,
      hx: building.halfWidth,
      hz: building.halfDepth,
      yaw: 0
    });

    app.assets.loadFromUrl(building.url, "container", (error, asset) => {
      if (error || !asset?.resource) {
        console.error("[AKWANTUO] Approved building GLB failed to load:", building.name, error);
        return;
      }

      let model: Entity | null = null;
      try {
        const container = asset.resource as any;
        if (!Array.isArray(container.renders) || container.renders.length === 0) {
          throw new Error("The GLB container has no render assets.");
        }

        model = container.instantiateRenderEntity({ castShadows: true });
        model.name = building.name;
        app.root.addChild(model);
        model.syncHierarchy();

        // The source exports use different coordinate magnitudes. Fit from
        // the actual loaded bounds, preserving proportions rather than relying
        // on a guessed scale or altering the source GLB.
        const initial = readBounds(model);
        if (!initial) throw new Error("The GLB contains no visible render meshes.");
        const sourceWidth = initial.maxX - initial.minX;
        if (!Number.isFinite(sourceWidth) || sourceWidth <= 0) {
          throw new Error("The GLB has invalid horizontal bounds.");
        }
        const fit = building.targetWidth / sourceWidth;
        model.setLocalScale(fit, fit, fit);
        model.syncHierarchy();

        const fitted = readBounds(model);
        if (!fitted) throw new Error("The fitted GLB has no visible render meshes.");
        const centerX = (fitted.minX + fitted.maxX) * 0.5;
        const centerZ = (fitted.minZ + fitted.maxZ) * 0.5;
        model.setPosition(
          building.x - centerX,
          -fitted.minY + 0.035,
          building.z - centerZ
        );
        model.syncHierarchy();

        console.info("[AKWANTUO] Original building attached:", {
          name: building.name,
          meshes: container.renders.length,
          scale: fit,
          targetWidth: building.targetWidth,
          position: [building.x, -fitted.minY + 0.035, building.z]
        });
      } catch (loadError) {
        model?.destroy();
        console.error("[AKWANTUO] Could not instantiate approved building:", building.name, loadError);
      }
    });
  }
}
