/// <reference types="vite/client" />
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
import { wsLogger } from './logger';
import { createStreamBatcher, type StreamBatcher } from './stream-batcher';
import type { WorkerIncomingMessage, WorkerOutgoingMessage, ParsedWSEvent } from '@/workers/nco-stream-worker';

export interface NCOWebSocketConfig {
  url?: string;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  heartbeatInterval?: number;
  heartbeatTimeout?: number;
  maxBackoffTime?: number;
  enableMessageQueue?: boolean;
  maxQueueSize?: number;
  /** Use Web Worker for WS connection (offloads parsing from main thread) */
  useWorker?: boolean;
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
  | 'ai_status_update'
  | 'rate_limit'
  | 'error'
  | 'pong'
  // Discussion events
  | 'discussion:started'
  | 'discussion:round_started'
  | 'discussion:provider_started'
  | 'discussion:provider_completed'
  | 'discussion:provider_failed'
  | 'discussion:round_completed'
  | 'discussion:completed'
  // Figma/Design events (NCO Designer Vibe Tool)
  | 'figma:connected'
  | 'figma:disconnected'
  | 'figma:file_loaded'
  | 'figma:node_selected'
  | 'figma:tokens_extracted'
  | 'figma:code_generated'
  | 'figma:link_created'
  | 'figma:link_removed'
  | 'figma:design_updated'
  | 'figma:sync_started'
  | 'figma:sync_completed'
  | 'figma:ai_analysis_started'
  | 'figma:ai_analysis_completed';

export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'failed';

export type AIActivityState = 'idle' | 'speaking' | 'listening' | 'thinking' | 'complete' | 'failed' | 'rate_limited';

export interface WebSocketEvent {
  type: WebSocketEventType;
  taskId?: string;
  ai?: AIProvider | string;
  progress?: number;
  result?: TaskResult;
  chunk?: string;
  error?: string;
  timestamp: number;
  data?: unknown;
  prompt?: string;
  reason?: string;
  endsAt?: string;
  // AI activity tracking for real-time status display
  aiState?: AIActivityState;
  tokensSent?: number;
  tokensReceived?: number;
  latencyMs?: number;
  // Context metadata passed through from session
  workspaceId?: string;
  selectedFile?: string;
  roundSynthesis?: string;
  // Fallback tracking
  fallbackFrom?: string;
  fallbackReason?: string;
  // Discussion-specific fields
  discussionId?: string;
  sessionId?: string;
  currentRound?: number;
  totalRounds?: number;
  providers?: string[];
  topic?: string;
  status?: string;
  successCount?: number;
  failedCount?: number;
  totalResponses?: number;
  successfulResponses?: number;
  participatingAIs?: string[];
  executionTime?: number;
  responsePreview?: string;
  // Figma/Design-specific fields (NCO Designer Vibe Tool)
  figmaFileKey?: string;
  figmaFileName?: string;
  figmaNodeId?: string;
  figmaNodeName?: string;
  figmaNodeType?: string;
  domElementId?: string;
  domSelector?: string;
  linkId?: string;
  designTokens?: {
    colors?: number;
    typography?: number;
    spacing?: number;
    shadows?: number;
    borderRadius?: number;
  };
  generatedCode?: {
    framework?: string;
    styling?: string;
    componentName?: string;
    linesOfCode?: number;
  };
  syncStatus?: 'syncing' | 'synced' | 'error';
  aiAnalysisType?: string;
  aiAnalysisResult?: unknown;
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
  // AI activity tracking fields
  aiState?: AIActivityState;
  workspaceId?: string;
  roundSynthesis?: string;
  fallbackFrom?: string;
  fallbackReason?: string;
  // Discussion fields
  discussionId?: string;
  sessionId?: string;
  currentRound?: number;
  totalRounds?: number;
  participatingAIs?: string[];
  // Discussion event fields from server
  topic?: string;
  providers?: string[];
  status?: string;
  success?: boolean;
  executionTime?: number;
  responsePreview?: string;
  fullResponse?: string;
  tokenCount?: number;
  successCount?: number;
  failedCount?: number;
  totalResponses?: number;
  successfulResponses?: number;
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
  url: import.meta.env.VITE_NCO_WS_URL || 'ws://localhost:6201',
  reconnectInterval: 1000, // Start with 1 second
  maxReconnectAttempts: 15,
  heartbeatInterval: 30000, // 30 seconds
  heartbeatTimeout: 5000, // 5 seconds to wait for pong
  maxBackoffTime: 30000, // Max 30 seconds backoff
  enableMessageQueue: true,
  maxQueueSize: 100,
  useWorker: import.meta.env.VITE_NCO_USE_WORKER !== 'false',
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

