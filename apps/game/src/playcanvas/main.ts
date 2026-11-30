import {
  AppBase, AppOptions, CameraComponentSystem, LightComponentSystem, RenderComponentSystem,
  basisInitialize, meshoptInitialize,
  AnimComponentSystem, ContainerHandler, TextureHandler, Asset, Color, StandardMaterial,
  createGraphicsDevice, DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2, FILLMODE_FILL_WINDOW,
  RESOLUTION_AUTO, Entity
} from "playcanvas";
import "./style.css";
import { createGreaterAccraWorld } from "./world";
import { createAmbientLife } from "./ambientLife";
import { GREATER_ACCRA_COASTLINE, GREATER_ACCRA_REGION_ANCHORS, GREATER_ACCRA_ROAD_PATHS } from "../world/greaterAccraLayout";
import { GREATER_ACCRA_LANDMARK_FOOTPRINTS } from "../world/greaterAccraLandmarkData";
import { attachGreaterAccraWorldMap } from "./worldMapHud";
import { loadCloudWorldSave, parseAkwantuoWorldSave, readLocalWorldSave, writeCloudWorldSave, writeLocalWorldSave } from "./worldPersistence";
import { getAkwantuoSession, signInAkwantuo, signOutAkwantuo, signUpAkwantuo } from "../services/supabase";

const canvas = document.querySelector<HTMLCanvasElement>("#application")!;
const loading = document.querySelector<HTMLElement>("#loading");
const loadingMessage = document.querySelector<HTMLElement>("#loading-message");
const status = document.querySelector<HTMLElement>("#world-status");
const objective = document.querySelector<HTMLElement>("#objective");
const hint = document.querySelector<HTMLElement>("#hint");
const interactButton = document.querySelector<HTMLButtonElement>("#interact");
const jumpButton = document.querySelector<HTMLButtonElement>("#jump");
const contextLabel = document.querySelector<HTMLElement>("#context-label");
const healthFill = document.querySelector<HTMLElement>("#health-fill");
const healthValue = document.querySelector<HTMLElement>("#health-value");
const exitButton = document.querySelector<HTMLButtonElement>("#exit");
const vehicleControls = document.querySelector<HTMLElement>("#vehicle-controls");
const accelerateButton = document.querySelector<HTMLButtonElement>("#accelerate");
const reverseButton = document.querySelector<HTMLButtonElement>("#reverse");
const vehicleStick = document.querySelector<HTMLElement>("#vehicle-stick");
const vehicleStickKnob = document.querySelector<HTMLElement>("#vehicle-stick-knob");
const touchUi = document.querySelector<HTMLElement>(".touch-ui");
const stick = document.querySelector<HTMLElement>("#stick");
const stickKnob = document.querySelector<HTMLElement>("#stick-knob");
const notice = document.querySelector<HTMLElement>("#notice");
const accountButton = document.querySelector<HTMLButtonElement>("#account-button");
const accountPanel = document.querySelector<HTMLElement>("#account-panel");
const accountForm = document.querySelector<HTMLFormElement>("#account-form");
const accountClose = document.querySelector<HTMLButtonElement>("#account-close");
const accountSignIn = document.querySelector<HTMLButtonElement>("#account-signin");
const accountSignUp = document.querySelector<HTMLButtonElement>("#account-signup");
const accountSignOut = document.querySelector<HTMLButtonElement>("#account-signout");
const accountStatus = document.querySelector<HTMLElement>("#account-status");
const accountEmail = document.querySelector<HTMLInputElement>("#account-email");
const accountPassword = document.querySelector<HTMLInputElement>("#account-password");
const accountDisplayName = document.querySelector<HTMLInputElement>("#account-display-name");
const minimap = document.querySelector<HTMLCanvasElement>("#minimap");
const minimapContext = minimap?.getContext("2d") ?? null;

if (!canvas) throw new Error("AKWANTUO PlayCanvas canvas is missing.");

let playerHasTakenControl = false;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const showNotice = (message: string) => {
  if (!notice) return;
  notice.textContent = message;
  notice.classList.add("show");
  window.setTimeout(() => notice.classList.remove("show"), 1700);
};


const mat = (r: number, g: number, b: number) => {
  const material = new StandardMaterial();
  material.diffuse = new Color(r, g, b);
  material.specular = new Color(0.04, 0.04, 0.04);
  material.update();
  return material;
};

