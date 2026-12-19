export type MapWorldPoint = Readonly<{ x: number; z: number }>;
export type MapViewportTransform = Readonly<{
  width: number;
  height: number;
  centerX: number;
  centerZ: number;
  headingRadians: number;
  scale: number;
}>;
export type MapScreenPoint = Readonly<{ x: number; y: number }>;

/** Projects world coordinates into a player-up, rotating GTA-style map viewport. */
export function worldToMapScreen(point: MapWorldPoint, viewport: MapViewportTransform): MapScreenPoint {
  const dx = point.x - viewport.centerX;
  const dz = point.z - viewport.centerZ;
  const cosine = Math.cos(viewport.headingRadians);
  const sine = Math.sin(viewport.headingRadians);
  return {
    x: viewport.width / 2 + (dx * cosine - dz * sine) * viewport.scale,
    y: viewport.height / 2 - (dx * sine + dz * cosine) * viewport.scale
  };
}

/** Resolves a screen-space cursor position to the exact world coordinate beneath it. */
export function mapScreenToWorld(point: MapScreenPoint, viewport: MapViewportTransform): MapWorldPoint {
  const screenX = (point.x - viewport.width / 2) / viewport.scale;
  const screenY = (point.y - viewport.height / 2) / viewport.scale;
  const cosine = Math.cos(viewport.headingRadians);
  const sine = Math.sin(viewport.headingRadians);
  return {
    x: viewport.centerX + screenX * cosine - screenY * sine,
    z: viewport.centerZ - screenX * sine - screenY * cosine
  };
}

/** Pans the map beneath the finger while keeping the geographic cursor exact. */
export function panMapCenter(
  center: MapWorldPoint,
  screenDeltaX: number,
  screenDeltaY: number,
  headingRadians: number,
  scale: number
): MapWorldPoint {
  const cosine = Math.cos(headingRadians);
  const sine = Math.sin(headingRadians);
  const worldDeltaX = (screenDeltaX * cosine - screenDeltaY * sine) / scale;
  const worldDeltaZ = (-screenDeltaX * sine - screenDeltaY * cosine) / scale;
  return { x: center.x - worldDeltaX, z: center.z - worldDeltaZ };
}
