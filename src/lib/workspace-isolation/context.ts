/**
 * Workspace Isolation Context
 *
 * React 컨텍스트 기반 워크스페이스 격리
 */

import type { WorkspaceId, WorkspaceIsolationState, ValidatedTaskRequest, TaskRequest } from './types';
import { getWorkspaceValidator, type ValidationResult } from './validator';
import { getWorkspaceLock, type LockInfo } from './lock';
import { WorkspaceIdRequiredError } from './errors';
import { getIsolationConfig } from './config';

/**
 * 현재 워크스페이스 컨텍스트 (전역)
 */
let currentContext: WorkspaceContext | null = null;

/**
 * 워크스페이스 컨텍스트 클래스
 */
export class WorkspaceContext {
  private state: WorkspaceIsolationState;
  private config = getIsolationConfig();
  private validator = getWorkspaceValidator();
  private lock = getWorkspaceLock();

  constructor(workspaceId?: string) {
    this.state = {
      currentWorkspaceId: null,
      isValidated: false,
      lockedResources: new Set(),
      lastValidation: null,
    };

    if (workspaceId) {
      this.setWorkspace(workspaceId);
    }
  }

  /**
   * 현재 워크스페이스 ID 설정
   */
  setWorkspace(workspaceId: string): ValidationResult {
    const result = this.validator.validateWorkspaceId(workspaceId);

    if (result.valid) {
      this.state.currentWorkspaceId = result.workspaceId!;
      this.state.isValidated = true;
      this.state.lastValidation = new Date().toISOString();

      // localStorage에 저장
      if (typeof window !== 'undefined') {
        localStorage.setItem(
          `${this.config.storageKeyPrefix}current`,
          workspaceId
        );
      }
    }

    return result;
  }

  /**
   * 현재 워크스페이스 ID 조회
   */
  getWorkspaceId(): WorkspaceId {
    if (!this.state.currentWorkspaceId) {
      // localStorage에서 복구 시도
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem(
          `${this.config.storageKeyPrefix}current`
        );
        if (stored) {
          const result = this.setWorkspace(stored);
          if (result.valid) {
            return this.state.currentWorkspaceId!;
          }
        }
      }

      throw new WorkspaceIdRequiredError('getWorkspaceId');
    }

    return this.state.currentWorkspaceId;
  }

  /**
   * 워크스페이스 ID가 설정되어 있는지 확인
   */
  hasWorkspace(): boolean {
    return this.state.currentWorkspaceId !== null;
  }

  /**
   * 태스크 요청 검증
   */
  validateTask(request: TaskRequest): ValidatedTaskRequest {
    // 요청에 워크스페이스 ID가 없으면 현재 컨텍스트에서 사용
    if (!request.workspaceId && this.state.currentWorkspaceId) {
      request = {
        ...request,
        workspaceId: this.state.currentWorkspaceId,
      };
    }

    return this.validator.validateTaskRequest(request);
  }

  /**
   * 리소스 락 획득
   */
  async acquireLock(resourceId: string, reason?: string): Promise<LockInfo> {
    const workspaceId = this.getWorkspaceId();
    const lockInfo = await this.lock.acquire(workspaceId, resourceId, {
      owner: 'context',
      reason,
    });

    this.state.lockedResources.add(resourceId);
    return lockInfo;
  }

  /**
   * 리소스 락 해제
   */
  releaseLock(resourceId: string): boolean {
    if (!this.state.currentWorkspaceId) return false;

    const released = this.lock.release(
      this.state.currentWorkspaceId,
      resourceId,
      'context'
    );

    if (released) {
      this.state.lockedResources.delete(resourceId);
    }

    return released;
  }

  /**
   * 리소스 락 상태 확인
   */
  isLocked(resourceId: string): boolean {
    if (!this.state.currentWorkspaceId) return false;
    return this.lock.isLocked(this.state.currentWorkspaceId, resourceId);
  }

  /**
   * 모든 락 해제
   */
  releaseAllLocks(): void {
    if (!this.state.currentWorkspaceId) return;

    this.lock.releaseAllWorkspaceLocks(this.state.currentWorkspaceId);
    this.state.lockedResources.clear();
  }

  /**
   * 스토리지 키 생성 (워크스페이스별)
   */
  getStorageKey(key: string): string {
    const workspaceId = this.state.currentWorkspaceId || 'default';
    return `${this.config.storageKeyPrefix}${workspaceId}-${key}`;
  }

  /**
   * 현재 상태 조회
   */
  getState(): Readonly<WorkspaceIsolationState> {
    return { ...this.state };
  }

  /**
   * 컨텍스트 초기화
   */
  reset(): void {
    this.releaseAllLocks();
    this.state = {
      currentWorkspaceId: null,
      isValidated: false,
      lockedResources: new Set(),
      lastValidation: null,
    };
  }
}

/**
 * 글로벌 워크스페이스 컨텍스트 설정
 */
export function setGlobalWorkspaceContext(workspaceId: string): WorkspaceContext {
  if (currentContext) {
    currentContext.releaseAllLocks();
  }

  currentContext = new WorkspaceContext(workspaceId);
  return currentContext;
}

/**
 * 글로벌 워크스페이스 컨텍스트 조회
 */
export function getGlobalWorkspaceContext(): WorkspaceContext | null {
  return currentContext;
}

/**
 * React Hook: 워크스페이스 격리 사용
 */
export function useWorkspaceIsolation(workspaceId?: string): {
  context: WorkspaceContext;
  workspaceId: WorkspaceId | null;
  isValidated: boolean;
  setWorkspace: (id: string) => ValidationResult;
  validateTask: (request: TaskRequest) => ValidatedTaskRequest;
  getStorageKey: (key: string) => string;
  acquireLock: (resourceId: string, reason?: string) => Promise<LockInfo>;
  releaseLock: (resourceId: string) => boolean;
} {
  // 컨텍스트 생성 또는 재사용
  const context = workspaceId
    ? new WorkspaceContext(workspaceId)
    : currentContext || new WorkspaceContext();

  return {
    context,
    workspaceId: context.hasWorkspace() ? context.getWorkspaceId() : null,
    isValidated: context.getState().isValidated,
    setWorkspace: (id: string) => context.setWorkspace(id),
    validateTask: (request: TaskRequest) => context.validateTask(request),
    getStorageKey: (key: string) => context.getStorageKey(key),
    acquireLock: (resourceId: string, reason?: string) =>
      context.acquireLock(resourceId, reason),
    releaseLock: (resourceId: string) => context.releaseLock(resourceId),
  };
}
