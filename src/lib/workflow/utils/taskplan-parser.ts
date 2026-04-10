/**
 * TaskPlan Parser Utility
 *
 * Plan의 taskPlan 필드를 파싱하여 Kanban Task 생성용 데이터 추출
 */

import type { AIProvider } from '@/types/ai-provider';

import { taskLogger } from '../../logger';
export interface ParsedTask {
  title: string;
  description?: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  phase: string;
  phaseIndex: number;
  assignedTo?: AIProvider;
  tags: string[];
  isParallelizable: boolean;
}

export interface ParsedPhase {
  name: string;
  index: number;
  tasks: ParsedTask[];
}

export interface TaskPlanParseResult {
  phases: ParsedPhase[];
  totalTasks: number;
  parallelizableTasks: number;
  sequentialTasks: number;
}

/**
 * AI Provider 매핑 (파싱된 텍스트 → AIProvider)
 */
const AI_ALIASES: Record<string, AIProvider> = {
  'claude': 'claude-code',
  'claude-code': 'claude-code',
  'gemini': 'gemini',
  'gemini-api': 'gemini-api',
  'codex': 'codex',
  'openai': 'codex',
  'ollama': 'ollama',
  'copilot': 'copilot',
  'cursor': 'cursor-agent',
  'cursor-agent': 'cursor-agent',
  'aider': 'aider',
  'opencode': 'opencode',
};

/**
 * 우선순위 파싱
 */
function parsePriority(text: string): 'critical' | 'high' | 'medium' | 'low' {
  const lower = text.toLowerCase();
  if (lower.includes('**p0**') || lower.includes('[p0]') || lower.includes('critical')) {
    return 'critical';
  }
  if (lower.includes('**p1**') || lower.includes('[p1]') || lower.includes('high')) {
    return 'high';
  }
  if (lower.includes('**p2**') || lower.includes('[p2]') || lower.includes('medium')) {
    return 'medium';
  }
  return 'low';
}

/**
 * AI Provider 파싱
 */
function parseAssignedAI(text: string): AIProvider | undefined {
  const lower = text.toLowerCase();

  // Check for explicit assignment patterns: (claude-code), [gemini], assigned: aider
  const assignmentPatterns = [
    /\(([a-z-]+)\)/g,
    /\[([a-z-]+)\]/g,
    /assigned:\s*([a-z-]+)/gi,
    /→\s*([a-z-]+)/g,
  ];

  for (const pattern of assignmentPatterns) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      const alias = match[1].toLowerCase();
      if (AI_ALIASES[alias]) {
        return AI_ALIASES[alias];
      }
    }
  }

  // Fallback: search for AI names directly
  for (const [alias, provider] of Object.entries(AI_ALIASES)) {
    if (lower.includes(alias)) {
      return provider;
    }
  }

  return undefined;
}

/**
 * 병렬 실행 가능 여부 파싱
 */
function parseParallelizable(text: string): boolean {
  const lower = text.toLowerCase();

  // Sequential markers
  if (lower.includes('sequential') || lower.includes('serial') || lower.includes('exclusive')) {
    return false;
  }

  // Parallel markers
  if (lower.includes('parallel') || lower.includes('batch') || lower.includes('concurrent')) {
    return true;
  }

  // Default: parallelizable
  return true;
}

/**
 * 개별 Task 라인 파싱
 */
function parseTaskLine(line: string, phaseIndex: number, phaseName: string): ParsedTask | null {
  // Skip empty lines and headers
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('---')) {
    return null;
  }

  // Match task patterns:
  // - [ ] **P0** Task-001: Description (claude-code)
  // - Task: Description [gemini]
  // - 1. Task description → aider
  const taskPatterns = [
    /^[-*]\s*\[.\]\s*(.+)$/,           // - [ ] Task
    /^[-*]\s*(.+)$/,                    // - Task (bullet)
    /^\d+\.\s*(.+)$/,                   // 1. Task (numbered)
    /^Task[-\s]*\d*:\s*(.+)$/i,         // Task-001: Description
  ];

  let taskText = '';
  for (const pattern of taskPatterns) {
    const match = trimmed.match(pattern);
    if (match) {
      taskText = match[1].trim();
      break;
    }
  }

  if (!taskText) {
    // Fallback: use the whole line if it looks like a task
    if (trimmed.length > 10 && !trimmed.includes('##')) {
      taskText = trimmed;
    } else {
      return null;
    }
  }

  // Extract title (remove priority prefix and AI assignment suffix)
  let title = taskText
    .replace(/\*\*P\d+\*\*/gi, '')
    .replace(/\[P\d+\]/gi, '')
    .replace(/\([a-z-]+\)\s*$/gi, '')
    .replace(/\[[a-z-]+\]\s*$/gi, '')
    .replace(/→\s*[a-z-]+\s*$/gi, '')
    .replace(/assigned:\s*[a-z-]+/gi, '')
    .trim();

  // Clean up title
  title = title.replace(/^[:\-–]\s*/, '').trim();

  if (title.length < 3) {
    return null;
  }

  return {
    title,
    description: taskText,
    priority: parsePriority(taskText),
    phase: phaseName,
    phaseIndex,
    assignedTo: parseAssignedAI(taskText),
    tags: [],
    isParallelizable: parseParallelizable(taskText),
  };
}

/**
 * Phase 헤더 파싱
 */
