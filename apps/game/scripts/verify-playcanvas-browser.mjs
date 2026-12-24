import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl"]
});
const failures = [];

try {
  for (const target of [
    { name: "desktop", viewport: { width: 1440, height: 1000 } },
    { name: "mobile", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
  ]) {
    const context = await browser.newContext({
      viewport: target.viewport,
      isMobile: target.isMobile ?? false,
      hasTouch: target.hasTouch ?? false
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => failures.push(target.name + ": " + error.message));

    await page.goto("http://127.0.0.1:4173/playcanvas.html", {
      waitUntil: "domcontentloaded",
      timeout: 30000
    });
    await page.waitForFunction(() => {
      const ready = document.documentElement.dataset.akwantuoPlayCanvasReady;
      return ready === "true" || ready === "false";
    }, null, { timeout: 45000 });
    await page.waitForFunction(() =>
      document.querySelector("#loading")?.classList.contains("done") === true,
      null,
      { timeout: 5000 }
    );
    await page.waitForFunction(() =>
      Number(document.documentElement.dataset.akwantuoRoadChunksLoaded ?? 0) > 0,
      null,
      { timeout: 20000 }
    );
    await page.waitForFunction(() => {
      const model = document.documentElement.dataset.akwantuoPlayerModel ?? "";
      return model !== "" && model !== "loading";
    }, null, { timeout: 30000 });
    await page.waitForFunction(() => {
      const model = document.documentElement.dataset.akwantuoVehicleModel ?? "";
      return model !== "" && model !== "loading";
    }, null, { timeout: 30000 });

    const state = await page.evaluate(() => {
      const canvas = document.querySelector("#application");
      const bounds = canvas?.getBoundingClientRect();
      const joystick = document.querySelector("#stick");
      const joystickBounds = joystick?.getBoundingClientRect();
      return {
        ready: document.documentElement.dataset.akwantuoPlayCanvasReady === "true",
        worldSlice: document.documentElement.dataset.akwantuoWorldSlice ?? "",
        roadSource: document.documentElement.dataset.akwantuoRoadGeometrySource ?? "",
        roadPaths: Number(document.documentElement.dataset.akwantuoApprovedRoadPathCount ?? 0),
        overpasses: Number(document.documentElement.dataset.akwantuoApprovedOverpassCount ?? 0),
        loadedRoadChunks: Number(document.documentElement.dataset.akwantuoRoadChunksLoaded ?? 0),
        playerModel: document.documentElement.dataset.akwantuoPlayerModel ?? "",
        vehicleModel: document.documentElement.dataset.akwantuoVehicleModel ?? "",
        loadingDone: document.querySelector("#loading")?.classList.contains("done") ?? false,
        canvas: {
          width: bounds?.width ?? 0,
          height: bounds?.height ?? 0,
          backingWidth: canvas instanceof HTMLCanvasElement ? canvas.width : 0,
          backingHeight: canvas instanceof HTMLCanvasElement ? canvas.height : 0
        },
        joystick: {
          width: joystickBounds?.width ?? 0,
          height: joystickBounds?.height ?? 0
        },
        minimapPresent: !!document.querySelector("#minimap, #minimap-canvas"),
        mapButtonPresent: !!document.querySelector("#map-toggle")
      };
    });

    if (!state.ready) throw new Error(target.name + ": PlayCanvas did not reach its ready state.");
    if (state.worldSlice !== "osu-labadi-prototype") throw new Error(target.name + ": unexpected world slice " + state.worldSlice);
    if (state.roadSource !== "approved-map" || state.roadPaths !== 21 || state.overpasses !== 3) {
      throw new Error(target.name + ": approved road/overpass catalogue mismatch: " + JSON.stringify(state));
    }
    if (state.loadedRoadChunks < 1) throw new Error(target.name + ": no initial road-streaming chunk was loaded.");
    if (state.playerModel !== "animated-3d") throw new Error(target.name + ": animated player GLB was not visible: " + state.playerModel);
    if (state.vehicleModel !== "sports-car-3d") throw new Error(target.name + ": sports-car GLB was not visible: " + state.vehicleModel);
    if (!state.loadingDone || state.canvas.width <= 0 || state.canvas.height <= 0 ||
        state.canvas.height > target.viewport.height * 1.5) {
      throw new Error(target.name + ": loading/canvas viewport check failed: " + JSON.stringify(state));
    }
    if (state.minimapPresent) throw new Error(target.name + ": retired minimap unexpectedly returned.");
    if (!state.mapButtonPresent) throw new Error(target.name + ": full-screen world-map control is missing.");
    if (target.isMobile && (state.joystick.width < 80 || state.joystick.height < 80)) {
      throw new Error("mobile: movement joystick is missing or too small.");
    }

    await page.screenshot({
      path: "artifacts/akwantuo-" + target.name + "-playcanvas-game.png",
      fullPage: false,
      timeout: 30000
    });

    await page.locator("#map-toggle").click({ timeout: 10000 });
    await page.waitForFunction(() =>
      document.querySelector("#world-map-panel")?.hasAttribute("hidden") === false,
      null,
      { timeout: 5000 }
    );
    await page.waitForFunction(() =>
      document.querySelectorAll("#map-destinations button").length > 0,
      null,
      { timeout: 5000 }
    );
    const mapState = await page.evaluate(() => {
      const mapCanvas = document.querySelector("#world-map-canvas");
      return {
        open: document.querySelector("#world-map-panel")?.hasAttribute("hidden") === false,
        destinations: document.querySelectorAll("#map-destinations button").length,
        districtDestinations: document.querySelectorAll('#map-destinations button[data-place-kind="district"]').length,
        landmarkDestinations: document.querySelectorAll('#map-destinations button[data-place-kind="landmark"]').length,
        canvasWidth: mapCanvas instanceof HTMLCanvasElement ? mapCanvas.width : 0,
        canvasHeight: mapCanvas instanceof HTMLCanvasElement ? mapCanvas.height : 0,
        expanded: document.querySelector("#map-toggle")?.getAttribute("aria-expanded") ?? "",
        labelCount: Number(document.documentElement.dataset.akwantuoMapLabelCount ?? 0),
        labelCollisions: Number(document.documentElement.dataset.akwantuoMapLabelCollisionCount ?? -1),
        labelFontPx: Number(document.documentElement.dataset.akwantuoMapLabelFontPx ?? 0)
      };
    });
    if (!mapState.open || mapState.destinations < 1 || mapState.districtDestinations !== 0 ||
        mapState.landmarkDestinations !== mapState.destinations || mapState.canvasWidth < 500 ||
        mapState.canvasHeight < 300 || mapState.expanded !== "true" ||
        mapState.labelCount < 12 || mapState.labelCollisions !== 0 ||
        (target.isMobile && mapState.labelFontPx < 20)) {
      throw new Error(target.name + ": full-screen map did not open correctly: " + JSON.stringify(mapState));
    }
    await page.screenshot({
      path: "artifacts/akwantuo-" + target.name + "-greater-accra-map.png",
      fullPage: false,
      timeout: 30000
    });

    // Close the full-screen map before opening the account overlay.
    await page.locator("#map-toggle").click({ timeout: 10000 });
    await page.waitForFunction(() =>
      document.querySelector("#world-map-panel")?.hasAttribute("hidden") === true,
      null,
      { timeout: 5000 }
    );

    // Exercise the new account UI without using real credentials or changing
    // any player data. Authentication round-trips are verified separately.
    await page.locator("#account-toggle").click({ timeout: 10000 });
    await page.waitForFunction(() =>
      document.querySelector("#account-panel")?.hasAttribute("hidden") === false,
      null,
      { timeout: 5000 }
    );
    const accountState = await page.evaluate(() => ({
      open: document.querySelector("#account-panel")?.hasAttribute("hidden") === false,
      email: document.querySelector("#account-email") instanceof HTMLInputElement,
      password: document.querySelector("#account-password") instanceof HTMLInputElement,
      playerName: document.querySelector("#account-display-name") instanceof HTMLInputElement,
      signIn: document.querySelector('#account-form button[type="submit"]') !== null,
      createAccount: document.querySelector("#account-signup") !== null,
      passwordReset: document.querySelector("#account-reset") !== null,
      signOut: document.querySelector("#account-signout") !== null
    }));
    if (!accountState.open || !accountState.email || !accountState.password ||
        !accountState.playerName || !accountState.signIn || !accountState.createAccount ||
        !accountState.passwordReset || !accountState.signOut) {
      throw new Error(target.name + ": account panel controls are missing or not visible: " + JSON.stringify(accountState));
    }
    await page.screenshot({
      path: "artifacts/akwantuo-" + target.name + "-account-panel.png",
      fullPage: false,
      timeout: 30000
    });

    if (failures.length) throw new Error(failures.join("\\n"));
    console.log(target.name + ": PlayCanvas startup, approved roads, overpasses, streamed chunks, player/vehicle assets, world map and account panel passed " +
      JSON.stringify({ state, mapState, accountState }));
    await context.close();
  }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("PlayCanvas browser smoke checks passed on desktop and mobile-sized viewports.");
