/**
import { Code, Kanban } from 'lucide-react';

 * Plan → Tasks Handler
 *
 * PLAN_APPROVED 이벤트 발생 시 자동으로 Tasks 및 Kanban 카드 생성
 */

import { eventBus } from '../event-bus';
import type {
  WorkflowEvent,
  PlanApprovedPayload,
  TaskCreatedPayload,
  KanbanCardPayload,
  AIProvider,
} from '../types';

import { taskLogger } from '../../logger';
/**
 * AI Provider task assignment strategy
 */
function assignAIToTask(
  taskTitle: string,
  availableAIs: AIProvider[],
  index: number
): AIProvider {
  // Task-based assignment logic
  const title = taskTitle.toLowerCase();

  // Code review tasks → claude-code
  if (title.includes('review') || title.includes('검토')) {
    return availableAIs.includes('claude-code') ? 'claude-code' : availableAIs[0];
  }

  // Code generation → gemini or codex
  if (title.includes('구현') || title.includes('implement') || title.includes('생성')) {
    if (availableAIs.includes('gemini')) return 'gemini';
    if (availableAIs.includes('codex')) return 'codex';
  }

  // Refactoring → aider
  if (title.includes('refactor') || title.includes('리팩토링')) {
    return availableAIs.includes('aider') ? 'aider' : availableAIs[0];
  }

  // Testing → codex or opencode
  if (title.includes('test') || title.includes('테스트')) {
    if (availableAIs.includes('codex')) return 'codex';
    if (availableAIs.includes('opencode')) return 'opencode';
  }

  // Documentation → gemini
  if (title.includes('문서') || title.includes('doc')) {
    return availableAIs.includes('gemini') ? 'gemini' : availableAIs[0];
  }

  // Round-robin fallback
  return availableAIs[index % availableAIs.length];
}

/**
 * Fetch plan details to enrich task description
 */
async function fetchPlanDetails(planId: string): Promise<{
  spec?: string;
  skills?: string;
  aiPlan?: string;
  taskPlan?: string;
  artifacts?: string;
  architecture?: string;
  discussionHistory?: string;
} | null> {
  try {
    const response = await fetch(`/api/plans/${planId}`);
    if (!response.ok) {
      taskLogger.warn('[PlanToTasks] Failed to fetch plan details:', response.statusText);
      return null;
    }
    const plan = await response.json();
    return {
      spec: plan.spec,
      skills: plan.skills,
      aiPlan: plan.aiPlan,
      taskPlan: plan.taskPlan,
      artifacts: plan.artifacts,
      architecture: plan.architecture,
      discussionHistory: plan.discussionHistory,
    };
  } catch (error) {
    taskLogger.warn('[PlanToTasks] Error fetching plan details:', error);
    return null;
  }
}

/**
 * Build enriched task description with plan context
 */
function buildEnrichedDescription(
  taskData: PlanApprovedPayload['tasksToCreate'][0],
  planDetails: Awaited<ReturnType<typeof fetchPlanDetails>>
): string {
  const parts: string[] = [];
  
  // Base description
  if (taskData.description) {
    parts.push(`## Task Description\n${taskData.description}`);
  } else {
    parts.push(`## Task Description\nPlan에서 자동 생성된 Task\nPhase: ${taskData.phase}`);
  }

  // Add plan context if available
  if (planDetails) {
    if (planDetails.spec) {
      parts.push(`\n## Plan Spec\n${planDetails.spec.slice(0, 1000)}${planDetails.spec.length > 1000 ? '...' : ''}`);
    }
    if (planDetails.skills) {
      parts.push(`\n## Required Skills\n${planDetails.skills.slice(0, 500)}${planDetails.skills.length > 500 ? '...' : ''}`);
    }
    if (planDetails.architecture) {
      parts.push(`\n## Architecture\n${planDetails.architecture.slice(0, 800)}${planDetails.architecture.length > 800 ? '...' : ''}`);
    }
    // Include relevant task plan section if available
    if (planDetails.taskPlan && taskData.phase) {
      const phaseMatch = planDetails.taskPlan.match(
        new RegExp(`### Phase [\\d]+:.*?${taskData.phase}.*?([\\s\\S]*?)(?=### Phase |$)`, 'i')
      );
      if (phaseMatch) {
        parts.push(`\n## Phase Details\n${phaseMatch[1].slice(0, 500)}${phaseMatch[1].length > 500 ? '...' : ''}`);
      }
    }
  }

  return parts.join('\n\n');
}

/**
 * Create task via API with enriched plan context
 */
