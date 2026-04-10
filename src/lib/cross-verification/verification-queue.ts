/**
 * Verification Queue
 *
 * Manages the queue of pending cross-verifications.
 * Provides priority-based ordering and rate limiting.
 *
 * @module cross-verification/verification-queue
 * @version 1.0.0
 */

import type { AIProvider } from '@/types/ai-provider';
import { ALL_AI_PROVIDERS } from '@/types/ai-provider';
import type {
  CrossVerification,
  VerificationRequest,
  VerificationQueueItem,
  QueueStats,
  VerificationPriority,
  VerificationChecklist,
  CrossVerificationConfig,
} from './types';
import { DEFAULT_CROSS_VERIFICATION_CONFIG } from './types';

import { systemLogger } from '../logger';
// ============================================================================
// Priority Weights
// ============================================================================

const PRIORITY_WEIGHTS: Record<VerificationPriority, number> = {
  urgent: 100,
  high: 75,
  normal: 50,
  low: 25,
};

// ============================================================================
// ID Generation
// ============================================================================

/**
 * Generate a unique verification ID
 */
function generateVerificationId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `cv-${timestamp}-${random}`;
}

// ============================================================================
// Verifier Selection
// ============================================================================

/**
 * Select a verifying worker different from the original worker
 * Uses round-robin with availability checks
 */
function selectVerifyingWorker(
  originalWorker: AIProvider,
  excludeProviders: AIProvider[],
  recentVerifiers: AIProvider[]
): AIProvider | null {
  // Get available providers (excluding original and explicitly excluded)
  const excluded = new Set([originalWorker, ...excludeProviders]);
  const available = ALL_AI_PROVIDERS.filter((p) => !excluded.has(p));

  if (available.length === 0) {
    return null;
  }

  // Prefer providers that haven't verified recently (load balancing)
  const recentSet = new Set(recentVerifiers.slice(-5));
  const preferred = available.filter((p) => !recentSet.has(p));

  if (preferred.length > 0) {
    // Random selection from preferred
    return preferred[Math.floor(Math.random() * preferred.length)];
  }

  // Fall back to any available
  return available[Math.floor(Math.random() * available.length)];
}

// ============================================================================
// Verification Queue Class
// ============================================================================

/**
 * Verification Queue Manager
 *
 * Manages pending verifications with priority ordering
 */
export class VerificationQueue {
  private queue: CrossVerification[] = [];
  private inProgress: Map<string, CrossVerification> = new Map();
  private completed: CrossVerification[] = [];
  private recentVerifiers: AIProvider[] = [];
  private config: CrossVerificationConfig;
  private completedLastHour: number = 0;
  private totalWaitTime: number = 0;
  private totalVerificationTime: number = 0;
  private approvedCount: number = 0;
  private totalCompletedCount: number = 0;

  constructor(config: Partial<CrossVerificationConfig> = {}) {
    this.config = { ...DEFAULT_CROSS_VERIFICATION_CONFIG, ...config };

    // Reset hourly stats every hour
    setInterval(() => {
      this.completedLastHour = 0;
    }, 60 * 60 * 1000);
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<CrossVerificationConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): CrossVerificationConfig {
    return { ...this.config };
  }

  /**
   * Add a verification request to the queue
   */
  enqueue(request: VerificationRequest): CrossVerification | null {
    if (!this.config.enabled) {
      if (this.config.debug) {
        systemLogger.info('[VerificationQueue] Queue is disabled');
      }
      return null;
    }

    if (this.queue.length >= this.config.maxQueueSize) {
      if (this.config.debug) {
        systemLogger.info('[VerificationQueue] Queue is full');
      }
      return null;
    }

    // Select verifying worker
    const verifyingWorker = selectVerifyingWorker(
      request.originalWorker,
      this.config.excludeProviders,
      this.recentVerifiers
    );

    if (!verifyingWorker) {
      if (this.config.debug) {
        systemLogger.info('[VerificationQueue] No available verifying worker');
      }
      return null;
    }

    // Track verifier for load balancing
    this.recentVerifiers.push(verifyingWorker);
    if (this.recentVerifiers.length > 20) {
      this.recentVerifiers.shift();
    }

    // Create verification record
    const verification: CrossVerification = {
      id: generateVerificationId(),
      taskId: request.taskId,
      originalWorker: request.originalWorker,
      verifyingWorker,
      status: 'pending',
      priority: request.priority || 'normal',
      submittedAt: new Date(),
      checklist: {
        compiles: false,
        lintPasses: false,
        followsConventions: false,
        noSecurityIssues: false,
        accomplishesGoal: false,
      },
      attemptCount: 0,
      maxAttempts: this.config.defaultMaxAttempts,
      workspaceId: request.workspaceId,
      metadata: {
        taskDescription: request.taskDescription,
        modifiedFiles: request.modifiedFiles,
        ...request.metadata,
      },
    };

    // Add to queue in priority order
    this.insertByPriority(verification);

    if (this.config.debug) {
      systemLogger.info(
        `[VerificationQueue] Enqueued ${verification.id} for task ${verification.taskId}`
      );
    }

    return verification;
  }

