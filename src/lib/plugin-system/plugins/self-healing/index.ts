/**
 * NCO Self-Healing Plugin
 *
 * 자가 수복 시스템 플러그인
 *
 * @module plugin-system/plugins/self-healing
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import type {
  ComponentHealth,
  ComponentType,
  SystemHealthReport,
  HealthStatus,
  Incident,
  IncidentSeverity,
  RecoveryAttempt,
  RecoveryStrategy,
  SelfHealingEvent,
  SelfHealingStatus,
  IncidentAnalysis,
} from './types';

import { pluginLogger } from '../../logger';
// Re-export
export * from './types';

/**
 * Self-Healing Plugin API
 */
interface SelfHealingAPI {
  [key: string]: (...args: any[]) => any;

  /** 건강 체크 */
  checkHealth(): Promise<SystemHealthReport>;

  /** 인시던트 분석 */
  analyzeIncident(incidentId: string): Promise<IncidentAnalysis | null>;

  /** 복구 시작 */
  startRecovery(incidentId: string, strategy?: RecoveryStrategy): Promise<RecoveryAttempt | null>;

  /** 해결 표시 */
  markResolved(incidentId: string): Promise<void>;

  /** 자동 수복 활성화/비활성화 */
  setAutoHealing(enabled: boolean): void;

  /** 상태 조회 */
  getStatus(): SelfHealingStatus;

  /** 활성 인시던트 조회 */
  getActiveIncidents(): Incident[];

  /** 이벤트 구독 */
  onEvent(handler: (event: SelfHealingEvent) => void): () => void;
}

// Internal state
const eventHandlers = new Set<(event: SelfHealingEvent) => void>();
const activeIncidents = new Map<string, Incident>();
const activeRecoveries = new Map<string, RecoveryAttempt>();
const componentHealth = new Map<string, ComponentHealth>();
let autoHealingEnabled = true;
let lastHealthCheck: string | undefined;
let healthCheckInterval: ReturnType<typeof setInterval> | null = null;

/**
 * 자가 수복 플러그인
 */
