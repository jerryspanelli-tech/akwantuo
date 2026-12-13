export const ACCRA_REVISION_41_PREVIEW_DEFAULT_DISTANCE = 2500;
export const ACCRA_REVISION_41_PREVIEW_MIN_DISTANCE = 450;
export const ACCRA_REVISION_41_PREVIEW_MAX_DISTANCE = 8000;

export function clampAccraPreviewDistance(distance: number): number {
  return Math.max(
    ACCRA_REVISION_41_PREVIEW_MIN_DISTANCE,
    Math.min(ACCRA_REVISION_41_PREVIEW_MAX_DISTANCE, distance)
  );
}

export function zoomAccraPreviewDistance(distance: number, factor: number): number {
  if (!Number.isFinite(distance) || !Number.isFinite(factor) || factor <= 0) return distance;
  return clampAccraPreviewDistance(distance * factor);
}

export function getAccraPreviewPinchDistance(
  first: { x: number; y: number },
  second: { x: number; y: number }
): number {
  return Math.hypot(second.x - first.x, second.y - first.y);
}