async function boot() {
  // The external sports-car GLB uses compressed geometry and textures.
  meshoptInitialize({ url: "https://cdn.jsdelivr.net/npm/meshoptimizer@1.0.1/meshopt_decoder.mjs" });
  basisInitialize({
    glueUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.js",
    wasmUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.wasm",
    fallbackUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.js",
    numWorkers: 1
  });
  loadingMessage && (loadingMessage.textContent = "Starting WebGL / WebGPU renderer…");
  const device = await createGraphicsDevice(canvas, { deviceTypes: [DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2] });
  // Conservative default for older iPhones. Desktop can use a higher cap.
  device.maxPixelRatio = Math.min(window.devicePixelRatio || 1, window.matchMedia("(pointer: coarse)").matches ? 1.25 : 1.6);

  const options = new AppOptions();
  options.graphicsDevice = device;
  options.componentSystems = [RenderComponentSystem, CameraComponentSystem, LightComponentSystem, AnimComponentSystem];
  options.resourceHandlers = [ContainerHandler, TextureHandler];
  const app = new AppBase(canvas);
  app.init(options);
  app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
  app.setCanvasResolution(RESOLUTION_AUTO);
  app.scene.ambientLight = new Color(0.48, 0.49, 0.46);
  // Warm Accra daylight with a soft ambient fill, avoiding harsh flat lighting.
  app.start();

  // Start downloading the unchanged player GLB immediately, in parallel with
  // world construction. Parsing/instantiation remains asynchronous below.
  const playerAssetPromise = new Promise<Asset>((resolve, reject) => {
    app.assets.loadFromUrl("/assets/characters/generated/player.glb", "container", (error, asset) => {
      if (error || !asset?.resource) reject(error ?? new Error("Player GLB returned no container resource."));
      else resolve(asset);
    });
  });

  const addBox = (name: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, material: StandardMaterial, blocker = false) => {
    const entity = new Entity(name);
    entity.addComponent("render", { type: "box", material, castShadows: true, receiveShadows: true });
    entity.setPosition(x, y, z);
    entity.setLocalScale(sx, sy, sz);
    app.root.addChild(entity);
    if (blocker) blockers.push({ x, z, hx: sx * 0.52, hz: sz * 0.52, yaw: 0 });
    return entity;
  };
  const addPlane = (name: string, x: number, y: number, z: number, sx: number, sz: number, material: StandardMaterial) => {
    const entity = new Entity(name);
    entity.addComponent("render", { type: "plane", material });
    entity.setPosition(x, y, z);
    entity.setLocalScale(sx, 1, sz);
    app.root.addChild(entity);
    return entity;
  };
  const addCylinder = (name: string, x: number, y: number, z: number, radius: number, height: number, material: StandardMaterial) => {
    const entity = new Entity(name);
    entity.addComponent("render", { type: "cylinder", material });
    entity.setPosition(x, y, z);
    entity.setLocalScale(radius * 2, height, radius * 2);
    app.root.addChild(entity);
    return entity;
  };

  const materials = {
    soil: mat(0.48, 0.38, 0.25), grass: mat(0.22, 0.34, 0.22), road: mat(0.105, 0.12, 0.12),
    lane: mat(0.88, 0.78, 0.53), kerb: mat(0.69, 0.66, 0.57), sand: mat(0.78, 0.68, 0.48),
    sea: mat(0.045, 0.25, 0.34), white: mat(0.85, 0.83, 0.75), gold: mat(0.78, 0.52, 0.19),
    green: mat(0.12, 0.31, 0.22), red: mat(0.55, 0.16, 0.12), blue: mat(0.12, 0.28, 0.42),
    concrete: mat(0.55, 0.53, 0.47), glass: mat(0.16, 0.29, 0.31), roof: mat(0.28, 0.20, 0.16),
    tyre: mat(0.025, 0.03, 0.03), vehicle: mat(0.78, 0.67, 0.34)
  };

  loadingMessage && (loadingMessage.textContent = "Building Greater Accra roads, districts and coastline…");
  const world = createGreaterAccraWorld(app);
  const upgradeAmbientPedestrians = createAmbientLife(app);
  const blockers = world.blockers;

  loadingMessage && (loadingMessage.textContent = "Preparing the player and vehicle…");
  const player = new Entity("Player");
  player.setPosition(world.spawn.x, 0, world.spawn.z);
  app.root.addChild(player);

  // Load the rigged player through PlayCanvas' supported URL loader. Keep the
  // rendered character as a direct scene child (not a child of the movement
  // controller) so imported GLB root transforms cannot hide or offset it.
  let playerCharacter: Entity | null = null;
  let playerAnimationNames = { idle: "", walk: "", run: "" };
  let activePlayerAnimation = "";
  document.documentElement.dataset.akwantuoPlayerModel = "loading";

  const markPlayerUnavailable = (reason: string, error?: unknown) => {
    document.documentElement.dataset.akwantuoPlayerModel = "3d-unavailable";
    console.error("[AKWANTUO] Player GLB unavailable:", reason, error ?? "");
    showNotice("3D player failed to load");
  };

  void playerAssetPromise.then((loadedAsset) => {
    const container = loadedAsset.resource as any;
    try {
      if (!Array.isArray(container.renders) || container.renders.length === 0) {
        throw new Error("The GLB container has no render assets.");
      }
      // Upgrade the six ambient pedestrians with the same rigged Ghanaian
      // character asset; their lightweight route controllers remain unchanged.
      upgradeAmbientPedestrians(container);

      const character = container.instantiateRenderEntity({ castShadows: true });
      character.name = "AKWANTUO Ghanaian 3D player";
      character.enabled = true;
      character.setPosition(world.spawn.x, 0, world.spawn.z);
      character.setLocalScale(0.92, 0.92, 0.92);
      app.root.addChild(character);
      character.syncHierarchy();

      let renderMeshCount = 0;
      const enableImportedMeshes = (node: any) => {
        node.enabled = true;
        for (const mesh of node.render?.meshInstances ?? []) {
          mesh.visible = true;
          renderMeshCount++;
        }
        for (const child of node.children ?? []) enableImportedMeshes(child);
      };
      enableImportedMeshes(character);
      if (renderMeshCount === 0) {
        character.destroy();
        throw new Error("The GLB produced no render mesh instances.");
      }

      playerCharacter = character;
      document.documentElement.dataset.akwantuoPlayerModel = "3d-visible";
      console.info("[AKWANTUO] Player render entity attached to scene", {
        renderAssets: container.renders.length,
        renderMeshCount,
        position: character.getPosition().toString()
      });

      // Animation is optional for visibility: never hide/destroy the mesh if
      // a clip or animation component cannot be bound.
      try {
        const animationAssets = Array.isArray(container.animations) ? container.animations : [];
        character.addComponent("anim", { activate: true });
        const names: string[] = [];
        for (const animationAsset of animationAssets) {
          const track = animationAsset?.resource;
          const clipName = track?.name || animationAsset?.name;
          if (!track || !clipName) continue;
          character.anim.assignAnimation(clipName, track);
          names.push(clipName);
        }
        const findClip = (pattern: RegExp) => names.find((name) => pattern.test(name)) || "";
        playerAnimationNames = {
          idle: findClip(/idle/i),
          walk: findClip(/walk/i),
          run: findClip(/run/i)
        };
        if (playerAnimationNames.idle) {
          character.anim.baseLayer.play(playerAnimationNames.idle);
          activePlayerAnimation = playerAnimationNames.idle;
        }
        document.documentElement.dataset.akwantuoPlayerModel =
          playerAnimationNames.idle && playerAnimationNames.walk && playerAnimationNames.run
            ? "animated-3d"
            : "3d-visible-animation-incomplete";
        console.info("[AKWANTUO] Player animation clips", names);
      } catch (animationError) {
        document.documentElement.dataset.akwantuoPlayerModel = "3d-visible-animation-error";
        console.error("[AKWANTUO] Character mesh is visible; animation setup failed", animationError);
      }
    } catch (renderError) {
      markPlayerUnavailable("The GLB loaded but could not be attached as a visible render entity.", renderError);
    }
  }).catch((loadError) => {
    markPlayerUnavailable("The GLB request or container parse failed.", loadError);
  });
  const camera = new Entity("Third person camera");
  camera.addComponent("camera", { clearColor: new Color(0.68, 0.78, 0.83), fov: 62, farClip: 260 });
  app.root.addChild(camera);
  const sun = new Entity("Ghana afternoon sun");
  sun.addComponent("light", { type: "directional", color: new Color(1, 0.82, 0.66), intensity: 1.35, castShadows: true, shadowDistance: 70, shadowResolution: 512 });
  sun.setEulerAngles(48, 32, 0);
  app.root.addChild(sun);

  const sunDiscMaterial = mat(1, 0.78, 0.43);
  sunDiscMaterial.emissive = new Color(1, 0.58, 0.22);
  sunDiscMaterial.update();
  const sunDisc = new Entity("Visible Accra sun");
  sunDisc.addComponent("render", { type: "sphere", material: sunDiscMaterial, castShadows: false, receiveShadows: false });
  sunDisc.setLocalScale(10, 10, 10);
  app.root.addChild(sunDisc);

  const moonMaterial = mat(0.78, 0.84, 0.96);
  moonMaterial.emissive = new Color(0.34, 0.4, 0.58);
  moonMaterial.update();
  const moon = new Entity("Visible night moon");
  moon.addComponent("render", { type: "sphere", material: moonMaterial, castShadows: false, receiveShadows: false });
  moon.setLocalScale(7, 7, 7);
  app.root.addChild(moon);
  const moonLight = new Entity("Accra moonlight");
  moonLight.addComponent("light", { type: "directional", color: new Color(0.48, 0.58, 0.82), intensity: 0.18, castShadows: false });
  app.root.addChild(moonLight);

  // Small, deterministic star field. Stars are disabled in daylight and follow
  // the active player/camera focus so they remain in the upper sky.
  const starMaterial = mat(0.78, 0.84, 1);
  starMaterial.emissive = new Color(0.68, 0.76, 1);
  starMaterial.update();
  const stars: Entity[] = [];
  for (let i = 0; i < 32; i++) {
    const star = new Entity("Accra night sky star");
    star.addComponent("render", { type: "sphere", material: starMaterial, castShadows: false, receiveShadows: false });
    const size = i % 7 === 0 ? 1.05 : 0.58;
    star.setLocalScale(size, size, size);
    star.enabled = false;
    app.root.addChild(star);
    stars.push(star);
  }

  // A small rain pool is reused around the player; no particles are allocated
  // during gameplay and the count stays bounded for mobile GPUs.
  const rainMaterial = mat(0.48, 0.66, 0.78);
  const rainDrops: Entity[] = [];
  for (let i = 0; i < 24; i++) {
    const drop = new Entity("Accra tropical rain streak");
    drop.addComponent("render", { type: "box", material: rainMaterial, castShadows: false, receiveShadows: false });
    drop.setLocalScale(0.035, 1.05, 0.035);
    drop.enabled = false;
    app.root.addChild(drop);
    rainDrops.push(drop);
  }

  const accraTimeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Accra", hour: "2-digit", minute: "2-digit",
    second: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date());
  const timePart = (type: string) => Number(accraTimeParts.find((part) => part.type === type)?.value ?? 0);
  let worldClock = timePart("hour") * 3600 + timePart("minute") * 60 + timePart("second");

  // Drivable sports car. Keep a lightweight fallback until the detailed GLB
  // is ready, then replace only the visual child; the vehicle controller,
  // collision footprint, enter/exit and camera remain unchanged.
  const vehicle = new Entity("AKWANTUO Sports Car");
  const vehiclePlaceholder = new Entity("Sports car loading fallback");
  vehicle.addChild(vehiclePlaceholder);
  // Do not show box/cylinder stand-ins: the drivable vehicle visual is the imported sports-car GLB.
  vehiclePlaceholder.enabled = true;
  const vehicleBody = new Entity("Fallback sports car body");
  vehicleBody.addComponent("render", { type: "box", material: materials.vehicle, castShadows: true, receiveShadows: true });
  vehicleBody.setLocalScale(2.06, 0.62, 4.6);
  vehicleBody.setLocalPosition(0, 0.64, 0);
  vehiclePlaceholder.addChild(vehicleBody);
  const fallbackCabin = new Entity("Fallback sports car cabin");
  fallbackCabin.addComponent("render", { type: "box", material: materials.glass });
  fallbackCabin.setLocalScale(1.55, 0.56, 1.8);
  fallbackCabin.setLocalPosition(0, 1.17, -0.12);
  vehiclePlaceholder.addChild(fallbackCabin);
  for (const x of [-0.94, 0.94]) for (const z of [-1.48, 1.48]) {
    const wheel = new Entity("Fallback sports car wheel");
    wheel.addComponent("render", { type: "cylinder", material: materials.tyre, castShadows: true, receiveShadows: true });
    wheel.setLocalScale(0.66, 0.24, 0.66);
    wheel.setLocalEulerAngles(0, 0, 90);
    wheel.setLocalPosition(x, 0.36, z);
    vehiclePlaceholder.addChild(wheel);
  }
  vehicle.setPosition(world.taxiSpawn.x, 0, world.taxiSpawn.z);
  app.root.addChild(vehicle);

  // CC0 mid-engine supercar, LOD1 (44,632 triangles / about 1.9 MB):
  // detailed body, glass engine cover, lights, intakes, rims and brake details.
  // Fit the imported model from its measured bounds so its lowest point
  // (the tyres) rests just above the road plane instead of hovering or clipping.
  const sportsCarAssetPromise = new Promise<Asset>((resolve, reject) => {
    app.assets.loadFromUrl(
      "https://tevy.dev/models/supercar/v2/lod1.glb",
      "container",
      (error, asset) => {
        if (error || !asset?.resource) reject(error ?? new Error("Sports car GLB returned no container resource."));
        else resolve(asset);
      }
    );
  });
  void sportsCarAssetPromise.then((loadedAsset) => {
    const container = loadedAsset.resource as any;
    const sportsCar = container.instantiateRenderEntity({ castShadows: true });
    sportsCar.name = "Detailed pearl-orange mid-engine sports car";
    sportsCar.enabled = true;
    vehicle.addChild(sportsCar);
    sportsCar.syncHierarchy();

    const meshInstances: any[] = [];
    const collectMeshes = (node: any) => {
      node.enabled = true;
      for (const meshInstance of node.render?.meshInstances ?? []) {
        meshInstance.visible = true;
        meshInstances.push(meshInstance);
      }
      for (const child of node.children ?? []) collectMeshes(child);
    };
    collectMeshes(sportsCar);
    if (meshInstances.length === 0) {
      sportsCar.destroy();
      throw new Error("Sports car GLB contains no visible render meshes.");
    }

    // Mesh AABBs are measured after hierarchy sync. Center the model over the
    // vehicle controller and lift/lower it by its actual lowest mesh point.
    let minX = Number.POSITIVE_INFINITY, maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY, maxY = Number.NEGATIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY, maxZ = Number.NEGATIVE_INFINITY;
    for (const meshInstance of meshInstances) {
      const bounds = meshInstance.aabb;
      minX = Math.min(minX, bounds.getMin().x);
      minY = Math.min(minY, bounds.getMin().y);
      minZ = Math.min(minZ, bounds.getMin().z);
      maxX = Math.max(maxX, bounds.getMax().x);
      maxY = Math.max(maxY, bounds.getMax().y);
      maxZ = Math.max(maxZ, bounds.getMax().z);
    }
    const vehicleOrigin = vehicle.getPosition();
    // AABBs are world-space because the parent vehicle is already at its
    // spawn coordinates; convert the measured correction back to local space.
    sportsCar.setLocalPosition(
      vehicleOrigin.x - (minX + maxX) * 0.5,
      vehicleOrigin.y - minY + 0.035,
      vehicleOrigin.z - (minZ + maxZ) * 0.5
    );
    sportsCar.syncHierarchy();
    vehiclePlaceholder.enabled = false;
    document.documentElement.dataset.akwantuoVehicleModel = "sports-car-3d";
    console.info("[AKWANTUO] Detailed sports car loaded and grounded", {
      meshCount: meshInstances.length,
      bounds: { width: maxX - minX, height: maxY - minY, length: maxZ - minZ },
      groundClearance: 0.035
    });
  }).catch((error) => {
    document.documentElement.dataset.akwantuoVehicleModel = "fallback";
    console.error("[AKWANTUO] Sports car GLB failed to load; retaining drivable fallback.", error);
  });

  const keys = new Set<string>();
  window.addEventListener("keydown", (event) => { keys.add(event.code); if (["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(event.code)) playerHasTakenControl = true; if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(event.code)) event.preventDefault(); });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  let stickX = 0, stickY = 0, stickPointer: number | null = null;
  // Vehicle pedals and steering are held independently of the on-foot joystick.
  const vehicleInput = { accelerate: false, reverse: false };
  const bindHold = (button: HTMLButtonElement | null, key: keyof typeof vehicleInput) => {
    if (!button) return;
    const release = (event: PointerEvent) => { event.preventDefault(); vehicleInput[key] = false; button.classList.remove("pressed"); };
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      vehicleInput[key] = true;
      playerHasTakenControl = true;
      button.classList.add("pressed");
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", () => { vehicleInput[key] = false; button.classList.remove("pressed"); });
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  };
  bindHold(accelerateButton, "accelerate");
  bindHold(reverseButton, "reverse");

  // Driving has its own analog steering stick. Horizontal travel maps
  // continuously from full-left (-1) to full-right (+1).
  let vehicleStickX = 0, vehicleStickPointer: number | null = null;
  const updateVehicleStick = (event: PointerEvent) => {
    if (!vehicleStick) return;
    const rect = vehicleStick.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const radius = rect.width * 0.36;
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = dx * scale, y = dy * scale;
    vehicleStickX = Math.abs(x / radius) < 0.06 ? 0 : clamp(-x / radius, -1, 1);
    if (vehicleStickKnob) vehicleStickKnob.style.transform = `translate(${x}px,${y}px)`;
  };
  vehicleStick?.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    vehicleStickPointer = event.pointerId;
    playerHasTakenControl = true;
    vehicleStick.setPointerCapture(event.pointerId);
    updateVehicleStick(event);
  });
  vehicleStick?.addEventListener("pointermove", (event) => {
    if (event.pointerId === vehicleStickPointer) updateVehicleStick(event);
  });
  const resetVehicleStick = (event: PointerEvent) => {
    if (event.pointerId !== vehicleStickPointer) return;
    vehicleStickPointer = null;
    vehicleStickX = 0;
    if (vehicleStickKnob) vehicleStickKnob.style.transform = "";
  };
  vehicleStick?.addEventListener("pointerup", resetVehicleStick);
  vehicleStick?.addEventListener("pointercancel", resetVehicleStick);
  vehicleStick?.addEventListener("lostpointercapture", resetVehicleStick);
  let jumpRequested = false, verticalVelocity = 0, grounded = true;
  const groundHeight = 0;
  const requestJump = () => { if (!inVehicle && grounded) { jumpRequested = true; jumpButton?.classList.add("pressed"); } };
  jumpButton?.addEventListener("pointerdown", (event) => { event.preventDefault(); requestJump(); });
  jumpButton?.addEventListener("pointerup", () => jumpButton.classList.remove("pressed"));
  jumpButton?.addEventListener("pointercancel", () => jumpButton.classList.remove("pressed"));
  const updateStick = (event: PointerEvent) => {
    const rect = stick!.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const radius = rect.width * 0.36;
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = dx * scale, y = dy * scale;
    stickX = Math.abs(x / radius) < 0.12 ? 0 : -x / radius;
    stickY = Math.abs(y / radius) < 0.12 ? 0 : y / radius;
    stickKnob!.style.transform = `translate(${x}px,${y}px)`;
  };
  stick?.addEventListener("pointerdown", (event) => { playerHasTakenControl = true; stickPointer = event.pointerId; stick!.setPointerCapture(event.pointerId); updateStick(event); });
  stick?.addEventListener("pointermove", (event) => { if (event.pointerId === stickPointer) updateStick(event); });
  const resetStick = (event: PointerEvent) => { if (event.pointerId !== stickPointer) return; stickPointer = null; stickX = stickY = 0; stickKnob!.style.transform = ""; };
  stick?.addEventListener("pointerup", resetStick); stick?.addEventListener("pointercancel", resetStick); stick?.addEventListener("lostpointercapture", resetStick);

  let cameraYaw = 0, cameraPitch = 13, dragPointer: number | null = null, lastX = 0, lastY = 0;
  canvas.addEventListener("pointerdown", (event) => { dragPointer = event.pointerId; lastX = event.clientX; lastY = event.clientY; });
  window.addEventListener("pointermove", (event) => { if (dragPointer !== event.pointerId) return; cameraYaw -= (event.clientX - lastX) * 0.22; cameraPitch = clamp(cameraPitch + (event.clientY - lastY) * 0.12, -2, 30); lastX = event.clientX; lastY = event.clientY; });
  window.addEventListener("pointerup", (event) => { if (dragPointer === event.pointerId) dragPointer = null; });

  const walkSpeed = 4.6, sprintSpeed = 8.2;
  let inVehicle = false, vehicleSpeed = 0, vehicleYaw = 0;
  const firstJourneyDestination = { x: 2260, z: -2380, radius: 65 };
  let firstJourneyComplete = false;
  const worldMapHud = attachGreaterAccraWorldMap({
    roads: GREATER_ACCRA_ROAD_PATHS,
    coastline: GREATER_ACCRA_COASTLINE,
    regions: GREATER_ACCRA_REGION_ANCHORS,
    landmarks: GREATER_ACCRA_LANDMARK_FOOTPRINTS,
    getPlayerPosition: () => inVehicle ? vehicle.getPosition() : player.getPosition(),
    getPlayerHeading: () => inVehicle ? vehicleYaw : player.getEulerAngles().y * Math.PI / 180
  });
  let nearbyInteraction: { id: string; label: string; x: number; z: number; radius: number } | null = null;
  const overlaps = (x: number, z: number) => {
    // Test each rotated building in its own local footprint. Treating every
    // building as north-facing AABB can create invisible barriers across roads.
    const buildingCollision = blockers.some((b) => {
      const radians = b.yaw * Math.PI / 180;
      const dx = x - b.x, dz = z - b.z;
      const localX = dx * Math.cos(radians) - dz * Math.sin(radians);
      const localZ = dx * Math.sin(radians) + dz * Math.cos(radians);
      return Math.abs(localX) < b.hx + 0.38 && Math.abs(localZ) < b.hz + 0.38;
    });
    const vehiclePosition = vehicle.getPosition();
    const vehicleCollision = !inVehicle && Math.abs(x - vehiclePosition.x) < 1.55 && Math.abs(z - vehiclePosition.z) < 2.45;
    return buildingCollision || vehicleCollision;
  };

  const applyWorldSave = (save: NonNullable<ReturnType<typeof readLocalWorldSave>>, announce = false) => {
    player.setPosition(save.player.x, 0, save.player.z);
    vehicle.setPosition(save.vehicle.x, 0, save.vehicle.z);
    vehicleYaw = save.vehicle.yaw;
    worldClock = save.world_clock_seconds;
    firstJourneyComplete = save.first_journey_complete;
    cameraYaw = save.camera.yaw;
    cameraPitch = save.camera.pitch;
    if (announce) showNotice("Previous journey restored");
  };
  const localWorldSave = readLocalWorldSave();
  if (localWorldSave) applyWorldSave(localWorldSave);

  const startupSessionPromise = getAkwantuoSession();
  void startupSessionPromise.then((session) => session ? loadCloudWorldSave(session) : null).then((cloudSave) => {
    if (!cloudSave) {
      if (localWorldSave) void writeCloudWorldSave(localWorldSave).catch((error) =>
        console.warn("[AKWANTUO] Initial cloud save sync failed", error));
      return;
    }
    const localTimestamp = localWorldSave ? Date.parse(localWorldSave.saved_at) : Number.NEGATIVE_INFINITY;
    const cloudTimestamp = Date.parse(cloudSave.saved_at);
    if (cloudTimestamp > localTimestamp) {
      if (!playerHasTakenControl) {
        applyWorldSave(cloudSave, true);
        writeLocalWorldSave(cloudSave);
      }
    } else if (localWorldSave && localTimestamp > cloudTimestamp) {
      void writeCloudWorldSave(localWorldSave).catch((error) =>
        console.warn("[AKWANTUO] Local-to-cloud save sync failed", error));
    }
  }).catch((error) => console.warn("[AKWANTUO] Cloud save could not be loaded; local/guest play remains available", error));

  let accountHasBeenManuallyChanged = false;
  const setAccountUi = (email?: string) => {
    const connected = Boolean(email);
    if (accountButton) accountButton.textContent = connected ? "ACCOUNT · CONNECTED" : "ACCOUNT";
    if (accountSignOut) accountSignOut.hidden = !connected;
    if (accountStatus) accountStatus.textContent = connected
      ? `Signed in as ${email}. Cloud journey saves are enabled.`
      : "Guest mode · Your progress is saved on this device. Sign in to sync across devices.";
  };
  void startupSessionPromise.then((session) => {
    if (!accountHasBeenManuallyChanged) setAccountUi(session?.user.email);
  });
  accountButton?.addEventListener("click", () => {
    if (!accountPanel) return;
    accountPanel.hidden = false;
    accountPanel.setAttribute("aria-hidden", "false");
  });
  const closeAccountPanel = () => {
    if (!accountPanel) return;
    accountPanel.hidden = true;
    accountPanel.setAttribute("aria-hidden", "true");
  };
  accountClose?.addEventListener("click", closeAccountPanel);
  accountPanel?.addEventListener("click", (event) => {
    if (event.target === accountPanel) closeAccountPanel();
  });

  const syncAccountWorldSave = async () => {
    const cloudSave = await loadCloudWorldSave();
    const localSave = readLocalWorldSave();
    if (cloudSave && !playerHasTakenControl) {
      const cloudTimestamp = Date.parse(cloudSave.saved_at);
      const localTimestamp = localSave ? Date.parse(localSave.saved_at) : Number.NEGATIVE_INFINITY;
      if (cloudTimestamp > localTimestamp) {
        applyWorldSave(cloudSave, true);
        writeLocalWorldSave(cloudSave);
        return;
      }
    }
    if (localSave && (!cloudSave || Date.parse(localSave.saved_at) > Date.parse(cloudSave.saved_at))) {
      await writeCloudWorldSave(localSave);
    }
  };

  accountForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    accountHasBeenManuallyChanged = true;
    const email = accountEmail?.value.trim() ?? "";
    const password = accountPassword?.value ?? "";
    if (!email || password.length < 8) {
      if (accountStatus) accountStatus.textContent = "Enter a valid email and a password of at least 8 characters.";
      return;
    }
    if (accountSignIn) accountSignIn.disabled = true;
    if (accountSignUp) accountSignUp.disabled = true;
    if (accountStatus) accountStatus.textContent = "Signing in to AKWANTUO…";
    try {
      const session = await signInAkwantuo(email, password);
      await syncAccountWorldSave();
      setAccountUi(session.user.email ?? email);
      if (accountPassword) accountPassword.value = "";
      closeAccountPanel();
      showNotice("Account connected · cloud saves enabled");
    } catch (error) {
      if (accountStatus) accountStatus.textContent = error instanceof Error ? error.message : "Sign-in failed. Please try again.";
    } finally {
      if (accountSignIn) accountSignIn.disabled = false;
      if (accountSignUp) accountSignUp.disabled = false;
    }
  });

  accountSignUp?.addEventListener("click", async () => {
    if (!accountSignUp) return;
    accountHasBeenManuallyChanged = true;
    const email = accountEmail?.value.trim() ?? "";
    const password = accountPassword?.value ?? "";
    const displayName = accountDisplayName?.value.trim() ?? "";
    if (!email || password.length < 8 || !displayName) {
      if (accountStatus) accountStatus.textContent = "Enter your email, a player name and a password of at least 8 characters.";
      return;
    }
    accountSignUp.disabled = true;
    if (accountSignIn) accountSignIn.disabled = true;
    if (accountStatus) accountStatus.textContent = "Creating your AKWANTUO account…";
    try {
      const result = await signUpAkwantuo(email, password, displayName);
      if (!result.session) {
        if (accountStatus) accountStatus.textContent = "Account created. Confirm your email, then return here to sign in.";
        return;
      }
      await syncAccountWorldSave();
      setAccountUi(result.session.user.email ?? email);
      if (accountPassword) accountPassword.value = "";
      closeAccountPanel();
      showNotice("Welcome to AKWANTUO · cloud saves enabled");
    } catch (error) {
      if (accountStatus) accountStatus.textContent = error instanceof Error ? error.message : "Account creation failed. Please try again.";
    } finally {
      accountSignUp.disabled = false;
      if (accountSignIn) accountSignIn.disabled = false;
    }
  });

  accountSignOut?.addEventListener("click", async () => {
    if (!accountSignOut) return;
    accountHasBeenManuallyChanged = true;
    accountSignOut.disabled = true;
    if (accountStatus) accountStatus.textContent = "Signing out…";
    try {
      await signOutAkwantuo();
      setAccountUi();
      if (accountPassword) accountPassword.value = "";
      showNotice("Signed out · guest saves remain on this device");
    } catch (error) {
      if (accountStatus) accountStatus.textContent = error instanceof Error ? error.message : "Sign-out failed.";
    } finally {
      accountSignOut.disabled = false;
    }
  });

  const canEnter = () => Math.hypot(player.getPosition().x - vehicle.getPosition().x, player.getPosition().z - vehicle.getPosition().z) < 4.3;
  const findNearbyInteraction = () => {
    const p = player.getPosition();
    let nearest: typeof nearbyInteraction = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const target of world.interactables) {
      const distance = Math.hypot(p.x - target.x, p.z - target.z);
      if (distance <= target.radius && distance < nearestDistance) { nearest = target; nearestDistance = distance; }
    }
    return nearest;
  };
  const updateButtons = () => {
    nearbyInteraction = inVehicle ? null : findNearbyInteraction();
    const taxiAvailable = !inVehicle && canEnter();
    const available = !inVehicle && (taxiAvailable || !!nearbyInteraction);
    if (interactButton) {
      interactButton.hidden = !available;
      interactButton.classList.toggle("available", available && !inVehicle);
      interactButton.setAttribute("aria-label", inVehicle ? "Drive" : taxiAvailable ? "Enter taxi" : nearbyInteraction?.label ?? "Interact");
    }
    if (contextLabel) {
      const label = inVehicle ? "" : taxiAvailable ? "ENTER TAXI" : nearbyInteraction?.label ?? "";
      contextLabel.textContent = label;
      contextLabel.classList.toggle("visible", !!label);
    }
    if (exitButton) exitButton.hidden = !inVehicle;
    if (vehicleControls) vehicleControls.hidden = !inVehicle;
    if (!inVehicle && vehicleStickKnob) vehicleStickKnob.style.transform = "";
    touchUi?.classList.toggle("vehicle-mode", inVehicle);
    if (jumpButton) jumpButton.hidden = inVehicle;
    if (stick) stick.classList.toggle("sprinting", !inVehicle && Math.hypot(stickX, stickY) >= 0.84);
  };
  const enter = () => {
    playerHasTakenControl = true;
    if (inVehicle) { inVehicle = false; const p = vehicle.getPosition(); player.setPosition(p.x - 2.4, 0, p.z); player.enabled = true; vehicleSpeed = 0; grounded = true; if (playerCharacter) playerCharacter.enabled = true; showNotice("You exited the taxi"); }
    else if (canEnter()) { inVehicle = true; const p = vehicle.getPosition(); player.setPosition(p.x, 0, p.z); player.enabled = false; vehicleSpeed = 0; if (playerCharacter) playerCharacter.enabled = false; showNotice("Taxi entered · use accelerator, reverse and steering controls"); }
    else if (nearbyInteraction) { showNotice(nearbyInteraction.label === "USE BENCH" ? "Bench interaction selected" : nearbyInteraction.label); }
    updateButtons();
  };
  interactButton?.addEventListener("click", enter);
  exitButton?.addEventListener("click", enter);
  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyE" && !event.repeat) enter();
    if (event.code === "Space" && !event.repeat) requestJump();
  });

  let elapsed = 0, mapElapsed = 0, localSaveElapsed = 0, cloudSaveElapsed = 0;
  let cloudSaveInFlight = false;
  const createWorldSaveSnapshot = () => parseAkwantuoWorldSave({
    schema_version: 1,
    player: { x: player.getPosition().x, z: player.getPosition().z },
    vehicle: { x: vehicle.getPosition().x, z: vehicle.getPosition().z, yaw: vehicleYaw },
    world_clock_seconds: worldClock,
    first_journey_complete: firstJourneyComplete,
    camera: { yaw: cameraYaw, pitch: cameraPitch },
    saved_at: new Date().toISOString()
  });
  window.addEventListener("pagehide", () => {
    const save = createWorldSaveSnapshot();
    if (save) writeLocalWorldSave(save);
  });
  app.on("update", (dt: number) => {
    const step = Math.min(dt, 0.05);
    worldClock = (worldClock + step * 60) % 86400;
    const hourOfDay = worldClock / 3600;
    // Accra sunrise/sunset and twilight transitions, accelerated so one full
    // in-game day takes 24 real minutes.
    const solarAngle = ((hourOfDay - 6) / 12) * Math.PI;
    const sunElevation = Math.sin(solarAngle);
    const daylightRaw = clamp((sunElevation + 0.14) / 0.38, 0, 1);
    const daylight = daylightRaw * daylightRaw * (3 - 2 * daylightRaw);
    const night = 1 - daylight;
    if (sun.light) {
      sun.light.intensity = 0.025 + daylight * 1.45;
      sun.setEulerAngles(90 - sunElevation * 72, hourOfDay * 15 + 90, 0);
    }
    if (moonLight.light) moonLight.light.intensity = 0.025 + night * 0.24;
    const skyFocus = inVehicle ? vehicle.getPosition() : player.getPosition();
    const sunX = Math.cos(solarAngle) * 210;
    const sunY = Math.max(-35, sunElevation * 175);
    sunDisc.setPosition(skyFocus.x + sunX, skyFocus.y + sunY + 35, skyFocus.z - 35);
    moon.setPosition(skyFocus.x - sunX, skyFocus.y + Math.max(20, -sunElevation * 155) + 35, skyFocus.z + 35);
    moonLight.setEulerAngles(42, hourOfDay * 15 + 270, 0);
    const starsVisible = night > 0.48;
    const starFade = clamp((night - 0.35) / 0.5, 0, 1);
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      star.enabled = starsVisible;
      if (starsVisible) {
        const angle = i * 2.399963229728653;
        const y = 55 + (i % 9) * 15;
        const ring = Math.sqrt(Math.max(0, 1 - (y / 220) ** 2)) * 205;
        star.setPosition(skyFocus.x + Math.cos(angle) * ring, skyFocus.y + y, skyFocus.z + Math.sin(angle) * ring);
      }
    }
    app.scene.ambientLight = new Color(
      0.035 + daylight * 0.445 + starFade * 0.025,
      0.045 + daylight * 0.405 + starFade * 0.035,
      0.085 + daylight * 0.305 + starFade * 0.075
    );
    if (camera.camera) {
      camera.camera.clearColor = new Color(
        0.006 + daylight * 0.57 + starFade * 0.018,
        0.012 + daylight * 0.66 + starFade * 0.025,
        0.035 + daylight * 0.68 + starFade * 0.055
      );
    }

    // Tropical showers cycle slowly: one 2-hour in-game weather cycle, with a
    // 20-minute shower window. Reuse 24 streaks around the active player.
    const weatherPhase = worldClock % 7200;
    const raining = weatherPhase >= 6000;
    const weatherFocus = inVehicle ? vehicle.getPosition() : player.getPosition();
    for (const drop of rainDrops) {
      if (!raining) {
        if (drop.enabled) drop.enabled = false;
        continue;
      }
      if (!drop.enabled) {
        drop.enabled = true;
        drop.setPosition(
          weatherFocus.x + (Math.random() - 0.5) * 34,
          weatherFocus.y + 7 + Math.random() * 17,
          weatherFocus.z + (Math.random() - 0.5) * 34
        );
      } else {
        const position = drop.getPosition();
        const nextY = position.y - 24 * step;
        if (nextY < weatherFocus.y + 0.6) {
          drop.setPosition(
            weatherFocus.x + (Math.random() - 0.5) * 34,
            weatherFocus.y + 7 + Math.random() * 17,
            weatherFocus.z + (Math.random() - 0.5) * 34
          );
        } else {
          drop.setPosition(position.x - 1.5 * step, nextY, position.z + 0.8 * step);
        }
      }
    }
    const forward = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) - stickY;
    const strafe = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) + stickX;
    if (inVehicle) {
      // Dedicated vehicle controls: pedals set longitudinal force; steering
      // buttons set yaw. The on-foot joystick never drives the vehicle.
      const accelerating = vehicleInput.accelerate || keys.has("KeyW") || keys.has("ArrowUp");
      const reversing = vehicleInput.reverse || keys.has("KeyS") || keys.has("ArrowDown");
      const keyboardSteer = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
      const steer = clamp(vehicleStickX + keyboardSteer, -1, 1);
      const throttle = accelerating === reversing ? 0 : accelerating ? 1 : -1;
      const acceleration = throttle > 0 ? 10.5 : throttle < 0 ? 7.5 : 0;
      vehicleSpeed = clamp(vehicleSpeed + throttle * acceleration * step, -6.5, 16);
      // Coasting drag, with stronger resistance near a standstill.
      if (throttle === 0) {
        vehicleSpeed *= Math.max(0, 1 - step * (Math.abs(vehicleSpeed) < 0.45 ? 5 : 0.68));
      }
      const steeringGrip = 0.3 + Math.min(Math.abs(vehicleSpeed) / 8, 1) * 0.7;
      // Proportional analog steering: small thumb movements make gentle turns.
      vehicleYaw += steer * steeringGrip * (vehicleSpeed >= 0 ? 1 : -1) * step * 1.75;
      const nextX = vehicle.getPosition().x + Math.sin(vehicleYaw) * vehicleSpeed * step;
      const nextZ = vehicle.getPosition().z + Math.cos(vehicleYaw) * vehicleSpeed * step;
      if (!overlaps(nextX, nextZ) && nextX > -8000 && nextX < 13000 && nextZ > -4050 && nextZ < 8500) vehicle.setPosition(nextX, 0, nextZ);
      vehicle.setEulerAngles(0, vehicleYaw * 180 / Math.PI, 0);
      const vehiclePosition = vehicle.getPosition();
      player.setPosition(vehiclePosition.x, vehiclePosition.y, vehiclePosition.z);
      if (!firstJourneyComplete && Math.hypot(vehiclePosition.x - firstJourneyDestination.x, vehiclePosition.z - firstJourneyDestination.z) <= firstJourneyDestination.radius) {
        firstJourneyComplete = true;
        vehicleSpeed = 0;
        showNotice("FIRST JOURNEY COMPLETE · Welcome to Labadi Beach!");
      }
      if (exitButton) exitButton.hidden = false;
    } else {
      const rawMagnitude = Math.hypot(forward, strafe);
      const magnitude = Math.min(1, rawMagnitude);
      const joystickMagnitude = Math.hypot(stickX, stickY);
      const sprinting = joystickMagnitude >= 0.84;
      const speed = sprinting ? sprintSpeed : walkSpeed;
      if (jumpRequested && grounded) { verticalVelocity = 6.2; grounded = false; }
      jumpRequested = false;
      if (!grounded) {
        verticalVelocity -= 17.5 * step;
        const nextY = player.getPosition().y + verticalVelocity * step;
        if (nextY <= groundHeight) { player.setPosition(player.getPosition().x, groundHeight, player.getPosition().z); verticalVelocity = 0; grounded = true; }
        else player.setPosition(player.getPosition().x, nextY, player.getPosition().z);
      }
      if (magnitude > 0.04) {
        const angle = cameraYaw * Math.PI / 180;
        const normalizer = rawMagnitude > 1 ? 1 / rawMagnitude : 1;
        const moveForward = forward * normalizer, moveStrafe = strafe * normalizer;
        // Camera forward is (sin(yaw), 0, cos(yaw)); camera screen-right
        // is (cos(yaw), 0, -sin(yaw)). Positive joystick X must follow that
        // screen-right basis, not the opposite direction.
        const dx = (moveForward * Math.sin(angle) + moveStrafe * Math.cos(angle)) * speed * step;
        const dz = (moveForward * Math.cos(angle) - moveStrafe * Math.sin(angle)) * speed * step;
        const p = player.getPosition();
        const nx = clamp(p.x + dx, -8000, 13000), nz = clamp(p.z + dz, -4050, 8500);
        if (!overlaps(nx, p.z)) player.setPosition(nx, p.y, p.z);
        if (!overlaps(player.getPosition().x, nz)) player.setPosition(player.getPosition().x, p.y, nz);
        player.setEulerAngles(0, Math.atan2(dx, dz) * 180 / Math.PI, 0);
      } else {
      }
      const desiredAnimation = magnitude <= 0.04
        ? playerAnimationNames.idle
        : sprinting ? playerAnimationNames.run : playerAnimationNames.walk;
      const playerAnimationLayer = playerCharacter?.anim?.baseLayer;
      if (playerAnimationLayer && desiredAnimation && desiredAnimation !== activePlayerAnimation) {
        playerAnimationLayer.transition(desiredAnimation, 0.18);
        activePlayerAnimation = desiredAnimation;
      }
      if (playerCharacter?.anim) playerCharacter.anim.speed = sprinting ? 1.45 : 1;
    }
    // The GLB is a separate scene entity so its imported hierarchy is not
    // affected by the movement controller's parent transforms. Mirror the
    // controller transform every frame while the player is on foot.
    if (playerCharacter && !inVehicle) {
      const playerPosition = player.getPosition();
      playerCharacter.setPosition(playerPosition.x, playerPosition.y, playerPosition.z);
      playerCharacter.setEulerAngles(player.getEulerAngles());
    }
    const focus = inVehicle ? vehicle.getPosition() : player.getPosition();
    const yaw = cameraYaw * Math.PI / 180;
    const distance = inVehicle ? 10 : 7.5;
    const height = inVehicle ? 4.4 : 3.6;
    camera.setPosition(focus.x - Math.sin(yaw) * distance, focus.y + height + cameraPitch * 0.08, focus.z - Math.cos(yaw) * distance);
    camera.lookAt(focus.x, focus.y + 1.15, focus.z);
    if (elapsed > 0.10) { updateButtons(); elapsed = 0; }
    elapsed += step;
    worldMapHud.update(step);
    mapElapsed += step;
    if (mapElapsed > 0.14 && minimapContext && minimap) {
      mapElapsed = 0;
      const map = minimapContext;
      const center = inVehicle ? vehicle.getPosition() : player.getPosition();
      const width = minimap.width, height = minimap.height;
      const radius = Math.min(width, height) * 0.47;
      const scale = 0.16;
      const heading = (inVehicle ? vehicle.getEulerAngles().y : player.getEulerAngles().y) * Math.PI / 180;
      map.clearRect(0, 0, width, height);
      map.fillStyle = "#091511"; map.fillRect(0, 0, width, height);
      map.save();
      map.beginPath(); map.arc(width / 2, height / 2, radius, 0, Math.PI * 2); map.clip();
      map.fillStyle = "#182a22"; map.fillRect(0, 0, width, height);
      // Rotate the world around the player so the direction of travel stays up,
      // as in a GTA radar. Coordinates are the same metres used by the 3D world.
      map.translate(width / 2, height / 2);
      map.rotate(-heading);
      const plot = (x: number, z: number) => ({ x: x * scale, y: -z * scale });
      // Draw nearby authored building / landmark footprints from the same
      // collision bounds used by gameplay, so the radar reflects the 3D city.
      map.fillStyle = "#34483d";
      for (const building of blockers) {
        const p = plot(building.x - center.x, building.z - center.z);
        const footprintWidth = building.hx * 2 * scale;
        const footprintDepth = building.hz * 2 * scale;
        if (Math.abs(p.x) > radius + footprintWidth || Math.abs(p.y) > radius + footprintDepth) continue;
        map.fillRect(p.x - footprintWidth / 2, p.y - footprintDepth / 2, footprintWidth, footprintDepth);
      }
      // Major Greater Accra routes.
      for (const road of GREATER_ACCRA_ROAD_PATHS) {
        if (!road.playableInFirstRelease) continue;
        map.beginPath();
        road.points.forEach((point, index) => {
          const p = plot(point.x - center.x, point.z - center.z);
          if (index === 0) map.moveTo(p.x, p.y); else map.lineTo(p.x, p.y);
        });
        const highway = /^(n1|n4|n6)-/.test(road.roadSegmentId);
        map.strokeStyle = highway ? "#c6a66c" : "#87958b";
        map.lineWidth = highway ? 3.2 : 2;
        map.lineCap = "round"; map.lineJoin = "round"; map.stroke();
      }
      const poi = [
        { name: "OSU", x: 1450, z: -1180, kind: "district" },
        { name: "MAKOLA", x: -400, z: 450, kind: "market" },
        { name: "CIRCLE", x: -450, z: 450, kind: "transport" },
        { name: "37", x: 1250, z: -350, kind: "district" },
        { name: "AIRPORT CITY", x: 1050, z: 850, kind: "landmark" },
        { name: "TETTEH QUARSHIE", x: 3650, z: 1750, kind: "transport" },
        { name: "EAST LEGON", x: 3900, z: 2100, kind: "district" },
        { name: "MADINA", x: 5000, z: 1750, kind: "market" },
        { name: "LABADI BEACH", x: 2750, z: -2100, kind: "beach" },
        { name: "SPINTEX", x: 5600, z: -1150, kind: "district" },
        { name: "TEMA", x: 8700, z: -850, kind: "district" }
      ];
      for (const place of poi) {
        const p = plot(place.x - center.x, place.z - center.z);
        if (Math.hypot(p.x, p.y) > radius - 8) continue;
        map.beginPath(); map.arc(p.x, p.y, place.kind === "landmark" || place.kind === "beach" ? 4 : 3, 0, Math.PI * 2);
        map.fillStyle = place.kind === "market" ? "#f0bd67" : place.kind === "beach" ? "#58c5d1" : place.kind === "transport" ? "#a7c8ef" : "#e9e5d8";
        map.fill();
        if (Math.hypot(p.x, p.y) < radius - 22) {
          map.font = "bold 7px system-ui, sans-serif";
          map.textAlign = "center"; map.textBaseline = "bottom";
          map.fillStyle = "#f2eee2"; map.shadowColor = "#06100c"; map.shadowBlur = 3;
          map.fillText(place.name, p.x, p.y - 6); map.shadowBlur = 0;
        }
      }
      if (!inVehicle) {
        const vp = vehicle.getPosition();
        const p = plot(vp.x - center.x, vp.z - center.z);
        map.fillStyle = "#65d19a"; map.beginPath(); map.arc(p.x, p.y, 4, 0, Math.PI * 2); map.fill();
        map.strokeStyle = "#eafff2"; map.lineWidth = 1; map.stroke();
      }
      map.restore();
      // Player direction arrow remains fixed at the centre of the rotating map.
      map.save(); map.translate(width / 2, height / 2);
      map.beginPath(); map.moveTo(0, -9); map.lineTo(6, 7); map.lineTo(0, 4); map.lineTo(-6, 7); map.closePath();
      map.fillStyle = "#f3c56f"; map.fill(); map.strokeStyle = "#fff4d8"; map.lineWidth = 1.3; map.stroke();
      map.restore();
      // Radar rim and north/heading tick.
      map.beginPath(); map.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
      map.strokeStyle = "#e3bd7a"; map.lineWidth = 3; map.stroke();
    }
    if (status) status.textContent = firstJourneyComplete ? "LABADI BEACH · ARRIVED" : inVehicle ? "TAXI · DRIVING" : "OSU · EXPLORATION";
    if (objective) objective.textContent = firstJourneyComplete ? "Journey complete · Welcome to Labadi Beach!" : inVehicle ? "Drive towards Labadi Beach" : "Explore Osu and find the taxi";
    if (hint) hint.textContent = firstJourneyComplete ? "FIRST JOURNEY complete · You can explore Labadi Beach" : inVehicle ? "Steer with the joystick · Hold GAS or BRAKE / REVERSE · Reach the Labadi Beach stop · Tap the door to exit" : "Push fully to sprint · Tap ↑ to jump · Drag to look";
    if (healthFill) healthFill.style.width = "100%";
    if (healthValue) healthValue.textContent = "100";

    localSaveElapsed += step;
    cloudSaveElapsed += step;
    if (localSaveElapsed >= 8) {
      localSaveElapsed = 0;
      const save = createWorldSaveSnapshot();
      if (save) writeLocalWorldSave(save);
    }
    if (cloudSaveElapsed >= 45 && !cloudSaveInFlight) {
      cloudSaveElapsed = 0;
      const save = createWorldSaveSnapshot();
      if (save) {
        cloudSaveInFlight = true;
        void writeCloudWorldSave(save)
          .catch((error) => console.warn("[AKWANTUO] Cloud world save failed; local save is retained", error))
          .finally(() => { cloudSaveInFlight = false; });
      }
    }
  });

  window.addEventListener("resize", () => app.resizeCanvas());
  if (status) status.textContent = "GREATER ACCRA · GHANA";
  loadingMessage && (loadingMessage.textContent = "Ready — welcome to Accra.");
  window.setTimeout(() => loading?.classList.add("done"), 400);
  document.documentElement.dataset.akwantuoPlayCanvasReady = "true";
  document.documentElement.dataset.akwantuoWorldSlice = "osu-labadi-prototype";
}

boot().catch((error) => {
  console.error("AKWANTUO PlayCanvas startup failed", error);
  loadingMessage && (loadingMessage.textContent = "The world could not start. Refresh to retry.");
  document.documentElement.dataset.akwantuoPlayCanvasReady = "false";
});
