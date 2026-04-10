/// <reference lib="dom" />
/**
import { Check } from 'lucide-react';

 * AI Provider Health Monitoring System
 *
 * Comprehensive health check manager for tracking AI provider status,
 * response times, uptime, and overall health scores.
 *
 * Features:
 * - Real-time health checks with configurable intervals
 * - Response time tracking (avg, p95, p99)
 * - Uptime percentage calculation
 * - Health score (0-100) based on multiple metrics
 * - Auto-detect degraded performance
 * - Historical health data storage
 * - Alert threshold configuration
 *
 * @module lib/health-monitor
 * @version 1.0.0
 */

import type { AIProvider } from './nco-client';
import { issueLogger } from './issue-logger';
import { metricsCollector, METRIC_NAMES } from './telemetry/metrics';

import { logger } from './logger';
// Use absolute base for server-side fetches to avoid "Invalid URL" in Node
const NCO_API_BASE =
  (typeof process !== 'undefined' && (process.env.VITE_NCO_API_URL || process.env.NCO_API_URL)) ||
  'http://localhost:6200';

const apiUrl = (path: string) => new URL(path, NCO_API_BASE).toString();

/**
 * Health status types
 */
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

/**
 * Individual provider health information
 */
export interface ProviderHealth {
  provider: AIProvider;
  status: HealthStatus;
  score: number; // 0-100
  responseTimeMs: number;
  uptime: number; // percentage 0-100
  lastCheck: Date;
  lastSuccess: Date | null;
  lastFailure: Date | null;
  consecutiveFailures: number;
  totalChecks: number;
  successfulChecks: number;
  failedChecks: number;
}

/**
 * Detailed response time metrics
 */
export interface ResponseTimeMetrics {
  avg: number;
  min: number;
  max: number;
  p50: number; // median
  p95: number;
  p99: number;
  samples: number;
}

/**
 * Historical health data point
 */
export interface HealthDataPoint {
  timestamp: Date;
  status: HealthStatus;
  score: number;
  responseTimeMs: number;
  success: boolean;
}

/**
 * Health check configuration
 */
export interface HealthCheckConfig {
  checkInterval: number; // ms
  timeout: number; // ms
  maxHistoryHours: number; // hours
  degradedThreshold: number; // score below this is degraded
  unhealthyThreshold: number; // score below this is unhealthy
  consecutiveFailureThreshold: number; // failures before marking unhealthy
  uptimeWindowHours: number; // hours to calculate uptime
}

/**
 * Alert threshold configuration
 */
export interface AlertThresholds {
  responseTimeMs: number; // alert if response time exceeds this
  uptimePercent: number; // alert if uptime drops below this
  healthScore: number; // alert if score drops below this
  consecutiveFailures: number; // alert after this many failures
}

/**
 * Health check result from NCO API
 */
interface NCOHealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  version: string;
  redis?: {
    status: 'connected' | 'disconnected';
    latency?: number;
  };
  workers?: Array<{
    ai: AIProvider;
    status: 'online' | 'offline';
    queueSize?: number;
  }>;
}

/**
 * Daemon status response from NCO API
 */
