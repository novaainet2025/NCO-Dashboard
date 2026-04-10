import React, { useState, useEffect } from 'react';
import { RefreshCw, Activity, CheckCircle2, Clock, AlertCircle } from 'lucide-react';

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

export const DaemonQueueTab: React.FC = () => {
  const [stats, setStats] = useState<DaemonStats | null>(null);
  const [tasks, setTasks] = useState<DaemonTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Fetch daemon stats
  const fetchStats = async () => {
    try {
      const response = await fetch('/api/task-master/daemon-stats');
      const data = await response.json();
      if (data.success) {
        setStats(data.stats);
      }
    } catch (err) {
      console.error('Failed to fetch daemon stats:', err);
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
      console.error('Failed to fetch daemon tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchStats();
    fetchTasks(selectedStatus);
  }, []);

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
    if (!ts) return 'N/A';
    const date = new Date(parseInt(ts) * 1000);
    return date.toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex justify-end">
        <button
          onClick={() => {
            fetchStats();
            fetchTasks(selectedStatus);
          }}
          className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-card rounded-lg border dark:border-border p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">Total Tasks</div>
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
      <div className="bg-card rounded-lg border dark:border-border p-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Filter by Status:</span>
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedStatus('all')}
              className={`px-3 py-1 text-sm rounded-md ${
                selectedStatus === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              All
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
            <p className="mt-2 text-gray-600 dark:text-gray-400">Loading tasks...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-lg border dark:border-border">
            <p className="text-gray-600 dark:text-gray-400">No tasks found</p>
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
                      'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200'
                    }`}>
                      {task.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
                    <div>
                      <div className="text-gray-500 dark:text-gray-400">Updated</div>
                      <div className="text-gray-900 dark:text-white">{formatTimestamp(task.updated_at)}</div>
                    </div>
                    {task.completed_at && (
                      <div>
                        <div className="text-gray-500 dark:text-gray-400">Completed</div>
                        <div className="text-gray-900 dark:text-white">{formatTimestamp(task.completed_at)}</div>
                      </div>
                    )}
                    {task.result && (
                      <div>
                        <div className="text-gray-500 dark:text-gray-400">Result</div>
                        <div className="text-gray-900 dark:text-white">{task.result}%</div>
                      </div>
                    )}
                    {task.error && (
                      <div>
                        <div className="text-gray-500 dark:text-gray-400">Error</div>
                        <div className="text-red-600 dark:text-red-400 truncate">{task.error}</div>
                      </div>
                    )}
                  </div>

                  {/* Show all fields */}
                  <details className="mt-4">
                    <summary className="cursor-pointer text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400">
                      Show all fields
                    </summary>
                    <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-800 rounded-md">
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

export default DaemonQueueTab;
