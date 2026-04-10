/**
 * Kanban Store
 * Zustand 기반 Kanban 상태 관리
 */

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import type {
  KanbanTask,
  KanbanColumns,
  KanbanStatus,
  KanbanFilter,
  AIProviderInfo,
} from '../types';
import { groupTasksByStatus, createEmptyColumns, AI_PROVIDERS, normalizeKanbanStatus } from '../types';
import type { AIProvider } from '@/types/app';
import { eventBus } from '@/lib/workflow/event-bus';
import type { TaskCompletedPayload, TaskStatusChangedPayload } from '@/lib/workflow/types';
import { checkDependencies, acquireExecutionLock, releaseExecutionLock, isTaskLocked } from '@/lib/kanban/task-safety';
import { systemLogger } from '@/lib/logger';

const log = systemLogger.child('KanbanStore');

// Plan-Kanban Sync: Notify plan store when task status changes
async function notifyPlanSync(taskId: string, newStatus: KanbanStatus) {
  try {
    // Notify backend for Plan sync
    await fetch('/api/tasks/sync-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, status: newStatus }),
    }).catch(() => {/* Ignore sync errors */});
  } catch {
    // Silently fail - sync is best effort
  }
}

interface KanbanState {
  // 데이터
  tasks: KanbanTask[];
  columns: KanbanColumns;
  completedCache: Record<string, KanbanTask>;
  taskOverrides: Record<string, Partial<KanbanTask>>;

  // UI 상태
  selectedTaskId: string | null;
  activeTaskId: string | null; // 드래그 중인 태스크
  detailsPanelOpen: boolean;

  // 필터
  filter: KanbanFilter;

  // 로딩 상태
  isLoading: boolean;
  error: string | null;

  // AI 프로바이더
  providers: AIProviderInfo[];
}

interface KanbanActions {
  // 데이터 액션
  setTasks: (tasks: KanbanTask[]) => void;
  addTask: (task: KanbanTask) => void;
  updateTask: (taskId: string, updates: Partial<KanbanTask>) => void;
  removeTask: (taskId: string) => void;

  // 드래그앤드롭
  moveTask: (taskId: string, newStatus: KanbanStatus, newIndex?: number) => Promise<void>;
  setActiveTask: (taskId: string | null) => void;

  // 선택
  selectTask: (taskId: string | null) => void;
  openDetailsPanel: () => void;
  closeDetailsPanel: () => void;

  // 필터
  setFilter: (filter: Partial<KanbanFilter>) => void;
  clearFilter: () => void;

