export type MapWorldPoint = Readonly<{ x: number; z: number }>;
export type MapViewportTransform = Readonly<{
  width: number;
  height: number;
  centerX: number;
  centerZ: number;
  /** Retained for source compatibility; the map projection is always north-up. */
  headingRadians?: number;
  scale: number;
}>;
export type MapScreenPoint = Readonly<{ x: number; y: number }>;

/** Projects world coordinates into a fixed north-up map viewport. */
export function worldToMapScreen(point: MapWorldPoint, viewport: MapViewportTransform): MapScreenPoint {
  return {
    x: viewport.width / 2 + (point.x - viewport.centerX) * viewport.scale,
    y: viewport.height / 2 - (point.z - viewport.centerZ) * viewport.scale
  };
}

/** Resolves a screen-space cursor position to the exact world coordinate beneath it. */
export function mapScreenToWorld(point: MapScreenPoint, viewport: MapViewportTransform): MapWorldPoint {
  return {
    x: viewport.centerX + (point.x - viewport.width / 2) / viewport.scale,
    z: viewport.centerZ - (point.y - viewport.height / 2) / viewport.scale
  };
}

/** Pans a north-up map beneath the finger while keeping the geographic cursor exact. */
export function panMapCenter(
  center: MapWorldPoint,
  screenDeltaX: number,
  screenDeltaY: number,
  scaleOrLegacyHeading: number,
  legacyScale?: number
): MapWorldPoint {
  const scale = legacyScale ?? scaleOrLegacyHeading;
  return {
    x: center.x - screenDeltaX / scale,
    z: center.z + screenDeltaY / scale
  };
}
