/**
 * NCO Self-Monitoring Dashboard Plugin
 *
 * 자가 모니터링 대시보드 플러그인
 *
 * @module plugin-system/plugins/self-monitoring
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import type {
  DashboardOverview,
  DashboardLayout,
  ProviderDashboardStatus,
  ActivityEntry,
  TimeSeriesData,
  TimeSeriesDataPoint,
  MetricQuery,
  DashboardUpdate,
  DashboardEvent,
  KeyMetrics,
  DEFAULT_DASHBOARD_LAYOUT,
} from './types';
import { AIProvider } from '../cli-adapter/types';

import { pluginLogger } from '../../logger';
// Re-export
export * from './types';

/**
 * Self-Monitoring Plugin API
 */
interface SelfMonitoringAPI {
  [key: string]: (...args: any[]) => any;

  /** 개요 데이터 조회 */
  getOverview(): Promise<DashboardOverview>;

  /** 메트릭 조회 */
  getMetrics(query: MetricQuery): Promise<TimeSeriesData>;

  /** Provider 상태 조회 */
  getProviderStatus(provider?: AIProvider): Promise<ProviderDashboardStatus[]>;

  /** 활동 로그 조회 */
  getActivityLog(limit?: number): Promise<ActivityEntry[]>;

  /** 레이아웃 저장 */
  saveLayout(layout: DashboardLayout): Promise<void>;

  /** 레이아웃 로드 */
  loadLayout(layoutId?: string): Promise<DashboardLayout>;

  /** 실시간 업데이트 구독 */
  subscribeToUpdates(handler: (update: DashboardUpdate) => void): () => void;

  /** 이벤트 구독 */
  onEvent(handler: (event: DashboardEvent) => void): () => void;
}

// Internal state
const eventHandlers = new Set<(event: DashboardEvent) => void>();
const updateHandlers = new Set<(update: DashboardUpdate) => void>();
const activityLog: ActivityEntry[] = [];
const layouts = new Map<string, DashboardLayout>();
let updateInterval: ReturnType<typeof setInterval> | null = null;

/**
 * 자가 모니터링 플러그인
 */
