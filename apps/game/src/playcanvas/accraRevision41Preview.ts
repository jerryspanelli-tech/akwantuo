import {
  AppBase, AppOptions, CameraComponentSystem, LightComponentSystem, RenderComponentSystem,
  ContainerHandler, TextureHandler, Color, createGraphicsDevice, DEVICETYPE_WEBGL2,
  FILLMODE_FILL_WINDOW, RESOLUTION_AUTO, Entity, meshoptInitialize
} from "playcanvas";
import { loadAccraRevision41Map } from "./accraRevision41Asset";
import {
  ACCRA_REVISION_41_PREVIEW_DEFAULT_DISTANCE,
  zoomAccraPreviewDistance,
  getAccraPreviewPinchDistance
} from "./accraRevision41PreviewCamera";

const canvasElement = document.querySelector<HTMLCanvasElement>("#map-preview-canvas");
const status = document.querySelector<HTMLElement>("#load-status");
const zoomInButton = document.querySelector<HTMLButtonElement>("#zoom-in");
const zoomOutButton = document.querySelector<HTMLButtonElement>("#zoom-out");
const resetButton = document.querySelector<HTMLButtonElement>("#reset-view");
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
  app.scene.ambientLight = new Color(0.38, 0.41, 0.39);
  app.start();

  const camera = new Entity("Revision 41 preview camera");
  camera.addComponent("camera", { clearColor: new Color(0.055, 0.09, 0.085), farClip: 6000, nearClip: 0.1, fov: 42 });
  app.root.addChild(camera);

  const sun = new Entity("Revision 41 preview daylight");
  sun.addComponent("light", { type: "directional", intensity: 1.05, castShadows: false });
  sun.setEulerAngles(48, 28, 0);
  app.root.addChild(sun);

  let yaw = 0.72;
  let pitch = 1.02;
  let distance = ACCRA_REVISION_41_PREVIEW_DEFAULT_DISTANCE;
  const aimCamera = () => {
    const horizontal = Math.cos(pitch) * distance;
    camera.setPosition(Math.sin(yaw) * horizontal, Math.sin(pitch) * distance, Math.cos(yaw) * horizontal);
    camera.lookAt(0, 0, 0);
  };
  const resetView = () => {
    yaw = 0.72;
    pitch = 1.02;
    distance = ACCRA_REVISION_41_PREVIEW_DEFAULT_DISTANCE;
    aimCamera();
  };
  const zoom = (factor: number) => {
    distance = zoomAccraPreviewDistance(distance, factor);
    aimCamera();
  };
  aimCamera();

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const activePointers = new Map<number, { x: number; y: number }>();
  let lastPinchDistance = 0;

  canvas.addEventListener("pointerdown", event => {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    if (activePointers.size === 1) {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
    } else if (activePointers.size === 2) {
      dragging = false;
      const [first, second] = [...activePointers.values()];
      lastPinchDistance = getAccraPreviewPinchDistance(first, second);
    }
  });
  canvas.addEventListener("pointermove", event => {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size >= 2) {
      const [first, second] = [...activePointers.values()];
      const nextPinchDistance = getAccraPreviewPinchDistance(first, second);
      if (lastPinchDistance > 0 && nextPinchDistance > 0) zoom(lastPinchDistance / nextPinchDistance);
      lastPinchDistance = nextPinchDistance;
      return;
    }
    if (!dragging) return;
    yaw -= (event.clientX - lastX) * 0.005;
    pitch = Math.max(0.18, Math.min(1.42, pitch + (event.clientY - lastY) * 0.004));
    lastX = event.clientX;
    lastY = event.clientY;
    aimCamera();
  });
  const stopPointer = (event: PointerEvent) => {
    activePointers.delete(event.pointerId);
    if (activePointers.size < 2) lastPinchDistance = 0;
    dragging = activePointers.size === 1;
    if (dragging) {
      const remaining = [...activePointers.values()][0];
      lastX = remaining.x;
      lastY = remaining.y;
    }
  };
  canvas.addEventListener("pointerup", stopPointer);
  canvas.addEventListener("pointercancel", stopPointer);
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    zoom(Math.exp(event.deltaY * 0.001));
  }, { passive: false });

  zoomInButton?.addEventListener("click", () => zoom(0.78));
  zoomOutButton?.addEventListener("click", () => zoom(1.28));
  resetButton?.addEventListener("click", resetView);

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
