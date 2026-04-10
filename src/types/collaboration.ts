// AI Collaboration Session Types
// Tracks multi-AI collaborative work with timeline visualization

// 9개 AI Provider + 시스템 AI
export type AIName = 'claude-code' | 'gemini' | 'gemini-api' | 'codex' | 'ollama' | 'copilot' | 'cursor-agent' | 'aider' | 'opencode' | 'message-monitor' | 'task-master';

export type SessionStatus = 'active' | 'completed' | 'failed';

// 협업 모드 타입: discussion(토론), parallel(병렬), consensus(합의), delegation(위임)
export type CollaborationMode = 'discussion' | 'parallel' | 'consensus' | 'delegation';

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

  // 협업 모드 정보
  mode: CollaborationMode;          // discussion, parallel, consensus, delegation
  initiator?: AIName;               // 세션 시작 AI

  // AI 지휘관 결론 (세션 완료 시 필수)
  conclusion?: {
    summary: string;                // 결론 요약
    decision?: string;              // 최종 결정 (consensus 모드)
    key_points: string[];           // 핵심 포인트
    next_steps?: string[];          // 후속 조치
    concluded_by: AIName;           // 결론 작성 AI
    concluded_at: string;           // 결론 시각
  };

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
  mode: CollaborationMode;           // 협업 모드 추가
  participants: AIName[];
  initiator?: AIName;                // 세션 시작 AI
  started_at: string;
  duration_ms?: number;
  total_tasks: number;
  completed_tasks: number;
  has_conclusion?: boolean;          // 결론 존재 여부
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
