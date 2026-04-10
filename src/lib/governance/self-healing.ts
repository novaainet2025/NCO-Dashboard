/**
 * Self-Healing System for NCO
 *
 * Extends Circuit Breaker with automatic recovery capabilities.
 * When services fail, the SelfHealer attempts recovery using
 * multiple strategies before giving up.
 *
 * Recovery Priority:
 * 1. Rate Limit Aware - Wait for rate limits to reset
 * 2. Provider Fallback - Switch to alternative AI provider
 * 3. Auto Retry - Retry with exponential backoff
 * 4. Graceful Degradation - Return cached/degraded response
 */

import type { AIProvider } from '@/types/ai-provider';
import {
  circuitBreakerManager,
  CircuitState,
  type CircuitBreakerConfig,
} from './circuit-breaker';
import {
  createDefaultStrategies,
  type RecoveryStrategy,
  type RecoveryContext,
  type RecoveryResult,
  type RecoveryStrategyConfig,
  type RecoveryType,
  GracefulDegradationStrategy,
} from './recovery-strategies';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface SelfHealerConfig extends RecoveryStrategyConfig {
  circuitBreakerConfig?: Partial<CircuitBreakerConfig>;
  strategies?: RecoveryStrategy[];
  onRecoveryAttempt?: (context: RecoveryContext, strategy: string) => void;
  onRecoverySuccess?: (result: RecoveryResult) => void;
  onRecoveryFailure?: (context: RecoveryContext, reason: string) => void;
}

export interface SelfHealerStats {
  totalAttempts: number;
  successfulRecoveries: number;
  failedRecoveries: number;
  recoveryTypeBreakdown: Record<RecoveryType, number>;
  lastRecoveryTime?: number;
  averageRecoveryTimeMs?: number;
}

export interface ExecuteOptions {
  provider?: AIProvider;
  serviceName?: string;
  skipRecovery?: boolean;
  timeout?: number;
}

// ============================================================================
// SelfHealer Class
// ============================================================================

class SelfHealerInstance {
  private strategies: RecoveryStrategy[];
  private stats: SelfHealerStats = {
    totalAttempts: 0,
    successfulRecoveries: 0,
    failedRecoveries: 0,
    recoveryTypeBreakdown: {
      fallback: 0,
      retry: 0,
      degrade: 0,
      abort: 0,
      wait: 0,
    },
  };
  private recoveryTimes: number[] = [];
  private degradationStrategy: GracefulDegradationStrategy;

  constructor(private config: SelfHealerConfig = {}) {
    this.strategies = config.strategies || createDefaultStrategies(config);
    this.degradationStrategy =
      (this.strategies.find(s => s.name === 'GracefulDegradation') as GracefulDegradationStrategy) ||
      new GracefulDegradationStrategy(config);
  }

  /**
   * Execute an action with self-healing capabilities
   */
  async execute<T>(
    action: () => Promise<T>,
    options: ExecuteOptions = {}
  ): Promise<T> {
    const serviceName = options.serviceName || 'default';
    const startTime = Date.now();

    try {
      // First, try through circuit breaker
      const result = await circuitBreakerManager.execute(
        serviceName,
        action,
        this.config.circuitBreakerConfig
      );

      // Cache successful response for potential degradation later
      this.degradationStrategy.cacheResponse(
        `${serviceName}:${options.provider || 'default'}`,
        result
      );

      return result;
    } catch (error) {
      // If recovery is disabled, rethrow
      if (options.skipRecovery) {
        throw error;
      }

      // Attempt recovery
      const recoveryResult = await this.attemptRecovery(
        error as Error,
        action,
        serviceName,
        options.provider,
        startTime
      );

      if (recoveryResult.success && recoveryResult.response !== undefined) {
        return recoveryResult.response as T;
      }

      // Recovery failed
      throw new Error(
        `Service "${serviceName}" failed and recovery was unsuccessful: ${recoveryResult.message}`
      );
    }
  }

