/**
 * useTaskStatus Hook
 *
 * React hook for tracking NCO task status and progress.
 * Provides real-time updates via WebSocket with polling fallback.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { ncoClient, ncoWebSocket } from '@/lib/nco-client';
import type { AIProvider, TaskResult, TaskStatus } from '@/lib/nco-client';

export interface UseTaskStatusOptions {
  ai: AIProvider;
  pollInterval?: number;
  enableWebSocket?: boolean;
  onStatusChange?: (status: TaskStatus) => void;
  onComplete?: (result: TaskResult) => void;
  onError?: (error: Error) => void;
}

export interface UseTaskStatusReturn {
  status: TaskStatus | null;
  progress: number;
  result: TaskResult | null;
  error: Error | null;
  loading: boolean;
  refetch: () => Promise<TaskResult | void>;
}

/**
 * Hook for tracking task status and progress
 *
 * @param taskId - The task ID to monitor
 * @param options - Configuration options (AI provider, polling, callbacks)
 * @returns Object with status, progress, result, and control functions
 *
 * @example
 * ```typescript
 * const { status, progress, result, error } = useTaskStatus('task-123', {
 *   ai: 'gemini',
 *   enableWebSocket: true,
 *   onComplete: (result) => // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.log('Task completed:', result)
 * });
 * ```
 */
export function useTaskStatus(
  taskId: string,
  options: UseTaskStatusOptions
): UseTaskStatusReturn {
  const {
    ai,
    pollInterval = 1000,
    enableWebSocket = true,
    onStatusChange,
    onComplete,
    onError,
  } = options;

  const [status, setStatus] = useState<TaskStatus | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [result, setResult] = useState<TaskResult | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const onStatusChangeRef = useRef(onStatusChange);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);
  const pollingIntervalRef = useRef<number | null>(null);

  // Update callback refs
  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
    onCompleteRef.current = onComplete;
    onErrorRef.current = onError;
  }, [onStatusChange, onComplete, onError]);

  const fetchStatus = useCallback(async () => {
    try {
      const taskResult = await ncoClient.getTaskResult(taskId, ai);
      setResult(taskResult);
      setStatus(taskResult.status);
      setProgress(taskResult.progress || 0);
      setError(null);
      setLoading(false);

      if (onStatusChangeRef.current) {
        onStatusChangeRef.current(taskResult.status);
      }

      if (taskResult.status === 'completed' && onCompleteRef.current) {
        onCompleteRef.current(taskResult);
      }

      if (taskResult.status === 'failed') {
        const err = new Error(taskResult.error || 'Task failed');
        setError(err);
        if (onErrorRef.current) {
          onErrorRef.current(err);
        }
      }

      return taskResult;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      setLoading(false);
      if (onErrorRef.current) {
        onErrorRef.current(error);
      }
      throw error;
    }
  }, [taskId, ai]);

  // WebSocket updates
  useEffect(() => {
    if (!enableWebSocket || !taskId) return;

    // Connect to WebSocket
    ncoWebSocket.connect();
    ncoWebSocket.subscribeToTask(taskId, ai);

    const unsubscribers = [
      ncoWebSocket.on('task_progress', (event) => {
        if (event.taskId === taskId) {
          setProgress(event.progress || 0);
          if (event.result) {
            setResult(event.result);
            setStatus(event.result.status);
            if (onStatusChangeRef.current) {
              onStatusChangeRef.current(event.result.status);
            }
          }
        }
      }),

      ncoWebSocket.on('task_complete', (event) => {
        if (event.taskId === taskId && event.result) {
          setResult(event.result);
          setStatus('completed');
          setProgress(100);
          setLoading(false);
          if (onCompleteRef.current) {
            onCompleteRef.current(event.result);
          }
        }
      }),

      ncoWebSocket.on('task_failed', (event) => {
        if (event.taskId === taskId) {
          const err = new Error(event.error || 'Task failed');
          setError(err);
          setStatus('failed');
          setLoading(false);
          if (onErrorRef.current) {
            onErrorRef.current(err);
          }
        }
      }),
    ];

    return () => {
      unsubscribers.forEach(unsub => unsub());
      ncoWebSocket.unsubscribeFromTask(taskId);
    };
  }, [taskId, ai, enableWebSocket]);

  // Polling fallback
  useEffect(() => {
    if (enableWebSocket || !taskId) return;

    // Initial fetch
    fetchStatus();

    // Start polling
    pollingIntervalRef.current = setInterval(() => {
      fetchStatus().then(result => {
        // Stop polling if task is complete or failed
        if (result.status === 'completed' || result.status === 'failed') {
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
        }
      });
    }, pollInterval) as unknown as number;

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [taskId, enableWebSocket, pollInterval, fetchStatus]);

  return {
    status,
    progress,
    result,
    error,
    loading,
    refetch: fetchStatus,
  };
}
