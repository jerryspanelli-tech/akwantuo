export const UNIVERSITY_OF_GHANA_CAMPUS = Object.freeze({
  assetUrl: "https://3dcms.info/assets/73f7de97-0c40-401e-93f8-aa9dfe10351e.glb",
  x: 586,
  z: 7830,
  targetHeight: 26,
  loadRadius: 1800,
  blockerHalfWidth: 132,
  blockerHalfDepth: 72
});

export function shouldLoadUniversityCampus(distance: number): boolean {
  return Number.isFinite(distance) && distance <= UNIVERSITY_OF_GHANA_CAMPUS.loadRadius;
}

/** Retry a failed campus download only after its cooldown, while still nearby. */
export function canRetryUniversityCampus(
  distance: number,
  nowMs: number,
  retryAfterMs: number
): boolean {
  return shouldLoadUniversityCampus(distance) &&
    Number.isFinite(nowMs) &&
    Number.isFinite(retryAfterMs) &&
    nowMs >= retryAfterMs;
}
