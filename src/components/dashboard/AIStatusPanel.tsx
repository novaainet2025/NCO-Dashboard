import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useThrottle } from '@/lib/optimization/debounce';
import { useAIProviders } from '@/context/AIProviderContext';

/**
 * AIStatusPanel Component
 *
 * OPTIMIZED: React.memo + useMemo + useCallback + throttled updates
 * Reduces re-renders from 5-second polling
 * ENHANCED: Integrates with AIProviderContext for enabled/disabled filtering
 */

interface AIAvailabilityCheck {
  daemon_running: boolean;
  queue_accepting: boolean;
  not_busy: boolean;
  rate_limit_ok: boolean;
  health_ok: boolean;
}

interface AIAvailability {
  ai: string;
  available: boolean;
  checks: AIAvailabilityCheck;
  timestamp: string;
}

interface AIHeartbeat {
  ai: string;
  healthy: boolean;
  last_heartbeat_age: number;
}

interface AIQueue {
  ai: string;
  queue_length: number;
  queue_key: string;
  threshold: number;
  accepting: boolean;
}

interface AIRateLimit {
  ai: string;
  current_count: number;
  max_rpm: number;
  percentage: number;
  available: boolean;
}

interface ComprehensiveStatus {
  availability: AIAvailability[];
  heartbeats: AIHeartbeat[];
  queues: AIQueue[];
  rate_limits: AIRateLimit[];
  timestamp: string;
}

