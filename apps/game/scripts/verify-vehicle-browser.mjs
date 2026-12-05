import { chromium } from "playwright";

const origin = "http://127.0.0.1:4173";
const targets = [
  { name: "desktop", viewport: { width: 1440, height: 1000 }, mobile: false, touch: false },
  { name: "iphone-8-plus", viewport: { width: 414, height: 736 }, mobile: true, touch: true, dpr: 3,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1" }
];

const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"]
});

async function hold(page, context, locator, durationMs, mobile) {
  const bounds = await locator.boundingBox();
  if (!bounds) throw new Error("Control has no visible bounds: " + await locator.getAttribute("id"));
  const point = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const startSimulationTime = await page.evaluate(() =>
    window.__akwantuoTestHooks?.getVehicleState().simulationTime ?? 0
  );
  const targetSimulationTime = startSimulationTime + durationMs / 1000;
  const waitForSimulationTime = () => page.waitForFunction((target) =>
    (window.__akwantuoTestHooks?.getVehicleState().simulationTime ?? 0) >= target,
    targetSimulationTime,
    { timeout: Math.max(30000, durationMs * 25) }
  );
  if (mobile) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...point, id: 1 }] });
    await waitForSimulationTime();
    const heldState = await page.evaluate(() => ({
      vehicle: window.__akwantuoTestHooks?.getVehicleState() ?? null,
      accelerating: document.documentElement.dataset.akwantuoAccelerating ?? "",
      pressed: document.querySelector("#accelerate")?.classList.contains("pressed") ?? false
    }));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    return heldState;
  } else {
    // Use Chromium's input pipeline rather than dispatching a synthetic DOM
    // PointerEvent. This exercises the same trusted pointer lifecycle as a
    // real mouse hold and keeps the pedal down for the entire measurement.
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved", x: point.x, y: point.y, button: "none", buttons: 0
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mousePressed", x: point.x, y: point.y, button: "left", buttons: 1, clickCount: 1
    });
    await waitForSimulationTime();
    const heldState = await page.evaluate(() => ({
      vehicle: window.__akwantuoTestHooks?.getVehicleState() ?? null,
      accelerating: document.documentElement.dataset.akwantuoAccelerating ?? "",
      pressed: document.querySelector("#accelerate")?.classList.contains("pressed") ?? false,
      lastEvent: document.documentElement.dataset.akwantuoAcceleratorLastEvent ?? ""
    }));
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseReleased", x: point.x, y: point.y, button: "left", buttons: 0, clickCount: 1
    });
    await cdp.detach();
    return heldState;
  }
}

async function holdKey(context, page, key, code, durationMs) {
  await page.bringToFront();
  const cdp = await context.newCDPSession(page);
  const keyCode = code === "KeyW" ? 87 : code === "KeyA" ? 65 : code === "KeyS" ? 83 : 68;
  await cdp.send("Input.dispatchKeyEvent", {
    type: "rawKeyDown", key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode
  });
  await page.waitForTimeout(durationMs);
  await cdp.send("Input.dispatchKeyEvent", {
    type: "keyUp", key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode
  });
  await cdp.detach();
}

async function drag(page, context, locator, mobile) {
  const bounds = await locator.boundingBox();
  if (!bounds) throw new Error("Steering control has no visible bounds");
  const from = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const to = { x: bounds.x + bounds.width * 0.84, y: from.y };
  if (mobile) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 2 }] });
    for (let i = 1; i <= 5; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{
        x: from.x + (to.x - from.x) * i / 5, y: from.y, id: 2
      }] });
    }
    await page.waitForTimeout(650);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.waitForTimeout(650);
    await page.mouse.up();
  }
}

