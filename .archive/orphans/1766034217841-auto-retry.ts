/**
 * Auto-Retry System for Rate-Limited AI Requests
 *
 * Intelligent retry system with exponential backoff and request queuing
 * for handling rate-limited AI provider requests.
 *
 * Features:
 * - Exponential backoff with configurable parameters
 * - Request queue management
 * - Auto-resume when cooldown expires
 * - Progress callbacks for UI updates
 * - Cancel functionality
 * - Persistent state across page reloads
 *
 * @module lib/auto-retry
 * @version 1.0.0
 */

import type { AIProvider, TaskInput } from './nco-client';
import { getRateLimitManager } from '../../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager';
import { issueLogger } from './issue-logger';

// ============================================================================
// Types
// ============================================================================

/**
 * Retry configuration with exponential backoff parameters
 */
export interface RetryConfig {
  /** Maximum number of retry attempts (default: 3) */
  maxRetries: number;

  /** Initial delay in milliseconds (default: 1000ms = 1s) */
  initialDelay: number;

  /** Maximum delay in milliseconds (default: 30000ms = 30s) */
  maxDelay: number;

  /** Backoff multiplier for exponential growth (default: 2) */
  backoffMultiplier: number;

  /** Enable jitter to avoid thundering herd (default: true) */
  enableJitter: boolean;

  /** Jitter factor (0-1, default: 0.1 = ±10%) */
  jitterFactor: number;

  /** Auto-resume when cooldown expires (default: true) */
  autoResume: boolean;

  /** Persist queue to localStorage (default: true) */
  persistQueue: boolean;
}

/**
 * Status of a queued request
 */
export type QueuedRequestStatus =
  | 'pending'      // Waiting to be processed
  | 'retrying'     // Currently retrying
  | 'delayed'      // Delayed due to rate limit
  | 'completed'    // Successfully completed
  | 'failed'       // Failed after all retries
  | 'cancelled';   // Cancelled by user

/**
 * A request in the retry queue
 */
export interface QueuedRequest<T = unknown> {
  /** Unique request ID */
  id: string;

  /** AI provider */
  provider: AIProvider;

  /** Task input */
  input: TaskInput;

  /** Current status */
  status: QueuedRequestStatus;

  /** Current attempt number (0-indexed) */
  attempt: number;

  /** Maximum retry attempts */
  maxRetries: number;

  /** Next retry timestamp (Unix time) */
  nextRetryAt: number | null;

  /** Request created timestamp */
  createdAt: number;

  /** Last attempt timestamp */
  lastAttemptAt: number | null;

  /** Completion timestamp */
  completedAt: number | null;

  /** Last error message */
  lastError: string | null;

  /** Result data (generic) */
  result: T | null;

  /** Request metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Progress update callback payload
 */
export interface RetryProgress<T = unknown> {
  /** Request ID */
  requestId: string;

  /** Request status */
  status: QueuedRequestStatus;

  /** Current attempt */
  attempt: number;

  /** Max retries */
  maxRetries: number;

  /** Next retry timestamp */
  nextRetryAt: number | null;

  /** Error message if failed */
  error: string | null;

  /** Result if completed */
  result: T | null;

  /** Progress percentage (0-100) */
  progressPercent: number;

  /** Estimated time remaining (ms) */
  estimatedTimeRemaining: number | null;
}

/**
 * Retry state for a specific provider
 */
export interface ProviderRetryState {
  /** Provider name */
  provider: AIProvider;

  /** Is currently retrying */
  isRetrying: boolean;

  /** Active retry timeout ID */
  timeoutId: NodeJS.Timeout | null;

  /** Queue for this provider */
  queue: QueuedRequest[];

  /** Total requests processed */
  totalProcessed: number;

  /** Total requests succeeded */
  totalSucceeded: number;

  /** Total requests failed */
  totalFailed: number;
}

/**
 * Overall retry manager state
 */
export interface RetryManagerState {
  /** Per-provider state */
  providers: Record<AIProvider, ProviderRetryState>;

  /** Global queue (all providers) */
  globalQueue: QueuedRequest[];

