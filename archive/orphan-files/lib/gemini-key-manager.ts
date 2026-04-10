/**
 * Gemini API Key Manager
 *
 * Smart key rotation with rate limit tracking per key.
 * Features:
 * - Per-key rate limit state tracking
 * - Automatic fallback to healthy keys
 * - Cooldown management per key
 * - Round-robin selection among healthy keys
 *
 * @module lib/gemini-key-manager
 * @version 1.0.0
 */

export interface GeminiKeyState {
  key: string;
  index: number;
  status: 'available' | 'limited' | 'error';
  lastUsed: number;
  lastError?: string;
  limitedUntil?: number;
  consecutiveFailures: number;
  totalRequests: number;
  totalFailures: number;
}

export interface GeminiKeyManagerState {
  keys: GeminiKeyState[];
  currentIndex: number;
  lastUpdated: number;
}

export interface GeminiKeyManagerConfig {
  defaultCooldownMs: number;
  maxConsecutiveFailures: number;
  persistToStorage: boolean;
  storageKey: string;
}

const DEFAULT_CONFIG: GeminiKeyManagerConfig = {
  defaultCooldownMs: 5 * 60 * 1000, // 5 minutes
  maxConsecutiveFailures: 3,
  persistToStorage: true,
  storageKey: 'nco-gemini-key-manager-state',
};

// Cooldown times for different error types (from gemini-config.json)
const COOLDOWN_TIMES: Record<string, number> = {
  quota_exceeded: 10 * 60 * 60 * 1000, // 10 hours
  resource_exhausted: 60 * 1000, // 1 minute
  '429': 60 * 1000, // 1 minute
  rate_limit: 60 * 1000, // 1 minute
  default: 5 * 60 * 1000, // 5 minutes
};

/**
 * Gemini API Key Manager - Singleton
 *
 * Manages multiple Gemini API keys with smart rotation and rate limit tracking.
 */
export class GeminiKeyManager {
  private static instance: GeminiKeyManager | null = null;

  private state: GeminiKeyManagerState;
  private config: GeminiKeyManagerConfig;
  private tickInterval: ReturnType<typeof setInterval> | null = null;

  /**
   * Get singleton instance
   */
  public static getInstance(config?: Partial<GeminiKeyManagerConfig>): GeminiKeyManager {
    if (!GeminiKeyManager.instance) {
      GeminiKeyManager.instance = new GeminiKeyManager(config);
    }
    return GeminiKeyManager.instance;
  }

  /**
   * Reset singleton instance (for testing)
   */
  public static resetInstance(): void {
    if (GeminiKeyManager.instance) {
      GeminiKeyManager.instance.dispose();
      GeminiKeyManager.instance = null;
    }
  }

  private constructor(config?: Partial<GeminiKeyManagerConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.state = {
      keys: [],
      currentIndex: 0,
      lastUpdated: Date.now(),
    };

    // Load persisted state
    if (this.config.persistToStorage) {
      this.loadState();
    }

    // Start cooldown tick interval (1 second)
    this.startTickInterval();

    console.log('[GeminiKeyManager] Initialized');
  }

  /**
   * Initialize keys from comma-separated string
   */
  public initializeKeys(keysString: string): void {
    const keyArray = keysString
      .split(',')
      .map(k => k.trim())
      .filter(k => k.length > 0);

    if (keyArray.length === 0) {
      console.warn('[GeminiKeyManager] No keys provided');
      return;
    }

    // Preserve existing state for keys that haven't changed
    const existingKeyMap = new Map<string, GeminiKeyState>();
    for (const keyState of this.state.keys) {
      existingKeyMap.set(keyState.key, keyState);
    }

    // Create new state array
    this.state.keys = keyArray.map((key, index) => {
      const existing = existingKeyMap.get(key);
      if (existing) {
        return { ...existing, index };
      }
      return this.createKeyState(key, index);
    });

    this.state.lastUpdated = Date.now();
    this.saveState();

    console.log(`[GeminiKeyManager] Initialized ${this.state.keys.length} keys`);
  }

  /**
   * Create initial state for a key
   */
  private createKeyState(key: string, index: number): GeminiKeyState {
    return {
      key,
      index,
      status: 'available',
      lastUsed: 0,
      consecutiveFailures: 0,
      totalRequests: 0,
      totalFailures: 0,
    };
  }

