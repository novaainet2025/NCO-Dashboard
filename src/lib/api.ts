import { Tag } from 'lucide-react';

import type { Task, TaskStatus, Stats, Daemon, Queue, Workspace, MCPServer, Skill, AIPerformance, WorkspaceWithDaemons } from '../types/api';
import type { Result } from './types/result';
import { APIError } from './types/result';

const API_BASE = '/api';

// NCO v2.0 - All endpoints are now supported in NCO Gateway (port 3000)

interface DaemonActionResponse {
  success: boolean;
  command?: string;
  output?: string;
  stderr?: string;
  message?: string;
  ai?: string;
  timestamp?: string;
}

interface RateLimitCheckEntry {
  ai: string;
  isRateLimited: boolean;
  ai_status: string;
  status_message: string;
  rate_limit_info?: {
    ai?: string;
    reason?: string;
    timestamp?: string;
    retry_after?: number;
    retry_at?: number;
  } | null;
  token_limit_info?: {
    ai?: string;
    reason?: string;
    timestamp?: string;
    retry_after?: number;
    retry_at?: number;
  } | null;
  error?: string;
}

interface RateLimitCheckResponse {
  results: RateLimitCheckEntry[];
  timestamp: number;
}

/**
 * Backend task format from NCO Gateway
 * This matches the camelCase format used by the NCO backend
 */
interface BackendTask {
  id: string;
  task_name?: string;
  from?: string;
  to?: string;
  ai?: string;
  status: TaskStatus;
  progress?: number;
  description?: string;
  prompt?: string;
  workspace_id?: string;
  workspaceId?: string;
  workspace_name?: string;
  created_at?: string;
  createdAt?: string | number;
  updated_at?: string;
  updatedAt?: string | number;
  start_time?: string | number;
  startedAt?: string | number;
  end_time?: string | number;
  completedAt?: string | number;
  duration_ms?: number;
  executionTime?: number;
  result?: string;
  response?: string;
  error?: string;
  tags?: string[];
  keywords?: string[];
  summary?: string;
  metadata?: Record<string, unknown>;
  stderr?: string;
  exitCode?: number;
}

/**
 * Task Manager task creation payload
 */
interface TaskManagerTask {
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  assigned_to?: string;
  tags?: string[];
  due_date?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Task Manager task update payload
 */
interface TaskManagerTaskUpdate {
  title?: string;
  description?: string;
  status?: string;
  priority?: string;
  assigned_to?: string;
  tags?: string[];
  due_date?: string;
  metadata?: Record<string, unknown>;
  progress?: number;
}

// NCO v2.0 - Default responses removed, all endpoints now return real data from NCO Gateway

/**
 * Unified API fetch function
 * Uses Result pattern for consistent error handling
 * NCO v2.0 - All endpoints now connect to NCO Gateway
 */
async function fetchAPI<T>(
  endpoint: string,
  options?: RequestInit
): Promise<Result<T, APIError>> {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      ...options,
    });

    if (!response.ok) {
      let errorMessage = `API error: ${response.statusText}`;
      let errorData: unknown;

      try {
        errorData = await response.json();
        if (errorData && typeof errorData === 'object' && 'error' in errorData) {
          errorMessage = String(errorData.error);
        }
      } catch {
        // JSON parse failed - use default error message
      }

      return {
        success: false,
        error: new APIError(errorMessage, response.status, errorData),
        statusCode: response.status,
      };
    }

    const data: T = await response.json();
    return { success: true, data };
  } catch (error) {
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      return {
        success: false,
        error: new APIError('Network error: Unable to connect to server', 0),
      };
    }
    return {
      success: false,
      error: error instanceof Error
        ? new APIError(error.message, 500, error)
        : new APIError(String(error), 500),
    };
  }
}

/**
 * ?? ??? URLSearchParams? ???? ????
 */
function buildQueryParams(
  filters: Record<string, string | number | undefined>
): URLSearchParams {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  });
  return params;
}

