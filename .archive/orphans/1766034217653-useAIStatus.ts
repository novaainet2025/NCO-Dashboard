/**
 * useAIStatus Hook
 *
 * React hook for monitoring AI provider availability and status.
 * Provides health check data and availability flags for all providers.
 *
 * Now integrated with AIProviderContext for centralized filtering.
 * Only shows providers that are enabled in AIProviderContext.
 */

import { useState, useEffect, useCallback, useContext } from 'react';
import { ncoClient } from '@/lib/nco-client';
import type { AIProvider, HealthCheckResponse } from '@/lib/nco-client';
import { useAIProviders, AI_PROVIDER_EVENTS } from '@/context/AIProviderContext';

export type AIStatus = 'online' | 'offline' | 'degraded' | 'unknown';

export interface AIProviderStatus {
  name: AIProvider;
  status: AIStatus;
  queueSize?: number;
  lastChecked?: number;
  enabled?: boolean; // From AIProviderContext
}

export interface UseAIStatusOptions {
  pollInterval?: number;
  enabled?: boolean;
  onStatusChange?: (providers: AIProviderStatus[]) => void;
  includeDisabled?: boolean; // Show disabled providers (default: false)
}

export interface UseAIStatusReturn {
  providers: AIProviderStatus[];
  allProviders: AIProviderStatus[]; // Includes disabled
  enabledProviders: AIProviderStatus[]; // Only enabled
  getStatus: (name: AIProvider) => AIStatus;
  isAvailable: (name: AIProvider) => boolean;
  isEnabled: (name: AIProvider) => boolean;
  healthStatus: 'healthy' | 'degraded' | 'unhealthy' | null;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

// Default provider list (fallback if context not available)
const DEFAULT_PROVIDERS: AIProvider[] = [
  'gemini',
  'codex',
  'ollama',
  'claude-code',
  'copilot',
  'cursor-agent',
];

/**
 * Hook for monitoring AI provider status
 *
 * @param options - Configuration options (polling interval, callbacks)
 * @returns Object with provider statuses and utility functions
 *
 * @example
 * ```typescript
 * const { providers, getStatus, isAvailable, isEnabled } = useAIStatus({
 *   pollInterval: 10000,
 *   onStatusChange: (providers) => {
 *     console.log('Status updated:', providers);
 *   }
 * });
 *
 * // Check if a provider is available and enabled
 * if (isAvailable('gemini') && isEnabled('gemini')) {
 *   console.log('Gemini is online and enabled');
 * }
 *
 * // Get specific provider status
 * const status = getStatus('claude-code');
 * ```
 */
export function useAIStatus(
  options: UseAIStatusOptions = {}
): UseAIStatusReturn {
  const {
    pollInterval = 30000, // Increased to 30s - health status changes less frequently
    enabled = true,
    onStatusChange,
    includeDisabled = false,
  } = options;

  // Get enabled provider IDs from AIProviderContext (safe hook that won't throw)
  let contextProviderIds: string[] = [];
  let contextIsProviderEnabled: (id: string) => boolean = () => true;

  try {
    const aiProviderContext = useAIProviders();
    contextProviderIds = aiProviderContext.getEnabledProviderIds();
    contextIsProviderEnabled = aiProviderContext.isProviderEnabled;
  } catch {
    // Context not available, use defaults
    contextProviderIds = DEFAULT_PROVIDERS;
  }

  const [allProviders, setAllProviders] = useState<AIProviderStatus[]>(
    DEFAULT_PROVIDERS.map(name => ({
      name,
      status: 'unknown' as AIStatus,
      enabled: contextIsProviderEnabled(name),
    }))
  );
  const [healthStatus, setHealthStatus] = useState<'healthy' | 'degraded' | 'unhealthy' | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!enabled) return;

    try {
      setLoading(true);
      const health: HealthCheckResponse = await ncoClient.healthCheck();

      setHealthStatus(health.status);

      // Map health check workers to provider statuses
      const providerStatuses: AIProviderStatus[] = DEFAULT_PROVIDERS.map(name => {
        const worker = health.workers?.find(w => w.ai === name);
        const isEnabled = contextIsProviderEnabled(name);

        return {
          name,
          status: worker?.status === 'online' ? 'online' : 'offline',
          queueSize: worker?.queueSize,
          lastChecked: Date.now(),
          enabled: isEnabled,
        };
      });

      setAllProviders(providerStatuses);
      setError(null);

      if (onStatusChange) {
        // Only report enabled providers to callback
        const enabledProviders = providerStatuses.filter(p => p.enabled);
        onStatusChange(enabledProviders);
      }
    } catch (err) {
      const fetchError = err instanceof Error ? err : new Error(String(err));
      setError(fetchError);

      // Set all providers to offline on error
      setAllProviders(prev =>
        prev.map(p => ({
          ...p,
          status: 'offline' as AIStatus,
          lastChecked: Date.now(),
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [enabled, onStatusChange, contextIsProviderEnabled]);

  const getStatus = useCallback(
    (name: AIProvider): AIStatus => {
      const provider = allProviders.find(p => p.name === name);
      return provider?.status || 'unknown';
    },
    [allProviders]
  );

  const isAvailable = useCallback(
    (name: AIProvider): boolean => {
      return getStatus(name) === 'online';
    },
    [getStatus]
  );

  const isEnabled = useCallback(
    (name: AIProvider): boolean => {
      return contextIsProviderEnabled(name);
    },
    [contextIsProviderEnabled]
  );

  // Initial fetch
  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    fetchStatus();
  }, [enabled, fetchStatus]);

  // Polling
  useEffect(() => {
    if (!enabled) return;

    const intervalId = setInterval(() => {
      fetchStatus();
    }, pollInterval);

    return () => clearInterval(intervalId);
  }, [enabled, pollInterval, fetchStatus]);

  // Listen for AIProviderContext updates
  useEffect(() => {
    const handleProviderUpdate = () => {
      // Re-update enabled status for all providers
      setAllProviders(prev =>
        prev.map(p => ({
          ...p,
          enabled: contextIsProviderEnabled(p.name),
        }))
      );
    };

    window.addEventListener(AI_PROVIDER_EVENTS.UPDATED, handleProviderUpdate);
    return () => {
      window.removeEventListener(AI_PROVIDER_EVENTS.UPDATED, handleProviderUpdate);
    };
  }, [contextIsProviderEnabled]);

  // Compute filtered providers
  const enabledProviders = allProviders.filter(p => p.enabled);
  const providers = includeDisabled ? allProviders : enabledProviders;

  return {
    providers,
    allProviders,
    enabledProviders,
    getStatus,
    isAvailable,
    isEnabled,
    healthStatus,
    loading,
    error,
    refetch: fetchStatus,
  };
}
