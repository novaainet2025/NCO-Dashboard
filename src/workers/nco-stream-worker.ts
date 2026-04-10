/**
 * NCO WebSocket Stream Worker
 *
 * Offloads WebSocket connection, JSON parsing, and message batching
 * from the main thread to a Web Worker for 60fps streaming performance.
 *
 * Communication protocol:
 *   Main → Worker: CONNECT, SEND, SUBSCRIBE, UNSUBSCRIBE, CLOSE
 *   Worker → Main: BATCH, CONNECTION_STATE, ERROR
 */

// Types shared with main thread
export interface WorkerIncomingMessage {
  type: 'CONNECT' | 'SEND' | 'SUBSCRIBE' | 'UNSUBSCRIBE' | 'CLOSE' | 'PING';
  payload?: unknown;
}

export interface WorkerOutgoingMessage {
  type: 'BATCH' | 'CONNECTION_STATE' | 'ERROR' | 'PONG';
  payload?: unknown;
}

export interface ParsedWSEvent {
  type: string;
  taskId?: string;
  ai?: string;
  progress?: number;
  result?: unknown;
  chunk?: string;
  data?: unknown;
  timestamp: number;
  _raw?: string;
}

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'failed';

// Worker state
let ws: WebSocket | null = null;
let connectionState: ConnectionState = 'disconnected';
let reconnectAttempts = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let batchFlushTimer: ReturnType<typeof setInterval> | null = null;

// Configuration
const MAX_RECONNECT_ATTEMPTS = 20;
const BASE_RECONNECT_INTERVAL = 1000;
const MAX_BACKOFF = 30000;
const HEARTBEAT_INTERVAL = 30000;
const BATCH_FLUSH_INTERVAL = 100; // 100ms - ~10 UI updates/sec
const MAX_BATCH_SIZE = 50; // Flush immediately at this size

// Batch buffer
let eventBuffer: ParsedWSEvent[] = [];

// Subscriptions tracking
const activeSubscriptions = new Map<string, unknown>();

// --- Batch Management ---

function flushBuffer(): void {
  if (eventBuffer.length === 0) return;

  const batch = eventBuffer;
  eventBuffer = [];

  self.postMessage({
    type: 'BATCH',
    payload: batch,
  } satisfies WorkerOutgoingMessage);
}

function addToBuffer(event: ParsedWSEvent): void {
  eventBuffer.push(event);

  // Immediate flush if buffer exceeds max batch size
  if (eventBuffer.length >= MAX_BATCH_SIZE) {
    flushBuffer();
  }
}

function startBatchTimer(): void {
  if (batchFlushTimer) return;
  batchFlushTimer = setInterval(flushBuffer, BATCH_FLUSH_INTERVAL);
}

function stopBatchTimer(): void {
  if (batchFlushTimer) {
    clearInterval(batchFlushTimer);
    batchFlushTimer = null;
  }
  // Final flush
  flushBuffer();
}

// --- Connection Management ---

function updateConnectionState(newState: ConnectionState): void {
  connectionState = newState;
  self.postMessage({
    type: 'CONNECTION_STATE',
    payload: { state: newState, reconnectAttempts },
  } satisfies WorkerOutgoingMessage);
}

function getReconnectDelay(): number {
  const baseDelay = BASE_RECONNECT_INTERVAL * Math.pow(2, reconnectAttempts);
  const jitter = Math.random() * 1000;
  return Math.min(baseDelay + jitter, MAX_BACKOFF);
}

function startHeartbeat(): void {
  stopHeartbeat();
  heartbeatTimer = setInterval(() => {
    if (ws?.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
      } catch {
        // Connection may be closing
      }
    }
  }, HEARTBEAT_INTERVAL);
}

function stopHeartbeat(): void {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function connect(url: string): void {
  if (ws) {
    try { ws.close(); } catch { /* ignore */ }
    ws = null;
  }

  updateConnectionState(reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

  try {
    ws = new WebSocket(url);
  } catch (error) {
    reportError('WebSocket construction failed', error);
    scheduleReconnect(url);
    return;
  }

  const currentUrl = url;

  ws.onopen = () => {
    reconnectAttempts = 0;
    updateConnectionState('connected');
    startHeartbeat();
    startBatchTimer();

    // Re-subscribe to active subscriptions
    for (const [key, data] of activeSubscriptions) {
      sendToWS({ type: 'subscribe', ...data as object });
    }
  };

  ws.onmessage = (event: MessageEvent) => {
    try {
      const parsed = JSON.parse(event.data as string);
      const wsEvent: ParsedWSEvent = {
        ...parsed,
        timestamp: parsed.timestamp || Date.now(),
      };
      addToBuffer(wsEvent);
    } catch {
      // Non-JSON message (e.g., pong text)
      addToBuffer({
        type: 'raw',
        _raw: String(event.data),
        timestamp: Date.now(),
      });
    }
  };

  ws.onclose = (event) => {
    stopHeartbeat();
    stopBatchTimer();

    if (event.code === 1000) {
      // Clean close
      updateConnectionState('disconnected');
    } else {
      // Abnormal close - reconnect
      scheduleReconnect(currentUrl);
    }
  };

  ws.onerror = () => {
    reportError('WebSocket error occurred');
  };
}

function scheduleReconnect(url: string): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
  }

  if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
    updateConnectionState('failed');
    return;
  }

  reconnectAttempts++;
  const delay = getReconnectDelay();
  updateConnectionState('reconnecting');

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect(url);
  }, delay);
}

function sendToWS(data: unknown): void {
  if (ws?.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(data));
    } catch (error) {
      reportError('Failed to send message', error);
    }
  }
}

function closeConnection(): void {
  stopHeartbeat();
  stopBatchTimer();

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  if (ws) {
    try { ws.close(1000, 'Worker closing'); } catch { /* ignore */ }
    ws = null;
  }

  reconnectAttempts = 0;
  activeSubscriptions.clear();
  updateConnectionState('disconnected');
}

function reportError(message: string, error?: unknown): void {
  self.postMessage({
    type: 'ERROR',
    payload: { message, error: error instanceof Error ? error.message : String(error || '') },
  } satisfies WorkerOutgoingMessage);
}

// --- Message Handler ---

self.onmessage = (event: MessageEvent<WorkerIncomingMessage>) => {
  const { type, payload } = event.data;

  switch (type) {
    case 'CONNECT': {
      const { url } = payload as { url: string };
      reconnectAttempts = 0;
      connect(url);
      break;
    }

    case 'SEND': {
      sendToWS(payload);
      break;
    }

    case 'SUBSCRIBE': {
      const sub = payload as { taskId?: string; sessionId?: string };
      const key = sub.taskId || sub.sessionId || 'default';
      activeSubscriptions.set(key, sub);
      sendToWS({ type: 'subscribe', ...sub });
      break;
    }

    case 'UNSUBSCRIBE': {
      const unsub = payload as { taskId?: string; sessionId?: string };
      const unsubKey = unsub.taskId || unsub.sessionId || 'default';
      activeSubscriptions.delete(unsubKey);
      sendToWS({ type: 'unsubscribe', ...unsub });
      break;
    }

    case 'PING': {
      self.postMessage({ type: 'PONG', payload: { timestamp: Date.now() } } satisfies WorkerOutgoingMessage);
      break;
    }

    case 'CLOSE': {
      closeConnection();
      break;
    }
  }
};
