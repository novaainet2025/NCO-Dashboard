/**
 * vite-collaboration-plugin.ts - NCO Collaboration API Plugin
 *
 * NCO-native collaboration API implementation
 * Provides in-memory storage for sessions, messages, delegations, and tasks
 *
 * @module vite-collaboration-plugin
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import { URL } from 'url';
import * as fs from 'fs';
import * as path from 'path';
import { getDB } from './shared/db-manager';
import { notifySubscribers } from './shared/mesh-sse-bus';

// ==================================================
// Persistence Configuration (DB primary, JSON fallback)
// ==================================================

const DATA_DIR = path.join(process.cwd(), '.nco-workspace', 'collaboration');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const DELEGATIONS_FILE = path.join(DATA_DIR, 'delegations.json');

// Ensure data directory exists (fallback only)
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Load data from DB, fallback to JSON file
function loadFromDB<T>(tableName: string, filePath: string, defaultData: T): T {
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare(`SELECT * FROM ${tableName} ORDER BY createdAt DESC`).all();
      if (rows.length > 0) {
        return rows as unknown as T;
      }
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB load failed for ${tableName}, falling back to JSON:`, error);
  }
  // JSON fallback
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] Failed to load ${filePath}:`, error);
  }
  return defaultData;
}

// Save session to DB
function saveSessionToDB(session: CollaborationSession): void {
  try {
    const db = getDB();
    if (db) {
      db.prepare(`INSERT OR REPLACE INTO CollaborationSession
        (id, title, description, status, mode, participants_json, initiator, workspace_id, participant_count, task_count, message_count, progress, created_at, updated_at, metadata_json)
        VALUES (@id, @title, @description, @status, @mode, @participants_json, @initiator, @workspace_id, @participant_count, @task_count, @message_count, @progress, @created_at, @updated_at, @metadata_json)
      `).run({
        id: session.id,
        title: session.title,
        description: session.description,
        status: session.status,
        mode: session.metadata?.mode || 'discussion',
        participants_json: JSON.stringify(session.participants),
        initiator: session.initiator || session.participants?.[0] || 'unknown',
        workspace_id: session.workspace_id,
        participant_count: session.participants?.length || 0,
        task_count: session.metadata?.task_count || 0,
        message_count: session.metadata?.message_count || 0,
        progress: session.metadata?.progress || 0,
        created_at: session.created_at,
        updated_at: session.updated_at,
        metadata_json: JSON.stringify(session.metadata),
      });
      return;
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB save session failed, falling back to JSON:`, error);
  }
}

// Save message to DB
function saveMessageToDB(msg: AIMessage): void {
  try {
    const db = getDB();
    if (db) {
      db.prepare(`INSERT OR REPLACE INTO CollaborationMessage
        (id, sessionId, fromAi, toAi, messageType, content, status, workspaceId, createdAt)
        VALUES (@id, @sessionId, @fromAi, @toAi, @messageType, @content, @status, @workspaceId, @createdAt)
      `).run({
        id: msg.id,
        sessionId: msg.session_id || null,
        fromAi: msg.from,
        toAi: msg.to,
        messageType: msg.type,
        content: msg.message,
        status: msg.status,
        workspaceId: msg.workspace_id,
        createdAt: msg.timestamp,
      });
      return;
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB save message failed:`, error);
  }
}

// Save delegation to DB
function saveDelegationToDB(del: TaskDelegation): void {
  try {
    const db = getDB();
    if (db) {
      db.prepare(`INSERT OR REPLACE INTO TaskDelegation
        (id, fromAi, toAi, taskDescription, status, priority, sessionId, workspaceId, createdAt, completedAt)
        VALUES (@id, @fromAi, @toAi, @taskDescription, @status, @priority, @sessionId, @workspaceId, @createdAt, @completedAt)
      `).run({
        id: del.id,
        fromAi: del.from_ai,
        toAi: del.to_ai,
        taskDescription: del.task + (del.description ? '\n' + del.description : ''),
        status: del.status,
        priority: del.priority,
        sessionId: null,
        workspaceId: del.workspace_id,
        createdAt: del.created_at,
        completedAt: del.status === 'completed' ? del.updated_at : null,
      });
      return;
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB save delegation failed:`, error);
  }
}

// Save data to JSON file (fallback)
function saveToFile(filePath: string, data: any): void {
  try {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error(`[CollaborationPlugin] Failed to save ${filePath}:`, error);
  }
}

// ==================================================
// Type Definitions
// ==================================================

interface CollaborationSession {
  id: string;
  title: string;
  description: string;
  status: 'active' | 'paused' | 'completed' | 'failed';
  participants: string[];
  initiator: string;  // v2.0: Which AI started the session
  workspace_id: string;
  created_at: string;
  updated_at: string;
  metadata: {
    task_count: number;
    message_count: number;
    progress: number;
    mode?: string;  // parallel, discussion, consensus
    source?: string;  // cli, dashboard, api
  };
}

interface AIMessage {
  id: string;
  from: string;
  to: string;
  message: string;
  type: 'request' | 'response' | 'broadcast' | 'notification';
  session_id?: string;
  workspace_id: string;
  timestamp: string;
  status: 'sent' | 'delivered' | 'read';
}

interface TaskDelegation {
  id: string;
  from_ai: string;
  to_ai: string;
  task: string;
  description: string;
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  workspace_id: string;
  created_at: string;
  updated_at: string;
}

interface UnsolvedTask {
  id: string;
  title: string;
  description: string;
  assigned_to: string;
  status: 'open' | 'in_progress' | 'blocked';
  priority: 'low' | 'medium' | 'high' | 'critical';
  workspace_id: string;
  created_at: string;
  failure_reason?: string;
}

// Used by real-time status endpoint
interface __RealtimeStatus {
  active_sessions: number;
  online_ais: string[];
  pending_messages: number;
  pending_delegations: number;
  unsolved_tasks: number;
  last_activity: string;
}

// ==================================================
// In-Memory Data Storage (with File Persistence)
// ==================================================

// Default sample data (used if no saved data exists)
const DEFAULT_SESSIONS: CollaborationSession[] = [
  {
    id: 'session-sample-001',
    title: 'NCO 대시보드 마이그레이션 (샘플)',
    description: 'IPC-Redis에서 NCO Gateway로의 전체 마이그레이션 작업',
    status: 'completed',
    participants: ['claude-code', 'gemini', 'codex'],
    initiator: 'claude-code',  // v2.0: Session initiator
    workspace_id: 'NCO-Dashboard',
    created_at: '2025-01-28T09:00:00Z',
    updated_at: '2025-01-28T15:30:00Z',
    metadata: { task_count: 15, message_count: 47, progress: 100, mode: 'discussion', source: 'cli' }
  }
];

const DEFAULT_MESSAGES: AIMessage[] = [
  {
    id: 'msg-sample-001',
    from: 'claude-code',
    to: 'gemini',
    message: '[샘플] Collaboration 페이지 API 마이그레이션 작업을 시작합니다.',
    type: 'request',
    session_id: 'session-sample-001',
    workspace_id: 'NCO-Dashboard',
    timestamp: '2025-01-28T09:15:00Z',
    status: 'read'
  }
];

const DEFAULT_DELEGATIONS: TaskDelegation[] = [
  {
    id: 'del-sample-001',
    from_ai: 'claude-code',
    to_ai: 'gemini',
    task: '[샘플] RealtimeStatusOverview 컴포넌트 리팩토링',
    description: 'NCO Gateway 엔드포인트와 연동되도록 컴포넌트 업데이트',
    status: 'completed',
    priority: 'high',
    workspace_id: 'NCO-Dashboard',
    created_at: '2025-01-28T09:00:00Z',
    updated_at: '2025-01-28T12:00:00Z'
  }
];

// Load persisted data from DB (fallback to JSON, then defaults)
function loadSessionsFromDB(): CollaborationSession[] {
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare(`SELECT * FROM CollaborationSession ORDER BY created_at DESC`).all() as any[];
      if (rows.length > 0) {
        return rows.map((r: any) => ({
          id: r.id,
          title: r.title,
          description: r.description || '',
          status: r.status || 'active',
          participants: r.participants_json ? JSON.parse(r.participants_json) : [],
          initiator: r.initiator || 'unknown',
          workspace_id: r.workspace_id || 'NCO-Dashboard',
          created_at: r.created_at,
          updated_at: r.updated_at || r.created_at,
          metadata: r.metadata_json ? JSON.parse(r.metadata_json) : { task_count: r.task_count || 0, message_count: r.message_count || 0, progress: r.progress || 0 },
        }));
      }
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB load sessions failed:`, error);
  }
  // JSON fallback
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      return JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf-8'));
    }
  } catch { /* ignore */ }
  return DEFAULT_SESSIONS;
}

