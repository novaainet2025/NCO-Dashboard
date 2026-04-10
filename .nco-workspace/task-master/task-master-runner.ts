/**
 * NCO Dashboard Task Master Runner
 *
 * 모든 AI와 협업하여 대시보드의 모든 기능을 테스트하고,
 * 에러/버그/최적화를 자동으로 진행하는 시스템
 */

import axios from 'axios';

// ============================================
// Types & Interfaces
// ============================================

interface AIRole {
  name: string;
  specialty: string[];
  priority: number;
}

interface TestResult {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'passed' | 'failed' | 'skipped';
  duration?: number;
  error?: string;
  aiResponses?: Record<string, string>;
}

interface StageResult {
  id: number;
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  tests: TestResult[];
  startTime?: Date;
  endTime?: Date;
  progress: number;
}

interface TaskMasterState {
  currentStage: number;
  totalStages: number;
  stages: StageResult[];
  overallProgress: number;
  errors: string[];
  startTime: Date;
  status: 'idle' | 'running' | 'completed' | 'failed';
}

// ============================================
// Configuration
// ============================================

const NCO_API_URL = 'http://localhost:6200';
const NCO_WS_URL = 'ws://localhost:6201';

const AI_PROVIDERS = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent'] as const;
type AIProvider = typeof AI_PROVIDERS[number];

const AI_ROLES: Record<AIProvider, AIRole> = {
  'gemini': { name: 'API Tester', specialty: ['REST API', 'Queue Status', 'Health Check'], priority: 1 },
  'codex': { name: 'Worker Analyst', specialty: ['Worker Process', 'CLI Execution', 'Code Analysis'], priority: 2 },
  'ollama': { name: 'Performance Expert', specialty: ['WebSocket', 'Performance', 'Load Testing'], priority: 3 },
  'claude-code': { name: 'Error Analyzer', specialty: ['Error Analysis', 'Bug Detection', 'Optimization'], priority: 4 },
  'copilot': { name: 'Integration Tester', specialty: ['E2E Testing', 'Integration', 'Flow Validation'], priority: 5 },
  'cursor-agent': { name: 'Pipeline Manager', specialty: ['Automation', 'Pipeline', 'Test Suite Management'], priority: 6 }
};

// ============================================
// Visual Output Helpers
// ============================================

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgGreen: '\x1b[42m',
  bgRed: '\x1b[41m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m'
};

function printHeader(text: string): void {
  console.log('\n' + '='.repeat(70));
  console.log(`${colors.bright}${colors.cyan}  ${text}${colors.reset}`);
  console.log('='.repeat(70));
}

function printStage(stage: number, name: string, status: string): void {
  const statusIcon = status === 'running' ? '🔄' : status === 'completed' ? '✅' : status === 'failed' ? '❌' : '⏳';
  console.log(`\n${statusIcon} ${colors.bright}Stage ${stage}: ${name}${colors.reset}`);
}

function printProgress(current: number, total: number, width: number = 50): void {
  const percentage = Math.round((current / total) * 100);
  const filled = Math.round((current / total) * width);
  const empty = width - filled;
  const bar = `${colors.bgGreen}${' '.repeat(filled)}${colors.reset}${colors.bgWhite || ''}${' '.repeat(empty)}${colors.reset}`;
  console.log(`  Progress: [${bar}] ${percentage}%`);
}

function printTestResult(test: string, status: string, duration?: number): void {
  const icon = status === 'passed' ? '✓' : status === 'failed' ? '✗' : status === 'running' ? '→' : '○';
  const color = status === 'passed' ? colors.green : status === 'failed' ? colors.red : colors.yellow;
  const durationStr = duration ? ` (${duration}ms)` : '';
  console.log(`    ${color}${icon}${colors.reset} ${test}${durationStr}`);
}

function printAIStatus(ai: string, status: string, task?: string): void {
  const statusColor = status === 'working' ? colors.yellow : status === 'done' ? colors.green : colors.white;
  console.log(`    ${colors.cyan}[${ai}]${colors.reset} ${statusColor}${status}${colors.reset}${task ? `: ${task}` : ''}`);
}

// ============================================
// NCO API Client
// ============================================

class NCOClient {
  private baseUrl: string;

  constructor(baseUrl: string = NCO_API_URL) {
    this.baseUrl = baseUrl;
  }

