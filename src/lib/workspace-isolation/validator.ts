/**
 * Workspace Validator
 *
 * 워크스페이스 ID 및 요청 검증
 */

import type { WorkspaceId, TaskRequest, ValidatedTaskRequest } from './types';
import {
  WorkspaceNotFoundError,
  WorkspaceValidationError,
  WorkspaceIdRequiredError,
} from './errors';
import { getIsolationConfig } from './config';

import { logger } from '../logger';
/**
 * 검증 결과
 */
export interface ValidationResult {
  valid: boolean;
  workspaceId?: WorkspaceId;
  errors: string[];
  warnings: string[];
}

/**
 * 워크스페이스 검증 캐시
 */
interface ValidationCache {
  workspaceId: string;
  result: ValidationResult;
  timestamp: number;
}

// 검증 캐시 (메모리)
const validationCache = new Map<string, ValidationCache>();

/**
 * 워크스페이스 검증기
 */
export class WorkspaceValidator {
  private config = getIsolationConfig();
  private registeredWorkspaces: Set<string> = new Set();

  constructor() {
    this.loadRegisteredWorkspaces();
  }

  /**
   * 등록된 워크스페이스 목록 로드
   */
  private async loadRegisteredWorkspaces(): Promise<void> {
    try {
      const response = await fetch('/api/workspaces');
      if (response.ok) {
        const data = await response.json();
        if (data.workspaces && Array.isArray(data.workspaces)) {
          this.registeredWorkspaces = new Set(
            data.workspaces.map((ws: { id: string }) => ws.id)
          );
        }
      }
    } catch (error) {
      logger.warn('[WorkspaceValidator] Failed to load workspaces:', error);
    }
  }

  /**
   * 워크스페이스 ID가 유효한지 검증
   */
  validateWorkspaceId(workspaceId: string | undefined | null): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. 존재 여부 체크
    if (!workspaceId) {
      if (this.config.requireWorkspaceId) {
        errors.push('Workspace ID is required');
      } else if (this.config.allowDefaultWorkspace) {
        warnings.push('Using default workspace');
        return {
          valid: true,
          workspaceId: this.config.defaultWorkspaceId as WorkspaceId,
          errors: [],
          warnings,
        };
      }
      return { valid: false, errors, warnings };
    }

    // 2. 'default' 값 체크
    if (workspaceId === 'default') {
      if (!this.config.allowDefaultWorkspace) {
        errors.push("'default' workspace is not allowed");
        return { valid: false, errors, warnings };
      }
      warnings.push("Using 'default' workspace - consider using a specific workspace ID");
    }

    // 3. 형식 검증
    if (!this.isValidFormat(workspaceId)) {
      errors.push(`Invalid workspace ID format: ${workspaceId}`);
      return { valid: false, errors, warnings };
    }

    // 4. 캐시 확인
    if (this.config.enableValidationCache) {
      const cached = this.getCachedValidation(workspaceId);
      if (cached) {
        return cached;
      }
    }

    // 5. 등록 여부 확인 (비동기로 갱신됨)
    if (this.registeredWorkspaces.size > 0) {
      if (!this.registeredWorkspaces.has(workspaceId)) {
        warnings.push(`Workspace '${workspaceId}' not found in registry - may be newly created`);
      }
    }

    const result: ValidationResult = {
      valid: errors.length === 0,
      workspaceId: errors.length === 0 ? (workspaceId as WorkspaceId) : undefined,
      errors,
      warnings,
    };

    // 캐시 저장
    if (this.config.enableValidationCache && result.valid) {
      this.cacheValidation(workspaceId, result);
    }

    return result;
  }

  /**
   * 태스크 요청 검증 및 변환
   */
  validateTaskRequest(request: TaskRequest): ValidatedTaskRequest {
    const validation = this.validateWorkspaceId(request.workspaceId);

    if (!validation.valid) {
      if (this.config.strictMode) {
        throw new WorkspaceValidationError(
          request.workspaceId || 'unknown',
          validation.errors
        );
      }

      // 비엄격 모드: 기본값 사용
      if (this.config.allowDefaultWorkspace) {
        validation.workspaceId = this.config.defaultWorkspaceId as WorkspaceId;
      } else {
        throw new WorkspaceIdRequiredError('submitTask');
      }
    }

    return {
      provider: request.provider,
      prompt: request.prompt,
      workspaceId: validation.workspaceId!,
      metadata: {
        source: 'validated-request',
        ...(request.metadata || {}),
      },
    };
  }

  /**
   * 워크스페이스 ID 형식 검증
   * 허용: 대소문자, 숫자, 하이픈, 언더스코어
   */
  private isValidFormat(workspaceId: string): boolean {
    // 최소 1자, 최대 64자
    if (workspaceId.length < 1 || workspaceId.length > 64) {
      return false;
    }

    // 대소문자, 숫자, 하이픈, 언더스코어 허용
    const pattern = /^[a-zA-Z0-9]+([_-][a-zA-Z0-9]+)*$/;
    return pattern.test(workspaceId);
  }

  /**
   * 캐시에서 검증 결과 조회
   */
  private getCachedValidation(workspaceId: string): ValidationResult | null {
    const cached = validationCache.get(workspaceId);
    if (!cached) return null;

    const now = Date.now();
    if (now - cached.timestamp > this.config.cacheTTL) {
      validationCache.delete(workspaceId);
      return null;
    }

    return cached.result;
  }

  /**
   * 검증 결과 캐시
   */
  private cacheValidation(workspaceId: string, result: ValidationResult): void {
    validationCache.set(workspaceId, {
      workspaceId,
      result,
      timestamp: Date.now(),
    });
  }

  /**
   * 캐시 무효화
   */
  invalidateCache(workspaceId?: string): void {
    if (workspaceId) {
      validationCache.delete(workspaceId);
    } else {
      validationCache.clear();
    }
  }

  /**
   * 워크스페이스 등록 (새 워크스페이스 생성 시)
   */
  registerWorkspace(workspaceId: string): void {
    this.registeredWorkspaces.add(workspaceId);
  }

  /**
   * 워크스페이스 제거
   */
  unregisterWorkspace(workspaceId: string): void {
    this.registeredWorkspaces.delete(workspaceId);
    this.invalidateCache(workspaceId);
  }

  /**
   * 현재 등록된 워크스페이스 목록
   */
  getRegisteredWorkspaces(): string[] {
    return Array.from(this.registeredWorkspaces);
  }
}

// 싱글톤 인스턴스
let validatorInstance: WorkspaceValidator | null = null;

/**
 * 워크스페이스 검증기 인스턴스 획득
 */
export function getWorkspaceValidator(): WorkspaceValidator {
  if (!validatorInstance) {
    validatorInstance = new WorkspaceValidator();
  }
  return validatorInstance;
}
