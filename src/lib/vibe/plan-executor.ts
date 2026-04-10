/**
 * Plan Executor v1.0
 *
 * Executes auto-generated plans with:
 * - Phase-by-phase execution
 * - Task orchestration
 * - Progress tracking
 * - Kanban integration
 * - Error recovery
 */

import type { AIProvider } from '@/types/ai-provider';
import type {
  AutoPlan,
  PlanPhase,
  PlanTask,
  PlanPhaseStatus,
  ProgressCallback,
  PlanArtifact,
} from './auto-planning';
import { autoPlanningEngine } from './auto-planning';

// ============================================
// Types
// ============================================

export interface ExecutionContext {
  planId: string;
  currentPhaseId?: string;
  currentTaskId?: string;
  startedAt: number;
  pausedAt?: number;
  resumedAt?: number;
  errors: ExecutionError[];
  outputs: Map<string, unknown>;
}

export interface ExecutionError {
  timestamp: number;
  phaseId: string;
  taskId?: string;
  error: Error;
  retryCount: number;
  recovered: boolean;
}

export interface ExecutionOptions {
  skipTests?: boolean;
  skipDocs?: boolean;
  dryRun?: boolean;
  maxRetries?: number;
  retryDelay?: number;
  timeout?: number;
  onBeforeTask?: (task: PlanTask) => Promise<boolean>;
  onAfterTask?: (task: PlanTask, success: boolean) => Promise<void>;
}

export interface TaskExecutionResult {
  success: boolean;
  output?: unknown;
  error?: Error;
  duration: number;
  artifacts?: Omit<PlanArtifact, 'id' | 'createdAt'>[];
}

export type TaskExecutor = (
  task: PlanTask,
  context: ExecutionContext
) => Promise<TaskExecutionResult>;

// ============================================
// Default Task Executors
// ============================================

/**
 * Simulated task executor (for demo/testing)
 */
export const simulatedExecutor: TaskExecutor = async (task) => {
  // Simulate work based on priority
  const delays: Record<string, number> = {
    P0: 2000,
    P1: 1500,
    P2: 1000,
  };

  const delay = delays[task.priority] || 1500;
  await new Promise(resolve => setTimeout(resolve, delay));

  return {
    success: true,
    output: { message: `Completed: ${task.title}` },
    duration: delay,
  };
};

/**
 * AI-powered task executor
 */
export const createAIExecutor = (
  sendToAI: (provider: AIProvider, prompt: string) => Promise<string>
): TaskExecutor => {
  return async (task, context) => {
    const startTime = Date.now();

    try {
      const provider = task.assignedTo || 'claude-code';
      const prompt = `Execute this task as part of plan execution:

Task: ${task.title}
Description: ${task.description}
Priority: ${task.priority}
Context: Phase ${context.currentPhaseId}

Please complete this task and report the result.`;

      const result = await sendToAI(provider, prompt);

      return {
        success: true,
        output: result,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error)),
        duration: Date.now() - startTime,
      };
    }
  };
};

// ============================================
// PlanExecutor Class
// ============================================

export class PlanExecutor {
  private context: ExecutionContext | null = null;
  private isRunning = false;
  private isPaused = false;
  private abortController: AbortController | null = null;
  private executor: TaskExecutor;
  private callbacks: ProgressCallback = {};

  constructor(executor: TaskExecutor = simulatedExecutor) {
    this.executor = executor;
  }

  /**
   * Set progress callbacks
   */
  setCallbacks(callbacks: ProgressCallback): void {
    this.callbacks = callbacks;
  }

  /**
   * Set task executor
   */
  setExecutor(executor: TaskExecutor): void {
    this.executor = executor;
  }