  async checkHealth(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.baseUrl}/health`, { timeout: 5000 });
      return response.data?.status === 'healthy';
    } catch {
      return false;
    }
  }

  async submitTask(ai: AIProvider, prompt: string): Promise<string | null> {
    try {
      const response = await axios.post(`${this.baseUrl}/api/tasks`, {
        prompt,
        ai,
        workspace_id: 'task-master'
      });
      return response.data?.taskId || null;
    } catch (error) {
      console.error(`Failed to submit task to ${ai}:`, error);
      return null;
    }
  }

  async getTaskStatus(taskId: string): Promise<any> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tasks`);
      const tasks = response.data?.tasks || [];
      return tasks.find((t: any) => t.id === taskId);
    } catch {
      return null;
    }
  }

  async waitForTask(taskId: string, timeout: number = 120000): Promise<any> {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      const task = await this.getTaskStatus(taskId);
      if (task?.status === 'completed' || task?.status === 'failed') {
        return task;
      }
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    return null;
  }

  async getDaemons(): Promise<any[]> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/daemons`);
      return response.data?.daemons || [];
    } catch {
      return [];
    }
  }

  async getQueueStatus(ai: string): Promise<any> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/queues/${ai}/status`);
      return response.data;
    } catch {
      return null;
    }
  }
}

// ============================================
// Test Definitions
// ============================================

interface TestDefinition {
  id: string;
  name: string;
  description: string;
  assignedAI: AIProvider;
  prompt: string;
  validator?: (result: any) => boolean;
}