  // API 연동
  fetchTasks: (workspace?: string) => Promise<void>;
  createTask: (task: Partial<KanbanTask>) => Promise<KanbanTask>;
  saveTask: (taskId: string, updates: Partial<KanbanTask>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  deleteAllTasks: () => Promise<void>;

  // 상태
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;

  // 유틸
  getTaskById: (taskId: string) => KanbanTask | undefined;
  getFilteredTasks: () => KanbanTask[];
  setTaskOverride: (taskId: string, updates: Partial<KanbanTask>) => void;
}

const COMPLETED_STATUSES = ['completed', 'done'];

function isCompletedStatus(status?: string): boolean {
  return status ? COMPLETED_STATUSES.includes(status) : false;
}

function normalizeTask(task: KanbanTask): KanbanTask {
  const normalizedStatus = normalizeKanbanStatus(task.status);
  if (normalizedStatus === task.status) return task;
  return { ...task, status: normalizedStatus };
}

function safeParseMetadata(metadata: string): Record<string, unknown> | undefined {
  if (!metadata) return undefined;
  try {
    return JSON.parse(metadata) as Record<string, unknown>;
  } catch (error) {
    log.warn('[KanbanStore] Failed to parse metadata:', error);
    return undefined;
  }
}

function extractPhaseNumber(phase?: string, tags?: string[]): number {
  if (phase) {
    const match = phase.match(/\d+/);
    if (match) return Number(match[0]);
  }
  const tagMatch = tags?.map((tag) => tag.toLowerCase()).find((tag) => tag.startsWith('phase-'));
  if (tagMatch) {
    const match = tagMatch.match(/\d+/);
    if (match) return Number(match[0]);
  }
  return 1;
}

function deriveDependencies(tasks: KanbanTask[]): KanbanTask[] {
  const planGroups = new Map<string, Array<{
    task: KanbanTask;
    taskIndex: number;
    phaseNumber: number;
    isSequential: boolean;
  }>>();

  tasks.forEach((task) => {
    const metadata = task.metadata || {};
    const planId = typeof metadata.planId === 'string' ? metadata.planId : undefined;
    const taskIndex = typeof metadata.taskIndex === 'number' ? metadata.taskIndex : undefined;
    if (!planId || !taskIndex) return;

    const phaseNumber = extractPhaseNumber(
      typeof metadata.phase === 'string' ? metadata.phase : undefined,
      task.tags
    );
    const tags = task.tags?.map((tag) => tag.toLowerCase()) || [];
    const isSequential = tags.includes('sequential') || metadata.parallelizable === false;

    if (!planGroups.has(planId)) {
      planGroups.set(planId, []);
    }
    planGroups.get(planId)!.push({ task, taskIndex, phaseNumber, isSequential });
  });

  if (!planGroups.size) return tasks;

  const derived = new Map<string, string[]>();

  planGroups.forEach((group) => {
    const phases = new Map<number, typeof group>();
    group.forEach((entry) => {
      if (!phases.has(entry.phaseNumber)) {
        phases.set(entry.phaseNumber, []);
      }
      phases.get(entry.phaseNumber)!.push(entry);
    });

    const orderedPhases = Array.from(phases.keys()).sort((a, b) => a - b);
    let previousPhaseLastTaskId: string | null = null;

    orderedPhases.forEach((phaseNumber) => {
      const phaseTasks = phases.get(phaseNumber)!.sort((a, b) => a.taskIndex - b.taskIndex);
      let lastSequentialTaskId: string | null = null;

      phaseTasks.forEach((entry) => {
        if (entry.task.dependencies && entry.task.dependencies.length > 0) {
          lastSequentialTaskId = entry.isSequential ? entry.task.id : lastSequentialTaskId;
          return;
        }

        const deps: string[] = [];
        if (previousPhaseLastTaskId) deps.push(previousPhaseLastTaskId);
        if (entry.isSequential && lastSequentialTaskId) deps.push(lastSequentialTaskId);

        if (deps.length > 0) {
          derived.set(entry.task.id, Array.from(new Set(deps)));
        }

        if (entry.isSequential) {
          lastSequentialTaskId = entry.task.id;
        }
      });

      const phaseLast = phaseTasks[phaseTasks.length - 1];
      previousPhaseLastTaskId = phaseLast ? phaseLast.task.id : previousPhaseLastTaskId;
    });
  });

  if (!derived.size) return tasks;

  return tasks.map((task) => {
    if (task.dependencies && task.dependencies.length > 0) return task;
    const deps = derived.get(task.id);
    return deps ? { ...task, dependencies: deps } : task;
  });
}

function applyTaskOverrides(
  tasks: KanbanTask[],
  overrides: Record<string, Partial<KanbanTask>>
): KanbanTask[] {
  if (!Object.keys(overrides).length) return tasks;
  return tasks.map((task) => (overrides[task.id] ? { ...task, ...overrides[task.id] } : task));
}

async function persistTaskUpdates(taskId: string, updates: Partial<KanbanTask>) {
  if (!taskId) return;
  if (updates.status) {
    try {
      await fetch(`/api/tasks/${taskId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: updates.status }),
      });
    } catch (error) {
      log.warn('[KanbanStore] Failed to persist task status:', error);
    }
  }

  try {
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
  } catch (error) {
    log.warn('[KanbanStore] Failed to persist task updates:', error);
  }
}

// Special marker for 404 responses to trigger task removal
const TASK_NOT_FOUND = { __notFound: true } as const;

// UUID v4 format regex for NCO API task IDs
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Statuses that don't require API verification (locally managed)
// Only 'realtime' and 'running' statuses from NCO API need verification
const LOCAL_STATUSES = new Set(['pending', 'completed', 'blocked', 'in_progress', 'queued', 'failed']);

async function fetchTaskStatus(task: KanbanTask): Promise<Record<string, unknown> | typeof TASK_NOT_FOUND | null> {
  if (!task.id) return null;

  // Skip API call for non-UUID format task IDs (local/legacy format)
  // These IDs like "task_mk5h6qw2_y9tig2j9" don't exist in NCO API
  if (!UUID_REGEX.test(task.id)) {
    log.debug('[KanbanStore] Skipping non-UUID task ID:', task.id);
    return TASK_NOT_FOUND;
  }

  // Skip API verification for tasks with local statuses (not actively running)
  // These tasks may exist only in fallback storage, not in NCO API
  log.debug('[KanbanStore] fetchTaskStatus checking:', task.id, 'status:', task.status, 'source:', (task as any).source);
  if (LOCAL_STATUSES.has(task.status)) {
    log.debug('[KanbanStore] Skipping local status task:', task.id, task.status);
    return null; // Return null to skip verification without marking as stale
  }

  // Skip verification for fallback source tasks (they don't exist in NCO API)
  if ((task as any).source === 'fallback') {
    log.debug('[KanbanStore] Skipping fallback source task:', task.id);
    return null;
  }

  const ai = task.assignedTo || 'claude-code';
  try {
    const response = await fetch(`/api/tasks/${task.id}?ai=${encodeURIComponent(ai)}`);

    // Return special marker for 404 to trigger cleanup
    if (response.status === 404) {
      return TASK_NOT_FOUND;
    }

    if (!response.ok) return null;

    // Get response text first to check if it's HTML or JSON
    const text = await response.text();

    // Check if response starts with HTML doctype or tag
    if (text.trimStart().startsWith('<!') || text.trimStart().startsWith('<html')) {
      log.warn('[KanbanStore] Received HTML instead of JSON for task:', task.id);
      return null;
    }

    // Try to parse as JSON
    try {
      return JSON.parse(text);
    } catch (parseError) {
      log.warn('[KanbanStore] Failed to parse response as JSON:', task.id, text.substring(0, 100));
      return null;
    }
  } catch (error) {
    log.warn('[KanbanStore] Failed to fetch task status:', task.id, error);
    return null;
  }
}

export const useKanbanStore = create<KanbanState & KanbanActions>()(
  devtools(
    persist(
      (set, get) => ({
        // 초기 상태
        tasks: [],
        columns: createEmptyColumns(),
        completedCache: {},
        taskOverrides: {},
        selectedTaskId: null,
        activeTaskId: null,
        detailsPanelOpen: false,
        filter: {},
        isLoading: false,
        error: null,
        providers: AI_PROVIDERS,

        // 데이터 액션
        setTasks: (tasks) => {
          set((state) => {
            const completedCache = { ...state.completedCache };
            const normalizedTasks = tasks.map(normalizeTask);
            const mergedTasks = applyTaskOverrides(normalizedTasks, state.taskOverrides);
            mergedTasks.forEach((task) => {
              if (isCompletedStatus(task.status)) {
                completedCache[task.id] = task;
              }
            });
            return {
              tasks: mergedTasks,
              columns: groupTasksByStatus(mergedTasks),
              completedCache,
            };
          });
        },

        addTask: (task) => {
          set((state) => {
            const tasks = [...state.tasks, normalizeTask(task)];
            const completedCache = isCompletedStatus(task.status)
              ? { ...state.completedCache, [task.id]: task }
              : state.completedCache;
            return { tasks, columns: groupTasksByStatus(tasks), completedCache };
          });
        },

        updateTask: (taskId, updates) => {
          set((state) => {
            let updatedTask: KanbanTask | undefined;
            const tasks = state.tasks.map((t) => {
              if (t.id !== taskId) return t;
              const nextStatus = updates.status ? normalizeKanbanStatus(updates.status) : t.status;
              
              const isStatusReset = updates.status === 'pending' || updates.status === 'in_progress';
              const isContentUpdated = !!updates.description || !!updates.title || !!updates.prompt;
              const shouldClearError = isStatusReset || isContentUpdated;
              
              const nextMetadata = { ...t.metadata, ...updates.metadata };
              if (isContentUpdated) {
                delete nextMetadata._needsReview;
              }

              updatedTask = { 
                ...t, 
                ...updates, 
                status: nextStatus, 
                error: shouldClearError ? undefined : (updates.error || t.error),
                metadata: nextMetadata,
                updatedAt: new Date().toISOString() 
              };
              return updatedTask;
            });
            const completedCache = { ...state.completedCache };
            if (updatedTask) {
              if (isCompletedStatus(updatedTask.status)) {
                completedCache[updatedTask.id] = updatedTask;
              } else if (completedCache[updatedTask.id]) {
                delete completedCache[updatedTask.id];
              }
              // Notify Plan store of status change
              if (updates.status) {
                notifyPlanSync(taskId, updatedTask.status);
              }
            }
            return { tasks, columns: groupTasksByStatus(tasks), completedCache };
          });
        },

        removeTask: (taskId) => {
          set((state) => {
            const tasks = state.tasks.filter((t) => t.id !== taskId);
            const completedCache = { ...state.completedCache };
            const taskOverrides = { ...state.taskOverrides };
            if (completedCache[taskId]) {
              delete completedCache[taskId];
            }
            if (taskOverrides[taskId]) {
              delete taskOverrides[taskId];
            }
            return {
              tasks,
              columns: groupTasksByStatus(tasks),
              selectedTaskId: state.selectedTaskId === taskId ? null : state.selectedTaskId,
              completedCache,
              taskOverrides,
            };
          });
        },

        // 드래그앤드롭
        moveTask: async (taskId, newStatus, _newIndex) => {
          const { tasks, updateTask } = get();
          const task = tasks.find((t) => t.id === taskId);

          if (!task || task.status === newStatus) return;

          // ============================================
          // SAFETY CHECK: 실행 전 안전성 검증 (in_progress로 이동 시)
          // ============================================
          if (newStatus === 'in_progress') {
            // 1. 실행 락 확인 및 획득
            if (isTaskLocked(taskId)) {
              log.warn('[KanbanStore] Task is already executing:', taskId);
              set({ error: '이 태스크는 이미 실행 중입니다.' });
              return;
            }

            // 2. 의존성 검증 (재시도가 아닌 경우에만)
            const isRetryFromBlocked = task.status === 'blocked';
            if (!isRetryFromBlocked) {
              const depCheck = checkDependencies(task, tasks);
              if (!depCheck.canExecute) {
                log.warn('[KanbanStore] Dependency check failed:', depCheck.reason);
                // 의존성 경고 표시 (실행은 허용하되 경고)
                updateTask(taskId, {
                  metadata: {
                    ...task.metadata,
                    _dependencyWarning: depCheck.reason,
                    _blockedByTasks: depCheck.blockedBy,
                  }
                });
              }
            }

            // 3. 실행 락 획득
            const lockAcquired = acquireExecutionLock(taskId, 'kanban-move');
            if (!lockAcquired) {
              log.warn('[KanbanStore] Failed to acquire execution lock:', taskId);
              set({ error: '태스크 실행 락 획득에 실패했습니다.' });
              return;
            }
          }

          // completed 또는 다른 상태로 이동 시 락 해제
          if (task.status === 'in_progress' && newStatus !== 'in_progress') {
            releaseExecutionLock(taskId);
          }

          // 낙관적 업데이트
          const isRetrying = task.status === 'blocked' && (newStatus === 'in_progress' || newStatus === 'pending');
          updateTask(taskId, {
            status: newStatus,
            metadata: isRetrying ? { ...task.metadata, _needsReview: true } : task.metadata
          });

          // Notify Plan store immediately
          notifyPlanSync(taskId, newStatus);

          // API 호출
          try {
            const response = await fetch(`/api/tasks/${taskId}/status`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ 
                status: newStatus,
                clearError: isRetrying
              }),
            });

            if (!response.ok) {
              // 롤백
              updateTask(taskId, { status: task.status });
              throw new Error('Failed to update task status');
            }

            // Auto-execute logic moved to useKanbanTaskRunner hook
            // This ensures we can use WebSocket streaming via useNCOTask
            // instead of a blocking fetch call here
            const metadata = typeof task.metadata === 'object' && task.metadata !== null
              ? (task.metadata as Record<string, unknown>)
              : undefined;
            const planId = metadata?.planId as string | undefined;
            const sourceDiscussionId = (metadata?.sourceDiscussionId || metadata?.sourceSessionId) as string | undefined;

            await eventBus.emit<TaskStatusChangedPayload>('TASK_STATUS_CHANGED', {
              taskId,
              previousStatus: task.status as TaskStatusChangedPayload['previousStatus'],
              newStatus: newStatus as TaskStatusChangedPayload['newStatus'],
              reason: 'Kanban status updated by user',
              updatedBy: 'user',
            }, {
              workspaceId: task.workspace || 'NCO-Dashboard',
              planId,
              sessionId: sourceDiscussionId,
              taskId,
            });

            if (newStatus === 'completed') {
              await eventBus.emit<TaskCompletedPayload>('TASK_COMPLETED', {
                taskId,
                result: task.result || 'Task marked completed in Kanban',
                completedBy: 'user',
                sourceDiscussionId,
                planId,
              }, {
                workspaceId: task.workspace || 'NCO-Dashboard',
                planId,
                sessionId: sourceDiscussionId,
                taskId,
              });
            }
          } catch (error) {
            log.error('[KanbanStore] moveTask error:', error);
            // 에러 시 락 해제
            if (newStatus === 'in_progress') {
              releaseExecutionLock(taskId);
            }
            // 롤백
            updateTask(taskId, { status: task.status });
            set({ error: 'Failed to move task' });
          }
        },

        setActiveTask: (taskId) => {
          set({ activeTaskId: taskId });
        },

        // 선택
        selectTask: (taskId) => {
          set({
            selectedTaskId: taskId,
            detailsPanelOpen: taskId !== null,
          });
        },

        openDetailsPanel: () => {
          set({ detailsPanelOpen: true });
        },

        closeDetailsPanel: () => {
          set({ detailsPanelOpen: false, selectedTaskId: null });
        },

        // 필터
        setFilter: (filter) => {
          set((state) => ({
            filter: { ...state.filter, ...filter },
          }));
        },

        clearFilter: () => {
          set({ filter: {} });
        },

        // API 연동
        fetchTasks: async (workspace?: string) => {
          set({ isLoading: true, error: null });

          try {
            // WORKSPACE ISOLATION: Pass workspace to filter tasks server-side
            // This prevents tasks from other workspaces appearing after deletion
            const workspaceParam = workspace ? `&workspace=${encodeURIComponent(workspace)}` : '';
            const response = await fetch(`/api/tasks?limit=100${workspaceParam}`);
            if (!response.ok) throw new Error('Failed to fetch tasks');

            const data = await response.json();
            const tasks: KanbanTask[] = (data.tasks || []).map((t: Record<string, unknown>) => ({
              id: t.id as string || t.taskId as string,
              title: t.title as string || t.task_name as string || 'Untitled',
              description: t.description as string || t.prompt as string,
              status: mapApiStatus(t.status as string),
              assignedTo: t.ai as AIProvider || t.assignedTo as AIProvider,
              // Multi-AI fields
              assignedAIs: Array.isArray(t.assignedAIs) ? (t.assignedAIs as AIProvider[]) : undefined,
              executionMode: t.executionMode as KanbanTask['executionMode'],
              dependencies: Array.isArray(t.dependencies) ? (t.dependencies as string[]) : undefined,
              workspace: (t.workspace as string) || (t.workspace_id as string),
              progress: t.progress as number,
              priority: t.priority as KanbanTask['priority'],
              createdAt: t.createdAt as string || t.created_at as string || new Date().toISOString(),
              updatedAt: t.updatedAt as string || t.updated_at as string,
              result: t.result as string,
              error: t.error as string,
              taskName: t.task_name as string,
              prompt: t.prompt as string,
              tags: Array.isArray(t.tags) ? (t.tags as string[]) : undefined,
              metadata: typeof t.metadata === 'string'
                ? safeParseMetadata(t.metadata)
                : (t.metadata as Record<string, unknown> | undefined),
              planId: t.planId as string || (typeof t.metadata === 'object' && t.metadata ? (t.metadata as Record<string, unknown>).planId as string : undefined),
              source: t.source as string | undefined, // Preserve fallback source marker
            }));

            const cached = get().completedCache;
            const overrides = get().taskOverrides;
            const currentTasks = get().tasks;

            // Create a map of current in_progress tasks for quick lookup
            const inProgressMap = new Map<string, KanbanTask>();
            currentTasks.forEach((t) => {
              if (t.status === 'in_progress') {
                inProgressMap.set(t.id, t);
              }
            });

            const mergedTasks = tasks.map((task) => {
              // Preserve completed task state from cache
              const cachedTask = cached[task.id];
              if (cachedTask && isCompletedStatus(cachedTask.status) && !isCompletedStatus(task.status)) {
                return {
                  ...task,
                  ...cachedTask,
                  status: cachedTask.status,
                  result: cachedTask.result ?? task.result,
                  error: cachedTask.error ?? task.error,
                  progress: cachedTask.progress ?? task.progress,
                  updatedAt: cachedTask.updatedAt ?? task.updatedAt,
                };
              }

              // IMPORTANT: Preserve in_progress task's local state (progress, result, metadata)
              // This prevents fetchTasks from overwriting real-time streaming updates
              const inProgressTask = inProgressMap.get(task.id);
              if (inProgressTask && inProgressTask.status === 'in_progress') {
                // Keep local state for actively executing tasks
                return {
                  ...task, // Server data as base
                  status: inProgressTask.status, // Keep in_progress status
                  progress: inProgressTask.progress ?? task.progress, // Keep local progress
                  result: inProgressTask.result ?? task.result, // Keep streaming result
                  error: inProgressTask.error, // Keep local error state
                  metadata: {
                    ...task.metadata,
                    ...inProgressTask.metadata, // Merge metadata, local takes precedence
                  },
                };
              }

              return task;
            });
            const mergedIds = new Set(mergedTasks.map((task) => task.id));
            // WORKSPACE ISOLATION FIX: Filter cachedOnly by workspace to prevent cross-workspace leakage
            const cachedOnly = Object.values(cached).filter((task) => {
              // Don't include if already in merged tasks
              if (mergedIds.has(task.id)) return false;
              // CRITICAL: Only include cached tasks from the same workspace
              if (workspace && task.workspace && task.workspace !== workspace) return false;
              return true;
            });

            // STABILITY FIX (2026-01-17): DON'T preserve tasks not in API response
            // The API is the source of truth - tasks not in API should not be kept
            // This was causing task count fluctuation as old data was being preserved
            // If tasks need to survive beyond API, they should be in the database
            log.debug('[KanbanStore] Fetch complete:', {
              workspace,
              apiTasks: mergedTasks.length,
              cachedTasks: cachedOnly.length,
              currentTasks: currentTasks.length,
            });

            const normalizedCombined = [...mergedTasks, ...cachedOnly].map(normalizeTask);

            // STABILITY FIX: Deduplicate by ID to prevent count fluctuation
            const seenIds = new Set<string>();
            const deduplicatedTasks = normalizedCombined.filter((task) => {
              if (seenIds.has(task.id)) {
                log.warn('[KanbanStore] Duplicate task ID detected and removed:', task.id);
                return false;
              }
              seenIds.add(task.id);
              return true;
            });

            const combinedTasks = applyTaskOverrides(deduplicatedTasks, overrides);
            const dependencyAwareTasks = deriveDependencies(combinedTasks);

            const completedCache = { ...cached };
            dependencyAwareTasks.forEach((task) => {
              if (isCompletedStatus(task.status)) {
                completedCache[task.id] = task;
              }
            });

            // Log fallback task statistics
            const fallbackTasks = dependencyAwareTasks.filter((t) => t.source === 'fallback');
            if (fallbackTasks.length > 0) {
              log.debug('[KanbanStore] Loaded', fallbackTasks.length, 'fallback tasks (will skip NCO verification)');
            }

            set({
              tasks: dependencyAwareTasks,
              columns: groupTasksByStatus(dependencyAwareTasks),
              completedCache,
              isLoading: false,
            });

            // Verify pending/in_progress tasks AND cached-only tasks (not in API response)
            // IMPORTANT: Exclude fallback source tasks - they only exist in JSON, not NCO API
            const cachedOnlyIds = Object.keys(cached).filter((id) => !mergedIds.has(id));
            const tasksToVerify = [
              ...dependencyAwareTasks.filter((task) =>
                (task.status === 'pending' || task.status === 'in_progress') &&
                task.source !== 'fallback' // Skip fallback tasks - they don't exist in NCO API
              ),
              ...cachedOnlyIds
                .map((id) => cached[id])
                .filter((task) => task.source !== 'fallback'), // Also skip cached fallback tasks
            ].slice(0, 30);

            log.debug('[KanbanStore] Tasks to verify (after fallback filter):', tasksToVerify.length, 'of', combinedTasks.length);

            if (tasksToVerify.length) {
              const staleTaskIds: string[] = [];

              await Promise.allSettled(
                tasksToVerify.map(async (task) => {
                  const statusData = await fetchTaskStatus(task);

                  // Handle 404 - mark task as stale for removal
                  if (statusData && '__notFound' in statusData) {
                    staleTaskIds.push(task.id);
                    return;
                  }

                  if (!statusData) return;
                  const nextStatus = mapApiStatus(statusData.status as string);
                  if (normalizeKanbanStatus(task.status) === nextStatus) return;

                  const updates: Partial<KanbanTask> = {
                    status: nextStatus,
                  };

                  if (nextStatus === 'completed') {
                    updates.progress = 100;
                    if (statusData.response !== undefined && statusData.response !== null) {
                      updates.result = String(statusData.response);
                    }
                    if (statusData.completedAt) {
                      updates.updatedAt = statusData.completedAt as string;
                    }
                  }

                  if (statusData.error) {
                    updates.error = statusData.error as string;
                  }

                  get().updateTask(task.id, updates);
                  await persistTaskUpdates(task.id, updates);
                })
              );

              // STABILITY FIX (2026-01-17):
              // 기존 stale task 제거 로직이 너무 공격적이어서 비활성화
              // 태스크가 API에서 오면 신뢰하고 삭제하지 않음
              // 사용자가 직접 삭제한 경우에만 제거됨
              if (staleTaskIds.length > 0) {
                log.debug('[KanbanStore] Stale task detection disabled for stability. IDs that would have been removed:', staleTaskIds.length);
                // 제거하지 않고 로그만 출력
              }
            }
          } catch (error) {
            log.error('[KanbanStore] fetchTasks error:', error);
            set({ isLoading: false, error: 'Failed to load tasks' });
          }
        },

        createTask: async (taskData) => {
          set({ isLoading: true, error: null });

          try {
            // Determine primary AI - use first from assignedAIs if no single assignedTo
            const primaryAI = taskData.assignedTo ||
              (taskData.assignedAIs && taskData.assignedAIs.length > 0 ? taskData.assignedAIs[0] : 'claude-code');

            const response = await fetch('/api/tasks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ai: primaryAI,
                prompt: taskData.description || taskData.title,
                task_name: taskData.title,
                workspace: taskData.workspace || 'NCO-Dashboard',
                // Include multi-AI fields
                assignedAIs: taskData.assignedAIs,
                executionMode: taskData.executionMode,
                dependencies: taskData.dependencies,
              }),
            });

            if (!response.ok) throw new Error('Failed to create task');

            const data = await response.json();
            const newTask: KanbanTask = {
              id: data.taskId || data.id,
              title: taskData.title || 'New Task',
              description: taskData.description,
              // IMPORTANT: Set prompt for KanbanTaskRunner to execute
              prompt: taskData.prompt || taskData.description || taskData.title,
              status: 'pending',
              assignedTo: primaryAI,
              assignedAIs: taskData.assignedAIs,
              executionMode: taskData.executionMode || ((taskData.assignedAIs?.length ?? 0) > 1 ? 'parallel' : 'single'),
              dependencies: taskData.dependencies,
              workspace: taskData.workspace,
              createdAt: new Date().toISOString(),
              ...taskData,
            };

            get().addTask(newTask);
            set({ isLoading: false });

            return newTask;
          } catch (error) {
            log.error('[KanbanStore] createTask error:', error);
            set({ isLoading: false, error: 'Failed to create task' });
            throw error;
          }
        },

        saveTask: async (taskId, updates) => {
          try {
            const response = await fetch(`/api/tasks/${taskId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(updates),
            });

            if (!response.ok) throw new Error('Failed to save task');

            get().updateTask(taskId, updates);
          } catch (error) {
            log.error('[KanbanStore] saveTask error:', error);
            set({ error: 'Failed to save task' });
            throw error;
          }
        },

        deleteTask: async (taskId) => {
          try {
            const response = await fetch(`/api/tasks/${taskId}`, {
              method: 'DELETE',
            });

            if (!response.ok) throw new Error('Failed to delete task');

            get().removeTask(taskId);
          } catch (error) {
            log.error('[KanbanStore] deleteTask error:', error);
            set({ error: 'Failed to delete task' });
            throw error;
          }
        },

        deleteAllTasks: async () => {
          set({ isLoading: true, error: null });
          try {
            const tasks = get().tasks;
            
            await Promise.all(tasks.map(task => 
              fetch(`/api/tasks/${task.id}`, { method: 'DELETE' })
                .catch(err => log.warn(`Failed to delete task ${task.id}`, err))
            ));
            
            set({
              tasks: [],
              columns: createEmptyColumns(),
              completedCache: {},
              taskOverrides: {},
              selectedTaskId: null,
              activeTaskId: null,
              detailsPanelOpen: false,
              isLoading: false
            });
          } catch (error) {
            log.error('[KanbanStore] deleteAllTasks error:', error);
            set({ isLoading: false, error: 'Failed to delete all tasks' });
            throw error;
          }
        },

        // 상태
        setLoading: (loading) => set({ isLoading: loading }),
        setError: (error) => set({ error }),

        // 유틸
        getTaskById: (taskId) => {
          return get().tasks.find((t) => t.id === taskId);
        },

        getFilteredTasks: () => {
          const { tasks, filter } = get();

          return tasks.filter((task) => {
            if (filter.ai && task.assignedTo !== filter.ai) return false;
            if (filter.workspace && task.workspace !== filter.workspace) return false;
            if (filter.status?.length && !filter.status.includes(task.status)) return false;
            if (filter.search) {
              const search = filter.search.toLowerCase();
              if (
                !task.title.toLowerCase().includes(search) &&
                !task.description?.toLowerCase().includes(search)
              ) {
                return false;
              }
            }
            return true;
          });
        },

        setTaskOverride: (taskId, updates) => {
          set((state) => {
            const taskOverrides = {
              ...state.taskOverrides,
              [taskId]: { ...state.taskOverrides[taskId], ...updates },
            };
            const mergedTasks = applyTaskOverrides(state.tasks, taskOverrides);
            return {
              taskOverrides,
              tasks: mergedTasks,
              columns: groupTasksByStatus(mergedTasks),
            };
          });
        },
      }),
      {
        name: 'kanban-storage',
        partialize: (state) => {
          // STABILITY FIX (2026-01-17): Drastically reduce cache to prevent quota issues
          // Only store most recent 5 completed tasks with minimal data
          const MAX_CACHE_SIZE = 5;
          const MAX_RESULT_LENGTH = 200;

          const entries = Object.entries(state.completedCache);
          const sorted = entries.sort((a, b) => {
            const aTime = (a[1] as KanbanTask).updatedAt || '';
            const bTime = (b[1] as KanbanTask).updatedAt || '';
            return bTime.localeCompare(aTime);
          }).slice(0, MAX_CACHE_SIZE);

          const trimmedCache: Record<string, KanbanTask> = {};
          for (const [id, task] of sorted) {
            trimmedCache[id] = {
              id: task.id,
              title: task.title,
              status: task.status,
              workspace: task.workspace,
              assignedTo: task.assignedTo,
              updatedAt: task.updatedAt,
              result: task.result && task.result.length > MAX_RESULT_LENGTH
                ? task.result.slice(0, MAX_RESULT_LENGTH) + '...'
                : task.result,
            } as KanbanTask;
          }

          return {
            filter: state.filter,
            completedCache: trimmedCache,
            // STABILITY: Don't persist taskOverrides to avoid stale data
            taskOverrides: {},
          };
        },
        // Graceful error handling for localStorage quota exceeded
        storage: {
          getItem: (name) => {
            try {
              const value = localStorage.getItem(name);
              return value ? JSON.parse(value) : null;
            } catch (e) {
              log.warn('[KanbanStore] Failed to read localStorage:', e);
              return null;
            }
          },
          setItem: (name, value) => {
            try {
              localStorage.setItem(name, JSON.stringify(value));
            } catch (e) {
              // QuotaExceededError - clear old data and try again
              log.warn('[KanbanStore] localStorage quota exceeded, clearing cache');
              try {
                // Clear completed cache to make room
                const parsed = typeof value === 'string' ? JSON.parse(value) : value;
                if (parsed.state?.completedCache) {
                  // Keep only most recent 20 completed tasks
                  const entries = Object.entries(parsed.state.completedCache);
                  const sorted = entries.sort((a, b) => {
                    const aTime = (a[1] as KanbanTask).updatedAt || '';
                    const bTime = (b[1] as KanbanTask).updatedAt || '';
                    return bTime.localeCompare(aTime);
                  });
                  parsed.state.completedCache = Object.fromEntries(sorted.slice(0, 20));
                  localStorage.setItem(name, JSON.stringify(parsed));
                  return;
                }
              } catch {
                // Last resort: clear all kanban storage
                log.error('[KanbanStore] Failed to recover, clearing storage');
                localStorage.removeItem(name);
              }
            }
          },
          removeItem: (name) => localStorage.removeItem(name),
        },
        onRehydrateStorage: () => {
          return (state) => {
            if (!state) return;
            // Schedule stale task cleanup after hydration (don't block)
            setTimeout(() => {
              const cachedCount = Object.keys(state.completedCache).length;
              if (cachedCount > 0) {
                log.debug('[KanbanStore] Hydrated with', cachedCount, 'cached tasks. Scheduling cleanup...');
                // cleanupStaleTasks is defined after the store, so we call it via dynamic import
                import('./useKanbanStore').then((mod) => {
                  mod.cleanupStaleTasks().then((removed) => {
                    if (removed > 0) {
                      log.debug('[KanbanStore] Cleanup complete. Removed', removed, 'stale tasks.');
                    }
                  });
                  // Also recover stuck in_progress tasks
                  const recovered = mod.recoverStuckInProgressTasks();
                  if (recovered > 0) {
                    log.debug('[KanbanStore] Recovered', recovered, 'stuck in_progress tasks.');
                  }
                });
              } else {
                // Even if no cached tasks, still check for stuck in_progress tasks
                import('./useKanbanStore').then((mod) => {
                  const recovered = mod.recoverStuckInProgressTasks();
                  if (recovered > 0) {
                    log.debug('[KanbanStore] Recovered', recovered, 'stuck in_progress tasks.');
                  }
                });
              }
            }, 2000); // Wait 2 seconds after hydration to avoid race conditions
          };
        },
      }
    ),
    { name: 'KanbanStore' }
  )
);