  /**
   * Execute a plan
   */
  async execute(
    planId: string,
    options: ExecutionOptions = {}
  ): Promise<{ success: boolean; plan: AutoPlan | undefined }> {
    const plan = autoPlanningEngine.getPlan(planId);
    if (!plan) {
      throw new Error(`Plan not found: ${planId}`);
    }

    if (this.isRunning) {
      throw new Error('Executor is already running');
    }

    // Initialize context
    this.context = {
      planId,
      startedAt: Date.now(),
      errors: [],
      outputs: new Map(),
    };

    this.isRunning = true;
    this.isPaused = false;
    this.abortController = new AbortController();

    // Update plan status
    autoPlanningEngine.updatePlanStatus(planId, 'active');

    try {
      // Execute phases in order
      for (const phase of plan.phases) {
        // Check abort signal
        if (this.abortController.signal.aborted) {
          break;
        }

        // Check pause state
        while (this.isPaused && !this.abortController.signal.aborted) {
          await this.sleep(100);
        }

        // Check dependencies
        if (!this.areDependenciesMet(phase, plan)) {
          autoPlanningEngine.updatePhaseStatus(planId, phase.id, 'skipped');
          continue;
        }

        // Execute phase
        const phaseResult = await this.executePhase(plan, phase, options);

        if (!phaseResult.success && !options.dryRun) {
          // Phase failed, decide whether to continue
          const shouldContinue = await this.handlePhaseFailure(plan, phase);
          if (!shouldContinue) {
            break;
          }
        }
      }

      // Check if all phases completed
      const allCompleted = plan.phases.every(
        p => p.status === 'completed' || p.status === 'skipped'
      );

      if (allCompleted) {
        autoPlanningEngine.updatePlanStatus(planId, 'completed');
        this.callbacks.onComplete?.(plan);
      }

      return { success: allCompleted, plan };
    } catch (error) {
      autoPlanningEngine.updatePlanStatus(planId, 'failed');
      this.callbacks.onError?.(
        error instanceof Error ? error : new Error(String(error)),
        {}
      );
      return { success: false, plan };
    } finally {
      this.isRunning = false;
      this.context = null;
      this.abortController = null;
    }
  }

  /**
   * Execute a single phase
   */
  private async executePhase(
    plan: AutoPlan,
    phase: PlanPhase,
    options: ExecutionOptions
  ): Promise<{ success: boolean }> {
    if (!this.context) return { success: false };

    this.context.currentPhaseId = phase.id;
    autoPlanningEngine.updatePhaseStatus(plan.id, phase.id, 'in_progress');
    this.callbacks.onPhaseStart?.(phase);

    let allTasksSucceeded = true;

    // Execute tasks based on parallel config
    if (plan.config.parallelExecution) {
      allTasksSucceeded = await this.executeTasksParallel(
        plan,
        phase,
        options
      );
    } else {
      allTasksSucceeded = await this.executeTasksSequential(
        plan,
        phase,
        options
      );
    }

    // Update phase status
    const finalStatus: PlanPhaseStatus = allTasksSucceeded ? 'completed' : 'failed';
    autoPlanningEngine.updatePhaseStatus(plan.id, phase.id, finalStatus);
    this.callbacks.onPhaseComplete?.(phase);

    // Report progress
    const updatedPlan = autoPlanningEngine.getPlan(plan.id);
    if (updatedPlan) {
      this.callbacks.onProgress?.(updatedPlan);
    }

    return { success: allTasksSucceeded };
  }

  /**
   * Execute tasks sequentially
   */
  private async executeTasksSequential(
    plan: AutoPlan,
    phase: PlanPhase,
    options: ExecutionOptions
  ): Promise<boolean> {
    let allSucceeded = true;

    for (const task of phase.tasks) {
      // Check abort
      if (this.abortController?.signal.aborted) {
        break;
      }

      // Check pause
      while (this.isPaused && !this.abortController?.signal.aborted) {
        await this.sleep(100);
      }

      const result = await this.executeTask(plan, task, options);
      if (!result.success) {
        allSucceeded = false;
        // Continue or break based on priority
        if (task.priority === 'P0') {
          break;
        }
      }
    }

    return allSucceeded;
  }