async function createTask(
  taskData: PlanApprovedPayload['tasksToCreate'][0],
  planId: string,
  workspaceId: string,
  sourceDiscussionId?: string,
  planDetails?: Awaited<ReturnType<typeof fetchPlanDetails>>
): Promise<string | null> {
  try {
    // Build enriched description with plan context
    const enrichedDescription = buildEnrichedDescription(taskData, planDetails || null);
    const enrichedPrompt = planDetails?.discussionHistory
      ? `${taskData.description || taskData.title}\n\n## Context from Discussion\n${planDetails.discussionHistory.slice(0, 2000)}${planDetails.discussionHistory.length > 2000 ? '...' : ''}`
      : (taskData.description || taskData.title);

    const response = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: taskData.title,
        description: enrichedDescription,
        // Use enriched prompt for the task execution context
        prompt: enrichedPrompt,
        status: 'pending',
        priority: taskData.priority,
        workspace: workspaceId,
        assignedTo: taskData.assignedTo,
        planId,
        tags: ['auto-generated', 'from-plan', taskData.phase],
        metadata: {
          sourceDiscussionId,
          sourcePlanId: planId,
          // Store plan details reference in metadata
          planSpec: planDetails?.spec ? planDetails.spec.slice(0, 500) : undefined,
          planSkills: planDetails?.skills ? planDetails.skills.slice(0, 300) : undefined,
          planArchitecture: planDetails?.architecture ? planDetails.architecture.slice(0, 500) : undefined,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to create task: ${response.statusText}`);
    }

    const result = await response.json();
    return result.task?.id || result.id || null;
  } catch (error) {
    taskLogger.error('[PlanToTasks] Failed to create task:', error);
    return null;
  }
}

/**
 * Create Kanban card via API
 */
async function createKanbanCard(
  taskId: string,
  taskTitle: string,
  assignedTo: AIProvider,
  planId: string,
  workspaceId: string
): Promise<string | null> {
  try {
    const response = await fetch('/api/kanban/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: taskTitle,
        taskId,
        planId,
        column: 'pending',
        workspace: workspaceId,
        assignedTo,
        autoCreated: true,
      }),
    });

    if (!response.ok) {
      // Kanban API might not exist, log but don't fail
      taskLogger.warn('[PlanToTasks] Kanban card creation skipped');
      return null;
    }

    const result = await response.json();
    return result.card?.id || result.id || null;
  } catch (error) {
    taskLogger.warn('[PlanToTasks] Kanban card creation failed:', error);
    return null;
  }
}

/**
 * Handler for PLAN_APPROVED event
 */
export async function handlePlanApproved(
  event: WorkflowEvent<PlanApprovedPayload>
): Promise<void> {
  taskLogger.info('[PlanToTasks] Processing plan approval:', event.id);

  const { payload, metadata } = event;
  const workspaceId = metadata?.workspaceId || 'NCO-Dashboard';
  // Use sourceDiscussionId from payload or event metadata
  const sourceDiscussionId = payload.sourceDiscussionId || metadata?.sessionId;
  
  // Fetch plan details once to enrich all tasks
  const planDetails = await fetchPlanDetails(payload.planId);
  if (planDetails) {
    taskLogger.info('[PlanToTasks] Fetched plan details for enrichment');
  }
  
  const createdTasks: Array<{ taskId: string; title: string; assignedTo: AIProvider }> = [];
  const createdCards: string[] = [];

  // Create tasks for each item with enriched plan context
  for (const [index, taskData] of payload.tasksToCreate.entries()) {
    const taskId = await createTask(taskData, payload.planId, workspaceId, sourceDiscussionId, planDetails);

    if (taskId) {
      createdTasks.push({
        taskId,
        title: taskData.title,
        assignedTo: taskData.assignedTo,
      });

      // Emit TASK_CREATED event
      await eventBus.emit<TaskCreatedPayload>('TASK_CREATED', {
        taskId,
        title: taskData.title,
        description: taskData.description,
        assignedTo: taskData.assignedTo,
        priority: taskData.priority,
        planId: payload.planId,
        sourceDiscussionId,
      }, {
        workspaceId,
        planId: payload.planId,
        taskId,
        correlationId: event.id,
      });

      // Create Kanban card
      const cardId = await createKanbanCard(
        taskId,
        taskData.title,
        taskData.assignedTo,
        payload.planId,
        workspaceId
      );

      if (cardId) {
        createdCards.push(cardId);

        // Emit KANBAN_CARD_CREATED event
        await eventBus.emit<KanbanCardPayload>('KANBAN_CARD_CREATED', {
          cardId,
          taskId,
          planId: payload.planId,
          column: 'pending',
          title: taskData.title,
          assignedTo: taskData.assignedTo,
        }, {
          workspaceId,
          planId: payload.planId,
          taskId,
          correlationId: event.id,
        });
      }
    }
  }

  taskLogger.info('[PlanToTasks] Created tasks:', createdTasks.length);
  taskLogger.info('[PlanToTasks] Created Kanban cards:', createdCards.length);

  // Update plan status if needed
  if (createdTasks.length > 0) {
    try {
      await fetch(`/api/plans/${payload.planId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'in_progress',
          taskIds: createdTasks.map((t) => t.taskId),
        }),
      });
    } catch (error) {
      taskLogger.warn('[PlanToTasks] Failed to update plan status:', error);
    }
  }
}

/**
 * Helper to approve plan and trigger task creation
 */
export async function approvePlan(
  planId: string,
  tasksToCreate: PlanApprovedPayload['tasksToCreate'],
  approvedBy: AIProvider | 'user' = 'user',
  sourceDiscussionId?: string
): Promise<void> {
  await eventBus.emit<PlanApprovedPayload>('PLAN_APPROVED', {
    planId,
    approvedBy,
    tasksToCreate,
    sourceDiscussionId,
  }, {
    planId,
  });
}

/**
 * Register handler
 */
export function registerPlanToTasksHandler(): () => void {
  return eventBus.on('PLAN_APPROVED', handlePlanApproved);
}