/**
 * Transform NCO backend task format to frontend Task format
 * NCO uses camelCase and different field names
 */
function transformTask(backendTask: BackendTask): Task {
  // Helper to convert string/number to number timestamp
  const toTimestamp = (value: string | number | undefined): number | undefined => {
    if (!value) return undefined;
    if (typeof value === 'number') return value;
    const parsed = new Date(value).getTime();
    return isNaN(parsed) ? undefined : parsed;
  };

  return {
    id: backendTask.id,
    task_name: backendTask.task_name || backendTask.prompt?.substring(0, 50) || 'Untitled',
    from: backendTask.from || 'dashboard',
    to: backendTask.to || backendTask.ai || 'unknown',
    ai: backendTask.ai,
    status: backendTask.status,
    progress: backendTask.progress ?? (backendTask.status === 'completed' ? 100 : backendTask.status === 'failed' ? 0 : 50),
    description: backendTask.description || backendTask.prompt?.substring(0, 100),
    prompt: backendTask.prompt,
    workspace_id: backendTask.workspace_id || backendTask.workspaceId,
    workspaceId: backendTask.workspaceId,
    workspace_name: backendTask.workspace_name,
    created_at: backendTask.created_at || (backendTask.createdAt ? new Date(backendTask.createdAt).toISOString() : new Date().toISOString()),
    createdAt: toTimestamp(backendTask.createdAt),
    updated_at: backendTask.updated_at || (backendTask.updatedAt ? new Date(backendTask.updatedAt).toISOString() : undefined),
    updatedAt: toTimestamp(backendTask.updatedAt),
    start_time: toTimestamp(backendTask.start_time || backendTask.startedAt),
    startedAt: toTimestamp(backendTask.startedAt),
    end_time: toTimestamp(backendTask.end_time || backendTask.completedAt),
    completedAt: toTimestamp(backendTask.completedAt),
    duration_ms: backendTask.duration_ms || backendTask.executionTime,
    executionTime: backendTask.executionTime,
    result: backendTask.result || backendTask.response,
    response: backendTask.response,
    error: backendTask.error,
    tags: backendTask.tags,
    keywords: backendTask.keywords,
    summary: backendTask.summary,
    metadata: backendTask.metadata,
    stderr: backendTask.stderr,
    exitCode: backendTask.exitCode,
  };
}