// Cleanup stale tasks from localStorage cache on startup
// This runs when the store hydrates to remove tasks that no longer exist
export async function cleanupStaleTasks(): Promise<number> {
  const state = useKanbanStore.getState();
  const cachedIds = Object.keys(state.completedCache);

  if (cachedIds.length === 0) return 0;

  // First, filter out fallback tasks from cleanup check (they don't exist in NCO API)
  const nonFallbackCachedIds = cachedIds.filter((id) => {
    const task = state.completedCache[id];
    return task && task.source !== 'fallback';
  });

  if (nonFallbackCachedIds.length === 0) {
    log.debug('[KanbanStore] All', cachedIds.length, 'cached tasks are fallback source, skipping cleanup');
    return 0;
  }

  log.debug('[KanbanStore] Checking', nonFallbackCachedIds.length, 'non-fallback cached tasks for staleness...');

  const staleIds: string[] = [];

  await Promise.allSettled(
    nonFallbackCachedIds.slice(0, 50).map(async (id) => {
      const task = state.completedCache[id];
      if (!task) return;

      const statusData = await fetchTaskStatus(task);
      if (statusData && '__notFound' in statusData) {
        staleIds.push(id);
      }
    })
  );

  // Double-check: Filter out any remaining fallback source tasks from removal
  const fallbackTaskIds = new Set(
    Object.values(state.completedCache)
      .filter((t) => t.source === 'fallback')
      .map((t) => t.id)
  );
  const actualStaleIds = staleIds.filter((id) => !fallbackTaskIds.has(id));

  if (actualStaleIds.length > 0) {
    log.debug('[KanbanStore] Removing', actualStaleIds.length, 'stale tasks:', actualStaleIds);
    useKanbanStore.setState((state) => {
      const completedCache = { ...state.completedCache };
      const taskOverrides = { ...state.taskOverrides };
      const tasks = state.tasks.filter((t) => !actualStaleIds.includes(t.id));

      actualStaleIds.forEach((id) => {
        delete completedCache[id];
        delete taskOverrides[id];
      });

      return {
        tasks,
        columns: groupTasksByStatus(tasks),
        completedCache,
        taskOverrides,
      };
    });
  } else if (staleIds.length > 0) {
    log.debug('[KanbanStore] All stale tasks are fallback source, skipping cleanup removal');
  }

  return actualStaleIds.length;
}