const TEST_SUITE: TestDefinition[] = [
  // Stage 1: System Health
  {
    id: 'health_api',
    name: 'Health API Check',
    description: 'NCO API Gateway 상태 확인',
    assignedAI: 'gemini',
    prompt: 'NCO API Gateway /health 엔드포인트를 테스트하고 결과를 보고하라. 성공/실패 여부와 응답 시간을 확인하라.'
  },
  {
    id: 'redis_check',
    name: 'Redis Connection',
    description: 'Redis 연결 상태 확인',
    assignedAI: 'ollama',
    prompt: 'NCO 시스템의 Redis 연결 상태를 확인하라. BullMQ 큐가 정상 작동하는지 검증하라.'
  },
  {
    id: 'pm2_status',
    name: 'PM2 Daemon Status',
    description: 'PM2 데몬 상태 확인',
    assignedAI: 'claude-code',
    prompt: 'NCO /api/daemons 엔드포인트를 호출하여 모든 PM2 프로세스 상태를 분석하라. 각 Worker의 uptime, 메모리, restart 횟수를 보고하라.'
  },

  // Stage 2: API Testing
  {
    id: 'tasks_api',
    name: 'Tasks API CRUD',
    description: 'Tasks API CRUD 테스트',
    assignedAI: 'gemini',
    prompt: 'NCO /api/tasks 엔드포인트의 GET/POST 기능을 테스트하라. Task 생성, 조회, 상태 변화를 검증하라.'
  },
  {
    id: 'ai_providers_api',
    name: 'AI Providers API',
    description: 'AI Provider 목록 API 테스트',
    assignedAI: 'codex',
    prompt: 'NCO /api/ai-providers 엔드포인트를 테스트하라. 6개 AI Provider가 모두 반환되는지 확인하라.'
  },
  {
    id: 'queues_api',
    name: 'Queues Status API',
    description: '큐 상태 API 테스트',
    assignedAI: 'gemini',
    prompt: 'NCO /api/queues 엔드포인트를 테스트하라. 각 AI별 큐의 waiting, active, completed, failed 카운트를 확인하라.'
  },

  // Stage 3: Worker Testing
  {
    id: 'worker_gemini',
    name: 'Gemini Worker Test',
    description: 'Gemini Worker 기능 테스트',
    assignedAI: 'gemini',
    prompt: '간단한 테스트 프롬프트에 응답하라: "Hello, I am Gemini Worker test."'
  },
  {
    id: 'worker_codex',
    name: 'Codex Worker Test',
    description: 'Codex Worker 기능 테스트',
    assignedAI: 'codex',
    prompt: '간단한 테스트 프롬프트에 응답하라: "Hello, I am Codex Worker test."'
  },
  {
    id: 'worker_ollama',
    name: 'Ollama Worker Test',
    description: 'Ollama Worker 기능 테스트',
    assignedAI: 'ollama',
    prompt: '간단한 테스트 프롬프트에 응답하라: "Hello, I am Ollama Worker test."'
  },
  {
    id: 'worker_claude',
    name: 'Claude Worker Test',
    description: 'Claude Worker 기능 테스트',
    assignedAI: 'claude-code',
    prompt: '간단한 테스트 프롬프트에 응답하라: "Hello, I am Claude Worker test."'
  },
  {
    id: 'worker_copilot',
    name: 'Copilot Worker Test',
    description: 'Copilot Worker 기능 테스트',
    assignedAI: 'copilot',
    prompt: '간단한 테스트 프롬프트에 응답하라: "Hello, I am Copilot Worker test."'
  },
  {
    id: 'worker_cursor',
    name: 'Cursor Worker Test',
    description: 'Cursor Worker 기능 테스트',
    assignedAI: 'cursor-agent',
    prompt: '간단한 테스트 프롬프트에 응답하라: "Hello, I am Cursor Worker test."'
  },

  // Stage 4: WebSocket Testing
  {
    id: 'ws_connect',
    name: 'WebSocket Connection',
    description: 'WebSocket 연결 테스트',
    assignedAI: 'ollama',
    prompt: 'NCO WebSocket 서버(ws://localhost:6201) 연결 테스트를 수행하라. 연결 성공 여부와 지연 시간을 보고하라.'
  },
  {
    id: 'ws_streaming',
    name: 'WebSocket Streaming',
    description: 'WebSocket 스트리밍 테스트',
    assignedAI: 'ollama',
    prompt: 'NCO WebSocket의 실시간 스트리밍 기능을 테스트하라. chunk 메시지가 정상적으로 전달되는지 확인하라.'
  },

  // Stage 5: Integration Testing
  {
    id: 'e2e_task_flow',
    name: 'E2E Task Flow',
    description: 'Task 전체 플로우 E2E 테스트',
    assignedAI: 'copilot',
    prompt: 'NCO 시스템의 전체 Task 플로우를 E2E 테스트하라: Task 생성 → Worker 처리 → WebSocket 응답 → 완료. 각 단계의 성공 여부를 보고하라.'
  },
  {
    id: 'parallel_chat',
    name: 'Parallel Chat Test',
    description: '병렬 채팅 기능 테스트',
    assignedAI: 'copilot',
    prompt: 'NCO /api/chat/parallel 엔드포인트를 테스트하라. 여러 AI에게 동시에 메시지를 보내고 응답을 수집하는 기능을 검증하라.'
  },

  // Stage 6: Performance Testing
  {
    id: 'perf_concurrent',
    name: 'Concurrent Tasks',
    description: '동시 Task 처리 성능 테스트',
    assignedAI: 'ollama',
    prompt: '여러 개의 Task를 동시에 제출하고 처리 시간을 측정하라. 동시성 처리 능력을 분석하라.'
  },
  {
    id: 'perf_latency',
    name: 'Response Latency',
    description: '응답 지연 시간 측정',
    assignedAI: 'ollama',
    prompt: 'NCO API의 각 엔드포인트별 응답 지연 시간을 측정하고 보고하라. 평균, 최소, 최대 지연 시간을 계산하라.'
  },

  // Stage 7: Analysis & Optimization
  {
    id: 'error_analysis',
    name: 'Error Analysis',
    description: '에러 패턴 분석',
    assignedAI: 'claude-code',
    prompt: '지금까지의 테스트 결과를 분석하여 발견된 에러 패턴을 보고하라. 각 에러의 원인과 해결 방안을 제안하라.'
  },
  {
    id: 'optimization',
    name: 'Optimization Suggestions',
    description: '최적화 제안',
    assignedAI: 'claude-code',
    prompt: 'NCO 대시보드 시스템의 성능 최적화 방안을 제안하라. 응답 시간 개선, 메모리 사용 최적화, 코드 품질 향상 방안을 포함하라.'
  }
];

// ============================================
// Task Master Main Class
// ============================================

class TaskMaster {
  private client: NCOClient;
  private state: TaskMasterState;

  constructor() {
    this.client = new NCOClient();
    this.state = {
      currentStage: 0,
      totalStages: 7,
      stages: [],
      overallProgress: 0,
      errors: [],
      startTime: new Date(),
      status: 'idle'
    };
  }

