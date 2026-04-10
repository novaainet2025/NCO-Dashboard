/**
 * useSelfHealingMetrics - React Hook for Self-Healing Metrics
 *
 * Provides real-time access to self-healing system metrics.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  getMetricsCollector,
  type SelfHealingMetrics,
  type ProviderMetrics,
  type RecoveryEvent,
} from '@/lib/self-healing';
import type { AIProvider } from '@/lib/nco-client';

export interface UseSelfHealingMetricsReturn {
  /** Current metrics */
  metrics: SelfHealingMetrics | null;
  /** Whether metrics are loading */
  isLoading: boolean;
  /** Provider-specific metrics */
  getProviderMetrics: (provider: AIProvider) => ProviderMetrics | undefined;
  /** Recent events */
  recentEvents: RecoveryEvent[];
  /** Recovery success rate */
  recoverySuccessRate: number;
  /** Refresh metrics */
  refresh: () => void;
  /** Record a recovery attempt */
  recordRecoveryAttempt: (
    provider: AIProvider,
    success: boolean,
    durationMs: number,
    errorCode?: string
  ) => void;
  /** Record a fallback */
  recordFallback: (from: AIProvider, to: AIProvider, reason: string) => void;
}

/**
 * Hook for self-healing metrics
 */
export function useSelfHealingMetrics(): UseSelfHealingMetricsReturn {
  const [metrics, setMetrics] = useState<SelfHealingMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Subscribe to metrics updates
  useEffect(() => {
    const collector = getMetricsCollector();

    // Initial load
    setMetrics(collector.getMetrics());
    setIsLoading(false);

    // Subscribe to updates
    const unsubscribe = collector.onMetrics((newMetrics) => {
      setMetrics(newMetrics);
    });

    return unsubscribe;
  }, []);

  // Get provider metrics
  const getProviderMetrics = useCallback(
    (provider: AIProvider): ProviderMetrics | undefined => {
      return metrics?.providerMetrics.find((p) => p.provider === provider);
    },
    [metrics]
  );

  // Refresh metrics
  const refresh = useCallback(() => {
    const collector = getMetricsCollector();
    setMetrics(collector.getMetrics());
  }, []);

  // Record recovery attempt
  const recordRecoveryAttempt = useCallback(
    (provider: AIProvider, success: boolean, durationMs: number, errorCode?: string) => {
      const collector = getMetricsCollector();
      collector.recordRecoveryAttempt(provider, success, durationMs, errorCode);
    },
    []
  );

  // Record fallback
  const recordFallback = useCallback(
    (from: AIProvider, to: AIProvider, reason: string) => {
      const collector = getMetricsCollector();
      collector.recordFallback(from, to, reason);
    },
    []
  );

  return {
    metrics,
    isLoading,
    getProviderMetrics,
    recentEvents: metrics?.recentEvents || [],
    recoverySuccessRate: metrics?.recoverySuccessRate || 0,
    refresh,
    recordRecoveryAttempt,
    recordFallback,
  };
}

/**
 * Hook for a specific provider's self-healing metrics
 */
export function useProviderSelfHealing(provider: AIProvider) {
  const { metrics, getProviderMetrics, recordRecoveryAttempt, recordFallback } =
    useSelfHealingMetrics();

  const providerMetrics = getProviderMetrics(provider);

  return {
    isHealthy: providerMetrics?.circuitState === 'closed',
    circuitState: providerMetrics?.circuitState || 'closed',
    errorRate: providerMetrics?.errorRate || 0,
    recoveryAttempts: providerMetrics?.recoveryAttempts || 0,
    successfulRecoveries: providerMetrics?.successfulRecoveries || 0,
    fallbacksTriggered: providerMetrics?.fallbacksTriggered || 0,
    averageResponseTime: providerMetrics?.averageResponseTimeMs || 0,
    lastError: providerMetrics?.lastError,
    lastErrorTime: providerMetrics?.lastErrorTime,
    recordAttempt: (success: boolean, durationMs: number, errorCode?: string) =>
      recordRecoveryAttempt(provider, success, durationMs, errorCode),
    triggerFallback: (toProvider: AIProvider, reason: string) =>
      recordFallback(provider, toProvider, reason),
  };
}

// Export types
export type { SelfHealingMetrics, ProviderMetrics, RecoveryEvent };
