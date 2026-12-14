export type WorldBlocker = {
  x: number;
  z: number;
  hx: number;
  hz: number;
  yaw: number;
  /** True when the matching visual is created by the streamed district builder. */
  streamed?: boolean;
};

/** Static world blockers stay active; streamed blockers activate with their visual chunk. */
export function isWorldBlockerActive(
  blocker: WorldBlocker,
  isChunkLoadedAt: (x: number, z: number) => boolean
): boolean {
  return !blocker.streamed || isChunkLoadedAt(blocker.x, blocker.z);
}
