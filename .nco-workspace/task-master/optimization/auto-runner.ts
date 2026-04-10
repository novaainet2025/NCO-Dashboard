/**
 * NCO Optimization Master Plan - Automated Parallel Runner
 *
 * 모든 AI와 병렬 협업으로 최적화 작업을 자동 진행
 * 단계별 테스트 통과 후 다음 작업으로 자동 진행
 */

import * as fs from 'fs';
import * as path from 'path';
import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);

// ES Module compatibility
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============ Types ============

interface Task {
  id: string;
  name: string;
  description: string;
  assignedAIs: string[];
  parallelMode: 'single' | 'parallel' | 'discussion' | 'consensus';
  prompt: string;
  tests: Test[];
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  dependencies: string[];
  result?: TaskResult;
}

interface Test {
  id: string;
  name: string;
  command: string;
  timeout: number;
  successPattern: string;
}

interface Phase {
  id: string;
  name: string;
  description: string;
  priority: number;
  tasks: Task[];
  validation: {
    type: string;
    command: string;
    timeout: number;
  };
}

interface Project {
  id: string;
  name: string;
  description: string;
  phases: Phase[];
  config: {
    autoProgress: boolean;
    stopOnError: boolean;
    parallelExecution: boolean;
    maxConcurrentAIs: number;
    testBeforeProgress: boolean;
    rollbackOnFailure: boolean;
  };
  aiAssignment: {
    strategy: string;
    capabilities: Record<string, string[]>;
    fallbackOrder: string[];
  };
}

interface TaskResult {
  taskId: string;
  ai: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  response?: string;
  error?: string;
  testResults?: TestResult[];
  retryCount: number;
}

interface TestResult {
  testId: string;
  passed: boolean;
  output: string;
  duration: number;
}

interface RunnerState {
  projectId: string;
  currentPhase: string;
  completedTasks: string[];
  failedTasks: string[];
  startTime: number;
  endTime?: number;
  status: 'idle' | 'running' | 'paused' | 'completed' | 'failed';
  logs: LogEntry[];
}

interface LogEntry {
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  taskId?: string;
  ai?: string;
}

// ============ Constants ============

const NCO_API_URL = 'http://localhost:6200';
const NCO_API_TOKEN = process.env.NCO_API_TOKEN || 'nco_secret_key_change_me_in_production';
const PROJECT_FILE = path.join(__dirname, 'project.json');
const STATE_FILE = path.join(__dirname, 'runner-state.json');
const REPORT_DIR = path.join(__dirname, 'reports');

// ============ Utilities ============

function log(level: LogEntry['level'], message: string, taskId?: string, ai?: string): void {
  const entry: LogEntry = {
    timestamp: Date.now(),
    level,
    message,
    taskId,
    ai
  };

  const prefix = {
    info: '\x1b[36m[INFO]\x1b[0m',
    warn: '\x1b[33m[WARN]\x1b[0m',
    error: '\x1b[31m[ERROR]\x1b[0m',
    success: '\x1b[32m[SUCCESS]\x1b[0m'
  }[level];

  console.log(`${prefix} ${new Date().toISOString()} ${taskId ? `[${taskId}]` : ''} ${ai ? `(${ai})` : ''} ${message}`);

  // Append to state logs
  try {
    const state = loadState();
    state.logs.push(entry);
    if (state.logs.length > 1000) {
      state.logs = state.logs.slice(-500); // Keep last 500 logs
    }
    saveState(state);
  } catch (e) {
    // Ignore state save errors during logging
  }
}

function loadProject(): Project {
  const content = fs.readFileSync(PROJECT_FILE, 'utf-8');
  return JSON.parse(content);
}

function loadState(): RunnerState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const content = fs.readFileSync(STATE_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch (e) {
    // Ignore
  }

  return {
    projectId: '',
    currentPhase: '',
    completedTasks: [],
    failedTasks: [],
    startTime: 0,
    status: 'idle',
    logs: []
  };
}

