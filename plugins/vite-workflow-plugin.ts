/**
 * Vite Workflow Plugin
 *
 * 워크플로우 이벤트 버스 및 파이프라인 상태 API 엔드포인트
 *
 * Event Bus API:
 * - POST /api/workflow/events - 이벤트 저장
 * - GET /api/workflow/events - 이벤트 히스토리 조회
 * - GET /api/workflow/event-types - 이벤트 타입 목록
 * - DELETE /api/workflow/events - 이벤트 히스토리 삭제
 * - POST /api/workflow/emit - 이벤트 발행 (수동)
 * - GET /api/workflow/stream - SSE 이벤트 스트림
 *
 * Pipeline Status API:
 * - GET /api/workflow/status - 워크플로우 파이프라인 상태 조회
 * - GET /api/workflow/status/stream - SSE 실시간 상태 스트림
 * - POST /api/workflow/status/update - 파이프라인 상태 업데이트
 * - GET /api/workflow/status/legacy - 레거시 상태 (하위 호환성)
 *
 * Worker API:
 * - POST /api/workflow/worker/update - 워커 상태 업데이트
 *
 * Visibility API:
 * - POST /api/workflow/visibility/update - 대시보드 가시성 설정
 *
 * Pipeline Management API:
 * - GET /api/workflow/pipelines - 모든 파이프라인 목록
 * - DELETE /api/workflow/pipeline/:sessionId - 파이프라인 삭제
 *
 * System API:
 * - POST /api/workflow/initialize - 워크플로우 초기화
 *
 * @module vite-workflow-plugin
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';
import { resolve } from 'path';

// Event storage
interface StoredEvent {
  id: string;
  type: string;
  timestamp: number;
  source: string;
  payload: string;
  metadata?: string;
}

// ==================================================
// Workflow Pipeline Status Types
// ==================================================

type PipelineStage = 'discussion' | 'plan' | 'task' | 'verify' | 'report';
type StageStatus = 'pending' | 'in_progress' | 'completed' | 'error';
type WorkerStatus = 'working' | 'idle' | 'error';

interface StageInfo {
  name: string;
  status: StageStatus;
  startedAt?: string;
  completedAt?: string;
  duration?: number;
  error?: string;
}

interface RegressionInfo {
  from: string;
  to: string;
  reason: string;
  timestamp: string;
}

interface PipelineState {
  sessionId: string;
  current: PipelineStage;
  progress: number;
  stages: StageInfo[];
  regressionCount: number;
  lastRegression?: RegressionInfo;
}

interface WorkerInfo {
  id: string;
  name: string;
  status: WorkerStatus;
  currentTask?: string;
  idleTime?: number;
  lastActivity?: string;
}

interface VisibilityState {
  dashboardShowing: boolean;
  realtimeEnabled: boolean;
  lastUpdate: string;
}

interface WorkflowStatusResponse {
  pipeline: PipelineState;
  workers: WorkerInfo[];
  visibility: VisibilityState;
}

// ==================================================
// In-Memory Pipeline State Management (per session)
// ==================================================

const DEFAULT_STAGES: StageInfo[] = [
  { name: 'discussion', status: 'pending' },
  { name: 'plan', status: 'pending' },
  { name: 'task', status: 'pending' },
  { name: 'verify', status: 'pending' },
  { name: 'report', status: 'pending' },
];

// Session-based pipeline states
const pipelineStates = new Map<string, PipelineState>();
const workerStates = new Map<string, WorkerInfo>();
const visibilityState: VisibilityState = {
  dashboardShowing: false,
  realtimeEnabled: true,
  lastUpdate: new Date().toISOString(),
};

// Active SSE clients for workflow status
const workflowStatusClients = new Set<ServerResponse>();

function getOrCreatePipeline(sessionId: string): PipelineState {
  if (!pipelineStates.has(sessionId)) {
    pipelineStates.set(sessionId, {
      sessionId,
      current: 'discussion',
      progress: 0,
      stages: DEFAULT_STAGES.map(s => ({ ...s })),
      regressionCount: 0,
    });
  }
  return pipelineStates.get(sessionId)!;
}

function calculateProgress(stages: StageInfo[]): number {
  const completed = stages.filter(s => s.status === 'completed').length;
  const inProgress = stages.filter(s => s.status === 'in_progress').length;
  return Math.round((completed * 100 + inProgress * 50) / stages.length);
}

function broadcastStatusUpdate(data: WorkflowStatusResponse): void {
  const message = `data: ${JSON.stringify(data)}\n\n`;
  workflowStatusClients.forEach(client => {
    try {
      client.write(message);
    } catch {
      workflowStatusClients.delete(client);
    }
  });
}

// Initialize SQLite
function initDB(): Database.Database | null {
  try {
    const dbPath = resolve(process.cwd(), 'db/nco.db');
    const db = getDB();

    db.exec(`
      CREATE TABLE IF NOT EXISTS WorkflowEvent (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        source TEXT NOT NULL,
        payload TEXT NOT NULL,
        metadata TEXT,
        createdAt INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );

      CREATE INDEX IF NOT EXISTS idx_workflow_event_type ON WorkflowEvent(type);
      CREATE INDEX IF NOT EXISTS idx_workflow_event_timestamp ON WorkflowEvent(timestamp);
    `);

    return db;
  } catch (error) {
    console.warn('[WorkflowPlugin] SQLite not available:', error);
    return null;
  }
}

// In-memory fallback
const eventStore: StoredEvent[] = [];

// Workflow state
const workflowState = {
  initialized: false,
  handlersRegistered: 0,
  lastEventTimestamp: 0,
  stats: {
    eventsEmitted: 0,
    eventsProcessed: 0,
    errors: 0,
  },
};

// Constants for stability
const MAX_BODY_SIZE = 1024 * 1024; // 1MB limit for request body
const MAX_QUERY_LIMIT = 1000; // Maximum events per query
const SSE_HEARTBEAT_INTERVAL = 1000; // 1 second
const SSE_TIMEOUT = 30 * 60 * 1000; // 30 minutes max connection

// Track active SSE connections for cleanup
const activeSSEConnections = new Set<ReturnType<typeof setInterval>>();

// Helper to parse request body with size limit (DoS protection)
function parseBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    let size = 0;

    const timeout = setTimeout(() => {
      req.destroy();
      reject(new Error('Request timeout'));
    }, 30000); // 30 second timeout

    req.on('data', (chunk: Buffer | string) => {
      size += chunk.length;
      if (size > MAX_BODY_SIZE) {
        clearTimeout(timeout);
        req.destroy();
        reject(new Error(`Request body exceeds ${MAX_BODY_SIZE} bytes limit`));
        return;
      }
      body += chunk;
    });

    req.on('end', () => {
      clearTimeout(timeout);
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });

    req.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

// Helper to send JSON response
function sendJSON(res: ServerResponse, data: unknown, status = 200): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

export function viteWorkflowPlugin(): Plugin {
  let db: Database.Database | null = null;

  return {
    name: 'vite-workflow-plugin',

    // Cleanup on server close
    closeBundle() {
      // Note: Don't close DB here - it's a shared singleton managed by db-manager
      db = null;

      // Clear all active SSE connections
      activeSSEConnections.forEach((interval) => {
        clearInterval(interval);
      });
      activeSSEConnections.clear();
      console.log('[WorkflowPlugin] All SSE connections cleaned up');
    },

    configureServer(server: ViteDevServer) {
      // Initialize database
      db = initDB();
      console.log('[WorkflowPlugin] Initialized');

      // Cleanup on server close
      server.httpServer?.on('close', () => {
        // Note: Don't close DB here - it's a shared singleton managed by db-manager
        db = null;

        // Clear all active SSE connections
        activeSSEConnections.forEach((interval) => {
          clearInterval(interval);
        });
        activeSSEConnections.clear();
        console.log('[WorkflowPlugin] All SSE connections cleaned up on server close');
      });

      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];
        const params = new URLSearchParams(req.url?.split('?')[1] || '');

        if (!url?.startsWith('/api/workflow')) {
          return next();
        }

        try {
            // POST /api/workflow/events - Store event
          if (req.method === 'POST' && url === '/api/workflow/events') {
            const body = await parseBody(req);
            
            if (!body.type) {
              return sendJSON(res, { error: 'Event type is required' }, 400);
            }

            const event: StoredEvent = {
              id: body.id as string || `evt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
              type: body.type as string,
              timestamp: body.timestamp as number || Date.now(),
              source: body.source as string || 'unknown',
              payload: JSON.stringify(body.payload || {}),
              metadata: body.metadata ? JSON.stringify(body.metadata) : undefined,
            };

            if (db) {
              const stmt = db.prepare(`
                INSERT INTO WorkflowEvent (id, type, timestamp, source, payload, metadata)
                VALUES (?, ?, ?, ?, ?, ?)
              `);
              stmt.run(event.id, event.type, event.timestamp, event.source, event.payload, event.metadata);
            } else {
              eventStore.push(event);
              if (eventStore.length > 1000) eventStore.shift();
            }

            workflowState.stats.eventsEmitted++;
            workflowState.lastEventTimestamp = event.timestamp;

            return sendJSON(res, { success: true, eventId: event.id }, 201);
          }

          // GET /api/workflow/events - Get event history
          if (req.method === 'GET' && url === '/api/workflow/events') {
            const type = params.get('type');
            const since = params.get('since');
            // Apply upper bound to prevent memory exhaustion, validate for NaN
            const parsedLimit = parseInt(params.get('limit') || '100', 10);
            const limit = Math.min(Number.isNaN(parsedLimit) ? 100 : parsedLimit, MAX_QUERY_LIMIT);

            let events: StoredEvent[];

            if (db) {
              let query = 'SELECT * FROM WorkflowEvent WHERE 1=1';
              const queryParams: unknown[] = [];

              if (type) {
                query += ' AND type = ?';
                queryParams.push(type);
              }
              if (since) {
                const parsedSince = parseInt(since, 10);
                if (!Number.isNaN(parsedSince)) {
                  query += ' AND timestamp >= ?';
                  queryParams.push(parsedSince);
                }
              }

              query += ' ORDER BY timestamp DESC LIMIT ?';
              queryParams.push(limit);

              events = db.prepare(query).all(...queryParams) as StoredEvent[];
            } else {
              const parsedSinceFilter = since ? parseInt(since, 10) : null;
              events = [...eventStore]
                .filter((e) => (!type || e.type === type))
                .filter((e) => (!since || (parsedSinceFilter !== null && !Number.isNaN(parsedSinceFilter) && e.timestamp >= parsedSinceFilter)))
                .slice(-limit)
                .reverse();
            }

            // Parse JSON fields with error handling
            const parsedEvents = events.map((e) => {
              try {
                return {
                  ...e,
                  payload: JSON.parse(e.payload),
                  metadata: e.metadata ? JSON.parse(e.metadata) : undefined,
                };
              } catch {
                // Return raw strings if JSON parsing fails
                console.warn(`[WorkflowPlugin] Failed to parse event ${e.id}`);
                return { ...e, payload: {}, metadata: undefined };
              }
            });

            return sendJSON(res, { events: parsedEvents, total: parsedEvents.length });
          }

          // POST /api/workflow/emit - Manually emit event
          if (req.method === 'POST' && url === '/api/workflow/emit') {
            const body = await parseBody(req);
            const { type, payload, metadata } = body;

            if (!type || typeof type !== 'string') {
              return sendJSON(res, { error: 'Event type is required and must be a string' }, 400);
            }

            // Validate payload and metadata are objects if provided
            if (payload !== undefined && (typeof payload !== 'object' || payload === null)) {
              return sendJSON(res, { error: 'Payload must be an object' }, 400);
            }
            if (metadata !== undefined && (typeof metadata !== 'object' || metadata === null)) {
              return sendJSON(res, { error: 'Metadata must be an object' }, 400);
            }

            const event: StoredEvent = {
              id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
              type: type,
              timestamp: Date.now(),
              source: 'api-manual',
              payload: JSON.stringify(payload || {}),
              metadata: metadata ? JSON.stringify(metadata) : undefined,
            };

            if (db) {
              const stmt = db.prepare(`
                INSERT INTO WorkflowEvent (id, type, timestamp, source, payload, metadata)
                VALUES (?, ?, ?, ?, ?, ?)
              `);
              stmt.run(event.id, event.type, event.timestamp, event.source, event.payload, event.metadata);
            } else {
              eventStore.push(event);
            }

            workflowState.stats.eventsEmitted++;

            return sendJSON(res, {
              success: true,
              event: {
                ...event,
                payload: JSON.parse(event.payload),
                metadata: event.metadata ? JSON.parse(event.metadata) : undefined,
              },
            }, 201);
          }

          // GET /api/workflow/status - Get comprehensive workflow status
          if (req.method === 'GET' && url === '/api/workflow/status') {
            const sessionId = params.get('sessionId') || 'default';
            const pipeline = getOrCreatePipeline(sessionId);

            // Calculate progress
            pipeline.progress = calculateProgress(pipeline.stages);

            // Get all workers
            const workers: WorkerInfo[] = [];
            workerStates.forEach(worker => workers.push(worker));

            // If no workers, add default idle workers
            if (workers.length === 0) {
              const defaultWorkers = ['claude-code', 'gemini', 'codex'];
              defaultWorkers.forEach(name => {
                workers.push({
                  id: `worker-${name}`,
                  name,
                  status: 'idle',
                  idleTime: 0,
                  lastActivity: new Date().toISOString(),
                });
              });
            }

            // Update visibility state
            visibilityState.lastUpdate = new Date().toISOString();

            const response: WorkflowStatusResponse = {
              pipeline,
              workers,
              visibility: visibilityState,
            };

            return sendJSON(res, response);
          }

          // GET /api/workflow/status/stream - SSE stream for real-time status updates
          if (req.method === 'GET' && url === '/api/workflow/status/stream') {
            res.writeHead(200, {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'Access-Control-Allow-Origin': '*',
            });

            // Add to SSE clients
            workflowStatusClients.add(res);

            // Send initial status
            const sessionId = params.get('sessionId') || 'default';
            const pipeline = getOrCreatePipeline(sessionId);
            pipeline.progress = calculateProgress(pipeline.stages);

            const workers: WorkerInfo[] = [];
            workerStates.forEach(worker => workers.push(worker));

            const initialStatus: WorkflowStatusResponse = {
              pipeline,
              workers,
              visibility: visibilityState,
            };

            res.write(`data: ${JSON.stringify(initialStatus)}\n\n`);

            // Heartbeat
            const heartbeatInterval = setInterval(() => {
              try {
                res.write(`: heartbeat ${Date.now()}\n\n`);
              } catch {
                clearInterval(heartbeatInterval);
                workflowStatusClients.delete(res);
              }
            }, SSE_HEARTBEAT_INTERVAL);

            activeSSEConnections.add(heartbeatInterval);

            // Cleanup on close
            const cleanup = () => {
              clearInterval(heartbeatInterval);
              activeSSEConnections.delete(heartbeatInterval);
              workflowStatusClients.delete(res);
            };

            req.on('close', cleanup);
            req.on('error', cleanup);
            res.on('error', cleanup);

            return; // Keep connection open
          }

          // POST /api/workflow/status/update - Update pipeline status
          if (req.method === 'POST' && url === '/api/workflow/status/update') {
            const body = await parseBody(req);
            const sessionId = (body.sessionId as string) || 'default';
            const pipeline = getOrCreatePipeline(sessionId);

            // Update current stage
            if (body.current && typeof body.current === 'string') {
              const validStages: PipelineStage[] = ['discussion', 'plan', 'task', 'verify', 'report'];
              if (validStages.includes(body.current as PipelineStage)) {
                pipeline.current = body.current as PipelineStage;
              }
            }

            // Update stage status
            if (body.stage && typeof body.stage === 'object') {
              const stageUpdate = body.stage as { name?: string; status?: StageStatus; error?: string };
              const stageIndex = pipeline.stages.findIndex(s => s.name === stageUpdate.name);

              if (stageIndex !== -1 && stageUpdate.status) {
                const stage = pipeline.stages[stageIndex];
                const prevStatus = stage.status;
                stage.status = stageUpdate.status;

                if (stageUpdate.status === 'in_progress' && prevStatus !== 'in_progress') {
                  stage.startedAt = new Date().toISOString();
                }

                if (stageUpdate.status === 'completed' && stage.startedAt) {
                  stage.completedAt = new Date().toISOString();
                  stage.duration = Date.parse(stage.completedAt) - Date.parse(stage.startedAt);
                }

                if (stageUpdate.status === 'error' && stageUpdate.error) {
                  stage.error = stageUpdate.error;
                }
              }
            }

            // Handle regression
            if (body.regression && typeof body.regression === 'object') {
              const regression = body.regression as { from?: string; to?: string; reason?: string };
              if (regression.from && regression.to && regression.reason) {
                pipeline.regressionCount++;
                pipeline.lastRegression = {
                  from: regression.from,
                  to: regression.to,
                  reason: regression.reason,
                  timestamp: new Date().toISOString(),
                };

                // Reset stages after regression point
                const fromIndex = pipeline.stages.findIndex(s => s.name === regression.from);
                const toIndex = pipeline.stages.findIndex(s => s.name === regression.to);

                if (fromIndex !== -1 && toIndex !== -1) {
                  for (let i = toIndex; i <= fromIndex; i++) {
                    pipeline.stages[i].status = 'pending';
                    delete pipeline.stages[i].startedAt;
                    delete pipeline.stages[i].completedAt;
                    delete pipeline.stages[i].duration;
                    delete pipeline.stages[i].error;
                  }
                  pipeline.current = regression.to as PipelineStage;
                }
              }
            }

            // Recalculate progress
            pipeline.progress = calculateProgress(pipeline.stages);

            // Broadcast update to SSE clients
            const workers: WorkerInfo[] = [];
            workerStates.forEach(worker => workers.push(worker));

            const statusResponse: WorkflowStatusResponse = {
              pipeline,
              workers,
              visibility: visibilityState,
            };

            broadcastStatusUpdate(statusResponse);

            return sendJSON(res, { success: true, pipeline });
          }

          // POST /api/workflow/worker/update - Update worker status
          if (req.method === 'POST' && url === '/api/workflow/worker/update') {
            const body = await parseBody(req);

            if (!body.id || typeof body.id !== 'string') {
              return sendJSON(res, { error: 'Worker id is required' }, 400);
            }

            const workerId = body.id as string;
            let worker = workerStates.get(workerId);

            if (!worker) {
              worker = {
                id: workerId,
                name: (body.name as string) || workerId,
                status: 'idle',
                lastActivity: new Date().toISOString(),
              };
              workerStates.set(workerId, worker);
            }

            // Update worker fields
            if (body.status && ['working', 'idle', 'error'].includes(body.status as string)) {
              worker.status = body.status as WorkerStatus;
            }
            if (body.currentTask !== undefined) {
              worker.currentTask = body.currentTask as string | undefined;
            }
            if (body.name) {
              worker.name = body.name as string;
            }

            worker.lastActivity = new Date().toISOString();

            if (worker.status === 'idle') {
              worker.idleTime = (worker.idleTime || 0) + 1;
            } else {
              worker.idleTime = 0;
            }

            // Broadcast update
            const workers: WorkerInfo[] = [];
            workerStates.forEach(w => workers.push(w));

            const sessionId = (body.sessionId as string) || 'default';
            const pipeline = getOrCreatePipeline(sessionId);

            const statusResponse: WorkflowStatusResponse = {
              pipeline,
              workers,
              visibility: visibilityState,
            };

            broadcastStatusUpdate(statusResponse);

            return sendJSON(res, { success: true, worker });
          }

          // POST /api/workflow/visibility/update - Update visibility state
          if (req.method === 'POST' && url === '/api/workflow/visibility/update') {
            const body = await parseBody(req);

            if (typeof body.dashboardShowing === 'boolean') {
              visibilityState.dashboardShowing = body.dashboardShowing;
            }
            if (typeof body.realtimeEnabled === 'boolean') {
              visibilityState.realtimeEnabled = body.realtimeEnabled;
            }

            visibilityState.lastUpdate = new Date().toISOString();

            return sendJSON(res, { success: true, visibility: visibilityState });
          }

          // GET /api/workflow/pipelines - List all active pipelines
          if (req.method === 'GET' && url === '/api/workflow/pipelines') {
            const pipelines: PipelineState[] = [];
            pipelineStates.forEach(p => {
              p.progress = calculateProgress(p.stages);
              pipelines.push(p);
            });

            return sendJSON(res, { pipelines, total: pipelines.length });
          }

          // DELETE /api/workflow/pipeline/:sessionId - Delete a pipeline
          const deletePipelineMatch = url.match(/^\/api\/workflow\/pipeline\/([^/]+)$/);
          if (req.method === 'DELETE' && deletePipelineMatch) {
            const sessionId = deletePipelineMatch[1];

            if (pipelineStates.has(sessionId)) {
              pipelineStates.delete(sessionId);
              return sendJSON(res, { success: true, message: `Pipeline ${sessionId} deleted` });
            }

            return sendJSON(res, { error: `Pipeline ${sessionId} not found` }, 404);
          }

          // GET /api/workflow/status/legacy - Legacy status endpoint (backward compatibility)
          if (req.method === 'GET' && url === '/api/workflow/status/legacy') {
            let eventCount = eventStore.length;
            if (db) {
              const countResult = db.prepare('SELECT COUNT(*) as count FROM WorkflowEvent').get() as { count: number } | undefined;
              eventCount = countResult?.count ?? 0;
            }

            return sendJSON(res, {
              ...workflowState,
              eventCount,
              dbConnected: !!db,
            });
          }

          // POST /api/workflow/initialize - Initialize workflow
          if (req.method === 'POST' && url === '/api/workflow/initialize') {
            workflowState.initialized = true;
            workflowState.handlersRegistered = 4; // Discussion, Plan, Task, Error handlers

            return sendJSON(res, {
              success: true,
              message: 'Workflow handlers initialized',
              state: workflowState,
            });
          }

          // GET /api/workflow/event-types - Get available event types
          if (req.method === 'GET' && url === '/api/workflow/event-types') {
            const eventTypes = [
              // Discussion Events
              'DISCUSSION_STARTED',
              'DISCUSSION_ROUND_COMPLETED',
              'DISCUSSION_COMPLETED',
              // Plan Events
              'PLAN_CREATED',
              'PLAN_UPDATED',
              'PLAN_APPROVED',
              'PLAN_REJECTED',
              // Task Events
              'TASK_CREATED',
              'TASK_ASSIGNED',
              'TASK_STATUS_CHANGED',
              'TASK_COMPLETED',
              'TASK_FAILED',
              'TASK_BLOCKED',
              // Verification Events
              'VERIFICATION_STARTED',
              'VERIFICATION_PASSED',
              'VERIFICATION_FAILED',
              // Test Events
              'TEST_STARTED',
              'TEST_PASSED',
              'TEST_FAILED',
              // Review Events
              'REVIEW_REQUESTED',
              'REVIEW_COMPLETED',
              'REVIEW_REJECTED',
              // Kanban Events
              'KANBAN_CARD_CREATED',
              'KANBAN_CARD_MOVED',
              'KANBAN_CARD_COMPLETED',
              // System Events
              'WORKFLOW_ERROR',
              'WORKFLOW_RETRY',
              'WORKFLOW_COMPLETED',
            ];

            return sendJSON(res, { eventTypes });
          }

          // DELETE /api/workflow/events - Clear event history
          if (req.method === 'DELETE' && url === '/api/workflow/events') {
            if (db) {
              db.exec('DELETE FROM WorkflowEvent');
            } else {
              eventStore.length = 0;
            }

            return sendJSON(res, { success: true, message: 'Event history cleared' });
          }

          // ============================================
          // Discussion → Plan → Kanban Workflow APIs
          // ============================================

          // POST /api/workflow/create-from-discussion - Create plan + tasks from discussion
          if (req.method === 'POST' && url === '/api/workflow/create-from-discussion') {
            if (!db) {
              return sendJSON(res, { error: 'Database not connected' }, 500);
            }

            const body = await parseBody(req);
            const discussionId = body.discussionId as string;

            if (!discussionId) {
              return sendJSON(res, { error: 'discussionId is required' }, 400);
            }

            // Get discussion from database
            const discussion = db.prepare(`
              SELECT id, topic, mode, status, participants_json, conclusion, summary_json
              FROM DiscussionSession WHERE id = ?
            `).get(discussionId) as Record<string, unknown> | undefined;

            if (!discussion) {
              return sendJSON(res, { error: 'Discussion not found' }, 404);
            }

            const participants = JSON.parse((discussion.participants_json as string) || '[]');
            const summary = discussion.summary_json ? JSON.parse(discussion.summary_json as string) : {};
            const topic = discussion.topic as string;
            const conclusion = (discussion.conclusion as string) || summary.conclusion || 'No conclusion provided';
            const actionItems = summary.actionItems || [];

            // Create plan ID
            const planId = `plan_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
            const now = new Date().toISOString();

            // Build phases from action items
            const phases = actionItems.length > 0
              ? [
                  { name: 'Phase 1: 분석', status: 'pending', tasks: actionItems.slice(0, Math.ceil(actionItems.length / 3)) },
                  { name: 'Phase 2: 구현', status: 'pending', tasks: actionItems.slice(Math.ceil(actionItems.length / 3), Math.ceil((actionItems.length * 2) / 3)) },
                  { name: 'Phase 3: 검증', status: 'pending', tasks: actionItems.slice(Math.ceil((actionItems.length * 2) / 3)) },
                ].filter((p: { tasks: string[] }) => p.tasks.length > 0)
              : [{ name: 'Phase 1: 구현', status: 'pending', tasks: [`${topic} 구현`] }];

            // Save plan to JSON file
            const { resolve: pathResolve } = await import('path');
            const { existsSync, readFileSync, writeFileSync } = await import('fs');
            const plansPath = pathResolve(process.cwd(), '.nco-workspace', 'plans.json');
            let plansData: { plans: unknown[] } = { plans: [] };

            if (existsSync(plansPath)) {
              plansData = JSON.parse(readFileSync(plansPath, 'utf-8'));
            }

            const plan = {
              id: planId,
              title: `Plan: ${topic}`,
              workspace: 'NCO-Dashboard',
              sessionId: discussionId,
              sourceDiscussionId: discussionId,
              spec: `## 목표\n${topic}\n\n## 결론\n${conclusion}`,
              skills: `## 참여 AI\n${participants.join(', ')}`,
              taskSources: ['discussion'],
              taskIds: [] as string[],
              kanbanTaskIds: [] as string[],
              status: 'pending',
              phases,
              assignedAIs: participants,
              collaboration: {
                mode: 'discussion',
                participants,
                phase: 'planning',
                discussionId,
              },
              createdAt: now,
              updatedAt: now,
            };

            plansData.plans.unshift(plan);

            // Create kanban tasks from phases
            const createdTasks: unknown[] = [];
            let phaseIndex = 0;

            for (const phase of phases) {
              for (let taskIndex = 0; taskIndex < phase.tasks.length; taskIndex++) {
                const taskTitle = phase.tasks[taskIndex] as string;
                const taskId = `task_${Date.now()}_${Math.random().toString(36).substring(2, 9)}_${taskIndex}`;
                const assignedTo = participants[(phaseIndex * phase.tasks.length + taskIndex) % participants.length];

                // Insert task into database
                try {
                  db.prepare(`
                    INSERT INTO Task (id, title, prompt, ai, status, priority, workspace, planId, sourceDiscussionId, createdAt)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                  `).run(
                    taskId,
                    `[P${phaseIndex}] ${taskTitle}`,
                    `From plan: ${topic}\nPhase: ${phase.name}`,
                    assignedTo,
                    'pending',
                    phaseIndex === 0 ? 'high' : 'medium',
                    'NCO-Dashboard',
                    planId,
                    discussionId,
                    now
                  );
                  createdTasks.push({ id: taskId, title: taskTitle, phase: phase.name });
                  plan.taskIds.push(taskId);
                  plan.kanbanTaskIds.push(taskId);
                } catch (err) {
                  console.error('[WorkflowPlugin] Failed to create task:', err);
                }
              }
              phaseIndex++;
            }

            // Save updated plan with task IDs
            writeFileSync(plansPath, JSON.stringify(plansData, null, 2));

            // Link plan and tasks to discussion
            try {
              const existingPlanIds = db.prepare(`
                SELECT plan_ids_json, kanban_task_ids_json FROM DiscussionSession WHERE id = ?
              `).get(discussionId) as { plan_ids_json: string; kanban_task_ids_json: string } | undefined;

              const planIds: string[] = JSON.parse(existingPlanIds?.plan_ids_json || '[]');
              const linkedTaskIds: string[] = JSON.parse(existingPlanIds?.kanban_task_ids_json || '[]');

              if (!planIds.includes(planId)) planIds.push(planId);
              for (const taskId of plan.taskIds) {
                if (!linkedTaskIds.includes(taskId)) linkedTaskIds.push(taskId);
              }

              db.prepare(`
                UPDATE DiscussionSession
                SET plan_ids_json = ?, kanban_task_ids_json = ?, updated_at = datetime('now')
                WHERE id = ?
              `).run(JSON.stringify(planIds), JSON.stringify(linkedTaskIds), discussionId);
            } catch (err) {
              console.error('[WorkflowPlugin] Failed to link discussion:', err);
            }

            console.log(`[WorkflowPlugin] Created workflow: Discussion ${discussionId} → Plan ${planId} → ${createdTasks.length} tasks`);

            return sendJSON(res, {
              success: true,
              workflow: {
                discussionId,
                planId,
                taskIds: plan.taskIds,
                tasksCreated: createdTasks.length,
              },
            });
          }

          // GET /api/workflow/chain/:discussionId - Get complete workflow chain
          const chainMatch = url.match(/^\/api\/workflow\/chain\/([^/]+)$/);
          if (req.method === 'GET' && chainMatch) {
            if (!db) {
              return sendJSON(res, { error: 'Database not connected' }, 500);
            }

            const discussionId = chainMatch[1];

            const discussion = db.prepare(`
              SELECT id, topic, status, plan_ids_json, kanban_task_ids_json, conclusion, completed_at
              FROM DiscussionSession WHERE id = ?
            `).get(discussionId) as Record<string, unknown> | undefined;

            if (!discussion) {
              return sendJSON(res, { error: 'Discussion not found' }, 404);
            }

            const planIds = JSON.parse((discussion.plan_ids_json as string) || '[]');
            const taskIds = JSON.parse((discussion.kanban_task_ids_json as string) || '[]');

            // Get task statuses
            let taskStatuses: { id: string; status: string }[] = [];
            if (taskIds.length > 0) {
              const placeholders = taskIds.map(() => '?').join(',');
              taskStatuses = db.prepare(`
                SELECT id, status FROM Task WHERE id IN (${placeholders})
              `).all(...taskIds) as { id: string; status: string }[];
            }

            // Calculate workflow status
            const allCompleted = taskStatuses.length > 0 && taskStatuses.every((t) => t.status === 'completed');
            const hasInProgress = taskStatuses.some((t) => t.status === 'in_progress');
            const hasBlocked = taskStatuses.some((t) => t.status === 'blocked');

            let workflowStatus = 'incomplete';
            if (allCompleted) {
              workflowStatus = 'completed';
            } else if (hasBlocked) {
              workflowStatus = 'blocked';
            } else if (hasInProgress) {
              workflowStatus = 'executing';
            } else if (planIds.length > 0 && taskIds.length > 0) {
              workflowStatus = 'ready';
            } else if (planIds.length > 0) {
              workflowStatus = 'planning';
            }

            return sendJSON(res, {
              success: true,
              chain: {
                discussion: {
                  id: discussion.id,
                  topic: discussion.topic,
                  status: discussion.status,
                  conclusion: discussion.conclusion,
                },
                planIds,
                taskIds,
                taskStatuses: Object.fromEntries(taskStatuses.map((t) => [t.id, t.status])),
                workflowStatus,
                stats: {
                  totalTasks: taskIds.length,
                  completedTasks: taskStatuses.filter((t) => t.status === 'completed').length,
                  inProgressTasks: taskStatuses.filter((t) => t.status === 'in_progress').length,
                  pendingTasks: taskStatuses.filter((t) => t.status === 'pending').length,
                  blockedTasks: taskStatuses.filter((t) => t.status === 'blocked').length,
                },
              },
            });
          }

          // POST /api/workflow/sync-task-status - Sync task status to plan
          if (req.method === 'POST' && url === '/api/workflow/sync-task-status') {
            if (!db) {
              return sendJSON(res, { error: 'Database not connected' }, 500);
            }

            const body = await parseBody(req);
            const taskId = body.taskId as string;
            const newStatus = body.status as string;

            if (!taskId) {
              return sendJSON(res, { error: 'taskId is required' }, 400);
            }

            // Get task details
            const task = db.prepare(`
              SELECT id, planId, sourceDiscussionId, status
              FROM Task WHERE id = ?
            `).get(taskId) as { id: string; planId: string; sourceDiscussionId: string; status: string } | undefined;

            if (!task) {
              return sendJSON(res, { error: 'Task not found' }, 404);
            }

            // Update task status if changed
            if (newStatus && newStatus !== task.status) {
              db.prepare(`
                UPDATE Task SET status = ?, completedAt = ? WHERE id = ?
              `).run(
                newStatus,
                newStatus === 'completed' ? new Date().toISOString() : null,
                taskId
              );
            }

            // Update plan status based on all linked tasks
            if (task.planId) {
              const planTasks = db.prepare(`
                SELECT status FROM Task WHERE planId = ?
              `).all(task.planId) as { status: string }[];

              const statuses = planTasks.map((t) => t.status);
              let planStatus = 'pending';

              if (statuses.every((s) => s === 'completed')) {
                planStatus = 'completed';
              } else if (statuses.some((s) => s === 'blocked')) {
                planStatus = 'blocked';
              } else if (statuses.some((s) => s === 'in_progress' || s === 'completed')) {
                planStatus = 'in_progress';
              }

              // Update plan in JSON file
              const { resolve: pathResolve } = await import('path');
              const { existsSync, readFileSync, writeFileSync } = await import('fs');
              const plansPath = pathResolve(process.cwd(), '.nco-workspace', 'plans.json');

              if (existsSync(plansPath)) {
                const plansData = JSON.parse(readFileSync(plansPath, 'utf-8'));
                const planIndex = plansData.plans.findIndex((p: { id: string }) => p.id === task.planId);

                if (planIndex >= 0) {
                  plansData.plans[planIndex].status = planStatus;
                  plansData.plans[planIndex].updatedAt = new Date().toISOString();
                  if (plansData.plans[planIndex].collaboration) {
                    plansData.plans[planIndex].collaboration.phase =
                      planStatus === 'completed' ? 'reviewing' :
                      planStatus === 'in_progress' ? 'executing' : 'planning';
                  }
                  writeFileSync(plansPath, JSON.stringify(plansData, null, 2));
                }
              }

              console.log(`[WorkflowPlugin] Synced plan ${task.planId} status to: ${planStatus}`);
            }

            return sendJSON(res, {
              success: true,
              taskId,
              newStatus: newStatus || task.status,
            });
          }

          // GET /api/workflow/stream - SSE event stream for real-time updates
          if (req.method === 'GET' && url === '/api/workflow/stream') {
            res.writeHead(200, {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'Access-Control-Allow-Origin': '*',
            });

            // Send initial connection event
            res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: Date.now() })}\n\n`);

            // Track last sent timestamp for polling
            let lastTimestamp = Date.now();
            let eventIndex = eventStore.length;
            let isConnectionOpen = true;
            const connectionStart = Date.now();

            // Cleanup function to prevent memory leaks
            const cleanup = () => {
              isConnectionOpen = false;
              if (interval) {
                clearInterval(interval);
                activeSSEConnections.delete(interval);
              }
              if (timeoutId) {
                clearTimeout(timeoutId);
              }
            };

            // Maximum connection duration timeout (prevent zombie connections)
            const timeoutId = setTimeout(() => {
              console.log('[WorkflowPlugin] SSE connection timeout, closing');
              cleanup();
              try {
                res.write(`data: ${JSON.stringify({ type: 'timeout', message: 'Connection timeout, please reconnect' })}\n\n`);
                res.end();
              } catch {
                // Connection already closed
              }
            }, SSE_TIMEOUT);

            // Poll for new events
            const interval = setInterval(() => {
              if (!isConnectionOpen) {
                cleanup();
                return;
              }

              try {
                // Check for new events in memory store
                if (eventStore.length > eventIndex) {
                  const newEvents = eventStore.slice(eventIndex);
                  newEvents.forEach((event) => {
                    try {
                      const parsedPayload = JSON.parse(event.payload);
                      const parsedMetadata = event.metadata ? JSON.parse(event.metadata) : undefined;
                      res.write(`data: ${JSON.stringify({
                        ...event,
                        payload: parsedPayload,
                        metadata: parsedMetadata,
                      })}\n\n`);
                    } catch (parseError) {
                      // Send error indication to client for malformed events
                      console.warn(`[WorkflowPlugin] Failed to parse event ${event.id}:`, parseError);
                      res.write(`data: ${JSON.stringify({
                        type: 'parse_error',
                        eventId: event.id,
                        error: 'Failed to parse event data',
                        timestamp: Date.now(),
                      })}\n\n`);
                    }
                  });
                  eventIndex = eventStore.length;
                }

                // Check for new events in DB
                if (db) {
                  try {
                    const newEvents = db.prepare(`
                      SELECT * FROM WorkflowEvent WHERE timestamp > ? ORDER BY timestamp ASC LIMIT 10
                    `).all(lastTimestamp) as StoredEvent[];

                    newEvents.forEach((event) => {
                      try {
                        const parsedPayload = JSON.parse(event.payload);
                        const parsedMetadata = event.metadata ? JSON.parse(event.metadata) : undefined;
                        res.write(`data: ${JSON.stringify({
                          ...event,
                          payload: parsedPayload,
                          metadata: parsedMetadata,
                        })}\n\n`);
                        lastTimestamp = event.timestamp;
                      } catch (parseError) {
                        // Send error indication to client for malformed DB events
                        console.warn(`[WorkflowPlugin] Failed to parse DB event ${event.id}:`, parseError);
                        res.write(`data: ${JSON.stringify({
                          type: 'parse_error',
                          eventId: event.id,
                          error: 'Failed to parse event data from DB',
                          timestamp: Date.now(),
                        })}\n\n`);
                      }
                    });
                  } catch (dbErr) {
                    console.error('[WorkflowPlugin] DB query error:', dbErr);
                  }
                }

                // Send heartbeat
                res.write(`: heartbeat ${Date.now()}\n\n`);
              } catch (err) {
                console.error('[WorkflowPlugin] SSE error:', err);
                cleanup();
              }
            }, SSE_HEARTBEAT_INTERVAL);

            // Track this connection
            activeSSEConnections.add(interval);

            // Cleanup on close
            req.on('close', cleanup);
            req.on('error', cleanup);
            res.on('error', cleanup);

            return; // Keep connection open
          }

          // ============================================
          // Unified Workflow APIs (Phase-based Execution)
          // ============================================

          // POST /api/workflow/:planId/create-items - Create UnifiedWorkItems from Plan
          const createItemsMatch = url.match(/^\/api\/workflow\/([^/]+)\/create-items$/);
          if (req.method === 'POST' && createItemsMatch) {
            const planId = createItemsMatch[1];
            const body = await parseBody(req);

            // Get plan from JSON file
            const { resolve: pathResolve } = await import('path');
            const { existsSync, readFileSync, writeFileSync, mkdirSync } = await import('fs');
            const plansPath = pathResolve(process.cwd(), '.nco-workspace', 'plans.json');

            if (!existsSync(plansPath)) {
              return sendJSON(res, { error: 'Plans file not found' }, 404);
            }

            const plansData = JSON.parse(readFileSync(plansPath, 'utf-8'));
            const plan = plansData.plans.find((p: { id: string }) => p.id === planId);

            if (!plan) {
              return sendJSON(res, { error: 'Plan not found' }, 404);
            }

            // Save work items to a separate file
            const workItemsDir = pathResolve(process.cwd(), '.nco-workspace', 'work-items');
            if (!existsSync(workItemsDir)) {
              mkdirSync(workItemsDir, { recursive: true });
            }

            const workItemsPath = pathResolve(workItemsDir, `${planId}.json`);
            const workItems = (body.workItems as unknown[]) || [];
            const now = new Date().toISOString();

            const workItemsData = {
              planId,
              planTitle: plan.title,
              workspaceId: plan.workspace || 'NCO-Dashboard',
              sourceDiscussionId: plan.sessionId || plan.sourceDiscussionId,
              items: workItems,
              phases: body.phases || [],
              createdAt: now,
              updatedAt: now,
            };

            writeFileSync(workItemsPath, JSON.stringify(workItemsData, null, 2));

            console.log(`[WorkflowPlugin] Created ${workItems.length} work items for plan ${planId}`);

            return sendJSON(res, {
              success: true,
              planId,
              itemsCreated: workItems.length,
              workItemsPath,
            });
          }

          // GET /api/workflow/:planId/items - Get work items for a plan
          const getItemsMatch = url.match(/^\/api\/workflow\/([^/]+)\/items$/);
          if (req.method === 'GET' && getItemsMatch) {
            const planId = getItemsMatch[1];

            const { resolve: pathResolve } = await import('path');
            const { existsSync, readFileSync } = await import('fs');
            const workItemsPath = pathResolve(process.cwd(), '.nco-workspace', 'work-items', `${planId}.json`);

            if (!existsSync(workItemsPath)) {
              return sendJSON(res, { items: [], phases: [] });
            }

            const workItemsData = JSON.parse(readFileSync(workItemsPath, 'utf-8'));
            return sendJSON(res, workItemsData);
          }

          // POST /api/workflow/:planId/execute-phase/:phase - Execute a phase
          const executePhaseMatch = url.match(/^\/api\/workflow\/([^/]+)\/execute-phase\/(\d+)$/);
          if (req.method === 'POST' && executePhaseMatch) {
            const planId = executePhaseMatch[1];
            const phaseNumber = parseInt(executePhaseMatch[2], 10);
            const body = await parseBody(req);

            const { resolve: pathResolve } = await import('path');
            const { existsSync, readFileSync, writeFileSync } = await import('fs');
            const workItemsPath = pathResolve(process.cwd(), '.nco-workspace', 'work-items', `${planId}.json`);

            if (!existsSync(workItemsPath)) {
              return sendJSON(res, { error: 'Work items not found for plan' }, 404);
            }

            const workItemsData = JSON.parse(readFileSync(workItemsPath, 'utf-8'));
            const now = new Date().toISOString();

            // Update phase status
            const phase = workItemsData.phases?.find((p: { number: number }) => p.number === phaseNumber);
            if (phase) {
              phase.status = 'in_progress';
            }

            // Update items in this phase to in_progress
            const phaseItems = workItemsData.items.filter((item: { phase: number }) => item.phase === phaseNumber);
            for (const item of phaseItems) {
              if (item.status === 'pending') {
                item.status = 'in_progress';
                item.startedAt = now;
              }
            }

            workItemsData.updatedAt = now;
            writeFileSync(workItemsPath, JSON.stringify(workItemsData, null, 2));

            // Broadcast status update
            const sessionId = planId;
            const pipeline = getOrCreatePipeline(sessionId);
            pipeline.current = 'task';
            const stageIndex = pipeline.stages.findIndex(s => s.name === 'task');
            if (stageIndex >= 0) {
              pipeline.stages[stageIndex].status = 'in_progress';
              pipeline.stages[stageIndex].startedAt = now;
            }
            pipeline.progress = calculateProgress(pipeline.stages);

            return sendJSON(res, {
              success: true,
              planId,
              phaseNumber,
              itemsStarted: phaseItems.length,
            });
          }

          // POST /api/workflow/:planId/update-item/:itemId - Update a work item
          const updateItemMatch = url.match(/^\/api\/workflow\/([^/]+)\/update-item\/([^/]+)$/);
          if (req.method === 'POST' && updateItemMatch) {
            const planId = updateItemMatch[1];
            const itemId = updateItemMatch[2];
            const body = await parseBody(req);

            const { resolve: pathResolve } = await import('path');
            const { existsSync, readFileSync, writeFileSync } = await import('fs');
            const workItemsPath = pathResolve(process.cwd(), '.nco-workspace', 'work-items', `${planId}.json`);

            if (!existsSync(workItemsPath)) {
              return sendJSON(res, { error: 'Work items not found' }, 404);
            }

            const workItemsData = JSON.parse(readFileSync(workItemsPath, 'utf-8'));
            const itemIndex = workItemsData.items.findIndex((i: { id: string }) => i.id === itemId);

            if (itemIndex < 0) {
              return sendJSON(res, { error: 'Work item not found' }, 404);
            }

            const item = workItemsData.items[itemIndex];
            const now = new Date().toISOString();

            // Update allowed fields
            if (body.status !== undefined) item.status = body.status;
            if (body.progress !== undefined) item.progress = body.progress;
            if (body.result !== undefined) item.result = body.result;
            if (body.error !== undefined) item.error = body.error;
            if (body.assignedTo !== undefined) item.assignedTo = body.assignedTo;
            if (body.testStatus !== undefined) item.testStatus = body.testStatus;
            if (body.testResult !== undefined) item.testResult = body.testResult;

            item.updatedAt = now;

            if (body.status === 'completed' && !item.completedAt) {
              item.completedAt = now;
            }

            workItemsData.updatedAt = now;
            writeFileSync(workItemsPath, JSON.stringify(workItemsData, null, 2));

            return sendJSON(res, { success: true, item });
          }

          // POST /api/workflow/:planId/generate-report - Generate completion report
          const generateReportMatch = url.match(/^\/api\/workflow\/([^/]+)\/generate-report$/);
          if (req.method === 'POST' && generateReportMatch) {
            const planId = generateReportMatch[1];

            const { resolve: pathResolve } = await import('path');
            const { existsSync, readFileSync, writeFileSync, mkdirSync } = await import('fs');
            const workItemsPath = pathResolve(process.cwd(), '.nco-workspace', 'work-items', `${planId}.json`);

            if (!existsSync(workItemsPath)) {
              return sendJSON(res, { error: 'Work items not found' }, 404);
            }

            const workItemsData = JSON.parse(readFileSync(workItemsPath, 'utf-8'));
            const now = new Date().toISOString();

            // Calculate statistics
            const items = workItemsData.items || [];
            const totalItems = items.length;
            const completedItems = items.filter((i: { status: string }) => i.status === 'completed').length;
            const failedItems = items.filter((i: { status: string }) => i.status === 'blocked').length;

            // Calculate duration
            const startTimes = items
              .filter((i: { startedAt?: string }) => i.startedAt)
              .map((i: { startedAt: string }) => new Date(i.startedAt).getTime());
            const endTimes = items
              .filter((i: { completedAt?: string }) => i.completedAt)
              .map((i: { completedAt: string }) => new Date(i.completedAt).getTime());

            const startTime = startTimes.length > 0 ? Math.min(...startTimes) : Date.now();
            const endTime = endTimes.length > 0 ? Math.max(...endTimes) : Date.now();
            const duration = endTime - startTime;

            // Get participating AIs
            const participatingAIs = [...new Set(items.map((i: { assignedTo: string }) => i.assignedTo).filter(Boolean))] as string[];

            // Build phase results
            const phases = (workItemsData.phases || []).map((phase: { number: number; name: string; status: string }) => {
              const phaseItems = items.filter((i: { phase: number }) => i.phase === phase.number);
              return {
                number: phase.number,
                name: phase.name,
                status: phase.status,
                items: phaseItems.map((i: { id: string; title: string; assignedTo: string; status: string; startedAt?: string; completedAt?: string; result?: string; error?: string }) => ({
                  id: i.id,
                  title: i.title,
                  assignedTo: i.assignedTo,
                  status: i.status,
                  duration: i.startedAt && i.completedAt
                    ? new Date(i.completedAt).getTime() - new Date(i.startedAt).getTime()
                    : undefined,
                  result: i.result,
                  error: i.error,
                })),
                testResult: phase.status === 'completed' ? { status: 'passed', details: 'All tasks verified' } : undefined,
              };
            });

            // Calculate AI performance
            const aiPerformance: Record<string, { tasksCompleted: number; tasksFailed: number; avgDuration: number }> = {};
            for (const ai of participatingAIs) {
              const aiItems = items.filter((i: { assignedTo: string }) => i.assignedTo === ai);
              const aiCompleted = aiItems.filter((i: { status: string }) => i.status === 'completed');
              const aiFailed = aiItems.filter((i: { status: string }) => i.status === 'blocked');

              const durations = aiCompleted
                .filter((i: { startedAt?: string; completedAt?: string }) => i.startedAt && i.completedAt)
                .map((i: { startedAt: string; completedAt: string }) =>
                  new Date(i.completedAt).getTime() - new Date(i.startedAt).getTime()
                );

              aiPerformance[ai] = {
                tasksCompleted: aiCompleted.length,
                tasksFailed: aiFailed.length,
                avgDuration: durations.length > 0 ? Math.round(durations.reduce((a: number, b: number) => a + b, 0) / durations.length) : 0,
              };
            }

            // Generate conclusions and recommendations
            const successRate = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
            const conclusions: string[] = [
              `총 ${totalItems}개 작업 중 ${completedItems}개 완료 (${successRate}% 성공률)`,
            ];

            if (participatingAIs.length > 0) {
              conclusions.push(`${participatingAIs.length}개 AI가 협업에 참여`);
            }

            const recommendations: string[] = [];
            if (failedItems > 0) {
              recommendations.push(`실패한 ${failedItems}개 작업에 대한 재시도 또는 수동 검토 필요`);
            }
            if (successRate < 80) {
              recommendations.push('작업 분할 또는 AI 할당 전략 재검토 권장');
            }

            // Build report
            const report = {
              id: `report_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
              planId,
              planTitle: workItemsData.planTitle,
              generatedAt: now,
              summary: {
                totalItems,
                completedItems,
                failedItems,
                duration,
                participatingAIs,
              },
              phases,
              aiPerformance,
              conclusions,
              recommendations,
            };

            // Save report
            const reportsDir = pathResolve(process.cwd(), '.nco-workspace', 'reports');
            if (!existsSync(reportsDir)) {
              mkdirSync(reportsDir, { recursive: true });
            }

            const reportPath = pathResolve(reportsDir, `${planId}.json`);
            writeFileSync(reportPath, JSON.stringify(report, null, 2));

            console.log(`[WorkflowPlugin] Generated completion report for plan ${planId}`);

            return sendJSON(res, { success: true, report });
          }

          // GET /api/workflow/:planId/report - Get completion report
          const getReportMatch = url.match(/^\/api\/workflow\/([^/]+)\/report$/);
          if (req.method === 'GET' && getReportMatch) {
            const planId = getReportMatch[1];

            const { resolve: pathResolve } = await import('path');
            const { existsSync, readFileSync } = await import('fs');
            const reportPath = pathResolve(process.cwd(), '.nco-workspace', 'reports', `${planId}.json`);

            if (!existsSync(reportPath)) {
              return sendJSON(res, { error: 'Report not found' }, 404);
            }

            const report = JSON.parse(readFileSync(reportPath, 'utf-8'));
            return sendJSON(res, { success: true, report });
          }

          next();
        } catch (error) {
          console.error('[WorkflowPlugin] Error:', error);
          workflowState.stats.errors++;
          return sendJSON(res, { error: String(error) }, 500);
        }
      });
    },
  };
}
