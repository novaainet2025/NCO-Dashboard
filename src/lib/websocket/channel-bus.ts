/**
 * NCO Dashboard WebSocket Channel Bus
 *
 * 채널/네임스페이스 기반 WebSocket 추상화 레이어
 *
 * 토론 결과 반영 (2026-01-19):
 * - 채널/네임스페이스 설계: chat:*, kanban:*, plan:*, system:*
 * - 백프레셔 & 재접속 전략
 * - 추상화 계층: 엄격한 타입으로 이벤트 관리
 *
 * @see .nco-rules/NCO-ARCHITECTURE.md
 */

import { domainEventBus } from '../domain/event-bus';

// ============================================
// Channel Types
// ============================================

export type ChannelNamespace =
  | 'chat'
  | 'kanban'
  | 'plan'
  | 'learning'
  | 'figma'
  | 'workflow'
  | 'system';

export interface Channel {
  namespace: ChannelNamespace;
  id: string;
  fullPath: string; // e.g., "chat:session_123"
}

export interface ChannelMessage<T = unknown> {
  channel: string;
  type: string;
  payload: T;
  timestamp: number;
  correlationId?: string;
  version?: number; // For state sync
}

export type ChannelHandler<T = unknown> = (message: ChannelMessage<T>) => void | Promise<void>;

// ============================================
// Typed Channel Events
// ============================================

export interface ChatChannelEvents {
  'message:created': { messageId: string; content: string; sender: string };
  'message:chunk': { messageId: string; chunk: string; index: number };
  'session:started': { sessionId: string; participants: string[] };
  'session:ended': { sessionId: string; summary?: string };
  'typing:start': { userId: string };
  'typing:stop': { userId: string };
}

export interface KanbanChannelEvents {
  'task:created': { taskId: string; title: string; status: string };
  'task:updated': { taskId: string; changes: Record<string, unknown> };
  'task:moved': { taskId: string; fromStatus: string; toStatus: string; position: number };
  'task:deleted': { taskId: string };
  'board:sync': { tasks: Array<{ id: string; status: string; position: number }> };
}

export interface PlanChannelEvents {
  'plan:created': { planId: string; title: string };
  'plan:updated': { planId: string; changes: Record<string, unknown> };
  'phase:completed': { planId: string; phaseName: string };
  'progress:changed': { planId: string; progress: number };
}

export interface SystemChannelEvents {
  'notification': { type: string; message: string; severity: 'info' | 'warning' | 'error' };
  'rate_limit': { provider: string; retryAfter: number };
  'health:changed': { component: string; status: string };
  'connection:status': { status: 'connected' | 'disconnected' | 'reconnecting' };
}

// ============================================
// Channel Bus Configuration
// ============================================

export interface ChannelBusConfig {
  wsUrl?: string;
  reconnectDelay?: number;
  maxReconnectAttempts?: number;
  heartbeatInterval?: number;
  messageQueueSize?: number;
  enableBackpressure?: boolean;
  backpressureThreshold?: number;
}

const DEFAULT_CONFIG: Required<ChannelBusConfig> = {
  wsUrl: 'ws://localhost:6201',
  reconnectDelay: 1000,
  maxReconnectAttempts: 10,
  heartbeatInterval: 30000,
  messageQueueSize: 100,
  enableBackpressure: true,
  backpressureThreshold: 50,
};

// ============================================
// Channel Bus Implementation
// ============================================

class WebSocketChannelBus {
  private static instance: WebSocketChannelBus;
  private config: Required<ChannelBusConfig>;
  private ws: WebSocket | null = null;
  private subscriptions: Map<string, Set<ChannelHandler>>;
  private wildcardSubscriptions: Map<ChannelNamespace, Set<ChannelHandler>>;
  private messageQueue: ChannelMessage[];
  private reconnectAttempts: number = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private connectionState: 'disconnected' | 'connecting' | 'connected' | 'reconnecting' = 'disconnected';
  private channelVersions: Map<string, number> = new Map();
  private pendingSync: Set<string> = new Set();

  private constructor(config: ChannelBusConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.subscriptions = new Map();
    this.wildcardSubscriptions = new Map();
    this.messageQueue = [];
  }

  static getInstance(config?: ChannelBusConfig): WebSocketChannelBus {
    if (!WebSocketChannelBus.instance) {
      WebSocketChannelBus.instance = new WebSocketChannelBus(config);
    }
    return WebSocketChannelBus.instance;
  }

