/**
 * UnifiedTask - Task Master와 Kanban 완전 통합 타입
 *
 * 설계 원칙:
 * - Kanban UI의 단순성 유지
 * - TaskMaster의 세분화된 상태 지원
 * - 다중 AI 병렬 실행 지원
 * - 의존성 그래프 표현 가능
 * - SQLite 영속성
 *
 * @created 2026-01-15
 * @discussion session-mkf6i7ec-facm34b4z
 */

import type { AIProvider } from './ai-provider';

// ============ Status Types ============

/**
 * 통합 상태 타입 - 모든 시스템의 상태를 포함
 */
export type UnifiedTaskStatus =
  // Core states (모든 시스템 공통)
  | 'pending'       // 대기
  | 'in_progress'   // 실행 중 (Kanban 호환)
  | 'running'       // 실행 중 (TaskMaster 호환)
  | 'completed'     // 완료
  | 'failed'        // 실패
  | 'skipped'       // 건너뜀
  // Extended states (TaskMaster 호환)
  | 'analyzing'     // 분석 중
  | 'decomposing'   // 분해 중
  | 'partial'       // 부분 완료
  | 'retry'         // 재시도 대기
  | 'success'       // 성공 (TaskMaster)
  // UI states (Kanban 호환)
  | 'blocked'       // 차단됨
  | 'delegated';    // 위임됨 (TaskMaster)

/** Kanban 호환 상태 (4개) */
export type KanbanStatus = 'pending' | 'in_progress' | 'blocked' | 'completed';

/** TaskMaster 호환 상태 (8개) */
export type TaskMasterStatus =
  | 'pending' | 'analyzing' | 'decomposing' | 'running'
  | 'success' | 'partial' | 'failed' | 'retry';

// ============ Execution Types ============

/**
 * 실행 모드 - AI 할당 및 실행 방식
 */
export type ExecutionMode =
  | 'single'        // 단일 AI
  | 'parallel'      // 다중 AI 동시 실행
  | 'round-robin'   // 순환 분배
  | 'consensus'     // 합의 기반
  | 'sequential'    // 순차 실행
  | 'hierarchical'; // 계층적 (TaskMaster Subtask 스타일)

/**
 * 우선순위 레벨
 */
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

// ============ Core UnifiedTask ============

/**
 * 통합 태스크 인터페이스
 * Kanban + TaskMaster + Engine 모든 필드 통합
 */
export interface UnifiedTask {
  // === Identity ===
  id: string;
  title: string;
  description: string;

  // === Status & Progress ===
  status: UnifiedTaskStatus;
  progress?: number;          // 0-100%

  // === AI Execution ===
  assignedTo?: AIProvider;              // Primary AI
  assignedAIs?: AIProvider[];           // All assigned AIs for parallel
  executionMode?: ExecutionMode;        // How to execute

  // === Results ===
  result?: string;                      // Response/output
  error?: string;                       // Error message

  // === Timestamps ===
  createdAt: string;                    // ISO 8601
  updatedAt?: string;
  startedAt?: string;
  completedAt?: string;

  // === Organization ===
  priority?: TaskPriority;
  workspace?: string;
  tags?: string[];

  // === Dependencies ===
  parentId?: string;                    // Parent task ID (hierarchy)
  dependencies?: string[];              // Task IDs this depends on
  dependents?: string[];                // Task IDs that depend on this

  // === TaskMaster Extensions ===
  projectId?: string;                   // Project reference
  delegationHistory?: DelegationRecord[];
  currentPhase?: number;
  totalPhases?: number;
  complexity?: number;                  // 1-10

  // === Kanban Extensions ===
  checklist?: ChecklistItem[];
  prompt?: string;                      // Original prompt
  taskName?: string;                    // Display name
  workItemId?: string;                  // Link to WorkItem

  // === Metadata ===
  metadata?: Record<string, unknown>;
  source?: 'kanban' | 'taskmaster' | 'api' | 'fallback';
}

// ============ Supporting Types ============

/**
 * 위임 기록
 */
export interface DelegationRecord {
  id: string;
  from: AIProvider;
  to: AIProvider;
  reason: string;
  timestamp: string;
  status: 'pending' | 'accepted' | 'rejected';
}

/**
 * 체크리스트 아이템
 */
export interface ChecklistItem {
  id: string;
  content: string;
  completed: boolean;
  assignedTo?: AIProvider;
}

/**
 * Subtask 정의 (TaskMaster 호환)
 */
export interface UnifiedSubtask {
  id: string;
  parentTaskId: string;
  action: string;
  description?: string;
  status: UnifiedTaskStatus;
  assignedTo: AIProvider;

