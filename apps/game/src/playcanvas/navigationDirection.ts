/** Convert world-space heading into the map canvas and HUD arrow rotations. */
export function getMapPlayerMarkerRotation(headingRadians: number): number {
  return headingRadians;
}

/** The ➤ HUD glyph points right at zero rotation, while zero bearing is north. */
export function getNavigationArrowRotation(bearingRadians: number, headingRadians: number): number {
  return bearingRadians - headingRadians - Math.PI / 2;
}