  /**
   * Execute tasks in parallel
   */
  private async executeTasksParallel(
    plan: AutoPlan,
    phase: PlanPhase,
    options: ExecutionOptions
  ): Promise<boolean> {
    const maxParallel = plan.config.maxParallelTasks || 3;
    const tasks = [...phase.tasks];
    const results: boolean[] = [];

    // Process in batches
    while (tasks.length > 0) {
      // Check abort
      if (this.abortController?.signal.aborted) {
        break;
      }

      const batch = tasks.splice(0, maxParallel);
      const batchResults = await Promise.all(
        batch.map(task => this.executeTask(plan, task, options))
      );

      results.push(...batchResults.map(r => r.success));
    }

    return results.every(r => r);
  }

  /**
   * Execute a single task
   */
  private async executeTask(
    plan: AutoPlan,
    task: PlanTask,
    options: ExecutionOptions
  ): Promise<TaskExecutionResult> {
    if (!this.context) {
      return { success: false, duration: 0, error: new Error('No context') };
    }

    this.context.currentTaskId = task.id;

    // Optional pre-task hook
    if (options.onBeforeTask) {
      const proceed = await options.onBeforeTask(task);
      if (!proceed) {
        autoPlanningEngine.updateTaskStatus(plan.id, task.id, 'skipped');
        return { success: true, duration: 0 };
      }
    }

    // Update task status
    autoPlanningEngine.updateTaskStatus(plan.id, task.id, 'in_progress');
    this.callbacks.onTaskStart?.(task);

    let result: TaskExecutionResult;
    let retries = 0;
    const maxRetries = options.maxRetries ?? 2;

    // Execute with retries
    while (retries <= maxRetries) {
      try {
        if (options.dryRun) {
          // Dry run - just simulate
          result = {
            success: true,
            output: { dryRun: true, task: task.title },
            duration: 0,
          };
        } else {
          // Real execution
          result = await this.executor(task, this.context);
        }

        if (result.success) {
          break;
        }
      } catch (error) {
        result = {
          success: false,
          error: error instanceof Error ? error : new Error(String(error)),
          duration: 0,
        };
      }

      retries++;
      if (retries <= maxRetries) {
        await this.sleep(options.retryDelay ?? 1000);
      }
    }

    // Update task status
    const finalStatus: PlanPhaseStatus = result!.success ? 'completed' : 'failed';
    autoPlanningEngine.updateTaskStatus(plan.id, task.id, finalStatus);

    // Store output
    if (result!.output) {
      this.context.outputs.set(task.id, result!.output);
    }

    // Add artifacts
    if (result!.artifacts) {
      for (const artifact of result!.artifacts) {
        autoPlanningEngine.addArtifact(plan.id, {
          ...artifact,
          taskId: task.id,
        });
      }
    }

    // Log error if failed
    if (!result!.success && result!.error) {
      this.context.errors.push({
        timestamp: Date.now(),
        phaseId: this.context.currentPhaseId!,
        taskId: task.id,
        error: result!.error,
        retryCount: retries,
        recovered: false,
      });

      this.callbacks.onError?.(result!.error, {
        phase: plan.phases.find(p => p.id === this.context?.currentPhaseId),
        task,
      });
    }

    // Optional post-task hook
    if (options.onAfterTask) {
      await options.onAfterTask(task, result!.success);
    }

    this.callbacks.onTaskComplete?.(task);

    // Report progress
    const updatedPlan = autoPlanningEngine.getPlan(plan.id);
    if (updatedPlan) {
      this.callbacks.onProgress?.(updatedPlan);
    }

    return result!;
  }

  /**
   * Check if phase dependencies are met
   */
  private areDependenciesMet(phase: PlanPhase, plan: AutoPlan): boolean {
    for (const depId of phase.dependencies) {
      const depPhase = plan.phases.find(p => p.id === depId);
      if (depPhase && depPhase.status !== 'completed') {
        return false;
      }
    }
    return true;
  }

