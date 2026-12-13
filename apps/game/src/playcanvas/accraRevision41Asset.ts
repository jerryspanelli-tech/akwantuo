import { AppBase, Entity } from "playcanvas";
import { ACCRA_REVISION_41_ASSET_URL, getAccraRevision41CenteringOffset } from "./accraRevision41Config";

export type AccraRevision41LoadOptions = {
  castShadows?: boolean;
  name?: string;
};

/** Loads the optimized studio GLB as one scene root without generating legacy map geometry. */
export function loadAccraRevision41Map(
  app: AppBase,
  options: AccraRevision41LoadOptions = {}
): Promise<Entity> {
  return new Promise((resolve, reject) => {
    app.assets.loadFromUrl(ACCRA_REVISION_41_ASSET_URL, "container", (error, asset) => {
      if (error || !asset?.resource) {
        reject(error ?? new Error("Revision 41 GLB returned no container resource."));
        return;
      }

      const container = asset.resource as {
        renders?: unknown[];
        instantiateRenderEntity?: (instantiateOptions?: { castShadows?: boolean }) => Entity;
      };
      if (!Array.isArray(container.renders) || container.renders.length === 0 || !container.instantiateRenderEntity) {
        reject(new Error("Revision 41 GLB has no renderable scene content."));
        return;
      }

      const root = container.instantiateRenderEntity({ castShadows: options.castShadows ?? true });
      root.name = options.name ?? "AKWANTUO Accra Revision 41";
      const offset = getAccraRevision41CenteringOffset();
      root.setLocalPosition(offset.x, offset.y, offset.z);
      app.root.addChild(root);
      root.syncHierarchy();
      resolve(root);
    });
  });
}