  /** Is manager active */
  isActive: boolean;

  /** Last state update timestamp */
  lastUpdated: number;
}

/**
 * Retry function type - executes the actual request
 */
export type RetryFunction<T> = (
  input: TaskInput,
  attempt: number
) => Promise<T>;

/**
 * Progress callback type
 */
export type ProgressCallback<T = unknown> = (progress: RetryProgress<T>) => void;

// ============================================================================
// Constants
// ============================================================================

/**
 * Default retry configuration
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelay: 1000,         // 1 second
  maxDelay: 30000,            // 30 seconds
  backoffMultiplier: 2,       // 1s, 2s, 4s, 8s, ...
  enableJitter: true,
  jitterFactor: 0.1,          // ±10% random jitter
  autoResume: true,
  persistQueue: true,
};

/**
 * LocalStorage key for persisted queue
 */
const STORAGE_KEY = 'nco-auto-retry-queue';

/**
 * Cooldown buffer - add extra time to avoid immediate re-rate-limiting (ms)
 */
const COOLDOWN_BUFFER = 2000; // 2 seconds

// ============================================================================
// Auto-Retry Manager Class
// ============================================================================

/**
 * Auto-Retry Manager
 *
 * Manages request queuing and retry logic for rate-limited AI requests
 */
export class AutoRetryManager<T = unknown> {
  private config: RetryConfig;
  private state: RetryManagerState;
  private retryFn: RetryFunction<T>;
  private progressCallbacks: Map<string, ProgressCallback<T>[]>;
  private cleanupInterval: NodeJS.Timeout | null = null;

  /**
   * Create a new AutoRetryManager
   *
   * @param retryFn - Function that executes the actual request
   * @param config - Retry configuration (optional)
   */
  constructor(retryFn: RetryFunction<T>, config: Partial<RetryConfig> = {}) {
    this.config = { ...DEFAULT_RETRY_CONFIG, ...config };
    this.retryFn = retryFn;
    this.progressCallbacks = new Map();

    // Initialize state
    this.state = this.loadState() || this.createInitialState();

    // Start cleanup interval (every minute)
    this.cleanupInterval = setInterval(() => this.cleanupCompletedRequests(), 60000);

    // Auto-resume pending retries
    if (this.config.autoResume) {
      this.resumePendingRetries();
    }
  }

  /**
   * Submit a request with auto-retry
   *
   * @param provider - AI provider
   * @param input - Task input
   * @param onProgress - Progress callback (optional)
   * @returns Request ID
   */
  submit(
    provider: AIProvider,
    input: TaskInput,
    onProgress?: ProgressCallback<T>
  ): string {
    const requestId = this.generateRequestId();
    const now = Date.now();

    const request: QueuedRequest<T> = {
      id: requestId,
      provider,
      input,
      status: 'pending',
      attempt: 0,
      maxRetries: this.config.maxRetries,
      nextRetryAt: null,
      createdAt: now,
      lastAttemptAt: null,
      completedAt: null,
      lastError: null,
      result: null,
      metadata: input.metadata,
    };

    // Add to queues
    this.addToQueue(request);

    // Register progress callback
    if (onProgress) {
      this.addProgressCallback(requestId, onProgress);
    }

    // Start processing
    this.processRequest(request);

    return requestId;
  }

  /**
   * Cancel a queued request
   *
   * @param requestId - Request ID to cancel
   * @returns True if cancelled, false if not found
   */
  cancel(requestId: string): boolean {
    const request = this.findRequest(requestId);
    if (!request) {
      return false;
    }

    // Update status
    request.status = 'cancelled';
    request.completedAt = Date.now();

    // Clear timeout if exists
    const providerState = this.state.providers[request.provider];
    if (providerState.timeoutId) {
      clearTimeout(providerState.timeoutId);
      providerState.timeoutId = null;
      providerState.isRetrying = false;
    }

    // Remove from queue
    this.removeFromQueue(requestId);

    // Notify progress
    this.notifyProgress(request);

    // Log cancellation
    issueLogger.log('Auto-retry request cancelled', {
      severity: 'low',
      category: 'general',
      reporter: 'AutoRetryManager',
      tags: ['auto-retry', 'cancelled', request.provider],
      affectedComponents: ['AutoRetryManager'],
    });

    return true;
  }