  /**
   * Execute with provider-specific action builder
   * Allows the action to be rebuilt with a different provider during recovery
   */
  async executeWithFallback<T>(
    actionBuilder: (provider: AIProvider) => Promise<T>,
    primaryProvider: AIProvider,
    options: Omit<ExecuteOptions, 'provider'> = {}
  ): Promise<{ result: T; provider: AIProvider }> {
    const serviceName = options.serviceName || `ai:${primaryProvider}`;
    let currentProvider = primaryProvider;
    let failureCount = 0;

    const executeWithProvider = async (provider: AIProvider): Promise<T> => {
      currentProvider = provider;
      return actionBuilder(provider);
    };

    try {
      const result = await circuitBreakerManager.execute(
        serviceName,
        () => executeWithProvider(primaryProvider),
        this.config.circuitBreakerConfig
      );

      return { result, provider: currentProvider };
    } catch (error) {
      // Build recovery context
      const context: RecoveryContext = {
        serviceName,
        error: error as Error,
        failureCount: ++failureCount,
        lastAttemptTime: Date.now(),
        originalProvider: primaryProvider,
      };

      // Find strategies that can handle this
      for (const strategy of this.strategies) {
        if (!strategy.canHandle(context)) continue;

        this.config.onRecoveryAttempt?.(context, strategy.name);
        this.stats.totalAttempts++;

        const recoveryResult = await strategy.attempt(context, async () => {
          // For fallback strategy, this will be called with the new provider
          // For retry strategy, this will retry with the same provider
          if (strategy.name === 'ProviderFallback' && recoveryResult?.newProvider) {
            return executeWithProvider(recoveryResult.newProvider);
          }
          return executeWithProvider(currentProvider);
        });

        if (recoveryResult.success) {
          this.recordRecoverySuccess(recoveryResult);

          if (recoveryResult.newProvider) {
            currentProvider = recoveryResult.newProvider;
          }

          return {
            result: recoveryResult.response as T,
            provider: currentProvider,
          };
        }

        // Update failure count for next strategy
        context.failureCount = ++failureCount;
      }

      // All strategies exhausted
      this.recordRecoveryFailure(context, 'All recovery strategies exhausted');
      throw error;
    }
  }

  /**
   * Attempt recovery using available strategies
   */
  private async attemptRecovery(
    error: Error,
    action: () => Promise<unknown>,
    serviceName: string,
    provider?: AIProvider,
    startTime?: number
  ): Promise<RecoveryResult> {
    const context: RecoveryContext = {
      serviceName,
      error,
      failureCount: 1,
      lastAttemptTime: Date.now(),
      originalProvider: provider,
    };

    // Try each strategy in priority order
    for (const strategy of this.strategies) {
      if (!strategy.canHandle(context)) continue;

      this.config.onRecoveryAttempt?.(context, strategy.name);
      this.stats.totalAttempts++;

      const result = await strategy.attempt(context, action);

      if (result.success) {
        this.recordRecoverySuccess(result, startTime);
        return result;
      }

      // Update context for next strategy
      context.failureCount++;
      context.lastAttemptTime = Date.now();
    }

    // All strategies failed
    const failureResult: RecoveryResult = {
      success: false,
      recoveryType: 'abort',
      message: 'All recovery strategies exhausted',
    };

    this.recordRecoveryFailure(context, 'All recovery strategies exhausted');
    return failureResult;
  }

  /**
   * Record successful recovery
   */
  private recordRecoverySuccess(result: RecoveryResult, startTime?: number): void {
    this.stats.successfulRecoveries++;
    this.stats.recoveryTypeBreakdown[result.recoveryType]++;
    this.stats.lastRecoveryTime = Date.now();

    if (startTime) {
      const recoveryTime = Date.now() - startTime;
      this.recoveryTimes.push(recoveryTime);

      // Keep only last 100 recovery times
      if (this.recoveryTimes.length > 100) {
        this.recoveryTimes.shift();
      }

      this.stats.averageRecoveryTimeMs =
        this.recoveryTimes.reduce((a, b) => a + b, 0) / this.recoveryTimes.length;
    }

    this.config.onRecoverySuccess?.(result);
  }

  /**
   * Record failed recovery
   */
  private recordRecoveryFailure(context: RecoveryContext, reason: string): void {
    this.stats.failedRecoveries++;
    this.stats.recoveryTypeBreakdown['abort']++;
    this.config.onRecoveryFailure?.(context, reason);
  }

  /**
   * Get current statistics
   */
  getStats(): SelfHealerStats {
    return { ...this.stats };
  }

  /**
   * Check if a service is healthy (circuit breaker + recovery perspective)
   */
  isServiceHealthy(serviceName: string): boolean {
    const cbState = circuitBreakerManager.getState(serviceName);

    // Consider healthy if circuit is closed or half-open
    return cbState === null || cbState === CircuitState.CLOSED || cbState === CircuitState.HALF_OPEN;
  }

