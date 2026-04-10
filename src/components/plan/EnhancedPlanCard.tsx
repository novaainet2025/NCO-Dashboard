/**
 * EnhancedPlanCard Component
 *
 * Rich plan card with:
 * - Completeness score visualization
 * - Field status chips
 * - AI participant avatars
 * - Task status mini-bar (REAL DATA from Kanban)
 * - Quick actions
 * - Execution rate display
 * - Click to navigate to Kanban
 */

import { memo, useMemo, useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Edit3,
  ExternalLink,
  Layers,
  ListTodo,
  MoreHorizontal,
  Play,
  RotateCcw,
  Trash2,
  Users,
  Activity,
  TrendingUp,
  Workflow,
  FileText,
} from 'lucide-react';
import type { PlanItem } from '@/stores/plan-store';
import { calculateCompleteness, getGradeColor } from '@/lib/plan-completeness';
import { cn } from '@/lib/utils';
import { CircularProgress } from './CircularProgress';
import { StatusBadge } from './StatusBadge';
import { CompletionMeterCompact } from './CompletionMeter';
import { useNavigation } from '@/context/NavigationContext';

import { componentLogger } from '@/lib/logger';
/** Task statistics from API */
interface TaskStats {
  total: number;
  pending: number;
  in_progress: number;
  completed: number;
  blocked: number;
  executionRate: number;
}

interface EnhancedPlanCardProps {
  plan: PlanItem;
  onEdit?: (plan: PlanItem) => void;
  onDelete?: (plan: PlanItem) => void;
  onReactivate?: (planId: string) => void;
  onComplete?: (planId: string) => void;
  onRegisterTasks?: (plan: PlanItem) => void;
  onPushToClaude?: (planId: string) => void;
  onExecute?: (plan: PlanItem) => void;
  onViewReport?: (plan: PlanItem) => void;
  compact?: boolean;
}

// AI Provider colors
const AI_COLORS: Record<string, string> = {
  'claude-code': 'bg-orange-500',
  'gemini': 'bg-blue-500',
  'gemini-api': 'bg-blue-400',
  'ollama': 'bg-purple-500',
  'copilot': 'bg-gray-600',
  'cursor-agent': 'bg-cyan-500',
  'aider': 'bg-green-500',
  'codex': 'bg-emerald-500',
  'opencode': 'bg-indigo-500',
};

function AIAvatar({ ai, size = 'sm' }: { ai: string; size?: 'sm' | 'md' }) {
  const bgColor = AI_COLORS[ai] || 'bg-gray-500';
  const initials = ai.split('-').map(w => w[0]?.toUpperCase()).join('').slice(0, 2);
  const sizeClass = size === 'sm' ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-xs';

  return (
    <div
      className={cn(
        'rounded-full flex items-center justify-center text-white font-bold',
        bgColor,
        sizeClass
      )}
      title={ai}
    >
      {initials}
    </div>
  );
}

function FieldChip({
  label,
  filled,
  quality,
}: {
  label: string;
  filled: boolean;
  quality: 'empty' | 'minimal' | 'good' | 'excellent';
}) {
  const colors = {
    empty: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    minimal: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    good: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    excellent: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  };

  const icons = {
    empty: '!',
    minimal: '~',
    good: '',
    excellent: '',
  };

  return (
    <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-medium', colors[quality])}>
      {label}{icons[quality] && ` ${icons[quality]}`}
    </span>
  );
}

/**
 * TaskMiniBar - Real-time task status display for a plan
 *
 * Features:
 * - REAL data from Kanban (not mock!)
 * - Clickable badges navigate to Kanban with filter
 * - Execution rate progress bar
 * - Shows "No tasks created yet" if none exist
 */
