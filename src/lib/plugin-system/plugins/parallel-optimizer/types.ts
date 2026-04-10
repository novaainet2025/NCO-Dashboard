/**
 * NCO Parallel Optimizer - Type Definitions
 *
 * 병렬 실행 최적화 타입 정의
 *
 * @module plugin-system/plugins/parallel-optimizer/types
 * @version 1.0.0
 */

import type { AIProvider } from '../cli-adapter/types';

// ============================================================================
// Parallel Execution Types
// ============================================================================

/**
 * 병렬 실행 모드
 */
export type ParallelMode =
  | 'concurrent'      // 모든 작업 동시 실행
  | 'batch'           // 배치 단위 실행
  | 'priority'        // 우선순위 기반 실행
  | 'adaptive';       // 시스템 상태 기반 적응형

/**
 * 병렬 작업 상태
 */
export type ParallelTaskStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

/**
 * 병렬 작업 정의
 */
export interface ParallelTask {
  /** 작업 ID */
  id: string;
  /** 작업 이름 */
  name: string;
  /** 실행할 Provider */
  provider: AIProvider;
  /** 프롬프트 */
  prompt: string;
  /** 우선순위 (높을수록 먼저 실행) */
  priority: number;
  /** 의존 작업 ID 목록 */
  dependencies?: string[];
  /** 타임아웃 (ms) */
  timeout?: number;
  /** 재시도 횟수 */
  retries?: number;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * 병렬 작업 결과
 */
export interface ParallelTaskResult {
  /** 작업 ID */
  taskId: string;
  /** 성공 여부 */
  success: boolean;
  /** 응답 */
  response?: string;
  /** 에러 */
  error?: string;
  /** 실행 시간 (ms) */
  executionTime: number;
  /** Provider */
  provider: AIProvider;
  /** 시작 시간 */
  startedAt: string;
  /** 완료 시간 */
  completedAt: string;
  /** 재시도 횟수 */
  retryCount: number;
}

// ============================================================================
// Parallel Executor Types
// ============================================================================

/**
 * 병렬 실행 옵션
 */
export interface ParallelExecutionOptions {
  /** 실행 모드 */
  mode: ParallelMode;
  /** 최대 동시 실행 수 */
  maxConcurrency: number;
  /** 배치 크기 (batch 모드) */
  batchSize?: number;
  /** 배치 간 딜레이 (ms) */
  batchDelay?: number;
  /** 전체 타임아웃 (ms) */
  timeout?: number;
  /** 실패 시 계속 여부 */
  continueOnError?: boolean;
  /** 결과 취합 전략 */
  aggregationStrategy?: AggregationStrategy;
}

/**
 * 결과 취합 전략
 */
export type AggregationStrategy =
  | 'all'           // 모든 결과 반환
  | 'first'         // 첫 번째 성공 결과만
  | 'best'          // 최적 결과 선택
  | 'consensus'     // 합의된 결과
  | 'merge';        // 결과 병합

/**
 * 병렬 실행 결과
 */
export interface ParallelExecutionResult {
  /** 전체 성공 여부 */
  success: boolean;
  /** 개별 결과 목록 */
  results: ParallelTaskResult[];
  /** 성공 작업 수 */
  successCount: number;
  /** 실패 작업 수 */
  failureCount: number;
  /** 전체 실행 시간 (ms) */
  totalExecutionTime: number;
  /** 취합된 결과 (aggregationStrategy에 따라) */
  aggregatedResult?: string;
  /** 메타데이터 */
  metadata?: {
    mode: ParallelMode;
    maxConcurrency: number;
    startedAt: string;
    completedAt: string;
  };
}

// ============================================================================
// Parallel Executor Interface
// ============================================================================

/**
 * 병렬 실행기 인터페이스
 */
export interface IParallelExecutor {
  /**
   * 병렬 실행
   */
  execute(
    tasks: ParallelTask[],
    options?: Partial<ParallelExecutionOptions>
  ): Promise<ParallelExecutionResult>;

  /**
   * 실행 취소
   */
  cancel(): Promise<void>;

  /**
   * 현재 상태
   */
  getStatus(): ParallelExecutorStatus;

  /**
   * 이벤트 구독
   */
  onProgress(handler: (progress: ParallelProgress) => void): () => void;
}

/**
 * 실행기 상태
 */
export interface ParallelExecutorStatus {
  /** 실행 중 여부 */
  isRunning: boolean;
  /** 대기 중 작업 수 */
  pendingCount: number;
  /** 실행 중 작업 수 */
  runningCount: number;
  /** 완료 작업 수 */
  completedCount: number;
  /** 실패 작업 수 */
  failedCount: number;
  /** 시스템 부하 */
  systemLoad?: number;
}

/**
 * 진행 상황
 */
export interface ParallelProgress {
  /** 전체 작업 수 */
  total: number;
  /** 완료 작업 수 */
  completed: number;
  /** 진행률 (0-100) */
  percentage: number;
  /** 현재 실행 중인 작업 ID 목록 */
  runningTasks: string[];
  /** 예상 남은 시간 (ms) */
  estimatedTimeRemaining?: number;
}

// ============================================================================
// Concurrency Manager Types
// ============================================================================

/**
 * 동시성 관리자 인터페이스
 */
export interface IConcurrencyManager {
  /** 동시 실행 제한 획득 */
  acquire(): Promise<() => void>;

  /** 현재 사용 중인 슬롯 수 */
  getActiveCount(): number;

  /** 남은 슬롯 수 */
  getAvailableCount(): number;

  /** 최대 동시성 설정 */
  setMaxConcurrency(max: number): void;
}

/**
 * 동시성 설정
 */
export interface ConcurrencyConfig {
  /** 최대 동시 실행 수 */
  maxConcurrency: number;
  /** 최소 동시 실행 수 */
  minConcurrency: number;
  /** 적응형 조절 활성화 */
  adaptiveEnabled: boolean;
  /** 부하 임계값 (0-1) */
  loadThreshold: number;
}

// ============================================================================
// Rate Limit Aware Types
// ============================================================================

/**
 * Rate Limit 인식 실행 옵션
 */
export interface RateLimitAwareOptions {
  /** Rate limit 확인 활성화 */
  checkRateLimits: boolean;
  /** Rate limit 시 대기 */
  waitOnRateLimit: boolean;
  /** 최대 대기 시간 (ms) */
  maxWaitTime: number;
  /** Provider별 요청 간격 (ms) */
  requestInterval?: Record<AIProvider, number>;
}

/**
 * Provider별 가용성 정보
 */
export interface ProviderAvailability {
  provider: AIProvider;
  available: boolean;
  rateLimited: boolean;
  resetAt?: string;
  queueDepth: number;
}

// ============================================================================
// Events
// ============================================================================

/**
 * 병렬 실행 이벤트
 */
export type ParallelExecutorEvent =
  | { type: 'execution:start'; tasks: ParallelTask[] }
  | { type: 'execution:complete'; result: ParallelExecutionResult }
  | { type: 'task:start'; task: ParallelTask }
  | { type: 'task:complete'; result: ParallelTaskResult }
  | { type: 'task:error'; taskId: string; error: string }
  | { type: 'task:retry'; taskId: string; retryCount: number }
  | { type: 'progress'; progress: ParallelProgress }
  | { type: 'rate_limit'; provider: AIProvider; resetAt?: string };
