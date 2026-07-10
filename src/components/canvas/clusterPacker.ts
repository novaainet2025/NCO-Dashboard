type ClusterKind = 'host' | 'sess' | 'org';

export interface ClusterInput {
  key: string;
  memberCount: number;
  kind: ClusterKind;
  minR: number;
  pad: number;
}

export interface ClusterLayout {
  cx: number;
  cy: number;
  r: number;
}

interface PreparedCluster extends ClusterInput {
  r: number;
}

interface PlacedCluster extends PreparedCluster {
  cx: number;
  cy: number;
}

const MEMBER_EFFECTIVE_RADIUS = 22;
const PACKING_EFFICIENCY = 0.7;
const GOLDEN_ANGLE = 2.399963229728653;
const MAX_CANDIDATES = 200000;

function compareKeys(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function computeRadius(cluster: ClusterInput): number {
  const safeMemberCount = Math.max(0, cluster.memberCount);
  const intrinsic = Math.sqrt(
    (safeMemberCount * MEMBER_EFFECTIVE_RADIUS * MEMBER_EFFECTIVE_RADIUS) / PACKING_EFFICIENCY,
  ) + cluster.pad;
  return Math.max(cluster.minR, intrinsic);
}

function spiralPoint(index: number, step: number): { x: number; y: number } {
  if (index === 0) {
    return { x: 0, y: 0 };
  }
  const radius = step * Math.sqrt(index);
  const angle = index * GOLDEN_ANGLE;
  return {
    x: radius * Math.cos(angle),
    y: radius * Math.sin(angle),
  };
}

function enclosingRadius(layout: readonly PlacedCluster[]): number {
  let maxRadius = 0;
  for (const cluster of layout) {
    maxRadius = Math.max(maxRadius, Math.hypot(cluster.cx, cluster.cy) + cluster.r);
  }
  return maxRadius;
}

function minimumCenterScale(layout: readonly PlacedCluster[]): number {
  let lowerBound = 0;
  for (let i = 0; i < layout.length; i += 1) {
    for (let j = i + 1; j < layout.length; j += 1) {
      const a = layout[i];
      const b = layout[j];
      const centerDistance = Math.hypot(a.cx - b.cx, a.cy - b.cy);
      const minDistance = a.r + b.r;
      if (centerDistance === 0) {
        return 1;
      }
      lowerBound = Math.max(lowerBound, minDistance / centerDistance);
    }
  }
  return Math.min(lowerBound, 1);
}

function canPlace(
  placed: readonly PlacedCluster[],
  candidate: { x: number; y: number },
  radius: number,
  separationPad: number,
): boolean {
  for (const other of placed) {
    const minDistance = radius + other.r + separationPad;
    if (Math.hypot(candidate.x - other.cx, candidate.y - other.cy) < minDistance) {
      return false;
    }
  }
  return true;
}

export function computeClusterLayout(
  clusters: Array<ClusterInput>,
  wMax = 2600,
  PAD = 40,
): Map<string, ClusterLayout> {
  const prepared = clusters
    .map((cluster, index) => ({
      ...cluster,
      memberCount: Math.max(0, cluster.memberCount),
      r: computeRadius(cluster),
      index,
    }))
    .sort((a, b) => {
      if (b.r !== a.r) return b.r - a.r;
      if (a.key !== b.key) return compareKeys(a.key, b.key);
      return a.index - b.index;
    });

  if (prepared.length === 0) {
    return new Map();
  }

  const averageRadius = prepared.reduce((sum, cluster) => sum + cluster.r, 0) / prepared.length;
  const spiralStep = Math.max(averageRadius * 0.6, averageRadius + PAD * 0.25, 1);
  const placed: PlacedCluster[] = [];

  for (const cluster of prepared) {
    let match: { x: number; y: number } | null = null;

    for (let candidateIndex = 0; candidateIndex < MAX_CANDIDATES; candidateIndex += 1) {
      const candidate = spiralPoint(candidateIndex, spiralStep);
      if (canPlace(placed, candidate, cluster.r, PAD)) {
        match = candidate;
        break;
      }
    }

    if (match === null) {
      throw new Error(`Unable to place cluster within ${MAX_CANDIDATES} spiral candidates: ${cluster.key}`);
    }

    placed.push({
      ...cluster,
      cx: match.x,
      cy: match.y,
    });
  }

  const currentEnclosingRadius = enclosingRadius(placed);
  if (currentEnclosingRadius > 0 && currentEnclosingRadius * 2 > wMax) {
    const targetScale = wMax / (currentEnclosingRadius * 2);
    const lowerBound = minimumCenterScale(placed);
    const appliedScale = Math.max(targetScale, lowerBound);

    for (const cluster of placed) {
      cluster.cx *= appliedScale;
      cluster.cy *= appliedScale;
    }
  }

  const layout = new Map<string, ClusterLayout>();
  for (const cluster of placed) {
    layout.set(cluster.key, { cx: cluster.cx, cy: cluster.cy, r: cluster.r });
  }
  return layout;
}
