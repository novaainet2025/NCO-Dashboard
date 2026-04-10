/**
import { Bus, Send, Store } from 'lucide-react';

 * NCO Dashboard Workflow Event Bus
 *
 * 이벤트 기반 아키텍처의 핵심 모듈
 * Redis Pub/Sub 지원 및 로컬 폴백
 */

import type {
  WorkflowEvent,
  WorkflowEventType,
  WorkflowEventHandler,
  EventBusConfig,
} from './types';

import { taskLogger } from '../logger';
// Generate unique event ID
const generateEventId = (): string =>
  `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

/**
 * Workflow Event Bus
 * Singleton pattern for global event management
 */
class WorkflowEventBus {
  private static instance: WorkflowEventBus;
  private handlers: Map<WorkflowEventType, Set<WorkflowEventHandler>>;
  private wildcardHandlers: Set<WorkflowEventHandler>;
  private eventHistory: WorkflowEvent[];
  private config: EventBusConfig;
  private isConnected: boolean = false;
  private pendingEvents: WorkflowEvent[] = [];

  private constructor(config: EventBusConfig = {}) {
    this.handlers = new Map();
    this.wildcardHandlers = new Set();
    this.eventHistory = [];
    this.config = {
      enablePersistence: true,
      maxRetries: 3,
      retryDelay: 1000,
      deadLetterQueue: true,
      ...config,
    };
  }

  static getInstance(config?: EventBusConfig): WorkflowEventBus {
    if (!WorkflowEventBus.instance) {
      WorkflowEventBus.instance = new WorkflowEventBus(config);
    }
    return WorkflowEventBus.instance;
  }

  /**
   * Subscribe to a specific event type
   */
  on<T = unknown>(
    eventType: WorkflowEventType,
    handler: WorkflowEventHandler<T>
  ): () => void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }
    this.handlers.get(eventType)!.add(handler as WorkflowEventHandler);

    // Return unsubscribe function
    return () => {
      this.handlers.get(eventType)?.delete(handler as WorkflowEventHandler);
    };
  }

  /**
   * Subscribe to all events (wildcard)
   */
  onAll(handler: WorkflowEventHandler): () => void {
    this.wildcardHandlers.add(handler);
    return () => {
      this.wildcardHandlers.delete(handler);
    };
  }

  /**
   * Subscribe to event once
   */
  once<T = unknown>(
    eventType: WorkflowEventType,
    handler: WorkflowEventHandler<T>
  ): () => void {
    const wrappedHandler: WorkflowEventHandler<T> = (event) => {
      this.handlers.get(eventType)?.delete(wrappedHandler as WorkflowEventHandler);
      return handler(event);
    };
    return this.on(eventType, wrappedHandler);
  }

  /**
   * Emit an event
   */
  async emit<T = unknown>(
    type: WorkflowEventType,
    payload: T,
    metadata?: WorkflowEvent['metadata']
  ): Promise<WorkflowEvent<T>> {
    const event: WorkflowEvent<T> = {
      id: generateEventId(),
      type,
      timestamp: Date.now(),
      source: 'workflow-event-bus',
      payload,
      metadata,
    };

    // Store in history
    this.eventHistory.push(event as WorkflowEvent);
    if (this.eventHistory.length > 1000) {
      this.eventHistory.shift();
    }

    // Persist to server if enabled
    if (this.config.enablePersistence) {
      this.persistEvent(event).catch(e => taskLogger.error('Event persist failed', e));
    }

    // Execute handlers
    await this.executeHandlers(event);

    return event;
  }

  /**
   * Execute handlers for an event
   */
  private async executeHandlers<T>(event: WorkflowEvent<T>): Promise<void> {
    const typeHandlers = this.handlers.get(event.type) || new Set();
    const allHandlers = [...typeHandlers, ...this.wildcardHandlers];

    const results = await Promise.allSettled(
      allHandlers.map((handler) => this.executeWithRetry(handler, event))
    );

    // Log failures
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        taskLogger.error(
          `[EventBus] Handler ${index} failed for event ${event.type}:`,
          result.reason
        );
        if (this.config.deadLetterQueue) {
          this.sendToDeadLetterQueue(event, result.reason);
        }
      }
    });
  }

  /**
   * Execute handler with retry logic
   */
  private async executeWithRetry<T>(
    handler: WorkflowEventHandler,
    event: WorkflowEvent<T>,
    attempt: number = 1
  ): Promise<void> {
    try {
      await handler(event as WorkflowEvent);
    } catch (error) {
      if (attempt < this.config.maxRetries!) {
        await new Promise((resolve) =>
          setTimeout(resolve, this.config.retryDelay! * attempt)
        );
        return this.executeWithRetry(handler, event, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * Persist event to server
   */
  private async persistEvent<T>(event: WorkflowEvent<T>): Promise<void> {
    try {
      await fetch('/api/workflow/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
      });
    } catch (error) {
      taskLogger.warn('[EventBus] Failed to persist event:', error);
      this.pendingEvents.push(event as WorkflowEvent);
    }
  }

  /**
   * Send failed event to dead letter queue
   */
  private sendToDeadLetterQueue<T>(
    event: WorkflowEvent<T>,
    error: unknown
  ): void {
    taskLogger.warn('[EventBus] Event sent to dead letter queue:', {
      eventId: event.id,
      type: event.type,
      error,
    });
    // Could persist to server or local storage for later processing
  }

  /**
   * Get event history
   */
  getHistory(filter?: {
    type?: WorkflowEventType;
    since?: number;
    limit?: number;
  }): WorkflowEvent[] {
    let events = [...this.eventHistory];

    if (filter?.type) {
      events = events.filter((e) => e.type === filter.type);
    }
    if (filter?.since) {
      const since = filter.since;
      events = events.filter((e) => e.timestamp >= since);
    }
    if (filter?.limit) {
      events = events.slice(-filter.limit);
    }

    return events;
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Get handler count
   */
  getHandlerCount(eventType?: WorkflowEventType): number {
    if (eventType) {
      return this.handlers.get(eventType)?.size || 0;
    }
    let count = this.wildcardHandlers.size;
    this.handlers.forEach((handlers) => {
      count += handlers.size;
    });
    return count;
  }

  /**
   * Remove all handlers
   */
  removeAllHandlers(): void {
    this.handlers.clear();
    this.wildcardHandlers.clear();
  }

  /**
   * Replay events from history
   */
  async replayEvents(
    filter?: { type?: WorkflowEventType; since?: number },
    handler?: WorkflowEventHandler
  ): Promise<void> {
    const events = this.getHistory(filter);
    for (const event of events) {
      if (handler) {
        await handler(event);
      } else {
        await this.executeHandlers(event);
      }
    }
  }
}

// Export singleton instance
export const eventBus = WorkflowEventBus.getInstance();

// Export class for testing
export { WorkflowEventBus };

// Convenience functions
export const emit = eventBus.emit.bind(eventBus);
export const on = eventBus.on.bind(eventBus);
export const once = eventBus.once.bind(eventBus);
export const onAll = eventBus.onAll.bind(eventBus);