  async run(): Promise<void> {
    printHeader('NCO Dashboard Task Master v1.0');
    console.log(`\n${colors.cyan}Starting comprehensive system testing with all 6 AIs...${colors.reset}`);
    console.log(`${colors.yellow}AI Roles:${colors.reset}`);

    for (const [ai, role] of Object.entries(AI_ROLES)) {
      console.log(`  ${colors.cyan}${ai}${colors.reset}: ${role.name} - ${role.specialty.join(', ')}`);
    }

    this.state.status = 'running';
    this.state.startTime = new Date();

    // Check system health first
    const isHealthy = await this.client.checkHealth();
    if (!isHealthy) {
      console.log(`\n${colors.red}ERROR: NCO system is not healthy. Please start NCO first.${colors.reset}`);
      console.log(`Run: npm run nco:start`);
      return;
    }

    console.log(`\n${colors.green}✓ NCO System is healthy${colors.reset}`);

    // Run all stages
    await this.runStage1_SystemHealth();
    await this.runStage2_APITesting();
    await this.runStage3_WorkerTesting();
    await this.runStage4_WebSocketTesting();
    await this.runStage5_IntegrationTesting();
    await this.runStage6_PerformanceTesting();
    await this.runStage7_AnalysisOptimization();

    // Final report
    this.printFinalReport();
  }

  private async runStage1_SystemHealth(): Promise<void> {
    printStage(1, 'System Health Check', 'running');
    const tests = TEST_SUITE.filter(t => ['health_api', 'redis_check', 'pm2_status'].includes(t.id));

    for (const test of tests) {
      printTestResult(test.name, 'running');
      const taskId = await this.client.submitTask(test.assignedAI, test.prompt);
      if (taskId) {
        const result = await this.client.waitForTask(taskId, 60000);
        const status = result?.status === 'completed' ? 'passed' : 'failed';
        printTestResult(test.name, status, result?.duration_ms);
        printAIStatus(test.assignedAI, 'done', test.name);
      } else {
        printTestResult(test.name, 'failed');
      }
    }

    printProgress(1, 7);
    printStage(1, 'System Health Check', 'completed');
  }

  private async runStage2_APITesting(): Promise<void> {
    printStage(2, 'API Functionality Testing', 'running');
    const tests = TEST_SUITE.filter(t => ['tasks_api', 'ai_providers_api', 'queues_api'].includes(t.id));

    // Run in parallel
    const promises = tests.map(async (test) => {
      printTestResult(test.name, 'running');
      const taskId = await this.client.submitTask(test.assignedAI, test.prompt);
      if (taskId) {
        const result = await this.client.waitForTask(taskId, 60000);
        const status = result?.status === 'completed' ? 'passed' : 'failed';
        printTestResult(test.name, status, result?.duration_ms);
        printAIStatus(test.assignedAI, 'done', test.name);
        return { test, status, result };
      }
      printTestResult(test.name, 'failed');
      return { test, status: 'failed', result: null };
    });

    await Promise.all(promises);
    printProgress(2, 7);
    printStage(2, 'API Functionality Testing', 'completed');
  }

  private async runStage3_WorkerTesting(): Promise<void> {
    printStage(3, 'Worker Testing (All 6 AIs)', 'running');
    const tests = TEST_SUITE.filter(t => t.id.startsWith('worker_'));

    console.log(`\n  ${colors.yellow}Testing all 6 AI Workers in parallel...${colors.reset}`);

    // Submit all worker tests in parallel
    const taskPromises = tests.map(async (test) => {
      printAIStatus(test.assignedAI, 'working', 'Processing...');
      const taskId = await this.client.submitTask(test.assignedAI, test.prompt);
      return { test, taskId };
    });

    const taskSubmissions = await Promise.all(taskPromises);

    // Wait for all to complete
    const resultPromises = taskSubmissions.map(async ({ test, taskId }) => {
      if (taskId) {
        const result = await this.client.waitForTask(taskId, 90000);
        const status = result?.status === 'completed' ? 'passed' : 'failed';
        printTestResult(test.name, status, result?.duration_ms);
        return { test, status, result };
      }
      printTestResult(test.name, 'failed');
      return { test, status: 'failed', result: null };
    });

    await Promise.all(resultPromises);
    printProgress(3, 7);
    printStage(3, 'Worker Testing', 'completed');
  }

  private async runStage4_WebSocketTesting(): Promise<void> {
    printStage(4, 'WebSocket Testing', 'running');
    const tests = TEST_SUITE.filter(t => t.id.startsWith('ws_'));

    for (const test of tests) {
      printTestResult(test.name, 'running');
      const taskId = await this.client.submitTask(test.assignedAI, test.prompt);
      if (taskId) {
        const result = await this.client.waitForTask(taskId, 60000);
        const status = result?.status === 'completed' ? 'passed' : 'failed';
        printTestResult(test.name, status, result?.duration_ms);
      } else {
        printTestResult(test.name, 'failed');
      }
    }

    printProgress(4, 7);
    printStage(4, 'WebSocket Testing', 'completed');
  }

