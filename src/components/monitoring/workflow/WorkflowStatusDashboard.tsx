import { useState, useEffect } from 'react';
import { Activity, TrendingUp, Clock, CheckCircle2, XCircle } from 'lucide-react';

interface WorkflowStats {
  stats: {
    total: number;
    completed: number;
    failed: number;
    running: number;
    queued: number;
  };
  workflows: Array<{
    id: string;
    name: string;
    status: string;
  }>;
  success: boolean;
}

export function WorkflowStatusDashboard() {
  const [stats, setStats] = useState<WorkflowStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/monitor/workflow-analytics');
      if (!res.ok) throw new Error('Failed to fetch analytics');

      const data = await res.json();
      if (data.success) {
        setStats(data);
        setError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      // [REMOVED] console.error('Error fetching workflow analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="bg-card border rounded-lg p-6 dark:border-border">
        <div className="flex items-center justify-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
        <div className="flex items-center gap-2 text-destructive">
          <XCircle className="h-5 w-5" />
          <span>Failed to load workflow analytics: {error}</span>
        </div>
      </div>
    );
  }

  // Safe access to stats
  const taskStats = stats?.stats || { total: 0, completed: 0, failed: 0, running: 0, queued: 0 };

  return (
    <div className="space-y-6">
      {/* Active Tasks Overview */}
      <div className="bg-card border rounded-lg p-6 dark:border-border">
        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 dark:text-foreground">
          <Activity className="h-5 w-5 text-primary" />
          Overall Task Status
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-gray-50 dark:bg-background/20 border border-gray-200 dark:border-border rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-700 dark:text-gray-300 font-medium">Total</p>
                <p className="text-2xl font-bold text-gray-800 dark:text-foreground">{taskStats.total}</p>
              </div>
              <Activity className="h-8 w-8 text-gray-500" />
            </div>
          </div>

          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-yellow-700 dark:text-yellow-300 font-medium">Queued</p>
                <p className="text-2xl font-bold text-yellow-800 dark:text-yellow-200">{taskStats.queued}</p>
              </div>
              <Clock className="h-8 w-8 text-yellow-500" />
            </div>
          </div>

          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-blue-700 dark:text-blue-300 font-medium">Running</p>
                <p className="text-2xl font-bold text-blue-800 dark:text-blue-200">{taskStats.running}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-blue-500 animate-pulse" />
            </div>
          </div>

          <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-green-700 dark:text-green-300 font-medium">Completed</p>
                <p className="text-2xl font-bold text-green-800 dark:text-green-200">{taskStats.completed}</p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-green-500" />
            </div>
          </div>

          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-red-700 dark:text-red-300 font-medium">Failed</p>
                <p className="text-2xl font-bold text-red-800 dark:text-red-200">{taskStats.failed}</p>
              </div>
              <XCircle className="h-8 w-8 text-red-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Workflows List */}
      {stats?.workflows && stats.workflows.length > 0 && (
        <div className="bg-card border rounded-lg p-6 dark:border-border">
          <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 dark:text-foreground">
            <Activity className="h-5 w-5 text-primary" />
            Workflow List
          </h3>
          <div className="space-y-2">
            {stats.workflows.map((workflow) => (
              <div
                key={workflow.id}
                className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
              >
                <span className="font-medium dark:text-foreground">{workflow.name}</span>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  workflow.status === 'completed' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' :
                  workflow.status === 'running' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' :
                  workflow.status === 'failed' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' :
                  'bg-gray-100 text-gray-800 dark:bg-background/30 dark:text-gray-300'
                }`}>
                  {workflow.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state when no workflows */}
      {(!stats?.workflows || stats.workflows.length === 0) && taskStats.total === 0 && (
        <div className="bg-card border rounded-lg p-8 dark:border-border text-center">
          <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground">No active workflows at the moment.</p>
        </div>
      )}
    </div>
  );
}

// Backwards compatibility alias
export { WorkflowStatusDashboard as WorkflowOverview };

export default WorkflowStatusDashboard;
