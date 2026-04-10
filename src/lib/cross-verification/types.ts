/**
 * Cross-Verification System Types
 *
 * Defines interfaces for the AI cross-verification system where
 * completed tasks by one AI worker are verified by another AI worker.
 *
 * @module cross-verification/types
 * @version 1.0.0
 */

import type { AIProvider } from '@/types/ai-provider';

// ============================================================================
// Verification Status Types
// ============================================================================

/**
 * Status of a cross-verification request
 */
export type VerificationStatus =
  | 'pending'        // Queued for verification
  | 'in_progress'    // Currently being verified
  | 'approved'       // Verification passed
  | 'needs_revision' // Minor issues found, needs changes
  | 'rejected';      // Failed verification, significant issues

/**
 * Priority level for verification queue
 */
export type VerificationPriority = 'low' | 'normal' | 'high' | 'urgent';

/**
 * Reason for verification result
 */
export type RejectionReason =
  | 'compile_error'
  | 'lint_failure'
  | 'convention_violation'
  | 'security_issue'
  | 'goal_not_achieved'
  | 'other';

// ============================================================================
// Checklist Types
// ============================================================================

/**
 * Verification checklist items
 * Each item represents a specific aspect of code quality
 */
export interface VerificationChecklist {
  /** Code compiles without errors */
  compiles: boolean;
  /** Lint passes without errors/warnings */
  lintPasses: boolean;
  /** Follows project conventions (naming, structure, etc.) */
  followsConventions: boolean;
  /** No security issues detected */
  noSecurityIssues: boolean;
  /** Task accomplishes the stated goal */
  accomplishesGoal: boolean;
}

/**
 * Detailed checklist item with explanation
 */
export interface DetailedChecklistItem {
  /** Whether this check passed */
  passed: boolean;
  /** Explanation or error message */
  message?: string;
  /** Severity if failed */
  severity?: 'info' | 'warning' | 'error';
  /** Line numbers affected (if applicable) */
  affectedLines?: number[];
  /** File paths affected (if applicable) */
  affectedFiles?: string[];
}

/**
 * Extended verification checklist with detailed results
 */
export interface DetailedVerificationChecklist {
  compiles: DetailedChecklistItem;
  lintPasses: DetailedChecklistItem;
  followsConventions: DetailedChecklistItem;
  noSecurityIssues: DetailedChecklistItem;
  accomplishesGoal: DetailedChecklistItem;
}

// ============================================================================
// Core Types
// ============================================================================

/**
 * Cross-verification record
 * Represents a single verification task
 */
export interface CrossVerification {
  /** Unique verification ID */
  id: string;
  /** ID of the original task being verified */
  taskId: string;
  /** AI provider who completed the original task */
  originalWorker: AIProvider;
  /** AI provider performing the verification */
  verifyingWorker: AIProvider;
  /** Current verification status */
  status: VerificationStatus;
  /** Priority in the queue */
  priority: VerificationPriority;
  /** When the verification was submitted */
  submittedAt: Date;
  /** When verification started (if in_progress or later) */
  startedAt?: Date;
  /** When verification completed (if completed) */
  completedAt?: Date;
  /** Feedback from verifying worker */
  feedback?: string;
  /** Verification checklist results */
  checklist: VerificationChecklist;
  /** Detailed checklist (optional, more verbose) */
  detailedChecklist?: DetailedVerificationChecklist;
  /** Rejection reason if rejected */
  rejectionReason?: RejectionReason;
  /** Number of verification attempts */
  attemptCount: number;
  /** Maximum allowed attempts */
  maxAttempts: number;
  /** Workspace ID for isolation */
  workspaceId?: string;
  /** Additional metadata */
  metadata?: VerificationMetadata;
}

/**
 * Verification request input
 */
