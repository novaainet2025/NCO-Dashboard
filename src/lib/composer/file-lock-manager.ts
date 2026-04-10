/**
import { Check } from 'lucide-react';

 * File Lock Manager
 * Acquires and releases file locks with timeout handling,
 * force release for stale locks, and lock status tracking.
 */

export interface FileLock {
  filePath: string;
  lockId: string;
  ownerId: string;
  acquiredAt: number;
  expiresAt: number;
  type: 'read' | 'write' | 'exclusive';
  metadata?: Record<string, unknown>;
}

export interface LockRequest {
  filePath: string;
  ownerId: string;
  type: 'read' | 'write' | 'exclusive';
  timeout?: number;
  metadata?: Record<string, unknown>;
}

export interface LockResult {
  success: boolean;
  lockId?: string;
  error?: string;
  waitTime?: number;
}

export interface LockStatus {
  locked: boolean;
  locks: FileLock[];
  canAcquireRead: boolean;
  canAcquireWrite: boolean;
}

export class FileLockManager {
  private locks: Map<string, FileLock[]>;
  private defaultTimeout: number;
  private staleLockThreshold: number;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(
    defaultTimeout: number = 30000,
    staleLockThreshold: number = 60000
  ) {
    this.locks = new Map();
    this.defaultTimeout = defaultTimeout;
    this.staleLockThreshold = staleLockThreshold;

    // Start cleanup interval
    this.startCleanupInterval();
  }

  /**
   * Acquire a file lock
   */
  async acquireLock(request: LockRequest): Promise<LockResult> {
    const startTime = Date.now();
    const timeout = request.timeout || this.defaultTimeout;
    const expiresAt = startTime + timeout;

    // Check if lock can be acquired immediately
    if (this.canAcquireLock(request.filePath, request.type)) {
      return this.grantLock(request, expiresAt);
    }

    // Wait for lock to become available
    return this.waitForLock(request, timeout, startTime);
  }

  /**
   * Release a file lock
   */
  releaseLock(lockId: string): boolean {
    for (const [filePath, locks] of this.locks) {
      const index = locks.findIndex(lock => lock.lockId === lockId);
      if (index !== -1) {
        locks.splice(index, 1);

        // Clean up empty lock arrays
        if (locks.length === 0) {
          this.locks.delete(filePath);
        }

        return true;
      }
    }

    return false;
  }

  /**
   * Release all locks for a specific owner
   */
  releaseAllLocks(ownerId: string): number {
    let count = 0;

    for (const [filePath, locks] of this.locks) {
      const initialLength = locks.length;
      const filtered = locks.filter(lock => lock.ownerId !== ownerId);
      count += initialLength - filtered.length;

      if (filtered.length === 0) {
        this.locks.delete(filePath);
      } else {
        this.locks.set(filePath, filtered);
      }
    }

    return count;
  }

  /**
   * Force release a lock (for stale locks)
   */
  forceReleaseLock(lockId: string): boolean {
    for (const [filePath, locks] of this.locks) {
      const index = locks.findIndex(lock => lock.lockId === lockId);
      if (index !== -1) {
        const lock = locks[index];

        // Check if lock is stale
        const now = Date.now();
        if (now > lock.expiresAt || this.isLockStale(lock)) {
          locks.splice(index, 1);

          if (locks.length === 0) {
            this.locks.delete(filePath);
          }

          return true;
        }
      }
    }

    return false;
  }

  /**
   * Force release all stale locks for a file
   */
  forceReleaseStale(filePath: string): number {
    const locks = this.locks.get(filePath);
    if (!locks) return 0;

    const now = Date.now();
    const initialLength = locks.length;

    const activeLocks = locks.filter(
      lock => now <= lock.expiresAt && !this.isLockStale(lock)
    );

    if (activeLocks.length === 0) {
      this.locks.delete(filePath);
    } else {
      this.locks.set(filePath, activeLocks);
    }

    return initialLength - activeLocks.length;
  }

  /**
   * Get lock status for a file
   */
  getLockStatus(filePath: string): LockStatus {
    const locks = this.locks.get(filePath) || [];
    const activeLocks = locks.filter(lock => !this.isLockExpired(lock));

    const hasExclusiveLock = activeLocks.some(lock => lock.type === 'exclusive');
    const hasWriteLock = activeLocks.some(
      lock => lock.type === 'write' || lock.type === 'exclusive'
    );

    return {
      locked: activeLocks.length > 0,
      locks: activeLocks,
      canAcquireRead: !hasExclusiveLock && !hasWriteLock,
      canAcquireWrite: activeLocks.length === 0,
    };
  }