// Recover stuck in_progress tasks that have been running too long without updates
// This handles cases where server restarts or WebSocket disconnects leave tasks stuck
const STUCK_TASK_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes (reduced from 5 for faster recovery)

export function recoverStuckInProgressTasks(): number {
  const state = useKanbanStore.getState();
  const now = Date.now();
  let recoveredCount = 0;

  const stuckTasks = state.tasks.filter((task) => {
    if (task.status !== 'in_progress') return false;

    // Check execution start time
    const startedAt = task.metadata?._executionStartedAt as string | undefined;
    if (!startedAt || typeof startedAt !== 'string') {
      // No execution time recorded - likely stuck from before tracking was added
      // Check if task has _autoExecuteAttempted but no result
      if (task.metadata?._autoExecuteAttempted && !task.result && !task.error) {
        return true;
      }
      return false;
    }

    const elapsedMs = now - new Date(startedAt).getTime();
    return elapsedMs > STUCK_TASK_THRESHOLD_MS && !task.result && !task.error;
  });

  if (stuckTasks.length > 0) {
    log.debug('[KanbanStore] Found', stuckTasks.length, 'stuck in_progress tasks, recovering...');

    useKanbanStore.setState((state) => {
      const updatedTasks = state.tasks.map((task) => {
        if (stuckTasks.find((st) => st.id === task.id)) {
          recoveredCount++;
          log.debug('[KanbanStore] Recovering stuck task:', task.id, task.title);
          return {
            ...task,
            status: 'pending' as const,
            progress: 0,
            metadata: {
              ...task.metadata,
              _autoExecuteAttempted: false, // Allow re-execution
              _recoveredFromStuck: true,
              _recoveredAt: new Date().toISOString(),
            },
          };
        }
        return task;
      });

      return {
        tasks: updatedTasks,
        columns: groupTasksByStatus(updatedTasks),
      };
    });
  }

  return recoveredCount;
}

// API 상태를 Kanban 상태로 매핑
function mapApiStatus(status: string): KanbanStatus {
  const statusMap: Record<string, KanbanStatus> = {
    pending: 'pending',
    queued: 'pending',
    running: 'in_progress',
    in_progress: 'in_progress',
    blocked: 'blocked',
    failed: 'blocked',
    completed: 'completed',
    done: 'completed',
    success: 'completed',
  };

  return statusMap[status?.toLowerCase()] || 'pending';
}

// 선택자 훅
export function useSelectedTask(): KanbanTask | undefined {
  const selectedTaskId = useKanbanStore((s) => s.selectedTaskId);
  const getTaskById = useKanbanStore((s) => s.getTaskById);
  return selectedTaskId ? getTaskById(selectedTaskId) : undefined;
}

export function useKanbanColumns(): KanbanColumns {
  return useKanbanStore((s) => s.columns);
}

export function useKanbanFilter(): KanbanFilter {
  return useKanbanStore((s) => s.filter);
}

if (typeof window !== 'undefined') {
  (window as any).useKanbanStore = useKanbanStore;
}
