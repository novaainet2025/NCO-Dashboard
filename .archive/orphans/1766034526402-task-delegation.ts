/**
 * Task Delegation Service
 *
 * Handles automatic task delegation when an AI fails or times out.
 * - Maximum 2 delegation attempts
 * - Tracks delegation history
 * - Reports daemon issues after 2 failures
 * - Integrates smart failover for intelligent AI selection
 */

import { ncoClient, type AIProvider, type TaskInput, type TaskResult } from './nco-client';
import { issueLogger } from './issue-logger';
import { getRateLimitManager } from '../../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager';
import type { AIProvider as RateLimitAIProvider } from '../../.nco-workspace/plugins/rate-limits/lib/types';
import { selectBestAlternative } from './smart-failover';

export interface DelegationConfig {
  maxDelegations: number;
  delegationOrder: AIProvider[];
  excludeProviders?: AIProvider[];
  useSmartFailover?: boolean; // Use smart failover for intelligent selection
}

export interface DelegationAttempt {
  ai: AIProvider;
  taskId: string;
  startTime: number;
  endTime?: number;
  status: 'pending' | 'success' | 'failed' | 'timeout';
  error?: string;
}

export interface DelegatedTask {
  originalTaskId: string;
  originalAi: AIProvider;
  prompt: string;
  delegations: DelegationAttempt[];
  currentAttempt: number;
  finalStatus: 'pending' | 'completed' | 'failed' | 'daemon_issue';
  finalResult?: TaskResult;
  startTime: number;
  endTime?: number;
}

// Default AI provider delegation order (priority based on availability and capability)
const DEFAULT_DELEGATION_ORDER: AIProvider[] = [
  'gemini',
  'claude-code',
  'codex',
  'copilot',
  'ollama',
  'cursor-agent'
];

const DEFAULT_CONFIG: DelegationConfig = {
  maxDelegations: 2,
  delegationOrder: DEFAULT_DELEGATION_ORDER,
  excludeProviders: [],
  useSmartFailover: true // Enable smart failover by default
};

/**
 * Get available AI providers for delegation
 */
function getAvailableProviders(
  exclude: AIProvider[],
  order: AIProvider[]
): AIProvider[] {
  const rateLimitManager = getRateLimitManager();

  return order.filter(ai => {
    // Skip excluded providers
    if (exclude.includes(ai)) return false;

    // Check rate limit availability
    const isAvailable = rateLimitManager.isAvailable(ai as RateLimitAIProvider);
    return isAvailable;
  });
}

/**
 * Select next AI provider for delegation
 * Uses smart failover if enabled, otherwise falls back to simple order-based selection
 */
async function selectNextProvider(
  originalAi: AIProvider,
  failedProviders: AIProvider[],
  config: DelegationConfig
): Promise<AIProvider | null> {
  const excluded = [originalAi, ...failedProviders, ...(config.excludeProviders || [])];

  // Use smart failover if enabled
  if (config.useSmartFailover) {
    try {
      const smartChoice = await selectBestAlternative(excluded, {
        excludeProviders: config.excludeProviders
      });

      if (smartChoice) {
        console.log(`[TaskDelegation] Smart failover selected: ${smartChoice}`);
        return smartChoice;
      }
    } catch (error) {
      console.warn('[TaskDelegation] Smart failover failed, falling back to order-based:', error);
    }
  }

  // Fallback to simple order-based selection
  const available = getAvailableProviders(excluded, config.delegationOrder);

  if (available.length === 0) {
    return null;
  }

  return available[0];
}

/**
 * Task Delegation Manager
 *
 * Manages task delegation with retry logic and daemon issue detection
 */
class TaskDelegationManager {
  private activeDelegations: Map<string, DelegatedTask> = new Map();
  private config: DelegationConfig;

