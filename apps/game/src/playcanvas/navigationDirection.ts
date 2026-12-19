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
