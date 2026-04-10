/**
 * Task Record Types for Learning System
 *
 * @module learning/types/records
 */

import type { AIProvider, TaskExecutionStatus, ErrorCategory } from './index';

/**
 * Raw task result from task system
 */
export interface RawTaskResult {
  taskId: string;
  provider: AIProvider;
  taskType: string;
  prompt?: string;
  status: 'success' | 'failure' | 'error' | 'timeout' | 'partial';
  durationMs?: number;
  tokenCount?: number;
  retryCount?: number;
  error?: {
    type?: string;
    code?: string;
    message: string;
  };
  sessionId?: string;
  workspaceId?: string;
  metadata?: Record<string, unknown>;
  timestamp?: Date;
}

/**
 * Normalized task record for storage
 */
export interface NormalizedTaskRecord {
  id: string;
  taskId: string;
  aiProvider: AIProvider;
  taskType: string;
  promptFingerprint: string | null;

  status: TaskExecutionStatus;
  durationMs: number | null;
  tokenCount: number | null;
  retryCount: number;

  error: {
    type: string;
    code: string | null;
    message: string;
    fingerprint: string;
  } | null;

  context: {
    sessionId: string | null;
    workspaceId: string | null;
    metadata?: Record<string, unknown>;
  };

  createdAt: Date;
}

/**
 * Normalized error record
 */
export interface NormalizedErrorRecord {
  fingerprint: string;
  type: string;
  code: string | null;
  message: string;

  source: {
    provider: AIProvider;
    taskType: string;
    taskId: string | null;
  };

  classification: {
    category: ErrorCategory;
    severity: 'low' | 'medium' | 'high' | 'critical';
    isRecoverable: boolean;
    suggestedAction: string | null;
  };

  timestamp: Date;
}

/**
 * Task record from database
 */
export interface TaskRecordRow {
  id: string;
  task_id: string;
  ai_provider: string;
  task_type: string;
  prompt_fingerprint: string | null;
  status: string;
  duration_ms: number | null;
  token_count: number | null;
  retry_count: number;
  error_type: string | null;
  error_code: string | null;
  error_message: string | null;
  error_fingerprint: string | null;
  session_id: string | null;
  workspace_id: string | null;
  created_at: string;
}

/**
 * Collectable item union type
 */
export type CollectableItem =
  | { type: 'task'; data: RawTaskResult }
  | { type: 'issue'; data: IssueData }
  | { type: 'error'; data: ErrorData };

/**
 * Issue data for collection
 */
export interface IssueData {
  issueId: string;
  title: string;
  description?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  errorMessage?: string;
  affectedComponents?: string[];
  reporter?: string;
  assignedAi?: string;
  createdAt?: Date;
}

/**
 * Error data for collection
 */
export interface ErrorData {
  message: string;
  type?: string;
  code?: string;
  provider: AIProvider;
  taskType: string;
  taskId?: string;
  timestamp?: Date;
}

/**
 * Normalized issue record
 */
export interface NormalizedIssueRecord {
  issueId: string;
  title: string;
  description: string | null;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  errorMessage: string | null;
  errorFingerprint: string | null;
  affectedComponents: string[];
  reporter: string;
  assignedAi: string | null;
  createdAt: Date;
}

/**
 * Collection result summary
 */
export interface CollectionResult {
  processed: number;
  succeeded: number;
  failed: number;
  errors: Array<{
    item: CollectableItem;
    error: string;
  }>;
}
