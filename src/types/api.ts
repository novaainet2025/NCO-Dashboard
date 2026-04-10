// Task status - now centralized in task-status.ts
// Re-export for backwards compatibility
import { Variable } from 'lucide-react';

export type { TaskStatus } from './task-status';
export {
  isTerminalStatus,
  isActiveStatus,
  isPendingStatus,
  getStatusDisplayText,
  ncoToLegacyStatus,
  legacyToNcoStatus,
} from './task-status';
import type { TaskStatus } from './task-status';

// Task interface - compatible with both frontend legacy and NCO backend
export interface Task {
  id: string;
  task_name: string;
  from: string;
  to: string;
  ai?: string;              // NCO backend uses 'ai' field for target AI provider
  status: TaskStatus;
  progress: number;
  description?: string;
  prompt?: string;          // Original prompt sent to AI (NCO backend field)
  workspace_id?: string;
  workspaceId?: string;     // NCO backend uses camelCase
  workspace_name?: string;
  created_at: string;
  createdAt?: number;       // NCO backend uses camelCase + timestamp
  updated_at?: string;
  updatedAt?: number;       // NCO backend uses camelCase + timestamp
  start_time?: number;
  startedAt?: number;       // NCO backend naming
  end_time?: number;
  completedAt?: number;     // NCO backend naming
  duration_ms?: number;
  executionTime?: number;   // NCO backend naming for duration
  result?: string;          // Frontend legacy field
  response?: string;        // NCO backend uses 'response' for AI output
  error?: string;
  // New fields for enhanced search and filtering
  tags?: string[];           // Auto-extracted hashtags from description
  keywords?: string[];       // Auto-extracted keywords from description
  summary?: string;          // Auto-generated summary
  // NCO backend additional fields
  metadata?: Record<string, unknown>;
  stderr?: string;
  exitCode?: number | null;
}

// Daemon status
export interface Daemon {
  name: string;
  status?: 'running' | 'stopped'; // Legacy field
  running: boolean; // Primary field for running status
  pid?: number | string | null;
  uptime?: string | number | null;
  last_active?: string;
  workspace_id?: string;
  queue_name?: string;
  queue_length?: number;
  available?: boolean;
  pid_file?: string;
  active_tasks?: number; // Number of tasks currently being processed
  is_processing?: boolean; // True if currently processing tasks
  // Health check fields from /api/health/status
  ai_status?: string;
  status_message?: string;
  failure_risk?: number;
  last_check?: string;
  throttled?: boolean;
  suggested_action?: string;
  rate_limit_info?: RateLimitCheckEntry | null;
  token_limit_info?: RateLimitCheckEntry | null;
  auth_error_info?: any | null;
}

// Rate limit check entry for health check responses
export interface RateLimitCheckEntry {
  limited: boolean;
  reset_time?: number;
  reset_in?: number;
  remaining?: number;
  limit?: number;
  message?: string;
}

// Workspace with daemons
export interface WorkspaceWithDaemons {
  id: string;
  name: string;
  daemons: Daemon[];
  active_daemon_count: number;
  total_daemon_count: number;
}

// Queue info
export interface Queue {
  name: string;
  length: number;
  workspace_id: string;
}

// Stats response
export interface Stats {
  total: number;
  pending: number;
  running: number;
  completed: number;
  failed: number;
  invalid: number;
  byAI: Record<string, {
    total: number;
    completed: number;
    failed: number;
    avg_duration_ms?: number;
  }>;
}

// Workspace info
export interface Workspace {
  id: string;
  name: string;
  active_tasks: number;
  total_tasks: number;
}

// MCP Server
export interface MCPServer {
  name: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
  enabled: boolean;
  description?: string;
  commands?: string[];
}

// Legacy alias for MCPServer
export type MCP = MCPServer;

// Skill
export interface Skill {
  name: string;
  command: string;
  trigger?: string;
  content?: string;
  priority: number;
  enabled: boolean;
  description?: string;
  category?: string;
  version?: string;
  installed?: boolean;
}

// Marketplace Skill
export interface MarketplaceSkill {
  name: string;
  description: string;
  source: 'official' | 'community' | 'anthropic' | 'user' | 'local' | 'cli-command' | 'claude-marketplaces' | 'claude-code-marketplace' | 'github';
  category?: string;
  url?: string;
  repository?: string;  // GitHub repository URL for auto-fetch
  downloads?: number;
  stars?: number;  // GitHub stars or popularity metric
  version?: string;
  author?: string;
  installed?: boolean;
  installable?: boolean;  // Always true now - fetch from GitHub if needed
  searchSource?: string;  // Source that returned this skill (local, claudemarketplaces, etc)
}

export interface MarketplaceDownloadStats {
  total_downloads?: number;
  unique_skills?: number;
  top_10?: Array<{
    name: string;
    downloads: number;
  }>;
}

// AI Performance
export interface AIPerformance {
  ai_name: string;
  total_tasks: number;
  completed_tasks: number;
  failed_tasks: number;
  avg_duration_ms: number;
  success_rate: number;
  error_rate: number;
  performance_score: number;
  last_updated: string;
  rank?: number;
  rankEmoji?: string;
  metrics?: {
    successRate: {
      value: number;
      display: string;
      description: string;
    };
    qualityScore: {
      value: number;
      display: string;
      description: string;
    };
    responseTime: {
      value: number;
      valueSec: number;
      display: string;
      description: string;
      score: number;
    };
  };
}

// Task Template
export interface TaskTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  priority: number;
  estimated_hours: number;
  variables: string[]; // Variable names (e.g., ['project_name', 'file_path'])
  task_name_template: string; // Template string with ${variable} syntax
  task_description_template: string;
  task_content_template: string;
  created_at: string;
  updated_at: string;
}

// Template instantiation request
export interface TemplateInstantiationRequest {
  variables: Record<string, string>; // Variable name -> value mapping
  target_ai?: string; // Optional: specify which AI to send task to
}

// Template instantiation response
export interface TemplateInstantiationResponse {
  task: {
    task_name: string;
    description: string;
    content: string;
    priority: number;
    estimated_hours: number;
    category: string;
    workspace: string;
    template_id: string;
    template_name: string;
    to?: string;
  };
  template: {
    id: string;
    name: string;
  };
}

// Templates API response
export interface TemplatesResponse {
  templates: TaskTemplate[];
  total: number;
  workspace: string;
}

// Single template API response
export interface TemplateResponse {
  template: TaskTemplate;
}

// API Response wrapper
export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}
