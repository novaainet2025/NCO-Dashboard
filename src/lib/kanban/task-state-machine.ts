/**
 * Task State Machine for Kanban Board
 *
 * Implements state machine pattern with valid transition rules,
 * heartbeat tracking, error classification, and adaptive thresholds.
 *
 * Based on AI Discussion Consensus (2026-01-24):
 * - State Machine Pattern for 99.9%+ state consistency
 * - Heartbeat-based liveness detection
 * - Error classification for smart retry decisions
 * - Adaptive thresholds based on task type
 */

import type { KanbanTask, KanbanStatus } from '@/components/kanban';

import { taskLogger } from '../logger';
// ============ State Machine ============

/**
 * Valid state transitions map
 * Key: current state, Value: array of valid next states
 */
export const VALID_TRANSITIONS: Record<KanbanStatus, KanbanStatus[]> = {
  pending: ['in_progress', 'blocked', 'completed'], // Can skip to completed for manual close
  in_progress: ['completed', 'blocked', 'pending'], // Can reset to pending if stuck
  blocked: ['pending', 'in_progress', 'completed'], // Can retry or manually complete
  completed: ['pending', 'in_progress'], // Can reopen if needed
};

/**
 * State transition reasons for audit trail
 */
export type TransitionReason =
  | 'user_action'
  | 'auto_execution'
  | 'error_occurred'
  | 'timeout'
  | 'dependency_blocked'
  | 'task_completed'
  | 'retry_attempt'
  | 'manual_reset'
  | 'stuck_recovery';

/**
 * Validate if a state transition is allowed
 */
export function isValidTransition(from: KanbanStatus, to: KanbanStatus): boolean {
  if (from === to) return true; // No-op is always valid
  const validNextStates = VALID_TRANSITIONS[from];
  return validNextStates?.includes(to) ?? false;
}

/**
 * Attempt a state transition with validation
 * Returns error message if invalid, null if valid
 */
export function validateTransition(
  task: KanbanTask,
  newStatus: KanbanStatus,
  reason: TransitionReason
): { valid: boolean; error?: string } {
  const currentStatus = task.status;

  if (!isValidTransition(currentStatus, newStatus)) {
    return {
      valid: false,
      error: `Invalid transition: ${currentStatus} -> ${newStatus}. Allowed: ${VALID_TRANSITIONS[currentStatus].join(', ')}`,
    };
  }

  // Additional validation rules
  if (newStatus === 'completed' && currentStatus === 'pending' && reason !== 'user_action') {
    return {
      valid: false,
      error: 'Cannot auto-complete a task that was never started. Use user_action reason for manual completion.',
    };
  }

  return { valid: true };
}

/**
 * Create transition metadata for audit trail
 */
export function createTransitionMetadata(
  from: KanbanStatus,
  to: KanbanStatus,
  reason: TransitionReason
): Record<string, unknown> {
  return {
    _lastTransition: {
      from,
      to,
      reason,
      timestamp: new Date().toISOString(),
    },
    _transitionHistory: [], // Will be appended in the store
  };
}


// ============ Heartbeat System ============

export interface HeartbeatConfig {
  /** Interval in ms between heartbeats (default: 5000ms) */
  interval: number;
  /** Time without heartbeat before considered stale (default: 15000ms) */
  staleThreshold: number;
  /** Time without heartbeat before considered stuck (default: 60000ms) */
  stuckThreshold: number;
  /** Time without heartbeat before auto-recovery (default: 120000ms) */
  recoveryThreshold: number;
}

export const DEFAULT_HEARTBEAT_CONFIG: HeartbeatConfig = {
  interval: 5000,
  staleThreshold: 15000,
  stuckThreshold: 60000,
  recoveryThreshold: 120000,
};

export interface TaskHeartbeat {
  taskId: string;
  lastHeartbeat: number;
  lastChunk: number;
  startTime: number;
  chunkCount: number;
  progress: number;
  status: 'active' | 'stale' | 'stuck' | 'dead';
}

/**
 * Global heartbeat registry for tracking task liveness
 */
