/**
 * Phase Bidirectional Sync Handler
 *
 * Plan phases ↔ Task phaseIndex 양방향 동기화
 * - Plan phases 변경 → 연결된 Tasks의 phaseIndex 업데이트
 * - Task phase 변경 → Plan phases 상태 업데이트
 */

import { eventBus } from '../event-bus';
import type { WorkflowEvent, AIProvider } from '../types';

import { taskLogger } from '../../logger';
// Event Payloads
export interface PlanPhasesUpdatedPayload {
  planId: string;
  phases: Array<{
    name: string;
    status: 'pending' | 'in_progress' | 'completed';
    index: number;
    tasks?: string[]; // Task IDs in this phase
  }>;
  updatedBy: string;
}

export interface TaskPhaseChangedPayload {
  taskId: string;
  planId?: string;
  previousPhase: string;
  newPhase: string;
  previousPhaseIndex: number;
  newPhaseIndex: number;
  updatedBy: AIProvider | 'system' | 'user';
}

/**
 * Sync Task phaseIndex when Plan phases are updated
 */
async function syncTasksFromPlanPhases(
  planId: string,
  phases: PlanPhasesUpdatedPayload['phases']
): Promise<{ updated: string[]; failed: string[] }> {
  const updated: string[] = [];
  const failed: string[] = [];

  // Fetch all tasks linked to this plan
  try {
    const tasksResponse = await fetch(`/api/tasks?planId=${planId}`);
    if (!tasksResponse.ok) {
      taskLogger.warn('[PhaseSync] Failed to fetch tasks for plan:', planId);
      return { updated, failed };
    }

    const tasksData = await tasksResponse.json();
    const tasks = tasksData.tasks || tasksData || [];

    // Build phase name → index mapping
    const phaseIndexMap = new Map<string, number>();
    phases.forEach((phase, idx) => {
      phaseIndexMap.set(phase.name.toLowerCase(), phase.index ?? idx);
      // Also map by phase number pattern
      const numMatch = phase.name.match(/phase\s*(\d+)/i);
      if (numMatch) {
        phaseIndexMap.set(`p${numMatch[1]}`, phase.index ?? idx);
        phaseIndexMap.set(`phase ${numMatch[1]}`, phase.index ?? idx);
      }
    });

    // Update each task's phaseIndex
    for (const task of tasks) {
      const currentPhase = (task.phase || '').toLowerCase();
      let newPhaseIndex: number | null = null;

      // Try to find matching phase
      if (phaseIndexMap.has(currentPhase)) {
        newPhaseIndex = phaseIndexMap.get(currentPhase)!;
      } else {
        // Try to match by partial name
        for (const [phaseName, index] of phaseIndexMap) {
          if (currentPhase.includes(phaseName) || phaseName.includes(currentPhase)) {
            newPhaseIndex = index;
            break;
          }
        }
      }

      // Check if title has phase prefix like [P0], [P1]
      if (newPhaseIndex === null && task.title) {
        const titleMatch = task.title.match(/\[P(\d+)\]/i);
        if (titleMatch) {
          const phaseNum = parseInt(titleMatch[1], 10);
          if (phaseNum < phases.length) {
            newPhaseIndex = phaseNum;
          }
        }
      }

      // Update task if phase index changed
      if (newPhaseIndex !== null && newPhaseIndex !== task.phaseIndex) {
        try {
          const updateResponse = await fetch(`/api/tasks/${task.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              phaseIndex: newPhaseIndex,
              phase: phases[newPhaseIndex]?.name || task.phase,
              metadata: {
                ...task.metadata,
                lastPhaseSyncAt: Date.now(),
                syncedFromPlanId: planId,
              },
            }),
          });

          if (updateResponse.ok) {
            updated.push(task.id);
            taskLogger.info(`[PhaseSync] Updated task ${task.id} phaseIndex to ${newPhaseIndex}`);
          } else {
            failed.push(task.id);
          }
        } catch (error) {
          taskLogger.error(`[PhaseSync] Failed to update task ${task.id}:`, error);
          failed.push(task.id);
        }
      }
    }
  } catch (error) {
    taskLogger.error('[PhaseSync] Error syncing tasks from plan phases:', error);
  }

  return { updated, failed };
}

/**
 * Update Plan phase status based on Task completion
 */
async function updatePlanPhaseFromTask(
  planId: string,
  taskId: string,
  newPhaseIndex: number,
  taskStatus: string
): Promise<void> {
  try {
    // Fetch current plan
    const planResponse = await fetch(`/api/plans/${planId}`);
    if (!planResponse.ok) {
      taskLogger.warn('[PhaseSync] Plan not found:', planId);
      return;
    }

    const plan = await planResponse.json();
    const phases = plan.phases || [];

    if (newPhaseIndex >= phases.length) {
      taskLogger.warn('[PhaseSync] Phase index out of range:', newPhaseIndex);
      return;
    }

    // Get all tasks in this phase
    const tasksResponse = await fetch(`/api/tasks?planId=${planId}&phaseIndex=${newPhaseIndex}`);
    let allTasksInPhase: any[] = [];

    if (tasksResponse.ok) {
      const tasksData = await tasksResponse.json();
      allTasksInPhase = tasksData.tasks || tasksData || [];
    }

    // Calculate phase status based on task statuses
    let phaseStatus: 'pending' | 'in_progress' | 'completed' = 'pending';

    if (allTasksInPhase.length > 0) {
      const allCompleted = allTasksInPhase.every(t => t.status === 'completed');
      const anyInProgress = allTasksInPhase.some(t =>
        t.status === 'in_progress' || t.status === 'blocked'
      );

      if (allCompleted) {
        phaseStatus = 'completed';
      } else if (anyInProgress || allTasksInPhase.some(t => t.status === 'completed')) {
        phaseStatus = 'in_progress';
      }
    }

    // Update phase if status changed
    if (phases[newPhaseIndex].status !== phaseStatus) {
      const updatedPhases = [...phases];
      updatedPhases[newPhaseIndex] = {
        ...updatedPhases[newPhaseIndex],
        status: phaseStatus,
      };

      await fetch(`/api/plans/${planId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phases: updatedPhases,
          updatedAt: new Date().toISOString(),
        }),
      });

      taskLogger.info(`[PhaseSync] Updated plan ${planId} phase ${newPhaseIndex} status to ${phaseStatus}`);

      // Emit phase status changed event
      await eventBus.emit('PLAN_UPDATED', {
        planId,
        phases: updatedPhases,
        sourceTaskId: taskId,
      }, {
        planId,
        taskId,
      });
    }
  } catch (error) {
    taskLogger.error('[PhaseSync] Error updating plan phase from task:', error);
  }
}

