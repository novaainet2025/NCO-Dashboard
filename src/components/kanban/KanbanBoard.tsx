/**
 * Kanban Board Component
 * 메인 Kanban 보드 컨테이너 (DnD Context 포함)
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import {
  DndContext,
  DragOverlay,
  rectIntersection,
  pointerWithin,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  getFirstCollision,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
  type CollisionDetection,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { KanbanBoardProps, KanbanStatus, KanbanTask } from './types';
import { KANBAN_COLUMNS } from './types';
import { KanbanColumn, KanbanColumnSkeleton } from './KanbanColumn';
import { KanbanCardOverlay } from './KanbanCard';
import { useKanbanStore } from './hooks/useKanbanStore';
import { useKanbanWebSocket } from './hooks/useKanbanWebSocket';
import { analyzeReadyTasks } from '@/lib/kanban';
import { systemLogger } from '@/lib/logger';

const log = systemLogger.child('KanbanBoard');

export function KanbanBoard({
  columns,
  onDragEnd,
  onViewTaskDetails,
  selectedTaskId,
  highlightedTaskId,
  onCreateTask,
  isLoading,
  onTaskExecute,
  onDeleteAll,
  onExecuteAll,
  onTaskDelete,
  onTaskClone,
  onTaskPriorityChange,
  onTaskDiscuss,
  onTaskResetStatus,
}: KanbanBoardProps & {
  highlightedTaskId?: string;
  onDeleteAll?: (columnId: string) => void;
  onExecuteAll?: (columnId: string) => void;
  onTaskDelete?: (task: KanbanTask) => void;
  onTaskClone?: (task: KanbanTask) => void;
  onTaskPriorityChange?: (task: KanbanTask, priority: KanbanTask['priority']) => void;
  onTaskDiscuss?: (task: KanbanTask) => void;
  onTaskResetStatus?: (task: KanbanTask) => void;
}) {
  const [activeTask, setActiveTask] = useState<KanbanTask | null>(null);
  const { setActiveTask: setStoreActiveTask } = useKanbanStore();

  const readyTaskIds = useMemo(() => {
    const allTasks = Object.values(columns).flat();
    const { readyTasks } = analyzeReadyTasks(allTasks, 100);
    return new Set(readyTasks.map(t => t.id));
  }, [columns]);

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // 5px 이동 후 드래그 시작
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Find task by ID across all columns
  const findTask = useCallback(
    (taskId: string): KanbanTask | undefined => {
      for (const columnTasks of Object.values(columns)) {
        const task = columnTasks.find((t) => t.id === taskId);
        if (task) return task;
      }
      return undefined;
    },
    [columns]
  );

  // Find column containing a task
  const findColumnForTask = useCallback(
    (taskId: string): KanbanStatus | undefined => {
      for (const [status, tasks] of Object.entries(columns) as [KanbanStatus, KanbanTask[]][]) {
        if (tasks.some((t) => t.id === taskId)) {
          return status;
        }
      }
      return undefined;
    },
    [columns]
  );

  // Drag Start Handler
  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const { active } = event;
      const task = findTask(active.id as string);
      if (task) {
        setActiveTask(task);
        setStoreActiveTask(task.id);
      }
    },
    [findTask, setStoreActiveTask]
  );

  // Drag Over Handler (for visual feedback)
  const handleDragOver = useCallback((event: DragOverEvent) => {
    // Optional: Add visual feedback during drag
  }, []);

  const customCollisionDetection: CollisionDetection = useCallback(
    (args) => {
      const pointerCollisions = pointerWithin(args);
      
      if (pointerCollisions.length > 0) {
        return pointerCollisions;
      }

      return closestCorners(args);
    },
    []
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over, collisions } = event;

      log.debug('[KanbanBoard] v3 Drag end - active:', active?.id, 'over:', over?.id);

      setActiveTask(null);
      setStoreActiveTask(null);

      const activeId = active.id as string;
      const sourceColumn = findColumnForTask(activeId);

      let targetColumn: KanbanStatus | undefined;

      if (!over) {
        const columnCollision = collisions?.find(c => KANBAN_COLUMNS.some(col => col.id === c.id));
        if (columnCollision) {
          targetColumn = columnCollision.id as KanbanStatus;
        } else {
          return;
        }
      } else {
        const overId = over.id as string;
        
        if (KANBAN_COLUMNS.some((col) => col.id === overId)) {
          targetColumn = overId as KanbanStatus;
        } 
        else {
          targetColumn = findColumnForTask(overId);
        }
      }

      if (!targetColumn) return;

      if (sourceColumn && (sourceColumn !== targetColumn || (over && over.id !== activeId))) {
        const overId = over?.id as string;
        const overTask = overId ? findTask(overId) : undefined;
        let newIndex: number | undefined;

        if (overTask && overId !== activeId) {
          const overColumn = columns[targetColumn];
          newIndex = overColumn.findIndex((t) => t.id === overId);
        }

        onDragEnd(activeId, targetColumn, newIndex);
      }
    },
    [columns, findColumnForTask, findTask, onDragEnd, setStoreActiveTask]
  );

  // Loading state
  if (isLoading) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-4 min-w-0 w-full">
        {KANBAN_COLUMNS.map((column) => (
          <KanbanColumnSkeleton key={column.id} />
        ))}
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={customCollisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4 h-full min-w-0 w-full">
        {KANBAN_COLUMNS.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            tasks={columns[column.id] || []}
            onTaskClick={onViewTaskDetails}
            selectedTaskId={selectedTaskId}
            highlightedTaskId={highlightedTaskId}
            onCreateTask={onCreateTask}
            onTaskExecute={onTaskExecute}
            onDeleteAll={onDeleteAll}
            onExecuteAll={onExecuteAll}
            onTaskDelete={onTaskDelete}
            onTaskClone={onTaskClone}
            onTaskPriorityChange={onTaskPriorityChange}
            onTaskDiscuss={onTaskDiscuss}
            onTaskResetStatus={onTaskResetStatus}
            readyTaskIds={readyTaskIds}
          />
        ))}
      </div>

      {/* Drag Overlay - Shows floating card while dragging */}
      <DragOverlay dropAnimation={null}>
        {activeTask && <KanbanCardOverlay task={activeTask} />}
      </DragOverlay>
    </DndContext>
  );
}

