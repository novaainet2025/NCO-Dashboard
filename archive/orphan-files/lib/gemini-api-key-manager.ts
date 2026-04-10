/**
 * Gemini API Key Rotation Manager
 *
 * Manages 14 Gemini API keys with automatic rotation when rate limits are hit.
 * Features:
 * - Round-robin key rotation
 * - Automatic fallback on rate limit
 * - Per-key cooldown tracking
 * - Statistics and monitoring
 *
 * @module lib/gemini-api-key-manager
 */

import { log } from './logger';

// ============================================================================
// Types
// ============================================================================

export interface GeminiApiKeyState {
  key: string;
  index: number;
  isAvailable: boolean;
  rateLimitedAt: number | null;
  rateLimitResetAt: number | null;
  requestCount: number;
  errorCount: number;
  lastUsedAt: number | null;
  consecutiveErrors: number;
}

export interface GeminiApiKeyManagerState {
  keys: GeminiApiKeyState[];
  currentKeyIndex: number;
  totalRequests: number;
  totalErrors: number;
  lastRotationAt: number | null;
  rotationCount: number;
}

export interface GeminiApiKeyManagerConfig {
  /** Default cooldown time in ms (default: 60000 = 1 min) */
  defaultCooldownMs: number;
  /** Max consecutive errors before marking key as unavailable (default: 3) */
  maxConsecutiveErrors: number;
  /** Auto-refresh interval for expired rate limits (default: 5000ms) */
  refreshIntervalMs: number;
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_CONFIG: GeminiApiKeyManagerConfig = {
  defaultCooldownMs: 60000, // 1 minute
  maxConsecutiveErrors: 3,
  refreshIntervalMs: 5000,
};

// ============================================================================
// Singleton Key Manager
// ============================================================================

class GeminiApiKeyManager {
  private static instance: GeminiApiKeyManager | null = null;
  private state: GeminiApiKeyManagerState;
  private config: GeminiApiKeyManagerConfig;
  private refreshInterval: ReturnType<typeof setInterval> | null = null;
  private listeners: Set<(state: GeminiApiKeyManagerState) => void> = new Set();

  private constructor(keys: string[], config: Partial<GeminiApiKeyManagerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.state = {
      keys: keys.map((key, index) => ({
        key,
        index,
        isAvailable: true,
        rateLimitedAt: null,
        rateLimitResetAt: null,
        requestCount: 0,
        errorCount: 0,
        lastUsedAt: null,
        consecutiveErrors: 0,
      })),
      currentKeyIndex: 0,
      totalRequests: 0,
      totalErrors: 0,
      lastRotationAt: null,
      rotationCount: 0,
    };

    this.startRefreshInterval();
    log.info(`[GeminiApiKeyManager] Initialized with ${keys.length} keys`);
  }

  static getInstance(keys?: string[], config?: Partial<GeminiApiKeyManagerConfig>): GeminiApiKeyManager {
    if (!GeminiApiKeyManager.instance) {
      if (!keys || keys.length === 0) {
        throw new Error('[GeminiApiKeyManager] Must provide keys on first initialization');
      }
      GeminiApiKeyManager.instance = new GeminiApiKeyManager(keys, config);
    }
    return GeminiApiKeyManager.instance;
  }

  static resetInstance(): void {
    if (GeminiApiKeyManager.instance) {
      GeminiApiKeyManager.instance.dispose();
      GeminiApiKeyManager.instance = null;
    }
  }

  // ============================================================================
  // Key Selection
  // ============================================================================

  /**
   * Get the current available API key
   * Automatically rotates if current key is rate-limited
   */
  getCurrentKey(): string | null {
    this.refreshExpiredRateLimits();

    const availableKeys = this.getAvailableKeys();
    if (availableKeys.length === 0) {
      log.warn('[GeminiApiKeyManager] No available keys');
      return null;
    }

    // If current key is available, use it
    const currentKey = this.state.keys[this.state.currentKeyIndex];
    if (currentKey && currentKey.isAvailable) {
      return currentKey.key;
    }

    // Otherwise, find next available key
    return this.rotateToNextAvailable();
  }

