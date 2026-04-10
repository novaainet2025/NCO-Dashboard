import type { SSEEvent, TaskUpdateEvent } from '../types/sse';

type EventHandler = (event: SSEEvent) => void;

/**
 * SSE Client for real-time events
 * Note: NCO Gateway may not support SSE. In NCO-only mode,
 * real-time updates come via WebSocket (/nco-ws) instead.
 * This client gracefully falls back when SSE is unavailable.
 */
export class SSEClient {
  private eventSource: EventSource | null = null;
  private handlers: Map<string, Set<EventHandler>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3; // Reduced for faster fallback in NCO mode
  private reconnectDelay = 1000; // Start with 1 second
  private reconnectTimer: number | null = null;
  private url: string;
  private disabled: boolean = true; // NCO-only mode: SSE disabled by default, use WebSocket instead

  constructor(url: string = '/api/events') {
    this.url = url;
    // NCO Dashboard uses WebSocket for real-time updates, not SSE
    // SSE endpoint doesn't exist in NCO Gateway
    this.disabled = true;
  }

  connect(): void {
    // Skip if disabled (NCO mode doesn't support SSE)
    if (this.disabled) {
      // Silent - no console spam, WebSocket handles real-time updates
      return;
    }

    if (this.eventSource) {
      return; // Already connected
    }

    try {
      this.eventSource = new EventSource(this.url);

      this.eventSource.onopen = () => {
        // [REMOVED] console.log('[SSE] Connected to event stream');
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
      };

      this.eventSource.onerror = (error) => {
        // In NCO-only mode, SSE endpoint doesn't exist
        // Disable after max attempts to prevent console spam
        if (this.reconnectAttempts >= this.maxReconnectAttempts - 1) {
          // [REMOVED] console.log('[SSE] SSE not available in NCO mode, disabling. Use WebSocket for real-time updates.');
          this.disabled = true;
          this.disconnect();
          return;
        }
        this.handleConnectionError();
      };

      // Listen for all SSE event types
      this.eventSource.addEventListener('task_created', this.handleEvent.bind(this));
      this.eventSource.addEventListener('task_updated', this.handleEvent.bind(this));
      this.eventSource.addEventListener('task_completed', this.handleEvent.bind(this));
      this.eventSource.addEventListener('task_failed', this.handleEvent.bind(this));
      this.eventSource.addEventListener('task_deleted', this.handleEvent.bind(this));
      this.eventSource.addEventListener('tasks_bulk_deleted', this.handleEvent.bind(this));
      this.eventSource.addEventListener('daemon_status_changed', this.handleEvent.bind(this));
      this.eventSource.addEventListener('stats_updated', this.handleEvent.bind(this));
    } catch (error) {
      // [REMOVED] console.error('[SSE] Failed to create EventSource:', error);
      this.scheduleReconnect();
    }
  }

  private handleEvent(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      const sseEvent: SSEEvent = {
        type: event.type as any,
        data,
        timestamp: new Date().toISOString(),
      };

      // Emit to specific event handlers
      const handlers = this.handlers.get(event.type);
      if (handlers) {
        handlers.forEach((handler) => handler(sseEvent));
      }

      // Emit to wildcard handlers
      const wildcardHandlers = this.handlers.get('*');
      if (wildcardHandlers) {
        wildcardHandlers.forEach((handler) => handler(sseEvent));
      }
    } catch (error) {
      // [REMOVED] console.error('[SSE] Failed to parse event data:', error);
    }
  }

  private handleConnectionError(): void {
    this.disconnect();
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      // [REMOVED] console.error('[SSE] Max reconnection attempts reached');
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts),
      30000 // Max 30 seconds
    );

    // [REMOVED] console.log(`[SSE] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts + 1}/${this.maxReconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++;
      this.connect();
    }, delay) as unknown as number;
  }

  on(eventType: string, handler: EventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }
    this.handlers.get(eventType)!.add(handler);
  }

  off(eventType: string, handler: EventHandler): void {
    const handlers = this.handlers.get(eventType);
    if (handlers) {
      handlers.delete(handler);
      if (handlers.size === 0) {
        this.handlers.delete(eventType);
      }
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
      // [REMOVED] console.log('[SSE] Disconnected from event stream');
    }
  }

  isConnected(): boolean {
    return this.eventSource?.readyState === EventSource.OPEN;
  }
}

// Global singleton instance
let sseClient: SSEClient | null = null;

export function getSSEClient(): SSEClient {
  if (!sseClient) {
    sseClient = new SSEClient();
  }
  return sseClient;
}

// Typed event helpers
export function onTaskCreated(handler: (data: TaskUpdateEvent) => void): () => void {
  const client = getSSEClient();
  const eventHandler = (event: SSEEvent) => handler(event.data as TaskUpdateEvent);
  client.on('task_created', eventHandler);
  return () => client.off('task_created', eventHandler);
}

export function onTaskUpdated(handler: (data: TaskUpdateEvent) => void): () => void {
  const client = getSSEClient();
  const eventHandler = (event: SSEEvent) => handler(event.data as TaskUpdateEvent);
  client.on('task_updated', eventHandler);
  return () => client.off('task_updated', eventHandler);
}

export function onTaskCompleted(handler: (data: TaskUpdateEvent) => void): () => void {
  const client = getSSEClient();
  const eventHandler = (event: SSEEvent) => handler(event.data as TaskUpdateEvent);
  client.on('task_completed', eventHandler);
  return () => client.off('task_completed', eventHandler);
}

export function onTaskFailed(handler: (data: TaskUpdateEvent) => void): () => void {
  const client = getSSEClient();
  const eventHandler = (event: SSEEvent) => handler(event.data as TaskUpdateEvent);
  client.on('task_failed', eventHandler);
  return () => client.off('task_failed', eventHandler);
}

export function onTaskDeleted(handler: (data: { taskId: string }) => void): () => void {
  const client = getSSEClient();
  const eventHandler = (event: SSEEvent) => handler(event.data as { taskId: string });
  client.on('task_deleted', eventHandler);
  return () => client.off('task_deleted', eventHandler);
}

export function onTasksBulkDeleted(handler: (data: { taskIds: string[], deletedCount: number }) => void): () => void {
  const client = getSSEClient();
  const eventHandler = (event: SSEEvent) => handler(event.data as { taskIds: string[], deletedCount: number });
  client.on('tasks_bulk_deleted', eventHandler);
  return () => client.off('tasks_bulk_deleted', eventHandler);
}

export function onDaemonStatusChanged(handler: (data: any) => void): () => void {
  const client = getSSEClient();
  const eventHandler = (event: SSEEvent) => handler(event.data);
  client.on('daemon_status_changed', eventHandler);
  return () => client.off('daemon_status_changed', eventHandler);
}

export function onStatsUpdated(handler: (data: any) => void): () => void {
  const client = getSSEClient();
  const eventHandler = (event: SSEEvent) => handler(event.data);
  client.on('stats_updated', eventHandler);
  return () => client.off('stats_updated', eventHandler);
}