  /**
   * Get request status
   *
   * @param requestId - Request ID
   * @returns Request if found, null otherwise
   */
  getRequest(requestId: string): QueuedRequest<T> | null {
    return this.findRequest(requestId);
  }

  /**
   * Get all requests for a provider
   *
   * @param provider - AI provider
   * @returns Array of requests
   */
  getProviderRequests(provider: AIProvider): QueuedRequest<T>[] {
    return this.state.providers[provider].queue as QueuedRequest<T>[];
  }

  /**
   * Get current state
   *
   * @returns Manager state
   */
  getState(): RetryManagerState {
    return this.state;
  }

  /**
   * Add progress callback
   *
   * @param requestId - Request ID
   * @param callback - Progress callback
   */
  addProgressCallback(requestId: string, callback: ProgressCallback<T>): void {
    const callbacks = this.progressCallbacks.get(requestId) || [];
    callbacks.push(callback);
    this.progressCallbacks.set(requestId, callbacks);
  }

  /**
   * Remove progress callback
   *
   * @param requestId - Request ID
   * @param callback - Progress callback to remove
   */
  removeProgressCallback(requestId: string, callback: ProgressCallback<T>): void {
    const callbacks = this.progressCallbacks.get(requestId) || [];
    const filtered = callbacks.filter(cb => cb !== callback);
    if (filtered.length > 0) {
      this.progressCallbacks.set(requestId, filtered);
    } else {
      this.progressCallbacks.delete(requestId);
    }
  }

  /**
   * Clear completed requests from queue
   */
  clearCompleted(): void {
    const now = Date.now();
    const retentionTime = 5 * 60 * 1000; // Keep for 5 minutes

    for (const provider in this.state.providers) {
      const providerState = this.state.providers[provider as AIProvider];
      providerState.queue = providerState.queue.filter(req => {
        if (req.status === 'completed' || req.status === 'failed' || req.status === 'cancelled') {
          return req.completedAt && (now - req.completedAt) < retentionTime;
        }
        return true;
      });
    }

    this.rebuildGlobalQueue();
    this.saveState();
  }

  /**
   * Reset manager state
   */
  reset(): void {
    // Clear all timeouts
    for (const provider in this.state.providers) {
      const providerState = this.state.providers[provider as AIProvider];
      if (providerState.timeoutId) {
        clearTimeout(providerState.timeoutId);
      }
    }

    // Reset state
    this.state = this.createInitialState();
    this.progressCallbacks.clear();
    this.saveState();
  }

  /**
   * Dispose manager (cleanup)
   */
  dispose(): void {
    // Clear cleanup interval
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    // Clear all timeouts
    for (const provider in this.state.providers) {
      const providerState = this.state.providers[provider as AIProvider];
      if (providerState.timeoutId) {
        clearTimeout(providerState.timeoutId);
      }
    }

    // Clear callbacks
    this.progressCallbacks.clear();

    // Save final state
    this.saveState();
  }

  // ==========================================================================
  // Private Methods
  // ==========================================================================