const AIStatusPanel: React.FC = React.memo(() => {
  const [status, setStatus] = useState<ComprehensiveStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Get enabled provider filter from AIProviderContext
  const { isProviderEnabled } = useAIProviders();

  // OPTIMIZED: Memoize fetchStatus to avoid recreating on every render
  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/ai-status/comprehensive');
      if (!res.ok) throw new Error('Failed to fetch AI status');
      const data = await res.json();
      setStatus(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, []);

  // OPTIMIZED: Throttle fetch to prevent excessive API calls
  const throttledFetch = useThrottle(fetchStatus, 3000);

  useEffect(() => {
    fetchStatus();
    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(throttledFetch, 5000);
    // return () => clearInterval(interval);
  }, [fetchStatus, throttledFetch]);

  // OPTIMIZED: Memoize color getters (stable function references)
  const getAIColor = useCallback((ai: string): string => {
    const colors: Record<string, string> = {
      'gemini': 'blue',
      'codex': 'green',
      'ollama': 'teal',
      'cursor-agent': 'purple',
      'claude-code': 'orange'
    };
    return colors[ai] || 'gray';
  }, []);

  // Get border color class (static Tailwind classes)
  const getBorderColorClass = useCallback((ai: string): string => {
    const colorMap: Record<string, string> = {
      'gemini': 'border-blue-500',
      'codex': 'border-green-500',
      'ollama': 'border-teal-500',
      'cursor-agent': 'border-purple-500',
      'claude-code': 'border-orange-500',
      'copilot': 'border-pink-500',
    };
    return colorMap[ai] || 'border-gray-500';
  }, []);

  const getHeartbeatAgeColor = useCallback((age: number): string => {
    if (age < 60) return 'text-green-600';
    if (age < 180) return 'text-yellow-600';
    return 'text-red-600';
  }, []);

  const getRateLimitColor = useCallback((percentage: number): string => {
    if (percentage < 50) return 'bg-green-500';
    if (percentage < 80) return 'bg-yellow-500';
    return 'bg-red-500';
  }, []);

  if (loading) {
    return (
      <div className="bg-card text-card-foreground rounded-lg shadow-md p-6 border">
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-card text-card-foreground rounded-lg shadow-md p-6 border">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-red-800 dark:text-red-200">Error: {error}</p>
        </div>
      </div>
    );
  }

  if (!status) return null;

  // Filter status data to only show enabled providers
  const filteredAvailability = status.availability.filter(ai => isProviderEnabled(ai.ai));
  const filteredHeartbeats = status.heartbeats.filter(hb => isProviderEnabled(hb.ai));
  const filteredQueues = status.queues.filter(q => isProviderEnabled(q.ai));
  const filteredRateLimits = status.rate_limits.filter(rl => isProviderEnabled(rl.ai));

  return (
    <div className="space-y-6">
      {/* AI Availability Cards - Only shows enabled providers */}
      <div>
        <h2 className="text-xl font-semibold text-foreground mb-4">
          AI Availability Status
          <span className="text-sm font-normal text-muted-foreground ml-2">
            ({filteredAvailability.length}/{status.availability.length} enabled)
          </span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {filteredAvailability.map((ai) => {
            const color = getAIColor(ai.ai);
            const heartbeat = status.heartbeats.find(h => h.ai === ai.ai);
            const queue = status.queues.find(q => q.ai === ai.ai);
            const rateLimit = status.rate_limits.find(r => r.ai === ai.ai);

            return (
              <div
                key={ai.ai}
                className={`bg-card text-card-foreground rounded-lg shadow-md p-4 border-l-4 ${getBorderColorClass(ai.ai)} border`}
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-medium text-foreground capitalize">{ai.ai}</h3>
                  <div className={`w-3 h-3 rounded-full ${ai.available ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                </div>

                <div className="space-y-2 text-sm">
                  {/* Checks */}
                  <div className="flex items-center gap-2">
                    <span className={ai.checks.daemon_running ? 'text-green-600' : 'text-red-600'}>
                      {ai.checks.daemon_running ? '✓' : '✗'}
                    </span>
                    <span className="text-muted-foreground">Daemon</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={ai.checks.queue_accepting ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                      {ai.checks.queue_accepting ? '✓' : '✗'}
                    </span>
                    <span className="text-muted-foreground">Queue ({queue?.queue_length || 0}/{queue?.threshold || 50})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={ai.checks.not_busy ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                      {ai.checks.not_busy ? '✓' : '✗'}
                    </span>
                    <span className="text-muted-foreground">Not Busy</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={ai.checks.rate_limit_ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                      {ai.checks.rate_limit_ok ? '✓' : '✗'}
                    </span>
                    <span className="text-muted-foreground">
                      Rate ({rateLimit?.current_count || 0}/{rateLimit?.max_rpm || 0})
                      {!ai.checks.rate_limit_ok && rateLimit && (
                        <span className="ml-2 text-xs text-red-600 dark:text-red-400">LIMITED</span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={ai.checks.health_ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                      {ai.checks.health_ok ? '✓' : '✗'}
                    </span>
                    <span className={`text-muted-foreground ${heartbeat ? getHeartbeatAgeColor(heartbeat.last_heartbeat_age) : ''}`}>
                      Heartbeat ({heartbeat?.last_heartbeat_age || 'N/A'}s)
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rate Limit Chart - Only enabled providers */}
      <div className="bg-card text-card-foreground rounded-lg shadow-md p-6 border">
        <h2 className="text-xl font-semibold text-foreground mb-4">Rate Limit Usage</h2>
        <div className="space-y-4">
          {filteredRateLimits.map((rl) => (
            <div key={rl.ai}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-foreground capitalize">{rl.ai}</span>
                <span className="text-sm text-muted-foreground">
                  {rl.current_count}/{rl.max_rpm} ({rl.percentage}%)
                </span>
              </div>
              <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${getRateLimitColor(rl.percentage)}`}
                  style={{ width: `${Math.min(rl.percentage, 100)}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Heartbeat Monitor - Only enabled providers */}
      <div className="bg-card text-card-foreground rounded-lg shadow-md p-6 border">
        <h2 className="text-xl font-semibold text-foreground mb-4">Heartbeat Status</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {filteredHeartbeats.map((hb) => (
            <div
              key={hb.ai}
              className={`p-4 rounded-lg border-2 ${
                hb.healthy ? 'bg-green-50 border-green-300' : 'bg-red-50 border-red-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-foreground capitalize">{hb.ai}</span>
                {hb.healthy ? (
                  <svg className="w-5 h-5 text-green-500 animate-pulse" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                )}
              </div>
              <div className={`text-2xl font-bold ${getHeartbeatAgeColor(hb.last_heartbeat_age)}`}>
                {hb.last_heartbeat_age}s
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {hb.healthy ? 'Healthy' : 'Unhealthy'}
              </div>
              {/* Progress bar */}
              <div className="w-full bg-muted rounded-full h-2 mt-2 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    hb.last_heartbeat_age < 60 ? 'bg-green-500' :
                    hb.last_heartbeat_age < 180 ? 'bg-yellow-500' :
                    'bg-red-500'
                  }`}
                  style={{ width: `${Math.min((hb.last_heartbeat_age / 300) * 100, 100)}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Queue Status - Only enabled providers */}
      <div className="bg-card text-card-foreground rounded-lg shadow-md p-6 border">
        <h2 className="text-xl font-semibold text-foreground mb-4">Queue Status</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">AI</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Queue Length</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Threshold</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="bg-card divide-y divide-border">
              {filteredQueues.map((q) => (
                <tr key={q.ai}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="font-medium text-foreground capitalize">{q.ai}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`text-sm font-medium ${
                      q.queue_length >= q.threshold ? 'text-red-600 dark:text-red-400' :
                      q.queue_length >= q.threshold * 0.7 ? 'text-yellow-600 dark:text-yellow-400' :
                      'text-green-600 dark:text-green-400'
                    }`}>
                      {q.queue_length}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">{q.threshold}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      q.accepting ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200' : 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200'
                    }`}>
                      {q.accepting ? 'Accepting' : 'Overloaded'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="text-xs text-muted-foreground text-center">
        Last updated: {new Date(status.timestamp).toLocaleString()} • Auto-refreshes every 5 seconds
      </div>
    </div>
  );
});

export default AIStatusPanel;
