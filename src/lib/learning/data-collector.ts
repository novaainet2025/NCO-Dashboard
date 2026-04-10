/**
import { Store } from 'lucide-react';

 * NCO Learning System - Data Collector
 *
 * Collects and normalizes data from various sources (task results,
 * issues, errors) for the learning system.
 *
 * @module learning/data-collector
 * @version 1.0.0
 */

import type {
  RawTaskResult,
  NormalizedTaskRecord,
  NormalizedErrorRecord,
  NormalizedIssueRecord,
  IssueData,
  ErrorData,
  CollectableItem,
  CollectionResult,
} from './types/records';
import type { AIProvider, TaskExecutionStatus } from './types';
import {
  generateErrorFingerprint,
  generatePromptFingerprint,
  generateId,
  classifyError,
} from './utils/fingerprint';

import { aiLogger } from '../logger';
// API endpoint for learning data
const LEARNING_API_BASE = '/api/learning';

/**
 * Data Collector configuration
 */
export interface DataCollectorConfig {
  /** Enable automatic collection */
  enabled: boolean;
  /** Batch size for bulk operations */
  batchSize: number;
  /** Retry failed operations */
  retryOnFailure: boolean;
  /** Maximum retry attempts */
  maxRetries: number;
  /** Log collection events to console */
  debug: boolean;
}

const DEFAULT_CONFIG: DataCollectorConfig = {
  enabled: true,
  batchSize: 50,
  retryOnFailure: true,
  maxRetries: 3,
  debug: false,
};

/**
 * Event listener type for collection events
 */
export type CollectionEventListener = (
  event: 'task' | 'issue' | 'error',
  record: NormalizedTaskRecord | NormalizedIssueRecord | NormalizedErrorRecord
) => void;

/**
 * Data Collector class
 *
 * Collects and normalizes data from various sources for the learning system.
 */
