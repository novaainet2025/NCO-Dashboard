/**
 * @file src/types/work-item.ts
 * @description Defines the canonical WorkItem data model.
 * 
 * This model is the Single Source of Truth (SSOT) for all work-related entities 
 * (Discussions, Plans, Kanban Tasks) in the NCO system. It is designed to
 * be extensible and ensure lossless data transfer between different domains.
 * Based on the consensus from AI discussion session 927399e0.
 */

import type { AIProvider } from './ai-provider';

/**
 * The origin of the WorkItem.
 */
export type WorkItemOriginType = 'discussion' | 'plan' | 'kanban' | 'manual';

/**
 * The current lifecycle stage of the WorkItem.
 */
export type WorkItemLifecycle = 'idea' | 'planning' | 'execution' | 'review' | 'completed' | 'archived';

/**
 * A log entry detailing a transformation from one state or type to another.
 */
export interface TransformationLog {
  transformedAt: string;
  transformedBy: string; // User or AI Agent ID
  fromType: WorkItemOriginType;
  toType: WorkItemOriginType;
  reason: string;
}

/**
 * The provenance chain, tracking the origin and history of the WorkItem.
 */
export interface WorkItemProvenance {
  sourceDiscussionId?: string;
  sourcePlanId?: string;
  sourceKanbanTaskId?: string;
  transformationHistory: TransformationLog[];
}

/**
 * The core content of the WorkItem.
 */
export interface WorkItemContent {
  raw: string; // The original content (e.g., Markdown, JSON)
  structured: Record<string, any>; // Parsed, structured version of the content
  attachments?: { name: string; url: string; type: string }[];
}

/**
 * The current state of the WorkItem.
 */
export interface WorkItemState {
  lifecycle: WorkItemLifecycle;
  status: string; // e.g., 'open', 'in-progress', 'done', 'approved'
  lastUpdatedAt: string;
  lastUpdatedBy: string; // User or AI Agent ID
}

/**
 * Defines the dependencies and execution constraints of the WorkItem.
 * This forms the basis of the DAG (Directed Acyclic Graph).
 */
export interface WorkItemDependencies {
  blockedBy: string[]; // Array of WorkItem IDs that must be completed first
  blocks: string[];    // Array of WorkItem IDs that this item blocks
  relatedTo?: string[]; // Array of related, but not blocking, WorkItem IDs
  executionMode: 'parallel' | 'sequential' | 'conditional';
}

/**
 * The canonical, unified data model for any piece of work in the system.
 * This interface is the Single Source of Truth (SSOT).
 */
export interface WorkItem {
  // --- Core Immutable Identity ---
  id: string; // UUID, the primary identifier for this work item
  originType: WorkItemOriginType; // The original type of this item
  originId: string; // The original ID from the source system (e.g., discussion message ID)
  createdAt: string;
  createdBy: string; // User or AI Agent ID

  // --- Traceability and History ---
  provenance: WorkItemProvenance;
  schemaVersion: string; // e.g., '1.0.0'

  // --- Core Data ---
  title: string;
  content: WorkItemContent;

  // --- State and Lifecycle ---
  state: WorkItemState;

  // --- Relationships and Orchestration ---
  dependencies: WorkItemDependencies;

  // --- Extensibility for Domain-Specific Data ---
  // This allows different domains to store their specific data without altering the core model.
  domainSpecificData: {
    discussion?: {
      participants: AIProvider[];
      conclusion?: string;
    };
    plan?: {
      objective: string;
      dueDate?: string;
    };
    kanban?: {
      assignee?: string;
      priority: 'low' | 'medium' | 'high' | 'critical';
      storyPoints?: number;
    };
  };
}
