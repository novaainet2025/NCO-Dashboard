import assert from 'node:assert/strict';

import { computeClusterLayout } from '../src/components/canvas/clusterPacker.ts';

const API_URL = 'http://localhost:6200/api/dashboard/graph';
const W_MAX = 2600;
const PAD = 40;

const KIND_DIMENSIONS = {
  sess: { minR: 48, pad: 10 },
  host: { minR: 88, pad: 16 },
  org: { minR: 120, pad: 22 },
};

function compareKeys(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function toHostKey(node) {
  if (node?.data && typeof node.data.host === 'string' && node.data.host.trim()) {
    return node.data.host.trim().toLowerCase();
  }

  if (typeof node?.id === 'string') {
    const fleetMatch = node.id.match(/^fleet:([^:]+):/i);
    if (fleetMatch) return fleetMatch[1].toLowerCase();
    const hostMatch = node.id.match(/^host:(.+)$/i);
    if (hostMatch) return hostMatch[1].toLowerCase();
    const sessionMatch = node.id.match(/^session:([^:]+)$/i);
    if (sessionMatch) {
      const prefixed = sessionMatch[1].match(/^(.+?)-claude-\d+$/i);
      if (prefixed) return prefixed[1].toLowerCase();
    }
  }

  return null;
}

function buildClusters(graph) {
  const nodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const hostCounts = new Map();
  const orgCounts = new Map();
  const sessionClusters = [];

  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;

    if (node.type === 'session' || node.type === 'nco-session') {
      sessionClusters.push({
        key: `sess:${node.id}`,
        memberCount: 1,
        kind: 'sess',
        ...KIND_DIMENSIONS.sess,
      });
    }

    if (node.type === 'provider' || node.type === 'session' || node.type === 'nco-session') {
      const hostKey = toHostKey(node);
      if (hostKey) {
        hostCounts.set(hostKey, (hostCounts.get(hostKey) ?? 0) + 1);
      }
    }

    if (node.type === 'nova-ax' && typeof node.id === 'string') {
      const orgKey = node.id.replace(/^org:/, '');
      orgCounts.set(orgKey, Math.max(orgCounts.get(orgKey) ?? 0, 1));
    }

    if (node.type === 'team' && node.data && typeof node.data.organizationId === 'string' && node.data.organizationId) {
      const orgKey = node.data.organizationId;
      orgCounts.set(orgKey, (orgCounts.get(orgKey) ?? 0) + 1);
    }
  }

  const hostClusters = [...hostCounts.entries()]
    .sort((a, b) => compareKeys(a[0], b[0]))
    .map(([hostKey, memberCount]) => ({
      key: `host:${hostKey}`,
      memberCount,
      kind: 'host',
      ...KIND_DIMENSIONS.host,
    }));

  const orgClusters = [...orgCounts.entries()]
    .sort((a, b) => compareKeys(a[0], b[0]))
    .map(([orgKey, memberCount]) => ({
      key: `org:${orgKey}`,
      memberCount,
      kind: 'org',
      ...KIND_DIMENSIONS.org,
    }));

  return [...sessionClusters, ...hostClusters, ...orgClusters];
}

function sortedLayoutEntries(layout) {
  return [...layout.entries()]
    .sort((a, b) => compareKeys(a[0], b[0]))
    .map(([key, value]) => ({
      key,
      cx: value.cx,
      cy: value.cy,
      r: value.r,
    }));
}

function computeMetrics(entries) {
  let minGap = Number.POSITIVE_INFINITY;
  let enclosingRadius = 0;

  for (const item of entries) {
    enclosingRadius = Math.max(enclosingRadius, Math.hypot(item.cx, item.cy) + item.r);
  }

  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const a = entries[i];
      const b = entries[j];
      const gap = Math.hypot(a.cx - b.cx, a.cy - b.cy) - (a.r + b.r + PAD);
      minGap = Math.min(minGap, gap);
    }
  }

  return {
    minGap: Number.isFinite(minGap) ? minGap : null,
    enclosingRadius,
    width: enclosingRadius * 2,
  };
}

const response = await fetch(API_URL);
assert.equal(response.ok, true, `HTTP ${response.status} ${response.statusText}`);
const graph = await response.json();
const clusters = buildClusters(graph);
const layoutA = computeClusterLayout(clusters, W_MAX, PAD);
const layoutB = computeClusterLayout(clusters, W_MAX, PAD);
const entriesA = sortedLayoutEntries(layoutA);
const entriesB = sortedLayoutEntries(layoutB);
const metrics = computeMetrics(entriesA);

assert.ok(metrics.minGap === null || metrics.minGap >= 0, `min gap ${metrics.minGap}`);
assert.ok(metrics.width <= W_MAX, `width ${metrics.width}`);
assert.deepEqual(entriesA, entriesB, 'layout is not deterministic');

console.log(JSON.stringify({
  apiUrl: API_URL,
  clusterCount: clusters.length,
  clusters,
  metrics,
  deterministic: true,
  layout: entriesA,
}, null, 2));
