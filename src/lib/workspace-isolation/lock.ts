/**
import { Lock } from 'lucide-react';

 * Workspace Lock Manager
 *
 * 동시성 제어를 위한 락 관리 시스템
 */

import type { WorkspaceId } from './types';
import { WorkspaceLockError } from './errors';
import { getIsolationConfig } from './config';

import { logger } from '../logger';
/**
 * 락 정보
 */
export interface LockInfo {
  resourceId: string;
  workspaceId: WorkspaceId;
  acquiredAt: number;
  expiresAt: number;
  owner: string;
  reason?: string;
}

/**
 * 락 획득 옵션
 */
interface LockOptions {
  timeout?: number;
  owner?: string;
  reason?: string;
  waitForLock?: boolean;
}

/**
 * 워크스페이스 락 관리자
 */
export class WorkspaceLock {
  private config = getIsolationConfig();
  private locks = new Map<string, LockInfo>();
  private lockWaiters = new Map<string, Array<() => void>>();

  /**
   * 락 키 생성
   */
  private getLockKey(workspaceId: WorkspaceId, resourceId: string): string {
    return `${workspaceId}:${resourceId}`;
  }

  /**
   * 락 획득
   */
  async acquire(
    workspaceId: WorkspaceId,
    resourceId: string,
    options: LockOptions = {}
  ): Promise<LockInfo> {
    const {
      timeout = this.config.lockTimeout,
      owner = 'unknown',
      reason,
      waitForLock = false,
    } = options;

    const lockKey = this.getLockKey(workspaceId, resourceId);
    const now = Date.now();

    // 기존 락 확인
    const existingLock = this.locks.get(lockKey);

    if (existingLock) {
      // 만료된 락인지 확인
      if (existingLock.expiresAt > now) {
        if (waitForLock) {
          // 락 대기
          return this.waitForLock(workspaceId, resourceId, options);
        }
        throw new WorkspaceLockError(workspaceId, resourceId, existingLock.owner);
      }
      // 만료된 락 제거
      this.locks.delete(lockKey);
    }

    // 새 락 생성
    const lockInfo: LockInfo = {
      resourceId,
      workspaceId,
      acquiredAt: now,
      expiresAt: now + timeout,
      owner,
      reason,
    };

    this.locks.set(lockKey, lockInfo);

    if (this.config.enableLogging) {
      logger.info(`[WorkspaceLock] Acquired lock: ${lockKey} by ${owner}`);
    }

    return lockInfo;
  }

  /**
   * 락 대기
   */
  private async waitForLock(
    workspaceId: WorkspaceId,
    resourceId: string,
    options: LockOptions
  ): Promise<LockInfo> {
    const lockKey = this.getLockKey(workspaceId, resourceId);
    let retries = 0;

    return new Promise((resolve, reject) => {
      const tryAcquire = async () => {
        retries++;

        if (retries > this.config.lockMaxRetries) {
          reject(new WorkspaceLockError(
            workspaceId,
            resourceId,
            `Max retries (${this.config.lockMaxRetries}) exceeded`
          ));
          return;
        }

        try {
          // waitForLock를 false로 설정하여 재귀 방지
          const lock = await this.acquire(workspaceId, resourceId, {
            ...options,
            waitForLock: false,
          });
          resolve(lock);
        } catch {
          // 재시도
          setTimeout(tryAcquire, this.config.lockRetryInterval);
        }
      };

      // 대기자 등록
      if (!this.lockWaiters.has(lockKey)) {
        this.lockWaiters.set(lockKey, []);
      }
      this.lockWaiters.get(lockKey)!.push(tryAcquire);

      // 첫 시도
      tryAcquire();
    });
  }

