/**
 * Central Rate Limit Store
 *
 * Single source of truth for ALL rate limit states across the application.
 * - Dashboard daemon cards use this
 * - Chat mode selectors use this
 * - NCO client uses this
 * - All components share the same state
 *
 * Features:
 * - Real-time rate limit tracking
 * - Automatic cooldown countdown
 * - Persistence to SQLite via API (single source of truth)
 * - Event broadcasting for cross-component updates
 */

console.log('[RateLimitStore MODULE] Loading rate-limit-store.ts');

import type { AIProvider } from '../types/ai-provider';
import { parseRateLimitError, formatRetryTime } from '@/lib/rate-limit-parser';
import { RateLimitStorage } from '@/lib/rate-limit-storage';

// ============================================================================
// Types
// ============================================================================

export interface ProviderRateLimitState {
  provider: AIProvider;
  isLimited: boolean;
  limitedAt: number | null;
  resetTime: number | null;
  remainingMs: number;
  reason: string | null;
  source: string | null;
  consecutiveFailures: number;
}

export interface RateLimitStoreState {
  providers: Map<AIProvider, ProviderRateLimitState>;
  lastUpdated: number;
  isLoading: boolean;
  error: string | null;
}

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

// REMOVED: const STORAGE_KEY = 'nco-rate-limit-state'; - No longer using localStorage
const CLEANUP_INTERVAL = 5000; // 5 seconds
const SYNC_INTERVAL = 30000; // 30 seconds
const SQLITE_API_BASE = '/api/rate-limits';

// ============================================================================
// Rate Limit Store Class (Singleton)
// ============================================================================

class RateLimitStore {
  private state: RateLimitStoreState;
  private listeners: Set<(state: RateLimitStoreState) => void> = new Set();
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private syncTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    console.log('[RateLimitStore] Constructor called - initializing singleton');

    // Initialize state with all providers
    const providers = new Map<AIProvider, ProviderRateLimitState>();
    for (const provider of ALL_PROVIDERS) {
      providers.set(provider, this.createEmptyState(provider));
    }

    this.state = {
      providers,
      lastUpdated: Date.now(),
      isLoading: false,
      error: null,
    };

    // Load from SQLite (async - will update state when ready)
    this.loadFromSQLite();

    // Start cleanup timer
    this.startCleanupTimer();

