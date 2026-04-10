/**
 * Task Checkpoint & Recovery System
 *
 * Provides persistent checkpointing and recovery for Kanban tasks.
 * Ensures task state is preserved across page refreshes and system restarts.
 *
 * Features:
 * - Automatic periodic checkpointing
 * - Manual checkpoint creation
 * - Task state recovery on startup
 * - Conflict resolution for divergent states
 * - Checkpoint history with rollback capability
 */

import type { KanbanTask } from '@/components/kanban/types';
import { taskLogger } from '../logger';

// Checkpoint types
export interface TaskCheckpoint {
  id: string;
  createdAt: string;
  workspace: string;
  tasks: CheckpointedTask[];
  metadata: CheckpointMetadata;
}

export interface CheckpointedTask {
  id: string;
  status: string;
  progress: number;
  startedAt?: string;
  completedAt?: string;
  executionStats?: {
    tokensUsed?: number;
    executionTime?: number;
    retryCount?: number;
  };
  lastStreamPosition?: number;  // For resuming streaming responses
  partialResult?: string;       // Partial result for incomplete tasks
}

export interface CheckpointMetadata {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pendingTasks: number;
  blockedTasks: number;
  checkpointReason: 'auto' | 'manual' | 'shutdown' | 'error';
  version: number;
}

export interface RecoveryResult {
  recovered: number;
  skipped: number;
  conflicts: ConflictInfo[];
  restoredCheckpoint: TaskCheckpoint | null;
}

export interface ConflictInfo {
  taskId: string;
  checkpointStatus: string;
  currentStatus: string;
  resolution: 'keep_current' | 'restore_checkpoint' | 'manual';
}

// Configuration
const CHECKPOINT_CONFIG = {
  autoSaveInterval: 30000,      // Auto-save every 30 seconds
  maxCheckpointHistory: 10,     // Keep last 10 checkpoints
  maxCheckpointAge: 86400000,   // Max age: 24 hours
  storageKey: 'nco_task_checkpoints',
  historyKey: 'nco_checkpoint_history',
};

// In-memory state
let checkpointTimer: number | null = null;
let currentCheckpoint: TaskCheckpoint | null = null;
let isRecoveryMode = false;

/**
 * Initialize checkpoint system
 */
export function initCheckpointSystem(workspace: string): void {
  // Start auto-checkpoint timer
  if (typeof window !== 'undefined') {
    if (checkpointTimer) {
      window.clearInterval(checkpointTimer);
    }
    checkpointTimer = window.setInterval(() => {
      autoCheckpoint(workspace);
    }, CHECKPOINT_CONFIG.autoSaveInterval);

    // Listen for page unload to save final checkpoint
    window.addEventListener('beforeunload', () => {
      saveCheckpoint([], workspace, 'shutdown');
    });

    taskLogger.info('[Checkpoint] System initialized for workspace:', workspace);
  }
}

/**
 * Shutdown checkpoint system
 */
export function shutdownCheckpointSystem(): void {
  if (checkpointTimer) {
    window.clearInterval(checkpointTimer);
    checkpointTimer = null;
  }
}

/**
 * Auto-checkpoint (called periodically)
 */
function autoCheckpoint(workspace: string): void {
  // Only checkpoint if there are tasks being tracked
  if (currentCheckpoint && currentCheckpoint.tasks.length > 0) {
    saveCurrentCheckpoint(workspace, 'auto');
  }
}

/**
 * Update task state for checkpointing
 */
export function updateTaskForCheckpoint(task: KanbanTask): void {
  if (!currentCheckpoint) {
    currentCheckpoint = createEmptyCheckpoint(task.workspace || 'NCO-Dashboard');
  }

  const existingIndex = currentCheckpoint.tasks.findIndex(t => t.id === task.id);
  const metadata = task.metadata as Record<string, unknown> || {};
  const checkpointedTask: CheckpointedTask = {
    id: task.id,
    status: task.status,
    progress: getTaskProgress(task),
    startedAt: metadata._startedAt as string | undefined,
    completedAt: metadata._completedAt as string | undefined,
    executionStats: extractExecutionStats(task),
    lastStreamPosition: getStreamPosition(task),
    partialResult: getPartialResult(task),
  };

  if (existingIndex >= 0) {
    currentCheckpoint.tasks[existingIndex] = checkpointedTask;
  } else {
    currentCheckpoint.tasks.push(checkpointedTask);
  }

  updateCheckpointMetadata(currentCheckpoint);
}

