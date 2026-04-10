/**
 * NCO Cross-Verification System
 *
 * A background cross-verification system where completed tasks by one AI worker
 * are verified by another AI worker. This ensures code quality and catches
 * issues before they propagate.
 *
 * ## Features
 * - Automatic verification queuing on task completion
 * - Priority-based queue processing
 * - Different AI worker for verification (never the same as original)
 * - Comprehensive verification checklist
 * - Event-driven architecture for status updates
 * - SQLite persistence for audit trail
 *
 * ## Usage
 *
 * ```typescript
 * import {
 *   verificationManager,
 *   type CrossVerification,
 * } from '../cross-verification';
 *
 * // Submit a task for verification
 * const verification = verificationManager.submit({
 *   taskId: 'task-123',
 *   originalWorker: 'claude-code',
 *   taskDescription: 'Implement feature X',
 *   modifiedFiles: ['src/lib/feature.ts'],
 *   priority: 'high',
 * });
 *
 * // Listen for verification events
 * verificationManager.on('approved', (event) => {
 *   console.log(`Task ${event.verification.taskId} approved!`);
 * });
 *
 * verificationManager.on('rejected', (event) => {
 *   console.log(`Task ${event.verification.taskId} rejected:`, event.verification.feedback);
 * });
 *
 * // Get verification status
 * const status = verificationManager.get(verification?.id ?? '');
 *
 * // Get queue statistics
 * const stats = verificationManager.getStats();
 * ```
 *
 * ## Verification Checklist
 *
 * Each verification checks:
 * - **compiles**: Code compiles without errors
 * - **lintPasses**: Lint passes without errors/warnings
 * - **followsConventions**: Follows project conventions
 * - **noSecurityIssues**: No security vulnerabilities
 * - **accomplishesGoal**: Task accomplishes stated goal
 *
 * ## Verification Statuses
 *
 * - **pending**: Queued for verification
 * - **in_progress**: Currently being verified
 * - **approved**: Verification passed
 * - **needs_revision**: Minor issues found
 * - **rejected**: Significant issues found
 *
 * @module cross-verification
 * @version 1.0.0
 */

// ============================================================================
// Type Exports
// ============================================================================

export type {
  // Core types
  CrossVerification,
  VerificationRequest,
  VerificationResult,
  VerificationMetadata,

  // Status types
  VerificationStatus,
  VerificationPriority,
  RejectionReason,

  // Checklist types
  VerificationChecklist,
  DetailedVerificationChecklist,
  DetailedChecklistItem,

  // Queue types
  VerificationQueueItem,
  QueueStats,

  // Event types
  VerificationEventType,
  VerificationEvent,
  VerificationEventListener,

  // Configuration types
  CrossVerificationConfig,

  // SQLite types
  CrossVerificationRow,
} from './types';

// ============================================================================
// Constant Exports
// ============================================================================

export { DEFAULT_CROSS_VERIFICATION_CONFIG } from './types';

// ============================================================================
// Utility Exports
// ============================================================================

export {
  rowToVerification,
  verificationToRowValues,
} from './types';

// ============================================================================
// Queue Exports
// ============================================================================

export {
  VerificationQueue,
  getVerificationQueue,
  resetVerificationQueue,
} from './verification-queue';

// ============================================================================
// Manager Exports
// ============================================================================

export {
  VerificationManager,
  getVerificationManager,
  resetVerificationManager,
  verificationManager,
} from './verification-manager';

// ============================================================================
// Convenience Functions
// ============================================================================

import type { VerificationRequest, CrossVerification } from './types';
import { getVerificationManager } from './verification-manager';

/**
 * Submit a task for cross-verification
 *
 * This is a convenience function that submits a task to the verification queue.
 * The task will be verified by a different AI than the one who completed it.
 *
 * @param request - Verification request
 * @returns The created verification or null if disabled/queue full
 */
export function submitForVerification(
  request: VerificationRequest
): CrossVerification | null {
  return getVerificationManager().submit(request);
}

/**
 * Get verification status for a task
 *
 * @param taskId - The original task ID
 * @returns The verification status or null if not found
 */
export function getVerificationForTask(taskId: string): CrossVerification | null {
  return getVerificationManager().getByTaskId(taskId);
}

/**
 * Check if a task has been verified and approved
 *
 * @param taskId - The original task ID
 * @returns True if the task has been verified and approved
 */
export function isTaskVerified(taskId: string): boolean {
  const verification = getVerificationManager().getByTaskId(taskId);
  return verification?.status === 'approved';
}

/**
 * Initialize the cross-verification system
 *
 * Call this during application startup to enable automatic verification.
 */
export function initCrossVerification(): void {
  getVerificationManager().init();
}

/**
 * Dispose the cross-verification system
 *
 * Call this during application shutdown to clean up resources.
 */
export function disposeCrossVerification(): void {
  const manager = getVerificationManager();
  manager.dispose();
}

// ============================================================================
// Default Export
// ============================================================================

export default {
  // Manager instance
  manager: getVerificationManager,

  // Convenience functions
  submit: submitForVerification,
  getForTask: getVerificationForTask,
  isVerified: isTaskVerified,
  init: initCrossVerification,
  dispose: disposeCrossVerification,
};
