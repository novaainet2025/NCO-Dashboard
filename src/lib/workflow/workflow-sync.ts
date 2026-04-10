/**
 * NCO Workflow Sync Service
 *
 * Manages the complete Discussion → Plan → Kanban workflow:
 * - Creates plans from discussion conclusions
 * - Exports plans to kanban tasks
 * - Syncs status bidirectionally
 *
 * @module workflow-sync
 */

import type { DiscussionSession } from '@/types/realtime-discussion';
import type { PlanItem, PlanPhase } from '@/stores/plan-store';
import type { KanbanTask, KanbanStatus } from '@/components/kanban/types';
import type { AIProvider } from '@/types/ai-provider';

import { taskLogger } from '../logger';
// ============================================================================
// Types
// ============================================================================

export interface WorkflowChain {
  discussionId: string;
  planId?: string;
  taskIds: string[];
  status: 'incomplete' | 'planning' | 'executing' | 'completed' | 'failed';
}

export interface CreatePlanFromDiscussionParams {
  discussionId: string;
  topic: string;
  conclusion: string;
  participants: string[];
  workspace?: string;
  keyPoints?: string[];
  actionItems?: string[];
}

export interface ExportPlanToKanbanParams {
  planId: string;
  phases?: PlanPhase[];
  assignToAIs?: AIProvider[];
}

export interface TaskFromPlan {
  title: string;
  description: string;
  phase: string;
  phaseIndex: number;
  assignedTo?: AIProvider;
  planId: string;
  sourceDiscussionId?: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  dependencies?: string[];
}

// ============================================================================
// API Helpers
// ============================================================================

async function fetchAPI<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`API error: ${response.status} - ${error}`);
  }
  return response.json();
}

// ============================================================================
// Workflow Sync Service
// ============================================================================