function loadMessagesFromDB(): AIMessage[] {
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare(`SELECT * FROM CollaborationMessage ORDER BY createdAt DESC LIMIT 500`).all() as any[];
      if (rows.length > 0) {
        return rows.map((r: any) => ({
          id: r.id,
          from: r.fromAi,
          to: r.toAi,
          message: r.content,
          type: r.messageType || 'request',
          session_id: r.sessionId,
          workspace_id: r.workspaceId || 'NCO-Dashboard',
          timestamp: r.createdAt,
          status: r.status || 'sent',
        }));
      }
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB load messages failed:`, error);
  }
  try {
    if (fs.existsSync(MESSAGES_FILE)) {
      return JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf-8'));
    }
  } catch { /* ignore */ }
  return DEFAULT_MESSAGES;
}

function loadDelegationsFromDB(): TaskDelegation[] {
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare(`SELECT * FROM TaskDelegation ORDER BY createdAt DESC LIMIT 500`).all() as any[];
      if (rows.length > 0) {
        return rows.map((r: any) => ({
          id: r.id,
          from_ai: r.fromAi,
          to_ai: r.toAi,
          task: r.taskDescription?.split('\n')[0] || '',
          description: r.taskDescription?.split('\n').slice(1).join('\n') || '',
          status: r.status || 'pending',
          priority: r.priority || 'medium',
          workspace_id: r.workspaceId || 'NCO-Dashboard',
          created_at: r.createdAt,
          updated_at: r.completedAt || r.createdAt,
        }));
      }
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB load delegations failed:`, error);
  }
  try {
    if (fs.existsSync(DELEGATIONS_FILE)) {
      return JSON.parse(fs.readFileSync(DELEGATIONS_FILE, 'utf-8'));
    }
  } catch { /* ignore */ }
  return DEFAULT_DELEGATIONS;
}

const sessions: CollaborationSession[] = loadSessionsFromDB();
const messages: AIMessage[] = loadMessagesFromDB();
const delegations: TaskDelegation[] = loadDelegationsFromDB();

