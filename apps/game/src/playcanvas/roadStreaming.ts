import { AppBase, Color, Entity, Mesh, MeshInstance, StandardMaterial } from "playcanvas";
import { buildRoadCenterlineDashes, buildRoadEdgeLinePaths, buildRoadJunctionGeometry, buildRoadRibbonGeometry, findRoadJunctions, isWithinRoadJunctionClearance, isRoadSegmentWithinJunctionClearance, isRoadPointWithinJunctionApron } from "../world/roadGeometry";
import { GREATER_ACCRA_COASTLINE } from "../world/greaterAccraLayout";
import { APPROVED_MAP_OVERPASSES, APPROVED_MAP_ROAD_PATHS, getRoadMarkingPlan, getOverpassRampCenterOffset, getOverpassRampPlan, getOverpassRampRotation } from "../world/approvedMapRoads";
import { GREATER_ACCRA_RAIL_NODES, GREATER_ACCRA_RAIL_ROUTES } from "../world/railNetwork";
import { WorldChunkManager } from "../world/chunkManager";
import type { DistrictVisualDescriptor } from "./world";
import { waitForNextFrame } from "./startupRecovery";
import type { MobilePerformanceProfile } from "./mobilePerformance";

type RoadPoint = Readonly<{ x: number; z: number }>;

import { ROAD_MARKING_Y, ROAD_SURFACE_CENTER_Y, ROAD_JUNCTION_SURFACE_Y, ROAD_SURFACE_RENDER_OPTIONS, ROAD_SURFACE_CULL_MODE } from "./roadSurfaceConfig";
export { ROAD_GROUND_Y, ROAD_SURFACE_CENTER_Y, ROAD_SURFACE_THICKNESS } from "./roadSurfaceConfig";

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
  getChunkFailureCountAt(x: number, z: number): number;
  setRoadWetness(wetness: number): void;
  dispose(): void;
};

/**
 * One shared chunk queue streams both local streets and arterial roads. Keeping
 * both layers in one manager caps combined construction at one chunk at a time
 * on mobile instead of allowing two independent queues to spike a frame.
 */