  /**
   * Get the next healthy key (round-robin among available keys)
   * Returns null if all keys are limited
   */
  public getNextHealthyKey(): GeminiKeyState | null {
    if (this.state.keys.length === 0) {
      console.warn('[GeminiKeyManager] No keys initialized');
      return null;
    }

    const now = Date.now();
    const availableKeys = this.state.keys.filter(k => {
      if (k.status === 'available') return true;
      if (k.status === 'limited' && k.limitedUntil && k.limitedUntil <= now) {
        // Cooldown expired, mark as available
        k.status = 'available';
        k.limitedUntil = undefined;
        k.lastError = undefined;
        k.consecutiveFailures = 0;
        return true;
      }
      return false;
    });

    if (availableKeys.length === 0) {
      console.warn('[GeminiKeyManager] All keys are rate limited!');

      // Find key with shortest remaining cooldown
      const sortedByExpiry = [...this.state.keys]
        .filter(k => k.limitedUntil)
        .sort((a, b) => (a.limitedUntil || 0) - (b.limitedUntil || 0));

      if (sortedByExpiry.length > 0) {
        const nextAvailable = sortedByExpiry[0];
        const remainingMs = (nextAvailable.limitedUntil || 0) - now;
        console.log(
          `[GeminiKeyManager] Next key available in ${Math.ceil(remainingMs / 1000)}s (key ${nextAvailable.index + 1})`
        );
      }

      return null;
    }

    // Round-robin: find next available key starting from currentIndex
    let selectedKey: GeminiKeyState | null = null;
    const startIndex = this.state.currentIndex;

    for (let i = 0; i < this.state.keys.length; i++) {
      const checkIndex = (startIndex + i) % this.state.keys.length;
      const key = this.state.keys[checkIndex];

      if (key.status === 'available') {
        selectedKey = key;
        this.state.currentIndex = (checkIndex + 1) % this.state.keys.length;
        break;
      }
    }

    if (selectedKey) {
      selectedKey.lastUsed = now;
      selectedKey.totalRequests++;
      this.saveState();

      console.log(
        `[GeminiKeyManager] Selected key ${selectedKey.index + 1}/${this.state.keys.length} ` +
        `(${availableKeys.length} available)`
      );
    }

    return selectedKey;
  }

  /**
   * Get key by index
   */
  public getKeyByIndex(index: number): GeminiKeyState | null {
    if (index < 0 || index >= this.state.keys.length) {
      return null;
    }
    return this.state.keys[index];
  }

  /**
   * Mark key as rate limited
   */
  public markKeyAsLimited(keyOrIndex: string | number, error?: string, cooldownMs?: number): void {
    const keyState = typeof keyOrIndex === 'number'
      ? this.state.keys[keyOrIndex]
      : this.state.keys.find(k => k.key === keyOrIndex);

    if (!keyState) {
      console.warn(`[GeminiKeyManager] Key not found: ${keyOrIndex}`);
      return;
    }

    // Determine cooldown based on error message
    const cooldown = cooldownMs || this.detectCooldownTime(error);

    keyState.status = 'limited';
    keyState.lastError = error;
    keyState.limitedUntil = Date.now() + cooldown;
    keyState.consecutiveFailures++;
    keyState.totalFailures++;

    this.state.lastUpdated = Date.now();
    this.saveState();

    const cooldownSec = Math.ceil(cooldown / 1000);
    console.warn(
      `[GeminiKeyManager] Key ${keyState.index + 1} rate limited for ${cooldownSec}s. ` +
      `Error: ${error || 'unknown'}`
    );

    // Log available keys count
    const availableCount = this.getAvailableKeysCount();
    console.log(`[GeminiKeyManager] ${availableCount}/${this.state.keys.length} keys still available`);
  }

  /**
   * Mark key as recovered (successful request)
   */
  public markKeyAsRecovered(keyOrIndex: string | number): void {
    const keyState = typeof keyOrIndex === 'number'
      ? this.state.keys[keyOrIndex]
      : this.state.keys.find(k => k.key === keyOrIndex);

    if (!keyState) return;

    if (keyState.consecutiveFailures > 0 || keyState.status !== 'available') {
      keyState.status = 'available';
      keyState.consecutiveFailures = 0;
      keyState.lastError = undefined;
      keyState.limitedUntil = undefined;

      this.state.lastUpdated = Date.now();
      this.saveState();

      console.log(`[GeminiKeyManager] Key ${keyState.index + 1} recovered`);
    }
  }

  /**
   * Detect cooldown time from error message
   */
  private detectCooldownTime(error?: string): number {
    if (!error) return this.config.defaultCooldownMs;

    const errorLower = error.toLowerCase();

    // Check for specific error patterns
    for (const [pattern, cooldown] of Object.entries(COOLDOWN_TIMES)) {
      if (errorLower.includes(pattern)) {
        return cooldown;
      }
    }

    // Try to extract time from error message
    // Pattern: "reset after 5m57s" or "1h51m33s"
    const timeMatch = error.match(/(\d+h)?\s*(\d+m)?\s*(\d+s)?/);
    if (timeMatch) {
      const hours = timeMatch[1] ? parseInt(timeMatch[1]) : 0;
      const minutes = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
      const seconds = timeMatch[3] ? parseInt(timeMatch[3]) : 0;

      if (hours > 0 || minutes > 0 || seconds > 0) {
        return (hours * 3600 + minutes * 60 + seconds) * 1000;
      }
    }

    // Pattern: "retry after 60 seconds"
    const retryMatch = error.match(/retry after (\d+)\s*(second|minute|hour)s?/i);
    if (retryMatch) {
      const value = parseInt(retryMatch[1]);
      const unit = retryMatch[2].toLowerCase();

      if (unit === 'second') return value * 1000;
      if (unit === 'minute') return value * 60 * 1000;
      if (unit === 'hour') return value * 3600 * 1000;
    }

    return this.config.defaultCooldownMs;
  }

