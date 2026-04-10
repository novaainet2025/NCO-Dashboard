/**
import { Check, File, Workflow } from 'lucide-react';

 * Composer Module - Parallel File Generation System
 *
 * Browser-compatible job queue system for parallel file generation
 * using Web Workers and custom priority queue.
 *
 * Includes Task Planner (LangGraph) for intelligent orchestration.
 *
 * @module composer
 */

// Queue Configuration
export {
  type QueueConfig,
  type RetryPolicy,
  type JobMetadata,
  type JobPayload,
  type Job,
  type QueueStats,
  JobPriority,
  JobOperation,
  JobStatus,
  DEFAULT_QUEUE_CONFIG,
  PRIORITY_WEIGHTS,
  OPERATION_DURATIONS,
  ERROR_RETRY_LIMITS,
  createJobId,
  calculateRetryDelay,
  isRetryableError,
  getMaxRetries,
  estimateJobDuration,
  calculatePriorityScore,
  validateQueueConfig,
  mergeQueueConfig,
} from './queue-config';

// Job Producer
export {
  type CreateJobOptions,
  type BatchJobOptions,
  type JobTemplate,
  JobProducer,
  createJobProducer,
  createFileJob,
  updateFileJob,
  createMultipleFileJobs,
} from './job-producer';

// Job Consumer
export {
  type JobResult,
  type JobExecutionContext,
  type AIAgentResponse,
  JobConsumer,
  createJobConsumer,
} from './job-consumer';

// Job Tracker
export {
  type JobTrackerEvent,
  type JobTrackerEventListener,
  type JobFilter,
  JobTracker,
  createJobTracker,
  createTrackerWithHooks,
} from './job-tracker';

// ============================================================================
// TASK PLANNER (LangGraph) - TASK-P4-002
// ============================================================================

// Request Analysis
export {
  RequestAnalyzer,
  analyzeRequest,
  type RequestIntent,
  type RequestScope,
  type ConfidenceLevel,
  type TargetFile,
  type RequestMetadata,
  type AnalyzedRequest,
  type AnalyzerOptions,
} from './request-analyzer';

// File Planning
export {
  FilePlanner,
  createFilePlan,
  type FileOperation,
  type FileComplexity,
  type ExecutionStrategy,
  type FilePlanItem,
  type ExecutionPhase,
  type FilePlan,
  type FileDependency,
  type PlannerOptions,
} from './file-planner';

// Workflow Management
export {
  WorkflowStateMachine,
  WorkflowEngine,
  executeWorkflow,
  type WorkflowState,
  type WorkflowEvent,
  type WorkflowContext,
  type GeneratedFile,
  type ValidationResult,
  type ValidationError,
  type ValidationWarning,
  type AppliedFile,
  type WorkflowError,
  type StateTransition,
  type WorkflowConfig,
  type WorkflowResult,
} from './workflow';

// Agent Dispatch
export {
  AgentDispatcher,
  dispatchTasks,
  type AgentStatus,
  type AgentInfo,
  type AgentCapability,
  type DispatchTask,
  type DispatchStrategy,
  type DispatchOptions,
  type DispatchResult,
  type AgentStats,
} from './agent-dispatcher';

/**
 * Quick Start Example:
 *
 * ```typescript
 * import {
 *   createJobProducer,
 *   createJobTracker,
 *   JobPriority,
 *   JobOperation
 * } from '../composer';
 *
 * // Create producer and tracker
 * const producer = createJobProducer();
 * const tracker = createJobTracker({ maxConcurrentJobs: 4 });
 *
 * // Listen to events
 * tracker.addEventListener((event) => {
 *   // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.log('Job event:', event);
 * });
 *
 * // Create jobs
 * const job1 = producer.createJob(
 *   JobOperation.CREATE_FILE,
 *   '/src/components/Button.tsx',
 *   'export const Button = () => <button>Click me</button>',
 *   { priority: JobPriority.HIGH }
 * );
 *
 * const job2 = producer.createJob(
 *   JobOperation.CREATE_FILE,
 *   '/src/components/Input.tsx',
 *   'export const Input = () => <input />',
 *   { priority: JobPriority.NORMAL }
 * );
 *
 * // Add to tracker (starts processing automatically)
 * tracker.addJobs([job1, job2]);
 *
 * // Check progress
 * const stats = tracker.getStats();
 * // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.log('Jobs:', stats);
 * ```
 */
