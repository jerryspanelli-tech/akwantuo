import { AppBase, Color, Entity, StandardMaterial } from "playcanvas";
import { WorldChunkManager, type ChunkBounds } from "../world/chunkManager";
import { GREATER_ACCRA_LOCAL_STREETS, isGreaterAccraLocalStreetNetworkValid } from "./localStreets";

function makeMaterial(r: number, g: number, b: number): StandardMaterial {
  const material = new StandardMaterial();
  material.diffuse = new Color(r, g, b);
  material.specular = new Color(0.035, 0.035, 0.035);
  material.gloss = 8;
  material.update();
  return material;
}

function chunkContains(bounds: ChunkBounds, x: number, z: number): boolean {
  // Half-open bounds guarantee a segment midpoint on a grid line belongs to
  // exactly one chunk, preventing duplicate road meshes at chunk boundaries.
  return x >= bounds.minX && x < bounds.maxX && z >= bounds.minZ && z < bounds.maxZ;
}

export type LocalStreetStreaming = {
  update(position: { x: number; z: number }): void;
  dispose(): void;
};

/**
 * Streams the authored local-street mesh segments around the active player.
 * Main arterial roads, terrain, coastline and landmark meshes are still
 * authored by the static world builder; this is the first PlayCanvas streaming
 * slice, not yet full-city world streaming.
 */
export function createLocalStreetStreaming(app: AppBase): LocalStreetStreaming {
  if (!isGreaterAccraLocalStreetNetworkValid()) {
    throw new Error("Cannot stream an invalid Greater Accra local-street network.");
  }
  const asphalt = makeMaterial(0.11, 0.125, 0.13);
  const yellow = makeMaterial(0.9, 0.72, 0.28);
  const white = makeMaterial(0.82, 0.83, 0.79);
  const concrete = makeMaterial(0.63, 0.61, 0.55);
  let disposed = false;

  const manager = new WorldChunkManager({
    chunkSize: 600,
    loadRadius: 850,
    unloadRadius: 1250,
    maxConcurrentLoads: 1,
    loadChunk: (key, bounds) => {
      if (disposed) return;
      const root = new Entity("Local street chunk " + key);
      app.root.addChild(root);

      const addBox = (
        name: string,
        x: number,
        y: number,
        z: number,
        width: number,
        height: number,
        depth: number,
        material: StandardMaterial,
        yaw: number
      ) => {
        const entity = new Entity(name);
        entity.addComponent("render", {
          type: "box",
          material,
          castShadows: false,
          receiveShadows: true
        });
        entity.setPosition(x, y, z);
        entity.setLocalScale(width, height, depth);
        entity.setEulerAngles(0, yaw, 0);
        root.addChild(entity);
      };

      for (const street of GREATER_ACCRA_LOCAL_STREETS) {
        for (let index = 0; index < street.points.length - 1; index += 1) {
          const a = street.points[index];
          const b = street.points[index + 1];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const length = Math.hypot(dx, dz);
          if (length < 2) continue;

          const x = (a.x + b.x) / 2;
          const z = (a.z + b.z) / 2;
          if (!chunkContains(bounds, x, z)) continue;

          const yaw = Math.atan2(dx, dz) * 180 / Math.PI;
          addBox(street.name + " asphalt", x, 0.035, z, street.width, 0.14, length + 1, asphalt, yaw);
          addBox(street.name + " centre marking", x, 0.12, z, 0.16, 0.025, length * 0.88, yellow, yaw);

          if (street.width >= 12) {
            for (const side of [-1, 1]) {
              const offset = side * (street.width / 2 - 0.32);
              const nx = Math.cos(yaw * Math.PI / 180) * offset;
              const nz = -Math.sin(yaw * Math.PI / 180) * offset;
              addBox(street.name + " edge marking", x + nx, 0.12, z + nz, 0.12, 0.025, length * 0.92, white, yaw);
            }
          }

          if (/market|Oxford|beach/i.test(street.name)) {
            for (const side of [-1, 1]) {
              const offset = side * (street.width / 2 + 0.18);
              const nx = Math.cos(yaw * Math.PI / 180) * offset;
              const nz = -Math.sin(yaw * Math.PI / 180) * offset;
              addBox(street.name + " kerb", x + nx, 0.16, z + nz, 0.28, 0.24, length * 0.98, concrete, yaw);
            }
          }
        }
      }

      return {
        dispose() {
          root.destroy();
        }
      };
    }
  });

  return {
    update(position) {
      if (!disposed) manager.update(position);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      manager.dispose();
      asphalt.destroy();
      yellow.destroy();
      white.destroy();
      concrete.destroy();
    }
  };
}
