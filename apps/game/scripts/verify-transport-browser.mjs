import { chromium } from "playwright";

const origin = "http://127.0.0.1:4173";
const failures = [];
const targets = [
  { name: "desktop", viewport: { width: 1440, height: 1000 }, mobile: false },
  // iPhone 8 Plus logical viewport, followed by a smaller legacy-phone viewport.
  { name: "iphone-8-plus", viewport: { width: 414, height: 736 }, mobile: true },
  { name: "small-mobile", viewport: { width: 375, height: 667 }, mobile: true }
];

const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--disable-webgpu"
  ]
});

async function waitForReady(page, label) {
  await page.waitForFunction(() => {
    const root = document.documentElement;
    return root.dataset.akwantuoPlayCanvasReady === "true" ||
      root.dataset.akwantuoPlayCanvasReady === "false";
  }, null, { timeout: 60000 });
  const startup = await page.evaluate(() => ({
    ready: document.documentElement.dataset.akwantuoPlayCanvasReady,
    error: document.documentElement.dataset.akwantuoStartupError ?? "",
    renderer: document.documentElement.dataset.akwantuoRenderer ?? "",
    webgl2: document.documentElement.dataset.akwantuoWebGL2 ?? "",
    pixelRatio: document.documentElement.dataset.akwantuoPixelRatio ?? "",
    status: document.querySelector("#world-status")?.textContent ?? ""
  }));
  if (startup.ready !== "true") {
    throw new Error(label + ": PlayCanvas boot failed: " + JSON.stringify(startup));
  }
  if (startup.renderer !== "webgl2" || startup.webgl2 !== "true") {
    throw new Error(label + ": WebGL 2 fallback was not selected: " + JSON.stringify(startup));
  }
  // The status label is updated on the first simulation frame after boot.
  // Wait for the live game HUD state rather than the old boot/menu copy.
  await page.waitForFunction(() => {
    const status = document.querySelector("#world-status")?.textContent ?? "";
    return status.includes("OSU") || status.includes("TAXI") || status.includes("LABADI");
  }, null, { timeout: 10000 });
  startup.status = await page.locator("#world-status").innerText();
  await page.locator("#loading.done").waitFor({ state: "attached", timeout: 10000 });
  return startup;
}

async function readDiagnostics(page) {
  return page.evaluate(() => {
    const d = document.documentElement.dataset;
    return {
      playerX: Number(d.akwantuoPlayerX),
      playerZ: Number(d.akwantuoPlayerZ),
      playerY: Number(d.akwantuoPlayerY),
      vehicleX: Number(d.akwantuoVehicleX),
      vehicleZ: Number(d.akwantuoVehicleZ),
      inVehicle: d.akwantuoInVehicle === "true",
      vehicleSpeed: Number(d.akwantuoVehicleSpeed),
      vehicleYaw: Number(d.akwantuoVehicleYaw),
      weather: d.akwantuoWeather ?? "",
      wetness: Number(d.akwantuoRoadWetness),
      loadedChunks: (d.akwantuoChunkKeys ?? "").split(",").filter(Boolean),
      pendingChunks: Number(d.akwantuoPendingChunks ?? 0),
      renderer: d.akwantuoRenderer ?? "",
      playerModel: d.akwantuoPlayerModel ?? ""
    };
  });
}

