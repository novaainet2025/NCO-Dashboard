/**
 * State Machine - 다운로드 태스크 상태 관리
 * vite-web-downloader-plugin.ts에서 추출
 * [P6-B] NCO AI 협업 모듈화
 *
 * 기능:
 * - 유효한 상태 전이 정의
 * - 상태 전이 유효성 검사
 * - 상태 변경 유틸리티
 */

// ============================================
// 상태 타입 정의
// ============================================

/** 다운로드 태스크 상태 */
export type TaskStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

/** 다운로드 진행 단계 */
export type TaskPhase =
  | 'initializing'
  | 'crawling'
  | 'downloading'
  | 'processing'
  | 'comparing'
  | 'completed'
  | 'failed';

// ============================================
// 상태 전이 정의
// ============================================

/**
 * 유효한 상태 전이 맵
 * - 각 상태에서 전이 가능한 상태 목록
 */
export const VALID_STATE_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  queued: ['running', 'cancelled', 'failed'],
  running: ['completed', 'failed', 'cancelled'],
  completed: [], // 완료 상태에서는 전이 불가
  failed: ['queued'], // 재시도 가능
  cancelled: ['queued'], // 다시 큐에 추가 가능
} as const;

/**
 * 유효한 단계 전이 맵
 * - 각 단계에서 전이 가능한 단계 목록
 */
export const VALID_PHASE_TRANSITIONS: Record<TaskPhase, TaskPhase[]> = {
  initializing: ['crawling', 'failed'],
  crawling: ['downloading', 'failed'],
  downloading: ['processing', 'failed'],
  processing: ['comparing', 'completed', 'failed'],
  comparing: ['completed', 'failed'],
  completed: [], // 완료 단계에서는 전이 불가
  failed: ['initializing'], // 재시도 가능
} as const;

// ============================================
// 상태 전이 유효성 검사
// ============================================

/**
 * 상태 전이가 유효한지 확인
 * @param currentStatus 현재 상태
 * @param newStatus 새로운 상태
 * @returns 전이 가능 여부
 */
export function isValidStatusTransition(
  currentStatus: TaskStatus,
  newStatus: TaskStatus
): boolean {
  const validTransitions = VALID_STATE_TRANSITIONS[currentStatus];
  return validTransitions.includes(newStatus);
}

/**
 * 단계 전이가 유효한지 확인
 * @param currentPhase 현재 단계
 * @param newPhase 새로운 단계
 * @returns 전이 가능 여부
 */
export function isValidPhaseTransition(
  currentPhase: TaskPhase,
  newPhase: TaskPhase
): boolean {
  const validTransitions = VALID_PHASE_TRANSITIONS[currentPhase];
  return validTransitions.includes(newPhase);
}

// ============================================
// 상태 관련 유틸리티
// ============================================

/**
 * 상태가 종료 상태인지 확인
 * @param status 확인할 상태
 */
export function isTerminalStatus(status: TaskStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled';
}

/**
 * 상태가 활성 상태인지 확인
 * @param status 확인할 상태
 */
export function isActiveStatus(status: TaskStatus): boolean {
  return status === 'running';
}

/**
 * 상태가 재시도 가능한지 확인
 * @param status 확인할 상태
 */
export function isRetryableStatus(status: TaskStatus): boolean {
  return status === 'failed' || status === 'cancelled';
}

/**
 * 단계가 종료 단계인지 확인
 * @param phase 확인할 단계
 */
export function isTerminalPhase(phase: TaskPhase): boolean {
  return phase === 'completed' || phase === 'failed';
}

/**
 * 상태와 단계를 동기화
 * @param status 현재 상태
 * @returns 해당 상태에 맞는 단계
 */
export function getPhaseFromStatus(status: TaskStatus): TaskPhase {
  switch (status) {
    case 'queued':
      return 'initializing';
    case 'running':
      return 'downloading'; // 기본값, 실제로는 세부 단계 추적 필요
    case 'completed':
      return 'completed';
    case 'failed':
      return 'failed';
    case 'cancelled':
      return 'failed';
    default:
      return 'initializing';
  }
}

// ============================================
// 상태 전이 결과 타입
// ============================================

export interface StateTransitionResult {
  success: boolean;
  previousStatus: TaskStatus;
  newStatus: TaskStatus;
  error?: string;
}

/**
 * 상태 전이 시도 및 결과 반환
 * @param currentStatus 현재 상태
 * @param newStatus 새로운 상태
 * @returns 전이 결과
 */
export function tryStatusTransition(
  currentStatus: TaskStatus,
  newStatus: TaskStatus
): StateTransitionResult {
  if (isValidStatusTransition(currentStatus, newStatus)) {
    return {
      success: true,
      previousStatus: currentStatus,
      newStatus,
    };
  }

  return {
    success: false,
    previousStatus: currentStatus,
    newStatus,
    error: `Invalid state transition: ${currentStatus} -> ${newStatus}`,
  };
}

// ============================================
// 상태 표시 유틸리티
// ============================================

/** 상태별 표시 텍스트 */
export const STATUS_LABELS: Record<TaskStatus, string> = {
  queued: '대기 중',
  running: '진행 중',
  completed: '완료',
  failed: '실패',
  cancelled: '취소됨',
} as const;

/** 단계별 표시 텍스트 */
export const PHASE_LABELS: Record<TaskPhase, string> = {
  initializing: '초기화 중',
  crawling: '페이지 탐색 중',
  downloading: '리소스 다운로드 중',
  processing: '처리 중',
  comparing: '비교 중',
  completed: '완료',
  failed: '실패',
} as const;

/**
 * 상태 라벨 가져오기
 * @param status 상태
 */
export function getStatusLabel(status: TaskStatus): string {
  return STATUS_LABELS[status] || status;
}

/**
 * 단계 라벨 가져오기
 * @param phase 단계
 */
export function getPhaseLabel(phase: TaskPhase): string {
  return PHASE_LABELS[phase] || phase;
}
