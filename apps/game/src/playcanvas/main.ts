import {
  AppBase, AppOptions, CameraComponentSystem, LightComponentSystem, RenderComponentSystem,
  basisInitialize, meshoptInitialize,
  AnimComponentSystem, ContainerHandler, TextureHandler, Asset, Color, StandardMaterial,
  createGraphicsDevice, DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2, FILLMODE_FILL_WINDOW,
  RESOLUTION_AUTO, Entity
} from "playcanvas";
import "./style.css";
import { formatStartupFailure, waitForNextFrame } from "./startupRecovery";
import { createGreaterAccraWorld, createWorldBlockerIndex } from "./world";
import { createAmbientLife } from "./ambientLife";
import { GREATER_ACCRA_COASTLINE, GREATER_ACCRA_REGION_ANCHORS } from "../world/greaterAccraLayout";
import { APPROVED_MAP_OVERPASSES, APPROVED_MAP_ROAD_PATHS, approvedMapPointToWorld, getOverpassDrivingHeight } from "../world/approvedMapRoads";
import { GREATER_ACCRA_LANDMARK_FOOTPRINTS } from "../world/greaterAccraLandmarkData";
import { attachGreaterAccraWorldMap } from "./worldMapHud";
import { createRoadStreaming } from "./roadStreaming";
import { isWorldBlockerActive } from "../world/worldBlocker";
import { getLightingState } from "./lighting";
import { formatSpeedometerKmh, isVehicleGlassMaterialName } from "./vehicleFeedback";
import { findLastSafePathPosition, findSafeVehicleExitPosition } from "../vehicles/vehicleCollision";
import { getMobilePerformanceProfile } from "./mobilePerformance";
import { canRetryUniversityCampus, UNIVERSITY_OF_GHANA_CAMPUS } from "./universityCampus";

const canvas = document.querySelector<HTMLCanvasElement>("#application")!;
const loading = document.querySelector<HTMLElement>("#loading");
const loadingMessage = document.querySelector<HTMLElement>("#loading-message");
const loadingRetry = document.querySelector<HTMLButtonElement>("#loading-retry");
loadingRetry?.addEventListener("click", () => window.location.reload());
const status = document.querySelector<HTMLElement>("#world-status");

const interactButton = document.querySelector<HTMLButtonElement>("#interact");
const jumpButton = document.querySelector<HTMLButtonElement>("#jump");
const contextLabel = document.querySelector<HTMLElement>("#context-label");
const healthFill = document.querySelector<HTMLElement>("#health-fill");
const healthValue = document.querySelector<HTMLElement>("#health-value");
const exitButton = document.querySelector<HTMLButtonElement>("#exit");
const vehicleControls = document.querySelector<HTMLElement>("#vehicle-controls");
const accelerateButton = document.querySelector<HTMLButtonElement>("#accelerate");
const reverseButton = document.querySelector<HTMLButtonElement>("#reverse");
const speedValue = document.querySelector<HTMLElement>("#speed-value");
const gearValue = document.querySelector<HTMLElement>("#gear-value");
const vehicleStick = document.querySelector<HTMLElement>("#vehicle-stick");
const vehicleStickKnob = document.querySelector<HTMLElement>("#vehicle-stick-knob");
const touchUi = document.querySelector<HTMLElement>(".touch-ui");
const stick = document.querySelector<HTMLElement>("#stick");
const stickKnob = document.querySelector<HTMLElement>("#stick-knob");
const notice = document.querySelector<HTMLElement>("#notice");

if (!canvas) throw new Error("AKWANTUO PlayCanvas canvas is missing.");