  /**
   * 락 해제
   */
  release(workspaceId: WorkspaceId, resourceId: string, owner?: string): boolean {
    const lockKey = this.getLockKey(workspaceId, resourceId);
    const existingLock = this.locks.get(lockKey);

    if (!existingLock) {
      return false;
    }

    // 소유자 확인 (옵션)
    if (owner && existingLock.owner !== owner) {
      logger.warn(
        `[WorkspaceLock] Lock release denied: ${lockKey} owned by ${existingLock.owner}, attempted by ${owner}`
      );
      return false;
    }

    this.locks.delete(lockKey);

    if (this.config.enableLogging) {
      logger.info(`[WorkspaceLock] Released lock: ${lockKey}`);
    }

    // 대기자 알림
    const waiters = this.lockWaiters.get(lockKey);
    if (waiters && waiters.length > 0) {
      const nextWaiter = waiters.shift();
      if (nextWaiter) {
        nextWaiter();
      }
    }

    return true;
  }

  /**
   * 락 상태 확인
   */
  isLocked(workspaceId: WorkspaceId, resourceId: string): boolean {
    const lockKey = this.getLockKey(workspaceId, resourceId);
    const lock = this.locks.get(lockKey);

    if (!lock) return false;

    // 만료 확인
    if (lock.expiresAt <= Date.now()) {
      this.locks.delete(lockKey);
      return false;
    }

    return true;
  }

  /**
   * 락 정보 조회
   */
  getLockInfo(workspaceId: WorkspaceId, resourceId: string): LockInfo | null {
    const lockKey = this.getLockKey(workspaceId, resourceId);
    const lock = this.locks.get(lockKey);

    if (!lock) return null;

    // 만료 확인
    if (lock.expiresAt <= Date.now()) {
      this.locks.delete(lockKey);
      return null;
    }

    return lock;
  }

  /**
   * 워크스페이스의 모든 락 조회
   */
  getWorkspaceLocks(workspaceId: WorkspaceId): LockInfo[] {
    const now = Date.now();
    const result: LockInfo[] = [];

    for (const [key, lock] of this.locks.entries()) {
      if (key.startsWith(`${workspaceId}:`)) {
        if (lock.expiresAt > now) {
          result.push(lock);
        } else {
          this.locks.delete(key);
        }
      }
    }

    return result;
  }

  /**
   * 워크스페이스의 모든 락 해제
   */
  releaseAllWorkspaceLocks(workspaceId: WorkspaceId): number {
    let released = 0;

    for (const key of this.locks.keys()) {
      if (key.startsWith(`${workspaceId}:`)) {
        this.locks.delete(key);
        released++;
      }
    }

    if (this.config.enableLogging && released > 0) {
      logger.info(`[WorkspaceLock] Released ${released} locks for workspace ${workspaceId}`);
    }

    return released;
  }

  /**
   * 만료된 모든 락 정리
   */
  cleanup(): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, lock] of this.locks.entries()) {
      if (lock.expiresAt <= now) {
        this.locks.delete(key);
        cleaned++;
      }
    }

    if (this.config.enableLogging && cleaned > 0) {
      logger.info(`[WorkspaceLock] Cleaned up ${cleaned} expired locks`);
    }

    return cleaned;
  }

  /**
   * 락과 함께 작업 실행 (auto-release)
   */
  async withLock<T>(
    workspaceId: WorkspaceId,
    resourceId: string,
    fn: () => Promise<T>,
    options: LockOptions = {}
  ): Promise<T> {
    const lock = await this.acquire(workspaceId, resourceId, options);

    try {
      return await fn();
    } finally {
      this.release(workspaceId, resourceId, lock.owner);
    }
  }
}

// 싱글톤 인스턴스
let lockInstance: WorkspaceLock | null = null;

/**
 * 워크스페이스 락 관리자 인스턴스 획득
 */
export function getWorkspaceLock(): WorkspaceLock {
  if (!lockInstance) {
    lockInstance = new WorkspaceLock();
  }
  return lockInstance;
}

// 주기적 정리 (5분마다)
if (typeof window !== 'undefined') {
  setInterval(() => {
    getWorkspaceLock().cleanup();
  }, 5 * 60 * 1000);
}
