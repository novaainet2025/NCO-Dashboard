/**
import { Check, Filter, Monitor } from 'lucide-react';

 * NCO Auto Healthcare System - Health Monitors
 * Individual monitors for each component type
 *
 * OPTIMIZATION: Health data is cached for 5 seconds to prevent
 * redundant API calls when multiple monitors run sequentially.
 *
 * FURTHER OPTIMIZATION: Can leverage health-monitor.ts SystemHealthState
 * to avoid duplicate API calls (health-monitor polls every 30s)
 */

import { ncoClient } from '../nco-client';
import { extractProviderId } from '../daemon-utils';
import { getHealthMonitor } from '../health-monitor';
import { ALL_AI_PROVIDERS } from '@/types/ai-provider';
import type {
  ComponentHealthCheck,
  ComponentType,
  HealthIssue,
  HealthStatus,
  IssueSeverity,
  RepairAction,
  AIProviderType,
} from './types';

// Generate unique ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// Shared health data cache to prevent duplicate API calls
let cachedHealthData: Awaited<ReturnType<typeof ncoClient.healthCheck>> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5000; // 5 seconds

// Get health monitor singleton
const healthMonitor = getHealthMonitor();

/**
 * Get cached health data or fetch fresh data
 * This prevents multiple monitors from making duplicate healthCheck calls
 *
 * OPTIMIZATION: First tries to use health-monitor's cached SystemHealthState
 * to avoid any API calls. Only falls back to direct API call if unavailable.
 */
async function getCachedHealthData() {
  const now = Date.now();

  // Try to use health-monitor's cached state first (most efficient)
  const systemState = healthMonitor.getCurrentSystemState();
  if (systemState && (now - systemState.timestamp) < 30000) {
    // Convert SystemHealthState to ncoClient.healthCheck format
    return {
      status: systemState.ncoGateway.status,
      timestamp: systemState.timestamp,
      version: systemState.ncoGateway.version,
      redis: {
        status: systemState.redis.status,
        latency: systemState.redis.latency,
      },
    };
  }

  // Fallback to local cache
  if (cachedHealthData && (now - cacheTimestamp) < CACHE_TTL_MS) {
    return cachedHealthData;
  }

  // Last resort: direct API call
  cachedHealthData = await ncoClient.healthCheck();
  cacheTimestamp = now;
  return cachedHealthData;
}

/**
 * Clear the health cache (call this after repairs)
 */
export function clearHealthCache() {
  cachedHealthData = null;
  cacheTimestamp = 0;
}

/**
 * Base Health Monitor interface
 */
export interface HealthMonitor {
  component: ComponentType;
  check(): Promise<ComponentHealthCheck>;
}

/**
 * NCO Gateway Health Monitor
 */
export class NCOGatewayMonitor implements HealthMonitor {
  component: ComponentType = 'nco-gateway';

  async check(): Promise<ComponentHealthCheck> {
    const startTime = Date.now();
    const issues: HealthIssue[] = [];

    try {
      const health = await getCachedHealthData();
      const responseTime = Date.now() - startTime;

      let status: HealthStatus = 'healthy';
      let message = 'NCO Gateway is operational';

      if (health.status === 'degraded') {
        status = 'degraded';
        message = 'NCO Gateway is experiencing degraded performance';
        issues.push(this.createIssue('medium', 'Gateway Degraded', message));
      } else if (health.status === 'unhealthy') {
        status = 'unhealthy';
        message = 'NCO Gateway is unhealthy';
        issues.push(this.createIssue('high', 'Gateway Unhealthy', message, {
          type: 'restart-service',
          description: 'Restart NCO Gateway service',
          estimatedDuration: 5000,
          requiresConfirmation: true,
          rollbackAvailable: false,
        }));
      }

      // Check response time
      if (responseTime > 5000) {
        issues.push(this.createIssue('medium', 'Slow Response', `Gateway response time: ${responseTime}ms`));
      }

      return {
        component: this.component,
        name: 'NCO Gateway',
        status,
        message,
        responseTime,
        lastCheck: Date.now(),
        issues,
        metadata: {
          version: health.version,
          timestamp: health.timestamp,
        },
      };
    } catch (error) {
      return {
        component: this.component,
        name: 'NCO Gateway',
        status: 'critical',
        message: `Gateway unreachable: ${error instanceof Error ? error.message : 'Unknown error'}`,
        responseTime: Date.now() - startTime,
        lastCheck: Date.now(),
        issues: [
          this.createIssue('critical', 'Gateway Unreachable', 'Cannot connect to NCO Gateway', {
            type: 'reconnect',
            description: 'Attempt to reconnect to NCO Gateway',
            estimatedDuration: 3000,
            requiresConfirmation: false,
            rollbackAvailable: false,
          }),
        ],
      };
    }
  }

