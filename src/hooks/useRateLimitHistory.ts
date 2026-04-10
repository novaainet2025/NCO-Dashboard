/**
import { History, Import } from 'lucide-react';

 * Rate Limit History Hook
 *
 * React hook for tracking and managing rate limit events
 * Integrates with RateLimitManager to automatically record events
 *
 * @module hooks/useRateLimitHistory
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { getRateLimitManager } from '../../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager';
import type { RateLimitEvent } from '../../.nco-workspace/plugins/rate-limits/lib/types';
import { RateLimitStorage } from '../lib/rate-limit-storage';
import type { RateLimitHistoryEvent, ProviderStats, PeakUsageTime } from '../lib/rate-limit-storage';
import type { AIProvider } from '../lib/nco-client';

export interface UseRateLimitHistoryOptions {
  /** Auto-start listening to rate limit events */
  autoListen?: boolean;

  /** Time range for statistics (hours) */
  timeRangeHours?: number;
}

export interface UseRateLimitHistoryReturn {
  /** All rate limit history events */
  history: RateLimitHistoryEvent[];

  /** History for the selected time range */
  filteredHistory: RateLimitHistoryEvent[];

  /** Provider statistics */
  providerStats: ProviderStats[];

  /** Peak usage times */
  peakUsageTimes: PeakUsageTime[];

  /** Usage suggestions */
  suggestions: string[];

  /** Timeline data for charts */
  timelineData: Array<{ time: string; count: number; timestamp: number }>;

  /** Currently selected time range (hours) */
  timeRangeHours: number;

  /** Set time range */
  setTimeRangeHours: (hours: number) => void;

  /** Manually add a rate limit event */
  addEvent: (event: Omit<RateLimitHistoryEvent, 'id'>) => void;

  /** Clear all history */
  clearHistory: () => void;

  /** Export history as JSON */
  exportHistory: () => string;

  /** Import history from JSON */
  importHistory: (jsonData: string) => boolean;

  /** Refresh analytics */
  refresh: () => void;
}

/**
 * Hook for tracking rate limit events and analytics
 */
export function useRateLimitHistory(options: UseRateLimitHistoryOptions = {}): UseRateLimitHistoryReturn {
  const { autoListen = true, timeRangeHours: initialTimeRange = 24 } = options;

  const [history, setHistory] = useState<RateLimitHistoryEvent[]>([]);
  const [timeRangeHours, setTimeRangeHours] = useState(initialTimeRange);
  const [, setLastUpdate] = useState(Date.now());

  // Load initial history
  useEffect(() => {
    const loadedHistory = RateLimitStorage.getHistory();
    setHistory(loadedHistory);
  }, []);

  // Listen to rate limit events from RateLimitManager
  useEffect(() => {
    if (!autoListen) return;

    const rateLimitManager = getRateLimitManager();

    const unsubscribe = rateLimitManager.addEventListener(async (event: RateLimitEvent) => {
      // Only record limit_hit events
      if (event.type === 'limit_hit') {
        const retryAfter = event.details?.retryAfter || 0;
        const errorMessage = event.details?.error || 'Rate limit hit';

        const historyEvent = await RateLimitStorage.addEvent({
          provider: event.provider as AIProvider,
          cooldownMs: retryAfter,
          errorMessage,
          timestamp: Date.now(),
          source: 'RateLimitManager',
        });

        // Update local state
        setHistory((prev) => [...prev, historyEvent]);
        setLastUpdate(Date.now());
      }
    });

    return () => {
      unsubscribe();
    };
  }, [autoListen]);

  // Get filtered history based on time range
  const filteredHistory = useMemo(() => {
    return RateLimitStorage.getHistoryForLastHours(timeRangeHours);
  }, [history, timeRangeHours]);

  // Calculate provider statistics
  const providerStats = useMemo(() => {
    return RateLimitStorage.getAllProviderStats(filteredHistory);
  }, [filteredHistory]);

  // Calculate peak usage times
  const peakUsageTimes = useMemo(() => {
    return RateLimitStorage.getPeakUsageTimes(filteredHistory);
  }, [filteredHistory]);

  // Get usage suggestions
  const suggestions = useMemo(() => {
    return RateLimitStorage.getUsageSuggestions(filteredHistory);
  }, [filteredHistory]);

  // Get timeline data
  const timelineData = useMemo(() => {
    return RateLimitStorage.getTimelineData(timeRangeHours);
  }, [history, timeRangeHours]);

  // Manually add event
  const addEvent = useCallback(async (event: Omit<RateLimitHistoryEvent, 'id' | 'timestamp'>) => {
    const newEvent = await RateLimitStorage.addEvent({
      ...event,
      timestamp: Date.now(),
    });
    setHistory((prev) => [...prev, newEvent]);
    setLastUpdate(Date.now());
  }, []);

  // Clear history
  const clearHistory = useCallback(() => {
    RateLimitStorage.clearHistory();
    setHistory([]);
    setLastUpdate(Date.now());
  }, []);

  // Export history
  const exportHistory = useCallback(() => {
    return RateLimitStorage.exportHistory();
  }, []);

  // Import history
  const importHistory = useCallback((jsonData: string) => {
    const success = RateLimitStorage.importHistory(jsonData);
    if (success) {
      const loadedHistory = RateLimitStorage.getHistory();
      setHistory(loadedHistory);
      setLastUpdate(Date.now());
    }
    return success;
  }, []);

  // Refresh analytics
  const refresh = useCallback(() => {
    const loadedHistory = RateLimitStorage.getHistory();
    setHistory(loadedHistory);
    setLastUpdate(Date.now());
  }, []);

  return {
    history,
    filteredHistory,
    providerStats,
    peakUsageTimes,
    suggestions,
    timelineData,
    timeRangeHours,
    setTimeRangeHours,
    addEvent,
    clearHistory,
    exportHistory,
    importHistory,
    refresh,
  };
}

/**
 * Hook for tracking rate limits for a specific provider
 */
export function useProviderRateLimitHistory(provider: AIProvider, timeRangeHours = 24) {
  const { filteredHistory, refresh } = useRateLimitHistory({ timeRangeHours });

  const providerHistory = useMemo(() => {
    return filteredHistory.filter((event) => event.provider === provider);
  }, [filteredHistory, provider]);

  const stats = useMemo(() => {
    return RateLimitStorage.getProviderStats(provider, filteredHistory);
  }, [provider, filteredHistory]);

  return {
    history: providerHistory,
    stats,
    refresh,
  };
}