  // Subscription tracking for reconnection recovery
  private activeSubscriptions: Map<string, AIProvider | 'auto' | undefined> = new Map();

  // Heartbeat mechanism
  private heartbeatInterval: number | null = null;
  private heartbeatTimeout: number | null = null;
  private lastPongTimestamp = 0;

  // Reconnection backoff
  private currentBackoffTime = 0;

  // Web Worker mode
  private worker: Worker | null = null;
  private workerBatcher: StreamBatcher<ParsedWSEvent> | null = null;
  private useWorkerMode: boolean;

  constructor(config: NCOWebSocketConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.currentBackoffTime = this.config.reconnectInterval;
    this.useWorkerMode = this.config.useWorker ?? true;
  }

  /**
   * Connect to NCO WebSocket server
   * If useWorker is enabled, delegates to Web Worker for off-thread parsing.
   */
  connect(): void {
    if (this.useWorkerMode && typeof Worker !== 'undefined') {
      this.connectViaWorker();
      return;
    }

    this.connectDirect();
  }

  /**
   * Connect via Web Worker (offloads parsing from main thread)
   */
  private connectViaWorker(): void {
    if (this.worker) {
      wsLogger.debug('[NCO WebSocket] Worker already exists, reusing');
      return;
    }

    this.isIntentionallyClosed = false;
    this.setConnectionState('connecting');

    try {
      this.worker = new Worker(
        new URL('../workers/nco-stream-worker.ts', import.meta.url),
        { type: 'module' }
      );

      // Create rAF batcher for smooth UI updates
      this.workerBatcher = createStreamBatcher<ParsedWSEvent>({
        onFlush: (events) => {
          for (const event of events) {
            this.handleMessage(event as unknown as IncomingWebSocketMessage);
          }
        },
        maxBatchSize: 50,
        useRAF: true,
      });

      this.worker.onmessage = (event: MessageEvent<WorkerOutgoingMessage>) => {
        const { type, payload } = event.data;

        switch (type) {
          case 'BATCH': {
            const events = payload as ParsedWSEvent[];
            this.workerBatcher!.pushMany(events);
            break;
          }

          case 'CONNECTION_STATE': {
            const { state, reconnectAttempts: attempts } = payload as {
              state: ConnectionState;
              reconnectAttempts: number;
            };
            this.reconnectAttempts = attempts;
            this.setConnectionState(state);

            if (state === 'connected') {
              this.handleConnectionOpen();
            } else if (state === 'disconnected' && !this.isIntentionallyClosed) {
              this.emit({ type: 'disconnected', timestamp: Date.now() });
            }
            break;
          }

          case 'ERROR': {
            const { message } = payload as { message: string };
            wsLogger.warn('[NCO WebSocket Worker] Error:', message);
            this.emit({
              type: 'error',
              error: message,
              timestamp: Date.now(),
            });
            break;
          }

          case 'PONG':
            break;
        }
      };

      this.worker.onerror = (error) => {
        wsLogger.error('[NCO WebSocket] Worker error, falling back to direct:', error);
        this.terminateWorker();
        this.useWorkerMode = false;
        this.connectDirect();
      };

      // Tell worker to connect
      this.worker.postMessage({
        type: 'CONNECT',
        payload: { url: this.config.url },
      } satisfies WorkerIncomingMessage);

    } catch (error) {
      wsLogger.warn('[NCO WebSocket] Worker creation failed, falling back to direct:', error);
      this.useWorkerMode = false;
      this.connectDirect();
    }
  }

