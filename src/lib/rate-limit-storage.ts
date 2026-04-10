/**
import { Group, History, Import, Merge, Save } from 'lucide-react';

 * Rate Limit Analytics Storage
 *
 * Persistent storage for rate limit events and analytics data
 * Tracks rate limit events over time for pattern analysis
 *
 * @module lib/rate-limit-storage
 * @version 1.0.0
 */

import type { AIProvider } from './nco-client';
import { ALL_AI_PROVIDERS } from '../types/ai-provider';

/**
 * Rate Limit Event stored in history
 */
export interface RateLimitHistoryEvent {
  /** Unique event ID */
  id: string;

  /** AI Provider that was rate limited */
  provider: AIProvider;

  /** Timestamp when the rate limit was detected */
  timestamp: number;

  /** Cooldown duration in milliseconds */
  cooldownMs: number;

  /** Error message that triggered the rate limit */
  errorMessage?: string;

  /** Parsed retry time from error message */
  retryAfter?: string;

  /** Source of the rate limit (e.g., 'API Response', 'Task Failure') */
  source?: string;

  /** Task ID if applicable */
  taskId?: string;
}

/**
 * Usage statistics for a time period
 */
export interface UsageStats {
  /** Total requests attempted */
  totalRequests: number;

  /** Successful requests */
  successfulRequests: number;

  /** Failed requests */
  failedRequests: number;

  /** Rate limited requests */
  rateLimitedRequests: number;

  /** Rate limit hit rate (0-1) */
  rateLimitRate: number;
}

/**
 * Provider usage statistics
 */
export interface ProviderStats {
  provider: AIProvider;
  rateLimitCount: number;
  totalCooldownTime: number; // Total time spent in cooldown (ms)
  averageCooldownTime: number; // Average cooldown duration (ms)
  lastRateLimitAt?: number;
}

/**
 * Peak usage time detection
 */
export interface PeakUsageTime {
  hour: number; // 0-23
  rateLimitCount: number;
  percentage: number;
}

/**
 * Storage keys
 */
const STORAGE_KEYS = {
  HISTORY: 'nco-rate-limit-history',
  VERSION: 'nco-rate-limit-history-version',
} as const;

const STORAGE_VERSION = '1.0';
const MAX_HISTORY_SIZE = 1000; // Keep last 1000 events
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

/**
 * Rate Limit Storage Manager
 */