  /**
   * Get count of available keys
   */
  public getAvailableKeysCount(): number {
    const now = Date.now();
    return this.state.keys.filter(k => {
      if (k.status === 'available') return true;
      if (k.status === 'limited' && k.limitedUntil && k.limitedUntil <= now) {
        return true;
      }
      return false;
    }).length;
  }

  /**
   * Get all keys status
   */
  public getAllKeysStatus(): GeminiKeyState[] {
    return this.state.keys.map(k => ({
      ...k,
      key: this.maskKey(k.key), // Mask key for security
    }));
  }

  /**
   * Get all key states (with actual keys for internal use)
   */
  public getKeyStates(): GeminiKeyState[] {
    return [...this.state.keys];
  }

  /**
   * Mask API key for display
   */
  private maskKey(key: string): string {
    if (key.length <= 8) return '****';
    return `${key.slice(0, 4)}...${key.slice(-4)}`;
  }

  /**
   * Get summary stats
   */
  public getStats(): {
    total: number;
    available: number;
    limited: number;
    totalRequests: number;
    totalFailures: number;
  } {
    const now = Date.now();
    let available = 0;
    let limited = 0;
    let totalRequests = 0;
    let totalFailures = 0;

    for (const key of this.state.keys) {
      totalRequests += key.totalRequests;
      totalFailures += key.totalFailures;

      if (key.status === 'available') {
        available++;
      } else if (key.status === 'limited') {
        if (key.limitedUntil && key.limitedUntil <= now) {
          available++;
        } else {
          limited++;
        }
      }
    }

    return {
      total: this.state.keys.length,
      available,
      limited,
      totalRequests,
      totalFailures,
    };
  }

  /**
   * Start cooldown tick interval
   */
  private startTickInterval(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
    }

    this.tickInterval = setInterval(() => {
      const now = Date.now();
      let stateChanged = false;

      for (const key of this.state.keys) {
        if (key.status === 'limited' && key.limitedUntil && key.limitedUntil <= now) {
          key.status = 'available';
          key.limitedUntil = undefined;
          key.lastError = undefined;
          key.consecutiveFailures = 0;
          stateChanged = true;

          console.log(`[GeminiKeyManager] Key ${key.index + 1} cooldown expired, now available`);
        }
      }

      if (stateChanged) {
        this.saveState();
      }
    }, 1000);
  }

  /**
   * Save state to storage
   */
  private saveState(): void {
    if (!this.config.persistToStorage) return;

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(
          this.config.storageKey,
          JSON.stringify(this.state)
        );
      }
    } catch (error) {
      console.error('[GeminiKeyManager] Failed to save state:', error);
    }
  }

  /**
   * Load state from storage
   */
  private loadState(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = localStorage.getItem(this.config.storageKey);
        if (stored) {
          const parsed = JSON.parse(stored) as GeminiKeyManagerState;

          // Only restore if not too old (1 hour)
          if (Date.now() - parsed.lastUpdated < 60 * 60 * 1000) {
            this.state = parsed;
            console.log('[GeminiKeyManager] Restored state from storage');
          }
        }
      }
    } catch (error) {
      console.error('[GeminiKeyManager] Failed to load state:', error);
    }
  }

  /**
   * Clear all state
   */
  public reset(): void {
    for (const key of this.state.keys) {
      key.status = 'available';
      key.limitedUntil = undefined;
      key.lastError = undefined;
      key.consecutiveFailures = 0;
    }

    this.state.currentIndex = 0;
    this.state.lastUpdated = Date.now();
    this.saveState();

    console.log('[GeminiKeyManager] State reset');
  }

  /**
   * Dispose manager
   */
  public dispose(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }

    console.log('[GeminiKeyManager] Disposed');
  }
}

/**
 * Global instance getter
 */
export function getGeminiKeyManager(): GeminiKeyManager {
  return GeminiKeyManager.getInstance();
}

/**
 * Helper: Get next healthy key value (string)
 * Returns null if all keys are limited
 */
export function getNextHealthyGeminiKey(keysString?: string): string | null {
  const manager = getGeminiKeyManager();

  // Initialize keys if provided
  if (keysString) {
    manager.initializeKeys(keysString);
  }

  const keyState = manager.getNextHealthyKey();
  return keyState?.key || null;
}

/**
 * Helper: Handle rate limit error for a key
 */
export function handleGeminiKeyRateLimit(key: string, error?: string): void {
  const manager = getGeminiKeyManager();
  manager.markKeyAsLimited(key, error);
}

/**
 * Helper: Mark successful request for a key
 */
export function handleGeminiKeySuccess(key: string): void {
  const manager = getGeminiKeyManager();
  manager.markKeyAsRecovered(key);
}