export async function createRoadStreaming(app: AppBase, districtVisuals: readonly DistrictVisualDescriptor[] = [], profile?: MobilePerformanceProfile): Promise<RoadStreaming> {
  const asphalt = makeMaterial(0.23, 0.24, 0.25);
  const yellow = makeMaterial(0.9, 0.72, 0.28);
  const white = makeMaterial(0.82, 0.83, 0.79);
  // MeshInstance.cull controls frustum culling, not triangle face culling.
  // Road ribbons can reverse winding at sharp sampled turns, so the materials
  // themselves must be double-sided to avoid missing strips and black corridors.
  asphalt.cull = ROAD_SURFACE_CULL_MODE;
  asphalt.update();
  white.cull = ROAD_SURFACE_CULL_MODE;
  white.update();
  document.documentElement.dataset.akwantuoRoadSurfaceFaceCull = String(asphalt.cull);
  document.documentElement.dataset.akwantuoRoadEdgeFaceCull = String(white.cull);
  const concrete = makeMaterial(0.63, 0.61, 0.55);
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
  // Diagnostic-only capture switch: isolate junction apron overdraw without
  // changing authored routes or the normal playable-world rendering path.
  const roadAuditParams = new URLSearchParams(window.location.search);
  const isRoadAudit = roadAuditParams.has("akwantuoRoadAudit");
  const roadAuditNoJunctions =
    isRoadAudit && roadAuditParams.get("akwantuoRoadAuditNoJunctions") === "1";
  // Diagnostic-only: remove elevated bridge decks/ramps while retaining the
  // approved road ribbons, so East Legon striping can be isolated from bridge
  // geometry. Normal gameplay is unaffected unless a road-audit URL is used.
  const roadAuditNoOverpasses =
    isRoadAudit && roadAuditParams.get("akwantuoRoadAuditNoOverpasses") === "1";
  document.documentElement.dataset.akwantuoRoadAuditNoJunctions = String(roadAuditNoJunctions);
  document.documentElement.dataset.akwantuoRoadAuditNoOverpasses = String(roadAuditNoOverpasses);
  const coast = subdividePolyline(GREATER_ACCRA_COASTLINE.slice().sort((a, b) => a.order - b.order));
  const chunkKey = (x: number, z: number) => `${Math.floor(x / 600)}:${Math.floor(z / 600)}`;
  type Segment = { a: RoadPoint; b: RoadPoint };
  const railSegmentsByChunk = new Map<string, Segment[]>();
  const railSleepersByChunk = new Map<string, Array<RoadPoint & { yaw: number }>>();
  const stationsByChunk = new Map<string, typeof GREATER_ACCRA_RAIL_NODES[number][]>();
  const coastSegmentsByChunk = new Map<string, Segment[]>();
  const overpassesByChunk = new Map<string, typeof APPROVED_MAP_OVERPASSES[number][]>();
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
  // Prepare immutable segment descriptors once, then let each chunk visit only
  // the geometry it owns. This avoids rescanning the full arterial network on
  // every chunk load while preserving the same half-open midpoint ownership.
  const edgeLineRibbonsByChunk = new Map<string, Map<string, RoadRibbonChunk>>();
  type RoadRibbonChunk = { roadSegmentId: string; positions: number[]; indices: number[] };
  const roadRibbonsByChunk = new Map<string, Map<string, RoadRibbonChunk>>();
  const centerlineDashesByChunk = new Map<string, Array<{ roadSegmentId: string; x: number; z: number; yawDegrees: number }>>();
  const roadJunctionsByChunk = new Map<string, ReturnType<typeof findRoadJunctions>[number][]>();
  // Build the shared intersection aprons before individual ribbons so the
  // overlapping portions can be removed from each road surface.
  const roadJunctions = findRoadJunctions(APPROVED_MAP_ROAD_PATHS.map(path => ({
    id: path.id, widthM: path.widthM, points: path.points
  })));
  for (const junction of roadJunctions) {
    addToBucket(roadJunctionsByChunk, chunkKey(junction.center.x, junction.center.z), junction);
  }
  for (const path of APPROVED_MAP_ROAD_PATHS) {
    // Let the browser paint and service input between road preparation batches.
    await waitForNextFrame();
    const width = path.widthM;
    // Smooth the complete authored route, then assign each ribbon quad to its
    // midpoint chunk. Adjacent chunks retain identical shared boundary vertices.
    const ribbon = buildRoadRibbonGeometry(path.points, width, 4);
    for (let index = 0; index < ribbon.sampledPoints.length - 1; index++) {
      const a = ribbon.sampledPoints[index], b = ribbon.sampledPoints[index + 1];
      // The shared apron owns the intersection footprint. Do not also draw
      // the original coplanar road quad beneath it: that creates overlapping
      // asphalt surfaces and depth flicker at busy crossings.
      if (roadJunctions.some(junction =>
        isRoadSegmentWithinJunctionClearance(a, b, junction, 0.75))) continue;
      const key = chunkKey((a.x + b.x) / 2, (a.z + b.z) / 2);
      let byRoad = roadRibbonsByChunk.get(key);
      if (!byRoad) { byRoad = new Map(); roadRibbonsByChunk.set(key, byRoad); }
      let batch = byRoad.get(path.id);
      if (!batch) {
        batch = { roadSegmentId: path.id, positions: [], indices: [] };
        byRoad.set(path.id, batch);
      }
      const start = index * 6;
      const base = batch.positions.length / 3;
      batch.positions.push(...ribbon.positions.slice(start, start + 12));
      batch.indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    // Roadside markings and kerbs must follow the exact same smoothed
    // centreline as the asphalt ribbon. Using authored straight control-point
    // chords here makes edge lines cut across bends and drift outside the road.
    // The ribbon samples are short enough that each marking segment tracks
    // the local curve while retaining deterministic chunk ownership.
    const points = ribbon.sampledPoints;
    if (getRoadMarkingPlan(path.class).centerLine) {
      for (const dash of buildRoadCenterlineDashes(points, 12, 34, 8)) {
        // Keep centre paint out of the shared junction apron as well as the
        // individual edge ribbons, so markings cannot visually cross lanes.
        if (roadJunctions.some(junction =>
          isRoadPointWithinJunctionApron({ x: dash.x, z: dash.z }, junction, 0.75))) continue;
        addToBucket(centerlineDashesByChunk, chunkKey(dash.x, dash.z), {
          roadSegmentId: path.id, ...dash
        });
      }
    }
    if (getRoadMarkingPlan(path.class).edgeLines) {
      const edgePaths = buildRoadEdgeLinePaths(points, width / 2 - 0.32);
      for (const [sideIndex, edgePath] of edgePaths.entries()) {
        const edgeRibbon = buildRoadRibbonGeometry(edgePath, 0.18, 4);
        for (let index = 0; index < edgeRibbon.sampledPoints.length - 1; index++) {
          const a = edgeRibbon.sampledPoints[index], b = edgeRibbon.sampledPoints[index + 1];
          // Edge paint must stop where the shared asphalt apron takes over.
          if (roadJunctions.some(junction =>
            isRoadSegmentWithinJunctionClearance(a, b, junction, 0.75))) continue;
          const key = chunkKey((a.x + b.x) / 2, (a.z + b.z) / 2);
          let byRoad = edgeLineRibbonsByChunk.get(key);
          if (!byRoad) { byRoad = new Map(); edgeLineRibbonsByChunk.set(key, byRoad); }
          const id = path.id + "-edge-" + sideIndex;
          let batch = byRoad.get(id);
          if (!batch) { batch = { roadSegmentId: id, positions: [], indices: [] }; byRoad.set(id, batch); }
          const start = index * 6, base = batch.positions.length / 3;
          batch.positions.push(...edgeRibbon.positions.slice(start, start + 12));
          batch.indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
        }
      }
    }
  }

  for (const overpass of APPROVED_MAP_OVERPASSES) {
    addToBucket(overpassesByChunk, chunkKey(overpass.center.x, overpass.center.z), overpass);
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
    loadRadius: profile?.roadLoadRadius ?? 850,
    unloadRadius: profile?.roadUnloadRadius ?? 1250,
    maxConcurrentLoads: profile?.maxConcurrentRoadLoads ?? 1,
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
        // Continuous curved asphalt replaces the old box-per-segment surfaces.
        for (const batch of roadRibbonsByChunk.get(key)?.values() ?? []) {
          if (batch.indices.length === 0) continue;
          const mesh = new Mesh(app.graphicsDevice);
          mesh.setPositions(batch.positions);
          const normals = new Array(batch.positions.length).fill(0);
          for (let normal = 1; normal < normals.length; normal += 3) normals[normal] = 1;
          mesh.setNormals(normals);
          mesh.setIndices(batch.indices);
          mesh.update();
          const entity = new Entity(batch.roadSegmentId + " continuous road ribbon");
          entity.setPosition(0, ROAD_SURFACE_CENTER_Y, 0);
          const meshInstance = new MeshInstance(mesh, asphalt, entity);
          // Keep the long streamed ribbon out of per-instance frustum culling;
          // material face culling is separately disabled on the asphalt material.
          // The material is double-sided; this flag only disables frustum culling.
          // The edge material is double-sided; this flag only disables frustum culling.
          meshInstance.cull = false;
          meshInstance.castShadows = false;
          meshInstance.receiveShadows = false;
          // RenderComponent defaults to receiving shadows and reapplies its
          // own setting to attached mesh instances. Set both levels explicitly:
          // flat asphalt must not receive directional shadow-map acne.
          entity.addComponent("render", {
            meshInstances: [meshInstance],
            ...ROAD_SURFACE_RENDER_OPTIONS
          });
          document.documentElement.dataset.akwantuoRoadSurfaceCastShadows =
            String(entity.render?.castShadows ?? "missing");
          document.documentElement.dataset.akwantuoRoadSurfaceReceiveShadows =
            String(entity.render?.receiveShadows ?? "missing");
          root.addChild(entity);
          await yieldAfterEntity();
        }

        // One continuous plus/T-shaped asphalt patch per detected junction.
        // It overlays the intersecting road ribbons so their edges cannot form
        // sharp scissor points or visible seams at the centre of the crossing.
        for (const junction of (roadAuditNoJunctions ? [] : roadJunctionsByChunk.get(key) ?? [])) {
          const geometry = buildRoadJunctionGeometry(junction);
          const mesh = new Mesh(app.graphicsDevice);
          mesh.setPositions(geometry.positions);
          const normals = new Array(geometry.positions.length).fill(0);
          for (let normal = 1; normal < normals.length; normal += 3) normals[normal] = 1;
          mesh.setNormals(normals);
          mesh.setIndices(geometry.indices);
          mesh.update();
          const entity = new Entity("Connected road junction");
          entity.setPosition(0, ROAD_JUNCTION_SURFACE_Y, 0);
          const meshInstance = new MeshInstance(mesh, asphalt, entity);
          meshInstance.cull = false;
          meshInstance.castShadows = false;
          meshInstance.receiveShadows = false;
          entity.addComponent("render", {
            meshInstances: [meshInstance],
            ...ROAD_SURFACE_RENDER_OPTIONS
          });
          root.addChild(entity);
          await yieldAfterEntity();
        }

        // District building visuals share this manager's queue with roads.
        // Their collision footprints remain in the persistent world index.
        for (const visual of districtVisualsByChunk.get(key) ?? []) {
          if (visual.kind === "box") {
            await addBox(visual.name, visual.x, visual.y, visual.z,
              visual.sx, visual.sy, visual.sz, visual.material, visual.yaw,
              (profile?.castDistrictShadows ?? true) && visual.castShadows);
          } else {
            const entity = new Entity(visual.name);
            entity.addComponent("render", {
              type: visual.kind, material: visual.material,
              castShadows: (profile?.castDistrictShadows ?? true) && visual.castShadows, receiveShadows: true
            });
            entity.setPosition(visual.x, visual.y, visual.z);
            entity.setLocalScale(visual.sx, visual.sy, visual.sz);
            root.addChild(entity);
            await yieldAfterEntity();
          }
        }

        // Broken yellow centre markings are sampled over each complete smoothed
        // route, not independently per tiny ribbon segment. This preserves dash
        // cadence through bends and keeps each dash tangent to the local curve.
        for (const dash of centerlineDashesByChunk.get(key) ?? []) {
          const point = { x: dash.x, z: dash.z };
          if (roadJunctions.some(junction => isWithinRoadJunctionClearance(point, junction, 2))) continue;
          await addBox(dash.roadSegmentId + " broken yellow centre marking",
            dash.x, ROAD_MARKING_Y, dash.z, 0.16, 0.025, 8, yellow, dash.yawDegrees);
        }

        // Smooth edge lines are continuous mesh ribbons rather than many short boxes.
        for (const batch of edgeLineRibbonsByChunk.get(key)?.values() ?? []) {
          if (batch.indices.length === 0) continue;
          const mesh = new Mesh(app.graphicsDevice);
          mesh.setPositions(batch.positions);
          const normals = new Array(batch.positions.length).fill(0);
          for (let normal = 1; normal < normals.length; normal += 3) normals[normal] = 1;
          mesh.setNormals(normals); mesh.setIndices(batch.indices); mesh.update();
          const entity = new Entity(batch.roadSegmentId + " continuous edge line");
          entity.setPosition(0, ROAD_MARKING_Y, 0);
          const meshInstance = new MeshInstance(mesh, white, entity);
          meshInstance.cull = false;
          meshInstance.castShadows = false;
          meshInstance.receiveShadows = false;
          entity.addComponent("render", {
            meshInstances: [meshInstance],
            ...ROAD_SURFACE_RENDER_OPTIONS
          });
          root.addChild(entity); await yieldAfterEntity();
        }

        // Segmented kerb boxes were removed from this correction pass because
        // their per-sample joins amplified visible striping along curves.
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


        // Grade-separated crossings are placed at the three approved map symbols.
        for (const bridge of (roadAuditNoOverpasses ? [] : overpassesByChunk.get(key) ?? [])) {
          const deckY = bridge.deckHeightM;
          await addBox(bridge.name + " elevated deck", bridge.center.x, deckY, bridge.center.z,
            bridge.deckWidthM, 0.9, bridge.deckLengthM, concrete, bridge.headingDegrees, false);
          // Four-lane style approach ramps connect the elevated deck to the
          // carriageway. The paired slopes use the same heading but reverse
          // orientation at the far end so both rise toward the deck.
          // The ramp is a 0.9m-thick box. Set its lower centre so its
          // upper face meets the asphalt ribbon rather than floating above it.
          const ramp = getOverpassRampPlan(deckY, ROAD_SURFACE_CENTER_Y - 0.45, 45);
          const headingRadians = bridge.headingDegrees * Math.PI / 180;
          const directionX = Math.sin(headingRadians);
          const directionZ = Math.cos(headingRadians);
          const rampCenterOffset = getOverpassRampCenterOffset(bridge.deckLengthM, ramp.runM);
          for (const end of [-1, 1]) {
            const rampCenterX = bridge.center.x + directionX * end * rampCenterOffset;
            const rampCenterZ = bridge.center.z + directionZ * end * rampCenterOffset;
            const rampRotation = getOverpassRampRotation(bridge.headingDegrees, ramp.pitchDegrees, end as -1 | 1);
            await addBox(bridge.name + " approach ramp", rampCenterX, ramp.centerY, rampCenterZ,
              bridge.deckWidthM, 0.9, ramp.lengthM, concrete, rampRotation.yawDegrees, false, rampRotation.pitchDegrees);
            for (const side of [-1, 1]) {
              const offset = side * (bridge.deckWidthM / 2 - 0.35);
              const radians = rampRotation.yawDegrees * Math.PI / 180;
              await addBox(bridge.name + " ramp safety barrier",
                rampCenterX + Math.cos(radians) * offset, ramp.centerY + 0.75,
                rampCenterZ - Math.sin(radians) * offset,
                0.4, 1.35, ramp.lengthM, median, rampRotation.yawDegrees, false, rampRotation.pitchDegrees);
            }
          }
          for (const side of [-1, 1]) {
            const offset = side * (bridge.deckWidthM / 2 - 0.35);
            const radians = bridge.headingDegrees * Math.PI / 180;
            const nx = Math.cos(radians) * offset;
            const nz = -Math.sin(radians) * offset;
            await addBox(bridge.name + " safety barrier", bridge.center.x + nx, deckY + 0.65,
              bridge.center.z + nz, 0.45, 1.3, bridge.deckLengthM, median, bridge.headingDegrees, false);
          }
          for (const along of [-0.34, 0.34]) {
            const radians = bridge.headingDegrees * Math.PI / 180;
            const px = bridge.center.x + Math.sin(radians) * bridge.deckLengthM * along;
            const pz = bridge.center.z + Math.cos(radians) * bridge.deckLengthM * along;
            await addBox(bridge.name + " support pier", px, deckY / 2, pz, 2.2, deckY, 2.2, concrete, 0, false);
          }
        }
      } catch (error) {
        root.destroy();
        throw error;
      }

      root.enabled = true;
      return { dispose() { root.destroy(); } };
    }
  });

  return {
    update(position) {
      if (!disposed) manager.update(position);
    },
    isChunkLoadedAt(x, z) {
      return manager.isChunkLoaded(chunkKey(x, z));
    },
    getChunkFailureCountAt(x, z) {
      return manager.getChunkFailureCount(chunkKey(x, z));
    },
    setRoadWetness(wetness) {
      if (!disposed) setRoadWetness(wetness);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      manager.dispose();
      asphalt.destroy();
      yellow.destroy();
      white.destroy();
      concrete.destroy();
      median.destroy();
      sand.destroy();
      sleeperMaterial.destroy();
      railMaterial.destroy();
    }
  };
}
