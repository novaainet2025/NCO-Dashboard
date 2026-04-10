/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * vite-ai-live-status-plugin.ts - AI Live Status API Plugin
 *
 * Provides real-time AI provider status with activity tracking.
 * Tracks which AIs are idle, working, connected, or offline.
 *
 * Endpoints:
 * - GET /api/ai-providers/status - Get all AI provider status (Centralized for Dashboard)
 * - GET /api/ai-live-status - Legacy endpoint (kept for compatibility)
 * - POST /api/ai-live-status/task-start - Register task start for an AI
 * - POST /api/ai-live-status/task-end - Register task completion for an AI
 */

import type { Plugin, ViteDevServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';

// Using 127.0.0.1 for faster IPv4 resolution (avoids IPv6 timeout on localhost)
const NCO_API_URL = 'http://127.0.0.1:6200';

// WebSocket server for real-time AI status push
let wss: WebSocketServer | null = null;
const wsClients: Set<WebSocket> = new Set();

/**
 * AI providers to track (9 providers - ALL NCO AIs)
 *
 * Order matches centralized definition in src/types/ai-provider.ts:
 * 1. Commander (claude-code)
 * 2. Supervisors (gemini, gemini-api)
 * 3. Workers (codex, ollama, copilot, aider)
 * 4. Analyst (cursor-agent)
 * 5. Super Provider (opencode)
 */
const AI_PROVIDERS = [
  'claude-code',   // Commander
  'gemini',        // Supervisor
  'gemini-api',    // Supervisor
  'codex',         // Worker
  'ollama',        // Worker
  'copilot',       // Worker
  'cursor-agent',  // Analyst
  'aider',         // Worker
  'opencode',      // Super Provider
] as const;

type AIProvider = typeof AI_PROVIDERS[number];

// In-memory tracking of active tasks per AI
interface ActiveTask {
  taskId: string;
  prompt: string;
  startTime: number;
  provider: AIProvider;
}

const activeTasks: Map<AIProvider, ActiveTask> = new Map();

// Track last activity timestamp per AI
const lastActivity: Map<AIProvider, number> = new Map();

/**
 * Fetch NCO backend for daemon status
 */
/**
 * 🔥 PERFORMANCE FIX: Use very short timeout (500ms) to fail fast
 * NCO Gateway is often slow/unavailable - don't block UI
 */
async function fetchNCOStatus(): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 500); // 🔥 500ms timeout (was 3000ms)

  try {
    const [daemonRes, queueRes] = await Promise.all([
      fetch(`${NCO_API_URL}/api/daemons`, {
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
      }),
      fetch(`${NCO_API_URL}/api/queues/status`, {
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
      }).catch(() => null),
    ]);
    clearTimeout(timeout);

    const daemonData = daemonRes.ok ? await daemonRes.json() : null;
    const queueData = queueRes?.ok ? await queueRes.json() : null;

    return { daemons: daemonData, queues: queueData };
  } catch (error: any) {
    clearTimeout(timeout);
    return null;
  }
}

/**
 * Map provider ID to daemon name pattern
 */
function getProviderDaemonPattern(provider: AIProvider): string {
  const patterns: Record<AIProvider, string> = {
    'gemini': 'gemini',
    'gemini-api': 'gemini-api',
    'codex': 'codex',
    'ollama': 'ollama',
    'claude-code': 'claude',  // nco-claude-worker
    'copilot': 'copilot',
    'cursor-agent': 'cursor', // nco-cursor-worker
    'aider': 'aider',
    'opencode': 'opencode',
  };
  return patterns[provider] || provider;
}

/**
 * Fetch realtime tasks from LOCAL SQLite (NOT NCO Gateway - too slow)
 * Returns Map of provider -> task info for active realtime tasks
 * 🔥 PERFORMANCE FIX: Use SQLite instead of NCO Gateway (50s+ -> 5ms)
 */
