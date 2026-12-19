/** Rotate a point around the live player position into a player-up map slot. */
export function getRotatingMapPoint(
  point: { x: number; y: number },
  player: { x: number; y: number },
  headingRadians: number,
  center: { x: number; y: number }
): { x: number; y: number } {
  const dx = point.x - player.x;
  const dy = point.y - player.y;
  const cosine = Math.cos(headingRadians);
  const sine = Math.sin(headingRadians);
  return {
    x: center.x + dx * cosine + dy * sine,
    y: center.y - dx * sine + dy * cosine
  };
}

/** Convert a player-up map cursor back to its exact world-map coordinate. */
export function getRotatingMapWorldPoint(
  point: { x: number; y: number },
  player: { x: number; y: number },
  headingRadians: number,
  center: { x: number; y: number }
): { x: number; y: number } {
  const screenX = point.x - center.x;
  const screenY = point.y - center.y;
  const cosine = Math.cos(headingRadians);
  const sine = Math.sin(headingRadians);
  return {
    x: player.x + screenX * cosine - screenY * sine,
    y: player.y + screenX * sine + screenY * cosine
  };
}

/** Convert world-space heading into the map canvas and HUD arrow rotations. */
export function getMapPlayerMarkerRotation(headingRadians: number): number {
  return headingRadians;
}

/** The ➤ HUD glyph points right at zero rotation, while zero bearing is north. */
export function getNavigationArrowRotation(bearingRadians: number, headingRadians: number): number {
  return bearingRadians - headingRadians - Math.PI / 2;
}

/** Pick the next useful route waypoint, skipping a nearby snap point behind the player. */
export function getNavigationGuidanceTarget(
  position: { x: number; z: number },
  roadPoints: readonly { x: number; z: number }[],
  startSnapDistance: number,
  destination: { x: number; z: number }
): { x: number; z: number } {
  const firstRoadPoint = roadPoints[0];
  if (startSnapDistance > 12 && firstRoadPoint) return firstRoadPoint;
  return roadPoints.find((point) =>
    Math.hypot(point.x - position.x, point.z - position.z) > 12
  ) ?? destination;
}