  private createIssue(
    severity: IssueSeverity,
    title: string,
    description: string,
    repair?: Partial<RepairAction>
  ): HealthIssue {
    return {
      id: generateId(),
      component: this.component,
      severity,
      title,
      description,
      detectedAt: Date.now(),
      autoRepairAvailable: !!repair,
      repairAction: repair ? {
        id: generateId(),
        type: repair.type || 'reconnect',
        description: repair.description || '',
        estimatedDuration: repair.estimatedDuration || 5000,
        requiresConfirmation: repair.requiresConfirmation ?? true,
        rollbackAvailable: repair.rollbackAvailable ?? false,
      } : undefined,
    };
  }
}

/**
 * Redis Health Monitor
 *
 * Note: If NCO Gateway responds successfully, we assume Redis is functional
 * even if the health endpoint doesn't explicitly report Redis status.
 * This prevents false positives when the gateway is healthy but doesn't
 * expose detailed Redis metrics.
 */
export class RedisMonitor implements HealthMonitor {
  component: ComponentType = 'redis';

  // Track consecutive failures to avoid repair loops
  private consecutiveFailures = 0;
  private lastRepairTime = 0;
  private static readonly REPAIR_COOLDOWN_MS = 60000; // 1 minute cooldown between repairs

  async check(): Promise<ComponentHealthCheck> {
    const startTime = Date.now();
    const issues: HealthIssue[] = [];

    try {
      const health = await getCachedHealthData();
      const responseTime = Date.now() - startTime;

      // If gateway responds successfully, Redis is likely functional
      // (NCO Gateway requires Redis for BullMQ)
      const redisStatus = health.redis?.status;
      const redisLatency = health.redis?.latency;

      // Consider Redis healthy if:
      // 1. Explicitly connected, OR
      // 2. Gateway is healthy (which requires Redis for task queues)
      // Note: API may return 'ok' or 'healthy' depending on version
      const gatewayHealthy = health.status === 'healthy' || (health.status as string) === 'ok';
      const redisExplicitlyConnected = redisStatus === 'connected';
      const redisEffectivelyHealthy = redisExplicitlyConnected || (gatewayHealthy && !redisStatus);

      let status: HealthStatus = 'healthy';
      let message = 'Redis is connected';

      if (!redisEffectivelyHealthy && redisStatus === 'disconnected') {
        // Only report critical if explicitly disconnected
        this.consecutiveFailures++;

        // Check if we should trigger repair (with cooldown)
        const timeSinceLastRepair = Date.now() - this.lastRepairTime;
        const shouldTriggerRepair = this.consecutiveFailures >= 2 &&
                                    timeSinceLastRepair > RedisMonitor.REPAIR_COOLDOWN_MS;

        status = 'critical';
        message = 'Redis is disconnected';

        if (shouldTriggerRepair) {
          this.lastRepairTime = Date.now();
          issues.push({
            id: generateId(),
            component: this.component,
            severity: 'critical',
            title: 'Redis Disconnected',
            description: 'Redis connection lost. Task queue may not function.',
            detectedAt: Date.now(),
            autoRepairAvailable: true,
            repairAction: {
              id: generateId(),
              type: 'reconnect',
              description: 'Reconnect to Redis server',
              estimatedDuration: 5000,
              requiresConfirmation: false,
              rollbackAvailable: false,
            },
          });
        }
      } else if (redisLatency && redisLatency > 100) {
        // Reset failure counter on success
        this.consecutiveFailures = 0;

        status = 'degraded';
        message = `Redis latency high: ${redisLatency}ms`;
        issues.push({
          id: generateId(),
          component: this.component,
          severity: 'medium',
          title: 'High Redis Latency',
          description: `Redis latency is ${redisLatency}ms, which may affect performance.`,
          detectedAt: Date.now(),
          autoRepairAvailable: true,
          repairAction: {
            id: generateId(),
            type: 'clear-cache',
            description: 'Clear Redis cache to improve performance',
            estimatedDuration: 2000,
            requiresConfirmation: true,
            rollbackAvailable: false,
          },
        });
      } else {
        // Reset failure counter on success
        this.consecutiveFailures = 0;
      }

      return {
        component: this.component,
        name: 'Redis',
        status,
        message,
        responseTime,
        lastCheck: Date.now(),
        issues,
        metadata: {
          latency: redisLatency,
          connected: redisEffectivelyHealthy,
          consecutiveFailures: this.consecutiveFailures,
        },
      };
    } catch (error) {
      // Gateway unreachable - don't create Redis-specific issues
      // The NCO Gateway monitor will handle this
      return {
        component: this.component,
        name: 'Redis',
        status: 'unknown',
        message: 'Cannot check Redis status (gateway unreachable)',
        responseTime: Date.now() - startTime,
        lastCheck: Date.now(),
        issues: [],
      };
    }
  }
}

