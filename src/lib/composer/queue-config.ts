/**
import { Check, File, Merge } from 'lucide-react';

 * Queue Configuration for Composer Jobs
 *
 * Browser-compatible job queue system with:
 * - Priority levels
 * - Concurrency control
 * - Retry policies
 * - Timeout settings
 * - Resource management
 */

/**
 * Job priority levels
 * Higher number = higher priority
 */
export enum JobPriority {
  LOW = 1,
  NORMAL = 5,
  HIGH = 10,
  CRITICAL = 20,
}

/**
 * Job operation types
 */
export enum JobOperation {
  CREATE_FILE = 'create_file',
  UPDATE_FILE = 'update_file',
  DELETE_FILE = 'delete_file',
  ANALYZE_CODE = 'analyze_code',
  REFACTOR_CODE = 'refactor_code',
  GENERATE_DOCS = 'generate_docs',
  RUN_TESTS = 'run_tests',
}

/**
 * Job status states
 */
export enum JobStatus {
  PENDING = 'pending',
  QUEUED = 'queued',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  RETRYING = 'retrying',
}

/**
 * Retry policy configuration
 */
export interface RetryPolicy {
  maxAttempts: number;
  initialDelay: number; // milliseconds
  maxDelay: number; // milliseconds
  backoffMultiplier: number; // exponential backoff multiplier
  retryableErrors: string[]; // error codes that allow retry
}

/**
 * Queue configuration options
 */
export interface QueueConfig {
  // Concurrency settings
  maxConcurrentJobs: number;
  maxJobsPerAgent: number;
  maxQueueSize: number;

  // Timeout settings
  jobTimeout: number; // milliseconds
  queueTimeout: number; // milliseconds
  heartbeatInterval: number; // milliseconds

  // Retry settings
  retryPolicy: RetryPolicy;

  // Resource management
  enableThrottling: boolean;
  throttleDelay: number; // milliseconds between job starts
  maxMemoryUsage: number; // MB (0 = unlimited)

  // Progress reporting
  progressUpdateInterval: number; // milliseconds
  enableDetailedProgress: boolean;

  // Debugging
  debug: boolean;
  logLevel: 'none' | 'error' | 'warn' | 'info' | 'debug';
}

/**
 * Job metadata interface
 */
export interface JobMetadata {
  id: string;
  type: JobOperation;
  priority: JobPriority;
  status: JobStatus;

  // File information
  targetPath: string;
  operation: string;

  // Agent information
  agentId?: string;
  agentName?: string;

  // Timing
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  estimatedDuration?: number; // milliseconds

  // Retry tracking
  attempts: number;
  lastError?: string;

  // Progress
  progress: number; // 0-100
  progressMessage?: string;

  // Dependencies
  dependencies: string[]; // Job IDs that must complete first
  dependents: string[]; // Job IDs that depend on this job

  // Result
  result?: any;
  error?: Error;

  // Custom data
  metadata?: Record<string, any>;
}

/**
 * Job payload interface
 */
export interface JobPayload {
  operation: JobOperation;
  targetPath: string;
  content?: string;
  options?: Record<string, any>;
  context?: {
    projectPath?: string;
    relatedFiles?: string[];
    userPrompt?: string;
    additionalContext?: string;
  };
}

/**
 * Job definition interface
 */
export interface Job {
  metadata: JobMetadata;
  payload: JobPayload;

  // Lifecycle hooks
  onStart?: () => void | Promise<void>;
  onProgress?: (progress: number, message?: string) => void;
  onComplete?: (result: any) => void;
  onError?: (error: Error) => void;
  onCancel?: () => void;
}

/**
 * Queue statistics
 */
export interface QueueStats {
  totalJobs: number;
  pendingJobs: number;
  queuedJobs: number;
  runningJobs: number;
  completedJobs: number;
  failedJobs: number;
  cancelledJobs: number;

  avgExecutionTime: number; // milliseconds
  avgWaitTime: number; // milliseconds
  throughput: number; // jobs per second

  memoryUsage: number; // MB
  cpuUsage: number; // percentage (0-100)
}

/**
 * Default queue configuration
 */
export const DEFAULT_QUEUE_CONFIG: QueueConfig = {
  // Concurrency settings
  maxConcurrentJobs: 4, // Run 4 jobs in parallel
  maxJobsPerAgent: 2, // Max 2 jobs per agent
  maxQueueSize: 100, // Max 100 queued jobs

  // Timeout settings
  jobTimeout: 300000, // 5 minutes
  queueTimeout: 600000, // 10 minutes
  heartbeatInterval: 5000, // 5 seconds

  // Retry settings
  retryPolicy: {
    maxAttempts: 3,
    initialDelay: 1000, // 1 second
    maxDelay: 30000, // 30 seconds
    backoffMultiplier: 2, // double delay each retry
    retryableErrors: [
      'NETWORK_ERROR',
      'TIMEOUT',
      'RATE_LIMIT',
      'SERVER_ERROR',
      'AGENT_BUSY',
    ],
  },

  // Resource management
  enableThrottling: true,
  throttleDelay: 100, // 100ms between job starts
  maxMemoryUsage: 0, // Unlimited

  // Progress reporting
  progressUpdateInterval: 500, // 500ms
  enableDetailedProgress: true,

  // Debugging
  debug: false,
  logLevel: 'info',
};

