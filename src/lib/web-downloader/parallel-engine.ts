/**
import { Download, Link } from 'lucide-react';

 * Web Downloader Parallel Processing Engine
 *
 * 초고속 병렬 처리 시스템:
 * - 50개 동시 다운로드 워커
 * - 병렬 마이그레이션 패치
 * - 병렬 검증 (이미지/링크/스타일/애니메이션)
 */

export interface ParallelConfig {
  maxConcurrency: number; // 최대 동시 작업 수 (기본: 50)
  downloadWorkers: number; // 다운로드 워커 수 (기본: 20)
  migrationWorkers: number; // 마이그레이션 워커 수 (기본: 15)
  verificationWorkers: number; // 검증 워커 수 (기본: 15)
  retryAttempts: number; // 재시도 횟수
  timeoutMs: number; // 작업 타임아웃
}

export interface TaskResult<T = unknown> {
  taskId: string;
  success: boolean;
  data?: T;
  error?: string;
  duration: number;
}

export interface DownloadTask {
  url: string;
  localPath: string;
  type: 'html' | 'css' | 'js' | 'image' | 'font' | 'other';
  priority: number;
}

export interface MigrationTask {
  filePath: string;
  type: 'link-fix' | 'css-patch' | 'js-transform' | 'html-optimize';
  config: Record<string, unknown>;
}

export interface VerificationTask {
  filePath: string;
  checkType: 'image' | 'link' | 'style' | 'animation' | 'resource';
  baseUrl: string;
}

export interface VerificationResult {
  checkType: string;
  passed: boolean;
  issues: Array<{
    type: string;
    message: string;
    location?: string;
    severity: 'error' | 'warning' | 'info';
  }>;
}

export interface PipelineProgress {
  phase: 'download' | 'migration' | 'verification' | 'complete';
  total: number;
  completed: number;
  failed: number;
  inProgress: number;
  estimatedTimeMs: number;
  throughput: number; // tasks per second
}

// Default configuration for ULTRA-HIGH SPEED parallelism
export const DEFAULT_PARALLEL_CONFIG: ParallelConfig = {
  maxConcurrency: 100, // 50 → 100 (2x)
  downloadWorkers: 50, // 20 → 50 (2.5x)
  migrationWorkers: 30, // 15 → 30 (2x)
  verificationWorkers: 30, // 15 → 30 (2x)
  retryAttempts: 3,
  timeoutMs: 30000,
};

// HIGH SPEED preset for most use cases
export const HIGH_SPEED_CONFIG: ParallelConfig = {
  maxConcurrency: 150,
  downloadWorkers: 80,
  migrationWorkers: 40,
  verificationWorkers: 40,
  retryAttempts: 2,
  timeoutMs: 20000,
};

// EXTREME preset for fast networks
export const EXTREME_SPEED_CONFIG: ParallelConfig = {
  maxConcurrency: 200,
  downloadWorkers: 100,
  migrationWorkers: 50,
  verificationWorkers: 50,
  retryAttempts: 2,
  timeoutMs: 15000,
};

/**
 * Generic parallel task executor with worker pool
 */
export class ParallelExecutor<TTask, TResult> {
  private queue: Array<{
    task: TTask;
    resolve: (result: TaskResult<TResult>) => void;
  }> = [];
  private activeWorkers = 0;
  private completedCount = 0;
  private failedCount = 0;
  private startTime = 0;
  private workerFn: (task: TTask) => Promise<TResult>;
  private maxWorkers: number;
  private retryAttempts: number;
  private timeoutMs: number;

  constructor(
    workerFn: (task: TTask) => Promise<TResult>,
    maxWorkers: number,
    retryAttempts: number = 3,
    timeoutMs: number = 30000
  ) {
    this.workerFn = workerFn;
    this.maxWorkers = maxWorkers;
    this.retryAttempts = retryAttempts;
    this.timeoutMs = timeoutMs;
  }

