import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const DASHBOARD_URL = process.env.NCO_DASHBOARD_URL ?? 'http://localhost:5173/';
const now = new Date().toISOString();

const provider = {
  id: 'codex', name: 'Codex', status: 'working', running: true, role: 'Engineer', score: 92,
  enabled: true, currentTask: '접힌 회사 점수와 서브에이전트 토큰 telemetry 구현',
  taskCount: 12, successRate: 96, avgDurationMs: 1200, failedLast24h: 0,
};
const recentProvider = {
  id: 'hermes', name: 'Hermes', status: 'online', running: false, role: 'Tool User', score: 90,
  enabled: true, currentTask: null, taskCount: 8, successRate: 93, avgDurationMs: 1500, failedLast24h: 0,
};
const parentTask = {
  id: 'task_parent_fixture', mode: 'task', prompt: 'NCO UI telemetry fixture',
  provider: 'codex', assigned_to: 'codex', status: 'running', progress: 55,
  currentStep: '서브에이전트 결과 통합', workflow_stage: 'implementation',
  created_at: now, updated_at: now, team_id: 'team_fixture',
};
const queuedTask = {
  id: 'task_queued_fixture', mode: 'task', prompt: '대기열 상태 fixture',
  provider: 'ollama', assigned_to: 'ollama', status: 'assigned', progress: 0,
  currentStep: 'ollama 응답 대기', workflow_stage: 'implementation', liveness: 'dead',
  created_at: now, updated_at: now, team_id: 'team_fixture', parent_task_id: parentTask.id,
};
const graph = {
  updatedAt: now,
  nodes: [
    { id: 'codex', type: 'provider', position: { x: 400, y: 330 }, data: {
      label: 'Codex', role: 'Engineer', status: 'working', score: 92, enabled: true,
      taskCount: 12, successRate: 96, avgDurationMs: 1200, currentTask: provider.currentTask,
    } },
    { id: 'hermes', type: 'provider', position: { x: 540, y: 330 }, data: {
      label: 'Hermes', role: 'Tool User', status: 'online', score: 90, enabled: true,
      taskCount: 8, successRate: 93, avgDurationMs: 1500, currentTask: null,
    } },
    { id: 'org_fixture', type: 'nova-ax', position: { x: 220, y: 210 }, data: {
      label: 'UI Quality Company', teamCount: 1, activeTeams: 1, isActive: true, isAlwaysOn: true,
    } },
    { id: 'team:team_fixture', type: 'team', position: { x: 300, y: 250 }, data: {
      label: 'Graph Experience', members: ['codex'], organizationId: 'org_fixture',
      status: 'working', activeTask: parentTask.prompt, isActive: true, isAlwaysOn: true,
      workflow: {
        discussion: { pending: 0, running: 0, completed: 1, failed: 0, skipped: 0 },
        design: { pending: 0, running: 0, completed: 1, failed: 0, skipped: 0 },
        implementation: { pending: 0, running: 1, completed: 0, failed: 0, skipped: 0 },
        review: { pending: 1, running: 0, completed: 0, failed: 0, skipped: 0 },
        verification: { pending: 1, running: 0, completed: 0, failed: 0, skipped: 0 },
      },
    } },
  ],
  edges: [
    { id: 'org-team', source: 'org_fixture', target: 'team:team_fixture', animated: false, data: { collaborationCount: 1, type: 'ax' } },
    { id: 'team-provider', source: 'team:team_fixture', target: 'codex', animated: true, data: { collaborationCount: 1, type: 'team' } },
  ],
};

