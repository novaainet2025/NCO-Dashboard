/**
 * NCO Parallel Executor
 *
 * 병렬 실행 엔진 구현
 *
 * @module plugin-system/plugins/parallel-optimizer/executor
 * @version 1.0.0
 */

import type {
  IParallelExecutor,
  ParallelTask,
  ParallelTaskResult,
  ParallelExecutionOptions,
  ParallelExecutionResult,
  ParallelExecutorStatus,
  ParallelProgress,
  ParallelExecutorEvent,
  IConcurrencyManager,
} from './types';

import { pluginLogger } from '../../logger';
// ============================================================================
// Event Emitter
// ============================================================================

type EventHandler = (event: ParallelExecutorEvent) => void;
type ProgressHandler = (progress: ParallelProgress) => void;

class ParallelEventEmitter {
  private handlers = new Set<EventHandler>();
  private progressHandlers = new Set<ProgressHandler>();

  on(handler: EventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  onProgress(handler: ProgressHandler): () => void {
    this.progressHandlers.add(handler);
    return () => this.progressHandlers.delete(handler);
  }

  emit(event: ParallelExecutorEvent): void {
    for (const handler of this.handlers) {
      try {
        handler(event);
      } catch (error) {
        pluginLogger.error('Event handler error:', error);
      }
    }

    // Progress 이벤트는 별도 핸들러에도 전달
    if (event.type === 'progress') {
      for (const handler of this.progressHandlers) {
        try {
          handler(event.progress);
        } catch (error) {
          pluginLogger.error('Progress handler error:', error);
        }
      }
    }
  }
}

// ============================================================================
// Semaphore (Concurrency Limiter)
// ============================================================================

class Semaphore implements IConcurrencyManager {
  private current = 0;
  private max: number;
  private queue: Array<() => void> = [];

  constructor(max: number) {
    this.max = max;
  }

  async acquire(): Promise<() => void> {
    if (this.current < this.max) {
      this.current++;
      return () => this.release();
    }

    return new Promise((resolve) => {
      this.queue.push(() => {
        this.current++;
        resolve(() => this.release());
      });
    });
  }

  private release(): void {
    this.current--;
    const next = this.queue.shift();
    if (next) {
      next();
    }
  }

  getActiveCount(): number {
    return this.current;
  }

  getAvailableCount(): number {
    return this.max - this.current;
  }