export const api = {
  // Tasks
  getTasks: async (filters?: {
    ai?: string;
    status?: string;
    workspace?: string;
    search?: string;
    offset?: number;
    limit?: number | string;
  }): Promise<Result<{ tasks: Task[] }, APIError>> => {
    const params = filters ? buildQueryParams(filters) : new URLSearchParams();
    const result = await fetchAPI<{ tasks: BackendTask[], total?: number, returned?: number }>(`/tasks?${params.toString()}`);

    if (!result.success) {
      return result as Result<{ tasks: Task[] }, APIError>;
    }

    // Transform backend tasks to frontend format
    const transformedTasks = (result.data.tasks || []).map(transformTask);

    return {
      success: true,
      data: { tasks: transformedTasks }
    };
  },

  getTask: async (id: string): Promise<Result<Task, APIError>> => {
    // NCO backend requires AI parameter for single task lookup
    // So we fetch from tasks list and find the specific task by ID
    const result = await fetchAPI<{ tasks: BackendTask[], total?: number }>(`/tasks?limit=500`);

    if (!result.success) {
      return result as Result<Task, APIError>;
    }

    const task = result.data.tasks?.find(t => t.id === id);
    if (!task) {
      return {
        success: false,
        error: new Error(`Task not found: ${id}`) as APIError,
      };
    }

    // Transform the task to frontend format
    return {
      success: true,
      data: transformTask(task),
    };
  },

  deleteTask: (id: string): Promise<Result<void, APIError>> => 
    fetchAPI<void>(`/tasks/${id}`, { method: 'DELETE' }),

  deleteTasks: (ids: string[]) =>
    fetchAPI(`/tasks/delete-multiple`, {
      method: 'POST',
      body: JSON.stringify({ taskIds: ids }),
    }),

  cancelTask: (id: string) =>
    fetchAPI(`/tasks/${id}/cancel`, {
      method: 'POST',
    }),

  retryTask: (id: string) =>
    fetchAPI(`/tasks/${id}/retry`, {
      method: 'POST',
    }),

  // Stats
  getStats: () => fetchAPI<Stats>(`/stats`),

  // Daemons
  getDaemons: () => fetchAPI<{ daemons: Daemon[] }>(`/daemons`),

  getDaemonsByWorkspace: () => fetchAPI<{ workspaces: WorkspaceWithDaemons[], total: number }>(`/daemons/by-workspace`),

  restartDaemon: (aiName: string) =>
    fetchAPI(`/health/restart`, {
      method: 'POST',
      body: JSON.stringify({ ai: aiName }),
    }),

  startAllDaemons: () =>
    fetchAPI<DaemonActionResponse>(`/daemons/start-all`, {
      method: 'POST',
    }),

  stopAllDaemons: () =>
    fetchAPI<DaemonActionResponse>(`/daemons/stop-all`, {
      method: 'POST',
    }),

  restartAllDaemons: () =>
    fetchAPI<DaemonActionResponse>(`/daemons/restart-all`, {
      method: 'POST',
    }),

  startDaemon: (aiName: string) =>
    fetchAPI<DaemonActionResponse>(`/daemons/${aiName}/start`, {
      method: 'POST',
    }),

  stopDaemon: (aiName: string) =>
    fetchAPI<DaemonActionResponse>(`/daemons/${aiName}/stop`, {
      method: 'POST',
    }),

  checkDaemonRateLimits: () =>
    fetchAPI<RateLimitCheckResponse>(`/rate-limits`),

  // Queues
  getQueues: () => fetchAPI<{ queues: Queue[] }>(`/queues`),

  // Workspaces
  getWorkspaces: () => fetchAPI<{ workspaces: Workspace[] }>(`/workspaces`),

  // MCPs
  getMCPs: () => fetchAPI<{ mcps: MCPServer[] }>(`/mcps`),

  addMCP: (mcp: Omit<MCPServer, 'enabled'>) =>
    fetchAPI(`/mcps`, {
      method: 'POST',
      body: JSON.stringify(mcp),
    }),

  updateMCP: (name: string, enabled: boolean) =>
    fetchAPI(`/mcps/${name}/enable`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    }),

  deleteMCP: (name: string) => fetchAPI(`/mcps/${name}`, { method: 'DELETE' }),

  // Skills
  getSkills: () => fetchAPI<{ skills: Skill[] }>(`/skills`),

  addSkill: (skill: Omit<Skill, 'enabled'>) =>
    fetchAPI(`/skills`, {
      method: 'POST',
      body: JSON.stringify(skill),
    }),

  updateSkill: (name: string, enabled: boolean) =>
    fetchAPI(`/skills/${name}/enable`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    }),

  deleteSkill: (name: string) => fetchAPI(`/skills/${name}`, { method: 'DELETE' }),

  // Performance
  getAIPerformance: () => fetchAPI<AIPerformance[]>(`/ai-performance`),

  getLeaderboard: () => fetchAPI<AIPerformance[]>(`/ai-leaderboard`),

  getPerformanceStats: () => fetchAPI(`/performance-stats`),

  // System
  getSystemStatus: () => fetchAPI(`/system-status`),

  getAIModels: () => fetchAPI(`/ai-models`),

  // AI Inter-Communication (NCO v2.0 - paths match NCO Gateway)
  sendAIMessage: (data: {
    from: string;
    to: string;
    message: string;
    mode?: 'async' | 'sync';
    workspace_id?: string;
    task_id?: string;
    type?: string;
  }) => fetchAPI(`/collaboration/message`, {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  getAIMessages: (from: string, to: string, limit?: number, workspace_id?: string) => {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (workspace_id) params.set('workspace_id', workspace_id);
    return fetchAPI(`/collaboration/messages/${from}/${to}?${params}`);
  },

  // Task Delegation (NCO v2.0 - paths match NCO Gateway)
  delegateTask: (data: {
    task_id: string;
    from_ai: string;
    to_ai: string;
    reason: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    workspace_id?: string;
  }) => fetchAPI(`/collaboration/delegate`, {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  acceptDelegation: (delegationId: string, data: {
    ai_name: string;
    workspace_id?: string;
  }) => fetchAPI(`/collaboration/delegation/${delegationId}/accept`, {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  rejectDelegation: (delegationId: string, data: {
    ai_name: string;
    rejection_reason?: string;
    workspace_id?: string;
  }) => fetchAPI(`/collaboration/delegation/${delegationId}/reject`, {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  getPendingDelegations: (aiName: string, limit?: number, workspace_id?: string) => {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (workspace_id) params.set('workspace_id', workspace_id);
    return fetchAPI(`/collaboration/delegations/pending/${aiName}?${params}`);
  },

  // Task Status Sharing (NCO v2.0 - paths match NCO Gateway)
  getUnsolvedTasks: (limit?: number, workspace_id?: string) => {
    const params = new URLSearchParams();
    if (limit) params.set('limit', String(limit));
    if (workspace_id) params.set('workspace_id', workspace_id);
    return fetchAPI(`/collaboration/tasks/unsolved?${params}`);
  },

  getSharedTasks: (status: 'solved' | 'unsolved' | 'in_progress' | 'pending', limit?: number, workspace_id?: string) => {
    const params = new URLSearchParams();
    params.set('status', status);
    if (limit) params.set('limit', String(limit));
    if (workspace_id) params.set('workspace_id', workspace_id);
    return fetchAPI(`/collaboration/tasks/shared?${params}`);
  },

  // Realtime Collaboration Status
  getRealtimeCollaborationStatus: (workspace_id?: string) => {
    const params = new URLSearchParams();
    if (workspace_id) params.set('workspace_id', workspace_id);
    return fetchAPI(`/collaboration/realtime-status?${params}`);
  },
};

// Task Manager API
export async function getTaskManagerWorkspaces() {
  const response = await fetch('/api/task-manager/workspaces');
  return await response.json();
}

export async function getWorkspaceTasks(workspace: string) {
  const response = await fetch(`/api/task-manager/${workspace}`);
  return await response.json();
}

export async function createTask(workspace: string, task: TaskManagerTask) {
  const response = await fetch(`/api/task-manager/${workspace}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(task)
  });
  return await response.json();
}

export async function updateTask(workspace: string, taskId: string, updates: TaskManagerTaskUpdate) {
  const response = await fetch(`/api/task-manager/${workspace}/${taskId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates)
  });
  return await response.json();
}

export async function deleteTask(workspace: string, taskId: string) {
  const response = await fetch(`/api/task-manager/${workspace}/${taskId}`, {
    method: 'DELETE'
  });
  return await response.json();
}

export async function updateProgress(
  workspace: string,
  taskId: string,
  progress: number,
  logMessage: string,
  updatedBy: string
) {
  const response = await fetch(`/api/task-manager/${workspace}/${taskId}/progress`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ progress, logMessage, updatedBy })
  });
  return await response.json();
}

export async function addChecklistItem(
  workspace: string,
  taskId: string,
  item: string,
  completed: boolean
) {
  const response = await fetch(`/api/task-manager/${workspace}/${taskId}/checklist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item, completed })
  });
  return await response.json();
}

export async function toggleChecklistItem(
  workspace: string,
  taskId: string,
  itemId: string,
  completed: boolean,
  completedBy: string
) {
  const response = await fetch(`/api/task-manager/${workspace}/${taskId}/checklist/${itemId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed, completedBy })
  });
  return await response.json();
}

// ============================================================================
// Task Master V2 - New APIs
// ============================================================================

// Subtask API
export async function getSubtasks(taskId: string) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/subtasks`);
  if (!response.ok) throw new Error('Failed to fetch subtasks');
  const data = await response.json();
  return data.subtasks || [];
}

export async function createSubtask(taskId: string, subtask: {
  title: string;
  description?: string;
  assigned_ai?: string;
  priority?: string;
  order?: number;
}) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/subtasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subtask),
  });
  if (!response.ok) throw new Error('Failed to create subtask');
  const data = await response.json();
  return data.subtask_id;
}

export async function updateSubtask(subtaskId: string, updates: {
  title?: string;
  description?: string;
  status?: string;
  assigned_ai?: string;
  priority?: string;
}) {
  const response = await fetch(`/api/task-master/subtasks/${subtaskId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!response.ok) throw new Error('Failed to update subtask');
}

