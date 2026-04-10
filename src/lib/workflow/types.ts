/**
import { Kanban, Type, Workflow } from 'lucide-react';

 * NCO Dashboard Workflow Types
 *
 * 6개 페이지 통합 워크플로우 타입 정의
 * Plan, Kanban, Tasks, Monitoring 연결
 */

// Core Event Types for Workflow Automation
export type WorkflowEventType =
  // Discussion Events
  | 'DISCUSSION_STARTED'
  | 'DISCUSSION_ROUND_COMPLETED'
  | 'DISCUSSION_COMPLETED'
  // Plan Events
  | 'PLAN_CREATED'
  | 'PLAN_UPDATED'
  | 'PLAN_APPROVED'
  | 'PLAN_REJECTED'
  // Task Events
  | 'TASK_CREATED'
  | 'TASK_ASSIGNED'
  | 'TASK_STATUS_CHANGED'
  | 'TASK_COMPLETED'
  | 'TASK_FAILED'
  | 'TASK_BLOCKED'
  // Verification Events
  | 'VERIFICATION_STARTED'
  | 'VERIFICATION_PASSED'
  | 'VERIFICATION_FAILED'
  // Test Events
  | 'TEST_STARTED'
  | 'TEST_PASSED'
  | 'TEST_FAILED'
  // Review Events
  | 'REVIEW_REQUESTED'
  | 'REVIEW_COMPLETED'
  | 'REVIEW_REJECTED'
  // Kanban Events
  | 'KANBAN_CARD_CREATED'
  | 'KANBAN_CARD_MOVED'
  | 'KANBAN_CARD_COMPLETED'
  // System Events
  | 'WORKFLOW_ERROR'
  | 'WORKFLOW_RETRY'
  | 'WORKFLOW_COMPLETED'
  // Canonical WorkItem Events (New)
  | 'WORK_ITEM_CREATED'
  | 'WORK_ITEM_UPDATED'
  | 'WORK_ITEM_STATUS_CHANGED'
  | 'WORK_ITEM_LIFECYCLE_CHANGED'
  | 'WORK_ITEM_TRANSFORMED'
  | 'WORK_ITEM_DEPENDENCY_UPDATED'
  // Auto Task Events
  | 'AUTO_TASK_CREATED';

// Task Status Flow
export type TaskStatus =
  | 'pending'
  | 'in_progress'
  | 'verification'
  | 'testing'
  | 'review'
  | 'blocked'
  | 'completed'
  | 'failed';

// AI Provider Type
export type AIProvider =
  | 'claude-code'
  | 'gemini'
  | 'gemini-api'
  | 'codex'
  | 'aider'
  | 'opencode'
  | 'ollama'
  | 'copilot'
  | 'cursor-agent';

// Base Event Interface
export interface WorkflowEvent<T = unknown> {
  id: string;
  type: WorkflowEventType;
  timestamp: number;
  source: string;
  payload: T;
  metadata?: {
    workspaceId?: string;
    sessionId?: string;
    planId?: string;
    taskId?: string;
    aiProvider?: AIProvider;
    correlationId?: string;
    retryCount?: number;
    sourceEventId?: string;
    sourceType?: string;
  };
}

// Discussion Event Payloads
export interface DiscussionStartedPayload {
  sessionId: string;
  topic: string;
  participants: AIProvider[];
  rounds: number;
}

export interface DiscussionCompletedPayload {
  sessionId: string;
  topic: string;
  participants: AIProvider[];
  messages: Array<{
    speaker: AIProvider;
    content: string;
    round: number;
  }>;
  summary?: string;
  conclusions?: string[];
  suggestedPlan?: {
    title: string;
    phases: string[];
    tasks: string[];
  };
}

// Plan Event Payloads
export interface PlanCreatedPayload {
  planId: string;
  title: string;
  description: string;
  phases: Array<{
    name: string;
    tasks: string[];
  }>;
  assignedAIs: AIProvider[];
  sourceDiscussionId?: string;
}

export interface PlanApprovedPayload {
  planId: string;
  approvedBy: AIProvider | 'user';
  sourceDiscussionId?: string;
  tasksToCreate: Array<{
    title: string;
    description?: string;
    assignedTo: AIProvider;
    priority: 'low' | 'medium' | 'high' | 'critical';
    phase: string;
  }>;
}

