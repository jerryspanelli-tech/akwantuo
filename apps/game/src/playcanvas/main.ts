import {
  AppBase, AppOptions, CameraComponentSystem, LightComponentSystem, RenderComponentSystem,
  basisInitialize, meshoptInitialize, AnimComponentSystem, ContainerHandler, TextureHandler,
  Asset, Color, StandardMaterial, createGraphicsDevice, DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2,
  FILLMODE_FILL_WINDOW, RESOLUTION_AUTO, Entity, FOG_LINEAR, TONEMAP_ACES2, GAMMA_SRGB
} from "playcanvas";
import "./style.css";
import { createGreaterAccraWorld, createWorldBlockerIndex } from "./world";
import { createAmbientLife } from "./ambientLife";
import { createRoadStreaming } from "./roadStreaming";
import { createCompactMinimap } from "./minimap";
import { createStudioScene } from "./studioScene";

const canvas = document.querySelector<HTMLCanvasElement>("#application")!;
const minimapCanvas = document.querySelector<HTMLCanvasElement>("#minimap");
const mapToggleButton = document.querySelector<HTMLButtonElement>("#map-toggle");
const accountButton = document.querySelector<HTMLButtonElement>("#account-button");
const accountPanel = document.querySelector<HTMLElement>("#account-panel");
const accountClose = document.querySelector<HTMLButtonElement>("#account-close");
const accountForm = document.querySelector<HTMLFormElement>("#account-form");
const accountEmail = document.querySelector<HTMLInputElement>("#account-email");
const accountPassword = document.querySelector<HTMLInputElement>("#account-password");
const accountDisplayName = document.querySelector<HTMLInputElement>("#account-display-name");
const accountSignUp = document.querySelector<HTMLButtonElement>("#account-sign-up");
const accountSignOut = document.querySelector<HTMLButtonElement>("#account-sign-out");
const accountStatus = document.querySelector<HTMLElement>("#account-status");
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

