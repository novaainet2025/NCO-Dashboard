/**
import { Check, Send } from 'lucide-react';

 * WebSocket PTY Client for NCO Terminal Backend
 * Handles connection, communication, and session management with PTY server
 */

export interface PTYClientConfig {
  url: string;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  pingInterval?: number;
}

export interface PTYSession {
  id: string;
  cwd?: string;
  env?: Record<string, string>;
}

export interface PTYMessage {
  type: 'data' | 'resize' | 'create' | 'destroy' | 'ping' | 'pong';
  sessionId?: string;
  data?: string;
  cols?: number;
  rows?: number;
  cwd?: string;
  env?: Record<string, string>;
}

export type PTYClientEventType =
  | 'connected'
  | 'disconnected'
  | 'data'
  | 'error'
  | 'reconnecting'
  | 'session-created'
  | 'session-destroyed';

export type PTYClientEventHandler = (data?: any) => void;

/**
 * PTY WebSocket Client
 * Manages WebSocket connection to PTY backend with automatic reconnection
 */
export class PTYClient {
  private ws: WebSocket | null = null;
  private config: Required<PTYClientConfig>;
  private eventHandlers: Map<PTYClientEventType, Set<PTYClientEventHandler>>;
  private reconnectAttempts: number = 0;
  private reconnectTimeout: number | null = null;
  private pingInterval: number | null = null;
  private isManualClose: boolean = false;
  private currentSessionId: string | null = null;

  constructor(config: PTYClientConfig) {
    this.config = {
      url: config.url,
      reconnectInterval: config.reconnectInterval || 3000,
      maxReconnectAttempts: config.maxReconnectAttempts || 10,
      pingInterval: config.pingInterval || 30000,
    };
    this.eventHandlers = new Map();
  }

  /**
   * Connect to PTY backend
   */
  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
      // [REMOVED] console.warn('[PTYClient] Already connected or connecting');
      return;
    }

    this.isManualClose = false;

    try {
      // [REMOVED] console.log('[PTYClient] Connecting to:', this.config.url);
      this.ws = new WebSocket(this.config.url);

      this.ws.onopen = () => {
        // [REMOVED] console.log('[PTYClient] Connected');
        this.reconnectAttempts = 0;
        this.emit('connected');
        this.startPing();
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onclose = (event) => {
        // [REMOVED] console.log('[PTYClient] Closed:', event.code, event.reason);
        this.stopPing();
        this.emit('disconnected', { code: event.code, reason: event.reason });

        if (!this.isManualClose) {
          this.scheduleReconnect();
        }
      };

      this.ws.onerror = (error) => {
        // [REMOVED] console.error('[PTYClient] WebSocket error:', error);
        this.emit('error', error);
      };

    } catch (error) {
      // [REMOVED] console.error('[PTYClient] Connection error:', error);
      this.emit('error', error);
      this.scheduleReconnect();
    }
  }

  /**
   * Disconnect from PTY backend
   */
  public disconnect(): void {
    this.isManualClose = true;
    this.stopPing();

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close(1000, 'Manual disconnect');
      }
      this.ws = null;
    }

    this.currentSessionId = null;
  }

  /**
   * Send data to terminal
   */
  public sendData(data: string): void {
    if (!this.currentSessionId) {
      // [REMOVED] console.warn('[PTYClient] No active session');
      return;
    }

    this.send({
      type: 'data',
      sessionId: this.currentSessionId,
      data,
    });
  }

  /**
   * Resize terminal
   */
  public resize(cols: number, rows: number): void {
    if (!this.currentSessionId) {
      // [REMOVED] console.warn('[PTYClient] No active session');
      return;
    }

    this.send({
      type: 'resize',
      sessionId: this.currentSessionId,
      cols,
      rows,
    });
  }

  /**
   * Create new PTY session
   */
  public createSession(options?: { cwd?: string; env?: Record<string, string> }): void {
    const sessionId = this.generateSessionId();

    this.send({
      type: 'create',
      sessionId,
      cwd: options?.cwd,
      env: options?.env,
    });

    this.currentSessionId = sessionId;
  }

  /**
   * Destroy PTY session
   */
  public destroySession(sessionId?: string): void {
    const targetSessionId = sessionId || this.currentSessionId;

    if (!targetSessionId) {
      // [REMOVED] console.warn('[PTYClient] No session to destroy');
      return;
    }

    this.send({
      type: 'destroy',
      sessionId: targetSessionId,
    });

    if (targetSessionId === this.currentSessionId) {
      this.currentSessionId = null;
    }
  }

  /**
   * Get current session ID
   */
  public getSessionId(): string | null {
    return this.currentSessionId;
  }

  /**
   * Check if connected
   */
  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  /**
   * Add event listener
   */
  public on(event: PTYClientEventType, handler: PTYClientEventHandler): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);
  }

  /**
   * Remove event listener
   */
  public off(event: PTYClientEventType, handler: PTYClientEventHandler): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  /**
   * Send message to backend
   */
  private send(message: PTYMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      // [REMOVED] console.warn('[PTYClient] Cannot send, not connected');
      return;
    }

    try {
      this.ws.send(JSON.stringify(message));
    } catch (error) {
      // [REMOVED] console.error('[PTYClient] Send error:', error);
      this.emit('error', error);
    }
  }

  /**
   * Handle incoming message
   */
  private handleMessage(data: string): void {
    try {
      // Try to parse as JSON
      const message = JSON.parse(data) as PTYMessage;

      switch (message.type) {
        case 'data':
          if (message.data) {
            this.emit('data', message.data);
          }
          break;

        case 'pong':
          // Pong received, connection is alive
          break;

        case 'create':
          this.emit('session-created', { sessionId: message.sessionId });
          break;

        case 'destroy':
          this.emit('session-destroyed', { sessionId: message.sessionId });
          break;

        default:
          // [REMOVED] console.warn('[PTYClient] Unknown message type:', message.type);
      }
    } catch (error) {
      // Not JSON, treat as raw terminal data
      this.emit('data', data);
    }
  }

  /**
   * Emit event to handlers
   */
  private emit(event: PTYClientEventType, data?: any): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          // [REMOVED] console.error('[PTYClient] Event handler error:', error);
        }
      });
    }
  }

  /**
   * Schedule reconnection attempt
   */
  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
      // [REMOVED] console.error('[PTYClient] Max reconnect attempts reached');
      this.emit('error', new Error('Max reconnection attempts reached'));
      return;
    }

    this.reconnectAttempts++;
    const delay = this.config.reconnectInterval * Math.min(this.reconnectAttempts, 5);

    // [REMOVED] console.log(`[PTYClient] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.config.maxReconnectAttempts})`);
    this.emit('reconnecting', { attempt: this.reconnectAttempts, delay });

    this.reconnectTimeout = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  /**
   * Start ping interval
   */
  private startPing(): void {
    this.stopPing();

    this.pingInterval = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping' });
      }
    }, this.config.pingInterval);
  }

  /**
   * Stop ping interval
   */
  private stopPing(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return `term-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Create PTY client instance
 */
export function createPTYClient(config: PTYClientConfig): PTYClient {
  return new PTYClient(config);
}

/**
 * Get default PTY client configuration for NCO backend
 */
export function getDefaultPTYConfig(): PTYClientConfig {
  const hostname = window.location.hostname || 'localhost';
  const port = 3000; // NCO backend default port

  return {
    url: `ws://${hostname}:${port}/terminal`,
    reconnectInterval: 3000,
    maxReconnectAttempts: 10,
    pingInterval: 30000,
  };
}
