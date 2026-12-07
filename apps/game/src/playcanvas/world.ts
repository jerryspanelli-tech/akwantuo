import { AppBase, Color, Entity, StandardMaterial, Texture, PIXELFORMAT_RGBA8 } from "playcanvas";
import { GREATER_ACCRA_MAP_EXTENT, GREATER_ACCRA_REGION_ANCHORS, GREATER_ACCRA_ROAD_PATHS } from "../world/greaterAccraLayout";
import { GREATER_ACCRA_LANDMARK_FOOTPRINTS, isGreaterAccraLandmarkFootprintRegistryValid } from "../world/greaterAccraLandmarkData";
import { buildAccraCoastalShowcase } from "./coastalShowcase";
import { addGhanaLandmarkDetails } from "./landmarkDetails";

export type WorldBlocker = { x: number; z: number; hx: number; hz: number; yaw: number };
export type DistrictVisualDescriptor = {
  kind: "box" | "plane" | "cylinder";
  name: string; x: number; y: number; z: number;
  sx: number; sy: number; sz: number; material: StandardMaterial; yaw: number;
  castShadows: boolean;
};
type RoadPoint = Readonly<{ x: number; z: number }>;

/** Smooth authored road centrelines so junction approaches do not become
 * disconnected straight slabs. Sampling density scales with segment length. */
function smoothRoadCentreline(points: readonly RoadPoint[]): RoadPoint[] {
  if (points.length < 3) return [...points];
  const result: RoadPoint[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const span = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const steps = Math.max(4, Math.ceil(span / 240));
    for (let step = 1; step <= steps; step++) {
      const t = step / steps, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * (2*p1.x + (-p0.x+p2.x)*t + (2*p0.x-5*p1.x+4*p2.x-p3.x)*t2 + (-p0.x+3*p1.x-3*p2.x+p3.x)*t3);
      const z = 0.5 * (2*p1.z + (-p0.z+p2.z)*t + (2*p0.z-5*p1.z+4*p2.z-p3.z)*t2 + (-p0.z+3*p1.z-3*p2.z+p3.z)*t3);
      result.push({x,z});
    }
  }
  return result;
}
/** Spatial lookup for persistent collision footprints. This keeps collision
 * authoritative while visual district geometry is progressively streamed. */
export function createWorldBlockerIndex(blockers: readonly WorldBlocker[], cellSize = 300) {
  const cells = new Map<string, WorldBlocker[]>();
  const key = (x: number, z: number) => `${x}:${z}`;
  for (const blocker of blockers) {
    const extent = Math.hypot(blocker.hx, blocker.hz) + 1;
    const minX = Math.floor((blocker.x - extent) / cellSize);
    const maxX = Math.floor((blocker.x + extent) / cellSize);
    const minZ = Math.floor((blocker.z - extent) / cellSize);
    const maxZ = Math.floor((blocker.z + extent) / cellSize);
    for (let cx = minX; cx <= maxX; cx++) for (let cz = minZ; cz <= maxZ; cz++) {
      const id = key(cx, cz);
      const bucket = cells.get(id);
      if (bucket) bucket.push(blocker); else cells.set(id, [blocker]);
    }
  }
  return {
    query(x: number, z: number, radius = 0): WorldBlocker[] {
      const minX = Math.floor((x - radius) / cellSize);
      const maxX = Math.floor((x + radius) / cellSize);
      const minZ = Math.floor((z - radius) / cellSize);
      const maxZ = Math.floor((z + radius) / cellSize);
      const found = new Set<WorldBlocker>();
      for (let cx = minX; cx <= maxX; cx++) for (let cz = minZ; cz <= maxZ; cz++) {
        for (const blocker of cells.get(key(cx, cz)) ?? []) found.add(blocker);
      }
      return [...found];
    }
  };
}

export type HeroArchitectureAsset = {
  id: "airport-city-mixed-use" | "east-legon-villa";
  url: string;
  x: number;
  z: number;
  yaw: number;
  scale: number;
};
export type GreaterAccraWorld = {
  blockers: WorldBlocker[];
  spawn: { x: number; z: number };
  taxiSpawn: { x: number; z: number };
  interactables: Array<{ id: string; label: string; x: number; z: number; radius: number }>;
  districtVisuals: DistrictVisualDescriptor[];
  heroArchitecture: HeroArchitectureAsset[];
};

const material = (r: number, g: number, b: number): StandardMaterial => {
  const value = new StandardMaterial();
  value.diffuse = new Color(r, g, b);
  value.specular = new Color(0.035, 0.035, 0.035);
  value.gloss = 0.22;
  value.update();
  return value;
};