for (const target of targets) {
  const context = await browser.newContext({
    viewport: target.viewport,
    deviceScaleFactor: 1,
    isMobile: target.mobile,
    hasTouch: target.mobile
  });
  const page = await context.newPage();
  const sameOriginFailures = [];
  const pageErrors = [];
  let playerAssetStatus = null;

  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => {
    if (request.url().startsWith(origin)) {
      sameOriginFailures.push(request.url() + " — " + (request.failure()?.errorText ?? "request failed"));
    }
  });
  page.on("response", response => {
    if (response.url().startsWith(origin) && response.status() >= 400) {
      sameOriginFailures.push(response.status() + " " + response.url());
    }
    if (response.url().includes("/assets/characters/generated/player.glb")) {
      playerAssetStatus = response.status();
    }
  });

  const activate = locator => target.mobile ? locator.tap() : locator.click();
  const drag = async (from, to) => {
    if (!target.mobile) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 5 });
      await page.mouse.up();
      return;
    }
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: from.x, y: from.y, id: 1 }]
    });
    for (let step = 1; step <= 5; step += 1) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{
          x: from.x + (to.x - from.x) * step / 5,
          y: from.y + (to.y - from.y) * step / 5,
          id: 1
        }]
      });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  };

  try {
    // The public root must lead to the active PlayCanvas entry, not the retired UI.
    await page.goto(origin + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForURL("**/playcanvas.html", { timeout: 10000 });
    if (!(await page.locator("#application").count())) {
      throw new Error(target.name + ": root entry did not open the PlayCanvas canvas.");
    }

    // Use local-only test flags: no production gameplay or spawn behaviour is changed.
    await page.goto(origin + "/playcanvas.html?akwantuoTestVehicle=1&akwantuoTestWeather=rain", {
      waitUntil: "domcontentloaded",
      timeout: 30000
    });
    const startup = await waitForReady(page, target.name);
    await page.locator("#application").waitFor({ state: "visible" });
    await page.locator("#minimap").waitFor({ state: "visible" });
    await page.locator("#stick").waitFor({ state: "visible" });
    await page.locator("#jump").waitFor({ state: "visible" });
    await page.locator("#interact").waitFor({ state: "visible" });

    // Verify the generated player asset is a real built file, not a stale path.
    await page.waitForFunction(() => {
      const model = document.documentElement.dataset.akwantuoPlayerModel;
      return Boolean(model) && model !== "loading";
    }, null, { timeout: 30000 });
    if (playerAssetStatus !== 200) {
      throw new Error(target.name + ": generated player GLB request status was " + playerAssetStatus);
    }
    const playerModel = await page.evaluate(() => document.documentElement.dataset.akwantuoPlayerModel ?? "");
    if (!playerModel.startsWith("3d-visible") && playerModel !== "animated-3d") {
      throw new Error(target.name + ": player GLB loaded but no visible 3D character was attached: " + playerModel);
    }

    // Confirm the first road chunk is loaded around the actual Osu spawn.
    await page.waitForFunction(() => {
      const chunks = (document.documentElement.dataset.akwantuoChunkKeys ?? "").split(",");
      return chunks.includes("1:-3");
    }, null, { timeout: 20000 });
    let state = await readDiagnostics(page);
    if (state.renderer !== "webgl2" || !state.loadedChunks.includes("1:-3")) {
      throw new Error(target.name + ": renderer/chunk startup check failed: " + JSON.stringify(state));
    }

    // Test the full Greater Accra map, destination list and route feedback.
    await activate(page.locator("#map-toggle"));
    await page.locator("#world-map-panel").waitFor({ state: "visible" });
    const destinationCount = await page.locator("#map-destinations button").count();
    if (destinationCount < 10) {
      throw new Error(target.name + ": map destination list is unexpectedly short: " + destinationCount);
    }
    await activate(page.getByRole("button", { name: "LABADI", exact: true }));
    await page.waitForFunction(() => (document.querySelector("#map-route-status")?.textContent ?? "").includes("LABADI"));
    await activate(page.locator("#map-close"));
    await page.locator("#world-map-panel").waitFor({ state: "hidden" });

    // Test touch movement on touch viewports and keyboard movement on desktop.
    const beforeMove = await readDiagnostics(page);
    if (target.mobile) {
      const stick = await page.locator("#stick").boundingBox();
      if (!stick) throw new Error(target.name + ": movement joystick has no layout box.");
      const cx = stick.x + stick.width / 2, cy = stick.y + stick.height / 2;
      await drag({ x: cx, y: cy }, { x: cx, y: cy - stick.height * 0.28 });
      await page.waitForTimeout(700);
    } else {
      await page.keyboard.down("KeyW");
      await page.waitForTimeout(1100);
      await page.keyboard.up("KeyW");
    }
    await page.waitForTimeout(300);
    const afterMove = await readDiagnostics(page);
    if (Math.hypot(afterMove.playerX - beforeMove.playerX, afterMove.playerZ - beforeMove.playerZ) < 0.5) {
      throw new Error(target.name + ": on-foot movement input did not move the player.");
    }

    // Camera drag must remain available without stealing the joystick controls.
    const beforeCamera = await page.evaluate(() => Number(document.documentElement.dataset.akwantuoCameraYaw ?? 0));
    const canvasBox = await page.locator("#application").boundingBox();
    if (!canvasBox) throw new Error(target.name + ": game canvas has no layout box.");
    await drag(
      { x: canvasBox.x + canvasBox.width * 0.72, y: canvasBox.y + canvasBox.height * 0.45 },
      { x: canvasBox.x + canvasBox.width * 0.78, y: canvasBox.y + canvasBox.height * 0.45 }
    );
    await page.waitForTimeout(350);
    const afterCamera = await page.evaluate(() => Number(document.documentElement.dataset.akwantuoCameraYaw ?? 0));
    if (Math.abs(afterCamera - beforeCamera) < 0.2) {
      throw new Error(target.name + ": camera drag did not change the camera heading.");
    }

    // Local-only spawn places the player next to the drivable taxi.
    await activate(page.locator("#interact"));
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoInVehicle === "true", null, { timeout: 5000 });
    await page.locator("#vehicle-controls").waitFor({ state: "visible" });
    const beforeDrive = await readDiagnostics(page);
    const gas = await page.locator("#accelerate").boundingBox();
    if (!gas) throw new Error(target.name + ": accelerator has no layout box.");
    const gasPoint = { x: gas.x + gas.width / 2, y: gas.y + gas.height / 2 };
    if (target.mobile) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart", touchPoints: [{ ...gasPoint, id: 2 }]
      });
      await page.waitForTimeout(1400);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    } else {
      await page.mouse.move(gasPoint.x, gasPoint.y);
      await page.mouse.down();
      await page.waitForTimeout(1400);
      await page.mouse.up();
    }
    await page.waitForTimeout(400);
    const afterDrive = await readDiagnostics(page);
    if (!afterDrive.inVehicle ||
        Math.hypot(afterDrive.vehicleX - beforeDrive.vehicleX, afterDrive.vehicleZ - beforeDrive.vehicleZ) < 0.75) {
      throw new Error(target.name + ": vehicle accelerator did not move the car: " + JSON.stringify({ beforeDrive, afterDrive }));
    }

    // Steering input and exit control must work while driving.
    const steering = await page.locator("#vehicle-stick").boundingBox();
    if (!steering) throw new Error(target.name + ": vehicle steering control is missing.");
    const sx = steering.x + steering.width / 2, sy = steering.y + steering.height / 2;
    await drag({ x: sx, y: sy }, { x: sx + steering.width * 0.22, y: sy });
    await page.waitForTimeout(650);
    const afterSteer = await readDiagnostics(page);
    if (Math.abs(afterSteer.vehicleYaw - afterDrive.vehicleYaw) < 0.03) {
      throw new Error(target.name + ": vehicle steering input did not change heading.");
    }
    await activate(page.locator("#exit"));
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoInVehicle === "false", null, { timeout: 5000 });

    // The on-foot jump button must still work after leaving the vehicle.
    await activate(page.locator("#jump"));
    await page.waitForFunction(() => Number(document.documentElement.dataset.akwantuoPlayerY ?? 0) > 0.1, null, {
      timeout: 3000
    });

    // Cross the 600 m chunk grid using a localhost-only hook. The new chunk
    // must load and the distant Osu chunk must be disposed.
    await page.evaluate(() => {
      const hooks = window.__akwantuoTestHooks;
      if (!hooks) throw new Error("Local chunk-stream test hook is unavailable.");
      hooks.movePlayerTo(3000, -1500);
    });
    await page.waitForFunction(() =>
      (document.documentElement.dataset.akwantuoChunkKeys ?? "").split(",").includes("5:-3"),
      null,
      { timeout: 30000 }
    );
    await page.waitForFunction(() =>
      !(document.documentElement.dataset.akwantuoChunkKeys ?? "").split(",").includes("1:-3"),
      null,
      { timeout: 30000 }
    );

    // Rain is forced only on localhost by the test flag. Check that the weather
    // state changes and streamed asphalt receives a non-zero wetness value.
    await page.waitForFunction(() => {
      const d = document.documentElement.dataset;
      return d.akwantuoWeather === "rain" && Number(d.akwantuoRoadWetness ?? 0) > 0.1;
    }, null, { timeout: 15000 });
    state = await readDiagnostics(page);
    if (state.weather !== "rain" || state.wetness <= 0.1) {
      throw new Error(target.name + ": rain/wet-road response failed: " + JSON.stringify(state));
    }

    // Mobile layout must fit without horizontal overflow or off-screen controls.
    const layout = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const rects = ["#map-toggle", "#stick", "#jump", "#interact"].map(selector => {
        const rect = document.querySelector(selector)?.getBoundingClientRect();
        return rect ? { selector, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : null;
      });
      return {
        viewportWidth: width,
        documentWidth: document.documentElement.scrollWidth,
        viewportHeight: document.documentElement.clientHeight,
        controls: rects
      };
    });
    if (layout.documentWidth > layout.viewportWidth + 1 ||
        layout.controls.some(control => !control || control.left < -1 || control.right > layout.viewportWidth + 1 ||
          control.top < -1 || control.bottom > layout.viewportHeight + 1)) {
      throw new Error(target.name + ": mobile/game HUD overflows the viewport: " + JSON.stringify(layout));
    }
    if (sameOriginFailures.length) {
      throw new Error(target.name + ": same-origin resource failures: " + sameOriginFailures.join("; "));
    }
    if (pageErrors.length) {
      throw new Error(target.name + ": uncaught browser errors: " + pageErrors.join("; "));
    }

    await page.screenshot({ path: "artifacts/akwantuo-" + target.name + "-playcanvas-audit.png", fullPage: false });
    console.log(target.name + ": PlayCanvas audit passed " + JSON.stringify({
      startup,
      playerAssetStatus,
      destinationCount,
      runtime: state,
      layout
    }));
  } catch (error) {
    console.error(target.name + ": " + (error instanceof Error ? error.stack : String(error)));
    failures.push(target.name + ": " + (error instanceof Error ? error.message : String(error)));
  } finally {
    await context.close();
  }
}

await browser.close();
if (failures.length) {
  console.error("PlayCanvas browser audit failed:\n" + failures.join("\n"));
  process.exit(1);
}
console.log("AKWANTUO PlayCanvas browser audit passed on desktop, iPhone 8 Plus and compact mobile viewports.");
