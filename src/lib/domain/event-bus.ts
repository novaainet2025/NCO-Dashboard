/**
 * NCO Dashboard Unified Domain Event Bus
 *
 * 통합 도메인 이벤트 버스 - 모든 기능 간 이벤트 기반 통신의 중심
 *
 * Features:
 * - Type-safe event publishing/subscribing
 * - Event correlation and causation tracking
 * - Event history with replay capability
 * - Dead letter queue for failed handlers
 * - Metrics collection for monitoring
 *
 * @see .nco-rules/NCO-ARCHITECTURE.md
 */

import type {
  DomainEvent,
  DomainEventType,
  DomainEventHandler,
  DomainSource,
  EventSubscription,
  DomainEventBase,
} from './event-types';

// ============================================
// Configuration
// ============================================

export interface EventBusConfig {
  maxHistorySize?: number;
  enablePersistence?: boolean;
  persistenceEndpoint?: string;
  enableMetrics?: boolean;
  deadLetterQueueSize?: number;
  retryAttempts?: number;
  retryDelayMs?: number;
}

const DEFAULT_CONFIG: Required<EventBusConfig> = {
  maxHistorySize: 1000,
  enablePersistence: false,
  persistenceEndpoint: '/api/events',
  enableMetrics: true,
  deadLetterQueueSize: 100,
  retryAttempts: 3,
  retryDelayMs: 1000,
};

// ============================================
// Event Bus Metrics
// ============================================

interface EventMetrics {
  totalEventsPublished: number;
  totalEventsHandled: number;
  failedHandlers: number;
  eventsByType: Map<DomainEventType, number>;
  eventsBySource: Map<DomainSource, number>;
  averageHandlerLatency: number;
  lastEventTimestamp: number;
}

// ============================================
// Dead Letter Queue Entry
// ============================================

interface DeadLetterEntry {
  event: DomainEvent;
  error: Error;
  timestamp: number;
  handlerName?: string;
  retryCount: number;
}

// ============================================
// Domain Event Bus Implementation
// ============================================

class DomainEventBus {
  private static instance: DomainEventBus;
  private config: Required<EventBusConfig>;
  private handlers: Map<DomainEventType, Set<DomainEventHandler>>;
  private wildcardHandlers: Set<DomainEventHandler>;
  private eventHistory: DomainEvent[];
  private deadLetterQueue: DeadLetterEntry[];
  private metrics: EventMetrics;
  private correlationContext: Map<string, string>;
  private handlerLatencies: number[];

  private constructor(config: EventBusConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.handlers = new Map();
    this.wildcardHandlers = new Set();
    this.eventHistory = [];
    this.deadLetterQueue = [];
    this.correlationContext = new Map();
    this.handlerLatencies = [];
    this.metrics = {
      totalEventsPublished: 0,
      totalEventsHandled: 0,
      failedHandlers: 0,
      eventsByType: new Map(),
      eventsBySource: new Map(),
      averageHandlerLatency: 0,
      lastEventTimestamp: 0,
    };
  }

  static getInstance(config?: EventBusConfig): DomainEventBus {
    if (!DomainEventBus.instance) {
      DomainEventBus.instance = new DomainEventBus(config);
    }
    return DomainEventBus.instance;
  }

  // ============================================
  // Event Publishing
  // ============================================

  /**
   * Publish an event to all subscribers
   */
  async publish<T extends DomainEvent>(event: Omit<T, 'id' | 'timestamp'>): Promise<T> {
    const fullEvent = this.enrichEvent(event);

    // Update metrics
    this.updatePublishMetrics(fullEvent);

    // Store in history
    this.addToHistory(fullEvent);

    // Persist if enabled
    if (this.config.enablePersistence) {
      this.persistEvent(fullEvent).catch(() => {
        // Silent fail for persistence
      });
    }

    // Execute handlers
    await this.executeHandlers(fullEvent);

    return fullEvent as T;
  }

  /**
   * Publish multiple events in order
   */
  async publishBatch(events: Array<Omit<DomainEvent, 'id' | 'timestamp'>>): Promise<DomainEvent[]> {
    const results: DomainEvent[] = [];
    for (const event of events) {
      results.push(await this.publish(event));
    }
    return results;
  }

  /**
   * Enrich event with id, timestamp, and correlation context
   */
  private enrichEvent<T extends DomainEvent>(event: Omit<T, 'id' | 'timestamp'>): T {
    const correlationId = event.correlationId || this.generateId();

    return {
      ...event,
      id: this.generateId(),
      timestamp: Date.now(),
      correlationId,
    } as T;
  }

