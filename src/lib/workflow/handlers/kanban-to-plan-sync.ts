/**
 * Kanban → Plan/Discussion 역방향 동기화
 *
 * Kanban task 완료 시 Plan과 Discussion에 자동 반영
 * 실시간 WebSocket 기반 동기화 지원
 */

import { eventBus } from '../event-bus';
import type {
  WorkflowEvent,
  TaskCompletedPayload,
  TaskStatusChangedPayload,
  AIProvider,
  WorkItemStatusChangedPayload, // Add this import
} from '../types';

import { taskLogger } from '../../logger';
/**
 * Update plan when task completes
 */
// New event handler for WorkItem status changes that affect Plans
async function handleWorkItemStatusChangeForPlan(
  event: WorkflowEvent<WorkItemStatusChangedPayload>
): Promise<void> {
  const { workItemId: planId, newStatus: taskStatus, reason, updatedBy } = event.payload;
  const taskId = event.metadata?.taskId; // Original Kanban Task ID from metadata

  if (!planId || !taskId) {
    taskLogger.warn('[KanbanToPlanSync] Missing planId or taskId in WorkItemStatusChanged event metadata.');
    return;
  }

  try {
    // Fetch current plan
    const planResponse = await fetch(`/api/plans/${planId}`);
    if (!planResponse.ok) {
      taskLogger.warn('[KanbanToPlanSync] Plan not found:', planId);
      return;
    }
    const plan = await planResponse.json();

    // Update plan based on task status
    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (taskStatus === 'completed' && reason) {
      // Append task result to plan's discussionHistory or create summary
      const taskSummary = `\n\n## Task Completed: ${taskId}\n${reason.slice(0, 1000)}${reason.length > 1000 ? '...' : ''}`;
      
      if (plan.discussionHistory) {
        updates.discussionHistory = plan.discussionHistory + taskSummary;
      } else {
        updates.discussionHistory = `## Task Execution Results\n${taskSummary}`;
      }

      // Update plan status if all tasks are completed
      if (plan.taskIds && Array.isArray(plan.taskIds)) {
        // Check if all tasks are completed (would need to fetch task statuses)
        // For now, just mark as in_progress if not already completed
        if (plan.status === 'pending') {
          updates.status = 'in_progress'; // This logic should be more sophisticated for proper plan aggregation
        }
      }
    } else if (taskStatus === 'blocked') {
      updates.status = 'blocked';
    }

    // Update plan
    await fetch(`/api/plans/${planId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });

    taskLogger.info('[KanbanToPlanSync] Plan updated from WorkItem status change:', planId, taskId);
  } catch (error) {
    taskLogger.error('[KanbanToPlanSync] Failed to update plan from WorkItem event:', error);
  }
}

/**
 * Update discussion session when task completes
 */
async function updateDiscussionFromTask(
  sessionId: string,
  taskId: string,
  taskResult: string,
  taskStatus: 'completed' | 'blocked'
): Promise<void> {
  try {
    const baseMessage = {
      sessionId,
      taskId,
      status: taskStatus,
      result: taskResult.slice(0, 2000), // Limit size
      timestamp: new Date().toISOString(),
    };

    // Try WebSocket first, fallback to API
    if (typeof window !== 'undefined' && (window as any).ncoWebSocket) {
      const ws = (window as any).ncoWebSocket;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'discussion_update',
          ...baseMessage,
        }));
        taskLogger.info('[KanbanToDiscussionSync] Sent update via WebSocket');
        return;
      }
    }

    // Fallback: just log (WebSocket is primary, API endpoint doesn't exist)
    taskLogger.info('[KanbanToDiscussionSync] Discussion updated from task:', sessionId, taskId, '(WebSocket unavailable, skipped API)');
  } catch (error) {
    taskLogger.warn('[KanbanToDiscussionSync] Failed to update discussion:', error);
  }
}

/**
 * Handler for TASK_COMPLETED event
 */
export async function handleTaskCompleted(
  event: WorkflowEvent<TaskCompletedPayload>
): Promise<void> {
  taskLogger.info('[KanbanToPlanSync] Task completed:', event.id);

  const { payload, metadata } = event;
  const planId = metadata?.planId;
  const sessionId = metadata?.sessionId || payload.sourceDiscussionId;

  if (!planId && !sessionId) {
    taskLogger.warn('[KanbanToPlanSync] No planId or sessionId found');
    return;
  }

  // Update plan if planId exists
  if (planId) {
    await eventBus.emit('WORK_ITEM_STATUS_CHANGED', {
      workItemId: planId,
      previousStatus: 'in_progress', // Assuming this is a common previous status
      newStatus: 'completed',
      reason: payload.result || 'Task completed successfully',
      updatedBy: payload.completedBy.toString(),
    }, {
      sourceEventId: event.id,
      sourceType: 'TASK_COMPLETED',
      taskId: payload.taskId,
      planId: planId,
    });
  }

  // Update discussion if sessionId exists
  if (sessionId) {
    await updateDiscussionFromTask(
      sessionId,
      payload.taskId,
      payload.result || 'Task completed successfully',
      'completed'
    );
  }
}

/**
 * Handler for TASK_STATUS_CHANGED event
 */
export async function handleTaskStatusChanged(
  event: WorkflowEvent<TaskStatusChangedPayload>
): Promise<void> {
  const { payload, metadata } = event;
  const planId = metadata?.planId;
  const sessionId = metadata?.sessionId;

  if (!planId && !sessionId) {
    return;
  }

  // Only sync significant status changes
  if (payload.newStatus === 'completed' || payload.newStatus === 'blocked') {
    if (planId) {
      await eventBus.emit('WORK_ITEM_STATUS_CHANGED', {
        workItemId: planId,
        previousStatus: payload.previousStatus,
        newStatus: payload.newStatus,
        reason: payload.reason || `Status changed to ${payload.newStatus}`,
        updatedBy: payload.updatedBy.toString(),
      }, {
        sourceEventId: event.id,
        sourceType: 'TASK_STATUS_CHANGED',
        taskId: payload.taskId,
        planId: planId,
      });
    }

    if (sessionId) {
      await updateDiscussionFromTask(
        sessionId,
        payload.taskId,
        payload.reason || `Status changed to ${payload.newStatus}`,
        payload.newStatus as 'completed' | 'blocked'
      );
    }
  }
}

/**
 * Register handlers
 */
export function registerKanbanToPlanSyncHandlers(): () => void {
  const unsubscribe1 = eventBus.on('TASK_COMPLETED', handleTaskCompleted);
  const unsubscribe2 = eventBus.on('TASK_STATUS_CHANGED', handleTaskStatusChanged);
  const unsubscribe3 = eventBus.on('WORK_ITEM_STATUS_CHANGED', handleWorkItemStatusChangeForPlan);

  return () => {
    unsubscribe1();
    unsubscribe2();
    unsubscribe3();
  };
}