  constructor(config: Partial<DelegationConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Submit a task with automatic delegation on failure
   */
  async submitWithDelegation(
    input: TaskInput,
    options: {
      onProgress?: (attempt: number, ai: AIProvider, status: string) => void;
      onDelegation?: (fromAi: AIProvider, toAi: AIProvider, reason: string) => void;
      timeout?: number;
    } = {}
  ): Promise<DelegatedTask> {
    const delegatedTask: DelegatedTask = {
      originalTaskId: '',
      originalAi: input.ai,
      prompt: input.prompt,
      delegations: [],
      currentAttempt: 0,
      finalStatus: 'pending',
      startTime: Date.now()
    };

    let currentAi = input.ai;
    let lastError = '';

    // Attempt task execution with delegation
    while (delegatedTask.currentAttempt <= this.config.maxDelegations) {
      const attemptNum = delegatedTask.currentAttempt;

      options.onProgress?.(attemptNum, currentAi, 'submitting');

      const attempt: DelegationAttempt = {
        ai: currentAi,
        taskId: '',
        startTime: Date.now(),
        status: 'pending'
      };

      try {
        // Submit task to current AI
        const submitResult = await ncoClient.submitTask({
          ...input,
          ai: currentAi,
          metadata: {
            ...input.metadata,
            delegationAttempt: attemptNum,
            originalAi: input.ai
          }
        });

        attempt.taskId = submitResult.taskId;

        if (attemptNum === 0) {
          delegatedTask.originalTaskId = submitResult.taskId;
        }

        options.onProgress?.(attemptNum, currentAi, 'waiting');

        // Wait for task completion
        const result = await ncoClient.waitForTask(
          submitResult.taskId,
          currentAi,
          {
            maxWaitTime: options.timeout || 120000,
            onProgress: (r) => {
              options.onProgress?.(attemptNum, currentAi, r.status);
            }
          }
        );

        attempt.endTime = Date.now();

        if (result.status === 'completed') {
          attempt.status = 'success';
          delegatedTask.delegations.push(attempt);
          delegatedTask.finalStatus = 'completed';
          delegatedTask.finalResult = result;
          delegatedTask.endTime = Date.now();

          this.activeDelegations.set(delegatedTask.originalTaskId, delegatedTask);
          return delegatedTask;
        }

        // Task failed
        attempt.status = 'failed';
        attempt.error = result.error || result.result?.error || 'Unknown error';
        lastError = attempt.error;
        delegatedTask.delegations.push(attempt);

      } catch (error) {
        attempt.endTime = Date.now();

        if (error instanceof Error && error.message.includes('timed out')) {
          attempt.status = 'timeout';
          attempt.error = 'Task timed out';
          lastError = 'timeout';
        } else {
          attempt.status = 'failed';
          attempt.error = error instanceof Error ? error.message : String(error);
          lastError = attempt.error;
        }

        delegatedTask.delegations.push(attempt);
      }

      // Check if we can delegate
      delegatedTask.currentAttempt++;

      if (delegatedTask.currentAttempt > this.config.maxDelegations) {
        break;
      }

      // Select next AI for delegation
      const failedProviders = delegatedTask.delegations.map(d => d.ai);
      const nextAi = await selectNextProvider(input.ai, failedProviders, this.config);

      if (!nextAi) {
        // No available providers for delegation
        console.warn('[TaskDelegation] No available AI providers for delegation');
        break;
      }

      // Notify delegation
      options.onDelegation?.(currentAi, nextAi, lastError);
      console.log(`[TaskDelegation] Delegating from ${currentAi} to ${nextAi} (reason: ${lastError})`);

      currentAi = nextAi;
    }

    // All attempts failed
    delegatedTask.endTime = Date.now();

    if (delegatedTask.delegations.length > this.config.maxDelegations) {
      // Multiple failures indicate daemon issue
      delegatedTask.finalStatus = 'daemon_issue';
      await this.reportDaemonIssue(delegatedTask);
    } else {
      delegatedTask.finalStatus = 'failed';
    }

    this.activeDelegations.set(delegatedTask.originalTaskId, delegatedTask);
    return delegatedTask;
  }

  /**
   * Report daemon issue after multiple delegation failures
   */
  private async reportDaemonIssue(task: DelegatedTask): Promise<void> {
    const failedAis = task.delegations.map(d => d.ai).join(', ');
    const errors = task.delegations.map(d => `${d.ai}: ${d.error}`).join('; ');

    const description = `Task delegation failed after ${task.delegations.length} attempts.

Original Task: ${task.originalTaskId}
Original AI: ${task.originalAi}
Failed AIs: ${failedAis}
Duration: ${((task.endTime || Date.now()) - task.startTime) / 1000}s

Errors:
${errors}

This may indicate a daemon health issue. All attempted AI providers failed to complete the task.`;

    await issueLogger.logCritical(
      `Task delegation failed: ${task.delegations.length} AIs failed`,
      description,
      {
        affectedComponents: task.delegations.map(d => `${d.ai}-daemon`),
        reporter: 'Task Delegation Manager'
      }
    );

    console.error('[TaskDelegation] Daemon issue reported:', {
      taskId: task.originalTaskId,
      delegations: task.delegations
    });
  }

  /**
   * Get delegation status for a task
   */
  getDelegationStatus(taskId: string): DelegatedTask | undefined {
    return this.activeDelegations.get(taskId);
  }

  /**
   * Clear old delegations (older than 1 hour)
   */
  cleanup(): void {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;

    for (const [taskId, task] of this.activeDelegations) {
      if (task.endTime && task.endTime < oneHourAgo) {
        this.activeDelegations.delete(taskId);
      }
    }
  }
}

// Singleton instance
let delegationManager: TaskDelegationManager | null = null;

export function getTaskDelegationManager(
  config?: Partial<DelegationConfig>
): TaskDelegationManager {
  if (!delegationManager) {
    delegationManager = new TaskDelegationManager(config);

    // Cleanup every 30 minutes
    setInterval(() => {
      delegationManager?.cleanup();
    }, 30 * 60 * 1000);
  }
  return delegationManager;
}

/**
 * Convenience function for submitting tasks with delegation
 */
export async function submitTaskWithDelegation(
  input: TaskInput,
  options?: Parameters<TaskDelegationManager['submitWithDelegation']>[1]
): Promise<DelegatedTask> {
  return getTaskDelegationManager().submitWithDelegation(input, options);
}
