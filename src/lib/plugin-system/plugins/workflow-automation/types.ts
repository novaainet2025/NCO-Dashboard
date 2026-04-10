/**
 * NCO Workflow Automation - Type Definitions
 *
 * Discussion ↔ Plan ↔ Kanban 워크플로우 자동화
 *
 * @module plugin-system/plugins/workflow-automation/types
 * @version 1.0.0
 */

import type { AIProvider } from '../cli-adapter/types';

// ============================================================================
// Workflow Types
// ============================================================================

/**
 * 워크플로우 상태
 */
export type WorkflowStatus =
  | 'draft'
  | 'pending'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

/**
 * 워크플로우 트리거 타입
 */
export type WorkflowTrigger =
  | 'manual'           // 수동 실행
  | 'discussion_complete'  // 토론 완료 시
  | 'plan_approved'    // 계획 승인 시
  | 'task_complete'    // 작업 완료 시
  | 'scheduled'        // 예약 실행
  | 'webhook'          // 외부 웹훅
  | 'event';           // 이벤트 기반

/**
 * 워크플로우 정의
 */
export interface WorkflowDefinition {
  /** 워크플로우 ID */
  id: string;
  /** 워크플로우 이름 */
  name: string;
  /** 설명 */
  description?: string;
  /** 버전 */
  version: string;
  /** 트리거 설정 */
  triggers: WorkflowTriggerConfig[];
  /** 단계 목록 */
  steps: WorkflowStep[];
  /** 전역 설정 */
  settings?: WorkflowSettings;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * 워크플로우 트리거 설정
 */
export interface WorkflowTriggerConfig {
  /** 트리거 타입 */
  type: WorkflowTrigger;
  /** 트리거 조건 */
  condition?: string;
  /** 트리거 설정 */
  config?: Record<string, unknown>;
}

/**
 * 워크플로우 설정
 */
export interface WorkflowSettings {
  /** 타임아웃 (ms) */
  timeout?: number;
  /** 재시도 횟수 */
  retries?: number;
  /** 실패 시 계속 */
  continueOnError?: boolean;
  /** 병렬 실행 허용 */
  allowParallel?: boolean;
  /** 중복 실행 방지 */
  preventDuplicates?: boolean;
  /** 잠금 타임아웃 (ms) */
  lockTimeout?: number;
}

// ============================================================================
// Workflow Step Types
// ============================================================================

/**
 * 워크플로우 단계 타입
 */
export type WorkflowStepType =
  | 'discussion'      // 토론 생성/진행
  | 'plan'            // 계획 생성/관리
  | 'task'            // 칸반 태스크 생성/실행
  | 'ai_execute'      // AI 작업 실행
  | 'condition'       // 조건 분기
  | 'parallel'        // 병렬 실행
  | 'wait'            // 대기
  | 'notify'          // 알림
  | 'custom';         // 커스텀 액션

/**
 * 워크플로우 단계
 */
export interface WorkflowStep {
  /** 단계 ID */
  id: string;
  /** 단계 이름 */
  name: string;
  /** 단계 타입 */
  type: WorkflowStepType;
  /** 단계 설정 */
  config: WorkflowStepConfig;
  /** 다음 단계 ID (조건부 가능) */
  next?: string | WorkflowStepCondition[];
  /** 실패 시 이동할 단계 */
  onError?: string;
  /** 재시도 설정 */
  retry?: {
    maxAttempts: number;
    delay: number;
    backoff?: 'linear' | 'exponential';
  };
}

/**
 * 단계별 설정
 */
export type WorkflowStepConfig =
  | DiscussionStepConfig
  | PlanStepConfig
  | TaskStepConfig
  | AIExecuteStepConfig
  | ConditionStepConfig
  | ParallelStepConfig
  | WaitStepConfig
  | NotifyStepConfig
  | CustomStepConfig;

/**
 * 토론 단계 설정
 */
export interface DiscussionStepConfig {
  type: 'discussion';
  /** 토론 주제 (템플릿 지원) */
  topic: string;
  /** 참여 AI 목록 */
  participants: AIProvider[];
  /** 토론 모드 */
  mode: 'discussion' | 'consensus' | 'parallel';
  /** 라운드 수 */
  rounds?: number;
  /** 실시간 여부 */
  realtime?: boolean;
}

/**
 * 계획 단계 설정
 */
export interface PlanStepConfig {
  type: 'plan';
  /** 계획 생성 또는 업데이트 */
  action: 'create' | 'update' | 'approve' | 'archive';
  /** 계획 데이터 (템플릿 지원) */
  planData?: {
    title?: string;
    spec?: string;
    skills?: string;
    aiPlan?: string;
    taskPlan?: string;
  };
  /** 토론 결과 참조 */
  fromDiscussion?: boolean;
}

/**
 * 태스크 단계 설정
 */
export interface TaskStepConfig {
  type: 'task';
  /** 태스크 액션 */
  action: 'create' | 'update' | 'execute' | 'complete';
  /** 태스크 데이터 */
  taskData?: {
    title?: string;
    description?: string;
    assignedTo?: AIProvider;
    priority?: number;
  };
  /** 계획에서 태스크 생성 */
  fromPlan?: boolean;
  /** 일괄 생성 여부 */
  batch?: boolean;
}

/**
 * AI 실행 단계 설정
 */
export interface AIExecuteStepConfig {
  type: 'ai_execute';
  /** 실행할 Provider */
  provider: AIProvider | 'auto';
  /** 프롬프트 (템플릿 지원) */
  prompt: string;
  /** 스트리밍 여부 */
  streaming?: boolean;
  /** 타임아웃 */
  timeout?: number;
}

/**
 * 조건 단계 설정
 */
export interface ConditionStepConfig {
  type: 'condition';
  /** 조건식 (JavaScript 표현식) */
  expression: string;
  /** 참일 때 다음 단계 */
  onTrue: string;
  /** 거짓일 때 다음 단계 */
  onFalse: string;
}

/**
 * 병렬 단계 설정
 */
export interface ParallelStepConfig {
  type: 'parallel';
  /** 병렬로 실행할 단계 ID 목록 */
  branches: string[];
  /** 완료 조건 */
  waitFor: 'all' | 'any' | 'first';
}

/**
 * 대기 단계 설정
 */
export interface WaitStepConfig {
  type: 'wait';
  /** 대기 시간 (ms) 또는 이벤트 */
  duration?: number;
  /** 대기 이벤트 */
  event?: string;
  /** 타임아웃 */
  timeout?: number;
}

/**
 * 알림 단계 설정
 */
export interface NotifyStepConfig {
  type: 'notify';
  /** 알림 채널 */
  channel: 'console' | 'event' | 'webhook';
  /** 메시지 (템플릿 지원) */
  message: string;
  /** 웹훅 URL (webhook 채널) */
  webhookUrl?: string;
}

/**
 * 커스텀 단계 설정
 */
export interface CustomStepConfig {
  type: 'custom';
  /** 커스텀 핸들러 ID */
  handlerId: string;
  /** 커스텀 설정 */
  params?: Record<string, unknown>;
}

/**
 * 단계 조건 분기
 */
export interface WorkflowStepCondition {
  /** 조건식 */
  condition: string;
  /** 다음 단계 */
  next: string;
}

// ============================================================================
// Workflow Execution Types
// ============================================================================

/**
 * 워크플로우 실행 인스턴스
 */
export interface WorkflowInstance {
  /** 인스턴스 ID */
  id: string;
  /** 워크플로우 정의 ID */
  workflowId: string;
  /** 워크플로우 버전 */
  version: string;
  /** 상태 */
  status: WorkflowStatus;
  /** 현재 단계 ID */
  currentStepId?: string;
  /** 실행 컨텍스트 */
  context: WorkflowContext;
  /** 단계별 결과 */
  stepResults: Map<string, WorkflowStepResult>;
  /** 시작 시간 */
  startedAt: string;
  /** 완료 시간 */
  completedAt?: string;
  /** 에러 */
  error?: string;
}

/**
 * 워크플로우 컨텍스트
 */
export interface WorkflowContext {
  /** 워크스페이스 */
  workspace: string;
  /** 세션 ID */
  sessionId?: string;
  /** 트리거 데이터 */
  triggerData?: Record<string, unknown>;
  /** 변수 */
  variables: Record<string, unknown>;
  /** 토론 결과 */
  discussionResult?: {
    id: string;
    topic: string;
    summary: string;
    messages: unknown[];
  };
  /** 계획 데이터 */
  planData?: {
    id: string;
    title: string;
    phases: unknown[];
  };
  /** 태스크 목록 */
  tasks?: Array<{
    id: string;
    title: string;
    status: string;
  }>;
}

/**
 * 단계 실행 결과
 */
export interface WorkflowStepResult {
  /** 단계 ID */
  stepId: string;
  /** 성공 여부 */
  success: boolean;
  /** 출력 데이터 */
  output?: unknown;
  /** 에러 */
  error?: string;
  /** 실행 시간 (ms) */
  executionTime: number;
  /** 시작 시간 */
  startedAt: string;
  /** 완료 시간 */
  completedAt: string;
  /** 재시도 횟수 */
  retryCount: number;
}

// ============================================================================
// Workflow Manager Interface
// ============================================================================

/**
 * 워크플로우 관리자 인터페이스
 */
export interface IWorkflowManager {
  /** 워크플로우 등록 */
  register(definition: WorkflowDefinition): void;

