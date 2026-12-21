import type { MapPoint, MapRegionAnchor, MapRoadPath, CoastlinePoint } from "../world/greaterAccraLayout";
import type { LandmarkFootprint } from "../world/greaterAccraLandmarkData";
import { GREATER_ACCRA_MAP_EXTENT } from "../world/greaterAccraLayout";
import { findGreaterAccraRoadRoute } from "../world/greaterAccraNavigation";

type Place = MapPoint & { id: string; label: string; kind: "district" | "landmark" };

type Options = {
  roads: readonly MapRoadPath[];
  coastline: readonly CoastlinePoint[];
  regions: readonly MapRegionAnchor[];
  landmarks: readonly LandmarkFootprint[];
  getPlayerPosition: () => MapPoint;
  getPlayerHeading: () => number;
};

const regionLabels: Record<string, string> = {
  "greater-accra": "GREATER ACCRA",
  "airport-city": "AIRPORT CITY",
  "east-legon": "EAST LEGON",
  legon: "LEGON",
  "madina-adenta": "MADINA / ADENTA",
  achimota: "ACHIMOTA",
  "accra-central-makola": "MAKOLA / ACCRA CENTRAL",
  osu: "OSU",
  labadi: "LABADI",
  dansoman: "DANSOMAN",
  kaneshie: "KANESHIE",
  spintex: "SPINTEX",
  tema: "TEMA"
};