async function fetchRealtimeTasks(): Promise<Map<string, { taskId: string; prompt: string; startTime: number }>> {
  const realtimeTasks = new Map<string, { taskId: string; prompt: string; startTime: number }>();

  try {
    // Use local SQLite instead of NCO Gateway for performance
    const { getDB } = await import('./shared/db-manager');
    const database = getDB();

    // Get only active tasks (much faster than full task list)
    const stmt = database.prepare(`
      SELECT id, ai, SUBSTR(prompt, 1, 100) as prompt, createdAt
      FROM Task
      WHERE status IN ('running', 'in_progress', 'realtime')
      ORDER BY createdAt DESC
      LIMIT 20
    `);
    const tasks = stmt.all() as any[];

    for (const task of tasks) {
      const provider = task.ai;
      if (provider && AI_PROVIDERS.includes(provider)) {
        realtimeTasks.set(provider, {
          taskId: task.id,
          prompt: task.prompt || '',
          startTime: new Date(task.createdAt).getTime() || Date.now(),
        });
      }
    }
  } catch (error: any) {
    // Silent fail - will return empty map
  }

  return realtimeTasks;
}

/**
 * Determine AI status based on daemon, queue, and task info
 */
function determineAIStatus(
  provider: AIProvider,
  daemonInfo: any,
  queueInfo: any,
  realtimeTask?: { taskId: string; prompt: string; startTime: number }
): {
  status: 'idle' | 'working' | 'connected' | 'offline' | 'rate_limited' | 'error';
  statusText: string;
  statusTextKo: string;
} {
  const activeTask = activeTasks.get(provider) || realtimeTask;
  // NCO API returns { success: true, daemons: [...] }
  const daemonsList = Array.isArray(daemonInfo?.daemons)
    ? daemonInfo.daemons
    : daemonInfo?.daemons?.daemons || [];
  const pattern = getProviderDaemonPattern(provider);
  const daemon = daemonsList.find((d: any) =>
    d.name.toLowerCase().includes(pattern)
  );
  const queue = queueInfo?.queues?.[provider];

  // Rate limited check
  if (daemon?.ai_status === 'rate_limited' || daemon?.throttled) {
    return {
      status: 'rate_limited',
      statusText: 'Rate Limited',
      statusTextKo: '제한됨'
    };
  }

  // Error check
  if (daemon?.status === 'errored' || daemon?.ai_status === 'error') {
    return {
      status: 'error',
      statusText: 'Error',
      statusTextKo: '오류'
    };
  }

  // Active task = working
  if (activeTask) {
    return {
      status: 'working',
      statusText: 'Working',
      statusTextKo: '작업 중'
    };
  }

  // Daemon running with queue items = working
  if (daemon?.status === 'online' && (queue?.waiting > 0 || queue?.active > 0)) {
    return {
      status: 'working',
      statusText: `Working (${queue?.waiting || 0} queued)`,
      statusTextKo: `작업 중 (${queue?.waiting || 0}개 대기)`
    };
  }

  // Daemon running, no queue = idle
  if (daemon?.status === 'online') {
    return {
      status: 'idle',
      statusText: 'Idle',
      statusTextKo: '대기 중'
    };
  }

  // Daemon stopped but was recently active = connected
  const lastAct = lastActivity.get(provider);
  if (lastAct && Date.now() - lastAct < 30000) {
    return {
      status: 'connected',
      statusText: 'Connected',
      statusTextKo: '연결됨'
    };
  }

  // Default = offline
  return {
    status: 'offline',
    statusText: 'Offline',
    statusTextKo: '오프라인'
  };
}

/**
 * Parse request body
 */
async function parseBody(req: any): Promise<any> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
  });
}

