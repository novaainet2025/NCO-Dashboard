/**
import { Check } from 'lucide-react';

 * Job Consumer - Process composer jobs
 *
 * Features:
 * - Execute jobs from queue
 * - Call AI agents for code generation
 * - Handle streaming responses
 * - Report progress updates
 * - Error handling and retries
 * - Cancel support
 */

import {
  Job,
  JobStatus,
  QueueConfig,
  calculateRetryDelay,
  isRetryableError,
  getMaxRetries,
  DEFAULT_QUEUE_CONFIG,
} from './queue-config';
import { StreamHandler } from '../ai/stream-handler';
import { Result, APIError } from '../types/result';
import { JobResult as OperationResult } from '../../types/nco-types';

/**
 * Job execution result data types
 */
export interface FileOperationData {
  path: string;
  content?: string;
  operation: 'create' | 'update' | 'delete';
  metadata?: AIResponseMetadata;
}

export interface AnalysisData {
  path: string;
  analysis: string;
  metadata?: AIResponseMetadata;
}

export interface RefactorData {
  path: string;
  content: string;
  operation: 'refactor';
  metadata?: AIResponseMetadata;
}

export interface DocumentationData {
  path: string;
  documentation: string;
  metadata?: AIResponseMetadata;
}

export interface TestResultData {
  path: string;
  results: string;
  metadata?: AIResponseMetadata;
}

/**
 * AI response metadata
 */
export interface AIResponseMetadata {
  model?: string;
  tokens?: number;
  duration?: number;
}

/**
 * Union type for all possible job result data
 */
export type JobResultData =
  | FileOperationData
  | AnalysisData
  | RefactorData
  | DocumentationData
  | TestResultData;

/**
 * Job execution result
 */
export interface JobResult {
  jobId: string;
  success: boolean;
  result?: OperationResult;
  error?: Error;
  duration: number; // milliseconds
  attempts: number;
}

/**
 * Job execution context
 */
export interface JobExecutionContext {
  job: Job;
  config: QueueConfig;
  abortController: AbortController;
  startTime: number;
  lastProgressUpdate: number;
}

/**
 * Job context data
 */
export interface JobContextData {
  files?: string[];
  dependencies?: string[];
  requirements?: string[];
  constraints?: string[];
  [key: string]: unknown;
}

/**
 * AI Agent request interface
 */
export interface AIAgentRequest {
  operation: string;
  targetPath: string;
  prompt: string;
  context?: JobContextData;
  content?: string;
  currentContent?: string;
}

/**
 * AI Agent stream data
 */
export interface AIAgentStreamData {
  content?: string;
  type?: string;
  [key: string]: unknown;
}

/**
 * AI Agent response interface
 */
export interface AIAgentResponse {
  content: string;
  metadata?: AIResponseMetadata;
}

/**
 * Job Consumer class
 */
export class JobConsumer {
  private config: QueueConfig;
  private activeJobs: Map<string, JobExecutionContext>;
  private agentEndpoint: string;

  constructor(config: Partial<QueueConfig> = {}, agentEndpoint: string = '/api/ai/generate') {
    this.config = {
      ...DEFAULT_QUEUE_CONFIG,
      ...config,
    };
    this.activeJobs = new Map();
    this.agentEndpoint = agentEndpoint;
  }

