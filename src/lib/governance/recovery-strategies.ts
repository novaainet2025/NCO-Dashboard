/**
 * Recovery Strategies for Self-Healing System
 *
 * Implements various recovery strategies that can be applied when
 * AI providers or services fail. Used by SelfHealer to attempt
 * automatic recovery from failures.
 */

import type { AIProvider } from '@/types/ai-provider';
import { AI_PROVIDER_IDS, AI_INTELLIGENCE_RANKING } from '../constants';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface RecoveryContext {
  serviceName: string;
  error: Error;
  failureCount: number;
  lastAttemptTime: number;
  originalProvider?: AIProvider;
  metadata?: Record<string, unknown>;
}

export interface RecoveryResult {
  success: boolean;
  recoveryType: RecoveryType;
  newProvider?: AIProvider;
  response?: unknown;
  message: string;
  retryAfter?: number; // ms to wait before next attempt
}

export type RecoveryType =
  | 'fallback'      // Switch to alternative provider
  | 'retry'         // Retry with same provider
  | 'degrade'       // Return cached/degraded response
  | 'abort'         // Give up, no recovery possible
  | 'wait';         // Wait and retry later

export interface RecoveryStrategy {
  name: string;
  priority: number; // Lower = higher priority (try first)
  canHandle(context: RecoveryContext): boolean;
  attempt(context: RecoveryContext, action: () => Promise<unknown>): Promise<RecoveryResult>;
}

export interface RecoveryStrategyConfig {
  maxRetries?: number;
  retryDelayMs?: number;
  exponentialBackoff?: boolean;
  fallbackProviders?: AIProvider[];
  cacheEnabled?: boolean;
  cacheTTLMs?: number;
}

// ============================================================================
// Provider Fallback Strategy
// ============================================================================

/**
 * Switches to an alternative AI provider when the primary fails.
 * Uses intelligence ranking to select the best available alternative.
 */
export class ProviderFallbackStrategy implements RecoveryStrategy {
  name = 'ProviderFallback';
  priority = 1; // High priority - try first

  private excludedProviders: Set<AIProvider> = new Set();
  private fallbackOrder: AIProvider[];

  constructor(private config: RecoveryStrategyConfig = {}) {
    // Build fallback order based on intelligence ranking
    this.fallbackOrder = this.config.fallbackProviders || this.buildFallbackOrder();
  }

  private buildFallbackOrder(): AIProvider[] {
    return [...AI_PROVIDER_IDS].sort((a, b) => {
      const rankA = AI_INTELLIGENCE_RANKING[a] || 50;
      const rankB = AI_INTELLIGENCE_RANKING[b] || 50;
      return rankB - rankA; // Higher rank = higher priority
    });
  }

  canHandle(context: RecoveryContext): boolean {
    // Can handle if there's an original provider and alternatives exist
    if (!context.originalProvider) return false;

    // Check if we have at least one alternative
    const alternatives = this.getAlternatives(context.originalProvider);
    return alternatives.length > 0;
  }

  private getAlternatives(failedProvider: AIProvider): AIProvider[] {
    return this.fallbackOrder.filter(p =>
      p !== failedProvider && !this.excludedProviders.has(p)
    );
  }

  async attempt(
    context: RecoveryContext,
    action: () => Promise<unknown>
  ): Promise<RecoveryResult> {
    if (!context.originalProvider) {
      return {
        success: false,
        recoveryType: 'abort',
        message: 'No original provider specified',
      };
    }

    const alternatives = this.getAlternatives(context.originalProvider);

    for (const provider of alternatives) {
      try {
        // Execute the action with the new provider
        // Note: The action should be provider-aware via context/closure
        const response = await action();

        return {
          success: true,
          recoveryType: 'fallback',
          newProvider: provider,
          response,
          message: `Recovered using fallback provider: ${provider}`,
        };
      } catch (error) {
        // Mark this provider as failed for this session
        this.excludedProviders.add(provider);
        continue;
      }
    }

    return {
      success: false,
      recoveryType: 'abort',
      message: 'All fallback providers exhausted',
    };
  }

