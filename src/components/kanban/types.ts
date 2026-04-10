/**
 * Kanban Board Types
 * vibe-kanban 스타일의 Kanban UI 타입 정의
 */

import type { AIProvider, PageType } from '@/types/app';

// Kanban 컬럼 상태 (NCO TaskItem.status와 매핑)
export type KanbanStatus = 'pending' | 'in_progress' | 'blocked' | 'completed';

// Kanban 컬럼 정의
export interface KanbanColumnDef {
  id: KanbanStatus;
  title: string;
  color: string;
  icon?: string;
}

// Task execution mode for multi-AI support
export type TaskExecutionMode = 'single' | 'parallel' | 'round-robin' | 'consensus';

// Kanban 태스크 아이템
export interface KanbanTask {
  id: string;
  workItemId?: string; // Link to the canonical WorkItem model
  title: string;
  description?: string;
  status: KanbanStatus;
  assignedTo?: AIProvider;         // Single AI (backward compatible)
  assignedAIs?: AIProvider[];      // Multiple AIs for parallel execution
  executionMode?: TaskExecutionMode; // How to run with multiple AIs
  workspace?: string;
  progress?: number;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  createdAt: string;
  updatedAt?: string;

  // Phase 정보 (순서 보장을 위해 필수)
  phase?: string;                  // Phase 이름 (예: "Phase 1", "P0")
  phaseIndex?: number;             // Phase 순서 번호 (0부터 시작)

  // === Workflow Linking (Discussion → Plan → Kanban) ===
  planId?: string;                 // Explicit link to source Plan
  sourceDiscussionId?: string;     // Explicit link to source Discussion
  // ======================================================

  // 추가 메타데이터
  taskName?: string;
  prompt?: string;
  result?: string;
  error?: string;
  metadata?: Record<string, unknown>;

  // Todo/Checklist
  checklist?: KanbanChecklistItem[];

  // 관계 - Enhanced for dependency-aware execution
  parentId?: string;
  dependents?: string[];           // Tasks that depend on this task
  dependencies?: string[];         // Tasks this task depends on
  tags?: string[];

  // Data source marker (e.g., 'fallback' for JSON fallback tasks)
  source?: string;
}

// 체크리스트 아이템
export interface KanbanChecklistItem {
  id: string;
  content: string;
  completed: boolean;
}

// 컬럼별 태스크 맵
export type KanbanColumns = Record<KanbanStatus, KanbanTask[]>;

// 드래그 이벤트 데이터
export interface KanbanDragData {
  task: KanbanTask;
  columnId: KanbanStatus;
  index: number;
}

// 필터 옵션
export interface KanbanFilter {
  ai?: AIProvider;
  workspace?: string;
  search?: string;
  status?: KanbanStatus[];
  priority?: string[];
  tags?: string[];
}

// AI 프로바이더 정보
export interface AIProviderInfo {
  id: AIProvider;
  name: string;
  score: number;
  icon: string;
  status: 'active' | 'disabled' | 'rate_limited';
  color?: string;
}

// Kanban 보드 Props
export interface KanbanBoardProps {
  columns: KanbanColumns;
  onDragEnd: (taskId: string, newStatus: KanbanStatus, newIndex?: number) => void;
  onViewTaskDetails: (task: KanbanTask) => void;
  selectedTaskId?: string;
  onCreateTask?: () => void;
  projectId?: string;
  isLoading?: boolean;
  onTaskExecute?: (task: KanbanTask) => void;
  onNavigate?: (page: PageType, id?: string | null, sessionId?: string | null) => void;
}

// Kanban 컬럼 Props
export interface KanbanColumnProps {
  column: KanbanColumnDef;
  tasks: KanbanTask[];
  onTaskClick: (task: KanbanTask) => void;
  selectedTaskId?: string;
  onCreateTask?: () => void;
  onTaskExecute?: (task: KanbanTask) => void;
  onNavigate?: (page: PageType, id?: string | null, sessionId?: string | null) => void;
}

