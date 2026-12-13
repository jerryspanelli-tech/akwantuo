import {
  AppBase, AppOptions, CameraComponentSystem, LightComponentSystem, RenderComponentSystem,
  ContainerHandler, TextureHandler, Color, createGraphicsDevice, DEVICETYPE_WEBGL2,
  FILLMODE_FILL_WINDOW, RESOLUTION_AUTO, Entity, meshoptInitialize
} from "playcanvas";
import { loadAccraRevision41Map } from "./accraRevision41Asset";

const canvasElement = document.querySelector<HTMLCanvasElement>("#map-preview-canvas");
const status = document.querySelector<HTMLElement>("#load-status");
if (!canvasElement) throw new Error("Revision 41 preview canvas is missing.");
const canvas: HTMLCanvasElement = canvasElement;

async function boot() {
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  meshoptInitialize({ url: "https://cdn.jsdelivr.net/npm/meshoptimizer@1.0.1/meshopt_decoder.mjs", numWorkers: coarsePointer ? 1 : 2 });
  const device = await createGraphicsDevice(canvas, {
    deviceTypes: [DEVICETYPE_WEBGL2],
    powerPreference: "low-power",
    antialias: !coarsePointer
  });
  device.maxPixelRatio = Math.min(window.devicePixelRatio || 1, 1);

  const options = new AppOptions();
  options.graphicsDevice = device;
  options.componentSystems = [RenderComponentSystem, CameraComponentSystem, LightComponentSystem];
  options.resourceHandlers = [ContainerHandler, TextureHandler];
  const app = new AppBase(canvas);
  app.init(options);
  app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
  app.setCanvasResolution(RESOLUTION_AUTO);
  app.scene.ambientLight = new Color(0.28, 0.31, 0.29);
  app.start();

  const camera = new Entity("Revision 41 preview camera");
  camera.addComponent("camera", { clearColor: new Color(0.055, 0.09, 0.085), farClip: 6000, nearClip: 0.1, fov: 42 });
  app.root.addChild(camera);

  const sun = new Entity("Revision 41 preview daylight");
  sun.addComponent("light", { type: "directional", intensity: 0.85, castShadows: false });
  sun.setEulerAngles(48, 28, 0);
  app.root.addChild(sun);

  let yaw = 0.72;
  let pitch = 0.86;
  let distance = 3300;
  const aimCamera = () => {
    const horizontal = Math.cos(pitch) * distance;
    camera.setPosition(Math.sin(yaw) * horizontal, Math.sin(pitch) * distance, Math.cos(yaw) * horizontal);
    camera.lookAt(0, 0, 0);
  };
  aimCamera();

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener("pointerdown", event => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    if (!dragging) return;
    yaw -= (event.clientX - lastX) * 0.005;
    pitch = Math.max(0.18, Math.min(1.42, pitch + (event.clientY - lastY) * 0.004));
    lastX = event.clientX;
    lastY = event.clientY;
    aimCamera();
  });
  const stopDrag = () => { dragging = false; };
  canvas.addEventListener("pointerup", stopDrag);
  canvas.addEventListener("pointercancel", stopDrag);
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    distance = Math.max(550, Math.min(8000, distance * Math.exp(event.deltaY * 0.001)));
    aimCamera();
  }, { passive: false });

  try {
    await loadAccraRevision41Map(app, { castShadows: false });
    document.documentElement.dataset.accraRevision41 = "loaded";
    if (status) status.textContent = "MAP LOADED";
  } catch (error) {
    document.documentElement.dataset.accraRevision41 = "failed";
    if (status) status.textContent = "MAP FAILED TO LOAD";
    console.error("[AKWANTUO] Revision 41 preview failed:", error);
  }
}

void boot().catch(error => {
  if (status) status.textContent = "RENDERER FAILED";
  console.error("[AKWANTUO] Revision 41 preview renderer failed:", error);
});
