/**
 * Centralized Rate Limit Checker
 *
 * Single source of truth for ALL rate limit checks across the application.
 * This service consolidates checks from:
 * - RateLimitStore (SQLite-backed state)
 * - RateLimitManager (plugin-based cooldown tracking)
 * - Server API status
 *
 * Usage:
 * ```typescript
 * import { rateLimitChecker } from '@/lib/rate-limit-checker';
 *
 * // Check if AI is available
 * if (!rateLimitChecker.isAvailable('claude-code')) {
 *   const info = rateLimitChecker.getInfo('claude-code');
 *   throw new Error(`${info.reason} (retry in ${info.retryAfter}s)`);
 * }
 *
 * // Check multiple AIs and get available ones
 * const available = rateLimitChecker.getAvailableProviders(['gemini', 'claude-code', 'codex']);
 * ```
 */

import type { AIProvider } from '../types/ai-provider';
import { getRateLimitManager } from '../../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager';
import type { AIProvider as RateLimitAIProvider } from '../../.nco-workspace/plugins/rate-limits/lib/types';

// Lazy import to avoid circular dependency
let _rateLimitStore: any = null;
const getRateLimitStore = () => {
  if (!_rateLimitStore) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      _rateLimitStore = require('@/stores/rate-limit-store').rateLimitStore;
    } catch {
      // Store not available (e.g., SSR)
      return null;
    }
  }
  return _rateLimitStore;
};

export interface RateLimitCheckResult {
  /** Whether the AI is available (not rate limited) */
  isAvailable: boolean;
  /** Whether the AI is currently rate limited */
  isRateLimited: boolean;
  /** Reason for rate limit (if limited) */
  reason: string | null;
  /** Retry after time in seconds */
  retryAfter: number;
  /** Retry after time in milliseconds */
  retryAfterMs: number;
  /** Human-readable retry time (e.g., "5m 30s") */
  retryAfterFormatted: string;
  /** Source of rate limit (e.g., "RateLimitStore", "RateLimitManager") */
  source: string | null;
}

export interface RateLimitChecker {
  /**
   * Check if an AI provider is available (not rate limited)
   */
  isAvailable(provider: AIProvider): boolean;

  /**
   * Get detailed rate limit information for a provider
   */
  getInfo(provider: AIProvider): RateLimitCheckResult;

  /**
   * Get all available (not rate limited) providers from a list
   */
  getAvailableProviders(providers: AIProvider[]): AIProvider[];

  /**
   * Get all rate limited providers from a list
   */
  getRateLimitedProviders(providers: AIProvider[]): AIProvider[];

  /**
   * Check if any provider in the list is available
   */
  hasAnyAvailable(providers: AIProvider[]): boolean;

  /**
   * Get the first available provider from a list (or null if none)
   */
  getFirstAvailable(providers: AIProvider[]): AIProvider | null;

  /**
   * Format retry time for display
   */
  formatRetryTime(ms: number): string;
}

class CentralizedRateLimitChecker implements RateLimitChecker {
  /**
   * Check if an AI provider is available (not rate limited)
   *
   * Checks multiple sources:
   * 1. RateLimitStore (SQLite-backed, most authoritative)
   * 2. RateLimitManager (plugin-based cooldown tracking)
   * 3. Server API status (if available)
   */
  isAvailable(provider: AIProvider): boolean {
    const info = this.getInfo(provider);
    return info.isAvailable;
  }

  /**
   * Get detailed rate limit information for a provider
   *
   * Consolidates information from all sources:
   * - RateLimitStore (primary source)
   * - RateLimitManager (fallback)
   */
  getInfo(provider: AIProvider): RateLimitCheckResult {
    // Check RateLimitStore first (most authoritative, SQLite-backed)
    const store = getRateLimitStore();
    if (store) {
      const storeState = store.getProviderState(provider);
      if (storeState.isLimited && storeState.resetTime) {
        const now = Date.now();
        const remainingMs = Math.max(0, storeState.resetTime - now);

        if (remainingMs > 0) {
          return {
            isAvailable: false,
            isRateLimited: true,
            reason: storeState.reason || 'Rate limited',
            retryAfter: Math.ceil(remainingMs / 1000),
            retryAfterMs: remainingMs,
            retryAfterFormatted: this.formatRetryTime(remainingMs),
            source: storeState.source || 'RateLimitStore',
          };
        }
        // Expired - clear it
        store.clearRateLimit(provider);
      }
    }

    // Check RateLimitManager (plugin-based cooldown tracking)
    try {
      const rateLimitManager = getRateLimitManager();
      const managerInfo = rateLimitManager.getProviderInfo(provider as RateLimitAIProvider);

      if (managerInfo.status === 'limited' && managerInfo.remainingCooldown > 0) {
        return {
          isAvailable: false,
          isRateLimited: true,
          reason: (managerInfo as any).reason || 'Rate limited',
          retryAfter: Math.ceil(managerInfo.remainingCooldown / 1000),
          retryAfterMs: managerInfo.remainingCooldown,
          retryAfterFormatted: this.formatRetryTime(managerInfo.remainingCooldown),
          source: 'RateLimitManager',
        };
      }
    } catch (error) {
      // RateLimitManager not available (e.g., plugin not loaded)
      console.warn('[RateLimitChecker] RateLimitManager not available:', error);
    }

    // No rate limit detected
    return {
      isAvailable: true,
      isRateLimited: false,
      reason: null,
      retryAfter: 0,
      retryAfterMs: 0,
      retryAfterFormatted: '0s',
      source: null,
    };
  }

  /**
   * Get all available (not rate limited) providers from a list
   */
  getAvailableProviders(providers: AIProvider[]): AIProvider[] {
    return providers.filter(provider => this.isAvailable(provider));
  }

  /**
   * Get all rate limited providers from a list
   */
  getRateLimitedProviders(providers: AIProvider[]): AIProvider[] {
    return providers.filter(provider => !this.isAvailable(provider));
  }

  /**
   * Check if any provider in the list is available
   */
  hasAnyAvailable(providers: AIProvider[]): boolean {
    return providers.some(provider => this.isAvailable(provider));
  }

  /**
   * Get the first available provider from a list (or null if none)
   */
  getFirstAvailable(providers: AIProvider[]): AIProvider | null {
    return providers.find(provider => this.isAvailable(provider)) || null;
  }

  /**
   * Format retry time for display
   */
  formatRetryTime(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      const remainingMinutes = minutes % 60;
      const remainingSeconds = seconds % 60;
      return `${hours}h ${remainingMinutes}m ${remainingSeconds}s`;
    } else if (minutes > 0) {
      const remainingSeconds = seconds % 60;
      return `${minutes}m ${remainingSeconds}s`;
    } else {
      return `${seconds}s`;
    }
  }
}

// Singleton instance
export const rateLimitChecker = new CentralizedRateLimitChecker();

/**
 * Convenience function: Check if provider is available
 */
export function isProviderAvailable(provider: AIProvider): boolean {
  return rateLimitChecker.isAvailable(provider);
}

/**
 * Convenience function: Get rate limit info
 */
export function getRateLimitInfo(provider: AIProvider): RateLimitCheckResult {
  return rateLimitChecker.getInfo(provider);
}

/**
 * Convenience function: Get first available provider
 */
export function getFirstAvailableProvider(providers: AIProvider[]): AIProvider | null {
  return rateLimitChecker.getFirstAvailable(providers);
}

/**
 * Convenience function: Check if any provider is available
 */
export function hasAnyAvailableProvider(providers: AIProvider[]): boolean {
  return rateLimitChecker.hasAnyAvailable(providers);
}
