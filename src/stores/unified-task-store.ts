/**
 * Unified Task Store - Task Master와 Kanban 통합 상태 관리
 *
 * Zustand 기반 중앙 집중식 상태 관리
 * Kanban + TaskMaster + API 통합
 *
 * @created 2026-01-15
 * @discussion session-mkf6i7ec-facm34b4z
 */

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import type { AIProvider } from '@/types/app';
import type {
  UnifiedTask,
  UnifiedTaskStatus,
  UnifiedTaskFilter,
  ExecutionMode,
  TaskPriority,
  DelegationRecord,
  KanbanStatus,
} from '@/types/unified-task';
import {
  normalizeStatus,
  toKanbanStatus,
  groupTasksByKanbanStatus,
  generateTaskId,
  isCompletedStatus,
  canExecuteTask,
} from '@/types/unified-task';

// ============ Store State Interface ============

export interface UnifiedTaskState {
  // === Data ===
  tasks: UnifiedTask[];
  isLoading: boolean;
  error: string | null;
  lastFetched: string | null;

  // === UI State ===
  selectedTaskId: string | null;
  viewMode: 'kanban' | 'hierarchy' | 'list';
  detailsPanelOpen: boolean;

  // === Filters ===
  filter: UnifiedTaskFilter;
  selectedWorkspace: string;

  // === Execution State ===
  runningTasks: Set<string>;
  executionQueue: string[];
}

export interface UnifiedTaskActions {
  // === Data Fetching ===
  fetchTasks: (filter?: Partial<UnifiedTaskFilter>) => Promise<void>;
  refreshTasks: () => Promise<void>;

  // === CRUD Operations ===
  createTask: (task: Partial<UnifiedTask>) => Promise<UnifiedTask>;
  updateTask: (id: string, updates: Partial<UnifiedTask>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  // === Kanban Operations ===
  moveTask: (id: string, newStatus: UnifiedTaskStatus) => Promise<void>;
  reorderTasks: (status: KanbanStatus, taskIds: string[]) => void;

  // === TaskMaster Operations ===
  delegateTask: (id: string, targetAI: AIProvider, reason: string) => Promise<void>;
  expandTask: (id: string, subtaskCount?: number) => Promise<void>;
  retryTask: (id: string) => Promise<void>;

  // === Execution ===
  executeTask: (id: string) => Promise<void>;
  executeMultipleTasks: (ids: string[], mode: ExecutionMode) => Promise<void>;
  cancelExecution: (id: string) => Promise<void>;

  // === UI Actions ===
  selectTask: (id: string | null) => void;
  setViewMode: (mode: 'kanban' | 'hierarchy' | 'list') => void;
  openDetailsPanel: () => void;
  closeDetailsPanel: () => void;

  // === Filtering ===
  setFilter: (filter: Partial<UnifiedTaskFilter>) => void;
  clearFilter: () => void;
  setWorkspace: (workspace: string) => void;

  // === Bulk Operations ===
  bulkUpdateStatus: (ids: string[], status: UnifiedTaskStatus) => Promise<void>;
  bulkDelete: (ids: string[]) => Promise<void>;
  bulkAssign: (ids: string[], ai: AIProvider) => Promise<void>;

  // === Utilities ===
  getTaskById: (id: string) => UnifiedTask | undefined;
  getTasksByStatus: (status: UnifiedTaskStatus) => UnifiedTask[];
  getTasksByKanbanStatus: () => Record<KanbanStatus, UnifiedTask[]>;
  getFilteredTasks: () => UnifiedTask[];
  getDependencyGraph: () => Map<string, string[]>;
  getExecutableTasks: () => UnifiedTask[];
}

export type UnifiedTaskStore = UnifiedTaskState & UnifiedTaskActions;

// ============ API Helper Functions ============

const API_BASE = '/api/v2/tasks';
const LEGACY_API = '/api/tasks';
const KANBAN_API = '/api/kanban/tasks';

async function fetchTasksFromAPI(filter?: Partial<UnifiedTaskFilter>): Promise<UnifiedTask[]> {
  const params = new URLSearchParams();

  if (filter?.status?.length) params.set('status', filter.status.join(','));
  if (filter?.ai?.length) params.set('ai', filter.ai.join(','));
  if (filter?.workspace) params.set('workspace', filter.workspace);
  if (filter?.search) params.set('search', filter.search);
  if (filter?.projectId) params.set('projectId', filter.projectId);

  // Try unified API first, fallback to legacy
  try {
    const response = await fetch(`${API_BASE}?${params}`);
    if (response.ok) {
      const data = await response.json();
      return (data.tasks || data).map(normalizeTask);
    }
  } catch {
    // Fallback to legacy API
  }

  // Fallback: try Kanban API
  try {
    const response = await fetch(`${KANBAN_API}?${params}`);
    if (response.ok) {
      const data = await response.json();
      return (data.tasks || data).map(normalizeTask);
    }
  } catch {
    // Fallback to basic tasks API
  }

  // Final fallback
  const response = await fetch(`${LEGACY_API}?${params}`);
  if (!response.ok) throw new Error('Failed to fetch tasks');
  const data = await response.json();
  return (data.tasks || data || []).map(normalizeTask);
}

async function createTaskAPI(task: Partial<UnifiedTask>): Promise<UnifiedTask> {
  const response = await fetch(KANBAN_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: task.title,
      description: task.description,
      status: task.status || 'pending',
      assignedTo: task.assignedTo,
      assignedAIs: task.assignedAIs,
      executionMode: task.executionMode,
      workspace: task.workspace || 'NCO-Dashboard',
      priority: task.priority,
      tags: task.tags,
      dependencies: task.dependencies,
      parentId: task.parentId,
      metadata: task.metadata,
    }),
  });

  if (!response.ok) throw new Error('Failed to create task');
  const data = await response.json();
  return normalizeTask(data.task || data);
}

