/**
 * useNCOTaskWithDelegation Hook
 *
 * Enhanced NCO Task Hook with automatic delegation support
 * - Automatic retry on failure (up to 2 delegations)
 * - Fallback to alternative AI providers
 * - Daemon issue detection and reporting
 */

import { useState, useCallback, useRef } from 'react';
import { submitTaskWithDelegation, type DelegatedTask, type DelegationAttempt } from '../lib/task-delegation';
import type { AIProvider, TaskInput, TaskResult } from '../lib/nco-client';
import { useToast } from '../components/common/Toast';

export interface UseNCOTaskWithDelegationOptions {
  enableDelegation?: boolean;
  maxDelegations?: number;
  timeout?: number;
  onProgress?: (attempt: number, ai: AIProvider, status: string) => void;
  onDelegation?: (fromAi: AIProvider, toAi: AIProvider, reason: string) => void;
  onComplete?: (result: DelegatedTask) => void;
  onError?: (error: Error) => void;
}

export interface DelegationState {
  currentAttempt: number;
  currentAi: AIProvider | null;
  delegations: DelegationAttempt[];
  isDelegating: boolean;
}

export interface UseNCOTaskWithDelegationReturn {
  submitTask: (input: Omit<TaskInput, 'ai'>, ai: AIProvider) => Promise<void>;
  delegatedTask: DelegatedTask | null;
  isLoading: boolean;
  error: Error | null;
  delegationState: DelegationState;
  response: string;
  cancel: () => void;
}

export function useNCOTaskWithDelegation(
  options: UseNCOTaskWithDelegationOptions = {}
): UseNCOTaskWithDelegationReturn {
  const toast = useToast();

  const [delegatedTask, setDelegatedTask] = useState<DelegatedTask | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [response, setResponse] = useState('');
  const [delegationState, setDelegationState] = useState<DelegationState>({
    currentAttempt: 0,
    currentAi: null,
    delegations: [],
    isDelegating: false,
  });

  const cancelRef = useRef(false);

  const submitTask = useCallback(
    async (input: Omit<TaskInput, 'ai'>, ai: AIProvider) => {
      cancelRef.current = false;
      setIsLoading(true);
      setError(null);
      setResponse('');
      setDelegatedTask(null);
      setDelegationState({
        currentAttempt: 0,
        currentAi: ai,
        delegations: [],
        isDelegating: false,
      });

      try {
        const taskInput: TaskInput = {
          ...input,
          ai,
        };

        const result = await submitTaskWithDelegation(taskInput, {
          timeout: options.timeout,
          onProgress: (attempt, currentAi, status) => {
            if (cancelRef.current) return;

            setDelegationState(prev => ({
              ...prev,
              currentAttempt: attempt,
              currentAi: currentAi,
              isDelegating: attempt > 0,
            }));

            options.onProgress?.(attempt, currentAi, status);
          },
          onDelegation: (fromAi, toAi, reason) => {
            if (cancelRef.current) return;

            setDelegationState(prev => ({
              ...prev,
              isDelegating: true,
            }));

            // Show toast notification for delegation
            toast.warning(
              `Task delegated: ${fromAi} failed (${reason}). Trying ${toAi}...`,
              5000
            );

            options.onDelegation?.(fromAi, toAi, reason);
          },
        });

        if (cancelRef.current) return;

        setDelegatedTask(result);
        setDelegationState(prev => ({
          ...prev,
          delegations: result.delegations,
          isDelegating: false,
        }));

        if (result.finalStatus === 'completed') {
          // Extract response from result
          const responseText =
            result.finalResult?.response ||
            result.finalResult?.result?.response ||
            '';
          setResponse(responseText);

          if (result.delegations.length > 1) {
            // Completed via delegation
            const successfulAi = result.delegations.find(d => d.status === 'success')?.ai;
            toast.success(
              `Task completed via ${successfulAi} (delegated from ${result.originalAi})`,
              5000
            );
          }

          options.onComplete?.(result);
        } else if (result.finalStatus === 'daemon_issue') {
          const err = new Error(
            `Task failed after ${result.delegations.length} AI providers. Possible daemon issue detected.`
          );
          setError(err);

          toast.error(
            `Daemon issue detected: All AI providers failed. Check system health.`,
            10000
          );

          options.onError?.(err);
        } else {
          // Regular failure
          const lastError = result.delegations[result.delegations.length - 1]?.error || 'Unknown error';
          const err = new Error(lastError);
          setError(err);

          toast.error(`Task failed: ${lastError}`, 5000);

          options.onError?.(err);
        }

        setIsLoading(false);
      } catch (err) {
        if (cancelRef.current) return;

        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
        setIsLoading(false);

        toast.error(`Task error: ${error.message}`, 5000);

        options.onError?.(error);
      }
    },
    [options, toast]
  );

  const cancel = useCallback(() => {
    cancelRef.current = true;
    setIsLoading(false);
    setError(new Error('Task cancelled by user'));
  }, []);

  return {
    submitTask,
    delegatedTask,
    isLoading,
    error,
    delegationState,
    response,
    cancel,
  };
}