// Kanban 카드 Props
export interface KanbanCardProps {
  task: KanbanTask;
  onClick: () => void;
  isSelected?: boolean;
  isDragging?: boolean;
  onExecute?: (task: KanbanTask) => void;
  onDelete?: (task: KanbanTask) => void;
  onNavigate?: (page: PageType, id?: string | null, sessionId?: string | null) => void;
}

// Agent Selector Props
export interface AgentSelectorProps {
  providers?: AIProviderInfo[];
  selectedProvider: AIProvider | null;
  onChange: (provider: AIProvider | null) => void;
  disabled?: boolean;
  showLabel?: boolean;
  multiple?: boolean;
  selectedProviders?: AIProvider[];
  onMultiChange?: (providers: AIProvider[]) => void;
  className?: string;
}

// Task Details Props
export interface TaskDetailsProps {
  task: KanbanTask;
  onClose: () => void;
  onUpdate: (updates: Partial<KanbanTask>) => void;
  onDelete?: () => void;
  onRetry?: () => void;
}

// 컬럼 정의 상수
export const KANBAN_COLUMNS: KanbanColumnDef[] = [
  { id: 'pending', title: 'To Do', color: 'slate', icon: '📋' },
  { id: 'in_progress', title: 'In Progress', color: 'blue', icon: '🔄' },
  { id: 'blocked', title: 'Blocked', color: 'red', icon: '🚫' },
  { id: 'completed', title: 'Completed', color: 'emerald', icon: '🎉' },
];

// AI 프로바이더 상수 (9개 - 전체 NCO AI 목록과 동기화)
export const AI_PROVIDERS: AIProviderInfo[] = [
  { id: 'claude-code', name: 'Claude Code', score: 95, icon: '🤖', status: 'active', color: '#D97706' },
  { id: 'opencode', name: 'OpenCode', score: 90, icon: '🚀', status: 'active', color: '#8B5CF6' },
  { id: 'gemini', name: 'Gemini', score: 85, icon: '💎', status: 'active', color: '#4285F4' },
  { id: 'gemini-api', name: 'Gemini API', score: 85, icon: '🔷', status: 'active', color: '#34A853' },
  { id: 'codex', name: 'OpenAI Codex', score: 83, icon: '🧬', status: 'active', color: '#10A37F' },
  { id: 'aider', name: 'Aider', score: 82, icon: '🔧', status: 'active', color: '#9333EA' },
  { id: 'cursor-agent', name: 'Cursor', score: 78, icon: '📝', status: 'active', color: '#000000' },
  { id: 'copilot', name: 'Copilot', score: 75, icon: '✈️', status: 'active', color: '#0366D6' },
  { id: 'ollama', name: 'Ollama', score: 70, icon: '🦙', status: 'active', color: '#1F2937' },
];

// 유틸리티 함수
export function getColumnColor(status: KanbanStatus): string {
  const column = KANBAN_COLUMNS.find(c => c.id === status);
  return column?.color || 'gray';
}

export function getProviderInfo(providerId: AIProvider): AIProviderInfo | undefined {
  return AI_PROVIDERS.find(p => p.id === providerId);
}

export function createEmptyColumns(): KanbanColumns {
  return {
    pending: [],
    in_progress: [],
    blocked: [],
    completed: [],
  };
}

export function groupTasksByStatus(tasks: KanbanTask[]): KanbanColumns {
  const columns = createEmptyColumns();

  tasks.forEach(task => {
    const status = normalizeKanbanStatus(task.status);
    if (columns[status]) {
      columns[status].push(task);
    } else {
      columns.pending.push(task);
    }
  });

  // Sort each column by taskOrder (plan order) when available, then by createdAt
  const sortByTaskOrder = (a: KanbanTask, b: KanbanTask) => {
    const orderA = (a.metadata?.taskOrder as number) ?? Infinity;
    const orderB = (b.metadata?.taskOrder as number) ?? Infinity;
    if (orderA !== Infinity || orderB !== Infinity) {
      return orderA - orderB;
    }
    // Fallback: createdAt ascending for consistent ordering
    const dateA = new Date(a.createdAt || 0).getTime();
    const dateB = new Date(b.createdAt || 0).getTime();
    return dateA - dateB;
  };

  for (const key of Object.keys(columns) as KanbanStatus[]) {
    columns[key].sort(sortByTaskOrder);
  }

  return columns;
}

