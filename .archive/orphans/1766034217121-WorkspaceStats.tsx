import { useMemo } from 'react';
import { FolderKanban, CheckCircle, XCircle, Clock, TrendingUp, X } from 'lucide-react';
import { useTasks } from '@/lib/hooks';
import { useFilters } from '@/context/FilterContext';
import { useWorkspace } from '@/context/WorkspaceContext';

interface WorkspaceMetrics {
  id: string;
  name: string;
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  runningTasks: number;
  pendingTasks: number;
  successRate: number;
  avgDuration: number;
  lastActivity: string;
}

export function WorkspaceStats() {
  // Use centralized workspace context (same source as FileTree, Chat, Header)
  const { workspaces: contextWorkspaces } = useWorkspace();
  const { data: tasksData } = useTasks();
  const { filters, setWorkspaceFilter } = useFilters();

  // Convert WorkspaceConfig to format expected by metrics calculation
  const workspaces = contextWorkspaces.map(ws => ({
    id: ws.name,  // Use name as id for compatibility
    name: ws.name,
    path: ws.path,
    description: ws.description,
  }));
  const tasks = tasksData?.tasks || [];

  // Calculate metrics for each workspace
  const workspaceMetrics = useMemo<WorkspaceMetrics[]>(() => {
    // Show workspaces even if no tasks (removed tasks.length === 0 check)
    if (workspaces.length === 0) return [];

    return workspaces.map((workspace) => {
      // Match tasks by workspace name or id (flexible matching)
      const workspaceTasks = tasks.filter((task) =>
        task.workspace_id === workspace.id ||
        task.workspace_id === workspace.name ||
        task.workspaceId === workspace.name
      );

      const completedTasks = workspaceTasks.filter((t) => t.status === 'completed').length;
      const failedTasks = workspaceTasks.filter((t) => t.status === 'failed').length;
      const runningTasks = workspaceTasks.filter((t) => t.status === 'running').length;
      const pendingTasks = workspaceTasks.filter((t) => t.status === 'pending').length;

      const successRate = workspaceTasks.length > 0
        ? (completedTasks / workspaceTasks.length) * 100
        : 0;

      const completedWithDuration = workspaceTasks.filter(
        (t) => t.status === 'completed' && t.duration_ms && t.duration_ms > 0
      );
      const avgDuration = completedWithDuration.length > 0
        ? completedWithDuration.reduce((sum, t) => sum + (t.duration_ms || 0), 0) / completedWithDuration.length
        : 0;

      const lastActivity = workspaceTasks.length > 0
        ? workspaceTasks
            .filter((t) => t.updated_at)
            .sort((a, b) => new Date(b.updated_at!).getTime() - new Date(a.updated_at!).getTime())[0]
            ?.updated_at || ''
        : '';

      return {
        id: workspace.id,
        name: workspace.name || workspace.id,
        totalTasks: workspaceTasks.length,
        completedTasks,
        failedTasks,
        runningTasks,
        pendingTasks,
        successRate,
        avgDuration,
        lastActivity,
      };
    });
  }, [workspaces, tasks]);

  // Sort by total tasks (most active first)
  const sortedMetrics = useMemo(() => {
    return [...workspaceMetrics].sort((a, b) => b.totalTasks - a.totalTasks);
  }, [workspaceMetrics]);

  const formatDuration = (ms: number): string => {
    if (ms === 0) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const formatLastActivity = (timestamp: string): string => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return `${Math.floor(diffMins / 1440)}d ago`;
  };

  const handleWorkspaceClick = (workspaceId: string) => {
    // Toggle workspace filter
    const isSelected = filters.workspace.includes(workspaceId);
    if (isSelected) {
      setWorkspaceFilter(filters.workspace.filter((w) => w !== workspaceId));
    } else {
      setWorkspaceFilter([...filters.workspace, workspaceId]);
    }
  };

  if (sortedMetrics.length === 0) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <FolderKanban className="h-5 w-5" />
          <h3 className="text-xl font-semibold">Workspace Statistics</h3>
        </div>
        <p className="text-sm text-muted-foreground">No workspaces with tasks found</p>
      </div>
    );
  }

  return (
    <div className="bg-card border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-5 w-5" />
          <h3 className="text-xl font-semibold">Workspace Statistics</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          {sortedMetrics.length} workspace{sortedMetrics.length !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sortedMetrics.map((metrics) => {
          const isSelected = filters.workspace.includes(metrics.id);

          return (
            <button
              key={metrics.id}
              onClick={() => handleWorkspaceClick(metrics.id)}
              className={`relative group text-left p-4 border-2 rounded-lg transition-all ${
                isSelected
                  ? 'border-yellow-500 bg-yellow-50 dark:bg-yellow-900/20 ring-4 ring-yellow-500/20 shadow-lg'
                  : 'border-gray-200 dark:border-gray-700 hover:border-yellow-300 hover:bg-gray-50 dark:hover:bg-gray-800 hover:shadow-md'
              }`}
            >
              {/* Selected Badge */}
              {isSelected && (
                <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
                  <span className="px-2.5 py-1 bg-yellow-500 text-white text-xs font-bold rounded-full shadow-sm uppercase tracking-wide">
                    FILTERING
                  </span>
                </div>
              )}

              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0 pr-20">
                  <h4
                    className={`font-semibold truncate ${
                      isSelected ? 'text-yellow-700 dark:text-yellow-300' : 'text-foreground'
                    }`}
                    title={metrics.name}
                  >
                    {metrics.name}
                  </h4>
                  <p className={`text-xs mt-0.5 ${
                    isSelected ? 'text-yellow-600 dark:text-yellow-400' : 'text-muted-foreground'
                  }`}>
                    {metrics.totalTasks} total task{metrics.totalTasks !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className="flex items-center gap-1.5 text-sm">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span className="text-muted-foreground">
                    {metrics.completedTasks}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-sm">
                  <XCircle className="h-4 w-4 text-red-500" />
                  <span className="text-muted-foreground">
                    {metrics.failedTasks}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-sm">
                  <Clock className="h-4 w-4 text-blue-500" />
                  <span className="text-muted-foreground">
                    {metrics.runningTasks}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-sm">
                  <TrendingUp className="h-4 w-4 text-yellow-500" />
                  <span className="text-muted-foreground">
                    {metrics.pendingTasks}
                  </span>
                </div>
              </div>

              {/* Success Rate */}
              <div className="mb-2">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted-foreground">Success Rate</span>
                  <span className={`font-medium ${
                    metrics.successRate >= 80 ? 'text-green-500' :
                    metrics.successRate >= 60 ? 'text-yellow-500' :
                    'text-red-500'
                  }`}>
                    {metrics.successRate.toFixed(0)}%
                  </span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      metrics.successRate >= 80 ? 'bg-green-500' :
                      metrics.successRate >= 60 ? 'bg-yellow-500' :
                      'bg-red-500'
                    }`}
                    style={{ width: `${metrics.successRate}%` }}
                  />
                </div>
              </div>

              {/* Footer Info */}
              <div className={`flex items-center justify-between text-xs pt-2 border-t ${
                isSelected ? 'border-yellow-300 dark:border-yellow-700' : ''
              }`}>
                <span className={isSelected ? 'text-yellow-600 dark:text-yellow-400' : 'text-muted-foreground'}>
                  Avg: {formatDuration(metrics.avgDuration)}
                </span>
                <span className={isSelected ? 'text-yellow-600 dark:text-yellow-400' : 'text-muted-foreground'}>
                  {formatLastActivity(metrics.lastActivity)}
                </span>
              </div>

              {/* Help Text for Selected State */}
              {isSelected && (
                <div className="mt-3 pt-3 border-t border-yellow-300 dark:border-yellow-700">
                  <div className="text-xs text-yellow-700 dark:text-yellow-300 font-medium flex items-center gap-1.5">
                    <X className="h-3.5 w-3.5" />
                    Click again to show all workspaces
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Filter Indicator */}
      {filters.workspace.length > 0 && (
        <div className="mt-4 pt-4 border-t">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-primary">
              {filters.workspace.length}
            </span>{' '}
            workspace{filters.workspace.length !== 1 ? 's' : ''} selected. Click cards to toggle
            filter.
          </p>
        </div>
      )}
    </div>
  );
}
