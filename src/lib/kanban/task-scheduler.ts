/**
 * Task Scheduler for Dependency-Aware Execution
 *
 * Analyzes task dependencies and groups tasks into parallelizable batches.
 * Only tasks without pending dependencies can run in parallel.
 * Supports phase-based execution order from Plan exports.
 */

import type { KanbanTask, KanbanStatus } from '@/components/kanban/types';
import { isTaskParallelizable, getTaskPhaseIndex } from '@/components/kanban/types';

import { taskLogger } from '../logger';
// Batch of tasks that can run in parallel
export interface TaskBatch {
  id: string;
  tasks: KanbanTask[];
  order: number; // Execution order (0 = first batch)
  status: 'pending' | 'running' | 'completed';
}

// Dependency analysis result
export interface DependencyAnalysis {
  task: KanbanTask;
  blockedBy: string[];        // Task IDs that block this task
  blocks: string[];           // Task IDs that this task blocks
  isReady: boolean;           // Can execute now
  depth: number;              // Distance from root (0 = no dependencies)
}

// Execution plan
export interface ExecutionPlan {
  batches: TaskBatch[];
  totalTasks: number;
  parallelizableTasks: number;
  sequentialTasks: number;
  estimatedBatches: number;
}

/**
 * Build dependency graph from tasks
 * Includes phase-based dependencies from Plan exports
 */
export function buildDependencyGraph(
  tasks: KanbanTask[]
): Map<string, DependencyAnalysis> {
  const graph = new Map<string, DependencyAnalysis>();
  const taskMap = new Map<string, KanbanTask>();

  // Index tasks by ID
  for (const task of tasks) {
    taskMap.set(task.id, task);
  }

  // Initialize analysis for each task
  for (const task of tasks) {
    graph.set(task.id, {
      task,
      blockedBy: [],
      blocks: [],
      isReady: true,
      depth: 0,
    });
  }

  // Group tasks by phase for phase-based dependency calculation
  const tasksByPhase = new Map<number, KanbanTask[]>();
  for (const task of tasks) {
    const phaseIndex = getTaskPhaseIndex(task);
    if (!tasksByPhase.has(phaseIndex)) {
      tasksByPhase.set(phaseIndex, []);
    }
    tasksByPhase.get(phaseIndex)!.push(task);
  }

  // Build relationships
  for (const task of tasks) {
    const analysis = graph.get(task.id)!;

    // Process explicit dependencies
    if (task.dependencies && task.dependencies.length > 0) {
      for (const depId of task.dependencies) {
        if (taskMap.has(depId)) {
          analysis.blockedBy.push(depId);
          const depAnalysis = graph.get(depId);
          if (depAnalysis) {
            depAnalysis.blocks.push(task.id);
          }
        }
      }
    }

    // Process parent-child relationships
    if (task.parentId && taskMap.has(task.parentId)) {
      if (!analysis.blockedBy.includes(task.parentId)) {
        analysis.blockedBy.push(task.parentId);
      }
      const parentAnalysis = graph.get(task.parentId);
      if (parentAnalysis && !parentAnalysis.blocks.includes(task.id)) {
        parentAnalysis.blocks.push(task.id);
      }
    }

    // Process dependents (reverse relationship)
    if (task.dependents && task.dependents.length > 0) {
      for (const depId of task.dependents) {
        if (taskMap.has(depId)) {
          if (!analysis.blocks.includes(depId)) {
            analysis.blocks.push(depId);
          }
          const depAnalysis = graph.get(depId);
          if (depAnalysis && !depAnalysis.blockedBy.includes(task.id)) {
            depAnalysis.blockedBy.push(task.id);
          }
        }
      }
    }

    // Process executionSequence dependencies from Plan export
    const metadata = task.metadata as Record<string, unknown> | undefined;
    if (metadata?.executionSequence) {
      const execSeq = metadata.executionSequence as {
        mustWaitForPreviousPhase?: boolean;
        dependsOnTasks?: string[];
      };

      // Explicit task dependencies from Plan
      if (execSeq.dependsOnTasks && Array.isArray(execSeq.dependsOnTasks)) {
        for (const depId of execSeq.dependsOnTasks) {
          if (taskMap.has(depId) && !analysis.blockedBy.includes(depId)) {
            analysis.blockedBy.push(depId);
            const depAnalysis = graph.get(depId);
            if (depAnalysis && !depAnalysis.blocks.includes(task.id)) {
              depAnalysis.blocks.push(task.id);
            }
          }
        }
      }

      // Phase-based dependencies (sequential between phases)
      if (execSeq.mustWaitForPreviousPhase) {
        const currentPhase = getTaskPhaseIndex(task);
        if (currentPhase > 0) {
          // This task depends on ALL tasks from previous phase
          const previousPhaseTasks = tasksByPhase.get(currentPhase - 1) || [];
          for (const prevTask of previousPhaseTasks) {
            if (!analysis.blockedBy.includes(prevTask.id)) {
              analysis.blockedBy.push(prevTask.id);
              const prevAnalysis = graph.get(prevTask.id);
              if (prevAnalysis && !prevAnalysis.blocks.includes(task.id)) {
                prevAnalysis.blocks.push(task.id);
              }
            }
          }
        }
      }
    }

    // Phase-based dependencies even without executionSequence
    // If task is in Phase N (N > 0), it depends on Phase N-1 being complete
    const taskPhase = getTaskPhaseIndex(task);
    if (taskPhase > 0) {
      const previousPhaseTasks = tasksByPhase.get(taskPhase - 1) || [];
      for (const prevTask of previousPhaseTasks) {
        if (!analysis.blockedBy.includes(prevTask.id)) {
          analysis.blockedBy.push(prevTask.id);
          const prevAnalysis = graph.get(prevTask.id);
          if (prevAnalysis && !prevAnalysis.blocks.includes(task.id)) {
            prevAnalysis.blocks.push(task.id);
          }
        }
      }
    }
  }

  // Calculate depths using topological sort
  calculateDepths(graph);

  return graph;
}