  async execute(tasks: TTask[]): Promise<TaskResult<TResult>[]> {
    this.startTime = Date.now();
    this.completedCount = 0;
    this.failedCount = 0;

    const results: TaskResult<TResult>[] = [];
    const promises: Promise<void>[] = [];

    for (const task of tasks) {
      const promise = new Promise<void>((resolve) => {
        this.queue.push({
          task,
          resolve: (result) => {
            results.push(result);
            resolve();
          },
        });
      });
      promises.push(promise);
      this.processQueue();
    }

    await Promise.all(promises);
    return results;
  }

  private async processQueue(): Promise<void> {
    if (this.activeWorkers >= this.maxWorkers || this.queue.length === 0) {
      return;
    }

    const item = this.queue.shift();
    if (!item) return;

    this.activeWorkers++;
    const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const startTime = Date.now();

    try {
      const result = await this.executeWithRetry(item.task);
      this.completedCount++;
      item.resolve({
        taskId,
        success: true,
        data: result,
        duration: Date.now() - startTime,
      });
    } catch (error) {
      this.failedCount++;
      item.resolve({
        taskId,
        success: false,
        error: error instanceof Error ? error.message : String(error),
        duration: Date.now() - startTime,
      });
    } finally {
      this.activeWorkers--;
      this.processQueue();
    }
  }

  private async executeWithRetry(task: TTask): Promise<TResult> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.retryAttempts; attempt++) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('Task timeout')), this.timeoutMs);
        });

        const resultPromise = this.workerFn(task);
        return await Promise.race([resultPromise, timeoutPromise]);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        // Exponential backoff
        await new Promise((resolve) => setTimeout(resolve, Math.pow(2, attempt) * 100));
      }
    }

    throw lastError || new Error('Max retries exceeded');
  }

  getProgress(): {
    completed: number;
    failed: number;
    pending: number;
    active: number;
    throughput: number;
  } {
    const elapsed = (Date.now() - this.startTime) / 1000;
    return {
      completed: this.completedCount,
      failed: this.failedCount,
      pending: this.queue.length,
      active: this.activeWorkers,
      throughput: elapsed > 0 ? this.completedCount / elapsed : 0,
    };
  }
}

/**
 * Parallel Download Engine
 * 50개 동시 다운로드 지원
 */
export class ParallelDownloadEngine {
  private executor: ParallelExecutor<DownloadTask, { path: string; size: number }>;
  private config: ParallelConfig;
  private downloadFn: (url: string, localPath: string) => Promise<{ size: number }>;

  constructor(
    config: ParallelConfig = DEFAULT_PARALLEL_CONFIG,
    downloadFn: (url: string, localPath: string) => Promise<{ size: number }>
  ) {
    this.config = config;
    this.downloadFn = downloadFn;
    this.executor = new ParallelExecutor(
      async (task) => {
        const result = await this.downloadFn(task.url, task.localPath);
        return { path: task.localPath, size: result.size };
      },
      config.downloadWorkers,
      config.retryAttempts,
      config.timeoutMs
    );
  }

  async downloadAll(tasks: DownloadTask[]): Promise<{
    results: TaskResult<{ path: string; size: number }>[];
    stats: {
      total: number;
      successful: number;
      failed: number;
      totalBytes: number;
      duration: number;
      throughput: number;
    };
  }> {
    // Sort by priority (higher priority first)
    const sortedTasks = [...tasks].sort((a, b) => b.priority - a.priority);

    const startTime = Date.now();
    const results = await this.executor.execute(sortedTasks);
    const duration = Date.now() - startTime;

    const successful = results.filter((r) => r.success);
    const totalBytes = successful.reduce((sum, r) => sum + (r.data?.size || 0), 0);

    return {
      results,
      stats: {
        total: tasks.length,
        successful: successful.length,
        failed: results.length - successful.length,
        totalBytes,
        duration,
        throughput: tasks.length / (duration / 1000),
      },
    };
  }

  getProgress() {
    return this.executor.getProgress();
  }
}

/**
 * Parallel Migration Engine
 * 링크 수정, CSS 패치, JS 변환 병렬 처리
 */