  /**
   * Get next available key (round-robin rotation)
   */
  private rotateToNextAvailable(): string | null {
    const startIndex = this.state.currentKeyIndex;
    let nextIndex = (startIndex + 1) % this.state.keys.length;

    while (nextIndex !== startIndex) {
      if (this.state.keys[nextIndex].isAvailable) {
        this.state.currentKeyIndex = nextIndex;
        this.state.lastRotationAt = Date.now();
        this.state.rotationCount++;
        this.notifyListeners();
        log.info(`[GeminiApiKeyManager] Rotated to key index ${nextIndex}`);
        return this.state.keys[nextIndex].key;
      }
      nextIndex = (nextIndex + 1) % this.state.keys.length;
    }

    // Check if start index is available (full circle)
    if (this.state.keys[startIndex].isAvailable) {
      return this.state.keys[startIndex].key;
    }

    return null;
  }

  /**
   * Get all available keys
   */
  getAvailableKeys(): GeminiApiKeyState[] {
    return this.state.keys.filter((k) => k.isAvailable);
  }

  /**
   * Get count of available keys
   */
  getAvailableKeyCount(): number {
    return this.getAvailableKeys().length;
  }

  // ============================================================================
  // Rate Limit Handling
  // ============================================================================

  /**
   * Mark current key as rate-limited and rotate to next
   * @param retryAfterMs - Optional retry-after time from API response
   */
  markRateLimited(retryAfterMs?: number): string | null {
    const currentKey = this.state.keys[this.state.currentKeyIndex];
    if (!currentKey) return null;

    const cooldownMs = retryAfterMs || this.config.defaultCooldownMs;

    currentKey.isAvailable = false;
    currentKey.rateLimitedAt = Date.now();
    currentKey.rateLimitResetAt = Date.now() + cooldownMs;
    currentKey.errorCount++;
    this.state.totalErrors++;

    log.warn(
      `[GeminiApiKeyManager] Key ${currentKey.index} rate-limited, cooldown: ${cooldownMs}ms`
    );

    this.notifyListeners();
    return this.rotateToNextAvailable();
  }

  /**
   * Mark current key as having an error
   */
  markError(): void {
    const currentKey = this.state.keys[this.state.currentKeyIndex];
    if (!currentKey) return;

    currentKey.consecutiveErrors++;
    currentKey.errorCount++;
    this.state.totalErrors++;

    if (currentKey.consecutiveErrors >= this.config.maxConsecutiveErrors) {
      currentKey.isAvailable = false;
      currentKey.rateLimitedAt = Date.now();
      currentKey.rateLimitResetAt = Date.now() + this.config.defaultCooldownMs;
      log.warn(
        `[GeminiApiKeyManager] Key ${currentKey.index} disabled due to ${currentKey.consecutiveErrors} consecutive errors`
      );
    }

    this.notifyListeners();
  }

  /**
   * Record successful request
   */
  markSuccess(): void {
    const currentKey = this.state.keys[this.state.currentKeyIndex];
    if (!currentKey) return;

    currentKey.consecutiveErrors = 0;
    currentKey.requestCount++;
    currentKey.lastUsedAt = Date.now();
    this.state.totalRequests++;
  }

  /**
   * Refresh expired rate limits
   */
  private refreshExpiredRateLimits(): void {
    const now = Date.now();
    let changed = false;

    for (const key of this.state.keys) {
      if (!key.isAvailable && key.rateLimitResetAt && now >= key.rateLimitResetAt) {
        key.isAvailable = true;
        key.rateLimitedAt = null;
        key.rateLimitResetAt = null;
        key.consecutiveErrors = 0;
        changed = true;
        log.info(`[GeminiApiKeyManager] Key ${key.index} rate limit expired, now available`);
      }
    }

    if (changed) {
      this.notifyListeners();
    }
  }

  // ============================================================================
  // Monitoring
  // ============================================================================

  /**
   * Get manager state for monitoring
   */
  getState(): GeminiApiKeyManagerState {
    return { ...this.state };
  }

