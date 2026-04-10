/**
 * NCO Workspace Isolation System
 *
 * 워크스페이스 간 충돌을 방지하고 격리를 강제하는 시스템
 *
 * 핵심 원칙:
 * 1. 모든 태스크/채팅은 반드시 유효한 워크스페이스 ID를 가져야 함
 * 2. 워크스페이스 ID는 검증 후에만 사용 가능
 * 3. 동시성 문제를 방지하기 위한 락 메커니즘
 * 4. 캐시 일관성 보장
 */

export { WorkspaceValidator, type ValidationResult, getWorkspaceValidator } from './validator';
export { WorkspaceLock, type LockInfo } from './lock';
export { WorkspaceContext, useWorkspaceIsolation, getGlobalWorkspaceContext, setGlobalWorkspaceContext } from './context';
export {
  WorkspaceIsolationError,
  WorkspaceNotFoundError,
  WorkspaceLockError,
  WorkspaceValidationError,
  WorkspaceIdRequiredError
} from './errors';
export {
  ISOLATION_CONFIG,
  type IsolationConfig
} from './config';

// Re-export types
export type {
  WorkspaceId,
  IsolatedTask,
  IsolatedSession,
  WorkspaceMetadata
} from './types';