export class ParallelMigrationEngine {
  private executor: ParallelExecutor<MigrationTask, { modified: boolean; changes: number }>;
  private config: ParallelConfig;
  private migrationFn: (task: MigrationTask) => Promise<{ modified: boolean; changes: number }>;

  constructor(
    config: ParallelConfig = DEFAULT_PARALLEL_CONFIG,
    migrationFn: (task: MigrationTask) => Promise<{ modified: boolean; changes: number }>
  ) {
    this.config = config;
    this.migrationFn = migrationFn;
    this.executor = new ParallelExecutor(
      migrationFn,
      config.migrationWorkers,
      config.retryAttempts,
      config.timeoutMs
    );
  }

  async migrateAll(tasks: MigrationTask[]): Promise<{
    results: TaskResult<{ modified: boolean; changes: number }>[];
    stats: {
      total: number;
      modified: number;
      unchanged: number;
      failed: number;
      totalChanges: number;
      duration: number;
    };
  }> {
    const startTime = Date.now();
    const results = await this.executor.execute(tasks);
    const duration = Date.now() - startTime;

    const successful = results.filter((r) => r.success);
    const modified = successful.filter((r) => r.data?.modified);
    const totalChanges = successful.reduce((sum, r) => sum + (r.data?.changes || 0), 0);

    return {
      results,
      stats: {
        total: tasks.length,
        modified: modified.length,
        unchanged: successful.length - modified.length,
        failed: results.length - successful.length,
        totalChanges,
        duration,
      },
    };
  }

  getProgress() {
    return this.executor.getProgress();
  }
}

/**
 * Parallel Verification Engine
 * 이미지, 링크, 스타일, 애니메이션 병렬 검증
 */
export class ParallelVerificationEngine {
  private executor: ParallelExecutor<VerificationTask, VerificationResult>;
  private config: ParallelConfig;
  private verifyFn: (task: VerificationTask) => Promise<VerificationResult>;

  constructor(
    config: ParallelConfig = DEFAULT_PARALLEL_CONFIG,
    verifyFn: (task: VerificationTask) => Promise<VerificationResult>
  ) {
    this.config = config;
    this.verifyFn = verifyFn;
    this.executor = new ParallelExecutor(
      verifyFn,
      config.verificationWorkers,
      config.retryAttempts,
      config.timeoutMs
    );
  }

  async verifyAll(tasks: VerificationTask[]): Promise<{
    results: TaskResult<VerificationResult>[];
    summary: {
      total: number;
      passed: number;
      failed: number;
      errors: number;
      warnings: number;
      byType: Record<string, { passed: number; failed: number }>;
      duration: number;
    };
  }> {
    const startTime = Date.now();
    const results = await this.executor.execute(tasks);
    const duration = Date.now() - startTime;

    const successful = results.filter((r) => r.success);
    const passed = successful.filter((r) => r.data?.passed);

    let errors = 0;
    let warnings = 0;
    const byType: Record<string, { passed: number; failed: number }> = {};

    for (const result of successful) {
      if (!result.data) continue;

      const type = result.data.checkType;
      if (!byType[type]) {
        byType[type] = { passed: 0, failed: 0 };
      }

      if (result.data.passed) {
        byType[type].passed++;
      } else {
        byType[type].failed++;
      }

      for (const issue of result.data.issues) {
        if (issue.severity === 'error') errors++;
        else if (issue.severity === 'warning') warnings++;
      }
    }

    return {
      results,
      summary: {
        total: tasks.length,
        passed: passed.length,
        failed: successful.length - passed.length,
        errors,
        warnings,
        byType,
        duration,
      },
    };
  }

  getProgress() {
    return this.executor.getProgress();
  }
}

/**
 * Unified Pipeline - 다운로드 → 마이그레이션 → 검증 통합 파이프라인
 */
export class UnifiedPipeline {
  private downloadEngine: ParallelDownloadEngine | null = null;
  private migrationEngine: ParallelMigrationEngine | null = null;
  private verificationEngine: ParallelVerificationEngine | null = null;
  private currentPhase: 'idle' | 'download' | 'migration' | 'verification' | 'complete' = 'idle';
  private progressCallbacks: Array<(progress: PipelineProgress) => void> = [];
  private config: ParallelConfig;

