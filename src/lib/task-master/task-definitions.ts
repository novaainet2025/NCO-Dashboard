/**
import { Code } from 'lucide-react';

 * Task Master - 테스트 Task 정의
 * 모든 AI와 NCO Dashboard 기능을 테스트하기 위한 Task 목록
 */

import type { TaskDefinition, TaskCategory } from './types';

// ============ Stage 1: API 테스트 ============

const apiTests: TaskDefinition[] = [
  {
    id: 'api-health',
    name: 'API Health Check',
    description: 'NCO Gateway 헬스 체크',
    category: 'api-test',
    assignedAI: 'auto',
    priority: 10,
    timeout: 10000,
    prompt: 'NCO API의 /health 엔드포인트를 확인하고 JSON 응답을 분석해주세요. 상태가 healthy인지 확인하세요.',
  },
  {
    id: 'api-daemons',
    name: 'Daemons API Test',
    description: 'AI 데몬 상태 API 테스트',
    category: 'api-test',
    assignedAI: 'auto',
    priority: 9,
    timeout: 15000,
    prompt: '/api/daemons 엔드포인트를 분석하고, 활성화된 AI 워커 수와 상태를 보고해주세요.',
  },
  {
    id: 'api-tasks',
    name: 'Tasks API Test',
    description: 'Task 목록 API 테스트',
    category: 'api-test',
    assignedAI: 'auto',
    priority: 9,
    timeout: 15000,
    prompt: '/api/tasks 엔드포인트를 테스트하고, 최근 task 수와 완료율을 분석해주세요.',
  },
];

// ============ Stage 2: AI Worker 테스트 ============

const workerTests: TaskDefinition[] = [
  {
    id: 'worker-gemini',
    name: 'Gemini Worker Test',
    description: 'Gemini AI Worker 응답 테스트',
    category: 'worker-test',
    assignedAI: 'gemini',
    priority: 8,
    timeout: 30000,
    retryCount: 2,
    prompt: 'GEMINI_WORKER_TEST: 다음을 출력하세요: "GEMINI_OK_[현재시간]"',
    validator: (result) => result.includes('GEMINI_OK'),
  },
  {
    id: 'worker-ollama',
    name: 'Ollama Worker Test',
    description: 'Ollama AI Worker 응답 테스트',
    category: 'worker-test',
    assignedAI: 'ollama',
    priority: 8,
    timeout: 30000,
    retryCount: 2,
    prompt: 'OLLAMA_WORKER_TEST: 다음을 출력하세요: "OLLAMA_OK"',
    validator: (result) => result.includes('OLLAMA_OK'),
  },
  {
    id: 'worker-claude',
    name: 'Claude Worker Test',
    description: 'Claude AI Worker 응답 테스트',
    category: 'worker-test',
    assignedAI: 'claude-code',
    priority: 8,
    timeout: 30000,
    retryCount: 2,
    prompt: 'CLAUDE_WORKER_TEST: 다음을 출력하세요: "CLAUDE_OK"',
    validator: (result) => result.includes('CLAUDE_OK'),
  },
  {
    id: 'worker-copilot',
    name: 'Copilot Worker Test',
    description: 'Copilot AI Worker 응답 테스트',
    category: 'worker-test',
    assignedAI: 'copilot',
    priority: 8,
    timeout: 30000,
    retryCount: 2,
    prompt: 'COPILOT_WORKER_TEST: 다음을 출력하세요: "COPILOT_OK"',
    validator: (result) => result.includes('COPILOT_OK'),
  },
  {
    id: 'worker-cursor',
    name: 'Cursor Worker Test',
    description: 'Cursor AI Worker 응답 테스트',
    category: 'worker-test',
    assignedAI: 'cursor-agent',
    priority: 8,
    timeout: 30000,
    retryCount: 2,
    prompt: 'CURSOR_WORKER_TEST: 다음을 출력하세요: "CURSOR_OK"',
    validator: (result) => result.includes('CURSOR_OK'),
  },
  {
    id: 'worker-codex',
    name: 'Codex Worker Test',
    description: 'Codex AI Worker 응답 테스트',
    category: 'worker-test',
    assignedAI: 'codex',
    priority: 8,
    timeout: 30000,
    retryCount: 2,
    prompt: 'CODEX_WORKER_TEST: 다음을 출력하세요: "CODEX_OK"',
    validator: (result) => result.includes('CODEX_OK'),
  },
];

