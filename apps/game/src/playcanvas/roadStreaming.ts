import { AppBase, Color, Entity, StandardMaterial, Texture, PIXELFORMAT_RGBA8 } from "playcanvas";
import { GREATER_ACCRA_COASTLINE, GREATER_ACCRA_ROAD_PATHS, isUnresolvedRoadCrossingPoint } from "../world/greaterAccraLayout";
import { GREATER_ACCRA_RAIL_NODES, GREATER_ACCRA_RAIL_ROUTES } from "../world/railNetwork";
import { WorldChunkManager } from "../world/chunkManager";
import { GREATER_ACCRA_LOCAL_STREETS, getGreaterAccraLocalStreetNetworkAudit } from "./localStreets";
import type { DistrictVisualDescriptor } from "./world";

type RoadPoint = Readonly<{ x: number; z: number }>;

/** Return route-relative dash positions that belong to one streamed segment. */
export function getArterialRoadMarkDistances(
  segmentStartDistance: number,
  segmentLength: number,
  spacing = 34,
  phase = 12
): number[] {
  if (![segmentStartDistance, segmentLength, spacing, phase].every(Number.isFinite) ||
      segmentStartDistance < 0 || segmentLength < 0 || spacing <= 0 || phase < 0) {
    throw new Error("Invalid arterial road-marking distance configuration");
  }
  const first = phase + Math.ceil((segmentStartDistance - phase) / spacing) * spacing;
  const marks: number[] = [];
  for (let routeDistance = first; routeDistance < segmentStartDistance + segmentLength; routeDistance += spacing) {
    const localDistance = routeDistance - segmentStartDistance;
    if (localDistance >= 0) marks.push(localDistance);
  }
  return marks;
}

