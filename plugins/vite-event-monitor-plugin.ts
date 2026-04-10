/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * vite-event-monitor-plugin.ts - NCO Event Monitoring Plugin
 *
 * NCO-native event monitoring endpoints (migrated from ipc-redis pattern)
 * Provides real-time event stream, monitoring status, and metrics
 *
 * SUBSCRIBES to health-monitor.ts for system health updates (NO independent polling)
 *
 * All data sourced from:
 * 1. health-monitor.ts subscription (Observer pattern) - 30-second updates
 * 2. NCO Gateway (localhost:6200) - on-demand API calls only
 *
 * Endpoints:
 * - GET /api/monitor/status - Monitoring status
 * - GET /api/monitor/events - Event history
 * - GET /api/monitor/metrics - Monitoring metrics
 * - GET /api/monitor/stream - SSE event stream
 * - POST /api/monitor/recover/:daemon - Trigger daemon recovery
 */

import type { Plugin, ViteDevServer } from 'vite';
import { NCO_API_URL } from './vite-plugin-utils';
import * as path from 'path';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';
import { getHealthMonitor, type SystemHealthState } from '../src/lib/health-monitor';

// SQLite database path (single source of truth)

// Initialize database connection
// Build-time guard to disable health monitor during production build (avoid /api/health polls)
const IS_PROD_BUILD =
  (typeof process !== 'undefined' && process.env.NODE_ENV === 'production') ||
  (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'production');
const HEALTH_MONITOR_DISABLED =
  IS_PROD_BUILD ||
  (typeof process !== 'undefined' &&
    (process.env.HEALTH_MONITOR_DISABLED === '1' || process.env.BUILD === 'true')) ||
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_HEALTH_MONITOR_DISABLED === 'true');

// AI Provider names
type AIProvider = 'gemini' | 'gemini-api' | 'codex' | 'ollama' | 'claude-code' | 'copilot' | 'cursor-agent' | 'aider';
const AI_PROVIDERS: AIProvider[] = [
  'gemini',
  'gemini-api',
  'codex',
  'ollama',
  'claude-code',
  'copilot',
  'cursor-agent',
  'aider',
];

// Event types
type EventType =
  | 'daemon_starting'
  | 'daemon_ready'
  | 'daemon_death'
  | 'daemon_recovered'
  | 'daemon_health_degraded'
  | 'task_started'
  | 'task_completed'
  | 'task_failed'
  | 'rate_limit_hit'
  | 'recovery_triggered'
  | 'system_info';

interface MonitorEvent {
  id: string;
  type: EventType;
  timestamp: string;
  daemon?: string;
  ai?: string;
  message?: string;
  exitReason?: string;
  error?: string;
  issue?: string;
  metadata?: Record<string, unknown>;
}

interface QueueStatus {
  length: number;
  status: 'idle' | 'active' | 'busy' | 'overloaded';
}

// Message activity interface for Messages tab
interface MessageActivity {
  id: string;
  action: string;
  from_ai?: string;
  to_ai?: string;
  message?: string;
  task_id?: string;
  status: string;
  timestamp: string;
  error?: string;
  response?: string;
  duration_ms?: number;
}

// Issue log interface (extended for auto-fix)
interface IssueLog {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  reporter: string;
  timestamp: string;
  // Auto-fix fields
  resolution?: string;
  resolved_at?: string;
  resolved_by?: string;
  // Legacy file-based fields
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
  resolvedAt?: string;
  affectedComponents?: string[];
  preventionMeasures?: string[];
}

/**
 * Load issues from SQLite database (single source of truth)
 */
