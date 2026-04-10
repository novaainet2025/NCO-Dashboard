/**
 * Workspace Isolation Types
 */

/**
 * 브랜드 타입을 사용한 워크스페이스 ID
 * 일반 string과 구분되어 검증된 ID만 사용 가능
 */
export type WorkspaceId = string & { readonly __brand: 'WorkspaceId' };

/**
 * 워크스페이스 메타데이터
 */
export interface WorkspaceMetadata {
  id: WorkspaceId;
  name: string;
  path: string;
  createdAt: string;
  updatedAt: string;
  settings?: Record<string, unknown>;
}

/**
 * 격리된 태스크 - 반드시 워크스페이스 ID 포함
 */
export interface IsolatedTask {
  id: string;
  workspaceId: WorkspaceId;  // 필수
  provider: string;
  prompt: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  createdAt: string;
  completedAt?: string;
  result?: string;
  error?: string;
  metadata?: {
    sessionId?: string;
    mode?: string;
    source?: string;
  };
}

/**
 * 격리된 세션 - 워크스페이스별로 분리
 */
export interface IsolatedSession {
  id: string;
  workspaceId: WorkspaceId;  // 필수
  type: 'individual' | 'parallel' | 'discussion' | 'consensus';
  participants?: string[];
  createdAt: string;
  updatedAt: string;
  messages: IsolatedMessage[];
}

/**
 * 격리된 메시지
 */
export interface IsolatedMessage {
  id: string;
  sessionId: string;
  workspaceId: WorkspaceId;  // 필수
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider?: string;
  timestamp: string;
}

/**
 * 워크스페이스 컨텍스트 상태
 */
export interface WorkspaceIsolationState {
  currentWorkspaceId: WorkspaceId | null;
  isValidated: boolean;
  lockedResources: Set<string>;
  lastValidation: string | null;
}

/**
 * 태스크 생성 요청 (격리 적용 전)
 */
export interface TaskRequest {
  provider: string;
  prompt: string;
  workspaceId?: string;  // 선택적이지만 검증 시 필수로 변환
  metadata?: Record<string, unknown>;
}

/**
 * 검증된 태스크 요청 (격리 적용 후)
 */
export interface ValidatedTaskRequest {
  provider: string;
  prompt: string;
  workspaceId: WorkspaceId;  // 필수 (검증됨)
  metadata: {
    source: string;
    sessionId?: string;
    [key: string]: unknown;
  };
}
