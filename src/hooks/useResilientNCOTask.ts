/**
 * Resilient NCO Task Hook with Self-Healing
 *
 * Extends useNCOTask with automatic recovery capabilities:
 * - Provider fallback on failure
 * - Auto-retry with exponential backoff
 * - Rate limit awareness
 * - Graceful degradation
 *
 * Usage:
 * const { submitTask, ... } = useResilientNCOTask('claude-code', {
 *   enableSelfHealing: true,
 *   fallbackProviders: ['gemini', 'ollama'],
 * });
 */

import { useState, useCallback, useRef } from 'react';
import { useNCOTask, type UseNCOTaskOptions, type UseNCOTaskReturn } from './useNCOTask';
import {
  selfHealerManager,
  type ExecuteOptions,
} from '@/lib/governance/self-healing';
import type { AIProvider } from '@/types/ai-provider';
import type { TaskInput } from '@/lib/nco-client';

// ============================================================================
// Types
// ============================================================================

export interface UseResilientNCOTaskOptions extends UseNCOTaskOptions {
  /** Enable self-healing (default: true) */
  enableSelfHealing?: boolean;
  /** Fallback providers to try on failure */
  fallbackProviders?: AIProvider[];
  /** Max retry attempts before giving up */
  maxRetries?: number;
  /** Callback when recovery is attempted */
  onRecoveryAttempt?: (provider: AIProvider, attempt: number) => void;
  /** Callback when provider fallback occurs */
  onProviderFallback?: (from: AIProvider, to: AIProvider) => void;
}

export interface UseResilientNCOTaskReturn extends UseNCOTaskReturn {
  /** Current active provider (may change due to fallback) */
  activeProvider: AIProvider;
  /** Number of recovery attempts made */
  recoveryAttempts: number;
  /** Whether fallback is in progress */
  isFallbackActive: boolean;
  /** Last recovery error if any */
  lastRecoveryError: Error | null;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useResilientNCOTask(
  defaultAI: AIProvider,
  options: UseResilientNCOTaskOptions = {}
): UseResilientNCOTaskReturn {
  const {
    enableSelfHealing = true,
    fallbackProviders = [],
    maxRetries = 3,
    onRecoveryAttempt,
    onProviderFallback,
    ...taskOptions
  } = options;

  // State for resilience tracking
  const [activeProvider, setActiveProvider] = useState<AIProvider>(defaultAI);
  const [recoveryAttempts, setRecoveryAttempts] = useState(0);
  const [isFallbackActive, setIsFallbackActive] = useState(false);
  const [lastRecoveryError, setLastRecoveryError] = useState<Error | null>(null);

  // Refs for tracking across async operations
  const attemptCountRef = useRef(0);
  const originalProviderRef = useRef<AIProvider>(defaultAI);

  // Get the base task hook
  const baseTask = useNCOTask(activeProvider, taskOptions);

  // Build ordered fallback list
  const getFallbackList = useCallback((): AIProvider[] => {
    const list: AIProvider[] = [];

    // Add explicit fallback providers first
    for (const provider of fallbackProviders) {
      if (provider !== defaultAI && !list.includes(provider)) {
        list.push(provider);
      }
    }

    // Add default high-quality fallbacks if not already included
    const defaultFallbacks: AIProvider[] = ['gemini', 'ollama', 'opencode'];
    for (const provider of defaultFallbacks) {
      if (provider !== defaultAI && !list.includes(provider)) {
        list.push(provider);
      }
    }

    return list;
  }, [defaultAI, fallbackProviders]);

  // Resilient submit with self-healing
  const submitTask = useCallback(
    async (input: Omit<TaskInput, 'ai'>, ai: AIProvider = defaultAI) => {
      // Reset state for new submission
      attemptCountRef.current = 0;
      originalProviderRef.current = ai;
      setActiveProvider(ai);
      setRecoveryAttempts(0);
      setIsFallbackActive(false);
      setLastRecoveryError(null);

      // If self-healing is disabled, use base implementation directly
      if (!enableSelfHealing) {
        return baseTask.submitTask(input, ai);
      }

      // Build the fallback chain
      const fallbackList = getFallbackList();
      let currentProvider = ai;
      let lastError: Error | null = null;

      // Try primary provider first, then fallbacks
      const providersToTry = [ai, ...fallbackList];

      for (let i = 0; i < Math.min(providersToTry.length, maxRetries + 1); i++) {
        currentProvider = providersToTry[i] || ai;

        try {
          attemptCountRef.current = i;
          setRecoveryAttempts(i);

          if (i > 0) {
            // This is a fallback attempt
            setIsFallbackActive(true);
            setActiveProvider(currentProvider);

            onRecoveryAttempt?.(currentProvider, i);
            if (i === 1) {
              onProviderFallback?.(originalProviderRef.current, currentProvider);
            }
          }

          // Execute with self-healer protection
          const healerOptions: ExecuteOptions = {
            provider: currentProvider,
            serviceName: `task:${currentProvider}`,
          };

          await selfHealerManager.execute(
            async () => {
              await baseTask.submitTask(input, currentProvider);

              // Wait a bit to check if it actually succeeded
              // (submitTask doesn't throw immediately on some failures)
              await new Promise(resolve => setTimeout(resolve, 100));

              // Check if there's an error set
              if (baseTask.error) {
                throw baseTask.error;
              }
            },
            healerOptions
          );

          // Success - update state and return
          setIsFallbackActive(false);
          return;

        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
          setLastRecoveryError(lastError);

          // Check if this is a rate limit error - if so, try next provider immediately
          const errorMessage = lastError.message.toLowerCase();
          const isRateLimit = errorMessage.includes('rate limit') ||
                             errorMessage.includes('429') ||
                             errorMessage.includes('quota');

          if (isRateLimit && i < providersToTry.length - 1) {
            // Continue to next provider
            continue;
          }

          // For non-rate-limit errors, apply backoff before retry
          if (i < providersToTry.length - 1) {
            const backoffMs = Math.min(1000 * Math.pow(2, i), 10000);
            await new Promise(resolve => setTimeout(resolve, backoffMs));
          }
        }
      }

      // All attempts failed
      setIsFallbackActive(false);

      // Trigger the error callback
      if (lastError && taskOptions.onError) {
        taskOptions.onError(lastError);
      }
    },
    [
      defaultAI,
      enableSelfHealing,
      getFallbackList,
      maxRetries,
      onRecoveryAttempt,
      onProviderFallback,
      baseTask,
      taskOptions.onError,
    ]
  );

  return {
    ...baseTask,
    submitTask,
    activeProvider,
    recoveryAttempts,
    isFallbackActive,
    lastRecoveryError,
  };
}

// ============================================================================
// Convenience wrapper for common use case
// ============================================================================

/**
 * Pre-configured resilient task hook with sensible defaults
 */
export function useAutoHealingTask(
  defaultAI: AIProvider,
  options: Omit<UseResilientNCOTaskOptions, 'enableSelfHealing'> = {}
): UseResilientNCOTaskReturn {
  return useResilientNCOTask(defaultAI, {
    ...options,
    enableSelfHealing: true,
    fallbackProviders: options.fallbackProviders || ['gemini', 'opencode', 'ollama'],
    maxRetries: options.maxRetries || 3,
  });
}