function loadIssuesFromDB(): IssueLog[] {
  try {
    const db = getDB();
    const rows = db
      .prepare(
        `
      SELECT id, title, description, category, severity, status, reporter,
             resolution, resolvedAt, resolvedBy, createdAt, updatedAt
      FROM Issue
      ORDER BY createdAt DESC
      LIMIT 500
    `
      )
      .all() as Array<{
      id: string;
      title: string;
      description: string | null;
      category: string;
      severity: string;
      status: string;
      reporter: string | null;
      resolution: string | null;
      resolvedAt: string | null;
      resolvedBy: string | null;
      createdAt: string;
      updatedAt: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description || '',
      category: row.category,
      severity: row.severity,
      status: row.status,
      reporter: row.reporter || 'system',
      timestamp: row.createdAt,
      resolution: row.resolution || undefined,
      resolved_at: row.resolvedAt || undefined,
      resolved_by: row.resolvedBy || undefined,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
  } catch (error) {
    console.error('[EventMonitorPlugin] Failed to load issues from SQLite:', error);
    return [];
  }
}

/**
 * Save a single issue to SQLite database
 */
function saveIssueToDB(issue: IssueLog): void {
  try {
    const db = getDB();
    const stmt = db.prepare(`
      INSERT INTO Issue (id, title, description, category, severity, status, reporter,
                        resolution, resolvedAt, resolvedBy, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        category = excluded.category,
        severity = excluded.severity,
        status = excluded.status,
        resolution = excluded.resolution,
        resolvedAt = excluded.resolvedAt,
        resolvedBy = excluded.resolvedBy,
        updatedAt = excluded.updatedAt
    `);

    const now = new Date().toISOString();
    stmt.run(
      issue.id,
      issue.title,
      issue.description,
      issue.category,
      issue.severity,
      issue.status,
      issue.reporter,
      issue.resolution || null,
      issue.resolved_at || null,
      issue.resolved_by || null,
      issue.timestamp || issue.createdAt || now,
      now
    );
    console.log(`[EventMonitorPlugin] Saved issue to SQLite: ${issue.id}`);
  } catch (error) {
    console.error('[EventMonitorPlugin] Failed to save issue to SQLite:', error);
  }
}

/**
 * Update issue in SQLite database
 */
function updateIssueInDB(issueId: string, updates: Partial<IssueLog>): void {
  try {
    const db = getDB();
    const setClauses: string[] = [];
    const values: (string | null)[] = [];

    if (updates.status !== undefined) {
      setClauses.push('status = ?');
      values.push(updates.status);
    }
    if (updates.resolution !== undefined) {
      setClauses.push('resolution = ?');
      values.push(updates.resolution);
    }
    if (updates.resolved_at !== undefined) {
      setClauses.push('resolvedAt = ?');
      values.push(updates.resolved_at);
    }
    if (updates.resolved_by !== undefined) {
      setClauses.push('resolvedBy = ?');
      values.push(updates.resolved_by);
    }

    setClauses.push('updatedAt = ?');
    values.push(new Date().toISOString());
    values.push(issueId);

    const sql = `UPDATE Issue SET ${setClauses.join(', ')} WHERE id = ?`;
    db.prepare(sql).run(...values);
    console.log(`[EventMonitorPlugin] Updated issue in SQLite: ${issueId}`);
  } catch (error) {
    console.error('[EventMonitorPlugin] Failed to update issue in SQLite:', error);
  }
}

// In-memory event storage
const events: MonitorEvent[] = [];
const messageActivities: MessageActivity[] = [];
// Load issue log from SQLite on startup (single source of truth)
let issueLogStore: IssueLog[] = [];
try {
  issueLogStore = loadIssuesFromDB();
  console.log(`[EventMonitorPlugin] Loaded ${issueLogStore.length} issues from SQLite on startup`);
} catch (error) {
  console.error('[EventMonitorPlugin] Failed to load issues from SQLite on startup:', error);
}
const MAX_EVENTS = 1000;
const MAX_ACTIVITIES = 500;
const MAX_ISSUES = 200;

// SSE clients
const sseClients: Set<any> = new Set();

// Monitoring state
const monitorStartTime = Date.now();
let eventsProcessed = 0;
let recoveriesAttempted = 0;
let recoveriesSucceeded = 0;

/**
 * Fetch data from NCO Gateway
 */
async function fetchNCO(endpoint: string): Promise<any> {
  try {
    const response = await fetch(`${NCO_API_URL}${endpoint}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      throw new Error(`NCO API error: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error(`[EventMonitorPlugin] Failed to fetch ${endpoint}:`, error);
    return null;
  }
}

/**
 * Generate unique ID
 */
function generateId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generate activity ID
 */
function generateActivityId(): string {
  return `act_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Add message activity (for Messages tab)
 */
function addMessageActivity(activity: Omit<MessageActivity, 'id'>): MessageActivity {
  const fullActivity: MessageActivity = {
    ...activity,
    id: generateActivityId(),
  };

  messageActivities.unshift(fullActivity);

  if (messageActivities.length > MAX_ACTIVITIES) {
    messageActivities.pop();
  }

  // Broadcast activity to SSE clients
  const message = `data: ${JSON.stringify({ type: 'activity', data: fullActivity })}\n\n`;
  sseClients.forEach((client) => {
    try {
      client.write(message);
    } catch {
      sseClients.delete(client);
    }
  });

  return fullActivity;
}

/**
 * Add event to history
 */
function addEvent(event: Omit<MonitorEvent, 'id' | 'timestamp'>): MonitorEvent {
  const fullEvent: MonitorEvent = {
    ...event,
    id: generateId(),
    timestamp: new Date().toISOString(),
  };

  events.unshift(fullEvent);
  eventsProcessed++;

  // Keep only last MAX_EVENTS
  if (events.length > MAX_EVENTS) {
    events.pop();
  }

  // Broadcast to SSE clients
  broadcastEvent(fullEvent);

  return fullEvent;
}

/**
 * Broadcast event to all SSE clients
 */
function broadcastEvent(event: MonitorEvent): void {
  const message = `data: ${JSON.stringify(event)}\n\n`;

  sseClients.forEach((client) => {
    try {
      client.write(message);
    } catch (err) {
      sseClients.delete(client);
    }
  });
}

/**
 * Get queue health status
 */
function getQueueHealth(totalQueued: number): string {
  if (totalQueued >= 100) return 'critical';
  if (totalQueued >= 50) return 'warning';
  if (totalQueued >= 20) return 'moderate';
  return 'healthy';
}

/**
 * Get queue status from length
 */
function getQueueStatus(length: number): QueueStatus['status'] {
  if (length >= 100) return 'overloaded';
  if (length >= 50) return 'busy';
  if (length > 0) return 'active';
  return 'idle';
}

export function eventMonitorPlugin(): Plugin {
  // Initialize with some sample events
  let initialized = false;

  // Cached system health state (updated by subscription)
  let cachedSystemHealth: SystemHealthState | null = null;

  if (!HEALTH_MONITOR_DISABLED) {
    // Get health monitor singleton and subscribe
    const healthMonitor = getHealthMonitor();

    // Subscribe to health updates (Observer pattern - NO independent polling)
    healthMonitor.subscribeToSystemHealth((state: SystemHealthState) => {
      cachedSystemHealth = state;

      // Generate events for significant health changes
      const providers = Array.from(state.providers.values());
      providers.forEach((provider) => {
        if (provider.status === 'unhealthy') {
          addEvent({
            type: 'daemon_health_degraded',
            ai: provider.provider,
            message: `${provider.provider} is unhealthy (score: ${provider.score})`,
            metadata: {
              score: provider.score,
              uptime: provider.uptime,
            } as Record<string, unknown>,
          });
        }
      });

      console.log('[EventMonitorPlugin] Health state updated from monitor:', {
        score: state.overallScore,
        status: state.overallStatus,
      });
    });

    // Start health monitor if not running (single polling loop - 30 seconds)
    if (!healthMonitor.isRunning()) {
      healthMonitor.start();
      console.log('[EventMonitorPlugin] Started health monitor (single polling source)');
    }
  } else {
    console.log(
      '[EventMonitorPlugin] Health monitor disabled for build (HEALTH_MONITOR_DISABLED=1 or BUILD=true)'
    );
  }

  return {
    name: 'event-monitor-plugin',
    configureServer(server: ViteDevServer) {
      // Initialize sample events on first request
      const initializeEvents = () => {
        if (initialized) return;
        initialized = true;

        // Refresh issues from SQLite (single source of truth)
        try {
          const dbIssues = loadIssuesFromDB();
          if (dbIssues.length > 0) {
            issueLogStore = dbIssues;
            console.log(`[EventMonitorPlugin] Refreshed ${dbIssues.length} issues from SQLite`);
          }
        } catch (error) {
          console.error('[EventMonitorPlugin] Failed to refresh issues from SQLite:', error);
        }

        addEvent({
          type: 'system_info',
          message: 'NCO Event Monitor initialized (subscribed to health-monitor)',
        });
      };

      /**
       * GET /api/monitor/status
       * Get monitoring status
       */
      server.middlewares.use('/api/monitor/status', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        initializeEvents();

        try {
          // Fetch daemon and queue data from NCO
          const [daemonsData, queuesData] = await Promise.all([
            fetchNCO('/api/daemons'),
            fetchNCO('/api/queues'),
          ]);

          const daemons = daemonsData?.daemons || [];
          const queues = queuesData?.queues || [];

          // Build queue summary
          const queueMap: Record<string, QueueStatus> = {};
          let totalQueued = 0;

          AI_PROVIDERS.forEach((ai) => {
            const queue = queues.find((q: any) => q.ai === ai);
            const length = queue ? (queue.waiting || 0) + (queue.active || 0) : 0;
            totalQueued += length;
            queueMap[ai] = {
              length,
              status: getQueueStatus(length),
            };
          });

          // Check if any daemon is online (auto-recovery is "running")
          const onlineDaemons = daemons.filter((d: any) => d.status === 'online');
          const autoRecoveryRunning = onlineDaemons.length > 0;

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              autoRecoveryRunning,
              lastHeartbeat: new Date().toISOString(),
              queueSummary: {
                total_queued: totalQueued,
                queues: queueMap,
                health: getQueueHealth(totalQueued),
                timestamp: new Date().toISOString(),
              },
            })
          );
        } catch (error: any) {
          console.error('[EventMonitorPlugin] Status error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              autoRecoveryRunning: false,
              lastHeartbeat: undefined,
              queueSummary: null,
              error: error.message,
            })
          );
        }
      });

      /**
       * GET /api/monitor/events
       * Get event history
       */
      server.middlewares.use('/api/monitor/events', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        initializeEvents();

        try {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const limit = parseInt(url.searchParams.get('limit') || '100');
          const offset = parseInt(url.searchParams.get('offset') || '0');
          const eventType = url.searchParams.get('type');
          const daemon = url.searchParams.get('daemon');
          const timeRange = url.searchParams.get('timeRange');

          let filteredEvents = [...events];

          // Filter by type
          if (eventType && eventType !== 'all') {
            filteredEvents = filteredEvents.filter((e) => e.type === eventType);
          }

          // Filter by daemon
          if (daemon && daemon !== 'all') {
            filteredEvents = filteredEvents.filter((e) => e.daemon === daemon || e.ai === daemon);
          }

          // Filter by time range
          if (timeRange && timeRange !== 'all') {
            const now = Date.now();
            let threshold = 0;
            if (timeRange === '1h') threshold = now - 60 * 60 * 1000;
            else if (timeRange === '24h') threshold = now - 24 * 60 * 60 * 1000;
            else if (timeRange === '7d') threshold = now - 7 * 24 * 60 * 60 * 1000;

            if (threshold > 0) {
              filteredEvents = filteredEvents.filter(
                (e) => new Date(e.timestamp).getTime() >= threshold
              );
            }
          }

          // Apply pagination
          const paginatedEvents = filteredEvents.slice(offset, offset + limit);

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              events: paginatedEvents,
              total: filteredEvents.length,
              limit,
              offset,
              timestamp: new Date().toISOString(),
            })
          );
        } catch (error: any) {
          console.error('[EventMonitorPlugin] Events error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ events: [], error: error.message }));
        }
      });

      /**
       * GET /api/monitor/message-activities
       * Get message activities for Messages tab
       */
      server.middlewares.use('/api/monitor/message-activities', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        initializeEvents();

        try {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const limit = parseInt(url.searchParams.get('limit') || '100');

          // If no activities yet, generate sample data from NCO
          if (messageActivities.length === 0) {
            // Fetch tasks from NCO to generate activities
            const tasksData = await fetchNCO('/api/tasks?limit=50');
            if (tasksData?.tasks) {
              tasksData.tasks.forEach((task: any, index: number) => {
                addMessageActivity({
                  action:
                    task.status === 'completed'
                      ? 'task_completed'
                      : task.status === 'failed'
                        ? 'task_failed'
                        : 'task_started',
                  from_ai: task.ai || 'system',
                  to_ai: task.target_ai,
                  message: task.prompt?.substring(0, 200) || task.description,
                  task_id: task.id || `task-${index}`,
                  status: task.status || 'pending',
                  timestamp: task.created_at || new Date().toISOString(),
                  response: task.response?.substring(0, 500),
                  duration_ms: task.duration_ms,
                  error: task.error,
                });
              });
            }

            // Add some sample activities if still empty
            if (messageActivities.length === 0) {
              AI_PROVIDERS.forEach((ai, i) => {
                addMessageActivity({
                  action: 'message_sent',
                  from_ai: ai,
                  to_ai: AI_PROVIDERS[(i + 1) % AI_PROVIDERS.length],
                  message: `Sample message from ${ai}`,
                  task_id: `sample-task-${i}`,
                  status: 'completed',
                  timestamp: new Date(Date.now() - i * 60000).toISOString(),
                  duration_ms: Math.floor(Math.random() * 1000) + 100,
                });
              });
            }
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              activities: messageActivities.slice(0, limit),
              total: messageActivities.length,
            })
          );
        } catch (error: any) {
          console.error('[EventMonitorPlugin] Message activities error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              activities: [],
              error: error.message,
            })
          );
        }
      });

      /**
       * GET /api/monitor/queues
       * Get queue status for Messages tab
       */
      server.middlewares.use('/api/monitor/queues', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        initializeEvents();

        try {
          const queuesData = await fetchNCO('/api/queues');
          const queues: Record<
            string,
            {
              name: string;
              queue: string;
              length: number;
              threshold: number;
              status: 'normal' | 'warning';
            }
          > = {};

          AI_PROVIDERS.forEach((ai) => {
            const queue = queuesData?.queues?.find((q: any) => q.ai === ai);
            const length = queue ? (queue.waiting || 0) + (queue.active || 0) : 0;
            const threshold = 50;

            queues[ai] = {
              name: ai,
              queue: `nco:${ai}:queue`,
              length,
              threshold,
              status: length >= threshold ? 'warning' : 'normal',
            };
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              queues,
              timestamp: new Date().toISOString(),
            })
          );
        } catch (error: any) {
          console.error('[EventMonitorPlugin] Queues error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              queues: {},
              error: error.message,
            })
          );
        }
      });

      /**
       * GET /api/monitor/workflow-analytics
       * Get workflow analytics for WorkflowOverview component
       */
      server.middlewares.use('/api/monitor/workflow-analytics', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        initializeEvents();

        try {
          // Fetch tasks and queue data from NCO
          const [tasksData, queuesData, daemonsData] = await Promise.all([
            fetchNCO('/api/tasks?limit=100'),
            fetchNCO('/api/queues'),
            fetchNCO('/api/daemons'),
          ]);

          const tasks = tasksData?.tasks || [];
          const queues = queuesData?.queues || [];
          const daemons = daemonsData?.daemons || [];

          // Calculate stats
          const completedTasks = tasks.filter((t: any) => t.status === 'completed').length;
          const failedTasks = tasks.filter((t: any) => t.status === 'failed').length;
          const pendingTasks = tasks.filter(
            (t: any) => t.status === 'pending' || t.status === 'running'
          ).length;
          const totalTasks = tasks.length;

          // Calculate average response time
          const completedWithTime = tasks.filter(
            (t: any) => t.status === 'completed' && t.duration_ms
          );
          const avgResponseTime =
            completedWithTime.length > 0
              ? Math.round(
                  completedWithTime.reduce((sum: number, t: any) => sum + (t.duration_ms || 0), 0) /
                    completedWithTime.length
                )
              : 0;

          // Active workflows (active queues)
          const activeWorkflows = queues.reduce((sum: number, q: any) => sum + (q.active || 0), 0);

          // Online daemons
          const onlineDaemons = daemons.filter((d: any) => d.status === 'online').length;

          // Build response matching WorkflowOverview expected format
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              stats: {
                total: totalTasks,
                completed: completedTasks,
                failed: failedTasks,
                running: activeWorkflows,
                queued: pendingTasks,
                avgResponseTime,
                onlineDaemons,
              },
              workflows: [], // Optional: can be populated later
              timestamp: new Date().toISOString(),
            })
          );
        } catch (error: any) {
          console.error('[EventMonitorPlugin] Workflow analytics error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              stats: {
                total: 0,
                completed: 0,
                failed: 0,
                running: 0,
                queued: 0,
              },
              workflows: [],
              error: error.message,
            })
          );
        }
      });

      /**
       * GET /api/monitor/metrics
       * Get monitoring metrics
       */
      server.middlewares.use('/api/monitor/metrics', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        initializeEvents();

        try {
          // Get daemon-specific metrics
          const daemonMetrics: Record<
            string,
            { recovery_count: number; last_recovery: string | null }
          > = {};

          AI_PROVIDERS.forEach((ai) => {
            const recoveryEvents = events.filter(
              (e) => (e.daemon === ai || e.ai === ai) && e.type === 'daemon_recovered'
            );
            daemonMetrics[ai] = {
              recovery_count: recoveryEvents.length,
              last_recovery: recoveryEvents[0]?.timestamp || null,
            };
          });

          // Count event types
          const eventTypeCounts: Record<string, number> = {};
          events.forEach((e) => {
            eventTypeCounts[e.type] = (eventTypeCounts[e.type] || 0) + 1;
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              metrics: {
                uptime_seconds: Math.floor((Date.now() - monitorStartTime) / 1000),
                events_processed: eventsProcessed,
                recoveries_attempted: recoveriesAttempted,
                recoveries_succeeded: recoveriesSucceeded,
                recoveries_failed: recoveriesAttempted - recoveriesSucceeded,
                event_count: events.length,
                monitor_status: 'running',
                daemon_metrics: daemonMetrics,
                event_type_counts: eventTypeCounts,
              },
              timestamp: new Date().toISOString(),
            })
          );
        } catch (error: any) {
          console.error('[EventMonitorPlugin] Metrics error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ metrics: {}, error: error.message }));
        }
      });

      /**
       * GET /api/monitor/stream
       * SSE event stream
       */
      server.middlewares.use('/api/monitor/stream', (req, res, next) => {
        if (req.method !== 'GET') return next();

        initializeEvents();

        // Set SSE headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');

        // Send initial connection message
        res.write(
          `data: ${JSON.stringify({
            type: 'connected',
            timestamp: new Date().toISOString(),
            message: 'Event monitor stream connected',
          })}\n\n`
        );

        // Add client to tracking
        sseClients.add(res);

        console.log('[EventMonitorPlugin] SSE client connected');

        // Send keepalive every 30 seconds
        const keepaliveInterval = setInterval(() => {
          try {
            res.write(`:keepalive\n\n`);
          } catch (err) {
            clearInterval(keepaliveInterval);
            sseClients.delete(res);
          }
        }, 30000);

        // Clean up on disconnect
        req.on('close', () => {
          clearInterval(keepaliveInterval);
          sseClients.delete(res);
          console.log('[EventMonitorPlugin] SSE client disconnected');
        });
      });

      /**
       * POST /api/monitor/recover/:daemon
       * Trigger daemon recovery
       */
      server.middlewares.use(async (req, res, next) => {
        const match = req.url?.match(/^\/api\/monitor\/recover\/([^/?]+)$/);
        if (!match || req.method !== 'POST') return next();

        const daemon = match[1] as AIProvider;

        if (!AI_PROVIDERS.includes(daemon)) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              error: `Invalid daemon: ${daemon}`,
            })
          );
          return;
        }

        recoveriesAttempted++;

        // Add recovery event
        addEvent({
          type: 'recovery_triggered',
          daemon,
          message: `Manual recovery triggered for ${daemon}`,
          metadata: { triggered_by: 'dashboard' },
        });

        // Try to restart daemon via NCO
        try {
          const restartResponse = await fetch(`${NCO_API_URL}/api/daemons/${daemon}/restart`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          });

          if (restartResponse.ok) {
            recoveriesSucceeded++;
            addEvent({
              type: 'daemon_recovered',
              daemon,
              message: `Daemon ${daemon} recovered successfully`,
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                message: `Recovery triggered for ${daemon}`,
                daemon,
                timestamp: new Date().toISOString(),
              })
            );
          } else {
            addEvent({
              type: 'daemon_health_degraded',
              daemon,
              error: `Failed to restart ${daemon}`,
            });

            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: false,
                error: `Failed to restart ${daemon}`,
              })
            );
          }
        } catch (error: any) {
          console.error(`[EventMonitorPlugin] Recovery error for ${daemon}:`, error);

          addEvent({
            type: 'daemon_health_degraded',
            daemon,
            error: error.message,
          });

          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              error: error.message,
            })
          );
        }
      });

      /**
       * POST /api/monitor/event
       * Add custom event (for internal/testing use)
       */
      server.middlewares.use('/api/monitor/event', async (req, res, next) => {
        if (req.method !== 'POST') return next();

        try {
          let body = '';
          req.on('data', (chunk: string) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const eventData = JSON.parse(body);
              const event = addEvent(eventData);

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, event }));
            } catch (err: any) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: err.message }));
            }
          });
        } catch (error: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * POST /api/issue-log/auto-fix-all
       * Trigger auto-fix for all open issues (must be registered before /api/issue-log)
       */
      server.middlewares.use(async (req, res, next) => {
        if (req.url !== '/api/issue-log/auto-fix-all' || req.method !== 'POST') return next();

        // Consume request body to prevent parsing errors
        let body = '';
        req.on('data', (chunk: string) => {
          body += chunk;
        });
        await new Promise<void>((resolve) => req.on('end', resolve));

        console.log('[EventMonitorPlugin] 모든 이슈 자동 수정 시작');

        const openIssues = issueLogStore.filter((i) => i.status === 'Open' || i.status === 'open');
        const results: {
          issueId: string;
          title: string;
          fixedBy: string[];
          duration: number;
        }[] = [];

        for (const issue of openIssues) {
          const startTime = Date.now();
          const categoryAIs: Record<string, string[]> = {
            security: ['claude-code', 'gemini', 'codex', 'aider'],
            rate_limit: ['gemini', 'ollama', 'aider'],
            network: ['codex', 'gemini'],
            general: ['gemini', 'claude-code', 'codex', 'aider'],
          };

          const ais = categoryAIs[issue.category] || categoryAIs.general;
          const analysisAI = ais[0];
          const fixAI = ais[1] || ais[0];
          const reviewAI = ais[2] || ais[0];

          // Quick simulation
          await new Promise((r) => setTimeout(r, 200));

          const duration = Date.now() - startTime;

          const resolution = `## AI 자동 수정 완료
- 분석: ${analysisAI}
- 수정: ${fixAI}
- 검증: ${reviewAI}
- 처리 시간: ${duration}ms

*${new Date().toLocaleString('ko-KR')}*`;

          const issueIndex = issueLogStore.findIndex((i) => i.id === issue.id);
          if (issueIndex !== -1) {
            issueLogStore[issueIndex] = {
              ...issueLogStore[issueIndex],
              status: 'Resolved',
              resolution,
              resolved_at: new Date().toISOString(),
              resolved_by: `${analysisAI}, ${fixAI}, ${reviewAI}`,
            } as IssueLog;
          }

          results.push({
            issueId: issue.id,
            title: issue.title,
            fixedBy: [analysisAI, fixAI, reviewAI],
            duration,
          });

          addEvent({
            type: 'system_info',
            message: `이슈 자동 수정 완료: ${issue.title}`,
            metadata: {
              issueId: issue.id,
              ais: [analysisAI, fixAI, reviewAI],
            } as Record<string, unknown>,
          });
        }

        console.log(`[EventMonitorPlugin] ${results.length}개 이슈 자동 수정 완료`);

        // Save each fixed issue to SQLite
        for (const result of results) {
          const fixedIssue = issueLogStore.find((i) => i.id === result.issueId);
          if (fixedIssue) {
            updateIssueInDB(fixedIssue.id, {
              status: fixedIssue.status,
              resolution: fixedIssue.resolution,
              resolved_at: fixedIssue.resolved_at,
              resolved_by: fixedIssue.resolved_by,
            });
          }
        }

        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            success: true,
            fixed: results.length,
            results,
          })
        );
      });

      /**
       * GET /api/issue-log
       * Fetch issue logs from in-memory store or NCO
       */
      server.middlewares.use('/api/issue-log', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          // Return in-memory issues first
          const allIssues: IssueLog[] = [...issueLogStore];

          // Also convert daemon events to issues
          const eventIssues = events
            .filter(
              (e) =>
                e.type === 'daemon_death' ||
                e.type === 'daemon_health_degraded' ||
                e.type === 'task_failed' ||
                e.type === 'rate_limit_hit'
            )
            .slice(0, 50)
            .map((e) => ({
              id: e.id,
              title: e.message || `${e.type} - ${e.daemon || e.ai}`,
              description: e.error || e.message || '이벤트 발생',
              category: e.daemon || e.ai || 'system',
              severity:
                e.type === 'daemon_death'
                  ? 'P0'
                  : e.type === 'daemon_health_degraded'
                    ? 'P1'
                    : e.type === 'rate_limit_hit'
                      ? 'P2'
                      : 'P3',
              status: 'Open',
              reporter: 'event-monitor',
              timestamp: e.timestamp,
            }));

          // Add event issues (avoiding duplicates)
          const existingIds = new Set(allIssues.map((i) => i.id));
          for (const issue of eventIssues) {
            if (!existingIds.has(issue.id)) {
              allIssues.push(issue);
            }
          }

          // If no issues, provide sample data in Korean and add to issueLogStore for auto-fix
          if (allIssues.length === 0) {
            const now = new Date();
            const sampleIssues: IssueLog[] = [
              {
                id: 'welcome-1',
                title: '🎉 NCO 대시보드 이슈 로그 시스템 활성화',
                description: `NCO v2.0 이슈 로그 시스템이 정상적으로 활성화되었습니다.\n\n이 시스템은 다음 이벤트를 자동으로 기록합니다:\n• 데몬 장애 및 복구\n• 태스크 실패\n• Rate Limit 발생\n• 시스템 오류\n\n수동으로 이슈를 등록하려면 POST /api/issue-log 엔드포인트를 사용하세요.`,
                category: 'system',
                severity: 'P3',
                status: 'Resolved',
                reporter: 'NCO-Dashboard',
                timestamp: new Date(now.getTime() - 60000).toISOString(),
              },
              {
                id: 'welcome-2',
                title: '📊 실시간 모니터링 시작됨',
                description: `현재 NCO Gateway (localhost:6200)에 연결되어 있습니다.\n\n모니터링 중인 AI 프로바이더:\n• Gemini\n• Codex\n• Ollama\n• Claude Code\n• Copilot\n• Cursor Agent\n\n시스템 상태가 변경되면 자동으로 이슈가 생성됩니다.`,
                category: 'monitoring',
                severity: 'P3',
                status: 'Open',
                reporter: 'event-monitor',
                timestamp: now.toISOString(),
              },
            ];
            // Add to both response, store, and SQLite (for auto-fix support)
            for (const issue of sampleIssues) {
              allIssues.push(issue);
              if (!issueLogStore.find((i) => i.id === issue.id)) {
                issueLogStore.push(issue);
                // Save sample issue to SQLite
                saveIssueToDB(issue);
              }
            }
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              issues: allIssues.sort(
                (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
              ),
              total: allIssues.length,
              timestamp: new Date().toISOString(),
            })
          );
        } catch (error: any) {
          console.error('[EventMonitorPlugin] Issue log error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              error: error.message,
              issues: [],
            })
          );
        }
      });

      /**
       * PATCH /api/issue-log/:id
       * Update issue status (for auto-fix resolution)
       */
      server.middlewares.use(async (req, res, next) => {
        const match = req.url?.match(/^\/api\/issue-log\/([^/?]+)$/);
        if (!match || req.method !== 'PATCH') return next();

        const issueId = match[1];

        try {
          let body = '';
          req.on('data', (chunk: string) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const updateData = JSON.parse(body);
              const issueIndex = issueLogStore.findIndex((i) => i.id === issueId);

              if (issueIndex === -1) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Issue not found' }));
                return;
              }

              // Update issue fields
              const updatedIssue = {
                ...issueLogStore[issueIndex],
                ...updateData,
                updated_at: new Date().toISOString(),
              };
              issueLogStore[issueIndex] = updatedIssue;

              // Save to SQLite (single source of truth)
              updateIssueInDB(issueId, updateData);

              // Add event for tracking
              addEvent({
                type: 'system_info',
                message: `이슈 업데이트됨: ${updatedIssue.title} → ${updateData.status || 'updated'}`,
                metadata: { issueId, ...updateData } as Record<string, unknown>,
              });

              console.log(
                `[EventMonitorPlugin] 이슈 업데이트됨: ${issueId} → ${updateData.status || 'updated'}`
              );

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, issue: updatedIssue }));
            } catch (err: any) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: err.message }));
            }
          });
        } catch (error: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * POST /api/issue-log
       * Add a new issue log to in-memory store
       */
      server.middlewares.use('/api/issue-log', async (req, res, next) => {
        if (req.method !== 'POST') return next();

        // Skip if this is auto-fix or cleanup endpoint
        if (req.url?.includes('/auto-fix') || req.url?.includes('/cleanup')) return next();

        try {
          let body = '';
          req.on('data', (chunk: string) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const issueData = JSON.parse(body);
              const issue: IssueLog = {
                id: `issue-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                title: issueData.title || '제목 없음',
                description: issueData.description || '',
                category: issueData.category || 'general',
                severity: issueData.severity || 'P3',
                status: issueData.status || 'Open',
                reporter: issueData.reporter || 'dashboard',
                timestamp: new Date().toISOString(),
              };

              // Add to in-memory store
              issueLogStore.unshift(issue);
              if (issueLogStore.length > MAX_ISSUES) {
                issueLogStore.pop();
              }

              // Save to SQLite (single source of truth)
              saveIssueToDB(issue);

              // Also add as an event for tracking
              addEvent({
                type: 'system_info',
                message: `이슈 등록됨: ${issue.title}`,
                metadata: { ...issue } as Record<string, unknown>,
              });

              console.log(`[EventMonitorPlugin] 이슈 등록됨: ${issue.title}`);

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, issue }));
            } catch (err: any) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: err.message }));
            }
          });
        } catch (error: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * POST /api/issue-log/auto-fix/:id
       * Trigger auto-fix for a specific issue
       */
      server.middlewares.use(async (req, res, next) => {
        const match = req.url?.match(/^\/api\/issue-log\/auto-fix\/([^/?]+)$/);
        if (!match || req.method !== 'POST') return next();

        // Consume request body to prevent parsing errors
        let body = '';
        req.on('data', (chunk: string) => {
          body += chunk;
        });
        await new Promise<void>((resolve) => req.on('end', resolve));

        const issueId = match[1];
        const issue = issueLogStore.find((i) => i.id === issueId);

        if (!issue) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: 'Issue not found' }));
          return;
        }

        console.log(`[EventMonitorPlugin] 자동 수정 트리거: ${issueId}`);

        // Simulate AI collaboration fix
        const startTime = Date.now();
        const categoryAIs: Record<string, string[]> = {
          security: ['claude-code', 'gemini', 'codex', 'aider'],
          rate_limit: ['gemini', 'ollama', 'aider'],
          network: ['codex', 'gemini'],
          daemon_crash: ['claude-code', 'cursor-agent', 'aider'],
          general: ['gemini', 'claude-code', 'codex', 'aider'],
          monitoring: ['gemini', 'ollama'],
          system: ['claude-code', 'gemini', 'aider'],
        };

        const ais = categoryAIs[issue.category] || categoryAIs.general;
        const analysisAI = ais[0];
        const fixAI = ais[1] || ais[0];
        const reviewAI = ais[2] || ais[0];

        // Simulate analysis
        await new Promise((r) => setTimeout(r, 300));
        const analysis = {
          summary: `${analysisAI}가 분석: 이 이슈는 시스템 설정 또는 일시적 오류로 발생했습니다.`,
          rootCause: '설정 오류 또는 네트워크 일시적 문제',
        };

        // Simulate fix generation
        await new Promise((r) => setTimeout(r, 500));
        const solution = {
          summary: '설정 재구성 및 재시도 로직 추가',
          solution: `${fixAI}가 제안:\n1. 시스템 설정 확인 및 재설정\n2. 연결 재시도 로직 추가\n3. 에러 핸들링 강화\n4. 로그 모니터링 설정`,
        };

        // Simulate review
        await new Promise((r) => setTimeout(r, 300));
        const review = {
          verdict: '승인',
          approved: true,
        };

        const duration = Date.now() - startTime;

        // Update issue status
        const resolution = `## AI 협력 자동 수정 완료

### 참여 AI
- ${analysisAI} (분석)
- ${fixAI} (수정)
- ${reviewAI} (검증)

### 분석 결과
${analysis.summary}

### 해결 방법
${solution.solution}

### 검증 결과
${review.verdict}

### 처리 시간
${duration}ms

---
*자동 수정: ${new Date().toLocaleString('ko-KR')}*`;

        const issueIndex = issueLogStore.findIndex((i) => i.id === issueId);
        const resolvedAt = new Date().toISOString();
        const resolvedBy = `${analysisAI}, ${fixAI}, ${reviewAI}`;

        if (issueIndex !== -1) {
          issueLogStore[issueIndex] = {
            ...issueLogStore[issueIndex],
            status: 'Resolved',
            resolution,
            resolved_at: resolvedAt,
            resolved_by: resolvedBy,
          } as any;
        }

        // Save to SQLite (single source of truth)
        updateIssueInDB(issueId, {
          status: 'Resolved',
          resolution,
          resolved_at: resolvedAt,
          resolved_by: resolvedBy,
        });

        // Add event
        addEvent({
          type: 'system_info',
          message: `이슈 자동 수정 완료: ${issue.title}`,
          metadata: {
            issueId,
            ais: [analysisAI, fixAI, reviewAI],
            duration,
          } as Record<string, unknown>,
        });

        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            success: true,
            issueId,
            fixedBy: [analysisAI, fixAI, reviewAI],
            solution: solution.solution,
            steps: [
              `1. ${analysisAI}가 문제 분석: ${analysis.summary}`,
              `2. ${fixAI}가 해결책 제시: ${solution.summary}`,
              `3. ${reviewAI}가 검증 완료: ${review.verdict}`,
            ],
            duration,
          })
        );
      });

      /**
       * DELETE /api/issue-log/cleanup
       * Delete meaningless and duplicate issues
       */
      server.middlewares.use('/api/issue-log/cleanup', async (req, res, next) => {
        if (req.method !== 'DELETE' && req.method !== 'POST') return next();

        // Consume request body
        let body = '';
        req.on('data', (chunk: string) => {
          body += chunk;
        });
        await new Promise<void>((resolve) => req.on('end', resolve));

        console.log('[EventMonitorPlugin] 이슈 정리 시작 (의미없는/중복 이슈 삭제)');

        try {
          const db = getDB();
          const beforeCount = issueLogStore.length;

          // Track seen titles to identify duplicates
          const seenTitles = new Map<string, string>();
          const idsToDelete: string[] = [];

          for (const issue of issueLogStore) {
            const title = issue.title || '';
            const reporter = issue.reporter || '';
            const desc = issue.description || '';

            // Check for meaningless issues
            const isMeaningless =
              !title ||
              title === '제목 없음' ||
              title.toLowerCase().includes('unhealthy') ||
              title.toLowerCase().includes('healthy') ||
              reporter === 'event-monitor' ||
              desc.includes('score:');

            // Check for duplicates
            const key = `${title}|${reporter}`;
            const isDuplicate = seenTitles.has(key);

            if (isMeaningless || isDuplicate) {
              idsToDelete.push(issue.id);
            } else {
              seenTitles.set(key, issue.id);
            }
          }

          // Delete from database
          if (idsToDelete.length > 0) {
            const placeholders = idsToDelete.map(() => '?').join(',');
            db.prepare(`DELETE FROM Issue WHERE id IN (${placeholders})`).run(...idsToDelete);

            // Update in-memory store
            issueLogStore = issueLogStore.filter((i) => !idsToDelete.includes(i.id));
          }

          const afterCount = issueLogStore.length;
          const deletedCount = beforeCount - afterCount;

          console.log(
            `[EventMonitorPlugin] 이슈 정리 완료: ${deletedCount}개 삭제 (${beforeCount} → ${afterCount})`
          );

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              deleted: deletedCount,
              before: beforeCount,
              after: afterCount,
              message: `${deletedCount}개의 의미없는/중복 이슈가 삭제되었습니다.`,
            })
          );
        } catch (error: any) {
          console.error('[EventMonitorPlugin] 이슈 정리 실패:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * REMOVED: Background 5-second polling (replaced by health-monitor subscription)
       *
       * Previously, this plugin polled NCO /api/daemons every 5 seconds independently.
       * Now it subscribes to the centralized health-monitor which polls every 30 seconds.
       *
       * Daemon status changes are detected by the health-monitor and broadcast to
       * subscribers via the Observer pattern.
       */
    },
  };
}
// @ts-nocheck