/**
 * Job priority weights for scheduling
 */
export const PRIORITY_WEIGHTS: Record<JobPriority, number> = {
  [JobPriority.LOW]: 1,
  [JobPriority.NORMAL]: 5,
  [JobPriority.HIGH]: 10,
  [JobPriority.CRITICAL]: 20,
};

/**
 * Estimated duration for each operation type (milliseconds)
 */
export const OPERATION_DURATIONS: Record<JobOperation, number> = {
  [JobOperation.CREATE_FILE]: 5000, // 5 seconds
  [JobOperation.UPDATE_FILE]: 3000, // 3 seconds
  [JobOperation.DELETE_FILE]: 1000, // 1 second
  [JobOperation.ANALYZE_CODE]: 10000, // 10 seconds
  [JobOperation.REFACTOR_CODE]: 15000, // 15 seconds
  [JobOperation.GENERATE_DOCS]: 8000, // 8 seconds
  [JobOperation.RUN_TESTS]: 20000, // 20 seconds
};

/**
 * Maximum retry attempts per error type
 */
export const ERROR_RETRY_LIMITS: Record<string, number> = {
  NETWORK_ERROR: 5,
  TIMEOUT: 3,
  RATE_LIMIT: 10,
  SERVER_ERROR: 3,
  AGENT_BUSY: 5,
  VALIDATION_ERROR: 0, // Don't retry validation errors
  UNKNOWN: 1,
};

/**
 * Create a new job ID
 */
export function createJobId(): string {
  return `job_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Calculate retry delay with exponential backoff
 */
export function calculateRetryDelay(
  attempt: number,
  retryPolicy: RetryPolicy
): number {
  const delay = retryPolicy.initialDelay * Math.pow(retryPolicy.backoffMultiplier, attempt - 1);
  return Math.min(delay, retryPolicy.maxDelay);
}

/**
 * Check if an error is retryable
 */
export function isRetryableError(
  errorCode: string,
  retryPolicy: RetryPolicy
): boolean {
  return retryPolicy.retryableErrors.includes(errorCode);
}

/**
 * Get maximum retry attempts for error type
 */
export function getMaxRetries(errorCode: string, defaultMax: number): number {
  return ERROR_RETRY_LIMITS[errorCode] ?? defaultMax;
}

/**
 * Estimate job completion time
 */
export function estimateJobDuration(operation: JobOperation): number {
  return OPERATION_DURATIONS[operation] ?? 5000;
}

/**
 * Calculate job priority score for scheduling
 * Higher score = scheduled first
 */
export function calculatePriorityScore(job: JobMetadata): number {
  const priorityWeight = PRIORITY_WEIGHTS[job.priority] ?? 1;
  const waitTime = Date.now() - job.createdAt;
  const waitMinutes = waitTime / 60000; // convert to minutes

  // Priority + age bonus (jobs get higher priority as they wait)
  return priorityWeight + (waitMinutes * 0.1);
}

/**
 * Validate queue configuration
 */
export function validateQueueConfig(config: Partial<QueueConfig>): string[] {
  const errors: string[] = [];

  if (config.maxConcurrentJobs !== undefined && config.maxConcurrentJobs < 1) {
    errors.push('maxConcurrentJobs must be at least 1');
  }

  if (config.maxJobsPerAgent !== undefined && config.maxJobsPerAgent < 1) {
    errors.push('maxJobsPerAgent must be at least 1');
  }

  if (config.maxQueueSize !== undefined && config.maxQueueSize < 1) {
    errors.push('maxQueueSize must be at least 1');
  }

  if (config.jobTimeout !== undefined && config.jobTimeout < 1000) {
    errors.push('jobTimeout must be at least 1000ms (1 second)');
  }

  if (config.retryPolicy) {
    if (config.retryPolicy.maxAttempts < 0) {
      errors.push('retryPolicy.maxAttempts must be non-negative');
    }
    if (config.retryPolicy.initialDelay < 0) {
      errors.push('retryPolicy.initialDelay must be non-negative');
    }
    if (config.retryPolicy.backoffMultiplier < 1) {
      errors.push('retryPolicy.backoffMultiplier must be at least 1');
    }
  }

  return errors;
}

/**
 * Merge queue configurations
 */
export function mergeQueueConfig(
  base: QueueConfig,
  override: Partial<QueueConfig>
): QueueConfig {
  return {
    ...base,
    ...override,
    retryPolicy: {
      ...base.retryPolicy,
      ...(override.retryPolicy || {}),
    },
  };
}
