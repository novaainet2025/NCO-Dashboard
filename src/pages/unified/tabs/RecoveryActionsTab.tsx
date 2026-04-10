import { Activity, CheckCircle, Clock, ExternalLink, TrendingUp, XCircle } from 'lucide-react';

import React from 'react';
import { useNavigation } from '@/context/NavigationContext';
import { getAIDisplayName } from '@/lib/utils';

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

interface RecoveryActionsTabProps {
  stats: RecoveryStat[];
  timeline: TimelineEntry[];
  reliability: Record<string, number>;
  health: HealthStatus | null;
  timeWindow: TimeWindow;
  onTimeWindowChange: (window: TimeWindow) => void;
}

export const RecoveryActionsTab: React.FC<RecoveryActionsTabProps> = ({
  stats,
  timeline,
  reliability,
  health,
  timeWindow,
  onTimeWindowChange,
}) => {
  const { navigate } = useNavigation();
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
      default:
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-background/20';
    }
  };

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  return (
    <div className="space-y-6">
      {/* Header with Self-Healing Link and Time Window Selector */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/self-healing')}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium"
        >
          <ExternalLink className="h-4 w-4" />
          Open Self-Healing Dashboard
        </button>
        <div className="flex gap-2">
          {(['1h', '24h', '7d', '30d'] as TimeWindow[]).map((window) => (
          <button
            key={window}
            onClick={() => onTimeWindowChange(window)}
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

      {/* Health Status Banner */}
      {health && (
        <div className={`border rounded-lg p-4 ${
          health.overall_status === 'healthy' ? 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800' :
          health.overall_status === 'warning' || health.overall_status === 'degraded' ? 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800' :
          'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800'
        }`}>
          <div className="flex items-center gap-2 font-semibold mb-2">
            {health.overall_status === 'healthy' ? <CheckCircle className="h-5 w-5 text-green-600" /> :
             health.overall_status === 'warning' || health.overall_status === 'degraded' ? <Activity className="h-5 w-5 text-yellow-600" /> :
             <XCircle className="h-5 w-5 text-red-600" />}
            <span>
              System Status: {health.overall_status.toUpperCase()} ({health.health_percentage}%)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            {Object.entries(health.circuit_breakers).map(([ai, breaker]) => (
              <div key={ai} className="flex items-center justify-between">
                <span className="font-medium capitalize">{ai}:</span>
                <span className={breaker.healthy ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                  {breaker.healthy ? 'Healthy' : `${breaker.failure_count} failures`}
                </span>
              </div>
            ))}
          </div>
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
              <div className="text-sm text-muted-foreground">Success Rate</div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="font-semibold">{stat.total_failures}</div>
                <div className="text-muted-foreground">Failures</div>
              </div>
              <div>
                <div className="font-semibold">{stat.successful_recoveries}</div>
                <div className="text-muted-foreground">Recovered</div>
              </div>
              <div>
                <div className="font-semibold">{formatTime(stat.avg_recovery_time_ms)}</div>
                <div className="text-muted-foreground">Avg Time</div>
              </div>
              <div>
                <div className="font-semibold">{stat.distinct_errors}</div>
                <div className="text-muted-foreground">Error Types</div>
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
          Recent Recovery Events
        </h3>

        {timeline.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No recovery events in the selected time window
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
                      delegated to <span className="font-medium capitalize">{entry.delegated_to}</span>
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
    </div>
  );
};
