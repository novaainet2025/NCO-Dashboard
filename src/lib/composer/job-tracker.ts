/**
import { Check, Store } from 'lucide-react';

 * Job Tracker - Track all active jobs and provide real-time updates
 *
 * Features:
 * - Track all jobs in the system
 * - Real-time progress updates
 * - Job completion callbacks
 * - Failure handling and recovery
 * - Queue management
 * - Statistics and monitoring
 */

import {
  Job,
  JobStatus,
  QueueConfig,
  QueueStats,
  calculatePriorityScore,
  DEFAULT_QUEUE_CONFIG,
} from './queue-config';
import { JobConsumer, JobResult } from './job-consumer';

/**
 * Job queue entry
 */
interface QueueEntry {
  job: Job;
  enqueuedAt: number;
  priorityScore: number;
}

/**
 * Job tracker event types
 */
export type JobTrackerEvent =
  | { type: 'job-added'; job: Job }
  | { type: 'job-started'; job: Job }
  | { type: 'job-progress'; job: Job; progress: number; message?: string }
  | { type: 'job-completed'; job: Job; result: any }
  | { type: 'job-failed'; job: Job; error: Error }
  | { type: 'job-cancelled'; job: Job }
  | { type: 'job-retrying'; job: Job; attempt: number }
  | { type: 'queue-empty' }
  | { type: 'queue-full' };

/**
 * Job tracker event listener
 */
export type JobTrackerEventListener = (event: JobTrackerEvent) => void;

/**
 * Job filter options
 */
export interface JobFilter {
  status?: JobStatus[];
  operation?: string[];
  agentId?: string;
  priority?: number[];
  hasErrors?: boolean;
}

/**
 * Job Tracker class
 */
export class JobTracker {
  private config: QueueConfig;
  private consumer: JobConsumer;

  // Job storage
  private jobs: Map<string, Job>;
  private queue: QueueEntry[];
  private runningJobs: Set<string>;
  private completedJobs: Set<string>;
  private failedJobs: Set<string>;

  // Event listeners
  private listeners: Set<JobTrackerEventListener>;

  // Statistics
  private stats: QueueStats;
  private executionTimes: number[];
  private waitTimes: number[];

  // Processing state
  private isProcessing: boolean;
  private processingInterval?: number;

  constructor(config: Partial<QueueConfig> = {}) {
    this.config = {
      ...DEFAULT_QUEUE_CONFIG,
      ...config,
    };
    this.consumer = new JobConsumer(this.config);

    this.jobs = new Map();
    this.queue = [];
    this.runningJobs = new Set();
    this.completedJobs = new Set();
    this.failedJobs = new Set();

    this.listeners = new Set();

    this.stats = this.initializeStats();
    this.executionTimes = [];
    this.waitTimes = [];

    this.isProcessing = false;
  }

  /**
   * Initialize statistics
   */
  private initializeStats(): QueueStats {
    return {
      totalJobs: 0,
      pendingJobs: 0,
      queuedJobs: 0,
      runningJobs: 0,
      completedJobs: 0,
      failedJobs: 0,
      cancelledJobs: 0,
      avgExecutionTime: 0,
      avgWaitTime: 0,
      throughput: 0,
      memoryUsage: 0,
      cpuUsage: 0,
    };
  }

  /**
   * Add a job to the tracker
   */
  addJob(job: Job): void {
    // Validate queue size
    if (this.queue.length >= this.config.maxQueueSize) {
      this.emit({ type: 'queue-full' });
      throw new Error('Queue is full');
    }

    // Store job
    this.jobs.set(job.metadata.id, job);

    // Add to queue
    const priorityScore = calculatePriorityScore(job.metadata);
    const entry: QueueEntry = {
      job,
      enqueuedAt: Date.now(),
      priorityScore,
    };

    this.queue.push(entry);

    // Sort queue by priority
    this.sortQueue();

    // Update status
    job.metadata.status = JobStatus.QUEUED;

    // Update stats
    this.stats.totalJobs++;
    this.stats.queuedJobs++;
    this.stats.pendingJobs++;

    this.emit({ type: 'job-added', job });

    this.log('info', `Job ${job.metadata.id} added to queue (priority: ${priorityScore.toFixed(2)})`);

    // Start processing if not already running
    if (!this.isProcessing) {
      this.startProcessing();
    }
  }

