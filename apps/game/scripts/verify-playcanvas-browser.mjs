import { chromium } from "playwright";
import { WorldChunkManager } from "../src/world/chunkManager.ts";

const origin = "http://127.0.0.1:4173";
const failures = [];

async function verifyChunkManagerLifecycle() {
  const loaded = new Set();
  const unloaded = [];
  const manager = new WorldChunkManager({
    chunkSize: 600,
    loadRadius: 100,
    unloadRadius: 150,
    maxConcurrentLoads: 1,
    loadChunk: async key => {
      loaded.add(key);
      return { dispose: () => { loaded.delete(key); } };
    },
    onChunkUnloaded: key => unloaded.push(key)
  });
  const waitForIdle = async () => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 0));
      if (manager.getPendingChunkKeys().length === 0) return;
    }
    throw new Error("chunk manager did not finish queued loads");
  };

  manager.update({ x: 100, z: 100 });
  await waitForIdle();
  if (!loaded.has("0:0")) throw new Error("chunk manager did not load the initial player chunk");

  manager.update({ x: 800, z: 100 });
  await waitForIdle();
  if (!loaded.has("1:0") || loaded.has("0:0") || !unloaded.includes("0:0")) {
    throw new Error("chunk manager did not load the new chunk and unload the distant chunk: " +
      JSON.stringify({ loaded: [...loaded], unloaded }));
  }
  manager.dispose();
  console.log("chunk manager: load, move, load-new and unload-distant lifecycle passed");
}

await verifyChunkManagerLifecycle();

const targets = [
  { name: "desktop", viewport: { width: 1440, height: 1000 }, isMobile: false, hasTouch: false },
  {
    name: "iphone-8-plus-webgl2",
    viewport: { width: 414, height: 736 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1"
  },
  {
    name: "iphone-8-compact-webgl2",
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1"
  }
];

const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"]
});