export function normalizeKanbanStatus(status?: string): KanbanStatus {
  if (status === 'done') return 'completed';
  if (status === 'pending' || status === 'in_progress' || status === 'blocked' || status === 'completed') {
    return status;
  }
  return 'pending';
}

export function isTaskParallelizable(task: KanbanTask): boolean {
  const tags = task.tags?.map((tag) => tag.toLowerCase()) || [];
  if (tags.includes('sequential') || tags.includes('serial') || tags.includes('exclusive')) {
    return false;
  }
  if (tags.includes('parallel') || tags.includes('batch')) {
    return true;
  }

  const metadata = task.metadata || {} as Record<string, unknown>;

  // Check executionSequence from Plan export (highest priority)
  const execSeq = metadata.executionSequence as { canRunParallel?: boolean } | undefined;
  if (execSeq && typeof execSeq.canRunParallel === 'boolean') {
    return execSeq.canRunParallel;
  }

  // Check isParallelizable from Plan export
  if (typeof metadata.isParallelizable === 'boolean') {
    return metadata.isParallelizable;
  }

  if (metadata.parallelizable === false || metadata.requires_gui === true) {
    return false;
  }
  if (metadata.parallelizable === true) {
    return true;
  }
  if (metadata.source === 'computer-use') {
    return false;
  }

  return true;
}

/**
 * 태스크에서 Phase 인덱스 추출
 * - phaseIndex 필드가 있으면 사용
 * - 제목에서 [P0], [P1], [Phase 1] 등 패턴 추출
 * - metadata에서 phase 정보 추출
 * - 기본값: 0 (Phase 0)
 */
export function getTaskPhaseIndex(task: KanbanTask): number {
  // 1. 명시적 phaseIndex 필드
  if (typeof task.phaseIndex === 'number') {
    return task.phaseIndex;
  }

  // 2. phase 필드에서 추출
  if (task.phase) {
    const phaseMatch = task.phase.match(/(?:phase\s*)?(\d+)/i);
    if (phaseMatch) {
      return parseInt(phaseMatch[1], 10);
    }
  }

  // 3. 제목에서 [P0], [P1], [Phase 1] 등 추출
  if (task.title) {
    // [P0], [P1], [P2] 형식
    const pMatch = task.title.match(/\[P(\d+)\]/i);
    if (pMatch) {
      return parseInt(pMatch[1], 10);
    }

    // [Phase 1], [Phase 2] 형식
    const phaseMatch = task.title.match(/\[Phase\s*(\d+)\]/i);
    if (phaseMatch) {
      return parseInt(phaseMatch[1], 10);
    }

    // Phase 1:, Phase 2: 형식
    const colonMatch = task.title.match(/Phase\s*(\d+)\s*:/i);
    if (colonMatch) {
      return parseInt(colonMatch[1], 10);
    }
  }

  // 4. metadata에서 추출
  const metadata = task.metadata as Record<string, unknown> | undefined;
  if (metadata) {
    if (typeof metadata.phaseIndex === 'number') {
      return metadata.phaseIndex;
    }
    if (typeof metadata.phase === 'string') {
      const match = metadata.phase.match(/(\d+)/);
      if (match) {
        return parseInt(match[1], 10);
      }
    }
  }

  // 기본값: Phase 0
  return 0;
}

/**
 * 태스크를 Phase별로 그룹화
 * @returns Phase 인덱스로 정렬된 Map
 */
export function groupTasksByPhase(tasks: KanbanTask[]): Map<number, KanbanTask[]> {
  const groups = new Map<number, KanbanTask[]>();

  for (const task of tasks) {
    const phaseIndex = getTaskPhaseIndex(task);
    if (!groups.has(phaseIndex)) {
      groups.set(phaseIndex, []);
    }
    groups.get(phaseIndex)!.push(task);
  }

  // Phase 순서로 정렬된 Map 반환
  const sortedGroups = new Map<number, KanbanTask[]>(
    [...groups.entries()].sort((a, b) => a[0] - b[0])
  );

  return sortedGroups;
}