/**
 * Handler for PLAN_PHASES_UPDATED event
 */
export async function handlePlanPhasesUpdated(
  event: WorkflowEvent<PlanPhasesUpdatedPayload>
): Promise<void> {
  taskLogger.info('[PhaseSync] Processing plan phases update:', event.id);

  const { planId, phases } = event.payload;

  // Sync all linked tasks
  const result = await syncTasksFromPlanPhases(planId, phases);

  taskLogger.info(`[PhaseSync] Plan ${planId}: Updated ${result.updated.length} tasks, ${result.failed.length} failed`);
}

/**
 * Handler for TASK_PHASE_CHANGED event
 */
export async function handleTaskPhaseChanged(
  event: WorkflowEvent<TaskPhaseChangedPayload>
): Promise<void> {
  taskLogger.info('[PhaseSync] Processing task phase change:', event.id);

  const { taskId, planId, newPhaseIndex } = event.payload;

  if (!planId) {
    taskLogger.warn('[PhaseSync] No planId in task phase change event');
    return;
  }

  // Update plan phase status
  await updatePlanPhaseFromTask(planId, taskId, newPhaseIndex, 'in_progress');
}

/**
 * Register phase sync handlers
 */
export function registerPhaseSyncHandlers(): () => void {
  // Listen for plan phase updates
  const unsubscribe1 = eventBus.on('PLAN_UPDATED', async (event) => {
    const payload = event.payload as { planId?: string; phases?: any[] };
    if (payload.phases && payload.planId) {
      await handlePlanPhasesUpdated({
        ...event,
        payload: {
          planId: payload.planId,
          phases: payload.phases.map((p: any, idx: number) => ({
            name: p.name,
            status: p.status || 'pending',
            index: idx,
            tasks: p.tasks,
          })),
          updatedBy: 'system',
        },
      } as WorkflowEvent<PlanPhasesUpdatedPayload>);
    }
  });

  // Listen for task status changes that affect phases
  const unsubscribe2 = eventBus.on('TASK_STATUS_CHANGED', async (event) => {
    const payload = event.payload as {
      taskId: string;
      newStatus: string;
    };
    const metadata = event.metadata;

    if (metadata?.planId && payload.newStatus) {
      // Fetch task to get phaseIndex
      try {
        const taskResponse = await fetch(`/api/tasks/${payload.taskId}`);
        if (taskResponse.ok) {
          const task = await taskResponse.json();
          if (typeof task.phaseIndex === 'number') {
            await updatePlanPhaseFromTask(
              metadata.planId,
              payload.taskId,
              task.phaseIndex,
              payload.newStatus
            );
          }
        }
      } catch (error) {
        taskLogger.warn('[PhaseSync] Failed to sync phase from task status change:', error);
      }
    }
  });

  return () => {
    unsubscribe1();
    unsubscribe2();
  };
}

/**
 * Manually trigger phase sync for a plan
 */
export async function triggerPlanPhaseSync(planId: string): Promise<{ updated: string[]; failed: string[] }> {
  try {
    const planResponse = await fetch(`/api/plans/${planId}`);
    if (!planResponse.ok) {
      return { updated: [], failed: [] };
    }

    const plan = await planResponse.json();
    if (!plan.phases || plan.phases.length === 0) {
      return { updated: [], failed: [] };
    }

    return await syncTasksFromPlanPhases(
      planId,
      plan.phases.map((p: any, idx: number) => ({
        name: p.name,
        status: p.status || 'pending',
        index: idx,
        tasks: p.tasks,
      }))
    );
  } catch (error) {
    taskLogger.error('[PhaseSync] Error triggering phase sync:', error);
    return { updated: [], failed: [] };
  }
}
