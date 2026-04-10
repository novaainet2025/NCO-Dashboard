import React, { useMemo, useState, useCallback } from 'react';
import { Activity, CheckCircle2, XCircle, Clock, AlertCircle, Trash2, Eye } from 'lucide-react';
import { useStats } from '@/lib/hooks';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useNavigation } from '@/context/NavigationContext';

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: 'blue' | 'green' | 'red' | 'yellow' | 'gray';
  subtitle?: string;
  action?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    variant?: 'primary' | 'secondary' | 'danger';
  };
}

// T6.1: Optimize with React.memo to prevent unnecessary re-renders
const StatCard = React.memo(function StatCard({ title, value, icon, color, subtitle, action }: StatCardProps) {
  const colorClasses = {
    blue: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    green: 'bg-green-500/10 text-green-500 border-green-500/20',
    red: 'bg-red-500/10 text-red-500 border-red-500/20',
    yellow: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
    gray: 'bg-muted text-muted-foreground border-border',
  };

  const actionVariantClasses = {
    primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/90',
    danger: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  };

  return (
    <div className="bg-card border rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-3xl font-bold mt-2">{value}</p>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
          )}
        </div>
        <div className={`p-3 rounded-lg border ${colorClasses[color]}`}>
          {icon}
        </div>
      </div>
      {action && (
        <button
          onClick={action.onClick}
          disabled={action.disabled}
          className={`w-full mt-4 px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
            action.disabled
              ? 'bg-muted text-muted-foreground cursor-not-allowed'
              : actionVariantClasses[action.variant || 'primary']
          }`}
        >
          {action.label}
        </button>
      )}
    </div>
  );
});

// T6.1: Optimize with useMemo for expensive calculations
export function StatsCards() {
  const { data: stats, isLoading, error } = useStats();
  const [cleaningUp, setCleaningUp] = useState(false);
  const { navigate } = useNavigation();

  // Memoize calculations to prevent recalculation on every render
  const metrics = useMemo(() => {
    if (!stats) return null;

    const completionRate = stats.total > 0
      ? Math.round((stats.completed / stats.total) * 100)
      : 0;

    const failureRate = stats.total > 0
      ? Math.round((stats.failed / stats.total) * 100)
      : 0;

    return { completionRate, failureRate };
  }, [stats]);

  // Clean up pending tasks
  const handleCleanupPending = useCallback(async () => {
    if (cleaningUp) return;

    setCleaningUp(true);
    try {
      const response = await fetch('/api/tasks/cleanup-pending', {
        method: 'POST',
      });

      if (response.ok) {
        // Reload page to show updated stats
        window.location.reload();
      } else {
        // console.error('Failed to cleanup pending tasks');
      }
    } catch (error) {
      // console.error('Error cleaning up pending tasks:', error);
    } finally {
      setCleaningUp(false);
    }
  }, [cleaningUp]);

  // Navigate to failed tasks
  const handleViewFailed = useCallback(() => {
    navigate('/tasks?status=failed');
  }, [navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-destructive">
        Failed to load statistics: {error.message}
      </div>
    );
  }

  if (!stats || !metrics) {
    return null;
  }

  const { completionRate, failureRate } = metrics;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      <StatCard
        title="Total Tasks"
        value={stats.total}
        icon={<Activity className="h-5 w-5" />}
        color="blue"
      />

      <StatCard
        title="Pending"
        value={stats.pending}
        icon={<Clock className="h-5 w-5" />}
        color="yellow"
        subtitle="Waiting in queue"
        action={
          stats.pending > 0
            ? {
                label: cleaningUp ? 'Cleaning...' : `Clean Up (${stats.pending})`,
                onClick: handleCleanupPending,
                disabled: cleaningUp,
                variant: 'secondary',
              }
            : undefined
        }
      />

      <StatCard
        title="Running"
        value={stats.running}
        icon={<Activity className="h-5 w-5" />}
        color="blue"
        subtitle="In progress"
      />

      <StatCard
        title="Completed"
        value={stats.completed}
        icon={<CheckCircle2 className="h-5 w-5" />}
        color="green"
        subtitle={`${completionRate}% success rate`}
      />

      <StatCard
        title="Failed"
        value={stats.failed}
        icon={<XCircle className="h-5 w-5" />}
        color="red"
        subtitle={`${failureRate}% failure rate`}
        action={
          stats.failed > 0
            ? {
                label: `View Failed (${stats.failed})`,
                onClick: handleViewFailed,
                variant: 'danger',
              }
            : undefined
        }
      />

      <StatCard
        title="Invalid"
        value={stats.invalid}
        icon={<AlertCircle className="h-5 w-5" />}
        color="gray"
        subtitle="Validation errors"
      />
    </div>
  );
}

interface AIStatsProps {
  aiName?: string;
}

// T6.1: Optimize with React.memo
export const AIStats = React.memo(function AIStats({ aiName }: AIStatsProps) {
  const { data: stats, isLoading, error } = useStats();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !stats) {
    return null;
  }

  const aiStats = aiName ? stats.byAI[aiName] : null;

  if (!aiStats && aiName) {
    return (
      <div className="text-sm text-muted-foreground">
        No statistics available for {aiName}
      </div>
    );
  }

  // Show all AI stats if no specific AI is selected
  const aisToShow = aiName
    ? [{ name: aiName, stats: aiStats! }]
    : Object.entries(stats.byAI).map(([name, aiStats]) => ({ name, stats: aiStats }));

  return (
    <div className="space-y-4">
      {aisToShow.map(({ name, stats: aiStats }) => {
        const completionRate = aiStats.total > 0
          ? Math.round((aiStats.completed / aiStats.total) * 100)
          : 0;

        const avgDuration = aiStats.avg_duration_ms
          ? `${(aiStats.avg_duration_ms / 1000).toFixed(1)}s`
          : 'N/A';

        return (
          <div key={name} className="bg-card border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold capitalize">{name}</h3>
              <div className="text-sm text-muted-foreground">
                {aiStats.total} tasks
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Completed</p>
                <p className="text-lg font-semibold text-green-600 dark:text-green-400">
                  {aiStats.completed}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Failed</p>
                <p className="text-lg font-semibold text-red-600 dark:text-red-400">
                  {aiStats.failed}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Success Rate</p>
                <p className="text-lg font-semibold text-foreground">
                  {completionRate}%
                </p>
              </div>
            </div>

            {aiStats.avg_duration_ms !== undefined && (
              <div className="mt-3 pt-3 border-t">
                <p className="text-xs text-muted-foreground">Avg Response Time</p>
                <p className="text-sm font-medium text-foreground">{avgDuration}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});
