/**
 * Task Dependency Graph
 *
 * Manages task dependencies and execution order for NCO Kanban.
 * Supports:
 * - Sequential task chains (A -> B -> C)
 * - Parallel task groups ([A, B, C] -> D)
 * - Mixed workflows (A -> [B, C] -> D)
 * - Cycle detection to prevent deadlocks
 */

import type { KanbanTask } from '@/components/kanban/types';
import { taskLogger } from '../logger';

// Dependency types
export type DependencyType = 'blocks' | 'depends_on' | 'related';

export interface TaskDependency {
  taskId: string;
  dependsOn: string[];      // Tasks that must complete before this one
  blocks: string[];         // Tasks that this one blocks
  dependencyType: DependencyType;
  priority: number;         // Execution priority within same level
}

export interface DependencyNode {
  taskId: string;
  task: KanbanTask;
  inDegree: number;         // Number of dependencies
  outDegree: number;        // Number of tasks this blocks
  level: number;            // Execution level (0 = no dependencies)
  canExecute: boolean;      // All dependencies satisfied
  isExecuting: boolean;
  isCompleted: boolean;
}

export interface ExecutionPlan {
  levels: ExecutionLevel[];
  totalTasks: number;
  parallelizable: number;
  sequential: number;
  estimatedTime: number;    // Based on average task completion
}

export interface ExecutionLevel {
  level: number;
  tasks: string[];          // Task IDs that can run in parallel at this level
  mode: 'parallel' | 'sequential';
  estimatedDuration: number;
}

/**
 * Task Dependency Graph Manager
 */
export class TaskDependencyGraph {
  private nodes: Map<string, DependencyNode> = new Map();
  private edges: Map<string, Set<string>> = new Map();  // taskId -> dependsOn
  private reverseEdges: Map<string, Set<string>> = new Map();  // taskId -> blocks

  constructor(tasks: KanbanTask[] = []) {
    this.buildGraph(tasks);
  }

  /**
   * Build graph from tasks
   */
  buildGraph(tasks: KanbanTask[]): void {
    this.nodes.clear();
    this.edges.clear();
    this.reverseEdges.clear();

    // Create nodes
    for (const task of tasks) {
      this.addTask(task);
    }

    // Calculate levels
    this.calculateLevels();
  }

  /**
   * Add a task to the graph
   */
  addTask(task: KanbanTask): void {
    const metadata = task.metadata as Record<string, unknown> || {};
    const dependsOn = (metadata.dependsOn as string[]) || [];
    const blocks = (metadata.blocks as string[]) || [];

    // Create node
    this.nodes.set(task.id, {
      taskId: task.id,
      task,
      inDegree: dependsOn.length,
      outDegree: blocks.length,
      level: 0,
      canExecute: dependsOn.length === 0,
      isExecuting: task.status === 'in_progress',
      isCompleted: task.status === 'completed',
    });

    // Create edges
    this.edges.set(task.id, new Set(dependsOn));
    this.reverseEdges.set(task.id, new Set(blocks));

    // Update reverse edges for dependencies
    for (const depId of dependsOn) {
      if (!this.reverseEdges.has(depId)) {
        this.reverseEdges.set(depId, new Set());
      }
      this.reverseEdges.get(depId)!.add(task.id);
    }
  }

  /**
   * Add dependency between tasks
   */
  addDependency(taskId: string, dependsOnId: string): boolean {
    // Check for cycle
    if (this.wouldCreateCycle(taskId, dependsOnId)) {
      taskLogger.warn(`[DependencyGraph] Adding dependency ${taskId} -> ${dependsOnId} would create a cycle`);
      return false;
    }

    // Add edge
    if (!this.edges.has(taskId)) {
      this.edges.set(taskId, new Set());
    }
    this.edges.get(taskId)!.add(dependsOnId);

    // Add reverse edge
    if (!this.reverseEdges.has(dependsOnId)) {
      this.reverseEdges.set(dependsOnId, new Set());
    }
    this.reverseEdges.get(dependsOnId)!.add(taskId);

    // Update node inDegree
    const node = this.nodes.get(taskId);
    if (node) {
      node.inDegree++;
      node.canExecute = false;
    }

    // Recalculate levels
    this.calculateLevels();
    return true;
  }