class HeartbeatRegistry {
  private heartbeats: Map<string, TaskHeartbeat> = new Map();
  private config: HeartbeatConfig = DEFAULT_HEARTBEAT_CONFIG;
  private checkInterval: ReturnType<typeof setInterval> | null = null;
  private listeners: Set<(updates: TaskHeartbeat[]) => void> = new Set();

  /**
   * Start the heartbeat monitoring
   */
  start(config?: Partial<HeartbeatConfig>) {
    if (config) {
      this.config = { ...DEFAULT_HEARTBEAT_CONFIG, ...config };
    }

    if (this.checkInterval) return;

    this.checkInterval = setInterval(() => {
      this.checkAllHeartbeats();
    }, this.config.interval);

    taskLogger.info('[HeartbeatRegistry] Started with config:', this.config);
  }

  /**
   * Stop the heartbeat monitoring
   */
  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    this.heartbeats.clear();
    taskLogger.info('[HeartbeatRegistry] Stopped');
  }

  /**
   * Register a task for heartbeat tracking
   */
  register(taskId: string): void {
    const now = Date.now();
    this.heartbeats.set(taskId, {
      taskId,
      lastHeartbeat: now,
      lastChunk: 0,
      startTime: now,
      chunkCount: 0,
      progress: 0,
      status: 'active',
    });
  }

  /**
   * Update heartbeat for a task (called when chunk received)
   */
  pulse(taskId: string, progress?: number): void {
    const existing = this.heartbeats.get(taskId);
    const now = Date.now();

    if (existing) {
      existing.lastHeartbeat = now;
      existing.lastChunk = now;
      existing.chunkCount++;
      if (progress !== undefined) {
        existing.progress = progress;
      }
      existing.status = 'active';
    } else {
      this.register(taskId);
    }
  }

  /**
   * Unregister a task (when completed/failed)
   */
  unregister(taskId: string): void {
    this.heartbeats.delete(taskId);
  }

  /**
   * Get heartbeat status for a task
   */
  getStatus(taskId: string): TaskHeartbeat | null {
    return this.heartbeats.get(taskId) || null;
  }

  /**
   * Get all stuck tasks
   */
  getStuckTasks(): TaskHeartbeat[] {
    return Array.from(this.heartbeats.values()).filter(
      h => h.status === 'stuck' || h.status === 'dead'
    );
  }

  /**
   * Add listener for heartbeat updates
   */
  addListener(listener: (updates: TaskHeartbeat[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Check all heartbeats and update status
   */
  private checkAllHeartbeats(): void {
    const now = Date.now();
    const updates: TaskHeartbeat[] = [];

    for (const heartbeat of this.heartbeats.values()) {
      const timeSinceLastHeartbeat = now - heartbeat.lastHeartbeat;
      const previousStatus = heartbeat.status;

      if (timeSinceLastHeartbeat > this.config.recoveryThreshold) {
        heartbeat.status = 'dead';
      } else if (timeSinceLastHeartbeat > this.config.stuckThreshold) {
        heartbeat.status = 'stuck';
      } else if (timeSinceLastHeartbeat > this.config.staleThreshold) {
        heartbeat.status = 'stale';
      } else {
        heartbeat.status = 'active';
      }

      if (previousStatus !== heartbeat.status) {
        updates.push({ ...heartbeat });
      }
    }

    if (updates.length > 0) {
      this.listeners.forEach(listener => listener(updates));
    }
  }
}

export const heartbeatRegistry = new HeartbeatRegistry();


// ============ Error Classification ============

export type ErrorCategory =
  | 'transient'      // Temporary errors, auto-retry likely to succeed
  | 'rate_limit'     // Rate limit errors, wait and retry
  | 'timeout'        // Timeout errors, may succeed with longer timeout
  | 'auth'           // Authentication errors, need user intervention
  | 'config'         // Configuration errors, need manual fix
  | 'dependency'     // Missing dependency, need to resolve first
  | 'permanent'      // Permanent errors, don't retry
  | 'unknown';       // Unclassified errors

export interface ClassifiedError {
  category: ErrorCategory;
  message: string;
  shouldRetry: boolean;
  retryDelay: number;       // Delay before retry in ms
  maxRetries: number;       // Maximum retry attempts
  requiresUserAction: boolean;
  suggestedAction?: string;
}

/**
 * Error patterns for classification
 */
const ERROR_PATTERNS: Array<{
  pattern: RegExp;
  category: ErrorCategory;
  retryDelay: number;
  maxRetries: number;
  suggestedAction?: string;
}> = [
  // Rate limits
  { pattern: /rate.?limit|429|quota.?exceeded|too.?many.?requests/i, category: 'rate_limit', retryDelay: 60000, maxRetries: 3, suggestedAction: 'Wait for rate limit to reset' },
  { pattern: /resource.?exhausted/i, category: 'rate_limit', retryDelay: 30000, maxRetries: 5 },

  // Timeouts
  { pattern: /timeout|timed?.?out|deadline.?exceeded|ETIMEDOUT/i, category: 'timeout', retryDelay: 5000, maxRetries: 3 },
  { pattern: /connection.?reset|ECONNRESET/i, category: 'transient', retryDelay: 2000, maxRetries: 5 },

  // Network errors (transient)
  { pattern: /network.?error|ENOTFOUND|ECONNREFUSED|socket.?hang.?up/i, category: 'transient', retryDelay: 3000, maxRetries: 5 },
  { pattern: /502|503|504|bad.?gateway|service.?unavailable/i, category: 'transient', retryDelay: 5000, maxRetries: 3 },

  // Auth errors (need intervention)
  { pattern: /401|403|unauthorized|forbidden|invalid.?token|authentication/i, category: 'auth', retryDelay: 0, maxRetries: 0, suggestedAction: 'Check API credentials' },
  { pattern: /invalid.?api.?key|api.?key.?expired/i, category: 'auth', retryDelay: 0, maxRetries: 0, suggestedAction: 'Renew API key' },

  // Config errors
  { pattern: /invalid.?config|configuration.?error|missing.?parameter/i, category: 'config', retryDelay: 0, maxRetries: 0, suggestedAction: 'Fix configuration' },
  { pattern: /model.?not.?found|provider.?not.?available/i, category: 'config', retryDelay: 0, maxRetries: 0, suggestedAction: 'Check AI provider settings' },

  // Dependency errors
  { pattern: /dependency.?failed|prerequisite|blocked.?by/i, category: 'dependency', retryDelay: 0, maxRetries: 0, suggestedAction: 'Complete blocking tasks first' },

  // Permanent errors
  { pattern: /400|bad.?request|invalid.?input|validation.?failed/i, category: 'permanent', retryDelay: 0, maxRetries: 0, suggestedAction: 'Fix the request' },
  { pattern: /404|not.?found/i, category: 'permanent', retryDelay: 0, maxRetries: 0 },
];

/**
 * Classify an error message
 */
export function classifyError(error: string | Error | unknown): ClassifiedError {
  const errorMessage = error instanceof Error ? error.message : String(error);

  for (const { pattern, category, retryDelay, maxRetries, suggestedAction } of ERROR_PATTERNS) {
    if (pattern.test(errorMessage)) {
      return {
        category,
        message: errorMessage,
        shouldRetry: category === 'transient' || category === 'rate_limit' || category === 'timeout',
        retryDelay,
        maxRetries,
        requiresUserAction: category === 'auth' || category === 'config' || category === 'dependency' || category === 'permanent',
        suggestedAction,
      };
    }
  }

  // Default: unknown error, allow limited retries
  return {
    category: 'unknown',
    message: errorMessage,
    shouldRetry: true,
    retryDelay: 5000,
    maxRetries: 2,
    requiresUserAction: false,
  };
}

/**
 * Calculate exponential backoff delay
 */
export function calculateBackoffDelay(baseDelay: number, attempt: number, maxDelay = 300000): number {
  const delay = baseDelay * Math.pow(2, attempt);
  // Add jitter (10-20% random variance)
  const jitter = delay * (0.1 + Math.random() * 0.1);
  return Math.min(delay + jitter, maxDelay);
}


// ============ Adaptive Thresholds ============

export interface TaskTypeThresholds {
  /** Max time for initial response (first chunk) */
  initialResponseTimeout: number;
  /** Max time between chunks */
  chunkTimeout: number;
  /** Max total execution time */
  totalTimeout: number;
  /** Time before considered stuck */
  stuckThreshold: number;
}

/**
 * Default thresholds by task type
 */
const TASK_TYPE_THRESHOLDS: Record<string, TaskTypeThresholds> = {
  // Quick tasks (simple queries, status checks)
  quick: {
    initialResponseTimeout: 15000,
    chunkTimeout: 5000,
    totalTimeout: 60000,
    stuckThreshold: 30000,
  },
  // Normal tasks (code generation, analysis)
  normal: {
    initialResponseTimeout: 30000,
    chunkTimeout: 10000,
    totalTimeout: 300000, // 5 minutes
    stuckThreshold: 60000,
  },
  // Long tasks (complex refactoring, large file processing)
  long: {
    initialResponseTimeout: 60000,
    chunkTimeout: 30000,
    totalTimeout: 600000, // 10 minutes
    stuckThreshold: 120000,
  },
  // Very long tasks (full project analysis, batch operations)
  veryLong: {
    initialResponseTimeout: 120000,
    chunkTimeout: 60000,
    totalTimeout: 1800000, // 30 minutes
    stuckThreshold: 300000,
  },
};

/**
 * Keywords that indicate task complexity
 */
const COMPLEXITY_KEYWORDS: Record<string, string> = {
  // Quick tasks
  'status': 'quick',
  'check': 'quick',
  'list': 'quick',
  'get': 'quick',
  'show': 'quick',

  // Normal tasks
  'generate': 'normal',
  'create': 'normal',
  'write': 'normal',
  'fix': 'normal',
  'update': 'normal',

  // Long tasks
  'refactor': 'long',
  'migrate': 'long',
  'analyze': 'long',
  'optimize': 'long',
  'review': 'long',

  // Very long tasks
  'full project': 'veryLong',
  'entire codebase': 'veryLong',
  'batch': 'veryLong',
  'all files': 'veryLong',
};

/**
 * Infer task type from task properties
 */
export function inferTaskType(task: KanbanTask): keyof typeof TASK_TYPE_THRESHOLDS {
  const text = `${task.title || ''} ${task.description || ''} ${task.prompt || ''}`.toLowerCase();

  // Check for complexity keywords
  for (const [keyword, type] of Object.entries(COMPLEXITY_KEYWORDS)) {
    if (text.includes(keyword)) {
      return type;
    }
  }

  // Check for explicit task type in metadata
  const metadata = task.metadata as Record<string, unknown> | undefined;
  if (metadata?.taskType && typeof metadata.taskType === 'string') {
    if (metadata.taskType in TASK_TYPE_THRESHOLDS) {
      return metadata.taskType;
    }
  }

  // Default to normal
  return 'normal';
}

/**
 * Get adaptive thresholds for a task
 */
export function getAdaptiveThresholds(task: KanbanTask): TaskTypeThresholds {
  const taskType = inferTaskType(task);
  return TASK_TYPE_THRESHOLDS[taskType] || TASK_TYPE_THRESHOLDS.normal;
}

/**
 * Check if a task is stuck based on adaptive thresholds
 */
export function isTaskStuck(task: KanbanTask): {
  isStuck: boolean;
  reason?: string;
  timeSinceLastActivity: number;
} {
  const thresholds = getAdaptiveThresholds(task);
  const now = Date.now();

  const metadata = task.metadata as Record<string, unknown> | undefined;
  const streamingStats = metadata?._streamingStats as {
    lastChunkAt?: string;
    startedAt?: string;
    firstChunkAt?: string;
  } | undefined;

  const executionStartedAt = metadata?._executionStartedAt as string | undefined;
  const startTime = streamingStats?.startedAt || executionStartedAt;
  const lastChunkTime = streamingStats?.lastChunkAt;
  const firstChunkTime = streamingStats?.firstChunkAt;

  // Calculate time since last activity
  let timeSinceLastActivity = 0;

  if (lastChunkTime) {
    timeSinceLastActivity = now - new Date(lastChunkTime).getTime();
  } else if (startTime) {
    timeSinceLastActivity = now - new Date(startTime).getTime();
  }

  // Check for initial response timeout
  if (!firstChunkTime && startTime) {
    const waitingTime = now - new Date(startTime).getTime();
    if (waitingTime > thresholds.initialResponseTimeout) {
      return {
        isStuck: true,
        reason: `No initial response after ${Math.round(waitingTime / 1000)}s (threshold: ${thresholds.initialResponseTimeout / 1000}s)`,
        timeSinceLastActivity: waitingTime,
      };
    }
  }

  // Check for chunk timeout
  if (lastChunkTime) {
    if (timeSinceLastActivity > thresholds.chunkTimeout) {
      return {
        isStuck: true,
        reason: `No chunk received for ${Math.round(timeSinceLastActivity / 1000)}s (threshold: ${thresholds.chunkTimeout / 1000}s)`,
        timeSinceLastActivity,
      };
    }
  }

  // Check for total timeout
  if (startTime) {
    const totalTime = now - new Date(startTime).getTime();
    if (totalTime > thresholds.totalTimeout) {
      return {
        isStuck: true,
        reason: `Total execution time exceeded: ${Math.round(totalTime / 1000)}s (max: ${thresholds.totalTimeout / 1000}s)`,
        timeSinceLastActivity,
      };
    }
  }

  // Check general stuck threshold
  if (timeSinceLastActivity > thresholds.stuckThreshold) {
    return {
      isStuck: true,
      reason: `No activity for ${Math.round(timeSinceLastActivity / 1000)}s (threshold: ${thresholds.stuckThreshold / 1000}s)`,
      timeSinceLastActivity,
    };
  }

  return {
    isStuck: false,
    timeSinceLastActivity,
  };
}


// ============ Task Recovery ============

export interface RecoveryStrategy {
  action: 'retry' | 'reset' | 'escalate' | 'abort';
  delay: number;
  reason: string;
  metadata?: Record<string, unknown>;
}

/**
 * Determine recovery strategy for a stuck or failed task
 */
export function getRecoveryStrategy(task: KanbanTask): RecoveryStrategy {
  const metadata = task.metadata as Record<string, unknown> | undefined;
  const retryCount = (metadata?._retryCount as number) || 0;
  const error = task.error;

  // If there's an error, classify it
  if (error) {
    const classified = classifyError(error);

    if (!classified.shouldRetry || retryCount >= classified.maxRetries) {
      return {
        action: classified.requiresUserAction ? 'escalate' : 'abort',
        delay: 0,
        reason: `Error: ${classified.category} - ${classified.suggestedAction || 'No auto-recovery available'}`,
        metadata: { errorCategory: classified.category },
      };
    }

    return {
      action: 'retry',
      delay: calculateBackoffDelay(classified.retryDelay, retryCount),
      reason: `Retrying ${classified.category} error (attempt ${retryCount + 1}/${classified.maxRetries})`,
      metadata: { errorCategory: classified.category, retryAttempt: retryCount + 1 },
    };
  }

  // For stuck tasks without errors
  const stuckInfo = isTaskStuck(task);

  if (!stuckInfo.isStuck) {
    return {
      action: 'retry',
      delay: 0,
      reason: 'Task is not stuck, continuing normal execution',
    };
  }

  // Stuck task recovery
  if (retryCount < 3) {
    return {
      action: 'reset',
      delay: 5000,
      reason: `Task stuck: ${stuckInfo.reason}. Resetting to pending.`,
      metadata: { stuckReason: stuckInfo.reason, timeSinceActivity: stuckInfo.timeSinceLastActivity },
    };
  }

  // Too many retries, escalate
  return {
    action: 'escalate',
    delay: 0,
    reason: `Task stuck after ${retryCount} recovery attempts. Manual intervention required.`,
    metadata: { stuckReason: stuckInfo.reason, retryCount },
  };
}