// Standalone Board with internal state management
export function KanbanBoardContainer({
  onTaskSelect,
  onCreateTask,
  filterPlanId,
}: {
  onTaskSelect?: (task: KanbanTask) => void;
  onCreateTask?: () => void;
  filterPlanId?: string | null;
}) {
  const { columns, selectedTaskId, selectTask, moveTask, isLoading, fetchTasks, updateTask, deleteTask, removeTask, tasks: allTasks } = useKanbanStore();

  // Filter columns by plan when filterPlanId is set
  const displayColumns = useMemo(() => {
    if (!filterPlanId) return columns;
    const filtered = {} as typeof columns;
    for (const [status, tasks] of Object.entries(columns)) {
      filtered[status as KanbanStatus] = tasks.filter(t => {
        const meta = typeof t.metadata === 'string'
          ? JSON.parse(t.metadata || '{}')
          : t.metadata || {};
        return meta?.planId === filterPlanId || t.planId === filterPlanId;
      });
    }
    return filtered;
  }, [columns, filterPlanId]);

  // Enable real-time updates from WebSocket
  useKanbanWebSocket();

  // Fetch tasks on mount
  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleDragEnd = useCallback(
    async (taskId: string, newStatus: KanbanStatus, newIndex?: number) => {
      await moveTask(taskId, newStatus, newIndex);
    },
    [moveTask]
  );

  const handleViewTaskDetails = useCallback(
    (task: KanbanTask) => {
      selectTask(task.id);
      onTaskSelect?.(task);
    },
    [selectTask, onTaskSelect]
  );

  // Reset stuck in_progress task back to pending
  const handleResetStatus = useCallback(
    (task: KanbanTask) => {
      log.debug('[KanbanBoardContainer] Resetting stuck task:', task.id, task.title);
      updateTask(task.id, {
        status: 'pending',
        progress: 0,
        result: undefined,
        error: undefined,
        metadata: {
          ...task.metadata,
          _autoExecuteAttempted: false,
          _recoveredFromStuck: true,
          _recoveredAt: new Date().toISOString(),
        },
      });
    },
    [updateTask]
  );

  // Delete a single task
  const handleTaskDelete = useCallback(async (task: KanbanTask) => {
    removeTask(task.id);
    try {
      await deleteTask(task.id);
    } catch (error) {
      log.error('[KanbanBoardContainer] Failed to delete task:', task.id, error);
      await fetchTasks();
    }
  }, [deleteTask, removeTask, fetchTasks]);

  // Delete all tasks in a column
  const handleDeleteAllInColumn = useCallback(async (columnId: string) => {
    const tasksInColumn = (displayColumns[columnId as KanbanStatus] || []);
    for (const task of tasksInColumn) {
      removeTask(task.id);
      try {
        await deleteTask(task.id);
      } catch (error) {
        log.error('[KanbanBoardContainer] Failed to delete task:', task.id, error);
      }
    }
    await fetchTasks();
  }, [displayColumns, deleteTask, removeTask, fetchTasks]);

  return (
    <KanbanBoard
      columns={displayColumns}
      onDragEnd={handleDragEnd}
      onViewTaskDetails={handleViewTaskDetails}
      selectedTaskId={selectedTaskId ?? undefined}
      onCreateTask={onCreateTask}
      isLoading={isLoading}
      onTaskResetStatus={handleResetStatus}
      onTaskDelete={handleTaskDelete}
      onDeleteAll={handleDeleteAllInColumn}
    />
  );
}