export function createGreaterAccraWorld(app: AppBase): GreaterAccraWorld {
  if (!isGreaterAccraLandmarkFootprintRegistryValid()) {
    throw new Error("Cannot build Greater Accra world with an invalid landmark footprint registry.");
  }
  const blockers: WorldBlocker[] = [];
  const districtVisuals: DistrictVisualDescriptor[] = [];
  const heroArchitecture: HeroArchitectureAsset[] = [];
  let captureDistrictVisuals = false;
  const mats = {
    earth: material(0.43, 0.37, 0.27), grass: material(0.19, 0.30, 0.19),
    // Linear diffuse values keep the asphalt visibly charcoal-grey instead of near-black on mobile WebGL.
    road: material(0.20, 0.21, 0.22), roadFuture: material(0.23, 0.24, 0.23),
    yellow: material(0.92, 0.70, 0.22), white: material(0.82, 0.82, 0.75),
    kerb: material(0.62, 0.60, 0.53), median: material(0.43, 0.44, 0.40),
    sand: material(0.76, 0.66, 0.48), sea: material(0.035, 0.20, 0.29),
    deepSea: material(0.018, 0.12, 0.21), green: material(0.07, 0.27, 0.18),
    gold: material(0.76, 0.52, 0.20), red: material(0.50, 0.14, 0.12),
    glass: material(0.12, 0.25, 0.28), concrete: material(0.54, 0.52, 0.46),
    lightConcrete: material(0.69, 0.66, 0.58), roof: material(0.29, 0.21, 0.16),
    market: material(0.63, 0.35, 0.19), industrial: material(0.38, 0.42, 0.39),
    modern: material(0.35, 0.43, 0.45), residential: material(0.68, 0.55, 0.39),
    palm: material(0.23, 0.31, 0.17)
  };

  // Deterministic, neutral-tinted grain adds surface detail without halving
  // the material's authored diffuse colour (the previous 128/255 texture did).
  const surfaceTexture = (name: string, base: [number, number, number], amplitude: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const pixels = context.createImageData(256, 256);
    let seed = name.split("").reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 2166136261);
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const tint = [(base[0] - base[2]) * 0.025, (base[1] - base[2]) * 0.025, 0];
    for (let i = 0; i < pixels.data.length; i += 4) {
      const grain = (random() - 0.5) * amplitude;
      pixels.data[i] = Math.max(0, Math.min(255, 228 + grain + tint[0]));
      pixels.data[i + 1] = Math.max(0, Math.min(255, 228 + grain + tint[1]));
      pixels.data[i + 2] = Math.max(0, Math.min(255, 228 + grain + tint[2]));
      pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    const texture = new Texture(app.graphicsDevice, { name, width: 256, height: 256, format: PIXELFORMAT_RGBA8, mipmaps: true });
    texture.setSource(canvas);
    return texture;
  };
  const roadGrain = surfaceTexture("Asphalt grain", [90, 94, 98], 20);
  const concreteGrain = surfaceTexture("Concrete grain", [135, 132, 124], 14);
  const earthGrain = surfaceTexture("Accra earth grain", [110, 94, 69], 22);
  const sandGrain = surfaceTexture("Coastal sand grain", [194, 168, 124], 18);
  for (const [surface, texture] of [[mats.road, roadGrain], [mats.roadFuture, roadGrain], [mats.concrete, concreteGrain], [mats.lightConcrete, concreteGrain], [mats.earth, earthGrain], [mats.sand, sandGrain]] as const) {
    if (texture) { surface.diffuseMap = texture; surface.gloss = 0.16; surface.update(); }
  }
  // Tile the terrain grain at a world scale that remains visible from the
  // third-person camera. A single untiled 256px texture stretched over the
  // whole Greater Accra landmass reads as a flat brown sheet on mobile.
  mats.earth.diffuseMapTiling.set(128, 128);
  mats.sand.diffuseMapTiling.set(56, 56);
  mats.earth.update();
  mats.sand.update();
  mats.glass.specular = new Color(0.28, 0.31, 0.33);
  mats.glass.gloss = 0.72;
  mats.glass.update();
  mats.modern.specular = new Color(0.16, 0.19, 0.2);
  mats.modern.gloss = 0.42;
  mats.modern.update();

  const box = (name: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: StandardMaterial, yaw = 0, solid = false) => {
    if (solid) blockers.push({ x, z, hx: sx * 0.52, hz: sz * 0.52, yaw });
    if (captureDistrictVisuals) {
      districtVisuals.push({ kind: "box", name, x, y, z, sx, sy, sz, material: mat, yaw, castShadows: solid });
      return null;
    }
    const entity = new Entity(name);
    entity.addComponent("render", { type: "box", material: mat, castShadows: solid, receiveShadows: true });
    entity.setPosition(x, y, z);
    entity.setLocalScale(sx, sy, sz);
    if (yaw) entity.setEulerAngles(0, yaw, 0);
    app.root.addChild(entity);
    return entity;
  };
  const plane = (name: string, x: number, y: number, z: number, width: number, depth: number, mat: StandardMaterial) => {
    if (captureDistrictVisuals) {
      districtVisuals.push({ kind: "plane", name, x, y, z, sx: width, sy: 1, sz: depth, material: mat, yaw: 0, castShadows: false });
      return new Entity(name);
    }
    const entity = new Entity(name);
    entity.addComponent("render", { type: "plane", material: mat, castShadows: false, receiveShadows: true });
    entity.setPosition(x, y, z);
    entity.setLocalScale(width, 1, depth);
    app.root.addChild(entity);
    return entity;
  };
  const cylinder = (name: string, x: number, y: number, z: number, radius: number, height: number, mat: StandardMaterial) => {
    if (captureDistrictVisuals) {
      districtVisuals.push({ kind: "cylinder", name, x, y, z, sx: radius * 2, sy: height, sz: radius * 2, material: mat, yaw: 0, castShadows: false });
      return new Entity(name);
    }
    const entity = new Entity(name);
    entity.addComponent("render", { type: "cylinder", material: mat, castShadows: false, receiveShadows: true });
    entity.setPosition(x, y, z);
    entity.setLocalScale(radius * 2, height, radius * 2);
    app.root.addChild(entity);
    return entity;
  };

  const makeSignMaterial = (label: string): StandardMaterial => {
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 512;
    signCanvas.height = 128;
    const context = signCanvas.getContext("2d");
    if (!context) return mats.green;
    context.fillStyle = "#123c2b";
    context.fillRect(0, 0, 512, 128);
    context.fillStyle = "#d9ad5d";
    context.fillRect(0, 0, 512, 9);
    context.fillRect(0, 119, 512, 9);
    context.strokeStyle = "#f0d79e";
    context.lineWidth = 3;
    context.strokeRect(9, 9, 494, 110);
    context.fillStyle = "#fff3d5";
    context.font = "bold 38px Arial, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    const words = label.split(" ");
    if (label.length > 18 && words.length > 1) {
      const midpoint = Math.ceil(words.length / 2);
      context.font = "bold 31px Arial, sans-serif";
      context.fillText(words.slice(0, midpoint).join(" "), 256, 49, 470);
      context.fillText(words.slice(midpoint).join(" "), 256, 84, 470);
    } else {
      context.fillText(label, 256, 65, 470);
    }
    const texture = new Texture(app.graphicsDevice, {
      name: "AKWANTUO sign " + label,
      width: 512,
      height: 128,
      format: PIXELFORMAT_RGBA8,
      mipmaps: false
    });
    texture.setSource(signCanvas);
    const sign = new StandardMaterial();
    sign.diffuseMap = texture;
    sign.update();
    return sign;
  };

  const centerX = (GREATER_ACCRA_MAP_EXTENT.minX + GREATER_ACCRA_MAP_EXTENT.maxX) / 2;
  const centerZ = (GREATER_ACCRA_MAP_EXTENT.minZ + GREATER_ACCRA_MAP_EXTENT.maxZ) / 2;
  plane("Greater Accra landmass", centerX, -0.22, centerZ, GREATER_ACCRA_MAP_EXTENT.widthM, GREATER_ACCRA_MAP_EXTENT.depthM, mats.earth);
  plane("Gulf of Guinea", centerX, -0.12, -7000, GREATER_ACCRA_MAP_EXTENT.widthM + 1200, 7200, mats.sea);
  plane("Open ocean horizon", centerX, -0.16, -12500, GREATER_ACCRA_MAP_EXTENT.widthM + 4000, 5200, mats.deepSea);
  plane("Greater Accra sandy coastline", centerX, -0.035, -3350, GREATER_ACCRA_MAP_EXTENT.widthM, 520, mats.sand);

  // Keep generated district buildings outside every drivable road corridor.
  // Use the full building footprint plus a sidewalk/clearance margin, not just
  // the building centre, so wide buildings cannot intrude into the carriageway.
  // Precompute the same smoothed road segments used by the renderer. This
  // keeps building clearance aligned with the visible carriageways and avoids
  // repeatedly resampling every road while searching for safe building sites.
  const roadCorridors = GREATER_ACCRA_ROAD_PATHS
    .filter((path) => path.playableInFirstRelease)
    .flatMap((path) => {
      const isMotorway = /^(n1|n4|n6)-/.test(path.roadSegmentId);
      const width = path.roadSegmentId.startsWith("n1-tema") ? 23 :
        path.roadSegmentId.startsWith("n1") ? 19 :
        path.roadSegmentId.startsWith("n6") ? 19 :
        path.roadSegmentId.startsWith("n4") ? 17 :
        path.roadSegmentId.includes("spintex") ? 14 :
        path.roadSegmentId.includes("ring-road") ? 13 :
        path.roadSegmentId === "la-beach-road" ? 10 : 12;
      const points = smoothRoadCentreline(path.points);
      return points.slice(0, -1).map((a, index) => ({
        a, b: points[index + 1], halfRoad: width / 2 + (isMotorway ? 2 : 0)
      }));
    });
  // Road-clearance queries run repeatedly while placing procedural district
  // buildings. Index the corridor segments spatially so each candidate only
  // tests nearby roads instead of rescanning the complete Greater Accra network.
  // The padding covers the largest generated building radius, the widest road
  // half-width and the existing nine-metre frontage margin.
  const roadCellSize = 300;
  const largestDistrictBuildingRadius = Math.hypot(44 / 2, 32 / 2);
  const widestRoadHalfWidth = Math.max(0, ...roadCorridors.map((segment) => segment.halfRoad));
  const roadIndexPadding = largestDistrictBuildingRadius + widestRoadHalfWidth + 9;
  const roadCells = new Map<string, typeof roadCorridors>();
  const roadCellKey = (x: number, z: number) => `${x}:${z}`;
  for (const segment of roadCorridors) {
    const minX = Math.floor((Math.min(segment.a.x, segment.b.x) - roadIndexPadding) / roadCellSize);
    const maxX = Math.floor((Math.max(segment.a.x, segment.b.x) + roadIndexPadding) / roadCellSize);
    const minZ = Math.floor((Math.min(segment.a.z, segment.b.z) - roadIndexPadding) / roadCellSize);
    const maxZ = Math.floor((Math.max(segment.a.z, segment.b.z) + roadIndexPadding) / roadCellSize);
    for (let cx = minX; cx <= maxX; cx++) for (let cz = minZ; cz <= maxZ; cz++) {
      const key = roadCellKey(cx, cz);
      const bucket = roadCells.get(key);
      if (bucket) bucket.push(segment); else roadCells.set(key, [segment]);
    }
  }
  const roadClearance = (x: number, z: number, radius: number): number => {
    let clearance = Number.POSITIVE_INFINITY;
    const candidates = roadCells.get(roadCellKey(
      Math.floor(x / roadCellSize), Math.floor(z / roadCellSize)
    )) ?? [];
    for (const segment of candidates) {
      const dx = segment.b.x - segment.a.x, dz = segment.b.z - segment.a.z;
      const lengthSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - segment.a.x) * dx + (z - segment.a.z) * dz) / lengthSq));
      const distance = Math.hypot(x - (segment.a.x + t * dx), z - (segment.a.z + t * dz));
      clearance = Math.min(clearance, distance - segment.halfRoad - radius - 9);
    }
    return clearance;
  };
  const placeDistrictBuilding = (x: number, z: number, width: number, depth: number): { x: number; z: number } | null => {
    const radius = Math.hypot(width / 2, depth / 2);
    if (roadClearance(x, z, radius) >= 0) return { x, z };
    // Search outward in small rings. Pick the nearest safe position so district
    // clusters retain their shape without placing a building over a road.
    for (let ring = 1; ring <= 18; ring++) {
      const distance = ring * 18;
      for (let step = 0; step < 32; step++) {
        const angle = step * Math.PI * 2 / 32;
        const candidate = { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
        if (roadClearance(candidate.x, candidate.z, radius) >= 0) return candidate;
      }
    }
    // Prefer omitting an unsafe generated building over silently blocking a road.
    return null;
  };

  // District identity: sign structures and distinctive building clusters around real place anchors.
  const districtNames: Record<string, string> = {
    "accra-central-makola": "ACCRA CENTRAL · MAKOLA", "airport-city": "AIRPORT CITY",
    "east-legon": "EAST LEGON", "legon": "LEGON", "madina-adenta": "MADINA · ADENTA",
    "achimota": "ACHIMOTA", "osu": "OSU", "labadi": "LABADI",
    "dansoman": "DANSOMAN", "kaneshie": "KANESHIE", "spintex": "SPINTEX", "tema": "TEMA"
  };
  captureDistrictVisuals = true;
  for (const anchor of GREATER_ACCRA_REGION_ANCHORS) {
    if (anchor.regionId === "greater-accra") continue;
    const isMarket = anchor.regionId === "accra-central-makola" || anchor.regionId === "kaneshie";
    const isAirport = anchor.regionId === "airport-city";
    const isEastLegon = anchor.regionId === "east-legon";
    const isTema = anchor.regionId === "tema" || anchor.regionId === "spintex";
    const isCoastal = anchor.regionId === "labadi";
    const isDenseResidential = anchor.regionId === "madina-adenta" || anchor.regionId === "dansoman" || anchor.regionId === "achimota" || anchor.regionId === "legon";
    const isModern = isAirport || isEastLegon || isTema;
    const facade = isMarket ? mats.market : isAirport ? mats.modern : isTema ? mats.industrial : isEastLegon ? mats.lightConcrete : isCoastal ? mats.sand : mats.residential;
    const name = districtNames[anchor.regionId] ?? anchor.regionId.toUpperCase();
    box(name + " sign post", anchor.x - 35, 3.1, anchor.z + 65, 0.55, 6.2, 0.55, mats.roof);
    box(name + " green sign", anchor.x - 35, 5.4, anchor.z + 65, 13, 2.1, 0.42, makeSignMaterial(name));
    box(name + " gold sign band", anchor.x - 35, 4.45, anchor.z + 65, 12.6, 0.12, 0.48, mats.gold);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const radius = 115 + (i % 3) * 28;
      const rawX = anchor.x + Math.cos(angle) * radius;
      const rawZ = anchor.z + Math.sin(angle) * radius;
      const width = isMarket ? 22 + (i % 3) * 5 : isModern ? 30 + (i % 3) * 7 : 18 + (i % 4) * 6;
      const depth = isMarket ? 18 + (i % 2) * 5 : 20 + (i % 3) * 6;
      const placement = placeDistrictBuilding(rawX, rawZ, width, depth);
      if (!placement) continue;
      const { x, z } = placement;
      const floors = isModern ? 5 + (i % 4) : isMarket ? 1 + (i % 2) : 2 + (i % 3);
      const height = floors * 3.2;
      const yaw = (i * 23) % 360;
      // Replace one generic procedural block in each showcase district with
      // the authored, mobile-optimised GLB. Keep the exact same safe plot
      // placement and register its real footprint for player/traffic clearance.
      if (isAirport && i === 0) {
        const modelYaw = 90;
        const modelScale = 1.45;
        heroArchitecture.push({
          id: "airport-city-mixed-use",
          url: "https://d2ol7oe51mr4n9.cloudfront.net/user_3N7f1eVvg4kZjzg1caFz3EyXTz7/6a980b6e-178a-435b-9439-8d9b31800a0a.glb",
          x, z, yaw: modelYaw, scale: modelScale
        });
        blockers.push({ x, z, hx: 9.544984102249146 * modelScale / 2, hz: 20 * modelScale / 2, yaw: modelYaw });
        continue;
      }
      if (isEastLegon && i === 0) {
        const modelScale = 1.15;
        heroArchitecture.push({
          id: "east-legon-villa",
          url: "https://d2ol7oe51mr4n9.cloudfront.net/user_3N7f1eVvg4kZjzg1caFz3EyXTz7/9099f3e9-b329-46b0-a193-407497b8ba27.glb",
          x, z, yaw, scale: modelScale
        });
        blockers.push({ x, z, hx: 20 * modelScale / 2, hz: 18.72429847717285 * modelScale / 2, yaw });
        continue;
      }
      box(name + " district building", x, height / 2, z, width, height, depth, facade, yaw, true);
      box(name + " roof parapet", x, height + 0.18, z, width + 0.6, 0.36, depth + 0.6, mats.roof, yaw);
      // Layered facade detailing: recessed glazing, pale frames, balcony ledges,
      // vertical pilasters and rooftop service structures.
      const radians = yaw * Math.PI / 180;
      const local = (lx: number, lz: number) => ({ x: x + lx * Math.cos(radians) + lz * Math.sin(radians), z: z - lx * Math.sin(radians) + lz * Math.cos(radians) });
      const windowRows = Math.max(1, floors - 1);
      for (let row = 0; row < windowRows; row++) {
        const wy = 2.1 + row * 3.2;
        for (let col = 0; col < 3; col++) {
          const wx = (col - 1) * width * 0.27;
          const p = local(wx, depth / 2 + 0.07);
          box(name + " framed window", p.x, wy, p.z, width * 0.19, 1.45, 0.16, mats.glass, yaw);
          box(name + " window sill", p.x, wy - 0.78, p.z + 0.08, width * 0.22, 0.16, 0.3, mats.lightConcrete, yaw);
          if (col !== 1) {
            box(name + " exterior air conditioner", p.x, wy - 1.02, p.z + 0.3, width * 0.12, 0.3, 0.34, mats.industrial, yaw);
            box(name + " air conditioner vent", p.x, wy - 1.02, p.z + 0.48, width * 0.075, 0.16, 0.04, mats.roof, yaw);
          }
        }
        if (isModern) {
          const p = local(0, depth / 2 + 0.6);
          box(name + " balcony slab", p.x, wy - 0.85, p.z, width * 0.92, 0.18, 1.1, mats.lightConcrete, yaw);
          box(name + " balcony rail", p.x, wy - 0.22, p.z + 0.48, width * 0.9, 0.08, 0.08, mats.white, yaw);
        }
      }
      for (const side of [-1, 1]) {
        const p = local(side * width * 0.48, 0);
        box(name + " facade pilaster", p.x, height / 2, p.z, 0.45, height, depth + 0.15, mats.lightConcrete, yaw);
      }
      box(name + " rooftop utility", x + width * 0.18, height + 0.85, z - depth * 0.12, width * 0.24, 1.4, depth * 0.22, mats.concrete, yaw);

      // District-specific silhouettes: keep the shared footprint system, but avoid
      // giving every part of Accra the same generic mid-rise facade.
      if (isAirport) {
        // Office podium, vertical bronze fins and a restrained glazed crown.
        box(name + " office podium", x, 1.05, z, width + 2.4, 2.1, depth + 2.4, mats.concrete, yaw);
        for (let fin = -1; fin <= 1; fin++) {
          const p = local(fin * width * 0.31, depth / 2 + 0.18);
          box(name + " bronze solar fin", p.x, height * 0.52, p.z, 0.22, height * 0.82, 0.34, mats.gold, yaw);
        }
        box(name + " rooftop plant screen", x, height + 1.05, z - depth * 0.3, width * 0.58, 1.8, 0.35, mats.roof, yaw);
      } else if (isEastLegon) {
        // Residential blocks read as apartment villas, with shaded terraces.
        const p = local(0, depth / 2 + 0.8);
        box(name + " deep terrace canopy", p.x, Math.min(height - 0.5, 4.2), p.z, width * 0.88, 0.24, 1.8, mats.roof, yaw);
        box(name + " entry portal", p.x, 1.7, p.z + 0.22, width * 0.2, 3.4, 0.28, mats.gold, yaw);
        box(name + " rooftop pergola beam", x, height + 1.0, z, width * 0.62, 0.18, depth * 0.42, mats.roof, yaw);
      } else if (isMarket) {
        const p = local(0, depth / 2 + 0.5);
        box(name + " market awning", p.x, 2.4, p.z, width * 0.82, 0.28, 2.4, i % 2 ? mats.red : mats.gold, yaw);
        box(name + " shopfront arcade", p.x, 1.55, p.z - 0.18, width * 0.72, 2.8, 0.18, mats.glass, yaw);
        if (i % 2 === 0) box(name + " loading shutter", p.x, 1.25, p.z + 0.28, width * 0.34, 2.2, 0.12, mats.roof, yaw);
      } else if (isTema) {
        // Tema / Spintex workshops and logistics buildings have long industrial bays.
        const p = local(0, depth / 2 + 0.16);
        box(name + " industrial loading bay", p.x, 2.0, p.z, width * 0.58, 3.8, 0.24, mats.roof, yaw);
        box(name + " loading dock", p.x, 0.48, p.z + 0.8, width * 0.72, 0.72, 1.4, mats.lightConcrete, yaw);
        box(name + " ribbed roof strip", x, height + 0.38, z, width * 0.92, 0.16, depth * 0.72, mats.roof, yaw);
      } else if (isCoastal) {
        const p = local(0, depth / 2 + 0.75);
        box(name + " coastal veranda canopy", p.x, 3.0, p.z, width * 0.92, 0.22, 2.1, mats.lightConcrete, yaw);
        for (const side of [-1, 1]) {
          const q = local(side * width * 0.38, depth / 2 + 1.5);
          box(name + " veranda column", q.x, 1.55, q.z, 0.22, 3.1, 0.22, mats.roof, yaw);
        }
      } else if (isDenseResidential && i % 2 === 0) {
        // Incremental upper-floor additions and rooftop water storage.
        box(name + " incremental upper room", x + width * 0.12, height + 0.85, z, width * 0.42, 1.7, depth * 0.46, mats.concrete, yaw);
        box(name + " rooftop water tank", x - width * 0.22, height + 1.15, z - depth * 0.2, 1.2, 1.7, 1.2, mats.industrial, yaw);
      }
    }
  }

  captureDistrictVisuals = false;

  // Ghana-style route-number and destination signs.
  const routeSigns = [
    { label: "N1 - TEMA", x: 3650, z: 80 },
    { label: "N4 - MADINA", x: 4900, z: 1880 },
    { label: "N6 - ACHIMOTA", x: -1780, z: 2300 },
    { label: "RING ROAD", x: 750, z: -80 },
    { label: "LABADI BEACH", x: 2300, z: -2220 }
  ];
  for (const sign of routeSigns) {
    box(sign.label + " sign post", sign.x, 3.1, sign.z + 24, 0.45, 6.2, 0.45, mats.roof);
    box(sign.label + " directional board", sign.x, 5.4, sign.z + 24, 11, 2.1, 0.4, makeSignMaterial(sign.label));
  }

  // Zebra crossings add visible pedestrian priority at major urban junctions.
  const addCrosswalk = (name: string, x: number, z: number, roadYaw: number) => {
    const radians = roadYaw * Math.PI / 180;
    for (let stripe = -3; stripe <= 3; stripe++) {
      const offset = stripe * 1.25;
      box(name + " zebra crossing stripe", x + Math.sin(radians) * offset, 0.17,
        z + Math.cos(radians) * offset, 12, 0.035, 0.62, mats.white, roadYaw);
    }
  };
  addCrosswalk("Circle west approach", -520, 430, 74);
  addCrosswalk("37 Ridge junction", 1215, -335, 115);
  addCrosswalk("Tetteh Quarshie junction", 3665, 1750, 84);
  addCrosswalk("Madina junction", 4975, 1750, 70);
  addCrosswalk("Spintex junction", 5560, -1085, 34);
  addCrosswalk("Ofankor junction", -2135, 3900, 8);
  addCrosswalk("Osu junction", 1450, -1320, 0);

  // Keep one authoritative spatial footprint per named landmark. The detailed
  // landmark builder below supplies the visible architecture; these blockers
  // prevent the player and vehicles passing through the site compounds.
  for (const landmark of GREATER_ACCRA_LANDMARK_FOOTPRINTS) {
    const width = landmark.maxX - landmark.minX;
    const depth = landmark.maxZ - landmark.minZ;
    blockers.push({
      x: landmark.x,
      z: landmark.z,
      hx: width * 0.5,
      hz: depth * 0.5,
      yaw: 0
    });
  }

  // Functional signal heads are managed separately from static landmark props.
  for (const stop of [{ name: "Osu trotro stop", x: 1110, z: -1330 }, { name: "Circle bus stop", x: -520, z: 520 }, { name: "Labadi beach stop", x: 2260, z: -2380 }]) {
    box(stop.name + " shelter", stop.x, 2.2, stop.z, 7.5, 4.4, 3.2, mats.green);
    box(stop.name + " shelter roof", stop.x, 4.55, stop.z, 8.2, 0.28, 3.8, mats.gold);
    box(stop.name + " bench", stop.x, 0.75, stop.z + 1.2, 4.2, 0.35, 0.75, mats.roof);
    box(stop.name + " route board", stop.x, 2.8, stop.z - 1.7, 3.6, 1.4, 0.16, makeSignMaterial("TROTRO STOP"));
  }

  // Parked Ghanaian trotro minibus prop near the Osu district.
  box("Accra trotro minibus body", 1460, 1.35, -1560, 2.35, 2.7, 5.4, mats.green, 0, true);
  box("Accra trotro windscreen", 1460, 2.35, -1557.2, 1.95, 0.9, 0.12, mats.glass);
  box("Accra trotro side windows", 1460, 2.15, -1560, 2.4, 0.78, 4.0, mats.glass);
  box("Accra trotro roof rack", 1460, 2.85, -1560, 1.8, 0.16, 4.0, mats.roof);
  for (const x of [1458.85, 1462.15]) for (const z of [-1561.8, -1558.2]) {
    const wheel = cylinder("Accra trotro rubber wheel", x, 0.55, z, 0.42, 0.24, mats.roof);
    wheel.setEulerAngles(0, 0, 90);
    const hub = cylinder("Accra trotro metal wheel hub", x + (x < 1460 ? -0.14 : 0.14), 0.55, z, 0.21, 0.04, mats.lightConcrete);
    hub.setEulerAngles(0, 0, 90);
  }
  box("Accra trotro front bumper", 1460, 0.72, -1557.0, 2.3, 0.22, 0.18, mats.roof);
  box("Accra trotro front grille", 1460, 1.28, -1557.0, 0.82, 0.42, 0.08, mats.roof);
  for (const side of [-1, 1]) {
    box("Accra trotro headlamp", 1460 + side * 0.86, 1.42, -1557.0, 0.38, 0.3, 0.08, mats.white);
    box("Accra trotro rear lamp", 1460 + side * 0.9, 1.42, -1562.72, 0.24, 0.42, 0.08, mats.red);
    box("Accra trotro side door seam", 1460 + side * 1.19, 1.4, -1560.1, 0.035, 1.9, 1.25, mats.roof);
    box("Accra trotro side mirror", 1460 + side * 1.34, 2.2, -1557.2, 0.16, 0.22, 0.24, mats.glass);
  }
  box("Accra trotro rear bumper", 1460, 0.72, -1563.0, 2.3, 0.22, 0.18, mats.roof);
  box("Accra trotro destination board", 1460, 2.78, -1557.0, 1.5, 0.28, 0.12, makeSignMaterial("ACCRA · OSU"));

  // Ghanaian roadside service station and street lighting.
  box("Spintex fuel station forecourt", 5650, 0.03, -1040, 52, 0.12, 38, mats.lightConcrete);
  box("Spintex fuel station canopy", 5650, 5.2, -1040, 42, 0.55, 24, mats.red);
  box("Spintex fuel station fascia", 5650, 5.65, -1040, 42, 0.45, 1.2, makeSignMaterial("FUEL STATION"));
  for (const x of [5635, 5650, 5665]) {
    box("Fuel dispenser", x, 1.25, -1040, 1.25, 2.5, 1.2, mats.white, 0, true);
    box("Fuel dispenser display", x, 1.7, -1039.35, 0.7, 0.48, 0.08, mats.glass);
  }
  // Roadside lighting is streamed with road chunks and follows the day/night cycle.


  // Labadi marina watercraft props: a speedboat and a personal watercraft.
  box("Labadi speedboat hull", 2820, 0.65, -3960, 3.2, 0.85, 9.5, mats.white);
  box("Labadi speedboat deck", 2820, 1.15, -3960, 2.7, 0.22, 7.2, mats.red);
  box("Labadi speedboat windscreen", 2820, 1.75, -3958.5, 1.9, 0.85, 0.18, mats.glass);
  box("Labadi speedboat outboard motor", 2820, 0.95, -3965, 0.8, 1.2, 0.8, mats.roof);
  box("Labadi jet ski hull", 2840, 0.48, -3925, 1.1, 0.75, 2.8, mats.gold);
  box("Labadi jet ski seat", 2840, 0.95, -3924.8, 0.55, 0.55, 1.35, mats.roof);

  // Coastal vegetation and a playable Labadi beach / marina approach.
  for (let i = 0; i < 26; i++) {
    const x = 1450 + i * 48;
    const z = -3030 + Math.sin(i * 0.7) * 65;
    cylinder("Labadi palm trunk", x, 4.2, z, 0.34, 8.4, mats.roof);
    cylinder("Labadi palm crown", x, 8.9, z, 2.2, 1.4, mats.palm);
  }
  box("Labadi beach kiosk", 2150, 1.5, -3180, 9, 3, 7, mats.red, 0, true);
  box("Labadi lifeguard hut", 2350, 2, -3210, 6, 4, 6, mats.lightConcrete, 0, true);
  box("Labadi marina jetty", 2800, 0.22, -3900, 7, 0.44, 150, mats.roof);
  box("Marina service building", 2800, 5, -3800, 35, 10, 28, mats.concrete, 0, true);

  captureDistrictVisuals = true;

  // Expanded Ghana-inspired street frontage and residential blocks.
  const storefront = (label: string, x: number, z: number, w: number, d: number, h: number, facade: StandardMaterial) => {
    box(label + " shop structure", x, h/2, z, w, h, d, facade, 0, true);
    box(label + " parapet", x, h + 0.2, z, w + 0.4, 0.4, d + 0.4, mats.roof);
    box(label + " recessed shopfront", x, h*0.4, z+d/2+0.035, w*0.72, h*0.52, 0.18, mats.concrete);
    box(label + " glass frontage", x, h*0.4, z+d/2+0.14, w*0.62, h*0.46, 0.12, mats.glass);
    box(label + " entrance", x-w*0.32, h*0.35, z+d/2+0.17, w*0.18, h*0.65, 0.15, mats.roof);
    box(label + " roller shutter header", x+w*0.19, h*0.69, z+d/2+0.22, w*0.38, 0.16, 0.2, mats.lightConcrete);
    box(label + " shop threshold", x, 0.12, z+d/2+0.72, w*0.82, 0.18, 1.15, mats.lightConcrete);
    box(label + " signboard", x, h*0.85, z+d/2+0.26, w*0.9, 0.65, 0.18, makeSignMaterial(label));
    box(label + " sign trim", x, h*0.85+0.38, z+d/2+0.28, w*0.94, 0.08, 0.24, mats.gold);
    box(label + " awning", x, h*0.65, z+d/2+0.62, w*0.95, 0.22, 1.1, mats.gold);
  };
  const marketStalls = (label: string, x: number, z: number) => {
    for (let i=0;i<4;i++) {
      const sx=x+(i-1.5)*8;
      box(label+" stall",sx,0.8,z,5.8,1.6,4.2,i%2?mats.market:mats.red,0,true);
      box(label+" canopy",sx,3.1,z,6.2,0.28,4.6,i%2?mats.gold:mats.green);
      for (const side of [-1,1]) {
        box(label+" canopy support",sx+side*2.75,1.95,z+1.85,0.12,2.3,0.12,mats.roof);
      }
      box(label+" vendor counter",sx,1.72,z+2.15,5.6,0.22,0.72,mats.lightConcrete);
      box(label+" produce display left",sx-1.55,1.98,z+2.05,1.25,0.48,0.62,i%2?mats.red:mats.gold);
      box(label+" produce display right",sx+1.55,1.98,z+2.05,1.25,0.48,0.62,i%2?mats.green:mats.market);
      box(label+" stall sign",sx,2.45,z+2.55,5.5,0.55,0.18,makeSignMaterial(["PROVISIONS","FRUITS","FABRICS","FOOD"][i]));
    }
  };
  const house = (label: string,x:number,z:number,w:number,d:number,floors:number,facade:StandardMaterial) => {
    const h=floors*3.1;
    const front=z+d/2;
    // Ghanaian urban compound-house language: deep roof edge, shaded veranda,
    // framed windows, security grilles, ventilated gable and a gated courtyard.
    box(label+" house",x,h/2,z,w,h,d,facade,0,true);
    box(label+" roof slab",x,h+0.22,z,w+1.1,0.44,d+1.1,mats.roof);
    box(label+" roof fascia",x,h+0.48,z+d*0.12,w+1.35,0.16,d*0.72,mats.lightConcrete);
    for(let floor=0;floor<floors;floor++) {
      for(const side of [-1,1]) {
        const wx=x+side*w*0.28, wy=1.55+floor*3.1;
        box(label+" window recess",wx,wy,front+0.07,w*0.27,1.34,0.12,mats.concrete);
        box(label+" dark window",wx,wy,front+0.15,w*0.21,1.05,0.12,mats.glass);
        box(label+" security grille",wx,wy,front+0.23,w*0.19,0.92,0.06,mats.roof);
        box(label+" window lintel",wx,wy+0.72,front+0.2,w*0.3,0.12,0.2,mats.lightConcrete);
      }
    }
    box(label+" entrance",x,1.15,front+0.1,w*0.22,2.3,0.18,mats.roof);
    box(label+" veranda canopy",x,2.65,front+1.25,w*0.72,0.24,2.7,mats.lightConcrete);
    for(const side of [-1,1]) box(label+" veranda column",x+side*w*0.32,1.35,front+2.35,0.22,2.7,0.22,mats.concrete);
    // A real opening is left in the front compound wall for the vehicle/person gate.
    const wallZ=front+6.2, wallWidth=(w+9)*0.36;
    box(label+" left compound wall",x-(w+9)*0.32,1.05,wallZ,wallWidth,2.1,0.55,mats.concrete);
    box(label+" right compound wall",x+(w+9)*0.32,1.05,wallZ,wallWidth,2.1,0.55,mats.concrete);
    box(label+" gate pier left",x-(w+9)*0.14,1.35,wallZ,0.55,2.7,0.75,mats.lightConcrete);
    box(label+" gate pier right",x+(w+9)*0.14,1.35,wallZ,0.55,2.7,0.75,mats.lightConcrete);
    box(label+" metal security gate",x,1.05,wallZ,w*0.25,1.9,0.16,mats.roof);
    box(label+" courtyard paving",x,0.025,front+3.8,w+7,0.08,5.8,mats.lightConcrete);
    if(floors>1) {
      box(label+" upper balcony slab",x,3.35,front+0.9,w*0.62,0.18,1.8,mats.concrete);
      box(label+" upper balcony rail",x,3.95,front+1.75,w*0.58,0.12,0.12,mats.roof);
    }
    // Roof-top water storage is common on Accra homes; keep the silhouette low.
    box(label+" rooftop water tank",x+w*0.28,h+1.05,z-d*0.2,1.45,1.5,1.45,mats.industrial);
  };
  const strips=[
    // Keep the commercial frontage beside, not on top of, the Ring Road / Osu connector.
    {name:"Osu Oxford Street",x:1580,z:-1180,shops:["MOBILE MONEY","PHARMACY","GROCERY","CHOP BAR","SALON"]},
    // Place the Osu shop row beside the La Beach Road approach, with its frontage
    // facing the roadside spawn. Keep the row west of the diagonal road centreline.
    {name:"Osu neighbourhood frontage",x:1585,z:-1490,shops:["PROVISIONS","PHONE SHOP","FOOD","PHARMACY","TAILOR"]},
    // Makola's shop row sits north of the Circle approach, leaving the junction open.
    {name:"Makola Market",x:-400,z:610,shops:["FABRICS","PROVISIONS","FRUITS","FOOD","HARDWARE"]},
    {name:"East Legon Shops",x:4300,z:1100,shops:["CAFE","SUPERMARKET","PHARMACY","FASHION","RESTAURANT"]},
    {name:"Madina Market",x:4900,z:2150,shops:["PROVISIONS","FOOD","FABRICS","PHONE SHOP","BARBER"]},
    {name:"Spintex Shops",x:5600,z:-1450,shops:["AUTO PARTS","FUEL","WAREHOUSE","SUPERMARKET","ELECTRICAL"]},
    {name:"Tema Community",x:7900,z:300,shops:["SHOP","PHARMACY","FOOD","MOBILE MONEY","BAKERY"]}
  ];
  for(const strip of strips){
    strip.shops.forEach((label,i)=>storefront(strip.name+" "+label,strip.x+(i-2)*15,strip.z,12.5,10,4.2+(i%2)*0.6,i%3===0?mats.market:mats.residential));
    box(strip.name+" paved frontage",strip.x,0.02,strip.z+13,90,0.1,8,mats.lightConcrete);
    for(let i=0;i<3;i++)box(strip.name+" planter",strip.x+(i-1)*28,0.28,strip.z+20,3.4,0.56,3.4,mats.green);
  }
  marketStalls("Makola covered market", -620, 650);
  marketStalls("Madina market extension", 5140, 2350);
  const housing=[
    {name:"Nima compounds",x:-950,z:1100},{name:"Dansoman homes",x:-2800,z:-500},
    {name:"East Legon residences",x:4450,z:1500},{name:"Adenta homes",x:6100,z:2500},
    {name:"Tema community homes",x:8050,z:600}
  ];
  for(const c of housing)for(let i=0;i<5;i++)house(c.name,c.x+(i-2)*38,c.z+(i%2)*26,18+(i%3)*4,16,1+i%2,i%2?mats.residential:mats.lightConcrete);
  for(const p of [{name:"Circle",x:-450,z:450},{name:"Kaneshie",x:-1800,z:300},{name:"Adenta",x:6000,z:2300},{name:"Tema",x:8000,z:0}])for(let i=0;i<3;i++){
    const x=p.x+(i-1)*12;
    box(p.name+" roadside kiosk",x,1.5,p.z+42,7.2,3,6.2,mats.market,0,true);
    box(p.name+" kiosk awning",x,3.25,p.z+42,8,0.3,7,i%2?mats.green:mats.gold);
    box(p.name+" kiosk counter",x,1,p.z+45.3,6.8,1.1,0.2,mats.roof);
  }
  for(const lot of [{name:"Osu parking",x:1540,z:-1220},{name:"Makola loading yard",x:-730,z:580},{name:"East Legon parking",x:4480,z:1080},{name:"Tema parking",x:8140,z:250}]){
    plane(lot.name+" paved lot",lot.x,0.025,lot.z,46,32,mats.lightConcrete);
    for(let i=0;i<6;i++)box(lot.name+" bay line",lot.x-20+i*8,0.09,lot.z,0.14,0.03,12,mats.white);
    box(lot.name+" loading curb",lot.x,0.16,lot.z+16,44,0.32,1.2,mats.kerb);
  }

  // Street-level pedestrian infrastructure: raised walks, open concrete drains,
  // short removable-looking grate covers, bollards and zebra crossings.
  // Keep these concentrated around showcase commercial streets to control draw calls.
  for (const strip of strips) {
    const half = 42;
    for (const side of [-1, 1]) {
      const walkZ = strip.z + side * 18;
      box(strip.name + " pedestrian sidewalk", strip.x, 0.16, walkZ, 88, 0.28, 3.2, mats.lightConcrete);
      box(strip.name + " roadside gutter", strip.x, 0.09, strip.z + side * 21, 88, 0.18, 0.72, mats.concrete);
      for (let segment = 0; segment < 8; segment++) {
        const gx = strip.x - half + segment * 12;
        box(strip.name + " drain grate", gx, 0.205, strip.z + side * 21, 2.6, 0.055, 0.62, mats.roof);
      }
      for (let post = 0; post < 5; post++) {
        cylinder(strip.name + " pedestrian bollard", strip.x - 34 + post * 17, 0.52, walkZ + side * 1.9, 0.14, 1.04, mats.gold);
      }
    }
    // Litter bins and utility cabinets are placed at the ends, not repeated per shop.
    box(strip.name + " public litter bin", strip.x - 45, 0.62, strip.z + 15, 0.82, 1.24, 0.82, mats.green);
    box(strip.name + " electrical cabinet", strip.x + 45, 0.72, strip.z - 17, 1.1, 1.44, 0.8, mats.industrial);
  }

  // Marked pedestrian crossings at the principal urban junction approaches.
  for (const crossing of [
    { name: "Osu Oxford Street", x: 1450, z: -1350 },
    { name: "Circle", x: -450, z: 450 },
    { name: "Tetteh Quarshie", x: 3650, z: 1750 },
    { name: "Spintex", x: 5600, z: -1150 }
  ]) {
    for (let stripe = 0; stripe < 7; stripe++) {
      box(crossing.name + " zebra crossing stripe", crossing.x - 6 + stripe * 2, 0.155, crossing.z - 18, 1.05, 0.035, 6.5, mats.white);
    }
    box(crossing.name + " crossing approach kerb", crossing.x, 0.18, crossing.z - 23, 18, 0.32, 0.8, mats.kerb);
  }

  // Cedar Crest Estates: a separate premium residential enclave in the north-east
  // of the playable map. It is intentionally static: no residents, NPCs or cars.
  const cedarWall = material(0.88, 0.87, 0.82);
  const cedarGlass = material(0.12, 0.31, 0.37);
  const cedarTrim = material(0.19, 0.24, 0.25);
  const cedarGold = material(0.72, 0.55, 0.28);
  const cedarWater = material(0.025, 0.42, 0.56);
  const cedarLawn = material(0.19, 0.36, 0.20);
  const cedarFlowers = [material(0.82,0.35,0.48), material(0.92,0.73,0.25), material(0.52,0.42,0.76), material(0.9,0.88,0.78)];
  const cedarHomes = [
    {id:"01",name:"The Azure Residence",x:8000,z:3650,floors:2,wall:material(0.88,0.9,0.89),trim:material(0.15,0.24,0.29),price:7800000,pool:true},
    {id:"02",name:"Palmstone House",x:8500,z:3650,floors:2,wall:material(0.78,0.68,0.54),trim:material(0.34,0.25,0.17),price:6400000,pool:true},
    {id:"03",name:"The Ivory Court",x:9000,z:3650,floors:3,wall:material(0.94,0.92,0.86),trim:cedarGold,price:13500000,pool:true},
    {id:"04",name:"Sapphire Gardens",x:8000,z:4250,floors:2,wall:material(0.76,0.84,0.87),trim:material(0.19,0.34,0.43),price:9200000,pool:true},
    {id:"05",name:"Cocoa Grove Villa",x:8500,z:4250,floors:2,wall:material(0.72,0.63,0.51),trim:material(0.29,0.22,0.16),price:5800000,pool:true},
    {id:"06",name:"The Grand Cedar",x:9000,z:4250,floors:3,wall:material(0.91,0.88,0.81),trim:material(0.55,0.4,0.2),price:11800000,pool:true},
    {id:"07",name:"Marble Bay House",x:8000,z:4850,floors:1,wall:material(0.88,0.9,0.9),trim:material(0.28,0.33,0.35),price:4900000,pool:true},
    {id:"08",name:"Emerald Canopy Villa",x:8500,z:4850,floors:2,wall:material(0.78,0.84,0.76),trim:material(0.2,0.34,0.23),price:7200000,pool:true},
    {id:"09",name:"The Glass Pavilion",x:9000,z:4850,floors:2,wall:material(0.83,0.88,0.88),trim:material(0.24,0.35,0.39),price:10500000,pool:true},
    {id:"10",name:"Lakeside Minimal",x:8000,z:5450,floors:1,wall:material(0.9,0.89,0.85),trim:material(0.34,0.37,0.35),price:5300000,pool:true},
    {id:"11",name:"Golden Palm Manor",x:8500,z:5450,floors:3,wall:material(0.9,0.84,0.72),trim:cedarGold,price:12800000,pool:true},
    {id:"12",name:"Breeze Point Residence",x:9000,z:5450,floors:2,wall:material(0.79,0.86,0.8),trim:material(0.25,0.36,0.27),price:6800000,pool:true}
  ] as const;
  const cedarRoad = (name:string, points:Array<{x:number;z:number}>, width:number) => {
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx)*180/Math.PI;
      box(name+" asphalt", (a.x+b.x)/2,0.09,(a.z+b.z)/2,len,0.18,width,mats.road,yaw);
      box(name+" centre dash", (a.x+b.x)/2,0.19,(a.z+b.z)/2,len*0.52,0.035,0.16,mats.yellow,yaw);
      for(const side of [-1,1]) box(name+" sidewalk", (a.x+b.x)/2+Math.sin(yaw*Math.PI/180)*side*(width/2+2),0.13,(a.z+b.z)/2+Math.cos(yaw*Math.PI/180)*side*(width/2+2),len,0.22,2.2,mats.lightConcrete,yaw);
    }
  };
  cedarRoad("Cedar Crest estate connector",[{x:6550,z:950},{x:7000,z:1600},{x:7550,z:2250},{x:8050,z:2900},{x:8500,z:3400},{x:8500,z:3615}],16);
  for(const z of [3615,4215,4815,5415]) cedarRoad("Cedar Crest villa avenue",[{x:7750,z},{x:8250,z},{x:8750,z},{x:9250,z}],10);
  for(const x of [7800,9300]) cedarRoad("Cedar Crest garden lane",[{x,z:3450},{x,z:4050},{x,z:4650},{x,z:5250},{x,z:5850}],10);
  box("CEDAR CREST ESTATES entry sign pillar",8470,2.8,3425,1,5.6,1,cedarTrim);
  box("CEDAR CREST ESTATES gold sign",8540,4.2,3425,12,2.2,0.42,makeSignMaterial("CEDAR CREST ESTATES"));
  box("Cedar Crest estate entrance median",8500,0.25,3500,7,0.5,28,cedarLawn);
  for(const home of cedarHomes){
    const h=home.floors*4.1;
    box(home.name+" main villa",home.x,h/2,home.z,31,h,27,home.wall,0,true);
    box(home.name+" roof slab",home.x,h+0.3,home.z,33,0.6,29,cedarTrim);
    box(home.name+" front glass facade",home.x,2.2,home.z-13.7,19,3.7,0.18,cedarGlass);
    box(home.name+" upper glass facade",home.x,6.3,home.z-13.7,16,2.5,0.18,cedarGlass);
    box(home.name+" balcony deck",home.x,4.2,home.z-17,21,0.3,5.5,home.trim);
    box(home.name+" balcony glass rail",home.x,4.85,home.z-19.4,20,1.1,0.12,cedarGlass);
    const designNumber=Number(home.id);
    if([1,4,9].includes(designNumber)){
      box(home.name+" wraparound corner glazing",home.x+15.7,3.1,home.z-5,0.18,5.8,14,cedarGlass);
      box(home.name+" floating roof overhang",home.x,home.floors*4.1+0.72,home.z-1,36,0.18,33,home.trim);
    }else if([2,8,12].includes(designNumber)){
      for(let beam=0;beam<5;beam++)box(home.name+" tropical pergola beam",home.x-10+beam*5,home.floors*4.1+0.85,home.z-23,0.24,0.24,8,cedarGold);
      box(home.name+" shaded terrace",home.x,0.22,home.z-26,22,0.44,8,mats.lightConcrete);
    }else if([3,6,11].includes(designNumber)){
      for(const columnSide of [-1,1]){
        cylinder(home.name+" grand entrance column",home.x+columnSide*9,2.25,home.z-14.5,0.58,4.5,home.trim);
        box(home.name+" entrance portico roof",home.x,4.65,home.z-15.3,23,0.55,5.5,cedarGold);
      }
      box(home.name+" mansion roof terrace",home.x,home.floors*4.1+0.9,home.z,24,0.2,18,cedarGlass);
    }else{
      box(home.name+" horizontal sunshade",home.x,3.2,home.z-14.2,29,0.3,2.2,home.trim);
      box(home.name+" rooftop garden deck",home.x-8,home.floors*4.1+0.82,home.z+5,12,0.18,12,cedarLawn);
    }
    box(home.name+" private garage",home.x+22,2.1,home.z+2,12,4.2,12,home.wall,0,true);
    box(home.name+" garage door",home.x+22,1.5,home.z-4.1,10.5,2.8,0.18,home.trim);
    box(home.name+" private driveway",home.x+17,0.08,home.z-16,22,0.16,15,mats.lightConcrete);
    box(home.name+" landscaped lawn",home.x-20,0.04,home.z+4,14,0.08,34,cedarLawn);
    box(home.name+" boundary front wall",home.x,0.8,home.z+28,50,1.6,0.7,home.wall);
    box(home.name+" gate left pier",home.x-25,1.1,home.z+15,1.1,2.2,1.1,home.trim);
    box(home.name+" gate right pier",home.x+25,1.1,home.z+15,1.1,2.2,1.1,home.trim);
    if(home.pool){
      box(home.name+" pool coping",home.x-19,0.24,home.z-19,11,0.48,20,mats.white);
      box(home.name+" swimming pool",home.x-19,0.5,home.z-19,9.8,0.08,18.8,cedarWater);
      box(home.name+" pool deck",home.x-19,0.12,home.z-31,17,0.24,4,mats.lightConcrete);
    }
    for(const side of [-1,1]){
      const tx=home.x+side*23;
      box(home.name+" flower planter",tx,0.18,home.z+2,5,0.36,26,mats.earth);
      for(let i=0;i<3;i++){
        cylinder(home.name+" garden tree trunk",tx,1.8,home.z-6+i*6,0.18,3.6,mats.roof);
        cylinder(home.name+" garden tree canopy",tx,4.1,home.z-6+i*6,1.7,2.2,mats.green);
      }
    }
    for(let i=0;i<8;i++)cylinder(home.name+" flower bed bloom",home.x-13+(i%4)*8,0.48,home.z+18+Math.floor(i/4)*2,0.32,0.55,cedarFlowers[i%4]);
    box(home.name+" property name and price sign",home.x,1.2,home.z+30,7.5,1.1,0.18,makeSignMaterial(home.name+" · GH₵"+(home.price/1000000).toFixed(1)+"M"));
  }
  // A small number of roadside shade trees, with shared materials and simple crowns.
  for (const tree of [
    { x: 1370, z: -1145 }, { x: 1535, z: -1145 }, { x: 1695, z: -1145 },
    { x: -520, z: 360 }, { x: -280, z: 360 },
    { x: 4210, z: 1010 }, { x: 4390, z: 1010 },
    { x: 4820, z: 2070 }, { x: 5000, z: 2070 },
    { x: 5520, z: -1535 }, { x: 5700, z: -1535 }
  ]) {
    cylinder("Accra roadside shade tree trunk", tree.x, 2.5, tree.z, 0.28, 5, mats.roof);
    cylinder("Accra roadside shade tree canopy", tree.x, 5.8, tree.z, 2.3, 2.8, mats.green);
  }

  // Paved Osu taxi-rank apron with marked waiting bay and a local sign.
  plane("Osu taxi rank concrete apron", 1577, 0.035, -1421, 36, 24, mats.lightConcrete);
  plane("Osu taxi rank asphalt bay", 1580, 0.05, -1421, 16, 11, mats.road);
  box("Osu taxi rank bay left line", 1571.8, 0.105, -1421, 0.12, 0.05, 10, mats.yellow);
  box("Osu taxi rank bay right line", 1588.2, 0.105, -1421, 0.12, 0.05, 10, mats.yellow);
  box("Osu taxi rank bay front line", 1580, 0.105, -1415.5, 16.4, 0.05, 0.12, mats.yellow);
  box("Osu taxi rank sign post", 1549, 1.25, -1409, 0.16, 2.5, 0.16, mats.concrete);
  box("Osu taxi rank sign board", 1549, 2.55, -1409, 7.2, 1.1, 0.2, makeSignMaterial("OSU TAXI RANK"));

  captureDistrictVisuals = false;

  addGhanaLandmarkDetails(app);

  // Preserve the already-integrated Labadi coastal showcase after the new
  // neighbourhood streets and landmark detail pass.
  buildAccraCoastalShowcase(app);

  return {
    blockers,
    districtVisuals,
    heroArchitecture,
    // Stand on the concrete apron beside the marked taxi bay, not on top of the dark asphalt patch.
    spawn: { x: 1570.5, z: -1421 },
    taxiSpawn: { x: 1574.2, z: -1420 },
    interactables: [
      { id: "osu-bus-stop-bench", label: "USE BENCH", x: 1110, z: -1328.8, radius: 2.8 },
      { id: "circle-bus-stop-bench", label: "USE BENCH", x: -520, z: 521.2, radius: 2.8 },
      { id: "labadi-bus-stop-bench", label: "USE BENCH", x: 2260, z: -2378.8, radius: 2.8 }
    ]
  };
}
