export const DEFAULT_DRAG_THRESHOLD_PX = 4;

export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * Pure function to check if the distance between two screen coordinates exceeds the drag threshold in pixels.
 * Strictly exceeds (> thresholdPx): 4 px does not exceed a 4 px threshold.
 */
export function exceedsDragThreshold(
  start: ScreenPoint,
  current: ScreenPoint,
  thresholdPx: number = DEFAULT_DRAG_THRESHOLD_PX
): boolean {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  return Math.hypot(dx, dy) > thresholdPx;
}