export const selfHealingPlugin = createPlugin({
  metadata: {
    id: 'nco-self-healing',
    name: 'NCO Self-Healing',
    version: '1.0.0',
    description: '자가 수복 및 시스템 복원력',
    category: 'monitoring',
    author: 'NCO Team',
    tags: ['self-healing', 'recovery', 'resilience', 'monitoring'],
    dependencies: ['nco-bottleneck-detector', 'nco-auto-fix'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      healthCheckInterval: 30000, // 30초
      autoRecoveryEnabled: true,
      maxRecoveryAttempts: 3,
      recoveryBackoff: 5000, // 5초
      escalationThreshold: 3,
    },
    priority: 45,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Self-Healing plugin loading...');
    await ctx.storage.set('initialized', true);
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Self-Healing plugin unloading...');

    if (healthCheckInterval) {
      clearInterval(healthCheckInterval);
      healthCheckInterval = null;
    }

    activeIncidents.clear();
    activeRecoveries.clear();
    componentHealth.clear();
    eventHandlers.clear();
    await ctx.storage.clear();
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Self-Healing plugin enabled');

    autoHealingEnabled = ctx.config.settings.autoRecoveryEnabled as boolean ?? true;
    const interval = ctx.config.settings.healthCheckInterval as number || 30000;

    // 주기적 건강 체크 시작
    healthCheckInterval = setInterval(async () => {
      try {
        await performHealthCheck(ctx);
      } catch (error) {
        ctx.logger.error('Health check error:', error);
      }
    }, interval);

    // 초기 건강 체크
    await performHealthCheck(ctx);

    // 병목 감지 이벤트 리스닝
    ctx.events.on('bottleneck:detected', async (data: unknown) => {
      const bottleneck = data as { id: string; severity: string; description: string };

      // 심각한 병목은 인시던트로 승격
      if (bottleneck.severity === 'critical') {
        const incident = createIncident({
          title: `Bottleneck: ${bottleneck.description}`,
          description: bottleneck.description,
          severity: 'major',
          affectedComponents: ['ai_provider'],
        });

        activeIncidents.set(incident.id, incident);
        emitEvent({ type: 'incident:detected', incident });

        if (autoHealingEnabled) {
          await attemptAutoRecovery(ctx, incident);
        }
      }
    });

    // 에러 감지 이벤트 리스닝
    ctx.events.on('error:detected', async (data: unknown) => {
      const error = data as { severity: string; message: string };

      if (error.severity === 'critical') {
        const incident = createIncident({
          title: `Error: ${error.message}`,
          description: error.message,
          severity: 'critical',
          affectedComponents: ['api_gateway'],
        });

        activeIncidents.set(incident.id, incident);
        emitEvent({ type: 'incident:detected', incident });

        if (autoHealingEnabled) {
          await attemptAutoRecovery(ctx, incident);
        }
      }
    });

    ctx.events.emit('self-healing:ready', {});
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Self-Healing plugin disabled');

    if (healthCheckInterval) {
      clearInterval(healthCheckInterval);
      healthCheckInterval = null;
    }

    ctx.events.emit('self-healing:disabled', {});
  },

  getAPI: (ctx: PluginContext): SelfHealingAPI => {
    return {
      checkHealth: async () => {
        return performHealthCheck(ctx);
      },

      analyzeIncident: async (incidentId: string) => {
        const incident = activeIncidents.get(incidentId);
        if (!incident) return null;

        const analysis: IncidentAnalysis = {
          incidentId,
          rootCause: `Analysis of incident: ${incident.title}`,
          confidence: 0.75,
          relatedPatterns: [],
          recommendedStrategies: ['restart', 'failover'],
          estimatedRecoveryTime: 30000,
          analyzedAt: new Date().toISOString(),
        };

        incident.rootCause = analysis.rootCause;
        incident.status = 'investigating';

        emitEvent({ type: 'incident:analyzed', analysis });
        return analysis;
      },

      startRecovery: async (incidentId: string, strategy?: RecoveryStrategy) => {
        const incident = activeIncidents.get(incidentId);
        if (!incident) return null;

        const attempt: RecoveryAttempt = {
          id: `rec_${Date.now()}`,
          incidentId,
          strategy: strategy || 'restart',
          description: `Recovery attempt for: ${incident.title}`,
          status: 'in_progress',
          targetComponent: incident.affectedComponents[0] || 'unknown',
          actions: [],
          startedAt: new Date().toISOString(),
          retryCount: 0,
        };

        activeRecoveries.set(attempt.id, attempt);
        incident.recoveryAttempts.push(attempt);
        incident.status = 'recovering';

        emitEvent({ type: 'recovery:started', attempt });

        // 시뮬레이션: 복구 시도
        setTimeout(() => {
          attempt.status = 'completed';
          attempt.success = true;
          attempt.completedAt = new Date().toISOString();

          emitEvent({ type: 'recovery:completed', attempt });

          // 인시던트 해결
          incident.status = 'resolved';
          incident.resolvedAt = new Date().toISOString();
          emitEvent({ type: 'incident:resolved', incidentId });
        }, 2000);

        return attempt;
      },

      markResolved: async (incidentId: string) => {
        const incident = activeIncidents.get(incidentId);
        if (incident) {
          incident.status = 'resolved';
          incident.resolvedAt = new Date().toISOString();
          emitEvent({ type: 'incident:resolved', incidentId });
        }
      },

      setAutoHealing: (enabled: boolean) => {
        autoHealingEnabled = enabled;
        ctx.logger.info(`Auto-healing ${enabled ? 'enabled' : 'disabled'}`);
      },

      getStatus: () => ({
        autoHealingEnabled,
        lastHealthCheck,
        activeIncidentCount: activeIncidents.size,
        activeRecoveryCount: Array.from(activeRecoveries.values())
          .filter((r) => r.status === 'in_progress').length,
        recoverySuccessRate: calculateRecoverySuccessRate(),
        avgRecoveryTime: calculateAvgRecoveryTime(),
      }),

      getActiveIncidents: () => {
        return Array.from(activeIncidents.values())
          .filter((i) => i.status !== 'resolved');
      },

      onEvent: (handler) => {
        eventHandlers.add(handler);
        return () => eventHandlers.delete(handler);
      },
    };
  },
});

// Helper functions
function emitEvent(event: SelfHealingEvent): void {
  for (const handler of eventHandlers) {
    try {
      handler(event);
    } catch (error) {
      pluginLogger.error('Self-healing event handler error:', error);
    }
  }
}