function TaskMiniBar({
  planId,
  taskIds,
  stats,
  onNavigateToKanban,
}: {
  planId: string;
  taskIds: string[];
  stats: TaskStats | null;
  onNavigateToKanban: (filter?: string) => void;
}) {
  // If no stats loaded yet, show loading state
  if (!stats) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Activity className="h-3 w-3 animate-pulse" />
        <span>Loading task status...</span>
      </div>
    );
  }

  // If no tasks created yet (taskIds empty OR stats.total is 0)
  if (stats.total === 0) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <ListTodo className="h-3 w-3" />
        <span>No tasks created yet</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted">
          Use "To Kanban" to create tasks
        </span>
      </div>
    );
  }

  const { total, pending, in_progress, completed, blocked, executionRate } = stats;

  return (
    <div className="space-y-2">
      {/* Task counts row - clickable */}
      <div className="flex items-center gap-2 text-xs flex-wrap">
        <button
          onClick={() => onNavigateToKanban()}
          className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
          title="View all tasks in Kanban"
        >
          <Layers className="h-3 w-3" />
          {total} tasks
        </button>

        {pending > 0 && (
          <button
            onClick={() => onNavigateToKanban('pending')}
            className="px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 hover:opacity-80 transition-opacity"
            title={`${pending} pending tasks - click to view`}
          >
            {pending} pending
          </button>
        )}

        {in_progress > 0 && (
          <button
            onClick={() => onNavigateToKanban('in_progress')}
            className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 hover:opacity-80 transition-opacity"
            title={`${in_progress} active tasks - click to view`}
          >
            {in_progress} active
          </button>
        )}

        {completed > 0 && (
          <button
            onClick={() => onNavigateToKanban('completed')}
            className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 hover:opacity-80 transition-opacity"
            title={`${completed} completed tasks - click to view`}
          >
            {completed} done
          </button>
        )}

        {blocked > 0 && (
          <button
            onClick={() => onNavigateToKanban('blocked')}
            className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 hover:opacity-80 transition-opacity"
            title={`${blocked} blocked tasks - click to view`}
          >
            {blocked} blocked
          </button>
        )}
      </div>

      {/* Execution rate progress bar - Enhanced with CompletionMeter */}
      <div className="flex items-center gap-2">
        <CompletionMeterCompact
          progress={executionRate}
          className="flex-1"
        />
      </div>
    </div>
  );
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function EnhancedPlanCardComponent({
  plan,
  onEdit,
  onDelete,
  onReactivate,
  onComplete,
  onRegisterTasks,
  onPushToClaude,
  onExecute,
  onViewReport,
  compact = false,
}: EnhancedPlanCardProps) {
  const { navigate } = useNavigation();
  const completeness = useMemo(() => calculateCompleteness(plan), [plan]);
  const participants = plan.collaboration?.participants || [];

  // Task statistics state - REAL DATA from Kanban
  const [taskStats, setTaskStats] = useState<TaskStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Fetch task statistics for this plan
  useEffect(() => {
    let cancelled = false;

    const fetchStats = async () => {
      // Only fetch if plan has an ID (not for new plans)
      if (!plan.id) {
        setTaskStats({ total: 0, pending: 0, in_progress: 0, completed: 0, blocked: 0, executionRate: 0 });
        return;
      }

      setStatsLoading(true);
      try {
        const response = await fetch(`/api/tasks/stats/${encodeURIComponent(plan.id)}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch stats: ${response.status}`);
        }
        const data = await response.json();
        if (!cancelled && data.success) {
          setTaskStats(data.stats);
        }
      } catch (error) {
        componentLogger.warn('[EnhancedPlanCard] Failed to fetch task stats:', error);
        // Set empty stats on error (will show "No tasks created yet")
        if (!cancelled) {
          setTaskStats({ total: 0, pending: 0, in_progress: 0, completed: 0, blocked: 0, executionRate: 0 });
        }
      } finally {
        if (!cancelled) {
          setStatsLoading(false);
        }
      }
    };

    fetchStats();

    // Refresh stats every 30 seconds for real-time updates
    const interval = setInterval(fetchStats, 30000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [plan.id, plan.taskIds?.length]); // Re-fetch when taskIds change

  // Navigate to Kanban with optional status filter
  const handleNavigateToKanban = useCallback((statusFilter?: string) => {
    const params = new URLSearchParams();
    params.set('planId', plan.id);
    if (statusFilter) {
      params.set('status', statusFilter);
    }
    navigate(`/integrated-workflow?${params.toString()}`);
  }, [navigate, plan.id]);

  // Key fields for chips
  const keyFields = useMemo(() => {
    return completeness.fieldStatuses
      .filter(f => ['spec', 'aiPlan', 'taskPlan', 'skills', 'architecture'].includes(f.field))
      .slice(0, 5);
  }, [completeness]);

  return (
    <motion.div
      className={cn(
        'rounded-lg border bg-card overflow-hidden',
        'hover:border-primary/50 transition-colors',
        compact ? 'p-3' : 'p-4'
      )}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      layout
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Left: Status + Title + Workspace */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <StatusBadge status={plan.status} />
                <h3 className="font-semibold truncate">{plan.title}</h3>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                <span className="px-2 py-0.5 rounded bg-muted">{plan.workspace}</span>
                {plan.sessionId && (
                  <>
                    <ChevronRight className="h-3 w-3" />
                    <span className="truncate max-w-[150px]">
                      {plan.sessionName || plan.sessionId}
                    </span>
                  </>
                )}
              </div>
            </div>

        {/* Right: Completeness Score */}
        <div className="flex items-center gap-3">
          <CircularProgress
            value={completeness.total}
            size="md"
            grade={completeness.grade}
            colorScheme="grade"
          />
          <div className="text-right">
            <div className={cn('text-lg font-bold', getGradeColor(completeness.grade).split(' ')[0])}>
              {completeness.grade}
            </div>
            <div className="text-xs text-muted-foreground">Grade</div>
          </div>
        </div>
      </div>

      {/* Collaboration Row */}
      {!compact && (
        <div className="mt-3 pt-3 border-t flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground capitalize">
                {plan.collaboration?.mode || 'discussion'}
              </span>
            </div>
            <div className="flex -space-x-1">
              {participants.slice(0, 4).map(ai => (
                <AIAvatar key={ai} ai={ai} />
              ))}
              {participants.length > 4 && (
                <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium">
                  +{participants.length - 4}
                </div>
              )}
            </div>
            {(plan.collaboration?.discussionId || plan.sourceDiscussionId) && (
              <button
                onClick={() => navigate(`discussion?sessionId=${plan.collaboration?.discussionId || plan.sourceDiscussionId}`)}
                className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-[10px] flex items-center gap-1 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors"
                title="View source discussion"
              >
                <CheckCircle2 className="h-3 w-3" /> From Discussion
              </button>
            )}
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {formatTimeAgo(plan.updatedAt)}
          </div>
        </div>
      )}

      {/* Field Status Chips */}
      {!compact && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {keyFields.map(field => (
            <FieldChip
              key={field.field}
              label={field.label}
              filled={field.filled}
              quality={field.quality}
            />
          ))}
          {(taskStats?.total ?? 0) > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 text-[10px] font-medium flex items-center gap-1">
              <Layers className="h-3 w-3" /> {taskStats!.total} Tasks
            </span>
          )}
        </div>
      )}

      {/* Quality Warning */}
      {!completeness.canExecute && !compact && (
        <div className="mt-3 p-2 rounded bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800">
          <div className="flex items-start gap-2 text-xs text-yellow-700 dark:text-yellow-400">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-medium">Cannot execute yet:</span>
              <ul className="mt-1 ml-3 list-disc">
                {completeness.suggestions.slice(0, 2).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Task Status - REAL DATA from Kanban */}
      {!compact && (
        <div className="mt-3 pt-3 border-t">
          <TaskMiniBar
            planId={plan.id}
            taskIds={plan.taskIds || []}
            stats={taskStats}
            onNavigateToKanban={handleNavigateToKanban}
          />
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-3 pt-3 border-t flex flex-wrap items-center gap-2">
        {/* Primary actions */}
        {completeness.canExecute && onExecute && (
          <button
            onClick={() => onExecute(plan)}
            className="px-3 py-1.5 text-xs rounded-lg bg-green-600 text-white hover:bg-green-700 flex items-center gap-1.5"
          >
            <Play className="h-3 w-3" />
            Execute
          </button>
        )}

        <button
          onClick={() => onEdit?.(plan)}
          className="px-2 py-1 text-xs rounded border hover:bg-accent flex items-center gap-1"
        >
          <Edit3 className="h-3 w-3" />
          Edit
        </button>

        <button
          onClick={() => onRegisterTasks?.(plan)}
          className="px-2 py-1 text-xs rounded border border-blue-300 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 flex items-center gap-1 disabled:opacity-50"
          disabled={!plan.taskPlan}
          title={plan.taskPlan ? 'Create tasks for Kanban/Task Master' : 'No task plan defined'}
        >
          <ListTodo className="h-3 w-3" />
          Create Tasks
        </button>

        <button
          onClick={() => navigate(`integrated-workflow?planId=${plan.id}`)}
          className="px-2 py-1 text-xs rounded border border-purple-300 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 flex items-center gap-1 disabled:opacity-50"
          disabled={!plan.taskPlan}
          title={plan.taskPlan ? 'Open in Integrated Workflow' : 'No task plan defined'}
        >
          <Workflow className="h-3 w-3" />
          View Workflow
        </button>

        {plan.status === 'completed' && onViewReport && (
          <button
            onClick={() => onViewReport(plan)}
            className="px-2 py-1 text-xs rounded border border-green-300 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 flex items-center gap-1"
            title="View completion report"
          >
            <FileText className="h-3 w-3" />
            Report
          </button>
        )}

        {plan.claudePlanPath ? (
          <button
            onClick={() => onPushToClaude?.(plan.id)}
            className="px-2 py-1 text-xs rounded border border-orange-300 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 flex items-center gap-1"
            title={`Synced: ${plan.claudePlanPath}`}
          >
            <Cloud className="h-3 w-3" />
            Push
          </button>
        ) : (
          <button
            onClick={() => onPushToClaude?.(plan.id)}
            className="px-2 py-1 text-xs rounded border border-gray-300 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1"
            title="Not synced with Claude"
          >
            <CloudOff className="h-3 w-3" />
            Sync
          </button>
        )}

        <div className="flex-1" />

        {/* Secondary actions */}
        <button
          onClick={() => onReactivate?.(plan.id)}
          className="p-1.5 text-xs rounded border hover:bg-accent"
          title="Reactivate"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          onClick={() => onComplete?.(plan.id)}
          className="p-1.5 text-xs rounded border hover:bg-accent"
          title="Mark Complete"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
        </button>

        <button
          onClick={() => onDelete?.(plan)}
          className="p-1.5 text-xs rounded border text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
          title="Delete"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.div>
  );
}

export const EnhancedPlanCard = memo(EnhancedPlanCardComponent);
export default EnhancedPlanCard;
