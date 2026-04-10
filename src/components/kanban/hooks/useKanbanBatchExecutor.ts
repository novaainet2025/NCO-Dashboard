/**
 * Kanban Batch Executor
 *
 * Wave-by-wave batch execution orchestrator.
 * Builds a DAG from task dependencies, executes independent tasks in parallel,
 * and automatically promotes the next wave when the current one completes.
 *
 * Reuses existing infrastructure:
 * - createExecutionPlan() for DAG batching
 * - performBatchSafetyCheck() for lock/rate-limit validation
 * - distributeAIsEvenly() for AI assignment
 * - moveTask() to trigger KanbanTaskRunner execution
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useKanbanStore } from './useKanbanStore';
import {
  createExecutionPlan,
  analyzeReadyTasks,
  performBatchSafetyCheck,
  distributeAIsEvenly,
  getActiveProviders,
  classifyError,
  getRecoveryStrategy,
  type ExecutionPlan,
} from '@/lib/kanban';
import { clearExecutingTask } from './useKanbanTaskRunner';
import type { KanbanTask, KanbanStatus } from '../types';
import type { AIProvider } from '@/types/app';
import { systemLogger } from '@/lib/logger';

const log = systemLogger.child('BatchExecutor');

// ─── Types ───────────────────────────────────────────────────

export type BatchMode = 'smart' | 'all' | 'parallel' | 'retry';

export interface BatchProgress {
  isRunning: boolean;
  mode: BatchMode | null;
  batchId: string | null;
  currentWave: number;
  totalWaves: number;
  totalTasks: number;
  completedCount: number;
  runningCount: number;
  failedCount: number;
  cancelRequested: boolean;
}

export interface BatchAnalysis {
  readyCount: number;
  totalPending: number;
  batchCount: number;
  errorCount: number;
  parallelCount: number;
}

export interface BatchExecutor {
  progress: BatchProgress;
  analysis: BatchAnalysis;
  startBatch: (mode: BatchMode) => Promise<void>;
  cancelBatch: () => void;
}

// ─── Initial state ───────────────────────────────────────────

const INITIAL_PROGRESS: BatchProgress = {
  isRunning: false,
  mode: null,
  batchId: null,
  currentWave: 0,
  totalWaves: 0,
  totalTasks: 0,
  completedCount: 0,
  runningCount: 0,
  failedCount: 0,
  cancelRequested: false,
};

// ─── Hook ────────────────────────────────────────────────────

export function useKanbanBatchExecutor(): BatchExecutor {
  const { tasks, moveTask, updateTask } = useKanbanStore();
  const [progress, setProgress] = useState<BatchProgress>(INITIAL_PROGRESS);

  // Refs for execution control
  const isPromotingRef = useRef(false);
  const batchPlanRef = useRef<ExecutionPlan | null>(null);
  const batchTaskIdsRef = useRef<Set<string>>(new Set());
  const currentBatchIdRef = useRef<string | null>(null);

  // ─── Analysis (badge counts) ─────────────────────────────

  const analysis = useMemo<BatchAnalysis>(() => {
    const pending = tasks.filter(t => t.status === 'pending');
    const errors = tasks.filter(t => t.status === 'blocked' || (t.error && t.status !== 'completed'));
    const parallelizable = pending.filter(t => {
      const meta = t.metadata as Record<string, unknown> | undefined;
      const execSeq = meta?.executionSequence as { canRunParallel?: boolean } | undefined;
      return execSeq?.canRunParallel !== false;
    });

    const plan = createExecutionPlan(tasks);
    const { readyTasks } = analyzeReadyTasks(tasks, 100);

    return {
      readyCount: readyTasks.filter(t => t.status === 'pending').length,
      totalPending: pending.length,
      batchCount: plan.batches.length,
      errorCount: errors.length,
      parallelCount: parallelizable.length,
    };
  }, [tasks]);

  // ─── Wave promotion effect ───────────────────────────────

  useEffect(() => {
    if (!progress.isRunning || !progress.batchId || progress.cancelRequested) return;
    if (isPromotingRef.current) return;

    const batchId = progress.batchId;

    // Find tasks belonging to current batch & wave
    const currentWaveTasks = tasks.filter(t => {
      const meta = t.metadata as Record<string, unknown> | undefined;
      return meta?._batchId === batchId && meta?._batchWave === progress.currentWave;
    });

    if (currentWaveTasks.length === 0) return;

    // Check if all tasks in current wave are done (completed or blocked/failed)
    const allDone = currentWaveTasks.every(
      t => t.status === 'completed' || t.status === 'blocked'
    );

    if (!allDone) {
      // Update running/completed counts
      const running = currentWaveTasks.filter(t => t.status === 'in_progress').length;
      const completed = tasks.filter(t => {
        const meta = t.metadata as Record<string, unknown> | undefined;
        return meta?._batchId === batchId && t.status === 'completed';
      }).length;
      const failed = tasks.filter(t => {
        const meta = t.metadata as Record<string, unknown> | undefined;
        return meta?._batchId === batchId && t.status === 'blocked';
      }).length;

      setProgress(prev => ({
        ...prev,
        completedCount: completed,
        runningCount: running,
        failedCount: failed,
      }));
      return;
    }

    // All done → promote next wave
    promoteNextWave();
  }, [tasks, progress.isRunning, progress.batchId, progress.currentWave, progress.cancelRequested]);

  // ─── Promote next wave ───────────────────────────────────

  const promoteNextWave = useCallback(async () => {
    if (isPromotingRef.current) return;
    isPromotingRef.current = true;

    try {
      const plan = batchPlanRef.current;
      const batchId = currentBatchIdRef.current;
      if (!plan || !batchId) {
        finishBatch();
        return;
      }

      const nextWaveIndex = progress.currentWave + 1;

      // Update completed/failed counts from all batch tasks
      const completed = tasks.filter(t => {
        const meta = t.metadata as Record<string, unknown> | undefined;
        return meta?._batchId === batchId && t.status === 'completed';
      }).length;
      const failed = tasks.filter(t => {
        const meta = t.metadata as Record<string, unknown> | undefined;
        return meta?._batchId === batchId && t.status === 'blocked';
      }).length;

      if (nextWaveIndex >= plan.batches.length || progress.cancelRequested) {
        // All waves done
        setProgress(prev => ({
          ...prev,
          isRunning: false,
          completedCount: completed,
          failedCount: failed,
          runningCount: 0,
        }));
        batchPlanRef.current = null;
        currentBatchIdRef.current = null;
        batchTaskIdsRef.current.clear();
        log.debug(`[BatchExecutor] Batch ${batchId} complete: ${completed}/${completed + failed} succeeded`);
        return;
      }

      // Start next wave
      log.debug(`[BatchExecutor] Promoting to wave ${nextWaveIndex}/${plan.batches.length}`);
      await executeWave(batchId, plan, nextWaveIndex);

      setProgress(prev => ({
        ...prev,
        currentWave: nextWaveIndex,
        completedCount: completed,
        failedCount: failed,
      }));
    } finally {
      isPromotingRef.current = false;
    }
  }, [progress.currentWave, progress.cancelRequested, tasks]);

  // ─── Execute a single wave ───────────────────────────────

  const executeWave = useCallback(async (
    batchId: string,
    plan: ExecutionPlan,
    waveIndex: number
  ) => {
    const batch = plan.batches[waveIndex];
    if (!batch || batch.tasks.length === 0) return;

    // Filter to tasks that are still pending (skip already completed/in_progress)
    const pendingInWave = batch.tasks.filter(t => {
      const current = tasks.find(ct => ct.id === t.id);
      return current && current.status === 'pending';
    });

    if (pendingInWave.length === 0) {
      log.debug(`[BatchExecutor] Wave ${waveIndex}: all tasks already done, skipping`);
      return;
    }

    // Safety check (locks & rate limits)
    const safetyResults = await performBatchSafetyCheck(pendingInWave, tasks, {
      checkDependencies: false, // DAG already handles this
      checkRateLimits: true,
      checkLocks: true,
      allowPartialBatch: true,
    });

    const safeTasks = pendingInWave.filter((_t, i) => safetyResults[i]?.safe);
    const unsafeTasks = pendingInWave.filter((_t, i) => !safetyResults[i]?.safe);

    if (unsafeTasks.length > 0) {
      log.warn(`[BatchExecutor] Wave ${waveIndex}: ${unsafeTasks.length} tasks blocked by safety check`);
    }

    if (safeTasks.length === 0) {
      log.warn(`[BatchExecutor] Wave ${waveIndex}: no safe tasks, skipping`);
      return;
    }

    // Distribute AI providers
    const activeAIs = getActiveProviders();
    const distributed = distributeAIsEvenly(safeTasks, activeAIs, 'load-balanced', tasks);

    // Move tasks to in_progress with batch metadata
    await Promise.all(
      distributed.map(async (distTask, index) => {
        const original = safeTasks.find(t => t.id === distTask.id);
        if (!original) return;

        const existingMeta = typeof original.metadata === 'object' ? original.metadata : {};

        await updateTask(original.id, {
          assignedTo: (distTask as any).assignedTo as AIProvider,
          metadata: {
            ...existingMeta,
            _batchId: batchId,
            _batchWave: waveIndex,
            _batchIndex: index,
            _batchSize: safeTasks.length,
            _batchTotalWaves: plan.batches.length,
            _isParallelExecution: safeTasks.length > 1,
            _smartRunStartedAt: new Date().toISOString(),
            _safetyCheckPassed: true,
          },
        });

        await moveTask(original.id, 'in_progress');
        batchTaskIdsRef.current.add(original.id);
      })
    );

    log.debug(`[BatchExecutor] Wave ${waveIndex}: started ${safeTasks.length} tasks`);
  }, [tasks, moveTask, updateTask]);

  // ─── Finish batch ────────────────────────────────────────

  const finishBatch = useCallback(() => {
    setProgress(prev => ({ ...prev, isRunning: false, runningCount: 0 }));
    batchPlanRef.current = null;
    currentBatchIdRef.current = null;
    batchTaskIdsRef.current.clear();
  }, []);

  // ─── Start batch execution ───────────────────────────────

  const startBatch = useCallback(async (mode: BatchMode) => {
    if (progress.isRunning) {
      log.warn('[BatchExecutor] Batch already running');
      return;
    }

    const batchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    log.debug(`[BatchExecutor] Starting batch: ${batchId}, mode: ${mode}`);

    let targetTasks: KanbanTask[];

    if (mode === 'retry') {
      // Retry: reset blocked/error tasks to pending, then create plan
      const errorTasks = tasks.filter(
        t => t.status === 'blocked' || (t.error && t.status !== 'completed')
      );
      if (errorTasks.length === 0) {
        log.debug('[BatchExecutor] No error tasks to retry');
        return;
      }

      // Classify and filter retryable
      const retryable = errorTasks.filter(t => {
        const recovery = getRecoveryStrategy(t);
        return recovery.action === 'retry' || recovery.action === 'reset';
      });

      if (retryable.length === 0) {
        log.debug('[BatchExecutor] No retryable tasks (all need manual intervention)');
        return;
      }

      // Reset retryable tasks to pending
      for (const task of retryable) {
        clearExecutingTask(task.id);
        const currentRetry = ((task.metadata as any)?._retryCount || 0);
        await updateTask(task.id, {
          status: 'pending' as KanbanStatus,
          progress: 0,
          error: undefined,
          result: undefined,
          metadata: {
            ...(typeof task.metadata === 'object' ? task.metadata : {}),
            _autoExecuteAttempted: false,
            _retryCount: currentRetry + 1,
            _needsReview: false,
          },
        });
        // Also clear error on backend
        try {
          await fetch(`/api/tasks/${task.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'pending', error: null, progress: 0, result: null }),
          });
        } catch {
          // Continue anyway
        }
      }

      targetTasks = retryable;
    } else {
      targetTasks = tasks;
    }

    // Build execution plan
    const plan = createExecutionPlan(targetTasks);

    if (plan.batches.length === 0) {
      log.debug('[BatchExecutor] No tasks to execute');
      return;
    }

    // For 'parallel' mode: only parallelizable tasks
    if (mode === 'parallel') {
      for (const batch of plan.batches) {
        batch.tasks = batch.tasks.filter(t => {
          const meta = t.metadata as Record<string, unknown> | undefined;
          const execSeq = meta?.executionSequence as { canRunParallel?: boolean } | undefined;
          return execSeq?.canRunParallel !== false;
        });
      }
      // Remove empty batches
      plan.batches = plan.batches.filter(b => b.tasks.length > 0);
      if (plan.batches.length === 0) {
        log.debug('[BatchExecutor] No parallelizable tasks');
        return;
      }
    }

    // Store plan
    batchPlanRef.current = plan;
    currentBatchIdRef.current = batchId;
    batchTaskIdsRef.current.clear();

    const totalTasks = plan.batches.reduce((sum, b) => sum + b.tasks.length, 0);

    setProgress({
      isRunning: true,
      mode,
      batchId,
      currentWave: 0,
      totalWaves: plan.batches.length,
      totalTasks,
      completedCount: 0,
      runningCount: 0,
      failedCount: 0,
      cancelRequested: false,
    });

    // Execute first wave
    await executeWave(batchId, plan, 0);

    log.debug(`[BatchExecutor] Batch ${batchId} started: ${totalTasks} tasks in ${plan.batches.length} waves`);
  }, [progress.isRunning, tasks, executeWave, updateTask]);

  // ─── Cancel batch ────────────────────────────────────────

  const cancelBatch = useCallback(() => {
    if (!progress.isRunning) return;
    log.debug(`[BatchExecutor] Cancelling batch: ${progress.batchId}`);
    setProgress(prev => ({ ...prev, cancelRequested: true, isRunning: false }));
    batchPlanRef.current = null;
    currentBatchIdRef.current = null;
    // Don't clear batchTaskIdsRef - running tasks will finish naturally
  }, [progress.isRunning, progress.batchId]);

  return {
    progress,
    analysis,
    startBatch,
    cancelBatch,
  };
}