  // ============================================
  // Connection Management
  // ============================================

  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    this.connectionState = 'connecting';

    try {
      this.ws = new WebSocket(this.config.wsUrl);

      this.ws.onopen = () => {
        this.connectionState = 'connected';
        this.reconnectAttempts = 0;
        this.startHeartbeat();
        this.flushMessageQueue();
        this.syncPendingChannels();
        this.emitConnectionEvent('connected');
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onclose = () => {
        this.connectionState = 'disconnected';
        this.stopHeartbeat();
        this.emitConnectionEvent('disconnected');
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        // Error will trigger close
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  disconnect(): void {
    this.reconnectAttempts = this.config.maxReconnectAttempts; // Prevent reconnection
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
    this.ws?.close();
    this.ws = null;
    this.connectionState = 'disconnected';
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
      return;
    }

    this.connectionState = 'reconnecting';
    this.emitConnectionEvent('reconnecting');

    const delay = this.config.reconnectDelay * Math.pow(2, this.reconnectAttempts);
    const jitter = Math.random() * 1000;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++;
      this.connect();
    }, delay + jitter);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
      }
    }, this.config.heartbeatInterval);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  // ============================================
  // Channel Subscription
  // ============================================

  /**
   * Subscribe to a specific channel
   * @example subscribe('chat:session_123', handler)
   */
  subscribe<T = unknown>(channel: string, handler: ChannelHandler<T>): () => void {
    if (!this.subscriptions.has(channel)) {
      this.subscriptions.set(channel, new Set());
      // Request sync for new channel subscription
      this.requestChannelSync(channel);
    }
    this.subscriptions.get(channel)!.add(handler as ChannelHandler);

    return () => {
      this.subscriptions.get(channel)?.delete(handler as ChannelHandler);
      if (this.subscriptions.get(channel)?.size === 0) {
        this.subscriptions.delete(channel);
      }
    };
  }

  /**
   * Subscribe to all channels in a namespace
   * @example subscribeNamespace('chat', handler)
   */
  subscribeNamespace<T = unknown>(namespace: ChannelNamespace, handler: ChannelHandler<T>): () => void {
    if (!this.wildcardSubscriptions.has(namespace)) {
      this.wildcardSubscriptions.set(namespace, new Set());
    }
    this.wildcardSubscriptions.get(namespace)!.add(handler as ChannelHandler);

    return () => {
      this.wildcardSubscriptions.get(namespace)?.delete(handler as ChannelHandler);
    };
  }

  // ============================================
  // Channel Publishing
  // ============================================

  /**
   * Publish a message to a channel
   */
  publish<T = unknown>(channel: string, type: string, payload: T, correlationId?: string): void {
    const message: ChannelMessage<T> = {
      channel,
      type,
      payload,
      timestamp: Date.now(),
      correlationId,
      version: this.getNextVersion(channel),
    };

    if (this.ws?.readyState === WebSocket.OPEN) {
      // Check backpressure
      if (this.config.enableBackpressure && this.messageQueue.length > this.config.backpressureThreshold) {
        this.handleBackpressure();
      }
      this.ws.send(JSON.stringify({ action: 'publish', ...message }));
    } else {
      this.queueMessage(message as ChannelMessage);
    }
  }

  /**
   * Send a direct message (not channel-based)
   */
  send(data: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  // ============================================
  // Message Handling
  // ============================================

  private handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      // Handle pong
      if (message.type === 'pong') {
        return;
      }

      // Handle channel message
      if (message.channel) {
        this.dispatchToSubscribers(message);
        this.updateChannelVersion(message.channel, message.version);
      }

      // Emit to domain event bus for cross-cutting concerns
      this.emitToDomainBus(message);
    } catch {
      // Invalid JSON - ignore
    }
  }

  private dispatchToSubscribers(message: ChannelMessage): void {
    // Direct channel subscribers
    const handlers = this.subscriptions.get(message.channel);
    handlers?.forEach((handler) => {
      try {
        handler(message);
      } catch {
        // Handler error - continue with others
      }
    });

    // Namespace wildcard subscribers
    const namespace = this.extractNamespace(message.channel);
    if (namespace) {
      const wildcardHandlers = this.wildcardSubscriptions.get(namespace);
      wildcardHandlers?.forEach((handler) => {
        try {
          handler(message);
        } catch {
          // Handler error - continue
        }
      });
    }
  }

  private extractNamespace(channel: string): ChannelNamespace | null {
    const parts = channel.split(':');
    if (parts.length > 0) {
      return parts[0] as ChannelNamespace;
    }
    return null;
  }

  // ============================================
  // Version & Sync Management
  // ============================================

  private getNextVersion(channel: string): number {
    const current = this.channelVersions.get(channel) || 0;
    const next = current + 1;
    this.channelVersions.set(channel, next);
    return next;
  }

  private updateChannelVersion(channel: string, version?: number): void {
    if (version !== undefined) {
      this.channelVersions.set(channel, version);
    }
  }

  private requestChannelSync(channel: string): void {
    this.pendingSync.add(channel);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          action: 'sync',
          channel,
          lastVersion: this.channelVersions.get(channel) || 0,
        })
      );
    }
  }

  private syncPendingChannels(): void {
    this.pendingSync.forEach((channel) => {
      this.requestChannelSync(channel);
    });
    this.pendingSync.clear();
  }

  // ============================================
  // Message Queue (Offline Support)
  // ============================================

  private queueMessage(message: ChannelMessage): void {
    if (this.messageQueue.length < this.config.messageQueueSize) {
      this.messageQueue.push(message);
    }
    // Oldest messages are dropped if queue is full
  }

  private flushMessageQueue(): void {
    while (this.messageQueue.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
      const message = this.messageQueue.shift();
      if (message) {
        this.ws.send(JSON.stringify({ action: 'publish', ...message }));
      }
    }
  }

  // ============================================
  // Backpressure Handling
  // ============================================

  private handleBackpressure(): void {
    // Sample or batch messages under pressure
    const sampledQueue: ChannelMessage[] = [];
    const channelLatest = new Map<string, ChannelMessage>();

    // Keep only the latest message per channel
    for (const message of this.messageQueue) {
      channelLatest.set(message.channel, message);
    }

    channelLatest.forEach((msg) => sampledQueue.push(msg));
    this.messageQueue = sampledQueue;
  }

  // ============================================
  // Event Emission
  // ============================================

  private emitConnectionEvent(status: 'connected' | 'disconnected' | 'reconnecting'): void {
    this.dispatchToSubscribers({
      channel: 'system:connection',
      type: 'connection:status',
      payload: { status },
      timestamp: Date.now(),
    });

    // Also emit to domain bus
    domainEventBus.publish({
      type: status === 'connected' ? 'websocket.connected' : 'websocket.disconnected',
      source: 'websocket',
      payload: {
        connectionId: 'main',
        channel: '*',
        reason: status,
      },
    });
  }

  private emitToDomainBus(message: ChannelMessage): void {
    domainEventBus.publish({
      type: 'websocket.message.received',
      source: 'websocket',
      payload: {
        connectionId: 'main',
        channel: message.channel,
        messageType: message.type,
        data: message.payload,
      },
    });
  }

  // ============================================
  // Status & Utilities
  // ============================================

  getConnectionState(): typeof this.connectionState {
    return this.connectionState;
  }

  getSubscribedChannels(): string[] {
    return Array.from(this.subscriptions.keys());
  }

  getQueueSize(): number {
    return this.messageQueue.length;
  }

  /**
   * Create a channel path
   */
  static createChannel(namespace: ChannelNamespace, id: string): string {
    return `${namespace}:${id}`;
  }

  /**
   * Parse a channel path
   */
  static parseChannel(channel: string): Channel | null {
    const parts = channel.split(':');
    if (parts.length < 2) return null;
    return {
      namespace: parts[0] as ChannelNamespace,
      id: parts.slice(1).join(':'),
      fullPath: channel,
    };
  }
}

// ============================================
// Singleton Export
// ============================================

export const channelBus = WebSocketChannelBus.getInstance();

// ============================================
// Convenience Functions
// ============================================

export const connect = channelBus.connect.bind(channelBus);
export const disconnect = channelBus.disconnect.bind(channelBus);
export const subscribe = channelBus.subscribe.bind(channelBus);
export const subscribeNamespace = channelBus.subscribeNamespace.bind(channelBus);
export const publish = channelBus.publish.bind(channelBus);
export const createChannel = WebSocketChannelBus.createChannel;
export const parseChannel = WebSocketChannelBus.parseChannel;

// Export class for testing
export { WebSocketChannelBus };
