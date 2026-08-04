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
import { computeGroupAlignmentLayout } from '../src/components/canvas/groupAlignmentLayout.ts';
import { normalizeSessionHostIdentity, selectInferredProviderIds } from '../src/graphHostIdentity.ts';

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

test('optional group alignment produces stable, non-overlapping company slots', () => {
  const nodes = [
    { id: 'org:zeta', label: 'Zeta', nodeType: 'org' },
    { id: 'team:z-2', label: 'Second', nodeType: 'team', orgId: 'zeta' },
    { id: 'team:z-1', label: 'First', nodeType: 'team', orgId: 'zeta' },
    { id: 'org:alpha', label: 'Alpha', nodeType: 'org' },
    { id: 'team:a-1', label: 'Alpha One', nodeType: 'team', orgId: 'alpha' },
    { id: 'team:unowned', label: 'Unowned', nodeType: 'team' },
  ] as const;
  const options = { centerX: 720, centerY: 450, viewportAspect: 1.6 };
  const forward = computeGroupAlignmentLayout(nodes, options);
  const reversed = computeGroupAlignmentLayout([...nodes].reverse(), options);

  assert.deepEqual([...forward.targets], [...reversed.targets], 'API order must not change the matrix');
  assert.equal(forward.targets.has('team:unowned'), false, 'unowned teams stay in the free graph');
  assert.equal(forward.groups.length, 2);
  const [alphaBounds, zetaBounds] = forward.groups;
  const overlapWidth = Math.max(0, Math.min(alphaBounds.x + alphaBounds.width, zetaBounds.x + zetaBounds.width)
    - Math.max(alphaBounds.x, zetaBounds.x));
  const overlapHeight = Math.max(0, Math.min(alphaBounds.y + alphaBounds.height, zetaBounds.y + zetaBounds.height)
    - Math.max(alphaBounds.y, zetaBounds.y));
  assert.equal(overlapWidth * overlapHeight, 0, 'company slots must not overlap');

  const alphaTeam = forward.targets.get('team:a-1');
  const zetaTeams = [forward.targets.get('team:z-1'), forward.targets.get('team:z-2')];
  assert.equal(alphaTeam?.groupKey, 'org:alpha');
  assert.ok(zetaTeams.every(target => target?.groupKey === 'org:zeta'));
  assert.ok(zetaTeams.every(target => target?.groupColumn === forward.targets.get('org:zeta')?.groupColumn));

  const expandedNodes = Array.from({ length: 16 }, (_, index) => [
    { id: `org:${index}`, label: `Company ${String(index).padStart(2, '0')}`, nodeType: 'org' },
    { id: `team:${index}`, label: `Team ${String(index).padStart(2, '0')}`, nodeType: 'team', orgId: String(index) },
  ]).flat();
  const expanded = computeGroupAlignmentLayout(expandedNodes, options);
  const middleRow = Math.floor(expanded.rows / 2);
  const occupiedMiddleColumns = expanded.groups
    .filter(group => group.row === middleRow)
    .map(group => group.column);
  assert.deepEqual(occupiedMiddleColumns, [0, 1, 4, 5], 'expanded matrix must preserve a center lane for the live provider mesh');
  expanded.groups.forEach(group => {
    const peers = expanded.groups
      .filter(candidate => candidate.row === group.row)
      .sort((a, b) => a.x - b.x);
    const index = peers.findIndex(candidate => candidate.groupKey === group.groupKey);
    if (index < 1) return;
    const previous = peers[index - 1];
    const gap = group.x - (previous.x + previous.width);
    // Exactly one wide middle-row lane is reserved for providers; every other
    // visual company-to-company gap must remain dense.
    if (gap < 100) assert.equal(gap, 32);
  });
});

test('group alignment stays opt-in and yields to the existing drag physics', () => {
  assert.match(appSource, /GRAPH_GROUP_ALIGNMENT_KEY = 'nco-graph-group-alignment'/);
  assert.match(appSource, /localStorage\.getItem\(GRAPH_GROUP_ALIGNMENT_KEY\) === '1'/);
  assert.match(appSource, /aria-label="회사별 그룹 정렬"/);
  assert.match(appSource, /aria-pressed=\{groupAlignmentEnabled\}/);
  assert.match(appSource, /groupAlignmentEnabled=\{groupAlignmentEnabled\}/);
  assert.match(graphSource, /freeLayoutPositionsRef/);
  assert.match(graphSource, /groupAlignmentEnabled \? groupAlignmentForce : null/);
  assert.match(graphSource, /if \(!groupAlignmentEnabled \|\| dragLeader\.active\) return/);
  assert.match(graphSource, /data-group-alignment=\{groupAlignmentEnabled \? 'on' : 'off'\}/);
  assert.match(graphSource, /data-hull-shape/);
  assert.match(graphSource, /rect\.hull-panel/);
});

test('legacy local session aliases cannot create a fake remote provider group', () => {
  const legacyLocal = {
    host: 'mac',
    label: 'mac-claude-1',
    cwd: '/Users/nova-ai/project/cli-extensions',
    localHostname: 'nova-macstudio',
    localUserRoot: '/Users/nova-ai',
    hasExplicitFleetHost: false,
  } as const;
  assert.equal(normalizeSessionHostIdentity(legacyLocal), 'nova-macstudio');
  assert.equal(normalizeSessionHostIdentity({
    ...legacyLocal,
    cwd: '/Users/remote/project',
  }), 'mac', 'a similarly named session outside the local user root stays remote');
  assert.equal(normalizeSessionHostIdentity({
    ...legacyLocal,
    hasExplicitFleetHost: true,
  }), 'mac', 'an explicit fleet report wins over the compatibility alias');

  const availableProviderIds = ['claude-code', 'codex', 'opencode'];
  assert.deepEqual(selectInferredProviderIds({
    hasMeasuredFleetAgents: false,
    availableProviderIds,
    evidencedProviderIds: new Set(),
  }), [], 'session presence alone is not provider evidence');
  assert.deepEqual(selectInferredProviderIds({
    hasMeasuredFleetAgents: false,
    availableProviderIds,
    evidencedProviderIds: new Set(['codex']),
  }), ['codex'], 'live task attribution exposes only the evidenced provider');
  assert.deepEqual(selectInferredProviderIds({
    hasMeasuredFleetAgents: true,
    availableProviderIds,
    evidencedProviderIds: new Set(['codex']),
  }), [], 'measured fleet nodes must not receive inferred mirrors');

  assert.match(appSource, /normalizeSessionHostIdentity/);
  assert.match(appSource, /selectInferredProviderIds/);
});