async function performHealthCheck(ctx: PluginContext): Promise<SystemHealthReport> {
  emitEvent({ type: 'health_check:started' });
  lastHealthCheck = new Date().toISOString();

  // 컴포넌트 상태 체크
  const components: ComponentHealth[] = [
    {
      id: 'api_gateway',
      type: 'api_gateway' as ComponentType,
      name: 'NCO API Gateway',
      status: 'healthy' as HealthStatus,
      lastCheck: lastHealthCheck,
      failureCount: 0,
    },
    {
      id: 'websocket',
      type: 'websocket' as ComponentType,
      name: 'NCO WebSocket',
      status: 'healthy' as HealthStatus,
      lastCheck: lastHealthCheck,
      failureCount: 0,
    },
    {
      id: 'database',
      type: 'database' as ComponentType,
      name: 'SQLite Database',
      status: 'healthy' as HealthStatus,
      lastCheck: lastHealthCheck,
      failureCount: 0,
    },
  ];

  // 컴포넌트 상태 업데이트
  for (const component of components) {
    componentHealth.set(component.id, component);

    if (component.status === 'unhealthy') {
      emitEvent({ type: 'component:unhealthy', component });
    } else if (component.status === 'degraded') {
      emitEvent({ type: 'component:degraded', component });
    }
  }

  const report: SystemHealthReport = {
    overallStatus: calculateOverallStatus(components),
    components,
    healthyCount: components.filter((c) => c.status === 'healthy').length,
    degradedCount: components.filter((c) => c.status === 'degraded').length,
    unhealthyCount: components.filter((c) => c.status === 'unhealthy').length,
    criticalCount: components.filter((c) => c.status === 'critical').length,
    activeIncidents: Array.from(activeIncidents.values()).filter((i) => i.status !== 'resolved'),
    activeRecoveries: Array.from(activeRecoveries.values()).filter((r) => r.status === 'in_progress'),
    generatedAt: lastHealthCheck,
  };

  emitEvent({ type: 'health_check:completed', report });
  return report;
}

function calculateOverallStatus(components: ComponentHealth[]): HealthStatus {
  if (components.some((c) => c.status === 'critical')) return 'critical';
  if (components.some((c) => c.status === 'unhealthy')) return 'unhealthy';
  if (components.some((c) => c.status === 'degraded')) return 'degraded';
  return 'healthy';
}

function createIncident(params: {
  title: string;
  description: string;
  severity: IncidentSeverity;
  affectedComponents: string[];
}): Incident {
  return {
    id: `inc_${Date.now()}`,
    title: params.title,
    description: params.description,
    severity: params.severity,
    status: 'detected',
    affectedComponents: params.affectedComponents,
    recoveryAttempts: [],
    detectedAt: new Date().toISOString(),
  };
}

async function attemptAutoRecovery(ctx: PluginContext, incident: Incident): Promise<void> {
  ctx.logger.info(`Auto-recovery attempt for incident: ${incident.id}`);

  const maxAttempts = ctx.config.settings.maxRecoveryAttempts as number || 3;

  if (incident.recoveryAttempts.length >= maxAttempts) {
    ctx.logger.warn(`Max recovery attempts reached for incident: ${incident.id}`);
    incident.status = 'escalated';
    emitEvent({ type: 'incident:escalated', incident });
    return;
  }

  // 복구 전략 선택
  const strategy: RecoveryStrategy = incident.severity === 'critical' ? 'failover' : 'restart';

  const attempt: RecoveryAttempt = {
    id: `rec_${Date.now()}`,
    incidentId: incident.id,
    strategy,
    description: `Auto-recovery: ${strategy}`,
    status: 'in_progress',
    targetComponent: incident.affectedComponents[0] || 'unknown',
    actions: [],
    startedAt: new Date().toISOString(),
    retryCount: incident.recoveryAttempts.length,
  };

  activeRecoveries.set(attempt.id, attempt);
  incident.recoveryAttempts.push(attempt);
  incident.status = 'recovering';

  emitEvent({ type: 'recovery:started', attempt });

  // 복구 시뮬레이션
  const backoff = ctx.config.settings.recoveryBackoff as number || 5000;
  await new Promise((resolve) => setTimeout(resolve, backoff));

  // 80% 성공률 시뮬레이션
  attempt.success = Math.random() > 0.2;
  attempt.status = attempt.success ? 'completed' : 'failed';
  attempt.completedAt = new Date().toISOString();

  if (attempt.success) {
    incident.status = 'resolved';
    incident.resolvedAt = new Date().toISOString();
    emitEvent({ type: 'recovery:completed', attempt });
    emitEvent({ type: 'incident:resolved', incidentId: incident.id });
  } else {
    emitEvent({ type: 'recovery:failed', attempt });

    // 재시도
    if (incident.recoveryAttempts.length < maxAttempts) {
      await attemptAutoRecovery(ctx, incident);
    } else {
      incident.status = 'escalated';
      emitEvent({ type: 'incident:escalated', incident });
    }
  }
}

function calculateRecoverySuccessRate(): number {
  const completed = Array.from(activeRecoveries.values())
    .filter((r) => r.status === 'completed' || r.status === 'failed');

  if (completed.length === 0) return 1;

  const successful = completed.filter((r) => r.success).length;
  return successful / completed.length;
}

function calculateAvgRecoveryTime(): number {
  const completed = Array.from(activeRecoveries.values())
    .filter((r) => r.completedAt);

  if (completed.length === 0) return 0;

  const totalTime = completed.reduce((sum, r) => {
    const start = new Date(r.startedAt).getTime();
    const end = new Date(r.completedAt!).getTime();
    return sum + (end - start);
  }, 0);

  return totalTime / completed.length;
}

export default selfHealingPlugin;
