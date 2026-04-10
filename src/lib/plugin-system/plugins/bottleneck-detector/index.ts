/**
 * NCO Bottleneck Detector Plugin
 *
 * 병목 자동 감지 및 최적화 플러그인
 *
 * @module plugin-system/plugins/bottleneck-detector
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import type {
  CollectedMetric,
  MetricType,
  MetricStats,
  DetectedBottleneck,
  BottleneckCategory,
  BottleneckSeverity,
  BottleneckEvent,
  ProviderMonitoringStatus,
  DEFAULT_THRESHOLDS,
} from './types';
import { AIProvider } from '../cli-adapter/types';

import { pluginLogger } from '../../logger';
// Re-export
export * from './types';

/**
 * Bottleneck Detector Plugin API
 */
interface BottleneckDetectorAPI {
  [key: string]: (...args: any[]) => any;

  /** 메트릭 기록 */
  recordMetric(metric: Omit<CollectedMetric, 'id' | 'timestamp'>): void;

  /** 병목 분석 */
  analyze(): Promise<DetectedBottleneck[]>;

  /** 실시간 병목 조회 */
  getActiveBottlenecks(): DetectedBottleneck[];

  /** 메트릭 통계 조회 */
  getStats(type: MetricType, source?: string): MetricStats | null;

  /** Provider 모니터링 상태 */
  getProviderStatus(provider: AIProvider): ProviderMonitoringStatus | null;

  /** 이벤트 구독 */
  onEvent(handler: (event: BottleneckEvent) => void): () => void;
}

// Internal state
const eventHandlers = new Set<(event: BottleneckEvent) => void>();
const metricsBuffer: CollectedMetric[] = [];
const activeBottlenecks = new Map<string, DetectedBottleneck>();
const providerStats = new Map<AIProvider, CollectedMetric[]>();
let collectingEnabled = false;

/**
 * 병목 감지 플러그인
 */
