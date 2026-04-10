/**
import { Check } from 'lucide-react';

 * Unified Task Status Types
 *
 * This file consolidates all TaskStatus type definitions to prevent conflicts.
 * Domain-specific status types are now clearly separated.
 */

// ============================================================================
// NCO Backend Task Status (Primary - used for API communication)
// ============================================================================

/**
 * Task status values used by NCO backend API
 * Source: NCO Gateway schemas.ts
 */
export type NCOTaskStatus =
  | 'queued'      // Task added to queue
  | 'processing'  // Task is being processed by worker
  | 'completed'   // Task completed successfully
  | 'failed'      // Task failed with error
  | 'timeout'     // Task timed out
  | 'cancelled';  // Task was cancelled

/**
 * BullMQ job status values
 * Source: BullMQ library
 */
export type BullMQJobStatus =
  | 'queued'
  | 'active'
  | 'completed'
  | 'failed'
  | 'delayed'
  | 'paused';

// ============================================================================
// Frontend Legacy Task Status (Dashboard UI)
// ============================================================================

/**
 * Legacy frontend task status values (for backwards compatibility)
 * Maps to NCOTaskStatus internally
 */
export type LegacyTaskStatus =
  | 'pending'   // Maps to 'queued'
  | 'running'   // Maps to 'processing' or 'active'
  | 'completed' // Same
  | 'failed'    // Same
  | 'invalid';  // Frontend-only validation error

/**
 * Extended task status for delegation and error handling
 */
export type ExtendedTaskStatus =
  | 'error'        // Generic error state
  | 'delegating'   // Task being delegated to another AI
  | 'daemon_issue' // Daemon process issue
  | 'retrying';    // Task being retried

/**
 * Combined Task Status for Dashboard API types
 * Used in src/types/api.ts Task interface
 */
export type TaskStatus =
  | LegacyTaskStatus
  | NCOTaskStatus
  | ExtendedTaskStatus;

// ============================================================================
// AI Collaboration Task Status (Different Domain)
// ============================================================================

/**
 * Task status for AI collaboration sessions
 * Used in src/types/ai-collaboration.ts
 * Note: This is a DIFFERENT domain from regular tasks
 */
export type CollaborationTaskStatus =
  | 'solved'      // Problem solved by AI collaboration
  | 'unsolved'    // Problem not yet solved
  | 'in_progress' // Collaboration in progress
  | 'pending';    // Waiting to start collaboration

// ============================================================================
// Task Decomposition Status (Task Master)
// ============================================================================

/**
 * Task decomposition workflow status
 * Used in src/lib/task-master/task-decomposition.ts
 */
export type DecompositionTaskStatus =
  | 'pending'     // Waiting to be processed
  | 'analyzing'   // Analyzing task requirements
  | 'decomposing' // Breaking down into subtasks
  | 'running'     // Subtasks being executed
  | 'success'     // All subtasks completed
  | 'partial'     // Some subtasks completed
  | 'failed'      // Task decomposition failed
  | 'retry';      // Retrying failed subtasks

// ============================================================================
// Status Conversion Utilities
// ============================================================================

/**
 * Convert NCO backend status to legacy frontend status
 */
export function ncoToLegacyStatus(status: NCOTaskStatus): LegacyTaskStatus {
  switch (status) {
    case 'queued':
      return 'pending';
    case 'processing':
      return 'running';
    case 'completed':
      return 'completed';
    case 'failed':
    case 'timeout':
    case 'cancelled':
      return 'failed';
    default:
      return 'pending';
  }
}

/**
 * Convert legacy frontend status to NCO backend status
 */
export function legacyToNcoStatus(status: LegacyTaskStatus): NCOTaskStatus {
  switch (status) {
    case 'pending':
      return 'queued';
    case 'running':
      return 'processing';
    case 'completed':
      return 'completed';
    case 'failed':
    case 'invalid':
      return 'failed';
    default:
      return 'queued';
  }
}

/**
 * Check if task status indicates completion (success or failure)
 */
export function isTerminalStatus(status: TaskStatus): boolean {
  return ['completed', 'failed', 'timeout', 'cancelled', 'invalid', 'error'].includes(status);
}

/**
 * Check if task status indicates active processing
 */
export function isActiveStatus(status: TaskStatus): boolean {
  return ['running', 'processing', 'active', 'delegating', 'retrying'].includes(status);
}

/**
 * Check if task status indicates waiting state
 */
export function isPendingStatus(status: TaskStatus): boolean {
  return ['pending', 'queued', 'delayed', 'paused'].includes(status);
}

/**
 * Get display-friendly status text
 */
export function getStatusDisplayText(status: TaskStatus): string {
  const statusMap: Record<string, string> = {
    pending: 'Pending',
    queued: 'Queued',
    running: 'Running',
    processing: 'Processing',
    active: 'Active',
    completed: 'Completed',
    failed: 'Failed',
    timeout: 'Timed Out',
    cancelled: 'Cancelled',
    invalid: 'Invalid',
    error: 'Error',
    delegating: 'Delegating',
    daemon_issue: 'Daemon Issue',
    retrying: 'Retrying',
    delayed: 'Delayed',
    paused: 'Paused',
  };
  return statusMap[status] || status;
}
