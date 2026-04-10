import React from 'react';
import { CheckCircle2, Clock, Users, GitBranch, AlertCircle } from 'lucide-react';

interface TaskMasterStatsProps {
  stats: {
    totalCreated: number;
    totalCompleted: number;
    totalDelegated: number;
    byStatus: {
      pending: number;
      inProgress: number;
      delegated: number;
      done: number;
      blocked: number;
    };
    byAI: {
      gemini: number;
      codex: number;
      ollama: number;
      'cursor-agent': number;
      'claude-code': number;
      copilot: number;
    };
  };
}

const TaskMasterStats: React.FC<TaskMasterStatsProps> = ({ stats }) => {
  const completionRate = stats.totalCreated > 0
    ? Math.round((stats.totalCompleted / stats.totalCreated) * 100)
    : 0;

  const activeAIs = Object.entries(stats.byAI).filter(([_, count]) => count > 0).length;

  return (
    <div className="space-y-4">
      {/* Top-level Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-lg border dark:border-border p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Total Tasks</div>
              <div className="text-3xl font-bold dark:text-foreground mt-1">{stats.totalCreated}</div>
            </div>
            <GitBranch className="w-10 h-10 text-blue-500 opacity-50" />
          </div>
        </div>

        <div className="bg-card rounded-lg border dark:border-border p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Completed</div>
              <div className="text-3xl font-bold text-green-600 dark:text-green-400 mt-1">
                {stats.totalCompleted}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {completionRate}% completion rate
              </div>
            </div>
            <CheckCircle2 className="w-10 h-10 text-green-500 opacity-50" />
          </div>
        </div>

        <div className="bg-card rounded-lg border dark:border-border p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Delegated</div>
              <div className="text-3xl font-bold text-purple-600 dark:text-purple-400 mt-1">
                {stats.totalDelegated}
              </div>
            </div>
            <Users className="w-10 h-10 text-purple-500 opacity-50" />
          </div>
        </div>

        <div className="bg-card rounded-lg border dark:border-border p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Active AIs</div>
              <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                {activeAIs} / 6
              </div>
            </div>
            <Users className="w-10 h-10 text-blue-500 opacity-50" />
          </div>
        </div>
      </div>

      {/* Status Breakdown */}
      <div className="bg-card rounded-lg border dark:border-border p-6">
        <h3 className="text-lg font-semibold mb-4 dark:text-foreground">Status Breakdown</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-600 dark:text-gray-400">
              {stats.byStatus.pending}
            </div>
            <div className="text-sm text-muted-foreground mt-1">Pending</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {stats.byStatus.inProgress}
            </div>
            <div className="text-sm text-muted-foreground mt-1">In Progress</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {stats.byStatus.delegated}
            </div>
            <div className="text-sm text-muted-foreground mt-1">Delegated</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {stats.byStatus.done}
            </div>
            <div className="text-sm text-muted-foreground mt-1">Done</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-600 dark:text-red-400">
              {stats.byStatus.blocked}
            </div>
            <div className="text-sm text-muted-foreground mt-1">Blocked</div>
          </div>
        </div>
      </div>

      {/* AI Distribution */}
      <div className="bg-card rounded-lg border dark:border-border p-6">
        <h3 className="text-lg font-semibold mb-4 dark:text-foreground">AI Task Distribution</h3>
        <div className="space-y-3">
          {Object.entries(stats.byAI).map(([aiName, count]) => {
            const percentage = stats.totalCreated > 0
              ? Math.round((count / stats.totalCreated) * 100)
              : 0;

            return (
              <div key={aiName}>
                <div className="flex items-center justify-between mb-1">
                  <div className="text-sm font-medium dark:text-foreground capitalize">
                    {aiName.replace('-', ' ')}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {count} tasks ({percentage}%)
                  </div>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default TaskMasterStats;