  /**
   * Get statistics summary
   */
  getStats(): {
    totalKeys: number;
    availableKeys: number;
    rateLimitedKeys: number;
    currentKeyIndex: number;
    totalRequests: number;
    totalErrors: number;
    rotationCount: number;
  } {
    const availableKeys = this.getAvailableKeyCount();
    return {
      totalKeys: this.state.keys.length,
      availableKeys,
      rateLimitedKeys: this.state.keys.length - availableKeys,
      currentKeyIndex: this.state.currentKeyIndex,
      totalRequests: this.state.totalRequests,
      totalErrors: this.state.totalErrors,
      rotationCount: this.state.rotationCount,
    };
  }

  /**
   * Get next available time if all keys are rate-limited
   */
  getNextAvailableTime(): number | null {
    if (this.getAvailableKeyCount() > 0) {
      return null; // Already have available keys
    }

    const resetTimes = this.state.keys
      .filter((k) => k.rateLimitResetAt)
      .map((k) => k.rateLimitResetAt as number);

    if (resetTimes.length === 0) {
      return null;
    }

    return Math.min(...resetTimes);
  }

  // ============================================================================
  // Event Listeners
  // ============================================================================

  subscribe(listener: (state: GeminiApiKeyManagerState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.getState());
      } catch (e) {
        console.error('[GeminiApiKeyManager] Listener error:', e);
      }
    }
  }

  // ============================================================================
  // Lifecycle
  // ============================================================================

  private startRefreshInterval(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }

    this.refreshInterval = setInterval(() => {
      this.refreshExpiredRateLimits();
    }, this.config.refreshIntervalMs);
  }

  dispose(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }
    this.listeners.clear();
    log.info('[GeminiApiKeyManager] Disposed');
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Initialize Gemini API Key Manager from environment
 * Reads GEMINI_API_KEYS from NCO backend
 */
export async function initGeminiApiKeyManager(): Promise<GeminiApiKeyManager | null> {
  try {
    // Fetch keys from NCO backend (which reads from .env)
    const response = await fetch('/api/gemini-api/keys');
    if (!response.ok) {
      log.warn('[GeminiApiKeyManager] Failed to fetch keys from backend');
      return null;
    }

    const data = await response.json();
    const keys: string[] = data.keys || [];

    if (keys.length === 0) {
      log.warn('[GeminiApiKeyManager] No Gemini API keys configured');
      return null;
    }

    return GeminiApiKeyManager.getInstance(keys);
  } catch (error) {
    log.error('[GeminiApiKeyManager] Initialization error:', error);
    return null;
  }
}

/**
 * Get the singleton instance (must be initialized first)
 */
export function getGeminiApiKeyManager(): GeminiApiKeyManager | null {
  try {
    return GeminiApiKeyManager.getInstance();
  } catch {
    return null;
  }
}

// ============================================================================
// React Hook
// ============================================================================

import { useState, useEffect, useCallback } from 'react';

export function useGeminiApiKeyManager() {
  const [state, setState] = useState<GeminiApiKeyManagerState | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const init = async () => {
      const manager = await initGeminiApiKeyManager();
      if (manager) {
        setState(manager.getState());
        unsubscribe = manager.subscribe(setState);
        setIsInitialized(true);
      }
    };

    init();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  const getCurrentKey = useCallback((): string | null => {
    const manager = getGeminiApiKeyManager();
    return manager?.getCurrentKey() ?? null;
  }, []);

  const markRateLimited = useCallback((retryAfterMs?: number): string | null => {
    const manager = getGeminiApiKeyManager();
    return manager?.markRateLimited(retryAfterMs) ?? null;
  }, []);

  const markSuccess = useCallback(() => {
    const manager = getGeminiApiKeyManager();
    manager?.markSuccess();
  }, []);

  const markError = useCallback(() => {
    const manager = getGeminiApiKeyManager();
    manager?.markError();
  }, []);

  const getStats = useCallback(() => {
    const manager = getGeminiApiKeyManager();
    return manager?.getStats() ?? null;
  }, []);

  return {
    state,
    isInitialized,
    getCurrentKey,
    markRateLimited,
    markSuccess,
    markError,
    getStats,
  };
}

export { GeminiApiKeyManager };
export default GeminiApiKeyManager;
