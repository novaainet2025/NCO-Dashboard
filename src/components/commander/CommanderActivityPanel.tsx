/**
 * CommanderActivityPanel Component
 *
 * Real-time visualization of Commander/Supervisor activities.
 * Shows active workers, task assignments, and activity timeline.
 *
 * @module commander/CommanderActivityPanel
 * @version 1.0.0
 */

import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Zap,
  MessageSquare,
  FileText,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  RefreshCw,
  Trash2,
  Terminal,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AI_DISPLAY_NAMES, AI_HEX_COLORS } from '@/lib/constants';
import type { AIProvider } from '@/types/ai-provider';
import { useCommanderActivity } from '@/hooks/useCommanderActivity';
import type { Activity as ActivityType, ActivityType as ActivityTypeEnum } from '@/lib/commander/activity-stream';

// ============================================================================
// Types
// ============================================================================

interface CommanderActivityPanelProps {
  className?: string;
  compact?: boolean;
  showStats?: boolean;
  maxActivities?: number;
}

// ============================================================================
// Constants
// ============================================================================

const ACTIVITY_ICONS: Record<ActivityTypeEnum, React.ReactNode> = {
  command: <Terminal className="w-4 h-4" />,
  task_assigned: <ArrowRight className="w-4 h-4" />,
  task_started: <Zap className="w-4 h-4" />,
  task_progress: <Activity className="w-4 h-4" />,
  task_completed: <CheckCircle2 className="w-4 h-4" />,
  task_failed: <XCircle className="w-4 h-4" />,
  verification: <FileText className="w-4 h-4" />,
  discussion: <MessageSquare className="w-4 h-4" />,
  plan_created: <FileText className="w-4 h-4" />,
  plan_updated: <FileText className="w-4 h-4" />,
  file_modified: <FileText className="w-4 h-4" />,
  error: <AlertTriangle className="w-4 h-4" />,
  system: <Activity className="w-4 h-4" />,
};

const ACTIVITY_COLORS: Record<ActivityTypeEnum, string> = {
  command: 'text-purple-500 bg-purple-500/10 border-purple-500/30',
  task_assigned: 'text-blue-500 bg-blue-500/10 border-blue-500/30',
  task_started: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/30',
  task_progress: 'text-yellow-500 bg-yellow-500/10 border-yellow-500/30',
  task_completed: 'text-green-500 bg-green-500/10 border-green-500/30',
  task_failed: 'text-red-500 bg-red-500/10 border-red-500/30',
  verification: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/30',
  discussion: 'text-pink-500 bg-pink-500/10 border-pink-500/30',
  plan_created: 'text-teal-500 bg-teal-500/10 border-teal-500/30',
  plan_updated: 'text-teal-500 bg-teal-500/10 border-teal-500/30',
  file_modified: 'text-orange-500 bg-orange-500/10 border-orange-500/30',
  error: 'text-red-500 bg-red-500/10 border-red-500/30',
  system: 'text-gray-500 bg-gray-500/10 border-gray-500/30',
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  return date.toLocaleDateString();
}

function getWorkerColor(worker: string): string {
  if (worker in AI_HEX_COLORS) {
    return AI_HEX_COLORS[worker as AIProvider];
  }
  return '#6B7280';
}

function getWorkerName(worker: string): string {
  if (worker in AI_DISPLAY_NAMES) {
    return AI_DISPLAY_NAMES[worker as AIProvider];
  }
  if (worker === 'system') return 'System';
  if (worker === 'user') return 'User';
  return worker;
}

// ============================================================================
// Sub-Components
// ============================================================================

interface ActiveWorkerBadgeProps {
  worker: AIProvider;
  isActive?: boolean;
}

function ActiveWorkerBadge({ worker, isActive = true }: ActiveWorkerBadgeProps) {
  const color = getWorkerColor(worker);
  const name = getWorkerName(worker);

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.8, opacity: 0 }}
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
        isActive && 'animate-pulse'
      )}
      style={{
        backgroundColor: `${color}20`,
        borderColor: color,
        color: color,
      }}
    >
      <span
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      {name}
    </motion.div>
  );
}

interface ActivityItemProps {
  activity: ActivityType;
  compact?: boolean;
}

