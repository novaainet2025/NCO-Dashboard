/**
import { Check, Edit, Pause } from 'lucide-react';

 * Task Prioritizer - QoS (Quality of Service) for tasks
 * Manages task priorities and resource allocation
 */

export enum TaskPriority {
  P0_CRITICAL = 0, // Chat/User interaction - never pause
  P1_HIGH = 1, // Edit operations - pause only in emergency
  P2_NORMAL = 2, // Background tasks - pause under pressure
  P3_LOW = 3, // Batch operations - pause easily
  P4_OPTIONAL = 4, // Optional tasks - pause first
}

export interface Task {
  id: string;
  name: string;
  priority: TaskPriority;
  status: 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  pausedAt?: number;
  resourceWeight: number; // 1-10, higher = more resources
  timeoutMs?: number;
  execute: () => Promise<any>;
  onPause?: () => void;
  onResume?: () => void;
  onCancel?: () => void;
}

export interface TaskStats {
  totalTasks: number;
  runningTasks: number;
  pausedTasks: number;
  completedTasks: number;
  failedTasks: number;
  tasksByPriority: Record<TaskPriority, number>;
}

export interface PrioritizerConfig {
  maxConcurrentTasks: number;
  maxResourceWeight: number;
  autoPauseEnabled: boolean;
  priorityThresholds: {
    [key in TaskPriority]?: number; // Max concurrent tasks per priority
  };
}

type TaskEventCallback = (task: Task, event: 'started' | 'completed' | 'failed' | 'paused' | 'resumed' | 'cancelled') => void;

export class TaskPrioritizer {
  private static instance: TaskPrioritizer;
  private tasks: Map<string, Task> = new Map();
  private runningTasks: Set<string> = new Set();
  private pausedTasks: Set<string> = new Set();
  private eventListeners: Set<TaskEventCallback> = new Set();

  private config: PrioritizerConfig = {
    maxConcurrentTasks: 10,
    maxResourceWeight: 100,
    autoPauseEnabled: true,
    priorityThresholds: {
      [TaskPriority.P0_CRITICAL]: 5,
      [TaskPriority.P1_HIGH]: 3,
      [TaskPriority.P2_NORMAL]: 5,
      [TaskPriority.P3_LOW]: 2,
      [TaskPriority.P4_OPTIONAL]: 1,
    },
  };

  private constructor() {}

  static getInstance(): TaskPrioritizer {
    if (!TaskPrioritizer.instance) {
      TaskPrioritizer.instance = new TaskPrioritizer();
    }
    return TaskPrioritizer.instance;
  }

  /**
   * Submit a task for execution
   */
  async submitTask(task: Omit<Task, 'status' | 'createdAt'>): Promise<string> {
    const fullTask: Task = {
      ...task,
      status: 'running',
      createdAt: Date.now(),
    };

    this.tasks.set(task.id, fullTask);

    // Check if we can start the task immediately
    if (this.canStartTask(fullTask)) {
      await this.startTask(fullTask);
    } else {
      // Pause the task until resources are available
      this.pauseTask(fullTask.id);
    }

    return task.id;
  }

  /**
   * Check if a task can start based on current load
   */
  private canStartTask(task: Task): boolean {
    const currentRunning = this.runningTasks.size;
    const currentWeight = this.getCurrentResourceWeight();
    const priorityCount = this.getRunningTasksByPriority(task.priority);

    // Check global limits
    if (currentRunning >= this.config.maxConcurrentTasks) {
      return false;
    }

    if (currentWeight + task.resourceWeight > this.config.maxResourceWeight) {
      return false;
    }

    // Check priority-specific limits
    const priorityLimit = this.config.priorityThresholds[task.priority];
    if (priorityLimit !== undefined && priorityCount >= priorityLimit) {
      return false;
    }

    return true;
  }

  /**
   * Start executing a task
   */
  private async startTask(task: Task): Promise<void> {
    task.status = 'running';
    task.startedAt = Date.now();
    this.runningTasks.add(task.id);

    this.notifyListeners(task, 'started');

    try {
      // Execute with timeout if specified
      let result;
      if (task.timeoutMs) {
        result = await this.executeWithTimeout(task.execute(), task.timeoutMs);
      } else {
        result = await task.execute();
      }

      task.status = 'completed';
      task.completedAt = Date.now();
      this.runningTasks.delete(task.id);
      this.notifyListeners(task, 'completed');

      // Try to start paused tasks
      this.tryStartPausedTasks();

      return result;
    } catch (error) {
      task.status = 'failed';
      task.completedAt = Date.now();
      this.runningTasks.delete(task.id);
      this.notifyListeners(task, 'failed');

      // [REMOVED] console.error(`[TaskPrioritizer] Task ${task.id} failed:`, error);

      // Try to start paused tasks
      this.tryStartPausedTasks();

      throw error;
    }
  }

