import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  collectTeamTaskDetails,
  collectLiveTeamActivity,
  deriveTeamExecutionStatus,
  isLiveTeamTaskStatus,
  normalizeReportedProgress,
} from '../src/components/canvas/teamLiveStatus.ts';
import { getFallbackLiveTasks, mergeRecentAndLiveTasks } from '../src/hooks/useNCOGraph.ts';

const graphSource = readFileSync(
  new URL('../src/components/canvas/PhysicsGraph.tsx', import.meta.url),
  'utf8',
);
const liveStatusSource = readFileSync(
  new URL('../src/components/canvas/teamLiveStatus.ts', import.meta.url),
  'utf8',
);

test('idle team stays idle when only stale workflow running counters remain', () => {
  const staleWorkflow = {
    implementation: { pending: 0, running: 7, completed: 12, failed: 0 },
  };
  const liveTeamIds = collectLiveTeamActivity([]).teamIds;

  assert.equal(staleWorkflow.implementation.running, 7);
  assert.equal(deriveTeamExecutionStatus('idle', liveTeamIds.has('team:idle')), 'idle');
});

test('assigned, reviewing, and queued tasks do not make a team working', () => {
  const liveTeamIds = collectLiveTeamActivity([
    { team_id: 'waiting', status: 'assigned' },
    { team_id: 'waiting', status: 'reviewing' },
    { team_id: 'waiting', status: 'queued' },
  ]).teamIds;

  assert.equal(liveTeamIds.has('team:waiting'), false);
  assert.equal(
    deriveTeamExecutionStatus('working', liveTeamIds.has('team:waiting')),
    'idle',
    'a stale base working flag must not preserve the glow',
  );
});

test('running and streaming tasks are live team execution', () => {
  const liveTeamIds = collectLiveTeamActivity([
    { team_id: 'runner', status: 'running' },
    { team_id: 'team:streamer', status: 'streaming' },
  ]).teamIds;

  assert.equal(deriveTeamExecutionStatus('idle', liveTeamIds.has('team:runner')), 'working');
  assert.equal(deriveTeamExecutionStatus('online', liveTeamIds.has('team:streamer')), 'working');
});

test('working members are attributed only to their live team task', () => {
  const activity = collectLiveTeamActivity([
    { team_id: 'alpha', status: 'running', assigned_to: 'codex' },
    { team_id: 'alpha', status: 'assigned', assigned_to: 'ollama' },
    { team_id: 'beta', status: 'streaming', provider: 'agy' },
  ]);

  assert.deepEqual(
    [...(activity.assignedMemberIdsByTeam.get('team:alpha') ?? [])],
    ['codex'],
  );
  assert.deepEqual(
    [...(activity.assignedMemberIdsByTeam.get('team:beta') ?? [])],
    ['agy'],
  );
});

test('live task status matching is normalized but remains allow-list only', () => {
  assert.equal(isLiveTeamTaskStatus(' Streaming '), true);
  assert.equal(isLiveTeamTaskStatus('assigned'), false);
  assert.equal(isLiveTeamTaskStatus(null), false);
});

test('team hover details keep reported progress and separate execution from queue state', () => {
  const details = collectTeamTaskDetails('team:ui', [
    {
      id: 'running', team_id: 'ui', status: 'running', assigned_to: 'codex',
      progress: 37.6, currentStep: '구현 2/4', prompt: '긴 UI 작업',
      updated_at: '2026-08-01 07:40:00',
    },
    {
      id: 'queued', team_id: 'team:ui', status: 'queued', provider: 'ollama',
      progress: null, prompt: '검증 대기', updated_at: '2026-08-01 07:41:00',
    },
    { id: 'other', team_id: 'team:other', status: 'running', provider: 'agy' },
  ], Date.parse('2026-08-01T07:41:30Z'));

  assert.deepEqual(details.map(detail => detail.id), ['running', 'queued']);
  assert.equal(details[0].provider, 'codex');
  assert.equal(details[0].progress, 38);
  assert.equal(details[0].isExecuting, true);
  assert.equal(details[0].isStale, false);
  assert.equal(details[1].progress, null, 'missing progress must remain unknown');
  assert.equal(details[1].isExecuting, false, 'queued work must not look active');
});

test('team hover flags stale live work and clamps only reported progress', () => {
  const [detail] = collectTeamTaskDetails('stale', [{
    id: 'stale-running', team_id: 'stale', status: 'streaming', assigned_to: 'opencode',
    progress: 140, prompt: '응답 생성', lastActivityAt: '2026-08-01T07:30:00Z',
    response: 'status: 아직 실행 중',
  }], Date.parse('2026-08-01T07:40:00Z'));

  assert.equal(detail.progress, 100);
  assert.equal(detail.isStale, true);
  assert.match(detail.evidence ?? '', /최신 응답/);
  assert.equal(normalizeReportedProgress(undefined), null);
  assert.equal(normalizeReportedProgress(-4), 0);
});