export function aiLiveStatusPlugin(): Plugin {
  return {
    name: 'ai-live-status-plugin',
    configureServer(server: ViteDevServer) {
      
      /**
       * Helper to get status data
       */
      const getStatusData = async () => {
        // Fetch NCO status and realtime tasks in parallel
        const [ncoStatus, realtimeTasks] = await Promise.all([
          fetchNCOStatus(),
          fetchRealtimeTasks(),
        ]);

        const providers: Record<string, any> = {};
        
        AI_PROVIDERS.forEach(provider => {
          // Check for realtime task from NCO API
          const realtimeTask = realtimeTasks.get(provider);
          const statusInfo = determineAIStatus(provider, ncoStatus, ncoStatus?.queues, realtimeTask);
          // Prefer realtime task over in-memory active task
          const activeTask = realtimeTask || activeTasks.get(provider);
          const lastAct = lastActivity.get(provider);

          // Find daemon info
          const daemonsList = Array.isArray(ncoStatus?.daemons?.daemons)
            ? ncoStatus.daemons.daemons
            : ncoStatus?.daemons || [];
          const pattern = getProviderDaemonPattern(provider);
          const daemon = daemonsList.find?.((d: any) =>
            d.name.toLowerCase().includes(pattern)
          );

          // Find queue info
          const queue = ncoStatus?.queues?.queues?.[provider];

          providers[provider] = {
            provider, // Ensure provider field exists for store
            ...statusInfo,
            isConnected: daemon?.status === 'online', // Map for store interface
            isRateLimited: statusInfo.status === 'rate_limited',
            queueLength: queue?.waiting || 0,
            completedTasks: 0, // Not tracked here yet
            activeTask: activeTask ? {
              taskId: activeTask.taskId,
              taskName: 'Task', // Generic name
              prompt: activeTask.prompt,
              startedAt: new Date(activeTask.startTime).toISOString(),
            } : undefined,
            updatedAt: new Date().toISOString(),
          };
        });
        
        return { providers, ncoStatus, realtimeTasks };
      };

      /**
       * Broadcast current status to all connected WebSocket clients
       */
      const broadcastStatus = async () => {
        if (wsClients.size === 0) return;

        try {
          const { providers } = await getStatusData();
          const message = JSON.stringify({
            type: 'status_update',
            providers,
            timestamp: new Date().toISOString(),
          });

          for (const client of wsClients) {
            if (client.readyState === WebSocket.OPEN) {
              client.send(message);
            }
          }
        } catch {
          // Silent fail - don't crash server on broadcast error
        }
      };

      /**
       * GET /api/ai-providers/status
       * Returns normalized status for useAIStatusStore
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (reqUrl !== '/api/ai-providers/status' || req.method !== 'GET') return next();

        try {
          const { providers } = await getStatusData();
          
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            statuses: providers
          }));
        } catch (error: any) {
          console.error('[AILiveStatus] Error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/ai-providers/enabled
       * Returns list of enabled AI providers for DiscussionLobby
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (reqUrl !== '/api/ai-providers/enabled' || req.method !== 'GET') return next();

        try {
          const { providers } = await getStatusData();

          // Return enabled providers in format expected by DiscussionLobby
          const enabledProviders = Object.values(providers).map((p: any) => ({
            id: p.provider,
            name: p.provider.replace(/-/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
            status: p.isConnected ? 'available' : 'offline',
            enabled: true,
            isConnected: p.isConnected,
          }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            providers: enabledProviders
          }));
        } catch (error: any) {
          console.error('[AILiveStatus] /api/ai-providers/enabled error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * GET /api/ai-live-status
       * Legacy endpoint
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/ai-live-status') || reqUrl.includes('/task-')) return next();
        if (req.method !== 'GET') return next();

        try {
          const { providers: providersMap, ncoStatus } = await getStatusData();
          
          // Convert map back to array for legacy endpoint
          const providers = Object.values(providersMap).map((p: any) => ({
            id: p.provider,
            status: p.status,
            statusText: p.statusText,
            statusTextKo: p.statusTextKo,
            daemonRunning: p.isConnected,
            queueLength: p.queueLength,
            activeTask: p.activeTask,
            enabled: true
          }));

          const summary = {
            total: providers.length,
            idle: providers.filter(p => p.status === 'idle').length,
            working: providers.filter(p => p.status === 'working').length,
            connected: providers.filter(p => p.status === 'connected').length,
            offline: providers.filter(p => p.status === 'offline').length,
            rateLimited: providers.filter(p => p.status === 'rate_limited').length,
            error: providers.filter(p => p.status === 'error').length,
          };

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            timestamp: new Date().toISOString(),
            providers,
            summary,
            activeTasks: {}, // simplified for legacy
            ncoConnected: ncoStatus !== null,
          }));
        } catch (error: any) {
          console.error('[AILiveStatus] Error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: false,
            error: error.message,
          }));
        }
      });

      /**
       * POST /api/ai-live-status/task-start
       * Register task start for an AI provider
       * Body: { provider, taskId, prompt }
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (reqUrl !== '/api/ai-live-status/task-start') return next();
        if (req.method !== 'POST') return next();

        try {
          const body = await parseBody(req);
          const { provider, taskId, prompt } = body;

          if (!provider || !AI_PROVIDERS.includes(provider)) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Invalid provider' }));
            return;
          }

          const task: ActiveTask = {
            taskId: taskId || `task-${Date.now()}`,
            prompt: prompt || '',
            startTime: Date.now(),
            provider,
          };

          activeTasks.set(provider, task);
          lastActivity.set(provider, Date.now());

          console.log(`[AILiveStatus] Task started: ${provider} - ${task.taskId}`);

          // Immediately push update to WS clients
          broadcastStatus();

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            task,
          }));
        } catch (error: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * POST /api/ai-live-status/task-end
       * Register task completion for an AI provider
       * Body: { provider, taskId? }
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (reqUrl !== '/api/ai-live-status/task-end') return next();
        if (req.method !== 'POST') return next();

        try {
          const body = await parseBody(req);
          const { provider } = body;

          if (!provider || !AI_PROVIDERS.includes(provider)) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Invalid provider' }));
            return;
          }

          const task = activeTasks.get(provider);
          activeTasks.delete(provider);
          lastActivity.set(provider, Date.now());

          console.log(`[AILiveStatus] Task ended: ${provider} - ${task?.taskId || 'unknown'}`);

          // Immediately push update to WS clients
          broadcastStatus();

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            completedTask: task || null,
            duration: task ? Date.now() - task.startTime : null,
          }));
        } catch (error: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * Periodic status broadcast to WS clients (every 3s, only when data changes)
       */
      let lastBroadcastHash = '';

      setInterval(async () => {
        if (wsClients.size === 0) return;

        try {
          const { providers } = await getStatusData();
          const hash = JSON.stringify(providers);

          if (hash !== lastBroadcastHash) {
            lastBroadcastHash = hash;
            const message = JSON.stringify({
              type: 'status_update',
              providers,
              timestamp: new Date().toISOString(),
            });

            for (const client of wsClients) {
              if (client.readyState === WebSocket.OPEN) {
                client.send(message);
              }
            }
          }
        } catch {
          // Silent fail
        }
      }, 3000);

      /**
       * WebSocket upgrade for real-time status streaming
       * Use httpServer.on('listening') to ensure the server is ready,
       * since httpServer may be null during early configureServer calls.
       */
      const registerUpgradeHandler = (httpServer: import('http').Server) => {
        httpServer.on('upgrade', (request, socket, head) => {
          const url = new URL(request.url || '', `http://${request.headers.host}`);

          if (url.pathname === '/ws/ai-live-status') {
            if (!wss) {
              wss = new WebSocketServer({ noServer: true });

              wss.on('connection', (ws: WebSocket) => {
                console.log('[AILiveStatus] WebSocket client connected');
                wsClients.add(ws);

                // Send initial full status immediately on connect
                getStatusData().then(({ providers }) => {
                  if (ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({
                      type: 'initial_status',
                      providers,
                      timestamp: new Date().toISOString(),
                    }));
                  }
                }).catch(() => {});

                ws.on('close', () => {
                  wsClients.delete(ws);
                });

                ws.on('error', () => {
                  wsClients.delete(ws);
                });

                // Handle ping from client (keep-alive)
                ws.on('message', (message: Buffer | string) => {
                  const data = message.toString();
                  if (data === 'ping') {
                    if (ws.readyState === WebSocket.OPEN) {
                      ws.send('pong');
                    }
                  }
                });
              });
            }

            wss.handleUpgrade(request, socket, head, (ws: WebSocket) => {
              wss!.emit('connection', ws, request);
            });
          }
        });
        console.log('[AILiveStatus] WebSocket upgrade handler registered on /ws/ai-live-status');
      };

      if (server.httpServer) {
        registerUpgradeHandler(server.httpServer);
      } else {
        // httpServer not yet created - wait for it via the post-hook
        // configureServer can return a function that runs after internal middlewares
        return () => {
          if (server.httpServer) {
            registerUpgradeHandler(server.httpServer);
          }
        };
      }
    },
  };
}

export default aiLiveStatusPlugin;
// @ts-nocheck