interface NCODaemonResponse {
  daemons: Array<{
    id: string;
    name: string;
    displayName: string;
    status: 'online' | 'offline' | 'error';
    pid?: number | null;
    uptime?: number | null;
    memory?: number;
    cpu?: number;
    restarts?: number;
    version?: string;
    tasks?: {
      completed: number;
      failed: number;
      active: number;
      waiting: number;
    };
    queueSize?: number;
  }>;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: HealthCheckConfig = {
  checkInterval: 30000, // 30 seconds
  timeout: 5000, // 5 seconds
  maxHistoryHours: 24, // 24 hours
  degradedThreshold: 70, // score < 70 is degraded
  unhealthyThreshold: 40, // score < 40 is unhealthy
  consecutiveFailureThreshold: 3, // 3 failures = unhealthy
  uptimeWindowHours: 1, // calculate uptime over last hour
};

/**
 * Default alert thresholds
 */
const DEFAULT_ALERT_THRESHOLDS: AlertThresholds = {
  responseTimeMs: 3000, // alert if response > 3s
  uptimePercent: 90, // alert if uptime < 90%
  healthScore: 60, // alert if score < 60
  consecutiveFailures: 3, // alert after 3 failures
};

/**
 * System-wide health state (includes NCO Gateway, Redis, all providers)
 */
export interface SystemHealthState {
  timestamp: number;
  ncoGateway: {
    status: 'healthy' | 'degraded' | 'unhealthy';
    version: string;
    responseTimeMs: number;
  };
  redis: {
    status: 'connected' | 'disconnected';
    latency?: number;
  };
  providers: Map<AIProvider, ProviderHealth>;
  overallScore: number;
  overallStatus: 'healthy' | 'degraded' | 'unhealthy';
}

/**
 * Health Monitor Class
 *
 * Manages health checks for all AI providers, tracks metrics,
 * and provides historical data.
 *
 * SINGLE SOURCE OF TRUTH for all health monitoring - uses Observer pattern
 * to broadcast updates to multiple consumers (plugins, components, etc.)
 */
export class HealthMonitor {
  private static instance: HealthMonitor | null = null;
  private config: HealthCheckConfig;
  private alertThresholds: AlertThresholds;
  private healthData: Map<AIProvider, ProviderHealth>;
  private historyData: Map<AIProvider, HealthDataPoint[]>;
  private responseTimeSamples: Map<AIProvider, number[]>;
  private intervalId: NodeJS.Timeout | null = null;
  private listeners: Set<(provider: AIProvider, health: ProviderHealth) => void> = new Set();
  private systemListeners: Set<(state: SystemHealthState) => void> = new Set();
  private currentSystemState: SystemHealthState | null = null;
  private lastErrorLog: number | null = null;

  constructor(
    config: Partial<HealthCheckConfig> = {},
    alertThresholds: Partial<AlertThresholds> = {}
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.alertThresholds = { ...DEFAULT_ALERT_THRESHOLDS, ...alertThresholds };
    this.healthData = new Map();
    this.historyData = new Map();
    this.responseTimeSamples = new Map();

    // Initialize health data for all providers
    this.initializeProviders();
  }

  /**
   * Get singleton instance (for shared access across plugins)
   */
  static getInstance(
    config?: Partial<HealthCheckConfig>,
    alertThresholds?: Partial<AlertThresholds>
  ): HealthMonitor {
    if (!HealthMonitor.instance) {
      HealthMonitor.instance = new HealthMonitor(config, alertThresholds);
    }
    return HealthMonitor.instance;
  }

  /**
   * Initialize health data for all AI providers
   */
  private initializeProviders(): void {
    const providers: AIProvider[] = [
      'gemini',
      'gemini-api',
      'codex',
      'ollama',
      'claude-code',
      'copilot',
      'cursor-agent',
      'aider',
      'opencode',
    ];

    providers.forEach((provider) => {
      this.healthData.set(provider, {
        provider,
        status: 'healthy', // Start as healthy, will update on actual check
        score: 85, // Start with healthy score
        responseTimeMs: 0,
        uptime: 100,
        lastCheck: new Date(),
        lastSuccess: null,
        lastFailure: null,
        consecutiveFailures: 0,
        totalChecks: 0,
        successfulChecks: 0,
        failedChecks: 0,
      });
      this.historyData.set(provider, []);
      this.responseTimeSamples.set(provider, []);
    });
  }

  /**
   * Check if the health monitor is running
   */
  isRunning(): boolean {
    return this.intervalId !== null;
  }

  /**
   * Start automatic health monitoring (SINGLE POLLING LOOP)
   */
  start(): void {
    if (this.intervalId) {
      // [REMOVED] logger.warn('[HealthMonitor] Already running');
      return;
    }

    // [REMOVED] logger.info('[HealthMonitor] Starting health checks (single polling loop)');

    // Run initial system check
    this.checkSystemHealth();

    // Schedule periodic system checks (30 seconds - SINGLE SOURCE)
    this.intervalId = setInterval(() => {
      this.checkSystemHealth();
    }, this.config.checkInterval);
  }

  /**
   * Stop automatic health monitoring
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      // [REMOVED] logger.info('[HealthMonitor] Stopped health checks');
    }
  }

  /**
   * Check health of all providers
   */
  async checkAllProviders(): Promise<void> {
    const providers = Array.from(this.healthData.keys());
    await Promise.all(providers.map((provider) => this.checkHealth(provider)));
  }

