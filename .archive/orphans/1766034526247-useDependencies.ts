import { useState, useEffect } from 'react';
import * as api from '../lib/api';

export function useDependencies(taskId: string | null) {
  const [dependencies, setDependencies] = useState<string[]>([]);
  const [dependents, setDependents] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDependencies = async () => {
    if (!taskId) return;

    setLoading(true);
    setError(null);
    try {
      const data = await api.getDependencies(taskId);
      setDependencies(data.dependencies);
      setDependents(data.dependents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch dependencies');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDependencies();
  }, [taskId]);

  const refresh = () => fetchDependencies();

  const addDependency = async (dependsOnId: string) => {
    if (!taskId) throw new Error('No task ID');
    await api.addDependency(taskId, dependsOnId);
    await refresh();
  };

  const removeDependency = async (dependsOnId: string) => {
    if (!taskId) throw new Error('No task ID');
    await api.removeDependency(taskId, dependsOnId);
    await refresh();
  };

  const validate = async () => {
    if (!taskId) throw new Error('No task ID');
    return await api.validateDependencies(taskId);
  };

  return {
    dependencies,
    dependents,
    loading,
    error,
    refresh,
    addDependency,
    removeDependency,
    validate,
  };
}
