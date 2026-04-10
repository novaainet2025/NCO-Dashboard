import { useState, useEffect } from 'react';
import type { Subtask } from '../types/app';
import * as api from '../lib/api';

export function useSubtasks(taskId: string | null) {
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSubtasks = async () => {
    if (!taskId) return;

    setLoading(true);
    setError(null);
    try {
      const data = await api.getSubtasks(taskId);
      setSubtasks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch subtasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubtasks();
  }, [taskId]);

  const refresh = () => fetchSubtasks();

  const createSubtask = async (subtask: {
    title: string;
    description?: string;
    assigned_ai?: string;
    priority?: string;
    order?: number;
  }) => {
    if (!taskId) throw new Error('No task ID');
    await api.createSubtask(taskId, subtask);
    await refresh();
  };

  const updateSubtask = async (subtaskId: string, updates: {
    title?: string;
    description?: string;
    status?: string;
    assigned_ai?: string;
    priority?: string;
  }) => {
    await api.updateSubtask(subtaskId, updates);
    await refresh();
  };

  const deleteSubtask = async (subtaskId: string) => {
    await api.deleteSubtask(subtaskId);
    await refresh();
  };

  const executeSubtask = async (subtaskId: string, mode: 'manual' | 'auto' = 'manual') => {
    await api.executeSubtask(subtaskId, mode);
    await refresh();
  };

  return {
    subtasks,
    loading,
    error,
    refresh,
    createSubtask,
    updateSubtask,
    deleteSubtask,
    executeSubtask,
  };
}
