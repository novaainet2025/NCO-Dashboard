/**
 * VirtualizedPlanList Component
 * High-performance plan list with virtual scrolling for 100+ plans
 * Uses react-window v2 for efficient rendering of visible items only
 */

import { memo, useMemo } from 'react';
import { List } from 'react-window';
import type { RowComponentProps } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  ListTodo,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import type { PlanItem } from '@/stores/plan-store';

export interface VirtualizedPlanListProps {
  /** Grouped plans: Array of [workspace, plans] tuples */
  groupedPlans: [string, PlanItem[]][];
  /** Callback when edit button is clicked */
  onEdit: (plan: PlanItem) => void;
  /** Callback when delete button is clicked */
  onDelete: (plan: PlanItem) => void;
  /** Callback when reactivate button is clicked */
  onReactivate: (planId: string) => void;
  /** Callback when complete button is clicked */
  onComplete: (planId: string) => void;
  /** Callback when register tasks button is clicked */
  onRegisterTasks: (plan: PlanItem) => void;
  /** Callback when push to Claude button is clicked */
  onPushToClaude: (planId: string) => void;
}

/** Flattened item for virtualization (includes workspace headers) */
interface FlattenedItem {
  type: 'header' | 'plan';
  workspace?: string;
  planCount?: number;
  plan?: PlanItem;
}

/** Row props for virtualized list */
interface PlanRowProps {
  items: FlattenedItem[];
  onEdit: (plan: PlanItem) => void;
  onDelete: (plan: PlanItem) => void;
  onReactivate: (planId: string) => void;
  onComplete: (planId: string) => void;
  onRegisterTasks: (plan: PlanItem) => void;
  onPushToClaude: (planId: string) => void;
}

/** Row height constant - using fixed height for simplicity */
const ROW_HEIGHT = 180;

/**
 * Flatten grouped plans into a single array for virtualization
 */
function flattenGroupedPlans(groupedPlans: [string, PlanItem[]][]): FlattenedItem[] {
  const result: FlattenedItem[] = [];

  for (const [workspace, plans] of groupedPlans) {
    // Add workspace header
    result.push({
      type: 'header',
      workspace,
      planCount: plans.length,
    });

    // Add each plan
    for (const plan of plans) {
      result.push({
        type: 'plan',
        plan,
      });
    }
  }

  return result;
}

/**
 * Plan Card Component (memoized for performance)
 */
const PlanCard = memo(function PlanCard({
  plan,
  onEdit,
  onDelete,
  onReactivate,
  onComplete,
  onRegisterTasks,
  onPushToClaude,
}: {
  plan: PlanItem;
  onEdit: (plan: PlanItem) => void;
  onDelete: (plan: PlanItem) => void;
  onReactivate: (planId: string) => void;
  onComplete: (planId: string) => void;
  onRegisterTasks: (plan: PlanItem) => void;
  onPushToClaude: (planId: string) => void;
}) {
  return (
    <div className="border rounded-lg bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold">{plan.title}</h3>
          <p className="text-xs text-muted-foreground">
            {plan.sessionId ? `${plan.sessionId}` : 'session'}
            {plan.sessionName ? ` (${plan.sessionName})` : ''}
          </p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <StatusBadge status={plan.status} />
            <span>Registered: {plan.taskIds?.length ?? 0} tasks</span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Registration Buttons */}
          <button
            onClick={() => onRegisterTasks(plan)}
            className="px-2 py-1 text-xs rounded border border-blue-300 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            disabled={!plan.taskPlan}
            title={plan.taskPlan ? 'Register tasks to Kanban/Task Master' : 'No task plan defined'}
          >
            <ListTodo className="h-3 w-3" />
            To Kanban
          </button>
          {/* Claude Sync Indicator */}
          {plan.claudePlanPath ? (
            <button
              onClick={() => onPushToClaude(plan.id)}
              className="px-2 py-1 text-xs rounded border border-orange-300 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 flex items-center gap-1"
              title={`Synced: ${plan.claudePlanPath}`}
            >
              <Cloud className="h-3 w-3" />
              Push
            </button>
          ) : (
            <button
              onClick={() => onPushToClaude(plan.id)}
              className="px-2 py-1 text-xs rounded border border-gray-300 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1"
              title="Not synced with Claude"
            >
              <CloudOff className="h-3 w-3" />
              Sync
            </button>
          )}
          <button
            onClick={() => onEdit(plan)}
            className="px-2 py-1 text-xs rounded border hover:bg-accent flex items-center gap-1"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button
            onClick={() => onReactivate(plan.id)}
            className="px-2 py-1 text-xs rounded border hover:bg-accent flex items-center gap-1"
          >
            <RotateCcw className="h-3 w-3" />
            Reactivate
          </button>
          <button
            onClick={() => onComplete(plan.id)}
            className="px-2 py-1 text-xs rounded border hover:bg-accent flex items-center gap-1"
          >
            <CheckCircle2 className="h-3 w-3" />
            Complete
          </button>
          <button
            onClick={() => onDelete(plan)}
            className="px-2 py-1 text-xs rounded border text-red-500 hover:bg-red-500/10 flex items-center gap-1"
          >
            <Trash2 className="h-3 w-3" />
            Delete
          </button>
        </div>
      </div>

      {plan.spec && (
        <p className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap line-clamp-2">
          {plan.spec}
        </p>
      )}
      {(plan.taskIds?.length ?? 0) > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
          {(plan.taskIds ?? []).slice(0, 5).map((taskId) => (
            <span key={taskId} className="px-2 py-0.5 rounded-full border">
              {taskId}
            </span>
          ))}
          {(plan.taskIds?.length ?? 0) > 5 && (
            <span className="px-2 py-0.5 rounded-full border">
              +{(plan.taskIds?.length ?? 0) - 5} more
            </span>
          )}
        </div>
      )}
    </div>
  );
});

