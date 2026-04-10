/**
 * vite-tasks-plugin.ts - Task List Plugin
 *
 * Provides task list from SQLite database with real-time queue data from NCO Gateway.
 * Merges historical tasks (SQLite) with active queue tasks (NCO Gateway).
 *
 * Endpoints:
 * - GET /api/tasks - Task list with filtering
 * - POST /api/tasks - Create a new task (validates workspace, forbids 'default')
 * - DELETE /api/tasks/:id - Delete a task
 * - PATCH /api/tasks/:id - General task update (result, error, etc.)
 * - PATCH /api/tasks/:id/status - Update task status (Kanban drag-and-drop)
 * - PATCH /api/tasks/:id/assign - Update task AI assignment
 * - POST /api/tasks/sync-plan - Sync task status with associated plans
 * - POST /api/tasks/cleanup-pending - Clean up pending tasks
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as path from 'path';
import * as fs from 'fs';
import { fetchNCO } from './vite-plugin-utils';

// Real-time scoring integration
import { scoreCollector } from '../src/lib/realtime-scoring';

// Plan sync: auto-update plan status when task status changes
import { updatePlanStatusFromTasks } from './vite-plan-plugin';

// Centralized DB manager (singleton) + schema migration helpers
import { getDB as getSharedDB, hasMigrationRun, markMigrationDone } from './shared/db-manager';

// Track if ANALYZE has run this session
let tasksAnalyzeDone = false;

/**
 * Run Task table migrations only if not already applied
 * Uses schema_migrations table to track applied migrations
 */
function runTaskMigrations(db: any): void {
  // Migration 1: Add assignedAIs, dependencies, executionMode columns
  if (!hasMigrationRun('tasks_v2_extra_columns')) {
    try {
      try { db.exec(`ALTER TABLE Task ADD COLUMN assignedAIs TEXT;`); } catch { /* exists */ }
      try { db.exec(`ALTER TABLE Task ADD COLUMN dependencies TEXT;`); } catch { /* exists */ }
      try { db.exec(`ALTER TABLE Task ADD COLUMN executionMode TEXT;`); } catch { /* exists */ }
      markMigrationDone('tasks_v2_extra_columns');
    } catch { /* ignore */ }
  }

  // Migration 2: Workflow linking columns (planId, sourceDiscussionId)
  if (!hasMigrationRun('tasks_v3_workflow_linking')) {
    try {
      try { db.exec(`ALTER TABLE Task ADD COLUMN planId TEXT;`); } catch { /* exists */ }
      db.exec(`CREATE INDEX IF NOT EXISTS idx_task_plan ON Task(planId);`);
      try { db.exec(`ALTER TABLE Task ADD COLUMN sourceDiscussionId TEXT;`); } catch { /* exists */ }
      db.exec(`CREATE INDEX IF NOT EXISTS idx_task_discussion ON Task(sourceDiscussionId);`);
      markMigrationDone('tasks_v3_workflow_linking');
    } catch { /* ignore */ }
  }

  // Migration 3: CLI ↔ Dashboard sync (updatedAt column)
  if (!hasMigrationRun('tasks_v4_updated_at')) {
    try {
      try { db.exec(`ALTER TABLE Task ADD COLUMN updatedAt TEXT;`); } catch { /* exists */ }
      db.exec(`CREATE INDEX IF NOT EXISTS idx_task_updated_at ON Task(updatedAt);`);
      db.exec(`UPDATE Task SET updatedAt = COALESCE(completedAt, createdAt, datetime('now')) WHERE updatedAt IS NULL;`);
      markMigrationDone('tasks_v4_updated_at');
    } catch { /* ignore */ }
  }
}

// JSON fallback path (used when SQLite is unavailable)
const TASKS_FALLBACK_PATH = path.join(process.cwd(), '.nco-workspace', 'tasks-fallback.json');

// Read tasks from JSON fallback file
function getTasksFromFallback(): any[] {
  try {
    if (fs.existsSync(TASKS_FALLBACK_PATH)) {
      const data = JSON.parse(fs.readFileSync(TASKS_FALLBACK_PATH, 'utf-8'));
      return data.tasks || [];
    }
  } catch (err) {
    console.error('[TasksPlugin] Failed to read fallback tasks:', err);
  }
  return [];
}

