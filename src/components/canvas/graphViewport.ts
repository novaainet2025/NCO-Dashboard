export type GraphFitEdge = 'top' | 'right' | 'bottom' | 'left';

export interface GraphFitObstacle {
  edge: GraphFitEdge;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface GraphSafeViewport {
  x: number;
  y: number;
  width: number;
  height: number;
  insets: Record<GraphFitEdge, number>;
}

const clampPair = (first: number, second: number, maximum: number): [number, number] => {
  const total = first + second;
  if (total <= maximum || total <= 0) return [first, second];
  const ratio = maximum / total;
  return [first * ratio, second * ratio];
};

/**
 * Returns the rectangle that remains readable after docked graph overlays are
 * removed from the camera-fit viewport. Obstacles use SVG-local coordinates so
 * this helper stays independent from DOM layout and is covered by node tests.
 */
export function computeGraphSafeViewport(
  viewportWidth: number,
  viewportHeight: number,
  obstacles: readonly GraphFitObstacle[],
  gap = 12,
): GraphSafeViewport {
  const width = Math.max(1, viewportWidth);
  const height = Math.max(1, viewportHeight);
  let top = 0;
  let right = 0;
  let bottom = 0;
  let left = 0;

  for (const obstacle of obstacles) {
    const intersects = obstacle.right > 0
      && obstacle.bottom > 0
      && obstacle.left < width
      && obstacle.top < height;
    if (!intersects) continue;

    if (obstacle.edge === 'left') left = Math.max(left, obstacle.right + gap);
    if (obstacle.edge === 'right') right = Math.max(right, width - obstacle.left + gap);
    if (obstacle.edge === 'top') top = Math.max(top, obstacle.bottom + gap);
    if (obstacle.edge === 'bottom') bottom = Math.max(bottom, height - obstacle.top + gap);
  }

  // Even an unusually large panel must leave a useful graph inspection area.
  const minSafeWidth = Math.min(320, width);
  const minSafeHeight = Math.min(240, height);
  [left, right] = clampPair(left, right, Math.max(0, width - minSafeWidth));
  [top, bottom] = clampPair(top, bottom, Math.max(0, height - minSafeHeight));

  return {
    x: left,
    y: top,
    width: Math.max(1, width - left - right),
    height: Math.max(1, height - top - bottom),
    insets: { top, right, bottom, left },
  };
}