export class DataCollector {
  private config: DataCollectorConfig;
  private listeners: Set<CollectionEventListener> = new Set();
  private pendingBatch: CollectableItem[] = [];
  private batchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(config: Partial<DataCollectorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Update collector configuration
   */
  updateConfig(config: Partial<DataCollectorConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Add event listener for collection events
   */
  addEventListener(listener: CollectionEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Emit collection event to listeners
   */
  private emitEvent(
    event: 'task' | 'issue' | 'error',
    record: NormalizedTaskRecord | NormalizedIssueRecord | NormalizedErrorRecord
  ): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event, record);
      } catch {
        // Ignore listener errors
      }
    });
  }

  /**
   * Normalize task execution status
   */
  private normalizeStatus(status: string): TaskExecutionStatus {
    switch (status.toLowerCase()) {
      case 'success':
        return 'success';
      case 'failure':
      case 'failed':
      case 'error':
        return 'failure';
      case 'partial':
        return 'partial';
      case 'timeout':
        return 'timeout';
      default:
        return 'failure';
    }
  }

  /**
   * Collect from task system
   */
  async collectTaskResult(result: RawTaskResult): Promise<NormalizedTaskRecord> {
    if (!this.config.enabled) {
      throw new Error('DataCollector is disabled');
    }

    const status = this.normalizeStatus(result.status);
    const hasError = status !== 'success' && result.error;

    // Generate fingerprints
    const promptFingerprint = result.prompt
      ? generatePromptFingerprint({
          prompt: result.prompt,
          taskType: result.taskType,
        })
      : null;

    let errorFingerprint: string | null = null;
    let errorClassification: {
      category: import('./types').ErrorCategory;
      severity: 'low' | 'medium' | 'high' | 'critical';
      isRecoverable: boolean;
      suggestedAction: string | null;
    } | null = null;

    if (hasError && result.error) {
      errorFingerprint = generateErrorFingerprint({
        type: result.error.type,
        code: result.error.code,
        message: result.error.message,
        provider: result.provider,
      });
      errorClassification = classifyError(result.error);
    }

    const record: NormalizedTaskRecord = {
      id: generateId('task'),
      taskId: result.taskId,
      aiProvider: result.provider,
      taskType: result.taskType,
      promptFingerprint,
      status,
      durationMs: result.durationMs ?? null,
      tokenCount: result.tokenCount ?? null,
      retryCount: result.retryCount ?? 0,
      error: hasError && result.error
        ? {
            type: result.error.type || 'unknown',
            code: result.error.code ?? null,
            message: result.error.message,
            fingerprint: errorFingerprint!,
          }
        : null,
      context: {
        sessionId: result.sessionId ?? null,
        workspaceId: result.workspaceId ?? null,
        metadata: result.metadata,
      },
      createdAt: result.timestamp || new Date(),
    };

    // Store to database via API
    await this.storeTaskRecord(record);

    // If there's an error, also collect it as an error record
    if (hasError && result.error && errorClassification) {
      const errorRecord: NormalizedErrorRecord = {
        fingerprint: errorFingerprint!,
        type: result.error.type || 'unknown',
        code: result.error.code ?? null,
        message: result.error.message,
        source: {
          provider: result.provider,
          taskType: result.taskType,
          taskId: result.taskId,
        },
        classification: {
          category: errorClassification.category,
          severity: errorClassification.severity,
          isRecoverable: errorClassification.isRecoverable,
          suggestedAction: errorClassification.suggestedAction,
        },
        timestamp: record.createdAt,
      };

      // Update error pattern
      await this.updateErrorPattern(errorRecord);
      this.emitEvent('error', errorRecord);
    }

    // Emit event
    this.emitEvent('task', record);

    if (this.config.debug) {
      aiLogger.info('[DataCollector] Task recorded:', record.id, status);
    }

    return record;
  }

  /**
   * Collect from issue logger
   */
  async collectIssue(issue: IssueData): Promise<NormalizedIssueRecord> {
    if (!this.config.enabled) {
      throw new Error('DataCollector is disabled');
    }

    // Generate error fingerprint if there's an error message
    let errorFingerprint: string | null = null;
    if (issue.errorMessage && issue.assignedAi) {
      errorFingerprint = generateErrorFingerprint({
        message: issue.errorMessage,
        provider: issue.assignedAi as AIProvider,
      });
    }

    const record: NormalizedIssueRecord = {
      issueId: issue.issueId,
      title: issue.title,
      description: issue.description ?? null,
      severity: issue.severity,
      category: issue.category,
      errorMessage: issue.errorMessage ?? null,
      errorFingerprint,
      affectedComponents: issue.affectedComponents ?? [],
      reporter: issue.reporter ?? 'System',
      assignedAi: issue.assignedAi ?? null,
      createdAt: issue.createdAt ?? new Date(),
    };

    // Store to database via API
    await this.storeIssueRecord(record);

    // If there's an error with an assigned AI, also update error pattern
    if (errorFingerprint && issue.assignedAi && issue.errorMessage) {
      const classification = classifyError({ message: issue.errorMessage });
      const errorRecord: NormalizedErrorRecord = {
        fingerprint: errorFingerprint,
        type: issue.category,
        code: null,
        message: issue.errorMessage,
        source: {
          provider: issue.assignedAi as AIProvider,
          taskType: issue.category,
          taskId: null,
        },
        classification: {
          category: classification.category,
          severity: classification.severity,
          isRecoverable: classification.isRecoverable,
          suggestedAction: classification.suggestedAction,
        },
        timestamp: record.createdAt,
      };

      await this.updateErrorPattern(errorRecord);
    }

    // Emit event
    this.emitEvent('issue', record);

    if (this.config.debug) {
      aiLogger.info('[DataCollector] Issue recorded:', record.issueId);
    }

    return record;
  }

  /**
   * Collect from error streams
   */
  async collectError(error: ErrorData): Promise<NormalizedErrorRecord> {
    if (!this.config.enabled) {
      throw new Error('DataCollector is disabled');
    }

    const fingerprint = generateErrorFingerprint({
      type: error.type,
      code: error.code,
      message: error.message,
      provider: error.provider,
    });

    const classification = classifyError({
      type: error.type,
      code: error.code,
      message: error.message,
    });

    const record: NormalizedErrorRecord = {
      fingerprint,
      type: error.type ?? 'unknown',
      code: error.code ?? null,
      message: error.message,
      source: {
        provider: error.provider,
        taskType: error.taskType,
        taskId: error.taskId ?? null,
      },
      classification: {
        category: classification.category,
        severity: classification.severity,
        isRecoverable: classification.isRecoverable,
        suggestedAction: classification.suggestedAction,
      },
      timestamp: error.timestamp ?? new Date(),
    };

    // Update error pattern
    await this.updateErrorPattern(record);

    // Emit event
    this.emitEvent('error', record);

    if (this.config.debug) {
      aiLogger.info('[DataCollector] Error recorded:', fingerprint);
    }

    return record;
  }

  /**
   * Batch collection for multiple items
   */
  async batchCollect(items: CollectableItem[]): Promise<CollectionResult> {
    const result: CollectionResult = {
      processed: items.length,
      succeeded: 0,
      failed: 0,
      errors: [],
    };

    for (const item of items) {
      try {
        switch (item.type) {
          case 'task':
            await this.collectTaskResult(item.data);
            break;
          case 'issue':
            await this.collectIssue(item.data);
            break;
          case 'error':
            await this.collectError(item.data);
            break;
        }
        result.succeeded++;
      } catch (err) {
        result.failed++;
        result.errors.push({
          item,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return result;
  }

  /**
   * Add item to pending batch for deferred processing
   */
  addToBatch(item: CollectableItem): void {
    this.pendingBatch.push(item);

    // Process batch when it reaches the configured size
    if (this.pendingBatch.length >= this.config.batchSize) {
      this.processBatch();
    } else if (!this.batchTimer) {
      // Set timer to process batch after 5 seconds if not full
      this.batchTimer = setTimeout(() => this.processBatch(), 5000);
    }
  }

  /**
   * Process pending batch
   */
  async processBatch(): Promise<CollectionResult | null> {
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }

    if (this.pendingBatch.length === 0) {
      return null;
    }

    const items = [...this.pendingBatch];
    this.pendingBatch = [];

    return this.batchCollect(items);
  }

  /**
   * Store task record to database
   */
  private async storeTaskRecord(record: NormalizedTaskRecord): Promise<void> {
    const response = await fetch(`${LEARNING_API_BASE}/task-records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: record.id,
        task_id: record.taskId,
        ai_provider: record.aiProvider,
        task_type: record.taskType,
        prompt_fingerprint: record.promptFingerprint,
        status: record.status,
        duration_ms: record.durationMs,
        token_count: record.tokenCount,
        retry_count: record.retryCount,
        error_type: record.error?.type,
        error_code: record.error?.code,
        error_message: record.error?.message,
        error_fingerprint: record.error?.fingerprint,
        session_id: record.context.sessionId,
        workspace_id: record.context.workspaceId,
        created_at: record.createdAt.toISOString(),
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to store task record: ${text}`);
    }
  }

  /**
   * Store issue record to learning database
   */
  private async storeIssueRecord(record: NormalizedIssueRecord): Promise<void> {
    // Issues are already stored by Issue Logger
    // We just link them to the learning system by storing error patterns
    if (record.errorFingerprint) {
      // Error pattern is already updated in collectIssue
      return;
    }
  }

  /**
   * Update or create error pattern
   */
  private async updateErrorPattern(error: NormalizedErrorRecord): Promise<void> {
    const response = await fetch(`${LEARNING_API_BASE}/error-patterns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fingerprint: error.fingerprint,
        error_type: error.type,
        provider: error.source.provider,
        task_type: error.source.taskType,
        task_id: error.source.taskId,
        message: error.message,
        code: error.code,
        category: error.classification.category,
        severity: error.classification.severity,
        is_recoverable: error.classification.isRecoverable,
        suggested_action: error.classification.suggestedAction,
        timestamp: error.timestamp.toISOString(),
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Failed to update error pattern: ${text}`);
    }
  }

  /**
   * Get collection statistics
   */
  async getStats(): Promise<{
    totalRecords: number;
    byProvider: Record<string, number>;
    byStatus: Record<string, number>;
    errorPatterns: number;
    last24Hours: number;
  }> {
    const response = await fetch(`${LEARNING_API_BASE}/stats`);
    if (!response.ok) {
      throw new Error('Failed to get collection stats');
    }
    return response.json();
  }
}

