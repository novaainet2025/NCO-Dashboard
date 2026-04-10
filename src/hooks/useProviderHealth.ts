/**
import { Check, Map } from 'lucide-react';

 * useProviderHealth Hook
 *
 * React hook for monitoring AI provider health status.
 * Provides real-time health metrics, response times, and uptime data.
 *
 * Features:
 * - Auto-refresh health data at configurable intervals
 * - Access to individual provider health or all providers
 * - Response time metrics (avg, p95, p99)
 * - Historical health data
 * - System-wide health status
 *
 * @module hooks/useProviderHealth
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getHealthMonitor,
  type ProviderHealth,
  type ResponseTimeMetrics,
  type HealthDataPoint,
  type HealthStatus,
  type HealthCheckConfig,
} from '@/lib/health-monitor';
import type { AIProvider } from '@/lib/nco-client';

/**
 * Hook options
 */
export interface UseProviderHealthOptions {
  /** Provider to monitor (if undefined, monitors all) */
  provider?: AIProvider;

  /** Auto-refresh interval in ms (0 to disable) */
  refreshInterval?: number;

  /** Health check configuration */
  config?: Partial<HealthCheckConfig>;

  /** Enable automatic monitoring on mount */
  autoStart?: boolean;
}

/**
 * Hook return value for single provider
 */
export interface ProviderHealthResult {
  /** Current health data */
  health: ProviderHealth | null;

  /** Response time metrics */
  metrics: ResponseTimeMetrics;

  /** Historical data points */
  history: HealthDataPoint[];

  /** Loading state */
  loading: boolean;

  /** Error state */
  error: Error | null;

  /** Manually trigger health check */
  checkHealth: () => Promise<void>;

  /** Get history for specific time range */
  getHistory: (hours: number) => HealthDataPoint[];

  /** Reset provider health data */
  reset: () => void;
}

/**
 * Hook return value for all providers
 */
export interface AllProvidersHealthResult {
  /** Health data for all providers */
  providers: Map<AIProvider, ProviderHealth>;

  /** System-wide health status */
  systemHealth: {
    status: HealthStatus;
    score: number;
    healthyCount: number;
    totalCount: number;
  };

  /** Loading state */
  loading: boolean;

  /** Error state */
  error: Error | null;

  /** Manually trigger health check for all providers */
  checkAllHealth: () => Promise<void>;

  /** Get health for a specific provider */
  getProviderHealth: (provider: AIProvider) => ProviderHealth | undefined;

  /** Get response time metrics for a provider */
  getMetrics: (provider: AIProvider) => ResponseTimeMetrics;

  /** Get history for a provider */
  getHistory: (provider: AIProvider, hours: number) => HealthDataPoint[];

  /** Start automatic monitoring */
  start: () => void;

  /** Stop automatic monitoring */
  stop: () => void;

  /** Reset all health data */
  resetAll: () => void;
}

/**
 * Hook for monitoring a single AI provider's health
 *
 * @example
 * ```tsx
 * const { health, metrics, checkHealth } = useProviderHealth({
 *   provider: 'gemini',
 *   refreshInterval: 30000, // 30 seconds
 * });
 *
 * if (health?.status === 'degraded') {
 *   // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.warn(`Gemini is degraded: ${health.score}/100`);
 * }
 * ```
 */
export function useProviderHealth(
  options: UseProviderHealthOptions & { provider: AIProvider }
): ProviderHealthResult;

/**
 * Hook for monitoring all AI providers' health
 *
 * @example
 * ```tsx
 * const { providers, systemHealth, start, stop } = useProviderHealth({
 *   refreshInterval: 30000,
 *   autoStart: true,
 * });
 *
 * useEffect(() => {
 *   start();
 *   return () => stop();
 * }, []);
 * ```
 */
export function useProviderHealth(
  options?: Omit<UseProviderHealthOptions, 'provider'>
): AllProvidersHealthResult;

/**
 * Implementation
 */
