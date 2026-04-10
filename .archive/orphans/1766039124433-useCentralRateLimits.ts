/**
 * Central Rate Limits Hook
 *
 * Centralized rate limit state management for the unified chat system.
 * Polls /api/chat/ais endpoint and tracks local rate limit states.
 *
 * Features:
 * - Returns only available (healthy) AIs
 * - Shows "N개 AI 사용 가능" count
 * - Hides rate-limited AIs from selection
 * - Shows warning when all AIs are limited
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { AIProvider } from '@/lib/nco-client';
import type { RateLimitState } from '@/stores/unified-chat-store';
import { useRateLimitStore, rateLimitStore } from '@/stores/rate-limit-store';

// ============================================================================
// Types
// ============================================================================

export interface AIProviderStatus {
  id: AIProvider;
  name: string;
  enabled: boolean;
  isAvailable: boolean;
  isRateLimited: boolean;
  rateLimitInfo?: {
    resetTime: number;
    reason: string;
    retryAfter?: string;
  };
}

export interface CentralRateLimitsState {
  /** All AI providers with their status */
  providers: AIProviderStatus[];

  /** Only available (healthy, enabled, not rate-limited) AIs */
  availableAIs: AIProvider[];

  /** Count of available AIs */
  availableCount: number;

  /** Rate-limited AIs (for internal tracking) */
  rateLimitedAIs: AIProvider[];

  /** Whether all AIs are rate-limited */
  hasAllLimited: boolean;

  /** Estimated time until first AI becomes available (ms) */
  nextAvailableIn: number | null;

  /** Is currently fetching status */
  isLoading: boolean;

  /** Last error message */
  error: string | null;

  /** Last update timestamp */
  lastUpdated: number | null;
}

export interface CentralRateLimitsActions {
  /** Force refresh rate limit status */
  refresh: () => Promise<void>;

  /** Mark an AI as rate-limited locally */
  markRateLimited: (ai: AIProvider, resetTime: number, reason: string) => void;

  /** Clear rate limit for an AI */
  clearRateLimit: (ai: AIProvider) => void;

  /** Get rate limit map for engine/orchestrator */
  getRateLimitMap: () => Map<AIProvider, RateLimitState>;

  /** Get enabled providers list */
  getEnabledProviders: () => AIProvider[];
}

export type UseCentralRateLimitsReturn = CentralRateLimitsState & CentralRateLimitsActions;

// ============================================================================
// Constants
// ============================================================================

const ALL_PROVIDERS: AIProvider[] = [
  'gemini',
  'codex',
  'ollama',
  'claude-code',
  'copilot',
  'cursor-agent',
];

const PROVIDER_NAMES: Record<AIProvider, string> = {
  gemini: 'Google Gemini',
  codex: 'OpenAI Codex',
  ollama: 'Ollama (Local)',
  'claude-code': 'Claude Code',
  copilot: 'GitHub Copilot',
  'cursor-agent': 'Cursor Agent',
};

const POLL_INTERVAL = 30000; // 30 seconds
const MIN_POLL_INTERVAL = 5000; // 5 seconds

// ============================================================================
// Hook Implementation
// ============================================================================