  /**
   * Terminate the Web Worker and cleanup batcher
   */
  private terminateWorker(): void {
    if (this.workerBatcher) {
      this.workerBatcher.destroy();
      this.workerBatcher = null;
    }
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }

  /**
   * Connect directly (original main-thread implementation)
   */
  private connectDirect(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }

    // Update connection state
    this.setConnectionState(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    this.isIntentionallyClosed = false;

    try {
      this.ws = new WebSocket(this.config.url);

      this.ws.onopen = () => {
        this.handleConnectionOpen();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleMessage(data);
        } catch (error) {
          // Non-JSON message
        }
      };

      this.ws.onerror = () => {
        this.setConnectionState('disconnected');
        this.emit({
          type: 'error',
          error: 'WebSocket connection error',
          timestamp: Date.now(),
        });
      };

      this.ws.onclose = () => {
        this.handleConnectionClose();
      };
    } catch (error) {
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

    // Replay active subscriptions after reconnection
    if (this.activeSubscriptions.size > 0) {
      for (const [taskId, ai] of this.activeSubscriptions) {
        this.send({
          type: 'subscribe',
          taskId,
          ...(ai && ai !== 'auto' ? { ai } : {}),
        });
      }
    }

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

    // Terminate Worker if active
    if (this.worker) {
      this.worker.postMessage({ type: 'CLOSE' } satisfies WorkerIncomingMessage);
      this.terminateWorker();
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Subscribe to a task for real-time updates
   * @param taskId - The task ID to subscribe to
   * @param ai - Optional AI provider to filter by (if omitted, subscribes to all providers for this task)
   */
  subscribeToTask(taskId: string, ai?: AIProvider | 'auto'): void {
    // Track subscription for reconnection recovery
    this.activeSubscriptions.set(taskId, ai);
    this.send({
      type: 'subscribe',
      taskId,
      ...(ai && ai !== 'auto' ? { ai } : {}),
    });
  }

  /**
   * Unsubscribe from task updates
   */
  unsubscribeFromTask(taskId: string): void {
    this.activeSubscriptions.delete(taskId);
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
    if (this.worker) {
      return this.connectionState === 'connected';
    }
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
      // [REMOVED] console.log(`[NCO WebSocket] State: ${previousState} -> ${state}`);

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
      handlers.forEach((handler) => {
        try {
          handler(event);
        } catch (error) {
          // [REMOVED] console.error(`[NCO WebSocket] Error in ${event.type} handler:`, error);
        }
      });
    }
  }

  /**
   * Send message to server (routes through Worker if active)
   */
  private send(message: OutgoingWebSocketMessage): void {
    // Worker mode: send via Worker
    if (this.worker) {
      this.worker.postMessage({
        type: 'SEND',
        payload: message,
      } satisfies WorkerIncomingMessage);
      return;
    }

    // Direct mode
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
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
      // [REMOVED] console.warn('[NCO WebSocket] Message queue full, dropping oldest message');
      this.messageQueue.shift();
    }

    this.messageQueue.push(message);
    // Message queued
  }

