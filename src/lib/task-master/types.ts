/**
 * Task Master Types
 * NCO Dashboard 전체 기능 테스트 및 AI 협업 시스템
 */

import type { AIProvider } from '../nco-client';
export type { AIProvider };

// ============ Task Types ============

export type TaskPhase =
  | 'pending'      // 대기 중
  | 'running'      // 실행 중
  | 'completed'    // 완료
  | 'failed'       // 실패
  | 'skipped';     // 건너뜀

export type TaskCategory =
  | 'api-test'        // API 테스트
  | 'worker-test'     // AI Worker 테스트
  | 'websocket-test'  // WebSocket 테스트
  | 'e2e-test'        // E2E 테스트
  | 'performance'     // 성능 분석
  | 'error-analysis'  // 에러 분석
  | 'code-review'     // 코드 리뷰
  | 'optimization'    // 최적화 제안
  | 'integration';    // 통합 테스트

export interface TaskDefinition {
  id: string;
  name: string;
  description: string;
  category: TaskCategory;
  assignedAI: AIProvider | AIProvider[] | 'auto';
  dependencies?: string[];  // 의존성 task IDs
  priority: number;         // 1-10, 높을수록 먼저 실행
  timeout?: number;         // ms
  retryCount?: number;
  prompt: string;           // AI에게 보낼 프롬프트
  validator?: (result: string) => boolean;  // 결과 검증
}

export interface TaskResult {
  taskId: string;
  phase: TaskPhase;
  ai: AIProvider;
  startTime: number;
  endTime?: number;
  duration?: number;
  result?: string;
  error?: string;
  retryCount: number;
  metadata?: Record<string, unknown>;
}

// ============ Pipeline Types ============

export type PipelineStage =
  | 'init'           // 초기화
  | 'api-testing'    // API 테스트
  | 'worker-testing' // Worker 테스트
  | 'integration'    // 통합 테스트
  | 'analysis'       // 분석
  | 'review'         // 리뷰
  | 'optimization'   // 최적화
  | 'report'         // 리포트 생성
  | 'complete';      // 완료

export interface PipelineConfig {
  id: string;
  name: string;
  stages: PipelineStage[];
  autoProgress: boolean;     // 자동 진행 여부
  stopOnError: boolean;      // 에러 시 중단
  parallelTasks: boolean;    // 병렬 실행 허용
  maxConcurrent: number;     // 최대 동시 실행 수
}

export interface PipelineState {
  id: string;
  config: PipelineConfig;
  currentStage: PipelineStage;
  stageProgress: Record<PipelineStage, number>;  // 0-100
  tasks: Map<string, TaskResult>;
  startTime: number;
  endTime?: number;
  status: 'idle' | 'running' | 'paused' | 'completed' | 'failed';
  errors: TaskError[];
}

// ============ AI Assignment Types ============

export interface AICapability {
  ai: AIProvider;
  strengths: TaskCategory[];
  availability: boolean;
  currentLoad: number;       // 0-100
  avgResponseTime: number;   // ms
  successRate: number;       // 0-1
}

export interface AIAssignment {
  taskId: string;
  primaryAI: AIProvider;
  fallbackAI?: AIProvider;
  mode: 'single' | 'parallel' | 'consensus';
}

// ============ Event Types ============

export type TaskMasterEventType =
  | 'pipeline:start'
  | 'pipeline:stage-change'
  | 'pipeline:complete'
  | 'pipeline:error'
  | 'task:start'
  | 'task:progress'
  | 'task:complete'
  | 'task:error'
  | 'ai:assigned'
  | 'ai:response'
  | 'ai:error';

export interface TaskMasterEvent {
  type: TaskMasterEventType;
  timestamp: number;
  data: {
    pipelineId?: string;
    stage?: PipelineStage;
    taskId?: string;
    ai?: AIProvider;
    progress?: number;
    result?: string;
    error?: string;
  };
}

// ============ Error Types ============

export interface TaskError {
  taskId: string;
  ai: AIProvider;
  code: string;
  message: string;
  timestamp: number;
  recoverable: boolean;
  autoFixed?: boolean;
  fixApplied?: string;
}

// ============ Report Types ============

export interface TaskMasterReport {
  pipelineId: string;
  startTime: number;
  endTime: number;
  duration: number;
  summary: {
    totalTasks: number;
    completed: number;
    failed: number;
    skipped: number;
    successRate: number;
  };
  aiStats: Record<AIProvider, {
    tasksAssigned: number;
    tasksCompleted: number;
    avgResponseTime: number;
    errors: number;
  }>;
  categoryStats: Record<TaskCategory, {
    total: number;
    passed: number;
    failed: number;
  }>;
  errors: TaskError[];
  recommendations: string[];
  visualData: {
    progressTimeline: Array<{ time: number; progress: number }>;
    aiWorkload: Record<AIProvider, number>;
    stageResults: Record<PipelineStage, 'passed' | 'failed' | 'skipped'>;
  };
}

// ============ Dashboard Types ============

export interface TaskMasterDashboardState {
  pipeline: PipelineState | null;
  events: TaskMasterEvent[];
  report: TaskMasterReport | null;
  isRunning: boolean;
  selectedTask: string | null;
  filter: {
    category?: TaskCategory;
    ai?: AIProvider;
    status?: TaskPhase;
  };
}
