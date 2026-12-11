import { AppBase, Asset, Entity } from "playcanvas";
import {
  MASTER_WORLD_PARENT_TRANSFORM,
  isMasterWorldTransformValid
} from "./masterWorldTransform";

type MasterWorldContainer = {
  renders?: unknown[];
  instantiateRenderEntity: (options?: { castShadows?: boolean; receiveShadows?: boolean }) => Entity;
};

export type MasterWorldLoadResult = {
  root: Entity;
  renderEntity: Entity;
  renderMeshCount: number;
  sourceAsset: Asset;
};

function countVisibleMeshes(entity: Entity): number {
  let count = 0;
  const visit = (node: Entity) => {
    for (const mesh of (node as any).render?.meshInstances ?? []) {
      mesh.visible = true;
      count++;
    }
    for (const child of node.children) visit(child as Entity);
  };
  visit(entity);
  return count;
}

/**
 * Load the authored Master Open World GLB as a single transformed scene root.
 * This deliberately does not replace the procedural world or alter gameplay
 * coordinates. It is a preview loader: callers must opt in only after the
 * asset URL is hosted and the scene has been visually checked against the map.
 */
export function loadMasterWorldAsset(
  app: AppBase,
  url: string,
  options: { maxRenderMeshes?: number } = {}
): Promise<MasterWorldLoadResult> {
  if (!url.trim()) return Promise.reject(new Error("A hosted Master World GLB URL is required."));
  if (!isMasterWorldTransformValid()) {
    return Promise.reject(new Error("The Master World coordinate transform failed validation."));
  }

  return new Promise((resolve, reject) => {
    app.assets.loadFromUrl(url, "container", (error, asset) => {
      if (error || !asset?.resource) {
        document.documentElement.dataset.akwantuoMasterWorld = "failed";
        reject(error ?? new Error("The Master World GLB did not return a container resource."));
        return;
      }

      let root: Entity | null = null;
      try {
        const container = asset.resource as MasterWorldContainer;
        if (!Array.isArray(container.renders) || container.renders.length === 0) {
          throw new Error("The Master World GLB contains no render assets.");
        }

        root = new Entity("AKWANTUO Master World transform");
        root.setPosition(
          MASTER_WORLD_PARENT_TRANSFORM.x,
          MASTER_WORLD_PARENT_TRANSFORM.y,
          MASTER_WORLD_PARENT_TRANSFORM.z
        );
        root.setLocalScale(
          MASTER_WORLD_PARENT_TRANSFORM.scaleX,
          MASTER_WORLD_PARENT_TRANSFORM.scaleY,
          MASTER_WORLD_PARENT_TRANSFORM.scaleZ
        );

        const renderEntity = container.instantiateRenderEntity({
          castShadows: true,
          receiveShadows: true
        });
        renderEntity.name = "AKWANTUO Master World GLB";
        renderEntity.enabled = true;
        root.addChild(renderEntity);
        app.root.addChild(root);
        root.syncHierarchy();

        const renderMeshCount = countVisibleMeshes(renderEntity);
        if (renderMeshCount === 0) {
          throw new Error("The Master World GLB instantiated without visible render meshes.");
        }

        // Keep this warning threshold conservative until the asset is split
        // into streamable district chunks and profiled on mobile hardware.
        const maxRenderMeshes = options.maxRenderMeshes ?? 2500;
        if (renderMeshCount > maxRenderMeshes) {
          console.warn("[AKWANTUO] Master World exceeds the preview draw-call planning budget.", {
            renderMeshCount,
            maxRenderMeshes
          });
          document.documentElement.dataset.akwantuoMasterWorldPerformance = "over-budget";
        } else {
          document.documentElement.dataset.akwantuoMasterWorldPerformance = "within-budget";
        }

        document.documentElement.dataset.akwantuoMasterWorld = "loaded";
        document.documentElement.dataset.akwantuoMasterWorldMeshes = String(renderMeshCount);
        resolve({ root, renderEntity, renderMeshCount, sourceAsset: asset });
      } catch (instantiateError) {
        root?.destroy();
        document.documentElement.dataset.akwantuoMasterWorld = "failed";
        reject(instantiateError);
      }
    });
  });
}