export const selfMonitoringPlugin = createPlugin({
  metadata: {
    id: 'nco-self-monitoring',
    name: 'NCO Self-Monitoring Dashboard',
    version: '1.0.0',
    description: 'NCO 시스템 자가 모니터링 대시보드',
    category: 'monitoring',
    author: 'NCO Team',
    tags: ['dashboard', 'monitoring', 'metrics', 'visualization'],
    dependencies: ['nco-self-healing', 'nco-bottleneck-detector'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      updateInterval: 5000, // 5초
      maxActivityLog: 100,
      defaultLayout: 'default',
    },
    priority: 60,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Self-Monitoring plugin loading...');

    // 기본 레이아웃 로드
    const defaultLayout: DashboardLayout = {
      id: 'default',
      name: 'Default Layout',
      isDefault: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      widgets: [
        {
          id: 'health-overview',
          type: 'health_overview',
          title: 'System Health',
          position: { x: 0, y: 0 },
          size: { width: 4, height: 2 },
          enabled: true,
        },
        {
          id: 'provider-status',
          type: 'provider_status',
          title: 'AI Providers',
          position: { x: 4, y: 0 },
          size: { width: 4, height: 2 },
          enabled: true,
        },
        {
          id: 'active-incidents',
          type: 'active_incidents',
          title: 'Active Incidents',
          position: { x: 8, y: 0 },
          size: { width: 4, height: 2 },
          enabled: true,
        },
      ],
    };

    layouts.set('default', defaultLayout);
    await ctx.storage.set('initialized', true);
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Self-Monitoring plugin unloading...');

    if (updateInterval) {
      clearInterval(updateInterval);
      updateInterval = null;
    }

    activityLog.length = 0;
    layouts.clear();
    eventHandlers.clear();
    updateHandlers.clear();
    await ctx.storage.clear();
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Self-Monitoring plugin enabled');

    const interval = ctx.config.settings.updateInterval as number || 5000;

    // 주기적 업데이트 시작
    updateInterval = setInterval(async () => {
      const overview = await generateOverview(ctx);
      broadcastUpdate({ type: 'overview', data: overview, timestamp: new Date().toISOString() });
    }, interval);

    // 이벤트 리스닝 및 활동 로그 기록
    setupEventListeners(ctx);

    ctx.events.emit('self-monitoring:ready', {});
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Self-Monitoring plugin disabled');

    if (updateInterval) {
      clearInterval(updateInterval);
      updateInterval = null;
    }

    ctx.events.emit('self-monitoring:disabled', {});
  },

  getAPI: (ctx: PluginContext): SelfMonitoringAPI => {
    return {
      getOverview: async () => generateOverview(ctx),

      getMetrics: async (query) => {
        ctx.logger.debug('Getting metrics:', query);

        // 시뮬레이션 데이터 생성
        const dataPoints: TimeSeriesDataPoint[] = [];
        const now = Date.now();
        const intervalMs = query.interval === '1m' ? 60000 : query.interval === '5m' ? 300000 : 3600000;
        const pointCount = 24;

        for (let i = 0; i < pointCount; i++) {
          dataPoints.push({
            timestamp: new Date(now - (pointCount - i) * intervalMs).toISOString(),
            value: Math.random() * 100,
          });
        }

        return {
          name: query.name,
          unit: 'ms',
          dataPoints,
          aggregation: query.aggregation || 'avg',
        };
      },

      getProviderStatus: async (provider) => {
        const providers: AIProvider[] = provider
          ? [provider]
          : ['claude-code', 'gemini', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode', 'gemini-api'];

        return providers.map((p) => ({
          provider: p,
          status: Math.random() > 0.1 ? 'online' as const : 'degraded' as const,
          avgResponseTime: Math.random() * 2000 + 500,
          successRate: Math.random() * 0.1 + 0.9,
          todayRequests: Math.floor(Math.random() * 100),
          lastActivity: new Date().toISOString(),
        }));
      },

      getActivityLog: async (limit = 50) => {
        return activityLog.slice(-limit).reverse();
      },

      saveLayout: async (layout) => {
        layouts.set(layout.id, { ...layout, updatedAt: new Date().toISOString() });
        emitEvent({ type: 'layout:saved', layoutId: layout.id });
      },

      loadLayout: async (layoutId) => {
        const id = layoutId || ctx.config.settings.defaultLayout as string || 'default';
        const layout = layouts.get(id);

        if (!layout) {
          throw new Error(`Layout not found: ${id}`);
        }

        emitEvent({ type: 'layout:loaded', layout });
        return layout;
      },

      subscribeToUpdates: (handler) => {
        updateHandlers.add(handler);
        return () => updateHandlers.delete(handler);
      },

      onEvent: (handler) => {
        eventHandlers.add(handler);
        return () => eventHandlers.delete(handler);
      },
    };
  },
});

// Helper functions
function emitEvent(event: DashboardEvent): void {
  for (const handler of eventHandlers) {
    try {
      handler(event);
    } catch (error) {
      pluginLogger.error('Dashboard event handler error:', error);
    }
  }
}

function broadcastUpdate(update: DashboardUpdate): void {
  for (const handler of updateHandlers) {
    try {
      handler(update);
    } catch (error) {
      pluginLogger.error('Dashboard update handler error:', error);
    }
  }
}

function addActivity(entry: Omit<ActivityEntry, 'id' | 'timestamp'>, ctx: PluginContext): void {
  const maxLog = ctx.config.settings.maxActivityLog as number || 100;

  const fullEntry: ActivityEntry = {
    ...entry,
    id: `act_${Date.now()}`,
    timestamp: new Date().toISOString(),
  };

  activityLog.push(fullEntry);

  // 최대 로그 유지
  while (activityLog.length > maxLog) {
    activityLog.shift();
  }

  emitEvent({ type: 'activity:new', entry: fullEntry });
}

function setupEventListeners(ctx: PluginContext): void {
  // 태스크 이벤트
  ctx.events.on('task:completed', (data: unknown) => {
    addActivity({
      type: 'task_completed',
      description: 'Task completed',
      severity: 'info',
    }, ctx);
  });

  ctx.events.on('task:failed', (data: unknown) => {
    addActivity({
      type: 'task_failed',
      description: 'Task failed',
      severity: 'error',
    }, ctx);
  });

  // 인시던트 이벤트
  ctx.events.on('incident:detected', (data: unknown) => {
    const incident = data as { title: string };
    addActivity({
      type: 'incident_detected',
      description: `Incident: ${incident.title}`,
      severity: 'warning',
    }, ctx);
  });

  ctx.events.on('incident:resolved', (data: unknown) => {
    addActivity({
      type: 'incident_resolved',
      description: 'Incident resolved',
      severity: 'info',
    }, ctx);
  });

  // 병목 이벤트
  ctx.events.on('bottleneck:detected', (data: unknown) => {
    const bottleneck = data as { description: string };
    addActivity({
      type: 'bottleneck_detected',
      description: bottleneck.description,
      severity: 'warning',
    }, ctx);
  });

  // 복구 이벤트
  ctx.events.on('recovery:started', () => {
    addActivity({
      type: 'recovery_started',
      description: 'Recovery attempt started',
      severity: 'info',
    }, ctx);
  });

  ctx.events.on('recovery:completed', (data: unknown) => {
    const attempt = data as { success: boolean };
    addActivity({
      type: 'recovery_completed',
      description: `Recovery ${attempt.success ? 'succeeded' : 'failed'}`,
      severity: attempt.success ? 'info' : 'error',
    }, ctx);
  });

  // Rate limit 이벤트
  ctx.events.on('rate_limit:exceeded', (data: unknown) => {
    const { provider } = data as { provider: AIProvider };
    addActivity({
      type: 'rate_limit_hit',
      description: `Rate limit hit for ${provider}`,
      provider,
      severity: 'warning',
    }, ctx);
  });
}

async function generateOverview(ctx: PluginContext): Promise<DashboardOverview> {
  const keyMetrics: KeyMetrics = {
    totalRequests: Math.floor(Math.random() * 1000),
    successfulRequests: Math.floor(Math.random() * 900),
    avgResponseTime: Math.random() * 2000 + 500,
    errorRate: Math.random() * 0.1,
    activeTasks: Math.floor(Math.random() * 10),
    completedTasks: Math.floor(Math.random() * 50),
    activeDiscussions: Math.floor(Math.random() * 5),
    recoverySuccessRate: Math.random() * 0.2 + 0.8,
  };

  const overview: DashboardOverview = {
    systemStatus: 'healthy',
    components: [
      {
        id: 'api_gateway',
        type: 'api_gateway',
        name: 'NCO API Gateway',
        status: 'healthy',
        lastCheck: new Date().toISOString(),
        failureCount: 0,
      },
      {
        id: 'websocket',
        type: 'websocket',
        name: 'NCO WebSocket',
        status: 'healthy',
        lastCheck: new Date().toISOString(),
        failureCount: 0,
      },
    ],
    providers: [],
    activeIncidents: [],
    activeBottlenecks: [],
    keyMetrics,
    recentActivity: activityLog.slice(-10).reverse(),
    lastUpdated: new Date().toISOString(),
  };

  emitEvent({ type: 'overview:updated', overview });
  return overview;
}

export default selfMonitoringPlugin;
