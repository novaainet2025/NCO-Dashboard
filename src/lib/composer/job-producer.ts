/**
import { Merge, Store } from 'lucide-react';

 * Job Producer - Create and manage composer jobs
 *
 * Features:
 * - Create individual jobs
 * - Batch job creation
 * - Job validation
 * - Dependency management
 * - Priority assignment
 * - Progress tracking setup
 */

import {
  Job,
  JobMetadata,
  JobPayload,
  JobOperation,
  JobPriority,
  JobStatus,
  QueueConfig,
  createJobId,
  estimateJobDuration,
  DEFAULT_QUEUE_CONFIG,
} from './queue-config';

/**
 * Job creation options
 */
export interface CreateJobOptions {
  priority?: JobPriority;
  agentId?: string;
  agentName?: string;
  dependencies?: string[];
  estimatedDuration?: number;
  metadata?: Record<string, any>;

  // Lifecycle callbacks
  onStart?: () => void | Promise<void>;
  onProgress?: (progress: number, message?: string) => void;
  onComplete?: (result: any) => void;
  onError?: (error: Error) => void;
  onCancel?: () => void;
}

/**
 * Batch job creation options
 */
export interface BatchJobOptions extends CreateJobOptions {
  maxConcurrent?: number;
  groupId?: string;
  executeInOrder?: boolean; // Create dependency chain
}

/**
 * Job template for common operations
 */
export interface JobTemplate {
  operation: JobOperation;
  priority?: JobPriority;
  estimatedDuration?: number;
  defaultOptions?: Record<string, any>;
}

/**
 * Job Producer class
 */
export class JobProducer {
  private config: QueueConfig;
  private jobTemplates: Map<string, JobTemplate>;
  private jobGroups: Map<string, string[]>; // groupId -> jobIds

  constructor(config: Partial<QueueConfig> = {}) {
    this.config = {
      ...DEFAULT_QUEUE_CONFIG,
      ...config,
    };
    this.jobTemplates = new Map();
    this.jobGroups = new Map();

    this.initializeDefaultTemplates();
  }

  /**
   * Initialize default job templates
   */
  private initializeDefaultTemplates(): void {
    // Create file template
    this.registerTemplate('create-file', {
      operation: JobOperation.CREATE_FILE,
      priority: JobPriority.NORMAL,
      estimatedDuration: 5000,
      defaultOptions: {
        overwrite: false,
        createDirectories: true,
      },
    });

    // Update file template
    this.registerTemplate('update-file', {
      operation: JobOperation.UPDATE_FILE,
      priority: JobPriority.NORMAL,
      estimatedDuration: 3000,
      defaultOptions: {
        backup: true,
      },
    });

    // Analyze code template
    this.registerTemplate('analyze-code', {
      operation: JobOperation.ANALYZE_CODE,
      priority: JobPriority.HIGH,
      estimatedDuration: 10000,
      defaultOptions: {
        includeMetrics: true,
        checkStyle: true,
      },
    });

    // Refactor code template
    this.registerTemplate('refactor-code', {
      operation: JobOperation.REFACTOR_CODE,
      priority: JobPriority.HIGH,
      estimatedDuration: 15000,
      defaultOptions: {
        preserveComments: true,
        formatCode: true,
      },
    });
  }

  /**
   * Register a custom job template
   */
  registerTemplate(name: string, template: JobTemplate): void {
    this.jobTemplates.set(name, template);
  }

  /**
   * Create a single job
   */
  createJob(
    operation: JobOperation,
    targetPath: string,
    content?: string,
    options: CreateJobOptions = {}
  ): Job {
    // Generate job ID
    const jobId = createJobId();

    // Get estimated duration
    const estimatedDuration = options.estimatedDuration ?? estimateJobDuration(operation);

    // Create job metadata
    const metadata: JobMetadata = {
      id: jobId,
      type: operation,
      priority: options.priority ?? JobPriority.NORMAL,
      status: JobStatus.PENDING,
      targetPath,
      operation: operation.toString(),
      agentId: options.agentId,
      agentName: options.agentName,
      createdAt: Date.now(),
      estimatedDuration,
      attempts: 0,
      progress: 0,
      dependencies: options.dependencies ?? [],
      dependents: [],
      metadata: options.metadata,
    };

    // Create job payload
    const payload: JobPayload = {
      operation,
      targetPath,
      content,
      options: {},
    };

    // Create job
    const job: Job = {
      metadata,
      payload,
      onStart: options.onStart,
      onProgress: options.onProgress,
      onComplete: options.onComplete,
      onError: options.onError,
      onCancel: options.onCancel,
    };

    this.logJob('Created', job);

    return job;
  }