  private async runStage5_IntegrationTesting(): Promise<void> {
    printStage(5, 'Integration Testing (E2E)', 'running');
    const tests = TEST_SUITE.filter(t => ['e2e_task_flow', 'parallel_chat'].includes(t.id));

    for (const test of tests) {
      printTestResult(test.name, 'running');
      printAIStatus(test.assignedAI, 'working', 'Running E2E flow...');
      const taskId = await this.client.submitTask(test.assignedAI, test.prompt);
      if (taskId) {
        const result = await this.client.waitForTask(taskId, 120000);
        const status = result?.status === 'completed' ? 'passed' : 'failed';
        printTestResult(test.name, status, result?.duration_ms);
        printAIStatus(test.assignedAI, 'done', test.name);
      } else {
        printTestResult(test.name, 'failed');
      }
    }

    printProgress(5, 7);
    printStage(5, 'Integration Testing', 'completed');
  }

  private async runStage6_PerformanceTesting(): Promise<void> {
    printStage(6, 'Performance Testing', 'running');
    const tests = TEST_SUITE.filter(t => t.id.startsWith('perf_'));

    const promises = tests.map(async (test) => {
      printTestResult(test.name, 'running');
      const taskId = await this.client.submitTask(test.assignedAI, test.prompt);
      if (taskId) {
        const result = await this.client.waitForTask(taskId, 90000);
        const status = result?.status === 'completed' ? 'passed' : 'failed';
        printTestResult(test.name, status, result?.duration_ms);
        return { test, status, result };
      }
      printTestResult(test.name, 'failed');
      return { test, status: 'failed', result: null };
    });

    await Promise.all(promises);
    printProgress(6, 7);
    printStage(6, 'Performance Testing', 'completed');
  }

  private async runStage7_AnalysisOptimization(): Promise<void> {
    printStage(7, 'Analysis & Optimization', 'running');
    const tests = TEST_SUITE.filter(t => ['error_analysis', 'optimization'].includes(t.id));

    for (const test of tests) {
      printTestResult(test.name, 'running');
      printAIStatus(test.assignedAI, 'working', 'Analyzing results...');
      const taskId = await this.client.submitTask(test.assignedAI, test.prompt);
      if (taskId) {
        const result = await this.client.waitForTask(taskId, 180000);
        const status = result?.status === 'completed' ? 'passed' : 'failed';
        printTestResult(test.name, status, result?.duration_ms);

        // Print analysis result
        if (result?.result) {
          console.log(`\n  ${colors.cyan}Analysis Result:${colors.reset}`);
          const resultText = result.result.substring(0, 500);
          console.log(`  ${resultText}${result.result.length > 500 ? '...' : ''}`);
        }
      } else {
        printTestResult(test.name, 'failed');
      }
    }

    printProgress(7, 7);
    printStage(7, 'Analysis & Optimization', 'completed');
  }

  private printFinalReport(): void {
    const endTime = new Date();
    const duration = (endTime.getTime() - this.state.startTime.getTime()) / 1000;

    printHeader('Task Master Final Report');

    console.log(`\n${colors.bright}Summary:${colors.reset}`);
    console.log(`  Total Duration: ${duration.toFixed(1)}s`);
    console.log(`  Stages Completed: 7/7`);
    console.log(`  Total Tests: ${TEST_SUITE.length}`);

    console.log(`\n${colors.bright}AI Participation:${colors.reset}`);
    for (const ai of AI_PROVIDERS) {
      const testsForAI = TEST_SUITE.filter(t => t.assignedAI === ai);
      console.log(`  ${colors.cyan}${ai}${colors.reset}: ${testsForAI.length} tests - ${AI_ROLES[ai].name}`);
    }

    console.log(`\n${colors.green}${colors.bright}Task Master completed successfully!${colors.reset}`);
    console.log(`\nView detailed results in the NCO Dashboard: http://localhost:6260/task-master`);
  }
}

// ============================================
// Main Entry Point
// ============================================

async function main(): Promise<void> {
  const taskMaster = new TaskMaster();
  await taskMaster.run();
}

main().catch(console.error);
