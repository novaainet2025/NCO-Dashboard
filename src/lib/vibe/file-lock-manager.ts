/**
 * File Lock Manager
 *
 * Prevents concurrent AI modifications to the same file.
 * Critical for NCO's multi-AI collaboration modes (parallel, hive)
 * where multiple AI providers might try to write the same file simultaneously.
 *
 * Lock semantics:
 * - Exclusive write lock: only one writer at a time
 * - Locks auto-expire after timeout (default: 30s)
 * - Lock owner tracked for debugging
 */

// ============================================================================
// Types
// ============================================================================

export interface FileLock {
  /** File path being locked */
  path: string;
  /** Who holds the lock (AI provider name or 'user') */
  owner: string;
  /** When the lock was acquired */
  acquiredAt: number;
  /** When the lock expires (auto-release) */
  expiresAt: number;
  /** Reason for locking */
  reason?: string;
}

export interface LockResult {
  success: boolean;
  lock?: FileLock;
  /** If failed, who holds the current lock */
  heldBy?: string;
  /** If failed, when the current lock expires */
  expiresAt?: number;
}

export type LockEventType = 'acquired' | 'released' | 'expired' | 'denied';

export interface LockEvent {
  type: LockEventType;
  path: string;
  owner: string;
  timestamp: number;
}

// ============================================================================
// File Lock Manager
// ============================================================================

const DEFAULT_LOCK_TIMEOUT_MS = 30_000; // 30 seconds
const CLEANUP_INTERVAL_MS = 5_000; // Check for expired locks every 5s

class FileLockManager {
  private locks = new Map<string, FileLock>();
  private listeners: Array<(event: LockEvent) => void> = [];
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Start periodic cleanup of expired locks
    this.cleanupTimer = setInterval(() => this.cleanupExpired(), CLEANUP_INTERVAL_MS);
  }

  /**
   * Acquire a lock on a file path.
   */
  acquire(
    path: string,
    owner: string,
    options?: { timeoutMs?: number; reason?: string }
  ): LockResult {
    const timeoutMs = options?.timeoutMs ?? DEFAULT_LOCK_TIMEOUT_MS;
    const now = Date.now();

    // Check for existing lock
    const existing = this.locks.get(path);
    if (existing) {
      // Check if expired
      if (existing.expiresAt <= now) {
        // Expired - release and re-acquire
        this.releaseLock(path, 'expired');
      } else if (existing.owner === owner) {
        // Same owner - extend the lock
        existing.expiresAt = now + timeoutMs;
        return { success: true, lock: existing };
      } else {
        // Different owner - denied
        this.emit({ type: 'denied', path, owner, timestamp: now });
        return {
          success: false,
          heldBy: existing.owner,
          expiresAt: existing.expiresAt,
        };
      }
    }

    // Acquire new lock
    const lock: FileLock = {
      path,
      owner,
      acquiredAt: now,
      expiresAt: now + timeoutMs,
      reason: options?.reason,
    };

    this.locks.set(path, lock);
    this.emit({ type: 'acquired', path, owner, timestamp: now });
    return { success: true, lock };
  }

  /**
   * Release a lock on a file path.
   */
  release(path: string, owner: string): boolean {
    const lock = this.locks.get(path);
    if (!lock) return false;

    // Only the owner can release (or force release via releaseLock)
    if (lock.owner !== owner) return false;

    this.releaseLock(path, 'released');
    return true;
  }

  /**
   * Force release a lock regardless of owner.
   */
  forceRelease(path: string): boolean {
    if (!this.locks.has(path)) return false;
    this.releaseLock(path, 'released');
    return true;
  }

  /**
   * Check if a file is locked.
   */
  isLocked(path: string): boolean {
    const lock = this.locks.get(path);
    if (!lock) return false;

    if (lock.expiresAt <= Date.now()) {
      this.releaseLock(path, 'expired');
      return false;
    }

    return true;
  }

  /**
   * Get lock info for a file.
   */
  getLock(path: string): FileLock | null {
    const lock = this.locks.get(path);
    if (!lock) return null;

    if (lock.expiresAt <= Date.now()) {
      this.releaseLock(path, 'expired');
      return null;
    }

    return lock;
  }

  /**
   * Get all active locks.
   */
  getAllLocks(): FileLock[] {
    this.cleanupExpired();
    return Array.from(this.locks.values());
  }

  /**
   * Get locks held by a specific owner.
   */
  getLocksByOwner(owner: string): FileLock[] {
    return this.getAllLocks().filter(l => l.owner === owner);
  }

  /**
   * Release all locks held by an owner.
   */
  releaseAllByOwner(owner: string): number {
    const paths = this.getLocksByOwner(owner).map(l => l.path);
    for (const path of paths) {
      this.releaseLock(path, 'released');
    }
    return paths.length;
  }

  /**
   * Subscribe to lock events.
   */
  onLockEvent(listener: (event: LockEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /**
   * Destroy the manager and clean up resources.
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.locks.clear();
    this.listeners = [];
  }

  private releaseLock(path: string, reason: LockEventType): void {
    const lock = this.locks.get(path);
    if (lock) {
      this.locks.delete(path);
      this.emit({ type: reason, path, owner: lock.owner, timestamp: Date.now() });
    }
  }

  private cleanupExpired(): void {
    const now = Date.now();
    const entries = Array.from(this.locks.entries());
    for (const [path, lock] of entries) {
      if (lock.expiresAt <= now) {
        this.releaseLock(path, 'expired');
      }
    }
  }

  private emit(event: LockEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Don't let listener errors break the manager
      }
    }
  }
}

// ============================================================================
// Singleton
// ============================================================================

let instance: FileLockManager | null = null;

export function getFileLockManager(): FileLockManager {
  if (!instance) {
    instance = new FileLockManager();
  }
  return instance;
}

export function resetFileLockManager(): void {
  instance?.destroy();
  instance = null;
}
