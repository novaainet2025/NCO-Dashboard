// AI Collaboration Session Types
// Tracks multi-AI collaborative work with timeline visualization

export type AIName = 'gemini' | 'codex' | 'ollama' | 'claude-code' | 'cursor-agent' | 'copilot' | 'message-monitor' | 'task-master';

export type SessionStatus = 'active' | 'completed' | 'failed';

export type EventType = 'started' | 'progress' | 'completed' | 'failed' | 'broadcast';

export interface TaskDetails {
  task_name?: string;
  description?: string;
  status?: 'pending' | 'running' | 'completed' | 'failed' | 'blocked';
  result?: string;
  from?: string;
  to?: string;
  duration_ms?: number;
}

export interface TimelineEvent {
  event_id: string;
  timestamp: string;
  ai_name: AIName;
  event_type: EventType;
  message: string;
  task_id?: string;
  progress?: number; // 0-100
  metadata?: Record<string, any>;
  task_details?: TaskDetails; // 🆕 Enriched task information
}

export interface CollaborationSession {
  session_id: string;
  session_name: string;
  description?: string;
  participants: AIName[];
  timeline: TimelineEvent[];
  status: SessionStatus;
  started_at: string;
  completed_at?: string;
  duration_ms?: number;

  // Aggregated metrics
  total_tasks: number;
  completed_tasks: number;
  failed_tasks: number;
  avg_response_time_ms?: number;

  // Workspace info
  workspace_id: string;
  workspace_name?: string;
}

export interface CollaborationSessionSummary {
  session_id: string;
  session_name: string;
  status: SessionStatus;
  participants: AIName[];
  started_at: string;
  duration_ms?: number;
  total_tasks: number;
  completed_tasks: number;
}

// API Response types
export interface GetSessionsResponse {
  sessions: CollaborationSessionSummary[];
  total: number;
}

export interface GetSessionDetailResponse {
  session: CollaborationSession;
}

export interface CreateSessionRequest {
  session_name: string;
  description?: string;
  participants: AIName[];
  workspace_id?: string;
}

export interface CreateSessionResponse {
  session_id: string;
  started_at: string;
}

export interface AddTimelineEventRequest {
  session_id: string;
  ai_name: AIName;
  event_type: EventType;
  message: string;
  task_id?: string;
  progress?: number;
  metadata?: Record<string, any>;
}
