/**
 * useCommanderActivity Hook
 *
 * React hook for subscribing to Commander/Supervisor activity stream.
 * Provides real-time updates of all AI worker activities.
 *
 * @module hooks/useCommanderActivity
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { AIProvider } from '@/types/ai-provider';
import {
  getActivityStream,
  type Activity,
  type CommanderState,
  type ActivityType,
} from '@/lib/commander/activity-stream';

// ============================================================================
// Types
// ============================================================================

export interface UseCommanderActivityOptions {
  /** Maximum number of activities to keep */
  maxActivities?: number;
  /** Filter by activity types */
  filterTypes?: ActivityType[];
  /** Filter by workers */
  filterWorkers?: AIProvider[];
  /** Auto-refresh interval in ms (0 to disable) */
  refreshInterval?: number;
}

export interface UseCommanderActivityReturn {
  /** Recent activities */
  activities: Activity[];
  /** Current commander state */
  state: CommanderState;
  /** Active workers count */
  activeWorkersCount: number;
  /** Active workers list */
  activeWorkers: AIProvider[];
  /** Is there any activity happening */
  isActive: boolean;
  /** Statistics */
  stats: CommanderState['stats'];
  /** Record a new activity */
  record: (activity: Omit<Activity, 'id' | 'timestamp'>) => Activity;
  /** Clear all activities */
  clear: () => void;
  /** Refresh state manually */
  refresh: () => void;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useCommanderActivity(
  options: UseCommanderActivityOptions = {}
): UseCommanderActivityReturn {
  const {
    maxActivities = 100,
    filterTypes,
    filterWorkers,
    refreshInterval = 0,
  } = options;

  const [activities, setActivities] = useState<Activity[]>([]);
  const [state, setState] = useState<CommanderState>(() => getActivityStream().getState());

  // Subscribe to activity stream
  useEffect(() => {
    const stream = getActivityStream();

    // Subscribe to new activities
    const unsubActivity = stream.onActivity((activity) => {
      // Apply filters
      if (filterTypes && !filterTypes.includes(activity.type)) {
        return;
      }
      if (filterWorkers) {
        const workerMatch =
          filterWorkers.includes(activity.worker as AIProvider) ||
          (activity.targetWorker && filterWorkers.includes(activity.targetWorker));
        if (!workerMatch) {
          return;
        }
      }

      setActivities((prev) => {
        const newActivities = [activity, ...prev];
        return newActivities.slice(0, maxActivities);
      });
    });

    // Subscribe to state changes
    const unsubState = stream.onStateChange((newState) => {
      setState(newState);
    });

    // Load initial activities
    const initialActivities = stream.getActivities(maxActivities);
    let filtered = initialActivities;

    if (filterTypes) {
      filtered = filtered.filter((a) => filterTypes.includes(a.type));
    }
    if (filterWorkers) {
      filtered = filtered.filter((a) => {
        const workerMatch =
          filterWorkers.includes(a.worker as AIProvider) ||
          (a.targetWorker && filterWorkers.includes(a.targetWorker));
        return workerMatch;
      });
    }

    setActivities(filtered);

    return () => {
      unsubActivity();
      unsubState();
    };
  }, [maxActivities, filterTypes, filterWorkers]);

  // Auto-refresh interval
  useEffect(() => {
    if (refreshInterval <= 0) return;

    const interval = setInterval(() => {
      setState(getActivityStream().getState());
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [refreshInterval]);

  // Memoized values
  const activeWorkers = useMemo(
    () => Array.from(state.activeWorkers),
    [state.activeWorkers]
  );

  const activeWorkersCount = useMemo(
    () => state.activeWorkers.size,
    [state.activeWorkers]
  );

  const isActive = useMemo(
    () => state.activeWorkers.size > 0,
    [state.activeWorkers]
  );

  // Record activity
  const record = useCallback(
    (activity: Omit<Activity, 'id' | 'timestamp'>) => {
      return getActivityStream().record(activity);
    },
    []
  );

  // Clear activities
  const clear = useCallback(() => {
    getActivityStream().clear();
    setActivities([]);
  }, []);

  // Manual refresh
  const refresh = useCallback(() => {
    const stream = getActivityStream();
    setState(stream.getState());

    let newActivities = stream.getActivities(maxActivities);

    if (filterTypes) {
      newActivities = newActivities.filter((a) => filterTypes.includes(a.type));
    }
    if (filterWorkers) {
      newActivities = newActivities.filter((a) => {
        const workerMatch =
          filterWorkers.includes(a.worker as AIProvider) ||
          (a.targetWorker && filterWorkers.includes(a.targetWorker));
        return workerMatch;
      });
    }

    setActivities(newActivities);
  }, [maxActivities, filterTypes, filterWorkers]);

  return {
    activities,
    state,
    activeWorkersCount,
    activeWorkers,
    isActive,
    stats: state.stats,
    record,
    clear,
    refresh,
  };
}

// ============================================================================
// Specialized Hooks
// ============================================================================

/**
 * Hook for commander-only activities
 */
export function useCommanderCommands(limit: number = 50) {
  return useCommanderActivity({
    maxActivities: limit,
    filterTypes: ['command', 'task_assigned'],
  });
}

/**
 * Hook for worker activities only
 */
export function useWorkerActivities(worker?: AIProvider, limit: number = 50) {
  return useCommanderActivity({
    maxActivities: limit,
    filterTypes: ['task_started', 'task_progress', 'task_completed', 'task_failed'],
    filterWorkers: worker ? [worker] : undefined,
  });
}

/**
 * Hook for verification activities
 */
export function useVerificationActivities(limit: number = 50) {
  return useCommanderActivity({
    maxActivities: limit,
    filterTypes: ['verification'],
  });
}

/**
 * Hook for discussion activities
 */
export function useDiscussionActivities(limit: number = 50) {
  return useCommanderActivity({
    maxActivities: limit,
    filterTypes: ['discussion'],
  });
}

/**
 * Hook for error activities
 */
export function useErrorActivities(limit: number = 50) {
  return useCommanderActivity({
    maxActivities: limit,
    filterTypes: ['error', 'task_failed'],
  });
}

export default useCommanderActivity;