/**
 * Calculate depth for each task (distance from root)
 */
function calculateDepths(graph: Map<string, DependencyAnalysis>): void {
  const visited = new Set<string>();
  const visiting = new Set<string>();

  function visit(taskId: string, currentDepth: number): number {
    if (visiting.has(taskId)) {
      // Circular dependency detected
      taskLogger.warn(`[TaskScheduler] Circular dependency detected involving task: ${taskId}`);
      return currentDepth;
    }

    if (visited.has(taskId)) {
      return graph.get(taskId)?.depth || 0;
    }

    visiting.add(taskId);
    const analysis = graph.get(taskId);

    if (!analysis) {
      visiting.delete(taskId);
      return 0;
    }

    let maxDepth = 0;
    for (const blockedById of analysis.blockedBy) {
      const depDepth = visit(blockedById, currentDepth + 1);
      maxDepth = Math.max(maxDepth, depDepth + 1);
    }

    analysis.depth = maxDepth;
    visited.add(taskId);
    visiting.delete(taskId);

    return maxDepth;
  }

  for (const taskId of graph.keys()) {
    visit(taskId, 0);
  }
}

/**
 * Check if a task can execute based on completed dependencies
 */
export function canExecute(
  task: KanbanTask,
  completedIds: Set<string>,
  graph?: Map<string, DependencyAnalysis>
): boolean {
  // Check if task is parallelizable
  if (!isTaskParallelizable(task)) {
    // Non-parallelizable tasks need all previous tasks completed
    // This is handled by batch ordering
  }

  // Check explicit dependencies
  if (task.dependencies && task.dependencies.length > 0) {
    for (const depId of task.dependencies) {
      if (!completedIds.has(depId)) {
        return false;
      }
    }
  }

  // Check parent dependency
  if (task.parentId && !completedIds.has(task.parentId)) {
    return false;
  }

  // If we have the graph, use it for more thorough checking
  if (graph) {
    const analysis = graph.get(task.id);
    if (analysis) {
      for (const blockerId of analysis.blockedBy) {
        if (!completedIds.has(blockerId)) {
          return false;
        }
      }
    }
  }

  return true;
}

