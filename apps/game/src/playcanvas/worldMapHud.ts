import type { MapPoint, MapRegionAnchor, MapRoadPath, CoastlinePoint } from "../world/greaterAccraLayout";
import type { LandmarkFootprint } from "../world/greaterAccraLandmarkData";
import { GREATER_ACCRA_MAP_EXTENT } from "../world/greaterAccraLayout";
import { findGreaterAccraRoadRoute } from "../world/greaterAccraNavigation";
import { formatRemainingDistance } from "./navigationDistance";
import { getMapPlayerMarkerRotation, getNavigationArrowRotation, getNavigationGuidanceTarget } from "./navigationDirection";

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
  const context = canvas?.getContext("2d") ?? null;
  if (!toggle || !panel || !close || !canvas || !status || !context) {
    console.warn("[AKWANTUO] World map HUD markup is incomplete.");
    return { update: () => undefined };
  }

  const landmarks: Place[] = options.landmarks.map((landmark) => ({
    id: landmark.id, label: landmark.label.toUpperCase(), x: landmark.x, z: landmark.z, kind: "landmark"
  }));
  let selected: Place | null = null;
  let elapsed = 0;
  let guidanceElapsed = 0;
  let routePoints: readonly MapPoint[] = [];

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

  const worldToMap = (point: MapPoint): { x: number; y: number } => {
    const pad = 34;
    const worldWidth = GREATER_ACCRA_MAP_EXTENT.maxX - GREATER_ACCRA_MAP_EXTENT.minX;
    const worldDepth = GREATER_ACCRA_MAP_EXTENT.maxZ - GREATER_ACCRA_MAP_EXTENT.minZ;
    const scale = Math.min((canvas.width - pad * 2) / worldWidth, (canvas.height - pad * 2) / worldDepth);
    const usedWidth = worldWidth * scale, usedHeight = worldDepth * scale;
    return {
      x: (canvas.width - usedWidth) / 2 + (point.x - GREATER_ACCRA_MAP_EXTENT.minX) * scale,
      y: (canvas.height - usedHeight) / 2 + (GREATER_ACCRA_MAP_EXTENT.maxZ - point.z) * scale
    };
  };
  const mapX = (x: number) => worldToMap({ x, z: 0 }).x;
  const mapY = (z: number) => worldToMap({ x: 0, z }).y;

  const draw = () => {
    const ctx = context;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#10231f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (options.coastline.length > 1) {
      ctx.beginPath();
      options.coastline.forEach((point, index) => {
        const x = mapX(point.x), y = mapY(point.z);
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.lineTo(mapX(GREATER_ACCRA_MAP_EXTENT.maxX), canvas.height);
      ctx.lineTo(mapX(GREATER_ACCRA_MAP_EXTENT.minX), canvas.height);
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

    // GTA-style map typography: names sit directly on the geography,
    // with no badges or panels. Districts are larger; neighbourhoods quieter.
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
      ctx.fillText(label, point.x, point.y);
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

    // This marker follows the live in-game player/vehicle transform, not phone GPS.
    const player = options.getPlayerPosition();
    const { x: px, y: py } = worldToMap(player);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(getMapPlayerMarkerRotation(options.getPlayerHeading()));
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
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
    const route = findGreaterAccraRoadRoute(options.getPlayerPosition(), place, options.roads);
    routePoints = route?.points ?? [];
    status.textContent = route
      ? `Pinned destination: ${place.label} · ${formatRemainingDistance(route.distanceM)}`
      : `Pin placed: ${place.label}. No connected road route is mapped to this point yet.`;
    draw();
    navHud.hidden = true;
    // Return immediately to the driving view; the compact HUD carries guidance.
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  };

  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pad = 34;
    const worldWidth = GREATER_ACCRA_MAP_EXTENT.maxX - GREATER_ACCRA_MAP_EXTENT.minX;
    const worldDepth = GREATER_ACCRA_MAP_EXTENT.maxZ - GREATER_ACCRA_MAP_EXTENT.minZ;
    const scale = Math.min((canvas.width - pad * 2) / worldWidth, (canvas.height - pad * 2) / worldDepth);
    const usedWidth = worldWidth * scale, usedHeight = worldDepth * scale;
    const left = (canvas.width - usedWidth) / 2, top = (canvas.height - usedHeight) / 2;
    const canvasX = (event.clientX - rect.left) / rect.width * canvas.width;
    const canvasY = (event.clientY - rect.top) / rect.height * canvas.height;
    const x = Math.max(GREATER_ACCRA_MAP_EXTENT.minX, Math.min(GREATER_ACCRA_MAP_EXTENT.maxX,
      GREATER_ACCRA_MAP_EXTENT.minX + (canvasX - left) / scale));
    const z = Math.max(GREATER_ACCRA_MAP_EXTENT.minZ, Math.min(GREATER_ACCRA_MAP_EXTENT.maxZ,
      GREATER_ACCRA_MAP_EXTENT.maxZ - (canvasY - top) / scale));
    choosePlace({ id: "map-pin", label: "PINNED LOCATION", x, z, kind: "pin" });
  });

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      draw();
      status.textContent = selected ? status.textContent : "Tap anywhere on the map to place a destination pin.";
    }
  };
  toggle.addEventListener("click", () => setOpen(panel.hasAttribute("hidden")));
  close.addEventListener("click", () => setOpen(false));
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });

  return {
    update: (dt: number, vehicleSpeedMps = 0, driving = false) => {
      navHud.hidden = !driving || !selected;
      if (selected && driving) {
        guidanceElapsed += Math.max(0, dt);
        if (guidanceElapsed >= 0.25) {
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
          const etaMinutes = Math.max(1, Math.ceil(remainingM / Math.max(4, Math.abs(vehicleSpeedMps) || 8) / 60));
          navEta.textContent = remainingM <= 12 ? "" : `${etaMinutes} MIN`;
          navArrow.style.transform = `rotate(${getNavigationArrowRotation(bearing, options.getPlayerHeading())}rad)`;
          if (remainingM <= 12) {
            selected = null;
            routePoints = [];
            navHud.hidden = true;
            status.textContent = "You have reached your selected map destination.";
          }
        }
      }
      if (!panel.hidden) {
        elapsed += Math.max(0, dt);
        if (elapsed >= 0.25) { elapsed = 0; draw(); }
      }
    }
  };
}