  /**
   * Insert verification into queue maintaining priority order
   */
  private insertByPriority(verification: CrossVerification): void {
    const weight = PRIORITY_WEIGHTS[verification.priority];
    const insertIndex = this.queue.findIndex(
      (v) => PRIORITY_WEIGHTS[v.priority] < weight
    );

    if (insertIndex === -1) {
      this.queue.push(verification);
    } else {
      this.queue.splice(insertIndex, 0, verification);
    }
  }

  /**
   * Get the next verification to process
   */
  dequeue(): CrossVerification | null {
    if (this.queue.length === 0) {
      return null;
    }

    if (this.inProgress.size >= this.config.maxConcurrent) {
      if (this.config.debug) {
        systemLogger.info('[VerificationQueue] Max concurrent verifications reached');
      }
      return null;
    }

    const verification = this.queue.shift()!;
    verification.status = 'in_progress';
    verification.startedAt = new Date();
    verification.attemptCount++;

    this.inProgress.set(verification.id, verification);

    // Track wait time
    const waitTime =
      verification.startedAt.getTime() - verification.submittedAt.getTime();
    this.totalWaitTime += waitTime;

    if (this.config.debug) {
      systemLogger.info(
        `[VerificationQueue] Dequeued ${verification.id} (waited ${waitTime}ms)`
      );
    }

    return verification;
  }

  /**
   * Mark a verification as complete
   */
  complete(
    verificationId: string,
    result: {
      status: 'approved' | 'needs_revision' | 'rejected';
      checklist: VerificationChecklist;
      feedback?: string;
      rejectionReason?: string;
    }
  ): CrossVerification | null {
    const verification = this.inProgress.get(verificationId);
    if (!verification) {
      return null;
    }

    this.inProgress.delete(verificationId);

    verification.status = result.status;
    verification.completedAt = new Date();
    verification.checklist = result.checklist;
    verification.feedback = result.feedback;
    if (result.rejectionReason) {
      verification.rejectionReason = result.rejectionReason as CrossVerification['rejectionReason'];
    }

    // Track stats
    const verificationTime =
      verification.completedAt.getTime() -
      (verification.startedAt?.getTime() || verification.submittedAt.getTime());
    this.totalVerificationTime += verificationTime;
    this.completedLastHour++;
    this.totalCompletedCount++;

    if (result.status === 'approved') {
      this.approvedCount++;
    }

    // Keep last 100 completed
    this.completed.push(verification);
    if (this.completed.length > 100) {
      this.completed.shift();
    }

    if (this.config.debug) {
      systemLogger.info(
        `[VerificationQueue] Completed ${verificationId} with status ${result.status}`
      );
    }

    return verification;
  }

  /**
   * Retry a verification (re-queue with new verifier)
   */
  retry(verificationId: string): CrossVerification | null {
    const verification = this.inProgress.get(verificationId);
    if (!verification) {
      return null;
    }

    if (verification.attemptCount >= verification.maxAttempts) {
      // Max attempts reached, mark as rejected
      return this.complete(verificationId, {
        status: 'rejected',
        checklist: verification.checklist,
        feedback: 'Maximum verification attempts reached',
        rejectionReason: 'other',
      });
    }

    this.inProgress.delete(verificationId);

    // Select new verifier
    const newVerifier = selectVerifyingWorker(
      verification.originalWorker,
      [...this.config.excludeProviders, verification.verifyingWorker],
      this.recentVerifiers
    );

    if (!newVerifier) {
      // No alternative verifier available
      return this.complete(verificationId, {
        status: 'rejected',
        checklist: verification.checklist,
        feedback: 'No alternative verifier available',
        rejectionReason: 'other',
      });
    }

    verification.verifyingWorker = newVerifier;
    verification.status = 'pending';
    verification.startedAt = undefined;

    // Re-queue with high priority
    verification.priority = 'high';
    this.insertByPriority(verification);

    if (this.config.debug) {
      systemLogger.info(
        `[VerificationQueue] Retrying ${verificationId} with ${newVerifier}`
      );
    }

    return verification;
  }

