/**
 * Vite Tasks Unified Plugin - Task Master + Kanban 통합 API
 *
 * 통합 엔드포인트: /api/v2/tasks
 * 기존 API와의 호환성 유지
 *
 * @created 2026-01-15
 * @discussion session-mkf6i7ec-facm34b4z
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';
import path from 'path';

// ============ Types ============

interface UnifiedTaskRecord {
  id: string;
  ai: string;
  title: string;
  prompt: string;
  response: string;
  error: string;
  status: string;
  priority: string;
  workspace: string;
  assignedAIs?: string;
  dependencies?: string;
  executionMode?: string;
  metadata?: string;
  tags?: string;
  parentId?: string;
  projectId?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  updatedAt?: string;
}

interface TaskFilter {
  status?: string;
  ai?: string;
  workspace?: string;
  search?: string;
  projectId?: string;
  limit?: number;
  offset?: number;
}

// ============ Database Setup ============

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (!db) {
    db = getDB();
    db.pragma('journal_mode = WAL');

    // Ensure unified task columns exist
    const tableInfo = db.prepare("PRAGMA table_info('Task')").all() as any[];
    const columns = tableInfo.map((c: any) => c.name);

    const newColumns = [
      { name: 'assignedAIs', type: 'TEXT' },
      { name: 'dependencies', type: 'TEXT' },
      { name: 'executionMode', type: 'TEXT' },
      { name: 'parentId', type: 'TEXT' },
      { name: 'projectId', type: 'TEXT' },
      { name: 'tags', type: 'TEXT' },
      { name: 'startedAt', type: 'TEXT' },
    ];

    for (const col of newColumns) {
      if (!columns.includes(col.name)) {
        try {
          db.exec(`ALTER TABLE Task ADD COLUMN ${col.name} ${col.type}`);
        } catch {
          // Column might already exist
        }
      }
    }
  }
  return db;
}

// ============ Helper Functions ============

function generateId(prefix: string = 'task'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function parseJson(str: string | null | undefined): any {
  if (!str) return undefined;
  try {
    return JSON.parse(str);
  } catch {
    return undefined;
  }
}

function toJson(val: any): string | undefined {
  if (val === undefined || val === null) return undefined;
  try {
    return JSON.stringify(val);
  } catch {
    return undefined;
  }
}

function normalizeStatus(status?: string): string {
  if (!status) return 'pending';
  const normalized = status.toLowerCase().replace(/-/g, '_');

  const statusMap: Record<string, string> = {
    'pending': 'pending',
    'in_progress': 'in_progress',
    'inprogress': 'in_progress',
    'running': 'running',
    'blocked': 'blocked',
    'completed': 'completed',
    'done': 'completed',
    'success': 'success',
    'failed': 'failed',
  };

  return statusMap[normalized] || 'pending';
}

function recordToTask(record: UnifiedTaskRecord): any {
  return {
    id: record.id,
    title: record.title,
    description: record.prompt,
    status: record.status,
    progress: undefined,
    assignedTo: record.ai,
    assignedAIs: parseJson(record.assignedAIs),
    executionMode: record.executionMode,
    result: record.response,
    error: record.error,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    priority: record.priority,
    workspace: record.workspace,
    tags: parseJson(record.tags),
    parentId: record.parentId,
    dependencies: parseJson(record.dependencies),
    projectId: record.projectId,
    metadata: parseJson(record.metadata),
    source: 'unified',
  };
}

// ============ API Handlers ============

async function handleGetTasks(url: URL): Promise<any> {
  const db = getDb();
  const filter: TaskFilter = {
    status: url.searchParams.get('status') || undefined,
    ai: url.searchParams.get('ai') || undefined,
    workspace: url.searchParams.get('workspace') || undefined,
    search: url.searchParams.get('search') || undefined,
    projectId: url.searchParams.get('projectId') || undefined,
    limit: parseInt(url.searchParams.get('limit') || '100'),
    offset: parseInt(url.searchParams.get('offset') || '0'),
  };

  let query = 'SELECT * FROM Task WHERE 1=1';
  const params: any[] = [];

  if (filter.status) {
    const statuses = filter.status.split(',').map(s => normalizeStatus(s.trim()));
    query += ` AND status IN (${statuses.map(() => '?').join(',')})`;
    params.push(...statuses);
  }

  if (filter.ai) {
    const ais = filter.ai.split(',').map(a => a.trim());
    query += ` AND ai IN (${ais.map(() => '?').join(',')})`;
    params.push(...ais);
  }

  if (filter.workspace && filter.workspace !== 'all') {
    query += ' AND workspace = ?';
    params.push(filter.workspace);
  }

  if (filter.projectId) {
    query += ' AND projectId = ?';
    params.push(filter.projectId);
  }

  if (filter.search) {
    query += ' AND (title LIKE ? OR prompt LIKE ?)';
    const searchPattern = `%${filter.search}%`;
    params.push(searchPattern, searchPattern);
  }

  query += ' ORDER BY createdAt DESC';
  query += ` LIMIT ? OFFSET ?`;
  params.push(filter.limit, filter.offset);

  const records = db.prepare(query).all(...params) as UnifiedTaskRecord[];
  const tasks = records.map(recordToTask);

  // Get total count
  let countQuery = 'SELECT COUNT(*) as count FROM Task WHERE 1=1';
  const countParams: any[] = [];

  if (filter.workspace && filter.workspace !== 'all') {
    countQuery += ' AND workspace = ?';
    countParams.push(filter.workspace);
  }

  const countResult = db.prepare(countQuery).get(...countParams) as { count: number };

  return {
    success: true,
    tasks,
    total: countResult.count,
    limit: filter.limit,
    offset: filter.offset,
  };
}

async function handleGetTask(id: string): Promise<any> {
  const db = getDb();
  const record = db.prepare('SELECT * FROM Task WHERE id = ?').get(id) as UnifiedTaskRecord | undefined;

  if (!record) {
    return { success: false, error: 'Task not found' };
  }

  return {
    success: true,
    task: recordToTask(record),
  };
}

async function handleCreateTask(body: any): Promise<any> {
  const db = getDb();
  const id = body.id || generateId();
  const now = new Date().toISOString();

  const record: UnifiedTaskRecord = {
    id,
    ai: body.assignedTo || body.ai || 'claude-code',
    title: body.title || '',
    prompt: body.description || body.prompt || '',
    response: body.result || '',
    error: body.error || '',
    status: normalizeStatus(body.status),
    priority: body.priority || 'medium',
    workspace: body.workspace || 'NCO-Dashboard',
    assignedAIs: toJson(body.assignedAIs),
    dependencies: toJson(body.dependencies),
    executionMode: body.executionMode,
    metadata: toJson(body.metadata),
    tags: toJson(body.tags),
    parentId: body.parentId,
    projectId: body.projectId,
    createdAt: now,
    updatedAt: now,
  };

  const stmt = db.prepare(`
    INSERT INTO Task (
      id, ai, title, prompt, response, error, status, priority, workspace,
      assignedAIs, dependencies, executionMode, metadata, tags, parentId, projectId,
      createdAt, updatedAt
    ) VALUES (
      @id, @ai, @title, @prompt, @response, @error, @status, @priority, @workspace,
      @assignedAIs, @dependencies, @executionMode, @metadata, @tags, @parentId, @projectId,
      @createdAt, @updatedAt
    )
  `);

  stmt.run(record);

  return {
    success: true,
    task: recordToTask(record),
  };
}

async function handleUpdateTask(id: string, body: any): Promise<any> {
  const db = getDb();

  // Get current record
  const current = db.prepare('SELECT * FROM Task WHERE id = ?').get(id) as UnifiedTaskRecord | undefined;
  if (!current) {
    return { success: false, error: 'Task not found' };
  }

  const updates: string[] = [];
  const params: any = { id };

  if (body.title !== undefined) {
    updates.push('title = @title');
    params.title = body.title;
  }
  if (body.description !== undefined) {
    updates.push('prompt = @prompt');
    params.prompt = body.description;
  }
  if (body.status !== undefined) {
    updates.push('status = @status');
    params.status = normalizeStatus(body.status);
  }
  if (body.assignedTo !== undefined) {
    updates.push('ai = @ai');
    params.ai = body.assignedTo;
  }
  if (body.assignedAIs !== undefined) {
    updates.push('assignedAIs = @assignedAIs');
    params.assignedAIs = toJson(body.assignedAIs);
  }
  if (body.result !== undefined) {
    updates.push('response = @response');
    params.response = body.result;
  }
  if (body.error !== undefined) {
    updates.push('error = @error');
    params.error = body.error;
  }
  if (body.priority !== undefined) {
    updates.push('priority = @priority');
    params.priority = body.priority;
  }
  if (body.tags !== undefined) {
    updates.push('tags = @tags');
    params.tags = toJson(body.tags);
  }
  if (body.dependencies !== undefined) {
    updates.push('dependencies = @dependencies');
    params.dependencies = toJson(body.dependencies);
  }
  if (body.executionMode !== undefined) {
    updates.push('executionMode = @executionMode');
    params.executionMode = body.executionMode;
  }
  if (body.metadata !== undefined) {
    updates.push('metadata = @metadata');
    params.metadata = toJson(body.metadata);
  }
  if (body.startedAt !== undefined) {
    updates.push('startedAt = @startedAt');
    params.startedAt = body.startedAt;
  }
  if (body.completedAt !== undefined) {
    updates.push('completedAt = @completedAt');
    params.completedAt = body.completedAt;
  }

  updates.push('updatedAt = @updatedAt');
  params.updatedAt = new Date().toISOString();

  if (updates.length === 0) {
    return { success: true, task: recordToTask(current) };
  }

  const stmt = db.prepare(`UPDATE Task SET ${updates.join(', ')} WHERE id = @id`);
  stmt.run(params);

  const updated = db.prepare('SELECT * FROM Task WHERE id = ?').get(id) as UnifiedTaskRecord;
  return {
    success: true,
    task: recordToTask(updated),
  };
}

async function handleDeleteTask(id: string): Promise<any> {
  const db = getDb();
  const result = db.prepare('DELETE FROM Task WHERE id = ?').run(id);

  if (result.changes === 0) {
    return { success: false, error: 'Task not found' };
  }

  return { success: true };
}

async function handleStatusChange(id: string, body: any): Promise<any> {
  const newStatus = normalizeStatus(body.status);
  const updates: any = { status: newStatus };

  if (newStatus === 'running' || newStatus === 'in_progress') {
    updates.startedAt = new Date().toISOString();
  }
  if (newStatus === 'completed' || newStatus === 'success') {
    updates.completedAt = new Date().toISOString();
  }
  if (body.clearError) {
    updates.error = '';
  }

  return handleUpdateTask(id, updates);
}

async function handleBulkOperation(body: any): Promise<any> {
  const db = getDb();
  const { action, taskIds, filter: filterOpts } = body;

  let ids = taskIds || [];

  // If filter provided, get matching task IDs
  if (!taskIds && filterOpts) {
    let query = 'SELECT id FROM Task WHERE 1=1';
    const params: any[] = [];

    if (filterOpts.status?.length) {
      query += ` AND status IN (${filterOpts.status.map(() => '?').join(',')})`;
      params.push(...filterOpts.status);
    }
    if (filterOpts.ai?.length) {
      query += ` AND ai IN (${filterOpts.ai.map(() => '?').join(',')})`;
      params.push(...filterOpts.ai);
    }
    if (filterOpts.projectId) {
      query += ' AND projectId = ?';
      params.push(filterOpts.projectId);
    }

    const records = db.prepare(query).all(...params) as { id: string }[];
    ids = records.map(r => r.id);
  }

  if (ids.length === 0) {
    return { success: true, affected: 0 };
  }

  let affected = 0;

  switch (action) {
    case 'archive':
      const archiveStmt = db.prepare('UPDATE Task SET status = ? WHERE id = ?');
      ids.forEach((id: string) => {
        archiveStmt.run('completed', id);
        affected++;
      });
      break;

    case 'acknowledge':
      const ackStmt = db.prepare('UPDATE Task SET error = ? WHERE id = ?');
      ids.forEach((id: string) => {
        ackStmt.run('', id);
        affected++;
      });
      break;

    case 'cancel':
      const cancelStmt = db.prepare('UPDATE Task SET status = ? WHERE id = ?');
      ids.forEach((id: string) => {
        cancelStmt.run('blocked', id);
        affected++;
      });
      break;

    case 'delete':
      const deleteStmt = db.prepare('DELETE FROM Task WHERE id = ?');
      ids.forEach((id: string) => {
        deleteStmt.run(id);
        affected++;
      });
      break;

    default:
      return { success: false, error: `Unknown action: ${action}` };
  }

  return { success: true, affected };
}

async function handleSummary(url: URL): Promise<any> {
  const db = getDb();
  const workspace = url.searchParams.get('workspace');

  let query = 'SELECT status, COUNT(*) as count FROM Task';
  const params: any[] = [];

  if (workspace && workspace !== 'all') {
    query += ' WHERE workspace = ?';
    params.push(workspace);
  }

  query += ' GROUP BY status';

  const records = db.prepare(query).all(...params) as { status: string; count: number }[];

  const summary: Record<string, number> = {
    total: 0,
    pending: 0,
    in_progress: 0,
    running: 0,
    blocked: 0,
    completed: 0,
    failed: 0,
  };

  records.forEach(r => {
    summary[r.status] = r.count;
    summary.total += r.count;
  });

  return { success: true, summary };
}

// ============ Request Handler ============

async function handleRequest(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL
): Promise<boolean> {
  const method = req.method || 'GET';
  const pathname = url.pathname;

  // Only handle /api/v2/tasks routes
  if (!pathname.startsWith('/api/v2/tasks')) {
    return false;
  }

  res.setHeader('Content-Type', 'application/json');

  try {
    // Parse body for POST/PUT/PATCH
    let body: any = {};
    if (['POST', 'PUT', 'PATCH'].includes(method)) {
      body = await new Promise((resolve) => {
        let data = '';
        req.on('data', chunk => data += chunk);
        req.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve({});
          }
        });
      });
    }

    let result: any;

    // Route handling
    if (pathname === '/api/v2/tasks') {
      if (method === 'GET') {
        result = await handleGetTasks(url);
      } else if (method === 'POST') {
        result = await handleCreateTask(body);
      }
    }
    else if (pathname === '/api/v2/tasks/summary') {
      result = await handleSummary(url);
    }
    else if (pathname === '/api/v2/tasks/stats') {
      // Alias for summary with stats-friendly format
      const summary = await handleSummary(url);
      result = {
        success: true,
        total: summary.total || 0,
        byStatus: {
          pending: summary.pending || 0,
          in_progress: summary.in_progress || 0,
          running: summary.running || 0,
          blocked: summary.blocked || 0,
          completed: summary.completed || 0,
          failed: summary.failed || 0,
        },
        byPriority: summary.byPriority || {},
      };
    }
    else if (pathname === '/api/v2/tasks/bulk') {
      if (method === 'POST') {
        result = await handleBulkOperation(body);
      }
    }
    else if (pathname.match(/^\/api\/v2\/tasks\/[^/]+$/)) {
      const id = pathname.split('/').pop()!;
      if (method === 'GET') {
        result = await handleGetTask(id);
      } else if (method === 'PATCH') {
        result = await handleUpdateTask(id, body);
      } else if (method === 'DELETE') {
        result = await handleDeleteTask(id);
      }
    }
    else if (pathname.match(/^\/api\/v2\/tasks\/[^/]+\/status$/)) {
      const id = pathname.split('/')[4];
      if (method === 'PATCH') {
        result = await handleStatusChange(id, body);
      }
    }

    if (result) {
      res.statusCode = result.success ? 200 : 400;
      res.end(JSON.stringify(result));
      return true;
    }

    // Not found
    res.statusCode = 404;
    res.end(JSON.stringify({ success: false, error: 'Not found' }));
    return true;

  } catch (error) {
    res.statusCode = 500;
    res.end(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : 'Internal error',
    }));
    return true;
  }
}

// ============ Plugin Export ============

export default function viteTasksUnifiedPlugin(): Plugin {
  return {
    name: 'vite-tasks-unified-plugin',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', `http://${req.headers.host}`);

        if (url.pathname.startsWith('/api/v2/tasks')) {
          const handled = await handleRequest(req, res, url);
          if (handled) return;
        }

        next();
      });
    },
  };
}
