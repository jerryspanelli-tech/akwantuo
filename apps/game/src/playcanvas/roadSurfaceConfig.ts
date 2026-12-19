/** Shared road-surface elevations used by streamed road meshes and geometry tests. */
export const ROAD_GROUND_Y = -0.22;
export const ROAD_SURFACE_CENTER_Y = -0.13;
/** Lift junction aprons enough to avoid depth fighting against overlapping road ribbons. */
export const ROAD_JUNCTION_SURFACE_Y = ROAD_SURFACE_CENTER_Y + 0.04;
export const ROAD_SURFACE_THICKNESS = 0.16;
/** Paint sits just above the asphalt; it must not float above the road ribbon. */
export const ROAD_MARKING_Y = ROAD_SURFACE_CENTER_Y + 0.012;

/** Flat road surfaces and paint meshes must not receive shadow-map aliasing. */
export const ROAD_SURFACE_RENDER_OPTIONS = {
  castShadows: false,
  receiveShadows: false
} as const;

/** PlayCanvas CULLFACE_NONE: do not discard either winding of a road ribbon. */
export const ROAD_SURFACE_CULL_MODE = 0;
