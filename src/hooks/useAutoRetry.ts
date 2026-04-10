/**
 * React Hook for Auto-Retry Functionality
 *
 * Provides a React-friendly interface to the AutoRetryManager
 * with automatic state synchronization and lifecycle management.
 *
 * @module hooks/useAutoRetry
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { ncoClient } from '../lib/nco-client';
import type { AIProvider, TaskInput, TaskResult } from '../lib/nco-client';
import {
  AutoRetryManager,
  type RetryConfig,
  type QueuedRequest,
  type RetryProgress,
  type QueuedRequestStatus,
} from '../lib/auto-retry';

// ============================================================================
// Types
// ============================================================================

/**
 * Hook options
 */
export interface UseAutoRetryOptions {
  /** Retry configuration (optional) */
  config?: Partial<RetryConfig>;

  /** Enable hook (default: true) */
  enabled?: boolean;

  /** Refetch interval for queue state (ms, default: 1000) */
  refetchInterval?: number;
}

/**
 * Hook return value
 */
export interface UseAutoRetryReturn {
  /** Submit a request with auto-retry */
  submit: (
    provider: AIProvider,
    input: Omit<TaskInput, 'ai'>,
    onProgress?: (progress: RetryProgress<TaskResult>) => void
  ) => string;

  /** Cancel a queued request */
  cancel: (requestId: string) => boolean;

  /** Get request by ID */
  getRequest: (requestId: string) => QueuedRequest<TaskResult> | null;

  /** Get all requests for a provider */
  getProviderRequests: (provider: AIProvider) => QueuedRequest<TaskResult>[];

  /** Get all pending requests */
  pendingRequests: QueuedRequest<TaskResult>[];

  /** Get all active (retrying) requests */
  activeRequests: QueuedRequest<TaskResult>[];

  /** Get all completed requests */
  completedRequests: QueuedRequest<TaskResult>[];

  /** Get all failed requests */
  failedRequests: QueuedRequest<TaskResult>[];

  /** Clear completed/failed requests */
  clearCompleted: () => void;

  /** Reset manager state */
  reset: () => void;

  /** Total pending count */
  pendingCount: number;

  /** Total active count */
  activeCount: number;

  /** Is any request currently processing */
  isProcessing: boolean;

  /** Manager instance (for advanced usage) */
  manager: AutoRetryManager<TaskResult>;
}

/**
 * Hook for tracking a specific request
 */
export interface UseAutoRetryRequestOptions {
  /** Request ID to track */
  requestId: string | null;

  /** Refetch interval (ms, default: 500) */
  refetchInterval?: number;

  /** Progress callback */
  onProgress?: (progress: RetryProgress<TaskResult>) => void;

  /** Completion callback */
  onComplete?: (result: TaskResult) => void;

  /** Failure callback */
  onFailure?: (error: string) => void;
}

/**
 * Request tracking hook return value
 */
export interface UseAutoRetryRequestReturn {
  /** Request data */
  request: QueuedRequest<TaskResult> | null;

  /** Request status */
  status: QueuedRequestStatus | null;

  /** Current attempt */
  attempt: number;

  /** Max retries */
  maxRetries: number;

  /** Progress percentage (0-100) */
  progressPercent: number;

  /** Estimated time remaining (ms) */
  estimatedTimeRemaining: number | null;

  /** Is request active */
  isActive: boolean;

  /** Is request completed */
  isCompleted: boolean;

  /** Is request failed */
  isFailed: boolean;

  /** Last error */
  lastError: string | null;

  /** Result (if completed) */
  result: TaskResult | null;

  /** Cancel this request */
  cancel: () => boolean;
}

// ============================================================================
// Main Hook: useAutoRetry
// ============================================================================

/**
 * Hook for auto-retry functionality
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const {
 *     submit,
 *     cancel,
 *     pendingRequests,
 *     activeRequests,
 *     isProcessing
 *   } = useAutoRetry();
 *
 *   const handleSubmit = () => {
 *     const requestId = submit('gemini', {
 *       prompt: 'Hello, world!',
 *       timeout: 60000
 *     }, (progress) => {
 *       // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.log('Progress:', progress);
 *     });
 *   };
 *
 *   return (
 *     <div>
 *       <button onClick={handleSubmit}>Submit</button>
 *       {isProcessing && <p>Processing...</p>}
 *       <p>Pending: {pendingRequests.length}</p>
 *       <p>Active: {activeRequests.length}</p>
 *     </div>
 *   );
 * }
 * ```
 */