  // Dependency tracking
  dependsOn?: string[];
  optional?: boolean;

  // Results
  result?: string;
  error?: string;

  // Execution
  startedAt?: string;
  completedAt?: string;
  duration?: number;  // ms
}

/**
 * Subtask를 포함한 UnifiedTask
 */
export interface UnifiedTaskWithSubtasks extends UnifiedTask {
  subtasks?: UnifiedSubtask[];
}

// ============ Filter Types ============

/**
 * 태스크 필터 옵션
 */
export interface UnifiedTaskFilter {
  status?: UnifiedTaskStatus[];
  ai?: AIProvider[];
  workspace?: string;
  projectId?: string;
  search?: string;
  priority?: TaskPriority[];
  tags?: string[];
  dateRange?: {
    start?: string;
    end?: string;
  };
  hasError?: boolean;
  hasDependencies?: boolean;
}

// ============ Database Record ============

/**
 * SQLite 데이터베이스 레코드 형식
 */
export interface UnifiedTaskRecord {
  id: string;
  ai: string;                    // Primary assignedTo
  title: string;
  prompt: string;                // description
  response: string;              // result
  error: string;
  status: string;                // UnifiedTaskStatus
  priority: string;
  workspace: string;

  // JSON 필드
  assignedAIs?: string;          // JSON array
  dependencies?: string;         // JSON array
  executionMode?: string;
  metadata?: string;             // JSON
  tags?: string;                 // JSON array
  delegationHistory?: string;    // JSON array
  checklist?: string;            // JSON array

  // Timestamps
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  updatedAt?: string;

  // Execution tracking
  retryCount?: number;
  duration?: number;

  // Hierarchy
  parentId?: string;
  projectId?: string;
  currentPhase?: number;
  totalPhases?: number;
}

// ============ Status Mapping Functions ============

/**
 * 상태 정규화 - 모든 상태를 UnifiedTaskStatus로 변환
 */
export function normalizeStatus(status?: string): UnifiedTaskStatus {
  if (!status) return 'pending';

  const normalized = status.toLowerCase().replace(/-/g, '_');

  const statusMap: Record<string, UnifiedTaskStatus> = {
    // Kanban mappings
    'pending': 'pending',
    'in_progress': 'in_progress',
    'inprogress': 'in_progress',
    'blocked': 'blocked',
    'completed': 'completed',
    'done': 'completed',

    // TaskMaster mappings
    'analyzing': 'analyzing',
    'decomposing': 'decomposing',
    'running': 'running',
    'success': 'success',
    'partial': 'partial',
    'failed': 'failed',
    'retry': 'retry',
    'delegated': 'delegated',

    // Engine mappings
    'skipped': 'skipped',
  };

  return statusMap[normalized] || 'pending';
}

/**
 * UnifiedTaskStatus → KanbanStatus 변환
 */
export function toKanbanStatus(status: UnifiedTaskStatus): KanbanStatus {
  const map: Record<UnifiedTaskStatus, KanbanStatus> = {
    'pending': 'pending',
    'in_progress': 'in_progress',
    'running': 'in_progress',
    'analyzing': 'in_progress',
    'decomposing': 'in_progress',
    'completed': 'completed',
    'success': 'completed',
    'partial': 'completed',
    'skipped': 'completed',
    'failed': 'blocked',
    'blocked': 'blocked',
    'retry': 'blocked',
    'delegated': 'in_progress',
  };
  return map[status] || 'pending';
}

/**
 * KanbanStatus → UnifiedTaskStatus 변환
 */
export function fromKanbanStatus(status: KanbanStatus): UnifiedTaskStatus {
  const map: Record<KanbanStatus, UnifiedTaskStatus> = {
    'pending': 'pending',
    'in_progress': 'in_progress',
    'blocked': 'blocked',
    'completed': 'completed',
  };
  return map[status] || 'pending';
}

/**
 * UnifiedTaskStatus → TaskMasterStatus 변환
 */
export function toTaskMasterStatus(status: UnifiedTaskStatus): TaskMasterStatus {
  const map: Record<UnifiedTaskStatus, TaskMasterStatus> = {
    'pending': 'pending',
    'in_progress': 'running',
    'running': 'running',
    'analyzing': 'analyzing',
    'decomposing': 'decomposing',
    'completed': 'success',
    'success': 'success',
    'partial': 'partial',
    'skipped': 'success',
    'failed': 'failed',
    'blocked': 'failed',
    'retry': 'retry',
    'delegated': 'running',
  };
  return map[status] || 'pending';
}

// ============ Adapter Interfaces ============

