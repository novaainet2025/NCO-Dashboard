/**
import { Check } from 'lucide-react';

 * React Hook for Smart Failover
 *
 * Provides React integration for the smart failover system.
 * Automatically selects best alternative AI when current one fails.
 *
 * Features:
 * - Real-time provider scoring and ranking
 * - Automatic failover on rate limit or error
 * - Live score updates based on system state
 * - Customizable failover configuration
 *
 * @module hooks/useSmartFailover
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { type AIProvider } from '../lib/nco-client';
import {
  selectBestAlternative,
  calculateFailoverScores,
  getRecommendedFallbackChain,
  canHandleTask,
  type FailoverConfig,
  type FailoverScore,
  type TaskCapability
} from '../lib/smart-failover';
import { getRateLimitManager } from '../../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager';
import type { RateLimitEvent } from '../../.nco-workspace/plugins/rate-limits/lib/types';

/**
 * Hook options
 */
export interface UseSmartFailoverOptions {
  /** Current AI provider */
  currentProvider: AIProvider;

  /** Failover configuration */
  config?: Partial<FailoverConfig>;

  /** Auto-refresh interval for scores (ms), 0 to disable */
  refreshInterval?: number;

  /** Callback when failover is triggered */
  onFailover?: (from: AIProvider, to: AIProvider, reason: string) => void;

  /** Callback when scores are updated */
  onScoresUpdate?: (scores: FailoverScore[]) => void;

  /** Enable automatic failover on rate limit */
  autoFailoverOnRateLimit?: boolean;
}

/**
 * Hook return value
 */
export interface UseSmartFailoverReturn {
  /** Current provider scores */
  scores: FailoverScore[];

  /** Best alternative provider (excluding current) */
  bestAlternative: AIProvider | null;

  /** Recommended fallback chain */
  fallbackChain: AIProvider[];

  /** Is currently calculating scores */
  isCalculating: boolean;

  /** Last calculation error */
  error: Error | null;

  /** Manually trigger failover */
  triggerFailover: (reason?: string) => Promise<AIProvider | null>;

  /** Refresh scores */
  refreshScores: () => Promise<void>;

  /** Check if provider can handle task */
  canProviderHandleTask: (provider: AIProvider, taskType?: TaskCapability) => boolean;

  /** Get score for specific provider */
  getProviderScore: (provider: AIProvider) => FailoverScore | null;
}

/**
 * useSmartFailover Hook
 *
 * @example
 * ```tsx
 * const { bestAlternative, triggerFailover, scores } = useSmartFailover({
 *   currentProvider: 'gemini',
 *   autoFailoverOnRateLimit: true,
 *   onFailover: (from, to, reason) => {
 *     // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.log(`Failover: ${from} -> ${to} (${reason})`);
 *   }
 * });
 *
 * // Show alternative in UI
 * if (bestAlternative) {
 *   return <div>Alternative: {bestAlternative}</div>
 * }
 *
 * // Manually trigger failover
 * const handleError = async () => {
 *   const newProvider = await triggerFailover('Task failed');
 *   if (newProvider) {
 *     setSelectedAI(newProvider);
 *   }
 * }
 * ```
 */