  private generateId(): string {
    return `evt_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  // ============================================
  // Event Subscribing
  // ============================================

  /**
   * Subscribe to a specific event type
   */
  on<T extends DomainEvent>(
    eventType: T['type'],
    handler: DomainEventHandler<T>
  ): EventSubscription {
    if (!this.handlers.has(eventType as DomainEventType)) {
      this.handlers.set(eventType as DomainEventType, new Set());
    }
    this.handlers.get(eventType as DomainEventType)!.add(handler as DomainEventHandler);

    return {
      unsubscribe: () => {
        this.handlers.get(eventType as DomainEventType)?.delete(handler as DomainEventHandler);
      },
    };
  }

  /**
   * Subscribe to multiple event types
   */
  onMany<T extends DomainEvent>(
    eventTypes: T['type'][],
    handler: DomainEventHandler<T>
  ): EventSubscription {
    const subscriptions = eventTypes.map((type) => this.on(type, handler));

    return {
      unsubscribe: () => {
        subscriptions.forEach((sub) => sub.unsubscribe());
      },
    };
  }

  /**
   * Subscribe to all events (wildcard)
   */
  onAll(handler: DomainEventHandler): EventSubscription {
    this.wildcardHandlers.add(handler);

    return {
      unsubscribe: () => {
        this.wildcardHandlers.delete(handler);
      },
    };
  }

  /**
   * Subscribe to event once
   */
  once<T extends DomainEvent>(
    eventType: T['type'],
    handler: DomainEventHandler<T>
  ): EventSubscription {
    const wrappedHandler: DomainEventHandler<T> = async (event) => {
      subscription.unsubscribe();
      await handler(event);
    };
    const subscription = this.on(eventType, wrappedHandler);
    return subscription;
  }

  /**
   * Subscribe to events from a specific source
   */
  onSource(
    source: DomainSource,
    handler: DomainEventHandler
  ): EventSubscription {
    const wrappedHandler: DomainEventHandler = (event) => {
      if (event.source === source) {
        return handler(event);
      }
    };
    this.wildcardHandlers.add(wrappedHandler);

    return {
      unsubscribe: () => {
        this.wildcardHandlers.delete(wrappedHandler);
      },
    };
  }

  // ============================================
  // Handler Execution
  // ============================================

  private async executeHandlers(event: DomainEvent): Promise<void> {
    const typeHandlers = this.handlers.get(event.type) || new Set();
    const allHandlers = [...typeHandlers, ...this.wildcardHandlers];

    const results = await Promise.allSettled(
      allHandlers.map((handler) => this.executeWithRetry(handler, event))
    );

    // Update metrics
    results.forEach((result) => {
      if (result.status === 'fulfilled') {
        this.metrics.totalEventsHandled++;
      } else {
        this.metrics.failedHandlers++;
        this.addToDeadLetterQueue(event, result.reason);
      }
    });
  }

  private async executeWithRetry(
    handler: DomainEventHandler,
    event: DomainEvent,
    attempt: number = 1
  ): Promise<void> {
    const startTime = Date.now();

    try {
      await handler(event);

      // Record latency
      const latency = Date.now() - startTime;
      this.recordLatency(latency);
    } catch (error) {
      if (attempt < this.config.retryAttempts) {
        await this.delay(this.config.retryDelayMs * attempt);
        return this.executeWithRetry(handler, event, attempt + 1);
      }
      throw error;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ============================================
  // Event History
  // ============================================

  private addToHistory(event: DomainEvent): void {
    this.eventHistory.push(event);
    if (this.eventHistory.length > this.config.maxHistorySize) {
      this.eventHistory.shift();
    }
  }

  /**
   * Get event history with optional filters
   */
  getHistory(filter?: {
    type?: DomainEventType;
    source?: DomainSource;
    since?: number;
    until?: number;
    correlationId?: string;
    limit?: number;
  }): DomainEvent[] {
    let events = [...this.eventHistory];

    if (filter?.type) {
      events = events.filter((e) => e.type === filter.type);
    }
    if (filter?.source) {
      events = events.filter((e) => e.source === filter.source);
    }
    if (filter?.since) {
      events = events.filter((e) => e.timestamp >= filter.since!);
    }
    if (filter?.until) {
      events = events.filter((e) => e.timestamp <= filter.until!);
    }
    if (filter?.correlationId) {
      events = events.filter((e) => e.correlationId === filter.correlationId);
    }
    if (filter?.limit) {
      events = events.slice(-filter.limit);
    }

    return events;
  }

  /**
   * Replay events from history
   */
  async replay(filter?: Parameters<typeof this.getHistory>[0]): Promise<void> {
    const events = this.getHistory(filter);
    for (const event of events) {
      await this.executeHandlers(event);
    }
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  // ============================================
  // Dead Letter Queue
  // ============================================

  private addToDeadLetterQueue(event: DomainEvent, error: Error): void {
    const entry: DeadLetterEntry = {
      event,
      error,
      timestamp: Date.now(),
      retryCount: 0,
    };

    this.deadLetterQueue.push(entry);
    if (this.deadLetterQueue.length > this.config.deadLetterQueueSize) {
      this.deadLetterQueue.shift();
    }
  }

  /**
   * Get dead letter queue entries
   */
  getDeadLetterQueue(): DeadLetterEntry[] {
    return [...this.deadLetterQueue];
  }

  /**
   * Retry failed events from dead letter queue
   */
  async retryDeadLetters(): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;

    const entries = [...this.deadLetterQueue];
    this.deadLetterQueue = [];

    for (const entry of entries) {
      try {
        await this.executeHandlers(entry.event);
        success++;
      } catch {
        entry.retryCount++;
        if (entry.retryCount < this.config.retryAttempts) {
          this.deadLetterQueue.push(entry);
        }
        failed++;
      }
    }

    return { success, failed };
  }

  // ============================================
  // Metrics
  // ============================================

  private updatePublishMetrics(event: DomainEvent): void {
    this.metrics.totalEventsPublished++;
    this.metrics.lastEventTimestamp = event.timestamp;

    // Update by type
    const typeCount = this.metrics.eventsByType.get(event.type) || 0;
    this.metrics.eventsByType.set(event.type, typeCount + 1);

    // Update by source
    const sourceCount = this.metrics.eventsBySource.get(event.source) || 0;
    this.metrics.eventsBySource.set(event.source, sourceCount + 1);
  }

  private recordLatency(latencyMs: number): void {
    this.handlerLatencies.push(latencyMs);
    if (this.handlerLatencies.length > 100) {
      this.handlerLatencies.shift();
    }
    this.metrics.averageHandlerLatency =
      this.handlerLatencies.reduce((a, b) => a + b, 0) / this.handlerLatencies.length;
  }

  /**
   * Get current metrics
   */
  getMetrics(): EventMetrics & { handlerCount: number; historySize: number } {
    return {
      ...this.metrics,
      eventsByType: new Map(this.metrics.eventsByType),
      eventsBySource: new Map(this.metrics.eventsBySource),
      handlerCount: this.getHandlerCount(),
      historySize: this.eventHistory.length,
    };
  }

  /**
   * Get total handler count
   */
  getHandlerCount(): number {
    let count = this.wildcardHandlers.size;
    this.handlers.forEach((handlers) => {
      count += handlers.size;
    });
    return count;
  }

  // ============================================
  // Persistence
  // ============================================

  private async persistEvent(event: DomainEvent): Promise<void> {
    try {
      await fetch(this.config.persistenceEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
      });
    } catch {
      // Silent fail - event is still in memory history
    }
  }

  // ============================================
  // Cleanup
  // ============================================

  /**
   * Remove all handlers for a specific event type
   */
  removeHandlers(eventType: DomainEventType): void {
    this.handlers.delete(eventType);
  }

  /**
   * Remove all handlers
   */
  removeAllHandlers(): void {
    this.handlers.clear();
    this.wildcardHandlers.clear();
  }

  /**
   * Reset the entire bus (for testing)
   */
  reset(): void {
    this.removeAllHandlers();
    this.clearHistory();
    this.deadLetterQueue = [];
    this.handlerLatencies = [];
    this.metrics = {
      totalEventsPublished: 0,
      totalEventsHandled: 0,
      failedHandlers: 0,
      eventsByType: new Map(),
      eventsBySource: new Map(),
      averageHandlerLatency: 0,
      lastEventTimestamp: 0,
    };
  }
}

// ============================================
// Singleton Export
// ============================================

export const domainEventBus = DomainEventBus.getInstance();

// ============================================
// Convenience Functions
// ============================================

export const publish = domainEventBus.publish.bind(domainEventBus);
export const on = domainEventBus.on.bind(domainEventBus);
export const once = domainEventBus.once.bind(domainEventBus);
export const onAll = domainEventBus.onAll.bind(domainEventBus);
export const onSource = domainEventBus.onSource.bind(domainEventBus);
export const getHistory = domainEventBus.getHistory.bind(domainEventBus);
export const getMetrics = domainEventBus.getMetrics.bind(domainEventBus);

// Export class for testing
export { DomainEventBus };
