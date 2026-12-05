import { chromium } from "playwright";

const origin = "http://127.0.0.1:4173";
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"]
});

const targets = [
  { name: "desktop", viewport: { width: 1440, height: 1000 }, mobile: false, touch: false, expected: 120 },
  { name: "iphone-8-plus", viewport: { width: 414, height: 736 }, mobile: true, touch: true, dpr: 3, expected: 104,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1" },
  { name: "iphone-compact", viewport: { width: 375, height: 667 }, mobile: true, touch: true, dpr: 2, expected: 104,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1" }
];

try {
  for (const target of targets) {
    const context = await browser.newContext({
      viewport: target.viewport, isMobile: target.mobile, hasTouch: target.touch,
      deviceScaleFactor: target.dpr ?? 1, userAgent: target.userAgent
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.goto(origin + "/playcanvas.html?akwantuoTestWeather=rain", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoPlayCanvasReady === "true" ||
      document.documentElement.dataset.akwantuoPlayCanvasReady === "false", null, { timeout: 60000 });
    const boot = await page.evaluate(() => ({
      ready: document.documentElement.dataset.akwantuoPlayCanvasReady,
      status: document.querySelector("#world-status")?.textContent ?? "",
      startupError: document.documentElement.dataset.akwantuoStartupError ?? "",
      canvas: !!document.querySelector("#application")
    }));
    if (boot.ready !== "true" || !boot.canvas) throw new Error(target.name + ": PlayCanvas did not start: " + JSON.stringify(boot));
    await page.waitForFunction(() => {
      const el = document.querySelector("#loading");
      const diagnostics = window.__akwantuoTestHooks?.getWorldVisualDiagnostics?.();
      // The roadside Osu spawn and its shop row are in chunk 2:-3. Require the
      // actual storefronts and a drained chunk queue before capturing the scene.
      return !!el && el.classList.contains("done") &&
        !!diagnostics?.osuProvisionShop && !!diagnostics?.osuPharmacyShop &&
        diagnostics.loadedChunkKeys.includes("2:-3") && diagnostics.pendingChunks === 0;
    }, null, { timeout: 60000 });
    const spawnReview = await page.evaluate(() => {
      const state = window.__akwantuoTestHooks?.getVehicleState();
      const diagnostics = window.__akwantuoTestHooks?.getWorldVisualDiagnostics?.();
      if (!state || !diagnostics) return null;
      const ax = 1450, az = -1350, bx = 1850, bz = -1650;
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((state.playerX - ax) * dx + (state.playerZ - az) * dz) / (dx * dx + dz * dz)));
      const nearestX = ax + t * dx, nearestZ = az + t * dz;
      return {
        playerX: state.playerX, playerZ: state.playerZ,
        roadShoulderDistance: Math.hypot(state.playerX - nearestX, state.playerZ - nearestZ),
        taxiDistance: Math.hypot(state.playerX - state.vehicleX, state.playerZ - state.vehicleZ),
        diagnostics
      };
    });
    if (!spawnReview || spawnReview.roadShoulderDistance < 8 || spawnReview.roadShoulderDistance > 35 ||
        spawnReview.taxiDistance > 6 || !spawnReview.diagnostics.osuProvisionShop || !spawnReview.diagnostics.osuPharmacyShop) {
      throw new Error(target.name + ": Osu roadside spawn/frontage verification failed: " + JSON.stringify(spawnReview));
    }
    await page.waitForFunction(() => {
      const data = document.documentElement.dataset;
      return Number(data.akwantuoStreetLights ?? 0) > 0 &&
        Number(data.akwantuoTrafficVehicles ?? 0) >= 8 &&
        Number(data.akwantuoPedestrians ?? 0) >= 6 &&
        Number(data.akwantuoTrafficSignals ?? 0) >= 6;
    }, null, { timeout: 20000 });
    const worldSystems = await page.evaluate(() => ({
      streetLights: Number(document.documentElement.dataset.akwantuoStreetLights ?? 0),
      trafficVehicles: Number(document.documentElement.dataset.akwantuoTrafficVehicles ?? 0),
      pedestrians: Number(document.documentElement.dataset.akwantuoPedestrians ?? 0),
      trafficSignals: Number(document.documentElement.dataset.akwantuoTrafficSignals ?? 0)
    }));
    if (worldSystems.streetLights < 1 || worldSystems.trafficVehicles < 8 || worldSystems.pedestrians < 6 || worldSystems.trafficSignals < 6) {
      throw new Error(target.name + ": streamed world systems are incomplete: " + JSON.stringify(worldSystems));
    }
    // Wait until the car visual has either loaded or definitively fallen back so
    // desktop and mobile spawn captures do not show a half-loaded vehicle.
    await page.waitForFunction(() => ["taxi-3d", "fallback"].includes(
      document.documentElement.dataset.akwantuoVehicleModel ?? ""
    ), null, { timeout: 30000 });
    // Preserve the actual initial Osu spawn view before later test repositioning.
    await page.screenshot({ path: "artifacts/akwantuo-" + target.name + "-osu-spawn.png", fullPage: false });

    const inspect = () => page.evaluate(() => {
      const canvas = document.querySelector("#minimap");
      if (!(canvas instanceof HTMLCanvasElement)) return { exists: false };
      const rect = canvas.getBoundingClientRect();
      const ctx = canvas.getContext("2d");
      if (!ctx) return { exists: true, context: false };
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let opaque = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) opaque++;
      return {
        exists: true, context: true, width: rect.width, height: rect.height,
        backingWidth: canvas.width, backingHeight: canvas.height, opaque,
        right: rect.right, top: rect.top, pointerEvents: getComputedStyle(canvas).pointerEvents,
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        centre: [...ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data]
      };
    });
    const initial = await inspect();
    if (!initial.exists || !initial.context || initial.width !== target.expected ||
        initial.height !== target.expected || initial.opaque < 500 ||
        initial.pointerEvents !== "none" || initial.right > target.viewport.width + 1 ||
        initial.top < 0 || initial.scrollWidth > target.viewport.width + 1) {
      throw new Error(target.name + ": minimap size/visibility/placement failed: " + JSON.stringify(initial));
    }

    const mapToggle = page.locator("#map-toggle");
    if (await mapToggle.count() !== 1) throw new Error(target.name + ": 3D map toggle is missing");
    await mapToggle.click();
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoMapView === "3d");
    const mapMode = await page.evaluate(() => ({
      pressed: document.querySelector("#map-toggle")?.getAttribute("aria-pressed"),
      label: document.querySelector("#map-toggle")?.textContent,
      minimapDisplay: getComputedStyle(document.querySelector("#minimap")).display,
      controlsDisplay: getComputedStyle(document.querySelector(".touch-ui")).display,
      mapClass: document.querySelector("#game")?.classList.contains("map-view-active")
    }));
    if (mapMode.pressed !== "true" || !mapMode.label?.includes("RETURN") ||
        mapMode.minimapDisplay !== "none" || mapMode.controlsDisplay !== "none" || !mapMode.mapClass) {
      throw new Error(target.name + ": 3D map mode did not enter cleanly: " + JSON.stringify(mapMode));
    }
    await mapToggle.click();
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoMapView === "game");
    const restored = await page.evaluate(() => ({
      pressed: document.querySelector("#map-toggle")?.getAttribute("aria-pressed"),
      minimapDisplay: getComputedStyle(document.querySelector("#minimap")).display,
      controlsDisplay: getComputedStyle(document.querySelector(".touch-ui")).display
    }));
    if (restored.pressed !== "false" || restored.minimapDisplay === "none" || restored.controlsDisplay === "none") {
      throw new Error(target.name + ": returning from 3D map did not restore game HUD: " + JSON.stringify(restored));
    }

    const pixelSnapshot = () => page.evaluate(() => {
      const canvas = document.querySelector("#minimap");
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return "";
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let hash = 2166136261;
      // Hash every channel: sparse sampling can miss the small heading pip
      // moving around the rim on high-DPI mobile canvases.
      for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data[i], 16777619);
      return String(hash >>> 0);
    });
    const beforeCamera = await pixelSnapshot();
    const cameraBefore = Number(await page.evaluate(() => document.documentElement.dataset.akwantuoCameraYaw ?? 0));
    const game = await page.locator("#application").boundingBox();
    if (!game) throw new Error(target.name + ": game canvas has no bounds");
    const from = { x: game.x + game.width * .65, y: game.y + game.height * .55 };
    const to = { x: from.x + 70, y: from.y };
    if (target.mobile) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: to.x, y: to.y, id: 1 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    } else {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 6 });
      await page.mouse.up();
    }
    await page.waitForTimeout(350);
    const cameraAfter = Number(await page.evaluate(() => document.documentElement.dataset.akwantuoCameraYaw ?? 0));
    const afterCamera = await pixelSnapshot();
    if (Math.abs(cameraAfter - cameraBefore) < .2) {
      throw new Error(target.name + ": camera drag did not update live camera yaw");
    }
    if (afterCamera === beforeCamera) {
      throw new Error(target.name + ": minimap camera-heading rendering did not change after camera drag");
    }

    const updatesBeforeMove = Number(await page.evaluate(() =>
      document.documentElement.dataset.akwantuoMinimapUpdateCount ?? 0));
    await page.evaluate(() => window.__akwantuoTestHooks?.movePlayerTo(3000, -1500));
    await page.waitForFunction(() =>
      (document.documentElement.dataset.akwantuoRoadChunkKeys ?? "").split(",").includes("5:-3"),
      null, { timeout: 30000 });
    await page.waitForFunction((previousCount) => {
      const data = document.documentElement.dataset;
      return Number(data.akwantuoMinimapUpdateCount ?? 0) > previousCount &&
        Math.abs(Number(data.akwantuoMinimapFocusX ?? NaN) - 3000) < 1 &&
        Math.abs(Number(data.akwantuoMinimapFocusZ ?? NaN) + 1500) < 1;
    }, updatesBeforeMove, { timeout: 10000 });
    const moved = await inspect();
    if (moved.width !== target.expected || moved.opaque < 500) throw new Error(target.name + ": minimap became invalid after moving: " + JSON.stringify(moved));

    await page.screenshot({ path: "artifacts/akwantuo-" + target.name + "-compact-minimap.png", fullPage: false });
    if (pageErrors.length) throw new Error(target.name + ": browser runtime errors: " + pageErrors.join("; "));
    console.log(target.name + ": compact minimap passed", { initial, cameraBefore, cameraAfter, moved });
    await context.close();
  }
} finally {
  await browser.close();
}
console.log("Compact minimap visual, sizing, camera-follow and redraw checks passed.");
