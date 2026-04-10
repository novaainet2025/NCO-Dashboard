import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useCallback, useState } from 'react';
import { api } from './api';
import { getSSEClient, onTaskCreated, onTaskUpdated, onTaskCompleted, onTaskFailed, onTaskDeleted, onTasksBulkDeleted, onStatsUpdated, onDaemonStatusChanged } from './sse';
import type { MCPServer, Skill, Task } from '../types/api';
import { StaleTime, CacheTime, RefetchInterval, queryKeys as configQueryKeys } from './query-client-config';

// SSE Event Payload Types
interface TaskEventPayload {
  task_id: string;
  status?: string;
  progress?: number;
  ai?: string;
  workspace_id?: string;
}

interface TaskDeletedEventPayload {
  taskId: string;
  ai?: string;
  workspace_id?: string;
}

interface TasksBulkDeletedEventPayload {
  taskIds: string[];
  count?: number;
  workspace_id?: string;
}

// Query Data Types
interface TasksQueryData {
  tasks: Task[];
  total: number;
  returned: number;
}

interface TasksInfiniteQueryData {
  pages: Array<{
    tasks: Task[];
    total: number;
    returned?: number;
  }>;
  pageParams: unknown[];
}

/**
 * useDebounce Hook
 * Delays updating a value until after a specified delay
 * Useful for reducing API calls during rapid user input (e.g., search queries)
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

// Query Keys - Re-exported from query-client-config with backwards-compatible aliases
export const queryKeys = {
  // Core keys from config
  ...configQueryKeys,
  // Backwards-compatible flat aliases (mapped to structured config)
  workspaces: () => configQueryKeys.config.workspaces(),
  mcps: () => configQueryKeys.config.mcps(),
  skills: () => configQueryKeys.config.skills(),
  aiPerformance: () => configQueryKeys.performance.ai(),
  leaderboard: () => configQueryKeys.performance.leaderboard(),
  performanceStats: () => configQueryKeys.performance.stats(),
  systemStatus: () => configQueryKeys.system.status(),
  aiModels: () => configQueryKeys.config.aiModels(),
};

// SSE Connection Hook
export function useSSEConnection() {
  useEffect(() => {
    const client = getSSEClient();
    client.connect();

    return () => {
      client.disconnect();
    };
  }, []);
}

// Tasks
export function useTasks(filters?: { ai?: string; status?: string; workspace?: string; search?: string; limit?: number | string }) {
  const queryClient = useQueryClient();

  // Set up SSE listeners for real-time updates
  const handleTaskCreated = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks(filters) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleTaskUpdated = useCallback((data: TaskEventPayload) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks(filters) });
    queryClient.invalidateQueries({ queryKey: queryKeys.task(data.task_id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleTaskCompleted = useCallback((data: TaskEventPayload) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks(filters) });
    queryClient.invalidateQueries({ queryKey: queryKeys.task(data.task_id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleTaskFailed = useCallback((data: TaskEventPayload) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks(filters) });
    queryClient.invalidateQueries({ queryKey: queryKeys.task(data.task_id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleTaskDeleted = useCallback((data: TaskDeletedEventPayload) => {
    // Optimistic update: immediately remove task from cache
    queryClient.setQueryData(queryKeys.tasks(filters), (old: TasksQueryData | undefined) => {
      if (!old) return old;
      return {
        ...old,
        tasks: old.tasks?.filter((task: Task) => task.id !== data.taskId) || [],
        total: Math.max(0, (old.total || 0) - 1),
        returned: Math.max(0, (old.returned || 0) - 1)
      };
    });
    // Also invalidate to fetch fresh data
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks(filters) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleTasksBulkDeleted = useCallback((data: TasksBulkDeletedEventPayload) => {
    // Optimistic update: immediately remove multiple tasks from cache
    const taskIdsToRemove = new Set(data.taskIds || []);
    queryClient.setQueryData(queryKeys.tasks(filters), (old: TasksQueryData | undefined) => {
      if (!old) return old;
      const filteredTasks = old.tasks?.filter((task: Task) => !taskIdsToRemove.has(task.id)) || [];
      const removedCount = (old.tasks?.length || 0) - filteredTasks.length;
      return {
        ...old,
        tasks: filteredTasks,
        total: Math.max(0, (old.total || 0) - removedCount),
        returned: Math.max(0, (old.returned || 0) - removedCount)
      };
    });
    // Also invalidate to fetch fresh data
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks(filters) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  useEffect(() => {
    const unsubscribeCreated = onTaskCreated(handleTaskCreated);
    const unsubscribeUpdated = onTaskUpdated(handleTaskUpdated);
    const unsubscribeCompleted = onTaskCompleted(handleTaskCompleted);
    const unsubscribeFailed = onTaskFailed(handleTaskFailed);
    const unsubscribeDeleted = onTaskDeleted(handleTaskDeleted);
    const unsubscribeBulkDeleted = onTasksBulkDeleted(handleTasksBulkDeleted);

    return () => {
      unsubscribeCreated();
      unsubscribeUpdated();
      unsubscribeCompleted();
      unsubscribeFailed();
      unsubscribeDeleted();
      unsubscribeBulkDeleted();
    };
  }, [handleTaskCreated, handleTaskUpdated, handleTaskCompleted, handleTaskFailed, handleTaskDeleted, handleTasksBulkDeleted]);

  return useQuery({
    queryKey: queryKeys.tasks(filters),
    queryFn: async () => {
      const result = await api.getTasks(filters);
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Real-time data - short stale time, frequent refetch
    staleTime: StaleTime.REALTIME,
    gcTime: CacheTime.REALTIME,
    refetchInterval: RefetchInterval.REALTIME,
    // Retry configuration handled by global defaults
  });
}

export function useTasksInfinite(filters?: { ai?: string; status?: string; workspace?: string }) {
  const queryClient = useQueryClient();

  // Set up SSE listeners for real-time updates
  const handleCreated = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['tasks-infinite', filters] });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleUpdated = useCallback((data: TaskEventPayload) => {
    queryClient.invalidateQueries({ queryKey: ['tasks-infinite', filters] });
    queryClient.invalidateQueries({ queryKey: queryKeys.task(data.task_id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleCompleted = useCallback((data: TaskEventPayload) => {
    queryClient.invalidateQueries({ queryKey: ['tasks-infinite', filters] });
    queryClient.invalidateQueries({ queryKey: queryKeys.task(data.task_id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleFailed = useCallback((data: TaskEventPayload) => {
    queryClient.invalidateQueries({ queryKey: ['tasks-infinite', filters] });
    queryClient.invalidateQueries({ queryKey: queryKeys.task(data.task_id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleDeleted = useCallback((data: TaskDeletedEventPayload) => {
    // Optimistic update: immediately remove task from infinite query cache
    queryClient.setQueryData(['tasks-infinite', filters], (old: TasksInfiniteQueryData | undefined) => {
      if (!old?.pages) return old;
      return {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          tasks: page.tasks?.filter((task: Task) => task.id !== data.taskId) || [],
          total: Math.max(0, (page.total || 0) - 1)
        }))
      };
    });
    queryClient.invalidateQueries({ queryKey: ['tasks-infinite', filters] });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  const handleBulkDeleted = useCallback((data: TasksBulkDeletedEventPayload) => {
    // Optimistic update: immediately remove multiple tasks from infinite query cache
    const taskIdsToRemove = new Set(data.taskIds || []);
    queryClient.setQueryData(['tasks-infinite', filters], (old: TasksInfiniteQueryData | undefined) => {
      if (!old?.pages) return old;
      return {
        ...old,
        pages: old.pages.map((page) => {
          const filteredTasks = page.tasks?.filter((task: Task) => !taskIdsToRemove.has(task.id)) || [];
          const removedCount = (page.tasks?.length || 0) - filteredTasks.length;
          return {
            ...page,
            tasks: filteredTasks,
            total: Math.max(0, (page.total || 0) - removedCount)
          };
        })
      };
    });
    queryClient.invalidateQueries({ queryKey: ['tasks-infinite', filters] });
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient, filters]);

  useEffect(() => {
    const unsubscribeCreated = onTaskCreated(handleCreated);
    const unsubscribeUpdated = onTaskUpdated(handleUpdated);
    const unsubscribeCompleted = onTaskCompleted(handleCompleted);
    const unsubscribeFailed = onTaskFailed(handleFailed);
    const unsubscribeDeleted = onTaskDeleted(handleDeleted);
    const unsubscribeBulkDeleted = onTasksBulkDeleted(handleBulkDeleted);

    return () => {
      unsubscribeCreated();
      unsubscribeUpdated();
      unsubscribeCompleted();
      unsubscribeFailed();
      unsubscribeDeleted();
      unsubscribeBulkDeleted();
    };
  }, [handleCreated, handleUpdated, handleCompleted, handleFailed, handleDeleted, handleBulkDeleted]);

  return useInfiniteQuery({
    queryKey: ['tasks-infinite', filters],
    queryFn: async ({ pageParam }) => {
      const result = await api.getTasks({ ...filters, offset: pageParam, limit: 50 });
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    getNextPageParam: (lastPage, pages) => {
      return lastPage.tasks?.length === 50 ? pages.length * 50 : undefined;
    },
    initialPageParam: 0,
  });
}

export function useTask(id: string) {
  return useQuery({
    queryKey: queryKeys.task(id),
    queryFn: async () => {
      const result = await api.getTask(id);
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    enabled: !!id,
    // Individual task - moderate caching
    staleTime: StaleTime.REALTIME,
    gcTime: CacheTime.FREQUENT,
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.deleteTask(id),
    onMutate: async (taskId: string) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks() });

      // Snapshot the previous value
      const previousTasks = queryClient.getQueriesData({ queryKey: queryKeys.tasks() });

      // Optimistically update all task queries
      queryClient.setQueriesData({ queryKey: queryKeys.tasks() }, (old: TasksQueryData | undefined) => {
        if (!old) return old;
        return {
          ...old,
          tasks: old.tasks?.filter((task: Task) => task.id !== taskId) || [],
          total: Math.max(0, (old.total || 0) - 1),
          returned: Math.max(0, (old.returned || 0) - 1)
        };
      });

      return { previousTasks };
    },
    onError: (_err, _taskId, context) => {
      // Rollback on error
      if (context?.previousTasks) {
        context.previousTasks.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
    },
    onSettled: () => {
      // Always refetch after error or success
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks() });
      queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

export function useDeleteTasks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) => api.deleteTasks(ids),
    onMutate: async (taskIds: string[]) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks() });

      // Snapshot the previous value
      const previousTasks = queryClient.getQueriesData({ queryKey: queryKeys.tasks() });

      // Optimistically update all task queries
      const taskIdsToRemove = new Set(taskIds);
      queryClient.setQueriesData({ queryKey: queryKeys.tasks() }, (old: TasksQueryData | undefined) => {
        if (!old) return old;
        const filteredTasks = old.tasks?.filter((task: Task) => !taskIdsToRemove.has(task.id)) || [];
        const removedCount = (old.tasks?.length || 0) - filteredTasks.length;
        return {
          ...old,
          tasks: filteredTasks,
          total: Math.max(0, (old.total || 0) - removedCount),
          returned: Math.max(0, (old.returned || 0) - removedCount)
        };
      });

      return { previousTasks };
    },
    onError: (_err, _taskIds, context) => {
      // Rollback on error
      if (context?.previousTasks) {
        context.previousTasks.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
    },
    onSettled: () => {
      // Always refetch after error or success
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks() });
      queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
    },
  });
}

// Stats
export function useStats() {
  const queryClient = useQueryClient();

  const handleStatsUpdated = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.stats() });
  }, [queryClient]);

  useEffect(() => {
    const unsubscribe = onStatsUpdated(handleStatsUpdated);
    return unsubscribe;
  }, [handleStatsUpdated]);

  return useQuery({
    queryKey: queryKeys.stats(),
    queryFn: async () => {
      const result = await api.getStats();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Stats updated moderately - 1m stale time
    staleTime: StaleTime.STATS,
    gcTime: CacheTime.MODERATE,
    refetchInterval: RefetchInterval.STATS,
  });
}

// Daemons
export function useDaemons() {
  const queryClient = useQueryClient();

  const handleDaemonStatusChanged = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.daemons() });
  }, [queryClient]);

  useEffect(() => {
    const unsubscribe = onDaemonStatusChanged(handleDaemonStatusChanged);
    return unsubscribe;
  }, [handleDaemonStatusChanged]);

  return useQuery({
    queryKey: queryKeys.daemons(),
    queryFn: async () => {
      const result = await api.getDaemons();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Daemon status - frequent updates
    staleTime: StaleTime.HEALTH,
    gcTime: CacheTime.FREQUENT,
    refetchInterval: RefetchInterval.HEALTH,
  });
}

// Queues
export function useQueues() {
  return useQuery({
    queryKey: queryKeys.queues(),
    queryFn: async () => {
      const result = await api.getQueues();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Queue status - real-time monitoring
    staleTime: StaleTime.REALTIME,
    gcTime: CacheTime.REALTIME,
    refetchInterval: RefetchInterval.REALTIME,
  });
}

// Workspaces
export function useWorkspaces() {
  return useQuery({
    queryKey: queryKeys.workspaces(),
    queryFn: async () => {
      const result = await api.getWorkspaces();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Workspaces - static/config data, aggressive caching
    staleTime: StaleTime.CONFIG,
    gcTime: CacheTime.STATIC,
    refetchInterval: RefetchInterval.NONE,
  });
}

// MCPs
export function useMCPs() {
  return useQuery({
    queryKey: queryKeys.mcps(),
    queryFn: async () => {
      const result = await api.getMCPs();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // MCP configuration - static data
    staleTime: StaleTime.CONFIG,
    gcTime: CacheTime.STATIC,
    refetchInterval: RefetchInterval.NONE,
  });
}

export function useAddMCP() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mcp: Omit<MCPServer, 'enabled'>) => api.addMCP(mcp),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.mcps() });
    },
  });
}

export function useUpdateMCP() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mcp: MCPServer) =>
      api.updateMCP(mcp.name, mcp.enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.mcps() });
    },
  });
}

export function useDeleteMCP() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => api.deleteMCP(name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.mcps() });
    },
  });
}

// Skills
export function useSkills() {
  return useQuery({
    queryKey: queryKeys.skills(),
    queryFn: async () => {
      const result = await api.getSkills();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Skills configuration - static data
    staleTime: StaleTime.CONFIG,
    gcTime: CacheTime.STATIC,
    refetchInterval: RefetchInterval.NONE,
  });
}

export function useAddSkill() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (skill: Omit<Skill, 'enabled'>) => api.addSkill(skill),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.skills() });
    },
  });
}

export function useUpdateSkill() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (skill: Skill) =>
      api.updateSkill(skill.name, skill.enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.skills() });
    },
  });
}

export function useDeleteSkill() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => api.deleteSkill(name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.skills() });
    },
  });
}

// Performance
export function useAIPerformance() {
  return useQuery({
    queryKey: queryKeys.aiPerformance(),
    queryFn: async () => {
      const result = await api.getAIPerformance();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Performance metrics - moderate updates
    staleTime: StaleTime.STATS,
    gcTime: CacheTime.MODERATE,
    refetchInterval: RefetchInterval.STATS,
  });
}

export function useLeaderboard() {
  return useQuery({
    queryKey: queryKeys.leaderboard(),
    queryFn: async () => {
      const result = await api.getLeaderboard();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Leaderboard - moderate updates
    staleTime: StaleTime.STATS,
    gcTime: CacheTime.MODERATE,
    refetchInterval: RefetchInterval.STATS,
  });
}

export function usePerformanceStats() {
  return useQuery({
    queryKey: queryKeys.performanceStats(),
    queryFn: async () => {
      const result = await api.getPerformanceStats();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // Performance stats - moderate updates
    staleTime: StaleTime.STATS,
    gcTime: CacheTime.MODERATE,
    refetchInterval: RefetchInterval.STATS,
  });
}

// System
export function useSystemStatus() {
  return useQuery({
    queryKey: queryKeys.systemStatus(),
    queryFn: async () => {
      const result = await api.getSystemStatus();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // System status - critical monitoring
    staleTime: StaleTime.HEALTH,
    gcTime: CacheTime.FREQUENT,
    refetchInterval: RefetchInterval.SYSTEM,
  });
}

export function useAIModels() {
  return useQuery({
    queryKey: queryKeys.aiModels(),
    queryFn: async () => {
      const result = await api.getAIModels();
      if (!result.success) {
        throw result.error;
      }
      return result.data;
    },
    // AI models - static configuration
    staleTime: StaleTime.STATIC,
    gcTime: CacheTime.STATIC,
    refetchInterval: RefetchInterval.NONE,
  });
}
