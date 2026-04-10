/**
import { Send, Workflow } from 'lucide-react';

 * Error → Discussion Handler
 *
 * TASK_FAILED 이벤트 발생 시 자동으로 Discussion 모드로 전환
 * 에러 컨텍스트를 수집하여 AI 토론 시작
 */

import { eventBus } from '../event-bus';
import type {
  WorkflowEvent,
  TaskFailedPayload,
  DiscussionStartedPayload,
  AIProvider,
} from '../types';

import { taskLogger } from '../../logger';
// Default AI participants for error discussion
const ERROR_DISCUSSION_PARTICIPANTS: AIProvider[] = [
  'claude-code',
  'gemini',
  'codex',
  'aider',
];

/**
 * Collect error context from task
 */
async function collectErrorContext(taskId: string): Promise<{
  taskTitle: string;
  taskDescription?: string;
  errorHistory: Array<{ timestamp: number; error: string }>;
  relatedFiles?: string[];
  lastLogs?: string[];
}> {
  try {
    const response = await fetch(`/api/tasks/${taskId}`);
    if (response.ok) {
      const task = await response.json();
      return {
        taskTitle: task.title || 'Unknown Task',
        taskDescription: task.description,
        errorHistory: task.errorHistory || [],
        relatedFiles: task.files || [],
        lastLogs: task.logs?.slice(-10) || [],
      };
    }
  } catch (error) {
    taskLogger.warn('[ErrorToDiscussion] Failed to collect task context:', error);
  }

  return {
    taskTitle: `Task ${taskId}`,
    errorHistory: [],
  };
}

/**
 * Format discussion topic from error
 */
function formatDiscussionTopic(
  error: TaskFailedPayload['error'],
  context: Awaited<ReturnType<typeof collectErrorContext>>
): string {
  const parts = [
    `[에러 분석] ${context.taskTitle}`,
    '',
    `에러 유형: ${error.type}`,
    `에러 메시지: ${error.message}`,
  ];

  if (context.taskDescription) {
    parts.push('', `작업 설명: ${context.taskDescription}`);
  }

  if (context.errorHistory.length > 0) {
    parts.push('', '이전 에러 이력:');
    context.errorHistory.slice(-3).forEach((e) => {
      parts.push(`- ${new Date(e.timestamp).toISOString()}: ${e.error}`);
    });
  }

  if (context.relatedFiles && context.relatedFiles.length > 0) {
    parts.push('', `관련 파일: ${context.relatedFiles.join(', ')}`);
  }

  parts.push(
    '',
    '토론 목표:',
    '1. 에러의 근본 원인 분석',
    '2. 해결 방안 제시',
    '3. 재발 방지 대책 수립'
  );

  return parts.join('\n');
}

/**
 * Start discussion via API
 */
async function startDiscussion(
  topic: string,
  participants: AIProvider[],
  taskId: string,
  workspaceId?: string
): Promise<string | null> {
  try {
    const response = await fetch('/api/chat/discussion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic,
        participants,
        rounds: 2, // 에러 분석은 2라운드로 충분
        workspaceId: workspaceId || 'NCO-Dashboard',
        metadata: {
          type: 'error-analysis',
          sourceTaskId: taskId,
          autoStarted: true,
        },
      }),
    });

    if (response.ok) {
      const result = await response.json();
      return result.sessionId || result.discussion_id || null;
    }
  } catch (error) {
    taskLogger.error('[ErrorToDiscussion] Failed to start discussion:', error);
  }

  return null;
}

/**
 * Notify relevant stakeholders
 */
async function notifyStakeholders(
  taskId: string,
  discussionId: string,
  error: TaskFailedPayload['error']
): Promise<void> {
  try {
    // Send notification to monitoring
    await fetch('/api/monitoring/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'task_escalated',
        taskId,
        discussionId,
        error,
        timestamp: Date.now(),
        severity: 'high',
      }),
    });
  } catch (error) {
    taskLogger.warn('[ErrorToDiscussion] Failed to send notification:', error);
  }
}

/**
 * Handle task failure and escalation
 */
export async function handleTaskFailed(
  event: WorkflowEvent<TaskFailedPayload>
): Promise<void> {
  taskLogger.info('[ErrorToDiscussion] Processing task failure:', event.id);

  const { payload, metadata } = event;
  const { taskId, error, retryCount, maxRetries, shouldEscalate } = payload;

  // Only escalate if max retries exceeded
  if (!shouldEscalate) {
    taskLogger.info(
      `[ErrorToDiscussion] Task ${taskId} failed (attempt ${retryCount}/${maxRetries}), not escalating yet`
    );

    // Emit retry event
    await eventBus.emit('WORKFLOW_RETRY', {
      taskId,
      retryCount,
      error,
    }, { ...metadata, taskId });

    return;
  }

  taskLogger.info(`[ErrorToDiscussion] Escalating task ${taskId} to discussion`);

  // Collect error context
  const context = await collectErrorContext(taskId);

  // Format discussion topic
  const topic = formatDiscussionTopic(error, context);

  // Start discussion
  const discussionId = await startDiscussion(
    topic,
    ERROR_DISCUSSION_PARTICIPANTS,
    taskId,
    metadata?.workspaceId
  );

  if (discussionId) {
    // Emit discussion started event
    await eventBus.emit<DiscussionStartedPayload>('DISCUSSION_STARTED', {
      sessionId: discussionId,
      topic,
      participants: ERROR_DISCUSSION_PARTICIPANTS,
      rounds: 2,
    }, {
      ...metadata,
      sessionId: discussionId,
      correlationId: event.id,
    });

    // Notify stakeholders
    await notifyStakeholders(taskId, discussionId, error);

    taskLogger.info(
      `[ErrorToDiscussion] Discussion started: ${discussionId} for task ${taskId}`
    );
  } else {
    // Emit workflow error
    await eventBus.emit('WORKFLOW_ERROR', {
      source: 'error-to-discussion',
      error: 'Failed to start error analysis discussion',
      taskId,
      originalError: error,
    }, { ...metadata, taskId });
  }
}

/**
 * Handle workflow error
 */
export async function handleWorkflowError(
  event: WorkflowEvent<{
    source: string;
    error: string;
    taskId?: string;
    originalError?: unknown;
  }>
): Promise<void> {
  taskLogger.error('[ErrorToDiscussion] Workflow error:', event.payload);

  // Log to monitoring
  try {
    await fetch('/api/monitoring/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'workflow_error',
        ...event.payload,
        timestamp: Date.now(),
        severity: 'critical',
      }),
    });
  } catch (err) {
    taskLogger.error('[ErrorToDiscussion] Failed to log workflow error:', err);
  }
}

/**
 * Register handlers
 */
export function registerErrorToDiscussionHandlers(): () => void {
  const unsub1 = eventBus.on('TASK_FAILED', handleTaskFailed);
  const unsub2 = eventBus.on('WORKFLOW_ERROR', handleWorkflowError);

  return () => {
    unsub1();
    unsub2();
  };
}

/**
 * Manually escalate a task to discussion
 */
export async function escalateToDiscussion(
  taskId: string,
  reason: string
): Promise<string | null> {
  const context = await collectErrorContext(taskId);
  const topic = formatDiscussionTopic(
    { type: 'execution', message: reason },
    context
  );

  return startDiscussion(topic, ERROR_DISCUSSION_PARTICIPANTS, taskId);
}