export function useSmartFailover({
  currentProvider,
  config = {},
  refreshInterval = 10000, // Default: 10s
  onFailover,
  onScoresUpdate,
  autoFailoverOnRateLimit = true
}: UseSmartFailoverOptions): UseSmartFailoverReturn {
  const [scores, setScores] = useState<FailoverScore[]>([]);
  const [bestAlternative, setBestAlternative] = useState<AIProvider | null>(null);
  const [fallbackChain, setFallbackChain] = useState<AIProvider[]>([]);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refreshIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  /**
   * Calculate and update scores
   */
  const refreshScores = useCallback(async () => {
    if (!isMountedRef.current) return;

    setIsCalculating(true);
    setError(null);

    try {
      // Calculate scores for all providers
      const newScores = await calculateFailoverScores(config);

      if (!isMountedRef.current) return;

      setScores(newScores);

      // Find best alternative (excluding current provider)
      const alternatives = newScores.filter(
        s => s.provider !== currentProvider && s.isAvailable
      );
      const best = alternatives.length > 0 ? alternatives[0].provider : null;
      setBestAlternative(best);

      // Get recommended fallback chain
      const chain = await getRecommendedFallbackChain(config);
      setFallbackChain(chain);

      // Notify callback
      if (onScoresUpdate) {
        onScoresUpdate(newScores);
      }
    } catch (err) {
      if (!isMountedRef.current) return;

      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      // [REMOVED] console.error('[useSmartFailover] Failed to calculate scores:', error);
    } finally {
      if (isMountedRef.current) {
        setIsCalculating(false);
      }
    }
  }, [currentProvider, config, onScoresUpdate]);

  /**
   * Trigger manual failover
   */
  const triggerFailover = useCallback(
    async (reason = 'Manual failover'): Promise<AIProvider | null> => {
      // [REMOVED] console.log(`[useSmartFailover] Triggering failover from ${currentProvider}: ${reason}`);

      try {
        const alternative = await selectBestAlternative([currentProvider], config);

        if (alternative) {
          // [REMOVED] console.log(`[useSmartFailover] Selected alternative: ${alternative}`);

          if (onFailover) {
            onFailover(currentProvider, alternative, reason);
          }

          return alternative;
        } else {
          // [REMOVED] console.warn('[useSmartFailover] No alternative provider available');
          return null;
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        // [REMOVED] console.error('[useSmartFailover] Failover error:', error);
        setError(error);
        return null;
      }
    },
    [currentProvider, config, onFailover]
  );

  /**
   * Check if provider can handle task
   */
  const canProviderHandleTask = useCallback(
    (provider: AIProvider, taskType?: TaskCapability): boolean => {
      return canHandleTask(provider, taskType);
    },
    []
  );

  /**
   * Get score for specific provider
   */
  const getProviderScore = useCallback(
    (provider: AIProvider): FailoverScore | null => {
      return scores.find(s => s.provider === provider) || null;
    },
    [scores]
  );

  /**
   * Initial score calculation
   */
  useEffect(() => {
    refreshScores();
  }, [refreshScores]);

  /**
   * Set up refresh interval
   */
  useEffect(() => {
    if (refreshInterval > 0) {
      refreshIntervalRef.current = setInterval(() => {
        refreshScores();
      }, refreshInterval);

      return () => {
        if (refreshIntervalRef.current) {
          clearInterval(refreshIntervalRef.current);
          refreshIntervalRef.current = null;
        }
      };
    }
  }, [refreshInterval, refreshScores]);

  /**
   * Listen to rate limit events for auto-failover
   */
  useEffect(() => {
    if (!autoFailoverOnRateLimit) return;

    const rateLimitManager = getRateLimitManager();

    const unsubscribe = rateLimitManager.addEventListener((event: RateLimitEvent) => {
      // Only trigger failover for current provider
      if (event.provider !== currentProvider) return;

      // Only trigger on limit_hit event
      if (event.type === 'limit_hit') {
        // [REMOVED] console.log(`[useSmartFailover] Auto-failover triggered: ${event.provider} rate limited`);

        // Trigger failover asynchronously
        triggerFailover(`Rate limit: ${event.details?.error || 'Too many requests'}`).catch(
          err => {
            // [REMOVED] console.error('[useSmartFailover] Auto-failover failed:', err);
          }
        );

        // Refresh scores immediately
        refreshScores();
      }

      // Refresh scores when cooldown ends
      if (event.type === 'cooldown_end') {
        // [REMOVED] console.log(`[useSmartFailover] Cooldown ended for ${event.provider}, refreshing scores`);
        refreshScores();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [autoFailoverOnRateLimit, currentProvider, triggerFailover, refreshScores]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, []);

  return {
    scores,
    bestAlternative,
    fallbackChain,
    isCalculating,
    error,
    triggerFailover,
    refreshScores,
    canProviderHandleTask,
    getProviderScore
  };
}

/**
 * Hook for getting real-time failover recommendations
 *
 * Simpler version that only returns best alternative and whether failover is recommended
 *
 * @example
 * ```tsx
 * const { recommendedProvider, shouldFailover } = useFailoverRecommendation({
 *   currentProvider: 'gemini',
 *   requiredCapabilities: ['code-generation']
 * });
 *
 * if (shouldFailover && recommendedProvider) {
 *   return <Alert>Consider switching to {recommendedProvider}</Alert>
 * }
 * ```
 */
export function useFailoverRecommendation({
  currentProvider,
  requiredCapabilities,
  minScoreThreshold = 60
}: {
  currentProvider: AIProvider;
  requiredCapabilities?: TaskCapability[];
  minScoreThreshold?: number;
}): {
  recommendedProvider: AIProvider | null;
  shouldFailover: boolean;
  currentScore: number;
  recommendedScore: number;
} {
  const [recommendedProvider, setRecommendedProvider] = useState<AIProvider | null>(null);
  const [shouldFailover, setShouldFailover] = useState(false);
  const [currentScore, setCurrentScore] = useState(100);
  const [recommendedScore, setRecommendedScore] = useState(0);

  useEffect(() => {
    let isMounted = true;

    const checkRecommendation = async () => {
      if (!isMounted) return;

      try {
        const scores = await calculateFailoverScores({
          requiredCapabilities,
          minScoreThreshold
        });

        if (!isMounted) return;

        const current = scores.find(s => s.provider === currentProvider);
        const alternatives = scores.filter(s => s.provider !== currentProvider && s.isAvailable);
        const best = alternatives.length > 0 ? alternatives[0] : null;

        setCurrentScore(current?.score || 0);
        setRecommendedScore(best?.score || 0);

        // Recommend failover if:
        // 1. Current provider is rate limited, OR
        // 2. Best alternative has significantly higher score (20+ points difference)
        const shouldChange =
          !current?.isAvailable ||
          (best && best.score > (current?.score || 0) + 20);

        setShouldFailover(!!shouldChange);
        setRecommendedProvider(shouldChange && best ? best.provider : null);
      } catch (err) {
        // [REMOVED] console.error('[useFailoverRecommendation] Error:', err);
      }
    };

    checkRecommendation();

    // Refresh every 15 seconds
    const interval = setInterval(checkRecommendation, 15000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [currentProvider, requiredCapabilities, minScoreThreshold]);

  return {
    recommendedProvider,
    shouldFailover,
    currentScore,
    recommendedScore
  };
}
