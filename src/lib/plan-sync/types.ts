/**
import { File, Section, Type } from 'lucide-react';

 * Plan Sync Types
 * Type definitions for Claude Code ↔ NCO Dashboard plan synchronization
 */

import type { PlanStatus } from '@/stores/plan-store';
import type { AIProvider } from '@/types/ai-provider';

// Re-export AIProvider from central definition
export type { AIProvider };

// Sync source identifier
export type SyncSource = 'claude' | 'nco' | 'both';

// Conflict resolution strategies
export type ConflictStrategy = 'last-write-wins' | 'cli-priority' | 'nco-priority' | 'merge';

/**
 * Extended PlanItem with sync metadata
 */
export interface SyncablePlanItem {
  // Core fields (from existing PlanItem)
  id: string;
  title: string;
  workspace: string;
  sessionId?: string;
  sessionName?: string;
  spec?: string;
  skills?: string;
  aiPlan?: string;
  artifacts?: string;
  taskPlan?: string;
  taskSources: string[];
  taskIds: string[];
  status: PlanStatus;
  forceActive?: boolean;
  createdAt: string;
  updatedAt: string;
  lastSyncedAt?: string;

  // Sync metadata (new fields)
  claudePlanPath?: string;    // e.g., "wondrous-inventing-puppy.md"
  syncHash?: string;          // MD5 hash of last synced content
  syncSource?: SyncSource;    // Origin of last update
  version?: number;           // For conflict resolution
  syncConflict?: boolean;     // True if unresolved conflict exists
}

/**
 * Parsed plan from Markdown file
 */
export interface ParsedPlanFromMarkdown {
  // Extracted metadata
  title: string;
  workspace: string;
  sessionId?: string;
  sessionName?: string;
  status: PlanStatus;
  version?: string;
  collaborationMode?: string;

  // Content sections
  spec?: string;
  skills?: string;
  aiPlan?: string;
  artifacts?: string;
  taskPlan?: string;

  // Raw data
  rawMarkdown: string;
  sections: Map<string, string>;

  // Parse metadata
  parseErrors: string[];
  parsedAt: number;
}

/**
 * Parsed task from taskPlan field
 */
export interface ParsedTask {
  index: number;              // 1-indexed position
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedAI?: AIProvider;
  status: PlanStatus;
  dependencies?: number[];    // Task indices that must complete first
  isSequential: boolean;      // Cannot run in parallel
  tags?: string[];
  originalLine: string;       // Original markdown line
  phase?: string;             // Phase grouping (e.g., "Phase 1", "Phase 2")
}

/**
 * AI assignment from aiPlan field
 */
export interface AIAssignment {
  ai: AIProvider;
  taskIndices?: number[];     // Which tasks this AI handles (1-indexed)
  role?: string;              // e.g., "Lead architect", "Code review"
  mode?: 'exclusive' | 'parallel' | 'fallback';
}

/**
 * Sync status for a plan
 */
export interface PlanSyncStatus {
  planId: string;
  claudePath?: string;
  ncoExists: boolean;
  claudeExists: boolean;
  inSync: boolean;
  lastSyncedAt?: number;
  claudeModifiedAt?: number;
  ncoModifiedAt?: number;
  conflictDetected: boolean;
  syncHash?: string;
}

/**
 * Conflict details
 */
export interface SyncConflict {
  planId: string;
  field: string;
  claudeValue: string;
  ncoValue: string;
  detectedAt: number;
  resolved: boolean;
  resolvedBy?: SyncSource;
  resolvedAt?: number;
}

/**
 * Conflict resolution result
 */
export interface ConflictResolution {
  strategy: ConflictStrategy;
  result: SyncablePlanItem;
  conflicts: SyncConflict[];
  mergedFields: string[];
}

/**
 * Sync operation result
 */
export interface SyncResult {
  success: boolean;
  operation: 'pull' | 'push' | 'sync';
  planId?: string;
  claudePath?: string;
  changes: string[];
  errors: string[];
  timestamp: number;
}

