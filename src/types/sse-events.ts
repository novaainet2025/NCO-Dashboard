/**
import { Check, Type } from 'lucide-react';

 * Unified SSE Event Types
 *
 * This file consolidates all SSE (Server-Sent Events) type definitions to prevent conflicts.
 * Two main domains:
 * - Chat SSE Events: Real-time chat message delivery
 * - Task SSE Events: Task lifecycle updates
 */

import type { TaskStatus } from './task-status';

// ============================================================================
// Chat SSE Events (Used in chat components)
// ============================================================================

/**
 * Chat-related SSE event types
 * Used for real-time chat message delivery and daemon status updates
 */
export type ChatSSEEventType =
  | 'connected'
  | 'message'
  | 'cleared'
  | 'error'
  | 'daemon_started'
  | 'daemon_stopped'
  | 'daemon_status_changed'
  | 'daemons_restarted'
  | 'task_cancelled'
  | 'task_completed'
  | 'migration_progress'
  | 'migration_completed'
  | 'migration_failed';

/**
 * Chat SSE Event structure
 * Delivered via /events endpoint for chat UI
 */
export interface ChatSSEEvent {
  type: ChatSSEEventType;
  workspaceId?: string;
  message?: ChatMessage;
  error?: string;
  ai?: string;
  taskId?: string;
  result?: string;
}

/**
 * Message feedback type for like/dislike
 */
export type MessageFeedback = 'like' | 'dislike' | null;

/**
 * Chat message metadata structure
 */
export interface ChatMessageMetadata {
  ai?: string;
  taskId?: string;
  isSupervisor?: boolean;
  isSummary?: boolean;
  isError?: boolean;
  isRetry?: boolean;
  isTyping?: boolean;
  mode?: string;
  turnNumber?: number;
  feedback?: MessageFeedback;
  feedbackAt?: number;
  [key: string]: unknown;
}

/**
 * Chat message structure (included in ChatSSEEvent)
 */
export interface ChatMessage {
  id: string;
  workspaceId: string;
  role: 'user' | 'assistant';
  content: string;
  ai?: string | null;
  timestamp: number;
  metadata?: ChatMessageMetadata;
}

// ============================================================================
// Task SSE Events (Used in task monitoring)
// ============================================================================

/**
 * Task-related SSE event types
 * Used for task lifecycle monitoring and stats updates
 */
export type TaskSSEEventType =
  | 'task_created'
  | 'task_updated'
  | 'task_completed'
  | 'task_failed'
  | 'daemon_status_changed'
  | 'stats_updated';

/**
 * Task SSE Event structure
 * Delivered via /events endpoint for task monitoring
 */
export interface TaskSSEEvent {
  type: TaskSSEEventType;
  data: TaskUpdateEvent | StatsUpdateEvent | DaemonStatusEvent | unknown;
  timestamp: string;
}

/**
 * Task update event data
 */
export interface TaskUpdateEvent {
  task_id: string;
  task_name?: string;
  status: TaskStatus;
  progress: number;
  message?: string;
  ai?: string;
  error_message?: string;
}

/**
 * Stats update event data
 */
export interface StatsUpdateEvent {
  total: number;
  pending: number;
  running: number;
  completed: number;
  failed: number;
}

/**
 * Daemon status change event data
 */
export interface DaemonStatusEvent {
  daemon: string;
  status: 'started' | 'stopped' | 'error';
  pid?: number;
  message?: string;
}

// ============================================================================
// Unified SSE Event (Discriminated Union)
// ============================================================================

/**
 * Combined SSE Event type covering all domains
 * Use type narrowing to handle specific event types
 *
 * @example
 * function handleEvent(event: SSEEvent) {
 *   if (event.type === 'message') {
 *     // ChatSSEEvent with message
 *   } else if (event.type === 'task_updated') {
 *     // TaskSSEEvent with TaskUpdateEvent data
 *   }
 * }
 */
export type SSEEventType = ChatSSEEventType | TaskSSEEventType;

/**
 * Generic SSE Event that can represent any event type
 */
export interface SSEEvent {
  type: SSEEventType;
  data?: unknown;
  timestamp?: string;
  // Chat-specific fields
  workspaceId?: string;
  message?: ChatMessage;
  error?: string;
  ai?: string;
  taskId?: string;
  result?: string;
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Check if event is a chat-related SSE event
 */
export function isChatSSEEvent(event: SSEEvent): event is ChatSSEEvent {
  const chatTypes: ChatSSEEventType[] = [
    'connected', 'message', 'cleared', 'error',
    'daemon_started', 'daemon_stopped', 'daemon_status_changed',
    'daemons_restarted', 'task_cancelled', 'task_completed'
  ];
  return chatTypes.includes(event.type as ChatSSEEventType);
}

/**
 * Check if event is a task-related SSE event
 */
export function isTaskSSEEvent(event: SSEEvent): event is TaskSSEEvent {
  const taskTypes: TaskSSEEventType[] = [
    'task_created', 'task_updated', 'task_completed',
    'task_failed', 'daemon_status_changed', 'stats_updated'
  ];
  return taskTypes.includes(event.type as TaskSSEEventType);
}

/**
 * Check if event data is a TaskUpdateEvent
 */
export function isTaskUpdateEvent(data: unknown): data is TaskUpdateEvent {
  return (
    typeof data === 'object' &&
    data !== null &&
    'task_id' in data &&
    'status' in data
  );
}

// ============================================================================
// Legacy Exports (for backwards compatibility)
// ============================================================================

// Re-export for files that import from chat.ts
export type { ChatSSEEvent as SSEEventFromChat };
export type { TaskSSEEvent as SSEEventFromTask };
