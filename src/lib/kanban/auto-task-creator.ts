/**
 * Auto-Task Creator
 *
 * 파싱된 자동 생성 명령을 실행하여 Discussion, Plan, Kanban 태스크를 생성합니다.
 *
 * 기능:
 * - Discussion 세션 자동 생성 및 시작
 * - Plan 자동 생성
 * - Kanban 태스크 자동 생성 (선택적 자동 실행)
 *
 * 보안:
 * - 깊이 제한 검사
 * - 세션 당 생성 수 제한
 * - 실행 전 확인 옵션
 */

import type {
  AutoTaskCommand,
  DiscussionPayload,
  PlanPayload,
  KanbanPayload,
  AutoTaskMetadata,
} from './auto-task-parser';
import {
  canAutoGenerate,
  createAutoTaskMetadata,
  MAX_AUTO_TASKS_PER_SESSION,
} from './auto-task-parser';
import { eventBus } from '../workflow/event-bus';

import { taskLogger } from '../logger';
// =============================================================================
// Types
// =============================================================================

export interface AutoTaskCreatorConfig {
  workspace: string;
  sourceTaskId: string;
  sourceTaskTitle?: string;
  sourceMetadata?: Record<string, unknown>;
  requireConfirmation?: boolean; // true면 생성만 하고 pending 상태로 유지
  onTaskCreated?: (taskId: string, type: string) => void;
  onError?: (error: string) => void;
}

export interface CreationResult {
  success: boolean;
  taskId?: string;
  type: string;
  error?: string;
  autoExecute?: boolean;
}

// 세션별 생성 카운터
const sessionTaskCounts = new Map<string, number>();

// =============================================================================
// Creator Implementation
// =============================================================================

/**
 * 자동 생성 명령들 실행
 */