async function updateTaskAPI(id: string, updates: Partial<UnifiedTask>): Promise<UnifiedTask> {
  const response = await fetch(`${KANBAN_API}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });

  if (!response.ok) throw new Error('Failed to update task');
  const data = await response.json();
  return normalizeTask(data.task || data);
}

async function deleteTaskAPI(id: string): Promise<void> {
  const response = await fetch(`${KANBAN_API}/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) throw new Error('Failed to delete task');
}

async function executeTaskAPI(id: string, ai?: AIProvider): Promise<void> {
  const response = await fetch(`/api/tasks/${id}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ai }),
  });

  if (!response.ok) throw new Error('Failed to execute task');
}

async function delegateTaskAPI(id: string, targetAI: AIProvider, reason: string): Promise<void> {
  const response = await fetch(`/api/task-master/tasks/${id}/delegate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetAI, reason }),
  });

  if (!response.ok) throw new Error('Failed to delegate task');
}

async function expandTaskAPI(id: string, subtaskCount: number = 5): Promise<void> {
  const response = await fetch(`/api/task-master/tasks/${id}/expand`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ num_subtasks: subtaskCount }),
  });

  if (!response.ok) throw new Error('Failed to expand task');
}

// ============ Normalize Function ============

function normalizeTask(raw: any): UnifiedTask {
  return {
    id: raw.id,
    title: raw.title || raw.taskName || '',
    description: raw.description || raw.prompt || '',
    status: normalizeStatus(raw.status),
    progress: raw.progress,
    assignedTo: raw.assignedTo || raw.ai || raw.assignedAI,
    assignedAIs: raw.assignedAIs,
    executionMode: raw.executionMode,
    result: raw.result || raw.response,
    error: raw.error,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt,
    startedAt: raw.startedAt,
    completedAt: raw.completedAt,
    priority: raw.priority,
    workspace: raw.workspace || 'NCO-Dashboard',
    tags: raw.tags,
    parentId: raw.parentId || raw.parentTaskId,
    dependencies: raw.dependencies,
    dependents: raw.dependents,
    projectId: raw.projectId,
    delegationHistory: raw.delegationHistory,
    currentPhase: raw.currentPhase,
    totalPhases: raw.totalPhases,
    complexity: raw.complexity,
    checklist: raw.checklist,
    prompt: raw.prompt,
    taskName: raw.taskName,
    workItemId: raw.workItemId,
    metadata: raw.metadata,
    source: raw.source || 'api',
  };
}

// ============ Create Store ============

