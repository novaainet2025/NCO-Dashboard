/**
 * NCO Dashboard Domain Event Types
 *
 * 통합 도메인 이벤트 타입 정의
 * 모든 기능 간 이벤트 기반 통신의 기초
 *
 * @see .nco-rules/NCO-ARCHITECTURE.md
 */

// ============================================
// Base Event Types
// ============================================

export interface DomainEventBase {
  id: string;
  type: DomainEventType;
  timestamp: number;
  source: DomainSource;
  correlationId?: string;
  causationId?: string;
  metadata?: Record<string, unknown>;
}

export type DomainSource =
  | 'chat'
  | 'kanban'
  | 'plan'
  | 'learning'
  | 'workflow'
  | 'websocket'
  | 'rate-limiter'
  | 'vibe-coding'
  | 'system'
  | 'context-manager'
  | 'tool-executor';

// ============================================
// Chat Domain Events
// ============================================

export interface ChatMessageCreatedEvent extends DomainEventBase {
  type: 'chat.message.created';
  payload: {
    messageId: string;
    sessionId: string;
    workspaceId: string;
    provider: string;
    content: string;
    role: 'user' | 'assistant' | 'system';
  };
}

export interface ChatSessionStartedEvent extends DomainEventBase {
  type: 'chat.session.started';
  payload: {
    sessionId: string;
    workspaceId?: string;
    mode: 'discussion' | 'parallel' | 'consensus' | 'individual' | 'delegation' | 'agent' | 'unified' | 'workflow';
    participants?: string[];
    providers?: string[];
    metadata?: Record<string, unknown>;
  };
}

export interface ChatSessionEndedEvent extends DomainEventBase {
  type: 'chat.session.ended';
  payload: {
    sessionId: string;
    summary?: string;
    totalMessages?: number;
    messageCount?: number;
    duration: number;
    mode?: string;
  };
}

export interface ChatContextCompressedEvent extends DomainEventBase {
  type: 'chat.context.compressed';
  payload: {
    sessionId: string;
    compressionLevel: 'none' | 'light' | 'medium' | 'heavy' | 'aggressive';
    originalTokens?: number;
    compressedTokens?: number;
    savedPercentage?: number;
    tokensBefore?: number;
    tokensAfter?: number;
  };
}

// ============================================
// Kanban Domain Events
// ============================================

export interface TaskCreatedEvent extends DomainEventBase {
  type: 'kanban.task.created';
  payload: {
    taskId: string;
    title: string;
    workspaceId: string;
    status: string;
    assignedTo?: string;
    planId?: string;
    sessionId?: string;
  };
}

export interface TaskStatusChangedEvent extends DomainEventBase {
  type: 'kanban.task.status_changed';
  payload: {
    taskId: string;
    previousStatus: string;
    newStatus: string;
    changedBy?: string;
  };
}

export interface TaskCompletedEvent extends DomainEventBase {
  type: 'kanban.task.completed';
  payload: {
    taskId: string;
    title: string;
    duration: number;
    completedBy?: string;
  };
}

// ============================================
// Plan Domain Events
// ============================================

export interface PlanCreatedEvent extends DomainEventBase {
  type: 'plan.created';
  payload: {
    planId: string;
    title: string;
    workspaceId: string;
    completeness: number;
    phases: string[];
  };
}

export interface PlanUpdatedEvent extends DomainEventBase {
  type: 'plan.updated';
  payload: {
    planId: string;
    changes: Record<string, unknown>;
    completeness: number;
  };
}

export interface PlanPhaseCompletedEvent extends DomainEventBase {
  type: 'plan.phase.completed';
  payload: {
    planId: string;
    phaseName: string;
    phaseIndex: number;
    tasksCompleted: number;
  };
}

// ============================================
// Learning System Events
// ============================================

export interface ErrorPatternDetectedEvent extends DomainEventBase {
  type: 'learning.error_pattern.detected';
  payload: {
    patternId: string;
    patternType: string;
    provider?: string;
    occurrences: number;
    suggestedAction?: string;
  };
}

export interface PreventionRuleCreatedEvent extends DomainEventBase {
  type: 'learning.rule.created';
  payload: {
    ruleId: string;
    patternId: string;
    ruleName: string;
    effectiveness: number;
  };
}

// ============================================
// Rate Limiting Events
// ============================================

export interface RateLimitTriggeredEvent extends DomainEventBase {
  type: 'rate_limit.triggered';
  payload: {
    provider: string;
    endpoint?: string;
    limit: number;
    current: number;
    retryAfter: number;
    tier: 'infrastructure' | 'tenant' | 'feature';
  };
}