  /**
   * Comprehensive system health check (NCO Gateway + Redis + All Providers)
   * This is the SINGLE POLLING POINT for all health data
   */
  async checkSystemHealth(): Promise<SystemHealthState> {
    const startTime = Date.now();

    try {
      // Fetch NCO health endpoint (single API call)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      const healthRes = await fetch(apiUrl('/api/health'), {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const healthData: NCOHealthResponse = await healthRes.json();
      const ncoResponseTime = Date.now() - startTime;

      // OTel: Record gateway request duration
      metricsCollector.record(METRIC_NAMES.AI_REQUEST_DURATION, ncoResponseTime);

      // Fetch daemon status (single API call)
      const daemonRes = await fetch(apiUrl('/api/daemons'));
      const daemonData: NCODaemonResponse = await daemonRes.json();

      // Update each provider's health based on daemon status
      const providers = Array.from(this.healthData.keys());
      for (const provider of providers) {
        const daemonInfo = daemonData.daemons?.find((d) => d.id === provider);
        const isOnline = daemonInfo?.status === 'online';
        const isSuccess = healthRes.ok && isOnline;
        const responseTime = ncoResponseTime;

        // Update metrics
        this.updateHealthMetrics(provider, responseTime, isSuccess);
        this.addHistoryPoint(provider, responseTime, isSuccess);

        // Calculate health score and status
        const health = this.healthData.get(provider)!;
        const score = this.calculateHealthScore(health, responseTime);
        const status = this.determineStatus(score, health.consecutiveFailures);
        const uptime = this.calculateUptime(provider);

        // Update health data
        const updatedHealth: ProviderHealth = {
          ...health,
          status,
          score,
          responseTimeMs: responseTime,
          uptime,
          lastCheck: new Date(),
          lastSuccess: isSuccess ? new Date() : health.lastSuccess,
          lastFailure: isSuccess ? health.lastFailure : new Date(),
        };

        this.healthData.set(provider, updatedHealth);
        this.checkAlerts(provider, updatedHealth);
        this.notifyListeners(provider, updatedHealth);
      }

      // Record per-provider health scores to metrics
      for (const [provider, health] of this.healthData) {
        metricsCollector.gauge(METRIC_NAMES.AI_HEALTH_SCORE, health.score, { provider });
      }

      // Calculate overall system score
      const providerScores = Array.from(this.healthData.values()).map((p) => p.score);
      const overallScore =
        providerScores.length > 0
          ? Math.round(providerScores.reduce((sum, s) => sum + s, 0) / providerScores.length)
          : 100;

      // Determine overall status
      let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
      if (overallScore < 40) overallStatus = 'unhealthy';
      else if (overallScore < 70) overallStatus = 'degraded';

      // Build system state
      const systemState: SystemHealthState = {
        timestamp: Date.now(),
        ncoGateway: {
          status: healthData.status || 'unhealthy',
          version: healthData.version || 'unknown',
          responseTimeMs: ncoResponseTime,
        },
        redis: {
          status: healthData.redis?.status || 'disconnected',
          latency: healthData.redis?.latency,
        },
        providers: new Map(this.healthData),
        overallScore,
        overallStatus,
      };

      this.currentSystemState = systemState;

      // OTel: Record overall system score
      metricsCollector.gauge(METRIC_NAMES.SYSTEM_OVERALL_SCORE, overallScore);

      // Notify system listeners
      this.notifySystemListeners(systemState);

      return systemState;
    } catch (error) {
      // Log error for debugging (only once per minute to avoid spam)
      const now = Date.now();
      if (!this.lastErrorLog || now - this.lastErrorLog > 60000) {
        logger.warn('[HealthMonitor] System health check failed:', (error as Error).message || error);
        this.lastErrorLog = now;
      }

      // Return degraded state on error - but keep existing provider data if available
      const existingProviders = this.healthData.size > 0 ? new Map(this.healthData) : new Map();

      // If we have existing data, calculate score from it instead of returning 0
      const providerScores = Array.from(existingProviders.values()).map((p) => p.score);
      const overallScore = providerScores.length > 0
        ? Math.round(providerScores.reduce((sum, s) => sum + s, 0) / providerScores.length)
        : 50; // Default to degraded instead of 0

      const degradedState: SystemHealthState = {
        timestamp: Date.now(),
        ncoGateway: {
          status: 'degraded',
          version: 'unknown',
          responseTimeMs: Date.now() - startTime,
        },
        redis: {
          status: 'disconnected',
        },
        providers: existingProviders,
        overallScore,
        overallStatus: overallScore >= 70 ? 'healthy' : overallScore >= 40 ? 'degraded' : 'unhealthy',
      };

      this.currentSystemState = degradedState;
      this.notifySystemListeners(degradedState);

      return degradedState;
    }
  }