  /**
   * Remove dependency between tasks
   */
  removeDependency(taskId: string, dependsOnId: string): void {
    // Remove edge
    this.edges.get(taskId)?.delete(dependsOnId);
    this.reverseEdges.get(dependsOnId)?.delete(taskId);

    // Update node
    const node = this.nodes.get(taskId);
    if (node) {
      node.inDegree = Math.max(0, node.inDegree - 1);
      this.updateCanExecute(taskId);
    }

    this.calculateLevels();
  }

  /**
   * Check if adding a dependency would create a cycle
   */
  wouldCreateCycle(fromId: string, toId: string): boolean {
    // If toId can reach fromId, adding fromId -> toId creates a cycle
    const visited = new Set<string>();
    const stack = [toId];

    while (stack.length > 0) {
      const current = stack.pop()!;
      if (current === fromId) {
        return true;
      }
      if (visited.has(current)) {
        continue;
      }
      visited.add(current);

      // Follow edges from current
      const deps = this.edges.get(current);
      if (deps) {
        for (const dep of deps) {
          stack.push(dep);
        }
      }
    }

    return false;
  }

  /**
   * Calculate execution levels using topological sort
   */
  calculateLevels(): void {
    // Reset levels
    for (const node of this.nodes.values()) {
      node.level = 0;
    }

    // Kahn's algorithm for topological sort with level tracking
    const inDegree = new Map<string, number>();
    for (const [id, node] of this.nodes) {
      const deps = this.edges.get(id);
      inDegree.set(id, deps?.size || 0);
    }

    // Queue of nodes with no incoming edges
    let currentLevel: string[] = [];
    for (const [id, degree] of inDegree) {
      if (degree === 0) {
        currentLevel.push(id);
        const node = this.nodes.get(id);
        if (node) node.level = 0;
      }
    }

    let level = 0;
    while (currentLevel.length > 0) {
      const nextLevel: string[] = [];

      for (const taskId of currentLevel) {
        // Process all tasks blocked by this one
        const blocked = this.reverseEdges.get(taskId);
        if (blocked) {
          for (const blockedId of blocked) {
            const newDegree = (inDegree.get(blockedId) || 1) - 1;
            inDegree.set(blockedId, newDegree);

            if (newDegree === 0) {
              nextLevel.push(blockedId);
              const node = this.nodes.get(blockedId);
              if (node) node.level = level + 1;
            }
          }
        }
      }

      currentLevel = nextLevel;
      level++;
    }

    // Update canExecute for all nodes
    for (const [id] of this.nodes) {
      this.updateCanExecute(id);
    }
  }

  /**
   * Update canExecute status for a task
   */
  private updateCanExecute(taskId: string): void {
    const node = this.nodes.get(taskId);
    if (!node) return;

    const deps = this.edges.get(taskId);
    if (!deps || deps.size === 0) {
      node.canExecute = true;
      return;
    }

    // Check if all dependencies are completed
    let allCompleted = true;
    for (const depId of deps) {
      const depNode = this.nodes.get(depId);
      if (!depNode || !depNode.isCompleted) {
        allCompleted = false;
        break;
      }
    }

    node.canExecute = allCompleted;
  }

  /**
   * Mark a task as completed and update dependents
   */
  markCompleted(taskId: string): string[] {
    const node = this.nodes.get(taskId);
    if (node) {
      node.isCompleted = true;
      node.isExecuting = false;
    }

    // Find tasks that are now unblocked
    const unblocked: string[] = [];
    const blocked = this.reverseEdges.get(taskId);

    if (blocked) {
      for (const blockedId of blocked) {
        this.updateCanExecute(blockedId);
        const blockedNode = this.nodes.get(blockedId);
        if (blockedNode?.canExecute && !blockedNode.isCompleted && !blockedNode.isExecuting) {
          unblocked.push(blockedId);
        }
      }
    }

    return unblocked;
  }

