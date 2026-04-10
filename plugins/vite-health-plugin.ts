/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * vite-health-plugin.ts - NCO Health Monitoring Plugin
 *
 * NCO-native health monitoring - Subscribes to health-monitor.ts (SINGLE SOURCE)
 *
 * This plugin NO LONGER polls independently. Instead, it subscribes to the
 * centralized HealthMonitor singleton which polls NCO Gateway every 30 seconds.
 *
 * Endpoints provided by this plugin:
 * - GET /api/health-monitoring/overview - System health overview with scores
 * - GET /api/health-monitoring/daemon-health - Detailed daemon health
 * - GET /api/health-monitoring/alerts - Active health alerts
 * - GET /api/health-monitoring/history - Health history data
 * - GET /api/health-monitoring/summary - Quick status for widgets
 * - GET /api/recovery/stats - Recovery statistics
 * - GET /api/recovery/timeline - Recovery event timeline
 * - GET /api/recovery/reliability - AI reliability scores
 * - GET /api/recovery/health - Overall recovery health status
 *
 * Proxied to NCO Gateway:
 * - GET /api/health/status - AI health status
 * - GET /api/health/alerts - Health alerts
 * - POST /api/health/restart - Restart AI daemon
 * - POST/DELETE /api/health/throttle/:ai - Throttle/unthrottle AI
 */

import type { Plugin, ViteDevServer } from 'vite';
import { fetchNCO as fetchNCOUtil } from './vite-plugin-utils';
import { getHealthMonitor, type SystemHealthState } from '../src/lib/health-monitor';

// Health score thresholds
const HEALTH_THRESHOLDS = {
  CRITICAL: 30,
  WARNING: 60,
  HEALTHY: 80,
};

// Alert severity levels
type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';

interface DaemonInfo {
  name: string;
  status: 'online' | 'offline' | 'error';
  pid?: number | string;
  uptime?: number;
  memory?: number;
  cpu?: number;
  restarts?: number;
  version?: string;
}

interface QueueMetrics {
  ai: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed?: number;
}

interface HealthAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  source: string;
  timestamp: number;
  resolved: boolean;
}

interface DaemonHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy' | 'offline';
  score: number;
  uptime: number;
  metrics: {
    queueDepth: number;
    failureRate: number;
    responseTime: number;
    memoryUsage: number;
    restarts: number;
  };
  issues: string[];
}

interface HealthOverview {
  timestamp: number;
  systemScore: number;
  systemStatus: 'healthy' | 'degraded' | 'unhealthy';
  ncoGateway: {
    status: 'healthy' | 'degraded' | 'unhealthy';
    version: string;
  };
  daemons: {
    total: number;
    online: number;
    offline: number;
    degraded: number;
  };
  queues: {
    totalWaiting: number;
    totalActive: number;
    totalCompleted: number;
    totalFailed: number;
  };
  alerts: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
}

// In-memory storage for health data
const activeAlerts: Map<string, HealthAlert> = new Map();
const healthHistory: Array<{ timestamp: number; score: number; status: string }> = [];
const recoveryEvents: Array<{
  timestamp: number;
  ai_name: string;
  error_type: string;
  recovery_success: boolean;
  recovery_time_ms: number;
  task_id?: string;
}> = [];

// Cached system health state (updated by health-monitor subscription)
let cachedSystemHealth: SystemHealthState | null = null;

// Build-time guard: skip health monitor during production build to avoid /api/health polling
const IS_PROD_BUILD = (typeof process !== 'undefined' && process.env.NODE_ENV === 'production')
  || (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'production');
const HEALTH_MONITOR_DISABLED =
  IS_PROD_BUILD ||
  (typeof process !== 'undefined' && (process.env.HEALTH_MONITOR_DISABLED === '1' || process.env.BUILD === 'true')) ||
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_HEALTH_MONITOR_DISABLED === 'true');

