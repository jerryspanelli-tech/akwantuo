import { AppBase, Color, Entity, StandardMaterial } from "playcanvas";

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
type TrafficUnit = {
  root: Entity;
  route: Point[];
  segment: number;
  progress: number;
  speed: number;
  lane: number;
  signalStop?: Point;
  signalOffset: number;
};

export function createAmbientLife(app: AppBase, getNightLevel: () => number = () => 0, getPlayerPosition: () => Point = () => ({ x: 0, z: 0 })): (container: any, femaleContainer?: any, kenteMaleContainer?: any) => void {
  const materials = {
    black: makeMaterial(0.035, 0.045, 0.045),
    glass: makeMaterial(0.12, 0.27, 0.31),
    tyre: makeMaterial(0.025, 0.03, 0.03),
    taxi: makeMaterial(0.82, 0.68, 0.25),
    trotro: makeMaterial(0.12, 0.36, 0.24),
    trotroStripe: makeMaterial(0.86, 0.72, 0.28),
    white: makeMaterial(0.82, 0.83, 0.79),
    blue: makeMaterial(0.12, 0.28, 0.48),
    red: makeMaterial(0.58, 0.15, 0.12),
    signalRed: makeMaterial(0.95, 0.035, 0.025),
    signalAmber: makeMaterial(1, 0.58, 0.035),
    signalGreen: makeMaterial(0.06, 0.82, 0.18),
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

  const headlightMaterial = makeMaterial(0.98, 0.94, 0.76);
  headlightMaterial.emissive = new Color(0.92, 0.78, 0.48);
  headlightMaterial.update();
  const headlightLights: Entity[] = [];
  let appliedHeadlightLevel = -1;
  const attachVehicleHeadlights = (root: Entity): void => {
    // A pair of visible warm-white lenses plus one forward-facing beam per car.
    for (const side of [-1, 1]) {
      part(root, root.name + " headlamp lens", "box", headlightMaterial,
        [side * 0.58, 1.02, 1.94], [0.34, 0.17, 0.07]);
    }
    const beam = new Entity(root.name + " forward headlight beam");
    beam.addComponent("light", {
      type: "spot",
      color: new Color(1, 0.88, 0.68),
      intensity: 0,
      range: 58,
      innerConeAngle: 22,
      outerConeAngle: 48,
      castShadows: false
    });
    beam.setLocalPosition(0, 1.08, 1.82);
    // PlayCanvas spotlights point down local -Z; rotate to the vehicle's +Z front.
    beam.setLocalEulerAngles(0, 180, 0);
    root.addChild(beam);
    headlightLights.push(beam);
  };
  function makeMaterial(r: number, g: number, b: number): StandardMaterial {
    const material = new StandardMaterial();
    material.diffuse = new Color(r, g, b);
    material.specular = new Color(0.08, 0.08, 0.08);
    material.gloss = 0.18;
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
    if (minibus) {
      part(root, name + " yellow route stripe", "box", materials.trotroStripe, [0, height * 0.62, -length * 0.03], [width * 1.01, 0.22, length * 0.68]);
      part(root, name + " roof rack", "box", materials.black, [0, height * 1.32, 0], [width * 0.76, 0.12, length * 0.65]);
    }
    app.root.addChild(root);
    return root;
  }

  // Traffic follows the authored playable road corridors in the compressed
  // Greater Accra game coordinate system. Each loop includes a return leg so
  // vehicles remain on the road network instead of wandering off-map.
  const n1Road: Point[] = [
    { x: -6100, z: -700 }, { x: -4700, z: -500 }, { x: -3550, z: -350 },
    { x: -2850, z: -250 }, { x: -1900, z: 0 }, { x: -1050, z: 250 },
    { x: -450, z: 450 }, { x: 1600, z: 250 }, { x: 3650, z: 50 },
    { x: 5900, z: -250 }, { x: 7600, z: -550 }, { x: 9000, z: -750 },
    { x: 7600, z: -550 }, { x: 5900, z: -250 }, { x: 3650, z: 50 },
    { x: 1600, z: 250 }, { x: -450, z: 450 }, { x: -1050, z: 250 },
    { x: -1900, z: 0 }, { x: -2850, z: -250 }, { x: -3550, z: -350 },
    { x: -4700, z: -500 }
  ];
  const n4Road: Point[] = [
    { x: 3650, z: 1750 }, { x: 4150, z: 1800 }, { x: 4600, z: 1775 },
    { x: 5000, z: 1750 }, { x: 5550, z: 1550 }, { x: 6100, z: 1250 },
    { x: 6550, z: 950 }, { x: 6100, z: 1250 }, { x: 5550, z: 1550 },
    { x: 5000, z: 1750 }, { x: 4600, z: 1775 }, { x: 4150, z: 1800 }
  ];
  const n6Road: Point[] = [
    { x: -1750, z: 2100 }, { x: -1900, z: 2750 }, { x: -2050, z: 3400 },
    { x: -2150, z: 3950 }, { x: -2050, z: 3400 }, { x: -1900, z: 2750 }
  ];
  const spintexRoad: Point[] = [
    { x: 3650, z: 1750 }, { x: 4150, z: 1050 }, { x: 4750, z: 100 },
    { x: 5600, z: -1150 }, { x: 6800, z: -1000 }, { x: 7900, z: -900 },
    { x: 9000, z: -750 }, { x: 7900, z: -900 }, { x: 6800, z: -1000 },
    { x: 5600, z: -1150 }, { x: 4750, z: 100 }, { x: 4150, z: 1050 }
  ];
  const centralRoad: Point[] = [
    { x: -450, z: 450 }, { x: 150, z: 200 }, { x: 750, z: -50 },
    { x: 1250, z: -350 }, { x: 1450, z: -700 }, { x: 1450, z: -1050 },
    { x: 1450, z: -1350 }, { x: 1450, z: -1050 }, { x: 1450, z: -700 },
    { x: 1250, z: -350 }, { x: 750, z: -50 }, { x: 150, z: 200 }
  ];
  document.documentElement.dataset.akwantuoTrafficGlbModels = "0";
  document.documentElement.dataset.akwantuoTrafficGlbFallbacks = "0";
  const traffic: TrafficUnit[] = [
    { root: createVehicle("Accra N1 yellow taxi", materials.taxi, 1.9, 4.1, 1.45), route: n1Road, segment: 0, progress: 0.08, speed: 10.5, lane: -2.2, signalStop: { x: -520, z: 427 }, signalOffset: 0 },
    { root: createVehicle("Accra N1 trotro", materials.trotro, 2.15, 5.2, 2.1, true), route: n1Road.slice().reverse(), segment: 3, progress: 0.42, speed: 8.2, lane: 2.3, signalStop: { x: -550, z: 483 }, signalOffset: 0 },
    { root: createVehicle("N4 private saloon", materials.silver, 1.9, 4.2, 1.4), route: n4Road, segment: 1, progress: 0.2, speed: 9.2, lane: -2.2, signalStop: { x: 4920, z: 1740 }, signalOffset: 20 },
    { root: createVehicle("Spintex delivery pickup", materials.blue, 2, 4.8, 1.65), route: spintexRoad, segment: 2, progress: 0.62, speed: 8.1, lane: -2.2, signalStop: { x: 5530, z: -1040 }, signalOffset: 8 },
    { root: createVehicle("Achimota Ofankor taxi", materials.taxi, 1.9, 4.1, 1.45), route: n6Road, segment: 0, progress: 0.55, speed: 8.8, lane: -2.1, signalStop: { x: -2120, z: 3820 }, signalOffset: 12 },
    { root: createVehicle("Madina Adenta trotro", materials.trotro, 2.15, 5.2, 2.1, true), route: n4Road.slice().reverse(), segment: 4, progress: 0.3, speed: 7.2, lane: 2.25, signalStop: { x: 5080, z: 1760 }, signalOffset: 20 },
    { root: createVehicle("Circle to Osu saloon", materials.silver, 1.9, 4.2, 1.4), route: centralRoad, segment: 1, progress: 0.7, speed: 7.8, lane: -2.15, signalStop: { x: 1190, z: -320 }, signalOffset: 24 },
    { root: createVehicle("Tema corridor pickup", materials.red, 2, 4.8, 1.65), route: spintexRoad.slice().reverse(), segment: 6, progress: 0.15, speed: 8.4, lane: 2.2, signalStop: { x: 5650, z: -1100 }, signalOffset: 8 }
  ];

  // Replace the temporary traffic stand-ins with optimized, CC0 GLB vehicle assets.
  // LOD2 keeps the moving fleet light enough for mobile WebGL.
  const replaceTrafficWithGlb = (unit: TrafficUnit, url: string, scale: [number, number, number]): void => {
    app.assets.loadFromUrl(url, "container", (error, asset) => {
      if (error || !asset?.resource) {
        document.documentElement.dataset.akwantuoTrafficGlbFallbacks = String(
          Number(document.documentElement.dataset.akwantuoTrafficGlbFallbacks ?? 0) + 1
        );
        console.warn("[AKWANTUO] Traffic GLB could not be loaded; keeping fallback vehicle", url, error);
        attachVehicleHeadlights(unit.root);
        return;
      }
      try {
        const container = asset.resource as any;
        if (!Array.isArray(container.renders) || container.renders.length === 0) {
          attachVehicleHeadlights(unit.root);
          return;
        }
        const model = container.instantiateRenderEntity({ castShadows: false });
        model.name = unit.root.name + " detailed GLB";
        // Imported vehicle assets sometimes ship with purple/transparent glazing.
        // Force every explicitly named glass/window material to opaque charcoal.
        let darkenedGlass = 0;
        for (const render of model.findComponents("render") as any[]) {
          for (const mesh of render.meshInstances ?? []) {
            const material = mesh.material as any;
            const label = String(mesh.node?.name ?? mesh.name ?? "") + " " + String(material?.name ?? "");
            if (!material || !/glass|wind.?screen|wind.?shield|window|glazing/i.test(label)) continue;
            if ("diffuse" in material) material.diffuse = new Color(0.018, 0.027, 0.035);
            if ("emissive" in material) material.emissive = new Color(0.002, 0.004, 0.006);
            if ("opacity" in material) material.opacity = 1;
            if ("blendType" in material) material.blendType = 0;
            if (typeof material.update === "function") material.update();
            darkenedGlass++;
          }
        }
        model.setLocalScale(scale[0], scale[1], scale[2]);
        app.root.addChild(model);
        unit.root.destroy();
        unit.root = model;
        attachVehicleHeadlights(model);
        const previous = Number(document.documentElement.dataset.akwantuoDarkVehicleGlazing ?? 0);
        document.documentElement.dataset.akwantuoDarkVehicleGlazing = String(previous + darkenedGlass);
        document.documentElement.dataset.akwantuoTrafficGlbModels = String(
          Number(document.documentElement.dataset.akwantuoTrafficGlbModels ?? 0) + 1
        );
      } catch (modelError) {
        console.warn("[AKWANTUO] Traffic GLB could not be instantiated; keeping fallback vehicle", url, modelError);
        attachVehicleHeadlights(unit.root);
      }
    });
  };
  replaceTrafficWithGlb(traffic[0], "https://tevy.dev/models/yellow-taxi/v1/lod2.glb", [0.89, 0.87, 0.81]);
  replaceTrafficWithGlb(traffic[1], "https://tevy.dev/models/kei-van/v1/lod2.glb", [1.45, 1.04, 1.53]);
  replaceTrafficWithGlb(traffic[2], "https://tevy.dev/models/city-taxi/v1/lod2.glb", [1.09, 0.81, 0.87]);
  replaceTrafficWithGlb(traffic[3], "https://tevy.dev/models/pickup-truck/v1/lod2.glb", [0.91, 0.91, 0.91]);
  replaceTrafficWithGlb(traffic[4], "https://tevy.dev/models/city-taxi/v1/lod2.glb", [1.02, 0.82, 0.86]);
  replaceTrafficWithGlb(traffic[5], "https://tevy.dev/models/kei-van/v1/lod2.glb", [1.38, 1.02, 1.48]);
  replaceTrafficWithGlb(traffic[6], "https://tevy.dev/models/yellow-taxi/v1/lod2.glb", [0.86, 0.85, 0.8]);
  replaceTrafficWithGlb(traffic[7], "https://tevy.dev/models/pickup-truck/v1/lod2.glb", [0.94, 0.9, 0.9]);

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

  type SignalVisual = { red: Entity; amber: Entity; green: Entity; offset: number };
  const signals: SignalVisual[] = [];
  const createSignal = (name: string, x: number, z: number, offset: number) => {
    const root = new Entity(name + " traffic signal");
    app.root.addChild(root);
    part(root, name + " signal mast", "box", materials.black, [0, 4.2, 0], [0.18, 8.4, 0.18]);
    part(root, name + " signal head", "box", materials.black, [0, 7.8, 0.25], [0.8, 1.9, 0.55]);
    const red = part(root, name + " red lamp", "sphere", materials.signalRed, [0, 8.35, 0.55], [0.34, 0.34, 0.18]);
    const amber = part(root, name + " amber lamp", "sphere", materials.signalAmber, [0, 7.8, 0.55], [0.34, 0.34, 0.18]);
    const green = part(root, name + " green lamp", "sphere", materials.signalGreen, [0, 7.25, 0.55], [0.34, 0.34, 0.18]);
    root.setPosition(x, 0, z);
    signals.push({ red, amber, green, offset });
  };
  createSignal("Circle", -450, 450, 0);
  createSignal("37 Ridge", 1250, -350, 24);
  createSignal("Tetteh Quarshie", 3650, 1750, 4);
  createSignal("Madina", 5000, 1750, 20);
  createSignal("Spintex", 5600, -1150, 8);
  createSignal("Ofankor", -2150, 3950, 12);
  createSignal("Osu", 1450, -1350, 30);
  createSignal("Kaneshie", -1120, 180, 10);
  createSignal("Airport City", 2820, 720, 16);
  createSignal("East Legon", 4180, 2280, 6);
  createSignal("Labone", 1910, -1900, 22);
  createSignal("Tema Community 1", 8150, -920, 14);
  createSignal("Achimota", -1820, 2460, 28);
  document.documentElement.dataset.akwantuoTrafficSignals = String(signals.length);
  document.documentElement.dataset.akwantuoTrafficVehicles = String(traffic.length);
  const walkers: Walker[] = [
    createWalker("Osu pedestrian 01", { x: 1020, z: -1432 }, [{ x: 1020, z: -1432 }, { x: 1330, z: -1432 }, { x: 1020, z: -1432 }], 0.78, materials.skin1, materials.shirt1, materials.trousers, 0.2),
    createWalker("Osu pedestrian 02", { x: 1320, z: -1468 }, [{ x: 1320, z: -1468 }, { x: 1000, z: -1468 }, { x: 1320, z: -1468 }], 0.72, materials.skin2, materials.shirt2, materials.skirt, 1.2),
    createWalker("Osu pedestrian 03", { x: 1390, z: -1145 }, [{ x: 1390, z: -1145 }, { x: 1580, z: -1145 }, { x: 1390, z: -1145 }], 0.66, materials.skin3, materials.shirt4, materials.trousers, 2.1),
    createWalker("Osu pedestrian 04", { x: 1570, z: -1208 }, [{ x: 1570, z: -1208 }, { x: 1360, z: -1208 }, { x: 1570, z: -1208 }], 0.82, materials.skin1, materials.shirt3, materials.skirt, 2.8),
    createWalker("Labadi pedestrian 01", { x: 2220, z: -2360 }, [{ x: 2220, z: -2360 }, { x: 2360, z: -2360 }, { x: 2220, z: -2360 }], 0.7, materials.skin2, materials.shirt5, materials.trousers, 0.7),
    createWalker("Makola pedestrian 01", { x: -480, z: 485 }, [{ x: -480, z: 485 }, { x: -350, z: 485 }, { x: -480, z: 485 }], 0.58, materials.skin1, materials.shirt2, materials.trousers, 2.5),
    createWalker("37 Ridge pedestrian 01", { x: 1120, z: -430 }, [{ x: 1120, z: -430 }, { x: 1300, z: -430 }, { x: 1120, z: -430 }], 0.72, materials.skin2, materials.shirt4, materials.trousers, 0.8),
    createWalker("Nima pedestrian 01", { x: -1980, z: 2740 }, [{ x: -1980, z: 2740 }, { x: -1810, z: 2740 }, { x: -1980, z: 2740 }], 0.68, materials.skin3, materials.shirt3, materials.skirt, 1.7),
    createWalker("Madina pedestrian 01", { x: 4860, z: 1640 }, [{ x: 4860, z: 1640 }, { x: 5060, z: 1640 }, { x: 4860, z: 1640 }], 0.74, materials.skin1, materials.shirt5, materials.trousers, 2.2),
    createWalker("Spintex pedestrian 01", { x: 5480, z: -1000 }, [{ x: 5480, z: -1000 }, { x: 5660, z: -1000 }, { x: 5480, z: -1000 }], 0.7, materials.skin2, materials.shirt2, materials.skirt, 2.9),
    createWalker("37 Ridge zebra crosser", { x: 1215, z: -360 }, [{ x: 1215, z: -360 }, { x: 1215, z: -310 }, { x: 1215, z: -360 }], 0.62, materials.skin3, materials.shirt1, materials.trousers, 0.5),
    createWalker("Osu zebra crosser", { x: 1420, z: -1320 }, [{ x: 1420, z: -1320 }, { x: 1480, z: -1320 }, { x: 1420, z: -1320 }], 0.58, materials.skin1, materials.shirt4, materials.skirt, 1.5),
    createWalker("Madina zebra crosser", { x: 4975, z: 1720 }, [{ x: 4975, z: 1720 }, { x: 4975, z: 1780 }, { x: 4975, z: 1720 }], 0.6, materials.skin2, materials.shirt5, materials.trousers, 2.4)
  ];
  document.documentElement.dataset.akwantuoPedestrians = String(walkers.length);
  // These are the authored zebra-crossing locations in the playable city.
  // A nearby pedestrian on a crossing claims priority until they clear it.
  const pedestrianCrossings: Point[] = [
    { x: -520, z: 430 }, { x: 1215, z: -335 }, { x: 3665, z: 1750 },
    { x: 4975, z: 1750 }, { x: 5560, z: -1085 }, { x: -2135, z: 3900 },
    { x: 1450, z: -1320 }
  ];

  // Replace the temporary crowd stand-ins with the same rigged GLB character
  // pipeline used by the player. Each pedestrian keeps its existing route and
  // receives a real skeletal walk animation when the source model provides one.
  // Use distinct Ghanaian clothing variants for pedestrians: modern streetwear,
  // Kente for selected men, and Ankara for women.
  const upgradePedestrians = (streetMaleContainer: any, femaleContainer?: any, kenteMaleContainer?: any): void => {
    if (!Array.isArray(streetMaleContainer?.renders) || streetMaleContainer.renders.length === 0) return;
    let maleCount=0,femaleCount=0,kenteMaleCount=0,upgradedCount=0;
    for(let index=0;index<walkers.length;index++){
      const walker=walkers[index];
      const useFemale=index%2===1&&Array.isArray(femaleContainer?.renders)&&femaleContainer.renders.length>0;
      const useKente=!useFemale&&index%4===2&&Array.isArray(kenteMaleContainer?.renders)&&kenteMaleContainer.renders.length>0;
      const source=useFemale?femaleContainer:useKente?kenteMaleContainer:streetMaleContainer;
      const animationAssets=Array.isArray(source?.animations)?source.animations:[];
      try{
        const model=source.instantiateRenderEntity({castShadows:false});if(!model)continue;
        model.name="AKWANTUO Ghana pedestrian "+(index+1)+(useFemale?" female Ankara":useKente?" male Kente":" male streetwear");
        model.setPosition(walker.root.getPosition());const scale=0.92+(index%3)*0.035;model.setLocalScale(scale,scale,scale);
        app.root.addChild(model);model.syncHierarchy();walker.root.destroy();walker.root=model;
        walker.leftLeg=null;walker.rightLeg=null;walker.leftArm=null;walker.rightArm=null;
        if(animationAssets.length){
          model.addComponent("anim",{activate:true});const clips:string[]=[];
          for(const asset of animationAssets){const track=asset?.resource,name=track?.name||asset?.name;if(!track||!name)continue;model.anim.assignAnimation(name,track);clips.push(name);}
          const chosen=clips.find(name=>/walk/i.test(name))||clips.find(name=>/idle/i.test(name));if(chosen)model.anim.baseLayer.play(chosen);
          model.anim.speed=0.9+(index%3)*0.08;
        }
        upgradedCount++;if(useFemale)femaleCount++;else if(useKente)kenteMaleCount++;else maleCount++;
      }catch(error){console.warn("[AKWANTUO] Could not upgrade pedestrian "+(index+1),error);}
    }
    document.documentElement.dataset.akwantuoRiggedPedestrians=String(upgradedCount);
    document.documentElement.dataset.akwantuoMalePedestrians=String(maleCount);
    document.documentElement.dataset.akwantuoFemalePedestrians=String(femaleCount);
    document.documentElement.dataset.akwantuoKenteMalePedestrians=String(kenteMaleCount);
  };

  // Update only the small ambient population; static streets and buildings never move.
  let clock = 0;
  let diagnosticsElapsed = 0;
  let activeTrafficCount = 0;
  let activePedestrianCount = 0;
  app.on("update", (dt: number) => {
    const step = Math.min(Math.max(dt, 0), 0.05);
    clock += step;
    const headlightLevel = Math.max(0, Math.min(1, getNightLevel()));
    if (Math.abs(headlightLevel - appliedHeadlightLevel) >= 0.025) {
      appliedHeadlightLevel = headlightLevel;
      for (const beam of headlightLights) {
        if (beam.light) beam.light.intensity = headlightLevel * 12.5;
      }
    }
    for (const signal of signals) {
      const phase = (clock + signal.offset) % 32;
      signal.red.enabled = phase >= 18;
      signal.amber.enabled = phase >= 14 && phase < 18;
      signal.green.enabled = phase < 14;
    }
    const playerPosition = getPlayerPosition();
    activeTrafficCount = 0;
    for (const unit of traffic) {
      const a = unit.route[unit.segment];
      const b = unit.route[(unit.segment + 1) % unit.route.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.max(1, Math.hypot(dx, dz));
      const currentX = a.x + dx * unit.progress + (dz / length) * unit.lane;
      const currentZ = a.z + dz * unit.progress + (-dx / length) * unit.lane;
      // Keep nearby N1, N4 and Osu corridor traffic active while distant routes sleep.
      const trafficNear = (currentX-playerPosition.x)**2 + (currentZ-playerPosition.z)**2 < 4500*4500;
      if(unit.root.enabled!==trafficNear)unit.root.enabled=trafficNear;
      if(trafficNear)activeTrafficCount++;
      let trafficSpeed = unit.speed;
      if (unit.signalStop) {
        const ahead = (unit.signalStop.x - currentX) * (dx / length) +
          (unit.signalStop.z - currentZ) * (dz / length);
        const crossTrack = Math.abs((unit.signalStop.x - currentX) * (-dz / length) +
          (unit.signalStop.z - currentZ) * (dx / length));
        const signalPhase = (clock + unit.signalOffset) % 32;
        if (ahead >= 0 && ahead < 42 && crossTrack < 8 && signalPhase >= 14) {
          trafficSpeed = Math.min(trafficSpeed, Math.max(0, (ahead - 7) * 0.72));
        }
      }
      // Yield at marked pedestrian crossings. Only a walker within the crossing
      // footprint activates priority; pedestrians elsewhere on the pavement do not.
      for (const crossing of pedestrianCrossings) {
        const crossingAhead = (crossing.x - currentX) * (dx / length) +
          (crossing.z - currentZ) * (dz / length);
        const crossingCrossTrack = Math.abs((crossing.x - currentX) * (-dz / length) +
          (crossing.z - currentZ) * (dx / length));
        if (crossingAhead < -4 || crossingAhead > 34 || crossingCrossTrack > 13) continue;
        const pedestrianOnCrossing = walkers.some((walker) => {
          const wa = walker.route[walker.segment];
          const wb = walker.route[(walker.segment + 1) % walker.route.length];
          const wx = wa.x + (wb.x - wa.x) * walker.progress;
          const wz = wa.z + (wb.z - wa.z) * walker.progress;
          return Math.hypot(wx - crossing.x, wz - crossing.z) < 13;
        });
        if (pedestrianOnCrossing) {
          trafficSpeed = Math.min(trafficSpeed, Math.max(0, (crossingAhead - 5) * 0.9));
          break;
        }
      }
      unit.progress += (trafficSpeed * step) / length;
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
    diagnosticsElapsed += step;
    if (diagnosticsElapsed >= 0.5) {
      diagnosticsElapsed = 0;
      const activeSignals = signals.reduce((state, signal) => {
        if (signal.green.enabled) state.green += 1;
        else if (signal.amber.enabled) state.amber += 1;
        else if (signal.red.enabled) state.red += 1;
        return state;
      }, { green: 0, amber: 0, red: 0 });
      document.documentElement.dataset.akwantuoTrafficSignalStates = JSON.stringify(activeSignals);
      document.documentElement.dataset.akwantuoActiveTraffic = String(activeTrafficCount);
      document.documentElement.dataset.akwantuoActivePedestrians = String(activePedestrianCount);
      document.documentElement.dataset.akwantuoVehicleHeadlights = String(headlightLights.length);
      document.documentElement.dataset.akwantuoHeadlightIntensity = (headlightLevel * 8.5).toFixed(2);
      document.documentElement.dataset.akwantuoTrafficPositions = JSON.stringify(
        traffic.map((unit) => ({
          name: unit.root.name,
          x: Number(unit.root.getPosition().x.toFixed(2)),
          z: Number(unit.root.getPosition().z.toFixed(2))
        }))
      );
    }
    activePedestrianCount = 0;
    for (const walker of walkers) {
      const a = walker.route[walker.segment];
      const b = walker.route[(walker.segment + 1) % walker.route.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.max(1, Math.hypot(dx, dz));
      const pedestrianX=a.x+dx*walker.progress,pedestrianZ=a.z+dz*walker.progress;
      const pedestrianNear=(pedestrianX-playerPosition.x)**2+(pedestrianZ-playerPosition.z)**2<360*360;
      if(walker.root.enabled!==pedestrianNear)walker.root.enabled=pedestrianNear;
      if(pedestrianNear)activePedestrianCount++;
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
  return upgradePedestrians;
}
