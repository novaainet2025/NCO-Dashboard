/**
 * Verification Manager
 *
 * Core logic for managing AI cross-verifications.
 * Handles the verification workflow, AI communication, and result processing.
 *
 * @module cross-verification/verification-manager
 * @version 1.0.0
 */

import type { AIProvider } from '@/types/ai-provider';
import { AI_DISPLAY_NAMES } from '../constants';
import type {
  CrossVerification,
  VerificationRequest,
  VerificationResult,
  VerificationEvent,
  VerificationEventListener,
  VerificationEventType,
  VerificationChecklist,
  DetailedVerificationChecklist,
  DetailedChecklistItem,
  CrossVerificationConfig,
  VerificationStatus,
  RejectionReason,
} from './types';
import {
  DEFAULT_CROSS_VERIFICATION_CONFIG,
  rowToVerification,
  verificationToRowValues,
} from './types';
import { VerificationQueue, getVerificationQueue } from './verification-queue';

import { systemLogger } from '../logger';
// ============================================================================
// Constants
// ============================================================================

const VERIFICATION_PROMPT_TEMPLATE = `You are performing a code verification for work completed by another AI.

## Task Information
- Original Task ID: {taskId}
- Original Worker: {originalWorker}
- Task Description: {taskDescription}

## Files Modified
{modifiedFiles}

## Verification Checklist
Please verify the following and respond in JSON format:

1. **compiles**: Does the code compile without errors?
2. **lintPasses**: Does the code pass lint checks?
3. **followsConventions**: Does the code follow project conventions (naming, structure, patterns)?
4. **noSecurityIssues**: Are there any security vulnerabilities?
5. **accomplishesGoal**: Does the work accomplish the stated task goal?

## Expected Response Format
\`\`\`json
{
  "status": "approved" | "needs_revision" | "rejected",
  "checklist": {
    "compiles": true/false,
    "lintPasses": true/false,
    "followsConventions": true/false,
    "noSecurityIssues": true/false,
    "accomplishesGoal": true/false
  },
  "feedback": "Your detailed feedback here",
  "rejectionReason": "compile_error" | "lint_failure" | "convention_violation" | "security_issue" | "goal_not_achieved" | null
}
\`\`\`

Be objective and thorough in your verification.`;

// ============================================================================
// Event Emitter
// ============================================================================

class VerificationEventEmitter {
  private listeners: Map<VerificationEventType, Set<VerificationEventListener>> =
    new Map();
  private allListeners: Set<VerificationEventListener> = new Set();

  on(type: VerificationEventType | '*', listener: VerificationEventListener): void {
    if (type === '*') {
      this.allListeners.add(listener);
    } else {
      if (!this.listeners.has(type)) {
        this.listeners.set(type, new Set());
      }
      this.listeners.get(type)!.add(listener);
    }
  }

  off(type: VerificationEventType | '*', listener: VerificationEventListener): void {
    if (type === '*') {
      this.allListeners.delete(listener);
    } else {
      this.listeners.get(type)?.delete(listener);
    }
  }

  emit(event: VerificationEvent): void {
    // Notify specific listeners
    const typeListeners = this.listeners.get(event.type);
    if (typeListeners) {
      for (const listener of typeListeners) {
        try {
          listener(event);
        } catch (error) {
          systemLogger.error('[VerificationManager] Event listener error:', error);
        }
      }
    }

    // Notify all listeners
    for (const listener of this.allListeners) {
      try {
        listener(event);
      } catch (error) {
        systemLogger.error('[VerificationManager] Event listener error:', error);
      }
    }
  }
}

// ============================================================================
// Verification Manager Class
// ============================================================================

/**
 * Cross-Verification Manager
 *
 * Manages the entire verification lifecycle including:
 * - Queuing verifications
 * - Processing verification requests
 * - Communicating with AI workers
 * - Storing results
 */
export class VerificationManager {
  private config: CrossVerificationConfig;
  private queue: VerificationQueue;
  private events: VerificationEventEmitter;
  private isProcessing: boolean = false;
  private processInterval: ReturnType<typeof setInterval> | null = null;
  private activeTimeouts: Map<string, ReturnType<typeof setTimeout>> = new Map();