if (!HEALTH_MONITOR_DISABLED) {
  // Initialize health monitor singleton and start polling
  const healthMonitor = getHealthMonitor();

  // Subscribe to health monitor updates (Observer pattern)
  healthMonitor.subscribeToSystemHealth((state: SystemHealthState) => {
    cachedSystemHealth = state;

    // Update history
    updateHealthHistory(state.overallScore, state.overallStatus);

    // Generate alerts based on state
    const providers = Array.from(state.providers.values());
    const queueData = providers.map(p => ({
      ai: p.provider,
      waiting: 0,
      active: 0,
      completed: p.successfulChecks,
      failed: p.failedChecks,
    }));

    console.log('[HealthPlugin] Health state updated from monitor:', {
      score: state.overallScore,
      status: state.overallStatus,
      timestamp: new Date(state.timestamp).toISOString(),
    });
  });

  // Start the health monitor (single polling loop - 30 seconds)
  if (!healthMonitor.isRunning()) {
    healthMonitor.start();
    console.log('[HealthPlugin] Started health monitor (single polling source)');
  }
} else {
  console.log('[HealthPlugin] Health monitor disabled for build (HEALTH_MONITOR_DISABLED=1 or BUILD=true)');
}

/**
 * Wrapper for fetchNCO from utils
 */
async function fetchNCO(endpoint: string): Promise<any> {
  return fetchNCOUtil(endpoint);
}

/**
 * Extract AI name from daemon name
 */
function extractAIName(daemonName: string): string {
  return daemonName
    .replace('nco-', '')
    .replace('-worker', '')
    .replace('-websocket', 'websocket')
    .replace('-api-gateway', 'gateway');
}

/**
 * Calculate health score for a daemon
 */
function calculateDaemonScore(daemon: DaemonInfo, queueMetrics?: QueueMetrics): number {
  if (daemon.status === 'offline') return 0;
  if (daemon.status === 'error') return 20;

  let score = 100;

  // Deduct for queue depth
  if (queueMetrics) {
    const queueDepth = queueMetrics.waiting + queueMetrics.active;
    if (queueDepth > 50) score -= 30;
    else if (queueDepth > 20) score -= 15;
    else if (queueDepth > 10) score -= 5;

    // Deduct for failure rate
    const totalTasks = queueMetrics.completed + queueMetrics.failed;
    if (totalTasks > 0) {
      const failureRate = queueMetrics.failed / totalTasks;
      if (failureRate > 0.3) score -= 25;
      else if (failureRate > 0.1) score -= 10;
    }
  }

  // Deduct for high memory usage (>200MB)
  if (daemon.memory && daemon.memory > 200 * 1024 * 1024) {
    score -= Math.min(15, Math.floor((daemon.memory - 200 * 1024 * 1024) / (50 * 1024 * 1024)));
  }

  // Deduct for many restarts
  if (daemon.restarts && daemon.restarts > 5) {
    score -= Math.min(20, (daemon.restarts - 5) * 2);
  }

  return Math.max(0, Math.min(100, score));
}

/**
 * Calculate overall system health score
 */
function calculateSystemScore(daemonScores: number[]): number {
  if (daemonScores.length === 0) return 0;

  // Weighted average - lower scores have more impact
  const sortedScores = [...daemonScores].sort((a, b) => a - b);
  let weightedSum = 0;
  let weightSum = 0;

  sortedScores.forEach((score, index) => {
    const weight = sortedScores.length - index;
    weightedSum += score * weight;
    weightSum += weight;
  });

  return Math.round(weightedSum / weightSum);
}

/**
 * Determine system status from score
 */
function getStatusFromScore(score: number): 'healthy' | 'degraded' | 'unhealthy' {
  if (score >= HEALTH_THRESHOLDS.HEALTHY) return 'healthy';
  if (score >= HEALTH_THRESHOLDS.WARNING) return 'degraded';
  return 'unhealthy';
}

/**
 * Generate health alerts based on current state
 */
