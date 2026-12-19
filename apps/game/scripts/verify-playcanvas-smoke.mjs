import { chromium } from "playwright";

const origin = "http://127.0.0.1:4173";
const targets = [
  // Prioritize the reported device class so desktop-only road-audit timeouts
  // cannot prevent the iPhone-sized startup result from being captured.
  { name: "iphone-8-plus-sized", viewport: { width: 414, height: 736 }, mobile: true, touch: true, scale: 3 },
  { name: "compact-iphone-sized", viewport: { width: 375, height: 667 }, mobile: true, touch: true, scale: 2 },
  { name: "desktop", viewport: { width: 1440, height: 1000 }, mobile: false, touch: false }
];
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"]
});
const failures = [];

try {
  for (const target of targets) {
    const context = await browser.newContext({
      viewport: target.viewport,
      isMobile: target.mobile,
      hasTouch: target.touch,
      deviceScaleFactor: target.scale ?? 1
    });
    const page = await context.newPage();
    const pageErrors = [];
    const failedLocalRequests = [];
    const failedAssetRequests = [];
    const consoleErrors = [];
    const failedResponses = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("response", response => {
      if (response.status() >= 400 && response.url().startsWith(origin)) {
        failedResponses.push(response.status() + " " + response.url());
      }
      if (response.status() >= 400 && /tevy[.]dev|jsdelivr[.]net|raw[.]githubusercontent[.]com/.test(response.url())) {
        failedAssetRequests.push(response.status() + " " + response.url());
      }
    });
    page.on("requestfailed", request => {
      const failure = request.url() + " — " + (request.failure()?.errorText ?? "request failed");
      if (request.url().startsWith(origin)) failedLocalRequests.push(failure);
      if (/tevy[.]dev|jsdelivr[.]net|raw[.]githubusercontent[.]com/.test(request.url())) failedAssetRequests.push(failure);
    });

    // Every viewport, including mobile Safari-sized contexts, must enter the
    // PlayCanvas game through the same public root URL users open.
    await page.goto(origin + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForURL("**/playcanvas.html", { timeout: 15000 });
    if (!page.url().endsWith("/playcanvas.html")) {
      throw new Error(target.name + ": root redirect did not open the PlayCanvas page: " + page.url());
    }

    try {
      await page.waitForFunction(() => {
        const state = document.documentElement.getAttribute("data-akwantuo-play-canvas-ready");
        return state === "true" || state === "false";
      }, undefined, { timeout: 120000 });
    } catch (error) {
      const diagnostics = await page.evaluate(() => ({
        url: location.href,
        title: document.title,
        ready: document.documentElement.getAttribute("data-akwantuo-play-canvas-ready") ?? "unset",
        scripts: [...document.scripts].map(script => script.src || "inline"),
        loadingText: document.querySelector("#loading-message")?.textContent ?? "",
        html: document.documentElement.outerHTML.slice(0, 1800)
      }));
      throw new Error(target.name + ": PlayCanvas readiness marker never appeared. " +
        JSON.stringify({ diagnostics, pageErrors, consoleErrors, failedLocalRequests, failedResponses }) +
        "; original=" + String(error));
    }

    const roadShadowState = await page.evaluate(() => ({
      castShadows: document.documentElement.dataset.akwantuoRoadSurfaceCastShadows ?? "unset",
      receiveShadows: document.documentElement.dataset.akwantuoRoadSurfaceReceiveShadows ?? "unset"
    }));
    if (roadShadowState.castShadows !== "false" || roadShadowState.receiveShadows !== "false") {
      throw new Error(target.name + ": road render component still casts or receives shadows: " +
        JSON.stringify(roadShadowState));
    }
    const roadFaceCullState = await page.evaluate(() => ({
      asphalt: document.documentElement.dataset.akwantuoRoadSurfaceFaceCull ?? "unset",
      edge: document.documentElement.dataset.akwantuoRoadEdgeFaceCull ?? "unset"
    }));
    if (roadFaceCullState.asphalt !== "0" || roadFaceCullState.edge !== "0") {
      throw new Error(target.name + ": road materials still cull triangle faces: " +
        JSON.stringify(roadFaceCullState));
    }

    const boot = await page.evaluate(() => {
      const canvas = document.querySelector("#application");
      const rect = canvas?.getBoundingClientRect();
      const gl = canvas?.getContext("webgl2");
      const controls = ["#stick", "#jump", "#interact", "#exit", "#accelerate", "#reverse", "#map-toggle"];
      return {
        ready: document.documentElement.getAttribute("data-akwantuo-play-canvas-ready"),
        playerModel: document.documentElement.dataset.akwantuoPlayerModel ?? "",
        loadingDone: document.querySelector("#loading")?.classList.contains("done") ?? false,
        canvasVisible: !!rect && rect.width > 0 && rect.height > 0,
        canvasWidth: rect?.width ?? 0,
        canvasHeight: rect?.height ?? 0,
        webgl2: !!gl,
        controls: controls.map(selector => [selector, !!document.querySelector(selector)]),
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        pixelRatio: window.devicePixelRatio
      };
    });
    if (boot.ready !== "true") throw new Error(target.name + ": PlayCanvas failed to boot: " + JSON.stringify(boot));
    if (!boot.canvasVisible || !boot.webgl2) throw new Error(target.name + ": canvas/WebGL2 is unavailable: " + JSON.stringify(boot));
    if (boot.controls.some(([, present]) => !present)) throw new Error(target.name + ": one or more core controls are missing: " + JSON.stringify(boot.controls));
    if (target.mobile && boot.documentWidth > boot.viewportWidth + 1) {
      throw new Error(target.name + ": page has horizontal overflow: " + JSON.stringify({ viewport: boot.viewportWidth, document: boot.documentWidth }));
    }

    await page.waitForFunction(() => {
      const model = document.documentElement.dataset.akwantuoPlayerModel ?? "";
      return model !== "" && model !== "loading";
    }, undefined, { timeout: 30000 });
    const playerModel = await page.evaluate(() => document.documentElement.dataset.akwantuoPlayerModel ?? "");
    if (!/^(animated-3d|3d-visible)/.test(playerModel)) {
      throw new Error(target.name + ": player did not load a visible 3D model: " + playerModel +
        "; asset failures=" + JSON.stringify(failedAssetRequests) + "; console=" + JSON.stringify(consoleErrors));
    }
    await page.waitForFunction(() => {
      const model = document.documentElement.dataset.akwantuoVehicleModel ?? "";
      return model !== "" && model !== "loading";
    }, undefined, { timeout: 45000 });
    const vehicleModel = await page.evaluate(() => document.documentElement.dataset.akwantuoVehicleModel ?? "");
    if (vehicleModel !== "sports-car-3d") {
      throw new Error(target.name + ": player vehicle did not load its detailed 3D model: " + vehicleModel +
        "; asset failures=" + JSON.stringify(failedAssetRequests) + "; console=" + JSON.stringify(consoleErrors));
    }
    const expectedPedestrians = target.mobile ? 3 : 6;
    const expectedTraffic = target.mobile ? 2 : 4;
    await page.waitForFunction(({ expectedTraffic }) => {
      const pedestrians = document.documentElement.dataset.akwantuoPedestrianModel ?? "";
      const traffic = Number(document.documentElement.dataset.akwantuoTrafficModels ?? "0");
      const failures = Number(document.documentElement.dataset.akwantuoTrafficModelFailures ?? "0");
      return pedestrians !== "" && pedestrians !== "loading" && traffic + failures >= expectedTraffic;
    }, { expectedTraffic }, { timeout: 60000 });
    const ambientModels = await page.evaluate(() => ({
      pedestrianState: document.documentElement.dataset.akwantuoPedestrianModel ?? "",
      pedestrianCount: Number(document.documentElement.dataset.akwantuoPedestrianModels ?? "0"),
      pedestrianMeshes: Number(document.documentElement.dataset.akwantuoPedestrianMeshes ?? "0"),
      trafficCount: Number(document.documentElement.dataset.akwantuoTrafficModels ?? "0"),
      trafficFailures: Number(document.documentElement.dataset.akwantuoTrafficModelFailures ?? "0")
    }));
    if (ambientModels.pedestrianState !== "rigged-3d-budgeted" ||
        ambientModels.pedestrianCount !== expectedPedestrians ||
        ambientModels.pedestrianMeshes < expectedPedestrians) {
      throw new Error(target.name + ": expected " + expectedPedestrians +
        " budgeted pedestrians to upgrade to rigged 3D models: " +
        JSON.stringify(ambientModels) + "; console=" + JSON.stringify(consoleErrors));
    }
    if (ambientModels.trafficCount !== expectedTraffic || ambientModels.trafficFailures !== 0) {
      throw new Error(target.name + ": expected " + expectedTraffic +
        " detailed ambient traffic vehicles to load: " +
        JSON.stringify(ambientModels) + "; failed assets=" + JSON.stringify(failedAssetRequests));
    }
    await page.waitForFunction(() => document.querySelector("#loading")?.classList.contains("done") === true, undefined, { timeout: 15000 });

    // Exercise free-point map pin placement and the compact map interaction on desktop and mobile.
    await page.locator("#map-toggle").click();
    await page.locator("#world-map-panel").waitFor({ state: "visible", timeout: 5000 });
    const worldMap = await page.evaluate(() => {
      const canvas = document.querySelector("#world-map-canvas");
      const ctx = canvas?.getContext("2d");
      let painted = false;
      if (canvas && ctx) {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) { painted = true; break; }
      }
      return {
        visible: document.querySelector("#world-map-panel")?.hidden === false,
        canvas: !!canvas && !!ctx,
        painted,
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        mapControls: ["#map-recenter", "#map-zoom-in", "#map-zoom-out", "#map-set-destination"].every(selector => !!document.querySelector(selector)),
        followsPlayer: document.documentElement.dataset.akwantuoMapFollow === "true",
        regionLabels: Number(document.documentElement.dataset.akwantuoMapRegionLabels ?? "0")
      };
    });
    if (!worldMap.visible || !worldMap.canvas || !worldMap.painted || !worldMap.mapControls ||
        !worldMap.followsPlayer || worldMap.regionLabels < 5) {
      throw new Error(target.name + ": Greater Accra rotating map did not render or follow the player: " + JSON.stringify(worldMap));
    }
    await page.screenshot({ path: "artifacts/akwantuo-" + target.name + "-world-map-labels.png", fullPage: false });
    const mapCanvas = page.locator("#world-map-canvas");
    const mapBounds = await mapCanvas.boundingBox();
    if (!mapBounds) throw new Error(target.name + ": map canvas has no clickable bounds");
    // Dragging pans the world independently; RE-CENTER restores live player follow.
    const centerBeforePan = await page.evaluate(() => ({
      x: Number(document.documentElement.dataset.akwantuoMapCenterX),
      z: Number(document.documentElement.dataset.akwantuoMapCenterZ)
    }));
    await page.mouse.move(mapBounds.x + mapBounds.width * 0.4, mapBounds.y + mapBounds.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(mapBounds.x + mapBounds.width * 0.44, mapBounds.y + mapBounds.height * 0.5, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoMapFollow === "false");
    const centerAfterPan = await page.evaluate(() => ({
      x: Number(document.documentElement.dataset.akwantuoMapCenterX),
      z: Number(document.documentElement.dataset.akwantuoMapCenterZ)
    }));
    if (Math.hypot(centerAfterPan.x - centerBeforePan.x, centerAfterPan.z - centerBeforePan.z) < 1) {
      throw new Error(target.name + ": dragging did not pan the map centre.");
    }
    await page.locator("#map-recenter").click();
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoMapFollow === "true");
    const clickX = Math.round(mapBounds.width * 0.58);
    const clickY = Math.round(mapBounds.height * 0.48);
    await mapCanvas.click({ position: { x: clickX, y: clickY } });
    await page.waitForFunction(() => (document.querySelector("#map-route-status")?.textContent ?? "").includes("Selected destination:") ||
      (document.querySelector("#map-route-status")?.textContent ?? "").includes("Selected map point:"));
    const selectedMapPoint = await page.evaluate(() => ({
      x: Number(document.documentElement.dataset.akwantuoMapSelectedX),
      z: Number(document.documentElement.dataset.akwantuoMapSelectedZ),
      mapStillOpen: document.querySelector("#world-map-panel")?.hidden === false,
      confirmEnabled: !(document.querySelector("#map-set-destination")?.disabled ?? true)
    }));
    const clickTransform = await page.evaluate(() => ({
      screenX: Number(document.documentElement.dataset.akwantuoMapClickScreenX),
      screenY: Number(document.documentElement.dataset.akwantuoMapClickScreenY),
      centerX: Number(document.documentElement.dataset.akwantuoMapClickCenterX),
      centerZ: Number(document.documentElement.dataset.akwantuoMapClickCenterZ),
      heading: Number(document.documentElement.dataset.akwantuoMapClickHeading),
      scale: Number(document.documentElement.dataset.akwantuoMapClickScale)
    }));
    const expectedX = clickTransform.centerX +
      ((clickTransform.screenX - 480) * Math.cos(clickTransform.heading) -
       (clickTransform.screenY - 310) * Math.sin(clickTransform.heading)) / clickTransform.scale;
    const expectedZ = clickTransform.centerZ -
      ((clickTransform.screenX - 480) * Math.sin(clickTransform.heading) +
       (clickTransform.screenY - 310) * Math.cos(clickTransform.heading)) / clickTransform.scale;
    if (!Number.isFinite(selectedMapPoint.x) || !Number.isFinite(selectedMapPoint.z) ||
        !Number.isFinite(clickTransform.scale) || clickTransform.scale <= 0 ||
        Math.hypot(selectedMapPoint.x - expectedX, selectedMapPoint.z - expectedZ) > 0.1 ||
        !selectedMapPoint.mapStillOpen || !selectedMapPoint.confirmEnabled) {
      throw new Error(target.name + ": exact map cursor selection did not match the world coordinate beneath it: " +
        JSON.stringify({ selectedMapPoint, expected: { x: expectedX, z: expectedZ }, clickTransform }));
    }
    await page.locator("#map-set-destination").click();
    await page.waitForFunction(() => document.querySelector("#world-map-panel")?.hidden === true);
    await page.waitForFunction(() => {
      const guidance = document.querySelector(".driving-navigation");
      return !!guidance && !guidance.hidden;
    });
    if (target.mobile && worldMap.documentWidth > worldMap.viewportWidth + 1) {
      throw new Error(target.name + ": world map panel causes horizontal overflow: " + JSON.stringify(worldMap));
    }
    await page.screenshot({ path: "artifacts/akwantuo-" + target.name + "-playcanvas-smoke.png", fullPage: false });

    await page.close();

    // Capture actual road corridors from deterministic map-space camera anchors.
    // These are visual-review artifacts, not just default-spawn boot screenshots.
    if (target.name === "desktop") {
      // Render road-review captures through the same WebGL2 path used on touch devices.
      // Keep the normal desktop smoke above on its default renderer so both paths remain covered.
      const roadAuditContext = await browser.newContext({
        viewport: target.viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 1
      });
      for (const location of ["coastal", "eastlegon", "dansoman", "tema", "airport"]) {
        const roadPage = await roadAuditContext.newPage();
        const roadPageErrors = [];
        const roadConsoleErrors = [];
        roadPage.on("pageerror", error => roadPageErrors.push(error.message));
        roadPage.on("console", message => {
          if (message.type() === "error") roadConsoleErrors.push(message.text());
        });
        await roadPage.goto(origin + "/playcanvas.html?akwantuoRoadAudit=" + location, {
          waitUntil: "domcontentloaded", timeout: 30000
        });
        const coarsePointer = await roadPage.evaluate(() => matchMedia("(pointer: coarse)").matches);
        if (!coarsePointer) throw new Error(location + ": road audit did not select the touch/WebGL2 rendering path.");
        await roadPage.waitForFunction((expectedLocation) =>
          document.documentElement.getAttribute("data-akwantuo-play-canvas-ready") === "true" &&
          document.documentElement.dataset.akwantuoRoadAudit === expectedLocation,
        location, { timeout: 60000 });
        await roadPage.waitForFunction(() =>
          document.querySelector("#loading")?.classList.contains("done") === true,
        undefined, { timeout: 30000 });
        try {
          await roadPage.waitForFunction((expectedLocation) =>
            document.documentElement.dataset.akwantuoRoadAuditChunkReady === expectedLocation,
          location, { timeout: 120000 });
        } catch (error) {
          const diagnostics = await roadPage.evaluate(() => ({
            url: location.href,
            ready: document.documentElement.getAttribute("data-akwantuo-play-canvas-ready"),
            auditLocation: document.documentElement.dataset.akwantuoRoadAudit ?? "",
            chunkReady: document.documentElement.dataset.akwantuoRoadAuditChunkReady ?? "",
            playerModel: document.documentElement.dataset.akwantuoPlayerModel ?? "",
            loadingDone: document.querySelector("#loading")?.classList.contains("done") ?? false,
            loadingText: document.querySelector("#loading-message")?.textContent ?? "",
            canvas: (() => {
              const rect = document.querySelector("#application")?.getBoundingClientRect();
              return rect ? { width: rect.width, height: rect.height } : null;
            })()
          }));
          await roadPage.screenshot({
            path: "artifacts/akwantuo-road-audit-" + location + "-timeout.png",
            fullPage: false, timeout: 30000
          }).catch(() => {});
          throw new Error(location + ": road chunk did not become ready; " +
            JSON.stringify({ diagnostics, roadPageErrors, roadConsoleErrors, original: String(error) }));
        }
        await roadPage.waitForTimeout(250);
        await roadPage.screenshot({
          path: "artifacts/akwantuo-road-audit-" + location + ".png",
          fullPage: false, timeout: 60000
        });
        // Release the first WebGL context before the no-shadow comparison.
        // SwiftShader can otherwise starve the second page while both renderers
        // construct the same airport chunk in CI.
        await roadPage.close();
        // Compare the airport with the directional shadow map disabled. This
        // isolates shadows from missing or overlapping road/bridge geometry.
        if (location === "airport" || location === "eastlegon") {
          const noShadowPage = await roadAuditContext.newPage();
          noShadowPage.on("pageerror", error => roadPageErrors.push(error.message));
          noShadowPage.on("console", message => {
            if (message.type() === "error") roadConsoleErrors.push(message.text());
          });
          await noShadowPage.goto(origin + "/playcanvas.html?akwantuoRoadAudit=" + location + "&akwantuoRoadAuditNoShadows=1", {
            waitUntil: "domcontentloaded", timeout: 30000
          });
          await noShadowPage.waitForFunction((expectedLocation) =>
            document.documentElement.getAttribute("data-akwantuo-play-canvas-ready") === "true" &&
            document.documentElement.dataset.akwantuoRoadAudit === expectedLocation,
          location, { timeout: 60000 });
          // Match the normal road capture's complete loading gate before
          // waiting for the streamed road chunk. A ready canvas alone can
          // still show the loading backdrop rather than the world.
          await noShadowPage.waitForFunction(() =>
            document.querySelector("#loading")?.classList.contains("done") === true,
          undefined, { timeout: 30000 });
          try {
            await noShadowPage.waitForFunction((expectedLocation) =>
              document.documentElement.dataset.akwantuoRoadAuditChunkReady === expectedLocation,
            location, { timeout: 120000 });
          } catch (error) {
            const diagnostics = await noShadowPage.evaluate(() => ({
              url: location.href,
              ready: document.documentElement.getAttribute("data-akwantuo-play-canvas-ready"),
              auditLocation: document.documentElement.dataset.akwantuoRoadAudit ?? "",
              chunkReady: document.documentElement.dataset.akwantuoRoadAuditChunkReady ?? "",
              loadingDone: document.querySelector("#loading")?.classList.contains("done") ?? false,
              loadingText: document.querySelector("#loading-message")?.textContent ?? "",
              failures: document.documentElement.dataset.akwantuoRoadChunkFailures ?? ""
            }));
            await noShadowPage.screenshot({
              path: "artifacts/akwantuo-road-audit-" + location + "-no-shadows-timeout.png",
              fullPage: false, timeout: 30000
            }).catch(() => {});
            throw new Error(location + " no-shadow road chunk did not become ready; " +
              JSON.stringify({ diagnostics, roadPageErrors, roadConsoleErrors, original: String(error) }));
          }
          await noShadowPage.waitForTimeout(500);
          await noShadowPage.screenshot({
            path: "artifacts/akwantuo-road-audit-" + location + "-no-shadows.png",
            fullPage: false, timeout: 60000
          });
          await noShadowPage.close();
        }
        // Isolate the junction-apron mesh from the underlying road ribbons.
        // This diagnostic capture is deliberately limited to East Legon to
        // avoid multiplying expensive SwiftShader boots across all locations.
        if (location === "eastlegon") {
          const noJunctionPage = await roadAuditContext.newPage();
          noJunctionPage.on("pageerror", error => roadPageErrors.push(error.message));
          noJunctionPage.on("console", message => {
            if (message.type() === "error") roadConsoleErrors.push(message.text());
          });
          await noJunctionPage.goto(origin + "/playcanvas.html?akwantuoRoadAudit=eastlegon&akwantuoRoadAuditNoJunctions=1", {
            waitUntil: "domcontentloaded", timeout: 30000
          });
          await noJunctionPage.waitForFunction(() =>
            document.documentElement.getAttribute("data-akwantuo-play-canvas-ready") === "true" &&
            document.documentElement.dataset.akwantuoRoadAudit === "eastlegon",
          undefined, { timeout: 60000 });
          await noJunctionPage.waitForFunction(() =>
            document.querySelector("#loading")?.classList.contains("done") === true &&
            document.documentElement.dataset.akwantuoRoadAuditChunkReady === "eastlegon",
          undefined, { timeout: 120000 });
          await noJunctionPage.waitForTimeout(350);
          await noJunctionPage.screenshot({
            path: "artifacts/akwantuo-road-audit-eastlegon-no-junctions.png",
            fullPage: false, timeout: 60000
          });
          await noJunctionPage.close();
        }
      }
      await roadAuditContext.close();
    }

    // Capture deterministic midday and midnight states so visual coverage does
    // not depend on the real Accra time when CI happens to run.
    // Full day/night scene boots are expensive under CI SwiftShader. Run them once
    // on desktop; other viewports still verify responsive boot and map HUD.
    if (target.name === "desktop") {
      for (const scenario of [{ name: "day", hour: 12 }, { name: "night", hour: 0 }]) {
      const lightingPage = await context.newPage();
      await lightingPage.goto(origin + "/playcanvas.html?akwantuoTime=" + scenario.hour, {
        waitUntil: "domcontentloaded", timeout: 30000
      });
      await lightingPage.waitForFunction(() =>
        document.documentElement.getAttribute("data-akwantuo-play-canvas-ready") === "true" &&
        !!document.documentElement.dataset.akwantuoLightingAmbient,
      undefined, { timeout: 60000 });
      const lighting = await lightingPage.evaluate(() => ({
        daylight: Number(document.documentElement.dataset.akwantuoLightingDaylight),
        ambient: (document.documentElement.dataset.akwantuoLightingAmbient ?? "").split(",").map(Number),
        moon: Number(document.documentElement.dataset.akwantuoLightingMoon)
      }));
      if (scenario.name === "night" && (
        lighting.daylight !== 0 || lighting.ambient[0] < 0.52 ||
        lighting.ambient[1] < 0.56 || lighting.ambient[2] < 0.68 || lighting.moon < 0.8
      )) {
        throw new Error(target.name + ": night lighting is below readability thresholds: " + JSON.stringify(lighting));
      }
      if (scenario.name === "day" && (lighting.daylight !== 1 || lighting.ambient[0] < 0.47 || lighting.moon > 0.03)) {
        throw new Error(target.name + ": daytime lighting changed unexpectedly: " + JSON.stringify(lighting));
      }
      await lightingPage.waitForTimeout(700);
      await lightingPage.screenshot({
        path: "artifacts/akwantuo-" + target.name + "-" + scenario.name + "-lighting.jpg",
        type: "jpeg",
        quality: 65,
        scale: "css",
        animations: "disabled",
        caret: "hide",
        fullPage: false,
        timeout: 60000
      });
      await lightingPage.close();
    }

    }

    if (pageErrors.length || failedLocalRequests.length || failedAssetRequests.length) {
      throw new Error(target.name + ": page errors=" + JSON.stringify(pageErrors) +
        "; failed local requests=" + JSON.stringify(failedLocalRequests) +
        "; failed external asset requests=" + JSON.stringify(failedAssetRequests));
    }
    console.log(target.name + ": PlayCanvas boot, WebGL2, controls, world map and viewport checks passed", {
      ...boot, playerModel: boot.playerModel
    });
    await context.close();
  }

  // Reproduce the reported sequence on an iPhone-sized WebGL2 context:
  // enter the car, drive continuously, open the world map, then return to play.
  const driveContext = await browser.newContext({
    viewport: { width: 414, height: 736 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3
  });
  const drivePage = await driveContext.newPage();
  const drivePageErrors = [];
  let mainFrameNavigations = 0;
  let crashed = false;
  drivePage.on("pageerror", error => drivePageErrors.push(error.message));
  drivePage.on("crash", () => { crashed = true; });
  drivePage.on("framenavigated", frame => {
    if (frame === drivePage.mainFrame()) mainFrameNavigations++;
  });
  await drivePage.addInitScript(() => {
    window.__akwantuoWebglContextLost = false;
    window.addEventListener("webglcontextlost", () => {
      window.__akwantuoWebglContextLost = true;
    }, true);
  });
  await drivePage.goto(origin + "/playcanvas.html?akwantuoVehicleAudit=1", {
    waitUntil: "domcontentloaded", timeout: 30000
  });
  await drivePage.waitForFunction(() =>
    document.documentElement.getAttribute("data-akwantuo-play-canvas-ready") === "true" &&
    document.documentElement.dataset.akwantuoVehicleAudit === "true",
  undefined, { timeout: 90000 });
  await drivePage.waitForFunction(() =>
    document.documentElement.dataset.akwantuoPlayerModel?.startsWith("animated-3d") ||
    document.documentElement.dataset.akwantuoPlayerModel?.startsWith("3d-visible"),
  undefined, { timeout: 60000 });
  await drivePage.waitForFunction(() =>
    document.documentElement.dataset.akwantuoVehicleModel === "sports-car-3d",
  undefined, { timeout: 60000 });
  await drivePage.locator("#interact").waitFor({ state: "visible", timeout: 15000 });
  await drivePage.locator("#interact").click();
  await drivePage.waitForFunction(() =>
    document.querySelector("#vehicle-controls")?.hidden === false,
  undefined, { timeout: 5000 });
  await drivePage.keyboard.down("KeyW");
  await drivePage.waitForTimeout(8000);
  await drivePage.keyboard.up("KeyW");
  await drivePage.locator("#map-toggle").click();
  await drivePage.locator("#world-map-panel").waitFor({ state: "visible", timeout: 5000 });
  const vehicleMapBefore = await drivePage.evaluate(() => ({
    follow: document.documentElement.dataset.akwantuoMapFollow === "true",
    x: Number(document.documentElement.dataset.akwantuoMapCenterX),
    z: Number(document.documentElement.dataset.akwantuoMapCenterZ)
  }));
  // The straight-ahead leg can stop at a nearby collision blocker. Reverse
  // while steering so this follow check proves the live map tracks a genuine
  // vehicle position change rather than repeatedly pushing into that blocker.
  await drivePage.keyboard.down("KeyS");
  await drivePage.keyboard.down("KeyA");
  await drivePage.waitForTimeout(2400);
  await drivePage.keyboard.up("KeyA");
  await drivePage.keyboard.up("KeyS");
  await drivePage.waitForTimeout(250);
  const vehicleMapAfter = await drivePage.evaluate(() => ({
    follow: document.documentElement.dataset.akwantuoMapFollow === "true",
    x: Number(document.documentElement.dataset.akwantuoMapCenterX),
    z: Number(document.documentElement.dataset.akwantuoMapCenterZ),
    playerX: Number(document.documentElement.dataset.akwantuoMapPlayerX),
    playerZ: Number(document.documentElement.dataset.akwantuoMapPlayerZ)
  }));
  const vehicleMapMoved = Math.hypot(vehicleMapAfter.x - vehicleMapBefore.x, vehicleMapAfter.z - vehicleMapBefore.z);
  if (!vehicleMapBefore.follow || !vehicleMapAfter.follow || vehicleMapMoved < 0.1 ||
      Math.hypot(vehicleMapAfter.x - vehicleMapAfter.playerX, vehicleMapAfter.z - vehicleMapAfter.playerZ) > 0.001) {
    throw new Error("Vehicle movement did not keep the full world map centred on the player: " +
      JSON.stringify({ vehicleMapBefore, vehicleMapAfter, vehicleMapMoved }));
  }
  await drivePage.locator("#map-close").click();
  await drivePage.waitForFunction(() =>
    document.querySelector("#world-map-panel")?.hidden === true,
  undefined, { timeout: 5000 });
  const driveState = await drivePage.evaluate(() => ({
    ready: document.documentElement.getAttribute("data-akwantuo-play-canvas-ready"),
    vehicleModel: document.documentElement.dataset.akwantuoVehicleModel ?? "",
    vehicleControlsVisible: document.querySelector("#vehicle-controls")?.hidden === false,
    graphicsDeviceLost: document.documentElement.dataset.akwantuoGraphicsDeviceLost === "true",
    webglContextLost: window.__akwantuoWebglContextLost === true,
    mapClosed: document.querySelector("#world-map-panel")?.hidden === true
  }));
  // Regression: exiting must restore the visible rigged player, not merely
  // switch the HUD back to on-foot mode.
  await drivePage.locator("#exit").click();
  await drivePage.waitForFunction(() =>
    document.querySelector("#vehicle-controls")?.hidden === true,
  undefined, { timeout: 5000 });
  await drivePage.waitForFunction(() =>
    document.documentElement.dataset.akwantuoPlayerVisible === "true",
  undefined, { timeout: 5000 });
  await drivePage.keyboard.down("KeyW");
  await drivePage.waitForTimeout(1200);
  await drivePage.keyboard.up("KeyW");
  const footState = await drivePage.evaluate(() => ({
    playerModel: document.documentElement.dataset.akwantuoPlayerModel ?? "",
    playerVisible: document.documentElement.dataset.akwantuoPlayerVisible ?? "",
    vehicleControlsHidden: document.querySelector("#vehicle-controls")?.hidden === true
  }));
  if (!/^(animated-3d|3d-visible)/.test(footState.playerModel) || footState.playerVisible !== "true" || !footState.vehicleControlsHidden) {
    throw new Error("iPhone-sized exit-vehicle player visibility check failed: " + JSON.stringify(footState));
  }
  // First verify that the actual touch joystick moves the on-foot player while
  // the map overlay is closed. The open map intentionally captures drags for panning.
  const footStick = await drivePage.locator("#stick").boundingBox();
  if (!footStick) throw new Error("On-foot joystick is not available after exiting the taxi.");
  const footStickX = footStick.x + footStick.width / 2;
  const footStickY = footStick.y + footStick.height / 2;
  await drivePage.mouse.move(footStickX, footStickY);
  await drivePage.mouse.down();
  await drivePage.mouse.move(footStickX, footStickY - footStick.width * 0.34, { steps: 8 });
  await drivePage.waitForTimeout(1200);
  await drivePage.mouse.up();
  await drivePage.waitForTimeout(250);
  const footPlayerBeforeMap = await drivePage.evaluate(() => ({
    x: Number(document.documentElement.dataset.akwantuoMapPlayerX),
    z: Number(document.documentElement.dataset.akwantuoMapPlayerZ)
  }));
  await drivePage.locator("#map-toggle").click();
  await drivePage.locator("#world-map-panel").waitFor({ state: "visible", timeout: 5000 });
  const footMapBefore = await drivePage.evaluate(() => ({
    follow: document.documentElement.dataset.akwantuoMapFollow === "true",
    x: Number(document.documentElement.dataset.akwantuoMapCenterX),
    z: Number(document.documentElement.dataset.akwantuoMapCenterZ),
    playerX: Number(document.documentElement.dataset.akwantuoMapPlayerX),
    playerZ: Number(document.documentElement.dataset.akwantuoMapPlayerZ)
  }));
  // Keyboard movement keeps this map-follow check independent from map panning.
  await drivePage.keyboard.down("ArrowUp");
  await drivePage.waitForTimeout(1200);
  await drivePage.keyboard.up("ArrowUp");
  await drivePage.waitForTimeout(250);
  const footMapAfter = await drivePage.evaluate(() => ({
    follow: document.documentElement.dataset.akwantuoMapFollow === "true",
    x: Number(document.documentElement.dataset.akwantuoMapCenterX),
    z: Number(document.documentElement.dataset.akwantuoMapCenterZ),
    playerX: Number(document.documentElement.dataset.akwantuoMapPlayerX),
    playerZ: Number(document.documentElement.dataset.akwantuoMapPlayerZ)
  }));
  const footMapMoved = Math.hypot(footMapAfter.x - footMapBefore.x, footMapAfter.z - footMapBefore.z);
  const footPlayerMoved = Math.hypot(footMapBefore.playerX - footPlayerBeforeMap.x, footMapBefore.playerZ - footPlayerBeforeMap.z);
  if (footPlayerMoved < 0.1 || !footMapBefore.follow || !footMapAfter.follow || footMapMoved < 0.1 ||
      Math.hypot(footMapAfter.x - footMapAfter.playerX, footMapAfter.z - footMapAfter.playerZ) > 0.001) {
    throw new Error("On-foot movement/map-follow regression: " +
      JSON.stringify({ footPlayerBeforeMap, footPlayerMoved, footMapBefore, footMapAfter, footMapMoved }));
  }
  await drivePage.locator("#map-close").click();
  if (crashed || mainFrameNavigations !== 1 || drivePageErrors.length ||
      driveState.ready !== "true" || driveState.vehicleModel !== "sports-car-3d" ||
      !driveState.vehicleControlsVisible || driveState.graphicsDeviceLost ||
      driveState.webglContextLost || !driveState.mapClosed) {
    throw new Error("iPhone-sized enter-drive-map recovery test failed: " + JSON.stringify({
      crashed, mainFrameNavigations, drivePageErrors, driveState
    }));
  }
  await drivePage.screenshot({
    path: "artifacts/akwantuo-iphone-8-plus-driving.png", fullPage: false, timeout: 60000
  });
  console.log("iPhone-sized enter-drive-map stress check passed", {
    mainFrameNavigations, driveState
  });
  await driveContext.close();
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(failures.join("\\n"));
  process.exit(1);
}
console.log("PlayCanvas browser smoke checks passed on desktop and two iPhone-sized Chromium viewports. These are emulated browser checks, not physical-device tests.");
