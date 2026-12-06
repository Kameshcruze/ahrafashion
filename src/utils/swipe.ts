export type SwipeAction = 'next' | 'prev' | null;

/**
 * Resolves a horizontal touch swipe gesture into a carousel direction.
 * Returns 'next' on a left swipe (deltaX <= -threshold), 'prev' on a right swipe
 * (deltaX >= threshold), and null when movement is primarily vertical or below threshold.
 */
export function resolveSwipeDirection(
  deltaX: number,
  deltaY: number,
  threshold = 40,
): SwipeAction {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < threshold || absX <= absY) {
    return null;
  }
  return deltaX < 0 ? 'next' : 'prev';
}