  /**
   * Execute a job
   */
  async execute(job: Job): Promise<JobResult> {
    const startTime = Date.now();
    const context: JobExecutionContext = {
      job,
      config: this.config,
      abortController: new AbortController(),
      startTime,
      lastProgressUpdate: startTime,
    };

    this.activeJobs.set(job.metadata.id, context);

    try {
      // Update job status
      job.metadata.status = JobStatus.RUNNING;
      job.metadata.startedAt = startTime;
      job.metadata.attempts++;

      // Call start callback
      if (job.onStart) {
        await job.onStart();
      }

      // Execute the job
      const result = await this.executeJob(context);

      // Update job status
      job.metadata.status = JobStatus.COMPLETED;
      job.metadata.completedAt = Date.now();
      job.metadata.result = result;
      job.metadata.progress = 100;

      // Call complete callback
      if (job.onComplete) {
        job.onComplete(result);
      }

      const duration = Date.now() - startTime;
      this.log('info', `Job ${job.metadata.id} completed in ${duration}ms`);

      return {
        jobId: job.metadata.id,
        success: true,
        result,
        duration,
        attempts: job.metadata.attempts,
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));

      // Update job status
      job.metadata.status = JobStatus.FAILED;
      job.metadata.completedAt = Date.now();
      job.metadata.error = err;
      job.metadata.lastError = err.message;

      // Check if we should retry
      const shouldRetry = await this.shouldRetryJob(job, err);

      if (shouldRetry) {
        job.metadata.status = JobStatus.RETRYING;
        this.log('warn', `Job ${job.metadata.id} will be retried (attempt ${job.metadata.attempts})`);
      } else {
        // Call error callback
        if (job.onError) {
          job.onError(err);
        }
      }

      const duration = Date.now() - startTime;
      this.log('error', `Job ${job.metadata.id} failed: ${err.message}`);

      return {
        jobId: job.metadata.id,
        success: false,
        error: err,
        duration,
        attempts: job.metadata.attempts,
      };
    } finally {
      this.activeJobs.delete(job.metadata.id);
    }
  }

  /**
   * Execute the actual job logic
   */
  private async executeJob(context: JobExecutionContext): Promise<OperationResult> {
    const { job } = context;

    switch (job.payload.operation) {
      case 'create_file':
        return await this.executeCreateFile(context);

      case 'update_file':
        return await this.executeUpdateFile(context);

      case 'delete_file':
        return await this.executeDeleteFile(context);

      case 'analyze_code':
        return await this.executeAnalyzeCode(context);

      case 'refactor_code':
        return await this.executeRefactorCode(context);

      case 'generate_docs':
        return await this.executeGenerateDocs(context);

      case 'run_tests':
        return await this.executeRunTests(context);

      default:
        throw new Error(`Unknown operation: ${job.payload.operation}`);
    }
  }

  /**
   * Execute file creation job
   */
  private async executeCreateFile(context: JobExecutionContext): Promise<OperationResult> {
    const { job, abortController } = context;

    // If content is provided, use it directly
    if (job.payload.content) {
      this.updateProgress(context, 50, 'Writing file...');

      // Simulate file write
      await this.sleep(100);

      this.updateProgress(context, 100, 'File created');

      return {
        success: true,
        data: {
          path: job.payload.targetPath,
          content: job.payload.content,
          operation: 'create',
        }
      };
    }

    // Generate content using AI agent
    this.updateProgress(context, 10, 'Requesting AI agent...');

    const aiResponse = await this.callAIAgent(
      {
        operation: 'create_file',
        targetPath: job.payload.targetPath,
        prompt: job.payload.options?.userPrompt || `Create file: ${job.payload.targetPath}`,
        context: job.payload.context,
      },
      (progress) => {
        this.updateProgress(context, 10 + (progress * 0.8), 'Generating content...');
      },
      abortController
    );

    this.updateProgress(context, 95, 'Writing file...');

    // Simulate file write
    await this.sleep(100);

    this.updateProgress(context, 100, 'File created');

    return {
      success: true,
      data: {
        path: job.payload.targetPath,
        content: aiResponse.content,
        operation: 'create',
        metadata: aiResponse.metadata,
      }
    };
  }

  /**
   * Execute file update job
   */
  private async executeUpdateFile(context: JobExecutionContext): Promise<OperationResult> {
    const { job, abortController } = context;

    this.updateProgress(context, 10, 'Reading existing file...');

    // Simulate file read
    await this.sleep(100);

    this.updateProgress(context, 20, 'Requesting AI agent...');

    const aiResponse = await this.callAIAgent(
      {
        operation: 'update_file',
        targetPath: job.payload.targetPath,
        prompt: job.payload.options?.userPrompt || `Update file: ${job.payload.targetPath}`,
        context: job.payload.context,
        currentContent: job.payload.content,
      },
      (progress) => {
        this.updateProgress(context, 20 + (progress * 0.7), 'Generating updates...');
      },
      abortController
    );

    this.updateProgress(context, 95, 'Writing updated file...');

    // Simulate file write
    await this.sleep(100);

    this.updateProgress(context, 100, 'File updated');

    return {
      success: true,
      data: {
        path: job.payload.targetPath,
        content: aiResponse.content,
        operation: 'update',
        metadata: aiResponse.metadata,
      }
    };
  }

  /**
   * Execute file deletion job
   */
  private async executeDeleteFile(context: JobExecutionContext): Promise<OperationResult> {
    const { job } = context;

    this.updateProgress(context, 50, 'Deleting file...');

    // Simulate file delete
    await this.sleep(100);

    this.updateProgress(context, 100, 'File deleted');

    return {
      success: true,
      data: {
        path: job.payload.targetPath,
        operation: 'delete',
      }
    };
  }

  /**
   * Execute code analysis job
   */
  private async executeAnalyzeCode(context: JobExecutionContext): Promise<OperationResult> {
    const { job, abortController } = context;

    this.updateProgress(context, 10, 'Analyzing code...');

    const aiResponse = await this.callAIAgent(
      {
        operation: 'analyze_code',
        targetPath: job.payload.targetPath,
        prompt: job.payload.options?.userPrompt || `Analyze code: ${job.payload.targetPath}`,
        context: job.payload.context,
        content: job.payload.content,
      },
      (progress) => {
        this.updateProgress(context, 10 + (progress * 0.9), 'Analyzing...');
      },
      abortController
    );

    this.updateProgress(context, 100, 'Analysis complete');

    return {
      success: true,
      data: {
        path: job.payload.targetPath,
        analysis: aiResponse.content,
        metadata: aiResponse.metadata,
      }
    };
  }

  /**
   * Execute code refactoring job
   */
  private async executeRefactorCode(context: JobExecutionContext): Promise<OperationResult> {
    const { job, abortController } = context;

    this.updateProgress(context, 10, 'Refactoring code...');

    const aiResponse = await this.callAIAgent(
      {
        operation: 'refactor_code',
        targetPath: job.payload.targetPath,
        prompt: job.payload.options?.userPrompt || `Refactor code: ${job.payload.targetPath}`,
        context: job.payload.context,
        content: job.payload.content,
      },
      (progress) => {
        this.updateProgress(context, 10 + (progress * 0.9), 'Refactoring...');
      },
      abortController
    );

    this.updateProgress(context, 100, 'Refactoring complete');

    return {
      success: true,
      data: {
        path: job.payload.targetPath,
        content: aiResponse.content,
        operation: 'refactor',
        metadata: aiResponse.metadata,
      }
    };
  }

  /**
   * Execute documentation generation job
   */
  private async executeGenerateDocs(context: JobExecutionContext): Promise<OperationResult> {
    const { job, abortController } = context;

    this.updateProgress(context, 10, 'Generating documentation...');

    const aiResponse = await this.callAIAgent(
      {
        operation: 'generate_docs',
        targetPath: job.payload.targetPath,
        prompt: job.payload.options?.userPrompt || `Generate docs: ${job.payload.targetPath}`,
        context: job.payload.context,
        content: job.payload.content,
      },
      (progress) => {
        this.updateProgress(context, 10 + (progress * 0.9), 'Generating...');
      },
      abortController
    );

    this.updateProgress(context, 100, 'Documentation generated');

    return {
      success: true,
      data: {
        path: job.payload.targetPath,
        documentation: aiResponse.content,
        metadata: aiResponse.metadata,
      }
    };
  }

  /**
   * Execute test running job
   */
  private async executeRunTests(context: JobExecutionContext): Promise<OperationResult> {
    const { job, abortController } = context;

    this.updateProgress(context, 10, 'Running tests...');

    const aiResponse = await this.callAIAgent(
      {
        operation: 'run_tests',
        targetPath: job.payload.targetPath,
        prompt: job.payload.options?.userPrompt || `Run tests: ${job.payload.targetPath}`,
        context: job.payload.context,
      },
      (progress) => {
        this.updateProgress(context, 10 + (progress * 0.9), 'Running tests...');
      },
      abortController
    );

    this.updateProgress(context, 100, 'Tests complete');

    return {
      success: true,
      data: {
        path: job.payload.targetPath,
        results: aiResponse.content,
        metadata: aiResponse.metadata,
      }
    };
  }

  /**
   * Call AI agent for code generation
   */
  private async callAIAgent(
    request: AIAgentRequest,
    onProgress: (progress: number) => void,
    abortController: AbortController
  ): Promise<AIAgentResponse> {
    const startTime = Date.now();

    try {
      // Make API request to AI agent
      const response = await fetch(this.agentEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
        signal: abortController.signal,
      });

      if (!response.ok) {
        throw new APIError(
          `AI agent request failed: ${response.statusText}`,
          response.status
        );
      }

      // Handle streaming response
      let content = '';
      let lastProgress = 0;

      const streamHandler = new StreamHandler<AIAgentStreamData>({
        onData: (data: AIAgentStreamData) => {
          if (data.content) {
            content += data.content;
          }

          // Update progress based on content length
          // Assume ~1000 chars for complete response
          const estimatedProgress = Math.min(content.length / 1000, 0.95);
          if (estimatedProgress > lastProgress) {
            lastProgress = estimatedProgress;
            onProgress(estimatedProgress);
          }
        },
        onError: (error) => {
          this.log('error', `Stream error: ${error.message}`);
        },
        parseJSON: true,
      });

      await streamHandler.handle(response);

      // Final progress update
      onProgress(1.0);

      const duration = Date.now() - startTime;

      return {
        content,
        metadata: {
          duration,
          tokens: content.length / 4, // rough estimate
        },
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Job cancelled by user');
      }

      throw error;
    }
  }

  /**
   * Update job progress
   */
  private updateProgress(
    context: JobExecutionContext,
    progress: number,
    message?: string
  ): void {
    const { job } = context;
    const now = Date.now();

    // Throttle progress updates
    if (now - context.lastProgressUpdate < this.config.progressUpdateInterval) {
      return;
    }

    context.lastProgressUpdate = now;

    job.metadata.progress = Math.min(Math.max(progress, 0), 100);
    job.metadata.progressMessage = message;

    // Call progress callback
    if (job.onProgress) {
      job.onProgress(job.metadata.progress, message);
    }

    if (this.config.enableDetailedProgress) {
      this.log('debug', `Job ${job.metadata.id}: ${progress.toFixed(1)}% - ${message || 'Processing...'}`);
    }
  }

  /**
   * Check if job should be retried
   */
  private async shouldRetryJob(job: Job, error: Error): Promise<boolean> {
    const { retryPolicy } = this.config;

    // Get error code
    const errorCode = error instanceof APIError
      ? error.statusCode.toString()
      : 'UNKNOWN';

    // Check if error is retryable
    if (!isRetryableError(errorCode, retryPolicy)) {
      return false;
    }

    // Check max attempts
    const maxRetries = getMaxRetries(errorCode, retryPolicy.maxAttempts);
    if (job.metadata.attempts >= maxRetries) {
      this.log('warn', `Job ${job.metadata.id} exceeded max retry attempts (${maxRetries})`);
      return false;
    }

    // Calculate retry delay
    const delay = calculateRetryDelay(job.metadata.attempts, retryPolicy);
    this.log('info', `Job ${job.metadata.id} will retry in ${delay}ms`);

    // Wait before retry
    await this.sleep(delay);

    return true;
  }

  /**
   * Cancel a running job
   */
  cancel(jobId: string): boolean {
    const context = this.activeJobs.get(jobId);

    if (!context) {
      return false;
    }

    // Abort the request
    context.abortController.abort();

    // Update job status
    context.job.metadata.status = JobStatus.CANCELLED;
    context.job.metadata.completedAt = Date.now();

    // Call cancel callback
    if (context.job.onCancel) {
      context.job.onCancel();
    }

    this.activeJobs.delete(jobId);

    this.log('info', `Job ${jobId} cancelled`);

    return true;
  }

  /**
   * Get active job IDs
   */
  getActiveJobIds(): string[] {
    return Array.from(this.activeJobs.keys());
  }

  /**
   * Get active job count
   */
  getActiveJobCount(): number {
    return this.activeJobs.size;
  }

  /**
   * Check if consumer is busy
   */
  isBusy(): boolean {
    return this.activeJobs.size >= this.config.maxConcurrentJobs;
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
      console[level](`[JobConsumer] ${message}`);
    }
  }
}

/**
 * Create a job consumer instance
 */
export function createJobConsumer(
  config?: Partial<QueueConfig>,
  agentEndpoint?: string
): JobConsumer {
  return new JobConsumer(config, agentEndpoint);
}