export function useAutoRetry(options: UseAutoRetryOptions = {}): UseAutoRetryReturn {
  const {
    config = {},
    enabled = true,
    refetchInterval = 1000,
  } = options;

  // Create manager instance (singleton per hook instance)
  const managerRef = useRef<AutoRetryManager<TaskResult> | null>(null);

  if (!managerRef.current && enabled) {
    // Retry function that uses ncoClient
    const retryFn = async (input: TaskInput, attempt: number): Promise<TaskResult> => {
      // [REMOVED] console.log(`[useAutoRetry] Executing request (attempt ${attempt + 1})`, input);

      // Submit task
      const submitResponse = await ncoClient.submitTask(input);

      // Wait for completion
      const result = await ncoClient.waitForTask(submitResponse.taskId, input.ai, {
        pollInterval: 500,
        maxWaitTime: input.timeout || 120000,
      });

      if (result.status === 'failed') {
        throw new Error(result.error || 'Task failed');
      }

      return result;
    };

    managerRef.current = new AutoRetryManager<TaskResult>(retryFn, config);
  }

  const manager = managerRef.current!;

  // State for queue tracking
  const [queueState, setQueueState] = useState(() => manager.getState());

  // Poll queue state
  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(() => {
      setQueueState(manager.getState());
    }, refetchInterval);

    return () => clearInterval(interval);
  }, [enabled, refetchInterval, manager]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (managerRef.current) {
        managerRef.current.dispose();
        managerRef.current = null;
      }
    };
  }, []);

  // Submit function
  const submit = useCallback(
    (
      provider: AIProvider,
      input: Omit<TaskInput, 'ai'>,
      onProgress?: (progress: RetryProgress<TaskResult>) => void
    ): string => {
      const taskInput: TaskInput = {
        ...input,
        ai: provider,
      };

      return manager.submit(provider, taskInput, onProgress);
    },
    [manager]
  );

  // Cancel function
  const cancel = useCallback(
    (requestId: string): boolean => {
      return manager.cancel(requestId);
    },
    [manager]
  );

  // Get request
  const getRequest = useCallback(
    (requestId: string): QueuedRequest<TaskResult> | null => {
      return manager.getRequest(requestId);
    },
    [manager]
  );

  // Get provider requests
  const getProviderRequests = useCallback(
    (provider: AIProvider): QueuedRequest<TaskResult>[] => {
      return manager.getProviderRequests(provider);
    },
    [manager]
  );

  // Clear completed
  const clearCompleted = useCallback(() => {
    manager.clearCompleted();
    setQueueState(manager.getState());
  }, [manager]);

  // Reset
  const reset = useCallback(() => {
    manager.reset();
    setQueueState(manager.getState());
  }, [manager]);

  // Computed values
  const pendingRequests = useMemo(() => {
    return queueState.globalQueue.filter(
      req => req.status === 'pending' || req.status === 'delayed'
    ) as QueuedRequest<TaskResult>[];
  }, [queueState.globalQueue]);

  const activeRequests = useMemo(() => {
    return queueState.globalQueue.filter(req => req.status === 'retrying') as QueuedRequest<TaskResult>[];
  }, [queueState.globalQueue]);

  const completedRequests = useMemo(() => {
    return queueState.globalQueue.filter(req => req.status === 'completed') as QueuedRequest<TaskResult>[];
  }, [queueState.globalQueue]);

  const failedRequests = useMemo(() => {
    return queueState.globalQueue.filter(req => req.status === 'failed') as QueuedRequest<TaskResult>[];
  }, [queueState.globalQueue]);

  const pendingCount = pendingRequests.length;
  const activeCount = activeRequests.length;
  const isProcessing = activeCount > 0;

  return {
    submit,
    cancel,
    getRequest,
    getProviderRequests,
    pendingRequests,
    activeRequests,
    completedRequests,
    failedRequests,
    clearCompleted,
    reset,
    pendingCount,
    activeCount,
    isProcessing,
    manager,
  };
}

// ============================================================================
// Request Tracking Hook: useAutoRetryRequest
// ============================================================================

/**
 * Hook for tracking a specific auto-retry request
 *
 * @example
 * ```tsx
 * function RequestStatus({ requestId }: { requestId: string }) {
 *   const {
 *     status,
 *     attempt,
 *     maxRetries,
 *     progressPercent,
 *     estimatedTimeRemaining,
 *     isActive,
 *     result,
 *     lastError,
 *     cancel
 *   } = useAutoRetryRequest({ requestId });
 *
 *   return (
 *     <div>
 *       <p>Status: {status}</p>
 *       <p>Attempt: {attempt}/{maxRetries}</p>
 *       <p>Progress: {progressPercent}%</p>
 *       {estimatedTimeRemaining && (
 *         <p>ETA: {Math.ceil(estimatedTimeRemaining / 1000)}s</p>
 *       )}
 *       {isActive && <button onClick={cancel}>Cancel</button>}
 *       {result && <pre>{JSON.stringify(result, null, 2)}</pre>}
 *       {lastError && <p>Error: {lastError}</p>}
 *     </div>
 *   );
 * }
 * ```
 */