try {
  for (const target of targets) {
    const context = await browser.newContext({
      viewport: target.viewport,
      isMobile: target.isMobile,
      hasTouch: target.hasTouch,
      deviceScaleFactor: target.deviceScaleFactor ?? 1,
      userAgent: target.userAgent
    });
    const page = await context.newPage();
    const tap = locator => target.isMobile ? locator.tap() : locator.click();
    const drag = async (from, to, holdMs = 0) => {
      if (!target.isMobile) {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 6 });
        if (holdMs > 0) await page.waitForTimeout(holdMs);
        await page.mouse.up();
        return;
      }
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: from.x, y: from.y, id: 1 }]
      });
      for (let step = 1; step <= 6; step += 1) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{
            x: from.x + (to.x - from.x) * step / 6,
            y: from.y + (to.y - from.y) * step / 6,
            id: 1
          }]
        });
      }
      if (holdMs > 0) await page.waitForTimeout(holdMs);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    };
    const hold = async (point, durationMs) => {
      if (!target.isMobile) {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
        await page.waitForTimeout(durationMs);
        await page.mouse.up();
        return;
      }
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: point.x, y: point.y, id: 2 }]
      });
      await page.waitForTimeout(durationMs);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    };
    const sameOriginFailures = [];
    const pageErrors = [];
    let intentionalReload = false;
    const consoleErrors = [];
    let playerAssetStatus = null, playerAssetBytes = null;
    let maleNpcAssetStatus = null, maleNpcAssetBytes = null;
    let femaleAssetStatus = null, femaleAssetBytes = null;
    let vehicleAssetStatus = null;
    const decoderStatuses = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("requestfailed", request => {
      const failure = request.failure()?.errorText ?? "request failed";
      // The explicit persistence reload below can cancel lazy-import fetches
      // from the previous document. Those cancellations are expected, not
      // broken same-origin assets.
      // Chromium may finish canceling lazy imports from the previous
      // document after the reload has completed. ERR_ABORTED is a navigation
      // cancellation, not a failed same-origin asset response.
      if (failure === "net::ERR_ABORTED") return;
      if (request.url().startsWith(origin)) sameOriginFailures.push(request.url() + " — " + failure);
    });
    page.on("response", response => {
      if (response.url().startsWith(origin) && response.status() >= 400) {
        sameOriginFailures.push(response.status() + " " + response.url());
      }
      if (response.url().includes("/assets/characters/generated/player.glb")) {
        playerAssetStatus = response.status();
        playerAssetBytes = Number(response.headers()["content-length"] ?? 0) || null;
      }
      if (response.url().includes("/assets/characters/generated/male-npc.glb")) {
        maleNpcAssetStatus = response.status(); maleNpcAssetBytes = Number(response.headers()["content-length"] ?? 0) || null;
      }
      if (response.url().includes("/assets/characters/generated/female.glb")) {
        femaleAssetStatus = response.status(); femaleAssetBytes = Number(response.headers()["content-length"] ?? 0) || null;
      }
      if (response.url().includes("/models/yellow-taxi/v1/lod0.glb")) vehicleAssetStatus = response.status();
      if (response.url().includes("meshopt_decoder.mjs") || response.url().toLowerCase().includes("basis")) {
        decoderStatuses.push({ url: response.url(), status: response.status() });
      }
    });

    await page.goto(origin + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForURL("**/playcanvas.html", { timeout: 10000 });
    const response = await page.goto(origin + "/playcanvas.html?akwantuoTestWeather=rain", { waitUntil: "domcontentloaded", timeout: 30000 });
    if (!response || response.status() !== 200) throw new Error(target.name + ": PlayCanvas entry returned " + (response?.status() ?? "no response"));

    await page.waitForFunction(() => {
      const state = document.documentElement.dataset.akwantuoPlayCanvasReady;
      return state === "true" || state === "false";
    }, { timeout: 60000 });

    const boot = await page.evaluate(() => ({
      ready: document.documentElement.dataset.akwantuoPlayCanvasReady,
      startupError: document.documentElement.dataset.akwantuoStartupError ?? "",
      deviceType: document.documentElement.dataset.akwantuoDeviceType ?? "",
      isWebGL2: document.documentElement.dataset.akwantuoIsWebGL2 ?? "",
      renderer: document.documentElement.dataset.akwantuoRenderer ?? "",
      requestedRenderer: document.documentElement.dataset.akwantuoRequestedRenderer ?? "",
      pixelRatioCap: Number(document.documentElement.dataset.akwantuoPixelRatioCap ?? 0),
      worldStatus: document.querySelector("#world-status")?.textContent ?? "",
      loadingMessage: document.querySelector("#loading-message")?.textContent ?? "",
      canvas: (() => {
        const element = document.querySelector("#application");
        const rect = element?.getBoundingClientRect();
        return !!element && !!rect && rect.width > 0 && rect.height > 0;
      })(),
      controls: ["#stick", "#jump", "#interact", "#map-toggle", "#vehicle-controls", "#accelerate", "#reverse", "#exit"]
        .map(selector => [selector, !!document.querySelector(selector)])
    }));

    if (boot.ready !== "true") throw new Error(target.name + ": PlayCanvas boot failed: " + JSON.stringify(boot));
    if (!boot.canvas) throw new Error(target.name + ": game canvas is missing or has zero size");
    if (boot.controls.some(([, exists]) => !exists)) throw new Error(target.name + ": one or more actual PlayCanvas controls are missing: " + JSON.stringify(boot.controls));
    if (target.isMobile && (boot.requestedRenderer !== "webgl2" || boot.pixelRatioCap > 1.01 || boot.deviceType !== "webgl2" || boot.isWebGL2 !== "true")) {
      throw new Error(target.name + ": Apple touch renderer policy did not select low-memory WebGL2: " + JSON.stringify(boot));
    }
    // The player is a real, rigged animated GLB; verify its request and that
    // PlayCanvas attached visible meshes rather than accepting an empty player.
    await page.waitForFunction(() => {
      const model = document.documentElement.dataset.akwantuoPlayerModel;
      return Boolean(model) && model !== "loading";
    }, undefined, { timeout: 30000 });
    const playerModel = await page.evaluate(() => document.documentElement.dataset.akwantuoPlayerModel ?? "");
    if (playerAssetStatus !== 200 || (!playerModel.startsWith("3d-visible") && playerModel !== "animated-3d")) {
      throw new Error(target.name + ": player GLB path/load/instantiation failed: " + JSON.stringify({ playerAssetStatus, playerAssetBytes, playerModel }));
    }
    await page.waitForFunction(() =>
      document.documentElement.dataset.akwantuoMaleNpcModel === "loaded" &&
      document.documentElement.dataset.akwantuoFemaleNpcModel === "loaded" &&
      Number(document.documentElement.dataset.akwantuoRiggedPedestrians ?? 0) >= 10,
      { timeout: 30000 }
    );
    // The detailed taxi GLB is intentionally loaded asynchronously after the
    // player and crowd. Wait for its real mesh hierarchy and all four wheel
    // pivots instead of sampling a valid-but-still-loading intermediate state.
    await page.waitForFunction(() =>
      document.documentElement.dataset.akwantuoTaxiLod === "lod0" &&
      Number(document.documentElement.dataset.akwantuoTaxiWheelNodes ?? 0) === 4,
      undefined, { timeout: 30000 }
    );
    if (maleNpcAssetStatus !== 200 || femaleAssetStatus !== 200 ||
        (maleNpcAssetBytes !== null && maleNpcAssetBytes > 8*1024*1024) ||
        (femaleAssetBytes !== null && femaleAssetBytes > 8*1024*1024)) {
      throw new Error(target.name + ": Ghanaian male/female NPC GLBs failed or exceeded their 8 MB budgets.");
    }
    await page.waitForFunction(() => {
      const el = document.querySelector("#loading");
      return !!el && el.classList.contains("done");
    }, { timeout: 15000 });

    await page.waitForFunction(() =>
      Number(document.documentElement.dataset.akwantuoLoadedRoadChunks ?? 0) > 0,
      { timeout: 30000 }
    );
    const runtime = await page.evaluate(() => ({
      loadedChunks: Number(document.documentElement.dataset.akwantuoLoadedRoadChunks ?? 0),
      pendingChunks: Number(document.documentElement.dataset.akwantuoPendingRoadChunks ?? 0),
      chunkKeys: document.documentElement.dataset.akwantuoRoadChunkKeys ?? "",
      playerX: Number(document.documentElement.dataset.akwantuoPlayerX ?? NaN),
      playerY: Number(document.documentElement.dataset.akwantuoPlayerY ?? NaN),
      playerZ: Number(document.documentElement.dataset.akwantuoPlayerZ ?? NaN),
      maleNpcModel: document.documentElement.dataset.akwantuoMaleNpcModel ?? "",
      femaleNpcModel: document.documentElement.dataset.akwantuoFemaleNpcModel ?? "",
      riggedPedestrians: Number(document.documentElement.dataset.akwantuoRiggedPedestrians ?? 0),
      activePedestrians: Number(document.documentElement.dataset.akwantuoActivePedestrians ?? 0),
      malePedestrians: Number(document.documentElement.dataset.akwantuoMalePedestrians ?? 0),
      femalePedestrians: Number(document.documentElement.dataset.akwantuoFemalePedestrians ?? 0),
      kenteMalePedestrians: Number(document.documentElement.dataset.akwantuoKenteMalePedestrians ?? 0),
      vehicleModel: document.documentElement.dataset.akwantuoVehicleModel ?? "",
      taxiLod: document.documentElement.dataset.akwantuoTaxiLod ?? "",
      taxiWheelNodes: Number(document.documentElement.dataset.akwantuoTaxiWheelNodes ?? 0),
      taxiLoadError: document.documentElement.dataset.akwantuoTaxiLoadError ?? "",
      vehicleYaw: Number(document.documentElement.dataset.akwantuoVehicleYaw ?? NaN),
      wetness: Number(document.documentElement.dataset.akwantuoRoadWetness ?? NaN),
      raining: document.documentElement.dataset.akwantuoWeatherRaining,
      streetLights: Number(document.documentElement.dataset.akwantuoStreetLights ?? 0),
      trafficSignals: Number(document.documentElement.dataset.akwantuoTrafficSignals ?? 0),
      trafficGlbModels: Number(document.documentElement.dataset.akwantuoTrafficGlbModels ?? 0),
      trafficGlbFallbacks: Number(document.documentElement.dataset.akwantuoTrafficGlbFallbacks ?? 0),
      darkVehicleGlazing: Number(document.documentElement.dataset.akwantuoDarkVehicleGlazing ?? 0),
      clippedRoadSegments: Number(document.documentElement.dataset.akwantuoRoadSegmentsClippedAtBuildings ?? 0),
      cedarCrestHomes: Number(document.documentElement.dataset.akwantuoCedarCrestHomes ?? 0),
      cedarCrestRoadPieces: Number(document.documentElement.dataset.akwantuoCedarCrestRoadPieces ?? 0),
      cedarCrestVehicleProps: Number(document.documentElement.dataset.akwantuoCedarCrestVehicleProps ?? -1),
      cedarCrestGarages: Number(document.documentElement.dataset.akwantuoCedarCrestGarages ?? 0),
      cedarCrestPools: Number(document.documentElement.dataset.akwantuoCedarCrestPools ?? 0),
      cedarCrestFlowerBeds: Number(document.documentElement.dataset.akwantuoCedarCrestFlowerBeds ?? 0),
      vehicleHeadlights: Number(document.documentElement.dataset.akwantuoVehicleHeadlights ?? 0),
      instructionPanel: Boolean(document.querySelector(".mission")),
      playerVehicleHeadlights: Number(document.documentElement.dataset.akwantuoPlayerVehicleHeadlights ?? 0),
      trafficVehicles: Number(document.documentElement.dataset.akwantuoTrafficVehicles ?? 0),
      minimap: (() => {
        const canvas = document.querySelector("#minimap");
        const context = canvas?.getContext("2d");
        if (!canvas || !context) return false;
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) return true;
        return false;
      })()
    }))

    await tap(page.locator("#account-button"));
    await page.waitForFunction(() => document.querySelector("#account-panel")?.hidden === false, { timeout: 5000 });
    const accountLayout = await page.evaluate(() => ({
      status: document.querySelector("#account-status")?.textContent ?? "",
      scrollWidth: document.documentElement.scrollWidth, viewportWidth: window.innerWidth
    }));
    if (!/Guest mode/i.test(accountLayout.status) || accountLayout.scrollWidth > accountLayout.viewportWidth + 1) {
      throw new Error(target.name + ": account panel failed its guest-mode/mobile-layout check: " + JSON.stringify(accountLayout));
    }
    await tap(page.locator("#account-close"));
    if (runtime.maleNpcModel !== "loaded" || runtime.femaleNpcModel !== "loaded" ||
        runtime.riggedPedestrians < 10 || runtime.kenteMalePedestrians < 1 || runtime.femalePedestrians < 4) {
      throw new Error(target.name + ": mixed Ghanaian pedestrian population did not load: " + JSON.stringify(runtime));
    }