  /**
   * Add multiple jobs to the tracker
   */
  addJobs(jobs: Job[]): void {
    for (const job of jobs) {
      this.addJob(job);
    }
  }

  /**
   * Start processing the queue
   */
  startProcessing(): void {
    if (this.isProcessing) {
      return;
    }

    this.isProcessing = true;
    this.log('info', 'Started processing queue');

    // Process jobs continuously
    this.processNext();
  }

  /**
   * Stop processing the queue
   */
  stopProcessing(): void {
    this.isProcessing = false;

    if (this.processingInterval) {
      clearTimeout(this.processingInterval);
      this.processingInterval = undefined;
    }

    this.log('info', 'Stopped processing queue');
  }

  /**
   * Process the next job in the queue
   */
  private async processNext(): Promise<void> {
    if (!this.isProcessing) {
      return;
    }

    // Check if we can run more jobs
    if (this.consumer.isBusy()) {
      // Wait and try again
      this.processingInterval = window.setTimeout(() => this.processNext(), 100);
      return;
    }

    // Get next job from queue
    const entry = this.getNextJob();

    if (!entry) {
      // Queue is empty
      if (this.runningJobs.size === 0) {
        this.emit({ type: 'queue-empty' });
        this.stopProcessing();
      } else {
        // Wait for running jobs to complete
        this.processingInterval = window.setTimeout(() => this.processNext(), 100);
      }
      return;
    }

    const { job, enqueuedAt } = entry;

    // Calculate wait time
    const waitTime = Date.now() - enqueuedAt;
    this.waitTimes.push(waitTime);

    // Update stats
    this.stats.queuedJobs--;
    this.stats.runningJobs++;
    this.runningJobs.add(job.metadata.id);

    // Emit start event
    this.emit({ type: 'job-started', job });

    // Setup progress callback
    const originalOnProgress = job.onProgress;
    job.onProgress = (progress: number, message?: string) => {
      this.emit({ type: 'job-progress', job, progress, message });
      if (originalOnProgress) {
        originalOnProgress(progress, message);
      }
    };

    // Execute job
    this.consumer.execute(job).then((result) => {
      this.handleJobResult(job, result);
    }).catch((error) => {
      this.handleJobError(job, error);
    });

    // Apply throttling
    if (this.config.enableThrottling) {
      await this.sleep(this.config.throttleDelay);
    }

    // Process next job
    this.processNext();
  }

  /**
   * Get the next job from the queue
   */
  private getNextJob(): QueueEntry | null {
    // Check dependencies
    for (let i = 0; i < this.queue.length; i++) {
      const entry = this.queue[i];
      const job = entry.job;

      // Check if all dependencies are completed
      const dependenciesMet = job.metadata.dependencies.every(depId => {
        const depJob = this.jobs.get(depId);
        return depJob && depJob.metadata.status === JobStatus.COMPLETED;
      });

      if (dependenciesMet) {
        // Remove from queue and return
        this.queue.splice(i, 1);
        return entry;
      }
    }

    return null;
  }

  /**
   * Sort queue by priority
   */
  private sortQueue(): void {
    this.queue.sort((a, b) => {
      // Higher priority score comes first
      return b.priorityScore - a.priorityScore;
    });
  }

  /**
   * Handle job result
   */
  private handleJobResult(job: Job, result: JobResult): void {
    // Update running jobs
    this.runningJobs.delete(job.metadata.id);
    this.stats.runningJobs--;

    if (result.success) {
      // Mark as completed
      this.completedJobs.add(job.metadata.id);
      this.stats.completedJobs++;
      this.stats.pendingJobs--;

      // Track execution time
      this.executionTimes.push(result.duration);

      this.emit({ type: 'job-completed', job, result: result.result });

      this.log('info', `Job ${job.metadata.id} completed in ${result.duration}ms`);

      // Process dependent jobs
      this.processDependents(job);
    } else {
      // Check if retrying
      if (job.metadata.status === JobStatus.RETRYING) {
        // Re-add to queue
        this.addJob(job);
        this.emit({ type: 'job-retrying', job, attempt: job.metadata.attempts });
      } else {
        // Mark as failed
        this.failedJobs.add(job.metadata.id);
        this.stats.failedJobs++;
        this.stats.pendingJobs--;

        this.emit({ type: 'job-failed', job, error: result.error! });

        this.log('error', `Job ${job.metadata.id} failed: ${result.error?.message}`);
      }
    }

    // Update statistics
    this.updateStatistics();
  }

