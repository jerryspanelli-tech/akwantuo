import { AppBase, Color, Entity, StandardMaterial, Mesh, MeshInstance } from "playcanvas";
import { ROAD_SURFACE_CENTER_Y } from "./roadSurfaceConfig";
export { ROAD_GROUND_Y, ROAD_SURFACE_CENTER_Y, ROAD_SURFACE_THICKNESS } from "./roadSurfaceConfig";
import { GREATER_ACCRA_COASTLINE } from "../world/greaterAccraLayout";
import { buildRoadMeshData, buildRoadMarkingSegments } from "./roadMeshGeometry";
import { loadOSMRoadTile } from "./osmRoadTileLoader";
import { GREATER_ACCRA_RAIL_NODES, GREATER_ACCRA_RAIL_ROUTES } from "../world/railNetwork";
import { WorldChunkManager } from "../world/chunkManager";
import type { DistrictVisualDescriptor } from "./world";

type RoadPoint = Readonly<{ x: number; z: number }>;

// The terrain plane is at -0.22m. Keep the asphalt slab almost flush with it;
// the previous +0.18m centre placed the entire road 0.29m above the ground.

function makeMaterial(r: number, g: number, b: number): StandardMaterial {
  const material = new StandardMaterial();
  material.diffuse = new Color(r, g, b);
  material.specular = new Color(0.035, 0.035, 0.035);
  material.gloss = 8;
  material.update();
  return material;
}



/** Split authored polylines into short pieces so midpoint ownership cannot
 * leave long rail, coast or local-street meshes stranded in an unloaded chunk. */
