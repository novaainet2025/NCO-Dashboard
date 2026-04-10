/**
 * Self-Healing Metrics Collector
 *
 * Collects and aggregates metrics for self-healing system:
 * - Recovery attempt tracking
 * - Provider fallback statistics
 * - Error pattern analysis
 * - Performance metrics
 */

import type { AIProvider } from '../nco-client';

/**
 * Recovery event type
 */
export type RecoveryEventType =
  | 'attempt_started'
  | 'attempt_succeeded'
  | 'attempt_failed'
  | 'fallback_triggered'
  | 'circuit_opened'
  | 'circuit_closed'
  | 'rate_limit_hit'
  | 'timeout';

/**
 * Recovery event
 */
export interface RecoveryEvent {
  id: string;
  type: RecoveryEventType;
  provider: AIProvider;
  timestamp: number;
  durationMs?: number;
  errorCode?: string;
  errorMessage?: string;
  fallbackProvider?: AIProvider;
  metadata?: Record<string, unknown>;
}

/**
 * Provider metrics
 */
export interface ProviderMetrics {
  provider: AIProvider;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  recoveryAttempts: number;
  successfulRecoveries: number;
  averageResponseTimeMs: number;
  p95ResponseTimeMs: number;
  errorRate: number;
  fallbacksTriggered: number;
  lastError?: string;
  lastErrorTime?: number;
  circuitState: 'closed' | 'open' | 'half_open';
}

/**
 * System-wide self-healing metrics
 */
export interface SelfHealingMetrics {
  timestamp: number;
  windowStart: number;
  windowEnd: number;
  totalRecoveryAttempts: number;
  successfulRecoveries: number;
  failedRecoveries: number;
  recoverySuccessRate: number;
  averageRecoveryTimeMs: number;
  providerMetrics: ProviderMetrics[];
  topErrors: Array<{ code: string; count: number; lastOccurred: number }>;
  recentEvents: RecoveryEvent[];
}

/**
 * Metrics aggregation config
 */
export interface MetricsConfig {
  /** Aggregation window in seconds */
  windowSeconds: number;
  /** Max events to keep in memory */
  maxEvents: number;
  /** Max errors to track */
  maxErrorTypes: number;
  /** Flush interval in seconds */
  flushIntervalSeconds: number;
}

const DEFAULT_CONFIG: MetricsConfig = {
  windowSeconds: 300, // 5 minutes
  maxEvents: 1000,
  maxErrorTypes: 50,
  flushIntervalSeconds: 60,
};

/**
 * Self-Healing Metrics Collector
 */
export class SelfHealingMetricsCollector {
  private config: MetricsConfig;
  private events: RecoveryEvent[] = [];
  private providerStats: Map<AIProvider, {
    requests: number;
    successes: number;
    failures: number;
    recoveryAttempts: number;
    recoverySuccesses: number;
    responseTimes: number[];
    fallbacks: number;
    lastError?: string;
    lastErrorTime?: number;
    circuitState: 'closed' | 'open' | 'half_open';
  }> = new Map();
  private errorCounts: Map<string, { count: number; lastOccurred: number }> = new Map();
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private listeners: Set<(metrics: SelfHealingMetrics) => void> = new Set();

