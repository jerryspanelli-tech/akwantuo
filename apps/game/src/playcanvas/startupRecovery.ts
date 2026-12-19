/**
 * Yield to the browser's rendering pipeline so loading-state changes can be
 * painted before expensive synchronous world construction begins.
 */
export function waitForNextFrame(
  requestFrame: (callback: FrameRequestCallback) => number = requestAnimationFrame
): Promise<void> {
  return new Promise((resolve) => requestFrame(() => resolve()));
}

/**
 * Turn an opaque startup rejection into a stage-specific message that can be
 * shown on the loading screen while the full error remains in the console.
 */
export function formatStartupFailure(stage: string, error: unknown): string {
  const detail = error instanceof Error
    ? error.message
    : typeof error === "string"
      ? error
      : "Unknown startup error";
  return `Startup stopped during ${stage}: ${detail}`;
}