function subdividePolyline(points: readonly RoadPoint[], maxLength = 100): RoadPoint[] {
  if (points.length < 2) return [...points];
  const result: RoadPoint[] = [points[0]];
  for (let index = 0; index < points.length - 1; index++) {
    const a = points[index], b = points[index + 1];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const pieces = Math.max(1, Math.ceil(length / maxLength));
    for (let piece = 1; piece <= pieces; piece++) {
      const t = piece / pieces;
      result.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return result;
}


export type RoadStreaming = {
  update(position: { x: number; z: number }): void;
  isChunkLoadedAt(x: number, z: number): boolean;
  setRoadWetness(wetness: number): void;
  dispose(): void;
};

/**
 * One shared chunk queue streams OSM roads, rails and landmark visuals. A
 * single worker prevents concurrent chunk construction from spiking mobile frames.
 */
export function createRoadStreaming(app: AppBase, districtVisuals: readonly DistrictVisualDescriptor[] = []): RoadStreaming {
  const asphalt = makeMaterial(0.23, 0.24, 0.25);
  const yellowMarking = makeMaterial(0.92, 0.76, 0.28);
  const whiteMarking = makeMaterial(0.88, 0.88, 0.82);
  const median = makeMaterial(0.43, 0.44, 0.40);
  const sand = makeMaterial(0.76, 0.66, 0.48);
  const setRoadWetness = (wetness: number) => {
    const amount = Math.max(0, Math.min(1, Number.isFinite(wetness) ? wetness : 0));
    asphalt.diffuse = new Color(0.23 * (1 - amount * 0.14), 0.24 * (1 - amount * 0.14), 0.25 * (1 - amount * 0.14));
    asphalt.specular = new Color(0.035 + amount * 0.19, 0.035 + amount * 0.19, 0.035 + amount * 0.19);
    asphalt.gloss = 8 + amount * 48;
    asphalt.update();
  };
  const sleeperMaterial = makeMaterial(0.29, 0.21, 0.16);
  const railMaterial = makeMaterial(0.69, 0.66, 0.58);
  const coast = subdividePolyline(GREATER_ACCRA_COASTLINE.slice().sort((a, b) => a.order - b.order));
  const chunkKey = (x: number, z: number) => `${Math.floor(x / 600)}:${Math.floor(z / 600)}`;
  type Segment = { a: RoadPoint; b: RoadPoint };
  const railSegmentsByChunk = new Map<string, Segment[]>();
  const railSleepersByChunk = new Map<string, Array<RoadPoint & { yaw: number }>>();
  const stationsByChunk = new Map<string, typeof GREATER_ACCRA_RAIL_NODES[number][]>();
  const coastSegmentsByChunk = new Map<string, Segment[]>();

  const addToBucket = <T,>(map: Map<string, T[]>, key: string, value: T) => {
    const bucket = map.get(key);
    if (bucket) bucket.push(value); else map.set(key, [value]);
  };
  const midpoint = (a: RoadPoint, b: RoadPoint): RoadPoint => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });

  // Pre-index every streamed geometry layer once. Chunk construction now
  // iterates only its own segment lists, not the entire authored city network.
  for (const route of GREATER_ACCRA_RAIL_ROUTES) {
    if (!route.firstRelease) continue;
    const points = subdividePolyline(route.points);
    for (let index = 0; index < points.length - 1; index++) {
      const a = points[index], b = points[index + 1], mid = midpoint(a, b);
      addToBucket(railSegmentsByChunk, chunkKey(mid.x, mid.z), { a, b });
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const sleepers = Math.max(1, Math.floor(length / 150));
      for (let sleeper = 0; sleeper <= sleepers; sleeper++) {
        const t = sleeper / sleepers;
        const point = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        addToBucket(railSleepersByChunk, chunkKey(point.x, point.z), { ...point, yaw: Math.atan2(b.x - a.x, b.z - a.z) * 180 / Math.PI });
      }
    }
  }
  for (const node of GREATER_ACCRA_RAIL_NODES) {
    if (node.firstRelease && node.kind === "station") {
      addToBucket(stationsByChunk, chunkKey(node.position.x, node.position.z), node);
    }
  }
  for (let index = 0; index < coast.length - 1; index++) {
    const a = coast[index], b = coast[index + 1], mid = midpoint(a, b);
    addToBucket(coastSegmentsByChunk, chunkKey(mid.x, mid.z), { a, b });
  }
  const districtVisualsByChunk = new Map<string, DistrictVisualDescriptor[]>();
  for (const visual of districtVisuals) {
    const key = `${Math.floor(visual.x / 600)}:${Math.floor(visual.z / 600)}`;
    const bucket = districtVisualsByChunk.get(key);
    if (bucket) bucket.push(visual); else districtVisualsByChunk.set(key, [visual]);
  }
  let disposed = false;

  const manager = new WorldChunkManager({
    chunkSize: 600,
    loadRadius: 850,
    unloadRadius: 1250,
    maxConcurrentLoads: 1,
    onChunkError: (key, error) => {
      console.warn(
        `[AKWANTUO] World chunk ${key} failed on attempt ${manager.getChunkFailureCount(key)}.`,
        error
      );
    },
    loadChunk: async (key) => {
      if (disposed) return;
      const root = new Entity("Greater Accra road chunk " + key);
      // Keep partial batches hidden; publish visuals only when the chunk is complete.
      root.enabled = false;
      app.root.addChild(root);
      let createdEntities = 0;
      const yieldAfterEntity = async () => {
        createdEntities += 1;
        if (createdEntities % 24 === 0) {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          if (disposed) throw new Error("World chunk construction cancelled during disposal.");
        }
      };
      const addBox = async (
        name: string, x: number, y: number, z: number,
        sx: number, sy: number, sz: number,
        material: StandardMaterial, yaw: number, castShadows = false, pitch = 0
      ) => {
        const entity = new Entity(name);
        entity.addComponent("render", {
          type: "box", material, castShadows, receiveShadows: true
        });
        entity.setPosition(x, y, z);
        entity.setLocalScale(sx, sy, sz);
        entity.setEulerAngles(pitch, yaw, 0);
        root.addChild(entity);
        await yieldAfterEntity();
      };

      try {
        // Real Greater Accra road geometry is fetched one 600m tile at a time.
        // One batched mesh per tile avoids creating tens of thousands of road entities.
        const [tileX, tileZ] = key.split(":").map(Number);
        const osmTile = await loadOSMRoadTile(key);
        if (osmTile?.roads.length) {
          const origin = { x: tileX * 600, z: tileZ * 600 };
          const addBatchedRoadLayer = (
            roads: Parameters<typeof buildRoadMeshData>[0],
            material: StandardMaterial,
            name: string,
            y: number
          ) => {
            const geometry = buildRoadMeshData(roads, y, origin);
            if (geometry.indices.length === 0) return false;
            const mesh = new Mesh(app.graphicsDevice);
            mesh.setPositions(geometry.positions);
            mesh.setNormals(geometry.normals);
            mesh.setIndices(geometry.indices);
            mesh.update();
            const entity = new Entity(name + " " + key);
            entity.addComponent("render", {
              meshInstances: [new MeshInstance(mesh, material)],
              castShadows: false,
              receiveShadows: true
            });
            entity.setPosition(origin.x, 0, origin.z);
            root.addChild(entity);
            return true;
          };

          if (addBatchedRoadLayer(osmTile.roads, asphalt, "OpenStreetMap asphalt", ROAD_SURFACE_CENTER_Y)) {
            await yieldAfterEntity();
          }
          const markings = buildRoadMarkingSegments(osmTile.roads);
          if (addBatchedRoadLayer(markings.yellowCentre, yellowMarking, "OSM yellow centre markings", -0.035)) {
            await yieldAfterEntity();
          }
          if (addBatchedRoadLayer(markings.whiteCentre, whiteMarking, "OSM white centre markings", -0.035)) {
            await yieldAfterEntity();
          }
          if (addBatchedRoadLayer(markings.whiteEdges, whiteMarking, "OSM white edge markings", -0.035)) {
            await yieldAfterEntity();
          }
        }

        // District building visuals share this manager's queue with roads.
        // Their collision footprints remain in the persistent world index.
        for (const visual of districtVisualsByChunk.get(key) ?? []) {
          if (visual.kind === "box") {
            await addBox(visual.name, visual.x, visual.y, visual.z,
              visual.sx, visual.sy, visual.sz, visual.material, visual.yaw, visual.castShadows);
          } else {
            const entity = new Entity(visual.name);
            entity.addComponent("render", {
              type: visual.kind, material: visual.material,
              castShadows: visual.castShadows, receiveShadows: true
            });
            entity.setPosition(visual.x, visual.y, visual.z);
            entity.setLocalScale(visual.sx, visual.sy, visual.sz);
            root.addChild(entity);
            await yieldAfterEntity();
          }
        }

        // Stream the schematic Cape-gauge corridor in the shared road chunks.
        for (const { a, b } of railSegmentsByChunk.get(key) ?? []) {
          const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
          if (length < 1) continue;
          const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
          const yaw = Math.atan2(dx, dz) * 180 / Math.PI;
          const nx = Math.cos(yaw * Math.PI / 180), nz = -Math.sin(yaw * Math.PI / 180);
          for (const side of [-1, 1]) {
            await addBox("Cape gauge rail", mx + nx * side * 0.72, 0.24, mz + nz * side * 0.72, 0.16, 0.18, length + 1, railMaterial, yaw);
          }
        }
        for (const point of railSleepersByChunk.get(key) ?? []) {
          await addBox("Rail sleeper", point.x, 0.14, point.z, 2.1, 0.16, 0.34, sleeperMaterial, point.yaw);
        }
        for (const node of stationsByChunk.get(key) ?? []) {
          await addBox(node.name + " platform", node.position.x, 0.32, node.position.z, 85, 0.65, 12, railMaterial, 0);
          await addBox(node.name + " canopy", node.position.x, 5.2, node.position.z, 48, 0.35, 8, median, 0);
        }

        // Coastline berm segments are owned by their midpoint to avoid duplicates.
        for (const { a, b } of coastSegmentsByChunk.get(key) ?? []) {
          const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
          if (length < 1) continue;
          const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
          await addBox("Coastal sand berm", x, 0.08, z, 7, 0.16, length, sand, Math.atan2(dx, dz) * 180 / Math.PI);
        }



      } catch (error) {
        root.destroy();
        throw error;
      }

      root.enabled = true;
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
    isChunkLoadedAt(x, z) {
      return manager.isChunkLoaded(chunkKey(x, z));
    },
    setRoadWetness(wetness) {
      if (!disposed) setRoadWetness(wetness);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      manager.dispose();
      asphalt.destroy();
      yellowMarking.destroy();
      whiteMarking.destroy();
      median.destroy();
      sand.destroy();
      sleeperMaterial.destroy();
      railMaterial.destroy();
    }
  };
}