export const useUnifiedTaskStore = create<UnifiedTaskStore>()(
  devtools(
    persist(
      (set, get) => ({
        // === Initial State ===
        tasks: [],
        isLoading: false,
        error: null,
        lastFetched: null,
        selectedTaskId: null,
        viewMode: 'kanban',
        detailsPanelOpen: false,
        filter: {},
        selectedWorkspace: 'NCO-Dashboard',
        runningTasks: new Set(),
        executionQueue: [],

        // === Data Fetching ===
        fetchTasks: async (filter) => {
          set({ isLoading: true, error: null });
          try {
            const mergedFilter = { ...get().filter, ...filter };
            if (get().selectedWorkspace && get().selectedWorkspace !== 'all') {
              mergedFilter.workspace = get().selectedWorkspace;
            }
            const tasks = await fetchTasksFromAPI(mergedFilter);
            set({
              tasks,
              isLoading: false,
              lastFetched: new Date().toISOString()
            });
          } catch (error) {
            set({
              error: error instanceof Error ? error.message : 'Failed to fetch tasks',
              isLoading: false
            });
          }
        },

        refreshTasks: async () => {
          await get().fetchTasks(get().filter);
        },

        // === CRUD Operations ===
        createTask: async (taskData) => {
          set({ isLoading: true, error: null });
          try {
            const task = await createTaskAPI({
              ...taskData,
              workspace: taskData.workspace || get().selectedWorkspace,
            });
            set(state => ({
              tasks: [task, ...state.tasks],
              isLoading: false
            }));
            return task;
          } catch (error) {
            set({
              error: error instanceof Error ? error.message : 'Failed to create task',
              isLoading: false
            });
            throw error;
          }
        },

        updateTask: async (id, updates) => {
          const previousTasks = get().tasks;
          // Optimistic update
          set(state => ({
            tasks: state.tasks.map(t =>
              t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
            ),
          }));

          try {
            await updateTaskAPI(id, updates);
          } catch (error) {
            // Rollback on error
            set({ tasks: previousTasks });
            throw error;
          }
        },

        deleteTask: async (id) => {
          const previousTasks = get().tasks;
          // Optimistic delete
          set(state => ({
            tasks: state.tasks.filter(t => t.id !== id),
            selectedTaskId: state.selectedTaskId === id ? null : state.selectedTaskId,
          }));

          try {
            await deleteTaskAPI(id);
          } catch (error) {
            // Rollback on error
            set({ tasks: previousTasks });
            throw error;
          }
        },

        // === Kanban Operations ===
        moveTask: async (id, newStatus) => {
          const task = get().tasks.find(t => t.id === id);
          if (!task) return;

          await get().updateTask(id, {
            status: newStatus,
            updatedAt: new Date().toISOString(),
          });
        },

        reorderTasks: (status, taskIds) => {
          // Local reorder without API call
          set(state => {
            const kanbanStatus = toKanbanStatus(normalizeStatus(status));
            const otherTasks = state.tasks.filter(t => toKanbanStatus(t.status) !== kanbanStatus);
            const reorderedTasks = taskIds
              .map(id => state.tasks.find(t => t.id === id))
              .filter((t): t is UnifiedTask => t !== undefined);
            return { tasks: [...otherTasks, ...reorderedTasks] };
          });
        },

        // === TaskMaster Operations ===
        delegateTask: async (id, targetAI, reason) => {
          const task = get().tasks.find(t => t.id === id);
          if (!task) return;

          const delegation: DelegationRecord = {
            id: generateTaskId('del'),
            from: task.assignedTo || 'claude-code',
            to: targetAI,
            reason,
            timestamp: new Date().toISOString(),
            status: 'pending',
          };

          await get().updateTask(id, {
            assignedTo: targetAI,
            status: 'delegated',
            delegationHistory: [...(task.delegationHistory || []), delegation],
          });

          try {
            await delegateTaskAPI(id, targetAI, reason);
          } catch {
            // API call is optional, local update is sufficient
          }
        },

        expandTask: async (id, subtaskCount = 5) => {
          try {
            await expandTaskAPI(id, subtaskCount);
            // Refresh to get new subtasks
            await get().refreshTasks();
          } catch (error) {
            set({ error: error instanceof Error ? error.message : 'Failed to expand task' });
          }
        },

        retryTask: async (id) => {
          await get().updateTask(id, {
            status: 'pending',
            error: undefined,
            result: undefined,
          });
        },

        // === Execution ===
        executeTask: async (id) => {
          const task = get().tasks.find(t => t.id === id);
          if (!task || !canExecuteTask(task, get().tasks)) return;

          set(state => ({
            runningTasks: new Set(state.runningTasks).add(id),
          }));

          await get().updateTask(id, { status: 'running' });

          try {
            await executeTaskAPI(id, task.assignedTo);
            await get().updateTask(id, {
              status: 'completed',
              completedAt: new Date().toISOString(),
            });
          } catch (error) {
            await get().updateTask(id, {
              status: 'failed',
              error: error instanceof Error ? error.message : 'Execution failed',
            });
          } finally {
            set(state => {
              const newRunning = new Set(state.runningTasks);
              newRunning.delete(id);
              return { runningTasks: newRunning };
            });
          }
        },

        executeMultipleTasks: async (ids, mode) => {
          if (mode === 'parallel') {
            await Promise.all(ids.map(id => get().executeTask(id)));
          } else {
            for (const id of ids) {
              await get().executeTask(id);
            }
          }
        },

        cancelExecution: async (id) => {
          set(state => {
            const newRunning = new Set(state.runningTasks);
            newRunning.delete(id);
            return { runningTasks: newRunning };
          });
          await get().updateTask(id, { status: 'blocked' });
        },

        // === UI Actions ===
        selectTask: (id) => {
          set({
            selectedTaskId: id,
            detailsPanelOpen: id !== null,
          });
        },

        setViewMode: (mode) => {
          set({ viewMode: mode });
        },

        openDetailsPanel: () => {
          set({ detailsPanelOpen: true });
        },

        closeDetailsPanel: () => {
          set({ detailsPanelOpen: false, selectedTaskId: null });
        },

        // === Filtering ===
        setFilter: (filter) => {
          set(state => ({ filter: { ...state.filter, ...filter } }));
          get().fetchTasks();
        },

        clearFilter: () => {
          set({ filter: {} });
          get().fetchTasks();
        },

        setWorkspace: (workspace) => {
          set({ selectedWorkspace: workspace });
          get().fetchTasks({ workspace });
        },

        // === Bulk Operations ===
        bulkUpdateStatus: async (ids, status) => {
          await Promise.all(ids.map(id => get().updateTask(id, { status })));
        },

        bulkDelete: async (ids) => {
          await Promise.all(ids.map(id => get().deleteTask(id)));
        },

        bulkAssign: async (ids, ai) => {
          await Promise.all(ids.map(id => get().updateTask(id, { assignedTo: ai })));
        },

        // === Utilities ===
        getTaskById: (id) => {
          return get().tasks.find(t => t.id === id);
        },

        getTasksByStatus: (status) => {
          return get().tasks.filter(t => t.status === status);
        },

        getTasksByKanbanStatus: () => {
          return groupTasksByKanbanStatus(get().getFilteredTasks());
        },

        getFilteredTasks: () => {
          const { tasks, filter, selectedWorkspace } = get();

          return tasks.filter(task => {
            if (selectedWorkspace && selectedWorkspace !== 'all' && task.workspace !== selectedWorkspace) {
              return false;
            }
            if (filter.status?.length && !filter.status.includes(task.status)) {
              return false;
            }
            if (filter.ai?.length && task.assignedTo && !filter.ai.includes(task.assignedTo)) {
              return false;
            }
            if (filter.priority?.length && task.priority && !filter.priority.includes(task.priority)) {
              return false;
            }
            if (filter.tags?.length && task.tags && !filter.tags.some(tag => task.tags?.includes(tag))) {
              return false;
            }
            if (filter.search) {
              const searchLower = filter.search.toLowerCase();
              const matchTitle = task.title?.toLowerCase().includes(searchLower);
              const matchDesc = task.description?.toLowerCase().includes(searchLower);
              if (!matchTitle && !matchDesc) return false;
            }
            if (filter.hasError !== undefined) {
              if (filter.hasError && !task.error) return false;
              if (!filter.hasError && task.error) return false;
            }
            return true;
          });
        },

        getDependencyGraph: () => {
          const graph = new Map<string, string[]>();
          get().tasks.forEach(task => {
            if (task.dependencies?.length) {
              graph.set(task.id, task.dependencies);
            }
          });
          return graph;
        },

        getExecutableTasks: () => {
          const tasks = get().tasks;
          return tasks.filter(task => canExecuteTask(task, tasks));
        },
      }),
      {
        name: 'unified-task-store',
        partialize: (state) => ({
          viewMode: state.viewMode,
          selectedWorkspace: state.selectedWorkspace,
          filter: state.filter,
        }),
      }
    ),
    { name: 'UnifiedTaskStore' }
  )
);

// ============ Selector Hooks ============

export const useSelectedTask = () => {
  const selectedTaskId = useUnifiedTaskStore(state => state.selectedTaskId);
  const tasks = useUnifiedTaskStore(state => state.tasks);
  return tasks.find(t => t.id === selectedTaskId);
};

export const useTasksByKanbanStatus = () => {
  return useUnifiedTaskStore(state => state.getTasksByKanbanStatus());
};

export const useFilteredTasks = () => {
  return useUnifiedTaskStore(state => state.getFilteredTasks());
};

export const useExecutableTasks = () => {
  return useUnifiedTaskStore(state => state.getExecutableTasks());
};

export const useIsTaskRunning = (taskId: string) => {
  return useUnifiedTaskStore(state => state.runningTasks.has(taskId));
};

// ============ Export ============

export default useUnifiedTaskStore;
