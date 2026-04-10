/**
 * vite-discussion-db-plugin.ts - NCO Discussion Database Plugin
 *
 * Provides API endpoints for saving and retrieving discussion sessions from SQLite.
 *
 * Endpoints:
 * - POST /api/discussions/save - Save a discussion session with messages
 * - GET /api/discussions - List all discussions
 * - GET /api/discussions/:id - Get discussion details with messages
 * - GET /api/discussions/:id/conclusion - Get discussion conclusion
 * - GET /api/discussions/recent - Get recent discussions with conclusions
 * - DELETE /api/discussions/:id - Delete a discussion
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { ServerResponse, IncomingMessage } from 'http';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';

interface DiscussionSession {
  id: string;
  topic: string;
  mode: string;
  status: string;
  participants: string[];
  commander_id?: string;
  commander_name?: string;
  deputy_id?: string;
  deputy_name?: string;
  current_round: number;
  total_rounds: number;
  message_count: number;
  conclusion?: string;
  summary?: {
    keyPoints: string[];
    agreements: string[];
    disagreements: string[];
    actionItems?: string[];
    duration?: number;
  };
  workspace_id?: string;
  workspace_name?: string;
  created_at: string;
  completed_at?: string;
  duration_ms?: number;
}

interface DiscussionMessage {
  id: string;
  session_id: string;
  ai_provider: string;
  ai_name?: string;
  content: string;
  message_type: string;
  round: number;
  token_count?: number;
  timestamp: string;
}

// Helper to send JSON response
function sendJSON(res: ServerResponse, data: unknown, statusCode = 200) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

// Helper to parse JSON body
async function parseBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk.toString()));
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

// AI Display Names
const AI_DISPLAY_NAMES: Record<string, string> = {
  'claude-code': 'Claude Code',
  'opencode': 'OpenCode (75+ LLMs)',
  'gemini': 'Gemini',
  'gemini-api': 'Gemini API',
  'codex': 'OpenAI Codex',
  'aider': 'Aider',
  'cursor-agent': 'Cursor Agent',
  'copilot': 'GitHub Copilot',
  'ollama': 'Ollama',
};

// Ensure discussion tables exist
function ensureDiscussionTables(database: Database.Database) {
  // Create DiscussionSession table
  database.exec(`
    CREATE TABLE IF NOT EXISTS DiscussionSession (
      id TEXT PRIMARY KEY NOT NULL,
      topic TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'discussion',
      status TEXT NOT NULL DEFAULT 'active',
      participants_json TEXT NOT NULL DEFAULT '[]',
      participant_count INTEGER DEFAULT 0,
      commander_id TEXT,
      commander_name TEXT,
      deputy_id TEXT,
      deputy_name TEXT,
      current_round INTEGER DEFAULT 0,
      total_rounds INTEGER DEFAULT 3,
      message_count INTEGER DEFAULT 0,
      current_speaker TEXT,
      conclusion TEXT,
      summary_json TEXT,
      workspace_id TEXT,
      workspace_name TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      completed_at TEXT,
      duration_ms INTEGER
    )
  `);

  // Add workflow linking columns if not exist
  try {
    database.exec(`ALTER TABLE DiscussionSession ADD COLUMN plan_ids_json TEXT DEFAULT '[]'`);
  } catch { /* Column already exists */ }
  try {
    database.exec(`ALTER TABLE DiscussionSession ADD COLUMN kanban_task_ids_json TEXT DEFAULT '[]'`);
  } catch { /* Column already exists */ }

  // Create DiscussionMessage table
  database.exec(`
    CREATE TABLE IF NOT EXISTS DiscussionMessage (
      id TEXT PRIMARY KEY NOT NULL,
      session_id TEXT NOT NULL,
      ai_provider TEXT NOT NULL,
      ai_name TEXT,
      content TEXT NOT NULL,
      message_type TEXT DEFAULT 'message',
      round INTEGER DEFAULT 1,
      token_count INTEGER DEFAULT 0,
      timestamp TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES DiscussionSession(id) ON DELETE CASCADE
    )
  `);

  // Create DiscussionRoundSummary table
  database.exec(`
    CREATE TABLE IF NOT EXISTS DiscussionRoundSummary (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      round INTEGER NOT NULL,
      summary TEXT NOT NULL,
      key_insights_json TEXT,
      commander_id TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES DiscussionSession(id) ON DELETE CASCADE,
      UNIQUE(session_id, round)
    )
  `);

  // Create indexes if not exist
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_discussion_session_status ON DiscussionSession(status);
    CREATE INDEX IF NOT EXISTS idx_discussion_session_mode ON DiscussionSession(mode);
    CREATE INDEX IF NOT EXISTS idx_discussion_session_created_at ON DiscussionSession(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_discussion_message_session ON DiscussionMessage(session_id);
    CREATE INDEX IF NOT EXISTS idx_discussion_message_ai ON DiscussionMessage(ai_provider);
  `);
}

// Helper to get DB connection with auto-reconnect
function getDbConnection(): Database.Database | null {
  try {
    if (!isConnected()) {
      console.log('[DiscussionDB] Reconnecting to database...');
    }
    const db = getDB();
    return db;
  } catch (error) {
    console.error('[DiscussionDB] Failed to get DB connection:', error);
    return null;
  }
}

export function discussionDbPlugin(): Plugin {
  return {
    name: 'vite-discussion-db-plugin',

    configureServer(server: ViteDevServer) {
      // Initialize database connection using shared manager
      try {
        const db = getDbConnection();
        if (db) {
          // Ensure required tables exist
          ensureDiscussionTables(db);
          console.log('[DiscussionDB] Connected via shared DB manager, tables verified');
        }
      } catch (error) {
        console.error('[DiscussionDB] Failed to initialize:', error);
      }

      server.middlewares.use(async (req, res, next) => {
        const fullUrl = req.url || '';
        // Parse URL to separate pathname from query params
        const urlObj = new URL(fullUrl, 'http://localhost');
        const url = urlObj.pathname;
        const searchParams = urlObj.searchParams;

        // Handle CORS preflight
        if (req.method === 'OPTIONS' && url.startsWith('/api/discussions')) {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          });
          res.end();
          return;
        }

        // POST /api/discussions/save - Save a discussion session
        if (req.method === 'POST' && url === '/api/discussions/save') {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            const body = await parseBody(req);
            const session = body.session as DiscussionSession;
            const messages = body.messages as DiscussionMessage[];

            // Auto-detect workspace from project directory
            const projectDir = process.cwd();
            const defaultWorkspace = projectDir.includes('NCO-Dashboard') ? 'NCO-Dashboard' : 'Default Workspace';
            const workspaceId = session.workspace_id || defaultWorkspace;
            const workspaceName = session.workspace_name || defaultWorkspace;

            // Insert session
            const insertSession = db.prepare(`
              INSERT OR REPLACE INTO DiscussionSession (
                id, topic, mode, status, participants_json, participant_count,
                commander_id, commander_name, deputy_id, deputy_name,
                current_round, total_rounds, message_count, current_speaker,
                conclusion, summary_json, workspace_id, workspace_name,
                created_at, completed_at, duration_ms
              ) VALUES (
                ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?,
                ?, ?, ?, ?,
                ?, ?, ?, ?,
                ?, ?, ?
              )
            `);

            insertSession.run(
              session.id,
              session.topic,
              session.mode || 'discussion',
              session.status,
              JSON.stringify(session.participants),
              session.participants?.length || 0,
              session.commander_id,
              session.commander_name,
              session.deputy_id,
              session.deputy_name,
              session.current_round || 0,
              session.total_rounds || 3,
              session.message_count || messages?.length || 0,
              null,
              session.conclusion,
              session.summary ? JSON.stringify(session.summary) : null,
              workspaceId,
              workspaceName,
              session.created_at || new Date().toISOString(),
              session.completed_at,
              session.duration_ms
            );

            // Insert messages
            if (messages && messages.length > 0) {
              const insertMessage = db.prepare(`
                INSERT OR REPLACE INTO DiscussionMessage (
                  id, session_id, ai_provider, ai_name, content, message_type,
                  round, token_count, timestamp
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              `);

              const insertMany = db.transaction((msgs: DiscussionMessage[]) => {
                for (const msg of msgs) {
                  insertMessage.run(
                    msg.id,
                    msg.session_id || session.id,
                    msg.ai_provider,
                    msg.ai_name || AI_DISPLAY_NAMES[msg.ai_provider] || msg.ai_provider,
                    msg.content,
                    msg.message_type || 'message',
                    msg.round || 1,
                    msg.token_count || 0,
                    msg.timestamp || new Date().toISOString()
                  );
                }
              });

              insertMany(messages);
            }

            console.log(`[DiscussionDB] Saved discussion: ${session.id} with ${messages?.length || 0} messages`);
            return sendJSON(res, {
              success: true,
              sessionId: session.id,
              messageCount: messages?.length || 0,
            });
          } catch (error) {
            console.error('[DiscussionDB] Save error:', error);
            return sendJSON(res, { error: 'Failed to save discussion' }, 500);
          }
        }

        // GET /api/discussions - List all discussions
        if (req.method === 'GET' && url === '/api/discussions') {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            const discussions = db.prepare(`
              SELECT
                id, topic, mode, status,
                participants_json, participant_count,
                commander_name, current_round, total_rounds,
                message_count, conclusion, summary_json,
                workspace_id, workspace_name,
                created_at, completed_at, duration_ms
              FROM DiscussionSession
              ORDER BY created_at DESC
              LIMIT 100
            `).all() as Record<string, unknown>[];

            const result = discussions.map((d) => ({
              ...d,
              participants: JSON.parse((d.participants_json as string) || '[]'),
              summary: d.summary_json ? JSON.parse(d.summary_json as string) : null,
              workspaceId: d.workspace_id || 'NCO-Dashboard',
              workspaceName: d.workspace_name || 'NCO-Dashboard',
            }));

            return sendJSON(res, { discussions: result, total: result.length });
          } catch (error) {
            console.error('[DiscussionDB] List error:', error);
            return sendJSON(res, { error: 'Failed to list discussions' }, 500);
          }
        }

        // GET /api/discussions/recent - Get recent discussions with conclusions
        if (req.method === 'GET' && url === '/api/discussions/recent') {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            // Get limit from query params (default 50)
            const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 100);

            // Query directly from table instead of view for reliability
            const discussions = db.prepare(`
              SELECT
                id, topic, mode, status,
                participants_json, participant_count,
                commander_name, current_round, total_rounds,
                message_count, conclusion, summary_json,
                workspace_id, workspace_name,
                created_at, completed_at, duration_ms
              FROM DiscussionSession
              ORDER BY created_at DESC
              LIMIT ?
            `).all(limit) as Record<string, unknown>[];

            const result = discussions.map((d) => ({
              ...d,
              participants: JSON.parse((d.participants_json as string) || '[]'),
              summary: d.summary_json ? JSON.parse(d.summary_json as string) : null,
              workspaceId: d.workspace_id || 'NCO-Dashboard',
              workspaceName: d.workspace_name || 'NCO-Dashboard',
            }));

            return sendJSON(res, { discussions: result });
          } catch (error) {
            console.error('[DiscussionDB] Recent error:', error);
            return sendJSON(res, { error: 'Failed to get recent discussions' }, 500);
          }
        }

        // GET /api/discussions/stats - Get discussion statistics
        if (req.method === 'GET' && url === '/api/discussions/stats') {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            // Query directly from table instead of view for reliability
            const stats = db.prepare(`
              SELECT
                mode,
                status,
                COUNT(*) as session_count,
                AVG(message_count) as avg_messages,
                AVG(participant_count) as avg_participants,
                AVG(duration_ms) as avg_duration_ms,
                SUM(message_count) as total_messages
              FROM DiscussionSession
              GROUP BY mode, status
            `).all();
            const totals = db.prepare(`
              SELECT
                COUNT(*) as total_sessions,
                SUM(message_count) as total_messages,
                AVG(duration_ms) as avg_duration_ms,
                COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_count
              FROM DiscussionSession
            `).get();

            return sendJSON(res, { stats, totals });
          } catch (error) {
            console.error('[DiscussionDB] Stats error:', error);
            return sendJSON(res, { error: 'Failed to get stats' }, 500);
          }
        }

        // GET /api/discussions/:id - Get discussion details with messages
        const detailMatch = url.match(/^\/api\/discussions\/([^/]+)$/);
        if (req.method === 'GET' && detailMatch && detailMatch[1] !== 'recent' && detailMatch[1] !== 'stats') {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            const sessionId = detailMatch[1];

            const session = db.prepare(`
              SELECT * FROM DiscussionSession WHERE id = ?
            `).get(sessionId) as Record<string, unknown> | undefined;

            if (!session) {
              return sendJSON(res, { error: 'Discussion not found' }, 404);
            }

            const messages = db.prepare(`
              SELECT * FROM DiscussionMessage
              WHERE session_id = ?
              ORDER BY timestamp ASC
            `).all(sessionId);

            const roundSummaries = db.prepare(`
              SELECT * FROM DiscussionRoundSummary
              WHERE session_id = ?
              ORDER BY round ASC
            `).all(sessionId);

            return sendJSON(res, {
              session: {
                ...session,
                participants: JSON.parse((session.participants_json as string) || '[]'),
                summary: session.summary_json ? JSON.parse(session.summary_json as string) : null,
              },
              messages,
              roundSummaries,
            });
          } catch (error) {
            console.error('[DiscussionDB] Detail error:', error);
            return sendJSON(res, { error: 'Failed to get discussion details' }, 500);
          }
        }

        // GET /api/discussions/:id/conclusion - Get discussion conclusion
        const conclusionMatch = url.match(/^\/api\/discussions\/([^/]+)\/conclusion$/);
        if (req.method === 'GET' && conclusionMatch) {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            const sessionId = conclusionMatch[1];

            const session = db.prepare(`
              SELECT id, topic, mode, status, commander_name, conclusion, summary_json,
                     participant_count, message_count, total_rounds, duration_ms, completed_at
              FROM DiscussionSession WHERE id = ?
            `).get(sessionId) as Record<string, unknown> | undefined;

            if (!session) {
              return sendJSON(res, { error: 'Discussion not found' }, 404);
            }

            // Get conclusion messages
            const conclusionMessages = db.prepare(`
              SELECT * FROM DiscussionMessage
              WHERE session_id = ? AND message_type = 'conclusion'
              ORDER BY timestamp ASC
            `).all(sessionId);

            return sendJSON(res, {
              session: {
                ...session,
                summary: session.summary_json ? JSON.parse(session.summary_json as string) : null,
              },
              conclusionMessages,
            });
          } catch (error) {
            console.error('[DiscussionDB] Conclusion error:', error);
            return sendJSON(res, { error: 'Failed to get conclusion' }, 500);
          }
        }

        // DELETE /api/discussions/:id - Delete a discussion
        const deleteMatch = url.match(/^\/api\/discussions\/([^/]+)$/);
        if (req.method === 'DELETE' && deleteMatch) {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            const sessionId = deleteMatch[1];

            // Delete will cascade to messages and summaries
            const result = db.prepare(`DELETE FROM DiscussionSession WHERE id = ?`).run(sessionId);

            if (result.changes === 0) {
              return sendJSON(res, { error: 'Discussion not found' }, 404);
            }

            console.log(`[DiscussionDB] Deleted discussion: ${sessionId}`);
            return sendJSON(res, { success: true, deleted: sessionId });
          } catch (error) {
            console.error('[DiscussionDB] Delete error:', error);
            return sendJSON(res, { error: 'Failed to delete discussion' }, 500);
          }
        }

        // ============================================
        // Workflow Linking APIs (Discussion → Plan → Kanban)
        // ============================================

        // POST /api/discussions/:id/link-plan - Link a plan to discussion
        const linkPlanMatch = url.match(/^\/api\/discussions\/([^/]+)\/link-plan$/);
        if (req.method === 'POST' && linkPlanMatch) {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            const sessionId = linkPlanMatch[1];
            const body = await parseBody(req);
            const planId = body.planId as string;

            if (!planId) {
              return sendJSON(res, { error: 'planId is required' }, 400);
            }

            // Get current plan_ids
            const session = db.prepare(`
              SELECT plan_ids_json FROM DiscussionSession WHERE id = ?
            `).get(sessionId) as { plan_ids_json: string } | undefined;

            if (!session) {
              return sendJSON(res, { error: 'Discussion not found' }, 404);
            }

            const planIds: string[] = JSON.parse(session.plan_ids_json || '[]');
            if (!planIds.includes(planId)) {
              planIds.push(planId);
            }

            // Update discussion with new plan_ids
            db.prepare(`
              UPDATE DiscussionSession
              SET plan_ids_json = ?, updated_at = datetime('now')
              WHERE id = ?
            `).run(JSON.stringify(planIds), sessionId);

            console.log(`[DiscussionDB] Linked plan ${planId} to discussion ${sessionId}`);
            return sendJSON(res, {
              success: true,
              sessionId,
              planId,
              totalPlans: planIds.length,
            });
          } catch (error) {
            console.error('[DiscussionDB] Link plan error:', error);
            return sendJSON(res, { error: 'Failed to link plan' }, 500);
          }
        }

        // POST /api/discussions/:id/link-task - Link a kanban task to discussion
        const linkTaskMatch = url.match(/^\/api\/discussions\/([^/]+)\/link-task$/);
        if (req.method === 'POST' && linkTaskMatch) {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            const sessionId = linkTaskMatch[1];
            const body = await parseBody(req);
            const taskId = body.taskId as string;

            if (!taskId) {
              return sendJSON(res, { error: 'taskId is required' }, 400);
            }

            // Get current kanban_task_ids
            const session = db.prepare(`
              SELECT kanban_task_ids_json FROM DiscussionSession WHERE id = ?
            `).get(sessionId) as { kanban_task_ids_json: string } | undefined;

            if (!session) {
              return sendJSON(res, { error: 'Discussion not found' }, 404);
            }

            const taskIds: string[] = JSON.parse(session.kanban_task_ids_json || '[]');
            if (!taskIds.includes(taskId)) {
              taskIds.push(taskId);
            }

            // Update discussion with new kanban_task_ids
            db.prepare(`
              UPDATE DiscussionSession
              SET kanban_task_ids_json = ?, updated_at = datetime('now')
              WHERE id = ?
            `).run(JSON.stringify(taskIds), sessionId);

            console.log(`[DiscussionDB] Linked task ${taskId} to discussion ${sessionId}`);
            return sendJSON(res, {
              success: true,
              sessionId,
              taskId,
              totalTasks: taskIds.length,
            });
          } catch (error) {
            console.error('[DiscussionDB] Link task error:', error);
            return sendJSON(res, { error: 'Failed to link task' }, 500);
          }
        }

        // GET /api/discussions/:id/workflow - Get complete workflow chain
        const workflowMatch = url.match(/^\/api\/discussions\/([^/]+)\/workflow$/);
        if (req.method === 'GET' && workflowMatch) {
          const db = getDbConnection();
          if (!db) {
            return sendJSON(res, { error: 'Database not connected' }, 500);
          }

          try {
            const sessionId = workflowMatch[1];

            const session = db.prepare(`
              SELECT id, topic, status, plan_ids_json, kanban_task_ids_json,
                     conclusion, completed_at
              FROM DiscussionSession WHERE id = ?
            `).get(sessionId) as Record<string, unknown> | undefined;

            if (!session) {
              return sendJSON(res, { error: 'Discussion not found' }, 404);
            }

            const planIds = JSON.parse((session.plan_ids_json as string) || '[]');
            const taskIds = JSON.parse((session.kanban_task_ids_json as string) || '[]');

            return sendJSON(res, {
              discussion: {
                id: session.id,
                topic: session.topic,
                status: session.status,
                conclusion: session.conclusion,
                completedAt: session.completed_at,
              },
              linkedPlans: planIds,
              linkedTasks: taskIds,
              workflow: {
                hasPlans: planIds.length > 0,
                hasTasks: taskIds.length > 0,
                isComplete: session.status === 'completed' && planIds.length > 0,
              },
            });
          } catch (error) {
            console.error('[DiscussionDB] Workflow error:', error);
            return sendJSON(res, { error: 'Failed to get workflow' }, 500);
          }
        }

        next();
      });
    },
  };
}

export default discussionDbPlugin;
