// @ts-nocheck
/**
 * NCO v2.0 WebSocket Client for Real-time Task Updates
 *
 * WebSocket URL: ws://localhost:6201
 *
 * Features:
 * - Exponential backoff reconnection
 * - Connection state management
 * - Message queuing during disconnection
 * - Heartbeat/ping-pong mechanism
 * - Automatic reconnection with jitter
 */

import type { AIProvider, TaskResult } from './nco-client';

export interface NCOWebSocketConfig {
  url?: string;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  heartbeatInterval?: number;
  heartbeatTimeout?: number;
  maxBackoffTime?: number;
  enableMessageQueue?: boolean;
  maxQueueSize?: number;
}

export type WebSocketEventType =
  | 'connected'
  | 'disconnected'
  | 'reconnecting'
  | 'task_start'
  | 'task_progress'
  | 'task_complete'
  | 'task_failed'
  | 'task_chunk'
  | 'error'
  | 'pong';

export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'failed';

export interface WebSocketEvent {
  type: WebSocketEventType;
  taskId?: string;
  ai?: AIProvider;
  progress?: number;
  result?: TaskResult;
  chunk?: string;
  error?: string;
  timestamp: number;
}

/**
 * Incoming WebSocket message from server
 */
export interface IncomingWebSocketMessage {
  type: WebSocketEventType;
  taskId?: string;
  ai?: AIProvider;
  progress?: number;
  result?: TaskResult;
  chunk?: string;
  error?: string;
  timestamp?: number;
}

/**
 * Outgoing WebSocket message to server
 */
export interface OutgoingWebSocketMessage {
  type: 'subscribe' | 'unsubscribe' | 'ping' | 'pong';
  taskId?: string;
  ai?: AIProvider;
  timestamp?: number;
}

type EventHandler = (event: WebSocketEvent) => void;

const DEFAULT_CONFIG: Required<NCOWebSocketConfig> = {
  url: import.meta.env.VITE_NCO_WS_URL || process.env.LOCALHOST || process.env.LOCALHOST || 'ws://localhost:6201',
  reconnectInterval: 1000, // Start with 1 second
  maxReconnectAttempts: 15,
  heartbeatInterval: 30000, // 30 seconds
  heartbeatTimeout: 5000, // 5 seconds to wait for pong
  maxBackoffTime: 30000, // Max 30 seconds backoff
  enableMessageQueue: true,
  maxQueueSize: 100,
};

export class NCOWebSocket {
  private config: Required<NCOWebSocketConfig>;
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimeout: number | null = null;
  private eventHandlers: Map<WebSocketEventType, Set<EventHandler>> = new Map();
  private isIntentionallyClosed = false;

  // Connection state management
  private connectionState: ConnectionState = 'disconnected';

  // Message queue for offline messages
  private messageQueue: OutgoingWebSocketMessage[] = [];

  // Heartbeat mechanism
  private heartbeatInterval: number | null = null;
  private heartbeatTimeout: number | null = null;
  private lastPongTimestamp = 0;

  // Reconnection backoff
  private currentBackoffTime = 0;

  constructor(config: NCOWebSocketConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.currentBackoffTime = this.config.reconnectInterval;
  }

  /**
   * Connect to NCO WebSocket server
   */
  connect(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.warn('[NCO WebSocket] Already connected');
      return;
    }

    // Update connection state
    this.setConnectionState(
      this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting'
    );

    this.isIntentionallyClosed = false;

    try {
      this.ws = new WebSocket(this.config.url);

      this.ws.onopen = () => {
        console.log('[NCO WebSocket] Connected to', this.config.url);
        this.handleConnectionOpen();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleMessage(data);
        } catch (error) {
          console.error('[NCO WebSocket] Failed to parse message:', error);
        }
      };

      this.ws.onerror = (error) => {
        console.error('[NCO WebSocket] Error:', error);
        this.setConnectionState('disconnected');
        this.emit({
          type: 'error',
          error: 'WebSocket connection error',
          timestamp: Date.now(),
        });
      };