  /**
   * Check health of a specific provider
   */
  async checkHealth(provider: AIProvider): Promise<ProviderHealth> {
    const startTime = Date.now();
    const currentHealth = this.healthData.get(provider)!;

    try {
      // Ping NCO Gateway health endpoint
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      const healthRes = await fetch(apiUrl('/api/health'), {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const healthData: NCOHealthResponse = await healthRes.json();
      const responseTime = Date.now() - startTime;

      // Check daemon status for this specific provider
      const daemonRes = await fetch(apiUrl('/api/daemons'));
      const daemonData: NCODaemonResponse = await daemonRes.json();

      const daemonInfo = daemonData.daemons?.find((d) => d.id === provider);
      const isOnline = daemonInfo?.status === 'online';

      // Determine success based on multiple factors
      const isSuccess = healthRes.ok && isOnline;

      // Update metrics
      this.updateHealthMetrics(provider, responseTime, isSuccess);

      // Record history
      this.addHistoryPoint(provider, responseTime, isSuccess);

      // Calculate health score
      const health = this.healthData.get(provider)!;
      const score = this.calculateHealthScore(health, responseTime);
      const status = this.determineStatus(score, health.consecutiveFailures);
      const uptime = this.calculateUptime(provider);

      // Update health data
      const updatedHealth: ProviderHealth = {
        ...health,
        status,
        score,
        responseTimeMs: responseTime,
        uptime,
        lastCheck: new Date(),
        lastSuccess: isSuccess ? new Date() : health.lastSuccess,
        lastFailure: isSuccess ? health.lastFailure : new Date(),
      };

      this.healthData.set(provider, updatedHealth);

      // Check alert thresholds
      this.checkAlerts(provider, updatedHealth);

      // Notify listeners
      this.notifyListeners(provider, updatedHealth);

      return updatedHealth;
    } catch (error) {
      // Handle timeout or network error
      const responseTime = Date.now() - startTime;
      this.updateHealthMetrics(provider, responseTime, false);
      this.addHistoryPoint(provider, responseTime, false);

      const health = this.healthData.get(provider)!;
      const score = this.calculateHealthScore(health, responseTime);
      const status = this.determineStatus(score, health.consecutiveFailures);
      const uptime = this.calculateUptime(provider);

      const updatedHealth: ProviderHealth = {
        ...health,
        status,
        score,
        responseTimeMs: responseTime,
        uptime,
        lastCheck: new Date(),
        lastFailure: new Date(),
      };

      this.healthData.set(provider, updatedHealth);

      // Log critical failure
      if (health.consecutiveFailures >= this.config.consecutiveFailureThreshold) {
        issueLogger.logCritical(
          `${provider} health check failed`,
          `${health.consecutiveFailures} consecutive failures. Error: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }

      this.notifyListeners(provider, updatedHealth);

      return updatedHealth;
    }
  }

  /**
   * Update health metrics for a provider
   */
  private updateHealthMetrics(provider: AIProvider, responseTime: number, success: boolean): void {
    const health = this.healthData.get(provider)!;

    health.totalChecks += 1;

    if (success) {
      health.successfulChecks += 1;
      health.consecutiveFailures = 0;
    } else {
      health.failedChecks += 1;
      health.consecutiveFailures += 1;
    }

    // Update response time samples (keep last 100)
    const samples = this.responseTimeSamples.get(provider)!;
    samples.push(responseTime);
    if (samples.length > 100) {
      samples.shift();
    }
  }

  /**
   * Add a history data point
   */
  private addHistoryPoint(provider: AIProvider, responseTime: number, success: boolean): void {
    const history = this.historyData.get(provider)!;
    const health = this.healthData.get(provider)!;

    const dataPoint: HealthDataPoint = {
      timestamp: new Date(),
      status: this.determineStatus(health.score, health.consecutiveFailures),
      score: health.score,
      responseTimeMs: responseTime,
      success,
    };

    history.push(dataPoint);

    // Remove old data points (beyond maxHistoryHours)
    const cutoffTime = Date.now() - this.config.maxHistoryHours * 60 * 60 * 1000;
    const filteredHistory = history.filter((point) => point.timestamp.getTime() > cutoffTime);
    this.historyData.set(provider, filteredHistory);
  }

  /**
   * Calculate health score (0-100) based on multiple factors
   */
  private calculateHealthScore(health: ProviderHealth, responseTime: number): number {
    let score = 100;

    // Factor 1: Success rate (50% weight)
    const successRate =
      health.totalChecks > 0 ? (health.successfulChecks / health.totalChecks) * 100 : 0;
    score = successRate * 0.5;

    // Factor 2: Response time (25% weight)
    // Score decreases as response time increases
    const responseScore = Math.max(0, 100 - (responseTime / this.config.timeout) * 100);
    score += responseScore * 0.25;

    // Factor 3: Consecutive failures penalty (25% weight)
    const failurePenalty = Math.min(100, health.consecutiveFailures * 20);
    score += Math.max(0, 100 - failurePenalty) * 0.25;

    return Math.round(Math.max(0, Math.min(100, score)));
  }

  /**
   * Determine status based on score and failures
   */
  private determineStatus(score: number, consecutiveFailures: number): HealthStatus {
    if (consecutiveFailures >= this.config.consecutiveFailureThreshold) {
      return 'unhealthy';
    }

    if (score < this.config.unhealthyThreshold) {
      return 'unhealthy';
    }

    if (score < this.config.degradedThreshold) {
      return 'degraded';
    }

    return 'healthy';
  }

  /**
   * Calculate uptime percentage over the configured window
   */
  private calculateUptime(provider: AIProvider): number {
    const history = this.historyData.get(provider)!;

    if (history.length === 0) return 0;

    const windowMs = this.config.uptimeWindowHours * 60 * 60 * 1000;
    const cutoffTime = Date.now() - windowMs;

    const recentHistory = history.filter((point) => point.timestamp.getTime() > cutoffTime);

    if (recentHistory.length === 0) return 0;

    const successCount = recentHistory.filter((point) => point.success).length;
    return Math.round((successCount / recentHistory.length) * 100);
  }

  /**
   * Get response time metrics for a provider
   */
  getResponseTimeMetrics(provider: AIProvider): ResponseTimeMetrics {
    const samples = this.responseTimeSamples.get(provider) || [];

    if (samples.length === 0) {
      return {
        avg: 0,
        min: 0,
        max: 0,
        p50: 0,
        p95: 0,
        p99: 0,
        samples: 0,
      };
    }

    const sorted = [...samples].sort((a, b) => a - b);
    const sum = sorted.reduce((acc, val) => acc + val, 0);

    return {
      avg: Math.round(sum / sorted.length),
      min: sorted[0],
      max: sorted[sorted.length - 1],
      p50: sorted[Math.floor(sorted.length * 0.5)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      samples: sorted.length,
    };
  }

  /**
   * Get health history for a provider
   */
  getHealthHistory(provider: AIProvider, hours: number): HealthDataPoint[] {
    const history = this.historyData.get(provider) || [];
    const cutoffTime = Date.now() - hours * 60 * 60 * 1000;

    return history.filter((point) => point.timestamp.getTime() > cutoffTime);
  }

  /**
   * Get current health for a provider
   */
  getProviderHealth(provider: AIProvider): ProviderHealth | undefined {
    return this.healthData.get(provider);
  }

  /**
   * Get health for all providers
   */
  getAllProviderHealth(): Map<AIProvider, ProviderHealth> {
    return new Map(this.healthData);
  }

  /**
   * Get overall system health status
   */
  getSystemHealth(): {
    status: HealthStatus;
    score: number;
    healthyCount: number;
    totalCount: number;
  } {
    const providers = Array.from(this.healthData.values());
    const totalCount = providers.length;
    const healthyCount = providers.filter((p) => p.status === 'healthy').length;
    const avgScore = Math.round(providers.reduce((sum, p) => sum + p.score, 0) / totalCount);

    let status: HealthStatus = 'healthy';
    if (healthyCount === 0) {
      status = 'unhealthy';
    } else if (healthyCount < totalCount / 2) {
      status = 'degraded';
    }

    return { status, score: avgScore, healthyCount, totalCount };
  }

  /**
   * Check alert thresholds and log issues
   */
  private checkAlerts(provider: AIProvider, health: ProviderHealth): void {
    const metrics = this.getResponseTimeMetrics(provider);

    // Alert: High response time
    if (metrics.avg > this.alertThresholds.responseTimeMs) {
      issueLogger.log(`${provider} high response time`, {
        severity: 'medium',
        category: 'performance',
        description: `Average response time (${metrics.avg}ms) exceeds threshold (${this.alertThresholds.responseTimeMs}ms)`,
        tags: ['health', 'performance', provider],
      });
    }

    // Alert: Low uptime
    if (health.uptime < this.alertThresholds.uptimePercent) {
      issueLogger.log(`${provider} low uptime`, {
        severity: 'high',
        category: 'performance',
        description: `Uptime (${health.uptime}%) below threshold (${this.alertThresholds.uptimePercent}%)`,
        tags: ['health', 'uptime', provider],
      });
    }

    // Alert: Low health score
    if (health.score < this.alertThresholds.healthScore) {
      issueLogger.log(`${provider} low health score`, {
        severity: 'high',
        category: 'performance',
        description: `Health score (${health.score}) below threshold (${this.alertThresholds.healthScore})`,
        tags: ['health', 'degraded', provider],
      });
    }

    // Alert: Consecutive failures
    if (health.consecutiveFailures >= this.alertThresholds.consecutiveFailures) {
      issueLogger.logCritical(
        `${provider} consecutive failures`,
        `${health.consecutiveFailures} consecutive health check failures detected`
      );
    }
  }

  /**
   * Add a listener for individual provider health updates
   */
  addListener(listener: (provider: AIProvider, health: ProviderHealth) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Subscribe to system-wide health updates (Observer pattern)
   * Returns unsubscribe function
   */
  subscribeToSystemHealth(listener: (state: SystemHealthState) => void): () => void {
    this.systemListeners.add(listener);

    // Immediately send current state if available
    if (this.currentSystemState) {
      try {
        listener(this.currentSystemState);
      } catch (error) {
        // [REMOVED] logger.error('[HealthMonitor] Initial system listener error:', error);
      }
    }

    return () => this.systemListeners.delete(listener);
  }

  /**
   * Get current system health state (for synchronous access)
   */
  getCurrentSystemState(): SystemHealthState | null {
    return this.currentSystemState;
  }

  /**
   * Notify all listeners of a health update
   */
  private notifyListeners(provider: AIProvider, health: ProviderHealth): void {
    this.listeners.forEach((listener) => {
      try {
        listener(provider, health);
      } catch (error) {
        // [REMOVED] logger.error('[HealthMonitor] Listener error:', error);
      }
    });
  }

  /**
   * Notify all system listeners of a system health update
   */
  private notifySystemListeners(state: SystemHealthState): void {
    this.systemListeners.forEach((listener) => {
      try {
        listener(state);
      } catch (error) {
        // [REMOVED] logger.error('[HealthMonitor] System listener error:', error);
      }
    });
  }

  /**
   * Reset health data for a provider
   */
  resetProvider(provider: AIProvider): void {
    const initialHealth: ProviderHealth = {
      provider,
      status: 'unknown',
      score: 0,
      responseTimeMs: 0,
      uptime: 0,
      lastCheck: new Date(),
      lastSuccess: null,
      lastFailure: null,
      consecutiveFailures: 0,
      totalChecks: 0,
      successfulChecks: 0,
      failedChecks: 0,
    };

    this.healthData.set(provider, initialHealth);
    this.historyData.set(provider, []);
    this.responseTimeSamples.set(provider, []);
  }

  /**
   * Reset all health data
   */
  resetAll(): void {
    this.healthData.forEach((_, provider) => this.resetProvider(provider));
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.stop();
    this.listeners.clear();
    this.healthData.clear();
    this.historyData.clear();
    this.responseTimeSamples.clear();
  }
}

/**
 * Get the global health monitor instance (singleton)
 */
export function getHealthMonitor(config?: Partial<HealthCheckConfig>): HealthMonitor {
  return HealthMonitor.getInstance(config);
}

/**
 * Create a new health monitor instance (for testing or isolated use)
 */
export function createHealthMonitor(
  config?: Partial<HealthCheckConfig>,
  alertThresholds?: Partial<AlertThresholds>
): HealthMonitor {
  return new HealthMonitor(config, alertThresholds);
}
