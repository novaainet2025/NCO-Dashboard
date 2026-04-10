import React, { useState, useMemo, useCallback } from 'react';
import { formatDistanceToNow, format } from 'date-fns';
import { ArrowUpDown, ArrowUp, ArrowDown, Trash2, ExternalLink, Copy, Check, AlertTriangle, XCircle, Filter, X } from 'lucide-react';
import { useTasks, useDeleteTask, useDeleteTasks } from '@/lib/hooks';
import { useFilters } from '@/context/FilterContext';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import type { Task } from '@/types/api';

interface TaskTableProps {
  filters?: {
    ai?: string;
    status?: string;
    workspace?: string;
  };
  onTaskClick?: (task: Task) => void;
}

interface TaskTableContentProps {
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  onLimitChange?: (limit: number | string) => void;
}

const TaskTableContent = React.memo(function TaskTableContent({ tasks, onTaskClick, onLimitChange }: TaskTableContentProps) {
  const { applyFilters, sort, setSort, filters, resetFilters } = useFilters();
  const deleteTask = useDeleteTask();
  const deleteTasks = useDeleteTasks();

  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [pageSize, setPageSize] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [copiedTaskId, setCopiedTaskId] = useState<string | null>(null);

  const { totalTasks, filteredTasks, paginatedTasks, totalPages } = useMemo(() => {
    const filtered = applyFilters(tasks);

    // If "All" is selected (pageSize >= 99999), show all tasks without pagination
    const isShowAll = pageSize >= 99999;
    const totalPagesCalc = isShowAll ? 1 : (Math.ceil(filtered.length / pageSize) || 1);
    const paginated = isShowAll
      ? filtered
      : filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

    return {
      totalTasks: tasks.length,
      filteredTasks: filtered,
      paginatedTasks: paginated,
      totalPages: totalPagesCalc,
    };
  }, [tasks, applyFilters, pageSize, currentPage]);

  const hasWorkspaceFilter = filters.workspace && filters.workspace.length > 0;

  const handleSort = useCallback((field: keyof Task) => {
    setSort({
      field,
      direction: sort.field === field && sort.direction === 'asc' ? 'desc' : 'asc',
    });
  }, [sort, setSort]);

  const toggleTaskSelection = useCallback((taskId: string) => {
    setSelectedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    setSelectedTasks((prev) => {
      if (prev.size === filteredTasks.length) {
        return new Set();
      }
      return new Set(filteredTasks.map((t) => t.id));
    });
  }, [filteredTasks]);

  const handleDeleteSelected = useCallback(async () => {
    if (selectedTasks.size === 0) return;

    if (confirm(`Delete ${selectedTasks.size} selected tasks?`)) {
      await deleteTasks.mutateAsync(Array.from(selectedTasks));
      setSelectedTasks(new Set());
    }
  }, [selectedTasks, deleteTasks]);

  const handleDeleteTask = useCallback(async (taskId: string) => {
    if (confirm('Delete this task?')) {
      await deleteTask.mutateAsync(taskId);
    }
  }, [deleteTask]);

  const handleCopyTask = useCallback(async (task: Task) => {
    const taskData = JSON.stringify(task, null, 2);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(taskData);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = taskData;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedTaskId(task.id);
      setTimeout(() => setCopiedTaskId(null), 2000);
    } catch (err) {
      // [REMOVED] console.error('Failed to copy:', err);
      alert('Failed to copy task data. Please check browser console for details.');
    }
  }, []);

  const handleCopySelected = useCallback(async () => {
    if (selectedTasks.size === 0) return;

    const selectedTasksData = filteredTasks
      .filter((task) => selectedTasks.has(task.id))
      .map((task) => ({
        id: task.id,
        task_name: task.task_name,
        status: task.status,
        to: task.to,
        from: task.from,
        workspace_id: task.workspace_id,
        created_at: task.created_at,
        duration_ms: task.duration_ms,
        description: task.description,
        result: task.result,
        error: task.error,
      }));

    const copyData = JSON.stringify(selectedTasksData, null, 2);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(copyData);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = copyData;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedTaskId('bulk-copy');
      setTimeout(() => setCopiedTaskId(null), 2000);
    } catch (err) {
      // [REMOVED] console.error('Failed to copy selected tasks:', err);
      alert('Failed to copy selected tasks. Please check browser console for details.');
    }
  }, [selectedTasks, filteredTasks]);

  const formatDuration = useCallback((ms?: number) => {
    if (!ms) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  }, []);

  const getTaskIndicator = useCallback((task: Task) => {
    const hasError = task.status === 'failed' || task.error;
    const hasWarning = task.description?.includes('⚠️') || task.description?.includes('WARNING');

    return { hasError, hasWarning };
  }, []);

  return (
    <div className="space-y-4">
      {hasWorkspaceFilter && (
        <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-400 dark:border-yellow-600 rounded-lg shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Filter className="h-5 w-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0" />
              <div>
                <div className="text-sm font-semibold text-yellow-800 dark:text-yellow-200">
                  Workspace Filter Active
                </div>
                <div className="text-xs text-yellow-700 dark:text-yellow-300 mt-0.5 flex items-center gap-1 flex-wrap">
                  <span>Showing only:</span>
                  {filters.workspace.map((w) => (
                    <span key={w} className="inline-block px-2 py-0.5 bg-yellow-200 dark:bg-yellow-800 rounded font-medium">
                      {w}
                    </span>
                  ))}
                  <span className="opacity-75">
                    ({filteredTasks.length} of {totalTasks} tasks)
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={resetFilters}
              className="flex items-center gap-2 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 dark:bg-yellow-700 dark:hover:bg-yellow-800 text-white rounded-md text-sm font-medium transition-colors shadow-sm hover:shadow flex-shrink-0"
            >
              <X className="h-4 w-4" />
              Show All Tasks
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Show:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              const value = Number(e.target.value);
              setPageSize(value);
              setCurrentPage(0);
              // Update API limit: 99999 means "all"
              if (onLimitChange) {
                onLimitChange(value >= 99999 ? 'all' : value);
              }
            }}
            className="px-3 py-1.5 bg-card border rounded-lg text-sm"
          >
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={500}>500</option>
            <option value={99999}>All</option>
          </select>
          <span className="text-sm text-muted-foreground">per page</span>
        </div>
        <div className="text-sm text-muted-foreground">
          {pageSize >= 99999
            ? `Showing all ${filteredTasks.length} tasks`
            : `Showing ${filteredTasks.length === 0 ? 0 : currentPage * pageSize + 1}-${Math.min((currentPage + 1) * pageSize, filteredTasks.length)} of ${filteredTasks.length} tasks`
          }
        </div>
      </div>

      {selectedTasks.size > 0 && (
        <div className="flex items-center gap-2 bg-muted p-3 rounded-lg">
          <span className="text-sm font-medium">
            {selectedTasks.size} task{selectedTasks.size > 1 ? 's' : ''} selected
          </span>
          <button
            onClick={handleCopySelected}
            className="ml-auto px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm hover:bg-primary/90 transition-colors flex items-center gap-1.5 mr-2"
            title="Copy selected tasks to clipboard"
          >
            {copiedTaskId === 'bulk-copy' ? (
              <Check className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            Copy Selected
          </button>
          <button
            onClick={handleDeleteSelected}
            className="px-3 py-1.5 bg-destructive text-destructive-foreground rounded text-sm hover:bg-destructive/90 transition-colors flex items-center gap-1.5"
          >
            <Trash2 className="h-4 w-4" />
            Delete Selected
          </button>
        </div>
      )}

      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="p-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectedTasks.size === filteredTasks.length && filteredTasks.length > 0}
                    onChange={toggleSelectAll}
                    className="rounded"
                  />
                </th>
                <th className="p-3 text-left">
                  <div className="flex items-center gap-2">
                    No
                  </div>
                </th>
                <th
                  className="p-3 text-left cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => handleSort('status')}
                >
                  <div className="flex items-center gap-2">
                    Status
                    {sort.field !== 'status' ? (
                      <ArrowUpDown className="h-4 w-4 opacity-30" />
                    ) : sort.direction === 'asc' ? (
                      <ArrowUp className="h-4 w-4" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                  </div>
                </th>
                <th
                  className="p-3 text-left cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => handleSort('task_name')}
                >
                  <div className="flex items-center gap-2">
                    Task Name
                    {sort.field !== 'task_name' ? (
                      <ArrowUpDown className="h-4 w-4 opacity-30" />
                    ) : sort.direction === 'asc' ? (
                      <ArrowUp className="h-4 w-4" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                  </div>
                </th>
                <th
                  className="p-3 text-left cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => handleSort('to')}
                >
                  <div className="flex items-center gap-2">
                    AI
                    {sort.field !== 'to' ? (
                      <ArrowUpDown className="h-4 w-4 opacity-30" />
                    ) : sort.direction === 'asc' ? (
                      <ArrowUp className="h-4 w-4" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                  </div>
                </th>
                <th
                  className="p-3 text-left cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => handleSort('workspace_id')}
                >
                  <div className="flex items-center gap-2">
                    Workspace
                    {sort.field !== 'workspace_id' ? (
                      <ArrowUpDown className="h-4 w-4 opacity-30" />
                    ) : sort.direction === 'asc' ? (
                      <ArrowUp className="h-4 w-4" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                  </div>
                </th>
                <th
                  className="p-3 text-left cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => handleSort('progress')}
                >
                  <div className="flex items-center gap-2">
                    Progress
                    {sort.field !== 'progress' ? (
                      <ArrowUpDown className="h-4 w-4 opacity-30" />
                    ) : sort.direction === 'asc' ? (
                      <ArrowUp className="h-4 w-4" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                  </div>
                </th>
                <th
                  className="p-3 text-left cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => handleSort('duration_ms')}
                >
                  <div className="flex items-center gap-2">
                    Duration
                    {sort.field !== 'duration_ms' ? (
                      <ArrowUpDown className="h-4 w-4 opacity-30" />
                    ) : sort.direction === 'asc' ? (
                      <ArrowUp className="h-4 w-4" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                  </div>
                </th>
                <th
                  className="p-3 text-left cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => handleSort('created_at')}
                >
                  <div className="flex items-center gap-2">
                    Created
                    {sort.field !== 'created_at' ? (
                      <ArrowUpDown className="h-4 w-4 opacity-30" />
                    ) : sort.direction === 'asc' ? (
                      <ArrowUp className="h-4 w-4" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                  </div>
                </th>
                <th className="p-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {paginatedTasks.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-muted-foreground">
                    No tasks found
                  </td>
                </tr>
              ) : (
                paginatedTasks.map((task, index) => (
                  <tr
                    key={task.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedTasks.has(task.id)}
                        onChange={() => toggleTaskSelection(task.id)}
                        className="rounded"
                      />
                    </td>
                    <td className="p-3">
                      <span className="text-sm text-muted-foreground font-mono">
                        {filteredTasks.length - (currentPage * pageSize + index)}
                      </span>
                    </td>
                    <td className="p-3">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="p-3">
                      <div className="max-w-xs">
                        <div className="flex items-center gap-2">
                          <div className="font-medium truncate text-foreground">
                            {task.task_name || 'Untitled'}
                          </div>
                          {(() => {
                            const { hasError, hasWarning } = getTaskIndicator(task);
                            if (hasError) {
                              return (
                                <span title={task.error || 'Task failed'}>
                                  <XCircle className="h-4 w-4 text-destructive flex-shrink-0" />
                                </span>
                              );
                            }
                            if (hasWarning) {
                              return (
                                <span title="Task has warnings">
                                  <AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0" />
                                </span>
                              );
                            }
                            return null;
                          })()}
                        </div>
                        {task.description && (
                          <div className="text-sm text-muted-foreground truncate">
                            {task.description}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="capitalize font-medium text-foreground">
                        {task.to}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="text-sm text-muted-foreground">
                        {task.workspace_name || task.workspace_id || '-'}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="w-24">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-primary h-full transition-all"
                              style={{ width: `${task.progress || 0}%` }}
                            />
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {task.progress || 0}%
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="text-sm text-foreground">
                        {formatDuration(task.duration_ms)}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-col">
                        <span className="text-sm text-foreground">
                          {(() => {
                            try {
                              if (!task.created_at) return 'N/A';
                              const date = new Date(task.created_at);
                              if (isNaN(date.getTime())) return 'Invalid date';
                              return format(date, 'MMM d, HH:mm:ss');
                            } catch {
                              return 'Invalid date';
                            }
                          })()}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {(() => {
                            try {
                              if (!task.created_at) return '';
                              const date = new Date(task.created_at);
                              if (isNaN(date.getTime())) return '';
                              return formatDistanceToNow(date, { addSuffix: true });
                            } catch {
                              return '';
                            }
                          })()}
                        </span>
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        {onTaskClick && (
                          <button
                            onClick={() => onTaskClick(task)}
                            className="p-1.5 hover:bg-muted rounded transition-colors"
                            title="View details"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleCopyTask(task)}
                          className="p-1.5 hover:bg-muted rounded transition-colors"
                          title="Copy task data"
                        >
                          {copiedTaskId === task.id ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 hover:bg-destructive/10 text-destructive rounded transition-colors"
                          title="Delete task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <button
            onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
            disabled={currentPage === 0}
            className="px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <div className="flex items-center gap-2">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i;
              } else if (currentPage < 3) {
                pageNum = i;
              } else if (currentPage >= totalPages - 3) {
                pageNum = totalPages - 5 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }

              return (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    currentPage === pageNum
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-card border hover:bg-accent'
                  }`}
                >
                  {pageNum + 1}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => setCurrentPage(Math.min(totalPages - 1, currentPage + 1))}
            disabled={currentPage === totalPages - 1}
            className="px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
});

export const TaskTable = React.memo(function TaskTable({ filters: apiFilters, onTaskClick }: TaskTableProps) {
  const [requestLimit, setRequestLimit] = React.useState<number | string>('all');
  const { data, isLoading, error } = useTasks({ ...apiFilters, limit: requestLimit });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-destructive">
        Failed to load tasks: {error.message}
      </div>
    );
  }

  const tasks = data?.tasks || [];
  return <TaskTableContent tasks={tasks} onTaskClick={onTaskClick} onLimitChange={setRequestLimit} />;
});
