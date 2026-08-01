import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  DRAG_FOLLOWER_MAX_CASCADE_TICKS,
  DRAG_OVERLAY_MAX_INTERVAL_MS,
  DRAG_OVERLAY_MIN_INTERVAL_MS,
  collectMovedGraphNodeIds,
  consumeOverlayFrame,
  getDragFollowerCascadeDelay,
  getDragOverlayMinIntervalMs,
  type GraphFrameBudgetState,
} from '../src/components/canvas/graphFrameBudget.ts';
import { computeGraphSafeViewport } from '../src/components/canvas/graphViewport.ts';

const graphSource = readFileSync(
  new URL('../src/components/canvas/PhysicsGraph.tsx', import.meta.url),
  'utf8',
);
const appSource = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const graphHookSource = readFileSync(new URL('../src/hooks/useNCOGraph.ts', import.meta.url), 'utf8');

test('drag overlay work stays within the 12.5Hz budget', () => {
  const state: GraphFrameBudgetState = { lastOverlayAt: Number.NEGATIVE_INFINITY };
  const renderTimes: number[] = [];

  // A two-second 120Hz pointer/tick stream used to execute the full overlay
  // pipeline 240 times. The budget allows an initial frame plus 25 refreshes.
  for (let now = 0; now < 2_000; now += 1_000 / 120) {
    if (consumeOverlayFrame(state, now, true)) renderTimes.push(now);
  }

  assert.ok(renderTimes.length >= 24, `overlay became too stale: ${renderTimes.length} renders`);
  assert.ok(renderTimes.length <= 26, `overlay exceeded the drag budget: ${renderTimes.length} renders`);
  renderTimes.slice(1).forEach((time, index) => {
    const gap = time - renderTimes[index];
    assert.ok(gap >= DRAG_OVERLAY_MIN_INTERVAL_MS, `overlay gap ${gap}ms was below the drag budget`);
  });
  assert.equal(DRAG_OVERLAY_MIN_INTERVAL_MS, 80);
});

test('overlay cadence scales down as process-heavy graphs grow', () => {
  assert.equal(getDragOverlayMinIntervalMs(80, 150), 80);
  assert.equal(getDragOverlayMinIntervalMs(129, 429), 100);
  assert.equal(getDragOverlayMinIntervalMs(250, 700), 140);
  assert.equal(getDragOverlayMinIntervalMs(500, 1_500), 200);
  assert.equal(DRAG_OVERLAY_MAX_INTERVAL_MS, 200);

  const state: GraphFrameBudgetState = { lastOverlayAt: Number.NEGATIVE_INFINITY };
  const renderTimes: number[] = [];
  const massiveGraphInterval = getDragOverlayMinIntervalMs(500, 1_500);
  for (let now = 0; now < 2_000; now += 1_000 / 120) {
    if (consumeOverlayFrame(state, now, true, false, massiveGraphInterval)) {
      renderTimes.push(now);
    }
  }
  assert.ok(renderTimes.length >= 9, `massive graph overlay became too stale: ${renderTimes.length}`);
  assert.ok(renderTimes.length <= 11, `massive graph overlay exceeded 5Hz: ${renderTimes.length}`);
});

test('ordinary settling frames are never throttled', () => {
  const state: GraphFrameBudgetState = { lastOverlayAt: 1_000 };

  for (let now = 1_001; now <= 1_010; now += 1) {
    assert.equal(consumeOverlayFrame(state, now, false), true);
  }
  assert.equal(state.lastOverlayAt, 1_010);
});

test('drag end can force a final flush inside the throttle window', () => {
  const state: GraphFrameBudgetState = { lastOverlayAt: 1_000 };

  assert.equal(consumeOverlayFrame(state, 1_010, true), false);
  assert.equal(consumeOverlayFrame(state, 1_010, true, true), true);
  assert.equal(state.lastOverlayAt, 1_010);
});

test('dirty drag rendering includes force spillover outside the planned follower set', () => {
  const rendered = new Map([
    ['leader', { x: 10, y: 10 }],
    ['follower', { x: 20, y: 20 }],
    ['collision-neighbor', { x: 30, y: 30 }],
  ]);
  const moved = collectMovedGraphNodeIds([
    { id: 'leader', x: 15, y: 10 },
    { id: 'follower', x: 20, y: 20 },
    { id: 'collision-neighbor', x: 31, y: 32 },
    { id: 'new-node', x: 40, y: 40 },
  ], rendered, new Set());

  assert.deepEqual([...moved], ['leader', 'collision-neighbor', 'new-node']);
});