  /**
   * Reset excluded providers (call after successful recovery or timeout)
   */
  resetExclusions(): void {
    this.excludedProviders.clear();
  }
}

// ============================================================================
// Auto Retry Strategy
// ============================================================================

/**
 * Retries the same operation with exponential backoff.
 * Good for transient failures like rate limits or network issues.
 */
export class AutoRetryStrategy implements RecoveryStrategy {
  name = 'AutoRetry';
  priority = 2; // Medium priority - try after fallback

  private retryCount = 0;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly useExponentialBackoff: boolean;

  constructor(private config: RecoveryStrategyConfig = {}) {
    this.maxRetries = config.maxRetries ?? 3;
    this.baseDelayMs = config.retryDelayMs ?? 1000;
    this.useExponentialBackoff = config.exponentialBackoff ?? true;
  }

  canHandle(context: RecoveryContext): boolean {
    // Can retry if we haven't exceeded max retries
    if (context.failureCount > this.maxRetries) return false;

    // Check if error is retryable
    return this.isRetryableError(context.error);
  }

  private isRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase();

    // Retryable conditions
    const retryablePatterns = [
      'rate limit',
      'too many requests',
      '429',
      'timeout',
      'econnreset',
      'econnrefused',
      'network',
      'temporarily unavailable',
      'service unavailable',
      '503',
      '502',
      'bad gateway',
      'overloaded',
    ];

