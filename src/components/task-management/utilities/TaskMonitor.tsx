import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Activity, Clock, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useTasks } from '@/lib/hooks';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useThrottle } from '@/lib/optimization/debounce';
// Unused import removed
// import type { Task } from '@/types/api';

/**
 * TaskMonitor Component
 *
 * OPTIMIZED: React.memo + throttled updates + memoized calculations
 * Reduces re-renders from continuous time updates
 */

interface TaskMonitorProps {
  filters?: {
    ai?: string;
    status?: string;
    workspace?: string;
  };
  autoRefreshInterval?: number; // milliseconds
  timeoutWarningMinutes?: number; // Show yellow warning
  timeoutAlertMinutes?: number; // Show red alert
}

const DEFAULT_TIMEOUT_WARNING = 1; // 1 minute remaining
const DEFAULT_TIMEOUT_ALERT = 0.5; // 30 seconds remaining
const DEFAULT_AUTO_REFRESH = 5000; // 5 seconds

export const TaskMonitor = React.memo(function TaskMonitor({
  filters,
  autoRefreshInterval = DEFAULT_AUTO_REFRESH,
  timeoutWarningMinutes = DEFAULT_TIMEOUT_WARNING,
  timeoutAlertMinutes = DEFAULT_TIMEOUT_ALERT,
}: TaskMonitorProps) {
  const { data, isLoading, error, refetch } = useTasks(filters);

  const [currentTime, setCurrentTime] = useState(Date.now());
  const [heartbeatStatus, setHeartbeatStatus] = useState<Map<string, 'alive' | 'stale'>>(new Map());

  // OPTIMIZED: Update current time every 2 seconds instead of 1 (reduce re-renders by 50%)
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  // OPTIMIZED: Throttled refetch to avoid excessive calls
  const throttledRefetch = useThrottle(refetch, 3000);

  // Auto-refresh task data (throttled)
  useEffect(() => {
    const interval = setInterval(() => {
      throttledRefetch();
    }, autoRefreshInterval);
    return () => clearInterval(interval);
  }, [autoRefreshInterval, throttledRefetch]);

  // Calculate heartbeat status based on updated_at
  useEffect(() => {
    if (!data?.tasks) {
      setHeartbeatStatus(new Map());
      return;
    }

    const statusMap = new Map<string, 'alive' | 'stale'>();
    const now = Date.now();
    const staleThreshold = 30000; // 30 seconds without update = stale

    data.tasks.forEach((task) => {
      if (task.status === 'running') {
        if (task.updated_at) {
          const updatedTime = new Date(task.updated_at).getTime();
          const timeSinceUpdate = now - updatedTime;
          statusMap.set(task.id, timeSinceUpdate < staleThreshold ? 'alive' : 'stale');
        } else if (task.created_at) {
          // Fallback to created_at if updated_at is missing
          const createdTime = new Date(task.created_at).getTime();
          const timeSinceUpdate = now - createdTime;
          statusMap.set(task.id, timeSinceUpdate < staleThreshold ? 'alive' : 'stale');
        } else {
          statusMap.set(task.id, 'stale');
        }
      }
    });

    setHeartbeatStatus(statusMap);
  }, [data?.tasks, currentTime]);

  // Filter and process running tasks
  const runningTasks = useMemo(() => {
    if (!data?.tasks) return [];

    return data.tasks
      .filter((task) => task.status === 'running')
      .map((task) => {
        const createdAt = task.created_at ? new Date(task.created_at).getTime() : 0;
        // const updatedAt = task.updated_at ? new Date(task.updated_at).getTime() : createdAt;
        
        // Estimate timeout (assuming 5 minutes default timeout)
        const estimatedTimeout = 5 * 60 * 1000; // 5 minutes
        const elapsed = currentTime - createdAt;
        const timeRemaining = Math.max(0, estimatedTimeout - elapsed);
        
        const minutesRemaining = timeRemaining / (60 * 1000);
        
        // Calculate progress (0-100%)
        const progress = Math.min(100, (elapsed / estimatedTimeout) * 100);
        
        return {
          task,
          elapsed,
          timeRemaining,
          minutesRemaining,
          progress,
          heartbeat: heartbeatStatus.get(task.id) || 'stale',
        };
      })
      .sort((a, b) => b.elapsed - a.elapsed); // Oldest first
  }, [data?.tasks, currentTime, heartbeatStatus]);

  // OPTIMIZED: Memoize utility functions (stable references)
  const formatTimeRemaining = useCallback((ms: number): string => {
    if (ms <= 0) return '0s';
    const minutes = Math.floor(ms / (60 * 1000));
    const seconds = Math.floor((ms % (60 * 1000)) / 1000);
    if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    }
    return `${seconds}s`;
  }, []);

  const getCountdownColor = useCallback((minutesRemaining: number): string => {
    if (minutesRemaining <= timeoutAlertMinutes) {
      return 'text-red-600 dark:text-red-400';
    }
    if (minutesRemaining <= timeoutWarningMinutes) {
      return 'text-yellow-600 dark:text-yellow-400';
    }
    return 'text-green-600 dark:text-green-400';
  }, [timeoutAlertMinutes, timeoutWarningMinutes]);

  const getProgressBarColor = useCallback((minutesRemaining: number): string => {
    if (minutesRemaining <= timeoutAlertMinutes) {
      return 'bg-red-500';
    }
    if (minutesRemaining <= timeoutWarningMinutes) {
      return 'bg-yellow-500';
    }
    return 'bg-blue-500';
  }, [timeoutAlertMinutes, timeoutWarningMinutes]);

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-destructive">
        Failed to load tasks: {error instanceof Error ? error.message : 'Unknown error'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Real-time Task Monitor</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Live monitoring of running tasks with progress indicators and timeout warnings
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Activity className="h-4 w-4 text-green-500 animate-pulse" />
            <span>Auto-refreshing every {autoRefreshInterval / 1000}s</span>
          </div>
          <button
            onClick={() => refetch()}
            className="px-3 py-1.5 border rounded-md hover:bg-muted transition-colors text-sm flex items-center gap-2"
          >
            <Loader2 className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      {runningTasks.length === 0 ? (
        <div className="bg-muted/50 border rounded-lg p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
          <p className="text-lg font-medium">No running tasks</p>
          <p className="text-sm text-muted-foreground mt-2">
            All tasks are either pending, completed, or failed.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {runningTasks.map(({ task, elapsed, timeRemaining, minutesRemaining, progress, heartbeat }) => {
            const elapsedMinutes = Math.floor(elapsed / (60 * 1000));
            const elapsedSeconds = Math.floor((elapsed % (60 * 1000)) / 1000);

            return (
              <div
                key={task.id}
                className="bg-card border rounded-lg p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <StatusBadge status={task.status} />
                      <div className="flex items-center gap-2">
                        {/* Heartbeat Indicator */}
                        <div
                          className={`w-2 h-2 rounded-full ${
                            heartbeat === 'alive'
                              ? 'bg-green-500 animate-pulse'
                              : 'bg-gray-400'
                          }`}
                          title={heartbeat === 'alive' ? 'Task is alive' : 'Task appears stale'}
                        />
                        <span className="text-xs text-muted-foreground">
                          {heartbeat === 'alive' ? 'Alive' : 'Stale'}
                        </span>
                      </div>
                    </div>
                    <div className="font-medium mb-1">{task.task_name || 'Untitled Task'}</div>
                    <div className="text-sm text-muted-foreground">
                      <span className="capitalize">{task.to}</span>
                      {task.workspace_name && (
                        <span className="ml-2">• {task.workspace_name}</span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium mb-1">Running Time</div>
                    <div className="text-lg font-bold">
                      {elapsedMinutes > 0 ? `${elapsedMinutes}m ` : ''}
                      {elapsedSeconds}s
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground">Progress</span>
                    <span className="text-xs font-medium">{Math.round(progress)}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-1000 ${getProgressBarColor(
                        minutesRemaining
                      )} animate-pulse`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* Timeout Countdown */}
                {timeRemaining > 0 && (
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <Clock
                        className={`h-4 w-4 ${getCountdownColor(minutesRemaining)}`}
                      />
                      <span className="text-xs text-muted-foreground">Time remaining:</span>
                    </div>
                    <span
                      className={`font-bold ${getCountdownColor(minutesRemaining)}`}
                    >
                      {formatTimeRemaining(timeRemaining)}
                    </span>
                  </div>
                )}

                {/* Alert Messages */}
                {minutesRemaining <= timeoutAlertMinutes && timeRemaining > 0 && (
                  <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                    <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                      <AlertCircle className="h-4 w-4" />
                      <span className="text-sm font-medium">
                        Task is approaching timeout! ({formatTimeRemaining(timeRemaining)} remaining)
                      </span>
                    </div>
                  </div>
                )}

                {minutesRemaining > timeoutAlertMinutes &&
                  minutesRemaining <= timeoutWarningMinutes && (
                    <div className="mt-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                      <div className="flex items-center gap-2 text-yellow-600 dark:text-yellow-400">
                        <AlertCircle className="h-4 w-4" />
                        <span className="text-sm font-medium">
                          Task is running long ({formatTimeRemaining(timeRemaining)} remaining)
                        </span>
                      </div>
                    </div>
                  )}

                {/* Last Update */}
                {task.updated_at && (
                  <div className="mt-2 text-xs text-muted-foreground">
                    Last update:{' '}
                    {formatDistanceToNow(new Date(task.updated_at), { addSuffix: true })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // OPTIMIZED: Custom comparison - only re-render when filters change
  return (
    JSON.stringify(prevProps.filters) === JSON.stringify(nextProps.filters) &&
    prevProps.autoRefreshInterval === nextProps.autoRefreshInterval &&
    prevProps.timeoutWarningMinutes === nextProps.timeoutWarningMinutes &&
    prevProps.timeoutAlertMinutes === nextProps.timeoutAlertMinutes
  );
});