export const workflowSync = {
  /**
   * Create a plan from a completed discussion
   */
  async createPlanFromDiscussion(params: CreatePlanFromDiscussionParams): Promise<PlanItem> {
    const {
      discussionId,
      topic,
      conclusion,
      participants,
      workspace = 'NCO-Dashboard',
      keyPoints = [],
      actionItems = [],
    } = params;

    // Build spec from discussion data
    const spec = [
      `## 목표`,
      topic,
      '',
      `## 결론`,
      conclusion,
      '',
      keyPoints.length > 0 ? `## 핵심 포인트\n${keyPoints.map((p) => `- ${p}`).join('\n')}` : '',
      actionItems.length > 0 ? `## 액션 아이템\n${actionItems.map((a) => `- ${a}`).join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    // Extract tasks from action items
    const taskTitles = actionItems.length > 0 ? actionItems : [`${topic} 구현`];

    // Create phases from action items
    const phases: PlanPhase[] = [
      {
        name: 'Phase 1: 분석',
        status: 'pending' as const,
        tasks: taskTitles.slice(0, Math.ceil(taskTitles.length / 3)),
      },
      {
        name: 'Phase 2: 구현',
        status: 'pending' as const,
        tasks: taskTitles.slice(Math.ceil(taskTitles.length / 3), Math.ceil((taskTitles.length * 2) / 3)),
      },
      {
        name: 'Phase 3: 검증',
        status: 'pending' as const,
        tasks: taskTitles.slice(Math.ceil((taskTitles.length * 2) / 3)),
      },
    ].filter((p) => p.tasks.length > 0);

    const now = new Date().toISOString();
    const plan: Omit<PlanItem, 'id' | 'createdAt' | 'updatedAt' | 'status'> = {
      title: `Plan: ${topic}`,
      workspace,
      sessionId: discussionId,
      sourceDiscussionId: discussionId,
      spec,
      skills: `## 기술 스택\n- 참여 AI: ${participants.join(', ')}`,
      aiPlan: `## AI 분배\n| AI | 역할 |\n|---|---|\n${participants.map((p) => `| ${p} | 참여자 |`).join('\n')}`,
      taskPlan: `## 작업 계획\n${taskTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
      artifacts: `## 예상 결과물\n- ${topic} 완성`,
      architecture: `\`\`\`mermaid\ngraph TD\n    A[Discussion] --> B[Plan]\n    B --> C[Kanban Tasks]\n\`\`\``,
      taskSources: ['discussion'],
      taskIds: [],
      kanbanTaskIds: [],
      collaboration: {
        mode: 'discussion',
        participants,
        phase: 'planning',
        discussionId,
      },
      phases,
      assignedAIs: participants,
    };

    // Create plan via API
    const result = await fetchAPI<{ success: boolean; plan: PlanItem }>('/api/plans', {
      method: 'POST',
      body: JSON.stringify(plan),
    });

    // Link plan to discussion
    await fetchAPI(`/api/discussions/${discussionId}/link-plan`, {
      method: 'POST',
      body: JSON.stringify({ planId: result.plan.id }),
    });

    taskLogger.info(`[WorkflowSync] Created plan ${result.plan.id} from discussion ${discussionId}`);
    return result.plan;
  },

  /**
   * Export a plan to kanban tasks
   */
  async exportPlanToKanban(params: ExportPlanToKanbanParams): Promise<KanbanTask[]> {
    const { planId, phases, assignToAIs = [] } = params;

    // Get plan details
    const planResult = await fetchAPI<{ success: boolean; plans: PlanItem[] }>('/api/plans');
    const plan = planResult.plans.find((p) => p.id === planId);

    if (!plan) {
      throw new Error(`Plan not found: ${planId}`);
    }

    const tasksToCreate: TaskFromPlan[] = [];
    const effectivePhases = phases || plan.phases || [];

    // Extract tasks from phases
    effectivePhases.forEach((phase, phaseIndex) => {
      phase.tasks.forEach((taskTitle, taskIndex) => {
        const assignedTo = assignToAIs.length > 0
          ? assignToAIs[(phaseIndex * phase.tasks.length + taskIndex) % assignToAIs.length]
          : plan.assignedAIs?.[0] as AIProvider | undefined;

        tasksToCreate.push({
          title: `[P${phaseIndex}] ${taskTitle}`,
          description: `From plan: ${plan.title}\nPhase: ${phase.name}`,
          phase: phase.name,
          phaseIndex,
          assignedTo,
          planId,
          sourceDiscussionId: plan.sourceDiscussionId,
          priority: phaseIndex === 0 ? 'high' : 'medium',
        });
      });
    });

    // If no phases, create a single task from the plan
    if (tasksToCreate.length === 0) {
      tasksToCreate.push({
        title: plan.title.replace(/^Plan:\s*/, ''),
        description: plan.spec || '',
        phase: 'Phase 1',
        phaseIndex: 0,
        assignedTo: (plan.assignedAIs?.[0] || assignToAIs[0]) as AIProvider | undefined,
        planId,
        sourceDiscussionId: plan.sourceDiscussionId,
        priority: 'high',
      });
    }

    // Create tasks via API
    const createdTasks: KanbanTask[] = [];

    for (const taskData of tasksToCreate) {
      // Use /api/kanban/tasks for SQLite persistence with workflow linking
      const response = await fetchAPI<{ success: boolean; task: KanbanTask; id: string }>('/api/kanban/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskData.title,
          description: taskData.description,
          assignedTo: taskData.assignedTo,
          workspace: plan.workspace,
          status: 'pending',
          priority: taskData.priority,
          tags: [taskData.phase],
          metadata: {
            phase: taskData.phase,
            phaseIndex: taskData.phaseIndex,
          },
          // Workflow linking fields - will be saved to SQLite
          planId: taskData.planId,
          sourceDiscussionId: taskData.sourceDiscussionId,
        }),
      });
      createdTasks.push(response.task);
    }

    // Update plan with created task IDs
    const taskIds = createdTasks.map((t) => t.id);
    await fetchAPI(`/api/plans/${planId}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...plan,
        taskIds: [...(plan.taskIds || []), ...taskIds],
        kanbanTaskIds: [...(plan.kanbanTaskIds || []), ...taskIds],
      }),
    });

    // Link tasks to discussion if exists
    if (plan.sourceDiscussionId) {
      for (const taskId of taskIds) {
        await fetchAPI(`/api/discussions/${plan.sourceDiscussionId}/link-task`, {
          method: 'POST',
          body: JSON.stringify({ taskId }),
        }).catch((err) => taskLogger.warn('[WorkflowSync] Failed to link task to discussion:', err));
      }
    }

    taskLogger.info(`[WorkflowSync] Created ${createdTasks.length} tasks from plan ${planId}`);
    return createdTasks;
  },

  /**
   * Sync task status back to plan
   */
  async syncTaskStatusToPlan(taskId: string, newStatus: KanbanStatus): Promise<void> {
    // Get task details
    const tasksResult = await fetchAPI<{ success: boolean; tasks: KanbanTask[] }>(`/api/tasks?id=${taskId}`);
    const task = tasksResult.tasks?.[0];

    if (!task) {
      taskLogger.warn(`[WorkflowSync] Task not found: ${taskId}`);
      return;
    }

    const planId = task.planId || (task.metadata as { sourcePlanId?: string })?.sourcePlanId;
    if (!planId) {
      taskLogger.info(`[WorkflowSync] Task ${taskId} has no linked plan`);
      return;
    }

    // Get plan and all its tasks
    const plansResult = await fetchAPI<{ success: boolean; plans: PlanItem[] }>('/api/plans');
    const plan = plansResult.plans.find((p) => p.id === planId);

    if (!plan) {
      taskLogger.warn(`[WorkflowSync] Plan not found: ${planId}`);
      return;
    }

    // Get all linked tasks
    const allTaskIds = [...new Set([...(plan.taskIds || []), ...(plan.kanbanTaskIds || [])])];
    const linkedTasksResult = await fetchAPI<{ success: boolean; tasks: KanbanTask[] }>('/api/tasks');
    const linkedTasks = linkedTasksResult.tasks.filter((t) => allTaskIds.includes(t.id));

    // Calculate plan status from task statuses
    const taskStatuses = linkedTasks.map((t) => t.status);
    let planStatus: 'pending' | 'in_progress' | 'blocked' | 'completed' = 'pending';

    if (taskStatuses.some((s) => s === 'blocked')) {
      planStatus = 'blocked';
    } else if (taskStatuses.every((s) => s === 'completed')) {
      planStatus = 'completed';
    } else if (taskStatuses.some((s) => s === 'in_progress' || s === 'completed')) {
      planStatus = 'in_progress';
    }

    // Update plan status
    await fetchAPI(`/api/plans/${planId}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...plan,
        status: planStatus,
        collaboration: {
          ...plan.collaboration,
          phase: planStatus === 'completed' ? 'reviewing' : planStatus === 'in_progress' ? 'executing' : 'planning',
        },
      }),
    });

    taskLogger.info(`[WorkflowSync] Synced plan ${planId} status to: ${planStatus}`);
  },

  /**
   * Get complete workflow chain for a discussion
   */
  async getWorkflowChain(discussionId: string): Promise<WorkflowChain> {
    const result = await fetchAPI<{
      discussion: { id: string; status: string };
      linkedPlans: string[];
      linkedTasks: string[];
    }>(`/api/discussions/${discussionId}/workflow`);

    const hasPlans = result.linkedPlans.length > 0;
    const hasTasks = result.linkedTasks.length > 0;

    let status: WorkflowChain['status'] = 'incomplete';
    if (hasPlans && hasTasks) {
      status = 'executing';
    } else if (hasPlans) {
      status = 'planning';
    } else if (result.discussion.status === 'completed') {
      status = 'incomplete'; // Discussion done but no plan yet
    }

    return {
      discussionId,
      planId: result.linkedPlans[0],
      taskIds: result.linkedTasks,
      status,
    };
  },

  /**
   * Complete workflow: Discussion → Plan → Kanban Tasks
   * This is the main entry point for the complete workflow.
   */
  async completeWorkflow(
    discussionId: string,
    options?: {
      topic?: string;
      conclusion?: string;
      participants?: string[];
      assignToAIs?: AIProvider[];
    }
  ): Promise<{
    discussion: { id: string };
    plan: PlanItem;
    tasks: KanbanTask[];
  }> {
    // Get discussion details if not provided
    let topic = options?.topic;
    let conclusion = options?.conclusion;
    let participants = options?.participants;

    if (!topic || !conclusion || !participants) {
      const discussionResult = await fetchAPI<{
        session: { topic: string; conclusion: string; participants_json: string };
      }>(`/api/discussions/${discussionId}`);

      topic = topic || discussionResult.session.topic;
      conclusion = conclusion || discussionResult.session.conclusion || 'No conclusion provided';
      participants = participants || JSON.parse(discussionResult.session.participants_json || '[]');
    }

    // Step 1: Create Plan from Discussion
    const plan = await this.createPlanFromDiscussion({
      discussionId,
      topic: topic!,
      conclusion: conclusion!,
      participants: participants!,
    });

    // Step 2: Export Plan to Kanban Tasks
    const tasks = await this.exportPlanToKanban({
      planId: plan.id,
      assignToAIs: options?.assignToAIs,
    });

    taskLogger.info(`[WorkflowSync] Completed workflow: Discussion ${discussionId} → Plan ${plan.id} → ${tasks.length} tasks`);

    return {
      discussion: { id: discussionId },
      plan,
      tasks,
    };
  },
};

export default workflowSync;
