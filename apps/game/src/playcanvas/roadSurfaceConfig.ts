/**
 * Shared road/terrain vertical dimensions.
 * Kept separate from the PlayCanvas renderer so geometry invariants can be
 * tested in Node without loading the browser-only rendering module.
 */
export const ROAD_GROUND_Y = -0.22;
export const ROAD_SURFACE_CENTER_Y = -0.13;
export const ROAD_SURFACE_THICKNESS = 0.16;
