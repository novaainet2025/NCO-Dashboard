export const DRAG_OVERLAY_MIN_INTERVAL_MS = 80;
export const DRAG_OVERLAY_MAX_INTERVAL_MS = 200;

/**
 * Hull and synapse cost grows with both visible nodes and edges. During drag,
 * trade a little overlay freshness for a bounded main-thread budget; drag end
 * still forces an exact frame. The ordinary 80ms tier is unchanged for small
 * graphs, while process-heavy graphs settle at a usable 5Hz overlay cadence.
 */
export function getDragOverlayMinIntervalMs(nodeCount: number, linkCount: number): number {
  const renderItems = Math.max(0, nodeCount) + Math.max(0, linkCount);
  if (renderItems >= 1_600) return DRAG_OVERLAY_MAX_INTERVAL_MS;
  if (renderItems >= 800) return 140;
  if (renderItems >= 300) return 100;
  return DRAG_OVERLAY_MIN_INTERVAL_MS;
}

export interface GraphFrameBudgetState {
  lastOverlayAt: number;
}

export interface GraphPositionDatum {
  id: string;
  x?: number;
  y?: number;
}

export interface GraphRenderedPosition {
  x: number;
  y: number;
}

export const DRAG_FOLLOWER_MAX_CASCADE_TICKS = 4;

/**
 * Preserve a short parent-first ripple without making later connected nodes
 * wait in proportion to the size of the graph. Four D3 ticks is roughly one
 * visible frame group, so every follower starts during an ordinary gesture.
 */
export function getDragFollowerCascadeDelay(
  kind: 'host' | 'link' | 'hierarchy',
  depth: 1 | 2,
  sequence: number,
): number {
  const safeSequence = Math.max(0, Math.floor(sequence));
  const orderedDelay = kind === 'host'
    ? Math.floor(safeSequence / 3)
    : kind === 'link'
      ? safeSequence
      : depth === 2
        ? 1 + Math.floor(safeSequence / 4)
        : Math.floor(safeSequence / 4);
  return Math.min(DRAG_FOLLOWER_MAX_CASCADE_TICKS, orderedDelay);
}

/**
 * The force simulation can move nodes outside the precomputed drag followers
 * through charge, collision, boundary, and link forces. Return every node whose
 * simulation position no longer matches its last rendered SVG position so the
 * dirty renderer stays correct without restoring full-selection DOM writes.
 */
export function collectMovedGraphNodeIds(
  nodes: readonly GraphPositionDatum[],
  renderedPositions: ReadonlyMap<string, GraphRenderedPosition>,
  output: Set<string>,
  epsilon = 0.01,
): Set<string> {
  output.clear();
  const epsilonSquared = Math.max(0, epsilon) ** 2;
  nodes.forEach(node => {
    const x = Number.isFinite(node.x) ? node.x! : 0;
    const y = Number.isFinite(node.y) ? node.y! : 0;
    const rendered = renderedPositions.get(node.id);
    if (!rendered) {
      output.add(node.id);
      return;
    }
    const dx = x - rendered.x;
    const dy = y - rendered.y;
    if (dx * dx + dy * dy > epsilonSquared) output.add(node.id);
  });
  return output;
}

/**
 * Expensive hull/synapse work is useful on every settling frame, but it does
 * not need pointer-rate updates while a node is being dragged. Mutating the
 * caller-owned state keeps this helper allocation-free on the hot path.
 */
export function consumeOverlayFrame(
  state: GraphFrameBudgetState,
  now: number,
  dragging: boolean,
  force = false,
  minIntervalMs = DRAG_OVERLAY_MIN_INTERVAL_MS,
): boolean {
  if (force || !dragging || !Number.isFinite(state.lastOverlayAt)) {
    state.lastOverlayAt = now;
    return true;
  }

  if (now - state.lastOverlayAt < minIntervalMs) return false;
  state.lastOverlayAt = now;
  return true;
}
