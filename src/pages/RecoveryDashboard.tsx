import { Activity, AlertTriangle, CheckCircle, Clock, TrendingUp, XCircle } from 'lucide-react';

import { useState, useEffect } from 'react';
import { getAIDisplayName } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';

interface RecoveryStat {
  ai_name: string;
  total_failures: number;
  successful_recoveries: number;
  success_rate: number;
  avg_recovery_time_ms: number;
  distinct_errors: number;
}

interface TimelineEntry {
  timestamp: number;
  time: string;
  task_id: string;
  ai_name: string;
  error_type: string;
  recovery_success: boolean;
  recovery_time_ms: number;
  delegated_to: string | null;
  task_complexity: string;
}

interface CircuitBreakerStatus {
  status: string;
  healthy: boolean;
  failure_count: number;
  last_failure: string | null;
  state_color: string;
}

interface HealthStatus {
  overall_status: 'healthy' | 'warning' | 'critical' | 'degraded';
  health_percentage: number;
  healthy_ais: number;
  total_ais: number;
  circuit_breakers: Record<string, CircuitBreakerStatus>;
  global_circuit_breaker: {
    status: string;
    failure_count: number;
    healthy: boolean;
  };
  recent_failures: {
    count: number;
    period: string;
  };
}

type TimeWindow = '1h' | '24h' | '7d' | '30d';