/**
 * File watch event
 */
export interface PlanFileEvent {
  type: 'created' | 'modified' | 'deleted';
  path: string;
  filename: string;
  timestamp: number;
  hash?: string;
}

/**
 * CLI Session info
 */
export interface CLISession {
  id: string;
  provider: AIProvider;
  workspace: string;
  startedAt: number;
  endedAt?: number;
  planId?: string;
  taskIds: string[];
  isActive: boolean;
}

/**
 * Task registration options
 */
export interface TaskRegistrationOptions {
  planId: string;
  target: 'kanban' | 'task-master';
  parsedTasks: ParsedTask[];
  aiAssignments: Map<number, AIProvider>;
  executionMode: 'manual' | 'auto-sequential' | 'auto-parallel';
  defaultAI: AIProvider;
  createProject?: boolean;     // For Task Master
  projectName?: string;
}

/**
 * Task registration result
 */
export interface TaskRegistrationResult {
  success: boolean;
  target: 'kanban' | 'task-master';
  createdTaskIds: string[];
  projectId?: string;          // For Task Master
  errors: string[];
}

/**
 * Execution progress
 */
export interface ExecutionProgress {
  planId: string;
  executionId: string;
  mode: 'sequential' | 'parallel';
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  currentTaskId?: string;
  currentTaskAI?: AIProvider;
  startedAt: number;
  estimatedCompletion?: number;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
}

/**
 * WebSocket sync events
 */
export interface PlanSyncEvent {
  type: 'plan:created' | 'plan:updated' | 'plan:status_changed' | 'plan:task_linked' | 'plan:deleted';
  planId: string;
  sessionId?: string;
  workspace: string;
  changes?: Partial<SyncablePlanItem>;
  source: SyncSource;
  timestamp: number;
  version: number;
}

export interface CLISessionEvent {
  type: 'cli:session_start' | 'cli:session_end' | 'cli:tool_executed' | 'cli:file_changed';
  sessionId: string;
  provider: AIProvider;
  workspace: string;
  metadata?: {
    tool?: string;
    filePath?: string;
    outcome?: 'success' | 'failure';
  };
  timestamp: number;
}

export interface SyncRequestEvent {
  type: 'sync:request' | 'sync:response' | 'sync:conflict';
  entityType: 'plan' | 'task' | 'all';
  entityId?: string;
  lastKnownVersion?: number;
  data?: unknown;
}

/**
 * Markdown template sections
 */
export const PLAN_MARKDOWN_SECTIONS = {
  TITLE: 'title',
  METADATA: 'metadata',
  OBJECTIVES: 'objectives',
  AI_DISTRIBUTION: 'ai_distribution',
  TASK_PLAN: 'task_plan',
  ARTIFACTS: 'artifacts',
  LINKED_TASKS: 'linked_tasks',
  TIMELINE: 'timeline',
  ACCEPTANCE_CRITERIA: 'acceptance_criteria',
} as const;

/**
 * Section header patterns for parsing
 */
export const SECTION_PATTERNS = {
  title: /^#\s+(.+)$/m,
  workspace: /\*\*Workspace\*\*:\s*(.+)/i,
  session: /\*\*Session\*\*:\s*([^\s-]+)(?:\s*-\s*(.+))?/i,
  status: /\*\*Status\*\*:\s*(\w+)/i,
  version: /\*\*Version\*\*:\s*(.+)/i,
  objectives: /^##\s*(?:목표|Objectives?)/im,
  aiDistribution: /^##\s*(?:AI\s*역할\s*분배|AI\s*Distribution|NCO\s*AI)/im,
  taskPlan: /^##\s*(?:세부\s*작업|Task\s*Plan|작업\s*목록)/im,
  artifacts: /^##\s*(?:산출물|Artifacts?)/im,
  acceptanceCriteria: /^##\s*(?:검증\s*기준|Acceptance\s*Criteria)/im,
} as const;
