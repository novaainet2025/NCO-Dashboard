import React from 'react';
import { CheckCircle2, Clock, Loader2, XCircle, AlertCircle } from 'lucide-react';
import type { Task, TaskStatus } from '@/types/api';

interface TaskProgressTrackerProps {
  task: Task;
  showDetails?: boolean;
  showTimestamps?: boolean;
  onTaskClick?: () => void;
  className?: string;
}

/**
 * TaskProgressTracker - Display task progress with visual indicators
 *
 * @param task - Task object to display
 * @param showDetails - Show detailed task information
 * @param showTimestamps - Show created/updated timestamps
 * @param onTaskClick - Callback when task is clicked
 * @param className - Additional CSS classes
 */
export const TaskProgressTracker = React.memo(function TaskProgressTracker({
  task,
  showDetails = false,
  showTimestamps = false,
  onTaskClick,
  className = ''
}: TaskProgressTrackerProps) {
  // Status icon mapping
  const getStatusIcon = (status: TaskStatus) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'running':
        return <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />;
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'pending':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      case 'invalid':
        return <AlertCircle className="h-5 w-5 text-gray-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-500" />;
    }
  };

  // Progress bar color
  const getProgressColor = (status: TaskStatus) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500';
      case 'running':
        return 'bg-blue-500';
      case 'failed':
        return 'bg-red-500';
      case 'pending':
        return 'bg-yellow-500';
      default:
        return 'bg-gray-500';
    }
  };

  // Format duration
  const formatDuration = (ms?: number) => {
    if (!ms) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  // Format timestamp
  const formatTimestamp = (timestamp?: string) => {
    if (!timestamp) return 'N/A';
    try {
      const date = new Date(timestamp);
      return date.toLocaleString();
    } catch {
      return 'Invalid date';
    }
  };

  const progress = task.progress || 0;

  return (
    <div
      className={`bg-card border rounded-lg p-4 hover:shadow-md transition-shadow ${
        onTaskClick ? 'cursor-pointer' : ''
      } ${className}`}
      onClick={onTaskClick}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        {/* Status Icon */}
        <div className="flex-shrink-0 mt-0.5">
          {getStatusIcon(task.status)}
        </div>

        {/* Task Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-foreground truncate">
                {task.task_name || 'Untitled Task'}
              </h3>
              {task.description && (
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  {task.description}
                </p>
              )}
            </div>

            {/* Status Badge */}
            <span className={`flex-shrink-0 px-2 py-1 rounded text-xs font-medium capitalize ${
              task.status === 'completed' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
              task.status === 'running' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' :
              task.status === 'failed' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
              task.status === 'pending' ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400' :
              'bg-gray-100 dark:bg-background/30 text-gray-700 dark:text-gray-400'
            }`}>
              {task.status}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>Progress</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${getProgressColor(task.status)}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Details */}
          {showDetails && (
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">AI:</span>
                <span className="ml-2 font-medium capitalize text-foreground">{task.to}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Duration:</span>
                <span className="ml-2 font-medium text-foreground">
                  {formatDuration(task.duration_ms)}
                </span>
              </div>
              {task.workspace_id && (
                <div>
                  <span className="text-muted-foreground">Workspace:</span>
                  <span className="ml-2 font-medium text-foreground">
                    {task.workspace_name || task.workspace_id}
                  </span>
                </div>
              )}
              {task.from && (
                <div>
                  <span className="text-muted-foreground">From:</span>
                  <span className="ml-2 font-medium text-foreground">{task.from}</span>
                </div>
              )}
            </div>
          )}

          {/* Timestamps */}
          {showTimestamps && (
            <div className="mt-3 pt-3 border-t text-xs text-muted-foreground">
              <div className="flex items-center justify-between">
                <span>Created: {formatTimestamp(task.created_at)}</span>
                {task.updated_at && (
                  <span>Updated: {formatTimestamp(task.updated_at)}</span>
                )}
              </div>
            </div>
          )}

          {/* Error Message */}
          {task.error && (
            <div className="mt-3 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-xs text-red-700 dark:text-red-400">
              <span className="font-semibold">Error:</span> {task.error}
            </div>
          )}

          {/* Result Preview */}
          {task.result && task.status === 'completed' && (
            <div className="mt-3 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-xs text-green-700 dark:text-green-400">
              <span className="font-semibold">Result:</span>{' '}
              <span className="line-clamp-2">{task.result}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