export function useAutoRetryRequest(
  options: UseAutoRetryRequestOptions
): UseAutoRetryRequestReturn {
  const {
    requestId,
    refetchInterval = 500,
    onProgress,
    onComplete,
    onFailure,
  } = options;

  // Access the shared manager (assumes parent uses useAutoRetry)
  const managerRef = useRef<AutoRetryManager<TaskResult> | null>(null);

  // Create a temporary manager if needed (not recommended, use shared manager)
  if (!managerRef.current) {
    const retryFn = async (input: TaskInput): Promise<TaskResult> => {
      const submitResponse = await ncoClient.submitTask(input);
      return ncoClient.waitForTask(submitResponse.taskId, input.ai, {
        maxWaitTime: input.timeout || 120000,
      });
    };
    managerRef.current = new AutoRetryManager<TaskResult>(retryFn);
  }

  const manager = managerRef.current;

  // State
  const [request, setRequest] = useState<QueuedRequest<TaskResult> | null>(null);
  const [progress, setProgress] = useState<RetryProgress<TaskResult> | null>(null);

  // Register progress callback
  useEffect(() => {
    if (!requestId || !manager) return;

    const handleProgress = (prog: RetryProgress<TaskResult>) => {
      setProgress(prog);
      if (onProgress) onProgress(prog);

      // Call completion/failure callbacks
      if (prog.status === 'completed' && onComplete && prog.result) {
        onComplete(prog.result);
      } else if (prog.status === 'failed' && onFailure && prog.error) {
        onFailure(prog.error);
      }
    };

    manager.addProgressCallback(requestId, handleProgress);

    return () => {
      manager.removeProgressCallback(requestId, handleProgress);
    };
  }, [requestId, manager, onProgress, onComplete, onFailure]);

  // Poll request state
  useEffect(() => {
    if (!requestId || !manager) return;

    const updateRequest = () => {
      const req = manager.getRequest(requestId);
      setRequest(req);
    };

    // Initial update
    updateRequest();

    // Poll
    const interval = setInterval(updateRequest, refetchInterval);

    return () => clearInterval(interval);
  }, [requestId, manager, refetchInterval]);

  // Cancel function
  const cancel = useCallback((): boolean => {
    if (!requestId || !manager) return false;
    return manager.cancel(requestId);
  }, [requestId, manager]);

  // Computed values
  const status = request?.status || null;
  const attempt = request?.attempt || 0;
  const maxRetries = request?.maxRetries || 0;
  const progressPercent = progress?.progressPercent || 0;
  const estimatedTimeRemaining = progress?.estimatedTimeRemaining || null;
  const isActive = status === 'retrying' || status === 'pending' || status === 'delayed';
  const isCompleted = status === 'completed';
  const isFailed = status === 'failed';
  const lastError = request?.lastError || null;
  const result = request?.result || null;

  return {
    request,
    status,
    attempt,
    maxRetries,
    progressPercent,
    estimatedTimeRemaining,
    isActive,
    isCompleted,
    isFailed,
    lastError,
    result,
    cancel,
  };
}

// ============================================================================
// Utility Hook: useAutoRetryStats
// ============================================================================

/**
 * Statistics for auto-retry system
 */
export interface AutoRetryStats {
  /** Total pending requests across all providers */
  totalPending: number;

  /** Total active requests across all providers */
  totalActive: number;

  /** Total completed requests */
  totalCompleted: number;

  /** Total failed requests */
  totalFailed: number;

  /** Per-provider stats */
  byProvider: Record<
    AIProvider,
    {
      pending: number;
      active: number;
      completed: number;
      failed: number;
      successRate: number;
    }
  >;
}

/**
 * Hook for auto-retry statistics
 *
 * @example
 * ```tsx
 * function StatsPanel() {
 *   const stats = useAutoRetryStats();
 *
 *   return (
 *     <div>
 *       <p>Pending: {stats.totalPending}</p>
 *       <p>Active: {stats.totalActive}</p>
 *       <p>Completed: {stats.totalCompleted}</p>
 *       <p>Failed: {stats.totalFailed}</p>
 *     </div>
 *   );
 * }
 * ```
 */
export function useAutoRetryStats(): AutoRetryStats {
  const {
    pendingRequests,
    activeRequests,
    completedRequests,
    failedRequests,
    manager,
  } = useAutoRetry();

  const state = manager.getState();

  const byProvider = useMemo(() => {
    const stats: Record<string, any> = {};

    for (const provider in state.providers) {
      const providerState = state.providers[provider as AIProvider];
      const queue = providerState.queue;

      const pending = queue.filter(
        req => req.status === 'pending' || req.status === 'delayed'
      ).length;
      const active = queue.filter(req => req.status === 'retrying').length;
      const completed = providerState.totalSucceeded;
      const failed = providerState.totalFailed;
      const total = completed + failed;
      const successRate = total > 0 ? (completed / total) * 100 : 0;

      stats[provider] = {
        pending,
        active,
        completed,
        failed,
        successRate,
      };
    }

    return stats as AutoRetryStats['byProvider'];
  }, [state.providers]);

  return {
    totalPending: pendingRequests.length,
    totalActive: activeRequests.length,
    totalCompleted: completedRequests.length,
    totalFailed: failedRequests.length,
    byProvider,
  };
}