  /**
   * Execute a promise with timeout
   */
  private executeWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error('Task timeout')), timeoutMs)
      ),
    ]);
  }

  /**
   * Pause a task
   */
  pauseTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || task.status !== 'running') {
      return false;
    }

    // P0 tasks should never be paused
    if (task.priority === TaskPriority.P0_CRITICAL) {
      return false;
    }

    task.status = 'paused';
    task.pausedAt = Date.now();
    this.runningTasks.delete(taskId);
    this.pausedTasks.add(taskId);

    if (task.onPause) {
      task.onPause();
    }

    this.notifyListeners(task, 'paused');
    // [REMOVED] console.log(`[TaskPrioritizer] Paused task ${taskId} (P${task.priority})`);

    return true;
  }

  /**
   * Resume a paused task
   */
  resumeTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || task.status !== 'paused') {
      return false;
    }

    if (this.canStartTask(task)) {
      this.pausedTasks.delete(taskId);

      if (task.onResume) {
        task.onResume();
      }

      this.notifyListeners(task, 'resumed');
      this.startTask(task);

      // [REMOVED] console.log(`[TaskPrioritizer] Resumed task ${taskId} (P${task.priority})`);
      return true;
    }

    return false;
  }

  /**
   * Cancel a task
   */
  cancelTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task) {
      return false;
    }

    task.status = 'cancelled';
    task.completedAt = Date.now();
    this.runningTasks.delete(taskId);
    this.pausedTasks.delete(taskId);

    if (task.onCancel) {
      task.onCancel();
    }

    this.notifyListeners(task, 'cancelled');
    // [REMOVED] console.log(`[TaskPrioritizer] Cancelled task ${taskId}`);

    return true;
  }

  /**
   * Pause low priority tasks to free resources
   */
  pauseLowPriorityTasks(minPriority: TaskPriority = TaskPriority.P2_NORMAL): number {
    let pausedCount = 0;

    for (const [taskId, task] of this.tasks.entries()) {
      if (task.status === 'running' && task.priority >= minPriority) {
        if (this.pauseTask(taskId)) {
          pausedCount++;
        }
      }
    }

    // [REMOVED] console.log(`[TaskPrioritizer] Paused ${pausedCount} low priority tasks`);
    return pausedCount;
  }

  /**
   * Try to start paused tasks if resources available
   */
  private tryStartPausedTasks(): void {
    // Sort paused tasks by priority
    const pausedTaskArray = Array.from(this.pausedTasks)
      .map(id => this.tasks.get(id)!)
      .sort((a, b) => a.priority - b.priority);

    for (const task of pausedTaskArray) {
      if (this.canStartTask(task)) {
        this.resumeTask(task.id);
      }
    }
  }

  /**
   * Get current total resource weight
   */
  private getCurrentResourceWeight(): number {
    let total = 0;
    for (const taskId of this.runningTasks) {
      const task = this.tasks.get(taskId);
      if (task) {
        total += task.resourceWeight;
      }
    }
    return total;
  }

  /**
   * Get number of running tasks by priority
   */
  private getRunningTasksByPriority(priority: TaskPriority): number {
    let count = 0;
    for (const taskId of this.runningTasks) {
      const task = this.tasks.get(taskId);
      if (task && task.priority === priority) {
        count++;
      }
    }
    return count;
  }

  /**
   * Get task statistics
   */
  getStats(): TaskStats {
    const stats: TaskStats = {
      totalTasks: this.tasks.size,
      runningTasks: 0,
      pausedTasks: 0,
      completedTasks: 0,
      failedTasks: 0,
      tasksByPriority: {
        [TaskPriority.P0_CRITICAL]: 0,
        [TaskPriority.P1_HIGH]: 0,
        [TaskPriority.P2_NORMAL]: 0,
        [TaskPriority.P3_LOW]: 0,
        [TaskPriority.P4_OPTIONAL]: 0,
      },
    };

    for (const task of this.tasks.values()) {
      if (task.status === 'running') stats.runningTasks++;
      if (task.status === 'paused') stats.pausedTasks++;
      if (task.status === 'completed') stats.completedTasks++;
      if (task.status === 'failed') stats.failedTasks++;

      stats.tasksByPriority[task.priority]++;
    }

    return stats;
  }

  /**
   * Get all tasks
   */
  getAllTasks(): Task[] {
    return Array.from(this.tasks.values());
  }

  /**
   * Get task by ID
   */
  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<PrioritizerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Subscribe to task events
   */
  subscribe(callback: TaskEventCallback): () => void {
    this.eventListeners.add(callback);
    return () => {
      this.eventListeners.delete(callback);
    };
  }

  /**
   * Notify event listeners
   */
  private notifyListeners(task: Task, event: 'started' | 'completed' | 'failed' | 'paused' | 'resumed' | 'cancelled'): void {
    this.eventListeners.forEach(listener => {
      try {
        listener(task, event);
      } catch (error) {
        // [REMOVED] console.error('[TaskPrioritizer] Error in listener:', error);
      }
    });
  }

  /**
   * Clear completed and failed tasks
   */
  clearFinishedTasks(): number {
    let cleared = 0;
    for (const [taskId, task] of this.tasks.entries()) {
      if (task.status === 'completed' || task.status === 'failed' || task.status === 'cancelled') {
        this.tasks.delete(taskId);
        cleared++;
      }
    }
    // [REMOVED] console.log(`[TaskPrioritizer] Cleared ${cleared} finished tasks`);
    return cleared;
  }

  /**
   * Get priority name
   */
  static getPriorityName(priority: TaskPriority): string {
    switch (priority) {
      case TaskPriority.P0_CRITICAL:
        return 'P0 (Critical)';
      case TaskPriority.P1_HIGH:
        return 'P1 (High)';
      case TaskPriority.P2_NORMAL:
        return 'P2 (Normal)';
      case TaskPriority.P3_LOW:
        return 'P3 (Low)';
      case TaskPriority.P4_OPTIONAL:
        return 'P4 (Optional)';
      default:
        return 'Unknown';
    }
  }
}

// Export singleton instance
export const taskPrioritizer = TaskPrioritizer.getInstance();
