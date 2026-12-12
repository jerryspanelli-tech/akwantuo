import { AppBase, Color, Entity, StandardMaterial } from "playcanvas";
import { GREATER_ACCRA_LANDMARK_FOOTPRINTS } from "../world/greaterAccraLandmarkData";

type Point = { x: number; z: number };

export function addGhanaLandmarkDetails(app: AppBase): void {
  const footprint = new Map<string, (typeof GREATER_ACCRA_LANDMARK_FOOTPRINTS)[number]>(GREATER_ACCRA_LANDMARK_FOOTPRINTS.map((item) => [item.id, item] as const));
  let activeLandmarkId: string | null = null;
  const modelBounds = new Map<string, { minX: number; maxX: number; minZ: number; maxZ: number }>();
  const includeModelBounds = (x: number, z: number, halfX: number, halfZ: number, yaw = 0): void => {
    if (!activeLandmarkId) throw new Error("Landmark geometry was created without an active registered landmark.");
    const angle = yaw * Math.PI / 180;
    const extentX = Math.abs(Math.cos(angle)) * halfX + Math.abs(Math.sin(angle)) * halfZ;
    const extentZ = Math.abs(Math.sin(angle)) * halfX + Math.abs(Math.cos(angle)) * halfZ;
    const bounds = modelBounds.get(activeLandmarkId) ?? { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    bounds.minX = Math.min(bounds.minX, x - extentX);
    bounds.maxX = Math.max(bounds.maxX, x + extentX);
    bounds.minZ = Math.min(bounds.minZ, z - extentZ);
    bounds.maxZ = Math.max(bounds.maxZ, z + extentZ);
    modelBounds.set(activeLandmarkId, bounds);
  };
  const mats = {
    glass: makeMaterial(0.13, 0.31, 0.36),
    blueGlass: makeMaterial(0.17, 0.38, 0.45),
    concrete: makeMaterial(0.72, 0.71, 0.65),
    pale: makeMaterial(0.86, 0.83, 0.74),
    stone: makeMaterial(0.59, 0.53, 0.42),
    roof: makeMaterial(0.25, 0.28, 0.28),
    gold: makeMaterial(0.76, 0.54, 0.22),
    green: makeMaterial(0.12, 0.34, 0.23),
    red: makeMaterial(0.53, 0.16, 0.13),
    dark: makeMaterial(0.08, 0.12, 0.12),
    water: makeMaterial(0.06, 0.34, 0.45),
    grass: makeMaterial(0.16, 0.36, 0.2),
    track: makeMaterial(0.58, 0.25, 0.17),
    white: makeMaterial(0.88, 0.86, 0.78)
  };
  mats.glass.specular = new Color(0.28, 0.31, 0.33);
  mats.glass.gloss = 0.68;
  mats.glass.update();
  mats.blueGlass.specular = new Color(0.30, 0.35, 0.38);
  mats.blueGlass.gloss = 0.64;
  mats.blueGlass.update();
  mats.water.specular = new Color(0.30, 0.36, 0.40);
  mats.water.gloss = 0.62;
  mats.water.update();

  function makeMaterial(r: number, g: number, b: number): StandardMaterial {
    const value = new StandardMaterial();
    value.diffuse = new Color(r, g, b);
    value.specular = new Color(0.12, 0.12, 0.12);
    value.gloss = 0.24;
    value.update();
    return value;
  }
  function box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial, yaw = 0): Entity {
    const entity = new Entity(name);
    entity.addComponent("render", { type: "box", material, castShadows: false, receiveShadows: true });
    entity.setPosition(x, y, z);
    entity.setLocalScale(w, h, d);
    if (yaw) entity.setEulerAngles(0, yaw, 0);
    includeModelBounds(x, z, w / 2, d / 2, yaw);
    app.root.addChild(entity);
    return entity;
  }
  function cylinder(name: string, x: number, y: number, z: number, diameter: number, height: number, material: StandardMaterial): Entity {
    const entity = new Entity(name);
    entity.addComponent("render", { type: "cylinder", material, castShadows: false, receiveShadows: true });
    entity.setPosition(x, y, z);
    entity.setLocalScale(diameter, height, diameter);
    includeModelBounds(x, z, diameter / 2, diameter / 2);
    app.root.addChild(entity);
    return entity;
  }
  function sphere(name: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, material: StandardMaterial): Entity {
    const entity = new Entity(name);
    entity.addComponent("render", { type: "sphere", material, castShadows: false, receiveShadows: true });
    entity.setPosition(x, y, z);
    entity.setLocalScale(sx, sy, sz);
    includeModelBounds(x, z, sx / 2, sz / 2);
    app.root.addChild(entity);
    return entity;
  }
  const at = (id: string): Point => {
    const item = footprint.get(id);
    if (!item) throw new Error("Missing registered landmark footprint: " + id);
    activeLandmarkId = id;
    return { x: item.x, z: item.z };
  };

  // Villaggio Vista: three unequal glass towers, deep podium and Ghana-inspired
  // gold/green vertical fins. The registered footprint and map position stay unchanged.
  {
    const p = at("villaggio-vista");
    box("Villaggio Vista retail podium", p.x, 18, p.z, 132, 36, 110, mats.pale);
    box("Villaggio Vista podium glazing", p.x, 20, p.z + 58, 112, 12, 2, mats.blueGlass);
    const towers = [
      { name: "Aqua", dx: -39, dz: 0, w: 27, d: 28, h: 58 },
      { name: "Azure", dx: 0, dz: -5, w: 29, d: 30, h: 78 },
      { name: "Alto", dx: 39, dz: 2, w: 31, d: 31, h: 91 }
    ];
    for (const tower of towers) {
      const bottom = 36;
      box("Villaggio Vista " + tower.name + " glass tower", p.x + tower.dx, bottom + tower.h / 2, p.z + tower.dz, tower.w, tower.h, tower.d, mats.glass);
      box("Villaggio Vista " + tower.name + " kente fin", p.x + tower.dx, bottom + tower.h / 2, p.z + tower.dz - tower.d / 2 - 0.18, 1.5, tower.h * 0.94, 0.35, mats.gold);
      for (const level of [0.34, 0.68]) {
        box("Villaggio Vista " + tower.name + " facade band", p.x + tower.dx, bottom + tower.h * level, p.z + tower.dz - tower.d / 2 - 0.24, tower.w + 0.4, 0.16, 0.24, mats.pale);
      }
      box("Villaggio Vista " + tower.name + " crown", p.x + tower.dx, bottom + tower.h + 0.8, p.z + tower.dz, tower.w + 1.5, 1.6, tower.d + 1.5, mats.roof);
    }
  }

  // The Signature: two separate East Legon residential towers with floor plates,
  // vertical fins, roof crowns and a shared entrance podium.
  {
    const p = at("the-signature");
    box("The Signature residential podium", p.x, 26, p.z, 126, 52, 128, mats.pale);
    box("The Signature entrance canopy", p.x, 10, p.z + 48, 72, 1.2, 16, mats.gold);
    for (const tower of [
      { name: "North", dx: -25, w: 31, h: 74 },
      { name: "South", dx: 22, w: 29, h: 61 }
    ]) {
      const baseY = 52;
      box("The Signature " + tower.name + " tower", p.x + tower.dx, baseY + tower.h / 2, p.z, tower.w, tower.h, 31, mats.blueGlass);
      for (const side of [-1, 1]) {
        box("The Signature " + tower.name + " gold fin", p.x + tower.dx + side * (tower.w / 2 - 1.5), baseY + tower.h / 2, p.z - 15.8, 1.1, tower.h * 0.98, 0.35, mats.gold);
      }
      for (const level of [0.25, 0.5, 0.75]) {
        box("The Signature " + tower.name + " floor band", p.x + tower.dx, baseY + tower.h * level, p.z - 15.7, tower.w + 0.25, 0.12, 0.25, mats.white);
      }
      box("The Signature " + tower.name + " roof crown", p.x + tower.dx, baseY + tower.h + 0.8, p.z, tower.w + 1.2, 1.6, 32, mats.pale);
    }
  }

  // Accra Mall: broad retail frontage, glass shop bays, a visible entrance,
  // roof skylights and a proper forecourt within the existing mall footprint.
  {
    const p = at("accra-mall");
    box("Accra Mall retail volume", p.x, 9, p.z, 190, 18, 188, mats.concrete);
    const frontZ = p.z + 101;
    box("Accra Mall continuous glazed frontage", p.x, 7.5, frontZ, 174, 13, 0.65, mats.blueGlass);
    box("Accra Mall main entrance portal", p.x, 8.5, frontZ + 1.1, 30, 15, 1.2, mats.pale);
    box("Accra Mall entrance glass doors", p.x, 6.2, frontZ + 1.85, 20, 8.2, 0.18, mats.glass);
    box("Accra Mall red identity sign", p.x, 17.2, frontZ + 1.3, 46, 3.4, 0.6, mats.red);
    for (let bay = 0; bay < 5; bay++) {
      const x = p.x - 62 + bay * 31;
      box("Accra Mall shop bay " + bay, x, 6.4, frontZ + 0.65, 15.5, 9.4, 0.22, bay % 2 ? mats.glass : mats.blueGlass);
      box("Accra Mall shop canopy " + bay, x, 12, frontZ + 1.25, 16.5, 0.42, 1.5, mats.pale);
    }
    for (let i = 0; i < 3; i++) {
      box("Accra Mall roof skylight " + i, p.x - 60 + i * 30, 19.1, p.z - 28, 18, 0.55, 24, mats.blueGlass);
    }
    box("Accra Mall parking forecourt", p.x, 0.035, p.z + 126, 190, 0.08, 34, mats.concrete);
  }

  // Kotoka International Airport: long terminal concourse, repeated glazed gates,
  // departure canopy, air-traffic control tower and apron-side service wing.
  {
    const p = at("kotoka-airport");
    // Compact runway and apron-side taxi strip. These are stylised gameplay
    // surfaces contained by the registered airport footprint, not surveyed
    // runway bearings, dimensions or operational airport data.
    box("Kotoka runway asphalt", p.x, 0.035, p.z - 55, 390, 0.07, 26, mats.dark);
    box("Kotoka runway centreline", p.x, 0.078, p.z - 55, 350, 0.018, 0.28, mats.white);
    for (const side of [-1, 1]) {
      box("Kotoka runway threshold bar " + side, p.x + side * 177, 0.08, p.z - 55, 1.2, 0.02, 18, mats.white);
      for (let mark = 0; mark < 6; mark++) {
        box("Kotoka runway threshold marking " + side + " " + mark, p.x + side * (148 + mark * 4.2), 0.082, p.z - 55, 2.4, 0.02, 0.65, mats.white);
      }
    }
    box("Kotoka runway designation west", p.x - 158, 0.085, p.z - 55, 9, 0.02, 3.2, mats.white);
    box("Kotoka runway designation east", p.x + 158, 0.085, p.z - 55, 9, 0.02, 3.2, mats.white);
    box("Kotoka terminal main building", p.x, 8, p.z + 8, 390, 16, 96, mats.concrete);
    box("Kotoka terminal main concourse", p.x, 13, p.z + 18, 370, 10, 38, mats.pale);
    box("Kotoka terminal glass curtain wall", p.x, 10.5, p.z + 38, 350, 7, 0.5, mats.blueGlass);
    box("Kotoka terminal departure roof", p.x, 19, p.z + 16, 390, 1.6, 48, mats.roof);
    box("Kotoka terminal landside canopy", p.x, 7.7, p.z + 52, 340, 1, 18, mats.white);
    for (let bay = 0; bay < 7; bay++) {
      const x = p.x - 144 + bay * 48;
      box("Kotoka terminal gate mullion " + bay, x, 10.5, p.z + 38.35, 0.35, 7.2, 0.18, mats.pale);
    }
    box("Kotoka terminal east pier", p.x + 190, 8, p.z - 18, 110, 14, 34, mats.concrete);
    box("Kotoka terminal west pier", p.x - 190, 8, p.z - 18, 110, 14, 34, mats.concrete);
    box("Kotoka air traffic control tower shaft", p.x + 220, 20, p.z - 62, 9, 38, 9, mats.pale);
    box("Kotoka air traffic control glass cab", p.x + 220, 40, p.z - 62, 15, 5, 15, mats.blueGlass);
    box("Kotoka air traffic control roof", p.x + 220, 43, p.z - 62, 17, 0.8, 17, mats.roof);
  }

  // Accra Sports Stadium: open oval playing field, red athletics ring,
  // four seating stands and a segmented roof rim.
  {
    const p = at("accra-sports-stadium");
    cylinder("Accra Sports Stadium athletics outer ring", p.x, 0.18, p.z, 186, 0.28, mats.track);
    cylinder("Accra Sports Stadium pitch base", p.x, 0.24, p.z, 132, 0.2, mats.grass);
    box("Accra Sports Stadium pitch marking", p.x, 0.38, p.z, 82, 0.035, 48, mats.white);
    const stands = [
      { name: "North", dx: 0, dz: -61, yaw: 0, w: 136, d: 20 },
      { name: "South", dx: 0, dz: 61, yaw: 0, w: 136, d: 20 },
      { name: "East", dx: 75, dz: 0, yaw: 90, w: 20, d: 110 },
      { name: "West", dx: -75, dz: 0, yaw: 90, w: 20, d: 110 }
    ];
    for (const stand of stands) {
      box("Accra Sports Stadium " + stand.name + " grandstand", p.x + stand.dx, 9, p.z + stand.dz, stand.w, 18, stand.d, mats.concrete, stand.yaw);
      box("Accra Sports Stadium " + stand.name + " roof", p.x + stand.dx, 18.8, p.z + stand.dz, stand.w + 4, 1.2, stand.d + 5, mats.roof, stand.yaw);
    }
  }

  // University of Ghana, Legon: a compact but recognisable campus core.
  // The Main Hall remains the visual anchor; the surrounding library, lecture
  // hall, academic block, residences, student centre and formal gate make this
  // read as a university campus rather than a single isolated monument.
  {
    const p = at("university-of-ghana");
    // Main Hall: warm masonry, red roof and the distinctive clock tower.
    box("University of Ghana Main Hall main block", p.x, 10, p.z, 68, 20, 40, mats.stone);
    box("University of Ghana Main Hall front portico", p.x, 11, p.z + 21, 72, 22, 2.2, mats.stone);
    box("University of Ghana Main Hall red hipped roof", p.x, 21, p.z, 75, 2.2, 44, mats.red);
    box("University of Ghana Main Hall clock tower", p.x, 34, p.z - 15, 14, 24, 14, mats.pale);
    box("University of Ghana Main Hall clock face", p.x, 42, p.z - 22.3, 5.4, 5.4, 0.35, mats.dark);
    sphere("University of Ghana Main Hall clock dial", p.x, 42, p.z - 22.55, 4.4, 4.4, 0.18, mats.white);
    box("University of Ghana Main Hall clock hand vertical", p.x, 42, p.z - 22.72, 0.18, 3.1, 0.08, mats.dark);
    box("University of Ghana Main Hall clock hand horizontal", p.x + 0.75, 42, p.z - 22.74, 1.6, 0.18, 0.08, mats.dark);
    for (const side of [-1, 1]) {
      box("University of Ghana Main Hall entrance wing", p.x + side * 49, 6.5, p.z + 5, 29, 13, 27, mats.stone);
      box("University of Ghana Main Hall entrance wing roof", p.x + side * 49, 13.2, p.z + 5, 31, 0.8, 29, mats.red);
    }

    // Campus academic buildings are deliberately varied in massing and roofline.
    const libraryX = p.x - 68, lectureX = p.x + 68, northZ = p.z - 30;
    box("University of Ghana Balme Library academic wing", libraryX, 7, northZ, 42, 14, 36, mats.pale);
    box("University of Ghana Balme Library roof", libraryX, 14.4, northZ, 45, 1.1, 39, mats.roof);
    box("University of Ghana Balme Library entrance canopy", libraryX, 8.5, northZ + 19, 20, 0.7, 5, mats.gold);
    for (let bay = 0; bay < 4; bay++) {
      box("University of Ghana Balme Library window bay " + bay, libraryX - 14 + bay * 9.2, 7.5, northZ + 18.4, 5.2, 7.2, 0.25, mats.glass);
    }
    box("University of Ghana lecture theatre", lectureX, 6.5, northZ, 42, 13, 36, mats.stone);
    box("University of Ghana lecture theatre roof", lectureX, 13.3, northZ, 45, 0.9, 39, mats.red);
    box("University of Ghana lecture theatre glazed frontage", lectureX, 6.2, northZ + 18.3, 30, 7.2, 0.25, mats.blueGlass);
    box("University of Ghana north academic block", p.x, 5.5, p.z - 59, 72, 11, 16, mats.pale);
    box("University of Ghana north academic block roof", p.x, 11.3, p.z - 59, 75, 0.8, 18, mats.roof);
    for (let bay = 0; bay < 5; bay++) {
      box("University of Ghana academic block window " + bay, p.x - 28 + bay * 14, 6.2, p.z - 50.7, 7, 5.5, 0.22, mats.glass);
    }

    // Student centre and two compact residence blocks complete the campus core.
    box("University of Ghana student centre", p.x, 5.5, p.z + 50, 62, 11, 22, mats.green);
    box("University of Ghana student centre roof", p.x, 11.3, p.z + 50, 65, 0.8, 25, mats.gold);
    for (const side of [-1, 1]) {
      const residenceX = p.x + side * 72;
      box("University of Ghana student residence " + side, residenceX, 7.5, p.z + 42, 30, 15, 34, mats.pale);
      box("University of Ghana student residence roof " + side, residenceX, 15.3, p.z + 42, 32, 0.9, 36, mats.red);
      for (let floor = 0; floor < 3; floor++) for (let bay = 0; bay < 2; bay++) {
        box("University of Ghana residence window " + side + " " + floor + " " + bay,
          residenceX - 7 + bay * 14, 4.2 + floor * 4.2, p.z + 59.2, 5.4, 2.1, 0.22, mats.glass);
      }
    }

    // Formal approach, campus sign and pedestrian forecourt.
    box("University of Ghana central campus forecourt", p.x, 0.06, p.z + 31, 42, 0.12, 18, mats.concrete);
    box("University of Ghana campus approach walkway", p.x, 0.07, p.z + 48, 7, 0.14, 22, mats.pale);
    for (const side of [-1, 1]) {
      box("University of Ghana main gate pier " + side, p.x + side * 39, 4.2, p.z + 65, 3.2, 8.4, 3.2, mats.stone);
      box("University of Ghana main gate cap " + side, p.x + side * 39, 8.7, p.z + 65, 4.2, 0.8, 4.2, mats.gold);
      cylinder("University of Ghana campus flagpole " + side, p.x + side * 28, 5.5, p.z + 59, 0.22, 11, mats.pale);
    }
    box("University of Ghana campus identity sign", p.x, 6.3, p.z + 65, 27, 3.2, 0.7, mats.green);
    box("University of Ghana campus sign gold header", p.x, 8.1, p.z + 65, 27, 0.35, 0.8, mats.gold);
    // Small landscaped beds and shade trees keep the central walkways human-scaled.
    for (const side of [-1, 1]) {
      box("University of Ghana courtyard garden bed " + side, p.x + side * 22, 0.16, p.z + 30, 8, 0.32, 5, mats.grass);
      cylinder("University of Ghana courtyard tree trunk " + side, p.x + side * 22, 2.3, p.z + 30, 0.9, 4.6, mats.roof);
      sphere("University of Ghana courtyard tree canopy " + side, p.x + side * 22, 5.2, p.z + 30, 5.5, 5.5, 5.5, mats.green);
    }
  }

  // Kwame Nkrumah Memorial Park: circular reflecting pool, dark mausoleum dome,
  // gold star and a strong vertical memorial feature at the centre.
  {
    const p = at("kwame-nkrumah-memorial");
    cylinder("Kwame Nkrumah Memorial reflecting pool", p.x, 0.12, p.z, 108, 0.22, mats.water);
    cylinder("Kwame Nkrumah Memorial stone plinth", p.x, 0.9, p.z, 70, 1.4, mats.stone);
    sphere("Kwame Nkrumah Memorial mausoleum dome", p.x, 9, p.z, 26, 14, 23, mats.dark);
    box("Kwame Nkrumah Memorial central tower", p.x, 17, p.z - 8, 7, 22, 7, mats.green);
    cylinder("Kwame Nkrumah Memorial gold star base", p.x, 30, p.z - 8, 5, 1, mats.gold);
    box("Kwame Nkrumah Memorial entrance marker", p.x, 7, p.z - 54, 3, 14, 3, mats.gold);

  }

  // National Theatre: its signature clustered sculptural roof shells,
  // raised entrance deck and broad glazed lobby.
  {
    const p = at("national-theatre");
    box("National Theatre entrance podium", p.x, 3, p.z + 28, 112, 6, 70, mats.pale);
    sphere("National Theatre west shell", p.x - 27, 14, p.z - 4, 42, 22, 36, mats.white);
    sphere("National Theatre central shell", p.x + 2, 18, p.z - 8, 46, 27, 39, mats.pale);
    sphere("National Theatre east shell", p.x + 34, 13, p.z + 8, 35, 20, 31, mats.white);
    box("National Theatre glazed lobby", p.x, 6.2, p.z + 62, 72, 8.8, 0.5, mats.blueGlass);
    box("National Theatre gold entrance canopy", p.x, 11, p.z + 68, 82, 0.9, 9, mats.gold);
  }

  // Black Star Square / Independence Square: a broad ceremonial plaza with
  // the Independence Arch on the seaward edge, Black Star Gate, parade stands,
  // flagpoles and the Unknown Soldier memorial. One registered site prevents
  // duplicate footprints for the monuments within the same complex.
  {
    const p = at("black-star-square");
    box("Black Star Square ceremonial parade ground", p.x, 0.08, p.z, 250, 0.16, 230, mats.pale);
    box("Black Star Square west grandstand", p.x - 112, 4.5, p.z, 22, 9, 190, mats.stone);
    box("Black Star Square east grandstand", p.x + 112, 4.5, p.z, 22, 9, 190, mats.stone);
    box("Black Star Square north grandstand", p.x, 4.5, p.z + 100, 205, 9, 20, mats.stone);
    box("Black Star Square south grandstand", p.x, 4.5, p.z - 100, 205, 9, 20, mats.stone);
    for (const tier of [0, 1, 2]) {
      box("Black Star Square west seating tier", p.x - 112, 2.2 + tier * 1.8, p.z - 54 + tier * 2, 23, 0.55, 100 - tier * 4, mats.pale);
      box("Black Star Square east seating tier", p.x + 112, 2.2 + tier * 1.8, p.z - 54 + tier * 2, 23, 0.55, 100 - tier * 4, mats.pale);
    }
    for (const side of [-1, 1]) cylinder("Black Star Square flagpole", p.x + side * 72, 8, p.z + 18, 0.22, 16, mats.white);
    const archZ = p.z - 108;
    box("Independence Arch west pier", p.x - 37, 9, archZ, 12, 18, 9, mats.pale);
    box("Independence Arch east pier", p.x + 37, 9, archZ, 12, 18, 9, mats.pale);
    box("Independence Arch main lintel", p.x, 18, archZ, 86, 5, 10, mats.pale);
    box("Independence Arch upper parapet", p.x, 21.2, archZ, 91, 1.2, 10.5, mats.stone);
    box("Independence Arch inscription panel", p.x, 16.2, archZ - 5.2, 35, 2.2, 0.35, mats.dark);
    cylinder("Independence Arch black star mount", p.x, 24, archZ, 4.2, 1.4, mats.dark);
    const gateZ = p.z + 108;
    box("Black Star Gate west pier", p.x - 27, 7, gateZ, 9, 14, 8, mats.stone);
    box("Black Star Gate east pier", p.x + 27, 7, gateZ, 9, 14, 8, mats.stone);
    box("Black Star Gate crossbeam", p.x, 14, gateZ, 67, 4, 9, mats.pale);
    box("Black Star Gate inscription", p.x, 15.2, gateZ - 4.7, 38, 1.8, 0.3, mats.dark);
    cylinder("Black Star Gate star mount", p.x, 18.5, gateZ, 4.8, 1.5, mats.dark);
    box("Unknown Soldier memorial plinth", p.x, 1.4, p.z + 24, 13, 2.8, 13, mats.stone);
    box("Unknown Soldier memorial figure body", p.x, 4.2, p.z + 24, 2.1, 3.2, 1.3, mats.dark);
    sphere("Unknown Soldier memorial figure head", p.x, 6.2, p.z + 24, 1.25, 1.25, 1.25, mats.dark);
    box("Black Star Square parade approach", p.x, 0.04, p.z - 132, 210, 0.08, 18, mats.concrete);
  }

  // Jamestown Lighthouse: red-and-white coastal navigation tower, lantern room,
  // gallery, keeper's base and adjoining low fort wall.
  {
    const p = at("jamestown-lighthouse");
    cylinder("Jamestown Lighthouse stone base", p.x, 1.4, p.z, 14, 2.8, mats.stone);
    cylinder("Jamestown Lighthouse white lower shaft", p.x, 8, p.z, 10.5, 11, mats.white);
    cylinder("Jamestown Lighthouse red band", p.x, 14.2, p.z, 10.8, 1.2, mats.red);
    cylinder("Jamestown Lighthouse white upper shaft", p.x, 19.5, p.z, 9.2, 9.5, mats.white);
    cylinder("Jamestown Lighthouse red gallery", p.x, 25, p.z, 13.5, 1.1, mats.red);
    cylinder("Jamestown Lighthouse lantern room", p.x, 28, p.z, 8.4, 4.8, mats.dark);
    cylinder("Jamestown Lighthouse lantern roof", p.x, 30.8, p.z, 10.2, 1, mats.red);
    sphere("Jamestown Lighthouse roof cap", p.x, 31.7, p.z, 2.2, 1.4, 2.2, mats.red);
    for (const side of [-1, 1]) {
      box("Jamestown Lighthouse keeper window", p.x + side * 5.3, 7.5, p.z + 0.2, 0.35, 1.6, 1.1, mats.dark);
      box("Jamestown Lighthouse gallery rail", p.x + side * 6.6, 25.8, p.z, 0.2, 0.9, 10, mats.white);
    }
    box("Jamestown Lighthouse keeper cottage", p.x + 18, 3.2, p.z + 8, 20, 6.4, 15, mats.pale);
    box("Jamestown Lighthouse cottage roof", p.x + 18, 6.8, p.z + 8, 21, 0.8, 16, mats.red);
    box("Jamestown Lighthouse fort wall", p.x, 1.4, p.z - 22, 58, 2.8, 1.2, mats.stone);
  }

  // Osu Castle / Christiansborg Castle: a low coastal fort compound with pale
  // masonry wings, a central courtyard, corner bastions and red roof lines.
  {
    const p = at("osu-castle");
    box("Osu Castle central courtyard", p.x, 0.12, p.z, 112, 0.24, 82, mats.pale);
    box("Osu Castle north wing", p.x, 7, p.z + 37, 92, 14, 18, mats.white);
    box("Osu Castle west wing", p.x - 46, 6.5, p.z, 18, 13, 72, mats.white);
    box("Osu Castle east wing", p.x + 46, 6.5, p.z, 18, 13, 72, mats.white);
    box("Osu Castle south sea-facing wall", p.x, 5.5, p.z - 37, 92, 11, 12, mats.pale);
    box("Osu Castle north roof", p.x, 14.5, p.z + 37, 96, 1.1, 21, mats.red);
    box("Osu Castle west roof", p.x - 46, 13.5, p.z, 21, 1.1, 76, mats.red);
    box("Osu Castle east roof", p.x + 46, 13.5, p.z, 21, 1.1, 76, mats.red);
    for (const dx of [-46, 46]) for (const dz of [-34, 37]) {
      cylinder("Osu Castle corner bastion", p.x + dx, 7, p.z + dz, 10, 14, mats.stone);
      cylinder("Osu Castle bastion roof", p.x + dx, 14.4, p.z + dz, 11, 1.2, mats.red);
    }
    box("Osu Castle main entrance", p.x, 4.5, p.z + 48, 18, 9, 2.2, mats.stone);
    box("Osu Castle entrance lintel", p.x, 9.5, p.z + 48, 23, 1.1, 3, mats.white);
    box("Osu Castle seafront parapet", p.x, 2.4, p.z - 46, 110, 0.8, 2, mats.stone);
  }


  // Accra Arts Centre: a walkable open-air craft market beside the Kwame
  // Nkrumah Memorial Park, with low pavilions, timber stalls and kente canopies.
  {
    const p = at("accra-arts-centre");
    box("Accra Arts Centre market courtyard", p.x, 0.05, p.z, 170, 0.1, 118, mats.concrete);
    box("Accra Arts Centre north market pavilion", p.x, 3.2, p.z + 43, 58, 6.4, 17, mats.stone);
    box("Accra Arts Centre north pavilion roof", p.x, 6.6, p.z + 43, 62, 0.7, 21, mats.red);
    box("Accra Arts Centre east craft pavilion", p.x + 63, 2.8, p.z, 28, 5.6, 65, mats.pale);
    box("Accra Arts Centre east pavilion roof", p.x + 63, 5.8, p.z, 32, 0.65, 70, mats.green);
    box("Accra Arts Centre west craft pavilion", p.x - 63, 2.8, p.z, 28, 5.6, 65, mats.pale);
    box("Accra Arts Centre west pavilion roof", p.x - 63, 5.8, p.z, 32, 0.65, 70, mats.gold);
    box("Accra Arts Centre central craft hall", p.x, 3.2, p.z - 35, 48, 6.4, 24, mats.stone);
    box("Accra Arts Centre central hall roof", p.x, 6.7, p.z - 35, 52, 0.7, 28, mats.red);
    for (let i = 0; i < 5; i++) {
      const x = p.x - 40 + i * 20;
      box("Accra Arts Centre kente stall counter", x, 1.1, p.z + 4, 12, 2.2, 7, i % 2 ? mats.gold : mats.red);
      box("Accra Arts Centre kente stall canopy", x, 3.3, p.z + 4, 14, 0.35, 9, i % 2 ? mats.green : mats.gold);
      box("Accra Arts Centre craft display", x, 2.35, p.z + 0.2, 5, 0.8, 0.55, mats.dark);
    }
    for (let i = 0; i < 4; i++) {
      const x = p.x - 48 + i * 32;
      cylinder("Accra Arts Centre carved sculpture plinth", x, 0.7, p.z - 12, 3.2, 1.4, mats.stone);
      sphere("Accra Arts Centre carved sculpture", x, 2.2, p.z - 12, 1.8, 2.2, 1.1, mats.dark);
    }
    box("Accra Arts Centre entrance sign", p.x, 4.5, p.z + 62, 35, 2.4, 0.6, mats.green);
    box("Accra Arts Centre entrance sign gold trim", p.x, 5.75, p.z + 62, 36, 0.14, 0.72, mats.gold);
  }

  // Audit the actual primitive bounds generated above, including rotated boxes,
  // against the single-source world footprints before the scene is accepted.
  if (modelBounds.size !== GREATER_ACCRA_LANDMARK_FOOTPRINTS.length) {
    throw new Error("Landmark model audit did not build geometry for every registered footprint.");
  }
  for (const [id, bounds] of modelBounds) {
    const registered = footprint.get(id);
    if (!registered ||
      bounds.minX < registered.minX - 0.5 || bounds.maxX > registered.maxX + 0.5 ||
      bounds.minZ < registered.minZ - 0.5 || bounds.maxZ > registered.maxZ + 0.5) {
      throw new Error("Landmark model exceeds its registered footprint: " + id + " " + JSON.stringify(bounds));
    }
  }
}