  /**
   * Get all active locks
   */
  getAllLocks(): FileLock[] {
    const allLocks: FileLock[] = [];
    for (const locks of this.locks.values()) {
      allLocks.push(...locks.filter(lock => !this.isLockExpired(lock)));
    }
    return allLocks;
  }

  /**
   * Get locks for a specific owner
   */
  getLocksForOwner(ownerId: string): FileLock[] {
    return this.getAllLocks().filter(lock => lock.ownerId === ownerId);
  }

  /**
   * Get locks for a specific file
   */
  getLocksForFile(filePath: string): FileLock[] {
    const locks = this.locks.get(filePath) || [];
    return locks.filter(lock => !this.isLockExpired(lock));
  }

  /**
   * Check if a lock exists
   */
  hasLock(lockId: string): boolean {
    for (const locks of this.locks.values()) {
      if (locks.some(lock => lock.lockId === lockId)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Extend lock timeout
   */
  extendLock(lockId: string, additionalTime: number): boolean {
    for (const locks of this.locks.values()) {
      const lock = locks.find(l => l.lockId === lockId);
      if (lock) {
        lock.expiresAt += additionalTime;
        return true;
      }
    }
    return false;
  }

  /**
   * Check if a lock can be acquired
   */
  private canAcquireLock(filePath: string, type: 'read' | 'write' | 'exclusive'): boolean {
    const locks = this.locks.get(filePath) || [];
    const activeLocks = locks.filter(lock => !this.isLockExpired(lock));

    if (activeLocks.length === 0) {
      return true;
    }

    // Exclusive locks cannot coexist with any other locks
    if (type === 'exclusive') {
      return false;
    }

    // Write locks cannot coexist with any other locks
    if (type === 'write') {
      return false;
    }

    // Read locks can coexist with other read locks
    if (type === 'read') {
      return activeLocks.every(lock => lock.type === 'read');
    }

    return false;
  }

  /**
   * Grant a lock
   */
  private grantLock(request: LockRequest, expiresAt: number): LockResult {
    const lockId = this.generateLockId();

    const lock: FileLock = {
      filePath: request.filePath,
      lockId,
      ownerId: request.ownerId,
      acquiredAt: Date.now(),
      expiresAt,
      type: request.type,
      metadata: request.metadata,
    };

    if (!this.locks.has(request.filePath)) {
      this.locks.set(request.filePath, []);
    }

    this.locks.get(request.filePath)!.push(lock);

    return {
      success: true,
      lockId,
      waitTime: 0,
    };
  }

  /**
   * Wait for a lock to become available
   */
  private async waitForLock(
    request: LockRequest,
    timeout: number,
    startTime: number
  ): Promise<LockResult> {
    return new Promise((resolve) => {
      const checkInterval = 100; // Check every 100ms
      let elapsed = 0;

      const intervalId = setInterval(() => {
        elapsed = Date.now() - startTime;

        // Check if timeout exceeded
        if (elapsed >= timeout) {
          clearInterval(intervalId);
          resolve({
            success: false,
            error: `Lock acquisition timed out after ${timeout}ms`,
            waitTime: elapsed,
          });
          return;
        }

        // Check if lock can be acquired
        if (this.canAcquireLock(request.filePath, request.type)) {
          clearInterval(intervalId);
          const expiresAt = Date.now() + timeout;
          const result = this.grantLock(request, expiresAt);
          resolve({
            ...result,
            waitTime: elapsed,
          });
        }
      }, checkInterval);
    });
  }

  /**
   * Check if a lock is expired
   */
  private isLockExpired(lock: FileLock): boolean {
    return Date.now() > lock.expiresAt;
  }

  /**
   * Check if a lock is stale (older than threshold)
   */
  private isLockStale(lock: FileLock): boolean {
    const age = Date.now() - lock.acquiredAt;
    return age > this.staleLockThreshold;
  }

  /**
   * Generate a unique lock ID
   */
  private generateLockId(): string {
    return `lock-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Start automatic cleanup of expired locks
   */
  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredLocks();
    }, 10000); // Clean up every 10 seconds
  }

  /**
   * Clean up expired and stale locks
   */
  private cleanupExpiredLocks(): void {
    for (const [filePath, locks] of this.locks) {
      const activeLocks = locks.filter(
        lock => !this.isLockExpired(lock) && !this.isLockStale(lock)
      );

      if (activeLocks.length === 0) {
        this.locks.delete(filePath);
      } else if (activeLocks.length < locks.length) {
        this.locks.set(filePath, activeLocks);
      }
    }
  }

  /**
   * Stop the cleanup interval
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Get statistics
   */
  getStatistics(): {
    totalLocks: number;
    totalFiles: number;
    expiredLocks: number;
    staleLocks: number;
    locksByType: Record<string, number>;
  } {
    let totalLocks = 0;
    let expiredLocks = 0;
    let staleLocks = 0;
    const locksByType: Record<string, number> = {
      read: 0,
      write: 0,
      exclusive: 0,
    };

    for (const locks of this.locks.values()) {
      for (const lock of locks) {
        totalLocks++;

        if (this.isLockExpired(lock)) {
          expiredLocks++;
        } else if (this.isLockStale(lock)) {
          staleLocks++;
        }

        locksByType[lock.type]++;
      }
    }

    return {
      totalLocks,
      totalFiles: this.locks.size,
      expiredLocks,
      staleLocks,
      locksByType,
    };
  }

  /**
   * Clear all locks (use with caution)
   */
  clearAllLocks(): void {
    this.locks.clear();
  }

  /**
   * Try to acquire a lock without waiting
   */
  tryLock(request: LockRequest): LockResult {
    if (this.canAcquireLock(request.filePath, request.type)) {
      const timeout = request.timeout || this.defaultTimeout;
      const expiresAt = Date.now() + timeout;
      return this.grantLock(request, expiresAt);
    }

    return {
      success: false,
      error: 'Lock is currently held by another process',
    };
  }

  /**
   * Upgrade a read lock to a write lock
   */
  async upgradeLock(lockId: string, timeout?: number): Promise<LockResult> {
    // Find the lock
    for (const [filePath, locks] of this.locks) {
      const lockIndex = locks.findIndex(l => l.lockId === lockId);
      if (lockIndex !== -1) {
        const lock = locks[lockIndex];

        // Can only upgrade read locks
        if (lock.type !== 'read') {
          return {
            success: false,
            error: 'Can only upgrade read locks',
          };
        }

        // Remove the read lock temporarily
        locks.splice(lockIndex, 1);

        // Try to acquire write lock
        const result = await this.acquireLock({
          filePath,
          ownerId: lock.ownerId,
          type: 'write',
          timeout,
          metadata: lock.metadata,
        });

        // If failed, restore the read lock
        if (!result.success) {
          locks.splice(lockIndex, 0, lock);
        }

        return result;
      }
    }

    return {
      success: false,
      error: 'Lock not found',
    };
  }

  /**
   * Downgrade a write lock to a read lock
   */
  downgradeLock(lockId: string): boolean {
    for (const locks of this.locks.values()) {
      const lock = locks.find(l => l.lockId === lockId);
      if (lock && (lock.type === 'write' || lock.type === 'exclusive')) {
        lock.type = 'read';
        return true;
      }
    }
    return false;
  }

  /**
   * Set the default timeout
   */
  setDefaultTimeout(timeout: number): void {
    this.defaultTimeout = timeout;
  }

  /**
   * Get the default timeout
   */
  getDefaultTimeout(): number {
    return this.defaultTimeout;
  }

  /**
   * Set the stale lock threshold
   */
  setStaleLockThreshold(threshold: number): void {
    this.staleLockThreshold = threshold;
  }

  /**
   * Get the stale lock threshold
   */
  getStaleLockThreshold(): number {
    return this.staleLockThreshold;
  }

  /**
   * Destroy the lock manager and clean up resources
   */
  destroy(): void {
    this.stopCleanup();
    this.clearAllLocks();
  }
}

/**
 * Create a file lock manager instance
 */
export function createFileLockManager(
  defaultTimeout?: number,
  staleLockThreshold?: number
): FileLockManager {
  return new FileLockManager(defaultTimeout, staleLockThreshold);
}