function makeMaterial(r: number, g: number, b: number): StandardMaterial {
  const material = new StandardMaterial();
  material.diffuse = new Color(r, g, b);
  material.specular = new Color(0.035, 0.035, 0.035);
  // PlayCanvas gloss is normalized to 0–1; most road markings and props are matte.
  material.gloss = 0.22;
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

function roadWidth(roadId: string): number {
  return roadId.startsWith("n1-tema") ? 23 :
    roadId.startsWith("n1") ? 19 :
    roadId.startsWith("n6") ? 19 :
    roadId.startsWith("n4") ? 17 :
    roadId.includes("spintex") ? 14 :
    roadId.includes("ring-road") ? 13 :
    roadId === "la-beach-road" ? 10 : 12;
}

export type RoadStreaming = {
  update(position: { x: number; z: number }): void;
  setRoadWetness(wetness: number): void;
  setNightLevel(night: number): void;
  getDebugState(): { loadedChunks: number; pendingChunks: number; loadedChunkKeys: string[]; streetLights: number; nightLevel: number; streetlightIntensity: number };
  dispose(): void;
};

/**
 * One shared chunk queue streams both local streets and arterial roads. Keeping
 * both layers in one manager caps combined construction at one chunk at a time
 * on mobile instead of allowing two independent queues to spike a frame.
 */
export type RoadBlockerFootprint = Readonly<{ x: number; z: number; hx: number; hz: number; yaw: number }>;

export function createRoadStreaming(
  app: AppBase,
  districtVisuals: readonly DistrictVisualDescriptor[] = [],
  roadBlockers: readonly RoadBlockerFootprint[] = []
): RoadStreaming {
  // Clip authored road surfaces against solid building/site footprints. The
  // map is schematic, so this is a conservative visual safety guard rather
  // than a substitute for a surveyed road-alignment dataset.
  let clippedRoadSegments = 0;
  const overlapsSolidFootprint = (a: RoadPoint, b: RoadPoint, halfWidth: number): boolean => {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const samples = Math.max(2, Math.ceil(length / 3));
    for (let sample = 0; sample <= samples; sample++) {
      const t = sample / samples;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      for (const blocker of roadBlockers) {
        const radians = blocker.yaw * Math.PI / 180;
        const dx = x - blocker.x, dz = z - blocker.z;
        const localX = dx * Math.cos(radians) - dz * Math.sin(radians);
        const localZ = dx * Math.sin(radians) + dz * Math.cos(radians);
        if (Math.abs(localX) <= blocker.hx + halfWidth + 2.5 &&
            Math.abs(localZ) <= blocker.hz + halfWidth + 2.5) return true;
      }
    }
    return false;
  };
  const streetAudit = getGreaterAccraLocalStreetNetworkAudit();
  const failedStreetChecks = Object.entries(streetAudit)
    .filter(([name, valid]) => typeof valid === "boolean" && !valid)
    .map(([name]) => name);
  if (failedStreetChecks.length > 0) {
    const endpointDetails = [
      ...(streetAudit.invalidTermini ?? []),
      ...(streetAudit.unaccountedEndpoints ?? [])
    ];
    throw new Error("Cannot stream an invalid Greater Accra local-street network: " +
      failedStreetChecks.join(", ") +
      (endpointDetails.length ? " — " + endpointDetails.join("; ").slice(0, 3000) : ""));
  }
  const asphaltSize = 256;
  const asphaltWave = (u: number, v: number, fx: number, fy: number, phase: number) =>
    Math.sin(2*Math.PI*(u*fx+phase))*Math.cos(2*Math.PI*(v*fy-phase*0.73));
  const asphaltHeight = (u: number, v: number) =>
    asphaltWave(u,v,5,4,0.13)*0.48 + asphaltWave(u,v,17,13,0.37)*0.31 + asphaltWave(u,v,53,47,0.61)*0.15 + asphaltWave(u,v,97,89,0.23)*0.06;
  const asphaltDiffuseTexture = new Texture(app.graphicsDevice,{width:asphaltSize,height:asphaltSize,format:PIXELFORMAT_RGBA8,mipmaps:true,srgb:true,anisotropy:Math.min(4,app.graphicsDevice.maxAnisotropy||1),name:"AKWANTUO tileable asphalt diffuse"});
  const asphaltPixels = asphaltDiffuseTexture.lock() as Uint8Array;
  const asphaltNormalTexture = new Texture(app.graphicsDevice,{width:asphaltSize,height:asphaltSize,format:PIXELFORMAT_RGBA8,mipmaps:true,srgb:false,anisotropy:Math.min(4,app.graphicsDevice.maxAnisotropy||1),name:"AKWANTUO tileable asphalt normal"});
  const asphaltNormals = asphaltNormalTexture.lock() as Uint8Array;
  for(let y=0;y<asphaltSize;y++)for(let x=0;x<asphaltSize;x++){
    const u=x/asphaltSize,v=y/asphaltSize,index=(y*asphaltSize+x)*4;
    const noise=asphaltHeight(u,v),grain=asphaltWave(u,v,113,107,0.19)*0.5+asphaltWave(u,v,71,79,0.49)*0.5;
    const value=78+noise*13+grain*5;
    asphaltPixels[index]=Math.max(0,Math.min(255,Math.round(value*0.97)));
    asphaltPixels[index+1]=Math.max(0,Math.min(255,Math.round(value)));
    asphaltPixels[index+2]=Math.max(0,Math.min(255,Math.round(value*1.035)));
    asphaltPixels[index+3]=255;
    const dx=asphaltHeight(u+1/asphaltSize,v)-asphaltHeight(u-1/asphaltSize,v);
    const dy=asphaltHeight(u,v+1/asphaltSize)-asphaltHeight(u,v-1/asphaltSize);
    let nx=-dx*2.6,ny=-dy*2.6,nz=1;const norm=Math.hypot(nx,ny,nz);nx/=norm;ny/=norm;nz/=norm;
    asphaltNormals[index]=Math.round((nx*0.5+0.5)*255);
    asphaltNormals[index+1]=Math.round((ny*0.5+0.5)*255);
    asphaltNormals[index+2]=Math.round((nz*0.5+0.5)*255);
    asphaltNormals[index+3]=255;
  }
  asphaltDiffuseTexture.unlock();asphaltNormalTexture.unlock();
  const asphalt = makeMaterial(0.15, 0.16, 0.17);
  asphalt.diffuse = new Color(0.92,0.93,0.95);
  asphalt.diffuseMap = asphaltDiffuseTexture;
  asphalt.normalMap = asphaltNormalTexture;
  asphalt.diffuseMapTiling.set(18,18);
  asphalt.normalMapTiling.set(18,18);
  asphalt.bumpiness = 0.2;
  asphalt.update();
  const yellow = makeMaterial(0.9, 0.72, 0.28);
  const white = makeMaterial(0.82, 0.83, 0.79);
  const concrete = makeMaterial(0.63, 0.61, 0.55);
  const median = makeMaterial(0.43, 0.44, 0.40);
  const sand = makeMaterial(0.76, 0.66, 0.48);
  const lampHousingMaterial = makeMaterial(0.17, 0.18, 0.17);
  const lampLensMaterial = makeMaterial(0.94, 0.82, 0.62);
  lampLensMaterial.emissive = new Color(0.04, 0.03, 0.015); lampLensMaterial.update();
  const streetlightEntities = new Set<Entity>();
  let nightLevel = 0;
  let appliedNightLevel = -1;
  const setRoadWetness = (wetness: number) => {
    const amount = Math.max(0, Math.min(1, Number.isFinite(wetness) ? wetness : 0));
    asphalt.diffuse = new Color(0.92 - amount * 0.08, 0.93 - amount * 0.08, 0.95 - amount * 0.08);
    asphalt.specular = new Color(0.035 + amount * 0.19, 0.035 + amount * 0.19, 0.035 + amount * 0.19);
    // PlayCanvas gloss is normalized 0–1; rain increases reflectivity smoothly.
    asphalt.gloss = 0.14 + amount * 0.58;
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
  const localStreetSegmentsByChunk = new Map<string, Array<Segment & { name: string; width: number; markingOffset: number }>>();
  // A junction pad is valid only where two separately authored roads share
  // an endpoint. Intermediate shape points are bends, not intersections.
  const junctionCandidates = new Map<string, { point: RoadPoint; width: number; roads: Set<string> }>();
  const authoredRoadLines: Array<{ id: string; points: readonly RoadPoint[]; width: number }> = [];
  const registerJunctionEndpoint = (roadId: string, point: RoadPoint, width: number) => {
    const coordinateKey = `${Math.round(point.x * 10) / 10}:${Math.round(point.z * 10) / 10}`;
    const candidate = junctionCandidates.get(coordinateKey) ?? { point, width, roads: new Set<string>() };
    candidate.width = Math.max(candidate.width, width);
    candidate.roads.add(roadId);
    junctionCandidates.set(coordinateKey, candidate);
  };
  const junctionsByChunk = new Map<string, Array<RoadPoint & { width: number }>>();
  const addToBucket = <T,>(map: Map<string, T[]>, key: string, value: T) => {
    const bucket = map.get(key);
    if (bucket) bucket.push(value); else map.set(key, [value]);
  };
  type StreetlightPlacement = RoadPoint & { yaw: number; side: number; offset: number };
  const streetlightsByChunk = new Map<string, StreetlightPlacement[]>();
  const streetlightSideIsBlocked = (x: number, z: number): boolean => roadBlockers.some((blocker) => {
    const radians = blocker.yaw * Math.PI / 180;
    const dx = x - blocker.x, dz = z - blocker.z;
    const localX = dx * Math.cos(radians) - dz * Math.sin(radians);
    const localZ = dx * Math.sin(radians) + dz * Math.cos(radians);
    return Math.abs(localX) < blocker.hx + 1.1 && Math.abs(localZ) < blocker.hz + 1.1;
  });
  const indexStreetlights = (points: readonly RoadPoint[], roadWidthMeters: number, spacing = 84) => {
    if (points.length < 2) return;
    let travelled = 0;
    let nextPlacement = spacing / 2;
    let placementIndex = 0;
    for (let index = 0; index < points.length - 1; index++) {
      const a = points[index], b = points[index + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < 0.01) continue;
      while (nextPlacement <= travelled + length) {
        const t = (nextPlacement - travelled) / length;
        const point = { x: a.x + dx * t, z: a.z + dz * t };
        const yaw = Math.atan2(dx, dz) * 180 / Math.PI;
        const offset = roadWidthMeters / 2 + 2.5;
        const preferredSide = placementIndex % 2 === 0 ? 1 : -1;
        const radians = yaw * Math.PI / 180;
        const candidate = (side: number) => ({
          x: point.x + Math.cos(radians) * side * offset,
          z: point.z - Math.sin(radians) * side * offset
        });
        let side = preferredSide;
        let pole = candidate(side);
        if (streetlightSideIsBlocked(pole.x, pole.z)) {
          side = -preferredSide;
          pole = candidate(side);
        }
        // Never put a pole inside a known building/site footprint.
        if (!streetlightSideIsBlocked(pole.x, pole.z)) {
          addToBucket(streetlightsByChunk, chunkKey(point.x, point.z), { ...point, yaw, side, offset });
        }
        placementIndex++;
        nextPlacement += spacing;
      }
      travelled += length;
    }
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
  for (const street of GREATER_ACCRA_LOCAL_STREETS) {
    indexStreetlights(street.points, street.width);
    authoredRoadLines.push({ id: street.name, points: street.points, width: street.width });
    registerJunctionEndpoint(street.name, street.points[0], street.width);
    registerJunctionEndpoint(street.name, street.points[street.points.length - 1], street.width);
    const points = subdividePolyline(street.points, 18);
    let routeDistance = 0;
    for (let index = 0; index < points.length - 1; index++) {
      const a = points[index], b = points[index + 1], mid = midpoint(a, b);
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (overlapsSolidFootprint(a, b, street.width / 2)) { clippedRoadSegments++; routeDistance += length; continue; }
      addToBucket(localStreetSegmentsByChunk, chunkKey(mid.x, mid.z), {
        a, b, name: street.name, width: street.width, markingOffset: routeDistance
      });
      routeDistance += length;
    }
  }

  // Prepare immutable segment descriptors once, then let each chunk visit only
  // the geometry it owns. This avoids rescanning the full arterial network on
  // every chunk load while preserving the same half-open midpoint ownership.
  type ArterialSegment = {
    roadSegmentId: string; motorway: boolean; width: number;
    a: RoadPoint; b: RoadPoint; markingOffset: number;
  };
  const arterialSegmentsByChunk = new Map<string, ArterialSegment[]>();
  for (const path of GREATER_ACCRA_ROAD_PATHS) {
    if (!path.playableInFirstRelease) continue;
    const motorway = /^(n1|n4|n6)-/.test(path.roadSegmentId);
    const width = roadWidth(path.roadSegmentId);
    authoredRoadLines.push({ id: path.roadSegmentId, points: path.points, width });
    registerJunctionEndpoint(path.roadSegmentId, path.points[0], width);
    registerJunctionEndpoint(path.roadSegmentId, path.points[path.points.length - 1], width);
    // Keep authored alignments deterministic. The former Catmull-Rom smoothing
    // pulled long road bends away from their junctions and could make parallel
    // carriageways drift across local streets. Short straight chords preserve
    // the road graph while keeping each streamed mesh piece manageable.
    const points = subdividePolyline(path.points, 18);
    if (!motorway) indexStreetlights(path.points, width);
    let routeDistance = 0;
    for (let index = 0; index < points.length - 1; index++) {
      const a = points[index], b = points[index + 1];
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      const key = chunkKey(x, z);
      const segmentLength = Math.hypot(b.x - a.x, b.z - a.z);
      if (overlapsSolidFootprint(a, b, width / 2)) { clippedRoadSegments++; routeDistance += segmentLength; continue; }
      const segment = { roadSegmentId: path.roadSegmentId, motorway, width, a, b, markingOffset: routeDistance };
      routeDistance += segmentLength;
      const bucket = arterialSegmentsByChunk.get(key);
      if (bucket) bucket.push(segment); else arterialSegmentsByChunk.set(key, [segment]);
    }
  }

  // Detect authored centreline crossings as well as shared endpoints.
  // This closes junctions where a neighbourhood street meets the middle of
  // an arterial, without adding pads at ordinary bends.
  const cross2d = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;
  for (let first = 0; first < authoredRoadLines.length; first++) {
    const roadA = authoredRoadLines[first];
    for (let second = first + 1; second < authoredRoadLines.length; second++) {
      const roadB = authoredRoadLines[second];
      if (roadA.id === roadB.id) continue;
      for (let ai = 0; ai < roadA.points.length - 1; ai++) {
        const a = roadA.points[ai], b = roadA.points[ai + 1];
        const rx = b.x - a.x, rz = b.z - a.z;
        for (let bi = 0; bi < roadB.points.length - 1; bi++) {
          const c = roadB.points[bi], d = roadB.points[bi + 1];
          const sx = d.x - c.x, sz = d.z - c.z;
          const denominator = cross2d(rx, rz, sx, sz);
          if (Math.abs(denominator) < 0.001) continue;
          const qx = c.x - a.x, qz = c.z - a.z;
          const t = cross2d(qx, qz, sx, sz) / denominator;
          const u = cross2d(qx, qz, rx, rz) / denominator;
          if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          const point = { x: a.x + rx * t, z: a.z + rz * t };
          registerJunctionEndpoint(roadA.id, point, roadA.width);
          registerJunctionEndpoint(roadB.id, point, roadB.width);
        }
      }
    }
  }

  for (const candidate of junctionCandidates.values()) {
    if (candidate.roads.size < 2) continue;
    // Never turn a known unresolved crossing into a flat asphalt junction.
    // This explicit map-data guard remains in place even if road classes or
    // endpoint registration change in a later road-network rewrite.
    const unresolvedCrossing = isUnresolvedRoadCrossingPoint(candidate.point);
    if (unresolvedCrossing) continue;
    // Divided N1/N4/N6 corridors need ramps and channelised junction geometry.
    // A circular asphalt patch would incorrectly cover their planted median
    // and suggest an at-grade crossing, so leave those junctions unpatched
    // until their interchange geometry is authored explicitly.
    const touchesDividedHighway = [...candidate.roads].some((roadId) =>
      /^(n1|n4|n6)-/.test(roadId)
    );
    if (touchesDividedHighway) continue;
    addToBucket(junctionsByChunk, chunkKey(candidate.point.x, candidate.point.z), {
      ...candidate.point, width: candidate.width
    });
  }

  const districtVisualsByChunk = new Map<string, DistrictVisualDescriptor[]>();
  for (const visual of districtVisuals) {
    const key = `${Math.floor(visual.x / 600)}:${Math.floor(visual.z / 600)}`;
    const bucket = districtVisualsByChunk.get(key);
    if (bucket) bucket.push(visual); else districtVisualsByChunk.set(key, [visual]);
  }
  let disposed = false;

  document.documentElement.dataset.akwantuoRoadSegmentsClippedAtBuildings = String(clippedRoadSegments);
  const manager = new WorldChunkManager({
    chunkSize: 600,
    loadRadius: 850,
    unloadRadius: 1250,
    maxConcurrentLoads: 1,
    loadChunk: (key) => {
      if (disposed) return;
      const root = new Entity("Greater Accra road chunk " + key);
      app.root.addChild(root);
      const addBox = (
        name: string, x: number, y: number, z: number,
        sx: number, sy: number, sz: number,
        material: StandardMaterial, yaw: number, castShadows = false, receiveShadows = true
      ) => {
        const entity = new Entity(name);
        entity.addComponent("render", {
          type: "box", material, castShadows, receiveShadows
        });
        entity.setPosition(x, y, z);
        entity.setLocalScale(sx, sy, sz);
        entity.setEulerAngles(0, yaw, 0);
        root.addChild(entity);
      };

      const addJunctionPad = (name: string, x: number, z: number, diameter: number) => {
        // A shallow asphalt disc closes the wedge-shaped gaps where two road
        // chords meet. Pads are authored only at real polyline vertices, not
        // at every subdivision point, so the road surface stays uncluttered.
        const pad = new Entity(name + " road junction");
        pad.addComponent("render", { type: "cylinder", material: asphalt, castShadows: false, receiveShadows: false });
        pad.setPosition(x, 0.125, z);
        pad.setLocalScale(diameter, 0.16, diameter);
        root.addChild(pad);
      };
      const addStreetlight = (x: number, z: number, yaw: number, side: number, roadsideOffset: number) => {
        // Ghanaian urban streetlight: tapered-looking steel mast, short outreach
        // arm and a warm LED head. Actual point-light output follows the day cycle.
        const radians = yaw * Math.PI / 180;
        const nx = Math.cos(radians) * side;
        const nz = -Math.sin(radians) * side;
        // Place the pole beyond the full carriageway width plus a clear verge.
        // Wide arterials therefore get a wider offset than narrow local streets.
        const px = x + nx * roadsideOffset;
        const pz = z + nz * roadsideOffset;
        addBox("Streetlight steel pole", px, 3.35, pz, 0.16, 6.7, 0.16, concrete, yaw);
        addBox("Streetlight outreach arm", px - nx * 1.15, 6.55, pz - nz * 1.15, 2.5, 0.12, 0.14, concrete, yaw + side * 90);
        addBox("Streetlight LED housing", px - nx * 2.15, 6.3, pz - nz * 2.15, 1.45, 0.28, 0.72, lampHousingMaterial, yaw + side * 90);
        addBox("Streetlight warm LED diffuser", px - nx * 2.15, 6.12, pz - nz * 2.15, 1.18, 0.06, 0.56, lampLensMaterial, yaw + side * 90);
        const lamp = new Entity("Warm LED streetlight");
        lamp.addComponent("light", {
          type: "omni",
          color: new Color(1, 0.78, 0.48),
          intensity: 0,
          range: 72,
          castShadows: false
        });
        lamp.setPosition(px - nx * 2.15, 6.35, pz - nz * 2.15);
        root.addChild(lamp);
        streetlightEntities.add(lamp);
        if (lamp.light) lamp.light.intensity = nightLevel * 18;
      };

      try {
        // District building visuals share this manager's queue with roads.
        // Their collision footprints remain in the persistent world index.
        for (const visual of districtVisualsByChunk.get(key) ?? []) {
          if (visual.kind === "box") {
            addBox(visual.name, visual.x, visual.y, visual.z,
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
          }
        }

        // Main arterial network: preserve divided motorway carriageways,
        // planted medians, broken urban centre lines and roadside kerbs.
        const arterialSegments = arterialSegmentsByChunk.get(key) ?? [];
        for (const segment of arterialSegments) {
            const { roadSegmentId, motorway, width, a, b } = segment;
            const dx = b.x - a.x, dz = b.z - a.z;
            const length = Math.hypot(dx, dz);
            if (length < 1) continue;
            const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
            const yaw = Math.atan2(dx, dz) * 180 / Math.PI;
            const radians = yaw * Math.PI / 180;
            const nx = Math.cos(radians), nz = -Math.sin(radians);
            if (motorway) {
              const carriageWidth = width * 0.42;
              const offset = width * 0.255;
              addBox(roadSegmentId + " west carriageway", x - nx * offset, 0.045, z - nz * offset, carriageWidth, 0.18, length + 4, asphalt, yaw, false, false);
              addBox(roadSegmentId + " east carriageway", x + nx * offset, 0.045, z + nz * offset, carriageWidth, 0.18, length + 1, asphalt, yaw, false, false);
              addBox(roadSegmentId + " planted median", x, 0.12, z, 2.3, 0.34, length + 1, median, yaw);
              for (const side of [-1, 1]) {
                const edgeOffset = offset + carriageWidth / 2 - 0.35;
                addBox("Motorway edge marking", x + nx * side * edgeOffset, 0.15, z + nz * side * edgeOffset, 0.22, 0.025, length, white, yaw);
              }
            } else {
              addBox(roadSegmentId + " road surface", x, 0.04, z, width, 0.16, length + 4, asphalt, yaw, false, false);
              for (const localDistance of getArterialRoadMarkDistances(segment.markingOffset, length)) {
                const t = localDistance / length;
                addBox(roadSegmentId + " broken yellow centre marking",
                  a.x + dx * t, 0.14, a.z + dz * t, 0.16, 0.025, 8, yellow, yaw);
              }
              for (const side of [-1, 1]) {
                const offset = side * (width / 2 - 0.28);
                addBox("Urban road edge marking", x + nx * offset, 0.14, z + nz * offset, 0.12, 0.025, length, white, yaw);
              }
            }
            if (!motorway && width <= 14) {
              for (const side of [-1, 1]) {
                const offset = side * (width / 2 + 0.18);
                addBox("Roadside kerb", x + nx * offset, 0.13, z + nz * offset, 0.3, 0.24, length, concrete, yaw);
              }
            }
        }

        for (const light of streetlightsByChunk.get(key) ?? []) {
          addStreetlight(light.x, light.z, light.yaw, light.side, light.offset);
        }

        for (const point of junctionsByChunk.get(key) ?? []) {
          addJunctionPad("Arterial", point.x, point.z, point.width * 1.12);
        }

        // Stream the schematic Cape-gauge corridor in the shared road chunks.
        for (const { a, b } of railSegmentsByChunk.get(key) ?? []) {
          const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
          if (length < 1) continue;
          const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
          const yaw = Math.atan2(dx, dz) * 180 / Math.PI;
          const nx = Math.cos(yaw * Math.PI / 180), nz = -Math.sin(yaw * Math.PI / 180);
          for (const side of [-1, 1]) {
            addBox("Cape gauge rail", mx + nx * side * 0.72, 0.24, mz + nz * side * 0.72, 0.16, 0.18, length + 1, railMaterial, yaw);
          }
        }
        for (const point of railSleepersByChunk.get(key) ?? []) {
          addBox("Rail sleeper", point.x, 0.14, point.z, 2.1, 0.16, 0.34, sleeperMaterial, point.yaw);
        }
        for (const node of stationsByChunk.get(key) ?? []) {
          addBox(node.name + " platform", node.position.x, 0.32, node.position.z, 85, 0.65, 12, railMaterial, 0);
          addBox(node.name + " canopy", node.position.x, 5.2, node.position.z, 48, 0.35, 8, median, 0);
        }

        // Coastline berm segments are owned by their midpoint to avoid duplicates.
        for (const { a, b } of coastSegmentsByChunk.get(key) ?? []) {
          const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
          if (length < 1) continue;
          const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
          addBox("Coastal sand berm", x, 0.08, z, 7, 0.16, length, sand, Math.atan2(dx, dz) * 180 / Math.PI);
        }


        // Neighbourhood streets, market connectors and residential access roads.
        const localSegments = localStreetSegmentsByChunk.get(key) ?? [];
        for (const street of localSegments) {
          const { a, b, name, width } = street;
          const dx = b.x - a.x, dz = b.z - a.z;
          const length = Math.hypot(dx, dz);
          if (length < 2) continue;
          const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
          const yaw = Math.atan2(dx, dz) * 180 / Math.PI;
          const markedCollector = /market|Oxford|commercial|beach|Airport City access loop/i.test(name) || width >= 8;
          addBox(name + " asphalt", x, 0.035, z, width, 0.14, length + 4, asphalt, yaw, false, false);
          // Residential width alone does not justify lane paint: only named
          // market and collector streets receive broken centre lines. Keep dash
          // phase continuous across streamed pieces.
          if (markedCollector) {
            const dashSpacing = markedCollector ? 24 : 28;
            const firstDash = Math.ceil((street.markingOffset + 5) / dashSpacing) * dashSpacing;
            for (let dash = firstDash; dash < street.markingOffset + length - 2; dash += dashSpacing) {
              const localDistance = dash - street.markingOffset;
              const t = localDistance / length;
              addBox(name + " broken yellow centre marking",
                a.x + dx * t, 0.125, a.z + dz * t, 0.16, 0.03, 7, yellow, yaw);
            }
          }
          if (markedCollector) {
            for (const side of [-1, 1]) {
              const offset = side * (width / 2 - 0.32);
              const nx = Math.cos(yaw * Math.PI / 180) * offset;
              const nz = -Math.sin(yaw * Math.PI / 180) * offset;
              addBox(name + " edge marking", x + nx, 0.12, z + nz, 0.12, 0.025, length * 0.92, white, yaw);
            }
          }
          if (/market|Oxford|beach/i.test(name)) {
            for (const side of [-1, 1]) {
              const offset = side * (width / 2 + 0.18);
              const nx = Math.cos(yaw * Math.PI / 180) * offset;
              const nz = -Math.sin(yaw * Math.PI / 180) * offset;
              addBox(name + " kerb", x + nx, 0.16, z + nz, 0.28, 0.24, length * 0.98, concrete, yaw);
            }
          }
        }

      } catch (error) {
        root.destroy();
        throw error;
      }

      return { dispose() { for (const lamp of streetlightEntities) { if (lamp.parent === root) streetlightEntities.delete(lamp); } root.destroy(); } };
    }
  });

  return {
    update(position) {
      if (!disposed) manager.update(position);
    },
    setRoadWetness(wetness) {
      if (!disposed) setRoadWetness(wetness);
    },
    setNightLevel(night) {
      if (disposed) return;
      nightLevel = Math.max(0, Math.min(1, Number.isFinite(night) ? night : 0));
      // Avoid touching every dynamic point light on every render frame.
      if (Math.abs(nightLevel - appliedNightLevel) < 0.025) return;
      appliedNightLevel = nightLevel;
      lampLensMaterial.emissive = new Color(0.04 + nightLevel * 0.96, 0.03 + nightLevel * 0.58, 0.015 + nightLevel * 0.24); lampLensMaterial.update();
      for (const lamp of streetlightEntities) {
        if (lamp.light) lamp.light.intensity = nightLevel * 9.5;
      }
    },
    getDebugState() {
      return {
        loadedChunks: manager.getLoadedChunkKeys().length,
        pendingChunks: manager.getPendingChunkKeys().length,
        loadedChunkKeys: manager.getLoadedChunkKeys(),
        streetLights: streetlightEntities.size, nightLevel, streetlightIntensity: nightLevel * 9.5
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      manager.dispose();
      streetlightEntities.clear();
      asphalt.destroy();
      asphaltDiffuseTexture.destroy();
      asphaltNormalTexture.destroy();
      yellow.destroy();
      white.destroy();
      concrete.destroy();
      median.destroy();
      sand.destroy(); lampHousingMaterial.destroy(); lampLensMaterial.destroy();
      sleeperMaterial.destroy();
      railMaterial.destroy();
    }
  };
}