  constructor(config: ParallelConfig = DEFAULT_PARALLEL_CONFIG) {
    this.config = config;
  }

  onProgress(callback: (progress: PipelineProgress) => void) {
    this.progressCallbacks.push(callback);
    return () => {
      const idx = this.progressCallbacks.indexOf(callback);
      if (idx !== -1) this.progressCallbacks.splice(idx, 1);
    };
  }

  private emitProgress(progress: PipelineProgress) {
    for (const cb of this.progressCallbacks) {
      try {
        cb(progress);
      } catch {
        // [NCO Fix] Silently ignore callback errors to prevent pipeline interruption
      }
    }
  }

  async runPipeline(options: {
    downloadTasks: DownloadTask[];
    downloadFn: (url: string, path: string) => Promise<{ size: number }>;
    migrationTasks: MigrationTask[];
    migrationFn: (task: MigrationTask) => Promise<{ modified: boolean; changes: number }>;
    verificationTasks: VerificationTask[];
    verifyFn: (task: VerificationTask) => Promise<VerificationResult>;
    parallel?: boolean; // Run all phases in parallel where possible
  }): Promise<{
    download: Awaited<ReturnType<ParallelDownloadEngine['downloadAll']>>;
    migration: Awaited<ReturnType<ParallelMigrationEngine['migrateAll']>>;
    verification: Awaited<ReturnType<ParallelVerificationEngine['verifyAll']>>;
    totalDuration: number;
  }> {
    const startTime = Date.now();

    // Phase 1: Download
    this.currentPhase = 'download';
    this.downloadEngine = new ParallelDownloadEngine(this.config, options.downloadFn);

    const downloadResult = await this.downloadEngine.downloadAll(options.downloadTasks);

    this.emitProgress({
      phase: 'download',
      total: options.downloadTasks.length,
      completed: downloadResult.stats.successful,
      failed: downloadResult.stats.failed,
      inProgress: 0,
      estimatedTimeMs: 0,
      throughput: downloadResult.stats.throughput,
    });

    // Phase 2: Migration
    this.currentPhase = 'migration';
    this.migrationEngine = new ParallelMigrationEngine(this.config, options.migrationFn);

    const migrationResult = await this.migrationEngine.migrateAll(options.migrationTasks);

    this.emitProgress({
      phase: 'migration',
      total: options.migrationTasks.length,
      completed: migrationResult.stats.modified + migrationResult.stats.unchanged,
      failed: migrationResult.stats.failed,
      inProgress: 0,
      estimatedTimeMs: 0,
      throughput: options.migrationTasks.length / (migrationResult.stats.duration / 1000),
    });

    // Phase 3: Verification
    this.currentPhase = 'verification';
    this.verificationEngine = new ParallelVerificationEngine(this.config, options.verifyFn);

    const verificationResult = await this.verificationEngine.verifyAll(options.verificationTasks);

    this.emitProgress({
      phase: 'verification',
      total: options.verificationTasks.length,
      completed: verificationResult.summary.passed + verificationResult.summary.failed,
      failed: verificationResult.summary.errors,
      inProgress: 0,
      estimatedTimeMs: 0,
      throughput: options.verificationTasks.length / (verificationResult.summary.duration / 1000),
    });

    this.currentPhase = 'complete';
    const totalDuration = Date.now() - startTime;

    this.emitProgress({
      phase: 'complete',
      total:
        options.downloadTasks.length +
        options.migrationTasks.length +
        options.verificationTasks.length,
      completed:
        downloadResult.stats.successful +
        migrationResult.stats.modified +
        verificationResult.summary.passed,
      failed:
        downloadResult.stats.failed +
        migrationResult.stats.failed +
        verificationResult.summary.errors,
      inProgress: 0,
      estimatedTimeMs: 0,
      throughput:
        (options.downloadTasks.length +
          options.migrationTasks.length +
          options.verificationTasks.length) /
        (totalDuration / 1000),
    });

    return {
      download: downloadResult,
      migration: migrationResult,
      verification: verificationResult,
      totalDuration,
    };
  }