    console.log('[RateLimitStore] Initialization complete');
  }

  private createEmptyState(provider: AIProvider): ProviderRateLimitState {
    return {
      provider,
      isLimited: false,
      limitedAt: null,
      resetTime: null,
      remainingMs: 0,
      reason: null,
      source: null,
      consecutiveFailures: 0,
    };
  }

  /**
   * Get current state
   */
  getState(): RateLimitStoreState {
    return this.state;
  }

  /**
   * Get rate limit state for a specific provider
   */
  getProviderState(provider: AIProvider): ProviderRateLimitState {
    return this.state.providers.get(provider) || this.createEmptyState(provider);
  }

  /**
   * Check if a provider is rate limited
   */
  isRateLimited(provider: AIProvider): boolean {
    const state = this.state.providers.get(provider);
    if (!state || !state.isLimited) return false;

    // Check if still limited (reset time not passed)
    if (state.resetTime) {
      if (Date.now() >= state.resetTime) {
        // Auto-clear expired limit
        this.clearRateLimit(provider);
        return false;
      }
      return true;
    }

    // If no reset time, treat as limited until explicitly cleared
    return true;
  }

  /**
   * Get remaining cooldown time in milliseconds
   */
  getRemainingMs(provider: AIProvider): number {
    const state = this.state.providers.get(provider);
    if (!state || !state.isLimited) return 0;

    if (state.resetTime) {
      const remaining = state.resetTime - Date.now();
      return Math.max(0, remaining);
    }

    if (state.remainingMs && state.remainingMs > 0) {
      return state.remainingMs;
    }

    // Fallback: 5분 기본 쿨다운 표시
    return 5 * 60 * 1000;
  }

  /**
   * Get formatted remaining time string
   */
  getRemainingTimeText(provider: AIProvider): string {
    const remaining = this.getRemainingMs(provider);
    if (remaining <= 0) return '';
    return formatRetryTime(remaining);
  }

  /**
   * Mark a provider as rate limited
   */
  markRateLimited(
    provider: AIProvider,
    options: {
      resetTime?: number;
      cooldownMs?: number;
      reason?: string;
      source?: string;
    } = {}
  ): void {
    const now = Date.now();
    const { resetTime, cooldownMs = 5 * 60 * 1000, reason = 'Rate limited', source } = options;

    const actualResetTime = resetTime || now + cooldownMs;
    const currentState = this.state.providers.get(provider) || this.createEmptyState(provider);

    const newState: ProviderRateLimitState = {
      provider,
      isLimited: true,
      limitedAt: now,
      resetTime: actualResetTime,
      remainingMs: actualResetTime - now,
      reason,
      source: source || 'Unknown',
      consecutiveFailures: currentState.consecutiveFailures + 1,
    };

    this.state.providers.set(provider, newState);
    this.state.lastUpdated = now;

    // Log to analytics storage (SQLite via API)
    RateLimitStorage.addEvent({
      provider,
      timestamp: now,
      cooldownMs: actualResetTime - now,
      errorMessage: reason,
      source,
    });

    // Save to SQLite and notify
    this.saveToSQLite();
    this.notifyListeners();

    console.log(`[RateLimitStore] ${provider} marked as rate limited. Reset in ${formatRetryTime(actualResetTime - now)}`);
  }

  /**
   * Clear rate limit for a provider
   */
  clearRateLimit(provider: AIProvider): void {
    const state = this.state.providers.get(provider);
    if (!state) return;

    this.state.providers.set(provider, {
      ...this.createEmptyState(provider),
      consecutiveFailures: 0, // Reset on clear
    });
    this.state.lastUpdated = Date.now();

    this.saveToSQLite();
    this.notifyListeners();

    console.log(`[RateLimitStore] ${provider} rate limit cleared`);
  }

  /**
   * Process an error message and detect rate limits
   */
  processError(provider: AIProvider, errorMessage: string, source?: string): boolean {
    const parsed = parseRateLimitError(errorMessage);

    if (parsed.isRateLimit) {
      this.markRateLimited(provider, {
        cooldownMs: parsed.retryAfterMs,
        reason: parsed.parsedTime ? `Rate limit: reset in ${parsed.parsedTime}` : 'Rate limited',
        source: source || 'Error Detection',
      });
      return true;
    }

    return false;
  }

  /**
   * Get all rate limited providers
   */
  getRateLimitedProviders(): AIProvider[] {
    const limited: AIProvider[] = [];
    for (const [provider] of this.state.providers) {
      if (this.isRateLimited(provider)) {
        limited.push(provider);
      }
    }
    return limited;
  }

  /**
   * Get all available (not limited) providers
   */
  getAvailableProviders(): AIProvider[] {
    return ALL_PROVIDERS.filter(p => !this.isRateLimited(p));
  }

  /**
   * Subscribe to state changes
   */
  subscribe(listener: (state: RateLimitStoreState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Notify all listeners of state change
   */
  private notifyListeners(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.state);
      } catch (e) {
        console.error('[RateLimitStore] Listener error:', e);
      }
    }
  }

  /**
   * Load state from SQLite via API
   */
  private async loadFromSQLite(): Promise<void> {
    try {
      const response = await fetch(`${SQLITE_API_BASE}/state`);
      if (!response.ok) {
        console.warn('[RateLimitStore] Failed to load from SQLite, starting fresh');
        return;
      }

      const result = await response.json();
      const data = result.state;

      if (!data) return;

      // Only load if not too old (1 hour)
      if (Date.now() - data.lastUpdated > 60 * 60 * 1000) {
        console.log('[RateLimitStore] SQLite state too old, starting fresh');
        return;
      }

      // Handle both array and object format for providers
      const providersData = Array.isArray(data.providers)
        ? data.providers
        : Object.entries(data.providers || {});

      // Restore valid rate limits
      for (const [provider, state] of providersData as Array<[AIProvider, ProviderRateLimitState]>) {
        if (state.isLimited && state.resetTime && Date.now() < state.resetTime) {
          this.state.providers.set(provider, {
            ...state,
            remainingMs: state.resetTime - Date.now(),
          });
        }
      }

      this.state.lastUpdated = data.lastUpdated;
      console.log(`[RateLimitStore] Loaded ${this.getRateLimitedProviders().length} active rate limits from SQLite`);
    } catch (e) {
      console.error('[RateLimitStore] Failed to load from SQLite:', e);
    }
  }

  /**
   * Save state to SQLite via API
   */
  private async saveToSQLite(): Promise<void> {
    try {
      const data = {
        providers: Object.fromEntries(this.state.providers.entries()),
        lastUpdated: this.state.lastUpdated,
        availableProviders: this.getAvailableProviders(),
        limitedProviders: this.getRateLimitedProviders(),
        systemStatus: this.getRateLimitedProviders().length === 0 ? 'healthy' : 'degraded',
      };

      const response = await fetch(`${SQLITE_API_BASE}/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        console.warn('[RateLimitStore] Failed to save to SQLite:', response.statusText);
      }
    } catch (e) {
      console.error('[RateLimitStore] Failed to save to SQLite:', e);
    }
  }

  /**
   * Start cleanup timer to auto-clear expired limits
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) return;

    this.cleanupTimer = setInterval(() => {
      let changed = false;
      const now = Date.now();

      for (const [provider, state] of this.state.providers) {
        if (state.isLimited && state.resetTime) {
          if (now >= state.resetTime) {
            // Clear expired limit
            this.state.providers.set(provider, {
              ...this.createEmptyState(provider),
              consecutiveFailures: state.consecutiveFailures,
            });
            changed = true;
            console.log(`[RateLimitStore] Auto-cleared expired rate limit for ${provider}`);
          } else {
            // Update remaining time
            const newRemaining = state.resetTime - now;
            if (state.remainingMs !== newRemaining) {
              state.remainingMs = newRemaining;
              changed = true;
            }
          }
        }
      }

      if (changed) {
        this.state.lastUpdated = now;
        this.notifyListeners();
      }
    }, CLEANUP_INTERVAL);
  }

  /**
   * Stop cleanup timer
   */
  stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Sync with server state
   */
  async syncWithServer(): Promise<void> {
    console.log('[RateLimitStore] syncWithServer() called');
    this.state.isLoading = true;
    this.notifyListeners();

    try {
      // Try primary state endpoint, fallback to summary endpoint
      let response = await fetch('/api/rate-limits/state').catch(() => null as any);
      if (!response || !response.ok) {
        console.log('[RateLimitStore] Falling back to /api/rate-limits');
        response = await fetch('/api/rate-limits');
      }
      console.log('[RateLimitStore] Fetch response status:', response.status);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      console.log('[RateLimitStore] Server data:', JSON.stringify(data, null, 2));

      // Accept both state.providers shape and results array from summary endpoint
      const providersFromState = data.state?.providers || data.providers;
      const providersFromResults = Array.isArray(data.results) ? data.results : null;
      const now = Date.now();
      let syncedCount = 0;

      if (providersFromState) {
        for (const [providerKey, serverState] of Object.entries(providersFromState)) {
          const provider = providerKey as AIProvider;
          const state = serverState as {
            status?: string;
            limitedAt?: number | null;
            retryAfter?: number | null;
            lastError?: string | null;
            isLimited?: boolean;
            resetTime?: number | null;
            remainingMs?: number | null;
            reason?: string | null;
          };

          const limitedFlag = state.isLimited === true || state.status === 'limited';
          const serverResetTime =
            state.resetTime ||
            (state.retryAfter ? (state.limitedAt || now) + state.retryAfter * 1000 : null) ||
            (state.remainingMs ? now + state.remainingMs : null);

          if (limitedFlag) {
            const resetTime = serverResetTime || now + 5 * 60 * 1000;
            const remaining = Math.max(0, resetTime - now);

            this.state.providers.set(provider, {
              provider,
              isLimited: true,
              limitedAt: state.limitedAt || now,
              resetTime,
              remainingMs: remaining,
              reason: state.reason || state.lastError || 'Rate limited',
              source: 'Server Sync',
              consecutiveFailures: 0,
            });
            syncedCount++;
          } else {
            this.state.providers.set(provider, this.createEmptyState(provider));
          }
        }
      } else if (providersFromResults) {
        // /api/rate-limits summary format
        for (const entry of providersFromResults) {
          const provider = (entry.ai || entry.provider) as AIProvider;
          if (!provider) continue;
          const limited = entry.isRateLimited === true || entry.status === 'limited';
          const resetMs = entry.rate_limit_info?.resetIn
            ? now + entry.rate_limit_info.resetIn * 1000
            : entry.retryAfter
              ? now + entry.retryAfter * 1000
              : entry.remainingMs
                ? now + entry.remainingMs
                : null;
          if (limited) {
            const effectiveReset = resetMs || now + 5 * 60 * 1000;
            this.state.providers.set(provider, {
              provider,
              isLimited: true,
              limitedAt: now,
              resetTime: effectiveReset,
              remainingMs: Math.max(0, effectiveReset - now),
              reason: entry.rate_limit_info?.reason || entry.lastError || 'Rate limited',
              source: 'Server Sync',
              consecutiveFailures: 0,
            });
            syncedCount++;
          } else {
            // Clear if server says available
            this.state.providers.set(provider, this.createEmptyState(provider));
          }
        }
      }

      this.state.lastUpdated = now;
      console.log(`[RateLimitStore] Synced ${syncedCount} rate limits. Saving to storage...`);
      this.saveToSQLite();
      this.notifyListeners();
      console.log('[RateLimitStore] Storage saved and listeners notified');
      this.state.error = null;
    } catch (e) {
      this.state.error = e instanceof Error ? e.message : 'Sync failed';
      console.warn('[RateLimitStore] Server sync failed:', e);
    } finally {
      this.state.isLoading = false;
      this.notifyListeners();
    }
  }

  /**
   * Start periodic server sync
   */
  startServerSync(): void {
    console.log('[RateLimitStore] startServerSync() called, syncTimer exists:', !!this.syncTimer);
    if (this.syncTimer) return;

    // Initial sync
    console.log('[RateLimitStore] Performing initial sync...');
    this.syncWithServer();

    this.syncTimer = setInterval(() => {
      this.syncWithServer();
    }, SYNC_INTERVAL);
  }

  /**
   * Stop server sync
   */
  stopServerSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

export const rateLimitStore = new RateLimitStore();

// ============================================================================
// React Hook
// ============================================================================

import { useState, useEffect, useCallback } from 'react';

export interface UseRateLimitStoreReturn {
  // State for all providers
  providers: Map<AIProvider, ProviderRateLimitState>;
  lastUpdated: number;
  isLoading: boolean;
  error: string | null;

  // Convenience getters
  rateLimitedProviders: AIProvider[];
  availableProviders: AIProvider[];
  getRateLimitedProviders: () => AIProvider[];

  // Provider-specific helpers
  isProviderLimited: (provider: AIProvider) => boolean;
  getRemainingMs: (provider: AIProvider) => number;
  getRemainingText: (provider: AIProvider) => string;
  getProviderState: (provider: AIProvider) => ProviderRateLimitState;

  // Actions
  markRateLimited: (
    provider: AIProvider,
    options?: { resetTime?: number; cooldownMs?: number; reason?: string; source?: string }
  ) => void;
  clearRateLimit: (provider: AIProvider) => void;
  processError: (provider: AIProvider, errorMessage: string, source?: string) => boolean;
  refresh: () => Promise<void>;
}

export function useRateLimitStore(): UseRateLimitStoreReturn {
  const [state, setState] = useState<RateLimitStoreState>(rateLimitStore.getState());

  // Subscribe to store changes
  useEffect(() => {
    console.log('[useRateLimitStore] Hook mounted, subscribing...');
    const unsubscribe = rateLimitStore.subscribe(setState);

    // Start server sync on mount
    console.log('[useRateLimitStore] Calling startServerSync...');
    rateLimitStore.startServerSync();

    return () => {
      console.log('[useRateLimitStore] Hook unmounted');
      unsubscribe();
    };
  }, []);

  // Convenience helpers
  const isProviderLimited = useCallback(
    (provider: AIProvider) => rateLimitStore.isRateLimited(provider),
    []
  );

  const getRemainingMs = useCallback(
    (provider: AIProvider) => rateLimitStore.getRemainingMs(provider),
    []
  );

  const getRemainingText = useCallback(
    (provider: AIProvider) => rateLimitStore.getRemainingTimeText(provider),
    []
  );

  const getProviderState = useCallback(
    (provider: AIProvider) => rateLimitStore.getProviderState(provider),
    []
  );

  const markRateLimited = useCallback(
    (
      provider: AIProvider,
      options?: { resetTime?: number; cooldownMs?: number; reason?: string; source?: string }
    ) => rateLimitStore.markRateLimited(provider, options),
    []
  );

  const clearRateLimit = useCallback(
    (provider: AIProvider) => rateLimitStore.clearRateLimit(provider),
    []
  );

  const processError = useCallback(
    (provider: AIProvider, errorMessage: string, source?: string) =>
      rateLimitStore.processError(provider, errorMessage, source),
    []
  );

  const refresh = useCallback(
    () => rateLimitStore.syncWithServer(),
    []
  );

  return {
    providers: state.providers,
    lastUpdated: state.lastUpdated,
    isLoading: state.isLoading,
    error: state.error,

    rateLimitedProviders: rateLimitStore.getRateLimitedProviders(),
    availableProviders: rateLimitStore.getAvailableProviders(),
    getRateLimitedProviders: () => rateLimitStore.getRateLimitedProviders(),

    isProviderLimited,
    getRemainingMs,
    getRemainingText,
    getProviderState,

    markRateLimited,
    clearRateLimit,
    processError,
    refresh,
  };
}
