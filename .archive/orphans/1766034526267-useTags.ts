import { useState, useEffect, useCallback } from 'react';
import type { Tag } from '../types/app';
import * as api from '../lib/api';

export function useTags() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTags = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAllTags();
      setTags(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch tags');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTags();
  }, [fetchTags]);

  const refresh = () => fetchTags();

  return { tags, loading, error, refresh };
}

export function useTaskTags(taskId: string | null) {
  const [taskTags, setTaskTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTaskTags = async () => {
    if (!taskId) return;

    setLoading(true);
    setError(null);
    try {
      const data = await api.getTaskTags(taskId);
      setTaskTags(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch task tags');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTaskTags();
  }, [taskId]);

  const refresh = () => fetchTaskTags();

  const addTag = async (tag: string) => {
    if (!taskId) throw new Error('No task ID');
    await api.addTag(taskId, tag);
    await refresh();
  };

  const removeTag = async (tag: string) => {
    if (!taskId) throw new Error('No task ID');
    await api.removeTag(taskId, tag);
    await refresh();
  };

  return {
    taskTags,
    loading,
    error,
    refresh,
    addTag,
    removeTag,
  };
}