  constructor(config: Partial<CrossVerificationConfig> = {}) {
    this.config = { ...DEFAULT_CROSS_VERIFICATION_CONFIG, ...config };
    this.queue = getVerificationQueue(this.config);
    this.events = new VerificationEventEmitter();
  }

  // ==========================================================================
  // Configuration
  // ==========================================================================

  /**
   * Update configuration
   */
  updateConfig(config: Partial<CrossVerificationConfig>): void {
    this.config = { ...this.config, ...config };
    this.queue.updateConfig(this.config);
  }

  /**
   * Get current configuration
   */
  getConfig(): CrossVerificationConfig {
    return { ...this.config };
  }

  // ==========================================================================
  // Event Handling
  // ==========================================================================

  /**
   * Subscribe to verification events
   */
  on(
    type: VerificationEventType | '*',
    listener: VerificationEventListener
  ): void {
    this.events.on(type, listener);
  }

  /**
   * Unsubscribe from verification events
   */
  off(
    type: VerificationEventType | '*',
    listener: VerificationEventListener
  ): void {
    this.events.off(type, listener);
  }

  /**
   * Emit a verification event
   */
  private emitEvent(
    type: VerificationEventType,
    verification: CrossVerification,
    previousStatus?: VerificationStatus,
    error?: string
  ): void {
    this.events.emit({
      type,
      verification,
      timestamp: new Date(),
      previousStatus,
      error,
    });
  }

  // ==========================================================================
  // Queue Management
  // ==========================================================================

  /**
   * Submit a task for verification
   */
  submit(request: VerificationRequest): CrossVerification | null {
    if (!this.config.enabled) {
      if (this.config.debug) {
        systemLogger.info('[VerificationManager] System is disabled');
      }
      return null;
    }

    const verification = this.queue.enqueue(request);

    if (verification) {
      this.emitEvent('queued', verification);

      // Auto-start processing if not already running
      if (!this.isProcessing) {
        this.startProcessing();
      }
    }

    return verification;
  }

  /**
   * Get a verification by ID
   */
  get(verificationId: string): CrossVerification | null {
    return this.queue.get(verificationId);
  }

  /**
   * Get verification by task ID
   */
  getByTaskId(taskId: string): CrossVerification | null {
    return this.queue.getByTaskId(taskId);
  }

  /**
   * Get queue statistics
   */
  getStats() {
    return this.queue.getStats();
  }

  /**
   * Get all pending verifications
   */
  getPending() {
    return this.queue.getQueuedItems();
  }

  /**
   * Get all in-progress verifications
   */
  getInProgress() {
    return this.queue.getInProgress();
  }

  /**
   * Get recent completed verifications
   */
  getCompleted(limit: number = 10) {
    return this.queue.getCompleted(limit);
  }

  // ==========================================================================
  // Processing
  // ==========================================================================

  /**
   * Start background processing
   */
  startProcessing(): void {
    if (this.isProcessing) {
      return;
    }

    this.isProcessing = true;

    // Process immediately
    this.processNextBatch().catch((error) => {
      systemLogger.error('[VerificationManager] Processing error:', error);
    });

    // Set up interval for continuous processing
    this.processInterval = setInterval(() => {
      if (!this.queue.isEmpty || this.queue.hasInProgress) {
        this.processNextBatch().catch((error) => {
          systemLogger.error('[VerificationManager] Processing error:', error);
        });
      }
    }, 5000); // Check every 5 seconds

    if (this.config.debug) {
      systemLogger.info('[VerificationManager] Started processing');
    }
  }

  /**
   * Stop background processing
   */
  stopProcessing(): void {
    this.isProcessing = false;

    if (this.processInterval) {
      clearInterval(this.processInterval);
      this.processInterval = null;
    }

    // Clear all timeouts
    for (const timeout of this.activeTimeouts.values()) {
      clearTimeout(timeout);
    }
    this.activeTimeouts.clear();

    if (this.config.debug) {
      systemLogger.info('[VerificationManager] Stopped processing');
    }
  }