export const bottleneckDetectorPlugin = createPlugin({
  metadata: {
    id: 'nco-bottleneck-detector',
    name: 'NCO Bottleneck Detector',
    version: '1.0.0',
    description: '병목 자동 감지 및 최적화 권장',
    category: 'monitoring',
    author: 'NCO Team',
    tags: ['bottleneck', 'monitoring', 'optimization', 'metrics'],
    dependencies: ['nco-centralization'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      metricsRetentionPeriod: 3600000, // 1시간
      analysisInterval: 60000, // 1분
      thresholds: {
        responseTime: { warning: 2000, critical: 5000 },
        errorRate: { warning: 0.05, critical: 0.15 },
        queueDepth: { warning: 100, critical: 500 },
      },
    },
    priority: 35,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Bottleneck Detector plugin loading...');
    await ctx.storage.set('initialized', true);
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Bottleneck Detector plugin unloading...');
    collectingEnabled = false;
    metricsBuffer.length = 0;
    activeBottlenecks.clear();
    providerStats.clear();
    eventHandlers.clear();
    await ctx.storage.clear();
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Bottleneck Detector plugin enabled');
    collectingEnabled = true;

    // 주기적 분석 시작
    const analysisInterval = ctx.config.settings.analysisInterval as number || 60000;

    const analyzeLoop = async () => {
      if (!collectingEnabled) return;

      try {
        await analyzeMetrics(ctx);
      } catch (error) {
        ctx.logger.error('Analysis error:', error);
      }

      if (collectingEnabled) {
        setTimeout(analyzeLoop, analysisInterval);
      }
    };

    setTimeout(analyzeLoop, analysisInterval);

    // Rate limit 이벤트 리스닝
    ctx.events.on('rate_limit:exceeded', (data: unknown) => {
      const { provider, resetAt } = data as { provider: AIProvider; resetAt?: string };

      const bottleneck: DetectedBottleneck = {
        id: `bn_rl_${provider}_${Date.now()}`,
        category: 'rate_limit',
        severity: 'high',
        description: `Rate limit exceeded for ${provider}`,
        affectedComponent: 'ai_provider',
        affectedProvider: provider,
        metrics: [],
        threshold: { expected: 1, actual: 0, unit: 'remaining' },
        recommendations: [
          {
            id: `rec_${Date.now()}`,
            description: `Wait for rate limit reset${resetAt ? ` at ${resetAt}` : ''}`,
            actionType: 'reroute',
            autoApplicable: true,
            priority: 1,
          },
        ],
        detectedAt: new Date().toISOString(),
        fingerprint: `rate_limit_${provider}`,
      };

      activeBottlenecks.set(bottleneck.id, bottleneck);
      emitEvent({ type: 'bottleneck:detected', bottleneck });
    });

    ctx.events.emit('bottleneck-detector:ready', {});
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Bottleneck Detector plugin disabled');
    collectingEnabled = false;
    ctx.events.emit('bottleneck-detector:disabled', {});
  },

  getAPI: (ctx: PluginContext): BottleneckDetectorAPI => {
    return {
      recordMetric: (metric) => {
        const fullMetric: CollectedMetric = {
          ...metric,
          id: `m_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date().toISOString(),
        };

        metricsBuffer.push(fullMetric);
        emitEvent({ type: 'metric:collected', metric: fullMetric });

        // Provider별 통계 업데이트
        if (fullMetric.tags?.provider) {
          const provider = fullMetric.tags.provider as AIProvider;
          if (!providerStats.has(provider)) {
            providerStats.set(provider, []);
          }
          providerStats.get(provider)!.push(fullMetric);
        }

        // 버퍼 크기 제한
        const retention = ctx.config.settings.metricsRetentionPeriod as number || 3600000;
        const cutoff = Date.now() - retention;
        while (metricsBuffer.length > 0 && new Date(metricsBuffer[0].timestamp).getTime() < cutoff) {
          metricsBuffer.shift();
        }
      },

      analyze: async () => {
        return analyzeMetrics(ctx);
      },

      getActiveBottlenecks: () => {
        return Array.from(activeBottlenecks.values());
      },

      getStats: (type: MetricType, source?: string) => {
        const filtered = metricsBuffer.filter(
          (m) => m.type === type && (!source || m.source === source)
        );

        if (filtered.length === 0) return null;

        const values = filtered.map((m) => m.value).sort((a, b) => a - b);
        const sum = values.reduce((a, b) => a + b, 0);
        const avg = sum / values.length;

        const variance = values.reduce((acc, val) => acc + Math.pow(val - avg, 2), 0) / values.length;
        const stdDev = Math.sqrt(variance);

        return {
          avg,
          min: values[0],
          max: values[values.length - 1],
          stdDev,
          p50: values[Math.floor(values.length * 0.5)],
          p95: values[Math.floor(values.length * 0.95)],
          p99: values[Math.floor(values.length * 0.99)],
          sampleCount: values.length,
        };
      },

      getProviderStatus: (provider: AIProvider) => {
        const metrics = providerStats.get(provider);
        if (!metrics || metrics.length === 0) return null;

        const responseTimeMetrics = metrics.filter((m) => m.type === 'response_time');
        const errorMetrics = metrics.filter((m) => m.type === 'error_rate');

        const responseTimeValues = responseTimeMetrics.map((m) => m.value);
        const avgResponseTime = responseTimeValues.length > 0
          ? responseTimeValues.reduce((a, b) => a + b, 0) / responseTimeValues.length
          : 0;

        const errorRate = errorMetrics.length > 0
          ? errorMetrics[errorMetrics.length - 1].value
          : 0;

        const providerBottlenecks = Array.from(activeBottlenecks.values())
          .filter((b) => b.affectedProvider === provider);

        let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
        if (providerBottlenecks.some((b) => b.severity === 'critical')) {
          status = 'unhealthy';
        } else if (providerBottlenecks.length > 0 || errorRate > 0.05) {
          status = 'degraded';
        }

        return {
          provider,
          status,
          responseTime: {
            avg: avgResponseTime,
            min: Math.min(...responseTimeValues),
            max: Math.max(...responseTimeValues),
            stdDev: 0,
            p50: avgResponseTime,
            p95: avgResponseTime,
            p99: avgResponseTime,
            sampleCount: responseTimeValues.length,
          },
          errorRate,
          rateLimit: {
            isLimited: providerBottlenecks.some((b) => b.category === 'rate_limit'),
          },
          activeBottlenecks: providerBottlenecks,
          lastUpdated: new Date().toISOString(),
        };
      },

      onEvent: (handler) => {
        eventHandlers.add(handler);
        return () => eventHandlers.delete(handler);
      },
    };
  },
});

// Helper functions
function emitEvent(event: BottleneckEvent): void {
  for (const handler of eventHandlers) {
    try {
      handler(event);
    } catch (error) {
      pluginLogger.error('Bottleneck event handler error:', error);
    }
  }
}

async function analyzeMetrics(ctx: PluginContext): Promise<DetectedBottleneck[]> {
  const detected: DetectedBottleneck[] = [];
  const thresholds = ctx.config.settings.thresholds as Record<string, { warning: number; critical: number }>;

  // 응답 시간 분석
  const responseTimeStats = metricsBuffer
    .filter((m) => m.type === 'response_time')
    .slice(-100);

  if (responseTimeStats.length > 0) {
    const avgResponseTime = responseTimeStats.reduce((a, b) => a + b.value, 0) / responseTimeStats.length;

    if (avgResponseTime > (thresholds.responseTime?.critical || 5000)) {
      const bottleneck: DetectedBottleneck = {
        id: `bn_rt_${Date.now()}`,
        category: 'performance',
        severity: 'critical',
        description: `High average response time: ${avgResponseTime.toFixed(0)}ms`,
        affectedComponent: 'api_gateway',
        metrics: responseTimeStats,
        threshold: { expected: thresholds.responseTime?.critical || 5000, actual: avgResponseTime, unit: 'ms' },
        recommendations: [
          {
            id: `rec_${Date.now()}`,
            description: 'Consider scaling or optimizing slow endpoints',
            actionType: 'optimize',
            autoApplicable: false,
            priority: 1,
          },
        ],
        detectedAt: new Date().toISOString(),
        fingerprint: 'high_response_time',
      };

      detected.push(bottleneck);
      activeBottlenecks.set(bottleneck.id, bottleneck);
      emitEvent({ type: 'bottleneck:detected', bottleneck });
    }
  }

  // 에러율 분석
  const errorRateStats = metricsBuffer
    .filter((m) => m.type === 'error_rate')
    .slice(-100);

  if (errorRateStats.length > 0) {
    const avgErrorRate = errorRateStats.reduce((a, b) => a + b.value, 0) / errorRateStats.length;

    if (avgErrorRate > (thresholds.errorRate?.critical || 0.15)) {
      const bottleneck: DetectedBottleneck = {
        id: `bn_er_${Date.now()}`,
        category: 'performance',
        severity: 'high',
        description: `High error rate: ${(avgErrorRate * 100).toFixed(1)}%`,
        affectedComponent: 'api_gateway',
        metrics: errorRateStats,
        threshold: { expected: thresholds.errorRate?.critical || 0.15, actual: avgErrorRate, unit: '%' },
        recommendations: [
          {
            id: `rec_${Date.now()}`,
            description: 'Investigate error sources and implement fixes',
            actionType: 'optimize',
            autoApplicable: false,
            priority: 1,
          },
        ],
        detectedAt: new Date().toISOString(),
        fingerprint: 'high_error_rate',
      };

      detected.push(bottleneck);
      activeBottlenecks.set(bottleneck.id, bottleneck);
      emitEvent({ type: 'bottleneck:detected', bottleneck });
    }
  }

  return detected;
}

export default bottleneckDetectorPlugin;