  constructor(config: Partial<MetricsConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Start the metrics collector
   */
  start(): void {
    if (this.flushTimer) return;
    this.flushTimer = setInterval(
      () => this.flush(),
      this.config.flushIntervalSeconds * 1000
    );
  }

  /**
   * Stop the metrics collector
   */
  stop(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  /**
   * Record a recovery event
   */
  recordEvent(event: Omit<RecoveryEvent, 'id' | 'timestamp'>): void {
    const fullEvent: RecoveryEvent = {
      ...event,
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      timestamp: Date.now(),
    };

    // Add to events list
    this.events.push(fullEvent);
    if (this.events.length > this.config.maxEvents) {
      this.events.shift();
    }

    // Update provider stats
    this.updateProviderStats(fullEvent);

    // Track error codes
    if (event.errorCode) {
      const errorKey = event.errorCode;
      const existing = this.errorCounts.get(errorKey) || { count: 0, lastOccurred: 0 };
      existing.count++;
      existing.lastOccurred = Date.now();
      this.errorCounts.set(errorKey, existing);

      // Trim error types
      if (this.errorCounts.size > this.config.maxErrorTypes) {
        const entries = Array.from(this.errorCounts.entries())
          .sort((a, b) => b[1].count - a[1].count)
          .slice(0, this.config.maxErrorTypes);
        this.errorCounts = new Map(entries);
      }
    }
  }

  /**
   * Record a request
   */
  recordRequest(provider: AIProvider, success: boolean, responseTimeMs: number): void {
    const stats = this.getOrCreateProviderStats(provider);
    stats.requests++;
    if (success) {
      stats.successes++;
    } else {
      stats.failures++;
    }
    stats.responseTimes.push(responseTimeMs);

    // Keep only last 100 response times
    if (stats.responseTimes.length > 100) {
      stats.responseTimes.shift();
    }
  }

  /**
   * Record a recovery attempt
   */
  recordRecoveryAttempt(
    provider: AIProvider,
    success: boolean,
    durationMs: number,
    errorCode?: string
  ): void {
    const stats = this.getOrCreateProviderStats(provider);
    stats.recoveryAttempts++;
    if (success) {
      stats.recoverySuccesses++;
    }

    this.recordEvent({
      type: success ? 'attempt_succeeded' : 'attempt_failed',
      provider,
      durationMs,
      errorCode,
    });
  }

  /**
   * Record a fallback
   */
  recordFallback(
    fromProvider: AIProvider,
    toProvider: AIProvider,
    reason: string
  ): void {
    const stats = this.getOrCreateProviderStats(fromProvider);
    stats.fallbacks++;

    this.recordEvent({
      type: 'fallback_triggered',
      provider: fromProvider,
      fallbackProvider: toProvider,
      errorMessage: reason,
    });
  }

  /**
   * Update circuit breaker state
   */
  updateCircuitState(provider: AIProvider, state: 'closed' | 'open' | 'half_open'): void {
    const stats = this.getOrCreateProviderStats(provider);
    const previousState = stats.circuitState;
    stats.circuitState = state;

    if (state !== previousState) {
      this.recordEvent({
        type: state === 'open' ? 'circuit_opened' : 'circuit_closed',
        provider,
        metadata: { previousState },
      });
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): SelfHealingMetrics {
    const now = Date.now();
    const windowStart = now - this.config.windowSeconds * 1000;

    // Filter events in window
    const windowEvents = this.events.filter((e) => e.timestamp >= windowStart);

    // Calculate aggregates
    const recoveryAttempts = windowEvents.filter(
      (e) => e.type === 'attempt_started' || e.type === 'attempt_succeeded' || e.type === 'attempt_failed'
    ).length;
    const successfulRecoveries = windowEvents.filter((e) => e.type === 'attempt_succeeded').length;
    const failedRecoveries = windowEvents.filter((e) => e.type === 'attempt_failed').length;

    const recoveryTimes = windowEvents
      .filter((e) => e.durationMs !== undefined)
      .map((e) => e.durationMs!);
    const averageRecoveryTime = recoveryTimes.length > 0
      ? recoveryTimes.reduce((a, b) => a + b, 0) / recoveryTimes.length
      : 0;

    // Build provider metrics
    const providerMetrics: ProviderMetrics[] = [];
    for (const [provider, stats] of this.providerStats) {
      const avgResponseTime = stats.responseTimes.length > 0
        ? stats.responseTimes.reduce((a, b) => a + b, 0) / stats.responseTimes.length
        : 0;

      const sortedTimes = [...stats.responseTimes].sort((a, b) => a - b);
      const p95Index = Math.floor(sortedTimes.length * 0.95);
      const p95ResponseTime = sortedTimes[p95Index] || 0;

      providerMetrics.push({
        provider,
        totalRequests: stats.requests,
        successfulRequests: stats.successes,
        failedRequests: stats.failures,
        recoveryAttempts: stats.recoveryAttempts,
        successfulRecoveries: stats.recoverySuccesses,
        averageResponseTimeMs: avgResponseTime,
        p95ResponseTimeMs: p95ResponseTime,
        errorRate: stats.requests > 0 ? stats.failures / stats.requests : 0,
        fallbacksTriggered: stats.fallbacks,
        lastError: stats.lastError,
        lastErrorTime: stats.lastErrorTime,
        circuitState: stats.circuitState,
      });
    }

    // Top errors
    const topErrors = Array.from(this.errorCounts.entries())
      .map(([code, data]) => ({ code, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      timestamp: now,
      windowStart,
      windowEnd: now,
      totalRecoveryAttempts: recoveryAttempts,
      successfulRecoveries,
      failedRecoveries,
      recoverySuccessRate: recoveryAttempts > 0 ? successfulRecoveries / recoveryAttempts : 0,
      averageRecoveryTimeMs: averageRecoveryTime,
      providerMetrics,
      topErrors,
      recentEvents: windowEvents.slice(-50),
    };
  }

  /**
   * Add metrics listener
   */
  onMetrics(listener: (metrics: SelfHealingMetrics) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Flush metrics and notify listeners
   */
  private flush(): void {
    const metrics = this.getMetrics();
    for (const listener of this.listeners) {
      try {
        listener(metrics);
      } catch {
        // Ignore listener errors
      }
    }

    // Send to backend
    this.sendToBackend(metrics).catch(() => {
      // Ignore send errors
    });
  }

  /**
   * Send metrics to backend
   */
  private async sendToBackend(metrics: SelfHealingMetrics): Promise<void> {
    await fetch('/api/self-healing/metrics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metrics),
    });
  }

  /**
   * Update provider stats from event
   */
  private updateProviderStats(event: RecoveryEvent): void {
    const stats = this.getOrCreateProviderStats(event.provider);

    switch (event.type) {
      case 'attempt_started':
        stats.recoveryAttempts++;
        break;
      case 'attempt_succeeded':
        stats.recoverySuccesses++;
        break;
      case 'attempt_failed':
        stats.lastError = event.errorMessage || event.errorCode;
        stats.lastErrorTime = event.timestamp;
        break;
      case 'fallback_triggered':
        stats.fallbacks++;
        break;
      case 'circuit_opened':
        stats.circuitState = 'open';
        break;
      case 'circuit_closed':
        stats.circuitState = 'closed';
        break;
    }
  }

  /**
   * Get or create provider stats
   */
  private getOrCreateProviderStats(provider: AIProvider) {
    if (!this.providerStats.has(provider)) {
      this.providerStats.set(provider, {
        requests: 0,
        successes: 0,
        failures: 0,
        recoveryAttempts: 0,
        recoverySuccesses: 0,
        responseTimes: [],
        fallbacks: 0,
        circuitState: 'closed',
      });
    }
    return this.providerStats.get(provider)!;
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.events = [];
    this.providerStats.clear();
    this.errorCounts.clear();
  }
}

// Singleton instance
let metricsCollector: SelfHealingMetricsCollector | null = null;

/**
 * Get the global metrics collector
 */
export function getMetricsCollector(): SelfHealingMetricsCollector {
  if (!metricsCollector) {
    metricsCollector = new SelfHealingMetricsCollector();
    metricsCollector.start();
  }
  return metricsCollector;
}

/**
 * Create a new metrics collector
 */
export function createMetricsCollector(
  config?: Partial<MetricsConfig>
): SelfHealingMetricsCollector {
  return new SelfHealingMetricsCollector(config);
}