test('team detail preserves the complete prompt while compactness stays in the renderer', () => {
  const prompt = Array.from({ length: 90 }, (_, index) => `line-${index + 1}`).join('\n');
  const [detail] = collectTeamTaskDetails('team:ui', [{
    id: 'full-prompt', team_id: 'ui', status: 'running', assigned_to: 'codex', prompt,
  }]);

  assert.equal(detail.prompt, prompt);
  assert.ok(detail.prompt.length > 700);
});

test('PhysicsGraph is wired only to the live task activity helpers', () => {
  assert.match(graphSource, /const liveTeamActivity = collectLiveTeamActivity\(tasks\)/);
  assert.match(
    graphSource,
    /deriveTeamExecutionStatus\([\s\S]*?workingTeamMeta\.activeTeamIds\.has\(/,
  );
  assert.doesNotMatch(graphSource, /hasRunningWorkflowStage|deriveTeamStatus|ACTIVE_TASK_STATUSES/);

  const allowListStart = liveStatusSource.indexOf('LIVE_TEAM_TASK_STATUSES');
  const allowListEnd = liveStatusSource.indexOf(']);', allowListStart);
  assert.ok(allowListStart >= 0 && allowListEnd > allowListStart);
  const allowListSource = liveStatusSource.slice(allowListStart, allowListEnd);
  assert.match(allowListSource, /'running'/);
  assert.match(allowListSource, /'streaming'/);
  assert.doesNotMatch(allowListSource, /assigned|reviewing/);
});

test('live tasks outside the recent 30 remain available without expanding history', () => {
  const recentTasks = Array.from({ length: 35 }, (_, index) => ({
    id: `task-${index}`,
    status: 'completed',
    source: 'recent',
  }));
  const merged = mergeRecentAndLiveTasks(recentTasks, [
    { id: 'task-5', status: 'running', source: 'live' },
    { id: 'task-34', status: 'streaming', source: 'live' },
    { id: 'not-live', status: 'assigned', source: 'filtered-response' },
  ]);

  assert.equal(merged.length, 31, '30 recent rows plus one live task outside the window');
  assert.equal(merged[5].source, 'live', 'live snapshot wins duplicate IDs');
  assert.equal(merged.some(task => task.id === 'task-34'), true);
  assert.equal(merged.some(task => task.id === 'task-30'), false);
  assert.equal(merged.some(task => task.id === 'not-live'), false);
  assert.equal(new Set(merged.map(task => task.id)).size, merged.length);
});

test('authoritative empty live snapshot removes ghosts while a failed snapshot preserves them', () => {
  const previousTasks = [
    { id: 'history', status: 'completed' },
    { id: 'ghost-live', status: 'running' },
  ];

  const afterEmptyLiveResponse = mergeRecentAndLiveTasks(previousTasks, []);
  assert.deepEqual(afterEmptyLiveResponse, [{ id: 'history', status: 'completed' }]);

  // The caller passes previousTasks as the live source when the endpoint failed,
  // so the helper preserves the last known live task until a real snapshot arrives.
  const afterLiveRequestFailure = mergeRecentAndLiveTasks(previousTasks, previousTasks);
  assert.deepEqual(afterLiveRequestFailure, previousTasks);
});

test('fresh recent status wins a failed-live fallback without dropping outside live tasks', () => {
  const previousTasks = [
    { id: 'same-id', status: 'running', source: 'previous-live' },
    { id: 'outside-recent', status: 'streaming', source: 'previous-live' },
  ];
  const mappedRecent = [
    { id: 'same-id', status: 'completed', source: 'fresh-recent' },
  ];
  const fallbackLive = getFallbackLiveTasks(previousTasks, mappedRecent);
  const merged = mergeRecentAndLiveTasks(mappedRecent, fallbackLive);

  assert.deepEqual(merged, [
    { id: 'same-id', status: 'completed', source: 'fresh-recent' },
    { id: 'outside-recent', status: 'streaming', source: 'previous-live' },
  ]);
});

test('fresh recent running task remains live when the live request fails', () => {
  const previousTasks = [
    { id: 'current', status: 'completed', source: 'previous' },
    { id: 'outside-recent', status: 'running', source: 'previous-live' },
  ];
  const mappedRecent = [
    { id: 'current', status: 'running', source: 'fresh-recent' },
  ];
  const fallbackLive = getFallbackLiveTasks(previousTasks, mappedRecent);
  const merged = mergeRecentAndLiveTasks(mappedRecent, fallbackLive);

  assert.deepEqual(merged, [
    { id: 'current', status: 'running', source: 'fresh-recent' },
    { id: 'outside-recent', status: 'running', source: 'previous-live' },
  ]);
});
