/**
 * NCO Dashboard Domain Integrations
 *
 * 각 도메인과 Event Bus 연동
 * - Chat → Kanban (태스크 자동 생성)
 * - Kanban → Plan (진행률 업데이트)
 * - Learning → Rate Limiter (에러 패턴 반영)
 * - WebSocket → All (실시간 동기화)
 */

import { domainEventBus } from './event-bus';
import type {
  ChatSessionEndedEvent,
  TaskCompletedEvent,
  TaskStatusChangedEvent,
  ErrorPatternDetectedEvent,
  RateLimitTriggeredEvent,
  DomainEvent,
} from './event-types';

import { logger } from '../logger';
// ============================================
// Integration: Chat → Kanban
// When a chat session ends with actionable items,
// automatically create Kanban tasks
// ============================================

export function setupChatToKanbanIntegration(): () => void {
  const subscription = domainEventBus.on<ChatSessionEndedEvent>(
    'chat.session.ended',
    async (event) => {
      // Check if session has summary with action items
      if (event.payload.summary) {
        // Extract action items and create tasks
        // This would integrate with the task creation API
        logger.info('[Integration] Chat session ended, checking for tasks:', {
          sessionId: event.payload.sessionId,
          summary: event.payload.summary.substring(0, 100),
        });
      }
    }
  );

  return subscription.unsubscribe;
}

// ============================================
// Integration: Kanban → Plan
// When tasks are completed, update plan progress
// ============================================

export function setupKanbanToPlanIntegration(): () => void {
  const statusSubscription = domainEventBus.on<TaskStatusChangedEvent>(
    'kanban.task.status_changed',
    async (event) => {
      if (event.payload.newStatus === 'completed') {
        // Update related plan progress
        logger.info('[Integration] Task completed, updating plan:', {
          taskId: event.payload.taskId,
        });
      }
    }
  );

  const completedSubscription = domainEventBus.on<TaskCompletedEvent>(
    'kanban.task.completed',
    async (event) => {
      // Emit plan update event
      await domainEventBus.publish({
        type: 'plan.updated',
        source: 'kanban',
        correlationId: event.correlationId,
        payload: {
          planId: 'auto-detect', // Would need to look up from task metadata
          changes: { taskCompleted: event.payload.taskId },
          completeness: 0, // Would need to recalculate
        },
      });
    }
  );

  return () => {
    statusSubscription.unsubscribe();
    completedSubscription.unsubscribe();
  };
}

// ============================================
// Integration: Learning → Rate Limiter
// When error patterns are detected, adjust rate limits
// ============================================

export function setupLearningToRateLimitIntegration(): () => void {
  const subscription = domainEventBus.on<ErrorPatternDetectedEvent>(
    'learning.error_pattern.detected',
    async (event) => {
      if (
        event.payload.patternType === 'rate_limit' &&
        event.payload.provider
      ) {
        logger.info('[Integration] Error pattern detected, adjusting limits:', {
          provider: event.payload.provider,
          occurrences: event.payload.occurrences,
        });
        // Would integrate with rate limit manager to adjust thresholds
      }
    }
  );

  return subscription.unsubscribe;
}

// ============================================
// Integration: Rate Limit → WebSocket Broadcast
// When rate limits are triggered, notify all clients
// ============================================

export function setupRateLimitBroadcastIntegration(): () => void {
  const subscription = domainEventBus.on<RateLimitTriggeredEvent>(
    'rate_limit.triggered',
    async (event) => {
      // Broadcast to WebSocket clients
      logger.info('[Integration] Rate limit triggered, broadcasting:', {
        provider: event.payload.provider,
        retryAfter: event.payload.retryAfter,
      });
      // Would emit WebSocket event to all connected clients
    }
  );

  return subscription.unsubscribe;
}

// ============================================
// Global Event Logger (for debugging/monitoring)
// ============================================

export function setupEventLogger(options?: {
  filter?: (event: DomainEvent) => boolean;
  logLevel?: 'debug' | 'info' | 'warn';
}): () => void {
  const subscription = domainEventBus.onAll(async (event) => {
    if (options?.filter && !options.filter(event)) {
      return;
    }

    const logMessage = `[EventBus] ${event.type} from ${event.source}`;

    switch (options?.logLevel) {
      case 'debug':
        logger.debug(logMessage, event);
        break;
      case 'warn':
        logger.warn(logMessage, event);
        break;
      default:
        logger.info(logMessage, { id: event.id, correlationId: event.correlationId });
    }
  });

  return subscription.unsubscribe;
}

// ============================================
// Initialize All Integrations
// ============================================

let cleanupFunctions: Array<() => void> = [];

export function initializeIntegrations(): void {
  // Prevent double initialization
  if (cleanupFunctions.length > 0) {
    logger.warn('[Domain] Integrations already initialized');
    return;
  }

  cleanupFunctions = [
    setupChatToKanbanIntegration(),
    setupKanbanToPlanIntegration(),
    setupLearningToRateLimitIntegration(),
    setupRateLimitBroadcastIntegration(),
  ];

  logger.info('[Domain] All integrations initialized');
}

export function shutdownIntegrations(): void {
  cleanupFunctions.forEach((cleanup) => cleanup());
  cleanupFunctions = [];
  logger.info('[Domain] All integrations shut down');
}

// ============================================
// Export Integration Status
// ============================================

export function getIntegrationStatus(): {
  initialized: boolean;
  integrationCount: number;
  handlerCount: number;
  eventHistory: number;
} {
  const metrics = domainEventBus.getMetrics();
  return {
    initialized: cleanupFunctions.length > 0,
    integrationCount: cleanupFunctions.length,
    handlerCount: metrics.handlerCount,
    eventHistory: metrics.historySize,
  };
}