test('every connected follower starts within a bounded cascade window', () => {
  assert.equal(getDragFollowerCascadeDelay('host', 1, 30), DRAG_FOLLOWER_MAX_CASCADE_TICKS);
  assert.equal(getDragFollowerCascadeDelay('link', 1, 100), DRAG_FOLLOWER_MAX_CASCADE_TICKS);
  assert.equal(getDragFollowerCascadeDelay('hierarchy', 2, 100), DRAG_FOLLOWER_MAX_CASCADE_TICKS);
  assert.equal(getDragFollowerCascadeDelay('hierarchy', 2, 0), 1);
  assert.equal(DRAG_FOLLOWER_MAX_CASCADE_TICKS, 4);
});

test('camera fit excludes visible graph overlay rails', () => {
  const safe = computeGraphSafeViewport(1360, 736, [
    { edge: 'left', left: 12, top: 12, right: 332, bottom: 212 },
    { edge: 'right', left: 1120, top: 14, right: 1346, bottom: 190 },
    { edge: 'top', left: 900, top: 12, right: 1110, bottom: 52 },
    { edge: 'bottom', left: 270, top: 684, right: 1312, bottom: 722 },
  ]);

  assert.deepEqual(safe.insets, { top: 64, right: 252, bottom: 64, left: 344 });
  assert.equal(safe.x, 344);
  assert.equal(safe.y, 64);
  assert.equal(safe.width, 764);
  assert.equal(safe.height, 608);
});