// Save tasks to JSON fallback file
function saveTasksToFallback(tasks: any[]): void {
  try {
    const dir = path.dirname(TASKS_FALLBACK_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(TASKS_FALLBACK_PATH, JSON.stringify({ tasks }, null, 2));
  } catch (err) {
    console.error('[TasksPlugin] Failed to save fallback tasks:', err);
  }
}

// Track if Task table schema has been initialized this session
let taskSchemaInitialized = false;

function getDB(): any {
  const db = getSharedDB();

  // Initialize Task table schema on first access (idempotent)
  if (!taskSchemaInitialized) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS Task (
        id TEXT PRIMARY KEY,
        ai TEXT,
        prompt TEXT,
        response TEXT,
        status TEXT,
        priority TEXT,
        workspace TEXT,
        title TEXT,
        createdAt TEXT,
        startedAt TEXT,
        completedAt TEXT,
        executionTime INTEGER,
        tokenCount INTEGER,
        error TEXT,
        retryCount INTEGER,
        metadata TEXT,
        tags TEXT,
        assignedAIs TEXT,
        dependencies TEXT,
        executionMode TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_task_status ON Task(status);
      CREATE INDEX IF NOT EXISTS idx_task_ai ON Task(ai);
      CREATE INDEX IF NOT EXISTS idx_task_workspace ON Task(workspace);
      CREATE INDEX IF NOT EXISTS idx_task_created_at ON Task(createdAt);
      CREATE INDEX IF NOT EXISTS idx_task_workspace_created ON Task(workspace, createdAt DESC);
      CREATE INDEX IF NOT EXISTS idx_task_status_workspace ON Task(status, workspace);
    `);

    if (!tasksAnalyzeDone) {
      db.exec('ANALYZE Task;');
      tasksAnalyzeDone = true;
    }

    runTaskMigrations(db);
    taskSchemaInitialized = true;
    console.log('[TasksPlugin] Task schema initialized via shared DB manager');
  }

  return db;
}

interface TaskFilters {
  ai?: string;
  status?: string;
  workspace?: string;
  search?: string;
  planId?: string;
  limit?: number;
  offset?: number;
}

/**
 * Get tasks from SQLite database merged with JSON fallback
 * This ensures tasks created via plan-plugin are visible even if SQLite failed during creation
 */
function getTasksFromDB(filters: TaskFilters): { tasks: any[]; total: number; returned: number } {
  let sqliteTasks: any[] = [];
  let sqliteTotal = 0;
  let useFallbackOnly = false;

  // Try to get tasks from SQLite
  try {
    const database = getDB();
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters.ai) {
      conditions.push('ai = ?');
      params.push(filters.ai);
    }

    if (filters.status) {
      conditions.push('status = ?');
      params.push(filters.status);
    }

    if (filters.workspace) {
      conditions.push('workspace = ?');
      params.push(filters.workspace);
    }

    if (filters.planId) {
      conditions.push('planId = ?');
      params.push(filters.planId);
    }

    if (filters.search) {
      conditions.push('(title LIKE ? OR prompt LIKE ? OR id LIKE ?)');
      const searchPattern = `%${filters.search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countStmt = database.prepare(`SELECT COUNT(*) as total FROM Task ${whereClause}`);
    const countResult = countStmt.get(...params) as { total: number };
    sqliteTotal = countResult.total;

    // Get tasks with limit/offset (we'll merge with fallback, so get more if needed)
    const limit = filters.limit || 50;
    const offset = filters.offset || 0;

    // 🔥 OPTIMIZATION: Completely exclude response field from list queries
    // Response can be 100MB+, LENGTH() still reads full blob. Exclude entirely.
    const taskStmt = database.prepare(`
      SELECT
        id,
        ai,
        ai as assignedTo,
        SUBSTR(prompt, 1, 500) as prompt,
        NULL as response,
        status,
        priority,
        workspace,
        workspace as workspace_id,
        title,
        title as task_name,
        createdAt as created_at,
        startedAt as started_at,
        completedAt as completed_at,
        executionTime as duration_ms,
        tokenCount as token_count,
        SUBSTR(error, 1, 500) as error,
        retryCount as retry_count,
        metadata,
        tags,
        NULL as assignedAIs,
        NULL as dependencies,
        executionMode,
        planId,
        sourceDiscussionId
      FROM Task
      ${whereClause}
      ORDER BY createdAt ${filters.planId ? 'ASC' : 'DESC'}
      LIMIT ? OFFSET ?
    `);

    sqliteTasks = taskStmt.all(...params, limit, offset) as any[];
  } catch (err) {
    console.warn('[TasksPlugin] SQLite query failed, using fallback only:', (err as Error).message);
    useFallbackOnly = true;
  }

  // Get tasks from JSON fallback
  const fallbackTasks = getTasksFromFallback();

  // Filter fallback tasks if filters are provided
  let filteredFallback = fallbackTasks;
  if (filters.ai) {
    filteredFallback = filteredFallback.filter(t => t.ai === filters.ai);
  }
  if (filters.status) {
    filteredFallback = filteredFallback.filter(t => t.status === filters.status);
  }
  if (filters.workspace) {
    filteredFallback = filteredFallback.filter(t => t.workspace === filters.workspace);
  }
  if (filters.planId) {
    filteredFallback = filteredFallback.filter(t => t.planId === filters.planId);
  }
  if (filters.search) {
    const searchLower = filters.search.toLowerCase();
    filteredFallback = filteredFallback.filter(t =>
      (t.title && t.title.toLowerCase().includes(searchLower)) ||
      (t.prompt && t.prompt.toLowerCase().includes(searchLower)) ||
      (t.id && t.id.toLowerCase().includes(searchLower))
    );
  }

  // Normalize fallback task fields to match SQLite format
  const normalizedFallback = filteredFallback.map(task => ({
    ...task,
    assignedTo: task.ai,
    workspace_id: task.workspace,
    task_name: task.title,
    created_at: task.createdAt,
    started_at: task.startedAt,
    completed_at: task.completedAt,
    duration_ms: task.executionTime,
    token_count: task.tokenCount,
    retry_count: task.retryCount,
  }));

  // Merge SQLite and fallback tasks, removing duplicates (SQLite takes precedence)
  const sqliteIds = new Set(sqliteTasks.map(t => t.id));
  const uniqueFallbackTasks = normalizedFallback.filter(t => !sqliteIds.has(t.id));

  // Combine and sort: ASC for plan tasks (preserve plan order), DESC otherwise (newest first)
  const sortDirection = filters.planId ? 1 : -1;
  const allTasks = [...sqliteTasks, ...uniqueFallbackTasks].sort((a, b) => {
    const dateA = new Date(a.created_at || a.createdAt || 0).getTime();
    const dateB = new Date(b.created_at || b.createdAt || 0).getTime();
    return (dateA - dateB) * sortDirection;
  });

  // Apply pagination to combined results
  const limit = filters.limit || 50;
  const offset = filters.offset || 0;
  const paginatedTasks = allTasks.slice(offset, offset + limit);

  // Process JSON fields
  const processedTasks = paginatedTasks.map(task => {
    try {
      if (task.metadata && typeof task.metadata === 'string') {
        task.metadata = JSON.parse(task.metadata);
      }
    } catch (e) {
      // Keep as string if JSON parse fails
    }
    try {
      if (task.tags && typeof task.tags === 'string') {
        task.tags = JSON.parse(task.tags);
      }
    } catch (e) {
      // Keep as string if JSON parse fails
    }
    try {
      if (task.assignedAIs && typeof task.assignedAIs === 'string') {
        task.assignedAIs = JSON.parse(task.assignedAIs);
      }
    } catch (e) {
      // Keep as string if JSON parse fails
    }
    try {
      if (task.dependencies && typeof task.dependencies === 'string') {
        task.dependencies = JSON.parse(task.dependencies);
      }
    } catch (e) {
      // Keep as string if JSON parse fails
    }
    return task;
  });

  const total = sqliteTotal + uniqueFallbackTasks.length;

  return {
    tasks: processedTasks,
    total,
    returned: processedTasks.length,
  };
}

/**
 * Delete a task from SQLite database (and fallback)
 */
function deleteTaskFromDB(taskId: string): boolean {
  let sqliteDeleted = false;
  let fallbackDeleted = false;

  // Try SQLite first
  try {
    const database = getDB();
    const stmt = database.prepare('DELETE FROM Task WHERE id = ?');
    const result = stmt.run(taskId);
    sqliteDeleted = result.changes > 0;
  } catch (err) {
    console.warn('[TasksPlugin] SQLite delete failed:', (err as Error).message);
  }

  // Also delete from fallback
  try {
    const fallbackTasks = getTasksFromFallback();
    const originalLength = fallbackTasks.length;
    const filteredTasks = fallbackTasks.filter(t => t.id !== taskId);
    if (filteredTasks.length < originalLength) {
      saveTasksToFallback(filteredTasks);
      fallbackDeleted = true;
    }
  } catch (err) {
    console.warn('[TasksPlugin] Fallback delete failed:', (err as Error).message);
  }

  return sqliteDeleted || fallbackDeleted;
}

/**
 * Clean up pending/queued tasks
 */
function cleanupPendingTasks(): number {
  const database = getDB();
  const stmt = database.prepare("DELETE FROM Task WHERE status IN ('pending', 'queued')");
  const result = stmt.run();
  return result.changes;
}

function normalizeStatus(status?: string): string {
  return (status || '').toLowerCase();
}

function updateTaskStatusInDB(taskId: string, status: string, response?: string, error?: string, completedAt?: string): void {
  // Try SQLite first
  try {
    const database = getDB();
    const stmt = database.prepare(`
      UPDATE Task
      SET status = ?,
          response = COALESCE(?, response),
          error = COALESCE(?, error),
          completedAt = COALESCE(?, completedAt)
      WHERE id = ?
    `);
    const responseValue = response === undefined ? null : response;
    const errorValue = error === undefined ? null : error;
    const completedAtValue = completedAt === undefined ? null : completedAt;
    stmt.run(status, responseValue, errorValue, completedAtValue, taskId);
  } catch (err) {
    console.warn('[TasksPlugin] SQLite status update failed:', (err as Error).message);
  }

  // Also update in fallback
  try {
    const fallbackTasks = getTasksFromFallback();
    const taskIndex = fallbackTasks.findIndex(t => t.id === taskId);
    if (taskIndex !== -1) {
      fallbackTasks[taskIndex].status = status;
      if (response !== undefined) fallbackTasks[taskIndex].response = response;
      if (error !== undefined) fallbackTasks[taskIndex].error = error;
      if (completedAt !== undefined) fallbackTasks[taskIndex].completedAt = completedAt;
      saveTasksToFallback(fallbackTasks);
    }
  } catch (err) {
    console.warn('[TasksPlugin] Fallback status update failed:', (err as Error).message);
  }
}

/**
 * Get Plan's taskIds from plans.json
 * Plans store task associations in their taskIds array
 */
function getPlanTaskIds(planId: string): string[] {
  try {
    const plansPath = path.join(process.cwd(), '.nco-workspace', 'plans.json');
    if (fs.existsSync(plansPath)) {
      const plansStore = JSON.parse(fs.readFileSync(plansPath, 'utf-8'));
      const plan = plansStore.plans?.find((p: any) => p.id === planId);
      if (plan?.taskIds && Array.isArray(plan.taskIds)) {
        return plan.taskIds;
      }
    }
  } catch (err) {
    console.warn('[TasksPlugin] Failed to get plan taskIds:', (err as Error).message);
  }
  return [];
}

/**
 * Get task status statistics for a specific plan
 * Returns counts of pending, in_progress, completed, blocked tasks
 *
 * Strategy:
 * 1. First, get taskIds from Plan's taskIds array (source of truth)
 * 2. Also check Task table for planId matches (for newer tasks)
 * 3. Also check fallback tasks
 */
function getTaskStatsForPlan(planId: string): {
  total: number;
  pending: number;
  in_progress: number;
  completed: number;
  blocked: number;
  executionRate: number;
} {
  let stats = { total: 0, pending: 0, in_progress: 0, completed: 0, blocked: 0, executionRate: 0 };
  const countedTaskIds = new Set<string>();

  // Helper to count status
  const countStatus = (status: string | undefined) => {
    const s = status?.toLowerCase() || 'pending';
    if (s === 'pending') stats.pending++;
    else if (s === 'in_progress' || s === 'running') stats.in_progress++;
    else if (s === 'completed' || s === 'done' || s === 'success') stats.completed++;
    else if (s === 'blocked' || s === 'failed') stats.blocked++;
    else stats.pending++; // Default to pending
    stats.total++;
  };

  // 1. Get taskIds from Plan's taskIds array
  const planTaskIds = getPlanTaskIds(planId);

  // 2. Query tasks by ID from Plan's taskIds
  if (planTaskIds.length > 0) {
    try {
      const database = getDB();
      // Batch query for tasks by their IDs
      const placeholders = planTaskIds.map(() => '?').join(',');
      const stmt = database.prepare(`
        SELECT id, status FROM Task WHERE id IN (${placeholders})
      `);
      const tasks = stmt.all(...planTaskIds) as { id: string; status: string }[];

      // Count found tasks
      const foundIds = new Set(tasks.map(t => t.id));
      tasks.forEach(t => {
        countStatus(t.status);
        countedTaskIds.add(t.id);
      });

      // Skip taskIds not found in DB — they are stale/phantom references
      // Only count tasks that actually exist in the database
    } catch (err) {
      // DB query failed — do not count phantom taskIds as pending
      console.warn('[TasksPlugin] Failed to query tasks by IDs:', (err as Error).message);
    }
  }

  // 3. Also check Task table for planId matches (for newer tasks)
  // Check both the planId column AND metadata JSON for planId (some older tasks only have it in metadata)
  try {
    const database = getDB();
    const stmt = database.prepare(`
      SELECT id, status FROM Task
      WHERE planId = ? OR json_extract(metadata, '$.planId') = ?
    `);
    const tasks = stmt.all(planId, planId) as { id: string; status: string }[];
    tasks.forEach(t => {
      if (!countedTaskIds.has(t.id)) {
        countStatus(t.status);
        countedTaskIds.add(t.id);
      }
    });
  } catch (err) {
    console.warn('[TasksPlugin] Failed to query Task table by planId:', (err as Error).message);
  }

  // 4. Check fallback tasks
  try {
    const fallbackTasks = getTasksFromFallback();
    // Match by planId or by ID in planTaskIds
    fallbackTasks.forEach(t => {
      if (!countedTaskIds.has(t.id)) {
        if (t.planId === planId || planTaskIds.includes(t.id)) {
          countStatus(t.status);
          countedTaskIds.add(t.id);
        }
      }
    });
  } catch (err) {
    // Ignore fallback errors
  }

  // Calculate execution rate
  stats.executionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  return stats;
}

/**
 * Get task stats for multiple plans at once (batch operation)
 */
function getTaskStatsForPlans(planIds: string[]): Record<string, ReturnType<typeof getTaskStatsForPlan>> {
  const result: Record<string, ReturnType<typeof getTaskStatsForPlan>> = {};

  // Initialize all with zeros
  for (const planId of planIds) {
    result[planId] = { total: 0, pending: 0, in_progress: 0, completed: 0, blocked: 0, executionRate: 0 };
  }

  if (planIds.length === 0) return result;

  try {
    const database = getDB();
    const placeholders = planIds.map(() => '?').join(',');
    const stmt = database.prepare(`
      SELECT
        COALESCE(planId, json_extract(metadata, '$.planId')) as effectivePlanId,
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status IN ('in_progress', 'running') THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status IN ('completed', 'done', 'success') THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status IN ('blocked', 'failed') THEN 1 ELSE 0 END) as blocked
      FROM Task
      WHERE planId IN (${placeholders})
         OR json_extract(metadata, '$.planId') IN (${placeholders})
      GROUP BY effectivePlanId
    `);
    const rows = stmt.all(...planIds, ...planIds) as any[];
    for (const row of rows) {
      result[row.effectivePlanId] = {
        total: row.total || 0,
        pending: row.pending || 0,
        in_progress: row.in_progress || 0,
        completed: row.completed || 0,
        blocked: row.blocked || 0,
        executionRate: row.total > 0 ? Math.round((row.completed / row.total) * 100) : 0,
      };
    }
  } catch (err) {
    console.warn('[TasksPlugin] Failed to get batch task stats:', (err as Error).message);
  }

  return result;
}

export function tasksPlugin(): Plugin {
  return {
    name: 'vite-tasks-plugin',
    configureServer(server: ViteDevServer) {
      /**
       * GET /api/tasks/stats/:planId
       * Returns task status statistics for a specific plan
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        const statsMatch = reqUrl.match(/^\/api\/tasks\/stats\/([^?]+)/);

        if (!statsMatch || req.method !== 'GET') {
          return next();
        }

        const planId = decodeURIComponent(statsMatch[1]);

        try {
          const stats = getTaskStatsForPlan(planId);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, planId, stats }));
        } catch (error) {
          console.error('[TasksPlugin] Stats error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ success: false, error: 'Failed to get task stats' }));
        }
      });

      /**
       * POST /api/tasks/stats/batch
       * Returns task stats for multiple plans at once
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';

        if (reqUrl !== '/api/tasks/stats/batch' || req.method !== 'POST') {
          return next();
        }

        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          try {
            const { planIds } = JSON.parse(body);
            if (!Array.isArray(planIds)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'planIds must be an array' }));
              return;
            }

            const stats = getTaskStatsForPlans(planIds);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, stats }));
          } catch (error) {
            console.error('[TasksPlugin] Batch stats error:', error);
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Failed to get batch task stats' }));
          }
        });
      });

      /**
       * GET /api/tasks
       * Returns task list from SQLite database merged with NCO Gateway queue
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';

        // Only handle /api/tasks (not /api/tasks/:id or /api/tasks/stats)
        if (!reqUrl.startsWith('/api/tasks') || reqUrl.match(/\/api\/tasks\/[^?]/)) {
          return next();
        }

        if (req.method !== 'GET') return next();

        try {
          const perfStart = Date.now();

          // Parse query parameters
          const url = new URL(reqUrl, 'http://localhost');
          const filters: TaskFilters = {
            ai: url.searchParams.get('ai') || undefined,
            status: url.searchParams.get('status') || undefined,
            workspace: url.searchParams.get('workspace') || undefined,
            planId: url.searchParams.get('planId') || undefined,
            search: url.searchParams.get('search') || undefined,
            limit: parseInt(url.searchParams.get('limit') || '50', 10),
            offset: parseInt(url.searchParams.get('offset') || '0', 10),
          };

          // Get tasks from SQLite (fallback to NCO-only when DB is not initialized)
          let sqliteResult: { tasks: any[]; total: number; returned: number } = { tasks: [], total: 0, returned: 0 };
          try {
            const sqliteStart = Date.now();
            sqliteResult = getTasksFromDB(filters);
            console.log(`[TasksPlugin] SQLite query: ${Date.now() - sqliteStart}ms, ${sqliteResult.tasks.length} tasks`);
          } catch (error) {
            console.warn('[TasksPlugin] SQLite task table unavailable, falling back to NCO only:', error);
          }

          // Also check JSON fallback file from vite-plan-plugin
          try {
            const fallbackPath = path.join(process.cwd(), '.nco-workspace', 'tasks-fallback.json');
            if (fs.existsSync(fallbackPath)) {
              const fallbackStore = JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
              if (fallbackStore?.tasks?.length) {
                const sqliteIds = new Set(sqliteResult.tasks.map(t => t.id));
                const fallbackTasks = fallbackStore.tasks
                  .filter((t: any) => !sqliteIds.has(t.id))
                  .map((t: any) => ({
                    ...t,
                    assignedTo: t.ai,
                    source: 'fallback', // Mark fallback tasks to skip NCO verification
                  }));
                sqliteResult.tasks = [...fallbackTasks, ...sqliteResult.tasks];
                sqliteResult.total += fallbackTasks.length;
                console.log(`[TasksPlugin] Merged ${fallbackTasks.length} tasks from JSON fallback`);
              }
            }
          } catch (fallbackErr) {
            // Fallback file doesn't exist or is invalid, ignore
          }

          // 🔥 PERFORMANCE FIX: Skip NCO Gateway by default (causes 50s+ delays)
          // NCO Gateway is slow and unreliable - SQLite is the source of truth
          // Use ?sync=true to force NCO Gateway sync (for debugging only)
          let activeQueueTasks: any[] = [];
          const sqliteTaskMap = new Map(sqliteResult.tasks.map(t => [t.id, t]));
          const forceSync = url.searchParams.get('sync') === 'true';

          if (forceSync) {
            try {
              const ncoListStart = Date.now();
              // Use very short timeout (500ms) to fail fast
              const ncoResult = await fetchNCO<{ tasks: any[] }>('/api/tasks?limit=100', {}, 500);
              console.log(`[TasksPlugin] NCO list: ${Date.now() - ncoListStart}ms`);
              if (ncoResult?.tasks) {
                activeQueueTasks = ncoResult.tasks.map(ncoTask => {
                  const sqliteTask = sqliteTaskMap.get(ncoTask.id);
                  return {
                    ...ncoTask,
                    workspace: ncoTask.workspace || sqliteTask?.workspace || 'NCO-Dashboard',
                    workspace_id: ncoTask.workspace_id || sqliteTask?.workspace_id || sqliteTask?.workspace || 'NCO-Dashboard',
                    title: ncoTask.task_name || ncoTask.title || sqliteTask?.title || sqliteTask?.task_name,
                    task_name: ncoTask.task_name || ncoTask.title || sqliteTask?.title || sqliteTask?.task_name,
                  };
                }).filter(t => !sqliteTaskMap.has(t.id));
              }
            } catch {
              // NCO Gateway unavailable, continue with SQLite only
            }
          }

          const activeStatusSet = new Set(['pending', 'queued', 'running', 'in_progress']);
          const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
          const activeSqliteTasks = sqliteResult.tasks
            .filter((task) =>
              activeStatusSet.has(normalizeStatus(task.status)) &&
              task.source !== 'fallback' &&
              uuidRegex.test(String(task.id || ''))
            )
            .slice(0, 20);
          const statusUpdates = new Map<string, { status: string; response?: string; error?: string; completedAt?: string }>();

          // 🔥 PERFORMANCE FIX: Skip sync by default (causes 50s+ delays)
          // Only sync when explicitly requested with ?sync=true
          const skipSync = !forceSync;
          if (activeSqliteTasks.length && !skipSync) {
            const syncStart = Date.now();
            console.log(`[TasksPlugin] Syncing ${activeSqliteTasks.length} active tasks...`);
            await Promise.allSettled(
              activeSqliteTasks.map(async (task) => {
                const ai = task.ai || task.to || 'claude-code';
                try {
                  const ncoTask = await fetchNCO<Record<string, any>>(`/api/tasks/${task.id}?ai=${encodeURIComponent(ai)}`);
                  if (!ncoTask?.status) return;
                  const status = String(ncoTask.status);
                  if (normalizeStatus(status) === normalizeStatus(task.status)) return;
                  const completedAt = ncoTask.completedAt || (normalizeStatus(status) === 'completed' ? new Date().toISOString() : undefined);
                  updateTaskStatusInDB(task.id, status, ncoTask.response, ncoTask.error, completedAt);
                  statusUpdates.set(task.id, {
                    status,
                    response: ncoTask.response,
                    error: ncoTask.error,
                    completedAt,
                  });
                } catch (error) {
                  console.warn('[TasksPlugin] Failed to sync task status:', task.id, error);
                }
              })
            );
            console.log(`[TasksPlugin] Sync completed: ${Date.now() - syncStart}ms`);
          } else if (activeSqliteTasks.length) {
            console.log(`[TasksPlugin] Skipped sync for ${activeSqliteTasks.length} active tasks (quick mode or too many)`);
          }

          // Merge all tasks (NCO Gateway + SQLite) and sort by createdAt descending
          const mergedTasks = [...activeQueueTasks, ...sqliteResult.tasks].map((task) => {
            const update = statusUpdates.get(task.id);
            if (!update) return task;
            return {
              ...task,
              status: update.status,
              response: update.response ?? task.response,
              error: update.error ?? task.error,
              completed_at: update.completedAt ?? task.completed_at,
            };
          });

          // Sort: ASC for plan tasks (preserve plan order), DESC otherwise (newest first)
          const sortDir = filters.planId ? 1 : -1;
          mergedTasks.sort((a, b) => {
            const dateA = new Date(a.created_at || a.createdAt || 0).getTime();
            const dateB = new Date(b.created_at || b.createdAt || 0).getTime();
            return (dateA - dateB) * sortDir;
          });

          const mergedTotal = sqliteResult.total + activeQueueTasks.length;

          // WORKSPACE ISOLATION: Ensure all returned tasks have a valid workspace
          // This is a final safety net - even if enrichment failed, set default workspace
          const finalTasks = mergedTasks.slice(0, filters.limit).map(task => ({
            ...task,
            workspace: task.workspace || task.workspace_id || 'NCO-Dashboard',
            workspace_id: task.workspace_id || task.workspace || 'NCO-Dashboard',
          }));

          const totalTime = Date.now() - perfStart;
          console.log(`[TasksPlugin] Total: ${totalTime}ms, returned ${finalTasks.length}/${mergedTotal} tasks`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            tasks: finalTasks,
            total: mergedTotal,
            returned: Math.min(mergedTasks.length, filters.limit || 50),
            _perf: { ms: totalTime },
          }));
        } catch (error: any) {
          console.error('[TasksPlugin] Unhandled error in GET /api/tasks:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({
            error: 'Internal Server Error',
            details: error.message,
            stack: error.stack,
          }));
        }
      });

      // ================================================================
      // KANBAN API ENDPOINTS - Alias for /api/tasks with Kanban-specific handling
      // ================================================================

      /**
       * GET /api/kanban/tasks
       * Returns tasks formatted for Kanban board display
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/kanban/tasks') || req.method !== 'GET') {
          return next();
        }

        const perfStart = Date.now();
        try {
          // Parse query parameters
          const url = new URL(reqUrl, 'http://localhost');
          const filters: TaskFilters = {
            workspace: url.searchParams.get('workspace') || undefined,
            status: url.searchParams.get('status') || undefined,
            limit: parseInt(url.searchParams.get('limit') || '100', 10),
            offset: parseInt(url.searchParams.get('offset') || '0', 10),
          };

          // Get tasks from SQLite
          const sqliteStart = Date.now();
          let sqliteResult: { tasks: any[]; total: number; returned: number } = { tasks: [], total: 0, returned: 0 };
          try {
            sqliteResult = getTasksFromDB(filters);
            console.log(`[KanbanAPI] SQLite: ${Date.now() - sqliteStart}ms, ${sqliteResult.tasks.length} tasks`);
          } catch (error) {
            console.warn('[KanbanAPI] SQLite unavailable:', error);
          }

          // Also check JSON fallback file from vite-plan-plugin
          try {
            const fallbackPath = path.join(process.cwd(), '.nco-workspace', 'tasks-fallback.json');
            if (fs.existsSync(fallbackPath)) {
              const fallbackStore = JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
              if (fallbackStore?.tasks?.length) {
                const sqliteIds = new Set(sqliteResult.tasks.map(t => t.id));
                const fallbackTasks = fallbackStore.tasks
                  .filter((t: any) => !sqliteIds.has(t.id))
                  .map((t: any) => ({
                    ...t,
                    assignedTo: t.ai,
                    source: 'fallback', // Mark fallback tasks
                  }));
                sqliteResult.tasks = [...fallbackTasks, ...sqliteResult.tasks];
                sqliteResult.total += fallbackTasks.length;
              }
            }
          } catch (fallbackErr) {
            // Ignore fallback errors
          }

          // Transform to Kanban format
          const kanbanTasks = sqliteResult.tasks.map(task => ({
            id: task.id,
            title: task.title || task.prompt?.slice(0, 50) || 'Untitled Task',
            description: task.prompt || '',
            status: task.status || 'pending',
            priority: task.priority || 'medium',
            workspace: task.workspace || 'NCO-Dashboard',
            assignedTo: task.ai || task.assignedTo || 'claude-code',
            tags: task.tags ? (typeof task.tags === 'string' ? JSON.parse(task.tags) : task.tags) : [],
            metadata: task.metadata ? (typeof task.metadata === 'string' ? JSON.parse(task.metadata) : task.metadata) : {},
            createdAt: task.createdAt,
            updatedAt: task.completedAt || task.startedAt || task.createdAt,
            // Workflow linking fields
            planId: task.planId || null,
            sourceDiscussionId: task.sourceDiscussionId || null,
          }));

          console.log(`[KanbanAPI] Total: ${Date.now() - perfStart}ms, returned ${kanbanTasks.length}/${sqliteResult.total} tasks`);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            tasks: kanbanTasks,
            total: sqliteResult.total,
          }));
        } catch (error: any) {
          console.error('[KanbanAPI] GET error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * POST /api/kanban/tasks
       * Create a new Kanban task (SQLite with JSON fallback)
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (reqUrl !== '/api/kanban/tasks' || req.method !== 'POST') {
          return next();
        }

        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', async () => {
          try {
            const data = JSON.parse(body);
            const {
              title,
              description,
              status = 'pending',
              priority = 'medium',
              workspace = 'NCO-Dashboard',
              assignedTo = 'claude-code',
              tags = [],
              metadata = {},
              // Workflow linking fields (Discussion → Plan → Kanban)
              planId = null,
              sourceDiscussionId = null,
            } = data;

            // Validate required fields
            if (!title) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Title is required' }));
              return;
            }

            // Forbid 'default' workspace
            if (workspace === 'default') {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: "Workspace 'default' is not allowed" }));
              return;
            }

            // Generate task ID
            const taskId = `kanban_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
            const now = new Date().toISOString();

            const taskObj = {
              id: taskId,
              ai: assignedTo,
              prompt: description,
              status,
              priority,
              workspace,
              title,
              createdAt: now,
              metadata: JSON.stringify(metadata),
              tags: JSON.stringify(tags),
              // Workflow linking
              planId,
              sourceDiscussionId,
            };

            // Try SQLite first, fallback to JSON file
            let savedToSQLite = false;
            try {
              const database = getDB();
              const stmt = database.prepare(`
                INSERT INTO Task (id, ai, prompt, status, priority, workspace, title, createdAt, metadata, tags, planId, sourceDiscussionId)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `);
              stmt.run(
                taskId,
                assignedTo,
                description,
                status,
                priority,
                workspace,
                title,
                now,
                JSON.stringify(metadata),
                JSON.stringify(tags),
                planId,
                sourceDiscussionId
              );
              savedToSQLite = true;
              console.log(`[KanbanAPI] Task created in SQLite: ${taskId}`);
            } catch (dbError: any) {
              console.warn('[KanbanAPI] SQLite insert failed, using JSON fallback:', dbError.message);

              // Fallback to JSON file
              const fallbackPath = path.join(process.cwd(), '.nco-workspace', 'tasks-fallback.json');
              let fallbackData: { tasks: any[] } = { tasks: [] };

              if (fs.existsSync(fallbackPath)) {
                try {
                  fallbackData = JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
                } catch (e) {
                  fallbackData = { tasks: [] };
                }
              }

              fallbackData.tasks.push(taskObj);
              fs.writeFileSync(fallbackPath, JSON.stringify(fallbackData, null, 2), 'utf-8');
              console.log(`[KanbanAPI] Task created in JSON fallback: ${taskId}`);
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              id: taskId,
              storage: savedToSQLite ? 'sqlite' : 'json-fallback',
              task: {
                id: taskId,
                title,
                description,
                status,
                priority,
                workspace,
                assignedTo,
                tags,
                metadata,
                createdAt: now,
                // Workflow linking
                planId,
                sourceDiscussionId,
              },
            }));
          } catch (parseError: any) {
            console.error('[KanbanAPI] Parse error:', parseError);
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' }));
          }
        });
      });

      /**
       * DELETE /api/kanban/tasks/:id
       * Delete a Kanban task
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        const match = reqUrl.match(/^\/api\/kanban\/tasks\/([^\/\?]+)$/);
        if (!match || req.method !== 'DELETE') return next();

        const taskId = match[1];

        try {
          const database = getDB();
          const stmt = database.prepare('DELETE FROM Task WHERE id = ?');
          const result = stmt.run(taskId);

          if (result.changes > 0) {
            console.log(`[KanbanAPI] Task deleted: ${taskId}`);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, deleted: taskId }));
          } else {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Task not found' }));
          }
        } catch (error: any) {
          console.error('[KanbanAPI] DELETE error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      /**
       * PATCH /api/kanban/tasks/:id
       * Update a Kanban task
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        const match = reqUrl.match(/^\/api\/kanban\/tasks\/([^\/\?]+)$/);
        if (!match || req.method !== 'PATCH') return next();

        const taskId = match[1];

        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', async () => {
          try {
            const data = JSON.parse(body);
            const updates: string[] = [];
            const params: any[] = [];

            // Build dynamic update query
            if (data.title !== undefined) {
              updates.push('title = ?');
              params.push(data.title);
            }
            if (data.description !== undefined) {
              updates.push('prompt = ?');
              params.push(data.description);
            }
            if (data.status !== undefined) {
              updates.push('status = ?');
              params.push(data.status);
            }
            if (data.priority !== undefined) {
              updates.push('priority = ?');
              params.push(data.priority);
            }
            if (data.assignedTo !== undefined) {
              updates.push('ai = ?');
              params.push(data.assignedTo);
            }
            if (data.tags !== undefined) {
              updates.push('tags = ?');
              params.push(JSON.stringify(data.tags));
            }
            if (data.metadata !== undefined) {
              updates.push('metadata = ?');
              params.push(JSON.stringify(data.metadata));
            }
            if (data.planId !== undefined) {
              updates.push('planId = ?');
              params.push(data.planId);
            }

            if (updates.length === 0) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'No fields to update' }));
              return;
            }

            // Always set updatedAt for CLI sync
            updates.push('updatedAt = ?');
            params.push(new Date().toISOString());

            params.push(taskId);

            const database = getDB();
            const stmt = database.prepare(`UPDATE Task SET ${updates.join(', ')} WHERE id = ?`);
            const result = stmt.run(...params);

            if (result.changes > 0) {
              console.log(`[KanbanAPI] Task updated: ${taskId}`);
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, updated: taskId }));
            } else {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Task not found' }));
            }
          } catch (error: any) {
            console.error('[KanbanAPI] PATCH error:', error);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
      });

      /**
       * GET /api/tasks/:id
       * Get a single task by ID from SQLite or NCO Gateway
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        // Match /api/tasks/:id but NOT /api/tasks/:id/status or /api/tasks/:id/assign
        const match = reqUrl.match(/^\/api\/tasks\/([^\/\?]+)(\?.*)?$/i);

        if (!match || req.method !== 'GET') return next();

        const taskId = match[1];
        // Skip if taskId is a special endpoint
        if (['cleanup-pending', 'sync-plan', 'changes'].includes(taskId)) return next();

        try {
          // Parse query params for ai provider hint
          const url = new URL(reqUrl, 'http://localhost');
          const aiHint = url.searchParams.get('ai') || 'claude-code';

          // Try SQLite first
          let task: any = null;
          try {
            const database = getDB();
            const stmt = database.prepare(`
              SELECT
                id,
                ai,
                ai as assignedTo,
                prompt,
                response,
                status,
                priority,
                workspace,
                workspace as workspace_id,
                title,
                title as task_name,
                createdAt as created_at,
                startedAt as started_at,
                completedAt as completed_at,
                executionTime as duration_ms,
                tokenCount as token_count,
                error,
                retryCount as retry_count,
                metadata,
                tags,
                assignedAIs,
                dependencies,
                executionMode
              FROM Task
              WHERE id = ?
            `);
            task = stmt.get(taskId);

            if (task) {
              // Parse JSON fields
              try {
                if (task.metadata && typeof task.metadata === 'string') {
                  task.metadata = JSON.parse(task.metadata);
                }
              } catch { /* Keep as string */ }
              try {
                if (task.tags && typeof task.tags === 'string') {
                  task.tags = JSON.parse(task.tags);
                }
              } catch { /* Keep as string */ }
              // Parse assignedAIs array
              try {
                if (task.assignedAIs && typeof task.assignedAIs === 'string') {
                  task.assignedAIs = JSON.parse(task.assignedAIs);
                }
              } catch { /* Keep as string */ }
              // Parse dependencies array
              try {
                if (task.dependencies && typeof task.dependencies === 'string') {
                  task.dependencies = JSON.parse(task.dependencies);
                }
              } catch { /* Keep as string */ }
            }
          } catch (dbError) {
            console.warn('[TasksPlugin] SQLite unavailable for single task fetch:', dbError);
          }

          // If not in SQLite, try NCO Gateway
          if (!task) {
            try {
              const ncoTask = await fetchNCO<Record<string, any>>(`/api/tasks/${taskId}?ai=${encodeURIComponent(aiHint)}`);
              if (ncoTask && ncoTask.id) {
                task = {
                  ...ncoTask,
                  assignedTo: ncoTask.to || ncoTask.ai || aiHint,
                };
              }
            } catch (ncoError) {
              console.warn('[TasksPlugin] NCO Gateway unavailable for task:', taskId);
            }
          }

          if (!task) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Task not found', taskId }));
            return;
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(task));
        } catch (error: any) {
          console.error('[TasksPlugin] Get single task error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: error.message }));
        }
      });

      /**
       * POST /api/tasks
       * Forward to NCO Gateway for AI execution (SQLite save is optional)
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';

        // Only handle exact /api/tasks path
        if (reqUrl !== '/api/tasks' && !reqUrl.startsWith('/api/tasks?')) return next();
        if (req.method !== 'POST') return next();

        try {
          // Parse request body
          const body = await new Promise<string>((resolve) => {
            let data = '';
            req.on('data', (chunk) => { data += chunk; });
            req.on('end', () => resolve(data));
          });
          const taskData = JSON.parse(body || '{}');

          // Validate required fields
          const title = taskData.task_name || taskData.title;
          const workspace = taskData.workspace || taskData.metadata?.workspace || 'NCO-Dashboard';

          if (!title) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Title (task_name) is required' }));
            return;
          }

          // Generate local task ID for reference
          const localTaskId = `task_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 10)}`;
          const now = new Date().toISOString();
          const ai = taskData.ai || taskData.assignedTo || 'claude-code';
          const prompt = taskData.prompt || taskData.description || title;

          // PRIORITY 1: Forward to NCO Gateway for actual AI execution
          let ncoTaskId = localTaskId;
          let ncoSessionId: string | undefined;
          let ncoForwardSuccess = false;

          try {
            console.log('[TasksPlugin] Forwarding to NCO Gateway:', { ai, title, workspace });
            const ncoResponse = await fetchNCO<{ taskId: string; sessionId?: string; status?: string }>('/api/tasks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ai,
                prompt,
                task_name: title,
                timeout: taskData.timeout || 120000,
                metadata: {
                  ...taskData.metadata,
                  localTaskId,
                  workspace,
                  source: taskData.metadata?.source || 'kanban',
                },
              }),
            });

            if (ncoResponse?.taskId) {
              ncoTaskId = ncoResponse.taskId;
              ncoSessionId = ncoResponse.sessionId;
              ncoForwardSuccess = true;
              console.log('[TasksPlugin] ✅ NCO Gateway forwarding success, NCO taskId:', ncoTaskId);
            }
          } catch (ncoError: any) {
            console.warn('[TasksPlugin] ⚠️ NCO Gateway forwarding failed:', ncoError.message);
            // Continue - we'll try SQLite as fallback
          }

          // PRIORITY 2: Save to SQLite for workspace isolation and local tracking
          // This ensures workspace is preserved even if NCO Gateway doesn't store it
          let sqliteSaved = false;
          try {
            const database = getDB();
            const insertStmt = database.prepare(`
              INSERT OR REPLACE INTO Task (id, ai, prompt, status, workspace, title, createdAt, metadata)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `);
            insertStmt.run(
              ncoTaskId,
              ai,
              prompt,
              'pending',
              workspace,  // WORKSPACE ISOLATION: Always save workspace
              title,
              now,
              JSON.stringify(taskData.metadata || {})
            );
            sqliteSaved = true;
            console.log('[TasksPlugin] ✅ Task saved to SQLite with workspace:', workspace);
          } catch (dbError: any) {
            console.warn('[TasksPlugin] SQLite save failed (non-critical):', dbError.message);
            // Continue - NCO Gateway is the primary source
          }

          // PRIORITY 3: Real-time scoring (optional)
          try {
            await scoreCollector.collectTaskScore({
              taskId: ncoTaskId,
              title,
              workspace,
              ai,
              prompt,
              status: 'pending',
            });
          } catch (scoreError) {
            // Don't fail task creation if scoring fails
          }

          // Check if task was created successfully
          if (!ncoForwardSuccess) {
            console.error('[TasksPlugin] ❌ Task creation failed - NCO Gateway unavailable');
            res.statusCode = 503;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: false,
              error: 'NCO Gateway unavailable - cannot create task',
              taskId: localTaskId,
            }));
            return;
          }

          // Return response with NCO taskId for polling
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            taskId: ncoTaskId,  // Return NCO task ID for polling (critical!)
            id: localTaskId,    // Keep local ID for reference
            localTaskId,
            sessionId: ncoSessionId,
            title,
            workspace,
            status: 'pending',
            createdAt: now,
          }));
        } catch (error: any) {
          console.error('[TasksPlugin] Create task error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: error.message }));
        }
      });

      /**
       * DELETE /api/tasks/:id
       * Delete a task from SQLite and fallback storage
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        const match = reqUrl.match(/^\/api\/tasks\/([^\/]+)$/i);

        if (!match || req.method !== 'DELETE') return next();

        const taskId = match[1];
        console.log('[TasksPlugin] DELETE request for task:', taskId);

        try {
          let deletedFromAny = false;

          // Try to delete from NCO Gateway first
          try {
            const ncoResult = await fetch(`http://localhost:6200/api/tasks/${taskId}`, {
              method: 'DELETE',
            });
            if (ncoResult.ok) {
              console.log('[TasksPlugin] Deleted from NCO Gateway:', taskId);
              deletedFromAny = true;
            }
          } catch {
            // NCO Gateway unavailable
          }

          // Also delete from SQLite (wrapped in try-catch to handle dynamic require errors)
          try {
            const deletedFromDB = deleteTaskFromDB(taskId);
            if (deletedFromDB) {
              console.log('[TasksPlugin] Deleted from SQLite:', taskId);
              deletedFromAny = true;
            }
          } catch (sqliteErr: any) {
            console.warn('[TasksPlugin] SQLite delete failed (expected in ESM mode):', sqliteErr.message);
          }

          // Also delete from fallback JSON file
          try {
            const fallbackPath = path.join(process.cwd(), '.nco-workspace', 'tasks-fallback.json');
            if (fs.existsSync(fallbackPath)) {
              const fallbackStore = JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
              if (fallbackStore?.tasks) {
                const originalLength = fallbackStore.tasks.length;
                fallbackStore.tasks = fallbackStore.tasks.filter((t: any) => t.id !== taskId);
                if (fallbackStore.tasks.length < originalLength) {
                  fs.writeFileSync(fallbackPath, JSON.stringify(fallbackStore, null, 2));
                  console.log('[TasksPlugin] Deleted from fallback JSON:', taskId);
                  deletedFromAny = true;
                }
              }
            }
          } catch (e) {
            console.warn('[TasksPlugin] Could not delete from fallback:', e);
          }

          console.log('[TasksPlugin] Task deletion complete:', taskId, 'deletedFromAny:', deletedFromAny);
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, deleted: taskId, deletedFromAny }));
        } catch (error: any) {
          console.error('[TasksPlugin] Delete error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: error.message }));
        }
      });

      /**
       * PATCH /api/tasks/:id/status
       * Update task status (for Kanban drag-and-drop)
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        const match = reqUrl.match(/^\/api\/tasks\/([^\/]+)\/status/i);

        if (!match || req.method !== 'PATCH') return next();

        const taskId = match[1];

        try {
          // Parse request body
          const body = await new Promise<string>((resolve) => {
            let data = '';
            req.on('data', (chunk) => { data += chunk; });
            req.on('end', () => resolve(data));
          });
          const { status, clearError } = JSON.parse(body || '{}');

          if (!status) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Status is required' }));
            return;
          }

          // Try to update in SQLite first
          let updatedInSqlite = false;
          try {
            const database = getDB();
            const nowISO = new Date().toISOString();
            const sql = clearError
              ? 'UPDATE Task SET status = ?, error = NULL, updatedAt = ? WHERE id = ?'
              : 'UPDATE Task SET status = ?, updatedAt = ? WHERE id = ?';
            const stmt = database.prepare(sql);
            const result = clearError ? stmt.run(status, nowISO, taskId) : stmt.run(status, nowISO, taskId);

            if (result.changes > 0) {
              updatedInSqlite = true;
              console.log('[TasksPlugin] Updated status in SQLite:', taskId, '->', status);

              // Real-time scoring: Update score if task is completed
              if (['completed', 'done'].includes(status.toLowerCase())) {
                try {
                  await scoreCollector.updateTaskScore({
                    workId: taskId,
                    status: 'completed',
                  });
                  console.log('[TasksPlugin] Updated score for completed task:', taskId);
                } catch (scoreError) {
                  console.error('[TasksPlugin] Failed to update score:', scoreError);
                }
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, taskId, status }));
              return;
            }
          } catch (dbError) {
             console.warn('[TasksPlugin] SQLite update status failed:', dbError);
          }
          
          if (!updatedInSqlite) {
            // Check JSON fallback first before trying to fetch from NCO Gateway
            let updatedInFallback = false;
            try {
              const fallbackPath = path.join(process.cwd(), '.nco-workspace', 'tasks-fallback.json');
              if (fs.existsSync(fallbackPath)) {
                 const fallbackStore = JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
                 if (fallbackStore?.tasks) {
                    const taskIndex = fallbackStore.tasks.findIndex((t: any) => t.id === taskId);
                    if (taskIndex !== -1) {
                      fallbackStore.tasks[taskIndex].status = status;
                      fs.writeFileSync(fallbackPath, JSON.stringify(fallbackStore, null, 2), 'utf-8');
                      updatedInFallback = true;
                      console.log('[TasksPlugin] Updated task status in JSON fallback:', taskId);
                      
                      res.setHeader('Content-Type', 'application/json');
                      res.end(JSON.stringify({ success: true, taskId, status, source: 'fallback' }));
                      return;
                    }
                 }
              }
            } catch (fallbackErr) {
               console.warn('[TasksPlugin] JSON fallback status update failed:', fallbackErr);
            }

            // Task not in SQLite OR Fallback - fetch from NCO Gateway and insert into SQLite
            try {
              // First try the queue list (has prompt field)
              let taskData: any = null;
              try {
                const queueResponse = await fetch('http://localhost:6200/api/tasks?limit=200');
                if (queueResponse.ok) {
                  const queueData = await queueResponse.json();
                  taskData = queueData.tasks?.find((t: any) => t.id === taskId);
                  if (taskData) {
                    console.log('[TasksPlugin] Found task in NCO Gateway queue:', taskId);
                  }
                }
              } catch {
                console.log('[TasksPlugin] NCO Gateway queue unavailable');
              }

              // Fallback to single task endpoint (may not have prompt)
              if (!taskData) {
                try {
                  const ncoResponse = await fetch(`http://localhost:6200/api/tasks/${taskId}`);
                  if (ncoResponse.ok) {
                    taskData = await ncoResponse.json();
                    console.log('[TasksPlugin] Fetched task from NCO Gateway single endpoint:', taskId);
                  }
                } catch {
                  console.log('[TasksPlugin] NCO Gateway unavailable, using minimal data');
                }
              }

              // Insert with fetched data or minimal fallback
              // WORKSPACE ISOLATION: Never use 'default' workspace - use 'NCO-Dashboard' as fallback
              const ai = taskData?.to || taskData?.ai || 'gemini';
              const title = taskData?.task_name || taskData?.title || `Task-${taskId.substring(0, 8)}`;
              const prompt = taskData?.prompt || 'Task moved via Kanban';
              const priority = taskData?.priority || 'medium';
              const workspace = taskData?.workspace_id || taskData?.workspace || 'NCO-Dashboard';
              
              const database = getDB();
              const insertStmt = database.prepare(`
                INSERT INTO Task (id, status, createdAt, ai, title, prompt, priority, workspace)
                VALUES (?, ?, datetime('now'), ?, ?, ?, ?, ?)
              `);
              insertStmt.run(taskId, status, ai, title, prompt, priority, workspace);
              console.log('[TasksPlugin] Inserted task into SQLite:', taskId, '->', status, '(ai:', ai, ', prompt:', prompt.substring(0, 50), ')');

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, taskId, status, inserted: true, ai, prompt: prompt.substring(0, 100) }));
            } catch (insertError: any) {
              console.error('[TasksPlugin] Failed to insert task:', insertError);
              res.statusCode = 404;
              res.end(JSON.stringify({ error: 'Task not found and failed to insert' }));
            }
          }
        } catch (error: any) {
          console.error('[TasksPlugin] Status update error:', error.message);
          console.error('[TasksPlugin] Status update stack:', error.stack);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            error: error.message,
            details: 'Check server console for full stack trace',
            endpoint: '/api/tasks/:id/status'
          }));
        }
      });

      /**
       * PATCH /api/tasks/:id/assign
       * Update task AI assignment
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        const match = reqUrl.match(/^\/api\/tasks\/([^\/]+)\/assign/i);

        if (!match || req.method !== 'PATCH') return next();

        const taskId = match[1];

        try {
          // Parse request body
          const body = await new Promise<string>((resolve) => {
            let data = '';
            req.on('data', (chunk) => { data += chunk; });
            req.on('end', () => resolve(data));
          });
          const { ai } = JSON.parse(body || '{}');

          if (!ai) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'AI provider is required' }));
            return;
          }

          // Update in SQLite
          const database = getDB();
          const stmt = database.prepare('UPDATE Task SET ai = ? WHERE id = ?');
          const result = stmt.run(ai, taskId);

          if (result.changes > 0) {
            console.log('[TasksPlugin] Updated AI assignment:', taskId, '->', ai);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, taskId, ai }));
          } else {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Task not found' }));
          }
        } catch (error: any) {
          console.error('[TasksPlugin] Assignment update error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: error.message }));
        }
      });

      /**
       * POST /api/tasks/cleanup-pending
       * Clean up pending tasks from SQLite
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';

        if (reqUrl !== '/api/tasks/cleanup-pending' || req.method !== 'POST') {
          return next();
        }

        try {
          const deletedCount = cleanupPendingTasks();
          console.log('[TasksPlugin] Cleaned up pending tasks:', deletedCount);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, deleted: deletedCount }));
        } catch (error: any) {
          console.error('[TasksPlugin] Cleanup error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: error.message }));
        }
      });

      /**
       * POST /api/tasks/sync-plan
       * Sync task status with associated plans (called from Kanban when task status changes)
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';

        if (reqUrl !== '/api/tasks/sync-plan' || req.method !== 'POST') {
          return next();
        }

        try {
          // Parse request body
          const body = await new Promise<string>((resolve) => {
            let data = '';
            req.on('data', (chunk) => { data += chunk; });
            req.on('end', () => resolve(data));
          });
          
          let parsedBody;
          try {
            parsedBody = JSON.parse(body || '{}');
          } catch (e) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Invalid JSON body' }));
            return;
          }
          
          const { taskId, status } = parsedBody;

          if (!taskId || !status) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'taskId and status are required' }));
            return;
          }

          let updated = false;

          // Try updating in SQLite
          try {
            const database = getDB();
            const completedAt = ['completed', 'done'].includes(String(status).toLowerCase())
              ? new Date().toISOString()
              : null;

            const nowISO = new Date().toISOString();
            const stmt = database.prepare(`
              UPDATE Task
              SET status = ?, completedAt = COALESCE(?, completedAt), updatedAt = ?
              WHERE id = ?
            `);
            const result = stmt.run(status, completedAt, nowISO, taskId);
            if (result.changes > 0) {
              updated = true;
            }
          } catch (dbError) {
            console.warn('[TasksPlugin] SQLite update failed for sync-plan:', dbError);
          }

          // If not updated in SQLite (or failed), try updating in JSON fallback
          if (!updated) {
            try {
              const fallbackPath = path.join(process.cwd(), '.nco-workspace', 'tasks-fallback.json');
              if (fs.existsSync(fallbackPath)) {
                const fallbackStore = JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
                if (fallbackStore?.tasks) {
                  const taskIndex = fallbackStore.tasks.findIndex((t: any) => t.id === taskId);
                  if (taskIndex !== -1) {
                    fallbackStore.tasks[taskIndex].status = status;
                    if (['completed', 'done'].includes(String(status).toLowerCase())) {
                       fallbackStore.tasks[taskIndex].completedAt = new Date().toISOString();
                    }
                    fs.writeFileSync(fallbackPath, JSON.stringify(fallbackStore, null, 2), 'utf-8');
                    updated = true;
                    console.log('[TasksPlugin] Updated task status in JSON fallback:', taskId);
                  }
                }
              }
            } catch (fallbackError) {
              console.warn('[TasksPlugin] JSON fallback update failed:', fallbackError);
            }
          }

          // Auto-update parent plan status when task status changes
          let planSynced = false;
          try {
            const database = getDB();
            const taskRow = database.prepare(
              'SELECT planId, metadata FROM Task WHERE id = ?'
            ).get(taskId) as { planId?: string; metadata?: string } | undefined;

            const effectivePlanId = taskRow?.planId
              || (taskRow?.metadata ? (() => { try { return JSON.parse(taskRow.metadata!).planId; } catch { return null; } })() : null);

            if (effectivePlanId) {
              updatePlanStatusFromTasks(effectivePlanId);
              planSynced = true;
            }
          } catch (planError) {
            console.warn('[TasksPlugin] Plan auto-sync failed:', planError);
          }

          console.log('[TasksPlugin] Task sync acknowledged:', taskId, '->', status, planSynced ? '(plan updated)' : '');

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            taskId,
            status,
            synced: true,
            updatedInStore: updated,
            planSynced,
            message: 'Task status synced'
          }));
        } catch (error: any) {
          console.error('[TasksPlugin] Sync-plan error:', error.message);
          console.error('[TasksPlugin] Sync-plan stack:', error.stack);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            error: error.message,
            details: 'Check server console for full stack trace',
            endpoint: '/api/tasks/sync-plan'
          }));
        }
      });

      /**
       * GET /api/tasks/changes?since=<ISO timestamp>
       * Returns tasks modified after the given timestamp (for CLI ↔ Dashboard polling sync).
       * Max 100 results, ordered by updatedAt DESC.
       */
      server.middlewares.use((req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/tasks/changes') || req.method !== 'GET') {
          return next();
        }

        try {
          const url = new URL(reqUrl, 'http://localhost');
          const since = url.searchParams.get('since');

          if (!since) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Missing "since" query parameter (ISO timestamp)' }));
            return;
          }

          const database = getDB();
          const serverTime = new Date().toISOString();

          const stmt = database.prepare(`
            SELECT id, ai, status, title, prompt, response, error,
                   priority, workspace, planId, metadata, createdAt, completedAt, updatedAt
            FROM Task
            WHERE updatedAt > ?
            ORDER BY updatedAt DESC
            LIMIT 100
          `);
          const rows = stmt.all(since) as any[];

          // Parse metadata JSON for each row
          const tasks = rows.map(row => ({
            ...row,
            metadata: row.metadata ? (() => { try { return JSON.parse(row.metadata); } catch { return {}; } })() : {},
            progress: row.status === 'completed' ? 100 : (row.status === 'in_progress' ? 50 : 0),
          }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            tasks,
            count: tasks.length,
            since,
            serverTime,
          }));
        } catch (error: any) {
          console.error('[TasksPlugin] /api/tasks/changes error:', error.message);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: error.message }));
        }
      });

      /**
       * PATCH /api/tasks/:id
       * General task update (for fields like result, error, progress, etc.)
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        // Match /api/tasks/:id but NOT /api/tasks/:id/status or /api/tasks/:id/assign
        const match = reqUrl.match(/^\/api\/tasks\/([^\/]+)$/i);

        if (!match || req.method !== 'PATCH') return next();

        const taskId = match[1];

        try {
          // Parse request body
          const body = await new Promise<string>((resolve) => {
            let data = '';
            req.on('data', (chunk) => { data += chunk; });
            req.on('end', () => resolve(data));
          });
          const updates = JSON.parse(body || '{}');

          if (!updates || Object.keys(updates).length === 0) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'No updates provided' }));
            return;
          }

          // Build dynamic UPDATE statement
          // Added 'assignedAIs', 'dependencies', 'executionMode' for multi-AI and parallel support
          // Added 'planId', 'sourceDiscussionId' for workflow linking (Discussion → Plan → Kanban)
          const allowedFields = ['status', 'response', 'error', 'priority', 'title', 'prompt', 'ai', 'completedAt', 'metadata', 'tags', 'assignedAIs', 'dependencies', 'executionMode', 'planId', 'sourceDiscussionId'];
          const setClauses: string[] = [];
          const params: any[] = [];

          for (const [key, value] of Object.entries(updates)) {
            // Map common field names to SQLite columns
            let dbField = key;
            if (key === 'result') dbField = 'response';
            if (key === 'assignedTo') dbField = 'ai';
            if (key === 'description') dbField = 'prompt';
            if (key === 'progress') continue; // Not stored in SQLite

            if (allowedFields.includes(dbField)) {
              setClauses.push(`${dbField} = ?`);
              // JSON stringify objects and arrays
              if (typeof value === 'object' && value !== null) {
                params.push(JSON.stringify(value));
              } else {
                params.push(value);
              }
            }
          }

          // Auto-set completedAt for completion status
          if (updates.status && ['completed', 'done'].includes(String(updates.status).toLowerCase())) {
            if (!setClauses.includes('completedAt = ?')) {
              setClauses.push('completedAt = ?');
              params.push(new Date().toISOString());
            }
          }

          // Always set updatedAt for CLI sync
          setClauses.push('updatedAt = ?');
          params.push(new Date().toISOString());

          if (setClauses.length === 0) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, taskId, message: 'No valid fields to update' }));
            return;
          }

          // Execute update
          const database = getDB();
          const stmt = database.prepare(`UPDATE Task SET ${setClauses.join(', ')} WHERE id = ?`);
          params.push(taskId);
          const result = stmt.run(...params);

          if (result.changes > 0) {
            console.log('[TasksPlugin] Updated task:', taskId, 'fields:', setClauses.join(', '));

            // Real-time scoring: Update score if task has response or is completed
            if (updates.status && ['completed', 'done'].includes(String(updates.status).toLowerCase())) {
              try {
                await scoreCollector.updateTaskScore({
                  workId: taskId,
                  status: 'completed',
                  response: updates.result || updates.response,
                });
                console.log('[TasksPlugin] Updated score for completed task:', taskId);
              } catch (scoreError) {
                console.error('[TasksPlugin] Failed to update score:', scoreError);
              }
            }

            // Auto-update parent plan status when task changes
            if (updates.status) {
              try {
                const taskRow = database.prepare(
                  'SELECT planId, metadata FROM Task WHERE id = ?'
                ).get(taskId) as { planId?: string; metadata?: string } | undefined;
                const effectivePlanId = taskRow?.planId
                  || (taskRow?.metadata ? (() => { try { return JSON.parse(taskRow.metadata!).planId; } catch { return null; } })() : null);
                if (effectivePlanId) {
                  updatePlanStatusFromTasks(effectivePlanId);
                }
              } catch (planError) {
                console.warn('[TasksPlugin] Plan auto-sync failed on PATCH:', planError);
              }
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, taskId, updated: setClauses.length }));
          } else {
            // Task not in SQLite - try JSON fallback first
            let updatedInFallback = false;
            try {
              const fallbackPath = path.join(process.cwd(), '.nco-workspace', 'tasks-fallback.json');
              if (fs.existsSync(fallbackPath)) {
                const fallbackStore = JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
                if (fallbackStore?.tasks) {
                  const taskIndex = fallbackStore.tasks.findIndex((t: any) => t.id === taskId);
                  if (taskIndex !== -1) {
                    // Apply updates to the task in fallback
                    const task = fallbackStore.tasks[taskIndex];
                    for (const [key, value] of Object.entries(updates)) {
                      if (key === 'description') {
                        task.prompt = value;
                      } else if (key === 'assignedTo') {
                        task.ai = value;
                      } else {
                        task[key] = value;
                      }
                    }
                    task.updatedAt = new Date().toISOString();

                    fs.writeFileSync(fallbackPath, JSON.stringify(fallbackStore, null, 2), 'utf-8');
                    updatedInFallback = true;
                    console.log('[TasksPlugin] Updated task in JSON fallback:', taskId);

                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ success: true, taskId, updated: Object.keys(updates).length, source: 'fallback' }));
                    return;
                  }
                }
              }
            } catch (fallbackErr) {
              console.warn('[TasksPlugin] JSON fallback update failed:', fallbackErr);
            }

            // Task not in SQLite or fallback - create a minimal record in SQLite
            if (!updatedInFallback) {
              try {
                const insertStmt = database.prepare(`
                  INSERT INTO Task (id, status, createdAt, ai, title, prompt)
                  VALUES (?, ?, datetime('now'), ?, ?, ?)
                `);
                insertStmt.run(
                  taskId,
                  updates.status || 'pending',
                  updates.assignedTo || updates.ai || 'claude-code',
                  updates.title || `Task-${taskId.substring(0, 8)}`,
                  updates.description || updates.prompt || 'Task created via update'
                );

                // Now apply the updates
                if (setClauses.length > 0) {
                  const updateStmt = database.prepare(`UPDATE Task SET ${setClauses.join(', ')} WHERE id = ?`);
                  params[params.length - 1] = taskId; // taskId is already the last param
                  updateStmt.run(...params);
                }

                console.log('[TasksPlugin] Created and updated task:', taskId);
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, taskId, created: true, updated: setClauses.length }));
              } catch (insertError: any) {
                console.error('[TasksPlugin] Failed to create task for update:', insertError);
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Task not found and failed to create' }));
              }
            }
          }
        } catch (error: any) {
          console.error('[TasksPlugin] Task update error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: error.message }));
        }
      });

      console.log('[TasksPlugin] SQLite-backed tasks endpoints registered');
    },
  };
}
