import type { MapPoint, MapRegionAnchor, MapRoadPath, CoastlinePoint } from "../world/greaterAccraLayout";
import type { LandmarkFootprint } from "../world/greaterAccraLandmarkData";
import { GREATER_ACCRA_MAP_EXTENT } from "../world/greaterAccraLayout";
import { findGreaterAccraRoadRoute } from "../world/greaterAccraNavigation";
import { formatRemainingDistance } from "./navigationDistance";
import { getNavigationArrowRotation, getNavigationGuidanceTarget } from "./navigationDirection";
import { mapScreenToWorld, panMapCenter, worldToMapScreen } from "./worldMapTransform";

type Place = MapPoint & { id: string; label: string; kind: "landmark" | "pin" };
type Options = {
  roads: readonly MapRoadPath[];
  coastline: readonly CoastlinePoint[];
  regions: readonly MapRegionAnchor[];
  landmarks: readonly LandmarkFootprint[];
  getPlayerPosition: () => MapPoint;
  getPlayerHeading: () => number;
};

export function attachGreaterAccraWorldMap(options: Options): { update: (dt: number, vehicleSpeedMps?: number, driving?: boolean) => void } {
  const toggle = document.querySelector<HTMLButtonElement>("#map-toggle");
  const panel = document.querySelector<HTMLElement>("#world-map-panel");
  const close = document.querySelector<HTMLButtonElement>("#map-close");
  const canvas = document.querySelector<HTMLCanvasElement>("#world-map-canvas");
  const status = document.querySelector<HTMLElement>("#map-route-status");
  const recenter = document.querySelector<HTMLButtonElement>("#map-recenter");
  const zoomIn = document.querySelector<HTMLButtonElement>("#map-zoom-in");
  const zoomOut = document.querySelector<HTMLButtonElement>("#map-zoom-out");
  const setDestinationButton = document.querySelector<HTMLButtonElement>("#map-set-destination");
  const context = canvas?.getContext("2d") ?? null;
  if (!toggle || !panel || !close || !canvas || !status || !context ||
      !recenter || !zoomIn || !zoomOut || !setDestinationButton) {
    console.warn("[AKWANTUO] World map HUD markup is incomplete.");
    return { update: () => undefined };
  }

  const landmarks: Place[] = options.landmarks.map((landmark) => ({
    id: landmark.id, label: landmark.label.toUpperCase(), x: landmark.x, z: landmark.z, kind: "landmark"
  }));
  let selected: Place | null = null;
  let destinationActive = false;
  let elapsed = 0;
  let guidanceElapsed = 0;
  let routePoints: readonly MapPoint[] = [];
  let zoom = 0.85;
  let mapCenter: MapPoint = {
    x: (GREATER_ACCRA_MAP_EXTENT.minX + GREATER_ACCRA_MAP_EXTENT.maxX) / 2,
    z: (GREATER_ACCRA_MAP_EXTENT.minZ + GREATER_ACCRA_MAP_EXTENT.maxZ) / 2
  };
  let pointerId: number | null = null;
  let pointerStart: { x: number; y: number } | null = null;
  let lastPointer: { x: number; y: number } | null = null;
  let pointerDragged = false;

  const navHud = document.createElement("aside");
  navHud.className = "driving-navigation";
  navHud.setAttribute("aria-live", "polite");
  navHud.hidden = true;
  navHud.innerHTML = `<span class="driving-navigation-arrow" aria-hidden="true">➤</span><div><strong class="driving-navigation-name"></strong><small class="driving-navigation-distance"></small></div><b class="driving-navigation-eta"></b>`;
  document.body.appendChild(navHud);
  const navName = navHud.querySelector<HTMLElement>(".driving-navigation-name")!;
  const navDistance = navHud.querySelector<HTMLElement>(".driving-navigation-distance")!;
  const navEta = navHud.querySelector<HTMLElement>(".driving-navigation-eta")!;
  const navArrow = navHud.querySelector<HTMLElement>(".driving-navigation-arrow")!;

  const worldWidth = GREATER_ACCRA_MAP_EXTENT.maxX - GREATER_ACCRA_MAP_EXTENT.minX;
  const worldDepth = GREATER_ACCRA_MAP_EXTENT.maxZ - GREATER_ACCRA_MAP_EXTENT.minZ;
  const baseScale = () => Math.min((canvas.width - 68) / worldWidth, (canvas.height - 68) / worldDepth);
  const viewport = () => ({
    width: canvas.width,
    height: canvas.height,
    centerX: mapCenter.x,
    centerZ: mapCenter.z,
    scale: baseScale() * zoom
  });
  const worldToMap = (point: MapPoint) => worldToMapScreen(point, viewport());
  const setMapDiagnostics = (view: ReturnType<typeof viewport>) => {
    document.documentElement.dataset.akwantuoMapFollow = "false";
    document.documentElement.dataset.akwantuoMapOrientation = "north-up";
    document.documentElement.dataset.akwantuoMapCenterX = String(view.centerX);
    document.documentElement.dataset.akwantuoMapCenterZ = String(view.centerZ);
    const playerPosition = options.getPlayerPosition();
    document.documentElement.dataset.akwantuoMapPlayerX = String(playerPosition.x);
    document.documentElement.dataset.akwantuoMapPlayerZ = String(playerPosition.z);
    document.documentElement.dataset.akwantuoMapHeading = String(options.getPlayerHeading());
    const marker = worldToMapScreen(playerPosition, view);
    document.documentElement.dataset.akwantuoMapMarkerScreenX = String(marker.x);
    document.documentElement.dataset.akwantuoMapMarkerScreenY = String(marker.y);
    document.documentElement.dataset.akwantuoMapZoom = String(zoom);
    document.documentElement.dataset.akwantuoMapScale = String(view.scale);
    document.documentElement.dataset.akwantuoMapSelectedX = selected ? String(selected.x) : "";
    document.documentElement.dataset.akwantuoMapSelectedZ = selected ? String(selected.z) : "";
  };

  const draw = () => {
    const ctx = context;
    const view = viewport();
    setMapDiagnostics(view);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#10231f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (options.coastline.length > 1) {
      ctx.beginPath();
      options.coastline.forEach((point, index) => {
        const { x, y } = worldToMap(point);
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.lineTo(worldToMap({ x: GREATER_ACCRA_MAP_EXTENT.maxX, z: GREATER_ACCRA_MAP_EXTENT.minZ }).x,
        worldToMap({ x: GREATER_ACCRA_MAP_EXTENT.maxX, z: GREATER_ACCRA_MAP_EXTENT.minZ }).y);
      ctx.lineTo(worldToMap({ x: GREATER_ACCRA_MAP_EXTENT.minX, z: GREATER_ACCRA_MAP_EXTENT.minZ }).x,
        worldToMap({ x: GREATER_ACCRA_MAP_EXTENT.minX, z: GREATER_ACCRA_MAP_EXTENT.minZ }).y);
      ctx.closePath();
      ctx.fillStyle = "#123b4b";
      ctx.fill();
      ctx.strokeStyle = "#4e9aa5";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    for (const road of options.roads) {
      if (!road.playableInFirstRelease || road.points.length < 2) continue;
      ctx.beginPath();
      road.points.forEach((point, index) => {
        const { x, y } = worldToMap(point);
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      const highway = /^(n1|n4|n6)-/.test(road.roadSegmentId);
      ctx.strokeStyle = highway ? "#d9b66e" : "#91a59a";
      ctx.lineWidth = highway ? 3.2 : 1.8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    // GTA-style typography remains directly on the approved geography.
    const districtIds = new Set([
      "westhaven-district", "northridge-district", "crown-city-district",
      "golden-heights-district", "azure-coast-district"
    ]);
    const regionNames: Record<string, string> = {
      "westhaven-district": "WESTHAVEN", "northridge-district": "NORTHRIDGE",
      "crown-city-district": "CROWN CITY", "golden-heights-district": "GOLDEN HEIGHTS",
      "azure-coast-district": "AZURE COAST", "kaneshie": "KANESHIE",
      "dansoman": "DANSOMAN", "west-coast": "WEST COAST", "achimota": "ACHIMOTA",
      "legon": "LEGON", "madina-adenta": "MADINA · ADENTA", "nima-mamobi": "NIMA · MAMOBI",
      "accra-central-makola": "ACCRA", "osu": "OSU", "osu-oxford-environs": "OXFORD ST",
      "osu-colonial-township": "OSU", "airport-city": "AIRPORT CITY",
      "east-legon": "EAST LEGON", "spintex": "SPINTEX", "tema": "TEMA",
      "labadi": "LABADI", "nungua": "NUNGUA"
    };
    const placedLabels: Array<{ x: number; y: number; width: number }> = [];
    const orderedRegions = [...options.regions].sort((a, b) =>
      Number(districtIds.has(b.regionId)) - Number(districtIds.has(a.regionId))
    );
    for (const region of orderedRegions) {
      const label = regionNames[region.regionId];
      if (!label) continue;
      const point = worldToMap(region);
      const isDistrict = districtIds.has(region.regionId);
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.font = isDistrict ? "800 13px system-ui" : "700 10px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const width = ctx.measureText(label).width;
      const minVerticalSpacing = isDistrict ? 22 : 17;
      if (placedLabels.some((placed) =>
        Math.abs(placed.x - point.x) < (placed.width + width) / 2 + 10 &&
        Math.abs(placed.y - point.y) < minVerticalSpacing
      )) {
        ctx.restore();
        continue;
      }
      placedLabels.push({ ...point, width });
      ctx.globalAlpha = isDistrict ? 0.78 : 0.66;
      ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
      ctx.shadowBlur = 3;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = isDistrict ? "#f3ead6" : "#e5e8e5";
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
    document.documentElement.dataset.akwantuoMapRegionLabels = String(placedLabels.length);

    for (const place of landmarks) {
      const { x, y } = worldToMap(place);
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#e9bd70";
      ctx.fill();
    }

    if (routePoints.length > 1) {
      ctx.beginPath();
      routePoints.forEach((point, index) => {
        const { x, y } = worldToMap(point);
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = "#64d5c1";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    if (selected) {
      const { x, y } = worldToMap(selected);
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#f2b84b";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#17231f";
      ctx.font = "800 15px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("★", x, y + 5);
    }

    // The geography stays north-up; only the player's marker moves and turns.
    const playerPosition = options.getPlayerPosition();
    const playerScreen = worldToMap(playerPosition);
    ctx.save();
    ctx.translate(playerScreen.x, playerScreen.y);
    ctx.rotate(options.getPlayerHeading());
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = "#10231f";
    ctx.fill();
    ctx.strokeStyle = "#64d5c1";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(8, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#0b1714";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  };

  const choosePlace = (place: Place) => {
    selected = place;
    destinationActive = false;
    const route = findGreaterAccraRoadRoute(options.getPlayerPosition(), place, options.roads);
    routePoints = route?.points ?? [];
    status.textContent = route
      ? `Selected destination: ${place.label} · ${formatRemainingDistance(route.distanceM)}. Press SET DESTINATION to start navigation.`
      : `Selected map point: ${formatRemainingDistance(Math.hypot(place.x - options.getPlayerPosition().x, place.z - options.getPlayerPosition().z))} away. Press SET DESTINATION to start navigation.`;
    setDestinationButton.disabled = false;
    draw();
  };

  const canvasPoint = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * canvas.width,
      y: (event.clientY - rect.top) / rect.height * canvas.height
    };
  };

  canvas.addEventListener("pointerdown", (event) => {
    const point = canvasPoint(event);
    pointerId = event.pointerId;
    pointerStart = point;
    lastPointer = point;
    pointerDragged = false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (pointerId !== event.pointerId || !lastPointer) return;
    const point = canvasPoint(event);
    if (!pointerDragged && pointerStart &&
        Math.hypot(point.x - pointerStart.x, point.y - pointerStart.y) > 6) {
      pointerDragged = true;
    }
    if (pointerDragged) {
      const deltaX = point.x - lastPointer.x;
      const deltaY = point.y - lastPointer.y;
      mapCenter = panMapCenter(mapCenter, deltaX, deltaY, baseScale() * zoom);
      draw();
    }
    lastPointer = point;
  });
  const finishPointer = (event: PointerEvent) => {
    if (pointerId !== event.pointerId) return;
    if (!pointerDragged) {
      const point = canvasPoint(event);
      // Capture the exact transform used for this pointer-up before choosePlace()
      // redraws the live-follow map. The player may still be moving in a vehicle,
      // so a transform sampled by an external test just before the tap can be stale.
      const clickView = viewport();
      const world = mapScreenToWorld(point, clickView);
      document.documentElement.dataset.akwantuoMapClickScreenX = String(point.x);
      document.documentElement.dataset.akwantuoMapClickScreenY = String(point.y);
      document.documentElement.dataset.akwantuoMapClickCenterX = String(clickView.centerX);
      document.documentElement.dataset.akwantuoMapClickCenterZ = String(clickView.centerZ);
      document.documentElement.dataset.akwantuoMapClickHeading = String(clickView.headingRadians);
      document.documentElement.dataset.akwantuoMapClickScale = String(clickView.scale);
      const x = Math.max(GREATER_ACCRA_MAP_EXTENT.minX, Math.min(GREATER_ACCRA_MAP_EXTENT.maxX, world.x));
      const z = Math.max(GREATER_ACCRA_MAP_EXTENT.minZ, Math.min(GREATER_ACCRA_MAP_EXTENT.maxZ, world.z));
      choosePlace({ id: "map-pin", label: "PINNED LOCATION", x, z, kind: "pin" });
    }
    pointerId = null;
    pointerStart = null;
    lastPointer = null;
    pointerDragged = false;
  };
  canvas.addEventListener("pointerup", finishPointer);
  canvas.addEventListener("pointercancel", () => {
    pointerId = null; pointerStart = null; lastPointer = null; pointerDragged = false;
  });

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      draw();
      status.textContent = selected
        ? status.textContent
        : "North stays up. Your player marker moves live; drag to explore and tap an exact point to pin a destination.";
    }
  };
  toggle.addEventListener("click", () => setOpen(panel.hasAttribute("hidden")));
  close.addEventListener("click", () => setOpen(false));
  recenter.addEventListener("click", () => {
    mapCenter = options.getPlayerPosition();
    draw();
    status.textContent = "Map centered on your current position. North stays up; the marker continues moving with you.";
  });
  zoomIn.addEventListener("click", () => { zoom = Math.min(2.5, zoom * 1.2); draw(); });
  zoomOut.addEventListener("click", () => { zoom = Math.max(0.45, zoom / 1.2); draw(); });
  setDestinationButton.addEventListener("click", () => {
    if (!selected) return;
    destinationActive = true;
    const route = findGreaterAccraRoadRoute(options.getPlayerPosition(), selected, options.roads);
    routePoints = route?.points ?? [];
    status.textContent = route
      ? `Navigation started: ${selected.label} · ${formatRemainingDistance(route.distanceM)} remaining.`
      : `Navigation started to pinned map point: ${selected.label}.`;
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });

  return {
    update: (dt: number, vehicleSpeedMps = 0, _driving = false) => {
      navHud.hidden = !destinationActive || !selected;
      if (selected && destinationActive) {
        guidanceElapsed += Math.max(0, dt);
        if (guidanceElapsed >= 0.2) {
          guidanceElapsed = 0;
          const position = options.getPlayerPosition();
          const route = findGreaterAccraRoadRoute(position, selected, options.roads);
          routePoints = route?.points ?? [];
          if (!panel.hidden) draw();
          const directDistanceM = Math.hypot(selected.x - position.x, selected.z - position.z);
          const remainingM = route?.distanceM ?? directDistanceM;
          const bearingTarget = route
            ? getNavigationGuidanceTarget(position, route.roadPoints, route.startSnapM, selected)
            : selected;
          const bearing = Math.atan2(bearingTarget.x - position.x, bearingTarget.z - position.z);
          navName.textContent = selected.label;
          navDistance.textContent = remainingM <= 12 ? "ARRIVED" : formatRemainingDistance(remainingM);
          const speedForEta = Math.max(1.4, Math.abs(vehicleSpeedMps) || 1.4);
          const etaMinutes = Math.max(1, Math.ceil(remainingM / speedForEta / 60));
          navEta.textContent = remainingM <= 12 ? "" : `${etaMinutes} MIN`;
          navArrow.style.transform = `rotate(${getNavigationArrowRotation(bearing, options.getPlayerHeading())}rad)`;
          if (remainingM <= 12) {
            selected = null;
            destinationActive = false;
            routePoints = [];
            navHud.hidden = true;
            setDestinationButton.disabled = true;
            status.textContent = "You have reached your selected map destination.";
          }
        }
      }
      if (!panel.hidden) {
        elapsed += Math.max(0, dt);
        if (elapsed >= 0.12) { elapsed = 0; draw(); }
      }
    }
  };
}