export async function deleteSubtask(subtaskId: string) {
  const response = await fetch(`/api/task-master/subtasks/${subtaskId}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error('Failed to delete subtask');
}

export async function executeSubtask(subtaskId: string, mode: 'manual' | 'auto' = 'manual') {
  const response = await fetch(`/api/task-master/subtasks/${subtaskId}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode }),
  });
  if (!response.ok) throw new Error('Failed to execute subtask');
}

// Task Expansion API
export async function expandTask(taskId: string, options: {
  num_subtasks?: number;
  ai_model?: string;
  force?: boolean;
}) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/expand`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      num_subtasks: options.num_subtasks || 5,
      ai_model: options.ai_model || 'gemini',
      force: options.force || false,
    }),
  });
  if (!response.ok) throw new Error('Failed to expand task');
}

export async function expandAllTasks(num_subtasks: number = 5, status: string = 'pending') {
  const response = await fetch(`/api/task-master/tasks/expand-all`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ num_subtasks, status }),
  });
  if (!response.ok) throw new Error('Failed to expand all tasks');
}

// Dependency API
export async function getDependencies(taskId: string) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/dependencies`);
  if (!response.ok) throw new Error('Failed to fetch dependencies');
  const data = await response.json();
  return {
    dependencies: data.dependencies || [],
    dependents: data.dependents || [],
  };
}