export async function executeAutoTaskCommands(
  commands: AutoTaskCommand[],
  config: AutoTaskCreatorConfig
): Promise<CreationResult[]> {
  const results: CreationResult[] = [];

  // 깊이 검사
  if (!canAutoGenerate(config.sourceMetadata)) {
    taskLogger.warn('[AutoTaskCreator] Max depth reached, skipping auto-generation');
    return [{
      success: false,
      type: 'blocked',
      error: `Maximum auto-generation depth (${3}) reached. Manual action required.`,
    }];
  }

  // 세션 당 생성 수 제한
  const sessionKey = `${config.workspace}_${config.sourceTaskId}`;
  const currentCount = sessionTaskCounts.get(sessionKey) || 0;
  const remainingSlots = MAX_AUTO_TASKS_PER_SESSION - currentCount;

  if (remainingSlots <= 0) {
    taskLogger.warn('[AutoTaskCreator] Session task limit reached');
    return [{
      success: false,
      type: 'blocked',
      error: `Maximum auto-tasks per session (${MAX_AUTO_TASKS_PER_SESSION}) reached.`,
    }];
  }

  // 제한된 수만 처리
  const commandsToProcess = commands.slice(0, remainingSlots);

  for (const command of commandsToProcess) {
    try {
      const result = await executeCommand(command, config);
      results.push(result);

      if (result.success) {
        sessionTaskCounts.set(sessionKey, (sessionTaskCounts.get(sessionKey) || 0) + 1);
        config.onTaskCreated?.(result.taskId!, command.type);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      results.push({
        success: false,
        type: command.type,
        error: errorMsg,
      });
      config.onError?.(errorMsg);
    }
  }

  // 스킵된 명령이 있으면 알림
  if (commands.length > commandsToProcess.length) {
    results.push({
      success: false,
      type: 'skipped',
      error: `${commands.length - commandsToProcess.length} commands skipped due to session limit.`,
    });
  }

  return results;
}

/**
 * 단일 명령 실행
 */
async function executeCommand(
  command: AutoTaskCommand,
  config: AutoTaskCreatorConfig
): Promise<CreationResult> {
  const autoMeta = createAutoTaskMetadata(
    config.sourceTaskId,
    config.sourceTaskTitle,
    config.sourceMetadata
  );

  switch (command.type) {
    case 'discussion':
      return await createDiscussion(command.payload as DiscussionPayload, config, autoMeta);

    case 'plan':
      return await createPlan(command.payload as PlanPayload, config, autoMeta);

    case 'kanban':
      return await createKanbanTask(
        command.payload as KanbanPayload,
        config,
        autoMeta,
        command.autoExecute && !config.requireConfirmation
      );

    default:
      return {
        success: false,
        type: command.type,
        error: `Unknown command type: ${command.type}`,
      };
  }
}

// =============================================================================
// Discussion Creator
// =============================================================================

async function createDiscussion(
  payload: DiscussionPayload,
  config: AutoTaskCreatorConfig,
  autoMeta: AutoTaskMetadata
): Promise<CreationResult> {
  taskLogger.info('[AutoTaskCreator] Creating discussion:', payload.topic);

  try {
    const response = await fetch('/api/chat/discussion/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: payload.topic,
        participants: payload.participants || ['gemini', 'claude-code'],
        workspace: config.workspace,
        context: payload.context,
        rounds: payload.rounds || 3,
        metadata: {
          ...autoMeta,
          sourceContext: `Auto-generated from task: ${config.sourceTaskTitle || config.sourceTaskId}`,
        },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const sessionId = data.sessionId || data.id;

    // 이벤트 발행
    await eventBus.emit('AUTO_TASK_CREATED', {
      type: 'discussion',
      taskId: sessionId,
      sourceTaskId: config.sourceTaskId,
      topic: payload.topic,
    }, {
      workspaceId: config.workspace,
      taskId: config.sourceTaskId,
    });

    return {
      success: true,
      taskId: sessionId,
      type: 'discussion',
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    taskLogger.error('[AutoTaskCreator] Failed to create discussion:', errorMsg);
    return {
      success: false,
      type: 'discussion',
      error: errorMsg,
    };
  }
}

// =============================================================================
// Plan Creator
// =============================================================================

async function createPlan(
  payload: PlanPayload,
  config: AutoTaskCreatorConfig,
  autoMeta: AutoTaskMetadata
): Promise<CreationResult> {
  taskLogger.info('[AutoTaskCreator] Creating plan:', payload.title);

  try {
    const response = await fetch('/api/plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: payload.title,
        workspace: config.workspace,
        spec: payload.spec || `Auto-generated plan from task: ${config.sourceTaskTitle || config.sourceTaskId}`,
        taskPlan: payload.taskPlan,
        skills: payload.skills,
        status: 'pending',
        collaboration: {
          mode: 'discussion',
          participants: payload.participants || ['claude-code', 'gemini'],
        },
        metadata: {
          ...autoMeta,
          sourceContext: `Auto-generated from task: ${config.sourceTaskTitle || config.sourceTaskId}`,
        },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const planId = data.plan?.id || data.id;

    // 이벤트 발행
    await eventBus.emit('AUTO_TASK_CREATED', {
      type: 'plan',
      taskId: planId,
      sourceTaskId: config.sourceTaskId,
      title: payload.title,
    }, {
      workspaceId: config.workspace,
      taskId: config.sourceTaskId,
    });

    return {
      success: true,
      taskId: planId,
      type: 'plan',
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    taskLogger.error('[AutoTaskCreator] Failed to create plan:', errorMsg);
    return {
      success: false,
      type: 'plan',
      error: errorMsg,
    };
  }
}

// =============================================================================
// Kanban Task Creator
// =============================================================================

async function createKanbanTask(
  payload: KanbanPayload,
  config: AutoTaskCreatorConfig,
  autoMeta: AutoTaskMetadata,
  autoExecute: boolean = false
): Promise<CreationResult> {
  taskLogger.info('[AutoTaskCreator] Creating kanban task:', payload.title, { autoExecute });

  try {
    // 타이틀에 자동 생성 표시 추가
    const title = `🤖 ${payload.title}`;

    // 메타데이터에 자동 생성 정보 포함
    const metadata = JSON.stringify({
      ...autoMeta,
      phase: payload.phase,
      sourceContext: `Auto-generated from: ${config.sourceTaskTitle || config.sourceTaskId}`,
    });

    const response = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        prompt: payload.prompt,
        ai: payload.assignedTo || 'claude-code',
        workspace: config.workspace,
        priority: payload.priority || 'medium',
        status: autoExecute ? 'in_progress' : 'pending',
        tags: JSON.stringify([
          ...(payload.tags || []),
          'auto-generated',
          `from:${config.sourceTaskId.slice(0, 8)}`,
        ]),
        metadata,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const taskId = data.task?.id || data.id;

    // 이벤트 발행
    await eventBus.emit('AUTO_TASK_CREATED', {
      type: 'kanban',
      taskId,
      sourceTaskId: config.sourceTaskId,
      title: payload.title,
      autoExecute,
    }, {
      workspaceId: config.workspace,
      taskId: config.sourceTaskId,
    });

    return {
      success: true,
      taskId,
      type: 'kanban',
      autoExecute,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    taskLogger.error('[AutoTaskCreator] Failed to create kanban task:', errorMsg);
    return {
      success: false,
      type: 'kanban',
      error: errorMsg,
    };
  }
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * 세션 카운터 초기화 (테스트용)
 */
export function resetSessionCounts(): void {
  sessionTaskCounts.clear();
}

/**
 * 특정 세션의 생성 카운트 조회
 */
export function getSessionTaskCount(workspace: string, sourceTaskId: string): number {
  const sessionKey = `${workspace}_${sourceTaskId}`;
  return sessionTaskCounts.get(sessionKey) || 0;
}