  /** 워크플로우 해제 */
  unregister(workflowId: string): void;

  /** 워크플로우 실행 */
  execute(
    workflowId: string,
    context?: Partial<WorkflowContext>
  ): Promise<WorkflowInstance>;

  /** 실행 일시정지 */
  pause(instanceId: string): Promise<void>;

  /** 실행 재개 */
  resume(instanceId: string): Promise<void>;

  /** 실행 취소 */
  cancel(instanceId: string): Promise<void>;

  /** 인스턴스 조회 */
  getInstance(instanceId: string): WorkflowInstance | undefined;

  /** 실행 중인 인스턴스 목록 */
  getRunningInstances(): WorkflowInstance[];

  /** 이벤트 구독 */
  onEvent(handler: (event: WorkflowEvent) => void): () => void;
}

// ============================================================================
// Events
// ============================================================================

/**
 * 워크플로우 이벤트
 */
export type WorkflowEvent =
  | { type: 'workflow:registered'; workflowId: string }
  | { type: 'workflow:start'; instanceId: string; workflowId: string }
  | { type: 'workflow:complete'; instanceId: string; success: boolean }
  | { type: 'workflow:error'; instanceId: string; error: string }
  | { type: 'workflow:paused'; instanceId: string }
  | { type: 'workflow:resumed'; instanceId: string }
  | { type: 'workflow:cancelled'; instanceId: string }
  | { type: 'step:start'; instanceId: string; stepId: string }
  | { type: 'step:complete'; instanceId: string; stepId: string; success: boolean }
  | { type: 'step:error'; instanceId: string; stepId: string; error: string }
  | { type: 'step:retry'; instanceId: string; stepId: string; retryCount: number };

// ============================================================================
// Built-in Workflow Templates
// ============================================================================

/**
 * 기본 워크플로우 템플릿
 */
export const WORKFLOW_TEMPLATES = {
  /** 토론 → 계획 → 칸반 전체 흐름 */
  DISCUSSION_TO_KANBAN: 'discussion-to-kanban',
  /** 계획 승인 후 태스크 생성 */
  PLAN_TO_TASKS: 'plan-to-tasks',
  /** 자동 코드 리뷰 */
  AUTO_CODE_REVIEW: 'auto-code-review',
  /** 버그 자동 수정 */
  AUTO_BUG_FIX: 'auto-bug-fix',
} as const;

export type WorkflowTemplate = (typeof WORKFLOW_TEMPLATES)[keyof typeof WORKFLOW_TEMPLATES];
