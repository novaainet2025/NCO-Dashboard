/**
import { Check } from 'lucide-react';

 * Health Checker Module
 *
 * Monitors health of NCO backend, Redis, and AI API providers
 * Provides real-time health status aggregation
 */

import { ncoClient } from '../nco-client';
import type { HealthCheckResponse } from '../nco-client';
import { type AIProvider, ALL_AI_PROVIDERS } from '@/types/ai-provider';

export type ComponentStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

export interface ComponentHealth {
  name: string;
  status: ComponentStatus;
  message: string;
  responseTime?: number;
  lastCheck: number;
  metadata?: Record<string, any>;
}

export interface AIProviderHealth extends ComponentHealth {
  provider: AIProvider;
  queueSize?: number;
  availability?: boolean;
}

export interface RedisHealth extends ComponentHealth {
  latency?: number;
  connected: boolean;
}

export interface NCOBackendHealth extends ComponentHealth {
  version?: string;
  uptime?: number;
}

export interface AggregatedHealth {
  overall: ComponentStatus;
  timestamp: number;
  components: {
    nco: NCOBackendHealth;
    redis: RedisHealth;
    aiProviders: AIProviderHealth[];
  };
}

export interface HealthCheckOptions {
  timeout?: number;
  includeMetrics?: boolean;
  checkAIProviders?: AIProvider[];
}

/**
 * Health Checker Class
 * Performs health checks on all system components
 */
export class HealthChecker {
  private readonly defaultTimeout = 5000;
  private lastHealthCheck: AggregatedHealth | null = null;
  private checkInProgress = false;

  /**
   * Perform comprehensive health check
   */
  async checkHealth(options: HealthCheckOptions = {}): Promise<AggregatedHealth> {
    if (this.checkInProgress) {
      return this.lastHealthCheck || this.getDefaultHealth();
    }

    this.checkInProgress = true;
    const startTime = Date.now();

    try {
      // Check NCO backend
      const ncoHealth = await this.checkNCOBackend(options.timeout);

      // Check Redis (from NCO health response)
      const redisHealth = await this.checkRedis(options.timeout);

      // Check AI providers
      const aiProviders = await this.checkAIProviders(
        options.checkAIProviders || ALL_AI_PROVIDERS.filter(p => p !== 'gemini-api'),
        options.timeout
      );

      // Aggregate overall status
      const overall = this.aggregateStatus([
        ncoHealth.status,
        redisHealth.status,
        ...aiProviders.map((ai) => ai.status),
      ]);

      const health: AggregatedHealth = {
        overall,
        timestamp: Date.now(),
        components: {
          nco: ncoHealth,
          redis: redisHealth,
          aiProviders,
        },
      };

      this.lastHealthCheck = health;
      return health;
    } catch (error) {
      // [REMOVED] console.error('Health check failed:', error);
      return this.getErrorHealth(error);
    } finally {
      this.checkInProgress = false;
    }
  }

  /**
   * Check NCO backend health
   */
  private async checkNCOBackend(timeout?: number): Promise<NCOBackendHealth> {
    const startTime = Date.now();

    try {
      const response = await this.withTimeout(
        ncoClient.healthCheck(),
        timeout || this.defaultTimeout
      );

      const responseTime = Date.now() - startTime;

      return {
        name: 'NCO Backend',
        status:
          response.status === 'healthy'
            ? 'healthy'
            : response.status === 'degraded'
              ? 'degraded'
              : 'unhealthy',
        message: `Backend is ${response.status}`,
        responseTime,
        lastCheck: Date.now(),
        version: response.version,
        metadata: {
          version: response.version,
          timestamp: response.timestamp,
        },
      };
    } catch (error) {
      return {
        name: 'NCO Backend',
        status: 'unhealthy',
        message: this.getErrorMessage(error),
        responseTime: Date.now() - startTime,
        lastCheck: Date.now(),
        metadata: { error: String(error) },
      };
    }
  }

  /**
   * Check Redis health
   */
  private async checkRedis(timeout?: number): Promise<RedisHealth> {
    const startTime = Date.now();

    try {
      const response = await this.withTimeout(
        ncoClient.healthCheck(),
        timeout || this.defaultTimeout
      );

      const responseTime = Date.now() - startTime;
      const redisStatus = response.redis?.status === 'connected';
      const latency = response.redis?.latency;

      return {
        name: 'Redis',
        status: redisStatus ? 'healthy' : 'unhealthy',
        message: redisStatus ? 'Connected' : 'Disconnected',
        responseTime,
        lastCheck: Date.now(),
        connected: redisStatus,
        latency,
        metadata: {
          latency,
          status: response.redis?.status,
        },
      };
    } catch (error) {
      return {
        name: 'Redis',
        status: 'unhealthy',
        message: 'Connection check failed',
        responseTime: Date.now() - startTime,
        lastCheck: Date.now(),
        connected: false,
        metadata: { error: String(error) },
      };
    }
  }