/**
 * Get next batch of parallelizable tasks
 */
export function getNextBatch(
  pendingTasks: KanbanTask[],
  completedIds: Set<string>,
  graph?: Map<string, DependencyAnalysis>
): KanbanTask[] {
  if (!graph) {
    graph = buildDependencyGraph(pendingTasks);
  }

  const batch: KanbanTask[] = [];

  for (const task of pendingTasks) {
    // Skip already completed or in-progress
    if (task.status !== 'pending') continue;

    // Check if can execute
    if (!canExecute(task, completedIds, graph)) continue;

    // Check if parallelizable
    if (isTaskParallelizable(task)) {
      batch.push(task);
    } else {
      // Non-parallelizable task - only add if batch is empty
      if (batch.length === 0) {
        return [task]; // Execute alone
      }
    }
  }

  return batch;
}

/**
 * Create execution plan with batches
 */
export function createExecutionPlan(
  tasks: KanbanTask[],
  options?: { includeBlocked?: boolean }
): ExecutionPlan {
  // Filter to executable tasks (pending, and optionally blocked for retry mode)
  const pendingTasks = options?.includeBlocked
    ? tasks.filter(t => t.status === 'pending' || t.status === 'blocked')
    : tasks.filter(t => t.status === 'pending');

  if (pendingTasks.length === 0) {
    return {
      batches: [],
      totalTasks: 0,
      parallelizableTasks: 0,
      sequentialTasks: 0,
      estimatedBatches: 0,
    };
  }

  const graph = buildDependencyGraph(pendingTasks);
  const batches: TaskBatch[] = [];
  const completedIds = new Set<string>();
  const remainingTasks = new Set(pendingTasks.map(t => t.id));

  let batchOrder = 0;
  let parallelizableCount = 0;
  let sequentialCount = 0;

  while (remainingTasks.size > 0) {
    const remaining = pendingTasks.filter(t => remainingTasks.has(t.id));
    const nextBatch = getNextBatch(remaining, completedIds, graph);

    if (nextBatch.length === 0) {
      // No more tasks can be executed - might have circular dependencies
      taskLogger.warn('[TaskScheduler] Cannot schedule remaining tasks - possible circular dependencies');
      break;
    }

    // Create batch
    const batch: TaskBatch = {
      id: `batch-${batchOrder}`,
      tasks: nextBatch,
      order: batchOrder,
      status: 'pending',
    };

    batches.push(batch);

    // Track parallelizable vs sequential
    if (nextBatch.length > 1) {
      parallelizableCount += nextBatch.length;
    } else if (nextBatch.length === 1) {
      if (isTaskParallelizable(nextBatch[0])) {
        parallelizableCount++;
      } else {
        sequentialCount++;
      }
    }

    // Mark as "completed" for next iteration
    for (const task of nextBatch) {
      completedIds.add(task.id);
      remainingTasks.delete(task.id);
    }

    batchOrder++;
  }

  return {
    batches,
    totalTasks: pendingTasks.length,
    parallelizableTasks: parallelizableCount,
    sequentialTasks: sequentialCount,
    estimatedBatches: batches.length,
  };
}

/**
 * Resolve dependencies for a set of tasks
 * Returns tasks sorted by dependency order
 */
export function resolveDependencies(tasks: KanbanTask[]): KanbanTask[] {
  const graph = buildDependencyGraph(tasks);

  // Sort by depth (tasks with no dependencies first)
  return [...tasks].sort((a, b) => {
    const aDepth = graph.get(a.id)?.depth || 0;
    const bDepth = graph.get(b.id)?.depth || 0;
    return aDepth - bDepth;
  });
}