// ============ Stage 3: WebSocket 테스트 ============

const websocketTests: TaskDefinition[] = [
  {
    id: 'ws-connection',
    name: 'WebSocket Connection Test',
    description: 'NCO WebSocket 연결 테스트',
    category: 'websocket-test',
    assignedAI: 'claude-code',
    priority: 7,
    timeout: 20000,
    prompt: 'NCO WebSocket 서버(6201)의 연결 상태와 구독 기능을 분석하고 보고해주세요.',
  },
  {
    id: 'ws-streaming',
    name: 'WebSocket Streaming Test',
    description: '실시간 스트리밍 테스트',
    category: 'websocket-test',
    assignedAI: 'cursor-agent',
    priority: 7,
    timeout: 30000,
    prompt: 'WebSocket을 통한 실시간 task 상태 스트리밍이 정상 작동하는지 분석하고 지연 시간을 측정해주세요.',
  },
];

// ============ Stage 4: E2E 테스트 ============

const e2eTests: TaskDefinition[] = [
  {
    id: 'e2e-task-flow',
    name: 'E2E Task Flow Test',
    description: 'Task 제출부터 완료까지 전체 흐름 테스트',
    category: 'e2e-test',
    assignedAI: 'copilot',
    dependencies: ['api-health', 'worker-ollama'],
    priority: 6,
    timeout: 60000,
    prompt: 'Task 제출 → 큐잉 → 처리 → 완료 전체 플로우를 테스트하고 각 단계의 소요 시간을 보고해주세요.',
  },
  {
    id: 'e2e-parallel',
    name: 'E2E Parallel Mode Test',
    description: '병렬 모드 테스트',
    category: 'e2e-test',
    assignedAI: 'gemini',
    dependencies: ['api-tasks'],
    priority: 6,
    timeout: 90000,
    prompt: '여러 AI에게 동시에 task를 보내는 병렬 모드가 정상 작동하는지 테스트하고 결과를 분석해주세요.',
  },
];

// ============ Stage 5: 성능 분석 ============

const performanceTests: TaskDefinition[] = [
  {
    id: 'perf-response-time',
    name: 'Response Time Analysis',
    description: 'AI별 응답 시간 분석',
    category: 'performance',
    assignedAI: 'ollama',
    dependencies: ['worker-gemini', 'worker-ollama', 'worker-claude', 'worker-copilot', 'worker-cursor'],
    priority: 5,
    timeout: 30000,
    prompt: '각 AI Worker의 평균 응답 시간을 분석하고, 가장 빠른 AI와 느린 AI를 비교해주세요. 최적화 제안도 포함해주세요.',
  },
  {
    id: 'perf-throughput',
    name: 'Throughput Analysis',
    description: '시스템 처리량 분석',
    category: 'performance',
    assignedAI: 'claude-code',
    priority: 5,
    timeout: 30000,
    prompt: 'NCO 시스템의 초당 처리량(TPS)을 분석하고, 병목 지점을 식별해주세요.',
  },
];

// ============ Stage 6: 에러 분석 ============