    return retryablePatterns.some(pattern => message.includes(pattern));
  }

  private calculateDelay(): number {
    if (this.useExponentialBackoff) {
      // Exponential backoff with jitter
      const exponentialDelay = this.baseDelayMs * Math.pow(2, this.retryCount);
      const jitter = Math.random() * 0.3 * exponentialDelay; // 30% jitter
      return Math.min(exponentialDelay + jitter, 60000); // Max 60s
    }
    return this.baseDelayMs;
  }

  async attempt(
    context: RecoveryContext,
    action: () => Promise<unknown>
  ): Promise<RecoveryResult> {
    this.retryCount = context.failureCount;

    if (this.retryCount >= this.maxRetries) {
      return {
        success: false,
        recoveryType: 'abort',
        message: `Max retries (${this.maxRetries}) exceeded`,
      };
    }

    const delay = this.calculateDelay();

    // Wait before retry
    await new Promise(resolve => setTimeout(resolve, delay));

    try {
      const response = await action();
      this.reset();

      return {
        success: true,
        recoveryType: 'retry',
        response,
        message: `Recovered after ${this.retryCount + 1} retries`,
      };
    } catch (error) {
      return {
        success: false,
        recoveryType: 'wait',
        retryAfter: this.calculateDelay(),
        message: `Retry ${this.retryCount + 1} failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  reset(): void {
    this.retryCount = 0;
  }
}

// ============================================================================
// Graceful Degradation Strategy
// ============================================================================

/**
 * Returns cached or degraded responses when all else fails.
 * Maintains service availability with reduced functionality.
 */
export class GracefulDegradationStrategy implements RecoveryStrategy {
  name = 'GracefulDegradation';
  priority = 3; // Lower priority - last resort before abort

  private cache: Map<string, { value: unknown; timestamp: number }> = new Map();
  private readonly cacheTTLMs: number;
  private readonly cacheEnabled: boolean;

  constructor(private config: RecoveryStrategyConfig = {}) {
    this.cacheEnabled = config.cacheEnabled ?? true;
    this.cacheTTLMs = config.cacheTTLMs ?? 300000; // 5 minutes default
  }

  canHandle(context: RecoveryContext): boolean {
    // Can always attempt degradation as last resort
    return true;
  }

  /**
   * Store a successful response for later degraded use
   */
  cacheResponse(key: string, value: unknown): void {
    if (!this.cacheEnabled) return;

    this.cache.set(key, {
      value,
      timestamp: Date.now(),
    });

    // Clean old entries
    this.cleanCache();
  }

  private cleanCache(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.cacheTTLMs) {
        this.cache.delete(key);
      }
    }
  }

  private getCachedResponse(key: string): unknown | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > this.cacheTTLMs) {
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  async attempt(
    context: RecoveryContext,
    _action: () => Promise<unknown>
  ): Promise<RecoveryResult> {
    // Try to get cached response
    const cacheKey = `${context.serviceName}:${context.originalProvider || 'default'}`;
    const cachedResponse = this.getCachedResponse(cacheKey);

    if (cachedResponse) {
      return {
        success: true,
        recoveryType: 'degrade',
        response: cachedResponse,
        message: 'Returned cached response (degraded mode)',
      };
    }

    // No cache available - return graceful error
    return {
      success: false,
      recoveryType: 'degrade',
      response: this.createDegradedResponse(context),
      message: 'Service unavailable - returned degraded response',
    };
  }

  private createDegradedResponse(context: RecoveryContext): unknown {
    return {
      status: 'degraded',
      message: `Service "${context.serviceName}" is temporarily unavailable. Please try again later.`,
      error: context.error.message,
      timestamp: Date.now(),
    };
  }

  clearCache(): void {
    this.cache.clear();
  }
}

// ============================================================================
// Rate Limit Aware Strategy
// ============================================================================

/**
 * Handles rate limit errors by respecting Retry-After headers
 * and implementing smart waiting strategies.
 */
export class RateLimitStrategy implements RecoveryStrategy {
  name = 'RateLimitAware';
  priority = 0; // Highest priority for rate limit errors

  private rateLimitState: Map<string, { resetTime: number; remaining: number }> = new Map();

  canHandle(context: RecoveryContext): boolean {
    const message = context.error.message.toLowerCase();
    return (
      message.includes('rate limit') ||
      message.includes('429') ||
      message.includes('too many requests') ||
      message.includes('quota')
    );
  }

  /**
   * Update rate limit state from response headers or error
   */
  updateRateLimitState(
    serviceName: string,
    resetTime: number,
    remaining: number = 0
  ): void {
    this.rateLimitState.set(serviceName, { resetTime, remaining });
  }

  private getWaitTime(context: RecoveryContext): number {
    const state = this.rateLimitState.get(context.serviceName);

    if (state && state.resetTime > Date.now()) {
      return state.resetTime - Date.now();
    }

    // Extract wait time from error message if available
    const match = context.error.message.match(/retry.?after[:\s]*(\d+)/i);
    if (match) {
      const seconds = parseInt(match[1], 10);
      return seconds * 1000;
    }

    // Default wait time
    return 60000; // 1 minute
  }

  async attempt(
    context: RecoveryContext,
    action: () => Promise<unknown>
  ): Promise<RecoveryResult> {
    const waitTime = this.getWaitTime(context);

    // If wait time is too long, abort
    if (waitTime > 300000) { // 5 minutes
      return {
        success: false,
        recoveryType: 'abort',
        retryAfter: waitTime,
        message: `Rate limit wait time too long: ${Math.ceil(waitTime / 1000)}s`,
      };
    }

    // Wait for rate limit to reset
    await new Promise(resolve => setTimeout(resolve, waitTime));

    try {
      const response = await action();
      return {
        success: true,
        recoveryType: 'wait',
        response,
        message: `Recovered after waiting ${Math.ceil(waitTime / 1000)}s for rate limit`,
      };
    } catch (error) {
      return {
        success: false,
        recoveryType: 'wait',
        retryAfter: this.getWaitTime({ ...context, error: error as Error }),
        message: `Still rate limited after wait: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }
}

// ============================================================================
// Strategy Registry
// ============================================================================

/**
 * Registry of all available recovery strategies.
 * Sorted by priority (lower = higher priority).
 */
export function createDefaultStrategies(config?: RecoveryStrategyConfig): RecoveryStrategy[] {
  return [
    new RateLimitStrategy(),
    new ProviderFallbackStrategy(config),
    new AutoRetryStrategy(config),
    new GracefulDegradationStrategy(config),
  ].sort((a, b) => a.priority - b.priority);
}

export type { RecoveryStrategy as IRecoveryStrategy };