function generateAlerts(daemons: DaemonInfo[], queueData: QueueMetrics[]): void {
  const now = Date.now();

  // Check for offline daemons
  daemons.forEach(daemon => {
    const aiName = extractAIName(daemon.name);
    const alertId = `daemon-offline-${aiName}`;

    if (daemon.status === 'offline') {
      if (!activeAlerts.has(alertId)) {
        activeAlerts.set(alertId, {
          id: alertId,
          severity: 'critical',
          title: `Daemon Offline: ${aiName}`,
          message: `The ${daemon.name} daemon is not responding`,
          source: aiName,
          timestamp: now,
          resolved: false,
        });
      }
    } else {
      const alert = activeAlerts.get(alertId);
      if (alert && !alert.resolved) {
        alert.resolved = true;
      }
    }

    // Check for high restart count
    if (daemon.restarts && daemon.restarts > 10) {
      const restartAlertId = `high-restarts-${aiName}`;
      if (!activeAlerts.has(restartAlertId)) {
        activeAlerts.set(restartAlertId, {
          id: restartAlertId,
          severity: 'high',
          title: `Frequent Restarts: ${aiName}`,
          message: `${daemon.name} has restarted ${daemon.restarts} times`,
          source: aiName,
          timestamp: now,
          resolved: false,
        });
      }
    }
  });

  // Check queue metrics
  queueData.forEach(queue => {
    const alertId = `queue-depth-${queue.ai}`;
    const depth = queue.waiting + queue.active;

    if (depth > 50) {
      if (!activeAlerts.has(alertId)) {
        activeAlerts.set(alertId, {
          id: alertId,
          severity: 'high',
          title: `High Queue Depth: ${queue.ai}`,
          message: `Queue depth is ${depth} (waiting: ${queue.waiting}, active: ${queue.active})`,
          source: queue.ai,
          timestamp: now,
          resolved: false,
        });
      }
    } else if (depth < 20) {
      const alert = activeAlerts.get(alertId);
      if (alert && !alert.resolved) {
        alert.resolved = true;
      }
    }

    // Check for high failure rate
    const failAlertId = `failure-rate-${queue.ai}`;
    const total = queue.completed + queue.failed;
    if (total > 10) {
      const failureRate = queue.failed / total;
      if (failureRate > 0.2) {
        if (!activeAlerts.has(failAlertId)) {
          activeAlerts.set(failAlertId, {
            id: failAlertId,
            severity: failureRate > 0.5 ? 'critical' : 'medium',
            title: `High Failure Rate: ${queue.ai}`,
            message: `Failure rate is ${(failureRate * 100).toFixed(1)}% (${queue.failed}/${total} tasks)`,
            source: queue.ai,
            timestamp: now,
            resolved: false,
          });
        }
      } else if (failureRate < 0.1) {
        const alert = activeAlerts.get(failAlertId);
        if (alert && !alert.resolved) {
          alert.resolved = true;
        }
      }
    }
  });

  // Clean up old resolved alerts (keep for 5 minutes)
  const cutoff = now - 5 * 60 * 1000;
  for (const [id, alert] of activeAlerts.entries()) {
    if (alert.resolved && alert.timestamp < cutoff) {
      activeAlerts.delete(id);
    }
  }
}

/**
 * Update health history
 */
function updateHealthHistory(score: number, status: string): void {
  const now = Date.now();
  healthHistory.push({ timestamp: now, score, status });

  // Keep last hour of data
  const cutoff = now - 60 * 60 * 1000;
  while (healthHistory.length > 0 && healthHistory[0].timestamp < cutoff) {
    healthHistory.shift();
  }
}

/**
 * Parse queue response from NCO (handles both formats)
 */
function parseQueuesResponse(data: any): QueueMetrics[] {
  if (!data) return [];

  // Format 1: { queues: [...] }
  if (data.queues && Array.isArray(data.queues)) {
    return data.queues;
  }

  // Format 2: { gemini: {...}, codex: {...}, ... } (direct AI metrics)
  if (typeof data === 'object' && !Array.isArray(data)) {
    return Object.entries(data)
      .filter(([key]) => !['timestamp', 'success', 'error'].includes(key))
      .map(([ai, metrics]) => ({
        ai,
        waiting: (metrics as any).waiting || 0,
        active: (metrics as any).active || 0,
        completed: (metrics as any).completed || 0,
        failed: (metrics as any).failed || 0,
        delayed: (metrics as any).delayed || 0,
      }));
  }

  return [];
}