export class RateLimitStorage {
  /**
   * Add a rate limit event to history
   */
  static addEvent(event: Omit<RateLimitHistoryEvent, 'id'>): RateLimitHistoryEvent {
    const history = this.getHistory();

    const newEvent: RateLimitHistoryEvent = {
      ...event,
      timestamp: event.timestamp ?? Date.now(),
      id: `rl-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    };

    history.push(newEvent);

    // Cleanup old events
    const cleanedHistory = this.cleanupHistory(history);

    // Save to localStorage
    this.saveHistory(cleanedHistory);

    return newEvent;
  }

  /**
   * Get all rate limit history
   */
  static getHistory(): RateLimitHistoryEvent[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.HISTORY);
      if (!stored) return [];

      const history = JSON.parse(stored) as RateLimitHistoryEvent[];

      // Validate version
      const version = localStorage.getItem(STORAGE_KEYS.VERSION);
      if (version !== STORAGE_VERSION) {
        // [REMOVED] console.warn('[RateLimitStorage] Version mismatch, clearing history');
        this.clearHistory();
        return [];
      }

      return history;
    } catch (error) {
      // [REMOVED] console.error('[RateLimitStorage] Failed to load history:', error);
      return [];
    }
  }

  /**
   * Get history for a specific time range
   */
  static getHistoryInRange(startTime: number, endTime: number): RateLimitHistoryEvent[] {
    const history = this.getHistory();
    return history.filter((event) => event.timestamp >= startTime && event.timestamp <= endTime);
  }

  /**
   * Get history for the last N hours
   */
  static getHistoryForLastHours(hours: number): RateLimitHistoryEvent[] {
    const endTime = Date.now();
    const startTime = endTime - hours * 60 * 60 * 1000;
    return this.getHistoryInRange(startTime, endTime);
  }

  /**
   * Get history for the last N days
   */
  static getHistoryForLastDays(days: number): RateLimitHistoryEvent[] {
    const endTime = Date.now();
    const startTime = endTime - days * 24 * 60 * 60 * 1000;
    return this.getHistoryInRange(startTime, endTime);
  }

  /**
   * Get statistics for a specific provider
   */
  static getProviderStats(provider: AIProvider, history?: RateLimitHistoryEvent[]): ProviderStats {
    const events = (history || this.getHistory()).filter((e) => e.provider === provider);

    const rateLimitCount = events.length;
    const totalCooldownTime = events.reduce((sum, e) => sum + e.cooldownMs, 0);
    const averageCooldownTime = rateLimitCount > 0 ? totalCooldownTime / rateLimitCount : 0;
    const lastRateLimitAt = events.length > 0 ? Math.max(...events.map((e) => e.timestamp)) : undefined;

    return {
      provider,
      rateLimitCount,
      totalCooldownTime,
      averageCooldownTime,
      lastRateLimitAt,
    };
  }

  /**
   * Get statistics for all providers
   */
  static getAllProviderStats(history?: RateLimitHistoryEvent[]): ProviderStats[] {
    // Use centralized provider list from types/ai-provider.ts
    const providers: AIProvider[] = [...ALL_AI_PROVIDERS];
    return providers.map((provider) => this.getProviderStats(provider, history));
  }

  /**
   * Detect peak usage times (hours when rate limits are most common)
   */
  static getPeakUsageTimes(history?: RateLimitHistoryEvent[]): PeakUsageTime[] {
    const events = history || this.getHistory();

    // Group by hour
    const hourCounts = new Map<number, number>();
    for (const event of events) {
      const hour = new Date(event.timestamp).getHours();
      hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
    }

    // Calculate percentages
    const totalEvents = events.length;
    const peakTimes: PeakUsageTime[] = [];

    for (let hour = 0; hour < 24; hour++) {
      const count = hourCounts.get(hour) || 0;
      peakTimes.push({
        hour,
        rateLimitCount: count,
        percentage: totalEvents > 0 ? (count / totalEvents) * 100 : 0,
      });
    }

    return peakTimes.sort((a, b) => b.rateLimitCount - a.rateLimitCount);
  }

  /**
   * Get usage pattern suggestions
   */
  static getUsageSuggestions(history?: RateLimitHistoryEvent[]): string[] {
    const events = history || this.getHistory();
    const suggestions: string[] = [];

    if (events.length === 0) {
      return ['No rate limit events recorded yet. Keep using the system to build analytics.'];
    }

    // Analyze provider distribution
    const providerStats = this.getAllProviderStats(events);
    const sortedByRateLimit = providerStats.sort((a, b) => b.rateLimitCount - a.rateLimitCount);

    if (sortedByRateLimit[0].rateLimitCount > 0) {
      const mostLimited = sortedByRateLimit[0];
      const leastLimited = sortedByRateLimit.find((s) => s.rateLimitCount === 0) || sortedByRateLimit[sortedByRateLimit.length - 1];

      suggestions.push(
        `${mostLimited.provider} hits rate limits most frequently (${mostLimited.rateLimitCount} times). Consider using ${leastLimited.provider} as an alternative.`
      );
    }

    // Analyze peak times
    const peakTimes = this.getPeakUsageTimes(events);
    const topPeakHours = peakTimes.filter((p) => p.rateLimitCount > 0).slice(0, 3);

    if (topPeakHours.length > 0) {
      const hoursStr = topPeakHours.map((p) => `${p.hour}:00-${p.hour + 1}:00`).join(', ');
      suggestions.push(`Rate limits occur most often during: ${hoursStr}. Consider distributing work across different times.`);
    }

    // Analyze average cooldown times
    const avgCooldown = events.reduce((sum, e) => sum + e.cooldownMs, 0) / events.length / 1000 / 60;
    if (avgCooldown > 5) {
      suggestions.push(`Average cooldown time is ${avgCooldown.toFixed(1)} minutes. Plan for longer wait times or use parallel AI mode.`);
    }

    // Recent rate limits warning
    const last24h = this.getHistoryForLastHours(24);
    if (last24h.length > 10) {
      suggestions.push(`${last24h.length} rate limits in the last 24 hours. System usage is high - consider pacing your requests.`);
    }

    // Provider diversity suggestion
    const uniqueProviders = new Set(events.map((e) => e.provider)).size;
    if (uniqueProviders < 3) {
      suggestions.push('You primarily use 1-2 AI providers. Consider diversifying to reduce rate limit impact.');
    }

    return suggestions;
  }

  /**
   * Get timeline data for charts (hourly buckets)
   */
  static getTimelineData(hours: number): Array<{ time: string; count: number; timestamp: number }> {
    const events = this.getHistoryForLastHours(hours);
    const now = Date.now();
    const buckets = new Map<number, number>();

    // Create hourly buckets
    for (let i = hours - 1; i >= 0; i--) {
      const bucketTime = now - i * 60 * 60 * 1000;
      const bucketKey = Math.floor(bucketTime / (60 * 60 * 1000));
      buckets.set(bucketKey, 0);
    }

    // Fill buckets with event counts
    for (const event of events) {
      const bucketKey = Math.floor(event.timestamp / (60 * 60 * 1000));
      buckets.set(bucketKey, (buckets.get(bucketKey) || 0) + 1);
    }

    // Convert to chart data
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a - b)
      .map(([bucketKey, count]) => {
        const timestamp = bucketKey * 60 * 60 * 1000;
        const date = new Date(timestamp);
        return {
          time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          count,
          timestamp,
        };
      });
  }

  /**
   * Save history to localStorage
   */
  private static saveHistory(history: RateLimitHistoryEvent[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
      localStorage.setItem(STORAGE_KEYS.VERSION, STORAGE_VERSION);
    } catch (error) {
      // [REMOVED] console.error('[RateLimitStorage] Failed to save history:', error);
    }
  }

  /**
   * Cleanup old and excess history entries
   */
  private static cleanupHistory(history: RateLimitHistoryEvent[]): RateLimitHistoryEvent[] {
    const now = Date.now();

    // Remove old events
    let cleaned = history.filter((event) => now - event.timestamp < MAX_AGE_MS);

    // Limit size
    if (cleaned.length > MAX_HISTORY_SIZE) {
      cleaned = cleaned.slice(-MAX_HISTORY_SIZE);
    }

    return cleaned;
  }

  /**
   * Clear all history
   */
  static clearHistory(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.HISTORY);
      localStorage.removeItem(STORAGE_KEYS.VERSION);
      // [REMOVED] console.log('[RateLimitStorage] History cleared');
    } catch (error) {
      // [REMOVED] console.error('[RateLimitStorage] Failed to clear history:', error);
    }
  }

  /**
   * Export history as JSON
   */
  static exportHistory(): string {
    const history = this.getHistory();
    return JSON.stringify(history, null, 2);
  }

  /**
   * Import history from JSON
   */
  static importHistory(jsonData: string): boolean {
    try {
      const imported = JSON.parse(jsonData) as RateLimitHistoryEvent[];

      // Validate structure
      if (!Array.isArray(imported)) {
        throw new Error('Invalid history format: expected array');
      }

      // Merge with existing history
      const existing = this.getHistory();
      const merged = [...existing, ...imported];

      // Remove duplicates by ID
      const uniqueEvents = merged.filter(
        (event, index, self) => index === self.findIndex((e) => e.id === event.id)
      );

      // Cleanup and save
      const cleaned = this.cleanupHistory(uniqueEvents);
      this.saveHistory(cleaned);

      // [REMOVED] console.log('[RateLimitStorage] Imported history:', cleaned.length, 'events');
      return true;
    } catch (error) {
      // [REMOVED] console.error('[RateLimitStorage] Failed to import history:', error);
      return false;
    }
  }
}

// Compatibility exports for legacy imports
export const rateLimitStorage = RateLimitStorage;
export type RateLimitRecord = RateLimitHistoryEvent;
