// Core pages
import { Tag } from 'lucide-react';

export type CorePage = 'landing' | 'dashboard' | 'legacy-dashboard' | 'file-tree' | 'workspace' | 'hospital';

// New unified pages
export type UnifiedPage = 'tasks' | 'monitoring' | 'learning' | 'chat' | 'security' | 'self-healing' | 'kanban' | 'plan' | 'workflow' | 'integrated-workflow' | 'remote-projects';

// Integration pages
export type IntegrationPage = 'mcp' | 'checkpoints' | 'settings' | 'web-downloader' | 'benchmark' | 'discussion-lobby' | 'discussion' | 'designer' | 'vibe-coding' | 'art-museum' | 'llm-agent' | 'library';

// Advanced pages
export type AdvancedPage = 'test-runner' | 'task-master-ai';

// Deprecated pages (for backward compatibility - redirect to new locations)
export type DeprecatedPage =
  | 'workspace-analyzer'  // → 'workspace' (renamed)
  | 'marketplace'         // → 'settings' (merged into settings)
  | 'personas'            // → 'settings' (merged into settings)
  | 'health'              // → 'settings' (merged into settings)
  | 'collaboration'       // → 'tasks' (merged into tasks)
  | 'matrix-view'         // → removed (redundant with workspace)
  | 'workspace-test'      // → removed (redundant with test-runner)
  | 'uml-diagram';        // → removed (merged into workspace)

// All valid page types (including deprecated for backward compatibility)
export type PageType = CorePage | UnifiedPage | IntegrationPage | AdvancedPage | DeprecatedPage;

// Re-export AIProvider from the central location
export type { AIProvider } from './ai-provider';
import type { AIProvider as _AIProvider } from './ai-provider';

// 9개 AI Provider + 시스템 AI
export type AIName = _AIProvider | 'message-monitor' | 'task-master';

export interface TaskItem {
  id: string;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked' | 'done';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedTo?: string;  // AI name or 'any'
  workspace: string;
  createdAt: number;
  updatedAt: number;
  createdBy?: string;  // AI or user name
  notes?: string;
  dependencies?: string[];  // Other task IDs

  // Progress tracking fields
  progress?: number;  // 0-100 진행률
  progressLogs?: ProgressLog[];  // 진행 로그
  checklist?: ChecklistItem[];  // 체크리스트

  // NEW: Task Master V2 features
  subtask_count?: number;        // Number of subtasks
  subtasks_done?: number;        // Completed subtasks
  dependents?: string[];         // Task IDs that depend on this
  tags?: string[];               // Task tags
  group_id?: string;             // Task group ID
  workspace_id?: string;         // Workspace ID (alias for workspace)
  metadata?: Record<string, any>; // Arbitrary metadata (e.g., source discussion, plan ID)
}

export interface ProgressLog {
  timestamp: number;
  progress: number;
  message: string;
  updatedBy: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  completedAt?: number;
  completedBy?: string;
}

export interface WorkspaceTaskList {
  workspace: string;
  tasks: TaskItem[];
  metadata: {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    lastUpdated: number;
  };
}

// NEW: Task Master V2 types
export interface Subtask {
  id: string;
  parent_id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'done' | 'blocked';
  assigned_ai?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  order: number;
  workspace_id: string;
  group_id?: string;
  created_at: number;
  updated_at: number;
}

export interface TaskDependency {
  task_id: string;
  depends_on_id: string;
  created_at: number;
}

export interface Tag {
  name: string;
  count: number;
  color?: string;
}

export interface TaskExpansionOptions {
  num_subtasks: number;
  ai_model: 'gemini' | 'codex' | 'ollama' | 'cursor-agent';
  force?: boolean;
}