const errorAnalysis: TaskDefinition[] = [
  {
    id: 'error-pattern',
    name: 'Error Pattern Analysis',
    description: '에러 패턴 분석 및 분류',
    category: 'error-analysis',
    assignedAI: 'claude-code',
    priority: 4,
    timeout: 60000,
    prompt: '최근 발생한 에러들을 분석하고, 에러 유형별로 분류해주세요. Rate limit, timeout, parsing 에러 등을 구분하고 해결책을 제시해주세요.',
  },
  {
    id: 'error-recovery',
    name: 'Error Recovery Test',
    description: '에러 복구 메커니즘 테스트',
    category: 'error-analysis',
    assignedAI: 'cursor-agent',
    priority: 4,
    timeout: 45000,
    prompt: '에러 발생 시 자동 재시도 및 폴백 메커니즘이 정상 작동하는지 테스트하고 보고해주세요.',
  },
];

// ============ Stage 7: 코드 리뷰 ============

const codeReview: TaskDefinition[] = [
  {
    id: 'review-api-gateway',
    name: 'API Gateway Code Review',
    description: 'API Gateway 코드 리뷰',
    category: 'code-review',
    assignedAI: ['claude-code', 'cursor-agent'],
    priority: 3,
    timeout: 120000,
    prompt: 'NCO API Gateway 코드를 리뷰하고, 보안 취약점, 성능 이슈, 코드 품질 문제를 보고해주세요. 심각도별로 분류해주세요.',
  },
  {
    id: 'review-worker',
    name: 'Worker Code Review',
    description: 'AI Worker 코드 리뷰',
    category: 'code-review',
    assignedAI: ['claude-code', 'copilot'],
    priority: 3,
    timeout: 120000,
    prompt: 'NCO Worker 코드를 리뷰하고, 에러 처리, 타임아웃 처리, 리소스 관리 측면에서 개선점을 보고해주세요.',
  },
];

// ============ Stage 8: 최적화 제안 ============

const optimization: TaskDefinition[] = [
  {
    id: 'opt-suggestions',
    name: 'Optimization Suggestions',
    description: '전체 시스템 최적화 제안',
    category: 'optimization',
    assignedAI: ['claude-code', 'cursor-agent', 'copilot'],
    dependencies: ['perf-response-time', 'perf-throughput', 'error-pattern'],
    priority: 2,
    timeout: 180000,
    prompt: '지금까지의 테스트 결과를 바탕으로 NCO 시스템의 전체적인 최적화 방안을 제안해주세요. 우선순위별로 정리하고, 예상 효과도 포함해주세요.',
  },
];

// ============ Stage 9: 통합 테스트 ============

const integrationTests: TaskDefinition[] = [
  {
    id: 'int-dashboard',
    name: 'Dashboard Integration Test',
    description: 'Dashboard와 NCO 통합 테스트',
    category: 'integration',
    assignedAI: 'cursor-agent',
    dependencies: ['api-health', 'ws-connection'],
    priority: 6,
    timeout: 60000,
    prompt: 'NCO Dashboard가 백엔드 API 및 WebSocket과 올바르게 통합되어 있는지 테스트하고 보고해주세요.',
  },
];

// ============ 모든 Task 정의 Export ============

export const ALL_TASKS: TaskDefinition[] = [
  ...apiTests,
  ...workerTests,
  ...websocketTests,
  ...e2eTests,
  ...performanceTests,
  ...errorAnalysis,
  ...codeReview,
  ...optimization,
  ...integrationTests,
];

export const TASKS_BY_CATEGORY: Record<TaskCategory, TaskDefinition[]> = {
  'api-test': apiTests,
  'worker-test': workerTests,
  'websocket-test': websocketTests,
  'e2e-test': e2eTests,
  'performance': performanceTests,
  'error-analysis': errorAnalysis,
  'code-review': codeReview,
  'optimization': optimization,
  'integration': integrationTests,
};

export const getTaskById = (id: string): TaskDefinition | undefined => {
  return ALL_TASKS.find(t => t.id === id);
};

export const getTasksByCategory = (category: TaskCategory): TaskDefinition[] => {
  return ALL_TASKS.filter(t => t.category === category);
};
