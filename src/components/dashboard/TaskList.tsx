import React, { useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';
import { useTasks, useDeleteTask } from '@/lib/hooks';
import { useToast } from '@/components/common/Toast';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { Task } from '@/types/api';

interface TaskListProps {
  filters?: {
    ai?: string;
    status?: string;
    workspace?: string;
    search?: string;
  };
  maxItems?: number;
  showActions?: boolean;
}

export const TaskList = React.memo(function TaskList({ filters, maxItems = 50, showActions = true }: TaskListProps) {
  const { data, isLoading, error, refetch } = useTasks(filters);
  const deleteTask = useDeleteTask();
  const toast = useToast();
  
  const [filteredTasks, setFilteredTasks] = useState<Task[]>([]);
  const [wrongTypeErrors, setWrongTypeErrors] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!data?.tasks) {
      setFilteredTasks([]);
      return;
    }

    try {
      // Filter out tasks with WRONGTYPE errors
      const validTasks: Task[] = [];
      const wrongTypeTaskIds = new Set<string>();

      for (const task of data.tasks) {
        try {
          // Validate task structure
          if (!task || typeof task !== 'object') {
            // Task is invalid, skip it
            wrongTypeTaskIds.add('unknown');
            continue;
          }

          // Check for required fields
          if (!task.id || !task.status || !task.created_at) {
            wrongTypeTaskIds.add(task.id || 'unknown');
            continue;
          }

          // Try to parse dates to catch corruption
          try {
            if (task.created_at) {
              const createdDate = new Date(task.created_at);
              if (isNaN(createdDate.getTime())) {
                wrongTypeTaskIds.add(task.id);
                continue;
              }
            }
            if (task.updated_at) {
              const updatedDate = new Date(task.updated_at);
              if (isNaN(updatedDate.getTime())) {
                wrongTypeTaskIds.add(task.id);
                continue;
              }
            }
          } catch (dateError) {
            wrongTypeTaskIds.add(task.id);
            continue;
          }

          validTasks.push(task);
        } catch (err) {
          // Catch WRONGTYPE or any other errors during task processing
          const errorMessage = err instanceof Error ? err.message : String(err);
          
          if (
            errorMessage.includes('WRONGTYPE') ||
            errorMessage.includes('wrongtype') ||
            errorMessage.includes('Wrong Type') ||
            err instanceof TypeError
          ) {
            wrongTypeTaskIds.add(task?.id || 'unknown');
            if (import.meta.env.DEV) {
              // [REMOVED] console.error(`WRONGTYPE error for task ${task?.id}:`, err);
            }
          } else {
            // Unknown error, still filter it out to be safe
            wrongTypeTaskIds.add(task?.id || 'unknown');
            if (import.meta.env.DEV) {
              // [REMOVED] console.warn(`Unknown error for task ${task?.id}:`, err);
            }
          }
        }
      }

      setWrongTypeErrors(wrongTypeTaskIds);
      
      // Apply maxItems limit
      const limitedTasks = validTasks.slice(0, maxItems);
      setFilteredTasks(limitedTasks);

      // Show user-friendly notification if errors were found
      if (wrongTypeTaskIds.size > 0) {
        toast.warning(
          `${wrongTypeTaskIds.size} task${wrongTypeTaskIds.size > 1 ? 's' : ''} with corrupted data filtered automatically`,
          5000
        );
      }
    } catch (err) {
      // Handle errors during filtering
      const errorMessage = err instanceof Error ? err.message : String(err);
      
      if (
        errorMessage.includes('WRONGTYPE') ||
        errorMessage.includes('wrongtype') ||
        errorMessage.includes('Wrong Type')
      ) {
        toast.error('Some tasks have corrupted data and were filtered automatically');
        if (import.meta.env.DEV) {
          // [REMOVED] console.error('WRONGTYPE error during task filtering:', err);
        }
      } else {
        toast.error('Error loading tasks');
        // [REMOVED] console.error('Task loading error:', err);
      }
      
      setFilteredTasks([]);
    }
  }, [data?.tasks, maxItems, toast]);

  const handleDelete = async (taskId: string) => {
    if (confirm('Delete this task?')) {
      try {
        await deleteTask.mutateAsync(taskId);
        toast.success('Task deleted successfully');
      } catch (err) {
        toast.error(`Failed to delete task: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }
  };

  const handleCleanupCorrupted = async () => {
    if (wrongTypeErrors.size === 0) return;
    
    if (confirm(`Delete ${wrongTypeErrors.size} corrupted task${wrongTypeErrors.size > 1 ? 's' : ''}?`)) {
      try {
        const deletePromises = Array.from(wrongTypeErrors).map((taskId) =>
          fetch(`/api/tasks/${taskId}`, { method: 'DELETE' }).catch(() => {
            // Ignore individual errors
          })
        );
        
        await Promise.allSettled(deletePromises);
        toast.success(`Attempted to clean up ${wrongTypeErrors.size} corrupted task${wrongTypeErrors.size > 1 ? 's' : ''}`);
        setWrongTypeErrors(new Set());
        await refetch();
      } catch (err) {
        toast.error('Error cleaning up corrupted tasks');
        // [REMOVED] console.error('Cleanup error:', err);
      }
    }
  };

  // Handle API-level WRONGTYPE errors
  if (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    if (
      errorMessage.includes('WRONGTYPE') ||
      errorMessage.includes('wrongtype') ||
      errorMessage.includes('Wrong Type')
    ) {
      return (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-400 dark:border-yellow-600 rounded-lg p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                Data Corruption Detected
              </h3>
              <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-4">
                Some tasks have corrupted data. The system has filtered them automatically.
              </p>
              <button
                onClick={() => refetch()}
                className="px-3 py-1.5 bg-yellow-600 hover:bg-yellow-700 dark:bg-yellow-700 dark:hover:bg-yellow-800 text-white rounded text-sm font-medium transition-colors flex items-center gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                Retry Loading
              </button>
            </div>
          </div>
          {import.meta.env.DEV && (
            <details className="mt-4">
              <summary className="text-xs text-yellow-600 dark:text-yellow-400 cursor-pointer">
                Error Details (Dev Mode)
              </summary>
              <pre className="mt-2 p-2 bg-yellow-100 dark:bg-yellow-900/40 rounded text-xs overflow-auto">
                {errorMessage}
              </pre>
            </details>
          )}
        </div>
      );
    }
    
    // Other errors
    return (
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-destructive">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5" />
          <span>Failed to load tasks: {errorMessage}</span>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Warning banner for corrupted tasks */}
      {wrongTypeErrors.size > 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-400 dark:border-yellow-600 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
              <div>
                <p className="text-sm font-semibold text-yellow-800 dark:text-yellow-200">
                  {wrongTypeErrors.size} corrupted task{wrongTypeErrors.size > 1 ? 's' : ''} detected
                </p>
                <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-0.5">
                  These tasks have corrupted data. The system has filtered them automatically.
                </p>
              </div>
            </div>
            <button
              onClick={handleCleanupCorrupted}
              className="px-3 py-1.5 bg-yellow-600 hover:bg-yellow-700 dark:bg-yellow-700 dark:hover:bg-yellow-800 text-white rounded text-sm font-medium transition-colors flex items-center gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Clean Up
            </button>
          </div>
        </div>
      )}

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="bg-muted/50 border rounded-lg p-8 text-center">
          <p className="text-lg font-medium">No tasks found</p>
          <p className="text-sm text-muted-foreground mt-2">
            {wrongTypeErrors.size > 0
              ? 'All valid tasks have been displayed. Corrupted tasks are hidden.'
              : 'No tasks match the current filters.'}
          </p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="p-3 text-left">Status</th>
                  <th className="p-3 text-left">Task Name</th>
                  <th className="p-3 text-left">AI Agent</th>
                  <th className="p-3 text-left">Created</th>
                  {showActions && <th className="p-3 text-left">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredTasks.map((task) => (
                  <tr key={task.id} className="hover:bg-muted/30 transition-colors">
                    <td className="p-3">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="p-3">
                      <div className="max-w-xs">
                        <div className="font-medium truncate">{task.task_name || 'Untitled'}</div>
                        {task.description && (
                          <div className="text-xs text-muted-foreground truncate mt-1">
                            {task.description}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="capitalize font-medium">{task.to}</span>
                    </td>
                    <td className="p-3">
                      <span className="text-sm text-muted-foreground">
                        {(() => {
                          try {
                            if (!task.created_at) return 'N/A';
                            const date = new Date(task.created_at);
                            if (isNaN(date.getTime())) return 'Invalid date';
                            return formatDistanceToNow(date, { addSuffix: true });
                          } catch (e) {
                            return 'Invalid date';
                          }
                        })()}
                      </span>
                    </td>
                    {showActions && (
                      <td className="p-3">
                        <button
                          onClick={() => handleDelete(task.id)}
                          className="p-1.5 hover:bg-destructive/10 text-destructive rounded transition-colors"
                          title="Delete task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
});
