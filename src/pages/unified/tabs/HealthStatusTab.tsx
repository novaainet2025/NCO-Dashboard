import { AlertTriangle, CheckCircle, Gauge, PauseCircle, PlayCircle, RefreshCw, XCircle } from 'lucide-react';

import React from 'react';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';

interface AIHealthStatus {
  failure_probability: number;
  suggested_action: string;
  status: 'healthy' | 'warning' | 'critical' | 'error';
  is_throttled: boolean;
  is_avoided: boolean;
  last_restart: string | null;
  error?: string;
}

interface DaemonHeartbeat {
  last_beat?: string;
  age_seconds?: number;
  status: 'healthy' | 'stale' | 'not_running' | 'error' | 'unknown';
  message?: string;
}

interface HealthStatusResponse {
  timestamp: string;
  daemon_heartbeat: DaemonHeartbeat;
  ais: Record<string, AIHealthStatus>;
}

interface HealthStatusTabProps {
  healthStatus: HealthStatusResponse | null;
  actionInProgress: Record<string, boolean>;
  onRestart: (aiName: string) => void;
  onThrottle: (aiName: string) => void;
  onUnthrottle: (aiName: string) => void;
}

export const HealthStatusTab: React.FC<HealthStatusTabProps> = ({
  healthStatus,
  actionInProgress,
  onRestart,
  onThrottle,
  onUnthrottle,
}) => {
  const getAIColor = (ai: string) => {
    const normalized = normalizeAIName(ai).toLowerCase();
    switch (normalized) {
      case 'gemini':
        return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
      case 'codex':
        return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800';
      case 'ollama':
        return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800';
      case 'cursor-agent':
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-background/20 border-gray-200 dark:border-gray-800';
      case 'claude-code':
        return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800';
      case 'copilot':
        return 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800';
      default:
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-background/20 border-gray-200 dark:border-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'text-green-600 dark:text-green-400';
      case 'warning': return 'text-yellow-600 dark:text-yellow-400';
      case 'critical': return 'text-red-600 dark:text-red-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  const formatTimeAgo = (timestamp: string) => {
    const now = Date.now();
    const then = new Date(timestamp).getTime();
    const diffSeconds = Math.floor((now - then) / 1000);

    if (diffSeconds < 60) return `${diffSeconds}s ago`;
    if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
    if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
    return `${Math.floor(diffSeconds / 86400)}d ago`;
  };

  const aiEntries = healthStatus && healthStatus.ais ? Object.entries(healthStatus.ais) : [];

  return (
    <div className="space-y-6">
      {/* Daemon Status Banner */}
      {healthStatus && (
        <div className={`border rounded-lg p-4 ${
          healthStatus.daemon_heartbeat.status === 'healthy' ? 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800' :
          healthStatus.daemon_heartbeat.status === 'stale' ? 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800' :
          'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800'
        }`}>
          <div className="flex items-center gap-2 font-semibold">
            {healthStatus.daemon_heartbeat.status === 'healthy' ? (
              <CheckCircle className="h-5 w-5 text-green-600" />
            ) : healthStatus.daemon_heartbeat.status === 'stale' ? (
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-blue-600" />
            )}
            <span className={getStatusColor(healthStatus.daemon_heartbeat.status)}>
              Health Monitoring Daemon: {healthStatus.daemon_heartbeat.status === 'not_running' ? 'NOT CONFIGURED' : healthStatus.daemon_heartbeat.status?.toUpperCase() || 'UNKNOWN'}
            </span>
            {healthStatus.daemon_heartbeat.age_seconds !== undefined && healthStatus.daemon_heartbeat.age_seconds > 0 && (
              <span className="text-sm text-muted-foreground ml-2">
                (last heartbeat: {healthStatus.daemon_heartbeat.age_seconds}s ago)
              </span>
            )}
          </div>
          {healthStatus.daemon_heartbeat.message && (
            <div className="text-sm mt-2 text-muted-foreground">
              {healthStatus.daemon_heartbeat.message}
            </div>
          )}
        </div>
      )}

      {/* AI Health Cards */}
      {aiEntries.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {aiEntries.map(([aiName, status]) => (
            <div key={aiName} className={`border rounded-lg p-6 space-y-4 ${getAIColor(aiName)}`}>
              {/* AI Name Header */}
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold uppercase">{getAIDisplayName(aiName)}</span>
                <div className="flex items-center gap-1">
                  {status.status === 'healthy' ? (
                    <CheckCircle className="h-6 w-6 text-green-500" />
                  ) : status.status === 'warning' ? (
                    <AlertTriangle className="h-6 w-6 text-yellow-500" />
                  ) : status.status === 'critical' ? (
                    <XCircle className="h-6 w-6 text-red-500" />
                  ) : (
                    <XCircle className="h-6 w-6 text-gray-500" />
                  )}
                </div>
              </div>

              {/* Failure Probability Gauge */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Failure Risk</span>
                  <span className={`text-2xl font-bold ${getStatusColor(status.status)}`}>
                    {status.failure_probability}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                  <div
                    className={`h-3 rounded-full transition-all ${
                      status.failure_probability >= 70 ? 'bg-red-500' :
                      status.failure_probability >= 50 ? 'bg-yellow-500' :
                      'bg-green-500'
                    }`}
                    style={{ width: `${status.failure_probability}%` }}
                  />
                </div>
              </div>

              {/* Status Details */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Suggested Action:</span>
                  <span className="font-medium capitalize">{status.suggested_action}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Throttled:</span>
                  <span className={status.is_throttled ? 'text-yellow-600 font-medium' : ''}>
                    {status.is_throttled ? 'Yes' : 'No'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avoided:</span>
                  <span className={status.is_avoided ? 'text-red-600 font-medium' : ''}>
                    {status.is_avoided ? 'Yes' : 'No'}
                  </span>
                </div>
                {status.last_restart && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Restart:</span>
                    <span className="text-xs">{formatTimeAgo(status.last_restart)}</span>
                  </div>
                )}
              </div>

              {/* Control Buttons */}
              <div className="flex gap-2 pt-2 border-t">
                <button
                  onClick={() => onRestart(aiName)}
                  disabled={actionInProgress[aiName]}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                >
                  <RefreshCw className="h-4 w-4" />
                  Restart
                </button>
                {status.is_throttled ? (
                  <button
                    onClick={() => onUnthrottle(aiName)}
                    disabled={actionInProgress[aiName]}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                  >
                    <PlayCircle className="h-4 w-4" />
                    Unthrottle
                  </button>
                ) : (
                  <button
                    onClick={() => onThrottle(aiName)}
                    disabled={actionInProgress[aiName]}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                  >
                    <PauseCircle className="h-4 w-4" />
                    Throttle
                  </button>
                )}
              </div>

              {status.error && (
                <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-2 rounded">
                  Error: {status.error}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          No health data available
        </div>
      )}
    </div>
  );
};