export function RecoveryDashboard() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<RecoveryStat[]>([]);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [reliability, setReliability] = useState<Record<string, number>>({});
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('24h');
  const [loading, setLoading] = useState(true);

    const toNumber = (value: unknown, fallback = 0): number => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === 'string') {
        const parsed = parseFloat(value);
        return Number.isFinite(parsed) ? parsed : fallback;
      }
      return fallback;
    };

    const parseStatsResponse = (data: unknown): RecoveryStat[] => {
      if (!data || typeof data !== 'object') {
        return [];
      }

      const payload = data as Record<string, unknown>;

      if (Array.isArray(payload.stats)) {
        return payload.stats as RecoveryStat[];
      }

      if (payload.by_ai && typeof payload.by_ai === 'object') {
        const byAI = payload.by_ai as Record<string, unknown>;
        return Object.entries(byAI).map(([ai, rawValue]) => {
          const value = (typeof rawValue === 'object' && rawValue !== null)
            ? (rawValue as Record<string, unknown>)
            : {};

          const successful = toNumber(value.successful);
          const failed = toNumber(value.failed);

          return {
            ai_name: ai,
            total_failures: failed,
            successful_recoveries: successful,
            success_rate: toNumber(value.success_rate),
            avg_recovery_time_ms: toNumber(value.avg_recovery_time_ms),
            distinct_errors: toNumber(value.distinct_errors)
          };
        });
      }

      return [];
    };

    const parseTimelineResponse = (data: unknown): TimelineEntry[] => {
      if (!data || typeof data !== 'object') {
        return [];
      }
      const payload = data as Record<string, unknown>;
      if (Array.isArray(payload.timeline)) {
        return payload.timeline as TimelineEntry[];
      }
      if (Array.isArray(payload.events)) {
        return payload.events as TimelineEntry[];
      }
      return [];
    };

    const parseReliabilityResponse = (data: unknown): Record<string, number> => {
      if (!data || typeof data !== 'object') {
        return {};
      }

      const payload = data as Record<string, unknown>;
      const entries = Array.isArray(payload.scores)
        ? (payload.scores as Array<Record<string, unknown>>)
        : Array.isArray(payload.reliability)
          ? (payload.reliability as Array<Record<string, unknown>>)
          : [];

      return entries.reduce<Record<string, number>>((acc, item) => {
        const ai = (item.ai ?? item.ai_name) as string | undefined;
        if (ai) {
          const score = item.score ?? item.reliability_score;
          acc[ai] = toNumber(score);
        }
        return acc;
      }, {});
    };

    // Fetch all dashboard data
  const fetchData = async () => {
    try {
      setLoading(true);

      // Parallel fetch all APIs
      const [statsRes, timelineRes, reliabilityRes, healthRes] = await Promise.all([
        fetch(`/api/recovery/stats?window=${timeWindow}`),
        fetch(`/api/recovery/timeline?window=${timeWindow}&limit=20`),
        fetch(`/api/recovery/reliability?window=${timeWindow}`),
        fetch('/api/recovery/health')
      ]);

      if (statsRes.ok) {
        const data = await statsRes.json();
          setStats(parseStatsResponse(data));
      }

      if (timelineRes.ok) {
        const data = await timelineRes.json();
          setTimeline(parseTimelineResponse(data));
      }

      if (reliabilityRes.ok) {
        const data = await reliabilityRes.json();
          setReliability(parseReliabilityResponse(data));
      }

      if (healthRes.ok) {
        const data = await healthRes.json();
        setHealth(data);
      }
    } catch (error) {
      // [REMOVED] console.error('Error fetching recovery data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(fetchData, 30000);
    // return () => clearInterval(interval);
  }, [timeWindow]);

    const getAIColor = (ai: string) => {
      switch (ai) {
        case 'gemini':
          return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20';
        case 'codex':
          return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20';
        case 'ollama':
          return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20';
        case 'claude-code':
          return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20';
        case 'cursor-agent':
          return 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-900/20';
        case 'copilot':
          return 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20';
        case 'message-monitor':
          return 'text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-900/20';
        default:
          return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-background/20';
      }
    };

  const getHealthColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'text-green-600 dark:text-green-400';
      case 'warning':
      case 'degraded': return 'text-yellow-600 dark:text-yellow-400';
      case 'critical': return 'text-red-600 dark:text-red-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">{t('common.loading')}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <Activity className="h-8 w-8 text-primary" />
            <h2 className="text-3xl font-bold tracking-tight">{t('recovery.title')}</h2>
          </div>

          {/* Time Window Selector */}
          <div className="flex gap-2">
            {(['1h', '24h', '7d', '30d'] as TimeWindow[]).map((window) => (
              <button
                key={window}
                onClick={() => setTimeWindow(window)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  timeWindow === window
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted hover:bg-muted/80'
                }`}
              >
                {window.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <p className="text-muted-foreground">
          {t('recovery.subtitle')}
        </p>
      </div>

      {/* Health Status Banner */}
      {health && (
        <div className={`border rounded-lg p-4 ${
          health.overall_status === 'healthy' ? 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800' :
          health.overall_status === 'warning' || health.overall_status === 'degraded' ? 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800' :
          'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800'
        }`}>
          <div className="flex items-center gap-2 font-semibold mb-2">
            {health.overall_status === 'healthy' ? <CheckCircle className="h-5 w-5 text-green-600" /> :
             health.overall_status === 'warning' || health.overall_status === 'degraded' ? <AlertTriangle className="h-5 w-5 text-yellow-600" /> :
             <XCircle className="h-5 w-5 text-red-600" />}
            <span className={getHealthColor(health.overall_status)}>
              {t('recovery.systemStatus')}: {health.overall_status.toUpperCase()} ({health.health_percentage}%)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            {Object.entries(health.circuit_breakers).map(([ai, breaker]) => (
              <div key={ai} className="flex items-center justify-between">
                <span className="font-medium capitalize">{ai}:</span>
                <span className={breaker.healthy ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                  {breaker.healthy ? `✓ ${t('common.healthy')}` : `✗ ${breaker.failure_count} ${t('recovery.failures')}`}
                </span>
              </div>
            ))}
          </div>
          {health.recent_failures.count > 0 && (
            <div className="mt-3 pt-3 border-t text-sm text-muted-foreground">
              {t('recovery.recentFailures')} ({health.recent_failures.period}): {health.recent_failures.count}
            </div>
          )}
        </div>
      )}

      {/* Recovery Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat) => (
          <div key={stat.ai_name} className="border rounded-lg p-6 space-y-4">
            {/* AI Name Header */}
            <div className="flex items-center justify-between">
              <span className={`px-3 py-1 rounded-full text-sm font-semibold uppercase ${getAIColor(stat.ai_name)}`}>
                {getAIDisplayName(stat.ai_name)}
              </span>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <TrendingUp className="h-4 w-4" />
                <span className="font-mono">{reliability[stat.ai_name] || 85}/100</span>
              </div>
            </div>

            {/* Success Rate */}
            <div>
              <div className="text-3xl font-bold">
                {stat.success_rate.toFixed(1)}%
              </div>
              <div className="text-sm text-muted-foreground">{t('recovery.successRate')}</div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="font-semibold">{stat.total_failures}</div>
                <div className="text-muted-foreground">{t('recovery.failures')}</div>
              </div>
              <div>
                <div className="font-semibold">{stat.successful_recoveries}</div>
                <div className="text-muted-foreground">{t('recovery.recovered')}</div>
              </div>
              <div>
                <div className="font-semibold">{formatTime(stat.avg_recovery_time_ms)}</div>
                <div className="text-muted-foreground">{t('recovery.avgTime')}</div>
              </div>
              <div>
                <div className="font-semibold">{stat.distinct_errors}</div>
                <div className="text-muted-foreground">{t('recovery.errorTypes')}</div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className={`h-2 rounded-full ${
                  stat.success_rate >= 90 ? 'bg-green-500' :
                  stat.success_rate >= 70 ? 'bg-yellow-500' :
                  'bg-red-500'
                }`}
                style={{ width: `${stat.success_rate}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Timeline */}
      <div className="border rounded-lg p-6">
        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5" />
          {t('recovery.recentEvents')}
        </h3>

        {timeline.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {t('recovery.noEvents')}
          </div>
        ) : (
          <div className="space-y-2">
            {timeline.map((entry, idx) => (
              <div
                key={`${entry.task_id}-${idx}`}
                className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors text-sm"
              >
                {/* Status Icon */}
                <div>
                  {entry.recovery_success ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                </div>

                {/* Time */}
                <div className="w-36 text-muted-foreground font-mono text-xs">
                  {entry.time}
                </div>

                {/* AI Name */}
                <span className={`px-2 py-1 rounded text-xs font-semibold uppercase ${getAIColor(entry.ai_name)}`}>
                  {getAIDisplayName(entry.ai_name)}
                </span>

                {/* Error Type */}
                <div className="flex-1">
                  <span className="font-medium">{entry.error_type}</span>
                  {entry.delegated_to && (
                    <span className="text-muted-foreground ml-2">
                      → {t('recovery.delegatedTo')} <span className="font-medium capitalize">{entry.delegated_to}</span>
                    </span>
                  )}
                </div>

                {/* Recovery Time */}
                {entry.recovery_success && (
                  <div className="text-muted-foreground font-mono">
                    {formatTime(entry.recovery_time_ms)}
                  </div>
                )}

                {/* Task Complexity */}
                <div className="text-xs text-muted-foreground capitalize">
                  {entry.task_complexity}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Summary Info */}
      <div className="bg-muted/30 border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-3">{t('recovery.phase3Features')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="font-medium text-green-600 dark:text-green-400 mb-1">{t('recovery.analyticsFoundation')}</div>
            <div className="text-muted-foreground">{t('recovery.analyticsFoundationDesc')}</div>
          </div>
          <div>
            <div className="font-medium text-blue-600 dark:text-blue-400 mb-1">{t('recovery.strategyOptimizer')}</div>
            <div className="text-muted-foreground">{t('recovery.strategyOptimizerDesc')}</div>
          </div>
          <div>
            <div className="font-medium text-purple-600 dark:text-purple-400 mb-1">{t('recovery.predictiveDetector')}</div>
            <div className="text-muted-foreground">{t('recovery.predictiveDetectorDesc')}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