// Task Event Payloads
export interface TaskCreatedPayload {
  taskId: string;
  title: string;
  description?: string;
  assignedTo: AIProvider;
  priority: 'low' | 'medium' | 'high' | 'critical';
  planId?: string;
  sourceDiscussionId?: string;
  dependencies?: string[];
}

export interface TaskCompletedPayload {
  taskId: string;
  result?: string;
  completedBy: AIProvider | 'system' | 'user';
  sourceDiscussionId?: string;
  planId?: string;
}

export interface TaskStatusChangedPayload {
  taskId: string;
  previousStatus: TaskStatus;
  newStatus: TaskStatus;
  reason?: string;
  updatedBy: AIProvider | 'system' | 'user';
}

export interface TaskFailedPayload {
  taskId: string;
  error: {
    type: 'verification' | 'test' | 'review' | 'execution' | 'timeout';
    message: string;
    details?: unknown;
  };
  retryCount: number;
  maxRetries: number;
  shouldEscalate: boolean;
}

// Verification Event Payloads
export interface VerificationPayload {
  taskId: string;
  type: 'lint' | 'typecheck' | 'build' | 'custom';
  passed: boolean;
  results?: {
    errors?: number;
    warnings?: number;
    details?: string[];
  };
}

// Test Event Payloads
export interface TestPayload {
  taskId: string;
  type: 'unit' | 'integration' | 'e2e' | 'backend';
  passed: boolean;
  results?: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    failures?: Array<{
      name: string;
      error: string;
    }>;
  };
}

// Review Event Payloads
export interface ReviewPayload {
  taskId: string;
  reviewerId: AIProvider | 'user';
  approved: boolean;
  comments?: string[];
  suggestions?: string[];
  requestedChanges?: string[];
}

// Kanban Event Payloads
export interface KanbanCardPayload {
  cardId: string;
  taskId?: string;
  planId?: string;
  column: string;
  title: string;
  assignedTo?: AIProvider;
}

// Event Handler Type
export type WorkflowEventHandler<T = unknown> = (
  event: WorkflowEvent<T>
) => Promise<void> | void;

// Event Bus Configuration
export interface EventBusConfig {
  redisUrl?: string;
  enablePersistence?: boolean;
  maxRetries?: number;
  retryDelay?: number;
  deadLetterQueue?: boolean;
}

// Workflow State
export interface WorkflowState {
  currentPhase: string;
  completedPhases: string[];
  activeTaskIds: string[];
  completedTaskIds: string[];
  failedTaskIds: string[];
  blockedTaskIds: string[];
  totalProgress: number;
  lastEvent?: WorkflowEvent;
  errors: Array<{
    timestamp: number;
    taskId?: string;
    error: string;
  }>;
}

// Plan to Task Mapping
export interface PlanTaskMapping {
  planId: string;
  taskIds: string[];
  kanbanCardIds: string[];
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  progress: number;
}
import type { WorkItem, WorkItemLifecycle, WorkItemOriginType, TransformationLog } from '../../types/work-item';

// New WorkItem Event Payloads
export interface WorkItemCreatedPayload {
  workItem: WorkItem;
  sourceEventId?: string; // ID of the event that triggered this creation
}

export interface WorkItemUpdatedPayload {
  workItemId: string;
  changes: Partial<WorkItem>; // Partial WorkItem showing what changed
  updatedBy: string; // User or AI Agent ID
}

export interface WorkItemStatusChangedPayload {
  workItemId: string;
  previousStatus: string;
  newStatus: string;
  reason?: string;
  updatedBy: string; // User or AI Agent ID
}

export interface WorkItemLifecycleChangedPayload {
  workItemId: string;
  previousLifecycle: WorkItemLifecycle;
  newLifecycle: WorkItemLifecycle;
  updatedBy: string; // User or AI Agent ID
}

export interface WorkItemTransformedPayload {
  workItemId: string;
  fromType: WorkItemOriginType;
  toType: WorkItemOriginType;
  transformationLog: TransformationLog;
  resultingWorkItemId?: string; // If a new WorkItem is created from transformation
}

export interface WorkItemDependencyUpdatedPayload {
  workItemId: string;
  changedDependencies: {
    addedBlockedBy?: string[];
    removedBlockedBy?: string[];
    addedBlocks?: string[];
    removedBlocks?: string[];
    addedRelatedTo?: string[];
    removedRelatedTo?: string[];
  };
  updatedBy: string; // User or AI Agent ID
}

