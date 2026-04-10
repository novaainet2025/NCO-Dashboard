import React, { useState } from 'react';
import { X, CheckCircle2, Circle, Trash2, Plus } from 'lucide-react';
import type { TaskItem } from '../types/app';
import { updateTask, updateProgress, addChecklistItem, toggleChecklistItem } from '../lib/api';

interface TaskDetailModalProps {
  task: TaskItem;
  isOpen: boolean;
  onClose: () => void;
  onTaskUpdated: (updatedTask: TaskItem) => void;
}

export default function TaskDetailModal({ task, isOpen, onClose, onTaskUpdated }: TaskDetailModalProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [progressInput, setProgressInput] = useState(task.progress?.toString() || '0');
  const [progressMessage, setProgressMessage] = useState('');

  if (!isOpen) return null;

  const statusColors: Record<string, string> = {
    pending: 'bg-gray-500',
    in_progress: 'bg-blue-500',
    completed: 'bg-green-500',
    blocked: 'bg-red-500',
    done: 'bg-green-600'
  };

  const priorityColors = {
    low: 'text-gray-400',
    medium: 'text-yellow-400',
    high: 'text-orange-400',
    critical: 'text-red-400'
  };

  const handleStatusChange = async (newStatus: TaskItem['status']) => {
    setIsUpdating(true);
    try {
      const result = await updateTask(task.workspace, task.id, { status: newStatus });
      if (result.success) {
        onTaskUpdated(result.task);
      }
    } catch (error) {
      console.error('Failed to update status:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleProgressUpdate = async () => {
    const progress = parseInt(progressInput);
    if (isNaN(progress) || progress < 0 || progress > 100) {
      alert('Progress must be between 0 and 100');
      return;
    }

    setIsUpdating(true);
    try {
      const result = await updateProgress(
        task.workspace,
        task.id,
        progress,
        progressMessage || `Progress updated to ${progress}%`,
        'user'
      );
      if (result.success) {
        onTaskUpdated(result.task);
        setProgressMessage('');
      }
    } catch (error) {
      console.error('Failed to update progress:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAddChecklistItem = async () => {
    if (!newChecklistItem.trim()) return;

    setIsUpdating(true);
    try {
      const result = await addChecklistItem(task.workspace, task.id, newChecklistItem, false);
      if (result.success) {
        onTaskUpdated(result.task);
        setNewChecklistItem('');
      }
    } catch (error) {
      console.error('Failed to add checklist item:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleChecklistItem = async (itemId: string, completed: boolean) => {
    setIsUpdating(true);
    try {
      const result = await toggleChecklistItem(task.workspace, task.id, itemId, completed, 'user');
      if (result.success) {
        onTaskUpdated(result.task);
      }
    } catch (error) {
      console.error('Failed to toggle checklist item:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-6 flex justify-between items-start">
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              {task.title}
            </h2>
            <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
              <span className={`px-2 py-1 rounded ${statusColors[task.status]} text-white`}>
                {task.status}
              </span>
              <span className={`font-semibold ${priorityColors[task.priority]}`}>
                {task.priority}
              </span>
              {task.assignedTo && (
                <span>Assigned: {task.assignedTo}</span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Description */}
          {task.description && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Description
              </h3>
              <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                {task.description}
              </p>
            </div>
          )}

          {/* Progress Section */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
              Progress
            </h3>

            {/* Progress Bar */}
            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {task.progress || 0}% Complete
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                <div
                  className="bg-blue-500 h-3 rounded-full transition-all duration-300"
                  style={{ width: `${task.progress || 0}%` }}
                />
              </div>
            </div>

            {/* Update Progress */}
            <div className="flex gap-2 mb-4">
              <input
                type="number"
                min="0"
                max="100"
                value={progressInput}
                onChange={(e) => setProgressInput(e.target.value)}
                className="w-20 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="0-100"
              />
              <input
                type="text"
                value={progressMessage}
                onChange={(e) => setProgressMessage(e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="Progress message (optional)"
              />
              <button
                onClick={handleProgressUpdate}
                disabled={isUpdating}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                Update
              </button>
            </div>

            {/* Progress Log Timeline */}
            {task.progressLogs && task.progressLogs.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Progress History
                </h4>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {[...task.progressLogs]
                    .sort((a, b) => b.timestamp - a.timestamp)
                    .map((log, index) => (
                      <div
                        key={index}
                        className="flex items-start gap-3 text-sm p-2 bg-gray-50 dark:bg-gray-700 rounded"
                      >
                        <div className="text-blue-500 font-semibold min-w-[50px]">
                          {log.progress}%
                        </div>
                        <div className="flex-1">
                          <div className="text-gray-700 dark:text-gray-300">
                            {log.message}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {new Date(log.timestamp).toLocaleString()} • {log.updatedBy}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Checklist Section */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
              Checklist
            </h3>

            {/* Add Checklist Item */}
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={newChecklistItem}
                onChange={(e) => setNewChecklistItem(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleAddChecklistItem()}
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="Add checklist item..."
              />
              <button
                onClick={handleAddChecklistItem}
                disabled={isUpdating || !newChecklistItem.trim()}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 flex items-center gap-2"
              >
                <Plus size={18} />
                Add
              </button>
            </div>

            {/* Checklist Items */}
            {task.checklist && task.checklist.length > 0 ? (
              <div className="space-y-2">
                {task.checklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                  >
                    <button
                      onClick={() => handleToggleChecklistItem(item.id, !item.completed)}
                      disabled={isUpdating}
                      className="mt-0.5"
                    >
                      {item.completed ? (
                        <CheckCircle2 size={20} className="text-green-500" />
                      ) : (
                        <Circle size={20} className="text-gray-400" />
                      )}
                    </button>
                    <div className="flex-1">
                      <div
                        className={`${
                          item.completed
                            ? 'line-through text-gray-500 dark:text-gray-400'
                            : 'text-gray-900 dark:text-white'
                        }`}
                      >
                        {item.text}
                      </div>
                      {item.completed && item.completedAt && (
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Completed {new Date(item.completedAt).toLocaleString()}
                          {item.completedBy && ` by ${item.completedBy}`}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 dark:text-gray-400 text-sm italic">
                No checklist items yet
              </p>
            )}
          </div>

          {/* Status Change Buttons */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
              Change Status
            </h3>
            <div className="flex gap-2 flex-wrap">
              {(['pending', 'in_progress', 'completed', 'blocked'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => handleStatusChange(status)}
                  disabled={isUpdating || task.status === status}
                  className={`px-4 py-2 rounded-lg ${statusColors[status]} text-white hover:opacity-80 disabled:opacity-50 transition-opacity`}
                >
                  {status.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Metadata */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-500 dark:text-gray-400">Created:</span>
                <div className="text-gray-900 dark:text-white">
                  {new Date(task.createdAt).toLocaleString()}
                </div>
                {task.createdBy && (
                  <div className="text-gray-600 dark:text-gray-400">
                    by {task.createdBy}
                  </div>
                )}
              </div>
              <div>
                <span className="text-gray-500 dark:text-gray-400">Last Updated:</span>
                <div className="text-gray-900 dark:text-white">
                  {new Date(task.updatedAt).toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