      this.ws.onclose = (event) => {
        console.log('[NCO WebSocket] Disconnected', {
          code: event.code,
          reason: event.reason,
          wasClean: event.wasClean,
        });

        this.handleConnectionClose();
      };
    } catch (error) {
      console.error('[NCO WebSocket] Connection failed:', error);
      this.setConnectionState('disconnected');
      this.attemptReconnect();
    }
  }

  /**
   * Handle successful connection
   */
  private handleConnectionOpen(): void {
    this.setConnectionState('connected');
    this.reconnectAttempts = 0;
    this.currentBackoffTime = this.config.reconnectInterval;

    // Start heartbeat
    this.startHeartbeat();

    // Flush queued messages
    this.flushMessageQueue();

    this.emit({
      type: 'connected',
      timestamp: Date.now(),
    });
  }

  /**
   * Handle connection close
   */
  private handleConnectionClose(): void {
    this.setConnectionState('disconnected');
    this.stopHeartbeat();

    this.emit({
      type: 'disconnected',
      timestamp: Date.now(),
    });

    if (!this.isIntentionallyClosed) {
      this.attemptReconnect();
    }
  }

  /**
   * Disconnect from WebSocket
   */
  disconnect(): void {
    this.isIntentionallyClosed = true;
    this.setConnectionState('disconnected');

    // Clear all timers
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    this.stopHeartbeat();

    // Clear message queue
    this.messageQueue = [];

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Subscribe to a task for real-time updates
   */
  subscribeToTask(taskId: string, ai: AIProvider): void {
    this.send({
      type: 'subscribe',
      taskId,
      ai,
    });
  }

  /**
   * Unsubscribe from task updates
   */
  unsubscribeFromTask(taskId: string): void {
    this.send({
      type: 'unsubscribe',
      taskId,
    });
  }

  /**
   * Add event listener
   */
  on(eventType: WebSocketEventType, handler: EventHandler): () => void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, new Set());
    }

    this.eventHandlers.get(eventType)!.add(handler);

    // Return unsubscribe function
    return () => {
      this.eventHandlers.get(eventType)?.delete(handler);
    };
  }

  /**
   * Remove event listener
   */
  off(eventType: WebSocketEventType, handler: EventHandler): void {
    this.eventHandlers.get(eventType)?.delete(handler);
  }

  /**
   * Get connection status
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Get current connection state
   */
  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Set connection state and emit state change event
   */
  private setConnectionState(state: ConnectionState): void {
    const previousState = this.connectionState;
    this.connectionState = state;

    if (previousState !== state) {
      console.log(`[NCO WebSocket] State: ${previousState} -> ${state}`);

      // Emit reconnecting event
      if (state === 'reconnecting') {
        this.emit({
          type: 'reconnecting',
          timestamp: Date.now(),
        });
      }
    }
  }

  /**
   * Handle incoming WebSocket message
   */
  private handleMessage(data: IncomingWebSocketMessage): void {
    // Handle pong response for heartbeat
    if (data.type === 'pong') {
      this.handlePong();
      return;
    }

    const event: WebSocketEvent = {
      ...data,
      timestamp: data.timestamp || Date.now(),
    };

    this.emit(event);
  }

  /**
   * Emit event to listeners
   */
  private emit(event: WebSocketEvent): void {
    const handlers = this.eventHandlers.get(event.type);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error(`[NCO WebSocket] Error in ${event.type} handler:`, error);
        }
      });
    }
  }

  /**
   * Send message to server
   */
  private send(message: OutgoingWebSocketMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('[NCO WebSocket] Cannot send message: Not connected');

      // Queue message if enabled
      if (this.config.enableMessageQueue) {
        this.queueMessage(message);
      }
    }
  }

  /**
   * Queue message for sending when connection is restored
   */
  private queueMessage(message: OutgoingWebSocketMessage): void {
    if (this.messageQueue.length >= this.config.maxQueueSize) {
      console.warn('[NCO WebSocket] Message queue full, dropping oldest message');
      this.messageQueue.shift();
    }

    this.messageQueue.push(message);
    console.log(
      `[NCO WebSocket] Queued message (${this.messageQueue.length}/${this.config.maxQueueSize})`
    );
  }

  /**
   * Flush queued messages after reconnection
   */
  private flushMessageQueue(): void {
    if (this.messageQueue.length === 0) {
      return;
    }

    console.log(`[NCO WebSocket] Flushing ${this.messageQueue.length} queued messages`);

    const messages = [...this.messageQueue];
    this.messageQueue = [];

    messages.forEach((message) => {
      this.send(message);
    });
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private attemptReconnect(): void {
    if (
      this.isIntentionallyClosed ||
      this.reconnectAttempts >= this.config.maxReconnectAttempts
    ) {
      console.log('[NCO WebSocket] Max reconnection attempts reached');
      this.setConnectionState('failed');
      return;
    }

    this.reconnectAttempts++;
    this.setConnectionState('reconnecting');

    // Calculate exponential backoff with jitter
    const backoffTime = Math.min(
      this.currentBackoffTime * Math.pow(2, this.reconnectAttempts - 1),
      this.config.maxBackoffTime
    );

    // Add random jitter (0-20% of backoff time)
    const jitter = Math.random() * 0.2 * backoffTime;
    const reconnectDelay = backoffTime + jitter;

    console.log(
      `[NCO WebSocket] Reconnecting in ${Math.round(reconnectDelay)}ms... (${this.reconnectAttempts}/${this.config.maxReconnectAttempts})`
    );

    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, reconnectDelay) as unknown as number;
  }

  /**
   * Start heartbeat mechanism
   */
  private startHeartbeat(): void {
    this.stopHeartbeat();

    this.heartbeatInterval = setInterval(() => {
      this.sendPing();
    }, this.config.heartbeatInterval) as unknown as number;
  }

  /**
   * Stop heartbeat mechanism
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
      this.heartbeatTimeout = null;
    }
  }

  /**
   * Send ping to server
   */
  private sendPing(): void {
    if (!this.isConnected()) {
      return;
    }

    this.send({
      type: 'ping',
      timestamp: Date.now(),
    });

    // Set timeout to wait for pong
    this.heartbeatTimeout = setTimeout(() => {
      console.warn('[NCO WebSocket] Heartbeat timeout - no pong received');

      // Close connection to trigger reconnection
      if (this.ws) {
        this.ws.close();
      }
    }, this.config.heartbeatTimeout) as unknown as number;
  }

  /**
   * Handle pong response
   */
  private handlePong(): void {
    this.lastPongTimestamp = Date.now();

    // Clear heartbeat timeout
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
      this.heartbeatTimeout = null;
    }

    console.log('[NCO WebSocket] Heartbeat: pong received');
  }

  /**
   * Get queued message count
   */
  getQueuedMessageCount(): number {
    return this.messageQueue.length;
  }

  /**
   * Get reconnection attempts
   */
  getReconnectAttempts(): number {
    return this.reconnectAttempts;
  }

  /**
   * Get last pong timestamp
   */
  getLastPongTimestamp(): number {
    return this.lastPongTimestamp;
  }
}

/**
 * Singleton instance
 */
export const ncoWebSocket = new NCOWebSocket();
// @ts-nocheck