export interface RateLimitResetEvent extends DomainEventBase {
  type: 'rate_limit.reset';
  payload: {
    provider: string;
    endpoint?: string;
    tier: 'infrastructure' | 'tenant' | 'feature';
  };
}

// ============================================
// WebSocket Events
// ============================================

export interface WebSocketConnectedEvent extends DomainEventBase {
  type: 'websocket.connected';
  payload: {
    connectionId: string;
    channel: string;
    userId?: string;
  };
}

export interface WebSocketDisconnectedEvent extends DomainEventBase {
  type: 'websocket.disconnected';
  payload: {
    connectionId: string;
    channel: string;
    reason?: string;
  };
}

export interface WebSocketMessageReceivedEvent extends DomainEventBase {
  type: 'websocket.message.received';
  payload: {
    connectionId: string;
    channel: string;
    messageType: string;
    data: unknown;
  };
}

// ============================================
// Workflow Events
// ============================================

export interface WorkflowExecutedEvent extends DomainEventBase {
  type: 'workflow.executed';
  payload: {
    workflowId: string;
    executionId: string;
    status: 'success' | 'failed';
    duration: number;
    triggeredBy?: string;
  };
}

export interface WorkflowErrorEvent extends DomainEventBase {
  type: 'workflow.error';
  payload: {
    workflowId: string;
    executionId: string;
    error: string;
    nodeId?: string;
  };
}

// ============================================
// Tool/MCP Events
// ============================================

export interface MCPServerConnectedEvent extends DomainEventBase {
  type: 'mcp.server.connected';
  payload: {
    serverId: string;
    serverName?: string;
    toolCount?: number;
    timestamp?: number;
  };
}

export interface ToolExecutionCompletedEvent extends DomainEventBase {
  type: 'tool.execution.completed';
  payload: {
    toolName: string;
    executionId?: string;
    callId?: string;
    duration?: number;
    executionTime?: number;
    success: boolean;
    result?: unknown;
  };
}

export interface ToolExecutionFailedEvent extends DomainEventBase {
  type: 'tool.execution.failed';
  payload: {
    toolName: string;
    executionId?: string;
    callId?: string;
    error?: string | { code: string; message: string; details?: unknown };
    executionTime?: number;
    retryable?: boolean;
  };
}

// ============================================
// System Events
// ============================================

export interface SystemHealthChangedEvent extends DomainEventBase {
  type: 'system.health.changed';
  payload: {
    component: string;
    status: 'healthy' | 'degraded' | 'unhealthy';
    previousStatus?: string;
    details?: Record<string, unknown>;
  };
}

export interface SystemConfigChangedEvent extends DomainEventBase {
  type: 'system.config.changed';
  payload: {
    key: string;
    previousValue?: unknown;
    newValue: unknown;
    changedBy?: string;
  };
}

// ============================================
// Union Types
// ============================================

export type ChatEvent =
  | ChatMessageCreatedEvent
  | ChatSessionStartedEvent
  | ChatSessionEndedEvent
  | ChatContextCompressedEvent;

export type KanbanEvent =
  | TaskCreatedEvent
  | TaskStatusChangedEvent
  | TaskCompletedEvent;

export type PlanEvent =
  | PlanCreatedEvent
  | PlanUpdatedEvent
  | PlanPhaseCompletedEvent;

export type LearningEvent =
  | ErrorPatternDetectedEvent
  | PreventionRuleCreatedEvent;

export type RateLimitEvent =
  | RateLimitTriggeredEvent
  | RateLimitResetEvent;

export type WebSocketEvent =
  | WebSocketConnectedEvent
  | WebSocketDisconnectedEvent
  | WebSocketMessageReceivedEvent;

export type WorkflowEvent =
  | WorkflowExecutedEvent
  | WorkflowErrorEvent;

export type ToolEvent =
  | MCPServerConnectedEvent
  | ToolExecutionCompletedEvent
  | ToolExecutionFailedEvent;

export type SystemEvent =
  | SystemHealthChangedEvent
  | SystemConfigChangedEvent;

export type DomainEvent =
  | ChatEvent
  | KanbanEvent
  | PlanEvent
  | LearningEvent
  | RateLimitEvent
  | WebSocketEvent
  | WorkflowEvent
  | ToolEvent
  | SystemEvent;

export type DomainEventType = DomainEvent['type'];

// ============================================
// Event Handler Types
// ============================================

export type DomainEventHandler<T extends DomainEvent = DomainEvent> = (
  event: T
) => void | Promise<void>;

export interface EventSubscription {
  unsubscribe: () => void;
}
