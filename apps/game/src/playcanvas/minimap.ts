import { GREATER_ACCRA_COASTLINE, GREATER_ACCRA_REGION_ANCHORS, GREATER_ACCRA_ROAD_PATHS } from "../world/greaterAccraLayout";

export type MinimapState = {
  x: number;
  z: number;
  playerYaw: number;
  cameraYaw: number;
  district?: string;
};

const SIZE = 120;
const MOBILE_SIZE = 104;
const RANGE_METRES = 780;
const TAU = Math.PI * 2;

function distanceSquared(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

/** A small, north-up local radar. Roads use the same authored world coordinates
 * as the streamed 3D world; the player remains centred while the camera heading
 * is shown as a separate subtle field-of-view wedge. */
export function createCompactMinimap(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) throw new Error("AKWANTUO minimap canvas context is unavailable.");

  let cssSize = MOBILE_SIZE;
  let pixelRatio = 1;
  let lastState: MinimapState = { x: 0, z: 0, playerYaw: 0, cameraYaw: 0 };

  const resize = () => {
    cssSize = window.matchMedia("(min-width: 800px)").matches ? SIZE : MOBILE_SIZE;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssSize * pixelRatio);
    canvas.height = Math.round(cssSize * pixelRatio);
    canvas.style.width = `${cssSize}px`;
    canvas.style.height = `${cssSize}px`;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    draw(lastState);
  };

  const draw = (state: MinimapState) => {
    lastState = state;
    const half = cssSize / 2;
    const radius = half - 4;
    const scale = radius / RANGE_METRES;
    context.clearRect(0, 0, cssSize, cssSize);

    context.save();
    context.beginPath();
    context.arc(half, half, radius, 0, TAU);
    context.clip();

    // Subtle terrain field and a faint coastal tint.
    context.fillStyle = "rgba(10, 23, 21, .90)";
    context.fillRect(0, 0, cssSize, cssSize);

    const mapX = (x: number) => half + (x - state.x) * scale;
    const mapY = (z: number) => half - (z - state.z) * scale;

    // Nearby coastline only; never show the entire regional map in this HUD.
    context.beginPath();
    for (let i = 0; i < GREATER_ACCRA_COASTLINE.length; i++) {
      const p = GREATER_ACCRA_COASTLINE[i];
      if (i === 0) context.moveTo(mapX(p.x), mapY(p.z));
      else context.lineTo(mapX(p.x), mapY(p.z));
    }
    context.strokeStyle = "rgba(64, 150, 170, .52)";
    context.lineWidth = 2.2;
    context.stroke();

    // Draw only the local portions of the authored road layer.
    for (const road of GREATER_ACCRA_ROAD_PATHS) {
      if (!road.playableInFirstRelease) continue;
      context.beginPath();
      let started = false;
      for (const point of road.points) {
        const px = mapX(point.x);
        const py = mapY(point.z);
        const visible = distanceSquared(point.x, point.z, state.x, state.z) <= (RANGE_METRES * 1.55) ** 2;
        if (visible) {
          if (!started) context.moveTo(px, py);
          else context.lineTo(px, py);
          started = true;
        } else {
          started = false;
        }
      }
      context.strokeStyle = "rgba(224, 211, 177, .68)";
      context.lineWidth = 2.1;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.stroke();
      context.strokeStyle = "rgba(245, 237, 214, .18)";
      context.lineWidth = .65;
      context.stroke();
    }

    // A few nearby district anchors provide orientation without clutter.
    for (const anchor of GREATER_ACCRA_REGION_ANCHORS) {
      if (distanceSquared(anchor.x, anchor.z, state.x, state.z) > 620 * 620) continue;
      const px = mapX(anchor.x);
      const py = mapY(anchor.z);
      if (px < 8 || px > cssSize - 8 || py < 8 || py > cssSize - 8) continue;
      context.fillStyle = "rgba(232, 190, 111, .85)";
      context.beginPath();
      context.arc(px, py, 2.1, 0, TAU);
      context.fill();
      const label = anchor.regionId.replace("accra-central-makola", "MAKOLA")
        .replace("madina-adenta", "MADINA").replace("greater-accra", "ACCRA")
        .replace("airport-city", "AIRPORT").replace("osu", "OSU")
        .replace("labadi", "LABADI").replace("achimota", "ACHIMOTA")
        .replace("east-legon", "E. LEGON").replace("kaneshie", "KANESHIE")
        .replace("spintex", "SPINTEX").replace("dansoman", "DANSOMAN")
        .replace("tema", "TEMA").replace("legon", "LEGON");
      context.font = "700 6px system-ui, sans-serif";
      context.textAlign = "center";
      context.fillStyle = "rgba(239, 235, 221, .82)";
      context.fillText(label, px, py - 5);
    }

    // Camera field-of-view points in the same direction as the third-person
    // camera yaw. The player marker remains tied to the actual player/vehicle.
    const cameraAngle = state.cameraYaw * Math.PI / 180;
    context.save();
    context.translate(half, half);
    context.rotate(cameraAngle);
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, radius * .72, -Math.PI / 2 - 0.34, -Math.PI / 2 + 0.34);
    context.closePath();
    context.fillStyle = "rgba(104, 183, 170, .13)";
    context.fill();
    context.restore();

    context.restore();

    // Outer bezel and compass tick marks.
    context.beginPath();
    context.arc(half, half, radius, 0, TAU);
    context.strokeStyle = "rgba(241, 226, 195, .68)";
    context.lineWidth = 1.25;
    context.stroke();
    context.font = "800 8px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillStyle = "rgba(247, 239, 222, .92)";
    context.fillText("N", half, 12);

    // Vehicle/player arrow. PlayCanvas yaw 0 faces +Z (north on this map).
    context.save();
    context.translate(half, half);
    context.rotate(state.playerYaw * Math.PI / 180);
    context.beginPath();
    context.moveTo(0, -7);
    context.lineTo(5, 6);
    context.lineTo(0, 3);
    context.lineTo(-5, 6);
    context.closePath();
    context.fillStyle = "#f3c36e";
    context.fill();
    context.strokeStyle = "rgba(20, 28, 24, .95)";
    context.lineWidth = 1;
    context.stroke();
    context.restore();

    // Small live camera-heading pip at the rim.
    context.save();
    context.translate(half, half);
    context.rotate(state.cameraYaw * Math.PI / 180);
    context.beginPath();
    context.moveTo(0, -radius + 8);
    context.lineTo(-3, -radius + 14);
    context.lineTo(3, -radius + 14);
    context.closePath();
    context.fillStyle = "#76c5b4";
    context.fill();
    context.restore();
  };

  resize();
  window.addEventListener("resize", resize);
  return {
    update(state: MinimapState) { draw(state); },
    destroy() { window.removeEventListener("resize", resize); }
  };
}
