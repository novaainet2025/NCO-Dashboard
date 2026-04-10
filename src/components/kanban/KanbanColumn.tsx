import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus, Trash2, PlayCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import type { KanbanColumnProps, KanbanColumnDef, KanbanTask } from './types';
import { KanbanCard } from './KanbanCard';
import { cn } from '@/lib/utils';
import type { PageType } from '@/types/app';

interface ExtendedKanbanColumnProps extends KanbanColumnProps {
  isOver?: boolean;
  highlightedTaskId?: string;
  onDeleteAll?: (columnId: string) => void;
  onExecuteAll?: (columnId: string) => void;
  onTaskDelete?: (task: KanbanTask) => void;
  onTaskClone?: (task: KanbanTask) => void;
  onTaskPriorityChange?: (task: KanbanTask, priority: KanbanTask['priority']) => void;
  onTaskDiscuss?: (task: KanbanTask) => void;
  onTaskResetStatus?: (task: KanbanTask) => void;
  onNavigate?: (page: PageType, id?: string | null, sessionId?: string | null) => void;
  readyTaskIds?: Set<string>;
}

export const KanbanColumn = React.memo(function KanbanColumn({
  column,
  tasks,
  onTaskClick,
  selectedTaskId,
  highlightedTaskId,
  onCreateTask,
  onTaskExecute,
  onDeleteAll,
  onExecuteAll,
  onTaskDelete,
  onTaskClone,
  onTaskPriorityChange,
  onTaskDiscuss,
  onTaskResetStatus,
  onNavigate,
  readyTaskIds,
}: ExtendedKanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: {
      type: 'column',
      column,
    },
  });

  const taskIds = tasks.map((task) => task.id);

  return (
    <motion.div
      className={cn(
        'flex flex-col flex-1 min-w-[288px] h-full max-h-full rounded-xl',
        'bg-accent/30 backdrop-blur-sm border border-transparent transition-all duration-300',
        isOver && 'border-primary/40 bg-primary/5 shadow-lg shadow-primary/5 scale-[1.01]'
      )}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <ColumnHeader column={column} taskCount={tasks.length} onCreateTask={onCreateTask} onDeleteAll={onDeleteAll} onExecuteAll={onExecuteAll} />

      <div
        ref={setNodeRef}
        className="flex-1 overflow-y-auto px-2 pb-2 min-h-[200px] space-y-2"
      >
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {tasks.length > 0 ? (
            tasks.map((task) => (
              <KanbanCard
                key={task.id}
                task={task}
                onClick={() => onTaskClick(task)}
                isSelected={selectedTaskId === task.id}
                isHighlighted={highlightedTaskId === task.id}
                onExecute={onTaskExecute}
                onDelete={onTaskDelete}
                onClone={onTaskClone}
                onPriorityChange={onTaskPriorityChange}
                onDiscuss={onTaskDiscuss}
                onResetStatus={onTaskResetStatus}
                onNavigate={onNavigate}
                isReady={readyTaskIds?.has(task.id)}
              />
            ))
          ) : (
            <EmptyColumn isOver={isOver} />
          )}
        </SortableContext>
      </div>
    </motion.div>
  );
});