/**
 * AI Provider Health Monitor
 * Uses /api/daemons for accurate daemon status instead of /health
 */
export class AIProviderMonitor implements HealthMonitor {
  component: ComponentType = 'ai-provider';
  // Use centralized provider list from types/ai-provider.ts
  private providers: AIProviderType[] = [...ALL_AI_PROVIDERS] as AIProviderType[];

  async check(): Promise<ComponentHealthCheck> {
    const startTime = Date.now();
    const issues: HealthIssue[] = [];

    try {
      // Use /api/daemons for accurate daemon status
      const response = await fetch('/api/daemons');
      if (!response.ok) throw new Error('Failed to fetch daemons');
      const data = await response.json();
      const responseTime = Date.now() - startTime;

      const daemons = data.daemons || [];
      // Filter only worker daemons (exclude api-gateway and websocket)
      const workers = daemons.filter((d: any) =>
        d.name.includes('worker') || this.providers.some(p => d.name.includes(p))
      );

      const onlineCount = workers.filter((w: any) => w.status === 'online').length;
      const offlineWorkers = workers.filter((w: any) => w.status !== 'online');

      let status: HealthStatus = 'healthy';
      let message = `${onlineCount}/${workers.length} AI providers online`;

      if (workers.length === 0) {
        // No workers found but daemons endpoint responded - check if gateway is healthy
        const gatewayHealthy = daemons.some((d: any) => d.name.includes('gateway') && d.status === 'online');
        if (gatewayHealthy) {
          // Gateway is healthy, workers info might not be exposed - assume healthy
          status = 'healthy';
          message = 'AI providers available (via gateway)';
        } else {
          status = 'critical';
          message = 'No AI providers available';
          issues.push({
            id: generateId(),
            component: this.component,
            severity: 'critical',
            title: 'No AI Providers',
            description: 'All AI providers are offline or unavailable',
            detectedAt: Date.now(),
            autoRepairAvailable: false,
          });
        }
      } else if (onlineCount === 0) {
        status = 'critical';
        message = 'No AI providers available';
        issues.push({
          id: generateId(),
          component: this.component,
          severity: 'critical',
          title: 'No AI Providers',
          description: 'All AI providers are offline or unavailable',
          detectedAt: Date.now(),
          autoRepairAvailable: false,
        });
      } else if (offlineWorkers.length > 0) {
        status = 'degraded';
        message = `${offlineWorkers.length} AI provider(s) offline`;

        offlineWorkers.forEach((worker: any) => {
          const aiName = extractProviderId(worker.name);
          issues.push({
            id: generateId(),
            component: this.component,
            severity: 'medium',
            title: `${aiName} Offline`,
            description: `AI provider ${aiName} is not responding`,
            detectedAt: Date.now(),
            autoRepairAvailable: true,
            repairAction: {
              id: generateId(),
              type: 'restart-service',
              description: `Restart ${aiName} worker`,
              estimatedDuration: 10000,
              requiresConfirmation: true,
              rollbackAvailable: false,
              parameters: { ai: aiName },
            },
            metadata: { ai: aiName },
          });
        });
      }

      return {
        component: this.component,
        name: 'AI Providers',
        status,
        message,
        responseTime,
        lastCheck: Date.now(),
        issues,
        metadata: {
          providers: workers,
          onlineCount,
          offlineCount: offlineWorkers.length,
          totalDaemons: daemons.length,
        },
      };
    } catch (error) {
      return {
        component: this.component,
        name: 'AI Providers',
        status: 'unknown',
        message: 'Cannot check AI provider status',
        responseTime: Date.now() - startTime,
        lastCheck: Date.now(),
        issues: [],
      };
    }
  }
}

/**
 * WebSocket Health Monitor
 */
export class WebSocketMonitor implements HealthMonitor {
  component: ComponentType = 'nco-websocket';
  private wsUrl: string;

  constructor() {
    this.wsUrl = import.meta.env.VITE_NCO_WS_URL || 'ws://localhost:6201';
  }