export interface VerificationRequest {
  /** Task ID to verify */
  taskId: string;
  /** Original AI that completed the task */
  originalWorker: AIProvider;
  /** Priority level */
  priority?: VerificationPriority;
  /** Workspace ID */
  workspaceId?: string;
  /** Task prompt/description for context */
  taskDescription?: string;
  /** Files modified by the original task */
  modifiedFiles?: string[];
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Verification result
 */
export interface VerificationResult {
  /** Verification ID */
  verificationId: string;
  /** Final status */
  status: VerificationStatus;
  /** Verifying worker */
  verifyingWorker: AIProvider;
  /** Checklist results */
  checklist: VerificationChecklist;
  /** Detailed checklist */
  detailedChecklist?: DetailedVerificationChecklist;
  /** Feedback message */
  feedback?: string;
  /** Rejection reason if applicable */
  rejectionReason?: RejectionReason;
  /** Duration in milliseconds */
  durationMs: number;
  /** Timestamp */
  completedAt: Date;
}

/**
 * Verification metadata
 */
export interface VerificationMetadata {
  /** Task prompt/description */
  taskDescription?: string;
  /** Files modified by the original task */
  modifiedFiles?: string[];
  /** Commit hash if available */
  commitHash?: string;
  /** Branch name */
  branch?: string;
  /** Source that triggered verification */
  source?: string;
  /** Correlation ID for tracing */
  correlationId?: string;
  /** Custom fields */
  [key: string]: unknown;
}

// ============================================================================
// Queue Types
// ============================================================================

/**
 * Queue item for pending verifications
 */
export interface VerificationQueueItem {
  /** Verification record */
  verification: CrossVerification;
  /** Queue position */
  position: number;
  /** Estimated wait time in ms */
  estimatedWaitMs?: number;
  /** Time added to queue */
  queuedAt: Date;
}

/**
 * Queue statistics
 */
export interface QueueStats {
  /** Total items in queue */
  totalQueued: number;
  /** Items currently in progress */
  inProgress: number;
  /** Items completed in last hour */
  completedLastHour: number;
  /** Average wait time in ms */
  averageWaitMs: number;
  /** Average verification time in ms */
  averageVerificationMs: number;
  /** Approval rate (0-1) */
  approvalRate: number;
  /** Items per provider */
  queuedByProvider: Record<AIProvider, number>;
}

// ============================================================================
// Event Types
// ============================================================================

/**
 * Verification event types
 */
export type VerificationEventType =
  | 'queued'
  | 'started'
  | 'approved'
  | 'needs_revision'
  | 'rejected'
  | 'failed'
  | 'retrying';

/**
 * Verification event payload
 */
export interface VerificationEvent {
  /** Event type */
  type: VerificationEventType;
  /** Verification record */
  verification: CrossVerification;
  /** Event timestamp */
  timestamp: Date;
  /** Previous status (for transitions) */
  previousStatus?: VerificationStatus;
  /** Error if failed */
  error?: string;
}

/**
 * Verification event listener
 */
export type VerificationEventListener = (event: VerificationEvent) => void;

// ============================================================================
// Configuration Types
// ============================================================================

/**
 * Cross-verification system configuration
 */
export interface CrossVerificationConfig {
  /** Enable the verification system */
  enabled: boolean;
  /** Maximum concurrent verifications */
  maxConcurrent: number;
  /** Maximum queue size */
  maxQueueSize: number;
  /** Default maximum attempts per verification */
  defaultMaxAttempts: number;
  /** Verification timeout in ms */
  verificationTimeoutMs: number;
  /** Enable auto-verification on task completion */
  autoVerify: boolean;
  /** Providers to exclude from verification (both as verifier and target) */
  excludeProviders: AIProvider[];
  /** Enable detailed checklist */
  enableDetailedChecklist: boolean;
  /** Enable debug logging */
  debug: boolean;
}

/**
 * Default configuration
 */
export const DEFAULT_CROSS_VERIFICATION_CONFIG: CrossVerificationConfig = {
  enabled: true,
  maxConcurrent: 3,
  maxQueueSize: 100,
  defaultMaxAttempts: 2,
  verificationTimeoutMs: 120000, // 2 minutes
  autoVerify: true,
  excludeProviders: [],
  enableDetailedChecklist: false,
  debug: false,
};

// ============================================================================
// SQLite Types
// ============================================================================

/**
 * SQLite row for cross_verifications table
 */
export interface CrossVerificationRow {
  id: string;
  task_id: string;
  original_worker: string;
  verifying_worker: string;
  status: string;
  priority: string;
  submitted_at: string; // ISO timestamp
  started_at: string | null;
  completed_at: string | null;
  feedback: string | null;
  checklist_compiles: number; // 0 or 1
  checklist_lint_passes: number;
  checklist_follows_conventions: number;
  checklist_no_security_issues: number;
  checklist_accomplishes_goal: number;
  detailed_checklist: string | null; // JSON
  rejection_reason: string | null;
  attempt_count: number;
  max_attempts: number;
  workspace_id: string | null;
  metadata: string | null; // JSON
  created_at: string;
  updated_at: string;
}

/**
 * Convert SQLite row to CrossVerification object
 */
export function rowToVerification(row: CrossVerificationRow): CrossVerification {
  return {
    id: row.id,
    taskId: row.task_id,
    originalWorker: row.original_worker as AIProvider,
    verifyingWorker: row.verifying_worker as AIProvider,
    status: row.status as VerificationStatus,
    priority: row.priority as VerificationPriority,
    submittedAt: new Date(row.submitted_at),
    startedAt: row.started_at ? new Date(row.started_at) : undefined,
    completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
    feedback: row.feedback ?? undefined,
    checklist: {
      compiles: Boolean(row.checklist_compiles),
      lintPasses: Boolean(row.checklist_lint_passes),
      followsConventions: Boolean(row.checklist_follows_conventions),
      noSecurityIssues: Boolean(row.checklist_no_security_issues),
      accomplishesGoal: Boolean(row.checklist_accomplishes_goal),
    },
    detailedChecklist: row.detailed_checklist
      ? JSON.parse(row.detailed_checklist)
      : undefined,
    rejectionReason: row.rejection_reason as RejectionReason | undefined,
    attemptCount: row.attempt_count,
    maxAttempts: row.max_attempts,
    workspaceId: row.workspace_id ?? undefined,
    metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
  };
}

/**
 * Convert CrossVerification object to SQLite values
 */
export function verificationToRowValues(v: CrossVerification): Partial<CrossVerificationRow> {
  return {
    id: v.id,
    task_id: v.taskId,
    original_worker: v.originalWorker,
    verifying_worker: v.verifyingWorker,
    status: v.status,
    priority: v.priority,
    submitted_at: v.submittedAt.toISOString(),
    started_at: v.startedAt?.toISOString() ?? null,
    completed_at: v.completedAt?.toISOString() ?? null,
    feedback: v.feedback ?? null,
    checklist_compiles: v.checklist.compiles ? 1 : 0,
    checklist_lint_passes: v.checklist.lintPasses ? 1 : 0,
    checklist_follows_conventions: v.checklist.followsConventions ? 1 : 0,
    checklist_no_security_issues: v.checklist.noSecurityIssues ? 1 : 0,
    checklist_accomplishes_goal: v.checklist.accomplishesGoal ? 1 : 0,
    detailed_checklist: v.detailedChecklist
      ? JSON.stringify(v.detailedChecklist)
      : null,
    rejection_reason: v.rejectionReason ?? null,
    attempt_count: v.attemptCount,
    max_attempts: v.maxAttempts,
    workspace_id: v.workspaceId ?? null,
    metadata: v.metadata ? JSON.stringify(v.metadata) : null,
  };
}