/**
 * Row renderer component for virtualized list
 */
function PlanRow({
  index,
  style,
  ariaAttributes,
  items,
  onEdit,
  onDelete,
  onReactivate,
  onComplete,
  onRegisterTasks,
  onPushToClaude,
}: RowComponentProps<PlanRowProps>) {
  const item = items[index];

  if (!item) {
    return <div style={style} {...ariaAttributes} />;
  }

  if (item.type === 'header') {
    return (
      <div style={style} {...ariaAttributes} className="px-6 pt-4 pb-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{item.workspace}</h2>
          <span className="text-xs text-muted-foreground">
            {item.planCount} plans
          </span>
        </div>
      </div>
    );
  }

  if (item.plan) {
    return (
      <div style={style} {...ariaAttributes} className="px-6 py-1.5">
        <PlanCard
          plan={item.plan}
          onEdit={onEdit}
          onDelete={onDelete}
          onReactivate={onReactivate}
          onComplete={onComplete}
          onRegisterTasks={onRegisterTasks}
          onPushToClaude={onPushToClaude}
        />
      </div>
    );
  }

  return <div style={style} {...ariaAttributes} />;
}

/**
 * VirtualizedPlanList Component
 */
export function VirtualizedPlanList({
  groupedPlans,
  onEdit,
  onDelete,
  onReactivate,
  onComplete,
  onRegisterTasks,
  onPushToClaude,
}: VirtualizedPlanListProps) {
  // Flatten grouped plans for virtualization
  const flattenedItems = useMemo(
    () => flattenGroupedPlans(groupedPlans),
    [groupedPlans]
  );

  // Row props for virtualized list
  const rowProps = useMemo(
    () => ({
      items: flattenedItems,
      onEdit,
      onDelete,
      onReactivate,
      onComplete,
      onRegisterTasks,
      onPushToClaude,
    }),
    [flattenedItems, onEdit, onDelete, onReactivate, onComplete, onRegisterTasks, onPushToClaude]
  );

  if (flattenedItems.length === 0) {
    return (
      <div className="border border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
        No plans yet. Create a new plan to get started.
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-280px)] min-h-[400px]">
      <AutoSizer>
        {({ height, width }) => {
          if (!height || !width) {
            return (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Loading...
              </div>
            );
          }

          return (
            <List
              defaultHeight={height}
              rowCount={flattenedItems.length}
              rowHeight={ROW_HEIGHT}
              overscanCount={3}
              rowComponent={PlanRow}
              rowProps={rowProps}
            />
          );
        }}
      </AutoSizer>
    </div>
  );
}

export default VirtualizedPlanList;