export function attachGreaterAccraWorldMap(options: Options): { update: (dt: number) => void } {
  const toggle = document.querySelector<HTMLButtonElement>("#map-toggle");
  const panel = document.querySelector<HTMLElement>("#world-map-panel");
  const close = document.querySelector<HTMLButtonElement>("#map-close");
  const canvas = document.querySelector<HTMLCanvasElement>("#world-map-canvas");
  const list = document.querySelector<HTMLElement>("#map-destinations");
  const status = document.querySelector<HTMLElement>("#map-route-status");
  const context = canvas?.getContext("2d") ?? null;
  if (!toggle || !panel || !close || !canvas || !list || !status || !context) {
    console.warn("[AKWANTUO] World map HUD markup is incomplete.");
    return { update: () => undefined };
  }

  const places: Place[] = [
    ...options.regions
      .filter((region) => region.regionId !== "greater-accra")
      .map((region) => ({
        id: region.regionId,
        label: regionLabels[region.regionId] ?? region.regionId.replace(/-/g, " ").toUpperCase(),
        x: region.x,
        z: region.z,
        kind: "district" as const
      })),
    ...options.landmarks.map((landmark) => ({
      id: landmark.id,
      label: landmark.label.toUpperCase(),
      x: landmark.x,
      z: landmark.z,
      kind: "landmark" as const
    }))
  ];

  let selected: Place | null = null;
  let elapsed = 0;
  let routePoints: readonly MapPoint[] = [];

  const mapX = (x: number) => {
    const pad = 34;
    const scale = Math.min(
      (canvas.width - pad * 2) / (GREATER_ACCRA_MAP_EXTENT.maxX - GREATER_ACCRA_MAP_EXTENT.minX),
      (canvas.height - pad * 2) / (GREATER_ACCRA_MAP_EXTENT.maxZ - GREATER_ACCRA_MAP_EXTENT.minZ)
    );
    const usedWidth = (GREATER_ACCRA_MAP_EXTENT.maxX - GREATER_ACCRA_MAP_EXTENT.minX) * scale;
    return (canvas.width - usedWidth) / 2 + (x - GREATER_ACCRA_MAP_EXTENT.minX) * scale;
  };
  const mapY = (z: number) => {
    const pad = 34;
    const scale = Math.min(
      (canvas.width - pad * 2) / (GREATER_ACCRA_MAP_EXTENT.maxX - GREATER_ACCRA_MAP_EXTENT.minX),
      (canvas.height - pad * 2) / (GREATER_ACCRA_MAP_EXTENT.maxZ - GREATER_ACCRA_MAP_EXTENT.minZ)
    );
    const usedHeight = (GREATER_ACCRA_MAP_EXTENT.maxZ - GREATER_ACCRA_MAP_EXTENT.minZ) * scale;
    return (canvas.height - usedHeight) / 2 + (GREATER_ACCRA_MAP_EXTENT.maxZ - z) * scale;
  };

  const draw = () => {
    const ctx = context;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#10231f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Gulf of Guinea below the authored southern shoreline.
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

    // Primary and secondary authored road network.
    for (const road of options.roads) {
      if (!road.playableInFirstRelease || road.points.length < 2) continue;
      ctx.beginPath();
      road.points.forEach((point, index) => {
        const x = mapX(point.x), y = mapY(point.z);
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      const highway = /^(n1|n4|n6)-/.test(road.roadSegmentId);
      ctx.strokeStyle = highway ? "#d9b66e" : "#91a59a";
      ctx.lineWidth = highway ? 3.2 : 1.8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    if (routePoints.length > 1) {
      ctx.beginPath();
      routePoints.forEach((point, index) => {
        const x = mapX(point.x), y = mapY(point.z);
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = "#64d5c1";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    for (const place of places) {
      const x = mapX(place.x), y = mapY(place.z);
      ctx.beginPath();
      ctx.arc(x, y, place.id === selected?.id ? 7 : place.kind === "landmark" ? 5 : 4, 0, Math.PI * 2);
      ctx.fillStyle = place.id === selected?.id ? "#64d5c1" : place.kind === "landmark" ? "#e9bd70" : "#f1eee4";
      ctx.fill();
      ctx.strokeStyle = "#10201d";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Keep every district label legible on phones and prevent text collisions
    // without moving the approved district anchors or changing map geometry.
    const displayScale = canvas.clientWidth > 0 ? canvas.clientWidth / canvas.width : 1;
    const fontSize = Math.round(Math.max(13, Math.min(28, 13 / Math.max(0.25, displayScale))));
    const lineHeight = fontSize * 1.4;
    const priorityOrder = [
      "accra-central-makola", "airport-city", "osu", "labadi", "east-legon",
      "legon", "madina-adenta", "achimota", "kaneshie", "dansoman", "spintex", "tema"
    ];
    const labels = options.regions
      .filter((region) => region.regionId !== "greater-accra")
      .map((region) => ({
        regionId: region.regionId,
        text: regionLabels[region.regionId] ?? region.regionId.toUpperCase(),
        anchorX: mapX(region.x),
        anchorY: mapY(region.z)
      }))
      .sort((a, b) => {
        const aPriority = priorityOrder.indexOf(a.regionId);
        const bPriority = priorityOrder.indexOf(b.regionId);
        return (aPriority < 0 ? priorityOrder.length : aPriority) -
          (bPriority < 0 ? priorityOrder.length : bPriority);
      });
    const labelRects: Array<{ left: number; top: number; right: number; bottom: number }> = [];
    const overlaps = (
      a: { left: number; top: number; right: number; bottom: number },
      b: { left: number; top: number; right: number; bottom: number }
    ) => a.left < b.right + 4 && a.right > b.left - 4 &&
      a.top < b.bottom + 4 && a.bottom > b.top - 4;
    const candidateOffsets = [
      [0, -1.2], [0, 1.2], [1.8, -0.3], [-1.8, -0.3],
      [1.8, 1.2], [-1.8, 1.2], [0, -2.5], [0, 2.5],
      [2.8, 0], [-2.8, 0], [2.8, -1.2], [-2.8, -1.2],
      [2.8, 1.2], [-2.8, 1.2], [0, -3.8], [0, 3.8],
      [4, 0], [-4, 0], [4, -1.2], [-4, -1.2],
      [4, 1.2], [-4, 1.2], [0, -5], [0, 5]
    ];
    let labelCollisionCount = 0;
    ctx.save();
    ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const label of labels) {
      const textWidth = ctx.measureText(label.text).width + fontSize * 0.8;
      const labelHeight = lineHeight;
      const candidateRects = candidateOffsets.map(([offsetX, offsetY]) => {
        const x = label.anchorX + offsetX * lineHeight;
        const y = label.anchorY + offsetY * lineHeight;
        return {
          x, y,
          rect: {
            left: x - textWidth / 2,
            right: x + textWidth / 2,
            top: y - labelHeight / 2,
            bottom: y + labelHeight / 2
          }
        };
      });
      const inBounds = (rect: typeof labelRects[number]) =>
        rect.left >= 10 && rect.right <= canvas.width - 10 &&
        rect.top >= 10 && rect.bottom <= canvas.height - 10;
      let chosen = candidateRects.find((candidate) =>
        inBounds(candidate.rect) && !labelRects.some((existing) => overlaps(candidate.rect, existing))
      );
      if (!chosen) {
        const valid = candidateRects.filter((candidate) => inBounds(candidate.rect));
        const pool = valid.length ? valid : candidateRects;
        chosen = pool.reduce((best, candidate) => {
          const score = labelRects.filter((existing) => overlaps(candidate.rect, existing)).length;
          const bestScore = labelRects.filter((existing) => overlaps(best.rect, existing)).length;
          return score < bestScore ? candidate : best;
        });
        labelCollisionCount += labelRects.filter((existing) => overlaps(chosen!.rect, existing)).length;
      }
      labelRects.push(chosen.rect);
      if (Math.hypot(chosen.x - label.anchorX, chosen.y - label.anchorY) > lineHeight * 0.8) {
        ctx.beginPath();
        ctx.moveTo(label.anchorX, label.anchorY);
        ctx.lineTo(chosen.x, chosen.y);
        ctx.strokeStyle = "rgba(184, 199, 189, 0.42)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.lineWidth = Math.max(2, fontSize * 0.18);
      ctx.strokeStyle = "#0b1714";
      ctx.strokeText(label.text, chosen.x, chosen.y);
      ctx.fillStyle = "#d8e2db";
      ctx.fillText(label.text, chosen.x, chosen.y);
    }
    ctx.restore();
    document.documentElement.dataset.akwantuoMapLabelCount = String(labels.length);
    document.documentElement.dataset.akwantuoMapLabelCollisionCount = String(labelCollisionCount);
    document.documentElement.dataset.akwantuoMapLabelFontPx = String(fontSize);

    const player = options.getPlayerPosition();
    const px = mapX(player.x), py = mapY(player.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-options.getPlayerHeading());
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
    const start = options.getPlayerPosition();
    const route = findGreaterAccraRoadRoute(start, place, options.roads);
    routePoints = route?.points ?? [];
    if (route) {
      status.textContent = `Route to ${place.label}: ${(route.distanceM / 1000).toFixed(1)} km via the current road network.`;
    } else {
      const direct = Math.hypot(place.x - start.x, place.z - start.z);
      status.textContent = `No connected road route is mapped to ${place.label} yet. Straight-line distance: ${(direct / 1000).toFixed(1)} km.`;
    }
    draw();
    list.querySelectorAll("button").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.placeId === place.id ? "true" : "false");
    });
  };

  // Districts remain visible and labelled on the full map, but are not
  // selectable from the destination list. Keep landmark destinations selectable.
  for (const place of places.filter((entry) => entry.kind === "landmark")) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "map-place-button";
    button.textContent = place.label;
    button.dataset.placeId = place.id;
    button.dataset.placeKind = place.kind;
    button.addEventListener("click", () => choosePlace(place));
    list.appendChild(button);
  }

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      draw();
      status.textContent = selected ? status.textContent : "Choose a district or landmark to plot a road route.";
    }
  };
  toggle.addEventListener("click", () => setOpen(panel.hasAttribute("hidden")));
  close.addEventListener("click", () => setOpen(false));
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });

  return {
    update: (dt: number) => {
      if (panel.hidden) return;
      elapsed += Math.max(0, dt);
      if (elapsed < 0.25) return;
      elapsed = 0;
      draw();
    }
  };
}