  /**
   * Handle phase failure - decide whether to continue
   */
  private async handlePhaseFailure(
    plan: AutoPlan,
    phase: PlanPhase
  ): Promise<boolean> {
    // Check if there are P0 tasks that failed
    const hasP0Failure = phase.tasks.some(
      t => t.priority === 'P0' && t.status === 'failed'
    );

    // Don't continue if critical task failed
    if (hasP0Failure) {
      autoPlanningEngine.updatePlanStatus(plan.id, 'failed');
      return false;
    }

    // Continue for non-critical failures
    return true;
  }

  /**
   * Pause execution
   */
  pause(): void {
    if (this.isRunning && !this.isPaused) {
      this.isPaused = true;
      if (this.context) {
        this.context.pausedAt = Date.now();
      }
      const plan = this.context ? autoPlanningEngine.getPlan(this.context.planId) : undefined;
      if (plan) {
        autoPlanningEngine.updatePlanStatus(plan.id, 'paused');
      }
    }
  }

  /**
   * Resume execution
   */
  resume(): void {
    if (this.isRunning && this.isPaused) {
      this.isPaused = false;
      if (this.context) {
        this.context.resumedAt = Date.now();
      }
      const plan = this.context ? autoPlanningEngine.getPlan(this.context.planId) : undefined;
      if (plan) {
        autoPlanningEngine.updatePlanStatus(plan.id, 'active');
      }
    }
  }

  /**
   * Abort execution
   */
  abort(): void {
    if (this.isRunning) {
      this.abortController?.abort();
      const plan = this.context ? autoPlanningEngine.getPlan(this.context.planId) : undefined;
      if (plan) {
        autoPlanningEngine.updatePlanStatus(plan.id, 'paused');
      }
    }
  }

  /**
   * Get current execution state
   */
  getState(): {
    isRunning: boolean;
    isPaused: boolean;
    context: ExecutionContext | null;
  } {
    return {
      isRunning: this.isRunning,
      isPaused: this.isPaused,
      context: this.context,
    };
  }

  /**
   * Get execution errors
   */
  getErrors(): ExecutionError[] {
    return this.context?.errors || [];
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================
// Kanban Integration
// ============================================

export interface KanbanTask {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'blocked' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedTo?: string;
  tags: string[];
  workspace: string;
}

/**
 * Convert plan tasks to Kanban tasks
 */
export function planToKanbanTasks(plan: AutoPlan): KanbanTask[] {
  const tasks: KanbanTask[] = [];

  const priorityMap: Record<string, KanbanTask['priority']> = {
    P0: 'critical',
    P1: 'high',
    P2: 'medium',
  };

  const statusMap: Record<PlanPhaseStatus, KanbanTask['status']> = {
    pending: 'pending',
    in_progress: 'in_progress',
    completed: 'completed',
    failed: 'blocked',
    skipped: 'completed',
  };

  for (const phase of plan.phases) {
    for (const task of phase.tasks) {
      tasks.push({
        id: task.id,
        title: task.title,
        description: `${phase.name}: ${task.description}`,
        status: statusMap[task.status],
        priority: priorityMap[task.priority] || 'medium',
        assignedTo: task.assignedTo,
        tags: [plan.template, phase.name.toLowerCase()],
        workspace: plan.metadata.workspace,
      });
    }
  }

  return tasks;
}

/**
 * Sync plan progress from Kanban updates
 */
export function syncFromKanban(
  planId: string,
  kanbanTaskId: string,
  newStatus: KanbanTask['status']
): void {
  const statusMap: Record<KanbanTask['status'], PlanPhaseStatus> = {
    pending: 'pending',
    in_progress: 'in_progress',
    blocked: 'failed',
    completed: 'completed',
  };

  autoPlanningEngine.updateTaskStatus(planId, kanbanTaskId, statusMap[newStatus]);
}

// ============================================
// Singleton Instance
// ============================================

export const planExecutor = new PlanExecutor();

export default planExecutor;