  /**
   * Process a request (execute with retry)
   */
  private async processRequest(request: QueuedRequest<T>): Promise<void> {
    const rateLimitManager = getRateLimitManager();
    const providerState = this.state.providers[request.provider];

    // Check if provider is available
    if (!rateLimitManager.isAvailable(request.provider)) {
      const info = rateLimitManager.getProviderInfo(request.provider);
      const cooldownMs = info.remainingCooldown + COOLDOWN_BUFFER;

      // Schedule retry after cooldown
      request.status = 'delayed';
      request.nextRetryAt = Date.now() + cooldownMs;
      this.notifyProgress(request);
      this.saveState();

      // Log delay
      console.log(
        `[AutoRetryManager] Provider ${request.provider} rate limited, delaying for ${Math.ceil(cooldownMs / 1000)}s`
      );

      // Schedule retry
      providerState.isRetrying = true;
      providerState.timeoutId = setTimeout(() => {
        this.processRequest(request);
      }, cooldownMs);

      return;
    }

    // Update status
    request.status = 'retrying';
    request.lastAttemptAt = Date.now();
    providerState.isRetrying = true;
    this.notifyProgress(request);
    this.saveState();

    try {
      // Execute request
      const result = await this.retryFn(request.input, request.attempt);

      // Success!
      request.status = 'completed';
      request.result = result;
      request.completedAt = Date.now();
      providerState.isRetrying = false;
      providerState.totalProcessed++;
      providerState.totalSucceeded++;

      this.notifyProgress(request);
      this.saveState();

      console.log(`[AutoRetryManager] Request ${request.id} completed successfully`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      request.lastError = errorMessage;

      // Check if we should retry
      if (request.attempt < request.maxRetries) {
        // Calculate next retry delay with exponential backoff
        const delay = this.calculateBackoff(request.attempt);
        request.attempt++;
        request.nextRetryAt = Date.now() + delay;
        request.status = 'pending';

        this.notifyProgress(request);
        this.saveState();

        console.log(
          `[AutoRetryManager] Request ${request.id} failed (attempt ${request.attempt}/${request.maxRetries}), retrying in ${Math.ceil(delay / 1000)}s`
        );

        // Schedule retry
        providerState.timeoutId = setTimeout(() => {
          this.processRequest(request);
        }, delay);
      } else {
        // Max retries reached
        request.status = 'failed';
        request.completedAt = Date.now();
        providerState.isRetrying = false;
        providerState.totalProcessed++;
        providerState.totalFailed++;

        this.notifyProgress(request);
        this.removeFromQueue(request.id);
        this.saveState();

        // Log failure
        issueLogger.log('Auto-retry request failed after max retries', {
          severity: 'high',
          category: 'general',
          reporter: 'AutoRetryManager',
          tags: ['auto-retry', 'failed', request.provider],
          affectedComponents: ['AutoRetryManager'],
          errorMessage: errorMessage,
        });

        console.error(
          `[AutoRetryManager] Request ${request.id} failed after ${request.maxRetries} retries:`,
          errorMessage
        );
      }
    }
  }

  /**
   * Calculate backoff delay with exponential growth and jitter
   */
  private calculateBackoff(attempt: number): number {
    // Exponential: initialDelay * (multiplier ^ attempt)
    let delay = this.config.initialDelay * Math.pow(this.config.backoffMultiplier, attempt);

    // Cap at maxDelay
    delay = Math.min(delay, this.config.maxDelay);

    // Add jitter if enabled
    if (this.config.enableJitter) {
      const jitter = delay * this.config.jitterFactor;
      const randomJitter = (Math.random() * 2 - 1) * jitter; // -jitter to +jitter
      delay += randomJitter;
    }

    return Math.floor(delay);
  }

  /**
   * Notify progress callbacks
   */
  private notifyProgress(request: QueuedRequest<T>): void {
    const callbacks = this.progressCallbacks.get(request.id);
    if (!callbacks || callbacks.length === 0) return;

    const progress: RetryProgress<T> = {
      requestId: request.id,
      status: request.status,
      attempt: request.attempt,
      maxRetries: request.maxRetries,
      nextRetryAt: request.nextRetryAt,
      error: request.lastError,
      result: request.result,
      progressPercent: this.calculateProgress(request),
      estimatedTimeRemaining: this.calculateEstimatedTime(request),
    };

    for (const callback of callbacks) {
      try {
        callback(progress);
      } catch (error) {
        console.error('[AutoRetryManager] Progress callback error:', error);
      }
    }
  }

  /**
   * Calculate progress percentage
   */
  private calculateProgress(request: QueuedRequest<T>): number {
    if (request.status === 'completed') return 100;
    if (request.status === 'failed' || request.status === 'cancelled') return 0;

    // Progress based on attempts
    return Math.floor((request.attempt / (request.maxRetries + 1)) * 100);
  }

  /**
   * Calculate estimated time remaining
   */
  private calculateEstimatedTime(request: QueuedRequest<T>): number | null {
    if (request.status === 'completed' || request.status === 'failed' || request.status === 'cancelled') {
      return 0;
    }

    if (request.nextRetryAt) {
      return Math.max(0, request.nextRetryAt - Date.now());
    }

    return null;
  }

  /**
   * Add request to queue
   */
  private addToQueue(request: QueuedRequest<T>): void {
    const providerState = this.state.providers[request.provider];
    providerState.queue.push(request);
    this.rebuildGlobalQueue();
    this.saveState();
  }

  /**
   * Remove request from queue
   */
  private removeFromQueue(requestId: string): void {
    for (const provider in this.state.providers) {
      const providerState = this.state.providers[provider as AIProvider];
      providerState.queue = providerState.queue.filter(req => req.id !== requestId);
    }
    this.rebuildGlobalQueue();
    this.saveState();
  }

  /**
   * Find request by ID
   */
  private findRequest(requestId: string): QueuedRequest<T> | null {
    const found = this.state.globalQueue.find(req => req.id === requestId);
    return (found as QueuedRequest<T>) || null;
  }

  /**
   * Rebuild global queue from provider queues
   */
  private rebuildGlobalQueue(): void {
    this.state.globalQueue = [];
    for (const provider in this.state.providers) {
      const providerState = this.state.providers[provider as AIProvider];
      this.state.globalQueue.push(...(providerState.queue as QueuedRequest<T>[]));
    }
    this.state.lastUpdated = Date.now();
  }

  /**
   * Resume pending retries (on initialization)
   */
  private resumePendingRetries(): void {
    const now = Date.now();

    for (const provider in this.state.providers) {
      const providerState = this.state.providers[provider as AIProvider];

      for (const request of providerState.queue) {
        if (request.status === 'pending' || request.status === 'delayed') {
          const delay = request.nextRetryAt ? Math.max(0, request.nextRetryAt - now) : 0;

          // Schedule retry
          providerState.timeoutId = setTimeout(() => {
            this.processRequest(request as QueuedRequest<T>);
          }, delay);

          console.log(
            `[AutoRetryManager] Resuming request ${request.id} for ${provider} in ${Math.ceil(delay / 1000)}s`
          );
        }
      }
    }
  }

  /**
   * Cleanup old completed requests
   */
  private cleanupCompletedRequests(): void {
    this.clearCompleted();
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `retry-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Create initial state
   */
  private createInitialState(): RetryManagerState {
    const providers = [
      'gemini',
      'codex',
      'ollama',
      'claude-code',
      'cursor-agent',
      'copilot',
    ] as AIProvider[];

    const providerStates: Record<AIProvider, ProviderRetryState> = {} as any;

    for (const provider of providers) {
      providerStates[provider] = {
        provider,
        isRetrying: false,
        timeoutId: null,
        queue: [],
        totalProcessed: 0,
        totalSucceeded: 0,
        totalFailed: 0,
      };
    }

    return {
      providers: providerStates,
      globalQueue: [],
      isActive: true,
      lastUpdated: Date.now(),
    };
  }

  /**
   * Load state from localStorage
   */
  private loadState(): RetryManagerState | null {
    if (!this.config.persistQueue) return null;

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return null;

      const parsed = JSON.parse(stored) as RetryManagerState;

      // Validate structure
      if (!parsed.providers || !parsed.globalQueue) {
        return null;
      }

      return parsed;
    } catch (error) {
      console.warn('[AutoRetryManager] Failed to load persisted state:', error);
      return null;
    }
  }

  /**
   * Save state to localStorage
   */
  private saveState(): void {
    if (!this.config.persistQueue) return;

    try {
      // Clone state without timeout IDs (not serializable)
      const serializable: RetryManagerState = {
        ...this.state,
        providers: {} as any,
      };

      for (const provider in this.state.providers) {
        const providerState = this.state.providers[provider as AIProvider];
        serializable.providers[provider as AIProvider] = {
          ...providerState,
          timeoutId: null, // Don't persist timeout IDs
        };
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch (error) {
      console.warn('[AutoRetryManager] Failed to save state:', error);
    }
  }
}