// Unsolved tasks (in-memory only for now)
const unsolvedTasks: UnsolvedTask[] = [
  {
    id: 'task-sample-001',
    title: '[샘플] WebSocket 연결 안정성 개선',
    description: 'NCO WebSocket (6201) 연결 안정성 개선 작업 완료됨',
    assigned_to: 'claude-code',
    status: 'open',
    priority: 'high',
    workspace_id: 'NCO-Dashboard',
    created_at: '2025-01-27T10:00:00Z',
    failure_reason: '(샘플 데이터)'
  }
];

// Save functions - DB primary, JSON fallback
function saveSessions(): void {
  try {
    const db = getDB();
    if (db) {
      const upsert = db.prepare(`INSERT OR REPLACE INTO CollaborationSession
        (id, title, description, status, mode, participants_json, initiator, workspace_id, participant_count, task_count, message_count, progress, created_at, updated_at, metadata_json)
        VALUES (@id, @title, @description, @status, @mode, @participants_json, @initiator, @workspace_id, @participant_count, @task_count, @message_count, @progress, @created_at, @updated_at, @metadata_json)`);
      const tx = db.transaction(() => {
        for (const s of sessions) {
          upsert.run({
            id: s.id,
            title: s.title,
            description: s.description,
            status: s.status,
            mode: s.metadata?.mode || 'discussion',
            participants_json: JSON.stringify(s.participants),
            initiator: s.initiator || s.participants?.[0] || 'unknown',
            workspace_id: s.workspace_id,
            participant_count: s.participants?.length || 0,
            task_count: s.metadata?.task_count || 0,
            message_count: s.metadata?.message_count || 0,
            progress: s.metadata?.progress || 0,
            created_at: s.created_at,
            updated_at: s.updated_at,
            metadata_json: JSON.stringify(s.metadata),
          });
        }
      });
      tx();
      return;
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB save sessions failed, falling back to JSON:`, error);
  }
  saveToFile(SESSIONS_FILE, sessions);
}

function saveMessages(): void {
  try {
    const db = getDB();
    if (db) {
      const upsert = db.prepare(`INSERT OR REPLACE INTO CollaborationMessage
        (id, sessionId, fromAi, toAi, messageType, content, status, workspaceId, createdAt)
        VALUES (@id, @sessionId, @fromAi, @toAi, @messageType, @content, @status, @workspaceId, @createdAt)`);
      const tx = db.transaction(() => {
        for (const m of messages) {
          upsert.run({
            id: m.id,
            sessionId: m.session_id || null,
            fromAi: m.from,
            toAi: m.to,
            messageType: m.type,
            content: m.message,
            status: m.status,
            workspaceId: m.workspace_id,
            createdAt: m.timestamp,
          });
        }
      });
      tx();
      return;
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB save messages failed, falling back to JSON:`, error);
  }
  saveToFile(MESSAGES_FILE, messages);
}

function saveDelegations(): void {
  try {
    const db = getDB();
    if (db) {
      const upsert = db.prepare(`INSERT OR REPLACE INTO TaskDelegation
        (id, fromAi, toAi, taskDescription, status, priority, sessionId, workspaceId, createdAt, completedAt)
        VALUES (@id, @fromAi, @toAi, @taskDescription, @status, @priority, @sessionId, @workspaceId, @createdAt, @completedAt)`);
      const tx = db.transaction(() => {
        for (const d of delegations) {
          upsert.run({
            id: d.id,
            fromAi: d.from_ai,
            toAi: d.to_ai,
            taskDescription: d.task + (d.description ? '\n' + d.description : ''),
            status: d.status,
            priority: d.priority,
            sessionId: null,
            workspaceId: d.workspace_id,
            createdAt: d.created_at,
            completedAt: d.status === 'completed' ? d.updated_at : null,
          });
        }
      });
      tx();
      return;
    }
  } catch (error) {
    console.warn(`[CollaborationPlugin] DB save delegations failed, falling back to JSON:`, error);
  }
  saveToFile(DELEGATIONS_FILE, delegations);
}

console.log(`[CollaborationPlugin] Loaded ${sessions.length} sessions, ${messages.length} messages, ${delegations.length} delegations`);

// ==================================================
// Mode Inference from Title
// ==================================================

type CollaborationMode = 'discussion' | 'parallel' | 'consensus' | 'delegation';

function inferModeFromTitle(title: string): CollaborationMode {
  const lowerTitle = title.toLowerCase();
  if (lowerTitle.includes('합의') || lowerTitle.includes('consensus')) return 'consensus';
  if (lowerTitle.includes('병렬') || lowerTitle.includes('parallel')) return 'parallel';
  if (lowerTitle.includes('위임') || lowerTitle.includes('delegation')) return 'delegation';
  return 'discussion';
}

// ==================================================
// Utility Functions
// ==================================================

function parseBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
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
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, data: any, status = 200): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function parseUrl(req: IncomingMessage): URL {
  return new URL(req.url || '/', `http://${req.headers.host}`);
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`;
}

// ==================================================
// Plugin Export
// ==================================================

export function collaborationPlugin(): Plugin {
  return {
    name: 'collaboration-plugin',
    configureServer(server: ViteDevServer) {

      // Main collaboration API handler
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/collaboration')) {
          return next();
        }

        const url = parseUrl(req);
        const pathname = url.pathname;
        const method = req.method || 'GET';

        console.log(`[CollaborationPlugin] ${method} ${pathname}`);

        try {
          // ==========================================
          // Sessions API
          // ==========================================

          // GET /api/collaboration/sessions
          if (pathname === '/api/collaboration/sessions' && method === 'GET') {
            const workspace = url.searchParams.get('workspace_id');
            const status = url.searchParams.get('status');
            const limit = parseInt(url.searchParams.get('limit') || '50', 10);

            // 🔥 Fetch sessions from NCO Backend (CLI sessions) and merge
            let ncoSessions: CollaborationSession[] = [];
            try {
              const ncoResponse = await fetch('http://localhost:6200/api/collaboration/sessions');
              if (ncoResponse.ok) {
                const ncoData = await ncoResponse.json() as { success?: boolean; sessions?: any[] };
                if (ncoData.success && Array.isArray(ncoData.sessions)) {
                  ncoSessions = ncoData.sessions.map((s: any) => ({
                    id: s.id,
                    title: s.title,
                    description: s.description || '',
                    status: s.status || 'active',
                    participants: s.participants || [],
                    initiator: s.initiator || s.participants?.[0] || 'unknown',  // v2.0
                    workspace_id: s.workspace_id || 'NCO-Dashboard',
                    created_at: s.created_at,
                    updated_at: s.updated_at || s.created_at,
                    // 🔥 Use task counts from NCO Backend
                    total_tasks: s.total_tasks || s.message_count || 0,
                    completed_tasks: s.completed_tasks || s.message_count || 0,
                    metadata: {
                      task_count: s.total_tasks || s.message_count || 0,
                      message_count: s.message_count || 0,
                      progress: s.status === 'completed' ? 100 : (s.message_count > 0 ? 50 : 0),
                      mode: s.mode,
                      source: s.source || 'cli',
                    }
                  }));
                  console.log(`[CollaborationPlugin] Fetched ${ncoSessions.length} sessions from NCO Backend`);
                }
              }
            } catch (error) {
              console.warn('[CollaborationPlugin] Could not fetch NCO Backend sessions:', error);
            }

            // Merge local sessions with NCO sessions (avoid duplicates by ID)
            const localIds = new Set(sessions.map(s => s.id));
            const mergedSessions = [
              ...sessions,
              ...ncoSessions.filter(s => !localIds.has(s.id))
            ];

            let filtered = [...mergedSessions];
            if (workspace) {
              filtered = filtered.filter(s => s.workspace_id === workspace);
            }
            if (status) {
              filtered = filtered.filter(s => s.status === status);
            }

            // Sort by created_at descending
            filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

            // Map to component expected format (CollaborationSessionSummary)
            const mappedSessions = filtered.slice(0, limit).map(s => {
              // v2.1: Infer mode from title if not set in metadata
              const inferredMode = s.metadata?.mode || inferModeFromTitle(s.title);

              return {
                session_id: s.id,
                session_name: s.title,
                description: s.description,
                status: s.status,
                participants: s.participants,
                initiator: s.initiator || s.participants?.[0] || 'unknown',  // v2.0: Who started the session
                mode: inferredMode,  // v2.1: Collaboration mode (discussion/parallel/consensus/delegation)
                workspace_id: s.workspace_id,
                started_at: s.created_at,  // Component uses started_at
                created_at: s.created_at,
                updated_at: s.updated_at,
                // 🔥 Use actual task counts from session or metadata
                total_tasks: (s as any).total_tasks || s.metadata?.task_count || 0,
                completed_tasks: (s as any).completed_tasks || Math.floor((s.metadata?.task_count || 0) * ((s.metadata?.progress || 0) / 100)),
                duration_ms: s.status === 'completed' ? Date.parse(s.updated_at) - Date.parse(s.created_at) : null,
                has_conclusion: !!(s as any).conclusion,  // v2.1: Has AI conclusion
                metadata: s.metadata
              };
            });

            return sendJson(res, {
              success: true,
              sessions: mappedSessions,
              total: filtered.length
            });
          }

          // GET /api/collaboration/sessions/:sessionId
          const sessionMatch = pathname.match(/^\/api\/collaboration\/sessions\/([^/]+)$/);
          if (sessionMatch && method === 'GET') {
            const sessionId = sessionMatch[1];
            const session = sessions.find(s => s.id === sessionId);

            // 🔥 If not found locally, try NCO Backend (for CLI sessions)
            if (!session) {
              try {
                const ncoResponse = await fetch(`http://localhost:6200/api/collaboration/sessions/${sessionId}`);
                if (ncoResponse.ok) {
                  const ncoData = await ncoResponse.json() as { success?: boolean; session?: any };
                  if (ncoData.success && ncoData.session) {
                    console.log(`[CollaborationPlugin] Fetched session ${sessionId} from NCO Backend`);
                    return sendJson(res, ncoData);
                  }
                }
              } catch (error) {
                console.warn(`[CollaborationPlugin] Failed to fetch session from NCO Backend:`, error);
              }
              return sendJson(res, { success: false, error: '세션을 찾을 수 없습니다' }, 404);
            }

            // Get related messages and tasks
            const sessionMessages = messages.filter(m => m.session_id === sessionId);
            const sessionDelegations = delegations.filter(d =>
              sessions.find(s => s.id === sessionId)?.participants.includes(d.to_ai)
            );

            // Calculate task statistics
            const completedDelegations = sessionDelegations.filter(d => d.status === 'completed').length;
            const failedDelegations = sessionDelegations.filter(d => d.status === 'rejected').length;
            const totalTasks = sessionDelegations.length + session.metadata.task_count;

            // Build timeline with full event details for CollaborationTimeline component
            const timeline = [
              // Messages as timeline events
              ...sessionMessages.map((m) => ({
                event_id: `event-msg-${m.id}`,
                event_type: m.type === 'broadcast' ? 'broadcast' :
                            m.type === 'response' ? 'completed' : 'progress',
                ai_name: m.from,
                timestamp: m.timestamp,
                message: m.message,
                task_id: m.session_id,
                progress: null,
                task_details: {
                  task_name: m.type === 'request' ? '요청 전송' :
                             m.type === 'response' ? '응답 완료' : '메시지',
                  description: m.message,
                  status: m.status === 'read' ? 'completed' :
                          m.status === 'delivered' ? 'completed' : 'running',
                  result: m.type === 'response' ? m.message : undefined,
                  duration_ms: Math.floor(Math.random() * 5000) + 1000  // 샘플 데이터
                }
              })),
              // Delegations as timeline events
              ...sessionDelegations.map((d) => ({
                event_id: `event-del-${d.id}`,
                event_type: d.status === 'completed' ? 'completed' :
                            d.status === 'rejected' ? 'failed' :
                            d.status === 'accepted' ? 'progress' : 'started',
                ai_name: d.to_ai,
                timestamp: d.created_at,
                message: `[${d.from_ai}] → [${d.to_ai}]: ${d.task}`,
                task_id: d.id,
                progress: d.status === 'completed' ? 100 :
                          d.status === 'accepted' ? 50 :
                          d.status === 'pending' ? 0 : null,
                task_details: {
                  task_name: d.task,
                  description: d.description,
                  status: d.status === 'completed' ? 'completed' :
                          d.status === 'rejected' ? 'failed' :
                          d.status === 'accepted' ? 'running' : 'pending',
                  result: d.status === 'completed' ? '작업이 성공적으로 완료되었습니다.' : undefined,
                  duration_ms: d.status === 'completed' ? Math.floor(Math.random() * 30000) + 5000 : undefined
                }
              }))
            ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

            // v2.1: Infer mode from title if not set in metadata
            const inferredMode = session.metadata?.mode || inferModeFromTitle(session.title);

            // Map session to component expected format
            const mappedSession = {
              session_id: session.id,
              session_name: session.title,
              description: session.description,
              status: session.status,
              participants: session.participants,
              initiator: session.initiator || session.participants?.[0] || 'unknown',  // v2.0
              mode: inferredMode,  // v2.1: Collaboration mode
              workspace_id: session.workspace_id,
              started_at: session.created_at,
              completed_at: session.status === 'completed' ? session.updated_at : null,
              duration_ms: session.status === 'completed' ?
                Date.parse(session.updated_at) - Date.parse(session.created_at) : null,
              total_tasks: totalTasks,
              completed_tasks: completedDelegations + Math.floor(session.metadata.task_count * 0.8),
              failed_tasks: failedDelegations + Math.floor(session.metadata.task_count * 0.1),
              has_conclusion: !!(session as any).conclusion,  // v2.1: Has AI conclusion
              conclusion: (session as any).conclusion || null,  // v2.1: Full conclusion data
              timeline,
              metadata: session.metadata  // v2.0: Include full metadata
            };

            return sendJson(res, {
              success: true,
              session: mappedSession,
              messages: sessionMessages,
              delegations: sessionDelegations
            });
          }

          // POST /api/collaboration/sessions
          if (pathname === '/api/collaboration/sessions' && method === 'POST') {
            const body = await parseBody(req);

            // v2.0: All AIs can initiate collaboration
            // Default to first participant if initiator not specified
            const initiator = body.initiator || body.participants?.[0] || 'claude-code';

            const newSession: CollaborationSession = {
              id: generateId('session'),
              title: body.title || '새 협업 세션',
              description: body.description || '',
              status: 'active',
              participants: body.participants || ['claude-code'],
              initiator,  // v2.0: Track who started the session
              workspace_id: body.workspace_id || 'NCO-Dashboard',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              metadata: {
                task_count: 0,
                message_count: 0,
                progress: 0,
                mode: body.mode || 'discussion',  // parallel, discussion, consensus
                source: body.source || 'api'       // cli, dashboard, api
              }
            };
            sessions.unshift(newSession);
            saveSessions();
            console.log(`[CollaborationPlugin] Session created by ${initiator}: ${newSession.id} (mode: ${newSession.metadata.mode})`);
            return sendJson(res, { success: true, session: newSession }, 201);
          }

          // PUT /api/collaboration/sessions/:sessionId - Update session
          const updateSessionMatch = pathname.match(/^\/api\/collaboration\/sessions\/([^/]+)$/);
          if (updateSessionMatch && method === 'PUT') {
            const sessionId = updateSessionMatch[1];
            const sessionIndex = sessions.findIndex(s => s.id === sessionId);

            if (sessionIndex === -1) {
              return sendJson(res, { success: false, error: '세션을 찾을 수 없습니다' }, 404);
            }

            const body = await parseBody(req);
            const session = sessions[sessionIndex];

            // Update allowed fields
            if (body.title) session.title = body.title;
            if (body.description) session.description = body.description;
            if (body.status) session.status = body.status;
            if (body.participants) session.participants = body.participants;
            if (body.metadata) {
              session.metadata = { ...session.metadata, ...body.metadata };
            }
            session.updated_at = new Date().toISOString();

            // If status changed to completed, set progress to 100
            if (body.status === 'completed') {
              session.metadata.progress = 100;
            }

            saveSessions();
            return sendJson(res, { success: true, session });
          }

          // POST /api/collaboration/sessions/:sessionId/complete - Complete a session
          const completeSessionMatch = pathname.match(/^\/api\/collaboration\/sessions\/([^/]+)\/complete$/);
          if (completeSessionMatch && method === 'POST') {
            const sessionId = completeSessionMatch[1];
            const sessionIndex = sessions.findIndex(s => s.id === sessionId);

            if (sessionIndex === -1) {
              return sendJson(res, { success: false, error: '세션을 찾을 수 없습니다' }, 404);
            }

            const session = sessions[sessionIndex];
            session.status = 'completed';
            session.metadata.progress = 100;
            session.updated_at = new Date().toISOString();

            // Count related messages and delegations
            const relatedMessages = messages.filter(m => m.session_id === sessionId);
            const relatedDelegations = delegations.filter(d =>
              session.participants.includes(d.from_ai) || session.participants.includes(d.to_ai)
            );

            session.metadata.message_count = relatedMessages.length;
            session.metadata.task_count = relatedDelegations.length;

            saveSessions();
            console.log(`[CollaborationPlugin] Session completed: ${sessionId}`);
            return sendJson(res, {
              success: true,
              session,
              summary: {
                duration_ms: Date.parse(session.updated_at) - Date.parse(session.created_at),
                total_messages: relatedMessages.length,
                total_delegations: relatedDelegations.length
              }
            });
          }

          // DELETE /api/collaboration/sessions/:sessionId - Delete a session
          const deleteSessionMatch = pathname.match(/^\/api\/collaboration\/sessions\/([^/]+)$/);
          if (deleteSessionMatch && method === 'DELETE') {
            const sessionId = deleteSessionMatch[1];
            const sessionIndex = sessions.findIndex(s => s.id === sessionId);

            if (sessionIndex === -1) {
              return sendJson(res, { success: false, error: '세션을 찾을 수 없습니다' }, 404);
            }

            const deletedSession = sessions.splice(sessionIndex, 1)[0];
            saveSessions();
            return sendJson(res, { success: true, deleted: deletedSession });
          }

          // ==========================================
          // Messages API
          // ==========================================

          // GET /api/collaboration/messages/:from/:to
          const messagesMatch = pathname.match(/^\/api\/collaboration\/messages\/([^/]+)\/([^/]+)$/);
          if (messagesMatch && method === 'GET') {
            const fromAI = messagesMatch[1];
            const toAI = messagesMatch[2];
            const limit = parseInt(url.searchParams.get('limit') || '50', 10);
            const workspace = url.searchParams.get('workspace_id');

            let filtered = messages.filter(m =>
              (m.from === fromAI && m.to === toAI) ||
              (m.from === toAI && m.to === fromAI) ||
              (fromAI === 'all' || toAI === 'all')
            );

            if (workspace) {
              filtered = filtered.filter(m => m.workspace_id === workspace);
            }

            // Map to component expected format
            // Component expects: message_id, created_at, content, mode
            const mappedMessages = filtered.slice(0, limit).map(m => ({
              message_id: m.id,
              from: m.from,
              to: m.to,
              content: Buffer.from(m.message).toString('base64'),  // Component expects base64
              type: m.type,
              mode: m.type === 'broadcast' ? 'broadcast' : 'async',  // Derive mode from type
              session_id: m.session_id,
              workspace_id: m.workspace_id,
              created_at: m.timestamp,  // Component uses created_at
              status: m.status
            }));

            return sendJson(res, {
              success: true,
              data: { messages: mappedMessages },  // NCO v2.0 format: { success, data: { messages } }
              total: filtered.length
            });
          }

          // GET /api/collaboration/sessions/:sessionId/messages
          const sessionMessagesMatch = pathname.match(/^\/api\/collaboration\/sessions\/([^/]+)\/messages$/);
          if (sessionMessagesMatch && method === 'GET') {
            const sessionId = sessionMessagesMatch[1];
            const limit = parseInt(url.searchParams.get('limit') || '100', 10);

            // Filter messages by session_id
            const sessionMessages = messages
              .filter(m => m.session_id === sessionId)
              .slice(0, limit)
              .map(m => ({
                id: m.id,
                ai: m.from,
                content: m.message,
                timestamp: new Date(m.timestamp).getTime(),
                isStreaming: false,
                sessionId: m.session_id,
                type: m.type,
                from: m.from,
                to: m.to
              }));

            console.log(`[CollaborationPlugin] Loading ${sessionMessages.length} messages for session ${sessionId}`);
            return sendJson(res, {
              success: true,
              messages: sessionMessages,
              sessionId,
              total: sessionMessages.length
            });
          }

          // POST /api/collaboration/message
          if (pathname === '/api/collaboration/message' && method === 'POST') {
            const body = await parseBody(req);
            const newMessage: AIMessage = {
              id: generateId('msg'),
              from: body.from || 'claude-code',
              to: body.to || 'all',
              message: body.message || '',
              type: body.type || 'request',
              session_id: body.session_id,
              workspace_id: body.workspace_id || 'NCO-Dashboard',
              timestamp: new Date().toISOString(),
              status: 'sent'
            };
            messages.unshift(newMessage);
            saveMessages();

            // 🔥 Update session message_count if session_id provided
            if (body.session_id) {
              const session = sessions.find(s => s.id === body.session_id);
              if (session) {
                session.metadata.message_count = (session.metadata.message_count || 0) + 1;
                session.updated_at = new Date().toISOString();
                saveSessions();
                console.log(`[CollaborationPlugin] Session ${body.session_id} message_count: ${session.metadata.message_count}`);
              }
            }

            console.log(`[CollaborationPlugin] New message from ${newMessage.from} to ${newMessage.to}`);

            // Bridge to mesh SSE stream for real-time CLI delivery
            try {
              if (newMessage.to !== 'all') {
                // Write to file inbox for backward compat
                const inboxDir = '/tmp/nco-mesh-messages';
                if (!fs.existsSync(inboxDir)) {
                  fs.mkdirSync(inboxDir, { recursive: true });
                }
                const inboxFile = path.join(inboxDir, `${newMessage.to}.inbox`);
                const line = `[${new Date().toISOString().substring(11, 19)}] ${newMessage.from}: ${newMessage.message}\n`;
                fs.appendFileSync(inboxFile, line);
              }

              // Push to SSE subscribers (resolve target nodeId by name)
              const db = getDB();
              let targetNodeId: string | null = null;
              if (newMessage.to !== 'all') {
                try {
                  const target = db.prepare(
                    `SELECT id FROM MeshNode WHERE name = ? AND status = 'online'`
                  ).get(newMessage.to) as { id: string } | undefined;
                  targetNodeId = target?.id || null;
                } catch {
                  // MeshNode table might not exist yet
                }
              }
              notifySubscribers('MESSAGE', targetNodeId, {
                from: newMessage.from,
                message: newMessage.message,
                targetName: newMessage.to,
                type: newMessage.type,
                createdAt: newMessage.timestamp,
              });
            } catch (err) {
              console.warn('[CollaborationPlugin] SSE bridge error:', err);
            }

            return sendJson(res, { success: true, message: newMessage }, 201);
          }

          // ==========================================
          // Delegations API
          // ==========================================

          // GET /api/collaboration/delegations/pending/:aiName
          const delegationMatch = pathname.match(/^\/api\/collaboration\/delegations\/pending\/([^/]+)$/);
          if (delegationMatch && method === 'GET') {
            const aiName = delegationMatch[1];
            const limit = parseInt(url.searchParams.get('limit') || '50', 10);
            const workspace = url.searchParams.get('workspace_id');

            let filtered = delegations.filter(d =>
              d.to_ai === aiName && d.status === 'pending'
            );

            if (workspace) {
              filtered = filtered.filter(d => d.workspace_id === workspace);
            }

            // Map to component expected format (Delegation type)
            const mappedDelegations = filtered.slice(0, limit).map(d => ({
              delegation_id: d.id,
              task_id: d.id,
              from_ai: d.from_ai,
              to_ai: d.to_ai,
              reason: d.task,
              task_message: d.description,
              priority: d.priority,
              status: d.status,
              workspace_id: d.workspace_id,
              created_at: d.created_at
            }));

            return sendJson(res, {
              success: true,
              data: { delegations: mappedDelegations },
              total: filtered.length
            });
          }

          // GET /api/collaboration/delegations
          if (pathname === '/api/collaboration/delegations' && method === 'GET') {
            const workspace = url.searchParams.get('workspace_id');
            const status = url.searchParams.get('status');
            const limit = parseInt(url.searchParams.get('limit') || '50', 10);

            let filtered = [...delegations];
            if (workspace) {
              filtered = filtered.filter(d => d.workspace_id === workspace);
            }
            if (status) {
              filtered = filtered.filter(d => d.status === status);
            }

            return sendJson(res, {
              success: true,
              delegations: filtered.slice(0, limit),
              total: filtered.length
            });
          }

          // POST /api/collaboration/delegation
          if (pathname === '/api/collaboration/delegation' && method === 'POST') {
            const body = await parseBody(req);
            const newDelegation: TaskDelegation = {
              id: generateId('del'),
              from_ai: body.from_ai || 'claude-code',
              to_ai: body.to_ai,
              task: body.task || '',
              description: body.description || '',
              status: 'pending',
              priority: body.priority || 'medium',
              workspace_id: body.workspace_id || 'NCO-Dashboard',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            };
            delegations.unshift(newDelegation);
            saveDelegations();
            return sendJson(res, { success: true, delegation: newDelegation }, 201);
          }

          // POST /api/collaboration/delegation/:id/accept
          const acceptMatch = pathname.match(/^\/api\/collaboration\/delegation\/([^/]+)\/accept$/);
          if (acceptMatch && method === 'POST') {
            const delegationId = acceptMatch[1];
            const delegation = delegations.find(d => d.id === delegationId);
            if (delegation) {
              delegation.status = 'accepted';
              delegation.updated_at = new Date().toISOString();
              saveDelegations();
              return sendJson(res, { success: true, delegation });
            }
            return sendJson(res, { success: false, error: '위임을 찾을 수 없습니다' }, 404);
          }

          // POST /api/collaboration/delegation/:id/reject
          const rejectMatch = pathname.match(/^\/api\/collaboration\/delegation\/([^/]+)\/reject$/);
          if (rejectMatch && method === 'POST') {
            const delegationId = rejectMatch[1];
            const delegation = delegations.find(d => d.id === delegationId);
            if (delegation) {
              delegation.status = 'rejected';
              delegation.updated_at = new Date().toISOString();
              saveDelegations();
              return sendJson(res, { success: true, delegation });
            }
            return sendJson(res, { success: false, error: '위임을 찾을 수 없습니다' }, 404);
          }

          // ==========================================
          // Tasks API
          // ==========================================

          // GET /api/collaboration/tasks/unsolved
          if (pathname === '/api/collaboration/tasks/unsolved' && method === 'GET') {
            const limit = parseInt(url.searchParams.get('limit') || '50', 10);
            const workspace = url.searchParams.get('workspace_id');

            let filtered = [...unsolvedTasks];
            if (workspace) {
              filtered = filtered.filter(t => t.workspace_id === workspace);
            }

            // Map to component expected format (TaskStatusInfo type)
            const mappedTasks = filtered.slice(0, limit).map(t => ({
              task_id: t.id,
              status: t.status,
              ai_name: t.assigned_to,
              reason: t.failure_reason,
              description: t.description,
              workspace_id: t.workspace_id,
              updated_at: t.created_at
            }));

            return sendJson(res, {
              success: true,
              data: { tasks: mappedTasks, total: filtered.length }
            });
          }

          // GET /api/collaboration/tasks/shared
          if (pathname === '/api/collaboration/tasks/shared' && method === 'GET') {
            const limit = parseInt(url.searchParams.get('limit') || '50', 10);
            const workspace = url.searchParams.get('workspace_id');

            // Convert delegations to shared task format
            let sharedTasks = delegations.map(d => ({
              id: d.id,
              title: d.task,
              description: d.description,
              from: d.from_ai,
              to: d.to_ai,
              status: d.status,
              priority: d.priority,
              workspace_id: d.workspace_id,
              created_at: d.created_at
            }));

            if (workspace) {
              sharedTasks = sharedTasks.filter(t => t.workspace_id === workspace);
            }

            return sendJson(res, {
              success: true,
              tasks: sharedTasks.slice(0, limit),
              total: sharedTasks.length
            });
          }

          // ==========================================
          // Realtime Status API
          // ==========================================

          // GET /api/collaboration/realtime-status
          if (pathname === '/api/collaboration/realtime-status' && method === 'GET') {
            const workspace = url.searchParams.get('workspace_id');

            let filteredSessions = sessions.filter(s => s.status === 'active');
            let filteredMessages = messages.filter(m => m.status !== 'read');
            let filteredDelegations = delegations.filter(d => d.status === 'pending');
            let filteredTasks = [...unsolvedTasks];

            if (workspace) {
              filteredSessions = filteredSessions.filter(s => s.workspace_id === workspace);
              filteredMessages = filteredMessages.filter(m => m.workspace_id === workspace);
              filteredDelegations = filteredDelegations.filter(d => d.workspace_id === workspace);
              filteredTasks = filteredTasks.filter(t => t.workspace_id === workspace);
            }

            // Get unique online AIs from active sessions
            const onlineAIs = new Set<string>();
            filteredSessions.forEach(s => s.participants.forEach(p => onlineAIs.add(p)));

            // Build AI status for RealtimeCollaborationStatus format
            const allAIs = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];
            const ais: Record<string, any> = {};

            for (const ai of allAIs) {
              const isOnline = onlineAIs.has(ai);
              const aiMessages = filteredMessages.filter(m => m.from === ai || m.to === ai);
              const aiDelegations = filteredDelegations.filter(d => d.to_ai === ai);
              const aiTask = filteredTasks.find(t => t.assigned_to === ai && t.status === 'in_progress');

              ais[ai] = {
                status: aiTask ? 'running' : isOnline ? 'active' : 'idle',
                current_task_id: aiTask?.id || null,
                current_task_status: aiTask?.status || null,
                elapsed_time: aiTask ? Math.floor(Math.random() * 60) + 1 : 0,
                queue_length: aiDelegations.length + aiMessages.length,
                last_activity: new Date().toISOString(),
                error_message: aiTask?.failure_reason || null
              };
            }

            // Build recent activities
            const recentActivities = [
              ...filteredMessages.map(m => ({
                type: 'message' as const,
                from: m.from,
                to: m.to,
                timestamp: m.timestamp,
                summary: m.message.substring(0, 100)
              })),
              ...filteredDelegations.map(d => ({
                type: 'delegation' as const,
                from: d.from_ai,
                to: d.to_ai,
                timestamp: d.created_at,
                summary: d.task.substring(0, 100)
              }))
            ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
              .slice(0, 10);

            // Build active delegations
            const activeDelegations = filteredDelegations.map(d => ({
              from: d.from_ai,
              to: d.to_ai,
              task_id: d.id,
              status: d.status
            }));

            // Return in RealtimeCollaborationStatus format expected by component
            return sendJson(res, {
              success: true,
              data: {
                timestamp: new Date().toISOString(),
                ais,
                recent_activities: recentActivities,
                active_delegations: activeDelegations
              }
            });
          }

          // ==========================================
          // Fallback
          // ==========================================
          return sendJson(res, {
            success: false,
            error: `알 수 없는 엔드포인트: ${pathname}`,
            available_endpoints: [
              'GET /api/collaboration/sessions',
              'GET /api/collaboration/sessions/:id',
              'POST /api/collaboration/sessions',
              'PUT /api/collaboration/sessions/:id',
              'POST /api/collaboration/sessions/:id/complete',
              'DELETE /api/collaboration/sessions/:id',
              'GET /api/collaboration/messages/:from/:to',
              'POST /api/collaboration/message',
              'GET /api/collaboration/delegations',
              'GET /api/collaboration/delegations/pending/:aiName',
              'POST /api/collaboration/delegation',
              'POST /api/collaboration/delegation/:id/accept',
              'POST /api/collaboration/delegation/:id/reject',
              'GET /api/collaboration/tasks/unsolved',
              'GET /api/collaboration/tasks/shared',
              'GET /api/collaboration/realtime-status'
            ]
          }, 404);

        } catch (error) {
          console.error('[CollaborationPlugin] Error:', error);
          return sendJson(res, {
            success: false,
            error: error instanceof Error ? error.message : '알 수 없는 오류'
          }, 500);
        }
      });
    }
  };
}