/**
 * Kanban 어댑터 인터페이스
 */
export interface KanbanAdapter {
  toKanbanTask(unified: UnifiedTask): KanbanTaskCompat;
  fromKanbanTask(kanban: KanbanTaskCompat): UnifiedTask;
}

/**
 * TaskMaster 어댑터 인터페이스
 */
export interface TaskMasterAdapter {
  toTaskMasterTask(unified: UnifiedTask): TaskMasterTaskCompat;
  fromTaskMasterTask(taskMaster: TaskMasterTaskCompat): UnifiedTask;
}

/**
 * Database 어댑터 인터페이스
 */
export interface DatabaseAdapter {
  toRecord(unified: UnifiedTask): UnifiedTaskRecord;
  fromRecord(record: UnifiedTaskRecord): UnifiedTask;
}

// ============ Compatibility Types ============

/**
 * Kanban Task 호환 타입 (기존 코드와의 호환성)
 */
export interface KanbanTaskCompat {
  id: string;
  title: string;
  description?: string;
  status: KanbanStatus;
  assignedTo?: AIProvider;
  assignedAIs?: AIProvider[];
  executionMode?: ExecutionMode;
  workspace?: string;
  progress?: number;
  priority?: TaskPriority;
  createdAt: string;
  updatedAt?: string;
  taskName?: string;
  prompt?: string;
  result?: string;
  error?: string;
  metadata?: Record<string, unknown>;
  checklist?: ChecklistItem[];
  parentId?: string;
  dependents?: string[];
  dependencies?: string[];
  tags?: string[];
  source?: string;
  workItemId?: string;
}

/**
 * TaskMaster Task 호환 타입 (기존 코드와의 호환성)
 */
export interface TaskMasterTaskCompat {
  id: string;
  title: string;
  description: string;
  status: TaskMasterStatus;
  priority: 'high' | 'medium' | 'low';
  complexity: number;
  assignedAI: string;
  subtasks: UnifiedSubtask[];
  currentPhase: number;
  totalPhases: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  executionTime?: number;
  originalPrompt: string;
  result?: string;
  error?: string;
  projectId?: string;
}

// ============ Utility Functions ============

/**
 * 빈 UnifiedTask 생성
 */
export function createEmptyTask(partial?: Partial<UnifiedTask>): UnifiedTask {
  return {
    id: partial?.id || `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    title: partial?.title || '',
    description: partial?.description || '',
    status: partial?.status || 'pending',
    createdAt: partial?.createdAt || new Date().toISOString(),
    workspace: partial?.workspace || 'NCO-Dashboard',
    source: partial?.source || 'api',
    ...partial,
  };
}

/**
 * 태스크 ID 생성
 */
export function generateTaskId(prefix: string = 'task'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 상태가 완료 상태인지 확인
 */
export function isCompletedStatus(status: UnifiedTaskStatus): boolean {
  return ['completed', 'success', 'partial', 'skipped'].includes(status);
}

/**
 * 상태가 진행 중 상태인지 확인
 */
export function isInProgressStatus(status: UnifiedTaskStatus): boolean {
  return ['in_progress', 'running', 'analyzing', 'decomposing', 'delegated'].includes(status);
}

/**
 * 상태가 오류 상태인지 확인
 */
export function isErrorStatus(status: UnifiedTaskStatus): boolean {
  return ['failed', 'blocked', 'retry'].includes(status);
}

/**
 * 태스크가 실행 가능한지 확인
 */
export function canExecuteTask(task: UnifiedTask, allTasks: UnifiedTask[]): boolean {
  // 이미 진행 중이거나 완료된 경우
  if (isInProgressStatus(task.status) || isCompletedStatus(task.status)) {
    return false;
  }

  // 의존성이 없으면 실행 가능
  if (!task.dependencies || task.dependencies.length === 0) {
    return true;
  }

  // 모든 의존성이 완료되었는지 확인
  return task.dependencies.every(depId => {
    const depTask = allTasks.find(t => t.id === depId);
    return depTask && isCompletedStatus(depTask.status);
  });
}

/**
 * 태스크를 Kanban 그룹으로 분류
 */
export function groupTasksByKanbanStatus(tasks: UnifiedTask[]): Record<KanbanStatus, UnifiedTask[]> {
  const groups: Record<KanbanStatus, UnifiedTask[]> = {
    pending: [],
    in_progress: [],
    blocked: [],
    completed: [],
  };

  tasks.forEach(task => {
    const kanbanStatus = toKanbanStatus(task.status);
    groups[kanbanStatus].push(task);
  });

  return groups;
}

// ============ Export Types ============

export type {
  AIProvider,
};