const emptyPayloads: Record<string, unknown> = {
  '/api/sessions': { sessions: [] },
  '/api/tasks/heatmap': { heatmap: [] },
  '/api/inter-session/messages': { messages: [] },
  '/api/fleet/agents': { hosts: [], totalAgents: 0, hostCount: 0, updatedAt: now },
  '/api/activity': { activities: {} },
  '/api/projects': { projects: [] },
  '/api/memory/overview': null,
  '/api/dashboard/context-notes': { notes: [] },
  '/api/inter-session/activity': { activities: [] },
  '/api/mesh/sessions': { sessions: [] },
};

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  await context.addInitScript(() => {
    localStorage.setItem('nco-graph-collapsed', '[]');
    localStorage.setItem('nco-graph-overview-v2', '1');
    localStorage.setItem('nco-panel-collapsed', '1');
  });
  const page = await context.newPage();
  await page.route('**/health', route => route.fulfill({ json: { status: 'healthy' } }));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path === '/api/dashboard/graph') return route.fulfill({ json: graph });
    if (path === '/api/agents') return route.fulfill({ json: { agents: [provider, recentProvider] } });
    if (path === '/api/tasks') return route.fulfill({ json: { tasks: [parentTask, queuedTask] } });
    if (path === '/api/subagents') return route.fulfill({ json: { subagents: [
      {
        id: 'task_child_fixture', parentTaskId: parentTask.id, rootTaskId: parentTask.id,
        parentProvider: 'codex', spawnedByCli: 'codex-ui-fixture', externalAgentId: 'child-01',
        name: 'UI audit subagent', status: 'working', promptSummary: '점수 seal과 token ring을 검증한다.',
        startedAt: now, updatedAt: now, source: 'nco-task', evidenceSource: 'tasks.parent_task_id',
      },
      {
        id: 'cli_child_fixture', parentTaskId: parentTask.id, rootTaskId: parentTask.id,
        parentProvider: 'codex', spawnedByCli: 'claude-1', externalAgentId: 'cli-child-01',
        name: 'CLI implementation subagent', status: 'working', promptSummary: 'CLI spawn lineage를 검증한다.',
        startedAt: now, updatedAt: now, source: 'cli-native', evidenceSource: 'cli.lifecycle',
      },
      {
        id: queuedTask.id, parentTaskId: parentTask.id, rootTaskId: parentTask.id,
        parentProvider: 'ollama', spawnedByCli: 'nco-ollama', externalAgentId: 'queued-child-01',
        name: 'Queued Ollama worker', status: 'starting', promptSummary: 'provider queue에서 실행 슬롯을 기다린다.',
        startedAt: now, updatedAt: now, source: 'nco-task', evidenceSource: 'tasks.parent_task_id',
      },
    ] } });
    if (path === '/api/invocations') return route.fulfill({ json: { invocations: [
      { id: 'inv_child', targetTaskId: 'task_child_fixture', targetAgentId: 'codex', status: 'running', promptTokens: 3000, completionTokens: 1200, totalTokens: 4200, model: 'gpt-fixture', createdAt: now },
      { id: 'inv_parent', targetTaskId: parentTask.id, targetAgentId: 'codex', status: 'running', promptTokens: 0, completionTokens: 0, totalTokens: 0, createdAt: now },
      { id: 'inv_recent', targetTaskId: 'task_recent_fixture', targetAgentId: 'hermes', status: 'completed', promptTokens: 5000, completionTokens: 1400, totalTokens: 6400, model: 'tool-fixture', createdAt: now, completedAt: now },
      { id: 'inv_queued', targetTaskId: queuedTask.id, targetAgentId: 'ollama', status: 'pending', promptTokens: 0, completionTokens: 0, totalTokens: 0, createdAt: now },
    ] } });
    if (path === '/api/teams/scores') return route.fulfill({ json: [{ teamId: 'team:team_fixture', score: 96, grade: 'A', completion: 98, n: 24, sample: '48h' }] });
    if (path === '/api/org/scores') return route.fulfill({ json: [{ orgId: 'org_fixture', name: 'UI Quality Company', score: 94.6, grade: 'A', teams: 1 }] });
    if (path === '/api/teams') return route.fulfill({ json: { teams: [] } });
    if (path === '/api/organizations') return route.fulfill({ json: { organizations: [] } });
    return route.fulfill({ json: emptyPayloads[path] ?? {} });
  });

  await page.goto(DASHBOARD_URL, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-node-id="subagent:nco-task:task_child_fixture"]').waitFor({ state: 'visible' });
  const providerNode = page.locator('[data-node-id="codex"]');
  await providerNode.waitFor({ state: 'visible' });
  assert.equal(await providerNode.getAttribute('data-token-state'), 'waiting');
  assert.equal(await providerNode.getAttribute('data-token-last-reported'), '4200');
  const providerTokenChip = providerNode.locator('.work-telemetry-chip');
  await providerTokenChip.waitFor({ state: 'visible' });
  assert.match(await providerTokenChip.textContent(), /TOK 측정 중/);
  assert.match(await providerTokenChip.textContent(), /최근 4\.2k/);
  const providerChipFont = await providerNode.locator('.work-telemetry-label').evaluate(element =>
    Number.parseFloat(getComputedStyle(element).fontSize),
  );
  assert.ok(providerChipFont >= 9, `provider token chip must remain readable (${providerChipFont}px)`);
  const recentProviderNode = page.locator('[data-node-id="hermes"]');
  await recentProviderNode.waitFor({ state: 'visible' });
  assert.equal(await recentProviderNode.getAttribute('data-token-state'), 'recent');
  assert.equal(await recentProviderNode.getAttribute('data-token-total'), '6400');
  assert.match(await recentProviderNode.locator('.work-telemetry-chip').textContent(), /TOK 최근 6\.4k/);

  const teamNode = page.locator('[data-node-id="team:team_fixture"]');
  await teamNode.waitFor({ state: 'visible' });
  assert.equal(await teamNode.getAttribute('data-token-state'), 'reported');
  assert.equal(await teamNode.getAttribute('data-token-total'), '4200');
  assert.match(await teamNode.locator('.group-token-telemetry').textContent(), /TOK 4\.2k/);
  const teamTokenFont = await teamNode.locator('.group-token-label').evaluate(element =>
    Number.parseFloat(getComputedStyle(element).fontSize),
  );
  assert.ok(teamTokenFont >= 9, `team token row must remain readable (${teamTokenFont}px)`);
  const teamCardOverlap = await teamNode.evaluate(element => {
    const stages = [...element.querySelectorAll<SVGTextElement>('.team-stage-label')];
    const schedule = element.querySelector<SVGTextElement>('.team-schedule-label');
    if (!schedule || stages.length === 0) return -1;
    const scheduleBox = schedule.getBoundingClientRect();
    return Math.max(...stages.map(stage => {
      const stageBox = stage.getBoundingClientRect();
      return Math.max(0, Math.min(stageBox.right, scheduleBox.right) - Math.max(stageBox.left, scheduleBox.left))
        * Math.max(0, Math.min(stageBox.bottom, scheduleBox.bottom) - Math.max(stageBox.top, scheduleBox.top));
    }));
  });
  assert.equal(teamCardOverlap, 0, `team workflow labels and report schedule must not overlap (${teamCardOverlap}px²)`);

  const organizationNode = page.locator('[data-node-id="org_fixture"]');
  await organizationNode.waitFor({ state: 'visible' });
  assert.equal(await organizationNode.getAttribute('data-token-state'), 'reported');
  assert.equal(await organizationNode.getAttribute('data-token-total'), '4200');
  assert.match(await organizationNode.locator('.group-token-telemetry').textContent(), /TOK 4\.2k/);
  await page.getByRole('button', { name: '그래프 그룹 노드 일괄 접기' }).click();

  const collapsedCompany = page.locator('[data-node-id="grpnode:org:org_fixture"]');
  await collapsedCompany.waitFor({ state: 'visible' });
  await collapsedCompany.locator('.group-quality-seal').waitFor({ state: 'visible' });
  assert.equal(await collapsedCompany.getAttribute('data-quality-grade'), 'A');
  assert.equal(await collapsedCompany.getAttribute('data-quality-score'), '94.6');
  assert.match(await collapsedCompany.textContent(), /A[\s\S]*94\.6/);
  assert.equal(await collapsedCompany.getAttribute('data-token-state'), 'reported');
  assert.match(await collapsedCompany.locator('.group-token-telemetry').textContent(), /TOK 4\.2k/);
  await page.waitForTimeout(700);
  await collapsedCompany.screenshot({ path: 'output/playwright/work-telemetry-collapsed-detail-t1.png' });
  await page.screenshot({ path: 'output/playwright/work-telemetry-collapsed-t1.png', fullPage: true });

  // 회사 접기에서 subagent도 숨으므로 다시 펼쳐 실제 collaboration telemetry를 검증한다.
  await page.getByRole('button', { name: '그래프 그룹 노드 일괄 펼치기' }).click();
  const subagent = page.locator('[data-node-id="subagent:nco-task:task_child_fixture"]');
  await subagent.waitFor({ state: 'visible' });
  assert.equal(await subagent.getAttribute('data-token-state'), 'reported');
  assert.equal(await subagent.getAttribute('data-token-total'), '4200');
  assert.match(await subagent.textContent(), /NCO · working/);
  assert.match(await subagent.textContent(), /TOK 4\.2k/);
  assert.equal(await subagent.locator('.work-telemetry-ring').count(), 1);

  const ncoEdge = page.locator('path.subagent-edge-nco');
  await ncoEdge.waitFor({ state: 'visible' });
  const pathId = await ncoEdge.getAttribute('id');
  assert.ok(pathId, 'NCO collaboration path must have an id');
  assert.equal(await ncoEdge.evaluate(element => getComputedStyle(element).filter), 'none', 'subagent edge must not add a glow filter');
  const ncoPacket = page.locator(`.edge-particles mpath[href="#${pathId}"]`);
  await ncoPacket.waitFor({ state: 'attached', timeout: 4_000 }).catch(async error => {
    const hrefs = await page.locator('.edge-particles mpath').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
    throw new Error(`${String(error)}; particle hrefs=${JSON.stringify(hrefs)}`);
  });
  assert.equal(await ncoPacket.count(), 1, 'active subagent uses one low-cost packet');

  const cliSubagent = page.locator('[data-node-id="subagent:cli-native:cli_child_fixture"]');
  await cliSubagent.waitFor({ state: 'visible' });
  assert.match(await cliSubagent.textContent(), /CLI · working/);
  assert.match(await cliSubagent.locator('.work-telemetry-chip').textContent(), /TOK 측정 중/);
  const cliEdge = page.locator('path.subagent-edge-cli');
  await cliEdge.waitFor({ state: 'visible' });
  assert.equal(await cliEdge.count(), 1, 'CLI spawn uses its own cyan lineage edge');

  const queuedSubagent = page.locator('[data-node-id="subagent:nco-task:task_queued_fixture"]');
  await queuedSubagent.waitFor({ state: 'visible' });
  assert.match(await queuedSubagent.textContent(), /NCO · queued/);
  assert.match(await queuedSubagent.locator('.work-telemetry-chip').textContent(), /TOK 대기/);
  assert.equal(await queuedSubagent.locator('.pulse-ring').count(), 0, 'queued invocation must not pulse like a running process');

  const labelOverlap = await subagent.evaluate(element => {
    const labels = [...element.querySelectorAll('text')].filter(node => /NCO · working|TOK 4\.2k/.test(node.textContent ?? ''));
    if (labels.length !== 2) return -1;
    const [a, b] = labels.map(node => node.getBoundingClientRect());
    return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
      * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  });
  assert.ok(labelOverlap <= 1, `token label must not overlap lineage label (${labelOverlap}px²)`);

  const subagentBox = await subagent.boundingBox();
  assert.ok(subagentBox, 'subagent detail must have measurable bounds');
  await page.screenshot({ path: 'output/playwright/work-telemetry-subagent-detail-t1.png', clip: subagentBox });
  await page.screenshot({ path: 'output/playwright/work-telemetry-t1.png', fullPage: true });
  console.log(JSON.stringify({
    collapsedScore: 'A 94.6',
    subagent: 'NCO · working',
    reportedTokens: 4200,
    activeNcoPackets: 1,
    activeCliEdges: 1,
    providerTokenChip: 'TOK 측정 중 · 최근 4.2k',
    recentProviderTokenChip: 'TOK 최근 6.4k',
    providerChipFont,
    teamTokenFont,
    teamCardOverlap,
    teamTokens: 4200,
    organizationTokens: 4200,
    queuedSubagent: 'NCO · queued · TOK 대기',
    labelOverlap,
    screenshots: ['output/playwright/work-telemetry-collapsed-detail-t1.png', 'output/playwright/work-telemetry-subagent-detail-t1.png', 'output/playwright/work-telemetry-collapsed-t1.png', 'output/playwright/work-telemetry-t1.png'],
  }, null, 2));
  await context.close();
} finally {
  await browser.close();
}
