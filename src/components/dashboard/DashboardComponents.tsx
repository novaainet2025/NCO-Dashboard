/**
 * Dashboard Components - Grouped for better code splitting
 * TASK-P6-004: Performance Optimization
 *
 * Heavy components are lazy loaded to reduce initial bundle size:
 * - PerformanceCharts (includes Recharts library)
 * - AILeaderboard (data visualization)
 * - WorkspaceStats (complex data aggregation)
 */

import { lazy, Suspense } from 'react';
import { useComponentPerformance } from '@/hooks/useComponentPerformance';
import { StatsCards } from './StatsCards';
import { TaskTable } from './TaskTable';
import { FiltersPanel } from './FiltersPanel';
import { DaemonStatusPanel } from './DaemonStatusPanel';
import { RateLimitDashboard } from '../../plugins/rate-limits';
import type { Task } from '../../types/api';

// Lazy load heavy components
const PerformanceCharts = lazy(() => import('./PerformanceCharts').then(m => ({ default: m.PerformanceCharts })));
const AILeaderboard = lazy(() => import('./AILeaderboard').then(m => ({ default: m.AILeaderboard })));
const WorkspaceStats = lazy(() => import('./WorkspaceStats').then(m => ({ default: m.WorkspaceStats })));

// Loading skeleton for charts
const ChartSkeleton = () => (
  <div className="bg-card rounded-lg border dark:border-border p-6 animate-pulse">
    <div className="h-6 bg-muted rounded w-1/3 mb-4"></div>
    <div className="h-64 bg-muted rounded"></div>
  </div>
);

// Loading skeleton for stats
const StatsSkeleton = () => (
  <div className="bg-card rounded-lg border dark:border-border p-6 animate-pulse">
    <div className="h-4 bg-muted rounded w-1/4 mb-4"></div>
    <div className="space-y-3">
      <div className="h-3 bg-muted rounded"></div>
      <div className="h-3 bg-muted rounded w-5/6"></div>
    </div>
  </div>
);

interface DashboardComponentsProps {
  onTaskClick: (task: Task) => void;
}

export default function DashboardComponents({ onTaskClick }: DashboardComponentsProps) {
  // Track component render performance
  useComponentPerformance('DashboardComponents');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight dark:text-foreground">Dashboard</h2>
        <p className="text-muted-foreground mt-1">
          Real-time monitoring of NCO task execution
        </p>
      </div>

      {/* Stats Cards */}
      <StatsCards />

      {/* Filters Panel */}
      <FiltersPanel />

      {/* Workspace Statistics - Lazy Loaded */}
      <Suspense fallback={<StatsSkeleton />}>
        <WorkspaceStats />
      </Suspense>

      {/* Daemon Status Panel */}
      <div className="bg-card rounded-lg border dark:border-border p-6">
        <DaemonStatusPanel />
      </div>

      {/* AI Rate Limits Panel */}
      <RateLimitDashboard showEventLog={true} />

      {/* AI Performance Leaderboard - Lazy Loaded */}
      <Suspense fallback={<StatsSkeleton />}>
        <AILeaderboard />
      </Suspense>

      {/* Performance Charts - Lazy Loaded */}
      <div>
        <h3 className="text-2xl font-semibold mb-4 dark:text-foreground">Performance Analytics</h3>
        <Suspense fallback={<ChartSkeleton />}>
          <PerformanceCharts />
        </Suspense>
      </div>

      {/* Task Table */}
      <div className="bg-card rounded-lg border dark:border-border p-6">
        <div className="mb-4">
          <h3 className="text-xl font-semibold dark:text-foreground">Recent Tasks</h3>
          <p className="text-sm text-muted-foreground">
            All tasks across workspaces and AI agents
          </p>
        </div>
        <TaskTable onTaskClick={onTaskClick} />
      </div>
    </div>
  );
}
