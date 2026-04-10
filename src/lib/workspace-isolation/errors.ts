/**
 * Workspace Isolation Errors
 */

/**
 * 기본 격리 오류 클래스
 */
export class WorkspaceIsolationError extends Error {
  public readonly code: string;
  public readonly workspaceId?: string;

  constructor(message: string, code: string, workspaceId?: string) {
    super(message);
    this.name = 'WorkspaceIsolationError';
    this.code = code;
    this.workspaceId = workspaceId;
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      workspaceId: this.workspaceId,
    };
  }
}

/**
 * 워크스페이스를 찾을 수 없음
 */
export class WorkspaceNotFoundError extends WorkspaceIsolationError {
  constructor(workspaceId: string) {
    super(
      `Workspace not found: ${workspaceId}`,
      'WORKSPACE_NOT_FOUND',
      workspaceId
    );
    this.name = 'WorkspaceNotFoundError';
  }
}

/**
 * 워크스페이스 락 오류
 */
export class WorkspaceLockError extends WorkspaceIsolationError {
  public readonly resourceId: string;
  public readonly lockedBy?: string;

  constructor(workspaceId: string, resourceId: string, lockedBy?: string) {
    super(
      `Resource ${resourceId} is locked in workspace ${workspaceId}` +
      (lockedBy ? ` by ${lockedBy}` : ''),
      'WORKSPACE_LOCKED',
      workspaceId
    );
    this.name = 'WorkspaceLockError';
    this.resourceId = resourceId;
    this.lockedBy = lockedBy;
  }
}

/**
 * 워크스페이스 검증 오류
 */
export class WorkspaceValidationError extends WorkspaceIsolationError {
  public readonly validationErrors: string[];

  constructor(workspaceId: string, errors: string[]) {
    super(
      `Workspace validation failed for ${workspaceId}: ${errors.join(', ')}`,
      'WORKSPACE_VALIDATION_FAILED',
      workspaceId
    );
    this.name = 'WorkspaceValidationError';
    this.validationErrors = errors;
  }
}

/**
 * 워크스페이스 충돌 오류
 */
export class WorkspaceConflictError extends WorkspaceIsolationError {
  public readonly conflictingWorkspaceId: string;

  constructor(workspaceId: string, conflictingId: string) {
    super(
      `Workspace conflict: ${workspaceId} conflicts with ${conflictingId}`,
      'WORKSPACE_CONFLICT',
      workspaceId
    );
    this.name = 'WorkspaceConflictError';
    this.conflictingWorkspaceId = conflictingId;
  }
}

/**
 * 워크스페이스 ID 누락 오류
 */
export class WorkspaceIdRequiredError extends WorkspaceIsolationError {
  constructor(operation: string) {
    super(
      `Workspace ID is required for operation: ${operation}`,
      'WORKSPACE_ID_REQUIRED'
    );
    this.name = 'WorkspaceIdRequiredError';
  }
}
