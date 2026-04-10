import { Activity, AlertCircle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';

import React, { useState, useEffect } from 'react';
import { useTranslation } from '@/lib/i18n';

interface DaemonTask {
  id: string;
  key: string;
  status: string;
  updated_at?: string;
  result?: string;
  completed_at?: string;
  error?: string;
  [key: string]: any;
}

interface DaemonStats {
  total: number;
  byStatus: {
    [status: string]: number;
  };
  workspaces: string[];
}

export const DaemonTasksPage: React.FC = () => {
  const { t } = useTranslation();
  const [stats, setStats] = useState<DaemonStats | null>(null);
  const [tasks, setTasks] = useState<DaemonTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Fetch daemon stats
  const fetchStats = async () => {
    try {
      const response = await fetch('/api/task-master/daemon-stats');
      const data = await response.json();
      if (data.success) {
        setStats(data.stats);
      }
    } catch (err) {
      // [REMOVED] console.error('Failed to fetch daemon stats:', err);
    }
  };

  // Fetch daemon tasks
  const fetchTasks = async (status: string = 'all') => {
    setLoading(true);
    try {
      let url = `/api/task-master/daemon-tasks?limit=50`;
      if (status !== 'all') {
        url += `&status=${status}`;
      }

      const response = await fetch(url);
      const data = await response.json();
      if (data.success) {
        setTasks(data.tasks);
      }
    } catch (err) {
      // [REMOVED] console.error('Failed to fetch daemon tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchStats();
    fetchTasks(selectedStatus);
  }, []);

  // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
  // useEffect(() => {
  //   if (!autoRefresh) return;
  //   const interval = setInterval(() => {
  //     fetchStats();
  //     fetchTasks(selectedStatus);
  //   }, 5000);
  //   return () => clearInterval(interval);
  // }, [autoRefresh, selectedStatus]);

  // Refresh when status changes
  useEffect(() => {
    fetchTasks(selectedStatus);
  }, [selectedStatus]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'running':
        return <Activity className="w-5 h-5 text-blue-500 animate-pulse" />;
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const formatTimestamp = (ts: string | undefined) => {
    if (!ts) return t('common.na');
    const date = new Date(parseInt(ts) * 1000);
    return date.toLocaleString();
  };

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{t('daemonTasks.title')}</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            {t('daemonTasks.description')}
          </p>
        </div>
        <div className="flex gap-2">
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded"
            />
            {t('daemonTasks.autoRefresh')}
          </label>
          <button
            onClick={() => {
              fetchStats();
              fetchTasks(selectedStatus);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <RefreshCw className="w-4 h-4" />
            {t('common.refresh')}
          </button>
        </div>
      </div>

      {/* Statistics */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-card rounded-lg border dark:border-border p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">{t('daemonTasks.totalTasks')}</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</div>
          </div>
          {Object.entries(stats.byStatus).map(([status, count]) => (
            <div key={status} className="bg-card rounded-lg border dark:border-border p-4">
              <div className="flex items-center gap-2">
                {getStatusIcon(status)}
                <div className="text-sm text-gray-600 dark:text-gray-400 capitalize">{status}</div>
              </div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{count}</div>
            </div>
          ))}
        </div>
      )}

      {/* Status Filter */}
      <div className="bg-card rounded-lg border dark:border-border p-4 mb-6">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">{t('daemonTasks.filterByStatus')}</span>
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedStatus('all')}
              className={`px-3 py-1 text-sm rounded-md ${
                selectedStatus === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {t('common.all')}
            </button>
            {stats && Object.keys(stats.byStatus).map(status => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-3 py-1 text-sm rounded-md capitalize ${
                  selectedStatus === status
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="mt-2 text-gray-600 dark:text-gray-400">{t('daemonTasks.loadingTasks')}</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-lg border dark:border-border">
            <p className="text-gray-600 dark:text-gray-400">{t('daemonTasks.noTasksFound')}</p>
          </div>
        ) : (
          tasks.map(task => (
            <div key={task.id} className="bg-card rounded-lg border dark:border-border p-6 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    {getStatusIcon(task.status)}
                    <h3 className="font-mono text-sm text-gray-900 dark:text-white">{task.id}</h3>
                    <span className={`px-2 py-1 text-xs rounded-full capitalize ${
                      task.status === 'completed' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                      task.status === 'running' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' :
                      task.status === 'failed' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' :
                      'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-foreground'
                    }`}>
                      {task.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
                    <div>
                      <div className="text-gray-500 dark:text-gray-400">{t('daemonTasks.updated')}</div>
                      <div className="text-gray-900 dark:text-white">{formatTimestamp(task.updated_at)}</div>
                    </div>
                    {task.completed_at && (
                      <div>
                        <div className="text-gray-500 dark:text-gray-400">{t('daemonTasks.completed')}</div>
                        <div className="text-gray-900 dark:text-white">{formatTimestamp(task.completed_at)}</div>
                      </div>
                    )}
                    {task.result && (
                      <div>
                        <div className="text-gray-500 dark:text-gray-400">{t('daemonTasks.result')}</div>
                        <div className="text-gray-900 dark:text-white">{task.result}%</div>
                      </div>
                    )}
                    {task.error && (
                      <div>
                        <div className="text-gray-500 dark:text-gray-400">{t('common.error')}</div>
                        <div className="text-red-600 dark:text-red-400 truncate">{task.error}</div>
                      </div>
                    )}
                  </div>

                  {/* Show all fields */}
                  <details className="mt-4">
                    <summary className="cursor-pointer text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400">
                      {t('daemonTasks.showAllFields')}
                    </summary>
                    <div className="mt-2 p-3 bg-gray-50 dark:bg-card rounded-md">
                      <pre className="text-xs overflow-x-auto">
                        {JSON.stringify(task, null, 2)}
                      </pre>
                    </div>
                  </details>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default DaemonTasksPage;