/**
 * Remove task from checkpoint tracking
 */
export function removeTaskFromCheckpoint(taskId: string): void {
  if (currentCheckpoint) {
    currentCheckpoint.tasks = currentCheckpoint.tasks.filter(t => t.id !== taskId);
    updateCheckpointMetadata(currentCheckpoint);
  }
}

/**
 * Save checkpoint manually
 */
export function saveCheckpoint(
  tasks: KanbanTask[],
  workspace: string,
  reason: 'manual' | 'shutdown' | 'error' = 'manual'
): TaskCheckpoint {
  const checkpoint = createCheckpoint(tasks, workspace, reason);
  persistCheckpoint(checkpoint);
  addToHistory(checkpoint);
  currentCheckpoint = checkpoint;
  return checkpoint;
}

/**
 * Save current in-memory checkpoint
 */
function saveCurrentCheckpoint(workspace: string, reason: 'auto' | 'manual'): void {
  if (currentCheckpoint) {
    currentCheckpoint.createdAt = new Date().toISOString();
    currentCheckpoint.metadata.checkpointReason = reason;
    persistCheckpoint(currentCheckpoint);
    addToHistory(currentCheckpoint);
  }
}

/**
 * Create a checkpoint from tasks
 */
function createCheckpoint(
  tasks: KanbanTask[],
  workspace: string,
  reason: 'auto' | 'manual' | 'shutdown' | 'error'
): TaskCheckpoint {
  const checkpointedTasks = tasks.map(task => {
    const taskMeta = task.metadata as Record<string, unknown> || {};
    return {
      id: task.id,
      status: task.status,
      progress: getTaskProgress(task),
      startedAt: taskMeta._startedAt as string | undefined,
      completedAt: taskMeta._completedAt as string | undefined,
      executionStats: extractExecutionStats(task),
      lastStreamPosition: getStreamPosition(task),
      partialResult: getPartialResult(task),
    };
  });

  const checkpoint: TaskCheckpoint = {
    id: `cp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    createdAt: new Date().toISOString(),
    workspace,
    tasks: checkpointedTasks,
    metadata: {
      totalTasks: tasks.length,
      completedTasks: tasks.filter(t => t.status === 'completed').length,
      inProgressTasks: tasks.filter(t => t.status === 'in_progress').length,
      pendingTasks: tasks.filter(t => t.status === 'pending').length,
      blockedTasks: tasks.filter(t => t.status === 'blocked').length,
      checkpointReason: reason,
      version: 1,
    },
  };

  return checkpoint;
}

/**
 * Create empty checkpoint
 */
function createEmptyCheckpoint(workspace: string): TaskCheckpoint {
  return {
    id: `cp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    createdAt: new Date().toISOString(),
    workspace,
    tasks: [],
    metadata: {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      pendingTasks: 0,
      blockedTasks: 0,
      checkpointReason: 'auto',
      version: 1,
    },
  };
}

/**
 * Update checkpoint metadata
 */
function updateCheckpointMetadata(checkpoint: TaskCheckpoint): void {
  checkpoint.metadata = {
    ...checkpoint.metadata,
    totalTasks: checkpoint.tasks.length,
    completedTasks: checkpoint.tasks.filter(t => t.status === 'completed').length,
    inProgressTasks: checkpoint.tasks.filter(t => t.status === 'in_progress').length,
    pendingTasks: checkpoint.tasks.filter(t => t.status === 'pending').length,
    blockedTasks: checkpoint.tasks.filter(t => t.status === 'blocked').length,
  };
}

/**
 * Persist checkpoint to localStorage
 */
function persistCheckpoint(checkpoint: TaskCheckpoint): void {
  if (typeof window === 'undefined') return;

  try {
    const key = `${CHECKPOINT_CONFIG.storageKey}_${checkpoint.workspace}`;
    localStorage.setItem(key, JSON.stringify(checkpoint));
    taskLogger.info(`[Checkpoint] Saved checkpoint ${checkpoint.id} with ${checkpoint.tasks.length} tasks`);
  } catch (error) {
    taskLogger.error('[Checkpoint] Failed to persist checkpoint:', error);
  }
}