  /**
   * Get tasks ready for execution
   */
  getReadyTasks(): KanbanTask[] {
    const ready: KanbanTask[] = [];

    for (const node of this.nodes.values()) {
      if (node.canExecute && !node.isCompleted && !node.isExecuting) {
        ready.push(node.task);
      }
    }

    // Sort by priority and level
    return ready.sort((a, b) => {
      const nodeA = this.nodes.get(a.id);
      const nodeB = this.nodes.get(b.id);

      // First by level (lower first)
      const levelDiff = (nodeA?.level || 0) - (nodeB?.level || 0);
      if (levelDiff !== 0) return levelDiff;

      // Then by priority
      const priorityOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
      const aPriority = a.priority || 'medium';
      const bPriority = b.priority || 'medium';
      return (priorityOrder[aPriority] ?? 2) - (priorityOrder[bPriority] ?? 2);
    });
  }

  /**
   * Get blocked tasks
   */
  getBlockedTasks(): KanbanTask[] {
    const blocked: KanbanTask[] = [];

    for (const node of this.nodes.values()) {
      if (!node.canExecute && !node.isCompleted) {
        blocked.push(node.task);
      }
    }

    return blocked;
  }

  /**
   * Generate execution plan
   */
  generateExecutionPlan(): ExecutionPlan {
    const levels: ExecutionLevel[] = [];
    const tasksByLevel = new Map<number, string[]>();

    // Group tasks by level
    for (const node of this.nodes.values()) {
      if (node.isCompleted) continue;

      const level = node.level;
      if (!tasksByLevel.has(level)) {
        tasksByLevel.set(level, []);
      }
      tasksByLevel.get(level)!.push(node.taskId);
    }

    // Create execution levels
    const sortedLevels = Array.from(tasksByLevel.keys()).sort((a, b) => a - b);
    let parallelizable = 0;
    let sequential = 0;

    for (const level of sortedLevels) {
      const tasks = tasksByLevel.get(level)!;
      const mode = tasks.length > 1 ? 'parallel' : 'sequential';

      if (mode === 'parallel') {
        parallelizable += tasks.length;
      } else {
        sequential += tasks.length;
      }

      levels.push({
        level,
        tasks,
        mode,
        estimatedDuration: mode === 'parallel' ? 60 : 60 * tasks.length, // seconds
      });
    }

    const totalTasks = parallelizable + sequential;
    const estimatedTime = levels.reduce((sum, l) => sum + l.estimatedDuration, 0);

    return {
      levels,
      totalTasks,
      parallelizable,
      sequential,
      estimatedTime,
    };
  }

  /**
   * Get dependencies for a task
   */
  getDependencies(taskId: string): string[] {
    return Array.from(this.edges.get(taskId) || []);
  }

  /**
   * Get tasks blocked by a task
   */
  getBlockedBy(taskId: string): string[] {
    return Array.from(this.reverseEdges.get(taskId) || []);
  }

  /**
   * Get task node info
   */
  getNode(taskId: string): DependencyNode | undefined {
    return this.nodes.get(taskId);
  }

  /**
   * Get all nodes
   */
  getAllNodes(): DependencyNode[] {
    return Array.from(this.nodes.values());
  }

  /**
   * Export graph as DOT format (for visualization)
   */
  toDOT(): string {
    let dot = 'digraph TaskDependencies {\n';
    dot += '  rankdir=LR;\n';
    dot += '  node [shape=box];\n\n';

    // Add nodes with labels
    for (const node of this.nodes.values()) {
      const status = node.isCompleted ? 'completed' : node.isExecuting ? 'running' : node.canExecute ? 'ready' : 'blocked';
      const color = {
        completed: 'green',
        running: 'yellow',
        ready: 'blue',
        blocked: 'gray',
      }[status];

      const label = node.task.title.slice(0, 30) + (node.task.title.length > 30 ? '...' : '');
      dot += `  "${node.taskId}" [label="${label}\\nL${node.level}", fillcolor=${color}, style=filled];\n`;
    }

    dot += '\n';

    // Add edges
    for (const [taskId, deps] of this.edges) {
      for (const dep of deps) {
        dot += `  "${dep}" -> "${taskId}";\n`;
      }
    }

    dot += '}\n';
    return dot;
  }