;
    if (Math.abs(runtime.playerX-1570.5)>0.6 || Math.abs(runtime.playerZ+1421)>0.6) {
      throw new Error(target.name + ": player must spawn on the light concrete apron beside the taxi rank, not in the asphalt bay: "+JSON.stringify({x:runtime.playerX,z:runtime.playerZ}));
    }
    if (runtime.loadedChunks < 1 || !runtime.chunkKeys || !Number.isFinite(runtime.playerX) ||
        !Number.isFinite(runtime.playerZ) || !Number.isFinite(runtime.wetness) || !runtime.minimap) {
      throw new Error(target.name + ": world/road-streaming/weather/minimap diagnostics invalid: " + JSON.stringify(runtime));
    }
    if (runtime.cedarCrestHomes !== 12 || runtime.cedarCrestRoadPieces < 20 ||
        runtime.cedarCrestVehicleProps !== 0 || runtime.cedarCrestGarages !== 12 ||
        runtime.cedarCrestPools !== 12 || runtime.cedarCrestFlowerBeds < 90) {
      throw new Error(target.name + ": Cedar Crest Estates homes, garages, pools, landscaping, access roads or vehicle-free check failed: " + JSON.stringify(runtime));
    }
    if (runtime.taxiLod !== "lod0" || runtime.taxiWheelNodes !== 4 || vehicleAssetStatus !== 200) {
      throw new Error(target.name + ": detailed CC0 taxi LOD0 or animated wheel pivots failed: "+JSON.stringify({taxiLod:runtime.taxiLod,wheels:runtime.taxiWheelNodes,vehicleAssetStatus,loadError:runtime.taxiLoadError,pageErrors,consoleErrors:consoleErrors.slice(-8)}));
    }
    if (runtime.streetLights < 1 || runtime.trafficSignals !== 13 || runtime.trafficVehicles !== 8 || runtime.instructionPanel || runtime.playerVehicleHeadlights !== 2) {
      throw new Error(target.name + ": streamed streetlights, junction signals, ambient traffic or HUD cleanup are invalid: " + JSON.stringify(runtime));
    }
    await page.waitForFunction(() =>
      Number(document.documentElement.dataset.akwantuoTrafficGlbModels ?? 0) +
      Number(document.documentElement.dataset.akwantuoTrafficGlbFallbacks ?? 0) === 8,
    undefined, { timeout: 45000 });
    const fleetModels = await page.evaluate(() => ({
      models: Number(document.documentElement.dataset.akwantuoTrafficGlbModels ?? 0),
      fallbacks: Number(document.documentElement.dataset.akwantuoTrafficGlbFallbacks ?? 0),
      darkGlazing: Number(document.documentElement.dataset.akwantuoDarkVehicleGlazing ?? 0)
    }));
    if (fleetModels.models !== 8 || fleetModels.fallbacks !== 0) {
      throw new Error(target.name + ": one or more ambient traffic units fell back to box geometry: " + JSON.stringify(fleetModels));
    }
    await page.waitForFunction(() => Number(document.documentElement.dataset.akwantuoVehicleHeadlights ?? 0) >= 8, { timeout: 20000 });
    const headlightCount = await page.evaluate(() => Number(document.documentElement.dataset.akwantuoVehicleHeadlights ?? 0));
    if (headlightCount < 8) {
      throw new Error(target.name + ": ambient vehicles are missing forward headlights: " + headlightCount);
    }
    await page.waitForFunction(() => Boolean(document.documentElement.dataset.akwantuoTrafficPositions) &&
      Boolean(document.documentElement.dataset.akwantuoTrafficSignalStates));
    const trafficBefore = await page.evaluate(() => ({
      positions: JSON.parse(document.documentElement.dataset.akwantuoTrafficPositions ?? "[]"),
      signalStates: JSON.parse(document.documentElement.dataset.akwantuoTrafficSignalStates ?? "{}")
    }));
    if (trafficBefore.positions.length !== 8 ||
        trafficBefore.signalStates.green + trafficBefore.signalStates.amber + trafficBefore.signalStates.red !== 13) {
      throw new Error(target.name + ": live traffic/signal diagnostics are inconsistent: " + JSON.stringify(trafficBefore));
    }
    await page.waitForFunction((before) => {
      const after = JSON.parse(document.documentElement.dataset.akwantuoTrafficPositions ?? "[]");
      return before.some((unit) => {
        const current = after.find((candidate) => candidate.name === unit.name);
        return current && Math.hypot(current.x - unit.x, current.z - unit.z) > 0.5;
      });
    }, trafficBefore.positions, { timeout: 35000 }).catch(() => null);
    const trafficAfter = await page.evaluate(() => JSON.parse(document.documentElement.dataset.akwantuoTrafficPositions ?? "[]"));
    const trafficMoved = trafficBefore.positions.some((before) => {
      const after = trafficAfter.find((unit) => unit.name === before.name);
      return after && Math.hypot(after.x - before.x, after.z - before.z) > 0.5;
    });
    if (!trafficMoved) throw new Error(target.name + ": ambient traffic did not move within 5 seconds; before=" + JSON.stringify(trafficBefore.positions) + "; after=" + JSON.stringify(trafficAfter));

    // Toggle the current live 3D map camera mode (the former destination-panel
    // UI was removed when the compact minimap and in-world 3D map were unified).
    await tap(page.locator("#map-toggle"));
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoMapView === "3d");
    const mapMode = await page.evaluate(() => ({
      mode: document.documentElement.dataset.akwantuoMapView ?? "",
      pressed: document.querySelector("#map-toggle")?.getAttribute("aria-pressed") ?? "",
      label: document.querySelector("#map-toggle")?.textContent?.trim() ?? "",
      activeClass: document.querySelector("#game")?.classList.contains("map-view-active") ?? false,
      scrollWidth: document.documentElement.scrollWidth
    }));
    if (mapMode.mode !== "3d" || mapMode.pressed !== "true" ||
        mapMode.label !== "RETURN TO GAME" || !mapMode.activeClass) {
      throw new Error(target.name + ": live 3D map mode did not activate: " + JSON.stringify(mapMode));
    }
    if (target.isMobile && mapMode.scrollWidth > target.viewport.width + 1) {
      throw new Error(target.name + ": 3D map mode causes horizontal overflow: " + JSON.stringify(mapMode));
    }
    await tap(page.locator("#map-toggle"));
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoMapView === "game");
    const returnedToGame = await page.locator("#map-toggle").getAttribute("aria-pressed");
    if (returnedToGame !== "false") throw new Error(target.name + ": 3D map mode did not return to gameplay");

    // The live game uses the yellow taxi GLB; verify that exact asset and
    // reject the procedural fallback rather than checking the retired sports-car path.
    await page.waitForFunction(() => {
      const model = document.documentElement.dataset.akwantuoVehicleModel;
      return model === "taxi-3d" || model === "fallback";
    }, undefined, { timeout: 30000 });
    const vehicleModel = await page.evaluate(() => document.documentElement.dataset.akwantuoVehicleModel ?? "");
    if (vehicleModel !== "taxi-3d" || vehicleAssetStatus !== 200) {
      throw new Error(target.name + ": yellow taxi GLB did not load: " + JSON.stringify({ vehicleModel, vehicleAssetStatus }));
    }
    const meshoptDecoder = decoderStatuses.find(item => item.url.includes("meshopt_decoder.mjs"));
    const decoderFailures = decoderStatuses.filter(item => item.status >= 400);
    if (!meshoptDecoder || meshoptDecoder.status !== 200 || decoderFailures.length) {
      throw new Error(target.name + ": compressed-model decoder assets did not load: " + JSON.stringify(decoderStatuses));
    }
    if (playerAssetBytes && playerAssetBytes > 10 * 1024 * 1024) {
      throw new Error(target.name + ": generated player GLB exceeds the 10 MB mobile budget: " + playerAssetBytes + " bytes");
    }

    // Capture the real starting district before the chunk-stream test moves the
    // player into a deliberately empty outer grid cell. Wait for its first
    // streamed road chunk so the screenshot is not just the base terrain.
    await page.waitForFunction(() =>
      (document.documentElement.dataset.akwantuoRoadChunkKeys ?? "").split(",").includes("1:-3"),
      undefined, { timeout: 15000 }
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: "artifacts/akwantuo-" + target.name + "-playcanvas-audit.png", fullPage: false, timeout: 60000, animations: "disabled" });

    // Camera drag must rotate the live third-person camera.
    const cameraBefore = await page.evaluate(() => Number(document.documentElement.dataset.akwantuoCameraYaw ?? 0));
    const canvasRect = await page.locator("#application").boundingBox();
    if (!canvasRect) throw new Error(target.name + ": game canvas has no bounds.");
    await drag(
      { x: canvasRect.x + canvasRect.width * 0.72, y: canvasRect.y + canvasRect.height * 0.45 },
      { x: canvasRect.x + canvasRect.width * 0.78, y: canvasRect.y + canvasRect.height * 0.45 }
    );
    await page.waitForTimeout(650);
    const cameraAfter = await page.evaluate(() => Number(document.documentElement.dataset.akwantuoCameraYaw ?? 0));
    if (Math.abs(cameraAfter - cameraBefore) < 0.2) {
      const cameraInput = await page.evaluate(() => ({
        yaw: document.documentElement.dataset.akwantuoCameraYaw ?? "",
        pitch: document.documentElement.dataset.akwantuoCameraPitch ?? "",
        dragActive: document.documentElement.dataset.akwantuoCameraDragActive ?? "",
        pointerDown: document.documentElement.dataset.akwantuoCameraPointerDown ?? "",
        pointerMove: document.documentElement.dataset.akwantuoCameraPointerMove ?? ""
      }));
      throw new Error(target.name + ": camera drag did not change the camera heading: " +
        JSON.stringify({ cameraBefore, cameraAfter, cameraInput }));
    }

    // Move toward the parked taxi first: the spawn point is a few metres
    // away, so the interaction must be earned through the real movement input.
    const beforeMove = await page.evaluate(() => ({
      x: Number(document.documentElement.dataset.akwantuoPlayerX),
      z: Number(document.documentElement.dataset.akwantuoPlayerZ)
    }));
    const stick = await page.locator("#stick").boundingBox();
    if (!stick) throw new Error(target.name + ": on-foot joystick has no visible bounds");
    // Aim the on-screen joystick toward the taxi in camera-relative space.
    // This keeps the interaction test valid when the camera yaw changes.
    const taxiApproach = await page.evaluate(() => {
      const root = document.documentElement;
      const dx = Number(root.dataset.akwantuoTaxiX) - Number(root.dataset.akwantuoPlayerX);
      const dz = Number(root.dataset.akwantuoTaxiZ) - Number(root.dataset.akwantuoPlayerZ);
      const yaw = Number(root.dataset.akwantuoCameraYaw ?? 0) * Math.PI / 180;
      const distance = Math.max(0.001, Math.hypot(dx, dz));
      const worldX = dx / distance;
      const worldZ = dz / distance;
      const forward = worldX * Math.sin(yaw) + worldZ * Math.cos(yaw);
      const strafe = worldX * Math.cos(yaw) - worldZ * Math.sin(yaw);
      return { screenX: -strafe, screenY: forward, distance };
    });
    await drag(
      { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 },
      {
        x: stick.x + stick.width / 2 + taxiApproach.screenX * stick.width * 0.34,
        // Screen Y grows downward, while positive game-forward requires
        // pushing the on-screen stick upward.
        y: stick.y + stick.height / 2 - taxiApproach.screenY * stick.height * 0.34
      },
      650
    );
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      const button = document.querySelector("#jump");
      if (button) button.addEventListener("pointerdown", () => {
        document.documentElement.dataset.akwantuoTestJumpPointerDown = "true";
      }, { once: true });
    });
    await tap(page.locator("#jump"));
    try {
      await page.waitForFunction(() => {
        const hooks = window.__akwantuoTestHooks;
        return Boolean(hooks) && hooks.getPlayerY() > 0.1;
      }, undefined, { timeout: 3000 });
    } catch {
      const jumpDiagnostic = await page.evaluate(() => ({
        pointerDown: document.documentElement.dataset.akwantuoTestJumpPointerDown ?? "false",
        state: window.__akwantuoTestHooks?.getJumpState?.() ?? null
      }));
      throw new Error(target.name + ": jump input did not lift the player: " + JSON.stringify(jumpDiagnostic));
    }
    const afterMove = await page.evaluate(() => ({
      x: Number(document.documentElement.dataset.akwantuoPlayerX),
      z: Number(document.documentElement.dataset.akwantuoPlayerZ)
    }));
    if (Math.hypot(afterMove.x - beforeMove.x, afterMove.z - beforeMove.z) < 0.1) {
      throw new Error(target.name + ": movement input did not move the player: " +
        JSON.stringify({ before: beforeMove, after: afterMove, taxiApproach, stickBounds: stick }));
    }

    // Player starts beside the taxi. Exercise enter, accelerator hold and exit.
    const taxiDistance = await page.evaluate(() => Math.hypot(
      Number(document.documentElement.dataset.akwantuoPlayerX) - Number(document.documentElement.dataset.akwantuoTaxiX),
      Number(document.documentElement.dataset.akwantuoPlayerZ) - Number(document.documentElement.dataset.akwantuoTaxiZ)
    ));
    if (taxiDistance >= 4.3) {
      throw new Error(target.name + ": player did not reach the taxi interaction radius after movement; distance=" + taxiDistance.toFixed(2));
    }
    await page.waitForFunction(() => {
      const button = document.querySelector("#interact");
      return button instanceof HTMLButtonElement && !button.hidden;
    }, undefined, { timeout: 10000 });
    await tap(page.locator("#interact"));
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoInVehicle === "true", { timeout: 5000 });
    await page.waitForFunction(() => document.querySelector("#vehicle-controls")?.hidden === false, { timeout: 5000 });
    const vehicleStart = await page.evaluate(() => ({
      x: Number(document.documentElement.dataset.akwantuoPlayerX),
      z: Number(document.documentElement.dataset.akwantuoPlayerZ)
    }));
    const gas = await page.locator("#accelerate").boundingBox();
    if (!gas) throw new Error(target.name + ": accelerator control has no bounds");
    await page.evaluate(() => {
      const button = document.querySelector("#accelerate");
      if (button) button.addEventListener("pointerdown", () => {
        document.documentElement.dataset.akwantuoTestAcceleratorPointerDown = "true";
      });
    });
    const gasPoint = { x: gas.x + gas.width / 2, y: gas.y + gas.height / 2 };
    const gasHit = await page.evaluate(({ x, y }) => {
      const element = document.elementFromPoint(x, y);
      return { id: element?.id ?? "", tag: element?.tagName ?? "", pointerEvents: element ? getComputedStyle(element).pointerEvents : "" };
    }, gasPoint);
    let gasTouchSession = null;
    if (target.isMobile) {
      gasTouchSession = await context.newCDPSession(page);
      await gasTouchSession.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: gasPoint.x, y: gasPoint.y, id: 2 }] });
    } else {
      await page.mouse.move(gasPoint.x, gasPoint.y);
      await page.mouse.down();
    }
    try {
      await page.waitForFunction(() =>
        document.documentElement.dataset.akwantuoAccelerating === "true" &&
        Number(document.documentElement.dataset.akwantuoVehicleSpeed ?? 0) > 0,
      undefined, { timeout: 10000 });
    } catch {
      // Capture the held state below so a failure identifies input versus movement.
    }
    const throttleDiagnostic = await page.evaluate(() => ({
      accelerating: document.documentElement.dataset.akwantuoAccelerating,
      speed: Number(document.documentElement.dataset.akwantuoVehicleSpeed ?? 0),
      pointerDownSeen: document.documentElement.dataset.akwantuoTestAcceleratorPointerDown === "true",
      lastEvent: document.documentElement.dataset.akwantuoAcceleratorLastEvent ?? "",
      pressedClass: document.querySelector("#accelerate")?.classList.contains("pressed") ?? false
    }));
    await page.waitForTimeout(900);
    if (gasTouchSession) {
      await gasTouchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await gasTouchSession.detach();
    } else {
      await page.mouse.up();
    }
    await page.waitForTimeout(700);
    const vehicleEnd = await page.evaluate(() => ({
      x: Number(document.documentElement.dataset.akwantuoPlayerX),
      z: Number(document.documentElement.dataset.akwantuoPlayerZ)
    }));
    if (throttleDiagnostic.accelerating !== "true" || throttleDiagnostic.speed <= 0) {
      throw new Error(target.name + ": accelerator pointer did not register throttle input: " + JSON.stringify({ throttleDiagnostic, gasHit, gasBounds: gas }));
    }
    if (Math.hypot(vehicleEnd.x - vehicleStart.x, vehicleEnd.z - vehicleStart.z) < 0.05) {
      throw new Error(target.name + ": vehicle received throttle but did not move; start=" + JSON.stringify(vehicleStart) +
        " end=" + JSON.stringify(vehicleEnd) + " throttle=" + JSON.stringify(throttleDiagnostic));
    }
    // Keep throttle applied while steering. Testing after releasing the pedal
    // lets rolling resistance bring the car nearly to rest, where the deliberately
    // speed-sensitive steering model correctly produces almost no yaw.
    let vehicleYawBefore = 0;
    let vehicleYawAfter = 0;
    await page.locator("#application").focus();
    await page.keyboard.down("ArrowUp");
    try {
      await page.waitForFunction(() =>
        Number(document.documentElement.dataset.akwantuoVehicleSpeed ?? 0) > 3,
      undefined, { timeout: 15000 });
      vehicleYawBefore = await page.evaluate(() => window.__akwantuoTestHooks?.getVehicleState().yaw ?? 0);
      const steering = await page.locator("#vehicle-stick").boundingBox();
      if (!steering) throw new Error(target.name + ": vehicle steering stick has no bounds.");
      await page.evaluate(() => {
        const control = document.querySelector("#vehicle-stick");
        if (control) control.addEventListener("pointerdown", () => {
          document.documentElement.dataset.akwantuoTestSteeringPointerDown = "true";
        }, { once: true });
      });
      await drag(
        { x: steering.x + steering.width / 2, y: steering.y + steering.height / 2 },
        { x: steering.x + steering.width * 0.78, y: steering.y + steering.height / 2 },
        700
      );
      const vehicleDiagnostics = await page.evaluate(() => ({
        state: window.__akwantuoTestHooks?.getVehicleState() ?? null,
        pointerDown: document.documentElement.dataset.akwantuoTestSteeringPointerDown ?? "false"
      }));
      const vehicleStateAfter = vehicleDiagnostics.state;
      vehicleYawAfter = vehicleStateAfter?.yaw ?? 0;
      if (Math.abs(vehicleYawAfter - vehicleYawBefore) < 0.03) {
        throw new Error(target.name + ": vehicle steering input did not change its heading: " +
          JSON.stringify({ before: vehicleYawBefore, ...vehicleDiagnostics }));
      }
    } finally {
      await page.keyboard.up("ArrowUp");
    }
    await tap(page.locator("#exit"));
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoInVehicle === "false", { timeout: 5000 });

    // Exercise real chunk loading and unloading across the 600 m grid.
    await page.evaluate(() => {
      const hooks = window.__akwantuoTestHooks;
      if (!hooks) throw new Error("Local chunk streaming test hook is missing.");
      hooks.movePlayerTo(3000, -1500);
    });
    await page.waitForFunction(() =>
      (document.documentElement.dataset.akwantuoRoadChunkKeys ?? "").split(",").includes("5:-3"),
      undefined, { timeout: 30000 }
    );
    await page.waitForFunction(() =>
      !(document.documentElement.dataset.akwantuoRoadChunkKeys ?? "").split(",").includes("1:-3"),
      undefined, { timeout: 30000 }
    );

    // Forced rain exists only on localhost. It must drive streamed asphalt wetness.
    await page.waitForFunction(() =>
      document.documentElement.dataset.akwantuoWeatherRaining === "true" &&
      Number(document.documentElement.dataset.akwantuoRoadWetness ?? 0) > 0.1,
      undefined, { timeout: 15000 }
    );

    await page.evaluate(() => {
      window.__akwantuoTestHooks?.movePlayerTo(1570.5,-1421);
      window.__akwantuoTestHooks?.setWorldClock(21*3600);
    });
    await page.waitForFunction(() => {
      const visual=window.__akwantuoTestHooks?.getWorldVisualDiagnostics();
      return !!visual && visual.nightLevel>0.9 && visual.streetlightIntensity>=8.5 &&
        visual.streetLights>0 && visual.taxiHeadlightIntensity>10;
    }, { timeout: 15000 });
    await page.screenshot({path:"artifacts/akwantuo-"+target.name.split(" ").join("-").toLowerCase()+"-night.png",fullPage:false,timeout:60000,animations:"disabled"});
    const savedWorld=await page.evaluate(()=>window.__akwantuoTestHooks?.saveWorldNow()??null);
    if(!savedWorld||savedWorld.schema_version!==1)throw new Error(target.name+": local world save snapshot missing.");
    intentionalReload = true;
    await page.reload({waitUntil:"domcontentloaded",timeout:30000});
    await page.waitForFunction(()=>document.documentElement.dataset.akwantuoPlayCanvasReady==="true",{timeout:60000});
    // Let canceled lazy imports from the old document settle before checking
    // same-origin failures; the reload is intentional and persistence is verified below.
    await page.waitForTimeout(1200);
    intentionalReload = false;
    await page.waitForFunction(({x,z})=>
      Math.abs(Number(document.documentElement.dataset.akwantuoPlayerX??NaN)-x)<0.6 &&
      Math.abs(Number(document.documentElement.dataset.akwantuoPlayerZ??NaN)-z)<0.6,
      {x:savedWorld.player.x,z:savedWorld.player.z},{timeout:20000}
    );

    if (pageErrors.length || sameOriginFailures.length) {
      throw new Error(target.name + ": page errors=" + JSON.stringify(pageErrors) + "; same-origin asset failures=" + JSON.stringify(sameOriginFailures));
    }
    const vehicleMaterials = await page.locator("html").evaluate(el => {
      try { return JSON.parse(el.dataset.akwantuoVehicleMaterials ?? "[]"); }
      catch { return []; }
    });
    console.log(target.name + ": PlayCanvas audit passed", {
      boot, runtime, playerModel, playerAssetStatus, playerAssetBytes,
      vehicleModel, vehicleAssetStatus, decoderStatuses,
      vehicleMaterialsJson: JSON.stringify(vehicleMaterials), consoleErrors,
      vehicleStart, vehicleEnd, vehicleYawBefore, vehicleYawAfter
    });
    await context.close();
  }

  if (failures.length) throw new Error(failures.join("\n"));
} catch (error) {
  failures.push(error instanceof Error ? error.stack ?? error.message : String(error));
  throw error;
} finally {
  await browser.close();
}