  /**
   * Process the next batch of verifications
   */
  private async processNextBatch(): Promise<void> {
    const stats = this.queue.getStats();

    // Process up to maxConcurrent - inProgress items
    const slotsAvailable = this.config.maxConcurrent - stats.inProgress;

    for (let i = 0; i < slotsAvailable; i++) {
      const verification = this.queue.dequeue();
      if (!verification) {
        break;
      }

      // Process asynchronously (non-blocking)
      this.processVerification(verification).catch((error) => {
        systemLogger.error(
          `[VerificationManager] Error processing ${verification.id}:`,
          error
        );
      });
    }
  }

  /**
   * Process a single verification
   */
  private async processVerification(
    verification: CrossVerification
  ): Promise<VerificationResult> {
    const previousStatus = verification.status;
    this.emitEvent('started', verification, previousStatus);

    // Set timeout
    const timeoutPromise = new Promise<never>((_, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Verification timed out'));
      }, this.config.verificationTimeoutMs);
      this.activeTimeouts.set(verification.id, timeout);
    });

    try {
      // Run verification with timeout
      const result = await Promise.race([
        this.executeVerification(verification),
        timeoutPromise,
      ]);

      // Clear timeout
      const timeout = this.activeTimeouts.get(verification.id);
      if (timeout) {
        clearTimeout(timeout);
        this.activeTimeouts.delete(verification.id);
      }

      // Complete the verification
      const completed = this.queue.complete(verification.id, {
        status: result.status as 'approved' | 'needs_revision' | 'rejected',
        checklist: result.checklist,
        feedback: result.feedback,
        rejectionReason: result.rejectionReason,
      });

      if (completed) {
        this.emitEvent(
          result.status as VerificationEventType,
          completed,
          previousStatus
        );
      }

      return result;
    } catch (error) {
      // Clear timeout
      const timeout = this.activeTimeouts.get(verification.id);
      if (timeout) {
        clearTimeout(timeout);
        this.activeTimeouts.delete(verification.id);
      }

      const errorMessage =
        error instanceof Error ? error.message : String(error);

      // Attempt retry
      const retried = this.queue.fail(verification.id, errorMessage);
      if (retried) {
        if (retried.status === 'pending') {
          this.emitEvent('retrying', retried, previousStatus, errorMessage);
        } else {
          this.emitEvent('failed', retried, previousStatus, errorMessage);
        }
      }

      throw error;
    }
  }

  /**
   * Execute the actual verification logic
   */
  private async executeVerification(
    verification: CrossVerification
  ): Promise<VerificationResult> {
    const startTime = Date.now();

    // Build the verification prompt
    const prompt = this.buildVerificationPrompt(verification);

    // Call the verifying AI
    const response = await this.callVerifyingWorker(
      verification.verifyingWorker,
      prompt,
      verification
    );

    // Parse the response
    const parsed = this.parseVerificationResponse(response);

    const result: VerificationResult = {
      verificationId: verification.id,
      status: parsed.status,
      verifyingWorker: verification.verifyingWorker,
      checklist: parsed.checklist,
      detailedChecklist: this.config.enableDetailedChecklist
        ? parsed.detailedChecklist
        : undefined,
      feedback: parsed.feedback,
      rejectionReason: parsed.rejectionReason,
      durationMs: Date.now() - startTime,
      completedAt: new Date(),
    };

    if (this.config.debug) {
      systemLogger.info(
        `[VerificationManager] Verification ${verification.id} completed:`,
        result.status
      );
    }

    return result;
  }

  /**
   * Build the verification prompt
   */
  private buildVerificationPrompt(verification: CrossVerification): string {
    const metadata = verification.metadata || {};
    const modifiedFiles =
      Array.isArray(metadata.modifiedFiles) && metadata.modifiedFiles.length > 0
        ? metadata.modifiedFiles.map((f) => `- ${f}`).join('\n')
        : '(No files specified)';

    return VERIFICATION_PROMPT_TEMPLATE.replace('{taskId}', verification.taskId)
      .replace(
        '{originalWorker}',
        AI_DISPLAY_NAMES[verification.originalWorker] ||
          verification.originalWorker
      )
      .replace(
        '{taskDescription}',
        (metadata.taskDescription as string) || '(No description provided)'
      )
      .replace('{modifiedFiles}', modifiedFiles);
  }

  /**
   * Call the verifying AI worker
   * This integrates with the NCO client for task submission
   */
  private async callVerifyingWorker(
    worker: AIProvider,
    prompt: string,
    verification: CrossVerification
  ): Promise<string> {
    // Dynamic import to avoid circular dependencies
    const { ncoClient } = await import('@/lib/nco-client');

    try {
      const result = await ncoClient.submitTask({
        ai: worker,
        prompt,
        metadata: {
          source: 'cross-verification',
          verificationId: verification.id,
          taskId: verification.taskId,
          workspaceId: verification.workspaceId,
        },
      });

      // Wait for completion
      const completed = await ncoClient.waitForTask(result.taskId, worker, {
        maxWaitTime: this.config.verificationTimeoutMs,
      });

      if (completed.status === 'completed' && completed.result?.response) {
        return completed.result.response;
      }

      if (completed.status === 'failed') {
        throw new Error(completed.error || 'Verification task failed');
      }

      throw new Error('Verification task did not return a response');
    } catch (error) {
      if (this.config.debug) {
        systemLogger.error(
          `[VerificationManager] Error calling ${worker}:`,
          error
        );
      }
      throw error;
    }
  }

  /**
   * Parse the AI's verification response
   */
  private parseVerificationResponse(response: string): {
    status: VerificationStatus;
    checklist: VerificationChecklist;
    detailedChecklist?: DetailedVerificationChecklist;
    feedback?: string;
    rejectionReason?: RejectionReason;
  } {
    // Default fallback
    const defaultResult = {
      status: 'needs_revision' as VerificationStatus,
      checklist: {
        compiles: false,
        lintPasses: false,
        followsConventions: false,
        noSecurityIssues: false,
        accomplishesGoal: false,
      },
      feedback: 'Could not parse verification response',
    };

    try {
      // Extract JSON from response
      const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
      const jsonStr = jsonMatch ? jsonMatch[1] : response;

      // Try to find JSON object
      const objectMatch = jsonStr.match(/\{[\s\S]*\}/);
      if (!objectMatch) {
        return defaultResult;
      }

      const parsed = JSON.parse(objectMatch[0]);

      // Validate status
      const status = ['approved', 'needs_revision', 'rejected'].includes(
        parsed.status
      )
        ? (parsed.status as VerificationStatus)
        : 'needs_revision';

      // Extract checklist
      const checklist: VerificationChecklist = {
        compiles: Boolean(parsed.checklist?.compiles),
        lintPasses: Boolean(parsed.checklist?.lintPasses),
        followsConventions: Boolean(parsed.checklist?.followsConventions),
        noSecurityIssues: Boolean(parsed.checklist?.noSecurityIssues),
        accomplishesGoal: Boolean(parsed.checklist?.accomplishesGoal),
      };

      // Build detailed checklist if enabled
      let detailedChecklist: DetailedVerificationChecklist | undefined;
      if (this.config.enableDetailedChecklist && parsed.checklist) {
        detailedChecklist = {
          compiles: this.parseDetailedItem(parsed.checklist.compiles),
          lintPasses: this.parseDetailedItem(parsed.checklist.lintPasses),
          followsConventions: this.parseDetailedItem(
            parsed.checklist.followsConventions
          ),
          noSecurityIssues: this.parseDetailedItem(
            parsed.checklist.noSecurityIssues
          ),
          accomplishesGoal: this.parseDetailedItem(
            parsed.checklist.accomplishesGoal
          ),
        };
      }

      // Validate rejection reason
      const validReasons: RejectionReason[] = [
        'compile_error',
        'lint_failure',
        'convention_violation',
        'security_issue',
        'goal_not_achieved',
        'other',
      ];
      const rejectionReason = validReasons.includes(parsed.rejectionReason)
        ? (parsed.rejectionReason as RejectionReason)
        : undefined;

      return {
        status,
        checklist,
        detailedChecklist,
        feedback: parsed.feedback || undefined,
        rejectionReason,
      };
    } catch (error) {
      if (this.config.debug) {
        systemLogger.error('[VerificationManager] Failed to parse response:', error);
      }
      return defaultResult;
    }
  }

  /**
   * Parse a detailed checklist item
   */
  private parseDetailedItem(value: unknown): DetailedChecklistItem {
    if (typeof value === 'boolean') {
      return { passed: value };
    }
    if (typeof value === 'object' && value !== null) {
      const obj = value as Record<string, unknown>;
      return {
        passed: Boolean(obj.passed ?? obj.value ?? obj.result),
        message: typeof obj.message === 'string' ? obj.message : undefined,
        severity:
          obj.severity === 'warning' || obj.severity === 'error'
            ? obj.severity
            : obj.severity === 'info'
            ? 'info'
            : undefined,
        affectedLines: Array.isArray(obj.affectedLines)
          ? obj.affectedLines.filter((n) => typeof n === 'number')
          : undefined,
        affectedFiles: Array.isArray(obj.affectedFiles)
          ? obj.affectedFiles.filter((s) => typeof s === 'string')
          : undefined,
      };
    }
    return { passed: false };
  }

  // ==========================================================================
  // SQLite Integration
  // ==========================================================================

  /**
   * Store verification result to SQLite
   * This should be called by the Vite plugin or API handler
   */
  async storeToDatabase(verification: CrossVerification): Promise<void> {
    // This is a placeholder - actual implementation depends on
    // how the project accesses SQLite (likely via API endpoints)
    const rowValues = verificationToRowValues(verification);

    if (this.config.debug) {
      systemLogger.info('[VerificationManager] Would store to DB:', rowValues);
    }

    // In a real implementation, this would:
    // 1. POST to /api/cross-verifications with the row values
    // 2. Or use a direct SQLite connection if available
  }

  /**
   * Load verification from SQLite
   */
  async loadFromDatabase(verificationId: string): Promise<CrossVerification | null> {
    // Placeholder for SQLite loading
    if (this.config.debug) {
      systemLogger.info('[VerificationManager] Would load from DB:', verificationId);
    }
    return null;
  }

  // ==========================================================================
  // Lifecycle
  // ==========================================================================

  /**
   * Initialize the verification manager
   */
  init(): void {
    if (this.config.enabled && this.config.autoVerify) {
      this.startProcessing();
    }

    if (this.config.debug) {
      systemLogger.info('[VerificationManager] Initialized');
    }
  }

  /**
   * Dispose the verification manager
   */
  dispose(): void {
    this.stopProcessing();
    this.queue.clear();

    if (this.config.debug) {
      systemLogger.info('[VerificationManager] Disposed');
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let managerInstance: VerificationManager | null = null;

/**
 * Get the singleton verification manager instance
 */
export function getVerificationManager(
  config?: Partial<CrossVerificationConfig>
): VerificationManager {
  if (!managerInstance) {
    managerInstance = new VerificationManager(config);
    managerInstance.init();
  } else if (config) {
    managerInstance.updateConfig(config);
  }
  return managerInstance;
}

/**
 * Reset the singleton instance (for testing)
 */
export function resetVerificationManager(): void {
  if (managerInstance) {
    managerInstance.dispose();
  }
  managerInstance = null;
}

/**
 * Convenience export for direct manager access
 */
export const verificationManager = {
  get instance(): VerificationManager {
    return getVerificationManager();
  },

  submit: (request: VerificationRequest) =>
    getVerificationManager().submit(request),

  get: (id: string) => getVerificationManager().get(id),

  getByTaskId: (taskId: string) =>
    getVerificationManager().getByTaskId(taskId),

  getStats: () => getVerificationManager().getStats(),

  on: (
    type: VerificationEventType | '*',
    listener: VerificationEventListener
  ) => getVerificationManager().on(type, listener),

  off: (
    type: VerificationEventType | '*',
    listener: VerificationEventListener
  ) => getVerificationManager().off(type, listener),
};

export default VerificationManager;
