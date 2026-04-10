import { useState, useMemo } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Trash2, XCircle, RotateCcw, Check, AlertTriangle, Clock } from 'lucide-react';
import { useTasks } from '@/lib/hooks';
import { useToast } from '@/components/common/Toast';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { Task } from '@/types/api';

interface StuckTask {
  task: Task;
  ageMinutes: number;
  ageDisplay: string;
}

const STUCK_THRESHOLD_MINUTES = 5;

export function StuckTaskCleanup() {
  const { data, isLoading, error, refetch } = useTasks({ status: 'running' });
  const toast = useToast();
  
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [isProcessing, setIsProcessing] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState<{
    action: 'cancel' | 'retry' | 'delete';
    taskIds: string[];
  } | null>(null);

  // Find stuck tasks (running for >5 minutes)
  const stuckTasks: StuckTask[] = useMemo(() => {
    if (!data?.tasks) return [];
    
    const now = Date.now();
    return data.tasks
      .filter((task) => {
        if (task.status !== 'running') return false;
        if (!task.created_at) return false;
        
        const createdAt = new Date(task.created_at).getTime();
        if (isNaN(createdAt)) return false;
        
        const ageMs = now - createdAt;
        const ageMinutes = ageMs / (60 * 1000);
        return ageMinutes > STUCK_THRESHOLD_MINUTES;
      })
      .map((task) => {
        const createdAt = new Date(task.created_at!).getTime();
        const ageMs = Date.now() - createdAt;
        const ageMinutes = ageMs / (60 * 1000);
        
        return {
          task,
          ageMinutes: Math.round(ageMinutes),
          ageDisplay: formatDistanceToNow(new Date(task.created_at!), { addSuffix: false }),
        };
      })
      .sort((a, b) => b.ageMinutes - a.ageMinutes); // Oldest first
  }, [data?.tasks]);

  const toggleTaskSelection = (taskId: string) => {
    const newSelected = new Set(selectedTasks);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTasks(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedTasks.size === stuckTasks.length) {
      setSelectedTasks(new Set());
    } else {
      setSelectedTasks(new Set(stuckTasks.map((st) => st.task.id)));
    }
  };

  const handleCancel = async (taskIds: string[]) => {
    try {
      setIsProcessing(true);
      
      // Cancel each task
      const results = await Promise.allSettled(
        taskIds.map((taskId) =>
          fetch(`/api/tasks/${taskId}/cancel`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          })
        )
      );

      const successCount = results.filter((r) => r.status === 'fulfilled').length;
      const failedCount = results.length - successCount;

      if (successCount > 0) {
        toast.success(`Successfully cancelled ${successCount} task${successCount > 1 ? 's' : ''}`);
      }
      if (failedCount > 0) {
        toast.error(`Failed to cancel ${failedCount} task${failedCount > 1 ? 's' : ''}`);
      }

      setSelectedTasks(new Set());
      await refetch();
    } catch (err) {
      toast.error(`Error cancelling tasks: ${err instanceof Error ? err.message : 'Unknown error'}`);
      // [REMOVED] console.error('Cancel error:', err);
    } finally {
      setIsProcessing(false);
      setShowConfirmDialog(null);
    }
  };

  const handleRetry = async (taskIds: string[]) => {
    try {
      setIsProcessing(true);
      
      // Reset each task to pending status
      await Promise.allSettled(
        taskIds.map((taskId) =>
          fetch(`/api/tasks/${taskId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'pending' }),
          }).catch(() => {
            // Fallback: cancel then manually set to pending via Redis
            return fetch(`/api/tasks/${taskId}/cancel`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
            }).then(() => {
              // Note: This would require a backend endpoint to reset to pending
              // For now, we'll just cancel and notify the user
              throw new Error('Retry requires backend support');
            });
          })
        )
      );

      // Since we don't have a proper retry endpoint, we'll inform the user
      toast.warning('Retry functionality requires backend support. Tasks have been cancelled.');
      
      setSelectedTasks(new Set());
      await refetch();
    } catch (err) {
      toast.error(`Error retrying tasks: ${err instanceof Error ? err.message : 'Unknown error'}`);
      // [REMOVED] console.error('Retry error:', err);
    } finally {
      setIsProcessing(false);
      setShowConfirmDialog(null);
    }
  };

  const handleDelete = async (taskIds: string[]) => {
    try {
      setIsProcessing(true);
      
      const response = await fetch('/api/tasks/delete-multiple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds }),
      });

      if (!response.ok) {
        throw new Error('Failed to delete tasks');
      }

      toast.success(`Successfully deleted ${taskIds.length} task${taskIds.length > 1 ? 's' : ''}`);
      setSelectedTasks(new Set());
      await refetch();
    } catch (err) {
      toast.error(`Error deleting tasks: ${err instanceof Error ? err.message : 'Unknown error'}`);
      // [REMOVED] console.error('Delete error:', err);
    } finally {
      setIsProcessing(false);
      setShowConfirmDialog(null);
    }
  };

  const openConfirmDialog = (action: 'cancel' | 'retry' | 'delete', taskIds: string[]) => {
    setShowConfirmDialog({ action, taskIds });
  };

  const executeAction = () => {
    if (!showConfirmDialog) return;
    
    const { action, taskIds } = showConfirmDialog;
    if (action === 'cancel') {
      handleCancel(taskIds);
    } else if (action === 'retry') {
      handleRetry(taskIds);
    } else if (action === 'delete') {
      handleDelete(taskIds);
    }
  };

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
        Failed to load stuck tasks: {error instanceof Error ? error.message : 'Unknown error'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Stuck Task Cleanup</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Tasks in 'running' status for more than {STUCK_THRESHOLD_MINUTES} minutes
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-orange-600">{stuckTasks.length}</div>
          <div className="text-xs text-muted-foreground">stuck tasks</div>
        </div>
      </div>

      {stuckTasks.length === 0 ? (
        <div className="bg-muted/50 border rounded-lg p-8 text-center">
          <Check className="h-12 w-12 text-green-500 mx-auto mb-4" />
          <p className="text-lg font-medium">No stuck tasks found</p>
          <p className="text-sm text-muted-foreground mt-2">
            All running tasks are within the normal processing time.
          </p>
        </div>
      ) : (
        <>
          {/* Bulk Actions Bar */}
          {selectedTasks.size > 0 && (
            <div className="flex items-center justify-between gap-4 bg-muted p-4 rounded-lg">
              <span className="text-sm font-medium">
                {selectedTasks.size} task{selectedTasks.size > 1 ? 's' : ''} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openConfirmDialog('cancel', Array.from(selectedTasks))}
                  disabled={isProcessing}
                  className="px-3 py-1.5 bg-orange-500 text-white rounded text-sm hover:bg-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  <XCircle className="h-4 w-4" />
                  Cancel
                </button>
                <button
                  onClick={() => openConfirmDialog('retry', Array.from(selectedTasks))}
                  disabled={isProcessing}
                  className="px-3 py-1.5 bg-blue-500 text-white rounded text-sm hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retry
                </button>
                <button
                  onClick={() => openConfirmDialog('delete', Array.from(selectedTasks))}
                  disabled={isProcessing}
                  className="px-3 py-1.5 bg-destructive text-destructive-foreground rounded text-sm hover:bg-destructive/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
            </div>
          )}

          {/* Task List */}
          <div className="border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="p-3 text-left">
                      <input
                        type="checkbox"
                        checked={selectedTasks.size === stuckTasks.length && stuckTasks.length > 0}
                        onChange={toggleSelectAll}
                        className="rounded"
                      />
                    </th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-left">Task Name</th>
                    <th className="p-3 text-left">AI Agent</th>
                    <th className="p-3 text-left">Age</th>
                    <th className="p-3 text-left">Last Update</th>
                    <th className="p-3 text-left">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {stuckTasks.map(({ task, ageMinutes, ageDisplay }) => (
                    <tr key={task.id} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedTasks.has(task.id)}
                          onChange={() => toggleTaskSelection(task.id)}
                          className="rounded"
                        />
                      </td>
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
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-orange-500" />
                          <span className="font-medium text-orange-600">{ageMinutes}m</span>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">{ageDisplay}</div>
                      </td>
                      <td className="p-3">
                        <span className="text-sm text-muted-foreground">
                          {task.updated_at
                            ? formatDistanceToNow(new Date(task.updated_at), { addSuffix: true })
                            : 'Never'}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openConfirmDialog('cancel', [task.id])}
                            disabled={isProcessing}
                            className="p-1.5 hover:bg-orange-500/10 text-orange-600 rounded transition-colors disabled:opacity-50"
                            title="Cancel task"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openConfirmDialog('retry', [task.id])}
                            disabled={isProcessing}
                            className="p-1.5 hover:bg-blue-500/10 text-blue-600 rounded transition-colors disabled:opacity-50"
                            title="Retry task"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openConfirmDialog('delete', [task.id])}
                            disabled={isProcessing}
                            className="p-1.5 hover:bg-destructive/10 text-destructive rounded transition-colors disabled:opacity-50"
                            title="Delete task"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <>
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
            onClick={() => setShowConfirmDialog(null)}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-card border rounded-lg shadow-2xl max-w-md w-full">
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <AlertTriangle className="h-6 w-6 text-orange-500" />
                  <h3 className="text-lg font-bold">
                    {showConfirmDialog.action === 'cancel' && 'Cancel Tasks'}
                    {showConfirmDialog.action === 'retry' && 'Retry Tasks'}
                    {showConfirmDialog.action === 'delete' && 'Delete Tasks'}
                  </h3>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Are you sure you want to {showConfirmDialog.action}{' '}
                  {showConfirmDialog.taskIds.length} task
                  {showConfirmDialog.taskIds.length > 1 ? 's' : ''}?
                  {showConfirmDialog.action === 'delete' && (
                    <span className="block mt-2 text-destructive font-medium">
                      This action cannot be undone.
                    </span>
                  )}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => setShowConfirmDialog(null)}
                    disabled={isProcessing}
                    className="px-4 py-2 border rounded-md hover:bg-muted transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={executeAction}
                    disabled={isProcessing}
                    className={`px-4 py-2 rounded-md text-white transition-colors disabled:opacity-50 ${
                      showConfirmDialog.action === 'delete'
                        ? 'bg-destructive hover:bg-destructive/90'
                        : showConfirmDialog.action === 'cancel'
                        ? 'bg-orange-500 hover:bg-orange-600'
                        : 'bg-blue-500 hover:bg-blue-600'
                    }`}
                  >
                    {isProcessing ? 'Processing...' : 'Confirm'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