function parsePhaseHeader(line: string): { name: string; index: number } | null {
  const trimmed = line.trim();

  // Match phase patterns:
  // ### Phase 1: Analysis
  // ## Phase 2: Implementation
  // Phase 3: Testing
  const phasePatterns = [
    /^#{1,3}\s*Phase\s*(\d+)\s*[:\-–]\s*(.+)$/i,
    /^Phase\s*(\d+)\s*[:\-–]\s*(.+)$/i,
    /^#{1,3}\s*(\d+)\.\s*(.+)$/,
  ];

  for (const pattern of phasePatterns) {
    const match = trimmed.match(pattern);
    if (match) {
      const index = parseInt(match[1], 10) - 1; // 0-indexed
      const name = `Phase ${match[1]}: ${match[2].trim()}`;
      return { name, index };
    }
  }

  return null;
}

/**
 * taskPlan 문자열 전체 파싱
 */
export function parseTaskPlan(taskPlanText: string): TaskPlanParseResult {
  // Null safety check
  if (!taskPlanText || typeof taskPlanText !== 'string') {
    return {
      phases: [],
      totalTasks: 0,
      parallelizableTasks: 0,
      sequentialTasks: 0,
    };
  }

  const lines = taskPlanText.split('\n');
  const phases: ParsedPhase[] = [];

  let currentPhase: ParsedPhase = {
    name: 'Phase 1: Default',
    index: 0,
    tasks: [],
  };

  for (const line of lines) {
    // Check for phase header
    const phaseHeader = parsePhaseHeader(line);
    if (phaseHeader) {
      // Save previous phase if it has tasks
      if (currentPhase.tasks.length > 0) {
        phases.push(currentPhase);
      }
      currentPhase = {
        name: phaseHeader.name,
        index: phaseHeader.index,
        tasks: [],
      };
      continue;
    }

    // Parse task line
    const task = parseTaskLine(line, currentPhase.index, currentPhase.name);
    if (task) {
      currentPhase.tasks.push(task);
    }
  }

  // Add last phase
  if (currentPhase.tasks.length > 0) {
    phases.push(currentPhase);
  }

  // Calculate stats
  const totalTasks = phases.reduce((sum, p) => sum + p.tasks.length, 0);
  const parallelizableTasks = phases.reduce(
    (sum, p) => sum + p.tasks.filter(t => t.isParallelizable).length,
    0
  );

  return {
    phases,
    totalTasks,
    parallelizableTasks,
    sequentialTasks: totalTasks - parallelizableTasks,
  };
}

/**
 * ParsedTask를 Kanban Task 생성용 데이터로 변환
 */
export function toKanbanTaskData(
  task: ParsedTask,
  planId: string,
  workspaceId: string,
  sourceDiscussionId?: string
): {
  title: string;
  description: string;
  status: 'pending';
  priority: string;
  workspace: string;
  assignedTo?: AIProvider;
  planId: string;
  phase: string;
  phaseIndex: number;
  tags: string[];
  metadata: Record<string, unknown>;
} {
  return {
    title: `[P${task.phaseIndex}] ${task.title}`,
    description: task.description || task.title,
    status: 'pending' as const,
    priority: task.priority,
    workspace: workspaceId,
    assignedTo: task.assignedTo,
    planId,
    phase: task.phase,
    phaseIndex: task.phaseIndex,
    tags: [
      'auto-generated',
      'from-plan',
      task.phase.toLowerCase().replace(/\s+/g, '-'),
      ...(task.isParallelizable ? ['parallel'] : ['sequential']),
      ...task.tags,
    ],
    metadata: {
      sourcePlanId: planId,
      sourceDiscussionId,
      isParallelizable: task.isParallelizable,
      autoGenerated: true,
      generatedAt: Date.now(),
    },
  };
}

/**
 * Plan에서 직접 Task 자동 생성
 */
export async function createTasksFromPlan(
  planId: string,
  taskPlanText: string,
  workspaceId: string,
  sourceDiscussionId?: string,
  assignedAIs?: AIProvider[]
): Promise<{ created: string[]; failed: string[] }> {
  const parseResult = parseTaskPlan(taskPlanText);
  const created: string[] = [];
  const failed: string[] = [];

  let taskIndex = 0;
  for (const phase of parseResult.phases) {
    for (const task of phase.tasks) {
      // Assign AI if not specified and assignedAIs provided
      if (!task.assignedTo && assignedAIs && assignedAIs.length > 0) {
        task.assignedTo = assignedAIs[taskIndex % assignedAIs.length];
      }

      const taskData = toKanbanTaskData(task, planId, workspaceId, sourceDiscussionId);

      try {
        const response = await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(taskData),
        });

        if (response.ok) {
          const result = await response.json();
          const taskId = result.task?.id || result.id;
          if (taskId) {
            created.push(taskId);
          }
        } else {
          failed.push(task.title);
        }
      } catch (error) {
        taskLogger.error('[TaskPlanParser] Failed to create task:', task.title, error);
        failed.push(task.title);
      }

      taskIndex++;
    }
  }

  // Update plan with created task IDs
  if (created.length > 0) {
    try {
      await fetch(`/api/plans/${planId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskIds: created,
          kanbanTaskIds: created,
        }),
      });
    } catch (error) {
      taskLogger.warn('[TaskPlanParser] Failed to update plan with task IDs:', error);
    }
  }

  taskLogger.info(`[TaskPlanParser] Created ${created.length} tasks, ${failed.length} failed`);
  return { created, failed };
}