  /**
   * Check AI provider health
   */
  private async checkAIProviders(
    providers: AIProvider[],
    timeout?: number
  ): Promise<AIProviderHealth[]> {
    const checks = providers.map((provider) => this.checkAIProvider(provider, timeout));
    return Promise.all(checks);
  }

  /**
   * Check individual AI provider
   */
  private async checkAIProvider(provider: AIProvider, timeout?: number): Promise<AIProviderHealth> {
    const startTime = Date.now();

    try {
      // First check if provider is in the health response
      const healthResponse = await this.withTimeout(
        ncoClient.healthCheck(),
        timeout || this.defaultTimeout
      );

      const workerStatus = healthResponse.workers?.find((w) => w.ai === provider);

      if (!workerStatus) {
        return {
          name: this.getProviderDisplayName(provider),
          provider,
          status: 'unknown',
          message: 'Provider not configured',
          responseTime: Date.now() - startTime,
          lastCheck: Date.now(),
          availability: false,
        };
      }

      // Try to get queue metrics
      let queueSize: number | undefined;
      try {
        const metrics = await this.withTimeout(
          ncoClient.getQueueMetrics(provider),
          timeout || this.defaultTimeout
        );
        queueSize = metrics.waiting + metrics.active;
      } catch {
        // Metrics fetch failed, continue without it
      }

      const isOnline = workerStatus.status === 'online';
      const responseTime = Date.now() - startTime;

      return {
        name: this.getProviderDisplayName(provider),
        provider,
        status: isOnline ? 'healthy' : 'unhealthy',
        message: isOnline ? 'Online and available' : 'Offline',
        responseTime,
        lastCheck: Date.now(),
        queueSize,
        availability: isOnline,
        metadata: {
          workerStatus: workerStatus.status,
          queueSize: workerStatus.queueSize,
        },
      };
    } catch (error) {
      return {
        name: this.getProviderDisplayName(provider),
        provider,
        status: 'unhealthy',
        message: this.getErrorMessage(error),
        responseTime: Date.now() - startTime,
        lastCheck: Date.now(),
        availability: false,
        metadata: { error: String(error) },
      };
    }
  }

  /**
   * Aggregate multiple statuses into overall status
   */
  private aggregateStatus(statuses: ComponentStatus[]): ComponentStatus {
    if (statuses.some((s) => s === 'unhealthy')) {
      return 'unhealthy';
    }
    if (statuses.some((s) => s === 'degraded')) {
      return 'degraded';
    }
    if (statuses.every((s) => s === 'healthy')) {
      return 'healthy';
    }
    return 'unknown';
  }

  /**
   * Get display name for AI provider
   */
  private getProviderDisplayName(provider: AIProvider): string {
    const names: Record<AIProvider, string> = {
      gemini: 'Google Gemini',
      'gemini-api': 'Google Gemini API',
      'claude-code': 'Claude Code',
      ollama: 'Ollama',
      codex: 'OpenAI Codex',
      copilot: 'GitHub Copilot',
      'cursor-agent': 'Cursor Agent',
      aider: 'Aider',
      opencode: 'OpenCode',
    };
    return names[provider] || provider;
  }

  /**
   * Execute promise with timeout
   */
  private async withTimeout<T>(promise: Promise<T>, timeout: number): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error('Request timeout')), timeout)
      ),
    ]);
  }

  /**
   * Extract error message
   */
  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }

  /**
   * Get default health state
   */
  private getDefaultHealth(): AggregatedHealth {
    return {
      overall: 'unknown',
      timestamp: Date.now(),
      components: {
        nco: {
          name: 'NCO Backend',
          status: 'unknown',
          message: 'Not checked yet',
          lastCheck: Date.now(),
        },
        redis: {
          name: 'Redis',
          status: 'unknown',
          message: 'Not checked yet',
          lastCheck: Date.now(),
          connected: false,
        },
        aiProviders: [],
      },
    };
  }

  /**
   * Get health state for errors
   */
  private getErrorHealth(error: unknown): AggregatedHealth {
    const errorMessage = this.getErrorMessage(error);

    return {
      overall: 'unhealthy',
      timestamp: Date.now(),
      components: {
        nco: {
          name: 'NCO Backend',
          status: 'unhealthy',
          message: errorMessage,
          lastCheck: Date.now(),
        },
        redis: {
          name: 'Redis',
          status: 'unknown',
          message: 'Cannot check - backend unavailable',
          lastCheck: Date.now(),
          connected: false,
        },
        aiProviders: [],
      },
    };
  }

  /**
   * Get last health check result
   */
  getLastHealth(): AggregatedHealth | null {
    return this.lastHealthCheck;
  }

  /**
   * Check if health check is in progress
   */
  isChecking(): boolean {
    return this.checkInProgress;
  }
}

/**
 * Singleton instance
 */
export const healthChecker = new HealthChecker();