  /**
   * Fail a verification (timeout or error)
   */
  fail(verificationId: string, error: string): CrossVerification | null {
    const verification = this.inProgress.get(verificationId);
    if (!verification) {
      return null;
    }

    if (this.config.debug) {
      systemLogger.info(
        `[VerificationQueue] Failed ${verificationId}: ${error}`
      );
    }

    // Attempt retry if possible
    if (verification.attemptCount < verification.maxAttempts) {
      return this.retry(verificationId);
    }

    // Otherwise mark as rejected
    return this.complete(verificationId, {
      status: 'rejected',
      checklist: verification.checklist,
      feedback: error,
      rejectionReason: 'other',
    });
  }

  /**
   * Get a verification by ID
   */
  get(verificationId: string): CrossVerification | null {
    // Check in-progress first
    const inProgress = this.inProgress.get(verificationId);
    if (inProgress) {
      return inProgress;
    }

    // Check queue
    const queued = this.queue.find((v) => v.id === verificationId);
    if (queued) {
      return queued;
    }

    // Check completed
    const completed = this.completed.find((v) => v.id === verificationId);
    if (completed) {
      return completed;
    }

    return null;
  }

  /**
   * Get verification by task ID
   */
  getByTaskId(taskId: string): CrossVerification | null {
    // Check in-progress
    for (const v of this.inProgress.values()) {
      if (v.taskId === taskId) {
        return v;
      }
    }

    // Check queue
    const queued = this.queue.find((v) => v.taskId === taskId);
    if (queued) {
      return queued;
    }

    // Check completed (most recent first)
    for (let i = this.completed.length - 1; i >= 0; i--) {
      if (this.completed[i].taskId === taskId) {
        return this.completed[i];
      }
    }

    return null;
  }

  /**
   * Get all queued items with positions
   */
  getQueuedItems(): VerificationQueueItem[] {
    const avgVerificationTime =
      this.totalCompletedCount > 0
        ? this.totalVerificationTime / this.totalCompletedCount
        : 60000; // Default 1 minute

    return this.queue.map((verification, index) => ({
      verification,
      position: index + 1,
      estimatedWaitMs: (index + 1) * avgVerificationTime,
      queuedAt: verification.submittedAt,
    }));
  }

  /**
   * Get queue statistics
   */
  getStats(): QueueStats {
    const avgWait =
      this.totalCompletedCount > 0
        ? this.totalWaitTime / this.totalCompletedCount
        : 0;
    const avgVerification =
      this.totalCompletedCount > 0
        ? this.totalVerificationTime / this.totalCompletedCount
        : 0;
    const approvalRate =
      this.totalCompletedCount > 0
        ? this.approvedCount / this.totalCompletedCount
        : 0;

    // Count queued by provider
    const queuedByProvider: Record<AIProvider, number> = {} as Record<
      AIProvider,
      number
    >;
    for (const provider of ALL_AI_PROVIDERS) {
      queuedByProvider[provider] = 0;
    }
    for (const v of this.queue) {
      queuedByProvider[v.originalWorker]++;
    }

    return {
      totalQueued: this.queue.length,
      inProgress: this.inProgress.size,
      completedLastHour: this.completedLastHour,
      averageWaitMs: avgWait,
      averageVerificationMs: avgVerification,
      approvalRate,
      queuedByProvider,
    };
  }

  /**
   * Get all in-progress verifications
   */
  getInProgress(): CrossVerification[] {
    return Array.from(this.inProgress.values());
  }

  /**
   * Get recent completed verifications
   */
  getCompleted(limit: number = 10): CrossVerification[] {
    return this.completed.slice(-limit).reverse();
  }

  /**
   * Clear the queue (for testing or reset)
   */
  clear(): void {
    this.queue = [];
    this.inProgress.clear();
    this.completed = [];
    this.recentVerifiers = [];
    this.completedLastHour = 0;
    this.totalWaitTime = 0;
    this.totalVerificationTime = 0;
    this.approvedCount = 0;
    this.totalCompletedCount = 0;
  }

  /**
   * Get queue size
   */
  get size(): number {
    return this.queue.length;
  }

  /**
   * Check if queue is empty
   */
  get isEmpty(): boolean {
    return this.queue.length === 0;
  }

  /**
   * Check if there are items in progress
   */
  get hasInProgress(): boolean {
    return this.inProgress.size > 0;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let queueInstance: VerificationQueue | null = null;

/**
 * Get the singleton verification queue instance
 */
export function getVerificationQueue(
  config?: Partial<CrossVerificationConfig>
): VerificationQueue {
  if (!queueInstance) {
    queueInstance = new VerificationQueue(config);
  } else if (config) {
    queueInstance.updateConfig(config);
  }
  return queueInstance;
}

/**
 * Reset the singleton instance (for testing)
 */
export function resetVerificationQueue(): void {
  if (queueInstance) {
    queueInstance.clear();
  }
  queueInstance = null;
}

export default VerificationQueue;
