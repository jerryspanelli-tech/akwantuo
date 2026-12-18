/**
 * Yield to the browser's rendering pipeline so loading-state changes can be
 * painted before expensive synchronous world construction begins.
 */
export function waitForNextFrame(
  requestFrame: (callback: FrameRequestCallback) => number = requestAnimationFrame
): Promise<void> {
  return new Promise((resolve) => requestFrame(() => resolve()));
}