export function useProviderHealth(
  options: UseProviderHealthOptions = {}
): ProviderHealthResult | AllProvidersHealthResult {
  const {
    provider,
    refreshInterval = 30000, // 30s default for health monitoring
    config,
    autoStart = false,
  } = options;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [health, setHealth] = useState<ProviderHealth | null>(null);
  const [providers, setProviders] = useState<Map<AIProvider, ProviderHealth>>(new Map());
  const [systemHealth, setSystemHealth] = useState({
    status: 'unknown' as HealthStatus,
    score: 0,
    healthyCount: 0,
    totalCount: 0,
  });

  const monitorRef = useRef(getHealthMonitor(config));
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const listenerRef = useRef<(() => void) | null>(null);

  /**
   * Update state from health monitor
   */
  const updateState = useCallback(() => {
    const monitor = monitorRef.current;

    if (provider) {
      // Single provider mode
      const providerHealth = monitor.getProviderHealth(provider);
      setHealth(providerHealth || null);
    } else {
      // All providers mode
      const allHealth = monitor.getAllProviderHealth();
      setProviders(allHealth);
      setSystemHealth(monitor.getSystemHealth());
    }
  }, [provider]);

  /**
   * Check health for a single provider
   */
  const checkHealth = useCallback(async () => {
    if (!provider) return;

    setLoading(true);
    setError(null);

    try {
      const monitor = monitorRef.current;
      const result = await monitor.checkHealth(provider);
      setHealth(result);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Health check failed');
      setError(error);
      // [REMOVED] console.error(`[useProviderHealth] Error checking ${provider}:`, error);
    } finally {
      setLoading(false);
    }
  }, [provider]);

  /**
   * Check health for all providers
   */
  const checkAllHealth = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const monitor = monitorRef.current;
      await monitor.checkAllProviders();
      updateState();
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Health check failed');
      setError(error);
      // [REMOVED] console.error('[useProviderHealth] Error checking all providers:', error);
    } finally {
      setLoading(false);
    }
  }, [updateState]);

  /**
   * Get response time metrics
   */
  const getMetrics = useCallback((targetProvider: AIProvider): ResponseTimeMetrics => {
    const monitor = monitorRef.current;
    return monitor.getResponseTimeMetrics(targetProvider);
  }, []);

  /**
   * Get historical health data
   */
  const getHistory = useCallback((targetProvider: AIProvider, hours: number): HealthDataPoint[] => {
    const monitor = monitorRef.current;
    return monitor.getHealthHistory(targetProvider, hours);
  }, []);

  /**
   * Get health for a specific provider
   */
  const getProviderHealth = useCallback((targetProvider: AIProvider): ProviderHealth | undefined => {
    const monitor = monitorRef.current;
    return monitor.getProviderHealth(targetProvider);
  }, []);

  /**
   * Reset provider health data
   */
  const reset = useCallback(() => {
    if (!provider) return;
    const monitor = monitorRef.current;
    monitor.resetProvider(provider);
    updateState();
  }, [provider, updateState]);

  /**
   * Reset all health data
   */
  const resetAll = useCallback(() => {
    const monitor = monitorRef.current;
    monitor.resetAll();
    updateState();
  }, [updateState]);

  /**
   * Start automatic monitoring
   */
  const start = useCallback(() => {
    const monitor = monitorRef.current;
    monitor.start();
    // [REMOVED] console.log('[useProviderHealth] Started automatic health monitoring');
  }, []);

  /**
   * Stop automatic monitoring
   */
  const stop = useCallback(() => {
    const monitor = monitorRef.current;
    monitor.stop();
    // [REMOVED] console.log('[useProviderHealth] Stopped automatic health monitoring');
  }, []);

  /**
   * Setup health update listener
   */
  useEffect(() => {
    const monitor = monitorRef.current;

    // Add listener for health updates
    listenerRef.current = monitor.addListener((updatedProvider, updatedHealth) => {
      if (provider && updatedProvider === provider) {
        setHealth(updatedHealth);
      } else if (!provider) {
        updateState();
      }
    });

    return () => {
      if (listenerRef.current) {
        listenerRef.current();
      }
    };
  }, [provider, updateState]);

  /**
   * Setup auto-refresh interval
   * Using refs for callbacks to prevent infinite loops
   */
  const checkHealthRef = useRef(checkHealth);
  const checkAllHealthRef = useRef(checkAllHealth);

  // Update refs when callbacks change
  useEffect(() => {
    checkHealthRef.current = checkHealth;
    checkAllHealthRef.current = checkAllHealth;
  }, [checkHealth, checkAllHealth]);

  useEffect(() => {
    if (refreshInterval <= 0) return;

    const refresh = async () => {
      if (provider) {
        await checkHealthRef.current();
      } else {
        await checkAllHealthRef.current();
      }
    };

    // Initial fetch
    refresh();

    // Setup interval
    intervalRef.current = setInterval(refresh, refreshInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
     
  }, [provider, refreshInterval]); // Only depend on provider and interval, not callbacks

  /**
   * Auto-start monitoring if enabled
   * Using refs for callbacks to prevent infinite loops
   */
  const startRef = useRef(start);
  const stopRef = useRef(stop);

  useEffect(() => {
    startRef.current = start;
    stopRef.current = stop;
  }, [start, stop]);

  useEffect(() => {
    if (autoStart && !provider) {
      startRef.current();
      return () => stopRef.current();
    }
     
  }, [autoStart, provider]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Return appropriate result based on mode
  if (provider) {
    return {
      health,
      metrics: getMetrics(provider),
      history: getHistory(provider, 24),
      loading,
      error,
      checkHealth,
      getHistory: (hours: number) => getHistory(provider, hours),
      reset,
    };
  }

  return {
    providers,
    systemHealth,
    loading,
    error,
    checkAllHealth,
    getProviderHealth,
    getMetrics,
    getHistory,
    start,
    stop,
    resetAll,
  };
}

/**
 * Hook for checking if a provider is healthy
 *
 * @example
 * ```tsx
 * const isGeminiHealthy = useProviderHealthStatus('gemini');
 * if (!isGeminiHealthy) {
 *   // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.warn('Gemini is not healthy');
 * }
 * ```
 */
export function useProviderHealthStatus(provider: AIProvider): boolean {
  const { health } = useProviderHealth({ provider, refreshInterval: 30000 });
  return health?.status === 'healthy';
}

/**
 * Hook for getting system-wide health summary
 *
 * @example
 * ```tsx
 * const { status, healthyCount, totalCount } = useSystemHealth();
 * // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.log(`${healthyCount}/${totalCount} providers healthy`);
 * ```
 */
export function useSystemHealth(refreshInterval = 30000) {
  const { systemHealth, loading } = useProviderHealth({ refreshInterval });
  return { ...systemHealth, loading };
}
