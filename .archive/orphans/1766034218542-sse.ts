/**
 * Task SSE Event Types
 *
 * All SSE types are now centralized in sse-events.ts
 * This file re-exports for backwards compatibility
 */

// Re-export Task SSE types from centralized location
export type {
  TaskSSEEvent as SSEEvent,
  TaskSSEEventType as SSEEventType,
  TaskUpdateEvent,
  StatsUpdateEvent,
  DaemonStatusEvent,
} from './sse-events';

// Re-export type guards
export { isTaskSSEEvent, isTaskUpdateEvent } from './sse-events';