test('PhysicsGraph integrates dirty selections and the overlay budget', () => {
  assert.match(graphSource, /collectMovedGraphNodeIds\([\s\S]*?dragRenderedNodePositions,[\s\S]*?dragFrameMovedNodeIds/);
  assert.match(graphSource, /linkSel\.filter\(link => linkTouchesNodeIds\(link, dragFrameMovedNodeIds\)\)/);
  assert.match(graphSource, /nodeSel\.filter\(node => dragFrameMovedNodeIds\.has\(node\.id\)\)/);
  assert.match(graphSource, /updateSessionUseBadges\(dragLeader\.active \? dragFrameMovedNodeIds : undefined\)/);
  assert.match(graphSource, /dragLeaderNodeSelection\?\.interrupt\(\)\.attr\('transform'/);
  assert.match(graphSource, /dragLeaderLinkSelection\?\.attr\('d', renderLinkPath\)/);
  assert.match(graphSource, /consumeOverlayFrame\([\s\S]*?dragLeader\.active,[\s\S]*?forceOverlayFrame/);
  assert.match(graphSource, /getDragOverlayMinIntervalMs\([\s\S]*?filteredSimNodes\.length,[\s\S]*?simLinks\.length/);
  assert.match(graphSource, /forceOverlayFrame = true;\s*sim\.restart\(\);/);
  assert.match(graphSource, /getDragFollowerCascadeDelay\(kind, depth, sequence\)/);
  assert.match(graphSource, /computeGraphSafeViewport\(viewportW, viewportH, fitObstacles\)/);
  assert.match(graphSource, /data-graph-fit-edge="left"/);
  assert.match(graphSource, /nodeSel\.selectAll<SVGElement, unknown>\('\*'\)\.style\('pointer-events', 'none'\)/);
  assert.match(graphSource, /attr\('class', 'node-hit-target'\)/);
  assert.match(graphSource, /nodeSel\.sort\(\(a, b\) => nodeInteractionArea\(b\) - nodeInteractionArea\(a\)/);
  assert.match(graphSource, /svg\.on\('pointermove\.node-hit-order'/);
  assert.match(graphSource, /d3\.select\(bestElement\)\.raise\(\)/);
  assert.match(graphSource, /\.node-tooltip-target/);

  const pointerStart = graphSource.indexOf(".on('drag', (event, d) => {");
  const pointerEnd = graphSource.indexOf(".on('end', (event, d) => {", pointerStart);
  assert.ok(pointerStart >= 0 && pointerEnd > pointerStart, 'drag handler must be discoverable');
  assert.doesNotMatch(
    graphSource.slice(pointerStart, pointerEnd),
    /\b(?:nodeSel|linkSel|sessionUseLabelSel)\.attr\(/,
    'pointer frames must not redraw full selections',
  );
});

test('provider drag owns the outer transform and enables a gesture-only cheap paint mode', () => {
  const dragStart = graphSource.indexOf(".on('start', (event, d) => {");
  const dragMove = graphSource.indexOf(".on('drag', (event, d) => {", dragStart);
  const dragEnd = graphSource.indexOf(".on('end', (event, d) => {", dragMove);
  const dragAfter = graphSource.indexOf('nodeSel.call(drag as any)', dragEnd);
  assert.ok(dragStart >= 0 && dragMove > dragStart && dragEnd > dragMove && dragAfter > dragEnd);

  const startSource = graphSource.slice(dragStart, dragMove);
  const moveSource = graphSource.slice(dragMove, dragEnd);
  const endSource = graphSource.slice(dragEnd, dragAfter);
  assert.match(startSource, /classed\('graph-drag-active', true\)[\s\S]*?attr\('data-node-drag-active', 'true'\)/);
  assert.match(startSource, /dragLeaderNodeSelection = nodeSel\.filter[\s\S]*?dragLeaderNodeSelection\.interrupt\(\)/);
  assert.match(moveSource, /dragLeaderNodeSelection\?\.interrupt\(\)\.attr\('transform'/);
  assert.match(endSource, /classed\('graph-drag-active', false\)[\s\S]*?attr\('data-node-drag-active', null\)/);

  assert.match(
    graphSource,
    /\.graph-drag-active \* \{[\s\S]*?animation: none !important;[\s\S]*?filter: none !important;[\s\S]*?box-shadow: none !important;/,
  );
  assert.match(
    graphSource,
    /providerSel[\s\S]*?\.on\('mouseover\.hover',[\s\S]*?if \(dragLeader\.active\) return;[\s\S]*?\.on\('mouseout\.hover',[\s\S]*?if \(dragLeader\.active\) return;/,
  );
});

test('collapsed company quality, subagent lineage, and reported token telemetry remain evidence-backed', () => {
  assert.match(graphSource, /organizationScores\[groupKey\][\s\S]*?qualityGrade: organizationScore\?\.grade/);
  assert.match(graphSource, /attr\('class', 'group-quality-seal'\)/);
  assert.match(graphSource, /source=\/api\/org\/scores/);
  assert.match(appSource, /collaborationKind: subagent\.source === 'nco-task' \? 'nco'/);
  assert.match(appSource, /invocationTaskId: subagent\.id/);
  assert.match(appSource, /Number\(isLiveSubagent\(b\)\) - Number\(isLiveSubagent\(a\)\)[\s\S]*?\.slice\(0, 40\)/);
  assert.match(graphSource, /subagent-edge-\$\{d\.collaborationKind/);
  assert.match(graphSource, /isSubagentFlow[\s\S]*?particleData\.push\(\{ id: `\$\{l\.id\}-p-0`/);
  assert.match(graphSource, /subagent flow는 단일 packet[\s\S]*?classed\('comm-active', false\)/);
  assert.match(graphHookSource, /\/subagents\?includeRecentSeconds=300&limit=100/);
  assert.match(graphHookSource, /\/invocations\?limit=200/);
  assert.match(graphHookSource, /Promise\.all\(\[[\s\S]*?subagentResponse[\s\S]*?invocationResponse/);
  assert.match(graphHookSource, /subagentResponse \|\| invocationResponse \? 2_500 : 8_000/);
  assert.match(graphSource, /tokenTelemetryState[\s\S]*?'reported'[\s\S]*?'waiting'[\s\S]*?'recent'/);
  assert.match(graphSource, /reportedInvocationByProvider[\s\S]*?tokenLastReportedTotal/);
  assert.match(graphSource, /invocation → task → team → organization 계보 집계/);
  assert.match(graphSource, /teamTokenRollups[\s\S]*?organizationTokenRollups/);
  assert.match(graphSource, /class', 'group-token-label'[\s\S]*?font-size', '9px'/);
  assert.match(graphSource, /work-telemetry-chip[\s\S]*?font-size', '9px'/);
  assert.match(graphSource, /const showChip = d\.nodeType === 'provider'[\s\S]*?d\.nodeType === 'subagent'[\s\S]*?d\.tokenTelemetryState !== 'waiting'/);
  assert.match(graphSource, /nodeSel\.filter\(d => !!d\.tokenTelemetryState[\s\S]*?d\.nodeType === 'provider' \|\| d\.tokenTelemetryState === 'reported'[\s\S]*?\.raise\(\)/);
  assert.match(graphSource, /if \(this\.closest\('\.work-telemetry-chip, \.group-token-telemetry'\)\) return false/);
  assert.match(appSource, /const executionConfirmed = !!task && \['running', 'streaming'\]\.includes\(task\.status\)[\s\S]*?invocation\?\.status === 'running'/);
  assert.match(appSource, /return executionConfirmed \? 'working' : 'queued'/);
  assert.doesNotMatch(graphSource, /selectAll<SVGGElement, SimNode>\('\.nodes g'\)/);
  assert.match(graphSource, /source=\/api\/invocations/);
  assert.match(graphSource, /const VOLATILE_PREFIX = \/\^\(file:\|sel-task:\|sel-proj:\)\//);
  assert.doesNotMatch(graphSource, /VOLATILE_PREFIX = \/\^\(task:/);
  assert.doesNotMatch(graphSource, /estimatedTokens|tokenEstimate|추정 토큰/);
});