  /**
   * Flush queued messages after reconnection
   */
  private flushMessageQueue(): void {
    if (this.messageQueue.length === 0) {
      return;
    }

    const messages = [...this.messageQueue];
    this.messageQueue = [];

    // Batch flush: send messages with micro-delays to avoid overwhelming the server
    if (messages.length <= 5) {
      // Small queue: send immediately
      messages.forEach((message) => this.send(message));
    } else {
      // Large queue: stagger sends to prevent congestion
      messages.forEach((message, i) => {
        setTimeout(() => this.send(message), i * 50);
      });
    }
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private attemptReconnect(): void {
    if (this.isIntentionallyClosed || this.reconnectAttempts >= this.config.maxReconnectAttempts) {
      // [REMOVED] console.log('[NCO WebSocket] Max reconnection attempts reached');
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

    // Scheduling reconnect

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
      // [REMOVED] console.warn('[NCO WebSocket] Heartbeat timeout - no pong received');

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

    // [REMOVED] console.log('[NCO WebSocket] Heartbeat: pong received');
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

  /**
   * Get connection metrics for monitoring
   */
  getConnectionMetrics(): {
    reconnectAttempts: number;
    totalReconnects: number;
    isOnline: boolean;
    lastSuccessfulConnection: number;
    connectionDuration: number;
    queuedMessages: number;
    lastPong: number;
    currentBackoff: number;
  } {
    return {
      reconnectAttempts: this.reconnectAttempts,
      totalReconnects: this.reconnectAttempts, // Use same value for simplicity
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      lastSuccessfulConnection: this.lastPongTimestamp || 0,
      connectionDuration: this.isConnected() ? Date.now() - (this.lastPongTimestamp || Date.now()) : 0,
      queuedMessages: this.messageQueue.length,
      lastPong: this.lastPongTimestamp,
      currentBackoff: this.currentBackoffTime,
    };
  }

  /**
   * Check if connection is healthy (connected and receiving pongs)
   */
  isHealthy(): boolean {
    if (!this.isConnected()) return false;

    // If we haven't received a pong in 2x heartbeat interval, consider unhealthy
    if (this.lastPongTimestamp > 0) {
      const timeSinceLastPong = Date.now() - this.lastPongTimestamp;
      return timeSinceLastPong < this.config.heartbeatInterval * 2;
    }

    // If no pong received yet but connected, assume healthy for now
    return true;
  }

  /**
   * Get network status
   */
  getNetworkStatus(): 'online' | 'offline' {
    return typeof navigator !== 'undefined' && navigator.onLine ? 'online' : 'offline';
  }

  /**
   * Force reconnection (disconnect and reconnect)
   */
  forceReconnect(): void {
    this.disconnect();
    this.isIntentionallyClosed = false;
    this.reconnectAttempts = 0;
    this.currentBackoffTime = this.config.reconnectInterval;
    this.connect();
  }

  /**
   * Check if running in Worker mode
   */
  isWorkerMode(): boolean {
    return this.worker !== null;
  }
}

/**
 * HMR-safe singleton instance
 *
 * This implementation preserves WebSocket connection across Hot Module Replacement (HMR).
 * When Vite performs HMR, normally the module would be re-executed, creating a new
 * NCOWebSocket instance and losing the existing connection. This code prevents that by:
 *
 * 1. Storing the instance in window.__NCO_WS__ (survives module reload)
 * 2. Checking for existing instance before creating new one
 * 3. Using import.meta.hot.accept to handle HMR properly
 */

// Extend Window interface for HMR state preservation
declare global {
  interface Window {
    __NCO_WS__?: NCOWebSocket;
    __NCO_WS_EVENT_HANDLERS__?: Map<WebSocketEventType, Set<EventHandler>>;
    __NCO_WS_WORKER__?: Worker;
  }
}

/**
 * Get or create HMR-safe WebSocket singleton
 */
function getOrCreateWebSocketInstance(): NCOWebSocket {
  // Check if we already have an instance preserved from previous HMR cycle
  if (typeof window !== 'undefined' && window.__NCO_WS__) {
    wsLogger.debug('[NCO WebSocket] HMR: Reusing preserved WebSocket instance');
    return window.__NCO_WS__;
  }

  // Create new instance
  const instance = new NCOWebSocket();

  // Store in window for HMR preservation
  if (typeof window !== 'undefined') {
    window.__NCO_WS__ = instance;
    wsLogger.debug('[NCO WebSocket] Created new singleton instance');
  }

  return instance;
}

// Create or reuse singleton
export const ncoWebSocket = getOrCreateWebSocketInstance();

// HMR support for Vite
if (import.meta.hot) {
  // Accept this module's updates
  import.meta.hot.accept(() => {
    wsLogger.debug('[NCO WebSocket] HMR: Module updated, connection preserved');
  });

  // Preserve instance before module disposal
  import.meta.hot.dispose(() => {
    wsLogger.debug('[NCO WebSocket] HMR: Module disposing, WebSocket preserved in window.__NCO_WS__');
  });
}