  async check(): Promise<ComponentHealthCheck> {
    const startTime = Date.now();
    const issues: HealthIssue[] = [];

    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        resolve({
          component: this.component,
          name: 'NCO WebSocket',
          status: 'critical',
          message: 'WebSocket connection timeout',
          responseTime: Date.now() - startTime,
          lastCheck: Date.now(),
          issues: [{
            id: generateId(),
            component: this.component,
            severity: 'high',
            title: 'WebSocket Timeout',
            description: 'WebSocket connection timed out after 5 seconds',
            detectedAt: Date.now(),
            autoRepairAvailable: true,
            repairAction: {
              id: generateId(),
              type: 'reconnect',
              description: 'Reconnect WebSocket',
              estimatedDuration: 3000,
              requiresConfirmation: false,
              rollbackAvailable: false,
            },
          }],
        });
      }, 5000);

      try {
        const ws = new WebSocket(this.wsUrl);

        ws.onopen = () => {
          clearTimeout(timeout);
          const responseTime = Date.now() - startTime;
          ws.close();

          resolve({
            component: this.component,
            name: 'NCO WebSocket',
            status: 'healthy',
            message: 'WebSocket connection successful',
            responseTime,
            lastCheck: Date.now(),
            issues,
            metadata: { url: this.wsUrl },
          });
        };

        ws.onerror = () => {
          clearTimeout(timeout);
          resolve({
            component: this.component,
            name: 'NCO WebSocket',
            status: 'critical',
            message: 'WebSocket connection failed',
            responseTime: Date.now() - startTime,
            lastCheck: Date.now(),
            issues: [{
              id: generateId(),
              component: this.component,
              severity: 'high',
              title: 'WebSocket Error',
              description: 'Failed to establish WebSocket connection',
              detectedAt: Date.now(),
              autoRepairAvailable: true,
              repairAction: {
                id: generateId(),
                type: 'restart-service',
                description: 'Restart WebSocket server',
                estimatedDuration: 5000,
                requiresConfirmation: true,
                rollbackAvailable: false,
              },
            }],
          });
        };
      } catch (error) {
        clearTimeout(timeout);
        const errorMessage = error instanceof Error ? error.message : 'Unknown';
        resolve({
          component: this.component,
          name: 'NCO WebSocket',
          status: 'critical',
          message: `WebSocket error: ${errorMessage}`,
          responseTime: Date.now() - startTime,
          lastCheck: Date.now(),
          issues: [{
            id: generateId(),
            component: this.component,
            severity: 'critical',
            title: 'WebSocket Error',
            description: `WebSocket connection error: ${errorMessage}`,
            detectedAt: Date.now(),
            autoRepairAvailable: false,
          }],
        });
      }
    });
  }
}

/**
 * Dashboard Health Monitor (checks Vite plugins, etc.)
 */
export class DashboardMonitor implements HealthMonitor {
  component: ComponentType = 'dashboard';

  async check(): Promise<ComponentHealthCheck> {
    const startTime = Date.now();
    const issues: HealthIssue[] = [];

    try {
      // Check file-tree API
      const fileTreeResponse = await fetch('/api/file-tree/workspaces');
      if (!fileTreeResponse.ok) {
        issues.push({
          id: generateId(),
          component: this.component,
          severity: 'medium',
          title: 'File Tree API Error',
          description: 'File tree plugin not responding properly',
          detectedAt: Date.now(),
          autoRepairAvailable: false,
        });
      }

      // Check local storage
      try {
        localStorage.setItem('_healthcare_test', 'test');
        localStorage.removeItem('_healthcare_test');
      } catch {
        issues.push({
          id: generateId(),
          component: this.component,
          severity: 'low',
          title: 'LocalStorage Unavailable',
          description: 'LocalStorage is not available, settings may not persist',
          detectedAt: Date.now(),
          autoRepairAvailable: false,
        });
      }

      const responseTime = Date.now() - startTime;
      const status: HealthStatus = issues.length === 0 ? 'healthy' :
                                   issues.some(i => i.severity === 'high') ? 'unhealthy' : 'degraded';

      return {
        component: this.component,
        name: 'Dashboard',
        status,
        message: issues.length === 0 ? 'Dashboard is healthy' : `${issues.length} issue(s) detected`,
        responseTime,
        lastCheck: Date.now(),
        issues,
        metadata: {
          userAgent: navigator.userAgent,
          online: navigator.onLine,
        },
      };
    } catch (error) {
      return {
        component: this.component,
        name: 'Dashboard',
        status: 'unknown',
        message: 'Cannot check dashboard status',
        responseTime: Date.now() - startTime,
        lastCheck: Date.now(),
        issues: [],
      };
    }
  }
}

/**
 * Create all monitors
 */
export function createMonitors(): HealthMonitor[] {
  return [
    new NCOGatewayMonitor(),
    new RedisMonitor(),
    new AIProviderMonitor(),
    new WebSocketMonitor(),
    new DashboardMonitor(),
  ];
}