// Singleton instance
let collectorInstance: DataCollector | null = null;

/**
 * Get the DataCollector singleton instance
 */
export function getDataCollector(): DataCollector {
  if (!collectorInstance) {
    collectorInstance = new DataCollector();
  }
  return collectorInstance;
}

/**
 * Convenience functions for direct collection
 */
export const dataCollector = {
  /**
   * Collect task result
   */
  collectTask: (result: RawTaskResult) => getDataCollector().collectTaskResult(result),

  /**
   * Collect issue
   */
  collectIssue: (issue: IssueData) => getDataCollector().collectIssue(issue),

  /**
   * Collect error
   */
  collectError: (error: ErrorData) => getDataCollector().collectError(error),

  /**
   * Batch collect
   */
  batchCollect: (items: CollectableItem[]) => getDataCollector().batchCollect(items),

  /**
   * Add to batch for deferred processing
   */
  addToBatch: (item: CollectableItem) => getDataCollector().addToBatch(item),

  /**
   * Process pending batch
   */
  processBatch: () => getDataCollector().processBatch(),

  /**
   * Get collection stats
   */
  getStats: () => getDataCollector().getStats(),

  /**
   * Add event listener
   */
  addEventListener: (listener: CollectionEventListener) =>
    getDataCollector().addEventListener(listener),

  /**
   * Update configuration
   */
  updateConfig: (config: Partial<DataCollectorConfig>) =>
    getDataCollector().updateConfig(config),
};

export default dataCollector;
