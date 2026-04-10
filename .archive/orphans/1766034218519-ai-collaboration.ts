import type { AIName } from './app';
import type { CollaborationTaskStatus } from './task-status';

export type MessageMode = 'async' | 'sync';
export type MessageType = 'default' | 'delegate' | 'request_help' | 'reply' | 'delegation_accepted' | 'delegation_rejected';
// Use CollaborationTaskStatus from task-status.ts to avoid naming conflicts
export type { CollaborationTaskStatus as TaskStatus } from './task-status';
export type DelegationPriority = 'low' | 'medium' | 'high' | 'urgent';
export type DelegationStatus = 'pending' | 'accepted' | 'rejected';

export interface AIMessage {
  message_id: string;
  from: AIName;
  to: AIName;
  type: MessageType;
  mode: MessageMode;
  content: string; // base64 encoded
  task_id?: string | null;
  workspace_id: string;
  status: 'pending' | 'delivered' | 'read';
  created_at: string;
  priority: DelegationPriority;
}

export interface TaskStatusInfo {
  task_id: string;
  status: CollaborationTaskStatus;
  ai_name: AIName;
  reason?: string;
  workspace_id: string;
  updated_at: string;
  shared_with?: string;
  solved_at?: string;
  solved_by?: AIName;
}

export interface Delegation {
  delegation_id: string;
  task_id: string;
  from_ai: AIName;
  to_ai: AIName;
  reason: string;
  priority: DelegationPriority;
  status: DelegationStatus;
  workspace_id: string;
  created_at: string;
  task_content?: string;
  task_message?: string;
  accepted_at?: string;
  accepted_by?: AIName;
  rejected_at?: string;
  rejected_by?: AIName;
  rejection_reason?: string;
}

// Realtime Collaboration Status Types
export type AIActivityStatus = 'idle' | 'active' | 'running' | 'error' | 'offline';

export interface AIStatus {
  status: AIActivityStatus;
  current_task_id?: string;
  current_task_status?: string;
  elapsed_time?: number; // seconds
  queue_length: number;
  last_activity?: string;
  error_message?: string;
}

export interface RecentActivity {
  type: 'message' | 'delegation' | 'task_completion' | 'task_failure';
  from: string;
  to?: string;
  timestamp: string;
  summary: string;
}

export interface ActiveDelegation {
  from: string;
  to: string;
  task_id: string;
  status: string;
}

export interface RealtimeCollaborationStatus {
  timestamp: string;
  ais: {
    [key in AIName]: AIStatus;
  };
  recent_activities: RecentActivity[];
  active_delegations: ActiveDelegation[];
}
