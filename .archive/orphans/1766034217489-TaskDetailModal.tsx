import React, { useState } from 'react';
import { X, Calendar, User, GitBranch, Clock, FileText, AlertCircle, CheckCircle, Layers, Play, RotateCcw, UserCog } from 'lucide-react';

interface TaskDetailModalProps {
  task: any;
  onClose: () => void;
  onDelegate?: (taskId: string, targetAI: string, reason: string) => void;
  onStatusChange?: (taskId: string, newStatus: string, note: string) => void;
  onRefresh?: () => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  onClose,
  onDelegate,
  onStatusChange,
  onRefresh
}) => {
  const [executing, setExecuting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [reassigning, setReassigning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!task) return null;

  // Execute task (manual mode)
  const handleExecute = async () => {
    setExecuting(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/task-master/tasks/${task.id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'manual' })
      });
      const data = await response.json();
      if (data.success) {
        alert('Task execution started successfully!');
        onRefresh?.();
      } else {
        setActionError(data.error || 'Execution failed');
      }
    } catch (err) {
      setActionError('Network error during execution');
    } finally {
      setExecuting(false);
    }
  };

  // Retry failed task
  const handleRetry = async () => {
    setRetrying(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/task-master/tasks/${task.id}/retry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      if (data.success) {
        alert('Task retry started successfully!');
        onRefresh?.();
      } else {
        setActionError(data.error || 'Retry failed');
      }
    } catch (err) {
      setActionError('Network error during retry');
    } finally {
      setRetrying(false);
    }
  };

  // Reassign to different AI
  const handleReassign = async () => {
    const availableAIs = ['gemini', 'codex', 'ollama', 'cursor-agent', 'claude-code'];
    const targetAI = prompt(`Reassign to which AI?\n\nAvailable: ${availableAIs.join(', ')}\n\nCurrent: ${task.assignedAI}`);

    if (!targetAI) return;
    if (!availableAIs.includes(targetAI)) {
      alert('Invalid AI name. Please choose from: ' + availableAIs.join(', '));
      return;
    }

    setReassigning(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/task-master/tasks/${task.id}/reassign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai: targetAI })
      });
      const data = await response.json();
      if (data.success) {
        alert(`Task reassigned to ${targetAI} and execution started!`);
        onRefresh?.();
      } else {
        setActionError(data.error || 'Reassignment failed');
      }
    } catch (err) {
      setActionError('Network error during reassignment');
    } finally {
      setReassigning(false);
    }
  };

  const getStatusColor = () => {
    switch (task.status) {
      case 'done':
        return 'text-green-600 dark:text-green-400';
      case 'in-progress':
        return 'text-blue-600 dark:text-blue-400';
      case 'blocked':
        return 'text-red-600 dark:text-red-400';
      case 'delegated':
        return 'text-purple-600 dark:text-purple-400';
      default:
        return 'text-gray-600 dark:text-gray-400';
    }
  };

  const getPriorityColor = () => {
    switch (task.priority) {
      case 'critical':
        return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900';
      case 'high':
        return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900';
      case 'medium':
        return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900';
      case 'low':
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-700';
      default:
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-700';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-6 flex items-start justify-between">
          <div className="flex-1">
            <h2 className="text-2xl font-bold dark:text-white">{task.title}</h2>
            <div className="flex items-center gap-2 mt-2">
              <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getStatusColor()}`}>
                {task.status ? task.status.toUpperCase() : 'UNKNOWN'}
              </span>
              <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getPriorityColor()}`}>
                {task.priority ? task.priority.toUpperCase() : 'NONE'}
              </span>
              {task.workspace && (
                <span className="px-3 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full">
                  📁 {task.workspace}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="ml-4 p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Description */}
          {task.description && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-5 h-5 text-gray-500" />
                <h3 className="text-lg font-semibold dark:text-white">Description</h3>
              </div>
              <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-gray-50 dark:bg-gray-900 p-4 rounded-md">
                {task.description}
              </p>
            </div>
          )}

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md">
              <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 mb-1">
                <Calendar className="w-4 h-4" />
                <span className="text-xs font-medium">Created</span>
              </div>
              <p className="text-sm font-semibold dark:text-white">
                {new Date(task.createdAt).toLocaleDateString()}
              </p>
              <p className="text-xs text-gray-500">
                {new Date(task.createdAt).toLocaleTimeString()}
              </p>
            </div>

            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md">
              <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 mb-1">
                <User className="w-4 h-4" />
                <span className="text-xs font-medium">Assigned AI</span>
              </div>
              <p className="text-sm font-semibold dark:text-white capitalize">
                {task.assignedAI ? task.assignedAI.replace('-', ' ') : 'Unassigned'}
              </p>
            </div>

            {task.startedAt && (
              <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md">
                <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 mb-1">
                  <Clock className="w-4 h-4" />
                  <span className="text-xs font-medium">Started</span>
                </div>
                <p className="text-sm font-semibold dark:text-white">
                  {new Date(task.startedAt).toLocaleDateString()}
                </p>
                <p className="text-xs text-gray-500">
                  {new Date(task.startedAt).toLocaleTimeString()}
                </p>
              </div>
            )}

            {task.completedAt && (
              <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md">
                <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 mb-1">
                  <CheckCircle className="w-4 h-4" />
                  <span className="text-xs font-medium">Completed</span>
                </div>
                <p className="text-sm font-semibold dark:text-white">
                  {new Date(task.completedAt).toLocaleDateString()}
                </p>
                <p className="text-xs text-gray-500">
                  {new Date(task.completedAt).toLocaleTimeString()}
                </p>
              </div>
            )}
          </div>

          {/* Subtasks */}
          {task.subtasks && task.subtasks.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Layers className="w-5 h-5 text-gray-500" />
                <h3 className="text-lg font-semibold dark:text-white">
                  Subtasks ({task.subtasks.length})
                </h3>
              </div>
              <div className="space-y-2">
                {task.subtasks.map((subtaskId: string, index: number) => (
                  <div
                    key={subtaskId}
                    className="bg-gray-50 dark:bg-gray-900 p-3 rounded-md flex items-center gap-3"
                  >
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {index + 1}
                    </span>
                    <span className="font-mono text-sm text-gray-700 dark:text-gray-300">
                      {subtaskId}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Delegation History */}
          {task.delegationHistory && task.delegationHistory.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <GitBranch className="w-5 h-5 text-gray-500" />
                <h3 className="text-lg font-semibold dark:text-white">
                  Delegation History ({task.delegationHistory.length})
                </h3>
              </div>
              <div className="space-y-2">
                {task.delegationHistory.map((delegation: any, index: number) => (
                  <div
                    key={index}
                    className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-semibold dark:text-white">
                        {delegation.from}
                      </span>
                      <span className="text-gray-500">→</span>
                      <span className="font-semibold dark:text-white">
                        {delegation.to}
                      </span>
                      <span className="ml-auto text-xs text-gray-500">
                        {new Date(delegation.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {delegation.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error/Notes */}
          {task.error && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-5 h-5 text-red-500" />
                <h3 className="text-lg font-semibold text-red-600 dark:text-red-400">Error</h3>
              </div>
              <div className="bg-red-50 dark:bg-red-900 p-4 rounded-md">
                <p className="text-red-700 dark:text-red-300 font-mono text-sm">
                  {task.error}
                </p>
              </div>
            </div>
          )}

          {/* Task Metadata (Full Details) */}
          <div>
            <h3 className="text-lg font-semibold dark:text-white mb-3">Full Metadata</h3>
            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md">
              <pre className="text-xs text-gray-700 dark:text-gray-300 overflow-x-auto">
                {JSON.stringify(task, null, 2)}
              </pre>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 p-6">
          {/* Action Error Display */}
          {actionError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-800 rounded-md dark:bg-red-900 dark:text-red-200 text-sm">
              {actionError}
            </div>
          )}

          {/* Primary Action Buttons */}
          <div className="flex gap-3 flex-wrap">
            {/* Execute Button - Only for pending tasks */}
            {task.status === 'pending' && (
              <button
                onClick={handleExecute}
                disabled={executing}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="Execute this task manually"
              >
                <Play className="w-4 h-4" />
                {executing ? 'Executing...' : 'Execute Task'}
              </button>
            )}

            {/* Retry Button - Only for blocked/failed tasks */}
            {(task.status === 'blocked' || task.error) && (
              <button
                onClick={handleRetry}
                disabled={retrying}
                className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="Retry this failed task"
              >
                <RotateCcw className="w-4 h-4" />
                {retrying ? 'Retrying...' : 'Retry Task'}
              </button>
            )}

            {/* Reassign Button - For any non-done task */}
            {task.status !== 'done' && (
              <button
                onClick={handleReassign}
                disabled={reassigning}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="Reassign to different AI"
              >
                <UserCog className="w-4 h-4" />
                {reassigning ? 'Reassigning...' : 'Reassign AI'}
              </button>
            )}

            {/* Legacy Status Change Button */}
            {onStatusChange && task.status !== 'done' && task.status !== 'pending' && (
              <button
                onClick={() => {
                  const nextStatus = task.status === 'pending' ? 'in-progress' : 'done';
                  onStatusChange(task.id, nextStatus, `Status changed via detail modal`);
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                {task.status === 'pending' ? 'Start Task' : 'Complete Task'}
              </button>
            )}

            {/* Legacy Delegate Button */}
            {onDelegate && task.status !== 'done' && (
              <button
                onClick={() => {
                  const targetAI = prompt('Target AI (gemini/codex/ollama/cursor-agent):');
                  const reason = prompt('Delegation reason:');
                  if (targetAI && reason) {
                    onDelegate(task.id, targetAI, reason);
                  }
                }}
                className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors"
              >
                Delegate Task
              </button>
            )}

            {/* Close Button */}
            <button
              onClick={onClose}
              className="ml-auto px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