export function healthPlugin(): Plugin {
  return {
    name: 'health-monitoring-plugin',
    configureServer(server: ViteDevServer) {
      // NCO Gateway warmup removed - SQLite is primary data source
      // warmupNCOCache is a no-op; no need for 2s delay

      /**
       * GET /api/health-monitoring/overview
       * System health overview with scores and summaries
       * NOW USES CACHED DATA from health-monitor subscription (no independent polling)
       */
      server.middlewares.use('/api/health-monitoring/overview', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          // Use cached system health state from subscription
          if (!cachedSystemHealth) {
            // Force a check if no cache yet
            cachedSystemHealth = await healthMonitor.checkSystemHealth();
          }

          // Fetch additional data for daemons and queues (for compatibility)
          const [daemonsData, queuesData] = await Promise.all([
            fetchNCO('/api/daemons'),
            fetchNCO('/api/queues'),
          ]);

          const daemons: DaemonInfo[] = daemonsData?.daemons || [];
          const queues: QueueMetrics[] = parseQueuesResponse(queuesData);

          // Generate alerts based on current state
          generateAlerts(daemons, queues);

          // Count alert severities
          const alertCounts = { critical: 0, high: 0, medium: 0, low: 0 };
          for (const alert of activeAlerts.values()) {
            if (!alert.resolved) {
              alertCounts[alert.severity]++;
            }
          }

          // Count daemon statuses
          const daemonCounts = {
            total: daemons.length,
            online: daemons.filter(d => d.status === 'online').length,
            offline: daemons.filter(d => d.status === 'offline').length,
            degraded: 0, // Will be calculated from cached state
          };

          // Calculate degraded count from providers
          const providers = Array.from(cachedSystemHealth.providers.values());
          daemonCounts.degraded = providers.filter(p => p.status === 'degraded').length;

          // Sum queue metrics
          const queueSums = {
            totalWaiting: queues.reduce((sum, q) => sum + q.waiting, 0),
            totalActive: queues.reduce((sum, q) => sum + q.active, 0),
            totalCompleted: queues.reduce((sum, q) => sum + q.completed, 0),
            totalFailed: queues.reduce((sum, q) => sum + q.failed, 0),
          };

          const overview: HealthOverview = {
            timestamp: cachedSystemHealth.timestamp,
            systemScore: cachedSystemHealth.overallScore,
            systemStatus: cachedSystemHealth.overallStatus,
            ncoGateway: {
              status: cachedSystemHealth.ncoGateway.status,
              version: cachedSystemHealth.ncoGateway.version,
            },
            daemons: daemonCounts,
            queues: queueSums,
            alerts: alertCounts,
          };

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, data: overview }));
        } catch (error: any) {
          console.error('[HealthPlugin] Overview error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/health-monitoring/daemon-health
       * Detailed health information for each daemon
       */
      server.middlewares.use('/api/health-monitoring/daemon-health', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const [daemonsData, queuesData, healthStatusData] = await Promise.all([
            fetchNCO('/api/daemons'),
            fetchNCO('/api/queues'),
            fetchNCO('/api/health/status'),
          ]);

          const daemons: DaemonInfo[] = daemonsData?.daemons || [];
          const queues: QueueMetrics[] = parseQueuesResponse(queuesData);
          const aiStatus = healthStatusData?.ais || {};

          const daemonHealthList: DaemonHealth[] = daemons
            .filter(daemon => daemon.name.includes('-worker'))
            .map(daemon => {
              const aiName = extractAIName(daemon.name);
              const queueMetrics = queues.find(q => q.ai === aiName);
              const aiHealth = aiStatus[aiName];
              const score = calculateDaemonScore(daemon, queueMetrics);

              const issues: string[] = [];

              if (daemon.status === 'offline') {
                issues.push('Daemon is offline');
              }
              if (aiHealth?.is_throttled) {
                issues.push('AI is rate limited');
              }
              if (queueMetrics) {
                if (queueMetrics.waiting > 20) {
                  issues.push(`High queue depth: ${queueMetrics.waiting} waiting`);
                }
                const total = queueMetrics.completed + queueMetrics.failed;
                if (total > 10 && queueMetrics.failed / total > 0.2) {
                  issues.push(`High failure rate: ${((queueMetrics.failed / total) * 100).toFixed(1)}%`);
                }
              }
              if (daemon.restarts && daemon.restarts > 5) {
                issues.push(`Frequent restarts: ${daemon.restarts}`);
              }

              let status: DaemonHealth['status'];
              if (daemon.status === 'offline') status = 'offline';
              else if (score >= HEALTH_THRESHOLDS.HEALTHY) status = 'healthy';
              else if (score >= HEALTH_THRESHOLDS.WARNING) status = 'degraded';
              else status = 'unhealthy';

              return {
                name: aiName,
                status,
                score,
                uptime: daemon.uptime || 0,
                metrics: {
                  queueDepth: queueMetrics ? queueMetrics.waiting + queueMetrics.active : 0,
                  failureRate: queueMetrics && (queueMetrics.completed + queueMetrics.failed) > 0
                    ? queueMetrics.failed / (queueMetrics.completed + queueMetrics.failed)
                    : 0,
                  responseTime: 0,
                  memoryUsage: daemon.memory || 0,
                  restarts: daemon.restarts || 0,
                },
                issues,
              };
            });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, data: daemonHealthList }));
        } catch (error: any) {
          console.error('[HealthPlugin] Daemon health error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/health-monitoring/alerts
       * Active health alerts (from local tracking + NCO alerts)
       */
      server.middlewares.use('/api/health-monitoring/alerts', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const includeResolved = url.searchParams.get('includeResolved') === 'true';

          // Get NCO alerts
          const ncoAlerts = await fetchNCO('/api/health/alerts?limit=50');

          // Merge with local alerts
          const localAlerts = Array.from(activeAlerts.values())
            .filter(alert => includeResolved || !alert.resolved);

          // Convert NCO alerts format if needed
          const mergedAlerts = [...localAlerts];
          if (ncoAlerts?.alerts) {
            ncoAlerts.alerts.forEach((ncoAlert: any) => {
              const id = `nco-${ncoAlert.timestamp}-${ncoAlert.ai}`;
              if (!activeAlerts.has(id)) {
                mergedAlerts.push({
                  id,
                  severity: ncoAlert.severity === 'critical' ? 'critical' :
                           ncoAlert.severity === 'warning' ? 'high' : 'medium',
                  title: ncoAlert.message?.substring(0, 50) || 'NCO Alert',
                  message: ncoAlert.message || '',
                  source: ncoAlert.ai || 'system',
                  timestamp: new Date(ncoAlert.timestamp).getTime(),
                  resolved: false,
                });
              }
            });
          }

          // Sort by severity and timestamp
          const sortedAlerts = mergedAlerts.sort((a, b) => {
            const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
            if (severityOrder[a.severity] !== severityOrder[b.severity]) {
              return severityOrder[a.severity] - severityOrder[b.severity];
            }
            return b.timestamp - a.timestamp;
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, data: sortedAlerts }));
        } catch (error: any) {
          console.error('[HealthPlugin] Alerts error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/health-monitoring/history
       * Health score history
       */
      server.middlewares.use('/api/health-monitoring/history', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const duration = parseInt(url.searchParams.get('duration') || '3600000');
          const cutoff = Date.now() - duration;

          const history = healthHistory.filter(h => h.timestamp >= cutoff);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, data: history }));
        } catch (error: any) {
          console.error('[HealthPlugin] History error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/health-monitoring/summary
       * Quick health summary for status bar/widgets
       */
      server.middlewares.use('/api/health-monitoring/summary', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const [healthData, daemonsData] = await Promise.all([
            fetchNCO('/health'),
            fetchNCO('/api/daemons'),
          ]);

          const daemons: DaemonInfo[] = daemonsData?.daemons || [];
          const workerDaemons = daemons.filter(d => d.name.includes('-worker'));
          const online = workerDaemons.filter(d => d.status === 'online').length;
          const total = workerDaemons.length;

          const activeAlertCount = Array.from(activeAlerts.values()).filter(a => !a.resolved).length;
          const criticalAlerts = Array.from(activeAlerts.values()).filter(a => !a.resolved && a.severity === 'critical').length;
          const lastHistory = healthHistory[healthHistory.length - 1];

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            data: {
              ncoGateway: healthData?.status || 'unknown',
              ncoVersion: healthData?.version || 'unknown',
              daemonsOnline: online,
              daemonsTotal: total,
              healthScore: lastHistory?.score || 100,
              healthStatus: lastHistory?.status || 'healthy',
              activeAlerts: activeAlertCount,
              criticalAlerts,
              lastUpdate: Date.now(),
            },
          }));
        } catch (error: any) {
          console.error('[HealthPlugin] Summary error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/recovery/stats
       * Recovery statistics from queue data
       */
      server.middlewares.use('/api/recovery/stats', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const queuesData = await fetchNCO('/api/queues');
          const queues: QueueMetrics[] = parseQueuesResponse(queuesData);

          const stats = queues.map(q => {
            const total = q.completed + q.failed;
            const successRate = total > 0 ? (q.completed / total) * 100 : 100;
            return {
              ai_name: q.ai,
              total_failures: q.failed,
              successful_recoveries: q.completed,
              success_rate: Math.round(successRate * 10) / 10,
              avg_recovery_time_ms: 0,
              distinct_errors: 0,
            };
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, stats }));
        } catch (error: any) {
          console.error('[HealthPlugin] Recovery stats error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/recovery/timeline
       * Recovery event timeline
       */
      server.middlewares.use('/api/recovery/timeline', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const limit = parseInt(url.searchParams.get('limit') || '20');

          // Return recent recovery events
          const timeline = recoveryEvents
            .slice(-limit)
            .reverse()
            .map((event, idx) => ({
              timestamp: event.timestamp,
              time: new Date(event.timestamp).toISOString(),
              task_id: event.task_id || `task-${idx}`,
              ai_name: event.ai_name,
              error_type: event.error_type,
              recovery_success: event.recovery_success,
              recovery_time_ms: event.recovery_time_ms,
              delegated_to: null,
              task_complexity: 'unknown',
            }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, timeline }));
        } catch (error: any) {
          console.error('[HealthPlugin] Recovery timeline error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/recovery/reliability
       * AI reliability scores based on queue performance
       */
      server.middlewares.use('/api/recovery/reliability', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const queuesData = await fetchNCO('/api/queues');
          const queues: QueueMetrics[] = parseQueuesResponse(queuesData);

          const scores = queues.map(q => {
            const total = q.completed + q.failed;
            const reliability = total > 0 ? (q.completed / total) * 100 : 100;
            return {
              ai: q.ai,
              reliability_score: Math.round(reliability * 10) / 10,
              total_tasks: total,
              success_count: q.completed,
              failure_count: q.failed,
            };
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, scores }));
        } catch (error: any) {
          console.error('[HealthPlugin] Recovery reliability error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/recovery/health
       * Overall recovery health status
       */
      server.middlewares.use('/api/recovery/health', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const [daemonsData, queuesData, healthStatusData] = await Promise.all([
            fetchNCO('/api/daemons'),
            fetchNCO('/api/queues'),
            fetchNCO('/api/health/status'),
          ]);

          const daemons: DaemonInfo[] = daemonsData?.daemons || [];
          const queues: QueueMetrics[] = parseQueuesResponse(queuesData);
          const aiStatus = healthStatusData?.ais || {};

          const workerDaemons = daemons.filter(d => d.name.includes('-worker'));
          const healthyAis = workerDaemons.filter(d => d.status === 'online').length;
          const totalAis = workerDaemons.length;
          const healthPercentage = totalAis > 0 ? (healthyAis / totalAis) * 100 : 0;

          // Calculate total failure rate
          const totalCompleted = queues.reduce((sum, q) => sum + q.completed, 0);
          const totalFailed = queues.reduce((sum, q) => sum + q.failed, 0);
          const totalTasks = totalCompleted + totalFailed;
          const overallFailureRate = totalTasks > 0 ? totalFailed / totalTasks : 0;

          // Determine overall status
          let overallStatus: 'healthy' | 'warning' | 'critical' | 'degraded' = 'healthy';
          if (healthPercentage < 50) overallStatus = 'critical';
          else if (healthPercentage < 80) overallStatus = 'warning';
          else if (overallFailureRate > 0.1) overallStatus = 'degraded';

          // Build circuit breaker status for each AI
          const circuitBreakers: Record<string, any> = {};
          Object.entries(aiStatus).forEach(([ai, status]: [string, any]) => {
            circuitBreakers[ai] = {
              status: status.is_throttled ? 'open' : 'closed',
              healthy: status.status === 'healthy',
              failure_count: queues.find(q => q.ai === ai)?.failed || 0,
              last_failure: null,
              state_color: status.status === 'healthy' ? 'green' :
                          status.status === 'warning' ? 'yellow' : 'red',
            };
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            overall_status: overallStatus,
            health_percentage: Math.round(healthPercentage),
            healthy_ais: healthyAis,
            total_ais: totalAis,
            circuit_breakers: circuitBreakers,
            global_circuit_breaker: {
              status: overallStatus === 'critical' ? 'open' : 'closed',
              failure_count: totalFailed,
              healthy: overallStatus !== 'critical',
            },
            recent_failures: {
              count: totalFailed,
              period: '24h',
            },
          }));
        } catch (error: any) {
          console.error('[HealthPlugin] Recovery health error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/ai-status/comprehensive
       * Comprehensive AI status including availability, heartbeats, queues, and rate limits
       * Used by AIStatusPanel component
       */
      server.middlewares.use('/api/ai-status/comprehensive', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const [daemonsData, queuesData, rateLimitsData, chatAIsData] = await Promise.all([
            fetchNCO('/api/daemons').catch(() => ({ daemons: [] })),
            fetchNCO('/api/queues').catch(() => ({ queues: {} })),
            fetch('http://localhost:6260/api/rate-limits/state').then(r => r.json()).catch(() => ({ success: true, state: { providers: {} } })),
            fetch('http://localhost:6260/api/chat/ais').then(r => r.json()).catch(() => ({ success: true, ais: [] })),
          ]);

          const daemons: DaemonInfo[] = daemonsData?.daemons || [];
          const queues: QueueMetrics[] = parseQueuesResponse(queuesData);
          const rateLimitState = rateLimitsData?.state?.providers || {};
          const chatAIs = chatAIsData?.ais || [];

          const AI_PROVIDERS = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];

          // Build availability data
          const availability = AI_PROVIDERS.map(ai => {
            const daemon = daemons.find(d => d.name.toLowerCase().includes(ai));
            const queue = queues.find(q => q.ai === ai);
            const chatAI = chatAIs.find((a: any) => a.id === ai);
            const rateLimitInfo = rateLimitState[ai];

            const daemon_running = daemon?.running || false;
            const queue_accepting = queue ? queue.waiting + queue.active < 50 : true;
            const not_busy = queue ? queue.active === 0 : true;
            const rate_limit_ok = !rateLimitInfo?.isLimited && !chatAI?.isRateLimited;
            const health_ok = daemon?.status === 'online';

            return {
              ai,
              available: daemon_running && queue_accepting && not_busy && rate_limit_ok && health_ok,
              checks: {
                daemon_running,
                queue_accepting,
                not_busy,
                rate_limit_ok,
                health_ok,
              },
              timestamp: new Date().toISOString(),
            };
          });

          // Build heartbeat data
          const heartbeats = AI_PROVIDERS.map(ai => {
            const daemon = daemons.find(d => d.name.toLowerCase().includes(ai));
            const last_heartbeat_age = daemon?.status === 'online' ? 30 : 999;
            return {
              ai,
              healthy: daemon?.status === 'online',
              last_heartbeat_age,
            };
          });

          // Build queue data
          const queueData = AI_PROVIDERS.map(ai => {
            const queue = queues.find(q => q.ai === ai);
            return {
              ai,
              queue_length: queue ? queue.waiting + queue.active : 0,
              queue_key: `nco:queue:${ai}`,
              threshold: 50,
              accepting: queue ? queue.waiting + queue.active < 50 : true,
            };
          });

          // Build rate limit data
          const rate_limits = AI_PROVIDERS.map(ai => {
            const rateLimitInfo = rateLimitState[ai];
            const chatAI = chatAIs.find((a: any) => a.id === ai);
            const isRateLimited = rateLimitInfo?.isLimited || chatAI?.isRateLimited || false;

            // Get actual request count from rate limit state or chat AI
            // Use recentRequestCount from rate limit state if available, otherwise use 0
            const actualRequestCount = rateLimitInfo?.recentRequestCount ?? chatAI?.requestCount ?? 0;
            const max_rpm = 60;
            
            // Use actual count if available and not rate limited, otherwise use max when limited
            const current_count = isRateLimited 
              ? max_rpm 
              : (actualRequestCount > 0 ? Math.min(actualRequestCount, max_rpm) : 0);

            return {
              ai,
              current_count,
              max_rpm,
              percentage: Math.round((current_count / max_rpm) * 100),
              available: !isRateLimited,
            };
          });

          const comprehensiveStatus = {
            availability,
            heartbeats,
            queues: queueData,
            rate_limits,
            timestamp: new Date().toISOString(),
          };

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(comprehensiveStatus));
        } catch (error: any) {
          console.error('[HealthPlugin] Comprehensive status error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: error.message }));
        }
      });

      /**
       * GET /api/health/status
       * AI health status (handled locally, NOT proxied to NCO)
       * Uses cached system health from health-monitor subscription
       */
      server.middlewares.use('/api/health/status', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          // Use cached system health state from subscription
          if (!cachedSystemHealth) {
            const healthMonitor = getHealthMonitor();
            cachedSystemHealth = await healthMonitor.checkSystemHealth();
          }

          // Build AI status from providers
          const ais: Record<string, any> = {};
          const providers = Array.from(cachedSystemHealth.providers.values());

          for (const provider of providers) {
            ais[provider.provider] = {
              status: provider.status || 'unknown',
              is_throttled: provider.isRateLimited ?? false,
              is_avoided: false,
              last_check: provider.lastCheck || new Date().toISOString(),
              last_restart: null,
              response_time: provider.responseTime || 0,
              failure_probability: provider.failedChecks > 0
                ? (provider.failedChecks / (provider.successfulChecks + provider.failedChecks)) * 100
                : 0,
              suggested_action: provider.status === 'healthy' ? 'none' : 'monitor',
              success_rate: provider.successfulChecks > 0
                ? (provider.successfulChecks / (provider.successfulChecks + provider.failedChecks)) * 100
                : 100,
            };
          }

          // Build daemon heartbeat status
          const daemon_heartbeat = {
            last_beat: new Date(cachedSystemHealth.timestamp).toISOString(),
            age_seconds: Math.floor((Date.now() - cachedSystemHealth.timestamp) / 1000),
            status: cachedSystemHealth.overallStatus === 'healthy' ? 'healthy' :
                    cachedSystemHealth.overallStatus === 'degraded' ? 'stale' : 'error',
            message: cachedSystemHealth.overallStatus === 'healthy'
              ? 'All systems operational'
              : 'Some systems may be degraded',
          };

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            timestamp: new Date(cachedSystemHealth.timestamp).toISOString(),
            daemon_heartbeat,
            ais,
            overall_status: cachedSystemHealth.overallStatus,
          }));
        } catch (error: any) {
          console.error('[HealthPlugin] Health status error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/health/alerts
       * Health alerts (handled locally, NOT proxied to NCO)
       * Returns active alerts from local tracking
       */
      server.middlewares.use('/api/health/alerts', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const limit = parseInt(url.searchParams.get('limit') || '20');

          // Get active (unresolved) alerts
          const alerts = Array.from(activeAlerts.values())
            .filter(alert => !alert.resolved)
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, limit)
            .map(alert => ({
              ai: alert.source,
              severity: alert.severity,
              message: alert.message,
              timestamp: new Date(alert.timestamp).toISOString(),
              title: alert.title,
            }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            alerts,
            total: alerts.length,
          }));
        } catch (error: any) {
          console.error('[HealthPlugin] Health alerts error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });
    },
  };
}
// @ts-nocheck