  /**
   * Handle job error
   */
  private handleJobError(job: Job, error: Error): void {
    this.runningJobs.delete(job.metadata.id);
    this.stats.runningJobs--;

    this.failedJobs.add(job.metadata.id);
    this.stats.failedJobs++;
    this.stats.pendingJobs--;

    job.metadata.status = JobStatus.FAILED;
    job.metadata.error = error;

    this.emit({ type: 'job-failed', job, error });

    this.log('error', `Job ${job.metadata.id} error: ${error.message}`);

    this.updateStatistics();
  }

  /**
   * Process dependent jobs
   */
  private processDependents(job: Job): void {
    for (const dependentId of job.metadata.dependents) {
      const dependent = this.jobs.get(dependentId);
      if (dependent) {
        // Check if all dependencies are now met
        const allDependenciesMet = dependent.metadata.dependencies.every(depId => {
          const depJob = this.jobs.get(depId);
          return depJob && depJob.metadata.status === JobStatus.COMPLETED;
        });

        if (allDependenciesMet) {
          this.log('debug', `Job ${dependentId} dependencies met, ready to run`);
        }
      }
    }
  }

  /**
   * Cancel a job
   */
  cancelJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);

    if (!job) {
      return false;
    }

    // Check if job is running
    if (this.runningJobs.has(jobId)) {
      // Cancel in consumer
      const cancelled = this.consumer.cancel(jobId);

      if (cancelled) {
        this.runningJobs.delete(jobId);
        this.stats.runningJobs--;
        this.stats.cancelledJobs++;
        this.stats.pendingJobs--;

        this.emit({ type: 'job-cancelled', job });
      }

      return cancelled;
    }

    // Remove from queue
    const index = this.queue.findIndex(entry => entry.job.metadata.id === jobId);
    if (index !== -1) {
      this.queue.splice(index, 1);
      job.metadata.status = JobStatus.CANCELLED;

      this.stats.queuedJobs--;
      this.stats.cancelledJobs++;
      this.stats.pendingJobs--;

      this.emit({ type: 'job-cancelled', job });

      return true;
    }

    return false;
  }

  /**
   * Cancel all jobs
   */
  cancelAllJobs(): number {
    let cancelled = 0;

    // Cancel running jobs
    for (const jobId of this.runningJobs) {
      if (this.cancelJob(jobId)) {
        cancelled++;
      }
    }

    // Cancel queued jobs
    const queuedJobs = [...this.queue];
    for (const entry of queuedJobs) {
      if (this.cancelJob(entry.job.metadata.id)) {
        cancelled++;
      }
    }

    return cancelled;
  }

  /**
   * Get a job by ID
   */
  getJob(jobId: string): Job | undefined {
    return this.jobs.get(jobId);
  }

  /**
   * Get all jobs
   */
  getAllJobs(): Job[] {
    return Array.from(this.jobs.values());
  }

  /**
   * Get jobs by filter
   */
  getJobsByFilter(filter: JobFilter): Job[] {
    let jobs = this.getAllJobs();

    if (filter.status) {
      jobs = jobs.filter(job => filter.status!.includes(job.metadata.status));
    }

    if (filter.operation) {
      jobs = jobs.filter(job => filter.operation!.includes(job.payload.operation));
    }

    if (filter.agentId) {
      jobs = jobs.filter(job => job.metadata.agentId === filter.agentId);
    }

    if (filter.priority) {
      jobs = jobs.filter(job => filter.priority!.includes(job.metadata.priority));
    }

    if (filter.hasErrors !== undefined) {
      jobs = jobs.filter(job => (job.metadata.error !== undefined) === filter.hasErrors);
    }

    return jobs;
  }

  /**
   * Get queue statistics
   */
  getStats(): QueueStats {
    return { ...this.stats };
  }

  /**
   * Update statistics
   */
  private updateStatistics(): void {
    // Calculate average execution time
    if (this.executionTimes.length > 0) {
      const sum = this.executionTimes.reduce((a, b) => a + b, 0);
      this.stats.avgExecutionTime = sum / this.executionTimes.length;

      // Keep only last 100 times
      if (this.executionTimes.length > 100) {
        this.executionTimes = this.executionTimes.slice(-100);
      }
    }

    // Calculate average wait time
    if (this.waitTimes.length > 0) {
      const sum = this.waitTimes.reduce((a, b) => a + b, 0);
      this.stats.avgWaitTime = sum / this.waitTimes.length;

      // Keep only last 100 times
      if (this.waitTimes.length > 100) {
        this.waitTimes = this.waitTimes.slice(-100);
      }
    }

    // Calculate throughput (jobs per second)
    if (this.stats.completedJobs > 0 && this.executionTimes.length > 0) {
      this.stats.throughput = 1000 / this.stats.avgExecutionTime;
    }

    // Get memory usage
    if (performance && (performance as any).memory) {
      const memory = (performance as any).memory;
      this.stats.memoryUsage = memory.usedJSHeapSize / (1024 * 1024); // Convert to MB
    }
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.stats = this.initializeStats();
    this.executionTimes = [];
    this.waitTimes = [];
  }

  /**
   * Clear completed jobs
   */
  clearCompletedJobs(): number {
    let cleared = 0;

    for (const jobId of this.completedJobs) {
      this.jobs.delete(jobId);
      cleared++;
    }

    this.completedJobs.clear();

    return cleared;
  }

  /**
   * Clear failed jobs
   */
  clearFailedJobs(): number {
    let cleared = 0;

    for (const jobId of this.failedJobs) {
      this.jobs.delete(jobId);
      cleared++;
    }

    this.failedJobs.clear();

    return cleared;
  }

  /**
   * Add event listener
   */
  addEventListener(listener: JobTrackerEventListener): void {
    this.listeners.add(listener);
  }

  /**
   * Remove event listener
   */
  removeEventListener(listener: JobTrackerEventListener): void {
    this.listeners.delete(listener);
  }

  /**
   * Emit event to all listeners
   */
  private emit(event: JobTrackerEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        this.log('error', `Event listener error: ${error}`);
      }
    }
  }

  /**
   * Get configuration
   */
  getConfig(): QueueConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<QueueConfig>): void {
    this.config = {
      ...this.config,
      ...config,
    };
    this.consumer.updateConfig(config);
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Log a message
   */
  private log(level: 'error' | 'warn' | 'info' | 'debug', message: string): void {
    if (!this.config.debug) return;

    const levels = ['none', 'error', 'warn', 'info', 'debug'];
    const configLevel = levels.indexOf(this.config.logLevel);
    const messageLevel = levels.indexOf(level);

    if (messageLevel <= configLevel) {
      console[level](`[JobTracker] ${message}`);
    }
  }

  /**
   * Dispose resources
   */
  dispose(): void {
    this.stopProcessing();
    this.cancelAllJobs();
    this.listeners.clear();
    this.jobs.clear();
    this.queue = [];
    this.runningJobs.clear();
    this.completedJobs.clear();
    this.failedJobs.clear();
  }
}

