/**
 * vite-workspace-plugin.ts - NCO Workspace Tasks Plugin
 *
 * Provides workspace task management with file-based persistence.
 * Used by WorkspaceTest.tsx for task planning and AI task synchronization.
 *
 * DB Centralization: All task data is persisted to .nco-workspace/tasks/
 *
 * Endpoints:
 * - GET /api/workspace/tasks - List workspace tasks with pagination
 * - POST /api/workspace/tasks - Create a new task
 * - PUT /api/workspace/tasks/:id - Update a task
 * - DELETE /api/workspace/tasks/:id - Delete a task
 * - POST /api/workspace/tasks/sync-ai-tasks - Sync AI tasks from NCO
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';
import {
  generateId,
  parseBody,
  parseQuery,
  getPath,
  sendJson,
  sendError,
  sendNotFound,
  handleCors,
  matchPath,
  parsePagination,
  paginationMeta,
  fetchNCO,
  now,
} from './vite-plugin-utils';

// Task DB path
const TASKS_DB_DIR = path.join(process.cwd(), '.nco-workspace', 'tasks');

// Ensure tasks DB directory exists
function ensureTasksDBDir(): void {
  if (!fs.existsSync(TASKS_DB_DIR)) {
    fs.mkdirSync(TASKS_DB_DIR, { recursive: true });
  }
}

// Get task file path for a workspace
function getTasksFilePath(workspaceId: string): string {
  return path.join(TASKS_DB_DIR, `${workspaceId}.json`);
}

// Load tasks from file
function loadTasksFromFile(workspaceId: string): Map<string, WorkspaceTask> {
  ensureTasksDBDir();
  try {
    const filePath = getTasksFilePath(workspaceId);
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      return new Map(Object.entries(data));
    }
  } catch (e) {
    console.error(`[vite-workspace-plugin] Failed to load tasks for ${workspaceId}:`, e);
  }
  return new Map();
}

// Save tasks to file
function saveTasksToFile(workspaceId: string, tasks: Map<string, WorkspaceTask>): void {
  ensureTasksDBDir();
  try {
    const filePath = getTasksFilePath(workspaceId);
    const obj: Record<string, WorkspaceTask> = {};
    tasks.forEach((task, id) => {
      obj[id] = task;
    });
    fs.writeFileSync(filePath, JSON.stringify(obj, null, 2));
  } catch (e) {
    console.error(`[vite-workspace-plugin] Failed to save tasks for ${workspaceId}:`, e);
  }
}

interface WorkspaceTask {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'completed' | 'blocked';
  priority: 'low' | 'medium' | 'high';
  created_at: string;
  updated_at: string;
  progress: number;
  assignee?: string;
  notes: string[];
  tags?: string[];
  due_date?: string;
  subtasks?: { id: string; title: string; completed: boolean }[];
  // AI task integration fields
  source?: 'manual' | 'ai-task';
  ai_task_id?: string;
  ai_status?: string;
  ai_result?: string;
  ai_error?: string;
  duration_ms?: number;
}

// In-memory cache for workspace tasks (keyed by workspace_id)
// Data is always loaded from and saved to disk
const workspaceTasksCache = new Map<string, Map<string, WorkspaceTask>>();

// Get or create task store for a workspace (loads from file if not cached)
function getTaskStore(workspaceId: string): Map<string, WorkspaceTask> {
  if (!workspaceTasksCache.has(workspaceId)) {
    // Load from file
    const loaded = loadTasksFromFile(workspaceId);
    workspaceTasksCache.set(workspaceId, loaded);
  }
  return workspaceTasksCache.get(workspaceId)!;
}

// Save task store to disk
function persistTaskStore(workspaceId: string): void {
  const store = workspaceTasksCache.get(workspaceId);
  if (store) {
    saveTasksToFile(workspaceId, store);
  }
}

// Generate sample tasks for demo (only if workspace has no tasks)
function generateSampleTasks(workspaceId: string): void {
  const store = getTaskStore(workspaceId);
  if (store.size > 0) return; // Already has tasks

  const sampleTasks: Partial<WorkspaceTask>[] = [
    {
      title: 'Implement Dashboard Analytics',
      description: 'Add real-time analytics charts to the main dashboard',
      status: 'in_progress',
      priority: 'high',
      progress: 45,
      assignee: 'gemini',
      tags: ['frontend', 'analytics'],
    },
    {
      title: 'Fix WebSocket reconnection',
      description: 'Handle WebSocket disconnection gracefully with auto-retry',
      status: 'completed',
      priority: 'high',
      progress: 100,
      assignee: 'codex',
      tags: ['bug', 'networking'],
    },
    {
      title: 'Add unit tests for chat module',
      description: 'Write comprehensive unit tests for chat functionality',
      status: 'todo',
      priority: 'medium',
      progress: 0,
      assignee: 'claude',
      tags: ['testing', 'chat'],
    },
  ];

  sampleTasks.forEach((task, index) => {
    const id = `task_sample_${index + 1}`;
    store.set(id, {
      id,
      title: task.title || '',
      description: task.description || '',
      status: task.status || 'todo',
      priority: task.priority || 'medium',
      created_at: new Date(Date.now() - (3 - index) * 86400000).toISOString(),
      updated_at: now(),
      progress: task.progress || 0,
      assignee: task.assignee,
      notes: [],
      tags: task.tags || [],
      source: 'manual',
    });
  });

  // Persist sample tasks to disk
  persistTaskStore(workspaceId);
}

export function workspacePlugin(): Plugin {
  return {
    name: 'workspace-mock-plugin',
    configureServer(server: ViteDevServer) {
      /**
       * GET /api/workspace/tasks - List tasks with pagination and sorting
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/workspace/tasks')) return next();

        // Skip if it's a sub-path like sync-ai-tasks or has an ID
        const path = getPath(req);
        if (path !== '/api/workspace/tasks') return next();
        if (req.method !== 'GET') return next();
        if (handleCors(req, res)) return;

        try {
          const query = parseQuery(req);
          const workspaceId = query.get('workspace_id') || 'default';
          const { page, limit, offset } = parsePagination(query);
          const sortBy = query.get('sort_by') || 'created_at';
          const sortOrder = query.get('sort_order') || 'desc';

          // Ensure sample data exists
          generateSampleTasks(workspaceId);

          const store = getTaskStore(workspaceId);
          const tasks = Array.from(store.values());

          // Sort
          tasks.sort((a, b) => {
            let comparison = 0;
            switch (sortBy) {
              case 'created_at':
                comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
                break;
              case 'updated_at':
                comparison = new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
                break;
              case 'priority':
                const priorityOrder = { high: 3, medium: 2, low: 1 };
                comparison = priorityOrder[a.priority] - priorityOrder[b.priority];
                break;
              case 'progress':
                comparison = a.progress - b.progress;
                break;
              default:
                comparison = 0;
            }
            return sortOrder === 'desc' ? -comparison : comparison;
          });

          const total = tasks.length;
          const paginatedTasks = tasks.slice(offset, offset + limit);

          sendJson(res, {
            tasks: paginatedTasks,
            ...paginationMeta(total, { page, limit, offset }),
          });
        } catch (error: any) {
          console.error('[WorkspacePlugin] Error listing tasks:', error);
          sendError(res, error.message, 500);
        }
      });

      /**
       * POST /api/workspace/tasks - Create a new task
       */
      server.middlewares.use(async (req, res, next) => {
        const path = getPath(req);
        if (path !== '/api/workspace/tasks') return next();
        if (req.method !== 'POST') return next();
        if (handleCors(req, res)) return;

        try {
          const body = await parseBody<Partial<WorkspaceTask> & { workspace_id?: string }>(req);
          const workspaceId = body.workspace_id || 'default';

          const store = getTaskStore(workspaceId);
          const id = body.id || generateId('task');

          const task: WorkspaceTask = {
            id,
            title: body.title || 'Untitled Task',
            description: body.description || '',
            status: body.status || 'todo',
            priority: body.priority || 'medium',
            created_at: body.created_at || now(),
            updated_at: now(),
            progress: body.progress || 0,
            assignee: body.assignee,
            notes: body.notes || [],
            tags: body.tags || [],
            due_date: body.due_date,
            subtasks: body.subtasks || [],
            source: body.source || 'manual',
            ai_task_id: body.ai_task_id,
            ai_status: body.ai_status,
            ai_result: body.ai_result,
            ai_error: body.ai_error,
            duration_ms: body.duration_ms,
          };

          store.set(id, task);

          // Persist to disk
          persistTaskStore(workspaceId);

          sendJson(res, { success: true, task }, 201);
        } catch (error: any) {
          console.error('[WorkspacePlugin] Error creating task:', error);
          sendError(res, error.message, 500);
        }
      });

      /**
       * PUT /api/workspace/tasks/:id - Update a task
       */
      server.middlewares.use(async (req, res, next) => {
        const path = getPath(req);
        const match = matchPath('/api/workspace/tasks/:id', path);
        if (!match) return next();
        if (req.method !== 'PUT') return next();
        if (handleCors(req, res)) return;

        try {
          const { id } = match;
          const body = await parseBody<Partial<WorkspaceTask> & { workspace_id?: string }>(req);
          const workspaceId = body.workspace_id || 'default';

          const store = getTaskStore(workspaceId);
          const existing = store.get(id);

          if (!existing) {
            sendNotFound(res, 'Task');
            return;
          }

          const updated: WorkspaceTask = {
            ...existing,
            ...body,
            id, // Ensure ID doesn't change
            updated_at: now(),
          };

          store.set(id, updated);

          // Persist to disk
          persistTaskStore(workspaceId);

          sendJson(res, { success: true, task: updated });
        } catch (error: any) {
          console.error('[WorkspacePlugin] Error updating task:', error);
          sendError(res, error.message, 500);
        }
      });

      /**
       * DELETE /api/workspace/tasks/:id - Delete a task
       */
      server.middlewares.use(async (req, res, next) => {
        const path = getPath(req);
        const match = matchPath('/api/workspace/tasks/:id', path);
        if (!match) return next();
        if (req.method !== 'DELETE') return next();
        if (handleCors(req, res)) return;

        try {
          const { id } = match;
          const query = parseQuery(req);
          const workspaceId = query.get('workspace_id') || 'default';

          const store = getTaskStore(workspaceId);

          if (!store.has(id)) {
            sendNotFound(res, 'Task');
            return;
          }

          store.delete(id);

          // Persist to disk
          persistTaskStore(workspaceId);

          sendJson(res, { success: true, deleted: id });
        } catch (error: any) {
          console.error('[WorkspacePlugin] Error deleting task:', error);
          sendError(res, error.message, 500);
        }
      });

      /**
       * POST /api/workspace/tasks/sync-ai-tasks - Sync AI tasks from NCO Gateway
       */
      server.middlewares.use(async (req, res, next) => {
        const path = getPath(req);
        if (path !== '/api/workspace/tasks/sync-ai-tasks') return next();
        if (req.method !== 'POST') return next();
        if (handleCors(req, res)) return;

        try {
          const query = parseQuery(req);
          const workspaceId = query.get('workspace_id') || 'default';

          const store = getTaskStore(workspaceId);

          // Try to fetch tasks from NCO Gateway
          const ncoTasks = await fetchNCO<{ tasks: any[] }>('/api/tasks?limit=100');

          let synced = 0;

          if (ncoTasks?.tasks) {
            for (const aiTask of ncoTasks.tasks) {
              // Check if we already have this AI task
              const existingId = `ai_${aiTask.id}`;
              if (store.has(existingId)) continue;

              // Convert AI task to workspace task format
              const workspaceTask: WorkspaceTask = {
                id: existingId,
                title: aiTask.task_name || aiTask.prompt?.substring(0, 50) || 'AI Task',
                description: aiTask.prompt || '',
                status: mapAIStatus(aiTask.status),
                priority: 'medium',
                created_at: aiTask.created_at || now(),
                updated_at: aiTask.updated_at || now(),
                progress: aiTask.status === 'completed' ? 100 : aiTask.status === 'active' ? 50 : 0,
                assignee: aiTask.ai || aiTask.to,
                notes: [],
                tags: ['ai-generated'],
                source: 'ai-task',
                ai_task_id: aiTask.id,
                ai_status: aiTask.status,
                ai_result: aiTask.response || aiTask.result,
                ai_error: aiTask.error,
                duration_ms: aiTask.duration_ms,
              };

              store.set(existingId, workspaceTask);
              synced++;
            }
          }

          sendJson(res, {
            success: true,
            synced,
            total: store.size,
            message: `Synced ${synced} AI tasks`,
          });
        } catch (error: any) {
          console.error('[WorkspacePlugin] Error syncing AI tasks:', error);
          sendError(res, error.message, 500);
        }
      });
    },
  };
}

// Map NCO task status to workspace task status
function mapAIStatus(status: string): WorkspaceTask['status'] {
  switch (status) {
    case 'completed':
      return 'completed';
    case 'active':
    case 'running':
      return 'in_progress';
    case 'failed':
    case 'error':
      return 'blocked';
    default:
      return 'todo';
  }
}