  setMaxConcurrency(max: number): void {
    this.max = max;
    // 대기 중인 작업 처리
    while (this.current < this.max && this.queue.length > 0) {
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

// ============================================================================
// Parallel Executor Implementation
// ============================================================================

const DEFAULT_OPTIONS: ParallelExecutionOptions = {
  mode: 'concurrent',
  maxConcurrency: 5,
  batchSize: 3,
  batchDelay: 100,
  timeout: 300000, // 5분
  continueOnError: true,
  aggregationStrategy: 'all',
};

/**
 * 병렬 실행기
 */
export class ParallelExecutor implements IParallelExecutor {
  private events = new ParallelEventEmitter();
  private semaphore: Semaphore;
  private abortController: AbortController | null = null;
  private isRunning = false;
  private pendingTasks: ParallelTask[] = [];
  private runningTasks = new Map<string, ParallelTask>();
  private completedResults: ParallelTaskResult[] = [];
  private failedResults: ParallelTaskResult[] = [];

  constructor(maxConcurrency: number = 5) {
    this.semaphore = new Semaphore(maxConcurrency);
  }

  /**
   * 병렬 실행
   */
  async execute(
    tasks: ParallelTask[],
    options?: Partial<ParallelExecutionOptions>
  ): Promise<ParallelExecutionResult> {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    const startTime = Date.now();

    this.reset();
    this.isRunning = true;
    this.abortController = new AbortController();
    this.pendingTasks = [...tasks];

    // 세마포어 동시성 설정
    this.semaphore.setMaxConcurrency(opts.maxConcurrency);

    this.events.emit({ type: 'execution:start', tasks });

    try {
      // 모드별 실행
      switch (opts.mode) {
        case 'concurrent':
          await this.executeConcurrent(tasks, opts);
          break;
        case 'batch':
          await this.executeBatch(tasks, opts);
          break;
        case 'priority':
          await this.executePriority(tasks, opts);
          break;
        case 'adaptive':
          await this.executeAdaptive(tasks, opts);
          break;
      }
    } catch (error) {
      if (!opts.continueOnError) {
        throw error;
      }
    }

    this.isRunning = false;
    const endTime = Date.now();

    const result: ParallelExecutionResult = {
      success: this.failedResults.length === 0,
      results: [...this.completedResults, ...this.failedResults],
      successCount: this.completedResults.length,
      failureCount: this.failedResults.length,
      totalExecutionTime: endTime - startTime,
      aggregatedResult: this.aggregateResults(opts.aggregationStrategy!),
      metadata: {
        mode: opts.mode,
        maxConcurrency: opts.maxConcurrency,
        startedAt: new Date(startTime).toISOString(),
        completedAt: new Date(endTime).toISOString(),
      },
    };

    this.events.emit({ type: 'execution:complete', result });

    return result;
  }

  /**
   * 실행 취소
   */
  async cancel(): Promise<void> {
    if (this.abortController) {
      this.abortController.abort();
    }
    this.isRunning = false;
    this.pendingTasks = [];
    this.runningTasks.clear();
  }

  /**
   * 현재 상태
   */
  getStatus(): ParallelExecutorStatus {
    return {
      isRunning: this.isRunning,
      pendingCount: this.pendingTasks.length,
      runningCount: this.runningTasks.size,
      completedCount: this.completedResults.length,
      failedCount: this.failedResults.length,
    };
  }

  /**
   * 진행 상황 구독
   */
  onProgress(handler: (progress: ParallelProgress) => void): () => void {
    return this.events.onProgress(handler);
  }

  /**
   * 이벤트 구독
   */
  onEvent(handler: (event: ParallelExecutorEvent) => void): () => void {
    return this.events.on(handler);
  }

  // ============================================================================
  // Private: Execution Modes
  // ============================================================================

  private async executeConcurrent(
    tasks: ParallelTask[],
    opts: ParallelExecutionOptions
  ): Promise<void> {
    const promises = tasks.map((task) => this.executeTask(task, opts));
    await Promise.allSettled(promises);
  }

  private async executeBatch(
    tasks: ParallelTask[],
    opts: ParallelExecutionOptions
  ): Promise<void> {
    const batchSize = opts.batchSize || 3;
    const delay = opts.batchDelay || 100;

    for (let i = 0; i < tasks.length; i += batchSize) {
      if (this.abortController?.signal.aborted) break;

      const batch = tasks.slice(i, i + batchSize);
      const promises = batch.map((task) => this.executeTask(task, opts));
      await Promise.allSettled(promises);

      // 배치 간 딜레이
      if (i + batchSize < tasks.length) {
        await this.delay(delay);
      }
    }
  }

  private async executePriority(
    tasks: ParallelTask[],
    opts: ParallelExecutionOptions
  ): Promise<void> {
    // 우선순위 내림차순 정렬
    const sorted = [...tasks].sort((a, b) => b.priority - a.priority);
    await this.executeConcurrent(sorted, opts);
  }

  private async executeAdaptive(
    tasks: ParallelTask[],
    opts: ParallelExecutionOptions
  ): Promise<void> {
    // 적응형: 성공률에 따라 동시성 조절
    let currentConcurrency = opts.maxConcurrency;
    const minConcurrency = 2;

    for (const task of tasks) {
      if (this.abortController?.signal.aborted) break;

      await this.executeTask(task, opts);

      // 실패율이 높으면 동시성 감소
      const total = this.completedResults.length + this.failedResults.length;
      if (total > 0 && total % 5 === 0) {
        const failureRate = this.failedResults.length / total;
        if (failureRate > 0.3 && currentConcurrency > minConcurrency) {
          currentConcurrency--;
          this.semaphore.setMaxConcurrency(currentConcurrency);
        } else if (failureRate < 0.1 && currentConcurrency < opts.maxConcurrency) {
          currentConcurrency++;
          this.semaphore.setMaxConcurrency(currentConcurrency);
        }
      }
    }
  }

  // ============================================================================
  // Private: Task Execution
  // ============================================================================

  private async executeTask(
    task: ParallelTask,
    opts: ParallelExecutionOptions
  ): Promise<ParallelTaskResult> {
    // 의존성 확인
    if (task.dependencies && task.dependencies.length > 0) {
      await this.waitForDependencies(task.dependencies);
    }

    // 세마포어 획득
    const release = await this.semaphore.acquire();

    try {
      this.pendingTasks = this.pendingTasks.filter((t) => t.id !== task.id);
      this.runningTasks.set(task.id, task);

      this.events.emit({ type: 'task:start', task });
      this.emitProgress();

      const startTime = Date.now();
      const maxRetries = task.retries || 0;
      let lastError: string | undefined;
      let retryCount = 0;

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (this.abortController?.signal.aborted) {
          throw new Error('Execution cancelled');
        }

        try {
          // 실제 실행 (여기서는 시뮬레이션)
          const response = await this.simulateExecution(task, opts);

          const result: ParallelTaskResult = {
            taskId: task.id,
            success: true,
            response,
            executionTime: Date.now() - startTime,
            provider: task.provider,
            startedAt: new Date(startTime).toISOString(),
            completedAt: new Date().toISOString(),
            retryCount,
          };

          this.completedResults.push(result);
          this.events.emit({ type: 'task:complete', result });

          return result;
        } catch (error) {
          lastError = error instanceof Error ? error.message : 'Unknown error';
          retryCount = attempt;

          if (attempt < maxRetries) {
            this.events.emit({
              type: 'task:retry',
              taskId: task.id,
              retryCount: attempt + 1,
            });
            await this.delay(Math.pow(2, attempt) * 1000); // Exponential backoff
          }
        }
      }

      // 모든 재시도 실패
      const failedResult: ParallelTaskResult = {
        taskId: task.id,
        success: false,
        error: lastError,
        executionTime: Date.now() - startTime,
        provider: task.provider,
        startedAt: new Date(startTime).toISOString(),
        completedAt: new Date().toISOString(),
        retryCount,
      };

      this.failedResults.push(failedResult);
      this.events.emit({
        type: 'task:error',
        taskId: task.id,
        error: lastError || 'Unknown error',
      });

      return failedResult;
    } finally {
      this.runningTasks.delete(task.id);
      release();
      this.emitProgress();
    }
  }

  private async simulateExecution(
    task: ParallelTask,
    opts: ParallelExecutionOptions
  ): Promise<string> {
    // 실제 구현에서는 CLI 어댑터를 통해 AI 실행
    // 여기서는 시뮬레이션
    const timeout = task.timeout || opts.timeout || 30000;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        // 시뮬레이션: 90% 성공률
        if (Math.random() > 0.1) {
          resolve(`Response from ${task.provider} for task ${task.id}`);
        } else {
          reject(new Error(`Simulated failure for task ${task.id}`));
        }
      }, Math.random() * 1000 + 100); // 100-1100ms

      // 타임아웃 설정
      setTimeout(() => {
        clearTimeout(timer);
        reject(new Error('Task timeout'));
      }, timeout);
    });
  }

  private async waitForDependencies(depIds: string[]): Promise<void> {
    const completed = new Set(this.completedResults.map((r) => r.taskId));

    for (const depId of depIds) {
      while (!completed.has(depId) && !this.failedResults.some((r) => r.taskId === depId)) {
        if (this.abortController?.signal.aborted) {
          throw new Error('Execution cancelled while waiting for dependencies');
        }
        await this.delay(100);
        // 완료 목록 업데이트
        this.completedResults.forEach((r) => completed.add(r.taskId));
      }
    }
  }

  // ============================================================================
  // Private: Utilities
  // ============================================================================

  private reset(): void {
    this.pendingTasks = [];
    this.runningTasks.clear();
    this.completedResults = [];
    this.failedResults = [];
    this.abortController = null;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private emitProgress(): void {
    const total =
      this.pendingTasks.length +
      this.runningTasks.size +
      this.completedResults.length +
      this.failedResults.length;

    const completed = this.completedResults.length + this.failedResults.length;

    const progress: ParallelProgress = {
      total,
      completed,
      percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
      runningTasks: Array.from(this.runningTasks.keys()),
    };

    this.events.emit({ type: 'progress', progress });
  }

  private aggregateResults(strategy: string): string | undefined {
    if (this.completedResults.length === 0) {
      return undefined;
    }

    switch (strategy) {
      case 'first':
        return this.completedResults[0]?.response;

      case 'all':
        return this.completedResults
          .map((r) => `[${r.provider}]: ${r.response}`)
          .join('\n\n');

      case 'best':
        // 가장 짧은 실행 시간의 결과
        const best = this.completedResults.reduce((a, b) =>
          a.executionTime < b.executionTime ? a : b
        );
        return best.response;

      case 'consensus':
        // 간단한 합의: 가장 흔한 응답 (실제로는 더 복잡한 로직 필요)
        return this.completedResults[0]?.response;

      case 'merge':
        return this.completedResults.map((r) => r.response).join('\n');

      default:
        return this.completedResults.map((r) => r.response).join('\n\n');
    }
  }
}

// ============================================================================
// Singleton
// ============================================================================

let executorInstance: ParallelExecutor | null = null;

export function getParallelExecutor(maxConcurrency?: number): ParallelExecutor {
  if (!executorInstance) {
    executorInstance = new ParallelExecutor(maxConcurrency);
  }
  return executorInstance;
}

export function resetParallelExecutor(): void {
  executorInstance = null;
}