try {
  for (const target of targets) {
    const context = await browser.newContext({
      viewport: target.viewport, isMobile: target.mobile, hasTouch: target.touch,
      deviceScaleFactor: target.dpr ?? 1, userAgent: target.userAgent
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/playcanvas.html", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoPlayCanvasReady === "true" ||
      document.documentElement.dataset.akwantuoPlayCanvasReady === "false", null, { timeout: 60000 });
    if (await page.locator("html").getAttribute("data-akwantuo-play-canvas-ready") !== "true") {
      throw new Error(target.name + ": PlayCanvas startup failed");
    }
    await page.waitForFunction(() => document.documentElement.dataset.akwantuoVehicleModel === "taxi-3d" ||
      document.documentElement.dataset.akwantuoVehicleModel === "fallback", null, { timeout: 45000 });
    const model = await page.evaluate(() => ({
      type: document.documentElement.dataset.akwantuoVehicleModel,
      meshes: Number(document.documentElement.dataset.akwantuoVehicleMeshCount ?? 0),
      dimensions: document.documentElement.dataset.akwantuoVehicleDimensions ?? "",
      materials: (() => { try { return JSON.parse(document.documentElement.dataset.akwantuoVehicleMaterials ?? "[]"); } catch { return []; } })()
    }));
    if (model.type !== "taxi-3d" || model.meshes < 1 || !model.dimensions) {
      throw new Error(target.name + ": detailed taxi model/mesh bounds failed: " + JSON.stringify(model));
    }
    // Put the test character within the real taxi interaction radius.
    // This changes only the localhost test hook, not normal gameplay spawns.
    await page.evaluate(() => {
      const data = document.documentElement.dataset;
      const taxiX = Number(data.akwantuoTaxiX);
      const taxiZ = Number(data.akwantuoTaxiZ);
      if (!Number.isFinite(taxiX) || !Number.isFinite(taxiZ) || !window.__akwantuoTestHooks) {
        throw new Error("Taxi spawn diagnostics or test movement hook are missing.");
      }
      window.__akwantuoTestHooks.movePlayerTo(taxiX - 3.5, taxiZ);
    });
    await page.waitForFunction(() => {
      const state = window.__akwantuoTestHooks?.getVehicleState();
      return !!state && state.canEnter;
    }, null, { timeout: 5000 }).catch(async () => {
      const state = await page.evaluate(() => window.__akwantuoTestHooks?.getVehicleState() ?? null);
      throw new Error(target.name + ": player could not reach taxi interaction range after test reposition: " + JSON.stringify(state));
    });
    await page.waitForFunction(() => {
      const button = document.querySelector("#interact");
      return button instanceof HTMLButtonElement && !button.hidden;
    }, null, { timeout: 15000 });
    const interact = page.locator("#interact");
    if (target.mobile) await interact.tap(); else await interact.click();
    await page.waitForFunction(() => {
      const state = window.__akwantuoTestHooks?.getVehicleState();
      return state?.inVehicle === true && document.querySelector("#vehicle-controls")?.hidden === false;
    }, null, { timeout: 5000 }).catch(async () => {
      const diagnostic = await page.evaluate(() => {
        const button = document.querySelector("#interact");
        const controls = document.querySelector("#vehicle-controls");
        const rect = button?.getBoundingClientRect();
        const hit = rect ? document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) : null;
        return {
          inVehicle: document.documentElement.dataset.akwantuoInVehicle ?? "",
          buttonHidden: button?.hidden ?? null,
          buttonDisabled: button instanceof HTMLButtonElement ? button.disabled : null,
          buttonLabel: button?.getAttribute("aria-label") ?? "",
          buttonRect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
          hit: hit ? { id: hit.id, tag: hit.tagName, pointerEvents: getComputedStyle(hit).pointerEvents } : null,
          controlsFound: !!controls,
          controlsHidden: controls?.hidden ?? null,
          state: window.__akwantuoTestHooks?.getVehicleState() ?? null
        };
      });
      throw new Error(target.name + ": taxi entry control did not enter vehicle: " + JSON.stringify(diagnostic));
    });

    const speedDisplay = page.locator("#vehicle-speed");
    const gearDisplay = page.locator("#vehicle-gear");
    if (await speedDisplay.textContent() !== "0") throw new Error(target.name + ": speedometer did not start at zero");
    await page.waitForFunction(() => {
      const cameraYaw = Number(document.documentElement.dataset.akwantuoCameraYaw ?? NaN);
      const vehicleYaw = (window.__akwantuoTestHooks?.getVehicleState()?.yaw ?? NaN) * 180 / Math.PI;
      const delta = Math.atan2(
        Math.sin((cameraYaw - vehicleYaw) * Math.PI / 180),
        Math.cos((cameraYaw - vehicleYaw) * Math.PI / 180)
      );
      return Number.isFinite(delta) && Math.abs(delta) <= 0.08;
    }, null, { timeout: 3000 });
    const cameraAtEntry = await page.evaluate(() => ({
      cameraYaw: Number(document.documentElement.dataset.akwantuoCameraYaw ?? NaN),
      vehicleYaw: (window.__akwantuoTestHooks?.getVehicleState()?.yaw ?? NaN) * 180 / Math.PI
    }));
    const entryCameraDelta = Math.atan2(
      Math.sin((cameraAtEntry.cameraYaw - cameraAtEntry.vehicleYaw) * Math.PI / 180),
      Math.cos((cameraAtEntry.cameraYaw - cameraAtEntry.vehicleYaw) * Math.PI / 180)
    );
    if (!Number.isFinite(entryCameraDelta) || Math.abs(entryCameraDelta) > 0.08) {
      throw new Error(target.name + ": camera did not align behind the taxi on entry: " + JSON.stringify(cameraAtEntry));
    }
    const initial = await page.evaluate(() => window.__akwantuoTestHooks?.getVehicleState() ?? null);
    // Exercise the same visible accelerator control on desktop and touch devices.
    const acceleratorHold = await hold(page, context, page.locator("#accelerate"), 1800, target.mobile);
    const accelerated = acceleratorHold?.vehicle ?? null;
    if (!accelerated || accelerated.speed < 5 || acceleratorHold.accelerating !== "true" || !acceleratorHold.pressed) {
      const inputDiagnostic = await page.evaluate(() => {
        const button = document.querySelector("#accelerate");
        const rect = button?.getBoundingClientRect();
        const hit = rect ? document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) : null;
        return {
          accelerating: document.documentElement.dataset.akwantuoAccelerating ?? "",
          lastEvent: document.documentElement.dataset.akwantuoAcceleratorLastEvent ?? "",
          pressed: button?.classList.contains("pressed") ?? false,
          hidden: button?.hidden ?? true,
          disabled: button?.disabled ?? true,
          hit: hit ? { id: hit.id, tag: hit.tagName, pointerEvents: getComputedStyle(hit).pointerEvents } : null,
          bounds: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null
        };
      });
      throw new Error(target.name + ": accelerator failed to build road speed: " +
        JSON.stringify({ initial, accelerated, inputDiagnostic }));
    }
    // The simulation clock can cross the hold target between rendered frames.
    // Wait for the HUD's next render to catch up, then compare it with the live
    // physics state rather than a potentially one-frame-old DOM sample.
    await page.waitForFunction(() => {
      const state = window.__akwantuoTestHooks?.getVehicleState();
      const display = Number(document.querySelector("#vehicle-speed")?.textContent ?? NaN);
      return !!state && Number.isFinite(display) &&
        Math.abs(display - Math.round(Math.abs(state.speed) * 3.6)) <= 1;
    }, null, { timeout: 3000 });
    const speedometerCheck = await page.evaluate(() => ({
      shownSpeed: Number(document.querySelector("#vehicle-speed")?.textContent ?? NaN),
      vehicle: window.__akwantuoTestHooks?.getVehicleState() ?? null
    }));
    if (!speedometerCheck.vehicle || !Number.isFinite(speedometerCheck.shownSpeed) ||
        Math.abs(speedometerCheck.shownSpeed - Math.round(Math.abs(speedometerCheck.vehicle.speed) * 3.6)) > 1) {
      throw new Error(target.name + ": speedometer does not match live vehicle speed: " + JSON.stringify(speedometerCheck));
    }
    const yawBefore = accelerated.yaw;
    // Use the actual in-game steering stick on both viewport types.
    await drag(page, context, page.locator("#vehicle-stick"), target.mobile);
    const steered = await page.evaluate(() => window.__akwantuoTestHooks?.getVehicleState() ?? null);
    if (!steered || Math.abs(steered.yaw - yawBefore) < 0.05) {
      throw new Error(target.name + ": steering did not rotate the vehicle at road speed: " + JSON.stringify({ yawBefore, steered }));
    }
    const cameraAfterSteer = await page.evaluate(() => ({
      cameraYaw: Number(document.documentElement.dataset.akwantuoCameraYaw ?? NaN),
      vehicleYaw: (window.__akwantuoTestHooks?.getVehicleState()?.yaw ?? NaN) * 180 / Math.PI
    }));
    const steeringCameraDelta = Math.atan2(
      Math.sin((cameraAfterSteer.cameraYaw - cameraAfterSteer.vehicleYaw) * Math.PI / 180),
      Math.cos((cameraAfterSteer.cameraYaw - cameraAfterSteer.vehicleYaw) * Math.PI / 180)
    );
    if (!Number.isFinite(steeringCameraDelta) || Math.abs(steeringCameraDelta) > 0.08) {
      throw new Error(target.name + ": third-person camera did not follow the taxi while steering: " + JSON.stringify(cameraAfterSteer));
    }

    const beforeBrake = steered.speed;
    await hold(page, context, page.locator("#reverse"), 350, target.mobile);
    const braking = await page.evaluate(() => window.__akwantuoTestHooks?.getVehicleState() ?? null);
    if (!braking || braking.speed < 0 || braking.speed >= beforeBrake) {
      throw new Error(target.name + ": brake pedal did not slow the forward-moving car before reversing: " + JSON.stringify({ beforeBrake, braking }));
    }
    await hold(page, context, page.locator("#reverse"), 850, target.mobile);
    const reversing = await page.evaluate(() => window.__akwantuoTestHooks?.getVehicleState() ?? null);
    if (!reversing || reversing.speed >= 0 || await gearDisplay.textContent() !== "REVERSE") {
      throw new Error(target.name + ": reverse gear did not engage after braking to a stop: " + JSON.stringify({ reversing, gear: await gearDisplay.textContent() }));
    }
    const bounds = await page.locator(".vehicle-speedometer").boundingBox();
    if (!bounds || bounds.x < 0 || bounds.x + bounds.width > target.viewport.width + 1) {
      throw new Error(target.name + ": speedometer overflows the screen: " + JSON.stringify(bounds));
    }
    await page.screenshot({ path: "artifacts/akwantuo-" + target.name + "-vehicle-driving.png", fullPage: false });
    if (errors.length) throw new Error(target.name + ": runtime errors: " + errors.join("; "));
    console.log(target.name + ": vehicle graphics, speedometer, acceleration, steering, braking and reverse passed", {
      model: { type: model.type, meshes: model.meshes, dimensions: model.dimensions },
      accelerated, steered, braking, reversing, speedDisplay: await speedDisplay.textContent(),
      gear: await gearDisplay.textContent()
    });
    await context.close();
  }
} finally {
  await browser.close();
}
console.log("Vehicle driving verification passed on desktop and iPhone 8 Plus-sized viewports.");