  /**
   * Create a job from a template
   */
  createJobFromTemplate(
    templateName: string,
    targetPath: string,
    content?: string,
    options: CreateJobOptions = {}
  ): Job {
    const template = this.jobTemplates.get(templateName);

    if (!template) {
      throw new Error(`Job template '${templateName}' not found`);
    }

    // Merge template options with provided options
    const mergedOptions: CreateJobOptions = {
      ...options,
      priority: options.priority ?? template.priority,
      estimatedDuration: options.estimatedDuration ?? template.estimatedDuration,
    };

    return this.createJob(template.operation, targetPath, content, mergedOptions);
  }

  /**
   * Create multiple jobs in batch
   */
  createBatch(
    jobs: Array<{
      operation: JobOperation;
      targetPath: string;
      content?: string;
    }>,
    options: BatchJobOptions = {}
  ): Job[] {
    const createdJobs: Job[] = [];
    const groupId = options.groupId ?? createJobId();

    // Store group mapping
    this.jobGroups.set(groupId, []);

    let previousJobId: string | undefined;

    for (const jobSpec of jobs) {
      // Build dependencies
      const dependencies = options.dependencies ?? [];
      if (options.executeInOrder && previousJobId) {
        dependencies.push(previousJobId);
      }

      // Create job
      const job = this.createJob(
        jobSpec.operation,
        jobSpec.targetPath,
        jobSpec.content,
        {
          ...options,
          dependencies,
          metadata: {
            ...options.metadata,
            groupId,
          },
        }
      );

      createdJobs.push(job);

      // Track group membership
      this.jobGroups.get(groupId)?.push(job.metadata.id);

      // Update for next iteration
      previousJobId = job.metadata.id;
    }

    this.log('info', `Created batch of ${createdJobs.length} jobs (group: ${groupId})`);

    return createdJobs;
  }

  /**
   * Create jobs for multiple files in parallel
   */
  createParallelFileJobs(
    files: Array<{
      path: string;
      content?: string;
      operation?: JobOperation;
    }>,
    options: BatchJobOptions = {}
  ): Job[] {
    const jobSpecs = files.map(file => ({
      operation: file.operation ?? JobOperation.CREATE_FILE,
      targetPath: file.path,
      content: file.content,
    }));

    return this.createBatch(jobSpecs, {
      ...options,
      executeInOrder: false, // Parallel execution
    });
  }

  /**
   * Create jobs for multiple files in sequence
   */
  createSequentialFileJobs(
    files: Array<{
      path: string;
      content?: string;
      operation?: JobOperation;
    }>,
    options: BatchJobOptions = {}
  ): Job[] {
    const jobSpecs = files.map(file => ({
      operation: file.operation ?? JobOperation.CREATE_FILE,
      targetPath: file.path,
      content: file.content,
    }));

    return this.createBatch(jobSpecs, {
      ...options,
      executeInOrder: true, // Sequential execution
    });
  }

  /**
   * Create a dependency chain of jobs
   */
  createDependencyChain(
    jobSpecs: Array<{
      operation: JobOperation;
      targetPath: string;
      content?: string;
    }>,
    options: CreateJobOptions = {}
  ): Job[] {
    const jobs: Job[] = [];
    let previousJobId: string | undefined;

    for (const spec of jobSpecs) {
      const dependencies = previousJobId ? [previousJobId] : [];

      const job = this.createJob(
        spec.operation,
        spec.targetPath,
        spec.content,
        {
          ...options,
          dependencies,
        }
      );

      jobs.push(job);

      // Update dependent tracking
      if (previousJobId) {
        const previousJob = jobs.find(j => j.metadata.id === previousJobId);
        if (previousJob) {
          previousJob.metadata.dependents.push(job.metadata.id);
        }
      }

      previousJobId = job.metadata.id;
    }

    return jobs;
  }

  /**
   * Validate a job before queueing
   */
  validateJob(job: Job): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate target path
    if (!job.payload.targetPath || job.payload.targetPath.trim() === '') {
      errors.push('Target path is required');
    }

    // Validate operation
    if (!Object.values(JobOperation).includes(job.payload.operation)) {
      errors.push(`Invalid operation: ${job.payload.operation}`);
    }

    // Validate priority
    if (!Object.values(JobPriority).includes(job.metadata.priority)) {
      errors.push(`Invalid priority: ${job.metadata.priority}`);
    }

    // Validate dependencies
    for (const depId of job.metadata.dependencies) {
      if (!depId || depId.trim() === '') {
        errors.push('Invalid dependency ID');
      }
    }