export function useCentralRateLimits(
  options: {
    pollInterval?: number;
    autoRefresh?: boolean;
  } = {}
): UseCentralRateLimitsReturn {
  const { pollInterval = POLL_INTERVAL, autoRefresh = true } = options;

  // Centralized rate limit state (backed by RateLimitStore)
  const { isProviderLimited, getRateLimitedProviders, getRemainingMs, clearRateLimit: clearFromStore } = useRateLimitStore();

  // Server-reported status
  const [serverStatus, setServerStatus] = useState<AIProviderStatus[]>([]);

  // Loading/error state
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  // Polling timer ref
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPollRef = useRef<number>(0);

  /**
   * Fetch rate limit status from server
   */
  const fetchStatus = useCallback(async () => {
    // Debounce rapid calls
    const now = Date.now();
    if (now - lastPollRef.current < MIN_POLL_INTERVAL) {
      return;
    }
    lastPollRef.current = now;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/chat/ais');

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      // Transform server response to our format
      const providers: AIProviderStatus[] = ALL_PROVIDERS.map(id => {
        const serverAI = data.ais?.find((ai: { id: string }) => ai.id === id);

        const enabled = serverAI?.isRunning ?? serverAI?.enabled ?? false;
        const isRateLimited = serverAI?.isRateLimited ?? false;
        const rateLimitInfo = serverAI?.rateLimitInfo;

        return {
          id,
          name: serverAI?.name || PROVIDER_NAMES[id],
          enabled,
          isAvailable: enabled && !isRateLimited,
          isRateLimited,
          rateLimitInfo: rateLimitInfo ? {
            resetTime: rateLimitInfo.resetTime || Date.now() + 60000,
            reason: rateLimitInfo.reason || 'Rate limited',
            retryAfter: rateLimitInfo.retryAfter,
          } : undefined,
        };
      });

      setServerStatus(providers);
      setLastUpdated(Date.now());

    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch AI status';
      setError(message);
      console.error('[useCentralRateLimits] Fetch error:', message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Mark an AI as rate-limited locally
   */
  const markRateLimited = useCallback((ai: AIProvider, resetTime: number, reason: string) => {
    rateLimitStore.markRateLimited(ai, {
      resetTime,
      reason,
      source: 'Local Detection',
    });
  }, []);

  /**
   * Clear rate limit for an AI
   */
  const clearRateLimit = useCallback((ai: AIProvider) => {
    clearFromStore(ai);
  }, []);

  /**
   * Get rate limit map for engine
   */
  const getRateLimitMap = useCallback((): Map<AIProvider, RateLimitState> => {
    const map = new Map<AIProvider, RateLimitState>();
    for (const provider of ALL_PROVIDERS) {
      const remainingMs = getRemainingMs(provider);
      if (isProviderLimited(provider) && remainingMs > 0) {
        map.set(provider, {
          isLimited: true,
          resetTime: Date.now() + remainingMs,
          reason: 'Rate limited',
        });
      }
    }
    return map;
  }, [getRemainingMs, isProviderLimited]);

  /**
   * Get enabled providers list
   */
  const getEnabledProviders = useCallback((): AIProvider[] => {
    return serverStatus
      .filter(p => p.enabled)
      .map(p => p.id);
  }, [serverStatus]);

  // Compute derived state
  const now = Date.now();

  // Merge server and centralized store state
  const providers: AIProviderStatus[] = serverStatus.map(provider => {
    const remainingMs = getRemainingMs(provider.id);
    const localLimit = remainingMs > 0 ? { resetTime: now + remainingMs, reason: 'Rate limited' } : null;
    const isRateLimited = provider.isRateLimited || !!localLimit || isProviderLimited(provider.id);

    return {
      ...provider,
      isRateLimited,
      isAvailable: provider.enabled && !isRateLimited,
      rateLimitInfo: localLimit ? {
        resetTime: localLimit.resetTime,
        reason: localLimit.reason,
      } : provider.rateLimitInfo,
    };
  });

  // Compute available AIs
  const availableAIs = providers
    .filter(p => p.isAvailable)
    .map(p => p.id);

  const rateLimitedAIs = providers
    .filter(p => p.isRateLimited)
    .map(p => p.id);

  const enabledCount = providers.filter(p => p.enabled).length;
  const hasAllLimited = enabledCount > 0 && availableAIs.length === 0;

  // Calculate next available time
  let nextAvailableIn: number | null = null;
  if (hasAllLimited) {
    const resetTimes = providers
      .filter(p => p.enabled && p.rateLimitInfo?.resetTime)
      .map(p => p.rateLimitInfo!.resetTime);

    if (resetTimes.length > 0) {
      const soonest = Math.min(...resetTimes);
      nextAvailableIn = Math.max(0, soonest - now);
    }
  }

  // Start server sync in centralized store once
  useEffect(() => {
    rateLimitStore.startServerSync();
  }, []);

  // Auto-refresh polling
  useEffect(() => {
    if (!autoRefresh) return;

    // Initial fetch
    fetchStatus();

    // Setup polling
    const poll = () => {
      pollTimerRef.current = setTimeout(() => {
        fetchStatus();
        poll();
      }, pollInterval);
    };
    poll();

    return () => {
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
      }
    };
  }, [autoRefresh, pollInterval, fetchStatus]);

  return {
    // State
    providers: providers.length > 0 ? providers : ALL_PROVIDERS.map(id => ({
      id,
      name: PROVIDER_NAMES[id],
      enabled: true,
      isAvailable: true,
      isRateLimited: false,
    })),
    availableAIs: availableAIs.length > 0 ? availableAIs : ALL_PROVIDERS,
    availableCount: availableAIs.length || ALL_PROVIDERS.length,
    rateLimitedAIs,
    hasAllLimited,
    nextAvailableIn,
    isLoading,
    error,
    lastUpdated,

    // Actions
    refresh: fetchStatus,
    markRateLimited,
    clearRateLimit,
    getRateLimitMap,
    getEnabledProviders,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Format time remaining as human-readable string
 */
export function formatTimeRemaining(ms: number): string {
  if (ms <= 0) return '곧 사용 가능';

  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}시간 ${minutes % 60}분`;
  }
  if (minutes > 0) {
    return `${minutes}분 ${seconds % 60}초`;
  }
  return `${seconds}초`;
}

/**
 * Get status color for UI
 */
export function getStatusColor(provider: AIProviderStatus): string {
  if (!provider.enabled) return 'gray';
  if (provider.isRateLimited) return 'orange';
  return 'green';
}

/**
 * Get status label for UI
 */
export function getStatusLabel(provider: AIProviderStatus): string {
  if (!provider.enabled) return '비활성화';
  if (provider.isRateLimited) {
    if (provider.rateLimitInfo?.retryAfter) {
      return `대기 중 (${provider.rateLimitInfo.retryAfter})`;
    }
    return '대기 중';
  }
  return '사용 가능';
}