function ActivityItem({ activity, compact }: ActivityItemProps) {
  const colors = ACTIVITY_COLORS[activity.type];
  const icon = ACTIVITY_ICONS[activity.type];
  const workerName = getWorkerName(activity.worker);
  const workerColor = getWorkerColor(activity.worker);

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className={cn(
        'flex items-start gap-3 p-3 rounded-lg border transition-colors',
        colors,
        compact && 'p-2 gap-2'
      )}
    >
      {/* Icon */}
      <div className={cn('mt-0.5', compact && 'mt-0')}>
        {icon}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Worker badge */}
          <span
            className="px-1.5 py-0.5 rounded text-[10px] font-bold"
            style={{
              backgroundColor: `${workerColor}20`,
              color: workerColor,
            }}
          >
            {workerName}
          </span>

          {/* Target worker */}
          {activity.targetWorker && (
            <>
              <ArrowRight className="w-3 h-3 opacity-50" />
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                style={{
                  backgroundColor: `${getWorkerColor(activity.targetWorker)}20`,
                  color: getWorkerColor(activity.targetWorker),
                }}
              >
                {getWorkerName(activity.targetWorker)}
              </span>
            </>
          )}

          {/* Title */}
          <span className={cn('font-medium', compact ? 'text-xs' : 'text-sm')}>
            {activity.title}
          </span>
        </div>

        {/* Description */}
        {!compact && activity.description && (
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
            {activity.description}
          </p>
        )}

        {/* Progress bar */}
        {activity.progress !== undefined && activity.progress < 100 && (
          <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-current rounded-full transition-all"
              style={{ width: `${activity.progress}%` }}
            />
          </div>
        )}

        {/* Time */}
        <div className="flex items-center gap-2 mt-1.5 text-[10px] opacity-60">
          <Clock className="w-3 h-3" />
          {formatTimeAgo(activity.timestamp)}
          {activity.duration && (
            <span>• {(activity.duration / 1000).toFixed(1)}s</span>
          )}
        </div>
      </div>

      {/* Status indicator */}
      {activity.status && (
        <div className={cn(
          'px-2 py-0.5 rounded text-[10px] font-medium',
          activity.status === 'completed' && 'bg-green-500/20 text-green-500',
          activity.status === 'in_progress' && 'bg-blue-500/20 text-blue-500',
          activity.status === 'pending' && 'bg-gray-500/20 text-gray-500',
          activity.status === 'failed' && 'bg-red-500/20 text-red-500',
        )}>
          {activity.status}
        </div>
      )}
    </motion.div>
  );
}

interface StatsCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}

function StatsCard({ label, value, icon, color }: StatsCardProps) {
  return (
    <div className={cn(
      'flex items-center gap-3 p-3 rounded-lg border',
      color
    )}>
      {icon}
      <div>
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-xs opacity-70">{label}</div>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function CommanderActivityPanel({
  className,
  compact = false,
  showStats = true,
  maxActivities = 50,
}: CommanderActivityPanelProps) {
  const {
    activities,
    state,
    activeWorkers,
    activeWorkersCount,
    isActive,
    stats,
    clear,
    refresh,
  } = useCommanderActivity({ maxActivities, refreshInterval: 1000 });

  // Memoized stats display
  const statsDisplay = useMemo(() => [
    {
      label: 'Commands',
      value: stats.totalCommands,
      icon: <Terminal className="w-5 h-5" />,
      color: 'text-purple-500 bg-purple-500/10 border-purple-500/30',
    },
    {
      label: 'Assigned',
      value: stats.tasksAssigned,
      icon: <ArrowRight className="w-5 h-5" />,
      color: 'text-blue-500 bg-blue-500/10 border-blue-500/30',
    },
    {
      label: 'Completed',
      value: stats.tasksCompleted,
      icon: <CheckCircle2 className="w-5 h-5" />,
      color: 'text-green-500 bg-green-500/10 border-green-500/30',
    },
    {
      label: 'Failed',
      value: stats.tasksFailed,
      icon: <XCircle className="w-5 h-5" />,
      color: 'text-red-500 bg-red-500/10 border-red-500/30',
    },
  ], [stats]);

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={cn(
            'p-2 rounded-lg',
            isActive ? 'bg-green-500/10' : 'bg-gray-500/10'
          )}>
            <Activity className={cn(
              'w-5 h-5',
              isActive ? 'text-green-500 animate-pulse' : 'text-gray-500'
            )} />
          </div>
          <div>
            <h3 className="font-semibold">Commander Activity</h3>
            <p className="text-xs text-muted-foreground">
              {activeWorkersCount > 0
                ? `${activeWorkersCount} worker${activeWorkersCount > 1 ? 's' : ''} active`
                : 'No active workers'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={refresh}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={clear}
            className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-red-500"
            title="Clear activities"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Active Workers */}
      {activeWorkersCount > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Users className="w-4 h-4" />
            Active Workers
          </div>
          <div className="flex flex-wrap gap-2">
            <AnimatePresence mode="popLayout">
              {activeWorkers.map((worker) => (
                <ActiveWorkerBadge key={worker} worker={worker} isActive />
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Current Command */}
      {state.currentCommand && (
        <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/30">
          <div className="flex items-center gap-2 text-xs text-purple-500 mb-1">
            <Terminal className="w-4 h-4" />
            Current Command
          </div>
          <p className="text-sm font-mono line-clamp-2">
            {state.currentCommand}
          </p>
        </div>
      )}

      {/* Statistics */}
      {showStats && !compact && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {statsDisplay.map((stat) => (
            <StatsCard key={stat.label} {...stat} />
          ))}
        </div>
      )}

      {/* Activity Timeline */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <BarChart3 className="w-4 h-4" />
          Activity Timeline ({activities.length})
        </div>

        <div className={cn(
          'flex flex-col gap-2 overflow-y-auto',
          compact ? 'max-h-60' : 'max-h-96'
        )}>
          <AnimatePresence mode="popLayout">
            {activities.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Activity className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No activities yet</p>
                <p className="text-xs">Worker activities will appear here</p>
              </div>
            ) : (
              activities.map((activity) => (
                <ActivityItem
                  key={activity.id}
                  activity={activity}
                  compact={compact}
                />
              ))
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default CommanderActivityPanel;