/**
 * Create a job tracker instance
 */
export function createJobTracker(config?: Partial<QueueConfig>): JobTracker {
  return new JobTracker(config);
}

/**
 * Helper: Create a tracker with React-friendly event hooks
 */
export function createTrackerWithHooks(
  config?: Partial<QueueConfig>
): {
  tracker: JobTracker;
  onJobAdded: (callback: (job: Job) => void) => () => void;
  onJobStarted: (callback: (job: Job) => void) => () => void;
  onJobProgress: (callback: (job: Job, progress: number, message?: string) => void) => () => void;
  onJobCompleted: (callback: (job: Job, result: any) => void) => () => void;
  onJobFailed: (callback: (job: Job, error: Error) => void) => () => void;
} {
  const tracker = new JobTracker(config);

  const createHook = <T extends JobTrackerEvent>(
    eventType: T['type'],
    callback: (event: T) => void
  ) => {
    const listener: JobTrackerEventListener = (event) => {
      if (event.type === eventType) {
        callback(event as T);
      }
    };

    tracker.addEventListener(listener);

    return () => tracker.removeEventListener(listener);
  };

  return {
    tracker,
    onJobAdded: (callback) => createHook('job-added', (e) => callback((e as any).job)),
    onJobStarted: (callback) => createHook('job-started', (e) => callback((e as any).job)),
    onJobProgress: (callback) => createHook('job-progress', (e) => callback((e as any).job, (e as any).progress, (e as any).message)),
    onJobCompleted: (callback) => createHook('job-completed', (e) => callback((e as any).job, (e as any).result)),
    onJobFailed: (callback) => createHook('job-failed', (e) => callback((e as any).job, (e as any).error)),
  };
}