if (!canvas) throw new Error("AKWANTUO PlayCanvas canvas is missing.");

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const isBrowserTest = window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost";
const browserTestParams = new URLSearchParams(window.location.search);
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
  // Resolve device capabilities before configuring worker counts. Keeping the
  // coarse-pointer check ahead of decoder initialization avoids a temporal
  // dead-zone ReferenceError on every device.
  const appleTouchDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  // The external yellow-taxi GLB uses Meshopt-compressed geometry.
  meshoptInitialize({ url: "https://cdn.jsdelivr.net/npm/meshoptimizer@1.0.1/meshopt_decoder.mjs", numWorkers: coarsePointer ? 1 : 2 });
  basisInitialize({
    glueUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.js",
    wasmUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.wasm",
    fallbackUrl: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.js",
    numWorkers: 1,
    lazyInit: true
  });
  loadingMessage && (loadingMessage.textContent = "Starting WebGL / WebGPU renderer…");
  // Older iPhones (including iPhone 8 / iOS 16) do not expose WebGPU. Prefer
  // the broadly supported WebGL2 path on Apple touch devices rather than
  // attempting an unsupported WebGPU adapter first.
  const requestedDeviceTypes = appleTouchDevice
    ? [DEVICETYPE_WEBGL2]
    : [DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2];
  const device = await createGraphicsDevice(canvas, {
    deviceTypes: requestedDeviceTypes,
    powerPreference: coarsePointer ? "low-power" : "high-performance",
    antialias: !coarsePointer
  });
  // Keep render-target memory and fill-rate conservative on mobile. A 1x
  // backing buffer is materially lighter on older 2x/3x-density iPhones.
  device.maxPixelRatio = Math.min(window.devicePixelRatio || 1, coarsePointer ? 1 : 1.5);
  document.documentElement.dataset.akwantuoRenderer = device.constructor?.name ?? "unknown";
  document.documentElement.dataset.akwantuoRequestedRenderer = appleTouchDevice ? "webgl2" : "webgpu-webgl2-fallback";
  document.documentElement.dataset.akwantuoPixelRatioCap = String(device.maxPixelRatio);
  document.documentElement.dataset.akwantuoDeviceType = device.deviceType;
  document.documentElement.dataset.akwantuoIsWebGL2 = String(device.isWebGL2);

  const options = new AppOptions();
  options.graphicsDevice = device;
  options.componentSystems = [RenderComponentSystem, CameraComponentSystem, LightComponentSystem, AnimComponentSystem];
  options.resourceHandlers = [ContainerHandler, TextureHandler];
  const app = new AppBase(canvas);
  let playerHasTakenControl = false;
  app.init(options);
  app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
  app.setCanvasResolution(RESOLUTION_AUTO);
  app.scene.ambientLight = new Color(0.56, 0.58, 0.62);
  // Atmospheric depth softens the distant Greater Accra skyline without a costly post-process pass.
  app.scene.fog.type = FOG_LINEAR;
  app.scene.fog.color = new Color(0.68, 0.77, 0.79);
  app.scene.fog.start = coarsePointer ? 78 : 105;
  app.scene.fog.end = coarsePointer ? 205 : 245;
  // Warm Accra daylight with a soft ambient fill, avoiding harsh flat lighting.
  app.start();

  // Load district geometry, streaming, ambient life and persistence as separate
  // chunks after the renderer is ready. This keeps the initial PlayCanvas entry
  // lighter and lets the browser fetch world systems in parallel.
  // Keep PlayCanvas-dependent world systems in the shared engine graph;
  // load the small account/persistence helpers separately to avoid duplicating
  // the engine across multiple async chunks.
  const [persistenceModule,supabaseModule] = await Promise.all([
    import("./worldPersistence"),
    import("../services/supabase")
  ]);
  const {loadCloudWorldSave,parseAkwantuoWorldSave,readLocalWorldSave,writeCloudWorldSave,writeLocalWorldSave}=persistenceModule;
  const {getAkwantuoSession,signInAkwantuo,signOutAkwantuo,signUpAkwantuo}=supabaseModule;
  document.addEventListener("pointerdown", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest("#account-button, #account-panel")) return;
    if (target === canvas || (target instanceof Element && target.closest(".touch-ui"))) playerHasTakenControl = true;
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","KeyE"].includes(event.code)) playerHasTakenControl = true;
  }, true);

  // Start downloading the unchanged player GLB immediately, in parallel with
  // world construction. Parsing/instantiation remains asynchronous below.
  const playerAssetPromise = new Promise<Asset>((resolve, reject) => {
    app.assets.loadFromUrl("/assets/characters/generated/player.glb", "container", (error, asset) => {
      if (error || !asset?.resource) reject(error ?? new Error("Player GLB returned no container resource."));
      else resolve(asset);
    });
  });
  document.documentElement.dataset.akwantuoMaleNpcModel = "loading";
  const maleNpcAssetPromise = new Promise<Asset | null>((resolve) => {
    app.assets.loadFromUrl("/assets/characters/generated/male-npc.glb", "container", (error, asset) => {
      if(error||!asset?.resource){document.documentElement.dataset.akwantuoMaleNpcModel="fallback";console.warn("[AKWANTUO] Kente male pedestrian GLB unavailable.",error??"");resolve(null);}
      else{document.documentElement.dataset.akwantuoMaleNpcModel="loaded";resolve(asset);}
    });
  });
  document.documentElement.dataset.akwantuoFemaleNpcModel = "loading";
  const femaleNpcAssetPromise = new Promise<Asset | null>((resolve) => {
    app.assets.loadFromUrl("/assets/characters/generated/female.glb", "container", (error, asset) => {
      if (error || !asset?.resource) { document.documentElement.dataset.akwantuoFemaleNpcModel = "fallback"; resolve(null); }
      else { document.documentElement.dataset.akwantuoFemaleNpcModel = "loaded"; resolve(asset); }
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
    soil: mat(0.48, 0.38, 0.25), grass: mat(0.22, 0.34, 0.22), road: mat(0.22, 0.23, 0.24),
    lane: mat(0.88, 0.78, 0.53), kerb: mat(0.69, 0.66, 0.57), sand: mat(0.78, 0.68, 0.48),
    sea: mat(0.045, 0.25, 0.34), white: mat(0.85, 0.83, 0.75), gold: mat(0.78, 0.52, 0.19),
    green: mat(0.12, 0.31, 0.22), red: mat(0.55, 0.16, 0.12), blue: mat(0.12, 0.28, 0.42),
    concrete: mat(0.55, 0.53, 0.47), glass: mat(0.16, 0.29, 0.31), roof: mat(0.28, 0.20, 0.16),
    tyre: mat(0.025, 0.03, 0.03), vehicle: mat(0.78, 0.67, 0.34)
  };

  loadingMessage && (loadingMessage.textContent = "Building Greater Accra districts, coastline and landmarks…");
  const world = createGreaterAccraWorld(app);
  document.documentElement.dataset.akwantuoArchitectureModels = "loading";
  let loadedArchitectureModels = 0;
  const architectureModelLoads = world.heroArchitecture.map((model) => new Promise<void>((resolve) => {
    app.assets.loadFromUrl(model.url, "container", (error, asset) => {
      try {
        if (error || !asset?.resource) throw error ?? new Error("GLB container has no resource.");
        const container = asset.resource as any;
        if (!Array.isArray(container.renders) || container.renders.length === 0) {
          throw new Error("GLB container has no render assets.");
        }
        const building = container.instantiateRenderEntity({ castShadows: !coarsePointer });
        building.name = "AKWANTUO authored " + model.id;
        building.enabled = true;
        building.setPosition(model.x, 0, model.z);
        building.setEulerAngles(0, model.yaw, 0);
        building.setLocalScale(model.scale, model.scale, model.scale);
        app.root.addChild(building);
        loadedArchitectureModels++;
        document.documentElement.dataset.akwantuoArchitectureModelsLoaded = String(loadedArchitectureModels);
      } catch (loadError) {
        console.error("[AKWANTUO] Authored architecture GLB failed:", model.id, loadError);
      }
      resolve();
    });
  }));
  void Promise.all(architectureModelLoads).then(() => {
    document.documentElement.dataset.akwantuoArchitectureModels =
      loadedArchitectureModels === world.heroArchitecture.length ? "loaded" : "partial";
    document.documentElement.dataset.akwantuoArchitectureModelsExpected = String(world.heroArchitecture.length);
  });
  document.documentElement.dataset.akwantuoCedarCrestHomes = String(world.districtVisuals.filter(item => item.name.endsWith(" main villa")).length);
  document.documentElement.dataset.akwantuoCedarCrestRoadPieces = String(world.districtVisuals.filter(item => item.name.startsWith("Cedar Crest") && item.name.endsWith(" asphalt")).length);
  document.documentElement.dataset.akwantuoCedarCrestVehicleProps = String(world.districtVisuals.filter(item => /^Cedar Crest.*(vehicle|car|npc)/i.test(item.name)).length);
  document.documentElement.dataset.akwantuoCedarCrestGarages = String(world.districtVisuals.filter(item => /private garage/i.test(item.name)).length);
  document.documentElement.dataset.akwantuoCedarCrestPools = String(world.districtVisuals.filter(item => /swimming pool/i.test(item.name)).length);
  document.documentElement.dataset.akwantuoCedarCrestFlowerBeds = String(world.districtVisuals.filter(item => /flower bed bloom/i.test(item.name)).length);
  const roadStreaming = createRoadStreaming(app, world.districtVisuals, world.blockers);
  const studioScene = createStudioScene(app);
  let currentNightLevel = 0;
  window.addEventListener("pagehide", () => { roadStreaming.dispose(); studioScene.dispose(); }, { once: true });
  let upgradeAmbientPedestrians: ReturnType<typeof createAmbientLife>;
  const blockers = world.blockers;
  const blockerIndex = createWorldBlockerIndex(blockers);

  loadingMessage && (loadingMessage.textContent = "Preparing the player and vehicle…");
  const player = new Entity("Player");
  player.setPosition(world.spawn.x, 0, world.spawn.z);
  // Face the initial Osu shop frontage; the camera begins behind the player.
  player.setEulerAngles(0, 180, 0);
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
      // Upgrade the ten ambient pedestrians with rigged Ghanaian male/female
      // character assets; their lightweight route controllers remain unchanged.
      void Promise.all([maleNpcAssetPromise,femaleNpcAssetPromise]).then(([maleAsset,femaleAsset])=>{
        const maleKenteContainer=maleAsset?.resource as any,femaleContainer=femaleAsset?.resource as any;
        upgradeAmbientPedestrians(container,femaleContainer??undefined,maleKenteContainer??undefined);
        document.documentElement.dataset.akwantuoMaleNpcModel=maleKenteContainer?"loaded":"fallback";
        document.documentElement.dataset.akwantuoFemaleNpcModel=femaleContainer?"loaded":"fallback";
      });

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
  camera.addComponent("camera", { clearColor: new Color(0.68, 0.78, 0.83), fov: 60, farClip: 280, toneMapping: TONEMAP_ACES2, gammaCorrection: GAMMA_SRGB });
  // Exposure is a Scene setting in PlayCanvas 2.24, not a CameraComponent option.
  app.scene.exposure = 1.05;
  app.root.addChild(camera);
  let mapViewActive = false;
  mapToggleButton?.addEventListener("click", () => {
    mapViewActive = !mapViewActive;
    document.querySelector<HTMLElement>("#game")?.classList.toggle("map-view-active", mapViewActive);
    mapToggleButton.setAttribute("aria-pressed", String(mapViewActive));
    mapToggleButton.textContent = mapViewActive ? "RETURN TO GAME" : "3D MAP";
    document.documentElement.dataset.akwantuoMapView = mapViewActive ? "3d" : "game";
  });
  const sun = new Entity("Ghana afternoon sun");
  sun.addComponent("light", { type: "directional", color: new Color(1, 0.82, 0.66), intensity: 1.35, castShadows: !coarsePointer, shadowDistance: 70, shadowResolution: coarsePointer ? 256 : 1024 });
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
  for (let i = 0; i < (coarsePointer ? 12 : 24); i++) {
    const drop = new Entity("Accra tropical rain streak");
    drop.addComponent("render", { type: "box", material: rainMaterial, castShadows: false, receiveShadows: false });
    drop.setLocalScale(0.035, 1.05, 0.035);
    drop.enabled = false;
    app.root.addChild(drop);
    rainDrops.push(drop);
  }

  // Start new journeys in the morning; saved journeys resume their own world time.
  let worldClock = 9 * 3600;

  // Drivable Ghanaian taxi. Keep a lightweight yellow taxi fallback until the detailed GLB
  // is ready, then replace only the visual child; the vehicle controller,
  // collision footprint, enter/exit and camera remain shared.
  const vehicle = new Entity("AKWANTUO Yellow Taxi");
  const vehiclePlaceholder = new Entity("Taxi loading fallback");
  const vehicleVisualPivot = new Entity("Vehicle suspension and body roll pivot");
  vehicle.addChild(vehiclePlaceholder);
  vehicle.addChild(vehicleVisualPivot);
  const taxiHeadlampMaterial = new StandardMaterial();
  taxiHeadlampMaterial.diffuse = new Color(0.98, 0.94, 0.78);
  taxiHeadlampMaterial.emissive = new Color(0.08, 0.07, 0.04);
  taxiHeadlampMaterial.update();
  const taxiHeadlightBeam = new Entity("Player taxi forward headlight beam");
  taxiHeadlightBeam.addComponent("light", {
    type: "spot",
    color: new Color(1, 0.88, 0.68),
    intensity: 0,
    range: 66,
    innerConeAngle: 22,
    outerConeAngle: 48,
    castShadows: false
  });
  taxiHeadlightBeam.setLocalPosition(0, 1.08, 1.84);
  taxiHeadlightBeam.setLocalEulerAngles(-90, 0, 0);
  vehicleVisualPivot.addChild(taxiHeadlightBeam);
  const taxiHeadlampLenses: Entity[] = [];
  const taxiTaillampMaterial = new StandardMaterial();
  taxiTaillampMaterial.diffuse = new Color(0.52,0.035,0.025);
  taxiTaillampMaterial.emissive = new Color(0.08,0.008,0.006);
  taxiTaillampMaterial.update();
  for (const side of [-1, 1]) {
    const lens = new Entity("Player taxi illuminated headlamp");
    lens.addComponent("render", { type: "box", material: taxiHeadlampMaterial, castShadows: false, receiveShadows: false });
    lens.setLocalPosition(side * 0.59, 1.02, 2.08);
    lens.setLocalScale(0.36, 0.17, 0.08);
    vehicleVisualPivot.addChild(lens);
    taxiHeadlampLenses.push(lens);
    const fallbackLens = lens.clone();
    fallbackLens.name = "Fallback taxi illuminated headlamp";
    fallbackLens.setLocalPosition(side * 0.68, 0.96, 2.2);
    vehiclePlaceholder.addChild(fallbackLens);
  }
  let vehicleBodyRoll = 0;
  let vehicleBodyPitch = 0;
  // A compact yellow sedan silhouette is shown only until the taxi GLB is ready.
  vehiclePlaceholder.enabled = true;
  const vehicleBody = new Entity("Fallback taxi body");
  vehicleBody.addComponent("render", { type: "box", material: materials.vehicle, castShadows: true, receiveShadows: true });
  vehicleBody.setLocalScale(2.02, 0.72, 4.35);
  vehicleBody.setLocalPosition(0, 0.64, 0);
  vehiclePlaceholder.addChild(vehicleBody);
  const fallbackCabin = new Entity("Fallback taxi cabin");
  fallbackCabin.addComponent("render", { type: "box", material: materials.glass });
  fallbackCabin.setLocalScale(1.68, 0.66, 1.95);
  fallbackCabin.setLocalPosition(0, 1.23, -0.05);
  vehiclePlaceholder.addChild(fallbackCabin);
  for (const x of [-0.94, 0.94]) for (const z of [-1.48, 1.48]) {
    const wheel = new Entity("Fallback taxi wheel");
    wheel.addComponent("render", { type: "cylinder", material: materials.tyre, castShadows: true, receiveShadows: true });
    wheel.setLocalScale(0.66, 0.24, 0.66);
    wheel.setLocalEulerAngles(0, 0, 90);
    wheel.setLocalPosition(x, 0.36, z);
    vehiclePlaceholder.addChild(wheel);
  }
  const fallbackTaxiSign = new Entity("Fallback taxi roof sign");
  fallbackTaxiSign.addComponent("render", { type: "box", material: materials.roof, castShadows: true, receiveShadows: true });
  fallbackTaxiSign.setLocalScale(0.62, 0.16, 0.26);
  fallbackTaxiSign.setLocalPosition(0, 1.66, -0.02);
  vehiclePlaceholder.addChild(fallbackTaxiSign);
  vehicle.setPosition(world.taxiSpawn.x, 0, world.taxiSpawn.z);
  vehicle.setEulerAngles(0, 90, 0);
  app.root.addChild(vehicle);

  // CC0 yellow taxi, LOD2 (the same optimized taxi asset used by Accra ambient traffic).
  // The player-controlled taxi uses the full CC0 LOD0 mesh; ambient traffic stays on LOD2.
  // The 679 KB / 39.7k-triangle LOD0 is still small enough for the mobile-first build.
  let taxiWheelNodes: Entity[] = [];
  let taxiWheelBaseAngles: Array<{x:number;y:number;z:number}> = [];
  const taxiAssetPromise = new Promise<Asset>((resolve, reject) => {
    app.assets.loadFromUrl(
      "https://tevy.dev/models/yellow-taxi/v1/lod0.glb",
      "container",
      (error, asset) => {
        if (error || !asset?.resource) reject(error ?? new Error("Yellow taxi GLB returned no container resource."));
        else resolve(asset);
      }
    );
  });
  void taxiAssetPromise.then((loadedAsset) => {
    const container = loadedAsset.resource as any;
    const taxiModel = container.instantiateRenderEntity({ castShadows: true });
    taxiModel.name = "Detailed Accra yellow taxi · LOD0";
    taxiModel.setLocalScale(1, 1, 1);
    taxiModel.enabled = true;
    vehicleVisualPivot.addChild(taxiModel);
    taxiModel.syncHierarchy();

    const meshInstances: any[] = [];
    const collectMeshes = (node: any) => {
      node.enabled = true;
      for (const meshInstance of node.render?.meshInstances ?? []) {
        meshInstance.visible = true;
        meshInstances.push(meshInstance);
      }
      for (const child of node.children ?? []) collectMeshes(child);
    };
    collectMeshes(taxiModel);
    if (meshInstances.length === 0) {
      taxiModel.destroy();
      throw new Error("Yellow taxi GLB contains no visible render meshes.");
    }
    taxiWheelNodes = ["wheel_FL","wheel_FR","wheel_RL","wheel_RR"]
      .map(name => taxiModel.findByName(name))
      .filter((node): node is Entity => Boolean(node));
    taxiWheelBaseAngles = taxiWheelNodes.map(wheel => {
      const angles=wheel.getLocalEulerAngles();return{x:angles.x,y:angles.y,z:angles.z};
    });
    document.documentElement.dataset.akwantuoTaxiLod = "lod0";
    document.documentElement.dataset.akwantuoTaxiWheelNodes = String(taxiWheelNodes.length);

    const importedMaterials = [...new Set(meshInstances.map((instance) => instance.material).filter(Boolean))];
    // Add a restrained clear-coat to painted body panels while preserving
    // the GLB's original base-colour, roughness and normal texture maps.
    for (const material of importedMaterials as any[]) {
      if (/paint|body|exterior|car.?shell/i.test(material.name ?? "")) {
        material.clearCoat = Math.max(Number(material.clearCoat ?? 0), 0.28);
        material.clearCoatGloss = Math.max(Number(material.clearCoatGloss ?? 0), 0.82);
        material.update();
      }
    }
    if (isBrowserTest) {
      // Test-only inspection: record imported texture maps and GPU formats.
      const textureInfo = (texture: any) => texture ? {
        name: texture.name ?? "",
        width: texture.width ?? null,
        height: texture.height ?? null,
        format: texture.format ?? null,
        type: texture.type ?? null,
        compressed: texture.compressed ?? null,
        mipmaps: texture.mipmaps?.length ?? null
      } : null;
      const materialDiagnostics = importedMaterials.map((material: any) => ({
        name: material.name ?? "unnamed",
        diffuse: [material.diffuse?.r ?? null, material.diffuse?.g ?? null, material.diffuse?.b ?? null],
        diffuseMap: textureInfo(material.diffuseMap),
        normalMap: textureInfo(material.normalMap),
        metalnessMap: textureInfo(material.metalnessMap),
        specularMap: textureInfo(material.specularMap),
        opacityMap: textureInfo(material.opacityMap),
        emissiveMap: textureInfo(material.emissiveMap),
        opacity: material.opacity ?? null,
        clearCoat: material.clearCoat ?? 0,
        clearCoatGloss: material.clearCoatGloss ?? 0
      }));
      document.documentElement.dataset.akwantuoVehicleMaterials = JSON.stringify(materialDiagnostics);
      console.info("[AKWANTUO] Yellow taxi material diagnostics", materialDiagnostics);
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
    taxiModel.setLocalPosition(
      vehicleOrigin.x - (minX + maxX) * 0.5,
      vehicleOrigin.y - minY + 0.035,
      vehicleOrigin.z - (minZ + maxZ) * 0.5
    );
    taxiModel.syncHierarchy();
    // The source GLB is centred and rotated with the taxi controller. Derive
    // headlamp positions from measured bounds so they sit flush on the bumper.
    const localLength=maxX-minX,localWidth=maxZ-minZ,modelHeight=maxY-minY;
    const lampX=localWidth*0.34,lampY=modelHeight*0.34,lampZ=localLength*0.5-0.045;
    taxiHeadlightBeam.setLocalPosition(0,lampY,lampZ+0.08);
    taxiHeadlightBeam.setLocalEulerAngles(-90,0,0);
    taxiHeadlampLenses.forEach((lens,index)=>{
      lens.setLocalPosition((index===0?-1:1)*lampX,lampY,lampZ);
      lens.setLocalScale(Math.max(0.18,localWidth*0.18),Math.max(0.1,modelHeight*0.1),0.055);
    });
    for(const side of [-1,1]){
      const tail=new Entity("Player taxi red rear lamp");
      tail.addComponent("render",{type:"box",material:taxiTaillampMaterial,castShadows:false,receiveShadows:false});
      tail.setLocalPosition(side*lampX,lampY*0.92,-localLength*0.5+0.045);
      tail.setLocalScale(Math.max(0.16,localWidth*0.15),Math.max(0.11,modelHeight*0.12),0.055);
      vehicleVisualPivot.addChild(tail);
    }
    vehiclePlaceholder.enabled = false;
    document.documentElement.dataset.akwantuoVehicleMeshCount = String(meshInstances.length);
    document.documentElement.dataset.akwantuoVehicleDimensions =
      [maxX - minX, maxY - minY, maxZ - minZ].map((value) => value.toFixed(2)).join(",");
    document.documentElement.dataset.akwantuoVehicleModel = "taxi-3d";
    console.info("[AKWANTUO] Detailed yellow taxi loaded and grounded", {
      meshCount: meshInstances.length,
      bounds: { width: maxX - minX, height: maxY - minY, length: maxZ - minZ },
      groundClearance: 0.035
    });
  }).catch((error) => {
    document.documentElement.dataset.akwantuoTaxiLoadError =
      error instanceof Error ? error.message : String(error ?? "Unknown taxi GLB error");
    document.documentElement.dataset.akwantuoVehicleModel = "fallback";
    console.error("[AKWANTUO] Yellow taxi GLB failed to load; retaining drivable fallback.", error);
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
    const diagnosticKey = key === "accelerate" ? "akwantuoAcceleratorLastEvent" : "akwantuoReverseLastEvent";
    let activePointerId: number | null = null;
    const release = (event: PointerEvent) => {
      if (activePointerId === null || event.pointerId !== activePointerId) return;
      activePointerId = null;
      vehicleInput[key] = false;
      button.classList.remove("pressed");
      document.documentElement.dataset[diagnosticKey] = event.type;
      if (key === "accelerate") document.documentElement.dataset.akwantuoAccelerating = "false";
    };
    button.addEventListener("pointerdown", (event) => {
      if (activePointerId !== null) return;
      event.preventDefault();
      activePointerId = event.pointerId;
      vehicleInput[key] = true;
      button.classList.add("pressed");
      document.documentElement.dataset[diagnosticKey] = "pointerdown";
      if (key === "accelerate") document.documentElement.dataset.akwantuoAccelerating = "true";
    });
    // Track release at window level instead of capturing the pointer. This
    // keeps held pedals reliable on iOS Safari and desktop browsers when the
    // pointer moves outside the button while the player is steering.
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", () => {
      activePointerId = null;
      vehicleInput[key] = false;
      button.classList.remove("pressed");
      document.documentElement.dataset[diagnosticKey] = "blur";
      if (key === "accelerate") document.documentElement.dataset.akwantuoAccelerating = "false";
    });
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

  let inVehicle = false, vehicleSpeed = 0, vehicleYaw = Math.PI / 2;
  upgradeAmbientPedestrians = createAmbientLife(app,()=>currentNightLevel,()=>{
    const position=inVehicle?vehicle.getPosition():player.getPosition();return{x:position.x,z:position.z};
  });
  let cameraYaw = 180, cameraPitch = 13, vehicleCameraYawOffset = 0, dragPointer: number | null = null, lastX = 0, lastY = 0;
  const minimap = minimapCanvas ? createCompactMinimap(minimapCanvas) : null;
  let minimapUpdateCount = 0;
  window.addEventListener("pagehide", () => minimap?.destroy(), { once: true });
  document.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target;
    if (target instanceof Element && target.closest("button,.stick,.vehicle-stick")) return;
    dragPointer = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    document.documentElement.dataset.akwantuoCameraDragActive = "true";
    document.documentElement.dataset.akwantuoCameraPointerDown = `${event.pointerId}:${event.pointerType}:${target === canvas}`;
  }, true);
  const updateCameraDrag = (event: PointerEvent) => {
    if (dragPointer !== event.pointerId) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    cameraYaw -= dx * 0.22;
    if (inVehicle) vehicleCameraYawOffset = cameraYaw - vehicleYaw * 180 / Math.PI;
    cameraPitch = clamp(cameraPitch + dy * 0.12, -2, 30);
    lastX = event.clientX;
    lastY = event.clientY;
    // Publish immediately so input diagnostics do not wait for the next
    // throttled world telemetry tick.
    document.documentElement.dataset.akwantuoCameraYaw = cameraYaw.toFixed(2);
    document.documentElement.dataset.akwantuoCameraPitch = cameraPitch.toFixed(2);
    document.documentElement.dataset.akwantuoCameraPointerMove = `${event.pointerId}:${dx.toFixed(1)}:${dy.toFixed(1)}`;
    // Keep the minimap field-of-view indicator in lockstep with touch/mouse
    // camera input instead of waiting for the next throttled simulation tick.
    const mapFocus = inVehicle ? vehicle.getPosition() : player.getPosition();
    const playerHeading = inVehicle ? vehicleYaw * 180 / Math.PI : player.getEulerAngles().y;
    minimap?.update({ x: mapFocus.x, z: mapFocus.z, playerYaw: playerHeading, cameraYaw });
  };
  canvas.addEventListener("pointermove", updateCameraDrag);
  window.addEventListener("pointermove", updateCameraDrag);
  const finishCameraDrag = (event: PointerEvent) => {
    if (dragPointer !== event.pointerId) return;
    dragPointer = null;
    document.documentElement.dataset.akwantuoCameraDragActive = "false";
  };
  document.addEventListener("pointerup", finishCameraDrag);
  document.addEventListener("pointercancel", finishCameraDrag);
  window.addEventListener("pointerup", finishCameraDrag);
  window.addEventListener("pointercancel", finishCameraDrag);

  const walkSpeed = 4.6, sprintSpeed = 8.2;
  // Vehicle speed is metres/second internally; the HUD reports km/h.
  // Tuned for a quick but controllable road car rather than instant arcade launch.
  const vehicleMaxForwardSpeed = 31; // about 112 km/h
  const vehicleMaxReverseSpeed = 8; // about 29 km/h
  const vehicleEngineAcceleration = 5.2;
  const vehicleBrakeDeceleration = 13.5;
  const vehicleSpeedDisplay = document.querySelector<HTMLElement>("#vehicle-speed");
  const vehicleGearDisplay = document.querySelector<HTMLElement>("#vehicle-gear");
  const firstJourneyDestination = { x: 2260, z: -2380, radius: 65 };
  let firstJourneyComplete = false;
  let nearbyInteraction: { id: string; label: string; x: number; z: number; radius: number } | null = null;
  const overlaps = (x: number, z: number) => {
    // Test each rotated building in its own local footprint. Treating every
    // building as north-facing AABB can create invisible barriers across roads.
    const buildingCollision = blockerIndex.query(x, z).some((b) => {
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
  const applyWorldSave = (save: NonNullable<ReturnType<typeof readLocalWorldSave>>) => {
    player.setPosition(save.player.x,0,save.player.z); vehicle.setPosition(save.vehicle.x,0,save.vehicle.z);
    vehicleYaw=save.vehicle.yaw; worldClock=save.world_clock_seconds; firstJourneyComplete=save.first_journey_complete;
    cameraYaw=save.camera.yaw; cameraPitch=save.camera.pitch;
  };
  const createWorldSaveSnapshot = () => parseAkwantuoWorldSave({
    schema_version:1,player:{x:player.getPosition().x,z:player.getPosition().z},
    vehicle:{x:vehicle.getPosition().x,z:vehicle.getPosition().z,yaw:vehicleYaw},
    world_clock_seconds:worldClock,first_journey_complete:firstJourneyComplete,
    camera:{yaw:cameraYaw,pitch:cameraPitch},saved_at:new Date().toISOString()
  });
  const localWorldSave=readLocalWorldSave(); if(localWorldSave)applyWorldSave(localWorldSave);
  let accountHasBeenManuallyChanged=false;
  const setAccountUi=(email?:string)=>{
    const connected=Boolean(email);
    if(accountButton){accountButton.textContent=connected?"SYNCED":"ACCOUNT";accountButton.setAttribute("aria-label",connected?"Player account connected":"Player account");}
    if(accountSignOut)accountSignOut.hidden=!connected;
    if(accountStatus)accountStatus.textContent=connected?"Signed in as "+email+". Your journey is backed up to the cloud.":"Guest mode. Your journey saves on this device. Sign in to sync across devices.";
  };
  const closeAccountPanel=()=>{if(!accountPanel)return;accountPanel.hidden=true;accountPanel.setAttribute("aria-hidden","true");accountButton?.setAttribute("aria-expanded","false");accountButton?.focus();};
  accountButton?.addEventListener("click",()=>{if(!accountPanel)return;accountPanel.hidden=false;accountPanel.setAttribute("aria-hidden","false");accountButton.setAttribute("aria-expanded","true");accountEmail?.focus();});
  accountClose?.addEventListener("click",closeAccountPanel);
  accountPanel?.addEventListener("click",event=>{if(event.target===accountPanel)closeAccountPanel();});
  window.addEventListener("keydown",event=>{if(event.key==="Escape"&&accountPanel&&!accountPanel.hidden)closeAccountPanel();});
  const syncAccountWorldSave=async()=>{
    const cloudSave=await loadCloudWorldSave(),localSave=readLocalWorldSave();
    const cloudTime=cloudSave?Date.parse(cloudSave.saved_at):Number.NEGATIVE_INFINITY;
    const localTime=localSave?Date.parse(localSave.saved_at):Number.NEGATIVE_INFINITY;
    if(cloudSave&&!playerHasTakenControl&&cloudTime>localTime){applyWorldSave(cloudSave);writeLocalWorldSave(cloudSave);return;}
    if(localSave&&(!cloudSave||localTime>cloudTime))await writeCloudWorldSave(localSave);
  };
  accountForm?.addEventListener("submit",async event=>{
    event.preventDefault();const email=accountEmail?.value.trim()??"",password=accountPassword?.value??"";if(!email||!password)return;
    if(accountStatus)accountStatus.textContent="Signing in…";
    try{const session=await signInAkwantuo(email,password);accountHasBeenManuallyChanged=true;setAccountUi(session.user.email??email);await syncAccountWorldSave();if(accountStatus)accountStatus.textContent="Signed in. Your journey is syncing across devices.";}
    catch(error){if(accountStatus)accountStatus.textContent=error instanceof Error?error.message:"Sign in failed.";}
  });
  accountSignUp?.addEventListener("click",async()=>{
    const email=accountEmail?.value.trim()??"",password=accountPassword?.value??"",displayName=accountDisplayName?.value.trim()??"";
    if(!email||!password||password.length<8){if(accountStatus)accountStatus.textContent="Enter an email and a password with at least 8 characters.";return;}
    if(accountStatus)accountStatus.textContent="Creating your player account…";
    try{const result=await signUpAkwantuo(email,password,displayName||"Accra Player");accountHasBeenManuallyChanged=true;
      if(result.session){setAccountUi(result.session.user.email??email);await syncAccountWorldSave();if(accountStatus)accountStatus.textContent="Account created. Your journey is now syncing.";}
      else if(accountStatus)accountStatus.textContent="Account created. Confirm your email, then return here to sign in.";
    }catch(error){if(accountStatus)accountStatus.textContent=error instanceof Error?error.message:"Account creation failed.";}
  });
  accountSignOut?.addEventListener("click",async()=>{
    try{await signOutAkwantuo();accountHasBeenManuallyChanged=true;setAccountUi();if(accountStatus)accountStatus.textContent="Signed out. Your local journey remains saved on this device.";}
    catch(error){if(accountStatus)accountStatus.textContent=error instanceof Error?error.message:"Sign out failed.";}
  });
  void getAkwantuoSession().then(async session=>{
    if(!accountHasBeenManuallyChanged)setAccountUi(session?.user.email);if(!session)return;
    const cloudSave=await loadCloudWorldSave(session),localSave=readLocalWorldSave();
    const cloudTime=cloudSave?Date.parse(cloudSave.saved_at):Number.NEGATIVE_INFINITY,localTime=localSave?Date.parse(localSave.saved_at):Number.NEGATIVE_INFINITY;
    if(cloudSave&&!playerHasTakenControl&&cloudTime>localTime){applyWorldSave(cloudSave);writeLocalWorldSave(cloudSave);}
    else if(localSave&&(!cloudSave||localTime>cloudTime))await writeCloudWorldSave(localSave);
  }).catch(error=>console.warn("[AKWANTUO] Could not restore cloud world save",error));
  window.addEventListener("pagehide",()=>{const save=createWorldSaveSnapshot();if(save)writeLocalWorldSave(save);});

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
    if (inVehicle) { inVehicle = false; const p = vehicle.getPosition(); player.setPosition(p.x - 2.4, 0, p.z); player.enabled = true; cameraYaw = player.getEulerAngles().y; vehicleCameraYawOffset = 0; document.documentElement.dataset.akwantuoCameraYaw = cameraYaw.toFixed(2); vehicleSpeed = 0; grounded = true; if (playerCharacter) playerCharacter.enabled = true; showNotice("You exited the taxi"); }
    else if (canEnter()) { inVehicle = true; const p = vehicle.getPosition(); player.setPosition(p.x, 0, p.z); player.enabled = false; cameraYaw = vehicleYaw * 180 / Math.PI; vehicleCameraYawOffset = 0; document.documentElement.dataset.akwantuoCameraYaw = cameraYaw.toFixed(2); vehicleSpeed = 0; if (playerCharacter) playerCharacter.enabled = false; showNotice("Taxi entered · use accelerator, reverse and steering controls"); }
    else if (nearbyInteraction) { showNotice(nearbyInteraction.label === "USE BENCH" ? "Bench interaction selected" : nearbyInteraction.label); }
    updateButtons();
  };
  interactButton?.addEventListener("click", enter);
  exitButton?.addEventListener("click", enter);
  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyE" && !event.repeat) enter();
    if (event.code === "Space" && !event.repeat) requestJump();
  });

  let elapsed = 0;
  let localSaveElapsed = 0;
  let cloudSaveElapsed = 0;
  let cloudSaveInFlight = false;
  let simulationTime = 0;
  let weatherMaterialElapsed = 0;
  let roadWetness = 0;
  let diagnosticElapsed = 0;
  roadStreaming.setRoadWetness(roadWetness);
  app.on("update", (dt: number) => {
    const step = Math.min(dt, 0.05);
    simulationTime += step;
    const streamFocus = inVehicle ? vehicle.getPosition() : player.getPosition();
    roadStreaming.update({ x: streamFocus.x, z: streamFocus.z });
    studioScene.update({ x: streamFocus.x, z: streamFocus.z });
    diagnosticElapsed += dt;
    if (diagnosticElapsed >= 0.5) {
      diagnosticElapsed = 0;
      const chunks = roadStreaming.getDebugState();
      const activePosition = inVehicle ? vehicle.getPosition() : player.getPosition();
      document.documentElement.dataset.akwantuoLoadedRoadChunks = String(chunks.loadedChunks);
      document.documentElement.dataset.akwantuoPendingRoadChunks = String(chunks.pendingChunks);
      document.documentElement.dataset.akwantuoStreetLights = String(chunks.streetLights);
      document.documentElement.dataset.akwantuoPlayerVehicleHeadlights = (taxiHeadlightBeam.light?.intensity ?? 0).toFixed(2);
      document.documentElement.dataset.akwantuoRoadChunkKeys = chunks.loadedChunkKeys.join(",");
      document.documentElement.dataset.akwantuoPlayerX = activePosition.x.toFixed(2);
      document.documentElement.dataset.akwantuoPlayerZ = activePosition.z.toFixed(2);
      document.documentElement.dataset.akwantuoPlayerY = activePosition.y.toFixed(2);
      const vehiclePosition = vehicle.getPosition();
      document.documentElement.dataset.akwantuoVehicleX = vehiclePosition.x.toFixed(2);
      document.documentElement.dataset.akwantuoVehicleZ = vehiclePosition.z.toFixed(2);
      document.documentElement.dataset.akwantuoVehicleYaw = vehicleYaw.toFixed(3);
      document.documentElement.dataset.akwantuoCameraYaw = cameraYaw.toFixed(2);
      document.documentElement.dataset.akwantuoInVehicle = String(inVehicle);
      document.documentElement.dataset.akwantuoPlayerVehicleHeadlights = taxiHeadlightBeam.light ? "2" : "0";
      document.documentElement.dataset.akwantuoVehicleSpeed = vehicleSpeed.toFixed(2);
      document.documentElement.dataset.akwantuoAccelerating = String(vehicleInput.accelerate);
      document.documentElement.dataset.akwantuoRoadWetness = roadWetness.toFixed(3);
      document.documentElement.dataset.akwantuoWeatherRaining = String(
        (isBrowserTest && browserTestParams.get("akwantuoTestWeather") === "rain") || worldClock % 7200 >= 6000
      );
    }
    worldClock = (worldClock + step * 60) % 86400;
    const hourOfDay = worldClock / 3600;
    // Accra sunrise/sunset and twilight transitions, accelerated so one full
    // in-game day takes 24 real minutes.
    const solarAngle = ((hourOfDay - 6) / 12) * Math.PI;
    const sunElevation = Math.sin(solarAngle);
    const daylightRaw = clamp((sunElevation + 0.14) / 0.38, 0, 1);
    const daylight = daylightRaw * daylightRaw * (3 - 2 * daylightRaw);
    const night = 1 - daylight;
    currentNightLevel = night;
    if (taxiHeadlightBeam.light) taxiHeadlightBeam.light.intensity = night * 12.5;
    taxiHeadlampMaterial.emissive = new Color(0.08+night*0.72,0.06+night*0.56,0.035+night*0.38);
    taxiHeadlampMaterial.update();
    const brakeGlow=vehicleInput.reverse||vehicleSpeed < -0.4?0.72:night*0.12;
    taxiTaillampMaterial.emissive=new Color(0.06+brakeGlow,0.006,0.004);
    taxiTaillampMaterial.update();
    roadStreaming.setNightLevel(night);
    if (sun.light) {
      sun.light.intensity = 0.025 + daylight * 1.45;
      sun.setEulerAngles(90 - sunElevation * 72, hourOfDay * 15 + 90, 0);
    }
    if (moonLight.light) moonLight.light.intensity = 0.025 + night * 0.48;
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
      const atmosphericColor = new Color(
        0.006 + daylight * 0.57 + starFade * 0.018,
        0.012 + daylight * 0.66 + starFade * 0.025,
        0.035 + daylight * 0.68 + starFade * 0.055
      );
      camera.camera.clearColor = atmosphericColor;
      app.scene.fog.color = atmosphericColor;
    }

    // Tropical showers cycle slowly: one 2-hour in-game weather cycle, with a
    // 20-minute shower window. Reuse 24 streaks around the active player.
    const weatherPhase = worldClock % 7200;
    const raining = (isBrowserTest && browserTestParams.get("akwantuoTestWeather") === "rain") || weatherPhase >= 6000;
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
      // The opposite pedal brakes first; reverse only engages after the car
      // has slowed to a near stop. This prevents instant direction changes.
      if (accelerating && !reversing) {
        if (vehicleSpeed < 0) {
          vehicleSpeed = Math.min(0, vehicleSpeed + vehicleBrakeDeceleration * step);
        } else {
          const speedRatio = clamp(vehicleSpeed / vehicleMaxForwardSpeed, 0, 1);
          const powerFade = 1 - 0.72 * speedRatio * speedRatio;
          vehicleSpeed = Math.min(vehicleMaxForwardSpeed,
            vehicleSpeed + vehicleEngineAcceleration * powerFade * step);
        }
      } else if (reversing && !accelerating) {
        if (vehicleSpeed > 0) {
          vehicleSpeed = Math.max(0, vehicleSpeed - vehicleBrakeDeceleration * step);
        } else {
          vehicleSpeed = Math.max(-vehicleMaxReverseSpeed, vehicleSpeed - 3.8 * step);
        }
      } else {
        // Rolling resistance and aerodynamic drag gently bring the car to rest.
        const coastDeceleration = (0.55 + Math.abs(vehicleSpeed) * 0.035) * step;
        vehicleSpeed = Math.abs(vehicleSpeed) <= coastDeceleration
          ? 0
          : vehicleSpeed - Math.sign(vehicleSpeed) * coastDeceleration;
      }
      // Steering authority rises with road speed, so the car cannot spin in
      // place. Wet roads reduce available grip slightly but never disable input.
      const speedForSteering = clamp(Math.abs(vehicleSpeed) / 7, 0, 1);
      const wetGrip = 1 - roadWetness * 0.28;
      const yawRate = steer * speedForSteering * 1.22 * wetGrip * (vehicleSpeed >= 0 ? 1 : -1);
      vehicleYaw += yawRate * step;
      cameraYaw = vehicleYaw * 180 / Math.PI + vehicleCameraYawOffset;
      // Publish the follow-camera heading immediately; the broader world diagnostics are throttled.
      document.documentElement.dataset.akwantuoCameraYaw = cameraYaw.toFixed(2);
      const nextX = vehicle.getPosition().x + Math.sin(vehicleYaw) * vehicleSpeed * step;
      const nextZ = vehicle.getPosition().z + Math.cos(vehicleYaw) * vehicleSpeed * step;
      if (!overlaps(nextX, nextZ) && nextX > -8000 && nextX < 13000 && nextZ > -4050 && nextZ < 8500) vehicle.setPosition(nextX, 0, nextZ);
      vehicle.setEulerAngles(0, vehicleYaw * 180 / Math.PI, 0);
      // Rotate the four authored wheel pivots using the actual vehicle speed.
      const wheelRotation = vehicleSpeed * step / 0.34 * 180 / Math.PI;
      taxiWheelNodes.forEach((wheel,index)=>{
        const base=taxiWheelBaseAngles[index];
        if(base)wheel.setLocalEulerAngles(base.x+wheelRotation,base.y,base.z);
      });
      // Subtle chassis movement communicates suspension and weight transfer
      // without adding physics bodies or expensive per-frame allocations.
      const rollTarget = -steer * clamp(Math.abs(vehicleSpeed) / 18, 0, 1) * 3.2;
      const pitchTarget = accelerating && !reversing ? -1.1 :
        reversing && !accelerating && vehicleSpeed < 0 ? 0.7 :
        reversing && !accelerating && vehicleSpeed > 0 ? 1.0 : 0;
      vehicleBodyRoll += (rollTarget - vehicleBodyRoll) * Math.min(1, step * 7);
      vehicleBodyPitch += (pitchTarget - vehicleBodyPitch) * Math.min(1, step * 5);
      vehicleVisualPivot.setLocalEulerAngles(vehicleBodyPitch, 0, vehicleBodyRoll);
      const vehiclePosition = vehicle.getPosition();
      if (vehicleSpeedDisplay) vehicleSpeedDisplay.textContent = String(Math.round(Math.abs(vehicleSpeed) * 3.6));
      if (vehicleGearDisplay) vehicleGearDisplay.textContent =
        vehicleSpeed < -0.15 ? "REVERSE" : Math.abs(vehicleSpeed) < 0.15 && !accelerating ? "PARK" : "DRIVE";
      player.setPosition(vehiclePosition.x, vehiclePosition.y, vehiclePosition.z);
      if (!firstJourneyComplete && Math.hypot(vehiclePosition.x - firstJourneyDestination.x, vehiclePosition.z - firstJourneyDestination.z) <= firstJourneyDestination.radius) {
        firstJourneyComplete = true;
        vehicleSpeed = 0;
        showNotice("FIRST JOURNEY COMPLETE · Welcome to Labadi Beach!");
      }
      if (exitButton) exitButton.hidden = false;
    } else {
      // Return the parked vehicle's body to a neutral suspension stance after exit.
      vehicleBodyRoll += (0 - vehicleBodyRoll) * Math.min(1, step * 5);
      vehicleBodyPitch += (0 - vehicleBodyPitch) * Math.min(1, step * 4);
      vehicleVisualPivot.setLocalEulerAngles(vehicleBodyPitch, 0, vehicleBodyRoll);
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
    if (mapViewActive) {
      // Elevated oblique view of the live 3D scene: roads, buildings, coastline
      // and landmarks remain real world geometry and continue streaming nearby.
      const mapDistance = 190;
      const mapHeight = 165;
      camera.setPosition(focus.x - Math.sin(yaw) * mapDistance, focus.y + mapHeight, focus.z - Math.cos(yaw) * mapDistance);
      camera.lookAt(focus.x, focus.y, focus.z);
      if (camera.camera) { camera.camera.fov = 48; camera.camera.farClip = 900; }
    } else {
      const distance = inVehicle ? 10 : 7.5;
      const height = inVehicle ? 4.4 : 3.6;
      camera.setPosition(focus.x - Math.sin(yaw) * distance, focus.y + height + cameraPitch * 0.08, focus.z - Math.cos(yaw) * distance);
      camera.lookAt(focus.x, focus.y + 1.15, focus.z);
      if (camera.camera) { camera.camera.fov = 60; camera.camera.farClip = 280; }
    }
    if (elapsed > 0.10) {
      updateButtons();
      const mapFocus = inVehicle ? vehicle.getPosition() : player.getPosition();
      const playerHeading = inVehicle ? vehicleYaw * 180 / Math.PI : player.getEulerAngles().y;
      minimap?.update({ x: mapFocus.x, z: mapFocus.z, playerYaw: playerHeading, cameraYaw });
      if (isBrowserTest) {
        minimapUpdateCount += 1;
        document.documentElement.dataset.akwantuoMinimapFocusX = mapFocus.x.toFixed(2);
        document.documentElement.dataset.akwantuoMinimapFocusZ = mapFocus.z.toFixed(2);
        document.documentElement.dataset.akwantuoMinimapUpdateCount = String(minimapUpdateCount);
      }
      elapsed = 0;
    }
    elapsed += step;
    if (status) status.textContent = firstJourneyComplete ? "LABADI BEACH · ARRIVED" : inVehicle ? "TAXI · DRIVING" : "OSU · EXPLORATION";
    if (objective) objective.textContent = firstJourneyComplete ? "Journey complete · Welcome to Labadi Beach!" : inVehicle ? "Drive towards Labadi Beach" : "Explore Osu and find the taxi";
    if (hint) hint.textContent = firstJourneyComplete ? "FIRST JOURNEY complete · You can explore Labadi Beach" : inVehicle ? "Steer with the joystick · Hold GAS or BRAKE / REVERSE · Reach the Labadi Beach stop · Tap the door to exit" : "Push fully to sprint · Tap ↑ to jump · Drag to look";
    if (healthFill) healthFill.style.width = "100%";
    if (healthValue) healthValue.textContent = "100";
    localSaveElapsed += step;
    if (localSaveElapsed >= 8) { localSaveElapsed = 0; const save=createWorldSaveSnapshot(); if(save)writeLocalWorldSave(save); }
    cloudSaveElapsed += step;
    if (cloudSaveElapsed >= 45 && !cloudSaveInFlight) {
      cloudSaveElapsed=0;const save=createWorldSaveSnapshot();
      if(save){cloudSaveInFlight=true;void writeCloudWorldSave(save).catch(error=>console.warn("[AKWANTUO] Cloud world save failed",error)).finally(()=>{cloudSaveInFlight=false;});}
    }
  });

  if (isBrowserTest) {
    (window as Window & {
      __akwantuoTestHooks?: {
        movePlayerTo: (x: number, z: number) => void;
        getPlayerY: () => number;
        getJumpState: () => { grounded: boolean; jumpRequested: boolean; y: number };
        getVehicleState: () => { inVehicle: boolean; yaw: number; stickX: number; speed: number; simulationTime: number; playerX: number; playerZ: number; vehicleX: number; vehicleZ: number; canEnter: boolean };
        saveWorldNow: () => unknown;
        setWorldClock: (seconds: number) => void;
        getWorldVisualDiagnostics: () => { osuProvisionShop: boolean; osuPharmacyShop: boolean; loadedChunkKeys: string[]; pendingChunks: number; nightLevel: number; streetlightIntensity: number; streetLights: number };
      };
    }).__akwantuoTestHooks = {
      movePlayerTo: (x, z) => {
        if (!Number.isFinite(x) || !Number.isFinite(z)) return;
        player.setPosition(x, 0, z);
        roadStreaming.update({ x, z });
      },
      getPlayerY: () => player.getPosition().y,
      getJumpState: () => ({ grounded, jumpRequested, y: player.getPosition().y }),
      getVehicleState: () => ({ inVehicle, yaw: vehicleYaw, stickX: vehicleStickX, speed: vehicleSpeed, simulationTime, playerX: player.getPosition().x, playerZ: player.getPosition().z, vehicleX: vehicle.getPosition().x, vehicleZ: vehicle.getPosition().z, canEnter: canEnter() }),
      saveWorldNow: () => { const save=createWorldSaveSnapshot();if(save)writeLocalWorldSave(save);return save; },
      setWorldClock: (seconds) => { if(Number.isFinite(seconds))worldClock=clamp(seconds,0,86399); },
      getWorldVisualDiagnostics: () => {
        const chunks = roadStreaming.getDebugState();
        return {
          osuProvisionShop: !!app.root.findByName("Osu neighbourhood frontage PROVISIONS shop structure"),
          osuPharmacyShop: !!app.root.findByName("Osu neighbourhood frontage PHARMACY shop structure"),
          loadedChunkKeys: chunks.loadedChunkKeys,
          pendingChunks: chunks.pendingChunks,
          nightLevel: chunks.nightLevel,
          streetlightIntensity: chunks.streetlightIntensity,
          streetLights: chunks.streetLights,
          taxiHeadlightIntensity: taxiHeadlightBeam.light?.intensity ?? 0
        };
      }
    };
  }
  window.addEventListener("resize", () => app.resizeCanvas());
  if (status) status.textContent = "GREATER ACCRA · GHANA";
  loadingMessage && (loadingMessage.textContent = "Ready — welcome to Accra.");
  window.setTimeout(() => loading?.classList.add("done"), 400);
  document.documentElement.dataset.akwantuoTaxiX = String(world.taxiSpawn.x);
  document.documentElement.dataset.akwantuoTaxiZ = String(world.taxiSpawn.z);
  document.documentElement.dataset.akwantuoWorldSaveStatus = "local-ready";
  document.documentElement.dataset.akwantuoPlayCanvasReady = "true";
  document.documentElement.dataset.akwantuoWorldSlice = "osu-labadi-prototype";
}

boot().catch((error) => {
  console.error("AKWANTUO PlayCanvas startup failed", error);
  loadingMessage && (loadingMessage.textContent = "The world could not start. Refresh to retry.");
  document.documentElement.dataset.akwantuoPlayCanvasReady = "false";
  document.documentElement.dataset.akwantuoStartupError = error instanceof Error ? error.message.slice(0, 3000) : String(error).slice(0, 3000);
});
