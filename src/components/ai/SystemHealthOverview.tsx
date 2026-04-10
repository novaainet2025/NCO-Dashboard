/**
 * SystemHealthOverview Component
 *
 * Comprehensive system health dashboard widget showing:
 * - NCO Gateway status
 * - WebSocket connection status
 * - All AI worker statuses with detailed health metrics
 * - Rate limit overview
 * - Queue statistics
 * - Response time tracking (avg, p95, p99)
 * - Uptime percentage
 * - Health scores for each provider
 *
 * @module ai/SystemHealthOverview
 * @version 2.0.0
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Activity, Server, Wifi, WifiOff, AlertTriangle, CheckCircle2,
  XCircle, RefreshCw, Clock, Users, Gauge, TrendingUp, Cpu, Heart,
  Zap, BarChart3, ChevronDown, ChevronUp
} from 'lucide-react';
import { useNCORateLimits, type AIProvider, AI_PROVIDER_DISPLAY_NAMES } from '@/plugins/rate-limits';
import { useProviderHealth } from '@/hooks/useProviderHealth';
import type { ProviderHealth } from '@/lib/health-monitor';

interface SystemHealthOverviewProps {
  compact?: boolean;
  refreshInterval?: number;
  className?: string;
  showDetailedMetrics?: boolean;
}

interface SystemHealth {
  gateway: {
    status: 'online' | 'offline' | 'error';
    latency: number;
    uptime: number;
  };
  websocket: {
    status: 'connected' | 'disconnected' | 'connecting';
    latency: number;
  };
  workers: {
    total: number;
    running: number;
    rateLimited: number;
    error: number;
  };
  queue: {
    pending: number;
    processing: number;
    avgWaitTime: number;
  };
  system: {
    cpuUsage: number;
    memoryUsage: number;
    tasksTodayCount: number;
    successRate: number;
  };
}

function formatUptime(ms: number): string {
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h`;
  const minutes = Math.floor(ms / (1000 * 60));
  return `${minutes}m`;
}

function formatLatency(ms: number): string {
  if (ms < 100) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function SystemHealthOverview({
  compact = false,
  refreshInterval = 30000,
  className = '',
  showDetailedMetrics = true,
}: SystemHealthOverviewProps) {
  const { limitedProviders, availableProviders, getRemainingCooldown } = useNCORateLimits();

  // Use the new health monitoring hook
  const {
    providers: providerHealthMap,
    systemHealth,
    loading: healthLoading,
    checkAllHealth,
    getMetrics,
    start,
    stop,
  } = useProviderHealth({
    refreshInterval,
    autoStart: true,
  });

  const [health, setHealth] = useState<SystemHealth>({
    gateway: { status: 'offline', latency: 0, uptime: 0 },
    websocket: { status: 'disconnected', latency: 0 },
    workers: { total: 6, running: 0, rateLimited: 0, error: 0 },
    queue: { pending: 0, processing: 0, avgWaitTime: 0 },
    system: { cpuUsage: 0, memoryUsage: 0, tasksTodayCount: 0, successRate: 0 },
  });
  const [loading, setLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [expandedProvider, setExpandedProvider] = useState<AIProvider | null>(null);

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    try {
      const startTime = Date.now();

      // Fetch gateway health
      const healthRes = await fetch('/api/health');
      const gatewayLatency = Date.now() - startTime;

      if (healthRes.ok) {
        const healthData = await healthRes.json();

        // Fetch daemon stats
        const daemonRes = await fetch('/api/daemons');
        const workers = { total: 6, running: 0, rateLimited: 0, error: 0 };
        const queue = { pending: 0, processing: 0, avgWaitTime: 0 };

        if (daemonRes.ok) {
          const daemonData = await daemonRes.json();
          if (daemonData.workers) {
            workers.total = daemonData.workers.length;
            workers.running = daemonData.workers.filter((w: { running: boolean }) => w.running).length;
            workers.rateLimited = daemonData.workers.filter((w: { ai_status: string }) =>
              w.ai_status === 'rate_limited' || w.ai_status === 'token_limit'
            ).length;
            workers.error = daemonData.workers.filter((w: { ai_status: string }) =>
              w.ai_status === 'error' || w.ai_status === 'auth_error'
            ).length;

            // Calculate queue stats
            queue.pending = daemonData.workers.reduce((acc: number, w: { queue_length?: number }) =>
              acc + (w.queue_length || 0), 0);
          }
        }

        // Fetch stats
        const statsRes = await fetch('/api/stats');
        const system = { cpuUsage: 0, memoryUsage: 0, tasksTodayCount: 0, successRate: 100 };
        if (statsRes.ok) {
          const statsData = await statsRes.json();
          system.tasksTodayCount = statsData.tasks_today || 0;
          system.successRate = statsData.success_rate || 100;
        }

        setHealth({
          gateway: {
            status: 'online',
            latency: gatewayLatency,
            uptime: healthData.uptime || 0,
          },
          websocket: {
            status: 'connected',
            latency: 0,
          },
          workers,
          queue,
          system,
        });
      } else {
        setHealth((prev) => ({
          ...prev,
          gateway: { ...prev.gateway, status: 'error' },
        }));
      }
    } catch (error) {
      // [REMOVED] console.error('[SystemHealthOverview] Failed to fetch health:', error);
      setHealth((prev) => ({
        ...prev,
        gateway: { ...prev.gateway, status: 'offline' },
        websocket: { ...prev.websocket, status: 'disconnected' },
      }));
    } finally {
      setLoading(false);
      setLastUpdate(new Date());
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, refreshInterval);
    return () => clearInterval(interval);
  }, [fetchHealth, refreshInterval]);

  // Lifecycle management for health monitor
  useEffect(() => {
    start();
    return () => stop();
  }, [start, stop]);

  const overallStatus = () => {
    if (health.gateway.status === 'offline') return 'critical';
    if (health.workers.error > 0) return 'degraded';
    if (health.workers.rateLimited > health.workers.total / 2) return 'degraded';
    return 'healthy';
  };

  const statusColors = {
    healthy: {
      bg: 'bg-green-500/10',
      border: 'border-green-500/20',
      text: 'text-green-600 dark:text-green-400',
      icon: <CheckCircle2 className="h-5 w-5" />,
    },
    degraded: {
      bg: 'bg-yellow-500/10',
      border: 'border-yellow-500/20',
      text: 'text-yellow-600 dark:text-yellow-400',
      icon: <AlertTriangle className="h-5 w-5" />,
    },
    critical: {
      bg: 'bg-red-500/10',
      border: 'border-red-500/20',
      text: 'text-red-600 dark:text-red-400',
      icon: <XCircle className="h-5 w-5" />,
    },
  };

  const status = overallStatus();
  const colors = statusColors[status];

  if (compact) {
    return (
      <div className={`flex items-center gap-3 p-3 rounded-lg border ${colors.bg} ${colors.border} ${className}`}>
        <div className={colors.text}>{colors.icon}</div>
        <div>
          <div className="text-sm font-medium capitalize">{status}</div>
          <div className="text-xs text-muted-foreground">
            {health.workers.running}/{health.workers.total} workers
          </div>
        </div>
        {loading && <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground ml-auto" />}
      </div>
    );
  }

  return (
    <div className={`rounded-xl border bg-card ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${colors.bg}`}>
            <Activity className={`h-5 w-5 ${colors.text}`} />
          </div>
          <div>
            <h3 className="font-semibold">System Health</h3>
            <p className={`text-sm ${colors.text} capitalize`}>{status}</p>
          </div>
        </div>
        <button
          onClick={() => {
            fetchHealth();
            checkAllHealth();
          }}
          disabled={loading || healthLoading}
          className="p-2 hover:bg-muted rounded-lg transition-colors"
          title="Refresh"
        >
          <RefreshCw className={`h-4 w-4 ${loading || healthLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Stats Grid */}
      <div className="p-4 grid grid-cols-2 gap-4">
        {/* Gateway */}
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
          <Server className={`h-5 w-5 ${
            health.gateway.status === 'online' ? 'text-green-500' : 'text-red-500'
          }`} />
          <div>
            <div className="text-sm font-medium">Gateway</div>
            <div className="text-xs text-muted-foreground">
              {health.gateway.status === 'online'
                ? formatLatency(health.gateway.latency)
                : health.gateway.status
              }
            </div>
          </div>
        </div>

        {/* WebSocket */}
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
          {health.websocket.status === 'connected' ? (
            <Wifi className="h-5 w-5 text-green-500" />
          ) : (
            <WifiOff className="h-5 w-5 text-red-500" />
          )}
          <div>
            <div className="text-sm font-medium">WebSocket</div>
            <div className="text-xs text-muted-foreground capitalize">
              {health.websocket.status}
            </div>
          </div>
        </div>

        {/* Workers */}
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
          <Cpu className={`h-5 w-5 ${
            health.workers.running === health.workers.total ? 'text-green-500' :
            health.workers.running > 0 ? 'text-yellow-500' : 'text-red-500'
          }`} />
          <div>
            <div className="text-sm font-medium">Workers</div>
            <div className="text-xs text-muted-foreground">
              {health.workers.running}/{health.workers.total} running
              {health.workers.rateLimited > 0 && (
                <span className="text-yellow-500 ml-1">
                  ({health.workers.rateLimited} limited)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Queue */}
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
          <Users className="h-5 w-5 text-blue-500" />
          <div>
            <div className="text-sm font-medium">Queue</div>
            <div className="text-xs text-muted-foreground">
              {health.queue.pending} pending
            </div>
          </div>
        </div>
      </div>

      {/* Rate Limited AI Section */}
      {limitedProviders.length > 0 && (
        <div className="px-4 pb-4">
          <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
              <span className="text-sm font-medium text-yellow-700 dark:text-yellow-300">
                Rate Limited ({limitedProviders.length})
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {limitedProviders.map((provider) => {
                const cooldown = getRemainingCooldown(provider);
                const minutes = Math.floor(cooldown / 60000);
                const seconds = Math.floor((cooldown % 60000) / 1000);

                return (
                  <div
                    key={provider}
                    className="flex items-center gap-1.5 px-2 py-1 rounded bg-yellow-500/20 text-xs"
                  >
                    <Clock className="h-3 w-3 text-yellow-600" />
                    <span className="font-medium">
                      {AI_PROVIDER_DISPLAY_NAMES[provider].split(' ')[0]}
                    </span>
                    <span className="text-yellow-600 dark:text-yellow-400">
                      {minutes}:{seconds.toString().padStart(2, '0')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* AI Provider Health Details */}
      {showDetailedMetrics && providerHealthMap.size > 0 && (
        <div className="px-4 pb-4">
          <div className="mb-3 flex items-center gap-2">
            <Heart className="h-4 w-4 text-pink-500" />
            <h4 className="text-sm font-semibold">AI Provider Health</h4>
            <span className="text-xs text-muted-foreground">
              ({systemHealth.healthyCount}/{systemHealth.totalCount} healthy)
            </span>
          </div>
          <div className="space-y-2">
            {Array.from(providerHealthMap.entries()).map(([provider, providerHealth]) => {
              const metrics = getMetrics(provider);
              const isExpanded = expandedProvider === provider;
              const healthColor =
                providerHealth.status === 'healthy'
                  ? 'text-green-500'
                  : providerHealth.status === 'degraded'
                  ? 'text-yellow-500'
                  : providerHealth.status === 'unhealthy'
                  ? 'text-red-500'
                  : 'text-gray-500';

              const healthBg =
                providerHealth.status === 'healthy'
                  ? 'bg-green-500/10 border-green-500/20'
                  : providerHealth.status === 'degraded'
                  ? 'bg-yellow-500/10 border-yellow-500/20'
                  : providerHealth.status === 'unhealthy'
                  ? 'bg-red-500/10 border-red-500/20'
                  : 'bg-gray-500/10 border-gray-500/20';

              return (
                <div key={provider} className={`rounded-lg border ${healthBg} overflow-hidden`}>
                  {/* Provider Summary */}
                  <button
                    onClick={() => setExpandedProvider(isExpanded ? null : provider)}
                    className="w-full p-3 flex items-center gap-3 hover:bg-muted/20 transition-colors"
                  >
                    <Heart className={`h-4 w-4 ${healthColor}`} />
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">
                          {AI_PROVIDER_DISPLAY_NAMES[provider]}
                        </span>
                        <span className={`text-xs ${healthColor} capitalize`}>
                          {providerHealth.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        <span className="flex items-center gap-1">
                          <Gauge className="h-3 w-3" />
                          Score: {providerHealth.score}
                        </span>
                        <span className="flex items-center gap-1">
                          <Zap className="h-3 w-3" />
                          {providerHealth.responseTimeMs}ms
                        </span>
                        <span className="flex items-center gap-1">
                          <TrendingUp className="h-3 w-3" />
                          {providerHealth.uptime}%
                        </span>
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </button>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="px-3 pb-3 space-y-2 border-t border-border/50">
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <div className="p-2 rounded bg-muted/30">
                          <div className="text-xs text-muted-foreground">Checks</div>
                          <div className="text-sm font-medium">
                            {providerHealth.successfulChecks}/{providerHealth.totalChecks}
                          </div>
                        </div>
                        <div className="p-2 rounded bg-muted/30">
                          <div className="text-xs text-muted-foreground">Failures</div>
                          <div className="text-sm font-medium">
                            {providerHealth.consecutiveFailures} consecutive
                          </div>
                        </div>
                      </div>

                      {/* Response Time Metrics */}
                      <div className="p-2 rounded bg-muted/30">
                        <div className="flex items-center gap-1.5 mb-1">
                          <BarChart3 className="h-3 w-3 text-blue-500" />
                          <span className="text-xs font-medium">Response Times</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-muted-foreground">Avg:</span>{' '}
                            <span className="font-medium">{metrics.avg}ms</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">P95:</span>{' '}
                            <span className="font-medium">{metrics.p95}ms</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">P99:</span>{' '}
                            <span className="font-medium">{metrics.p99}ms</span>
                          </div>
                        </div>
                      </div>

                      {/* Last Activity */}
                      <div className="text-xs text-muted-foreground">
                        {providerHealth.lastSuccess && (
                          <div>
                            Last success: {providerHealth.lastSuccess.toLocaleTimeString()}
                          </div>
                        )}
                        {providerHealth.lastFailure && (
                          <div>
                            Last failure: {providerHealth.lastFailure.toLocaleTimeString()}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Stats Section */}
      <div className="px-4 pb-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/30">
            <TrendingUp className="h-4 w-4 text-green-500" />
            <div className="text-xs">
              <div className="text-muted-foreground">Tasks Today</div>
              <div className="font-medium">{health.system.tasksTodayCount}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/30">
            <Gauge className="h-4 w-4 text-blue-500" />
            <div className="text-xs">
              <div className="text-muted-foreground">Success Rate</div>
              <div className="font-medium">{health.system.successRate.toFixed(1)}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 pb-4">
        <div className="text-xs text-muted-foreground text-center">
          Last updated: {lastUpdate.toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}

export default SystemHealthOverview;