  /**
   * Export graph as Mermaid format
   */
  toMermaid(): string {
    let mermaid = 'graph LR\n';

    // Add nodes
    for (const node of this.nodes.values()) {
      const status = node.isCompleted ? ':::completed' : node.isExecuting ? ':::running' : node.canExecute ? ':::ready' : ':::blocked';
      const label = node.task.title.slice(0, 20) + (node.task.title.length > 20 ? '...' : '');
      const shortId = node.taskId.slice(-8);
      mermaid += `  ${shortId}["${label}"]${status}\n`;
    }

    // Add edges
    for (const [taskId, deps] of this.edges) {
      const shortTaskId = taskId.slice(-8);
      for (const dep of deps) {
        const shortDepId = dep.slice(-8);
        mermaid += `  ${shortDepId} --> ${shortTaskId}\n`;
      }
    }

    // Add styles
    mermaid += '\n  classDef completed fill:#10b981,color:#fff\n';
    mermaid += '  classDef running fill:#f59e0b,color:#fff\n';
    mermaid += '  classDef ready fill:#3b82f6,color:#fff\n';
    mermaid += '  classDef blocked fill:#6b7280,color:#fff\n';

    return mermaid;
  }

  /**
   * Get statistics
   */
  getStats(): {
    total: number;
    completed: number;
    executing: number;
    ready: number;
    blocked: number;
    levels: number;
    parallelizable: number;
  } {
    let completed = 0;
    let executing = 0;
    let ready = 0;
    let blocked = 0;
    let maxLevel = 0;

    for (const node of this.nodes.values()) {
      if (node.isCompleted) {
        completed++;
      } else if (node.isExecuting) {
        executing++;
      } else if (node.canExecute) {
        ready++;
      } else {
        blocked++;
      }
      maxLevel = Math.max(maxLevel, node.level);
    }

    const plan = this.generateExecutionPlan();

    return {
      total: this.nodes.size,
      completed,
      executing,
      ready,
      blocked,
      levels: maxLevel + 1,
      parallelizable: plan.parallelizable,
    };
  }
}

/**
 * Singleton instance for global access
 */
let globalGraph: TaskDependencyGraph | null = null;

export function getTaskDependencyGraph(): TaskDependencyGraph {
  if (!globalGraph) {
    globalGraph = new TaskDependencyGraph();
  }
  return globalGraph;
}

export function resetTaskDependencyGraph(): void {
  globalGraph = null;
}

/**
 * Helper to extract dependency info from task metadata
 */
export function extractDependencyInfo(task: KanbanTask): {
  dependsOn: string[];
  blocks: string[];
  isSequential: boolean;
  isParallel: boolean;
} {
  const metadata = task.metadata as Record<string, unknown> || {};

  return {
    dependsOn: (metadata.dependsOn as string[]) || [],
    blocks: (metadata.blocks as string[]) || [],
    isSequential: (metadata.executionMode as string) === 'sequential',
    isParallel: (metadata.executionMode as string) === 'parallel' ||
                (metadata.assignedAIs as string[] || []).length > 1,
  };
}

/**
 * Create task with dependency info
 */
export function createTaskWithDependencies(
  baseTask: Partial<KanbanTask>,
  dependsOn: string[] = [],
  blocks: string[] = [],
  executionMode: 'sequential' | 'parallel' = 'sequential'
): Partial<KanbanTask> {
  return {
    ...baseTask,
    metadata: {
      ...(baseTask.metadata as Record<string, unknown> || {}),
      dependsOn,
      blocks,
      executionMode,
    },
  };
}

export default TaskDependencyGraph;