let startupStage = "module-loaded";
const setStartupStage = (stage: string, message?: string) => {
  startupStage = stage;
  document.documentElement.dataset.akwantuoStartupStage = stage;
  if (message && loadingMessage) loadingMessage.textContent = message;
  console.info("[AKWANTUO] Startup stage:", stage);
};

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
  // Decoder setup is optional for entering the world. Wait for it only before
  // requesting compressed GLBs, never before renderer/world startup.
  const decoderSetup = Promise.allSettled([
    Promise.resolve().then(() => meshoptInitialize({
      url: "https://cdn.jsdelivr.net/npm/meshoptimizer@1.0.1/meshopt_decoder.mjs"
    })),
    Promise.resolve().then(() => basisInitialize({
      glueUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.js",
      wasmUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.wasm",
      fallbackUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.js",
      numWorkers: 1
    }))
  ]);
  setStartupStage("renderer", "Starting WebGL / WebGPU renderer…");
  const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
  const performanceProfile = getMobilePerformanceProfile(isTouchDevice);
  // Older iPhones (including iPhone 8 Plus) rely on WebGL2 and can repeatedly
  // lose the page while WebGPU is being initialized under memory pressure.
  // Keep WebGPU available on desktop, but use the stable WebGL2 path on touch.
  const device = await createGraphicsDevice(canvas, {
    deviceTypes: isTouchDevice ? [DEVICETYPE_WEBGL2] : [DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2]
  });
  // Lower the render resolution on older mobile GPUs to reduce framebuffer memory.
  device.maxPixelRatio = Math.min(window.devicePixelRatio || 1, performanceProfile.maxPixelRatio);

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

  // PlayCanvas reports GPU loss/restoration for both WebGL2 and WebGPU.
  // Keep recovery outside the canvas so the message remains visible while
  // rendering is paused by the browser or GPU driver.
  device.on("devicelost", () => {
    document.documentElement.dataset.akwantuoGraphicsDeviceLost = "true";
    document.documentElement.dataset.akwantuoLastGraphicsEvent = "lost";
    console.warn("[AKWANTUO] Graphics device lost at", Math.round(performance.now()), "ms; stage:", startupStage);
    setStartupStage("graphics-device-lost", "Graphics paused by the browser. Waiting for the device to recover…");
    loading?.classList.remove("done");
  });
  device.on("devicerestored", () => {
    document.documentElement.dataset.akwantuoGraphicsDeviceLost = "false";
    document.documentElement.dataset.akwantuoLastGraphicsEvent = "restored";
    console.info("[AKWANTUO] Graphics device restored at", Math.round(performance.now()), "ms");
    if (document.documentElement.dataset.akwantuoPlayCanvasReady === "true") {
      setStartupStage("ready", "Graphics restored. Welcome back to Accra.");
      window.setTimeout(() => loading?.classList.add("done"), 450);
    } else {
      setStartupStage("renderer-restored", "Graphics restored. Finishing world startup…");
    }
  });
  device.on("devicerestorefailed", (error: Error) => {
    document.documentElement.dataset.akwantuoLastGraphicsEvent = "restore-failed";
    console.error("[AKWANTUO] Graphics device restoration failed", error);
    setStartupStage("graphics-device-restore-failed", "Graphics could not recover. Reload to restart the world.");
    loading?.classList.remove("done");
    if (loadingRetry) loadingRetry.hidden = false;
  });

  // Start downloading the unchanged player GLB immediately, in parallel with
  // world construction. Parsing/instantiation remains asynchronous below.
  const playerAssetPromise = decoderSetup.then(() => new Promise<Asset>((resolve, reject) => {
    app.assets.loadFromUrl("/assets/characters/generated/player.glb", "container", (error, asset) => {
      if (error || !asset?.resource) reject(error ?? new Error("Player GLB returned no container resource."));
      else resolve(asset);
    });
  }));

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

  setStartupStage("world-construction", "Building Greater Accra districts, coastline and landmarks…");
  // Let the browser paint the loading state before the city build.
  await waitForNextFrame();
  const world = await createGreaterAccraWorld(app, performanceProfile);
  setStartupStage("road-data-preparation", "Preparing the Greater Accra road network…");
  const roadStreaming = await createRoadStreaming(app, world.districtVisuals, performanceProfile);
  window.addEventListener("pagehide", () => roadStreaming.dispose(), { once: true });
  const upgradeAmbientPedestrians = createAmbientLife(app, performanceProfile);
  const blockers = world.blockers;
  // Preserve the two authored district-building plots added on main. These
  // blockers are registered before the spatial index so player/vehicle
  // collision remains consistent with the imported building footprints.
  blockers.push(
    { x: 4600, z: 2300, hx: 13, hz: 13, yaw: 0 }, // East Legon detached villa
    { x: 1150, z: 1100, hx: 10, hz: 13, yaw: 0 }, // Airport City mixed-use block
    { x: UNIVERSITY_OF_GHANA_CAMPUS.x, z: UNIVERSITY_OF_GHANA_CAMPUS.z,
      hx: UNIVERSITY_OF_GHANA_CAMPUS.blockerHalfWidth, hz: UNIVERSITY_OF_GHANA_CAMPUS.blockerHalfDepth, yaw: 0 }
  );
  const blockerIndex = createWorldBlockerIndex(blockers);

  // Load the two authored district GLBs from the project's existing 3dCMS
  // library. Measure their actual bounds before fitting to world-scale heights.
  // A failed external request is non-fatal: the rest of the world remains playable.
  const loadDistrictBuilding = (
    name: string,
    url: string,
    x: number,
    z: number,
    targetHeight: number,
    datasetKey: string,
    onFailure?: () => void
  ) => {
    document.documentElement.dataset[datasetKey] = "loading";
    app.assets.loadFromUrl(url, "container", (error, asset) => {
      if (error || !asset?.resource) {
        document.documentElement.dataset[datasetKey] = "failed";
        console.error(`[AKWANTUO] ${name} GLB failed to load`, error ?? "No container resource");
        onFailure?.();
        return;
      }
      let model: Entity | null = null;
      try {
        const container = asset.resource as any;
        if (!Array.isArray(container.renders) || container.renders.length === 0) {
          throw new Error("GLB container has no render assets.");
        }
        const instance = container.instantiateRenderEntity({ castShadows: true, receiveShadows: true });
        model = instance;
        instance.name = name;
        instance.enabled = true;
        app.root.addChild(instance);
        instance.syncHierarchy();

        const meshes: any[] = [];
        const collectMeshes = (node: any) => {
          node.enabled = true;
          for (const mesh of node.render?.meshInstances ?? []) {
            mesh.visible = true;
            meshes.push(mesh);
          }
          for (const child of node.children ?? []) collectMeshes(child);
        };
        collectMeshes(instance);
        if (!meshes.length) throw new Error("GLB produced no visible render meshes.");

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;
        for (const mesh of meshes) {
          const bounds = mesh.aabb;
          minX = Math.min(minX, bounds.getMin().x);
          minY = Math.min(minY, bounds.getMin().y);
          minZ = Math.min(minZ, bounds.getMin().z);
          maxX = Math.max(maxX, bounds.getMax().x);
          maxY = Math.max(maxY, bounds.getMax().y);
          maxZ = Math.max(maxZ, bounds.getMax().z);
        }
        const height = maxY - minY;
        if (!Number.isFinite(height) || height < 0.01 || height > 1000000) {
          throw new Error(`Invalid imported GLB bounds (height: ${height}).`);
        }
        const fit = targetHeight / height;
        const centerX = (minX + maxX) * 0.5;
        const centerZ = (minZ + maxZ) * 0.5;
        instance.setLocalScale(fit, fit, fit);
        instance.setPosition(x - centerX * fit, -minY * fit + 0.04, z - centerZ * fit);
        instance.syncHierarchy();
        document.documentElement.dataset[datasetKey] = "visible";
        console.info(`[AKWANTUO] ${name} attached`, {
          meshCount: meshes.length, fittedHeight: targetHeight, position: instance.getPosition().toString()
        });
      } catch (modelError) {
        model?.destroy();
        document.documentElement.dataset[datasetKey] = "failed";
        console.error(`[AKWANTUO] ${name} could not be placed`, modelError);
        onFailure?.();
      }
    });
  };

  loadDistrictBuilding(
    "AKWANTUO East Legon Family Villa GLB",
    "https://3dcms.info/assets/92852945-ae62-45b6-82ff-6bcb7ab3ae8b.glb",
    4600, 2300, 12, "akwantuoVillaModel"
  );
  loadDistrictBuilding(
    "AKWANTUO Accra Mixed-Use Apartment GLB",
    "https://3dcms.info/assets/9c220afa-fa70-41fb-8ffa-fc5c9c1c3908.glb",
    1150, 1100, 16, "akwantuoApartmentModel"
  );

  setStartupStage("player-scene", "Preparing the player, camera and vehicle…");
  const roadAuditLocations = {
    coastal: { x: 380, y: 455 },
    eastlegon: { x: 387, y: 263 },
    dansoman: { x: 138, y: 244 },
    tema: { x: 587, y: 377 },
    // Stay on the airport arterial but outside the approved Kotoka overpass deck.
    airport: { x: 340, y: 263 }
  } as const;
  const roadAuditName = new URLSearchParams(window.location.search).get("akwantuoRoadAudit") as keyof typeof roadAuditLocations | null;
  const roadAuditPoint = roadAuditName ? roadAuditLocations[roadAuditName] : undefined;
  const vehicleAudit = new URLSearchParams(window.location.search).get("akwantuoVehicleAudit") === "1";
  const roadAuditSpawn = roadAuditPoint ? approvedMapPointToWorld(roadAuditPoint) : vehicleAudit ? world.taxiSpawn : world.spawn;
  if (vehicleAudit) document.documentElement.dataset.akwantuoVehicleAudit = "true";
  if (roadAuditName && !roadAuditPoint) throw new Error("Unknown AKWANTUO road audit location: " + roadAuditName);
  const player = new Entity("Player");
  player.setPosition(roadAuditSpawn.x, 0, roadAuditSpawn.z);
  if (roadAuditName) document.documentElement.dataset.akwantuoRoadAudit = roadAuditName;
  app.root.addChild(player);

  // Load the rigged player through PlayCanvas' supported URL loader. Keep the
  // rendered character as a direct scene child (not a child of the movement
  // controller) so imported GLB root transforms cannot hide or offset it.
  let playerCharacter: Entity | null = null;
  let playerAnimationNames = { idle: "", walk: "", run: "" };
  let activePlayerAnimation = "";
  let inVehicle = false;
  const setPlayerCharacterVisible = (visible: boolean) => {
    if (!playerCharacter) {
      document.documentElement.dataset.akwantuoPlayerVisible = "false";
      return;
    }
    const restoreMeshes = (node: any) => {
      node.enabled = visible;
      for (const mesh of node.render?.meshInstances ?? []) mesh.visible = visible;
      for (const child of node.children ?? []) restoreMeshes(child);
    };
    restoreMeshes(playerCharacter);
    playerCharacter.syncHierarchy();
    document.documentElement.dataset.akwantuoPlayerVisible = String(
      visible && playerCharacter.enabled
    );
  };
  document.documentElement.dataset.akwantuoPlayerModel = "loading";
  document.documentElement.dataset.akwantuoPlayerVisible = "false";

  const markPlayerUnavailable = (reason: string, error?: unknown) => {
    document.documentElement.dataset.akwantuoPlayerModel = "3d-unavailable";
    document.documentElement.dataset.akwantuoPedestrianModel = "procedural-fallback";
    document.documentElement.dataset.akwantuoPedestrianModels = "0";
    document.documentElement.dataset.akwantuoPedestrianMeshes = "0";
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
      character.setPosition(roadAuditSpawn.x, 0, roadAuditSpawn.z);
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
      setPlayerCharacterVisible(!inVehicle);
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
  const roadAuditNoShadows = new URLSearchParams(window.location.search).get("akwantuoRoadAuditNoShadows") === "1";
  sun.addComponent("light", { type: "directional", color: new Color(1, 0.82, 0.66), intensity: 1.35, castShadows: !roadAuditNoShadows, shadowDistance: 70, shadowResolution: isTouchDevice ? 256 : 512 });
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
  const visualTime = new URLSearchParams(window.location.search).get("akwantuoTime");
  const requestedVisualHour = visualTime === null ? null : Number(visualTime);
  const initialHour = requestedVisualHour !== null && Number.isFinite(requestedVisualHour) && requestedVisualHour >= 0 && requestedVisualHour < 24
    ? requestedVisualHour
    : timePart("hour") + timePart("minute") / 60 + timePart("second") / 3600;
  let worldClock = initialHour * 3600;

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
  // Real forward-facing headlights. Their beams are switched with the Accra
  // day/night cycle and follow the vehicle transform while driving.
  const headlightLens = mat(0.95, 0.88, 0.62);
  headlightLens.emissive = new Color(0.9, 0.78, 0.48);
  headlightLens.update();
  const headlightLights: Entity[] = [];
  for (const side of [-1, 1]) {
    const lens = new Entity("Vehicle warm LED headlamp lens");
    lens.addComponent("render", { type: "box", material: headlightLens, castShadows: false, receiveShadows: false });
    lens.setLocalScale(0.34, 0.16, 0.08);
    lens.setLocalPosition(side * 0.72, 0.55, 2.22);
    vehicle.addChild(lens);
    const beam = new Entity("Vehicle forward road headlight beam");
    beam.addComponent("light", {
      type: "spot", color: new Color(1, 0.9, 0.68), intensity: 0,
      range: 52, innerConeAngle: 24, outerConeAngle: 42,
      falloffMode: 1, castShadows: false
    });
    beam.setLocalPosition(side * 0.72, 0.62, 2.15);
    beam.setLocalEulerAngles(-90, 0, 0);
    vehicle.addChild(beam);
    headlightLights.push(beam);
  }

  // Browser-safe procedural audio: engine idle/revs and a short horn. Audio is
  // unlocked only after the player's first touch/key press (iOS requirement).
  let gameAudio: AudioContext | null = null;
  let engineTone: OscillatorNode | null = null;
  let engineHarmonic: OscillatorNode | null = null;
  let engineVolume: GainNode | null = null;
  let audioRefresh = 0;
  const unlockGameAudio = () => {
    if (!gameAudio) {
      const AudioContextCtor = window.AudioContext;
      if (!AudioContextCtor) return;
      gameAudio = new AudioContextCtor();
      const filter = gameAudio.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 520;
      engineVolume = gameAudio.createGain();
      engineVolume.gain.value = 0;
      engineTone = gameAudio.createOscillator();
      engineTone.type = "sawtooth";
      engineTone.frequency.value = 48;
      engineHarmonic = gameAudio.createOscillator();
      engineHarmonic.type = "triangle";
      engineHarmonic.frequency.value = 96;
      const harmonicGain = gameAudio.createGain();
      harmonicGain.gain.value = 0.22;
      engineTone.connect(filter);
      engineHarmonic.connect(harmonicGain);
      harmonicGain.connect(filter);
      filter.connect(engineVolume);
      engineVolume.connect(gameAudio.destination);
      engineTone.start();
      engineHarmonic.start();
    }
    if (gameAudio.state === "suspended") void gameAudio.resume();
  };
  const playVehicleTone = (frequency: number, duration = 0.13) => {
    unlockGameAudio();
    if (!gameAudio) return;
    const oscillator = gameAudio.createOscillator();
    const gain = gameAudio.createGain();
    oscillator.type = "square";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, gameAudio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.045, gameAudio.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, gameAudio.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(gameAudio.destination);
    oscillator.start();
    oscillator.stop(gameAudio.currentTime + duration + 0.02);
  };
  window.addEventListener("pointerdown", unlockGameAudio, { once: true });
  window.addEventListener("keydown", unlockGameAudio, { once: true });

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
    const importedMaterials = [...new Set(meshInstances.map((meshInstance) => meshInstance.material).filter(Boolean))];
    const darkenedGlassMaterials = new Set<any>();
    for (const meshInstance of meshInstances) {
      const material = meshInstance.material as any;
      const glassName = String(material?.name ?? "") + " " + String(meshInstance.node?.name ?? "");
      if (material && (isVehicleGlassMaterialName(glassName) || (material.opacity < 1 && material.diffuse?.b > material.diffuse?.r * 1.15))) {
        material.diffuse = new Color(0.008, 0.014, 0.022);
        material.opacity = 1;
        material.diffuseMap = null;
        material.update();
        darkenedGlassMaterials.add(material);
      }
    }
    document.documentElement.dataset.akwantuoDarkGlassMaterials = String(darkenedGlassMaterials.size);
    const materialAudit = importedMaterials.map((material: any) => ({
      name: material.name ?? "unnamed",
      diffuse: material.diffuse ? {
        r: Number(material.diffuse.r.toFixed(3)),
        g: Number(material.diffuse.g.toFixed(3)),
        b: Number(material.diffuse.b.toFixed(3))
      } : null,
      diffuseTexture: !!material.diffuseMap,
      emissiveTexture: !!material.emissiveMap,
      metalness: material.metalness ?? null
    }));
    document.documentElement.dataset.akwantuoVehicleMaterialCount = String(importedMaterials.length);
    console.info("[AKWANTUO] Imported sports-car material audit", materialAudit);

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
  window.addEventListener("keydown", (event) => { keys.add(event.code); if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(event.code)) event.preventDefault(); });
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
  stick?.addEventListener("pointerdown", (event) => { stickPointer = event.pointerId; stick!.setPointerCapture(event.pointerId); updateStick(event); });
  stick?.addEventListener("pointermove", (event) => { if (event.pointerId === stickPointer) updateStick(event); });
  const resetStick = (event: PointerEvent) => { if (event.pointerId !== stickPointer) return; stickPointer = null; stickX = stickY = 0; stickKnob!.style.transform = ""; };
  stick?.addEventListener("pointerup", resetStick); stick?.addEventListener("pointercancel", resetStick); stick?.addEventListener("lostpointercapture", resetStick);

  let cameraYaw = 0, cameraPitch = 13, dragPointer: number | null = null, lastX = 0, lastY = 0;
  canvas.addEventListener("pointerdown", (event) => { dragPointer = event.pointerId; lastX = event.clientX; lastY = event.clientY; });
  window.addEventListener("pointermove", (event) => { if (dragPointer !== event.pointerId) return; cameraYaw -= (event.clientX - lastX) * 0.22; cameraPitch = clamp(cameraPitch + (event.clientY - lastY) * 0.12, -2, 30); lastX = event.clientX; lastY = event.clientY; });
  window.addEventListener("pointerup", (event) => { if (dragPointer === event.pointerId) dragPointer = null; });

  const walkSpeed = 4.6, sprintSpeed = 8.2;
  let vehicleSpeed = 0, vehicleYaw = 0;
  
  const worldMapHud = attachGreaterAccraWorldMap({
    roads: APPROVED_MAP_ROAD_PATHS.map((road) => ({
      roadSegmentId: road.id,
      points: road.points,
      playableInFirstRelease: true,
      designNote: "Geometry transcribed from the approved Accra map."
    })),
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
    const buildingCollision = blockerIndex.query(x, z).some((b) => {
      // A building becomes solid only after its visual chunk is ready.
      if (!isWorldBlockerActive(b, roadStreaming.isChunkLoadedAt)) return false;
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
    if (inVehicle) {
      const p = vehicle.getPosition();
      const exitPosition = findSafeVehicleExitPosition(
        { x: p.x, z: p.z },
        vehicleYaw,
        (point) => overlaps(point.x, point.z)
      );
      if (!exitPosition) {
        showNotice("No clear space to exit. Move the taxi slightly and try again.");
        return;
      }
      playVehicleTone(250, 0.09);
      if (engineVolume && gameAudio) engineVolume.gain.setTargetAtTime(0, gameAudio.currentTime, 0.08);
      inVehicle = false;
      player.setPosition(exitPosition.x, 0, exitPosition.z);
      player.enabled = true;
      vehicleSpeed = 0;
      grounded = true;
      setPlayerCharacterVisible(true);
      showNotice("You exited the taxi");
    }
    else if (canEnter()) {
      unlockGameAudio();
      playVehicleTone(420, 0.11);
      inVehicle = true;
      const p = vehicle.getPosition();
      player.setPosition(p.x, 0, p.z);
      player.enabled = false;
      vehicleSpeed = 0;
      setPlayerCharacterVisible(false);
      showNotice("Taxi entered · use accelerator, reverse and steering controls");
    }
    else if (nearbyInteraction) { showNotice(nearbyInteraction.label === "USE BENCH" ? "Bench interaction selected" : nearbyInteraction.label); }
    updateButtons();
  };
  interactButton?.addEventListener("click", enter);
  exitButton?.addEventListener("click", enter);
  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyH" && !event.repeat && inVehicle) playVehicleTone(660, 0.65);
    if (event.code === "KeyE" && !event.repeat) enter();
    if (event.code === "Space" && !event.repeat) requestJump();
  });

  let elapsed = 0;
  let weatherMaterialElapsed = 0;
  let roadWetness = 0;
  roadStreaming.setRoadWetness(roadWetness);
  let diagnosticElapsed = 0;
  let universityCampusLoadRequested = false;
  let universityCampusRetryAfter = 0;
  document.documentElement.dataset.akwantuoUniversityCampus = "dormant";
  app.on("update", (dt: number) => {
    const step = Math.min(dt, 0.05);
    diagnosticElapsed += step;
    if (diagnosticElapsed >= 15) {
      diagnosticElapsed = 0;
      document.documentElement.dataset.akwantuoRuntimeHeartbeat = String(Math.floor(performance.now() / 1000));
      const memory = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory;
      if (memory?.usedJSHeapSize) document.documentElement.dataset.akwantuoJsHeapMb = String(Math.round(memory.usedJSHeapSize / 1048576));
      console.info("[AKWANTUO] Runtime health", { seconds: Math.round(performance.now() / 1000), stage: startupStage, graphicsLost: document.documentElement.dataset.akwantuoGraphicsDeviceLost === "true", jsHeapMb: memory?.usedJSHeapSize ? Math.round(memory.usedJSHeapSize / 1048576) : "unavailable on this browser" });
    }
    const streamFocus = inVehicle ? vehicle.getPosition() : player.getPosition();
    roadStreaming.update({ x: streamFocus.x, z: streamFocus.z });
    if (!universityCampusLoadRequested) {
      const campusDistance = Math.hypot(
        streamFocus.x - UNIVERSITY_OF_GHANA_CAMPUS.x,
        streamFocus.z - UNIVERSITY_OF_GHANA_CAMPUS.z
      );
      if (canRetryUniversityCampus(campusDistance, performance.now(), universityCampusRetryAfter)) {
        universityCampusLoadRequested = true;
        loadDistrictBuilding(
          "University of Ghana — Legon Campus",
          UNIVERSITY_OF_GHANA_CAMPUS.assetUrl,
          UNIVERSITY_OF_GHANA_CAMPUS.x,
          UNIVERSITY_OF_GHANA_CAMPUS.z,
          UNIVERSITY_OF_GHANA_CAMPUS.targetHeight,
          "akwantuoUniversityCampus",
          () => {
            universityCampusLoadRequested = false;
            universityCampusRetryAfter = performance.now() + 15000;
          }
        );
      }
    }
    if (roadAuditName && roadStreaming.isChunkLoadedAt(streamFocus.x, streamFocus.z)) {
      document.documentElement.dataset.akwantuoRoadAuditChunkReady = roadAuditName;
    }
    worldClock = (worldClock + step * 60) % 86400;
    const hourOfDay = worldClock / 3600;
    // Accra sunrise/sunset and twilight transitions, accelerated so one full
    // in-game day takes 24 real minutes.
    const lighting = getLightingState(hourOfDay);
    const solarAngle = ((hourOfDay - 6) / 12) * Math.PI;
    const sunElevation = Math.sin(solarAngle);
    const { daylight, night } = lighting;
    if (sun.light) {
      sun.light.intensity = lighting.sunIntensity;
      sun.setEulerAngles(90 - sunElevation * 72, hourOfDay * 15 + 90, 0);
    }
    if (moonLight.light) moonLight.light.intensity = lighting.moonIntensity;
    upgradeAmbientPedestrians.setNight(night);
    for (const streetLight of world.streetLights) {
      if (streetLight.light) streetLight.light.intensity = night * 1.65;
    }
    for (const headlight of headlightLights) {
      if (headlight.light) headlight.light.intensity = night * (inVehicle ? 3.2 : 0);
    }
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
    app.scene.ambientLight = new Color(lighting.ambient.r, lighting.ambient.g, lighting.ambient.b);
    if (camera.camera) {
      camera.camera.clearColor = new Color(lighting.sky.r, lighting.sky.g, lighting.sky.b);
    }
    document.documentElement.dataset.akwantuoLightingDaylight = lighting.daylight.toFixed(3);
    document.documentElement.dataset.akwantuoLightingAmbient = [
      lighting.ambient.r, lighting.ambient.g, lighting.ambient.b
    ].map(value => value.toFixed(3)).join(",");
    document.documentElement.dataset.akwantuoLightingMoon = lighting.moonIntensity.toFixed(3);

    // Tropical showers cycle slowly: one 2-hour in-game weather cycle, with a
    // 20-minute shower window. Reuse 24 streaks around the active player.
    const weatherPhase = worldClock % 7200;
    const raining = weatherPhase >= 6000;
    weatherMaterialElapsed += step;
    if (weatherMaterialElapsed >= 0.25) {
      const weatherStep = weatherMaterialElapsed;
      weatherMaterialElapsed = 0;
      const targetWetness = raining ? 1 : 0;
      const response = raining ? 0.18 : 0.055;
      roadWetness += (targetWetness - roadWetness) * Math.min(1, weatherStep * response);
      if (Math.abs(targetWetness - roadWetness) < 0.01) roadWetness = targetWetness;
      roadStreaming.setRoadWetness(roadWetness);
    }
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
      audioRefresh += step;
      if (audioRefresh >= 0.12 && gameAudio && engineTone && engineHarmonic && engineVolume) {
        audioRefresh = 0;
        const speed = Math.abs(vehicleSpeed);
        const throttleLoad = accelerating ? 1 : reversing ? 0.72 : 0.28;
        engineTone.frequency.setTargetAtTime(48 + speed * 5.2 + throttleLoad * 18, gameAudio.currentTime, 0.08);
        engineHarmonic.frequency.setTargetAtTime(96 + speed * 10.4 + throttleLoad * 36, gameAudio.currentTime, 0.08);
        engineVolume.gain.setTargetAtTime(inVehicle ? 0.018 + throttleLoad * 0.035 + Math.min(speed / 16, 1) * 0.02 : 0, gameAudio.currentTime, 0.1);
      }
      // Coasting drag, with stronger resistance near a standstill.
      if (throttle === 0) {
        vehicleSpeed *= Math.max(0, 1 - step * (Math.abs(vehicleSpeed) < 0.45 ? 5 : 0.68));
      }
      const steeringGrip = 0.3 + Math.min(Math.abs(vehicleSpeed) / 8, 1) * 0.7;
      // Proportional analog steering: small thumb movements make gentle turns.
      vehicleYaw += steer * steeringGrip * (vehicleSpeed >= 0 ? 1 : -1) * step * 1.75;
      const vehiclePositionBeforeMove = vehicle.getPosition();
      const nextX = vehiclePositionBeforeMove.x + Math.sin(vehicleYaw) * vehicleSpeed * step;
      const nextZ = vehiclePositionBeforeMove.z + Math.cos(vehicleYaw) * vehicleSpeed * step;
      const safeVehiclePosition = findLastSafePathPosition(
        { x: vehiclePositionBeforeMove.x, z: vehiclePositionBeforeMove.z },
        { x: nextX, z: nextZ },
        0.35,
        (point) => overlaps(point.x, point.z) ||
          point.x <= -8000 || point.x >= 13000 || point.z <= -4050 || point.z >= 8500
      );
      if (safeVehiclePosition) {
        const overpassHeight = APPROVED_MAP_OVERPASSES
          .map((overpass) => getOverpassDrivingHeight(safeVehiclePosition, vehicleYaw * 180 / Math.PI, overpass))
          .find((height): height is number => height !== null);
        vehicle.setPosition(safeVehiclePosition.x, overpassHeight ?? 0, safeVehiclePosition.z);
      }
      vehicle.setEulerAngles(0, vehicleYaw * 180 / Math.PI, 0);
      const vehiclePosition = vehicle.getPosition();
      player.setPosition(vehiclePosition.x, vehiclePosition.y, vehiclePosition.z);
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
        const safeX = findLastSafePathPosition(
          { x: p.x, z: p.z }, { x: nx, z: p.z }, 0.3,
          (point) => overlaps(point.x, point.z)
        );
        if (safeX) player.setPosition(safeX.x, p.y, safeX.z);
        const afterX = player.getPosition();
        const safeZ = findLastSafePathPosition(
          { x: afterX.x, z: afterX.z }, { x: afterX.x, z: nz }, 0.3,
          (point) => overlaps(point.x, point.z)
        );
        if (safeZ) player.setPosition(safeZ.x, p.y, safeZ.z);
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
      // Keep the imported character visible after every vehicle exit. A
      // transition can occur while the GLB is still loading, so restore the
      // complete imported hierarchy rather than toggling only its root node.
      if (!playerCharacter.enabled) setPlayerCharacterVisible(true);
      const playerPosition = player.getPosition();
      playerCharacter.setPosition(playerPosition.x, playerPosition.y, playerPosition.z);
      playerCharacter.setEulerAngles(player.getEulerAngles());
      playerCharacter.syncHierarchy();
      document.documentElement.dataset.akwantuoPlayerVisible = String(playerCharacter.enabled);
    }
    const focus = inVehicle ? vehicle.getPosition() : player.getPosition();
    const yaw = cameraYaw * Math.PI / 180;
    if (roadAuditName) {
      // Road review captures use a true overhead inspection camera so the
      // complete junction footprint and lane markings are visible regardless
      // of the player's default heading. This affects audit URLs only.
      // Avoid a perfectly vertical look direction: it is parallel to the
      // default world-up vector and can make the camera roll/flip toward the sky.
      // A raised, offset inspection angle keeps the ground and road approaches visible.
      camera.setPosition(focus.x + 72, focus.y + 88, focus.z - 72);
      camera.lookAt(focus.x, focus.y, focus.z);
    } else {
      const distance = inVehicle ? 10 : 7.5;
      const height = inVehicle ? 4.4 : 3.6;
      camera.setPosition(focus.x - Math.sin(yaw) * distance, focus.y + height + cameraPitch * 0.08, focus.z - Math.cos(yaw) * distance);
      camera.lookAt(focus.x, focus.y + 1.15, focus.z);
    }
    if (elapsed > 0.10) { updateButtons(); elapsed = 0; }
    elapsed += step;
    worldMapHud.update(step, Math.abs(vehicleSpeed), inVehicle);
    if (status) status.textContent = inVehicle ? "TAXI · DRIVING" : "OSU · EXPLORATION";
    if (speedValue) speedValue.textContent = formatSpeedometerKmh(vehicleSpeed);
    if (gearValue) gearValue.textContent = vehicleSpeed < -0.2 ? "R" : Math.abs(vehicleSpeed) < 0.2 ? "N" : "D";
    document.documentElement.classList.toggle("vehicle-driving", inVehicle);
    if (healthFill) healthFill.style.width = "100%";
    if (healthValue) healthValue.textContent = "100";
  });

  // Do not dismiss the loading screen until the real starting road chunk is
  // published. Report the stage and retry count instead of leaving a silent logo.
  setStartupStage("starting-road-chunk", "Finishing the roads around your starting area…");
  const roadChunkWaitStartedAt = performance.now();
  let lastRoadWaitStatusAt = roadChunkWaitStartedAt;
  const startingChunkX = roadAuditSpawn.x;
  const startingChunkZ = roadAuditSpawn.z;
  while (!roadStreaming.isChunkLoadedAt(startingChunkX, startingChunkZ)) {
    const failures = roadStreaming.getChunkFailureCountAt(startingChunkX, startingChunkZ);
    if (failures >= 3) {
      throw new Error("The starting road area failed after " + failures + " attempts.");
    }
    if (performance.now() - roadChunkWaitStartedAt > 45000) {
      throw new Error("The starting road area did not finish loading within 45 seconds.");
    }
    const now = performance.now();
    if (now - lastRoadWaitStatusAt >= 5000) {
      lastRoadWaitStatusAt = now;
      if (loadingMessage) {
        const seconds = Math.floor((now - roadChunkWaitStartedAt) / 1000);
        loadingMessage.textContent = "Preparing nearby roads… " + seconds + "s elapsed · retry " + (failures + 1) + "/3";
      }
      document.documentElement.dataset.akwantuoStartingRoadWaitSeconds =
        String(Math.floor((now - roadChunkWaitStartedAt) / 1000));
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
  document.documentElement.dataset.akwantuoStartingRoadReady = "true";
  setStartupStage("ready", "Ready — welcome to Accra.");
  window.addEventListener("resize", () => app.resizeCanvas());
  if (status) status.textContent = "GREATER ACCRA · GHANA";
  document.documentElement.dataset.akwantuoPlayCanvasReady = "true";
  window.setTimeout(() => loading?.classList.add("done"), 250);
  document.documentElement.dataset.akwantuoWorldSlice = "osu-labadi-prototype";
}

window.addEventListener("error", (event) => {
  document.documentElement.dataset.akwantuoLastRuntimeError = String(event.message || "window-error").slice(0, 180);
  console.error("[AKWANTUO] Uncaught browser error", event.message, event.error ?? "");
});
window.addEventListener("unhandledrejection", (event) => {
  document.documentElement.dataset.akwantuoLastUnhandledRejection = String(event.reason ?? "unknown").slice(0, 180);
  console.error("[AKWANTUO] Unhandled promise rejection", event.reason);
});
document.addEventListener("visibilitychange", () => {
  document.documentElement.dataset.akwantuoLastVisibility = document.visibilityState;
  console.info("[AKWANTUO] Page visibility changed:", document.visibilityState, "at", Math.round(performance.now()), "ms");
});
window.addEventListener("pagehide", (event) => {
  document.documentElement.dataset.akwantuoPageHide = String(Math.round(performance.now()));
  console.info("[AKWANTUO] Page is being hidden", { persisted: event.persisted, stage: startupStage });
});

boot().catch((error) => {
  console.error("AKWANTUO PlayCanvas startup failed at stage:", startupStage, error);
  const failedStage = startupStage;
  setStartupStage("failed");
  loadingMessage && (loadingMessage.textContent = formatStartupFailure(failedStage, error));
  if (loadingRetry) loadingRetry.hidden = false;
  document.documentElement.dataset.akwantuoPlayCanvasReady = "false";
  document.documentElement.dataset.akwantuoStartingRoadReady = "false";
});