export async function addDependency(taskId: string, dependsOnId: string) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/dependencies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ depends_on_id: dependsOnId }),
  });
  if (!response.ok) throw new Error('Failed to add dependency');
}

export async function removeDependency(taskId: string, dependsOnId: string) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/dependencies/${dependsOnId}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error('Failed to remove dependency');
}

export async function validateDependencies(taskId: string) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/dependencies/validate`);
  if (!response.ok) throw new Error('Failed to validate dependencies');
  const data = await response.json();
  return {
    valid: data.valid || false,
    message: data.message || '',
  };
}

// Tag API
export async function getAllTags() {
  const response = await fetch(`/api/task-master/tags`);
  if (!response.ok) throw new Error('Failed to fetch tags');
  const data = await response.json();
  return data.tags || [];
}

export async function getTaskTags(taskId: string) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/tags`);
  if (!response.ok) throw new Error('Failed to fetch task tags');
  const data = await response.json();
  return data.tags || [];
}

export async function addTag(taskId: string, tag: string) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/tags`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tag }),
  });
  if (!response.ok) throw new Error('Failed to add tag');
}

export async function removeTag(taskId: string, tag: string) {
  const response = await fetch(`/api/task-master/tasks/${taskId}/tags/${tag}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error('Failed to remove tag');
}

export async function getTasksByTag(tag: string) {
  const response = await fetch(`/api/task-master/tags/${tag}/tasks`);
  if (!response.ok) throw new Error('Failed to fetch tasks by tag');
  const data = await response.json();
  return data.tasks || [];
}