    // Operation-specific validation
    if (job.payload.operation === JobOperation.CREATE_FILE ||
        job.payload.operation === JobOperation.UPDATE_FILE) {
      if (!job.payload.content) {
        errors.push('Content is required for file creation/update');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get jobs in a group
   */
  getJobGroup(groupId: string): string[] {
    return this.jobGroups.get(groupId) ?? [];
  }

  /**
   * Get all job groups
   */
  getAllJobGroups(): Map<string, string[]> {
    return new Map(this.jobGroups);
  }

  /**
   * Clear a job group
   */
  clearJobGroup(groupId: string): void {
    this.jobGroups.delete(groupId);
  }

  /**
   * Create a job for file generation with AI context
   */
  createAIFileJob(
    targetPath: string,
    userPrompt: string,
    context: {
      projectPath?: string;
      relatedFiles?: string[];
      additionalContext?: string;
    } = {},
    options: CreateJobOptions = {}
  ): Job {
    const job = this.createJob(
      JobOperation.CREATE_FILE,
      targetPath,
      undefined, // Content will be generated
      {
        ...options,
        priority: options.priority ?? JobPriority.HIGH,
        metadata: {
          ...options.metadata,
          aiGenerated: true,
          userPrompt,
        },
      }
    );

    // Add AI context to payload
    job.payload.context = context;
    job.payload.options = {
      ...job.payload.options,
      userPrompt,
    };

    return job;
  }

  /**
   * Create jobs for a project scaffold
   */
  createScaffoldJobs(
    projectPath: string,
    files: Array<{
      path: string;
      template?: string;
      content?: string;
    }>,
    options: BatchJobOptions = {}
  ): Job[] {
    const jobSpecs = files.map(file => ({
      operation: JobOperation.CREATE_FILE,
      targetPath: `${projectPath}/${file.path}`,
      content: file.content ?? '',
    }));

    return this.createBatch(jobSpecs, {
      ...options,
      priority: JobPriority.HIGH,
      executeInOrder: false,
      metadata: {
        ...options.metadata,
        scaffold: true,
        projectPath,
      },
    });
  }

  /**
   * Clone a job with new options
   */
  cloneJob(job: Job, overrides: Partial<CreateJobOptions> = {}): Job {
    return this.createJob(
      job.payload.operation,
      job.payload.targetPath,
      job.payload.content,
      {
        priority: overrides.priority ?? job.metadata.priority,
        agentId: overrides.agentId ?? job.metadata.agentId,
        agentName: overrides.agentName ?? job.metadata.agentName,
        dependencies: overrides.dependencies ?? [...job.metadata.dependencies],
        estimatedDuration: overrides.estimatedDuration ?? job.metadata.estimatedDuration,
        metadata: { ...job.metadata.metadata, ...overrides.metadata },
        onStart: overrides.onStart ?? job.onStart,
        onProgress: overrides.onProgress ?? job.onProgress,
        onComplete: overrides.onComplete ?? job.onComplete,
        onError: overrides.onError ?? job.onError,
        onCancel: overrides.onCancel ?? job.onCancel,
      }
    );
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
      console[level](`[JobProducer] ${message}`);
    }
  }

  /**
   * Log job creation
   */
  private logJob(action: string, job: Job): void {
    this.log('debug',
      `${action} job ${job.metadata.id}: ${job.payload.operation} -> ${job.payload.targetPath}`
    );
  }
}

/**
 * Create a job producer instance
 */
export function createJobProducer(config?: Partial<QueueConfig>): JobProducer {
  return new JobProducer(config);
}

/**
 * Helper: Create a simple file creation job
 */
export function createFileJob(
  path: string,
  content: string,
  priority: JobPriority = JobPriority.NORMAL
): Job {
  const producer = new JobProducer();
  return producer.createJob(JobOperation.CREATE_FILE, path, content, { priority });
}

/**
 * Helper: Create a simple file update job
 */
export function updateFileJob(
  path: string,
  content: string,
  priority: JobPriority = JobPriority.NORMAL
): Job {
  const producer = new JobProducer();
  return producer.createJob(JobOperation.UPDATE_FILE, path, content, { priority });
}

/**
 * Helper: Create multiple file jobs at once
 */
export function createMultipleFileJobs(
  files: Array<{ path: string; content: string }>,
  parallel: boolean = true
): Job[] {
  const producer = new JobProducer();

  if (parallel) {
    return producer.createParallelFileJobs(files);
  } else {
    return producer.createSequentialFileJobs(files);
  }
}