/**
 * Add checkpoint to history
 */
function addToHistory(checkpoint: TaskCheckpoint): void {
  if (typeof window === 'undefined') return;

  try {
    const historyKey = `${CHECKPOINT_CONFIG.historyKey}_${checkpoint.workspace}`;
    const existingHistory = localStorage.getItem(historyKey);
    let history: TaskCheckpoint[] = existingHistory ? JSON.parse(existingHistory) : [];

    // Add new checkpoint
    history.unshift(checkpoint);

    // Limit history size
    if (history.length > CHECKPOINT_CONFIG.maxCheckpointHistory) {
      history = history.slice(0, CHECKPOINT_CONFIG.maxCheckpointHistory);
    }

    // Remove old checkpoints
    const maxAge = Date.now() - CHECKPOINT_CONFIG.maxCheckpointAge;
    history = history.filter(cp => new Date(cp.createdAt).getTime() > maxAge);

    localStorage.setItem(historyKey, JSON.stringify(history));
  } catch (error) {
    taskLogger.error('[Checkpoint] Failed to add to history:', error);
  }
}

/**
 * Load latest checkpoint for workspace
 */
export function loadLatestCheckpoint(workspace: string): TaskCheckpoint | null {
  if (typeof window === 'undefined') return null;

  try {
    const key = `${CHECKPOINT_CONFIG.storageKey}_${workspace}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      const checkpoint = JSON.parse(stored) as TaskCheckpoint;
      taskLogger.info(`[Checkpoint] Loaded checkpoint ${checkpoint.id} with ${checkpoint.tasks.length} tasks`);
      return checkpoint;
    }
  } catch (error) {
    taskLogger.error('[Checkpoint] Failed to load checkpoint:', error);
  }

  return null;
}

/**
 * Load checkpoint history for workspace
 */
export function loadCheckpointHistory(workspace: string): TaskCheckpoint[] {
  if (typeof window === 'undefined') return [];

  try {
    const historyKey = `${CHECKPOINT_CONFIG.historyKey}_${workspace}`;
    const stored = localStorage.getItem(historyKey);
    if (stored) {
      return JSON.parse(stored) as TaskCheckpoint[];
    }
  } catch (error) {
    taskLogger.error('[Checkpoint] Failed to load history:', error);
  }

  return [];
}

/**
 * Recover tasks from checkpoint
 */
export async function recoverFromCheckpoint(
  checkpoint: TaskCheckpoint,
  currentTasks: KanbanTask[],
  onRestore: (taskId: string, updates: Partial<KanbanTask>) => Promise<void>
): Promise<RecoveryResult> {
  isRecoveryMode = true;
  const result: RecoveryResult = {
    recovered: 0,
    skipped: 0,
    conflicts: [],
    restoredCheckpoint: checkpoint,
  };

  try {
    for (const checkpointedTask of checkpoint.tasks) {
      const currentTask = currentTasks.find(t => t.id === checkpointedTask.id);

      if (!currentTask) {
        // Task no longer exists, skip
        result.skipped++;
        continue;
      }

      // Check for conflicts
      if (currentTask.status !== checkpointedTask.status) {
        const conflict: ConflictInfo = {
          taskId: checkpointedTask.id,
          checkpointStatus: checkpointedTask.status,
          currentStatus: currentTask.status,
          resolution: resolveConflict(checkpointedTask, currentTask),
        };
        result.conflicts.push(conflict);

        if (conflict.resolution === 'keep_current') {
          result.skipped++;
          continue;
        }
      }

      // Restore task state
      const updates: Partial<KanbanTask> = {};

      // Only restore in_progress tasks to their previous state
      if (checkpointedTask.status === 'in_progress' && currentTask.status !== 'completed') {
        updates.status = 'in_progress';
        updates.metadata = {
          ...(currentTask.metadata as Record<string, unknown> || {}),
          _recoveredFromCheckpoint: checkpoint.id,
          _recoveredAt: new Date().toISOString(),
          _streamPosition: checkpointedTask.lastStreamPosition,
          _partialResult: checkpointedTask.partialResult,
        };

        await onRestore(checkpointedTask.id, updates);
        result.recovered++;
      } else {
        result.skipped++;
      }
    }

    taskLogger.info(`[Checkpoint] Recovery complete: ${result.recovered} restored, ${result.skipped} skipped, ${result.conflicts.length} conflicts`);
  } finally {
    isRecoveryMode = false;
  }

  return result;
}

/**
 * Resolve conflict between checkpoint and current state
 */
function resolveConflict(checkpoint: CheckpointedTask, current: KanbanTask): 'keep_current' | 'restore_checkpoint' | 'manual' {
  // If current is completed, keep it (don't regress)
  if (current.status === 'completed') {
    return 'keep_current';
  }

  // If checkpoint was in progress and current is pending, restore
  if (checkpoint.status === 'in_progress' && current.status === 'pending') {
    return 'restore_checkpoint';
  }

  // Default to keeping current state
  return 'keep_current';
}

/**
 * Rollback to a specific checkpoint from history
 */
export async function rollbackToCheckpoint(
  checkpointId: string,
  workspace: string,
  currentTasks: KanbanTask[],
  onRestore: (taskId: string, updates: Partial<KanbanTask>) => Promise<void>
): Promise<RecoveryResult | null> {
  const history = loadCheckpointHistory(workspace);
  const checkpoint = history.find(cp => cp.id === checkpointId);

  if (!checkpoint) {
    taskLogger.error('[Checkpoint] Checkpoint not found:', checkpointId);
    return null;
  }

  return recoverFromCheckpoint(checkpoint, currentTasks, onRestore);
}

/**
 * Clear all checkpoints for workspace
 */
export function clearCheckpoints(workspace: string): void {
  if (typeof window === 'undefined') return;

  try {
    const key = `${CHECKPOINT_CONFIG.storageKey}_${workspace}`;
    const historyKey = `${CHECKPOINT_CONFIG.historyKey}_${workspace}`;
    localStorage.removeItem(key);
    localStorage.removeItem(historyKey);
    currentCheckpoint = null;
    taskLogger.info('[Checkpoint] Cleared all checkpoints for workspace:', workspace);
  } catch (error) {
    taskLogger.error('[Checkpoint] Failed to clear checkpoints:', error);
  }
}

/**
 * Check if system is in recovery mode
 */
export function isInRecoveryMode(): boolean {
  return isRecoveryMode;
}

/**
 * Get current checkpoint
 */
export function getCurrentCheckpoint(): TaskCheckpoint | null {
  return currentCheckpoint;
}

// Helper functions

function getTaskProgress(task: KanbanTask): number {
  if (task.status === 'completed') return 100;
  if (task.status === 'pending') return 0;

  // Try to get progress from metadata
  const metadata = task.metadata as Record<string, unknown> || {};
  const streamingStats = metadata._streamingStats as Record<string, unknown> | undefined;

  if (streamingStats?.progress) {
    return streamingStats.progress as number;
  }

  // Estimate based on status
  if (task.status === 'in_progress') return 50;
  if (task.status === 'blocked') return 0;

  return 0;
}

function extractExecutionStats(task: KanbanTask): CheckpointedTask['executionStats'] {
  const metadata = task.metadata as Record<string, unknown> || {};
  const streamingStats = metadata._streamingStats as Record<string, unknown> | undefined;

  return {
    tokensUsed: streamingStats?.tokensUsed as number | undefined,
    executionTime: streamingStats?.executionTime as number | undefined,
    retryCount: metadata._retryCount as number | undefined,
  };
}

function getStreamPosition(task: KanbanTask): number | undefined {
  const metadata = task.metadata as Record<string, unknown> || {};
  const streamingStats = metadata._streamingStats as Record<string, unknown> | undefined;
  return streamingStats?.streamPosition as number | undefined;
}

function getPartialResult(task: KanbanTask): string | undefined {
  const metadata = task.metadata as Record<string, unknown> || {};
  return metadata._partialResult as string | undefined;
}

export default {
  initCheckpointSystem,
  shutdownCheckpointSystem,
  updateTaskForCheckpoint,
  removeTaskFromCheckpoint,
  saveCheckpoint,
  loadLatestCheckpoint,
  loadCheckpointHistory,
  recoverFromCheckpoint,
  rollbackToCheckpoint,
  clearCheckpoints,
  isInRecoveryMode,
  getCurrentCheckpoint,
};