  /**
   * Get health summary including recovery stats
   */
  getHealthSummary(): {
    circuitBreaker: ReturnType<typeof circuitBreakerManager.getHealthSummary>;
    selfHealing: SelfHealerStats;
    recoveryRate: number;
  } {
    const cbSummary = circuitBreakerManager.getHealthSummary();
    const totalRecoveries = this.stats.successfulRecoveries + this.stats.failedRecoveries;
    const recoveryRate = totalRecoveries > 0
      ? this.stats.successfulRecoveries / totalRecoveries
      : 1;

    return {
      circuitBreaker: cbSummary,
      selfHealing: this.getStats(),
      recoveryRate,
    };
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.stats = {
      totalAttempts: 0,
      successfulRecoveries: 0,
      failedRecoveries: 0,
      recoveryTypeBreakdown: {
        fallback: 0,
        retry: 0,
        degrade: 0,
        abort: 0,
        wait: 0,
      },
    };
    this.recoveryTimes = [];
  }

  /**
   * Add a custom recovery strategy
   */
  addStrategy(strategy: RecoveryStrategy): void {
    this.strategies.push(strategy);
    this.strategies.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Remove a recovery strategy by name
   */
  removeStrategy(name: string): boolean {
    const index = this.strategies.findIndex(s => s.name === name);
    if (index !== -1) {
      this.strategies.splice(index, 1);
      return true;
    }
    return false;
  }
}

// ============================================================================
// Singleton Manager
// ============================================================================

class SelfHealerManager {
  private static instance: SelfHealerManager;
  private healers: Map<string, SelfHealerInstance> = new Map();
  private defaultConfig: SelfHealerConfig = {};

  private constructor() {}

  static getInstance(): SelfHealerManager {
    if (!SelfHealerManager.instance) {
      SelfHealerManager.instance = new SelfHealerManager();
    }
    return SelfHealerManager.instance;
  }

  /**
   * Get or create a SelfHealer instance for a context
   */
  getHealer(context: string = 'default', config?: SelfHealerConfig): SelfHealerInstance {
    if (!this.healers.has(context)) {
      this.healers.set(context, new SelfHealerInstance(config || this.defaultConfig));
    }
    return this.healers.get(context)!;
  }

  /**
   * Execute an action with self-healing
   */
  async execute<T>(
    action: () => Promise<T>,
    options: ExecuteOptions & { context?: string } = {}
  ): Promise<T> {
    const healer = this.getHealer(options.context);
    return healer.execute(action, options);
  }

  /**
   * Execute with provider fallback capability
   */
  async executeWithFallback<T>(
    actionBuilder: (provider: AIProvider) => Promise<T>,
    primaryProvider: AIProvider,
    options: Omit<ExecuteOptions, 'provider'> & { context?: string } = {}
  ): Promise<{ result: T; provider: AIProvider }> {
    const healer = this.getHealer(options.context);
    return healer.executeWithFallback(actionBuilder, primaryProvider, options);
  }

  /**
   * Set default configuration for new healers
   */
  setDefaultConfig(config: SelfHealerConfig): void {
    this.defaultConfig = config;
  }

  /**
   * Get aggregated health summary
   */
  getHealthSummary(): {
    contexts: string[];
    totalRecoveryAttempts: number;
    totalSuccessfulRecoveries: number;
    overallRecoveryRate: number;
    circuitBreakerSummary: ReturnType<typeof circuitBreakerManager.getHealthSummary>;
  } {
    let totalAttempts = 0;
    let totalSuccesses = 0;

    for (const healer of this.healers.values()) {
      const stats = healer.getStats();
      totalAttempts += stats.totalAttempts;
      totalSuccesses += stats.successfulRecoveries;
    }

    return {
      contexts: Array.from(this.healers.keys()),
      totalRecoveryAttempts: totalAttempts,
      totalSuccessfulRecoveries: totalSuccesses,
      overallRecoveryRate: totalAttempts > 0 ? totalSuccesses / totalAttempts : 1,
      circuitBreakerSummary: circuitBreakerManager.getHealthSummary(),
    };
  }

  /**
   * Reset all healers
   */
  resetAll(): void {
    for (const healer of this.healers.values()) {
      healer.resetStats();
    }
    circuitBreakerManager.resetAll();
  }

  /**
   * Clear all healers
   */
  clear(): void {
    this.healers.clear();
  }
}

// ============================================================================
// Exports
// ============================================================================

export const selfHealerManager = SelfHealerManager.getInstance();

// Convenience functions
export async function executeWithSelfHealing<T>(
  action: () => Promise<T>,
  options: ExecuteOptions = {}
): Promise<T> {
  return selfHealerManager.execute(action, options);
}

export async function executeWithProviderFallback<T>(
  actionBuilder: (provider: AIProvider) => Promise<T>,
  primaryProvider: AIProvider,
  options: Omit<ExecuteOptions, 'provider'> = {}
): Promise<{ result: T; provider: AIProvider }> {
  return selfHealerManager.executeWithFallback(actionBuilder, primaryProvider, options);
}

export { SelfHealerInstance, SelfHealerManager };