function saveState(state: RunnerState): void {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

async function checkNCOHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${NCO_API_URL}/health`);
    const data = await response.json() as { status?: string };
    return data.status === 'healthy';
  } catch (e) {
    return false;
  }
}

async function getEnabledAIs(): Promise<string[]> {
  try {
    const configPath = path.join(process.cwd(), '.nco-workspace', 'ai-providers.json');
    const content = fs.readFileSync(configPath, 'utf-8');
    const config = JSON.parse(content);
    return config.providers
      .filter((p: { enabled: boolean }) => p.enabled)
      .map((p: { id: string }) => p.id);
  } catch (e) {
    // Default fallback
    return ['gemini', 'ollama', 'claude-code', 'copilot', 'cursor-agent'];
  }
}

// ============ NCO API Functions ============

async function submitTask(ai: string, prompt: string, taskName: string): Promise<{ taskId: string }> {
  const response = await fetch(`${NCO_API_URL}/api/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${NCO_API_TOKEN}`
    },
    body: JSON.stringify({
      prompt,
      ai,
      task_name: `[Optimization] ${taskName}`,
      priority: 'high',
      metadata: {
        source: 'optimization-runner',
        type: 'auto-optimization'
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Failed to submit task: ${response.statusText}`);
  }

  const data = await response.json() as { taskId?: string; id?: string };
  return { taskId: data.taskId || data.id || '' };
}

async function waitForTask(taskId: string, ai: string, timeout: number = 120000): Promise<{ status: string; response?: string; error?: string }> {
  const startTime = Date.now();
  const pollInterval = 3000;

  while (Date.now() - startTime < timeout) {
    try {
      const response = await fetch(`${NCO_API_URL}/api/tasks?limit=100`);
      const data = await response.json() as { tasks?: Array<{ id: string; status: string; response?: string; result?: string; error?: string }> };

      const task = data.tasks?.find(t => t.id === taskId);

      if (task) {
        if (task.status === 'completed' || task.status === 'success') {
          return { status: 'completed', response: task.response || task.result };
        }
        if (task.status === 'failed' || task.status === 'timeout') {
          return { status: 'failed', error: task.error || 'Task failed' };
        }
      }

      await new Promise(resolve => setTimeout(resolve, pollInterval));
    } catch (e) {
      log('warn', `Polling error: ${e}`, taskId, ai);
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }
  }

  return { status: 'timeout', error: 'Task timed out' };
}

async function submitParallelTasks(ais: string[], prompt: string, taskName: string): Promise<Array<{ ai: string; taskId: string }>> {
  const results: Array<{ ai: string; taskId: string }> = [];

  await Promise.all(ais.map(async (ai) => {
    try {
      const result = await submitTask(ai, prompt, `${taskName} (${ai})`);
      results.push({ ai, taskId: result.taskId });
    } catch (e) {
      log('error', `Failed to submit to ${ai}: ${e}`, undefined, ai);
    }
  }));

  return results;
}

async function runDiscussion(ais: string[], prompt: string, rounds: number = 3): Promise<string> {
  let discussion = '';
  let currentPrompt = prompt;

  for (let round = 0; round < rounds; round++) {
    log('info', `Discussion round ${round + 1}/${rounds}`);

    for (const ai of ais) {
      const discussionPrompt = round === 0
        ? currentPrompt
        : `Previous discussion:\n${discussion}\n\nYour turn to respond and add insights:\n${currentPrompt}`;

      try {
        const { taskId } = await submitTask(ai, discussionPrompt, `Discussion R${round + 1}`);
        const result = await waitForTask(taskId, ai, 60000);

        if (result.status === 'completed' && result.response) {
          discussion += `\n\n### ${ai.toUpperCase()} (Round ${round + 1}):\n${result.response}`;
        }
      } catch (e) {
        log('warn', `${ai} failed in discussion: ${e}`, undefined, ai);
      }
    }
  }

  return discussion;
}