/**
 * Detect circular dependencies
 */
export function detectCircularDependencies(tasks: KanbanTask[]): string[][] {
  const cycles: string[][] = [];
  const visited = new Set<string>();
  const recursionStack = new Set<string>();
  const taskMap = new Map<string, KanbanTask>();

  for (const task of tasks) {
    taskMap.set(task.id, task);
  }

  function dfs(taskId: string, path: string[]): void {
    if (recursionStack.has(taskId)) {
      // Found cycle
      const cycleStart = path.indexOf(taskId);
      const cycle = path.slice(cycleStart);
      cycle.push(taskId);
      cycles.push(cycle);
      return;
    }

    if (visited.has(taskId)) {
      return;
    }

    visited.add(taskId);
    recursionStack.add(taskId);

    const task = taskMap.get(taskId);
    if (task) {
      const deps = [
        ...(task.dependencies || []),
        task.parentId,
      ].filter((id): id is string => id !== undefined && taskMap.has(id));

      for (const depId of deps) {
        dfs(depId, [...path, taskId]);
      }
    }

    recursionStack.delete(taskId);
  }

  for (const task of tasks) {
    if (!visited.has(task.id)) {
      dfs(task.id, []);
    }
  }

  return cycles;
}

/**
 * Get task execution status summary
 */
export function getExecutionStatus(tasks: KanbanTask[]): {
  pending: number;
  inProgress: number;
  blocked: number;
  completed: number;
  total: number;
} {
  const status = {
    pending: 0,
    inProgress: 0,
    blocked: 0,
    completed: 0,
    total: tasks.length,
  };

  for (const task of tasks) {
    switch (task.status) {
      case 'pending':
        status.pending++;
        break;
      case 'in_progress':
        status.inProgress++;
        break;
      case 'blocked':
        status.blocked++;
        break;
      case 'completed':
        status.completed++;
        break;
    }
  }

  return status;
}

/**
 * Check if all dependencies are satisfied for smart execution
 */
export function analyzeReadyTasks(
  tasks: KanbanTask[],
  maxParallel: number = 5
): {
  readyTasks: KanbanTask[];
  blockedTasks: KanbanTask[];
  reason: Map<string, string>;
} {
  const completedIds = new Set(
    tasks.filter(t => t.status === 'completed').map(t => t.id)
  );

  const pendingTasks = tasks.filter(t => t.status === 'pending');
  const graph = buildDependencyGraph(tasks);

  const readyTasks: KanbanTask[] = [];
  const blockedTasks: KanbanTask[] = [];
  const reason = new Map<string, string>();

  for (const task of pendingTasks) {
    if (canExecute(task, completedIds, graph)) {
      if (isTaskParallelizable(task)) {
        if (readyTasks.length < maxParallel) {
          readyTasks.push(task);
        } else {
          blockedTasks.push(task);
          reason.set(task.id, `Max parallel limit reached (${maxParallel})`);
        }
      } else {
        // Non-parallelizable - only add if no other tasks ready
        if (readyTasks.length === 0) {
          readyTasks.push(task);
          break; // Only one non-parallelizable task at a time
        } else {
          blockedTasks.push(task);
          reason.set(task.id, 'Non-parallelizable task waiting for current batch');
        }
      }
    } else {
      blockedTasks.push(task);
      const analysis = graph.get(task.id);
      if (analysis && analysis.blockedBy.length > 0) {
        const blockerNames = analysis.blockedBy
          .map(id => tasks.find(t => t.id === id)?.title || id)
          .slice(0, 3)
          .join(', ');
        reason.set(task.id, `Waiting for: ${blockerNames}`);
      } else {
        reason.set(task.id, 'Dependencies not met');
      }
    }
  }

  return { readyTasks, blockedTasks, reason };
}
