import { AppBase, Color, Entity, StandardMaterial } from "playcanvas";
import { isVehicleGlassMaterialName } from "./vehicleFeedback";
import type { OSMRoadTile, OSMRoadTileRoad } from "./osmRoadTileLoader";

type Point = { x: number; z: number };
type Walker = {
  root: Entity;
  route: Point[];
  segment: number;
  progress: number;
  speed: number;
  leftLeg: Entity | null;
  rightLeg: Entity | null;
  leftArm: Entity | null;
  rightArm: Entity | null;
  phase: number;
};
export type AmbientLifeUpgrade = ((container: any) => void) & { setNight(night: number): void };
type TrafficUnit = {
  root: Entity;
  route: Point[];
  segment: number;
  progress: number;
  speed: number;
  lane: number;
};

export function createAmbientLife(app: AppBase, roadTiles: readonly OSMRoadTile[] = []): AmbientLifeUpgrade {
  const materials = {
    black: makeMaterial(0.035, 0.045, 0.045),
    glass: makeMaterial(0.008, 0.014, 0.022),
    headlamp: makeMaterial(0.92, 0.86, 0.68),
    tyre: makeMaterial(0.025, 0.03, 0.03),
    taxi: makeMaterial(0.82, 0.68, 0.25),
    trotro: makeMaterial(0.12, 0.36, 0.24),
    trotroStripe: makeMaterial(0.86, 0.72, 0.28),
    white: makeMaterial(0.82, 0.83, 0.79),
    blue: makeMaterial(0.12, 0.28, 0.48),
    red: makeMaterial(0.58, 0.15, 0.12),
    silver: makeMaterial(0.48, 0.52, 0.53),
    skin1: makeMaterial(0.31, 0.17, 0.1),
    skin2: makeMaterial(0.43, 0.25, 0.16),
    skin3: makeMaterial(0.24, 0.12, 0.075),
    shirt1: makeMaterial(0.12, 0.31, 0.23),
    shirt2: makeMaterial(0.76, 0.55, 0.24),
    shirt3: makeMaterial(0.55, 0.18, 0.14),
    shirt4: makeMaterial(0.18, 0.31, 0.52),
    shirt5: makeMaterial(0.78, 0.76, 0.67),
    trousers: makeMaterial(0.12, 0.16, 0.2),
    skirt: makeMaterial(0.55, 0.16, 0.13),
    kente: makeMaterial(0.82, 0.57, 0.12)
  };

  function makeMaterial(r: number, g: number, b: number): StandardMaterial {
    const material = new StandardMaterial();
    material.diffuse = new Color(r, g, b);
    material.specular = new Color(0.08, 0.08, 0.08);
    material.gloss = 18;
    material.update();
    return material;
  }
  function part(parent: Entity, name: string, type: "box" | "sphere" | "cylinder", material: StandardMaterial, position: [number, number, number], scale: [number, number, number], rotation: [number, number, number] = [0, 0, 0]): Entity {
    const entity = new Entity(name);
    entity.addComponent("render", { type, material, castShadows: false, receiveShadows: true });
    entity.setLocalPosition(position[0], position[1], position[2]);
    entity.setLocalScale(scale[0], scale[1], scale[2]);
    entity.setLocalEulerAngles(rotation[0], rotation[1], rotation[2]);
    parent.addChild(entity);
    return entity;
  }

  const trafficHeadlights: Entity[] = [];
  const attachHeadlights = (root: Entity, width: number, height: number, length: number) => {
    for (const side of [-1, 1]) {
      part(root, root.name + " LED headlamp", "box", materials.headlamp,
        [side * width * 0.34, height * 0.48, length * 0.5 + 0.025], [0.28, 0.14, 0.07]);
      const beam = new Entity(root.name + " forward headlight beam");
      beam.addComponent("light", { type: "spot", color: new Color(1, 0.9, 0.7), intensity: 0,
        range: 38, innerConeAngle: 24, outerConeAngle: 42, falloffMode: 1, castShadows: false });
      beam.setLocalPosition(side * width * 0.34, height * 0.5, length * 0.5);
      beam.setLocalEulerAngles(-90, 0, 0);
      root.addChild(beam);
      trafficHeadlights.push(beam);
    }
  };

  function createVehicle(name: string, bodyMaterial: StandardMaterial, width: number, length: number, height: number, minibus = false): Entity {
    const root = new Entity(name);
    part(root, name + " lower body", "box", bodyMaterial, [0, height * 0.48, 0], [width, height * 0.58, length]);
    part(root, name + " cabin", "box", materials.glass, [0, height * 0.98, -length * 0.06], [width * 0.82, height * 0.56, length * (minibus ? 0.48 : 0.52)]);
    for (const side of [-1, 1]) {
      for (const axle of [-1, 1]) {
        const wheel = part(root, name + " wheel", "cylinder", materials.tyre, [side * width * 0.53, height * 0.27, axle * length * 0.31], [height * 0.42, 0.22, height * 0.42], [0, 0, 90]);
        wheel.name = name + " wheel";
      }
    }
    attachHeadlights(root, width, height, length);
    if (minibus) {
      part(root, name + " yellow route stripe", "box", materials.trotroStripe, [0, height * 0.62, -length * 0.03], [width * 1.01, 0.22, length * 0.68]);
      part(root, name + " roof rack", "box", materials.black, [0, height * 1.32, 0], [width * 0.76, 0.12, length * 0.65]);
    }
    app.root.addChild(root);
    return root;
  }

  // Ambient traffic and pedestrians follow actual OSM road centrelines.
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const buildContinuousPaths = (segments: readonly (readonly [number, number, number, number])[]): Point[][] => {
    const remaining = segments.map((segment) => [
      { x: segment[0], z: segment[1] },
      { x: segment[2], z: segment[3] }
    ] as [Point, Point]);
    const paths: Point[][] = [];
    while (remaining.length) {
      const first = remaining.pop()!;
      const path = [first[0], first[1]];
      let extended = true;
      while (extended) {
        extended = false;
        const tail = path[path.length - 1];
        const head = path[0];
        for (let index = 0; index < remaining.length; index++) {
          const [a, b] = remaining[index];
          if (distance(a, tail) < 0.8) {
            path.push(b); remaining.splice(index, 1); extended = true; break;
          }
          if (distance(b, tail) < 0.8) {
            path.push(a); remaining.splice(index, 1); extended = true; break;
          }
          if (distance(b, head) < 0.8) {
            path.unshift(a); remaining.splice(index, 1); extended = true; break;
          }
          if (distance(a, head) < 0.8) {
            path.unshift(b); remaining.splice(index, 1); extended = true; break;
          }
        }
      }
      if (path.length >= 2) paths.push(path);
    }
    return paths;
  };
  const findRoadPath = (name: string, target: Point, fallback: Point[]): Point[] => {
    const roads = new Map<string, OSMRoadTileRoad>();
    for (const tile of roadTiles) for (const road of tile.roads) {
      if (road.name !== name) continue;
      const existing = roads.get(road.id);
      roads.set(road.id, existing
        ? { ...existing, segments: [...existing.segments, ...road.segments] }
        : road);
    }
    const candidates = [...roads.values()].flatMap((road) => buildContinuousPaths(road.segments));
    let bestPath: Point[] | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const path of candidates) {
      let nearest = Number.POSITIVE_INFINITY;
      for (let index = 1; index < path.length; index++) {
        const a = path[index - 1], b = path[index];
        const dx = b.x - a.x, dz = b.z - a.z;
        const lengthSquared = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((target.x - a.x) * dx + (target.z - a.z) * dz) / lengthSquared));
        nearest = Math.min(nearest, distance(target, { x: a.x + dx * t, z: a.z + dz * t }));
      }
      if (nearest < bestDistance && path.length >= 2) {
        bestDistance = nearest;
        bestPath = path;
      }
    }
    return bestPath ?? fallback;
  };
  const offsetRoadPath = (path: Point[], offset: number): Point[] => {
    const first = path[0], last = path[path.length - 1];
    const dx = last.x - first.x, dz = last.z - first.z;
    const length = Math.hypot(dx, dz) || 1;
    const nx = dz / length, nz = -dx / length;
    return path.map((point) => ({ x: point.x + nx * offset, z: point.z + nz * offset }));
  };

  const osuRoad = findRoadPath("Castle Drive", { x: 698, z: -2508 }, [
    { x: 686, z: -2515 }, { x: 702, z: -2489 }, { x: 727, z: -2525 }
  ]);
  const beachRoad = findRoadPath("La Road", { x: 3547, z: -1500 }, [
    { x: 3509, z: -1469 }, { x: 3543, z: -1461 }, { x: 3596, z: -1447 }
  ]);
  const makolaRoad = findRoadPath("Kojo Thompson Avenue", { x: -654, z: -2470 }, [
    { x: -666, z: -2495 }, { x: -673, z: -2468 }, { x: -679, z: -2439 }
  ]);
  const osuWalkway = offsetRoadPath(osuRoad, 4.5);
  const labadiWalkway = offsetRoadPath(beachRoad, 5);
  const makolaWalkway = offsetRoadPath(makolaRoad, 5);
  const traffic: TrafficUnit[] = [
    { root: createVehicle("Osu yellow taxi traffic", materials.taxi, 1.9, 4.1, 1.45), route: osuRoad, segment: 0, progress: 0.22, speed: 7.2, lane: -2.1 },
    { root: createVehicle("Accra trotro traffic", materials.trotro, 2.15, 5.2, 2.1, true), route: osuRoad.slice().reverse(), segment: 0, progress: 0.62, speed: 5.6, lane: 2.1 },
    { root: createVehicle("Osu private saloon traffic", materials.silver, 1.9, 4.2, 1.4), route: beachRoad, segment: 0, progress: 0.16, speed: 8.5, lane: -3.2 },
    { root: createVehicle("Labadi delivery pickup traffic", materials.blue, 2, 4.8, 1.65), route: beachRoad, segment: 0, progress: 0.72, speed: 6.1, lane: -3.2 },
  ];

  // Replace the temporary traffic stand-ins with optimized, CC0 GLB vehicle assets.
  // LOD2 keeps the moving fleet light enough for mobile WebGL.
  const replaceTrafficWithGlb = (unit: TrafficUnit, url: string, scale: [number, number, number]): void => {
    app.assets.loadFromUrl(url, "container", (error, asset) => {
      if (error || !asset?.resource) {
        console.warn("[AKWANTUO] Traffic GLB could not be loaded; keeping fallback vehicle", url, error);
        return;
      }
      try {
        const container = asset.resource as any;
        if (!Array.isArray(container.renders) || container.renders.length === 0) return;
        const model = container.instantiateRenderEntity({ castShadows: false });
        model.name = unit.root.name + " detailed GLB";
        attachHeadlights(model, 2, 1.6, 4.5);
        const darkenVehicleGlass = (node: any) => {
          for (const mesh of node.render?.meshInstances ?? []) {
            const material = mesh.material as any;
            if (material && isVehicleGlassMaterialName(String(material.name ?? "") + " " + String(mesh.node?.name ?? ""))) {
              material.diffuse = new Color(0.008, 0.014, 0.022);
              material.opacity = 1;
              material.diffuseMap = null;
              material.update();
            }
          }
          for (const child of node.children ?? []) darkenVehicleGlass(child);
        };
        darkenVehicleGlass(model);
        model.setLocalScale(scale[0], scale[1], scale[2]);
        app.root.addChild(model);
        unit.root.destroy();
        unit.root = model;
      } catch (modelError) {
        console.warn("[AKWANTUO] Traffic GLB could not be instantiated; keeping fallback vehicle", url, modelError);
      }
    });
  };
  replaceTrafficWithGlb(traffic[0], "https://tevy.dev/models/yellow-taxi/v1/lod2.glb", [0.89, 0.87, 0.81]);
  replaceTrafficWithGlb(traffic[1], "https://tevy.dev/models/kei-van/v1/lod2.glb", [1.45, 1.04, 1.53]);
  replaceTrafficWithGlb(traffic[2], "https://tevy.dev/models/city-taxi/v1/lod2.glb", [1.09, 0.81, 0.87]);
  replaceTrafficWithGlb(traffic[3], "https://tevy.dev/models/pickup-truck/v1/lod2.glb", [0.91, 0.91, 0.91]);

  function createWalker(name: string, position: Point, route: Point[], speed: number, skin: StandardMaterial, shirt: StandardMaterial, lower: StandardMaterial, phase: number): Walker {
    const root = new Entity(name);
    const torso = part(root, name + " torso", "box", shirt, [0, 1.52, 0], [0.58, 0.86, 0.32]);
    part(root, name + " waist cloth", "box", lower, [0, 1.02, 0], [0.54, 0.24, 0.34]);
    part(root, name + " head", "sphere", skin, [0, 2.18, 0], [0.42, 0.48, 0.4]);
    part(root, name + " hair", "sphere", materials.black, [0, 2.39, -0.025], [0.43, 0.2, 0.42]);
    const leftArm = part(root, name + " left arm", "box", shirt, [-0.39, 1.5, 0], [0.19, 0.78, 0.2]);
    const rightArm = part(root, name + " right arm", "box", shirt, [0.39, 1.5, 0], [0.19, 0.78, 0.2]);
    const leftLeg = part(root, name + " left leg", "box", lower, [-0.16, 0.53, 0], [0.22, 0.9, 0.25]);
    const rightLeg = part(root, name + " right leg", "box", lower, [0.16, 0.53, 0], [0.22, 0.9, 0.25]);
    part(root, name + " left shoe", "box", materials.black, [-0.16, 0.08, 0.08], [0.25, 0.16, 0.42]);
    part(root, name + " right shoe", "box", materials.black, [0.16, 0.08, 0.08], [0.25, 0.16, 0.42]);
    if (shirt === materials.shirt2 || shirt === materials.shirt3) {
      part(root, name + " kente chest sash", "box", materials.kente, [0, 1.55, 0.17], [0.13, 0.78, 0.035], [0, 0, -18]);
    }
    root.setPosition(position.x, 0, position.z);
    app.root.addChild(root);
    return { root, route, segment: 0, progress: 0, speed, leftLeg, rightLeg, leftArm, rightArm, phase };
  }

  const walkers: Walker[] = [
    createWalker("Osu pedestrian 01", osuWalkway[0], osuWalkway, 0.78, materials.skin1, materials.shirt1, materials.trousers, 0.2),
    createWalker("Osu pedestrian 02", osuWalkway[osuWalkway.length - 1], osuWalkway.slice().reverse(), 0.72, materials.skin2, materials.shirt2, materials.skirt, 1.2),
    createWalker("Osu pedestrian 03", osuWalkway[Math.floor(osuWalkway.length / 2)], osuWalkway, 0.66, materials.skin3, materials.shirt4, materials.trousers, 2.1),
    createWalker("Osu pedestrian 04", osuWalkway[0], osuWalkway.slice().reverse(), 0.82, materials.skin1, materials.shirt3, materials.skirt, 2.8),
    createWalker("Labadi pedestrian 01", labadiWalkway[0], labadiWalkway, 0.7, materials.skin2, materials.shirt5, materials.trousers, 0.7),
    createWalker("Makola pedestrian 01", makolaWalkway[0], makolaWalkway, 0.58, materials.skin1, materials.shirt2, materials.trousers, 2.5)
  ];

  // Replace the temporary crowd stand-ins with the same rigged GLB character
  // pipeline used by the player. Each pedestrian keeps its existing route and
  // receives a real skeletal walk animation when the source model provides one.
  const upgradePedestrians = (container: any): void => {
    const animationAssets = Array.isArray(container?.animations) ? container.animations : [];
    for (let index = 0; index < walkers.length; index++) {
      const walker = walkers[index];
      try {
        const model = container.instantiateRenderEntity({ castShadows: false });
        if (!model) continue;
        model.name = "AKWANTUO rigged Ghana pedestrian " + (index + 1);
        model.setPosition(walker.root.getPosition());
        model.setLocalScale(0.92 + (index % 3) * 0.035, 0.92 + (index % 3) * 0.035, 0.92 + (index % 3) * 0.035);
        app.root.addChild(model);
        model.syncHierarchy();
        walker.root.destroy();
        walker.root = model;
        // The primitive limbs were destroyed with the old root. The imported
        // skeletal animation now owns the pedestrian's movement pose.
        walker.leftLeg = null;
        walker.rightLeg = null;
        walker.leftArm = null;
        walker.rightArm = null;

        if (animationAssets.length) {
          model.addComponent("anim", { activate: true });
          const clips: string[] = [];
          for (const asset of animationAssets) {
            const track = asset?.resource;
            const name = track?.name || asset?.name;
            if (!track || !name) continue;
            model.anim.assignAnimation(name, track);
            clips.push(name);
          }
          const walk = clips.find((name) => /walk/i.test(name));
          const idle = clips.find((name) => /idle/i.test(name));
          const chosen = walk || idle;
          if (chosen) model.anim.baseLayer.play(chosen);
          model.anim.speed = 0.9 + (index % 3) * 0.08;
        }
      } catch (error) {
        console.warn("[AKWANTUO] Could not upgrade pedestrian " + (index + 1) + " to the rigged GLB model", error);
      }
    }
  };

  // Update only the small ambient population; static streets and buildings never move.
  let clock = 0;
  app.on("update", (dt: number) => {
    const step = Math.min(Math.max(dt, 0), 0.05);
    clock += step;
    for (const unit of traffic) {
      const a = unit.route[unit.segment];
      const b = unit.route[(unit.segment + 1) % unit.route.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.max(1, Math.hypot(dx, dz));
      unit.progress += (unit.speed * step) / length;
      if (unit.progress >= 1) {
        unit.progress -= 1;
        unit.segment = (unit.segment + 1) % unit.route.length;
      }
      const t = unit.progress;
      const laneX = (dz / length) * unit.lane;
      const laneZ = (-dx / length) * unit.lane;
      unit.root.setPosition(a.x + dx * t + laneX, 0, a.z + dz * t + laneZ);
      unit.root.setEulerAngles(0, Math.atan2(dx, dz) * 180 / Math.PI, 0);
    }
    for (const walker of walkers) {
      const a = walker.route[walker.segment];
      const b = walker.route[(walker.segment + 1) % walker.route.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.max(1, Math.hypot(dx, dz));
      walker.progress += (walker.speed * step) / length;
      if (walker.progress >= 1) {
        walker.progress = 0;
        walker.segment = (walker.segment + 1) % walker.route.length;
      }
      const t = walker.progress;
      walker.root.setPosition(a.x + dx * t, 0, a.z + dz * t);
      walker.root.setEulerAngles(0, Math.atan2(dx, dz) * 180 / Math.PI, 0);
      if (walker.leftLeg && walker.rightLeg && walker.leftArm && walker.rightArm) {
        const swing = Math.sin(clock * 5 + walker.phase) * 24;
        walker.leftLeg.setLocalEulerAngles(swing, 0, 0);
        walker.rightLeg.setLocalEulerAngles(-swing, 0, 0);
        walker.leftArm.setLocalEulerAngles(-swing * 0.65, 0, 0);
        walker.rightArm.setLocalEulerAngles(swing * 0.65, 0, 0);
      }
    }
  });
  const upgrade = upgradePedestrians as AmbientLifeUpgrade;
  upgrade.setNight = (night: number) => {
    const intensity = Math.max(0, Math.min(1, night)) * 1.15;
    for (const beam of trafficHeadlights) {
      if (beam.light) beam.light.intensity = intensity;
    }
  };
  return upgrade;
}