async function runConsensus(ais: string[], prompt: string): Promise<string> {
  // Get individual responses
  const responses: Array<{ ai: string; response: string }> = [];

  const tasks = await submitParallelTasks(ais, prompt, 'Consensus');

  await Promise.all(tasks.map(async ({ ai, taskId }) => {
    const result = await waitForTask(taskId, ai, 60000);
    if (result.status === 'completed' && result.response) {
      responses.push({ ai, response: result.response });
    }
  }));

  // Now get consensus from claude-code (or first available)
  const consensusPrompt = `Based on these responses from different AIs, synthesize a consensus solution:

${responses.map(r => `### ${r.ai.toUpperCase()}:\n${r.response}`).join('\n\n')}

Create a unified solution that incorporates the best ideas from each response.`;

  try {
    const { taskId } = await submitTask('claude-code', consensusPrompt, 'Consensus Synthesis');
    const result = await waitForTask(taskId, 'claude-code', 90000);

    if (result.status === 'completed') {
      return result.response || '';
    }
  } catch (e) {
    // Fallback to first response
    return responses[0]?.response || '';
  }

  return responses[0]?.response || '';
}

// ============ Test Execution ============

async function runTest(test: Test): Promise<TestResult> {
  const startTime = Date.now();

  try {
    const { stdout, stderr } = await execAsync(test.command, {
      timeout: test.timeout,
      cwd: process.cwd()
    });

    const output = stdout + stderr;
    const patterns = test.successPattern.split('|');
    const passed = patterns.some(pattern => output.includes(pattern));

    return {
      testId: test.id,
      passed,
      output: output.slice(0, 2000), // Limit output size
      duration: Date.now() - startTime
    };
  } catch (e) {
    return {
      testId: test.id,
      passed: false,
      output: String(e),
      duration: Date.now() - startTime
    };
  }
}

async function runTaskTests(task: Task): Promise<TestResult[]> {
  const results: TestResult[] = [];

  for (const test of task.tests) {
    log('info', `Running test: ${test.name}`, task.id);
    const result = await runTest(test);
    results.push(result);

    if (result.passed) {
      log('success', `Test passed: ${test.name}`, task.id);
    } else {
      log('error', `Test failed: ${test.name}`, task.id);
    }
  }

  return results;
}

// ============ Task Execution ============

async function executeTask(task: Task, enabledAIs: string[]): Promise<TaskResult> {
  const taskResult: TaskResult = {
    taskId: task.id,
    ai: task.assignedAIs[0],
    startTime: Date.now(),
    retryCount: 0
  };

  // Filter to only enabled AIs
  const availableAIs = task.assignedAIs.filter(ai => enabledAIs.includes(ai));

  if (availableAIs.length === 0) {
    log('error', `No available AIs for task: ${task.name}`, task.id);
    taskResult.error = 'No available AIs';
    return taskResult;
  }

  log('info', `Executing task: ${task.name} with ${availableAIs.join(', ')}`, task.id);

  try {
    let response: string = '';

    switch (task.parallelMode) {
      case 'parallel': {
        // Execute with all AIs in parallel, take first successful response
        const tasks = await submitParallelTasks(availableAIs, task.prompt, task.name);
        const results = await Promise.all(
          tasks.map(({ ai, taskId }) => waitForTask(taskId, ai, 120000))
        );

        const successful = results.find(r => r.status === 'completed');
        if (successful) {
          response = successful.response || '';
        } else {
          throw new Error('All parallel tasks failed');
        }
        break;
      }

      case 'discussion': {
        response = await runDiscussion(availableAIs.slice(0, 3), task.prompt);
        break;
      }

      case 'consensus': {
        response = await runConsensus(availableAIs, task.prompt);
        break;
      }

      default: {
        // Single AI execution with fallback
        for (const ai of availableAIs) {
          try {
            const { taskId } = await submitTask(ai, task.prompt, task.name);
            const result = await waitForTask(taskId, ai, 120000);

            if (result.status === 'completed') {
              response = result.response || '';
              taskResult.ai = ai;
              break;
            }

            taskResult.retryCount++;
          } catch (e) {
            log('warn', `AI ${ai} failed, trying next...`, task.id, ai);
            taskResult.retryCount++;
          }
        }
      }
    }

    taskResult.response = response;
    taskResult.endTime = Date.now();
    taskResult.duration = taskResult.endTime - taskResult.startTime;

    // Run tests
    if (task.tests.length > 0) {
      taskResult.testResults = await runTaskTests(task);

      const allPassed = taskResult.testResults.every(t => t.passed);
      if (!allPassed) {
        taskResult.error = 'Tests failed';
      }
    }

  } catch (e) {
    taskResult.error = String(e);
    taskResult.endTime = Date.now();
    taskResult.duration = taskResult.endTime - taskResult.startTime;
  }

  return taskResult;
}

// ============ Phase Execution ============

async function executePhase(phase: Phase, project: Project, state: RunnerState): Promise<boolean> {
  log('info', `\n${'='.repeat(60)}`);
  log('info', `Starting Phase: ${phase.name}`);
  log('info', `${'='.repeat(60)}\n`);

  state.currentPhase = phase.id;
  saveState(state);

  const enabledAIs = await getEnabledAIs();
  log('info', `Enabled AIs: ${enabledAIs.join(', ')}`);

  // Filter tasks by dependencies
  // Check dependencies - both completed AND failed tasks count as "processed"
  const processedTasks = [...state.completedTasks, ...state.failedTasks];

  const pendingTasks = phase.tasks.filter(task => {
    if (state.completedTasks.includes(task.id) || state.failedTasks.includes(task.id)) return false;
    if (task.dependencies.length === 0) return true;
    return task.dependencies.every(dep => processedTasks.includes(dep));
  });

  if (pendingTasks.length === 0) {
    log('info', 'No pending tasks in this phase');
    return true;
  }

  // Execute tasks in parallel batches
  const maxConcurrent = project.config.maxConcurrentAIs;

  for (let i = 0; i < pendingTasks.length; i += maxConcurrent) {
    const batch = pendingTasks.slice(i, i + maxConcurrent);

    log('info', `Executing batch of ${batch.length} tasks...`);

    const results = await Promise.all(
      batch.map(task => executeTask(task, enabledAIs))
    );

    for (let j = 0; j < results.length; j++) {
      const task = batch[j];
      const result = results[j];

      task.result = result;

      if (result.error) {
        task.status = 'failed';
        state.failedTasks.push(task.id);
        log('error', `Task failed: ${task.name} - ${result.error}`, task.id);

        if (project.config.stopOnError) {
          log('error', 'Stopping due to error (stopOnError=true)');
          state.status = 'failed';
          saveState(state);
          return false;
        }
      } else {
        const testsPassed = !result.testResults || result.testResults.every(t => t.passed);

        if (testsPassed) {
          task.status = 'completed';
          state.completedTasks.push(task.id);
          log('success', `Task completed: ${task.name}`, task.id);
        } else {
          task.status = 'failed';
          state.failedTasks.push(task.id);
          log('error', `Task tests failed: ${task.name}`, task.id);
        }
      }

      saveState(state);
    }
  }

  // Run phase validation
  if (phase.validation && project.config.testBeforeProgress) {
    log('info', `Running phase validation: ${phase.validation.command}`);

    try {
      const { stdout } = await execAsync(phase.validation.command, {
        timeout: phase.validation.timeout,
        cwd: process.cwd()
      });

      log('success', `Phase validation passed`);
      return true;
    } catch (e) {
      log('error', `Phase validation failed: ${e}`);
      return false;
    }
  }

  return true;
}

// ============ Report Generation ============

function generateReport(project: Project, state: RunnerState): string {
  const report = `# NCO 대시보드 최적화 리포트

## 개요
- **프로젝트**: ${project.name}
- **시작 시간**: ${new Date(state.startTime).toLocaleString('ko-KR')}
- **종료 시간**: ${state.endTime ? new Date(state.endTime).toLocaleString('ko-KR') : '진행 중'}
- **상태**: ${state.status}

## 진행 현황
- **완료된 작업**: ${state.completedTasks.length}개
- **실패한 작업**: ${state.failedTasks.length}개
- **현재 단계**: ${state.currentPhase}

## 단계별 결과

${project.phases.map(phase => {
  const phaseTasks = phase.tasks;
  const completed = phaseTasks.filter(t => state.completedTasks.includes(t.id)).length;
  const failed = phaseTasks.filter(t => state.failedTasks.includes(t.id)).length;
  const pending = phaseTasks.length - completed - failed;

  return `### ${phase.name}
- 완료: ${completed}개 / 실패: ${failed}개 / 대기: ${pending}개
${phaseTasks.map(task => {
  const status = state.completedTasks.includes(task.id) ? '✅'
    : state.failedTasks.includes(task.id) ? '❌'
    : '⏳';
  return `  - ${status} ${task.name}`;
}).join('\n')}
`;
}).join('\n')}

## AI 사용 현황
${project.aiAssignment.fallbackOrder.map(ai => {
  const tasks = project.phases.flatMap(p => p.tasks.filter(t => t.assignedAIs.includes(ai)));
  return `- **${ai}**: ${tasks.length}개 작업 할당`;
}).join('\n')}

## 권장사항
${state.failedTasks.length > 0 ? `
- 실패한 작업(${state.failedTasks.length}개)을 검토하고 수동으로 재시도하세요.
- 로그 파일에서 상세 에러 메시지를 확인하세요.
` : ''}
${state.status === 'completed' ? '- 모든 최적화 작업이 성공적으로 완료되었습니다!' : ''}

---
*자동 생성: ${new Date().toLocaleString('ko-KR')}*
`;

  return report;
}

// ============ Main Runner ============

async function main(): Promise<void> {
  console.log('\n');
  console.log('═'.repeat(60));
  console.log('  NCO Dashboard Optimization Master Plan - Auto Runner');
  console.log('═'.repeat(60));
  console.log('\n');

  // Check NCO health
  log('info', 'Checking NCO backend health...');
  const healthy = await checkNCOHealth();

  if (!healthy) {
    log('error', 'NCO backend is not healthy. Please start NCO first: npm run nco:start');
    process.exit(1);
  }

  log('success', 'NCO backend is healthy');

  // Load project
  const project = loadProject();
  log('info', `Loaded project: ${project.name}`);

  // Load or initialize state
  let state = loadState();

  if (state.status === 'running') {
    log('warn', 'Resuming from previous run...');
  } else {
    state = {
      projectId: project.id,
      currentPhase: '',
      completedTasks: [],
      failedTasks: [],
      startTime: Date.now(),
      status: 'running',
      logs: []
    };
  }

  state.status = 'running';
  saveState(state);

  // Execute phases
  for (const phase of project.phases) {
    // Check if we should skip this phase (all tasks completed)
    const allCompleted = phase.tasks.every(t => state.completedTasks.includes(t.id));

    if (allCompleted) {
      log('info', `Skipping phase (already completed): ${phase.name}`);
      continue;
    }

    // Check dependencies (previous phase tasks)
    const phaseIdx = project.phases.indexOf(phase);
    if (phaseIdx > 0) {
      const prevPhase = project.phases[phaseIdx - 1];
      const prevCompleted = prevPhase.tasks.every(
        t => state.completedTasks.includes(t.id) || state.failedTasks.includes(t.id)
      );

      if (!prevCompleted) {
        log('warn', `Waiting for previous phase to complete: ${prevPhase.name}`);
        continue;
      }
    }

    const success = await executePhase(phase, project, state);

    if (!success && project.config.stopOnError) {
      log('error', `Phase failed: ${phase.name}`);
      break;
    }

    // Auto-progress check
    if (project.config.autoProgress) {
      log('info', `Auto-progressing to next phase...`);
    }
  }

  // Finalize
  state.endTime = Date.now();

  const allTasks = project.phases.flatMap(p => p.tasks);
  const allCompleted = allTasks.every(
    t => state.completedTasks.includes(t.id) || state.failedTasks.includes(t.id)
  );

  if (allCompleted && state.failedTasks.length === 0) {
    state.status = 'completed';
    log('success', '\n🎉 All optimization tasks completed successfully!');
  } else if (allCompleted) {
    state.status = 'failed';
    log('warn', `\n⚠️  Completed with ${state.failedTasks.length} failed tasks`);
  } else {
    state.status = 'failed';
    log('error', '\n❌ Optimization stopped before completion');
  }

  saveState(state);

  // Generate report
  const report = generateReport(project, state);
  const reportPath = path.join(REPORT_DIR, `report-${Date.now()}.md`);

  if (!fs.existsSync(REPORT_DIR)) {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
  }

  fs.writeFileSync(reportPath, report);
  log('info', `Report saved: ${reportPath}`);

  console.log('\n' + '═'.repeat(60));
  console.log('  Optimization Runner Complete');
  console.log('═'.repeat(60) + '\n');
}

// ============ Entry Point ============

main().catch(e => {
  console.error('Fatal error:', e);
  process.exit(1);
});
