import { Activity, AlertTriangle, Check, CheckCircle, Clock, Gauge, Info, PauseCircle, PlayCircle, RefreshCw, XCircle } from 'lucide-react';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';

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

interface Alert {
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  ai: string;
  message: string;
  daemon?: string;
  source?: string;
}

interface AlertsResponse {
  alerts: Alert[];
  total: number;
}

export function HealthMonitoringPage() {
  const { t } = useTranslation();
  const [healthStatus, setHealthStatus] = useState<HealthStatusResponse | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionInProgress, setActionInProgress] = useState<Record<string, boolean>>({});

  const buildFallbackHealthStatus = useCallback((message: string): HealthStatusResponse => ({
    timestamp: new Date().toISOString(),
    daemon_heartbeat: {
      status: 'not_running',
      message,
    },
    ais: {},
  }), []);

  // Fetch health status with memoization to prevent unnecessary updates
  const fetchHealthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/health/status');
      if (!res.ok) {
        setHealthStatus(prev => prev ?? buildFallbackHealthStatus('Health API unavailable'));
        return;
      }
      const data = await res.json().catch(() => null);
      if (!data) {
        setHealthStatus(prev => prev ?? buildFallbackHealthStatus('Health API returned no data'));
        return;
      }
      const normalizedAis = Object.entries(data.ais ?? {}).reduce((acc, [key, value]) => {
        const normalizedKey = normalizeAIName(key) as string;
        acc[normalizedKey] = value as AIHealthStatus;
        return acc;
      }, {} as Record<string, AIHealthStatus>);

      const normalizedData: HealthStatusResponse = {
        timestamp: typeof data.timestamp === 'string' ? data.timestamp : new Date().toISOString(),
        daemon_heartbeat: data.daemon_heartbeat && typeof data.daemon_heartbeat === 'object'
          ? {
              status: data.daemon_heartbeat.status ?? 'unknown',
              age_seconds: data.daemon_heartbeat.age_seconds,
              last_beat: data.daemon_heartbeat.last_beat,
              message: data.daemon_heartbeat.message,
            }
          : buildFallbackHealthStatus('Health daemon unavailable').daemon_heartbeat,
        ais: normalizedAis,
      };

      // Only update if data actually changed (compare timestamps and key fields)
      setHealthStatus(prev => {
        if (!prev) return normalizedData;

        // Quick comparison - check timestamp first
        if (prev.timestamp === normalizedData.timestamp) {
          return prev; // Return previous if timestamp unchanged
        }

        // Deep comparison for ais and daemon_heartbeat
        const prevAisStr = JSON.stringify(prev.ais || {});
        const dataAisStr = JSON.stringify(normalizedData.ais || {});
        const prevHbStr = JSON.stringify(prev.daemon_heartbeat || {});
        const dataHbStr = JSON.stringify(normalizedData.daemon_heartbeat || {});

        if (prevAisStr === dataAisStr && prevHbStr === dataHbStr) {
          // Data unchanged, but timestamp updated - return with new timestamp
          return { ...prev, timestamp: normalizedData.timestamp };
        }

        return normalizedData;
      });
    } catch (error) {
      // [REMOVED] console.error('Error fetching health status:', error);
      setHealthStatus(prev => prev ?? buildFallbackHealthStatus('Health API error'));
    }
  }, [buildFallbackHealthStatus]);

  // Fetch alerts with memoization
  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/health/alerts?limit=20');
      if (res.ok) {
        const data: AlertsResponse = await res.json();
        // Only update if data actually changed
        setAlerts(prev => {
          if (JSON.stringify(prev) === JSON.stringify(data.alerts)) {
            return prev; // Return previous if unchanged
          }
          return data.alerts;
        });
      }
    } catch (error) {
      // [REMOVED] console.error('Error fetching alerts:', error);
    }
  }, []);

  // Fetch all data - optimized to prevent flickering
  const fetchData = useCallback(async (showLoading = false) => {
    if (showLoading && !loading) {
      setLoading(true);
    }
    try {
      await Promise.all([fetchHealthStatus(), fetchAlerts()]);
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, [loading, fetchHealthStatus, fetchAlerts]);

  useEffect(() => {
    // Initial load with loading indicator
    fetchData(true);

    // Auto-refresh disabled - manual refresh for data stability
    // const interval = setInterval(() => {
    //   fetchData(false);
    // }, 5000);
    // return () => clearInterval(interval);
  }, [fetchData]);

  // Manual restart
  const handleRestart = async (aiName: string) => {
    const displayName = getAIDisplayName(aiName);
    if (!confirm(t('health.monitoring.confirmRestart', { ai: displayName }))) return;

    setActionInProgress(prev => ({ ...prev, [aiName]: true }));
    try {
      const res = await fetch('/api/health/restart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai: aiName })
      });
      if (res.ok) {
        await res.json(); // Check response is valid
        alert(t('health.monitoring.restartSuccess', { ai: displayName }));
        await fetchData(false);
      } else {
        const error = await res.json();
        alert(t('health.monitoring.restartFailed', { ai: displayName, error: error.error || 'Unknown error' }));
      }
    } catch (error) {
      // [REMOVED] console.error('Error restarting AI:', error);
      alert(t('health.monitoring.restartError', { ai: displayName, error: error instanceof Error ? error.message : 'Unknown error' }));
    } finally {
      setActionInProgress(prev => ({ ...prev, [aiName]: false }));
    }
  };

  // Manual throttle
  const handleThrottle = async (aiName: string) => {
    const displayName = getAIDisplayName(aiName);
    const duration = prompt(t('health.monitoring.throttleDurationPrompt'), '300');
    if (!duration) return;

    const durationNum = parseInt(duration);
    if (isNaN(durationNum) || durationNum < 60 || durationNum > 1800) {
      alert(t('health.monitoring.invalidDuration'));
      return;
    }

    setActionInProgress(prev => ({ ...prev, [aiName]: true }));
    try {
      const res = await fetch(`/api/health/throttle/${aiName}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration: durationNum })
      });
      if (res.ok) {
        alert(t('health.monitoring.throttleSuccess', { ai: displayName, duration: durationNum }));
        await fetchData(false);
      } else {
        const error = await res.json();
        alert(t('health.monitoring.throttleFailed', { ai: displayName, error: error.error }));
      }
    } catch (error) {
      // [REMOVED] console.error('Error throttling AI:', error);
      alert(t('health.monitoring.throttleError', { ai: displayName }));
    } finally {
      setActionInProgress(prev => ({ ...prev, [aiName]: false }));
    }
  };

  // Remove throttle
  const handleUnthrottle = async (aiName: string) => {
    const displayName = getAIDisplayName(aiName);
    setActionInProgress(prev => ({ ...prev, [aiName]: true }));
    try {
      const res = await fetch(`/api/health/throttle/${aiName}`, { method: 'DELETE' });
      if (res.ok) {
        alert(t('health.monitoring.unthrottleSuccess', { ai: displayName }));
        await fetchData(false);
      } else {
        const error = await res.json();
        alert(t('health.monitoring.unthrottleFailed', { ai: displayName, error: error.error }));
      }
    } catch (error) {
      // [REMOVED] console.error('Error removing throttle:', error);
      alert(t('health.monitoring.unthrottleError'));
    } finally {
      setActionInProgress(prev => ({ ...prev, [aiName]: false }));
    }
  };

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
          return 'text-foreground bg-background border-border';
        case 'claude-code':
          return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800';
        case 'message-monitor':
          return 'text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-900/20 border-pink-200 dark:border-pink-800';
        case 'copilot':
          return 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800';
        case 'system':
          return 'text-foreground bg-background border-border';
        default:
          return 'text-foreground bg-background border-border';
      }
    };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'text-green-600 dark:text-green-400';
      case 'warning': return 'text-yellow-600 dark:text-yellow-400';
      case 'critical': return 'text-red-600 dark:text-red-400';
      default: return 'text-foreground';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'info': return 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300';
      case 'warning': return 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-700 dark:text-yellow-300';
      case 'critical': return 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300';
      default: return 'bg-background border-border text-foreground';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  const formatTimeAgo = (timestamp: string) => {
    const now = Date.now();
    const then = new Date(timestamp).getTime();
    const diffSeconds = Math.floor((now - then) / 1000);

    if (diffSeconds < 60) return t('health.monitoring.timeAgoSeconds', { seconds: diffSeconds });
    if (diffSeconds < 3600) return t('health.monitoring.timeAgoMinutes', { minutes: Math.floor(diffSeconds / 60) });
    if (diffSeconds < 86400) return t('health.monitoring.timeAgoHours', { hours: Math.floor(diffSeconds / 3600) });
    return t('health.monitoring.timeAgoDays', { days: Math.floor(diffSeconds / 86400) });
  };

  // Memoize AI entries to prevent unnecessary re-renders
  const aiEntries = useMemo(() => {
    if (!healthStatus || !healthStatus.ais) return [];
    return Object.entries(healthStatus.ais);
  }, [healthStatus]);

  // Safe daemon heartbeat access with fallback
  const daemonHeartbeat = healthStatus?.daemon_heartbeat ?? {
    status: 'not_running',
    message: t('health.monitoring.noHealthData'),
    age_seconds: undefined,
    last_beat: undefined,
  };

  if (loading && !healthStatus) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">{t('health.monitoring.loadingData')}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Activity className="h-8 w-8 text-primary" />
          <h2 className="text-3xl font-bold tracking-tight">{t('health.monitoring.title')}</h2>
        </div>
        <p className="text-muted-foreground">
          {t('health.monitoring.subtitle')}
        </p>
      </div>

      {/* Daemon Status Banner */}
      {healthStatus && (
        <div className={`border rounded-lg p-4 ${
          daemonHeartbeat.status === 'healthy' ? 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800' :
          daemonHeartbeat.status === 'stale' ? 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800' :
          'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800'
        }`}>
          <div className="flex items-center gap-2 font-semibold">
            {daemonHeartbeat.status === 'healthy' ? (
              <CheckCircle className="h-5 w-5 text-green-600" />
            ) : daemonHeartbeat.status === 'stale' ? (
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-blue-600" />
            )}
            <span className={getStatusColor(daemonHeartbeat.status)}>
              {t('health.monitoring.daemonLabel')}: {daemonHeartbeat.status === 'not_running' ? t('health.monitoring.notConfigured') : daemonHeartbeat.status?.toUpperCase() || t('health.monitoring.unknown')}
            </span>
            {daemonHeartbeat.age_seconds !== undefined && daemonHeartbeat.age_seconds > 0 && (
              <span className="text-sm text-muted-foreground ml-2">
                ({t('health.monitoring.lastHeartbeat', { seconds: daemonHeartbeat.age_seconds })})
              </span>
            )}
          </div>
          {daemonHeartbeat.message && (
            <div className="text-sm mt-2 text-muted-foreground">
              {daemonHeartbeat.message}
            </div>
          )}
        </div>
      )}

      {/* AI Health Cards */}
      {healthStatus && aiEntries.length > 0 && (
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
                  <span className="text-sm font-medium">{t('health.monitoring.failureRisk')}</span>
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
                  <span className="text-muted-foreground">{t('health.monitoring.suggestedAction')}:</span>
                  <span className="font-medium capitalize">{status.suggested_action}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('health.monitoring.throttled')}:</span>
                  <span className={status.is_throttled ? 'text-yellow-600 font-medium' : ''}>
                    {status.is_throttled ? t('common.yes') : t('common.no')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('health.monitoring.avoided')}:</span>
                  <span className={status.is_avoided ? 'text-red-600 font-medium' : ''}>
                    {status.is_avoided ? t('common.yes') : t('common.no')}
                  </span>
                </div>
                {status.last_restart && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('health.monitoring.lastRestart')}:</span>
                    <span className="text-xs">{formatTimeAgo(status.last_restart)}</span>
                  </div>
                )}
              </div>

              {/* Control Buttons */}
              <div className="flex gap-2 pt-2 border-t">
                <button
                  onClick={() => handleRestart(aiName)}
                  disabled={actionInProgress[aiName]}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                >
                  <RefreshCw className="h-4 w-4" />
                  {t('health.monitoring.restart')}
                </button>
                {status.is_throttled ? (
                  <button
                    onClick={() => handleUnthrottle(aiName)}
                    disabled={actionInProgress[aiName]}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                  >
                    <PlayCircle className="h-4 w-4" />
                    {t('health.monitoring.unthrottle')}
                  </button>
                ) : (
                  <button
                    onClick={() => handleThrottle(aiName)}
                    disabled={actionInProgress[aiName]}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                  >
                    <PauseCircle className="h-4 w-4" />
                    {t('health.monitoring.throttle')}
                  </button>
                )}
              </div>

              {status.error && (
                <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-2 rounded">
                  {t('common.error')}: {status.error}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Alert Timeline */}
      <div className="border rounded-lg p-6">
        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5" />
          {t('health.monitoring.recentAlerts')}
        </h3>

        {alerts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {t('health.monitoring.noAlerts')}
          </div>
        ) : (
          <div className="space-y-2">
            {alerts.map((alert, idx) => (
              <div
                key={`${alert.timestamp}-${idx}`}
                className={`flex items-center gap-4 p-3 rounded-lg border ${getSeverityColor(alert.severity)}`}
              >
                {/* Severity Icon */}
                <div>
                  {alert.severity === 'critical' ? (
                    <XCircle className="h-5 w-5 text-red-500" />
                  ) : alert.severity === 'warning' ? (
                    <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  ) : (
                    <CheckCircle className="h-5 w-5 text-blue-500" />
                  )}
                </div>

                {/* Timestamp */}
                <div className="w-40 text-xs text-muted-foreground">
                  {formatTimestamp(alert.timestamp)}
                </div>

                {/* AI Name */}
                <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${getAIColor(alert.ai)}`}>
                  {getAIDisplayName(alert.ai)}
                </span>

                {/* Message */}
                <div className="flex-1">
                  <span className="text-sm">{alert.message}</span>
                </div>

                {/* Source */}
                {alert.source && (
                  <div className="text-xs text-muted-foreground capitalize">
                    {alert.source}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info Panel */}
      <div className="bg-muted/30 border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-3">{t('health.monitoring.features')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="font-medium text-green-600 dark:text-green-400 mb-1">{t('health.monitoring.featurePredictive')}</div>
            <div className="text-muted-foreground">{t('health.monitoring.featurePredictiveDesc')}</div>
          </div>
          <div>
            <div className="font-medium text-blue-600 dark:text-blue-400 mb-1">{t('health.monitoring.featureRemediation')}</div>
            <div className="text-muted-foreground">{t('health.monitoring.featureRemediationDesc')}</div>
          </div>
          <div>
            <div className="font-medium text-purple-600 dark:text-purple-400 mb-1">{t('health.monitoring.featureControl')}</div>
            <div className="text-muted-foreground">{t('health.monitoring.featureControlDesc')}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