function ColumnHeader({
  column,
  taskCount,
  onCreateTask,
  onDeleteAll,
  onExecuteAll,
}: {
  column: KanbanColumnDef;
  taskCount: number;
  onCreateTask?: () => void;
  onDeleteAll?: (columnId: string) => void;
  onExecuteAll?: (columnId: string) => void;
}) {
  const colorMap: Record<string, string> = {
    slate: 'bg-slate-500',
    blue: 'bg-blue-500',
    red: 'bg-red-500',
    green: 'bg-green-500',
    emerald: 'bg-emerald-500',
    yellow: 'bg-yellow-500',
    orange: 'bg-orange-500',
    purple: 'bg-purple-500',
  };

  const handleDeleteAll = () => {
    if (taskCount === 0) return;
    if (confirm(`Delete all ${taskCount} tasks in "${column.title}"?`)) {
      onDeleteAll?.(column.id);
    }
  };

  const handleExecuteAll = () => {
    if (taskCount === 0) return;
    if (confirm(`Execute all ${taskCount} tasks in "${column.title}"?`)) {
      onExecuteAll?.(column.id);
    }
  };

  const canExecute = column.id === 'pending' || column.id === 'blocked';
  const isBlockedColumn = column.id === 'blocked';

  return (
    <div className={cn(
      'flex items-center justify-between p-3 rounded-t-xl border-b',
      isBlockedColumn ? 'bg-red-500/5 border-red-500/20 dark:bg-red-900/20 dark:border-red-500/30' : 'border-border/50'
    )}>
      <div className="flex items-center gap-2">
        <motion.div
          className={cn('w-3 h-3 rounded-full', colorMap[column.color] || 'bg-gray-500')}
          animate={isBlockedColumn ? {
            scale: [1, 1.2, 1],
            opacity: [0.8, 1, 0.8]
          } : {}}
          transition={{
            duration: 2,
            repeat: isBlockedColumn ? Infinity : 0,
            ease: 'easeInOut'
          }}
        />
        <h3 className="font-semibold text-sm tracking-tight">{column.title}</h3>
        <span className={cn(
          'text-xs font-medium px-2 py-0.5 rounded-full',
          taskCount > 0
            ? isBlockedColumn
              ? 'bg-red-500/15 text-red-600 dark:text-red-400 dark:bg-red-900/40'
              : 'bg-accent text-muted-foreground'
            : 'bg-muted/50 text-muted-foreground/60'
        )}>
          {taskCount}
        </span>
      </div>
      <div className="flex items-center gap-1">
        {onExecuteAll && canExecute && taskCount > 0 && (
          <button
            onClick={handleExecuteAll}
            className="p-1.5 rounded-lg hover:bg-green-500/20 text-green-600 dark:text-green-400 transition-all hover:scale-110 active:scale-95"
            title={`Execute all ${taskCount} tasks`}
          >
            <PlayCircle className="h-4 w-4" />
          </button>
        )}
        {onDeleteAll && taskCount > 0 && (
          <button
            onClick={handleDeleteAll}
            className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-500 transition-all hover:scale-110 active:scale-95"
            title={`Delete all ${taskCount} tasks`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        {onCreateTask && column.id === 'pending' && (
          <button
            onClick={onCreateTask}
            className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground transition-all hover:scale-110 active:scale-95"
            title="Add task"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function EmptyColumn({ isOver }: { isOver: boolean }) {
  return (
    <motion.div
      className={cn(
        'flex items-center justify-center h-24 border-2 border-dashed rounded-lg transition-all duration-300',
        isOver
          ? 'border-primary bg-primary/5 scale-105'
          : 'border-accent hover:border-accent/60 hover:bg-accent/30'
      )}
      animate={isOver ? { scale: 1.05 } : { scale: 1 }}
    >
      {isOver ? (
        <span className="text-sm font-medium text-primary">Drop here</span>
      ) : (
        <span className="text-sm text-muted-foreground">No tasks</span>
      )}
    </motion.div>
  );
}

export function KanbanColumnSkeleton() {
  return (
    <div className="flex flex-col flex-1 min-w-[288px] bg-accent/30 rounded-xl animate-pulse">
      <div className="flex items-center gap-2 p-3 border-b border-border/50">
        <div className="w-3 h-3 rounded-full bg-accent" />
        <div className="h-4 w-20 bg-accent rounded" />
        <div className="h-4 w-6 bg-accent rounded-full" />
      </div>
      <div className="flex-1 p-2 space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-card border border-border/50 rounded-lg p-3">
            <div className="h-4 bg-accent rounded w-3/4 mb-2" />
            <div className="h-3 bg-accent rounded w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