  getCurrentPhase() {
    return this.currentPhase;
  }
}

/**
 * Batch Processor - 대량 작업 일괄 처리
 */
export class BatchProcessor {
  private config: ParallelConfig;

  constructor(config: ParallelConfig = DEFAULT_PARALLEL_CONFIG) {
    this.config = config;
  }

  /**
   * URL 목록에서 병렬로 다운로드 작업 생성
   */
  createDownloadTasks(urls: string[], saveDir: string, baseUrl: string): DownloadTask[] {
    return urls.map((url, index) => {
      const urlObj = new URL(url);
      const ext = urlObj.pathname.split('.').pop()?.toLowerCase() || '';

      let type: DownloadTask['type'] = 'other';
      let priority = 1;
      let localPath = '';

      if (ext === 'html' || ext === 'htm' || urlObj.pathname.endsWith('/')) {
        type = 'html';
        priority = 10; // Highest priority for HTML
        const path = urlObj.pathname.replace(/\/$/, '') || 'index';
        localPath = `${path}/index.html`.replace(/^\//, '');
      } else if (ext === 'css') {
        type = 'css';
        priority = 8;
        localPath = `css/${urlObj.pathname.split('/').pop()}`;
      } else if (ext === 'js') {
        type = 'js';
        priority = 7;
        localPath = `js/${urlObj.pathname.split('/').pop()}`;
      } else if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'ico'].includes(ext)) {
        type = 'image';
        priority = 5;
        localPath = `images/${urlObj.pathname.split('/').pop()}`;
      } else if (['woff', 'woff2', 'ttf', 'otf', 'eot'].includes(ext)) {
        type = 'font';
        priority = 6;
        localPath = `fonts/${urlObj.pathname.split('/').pop()}`;
      } else {
        localPath = `assets/${urlObj.pathname.split('/').pop() || `file-${index}`}`;
      }

      return {
        url,
        localPath: `${saveDir}/${localPath}`,
        type,
        priority,
      };
    });
  }

  /**
   * HTML 파일들에서 병렬 마이그레이션 작업 생성
   */
  createMigrationTasks(htmlFiles: string[], baseUrl: string): MigrationTask[] {
    const tasks: MigrationTask[] = [];

    for (const filePath of htmlFiles) {
      // Link fix task
      tasks.push({
        filePath,
        type: 'link-fix',
        config: { baseUrl },
      });

      // CSS patch task
      tasks.push({
        filePath,
        type: 'css-patch',
        config: { baseUrl },
      });

      // JS transform task
      tasks.push({
        filePath,
        type: 'js-transform',
        config: { baseUrl },
      });

      // HTML optimize task
      tasks.push({
        filePath,
        type: 'html-optimize',
        config: { baseUrl },
      });
    }

    return tasks;
  }

  /**
   * 파일들에서 병렬 검증 작업 생성
   */
  createVerificationTasks(files: string[], baseUrl: string): VerificationTask[] {
    const tasks: VerificationTask[] = [];
    const checkTypes: VerificationTask['checkType'][] = [
      'image',
      'link',
      'style',
      'animation',
      'resource',
    ];

    for (const filePath of files) {
      for (const checkType of checkTypes) {
        tasks.push({
          filePath,
          checkType,
          baseUrl,
        });
      }
    }

    return tasks;
  }
}

// Export default instance
export const parallelEngine = {
  config: DEFAULT_PARALLEL_CONFIG,
  highSpeedConfig: HIGH_SPEED_CONFIG,
  extremeConfig: EXTREME_SPEED_CONFIG,
  ParallelExecutor,
  ParallelDownloadEngine,
  ParallelMigrationEngine,
  ParallelVerificationEngine,
  UnifiedPipeline,
  BatchProcessor,
};

export default parallelEngine;
