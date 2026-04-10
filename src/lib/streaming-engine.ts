/**
import { Code, Send } from 'lucide-react';

 * Streaming Engine - SSE-based real-time streaming for AI chat
 * Cursor/Claude Code/Gemini CLI style token-by-token streaming
 *
 * Features:
 * - Server-Sent Events (SSE) for real-time streaming
 * - Token-by-token rendering with < 800ms TTFT target
 * - Tool call detection and visualization
 * - Code block extraction and progressive rendering
 * - Error recovery and reconnection
 */

import type { ChatMessage } from '../types/chat';

// Streaming event types (matches Cursor/Claude Code patterns)
export type StreamEventType =
  | 'start'           // Stream started
  | 'token'           // Single token received
  | 'tool_start'      // Tool execution started
  | 'tool_progress'   // Tool execution progress
  | 'tool_end'        // Tool execution completed
  | 'code_block'      // Code block detected
  | 'thinking'        // AI thinking/reasoning
  | 'message'         // Complete message
  | 'error'           // Error occurred
  | 'done';           // Stream completed

export interface StreamToken {
  content: string;
  timestamp: number;
  index: number;
}

export interface ToolCall {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  input?: Record<string, unknown>;
  output?: string;
  startTime: number;
  endTime?: number;
  progress?: number;
}

export interface CodeBlock {
  id: string;
  language: string;
  code: string;
  startLine?: number;
  filePath?: string;
  isComplete: boolean;
}

export interface StreamState {
  isStreaming: boolean;
  content: string;
  tokens: StreamToken[];
  toolCalls: ToolCall[];
  codeBlocks: CodeBlock[];
  thinkingContent: string;
  error: string | null;
  startTime: number | null;
  firstTokenTime: number | null;
  endTime: number | null;
  messageId: string | null;
  ai: string | null;
}

export interface StreamEvent {
  type: StreamEventType;
  data?: {
    token?: string;
    content?: string;
    toolCall?: Partial<ToolCall>;
    codeBlock?: Partial<CodeBlock>;
    message?: ChatMessage;
    error?: string;
    ai?: string;
    messageId?: string;
  };
  timestamp: number;
}

export type StreamEventHandler = (event: StreamEvent, state: StreamState) => void;

const INITIAL_STATE: StreamState = {
  isStreaming: false,
  content: '',
  tokens: [],
  toolCalls: [],
  codeBlocks: [],
  thinkingContent: '',
  error: null,
  startTime: null,
  firstTokenTime: null,
  endTime: null,
  messageId: null,
  ai: null,
};

/**
 * StreamingEngine - Manages SSE connections and token streaming
 */
export class StreamingEngine {
  private eventSource: EventSource | null = null;
  private state: StreamState = { ...INITIAL_STATE };
  private handlers: Set<StreamEventHandler> = new Set();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private reconnectDelay = 1000;
  private url: string;

  constructor(baseUrl: string = '/api/chat/stream') {
    this.url = baseUrl;
  }

  /**
   * Subscribe to stream events
   */
  subscribe(handler: StreamEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  /**
   * Get current stream state
   */
  getState(): StreamState {
    return { ...this.state };
  }

  /**
   * Connect to SSE stream for a workspace
   */
  connect(workspaceId: string): void {
    if (this.eventSource) {
      this.disconnect();
    }

    const streamUrl = `${this.url}?workspace=${workspaceId}`;
    // [REMOVED] console.log('[StreamingEngine] Connecting to:', streamUrl);

    this.eventSource = new EventSource(streamUrl);

    this.eventSource.onopen = () => {
      // [REMOVED] console.log('[StreamingEngine] Connected');
      this.reconnectAttempts = 0;
    };

    this.eventSource.onmessage = (event) => {
      this.handleMessage(event);
    };

    this.eventSource.onerror = (error) => {
      // [REMOVED] console.error('[StreamingEngine] Connection error:', error);
      this.handleError('Connection error');
      this.attemptReconnect(workspaceId);
    };

    // Listen for specific event types
    this.eventSource.addEventListener('start', (e) => this.handleStreamStart(e as MessageEvent));
    this.eventSource.addEventListener('token', (e) => this.handleToken(e as MessageEvent));
    this.eventSource.addEventListener('tool_start', (e) => this.handleToolStart(e as MessageEvent));
    this.eventSource.addEventListener('tool_progress', (e) => this.handleToolProgress(e as MessageEvent));
    this.eventSource.addEventListener('tool_end', (e) => this.handleToolEnd(e as MessageEvent));
    this.eventSource.addEventListener('thinking', (e) => this.handleThinking(e as MessageEvent));
    this.eventSource.addEventListener('done', (e) => this.handleDone(e as MessageEvent));
    this.eventSource.addEventListener('error', (e) => this.handleError((e as MessageEvent).data));
  }

  /**
   * Disconnect from SSE stream
   */
  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.resetState();
  }

  /**
   * Reset state to initial
   */
  private resetState(): void {
    this.state = { ...INITIAL_STATE };
  }

  /**
   * Emit event to all handlers
   */
  private emit(event: StreamEvent): void {
    this.handlers.forEach(handler => {
      try {
        handler(event, this.state);
      } catch (error) {
        // [REMOVED] console.error('[StreamingEngine] Handler error:', error);
      }
    });
  }

  /**
   * Handle incoming SSE message
   */
  private handleMessage(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);

      // Handle legacy message format
      if (data.type === 'message' && data.message) {
        this.state.content = data.message.content || '';
        this.state.messageId = data.message.id;
        this.state.ai = data.message.metadata?.ai;
        this.emit({
          type: 'message',
          data: { message: data.message },
          timestamp: Date.now(),
        });
      }
    } catch (error) {
      // [REMOVED] console.warn('[StreamingEngine] Failed to parse message:', error);
    }
  }

  /**
   * Handle stream start event
   */
  private handleStreamStart(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      this.state = {
        ...INITIAL_STATE,
        isStreaming: true,
        startTime: Date.now(),
        messageId: data.messageId,
        ai: data.ai,
      };
      this.emit({
        type: 'start',
        data: { messageId: data.messageId, ai: data.ai },
        timestamp: Date.now(),
      });
    } catch (error) {
      // [REMOVED] console.warn('[StreamingEngine] Failed to parse start event:', error);
    }
  }

  /**
   * Handle incoming token
   */
  private handleToken(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      const token = data.token || data.content || '';

      // Record first token time for TTFT metric
      if (this.state.firstTokenTime === null && this.state.startTime) {
        this.state.firstTokenTime = Date.now();
        const ttft = this.state.firstTokenTime - this.state.startTime;
        // [REMOVED] console.log(`[StreamingEngine] TTFT: ${ttft}ms`);
      }

      // Add token to state
      const streamToken: StreamToken = {
        content: token,
        timestamp: Date.now(),
        index: this.state.tokens.length,
      };
      this.state.tokens.push(streamToken);
      this.state.content += token;

      // Detect code blocks
      this.detectCodeBlocks();

      this.emit({
        type: 'token',
        data: { token, content: this.state.content },
        timestamp: Date.now(),
      });
    } catch (error) {
      // [REMOVED] console.warn('[StreamingEngine] Failed to parse token:', error);
    }
  }

  /**
   * Detect and extract code blocks from content
   */
  private detectCodeBlocks(): void {
    const content = this.state.content;
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)(?:```|$)/g;
    const blocks: CodeBlock[] = [];
    let match;

    while ((match = codeBlockRegex.exec(content)) !== null) {
      const language = match[1] || 'text';
      const code = match[2];
      const isComplete = match[0].endsWith('```');

      blocks.push({
        id: `block_${blocks.length}`,
        language,
        code,
        isComplete,
      });
    }

    // Update only if blocks changed
    if (JSON.stringify(blocks) !== JSON.stringify(this.state.codeBlocks)) {
      this.state.codeBlocks = blocks;
      blocks.forEach(block => {
        this.emit({
          type: 'code_block',
          data: { codeBlock: block },
          timestamp: Date.now(),
        });
      });
    }
  }

  /**
   * Handle tool execution start
   */
  private handleToolStart(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      const toolCall: ToolCall = {
        id: data.id || `tool_${Date.now()}`,
        name: data.name || 'unknown',
        status: 'running',
        input: data.input,
        startTime: Date.now(),
      };
      this.state.toolCalls.push(toolCall);
      this.emit({
        type: 'tool_start',
        data: { toolCall },
        timestamp: Date.now(),
      });
    } catch (error) {
      // [REMOVED] console.warn('[StreamingEngine] Failed to parse tool_start:', error);
    }
  }

  /**
   * Handle tool execution progress
   */
  private handleToolProgress(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      const toolCall = this.state.toolCalls.find(t => t.id === data.id);
      if (toolCall) {
        toolCall.progress = data.progress;
        this.emit({
          type: 'tool_progress',
          data: { toolCall },
          timestamp: Date.now(),
        });
      }
    } catch (error) {
      // [REMOVED] console.warn('[StreamingEngine] Failed to parse tool_progress:', error);
    }
  }

  /**
   * Handle tool execution end
   */
  private handleToolEnd(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      const toolCall = this.state.toolCalls.find(t => t.id === data.id);
      if (toolCall) {
        toolCall.status = data.success ? 'completed' : 'failed';
        toolCall.output = data.output;
        toolCall.endTime = Date.now();
        this.emit({
          type: 'tool_end',
          data: { toolCall },
          timestamp: Date.now(),
        });
      }
    } catch (error) {
      // [REMOVED] console.warn('[StreamingEngine] Failed to parse tool_end:', error);
    }
  }

  /**
   * Handle thinking/reasoning content
   */
  private handleThinking(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      this.state.thinkingContent += data.content || '';
      this.emit({
        type: 'thinking',
        data: { content: this.state.thinkingContent },
        timestamp: Date.now(),
      });
    } catch (error) {
      // [REMOVED] console.warn('[StreamingEngine] Failed to parse thinking:', error);
    }
  }

  /**
   * Handle stream completion
   */
  private handleDone(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      this.state.isStreaming = false;
      this.state.endTime = Date.now();

      const duration = this.state.startTime
        ? this.state.endTime - this.state.startTime
        : 0;
      // [REMOVED] console.log(`[StreamingEngine] Stream completed in ${duration}ms`);

      this.emit({
        type: 'done',
        data: {
          content: this.state.content,
          message: data.message,
        },
        timestamp: Date.now(),
      });
    } catch (error) {
      // [REMOVED] console.warn('[StreamingEngine] Failed to parse done:', error);
      this.state.isStreaming = false;
      this.state.endTime = Date.now();
    }
  }

  /**
   * Handle error
   */
  private handleError(errorMessage: string): void {
    this.state.error = errorMessage || 'Unknown error';
    this.state.isStreaming = false;
    this.emit({
      type: 'error',
      data: { error: this.state.error },
      timestamp: Date.now(),
    });
  }

  /**
   * Attempt to reconnect after connection failure
   */
  private attemptReconnect(workspaceId: string): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      // [REMOVED] console.error('[StreamingEngine] Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

    // [REMOVED] console.log(`[StreamingEngine] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    setTimeout(() => {
      if (!this.eventSource || this.eventSource.readyState === EventSource.CLOSED) {
        this.connect(workspaceId);
      }
    }, delay);
  }

  /**
   * Send a message and stream the response
   */
  async sendMessage(
    workspaceId: string,
    message: string,
    options: {
      ai?: string;
      mode?: string;
      context?: Record<string, unknown>;
    } = {}
  ): Promise<void> {
    // Reset state for new message
    this.state = {
      ...INITIAL_STATE,
      isStreaming: true,
      startTime: Date.now(),
    };

    this.emit({
      type: 'start',
      data: { ai: options.ai },
      timestamp: Date.now(),
    });

    try {
      const response = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: workspaceId,
          message,
          ai: options.ai || 'auto',
          mode: options.mode,
          context: options.context,
          stream: true, // Request streaming
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Handle streaming response
      if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          this.processStreamChunk(chunk);
        }
      } else {
        // Non-streaming fallback
        const data = await response.json();
        if (data.response) {
          this.state.content = data.response;
          this.state.messageId = data.id;
          this.emit({
            type: 'message',
            data: {
              content: data.response,
              messageId: data.id,
            },
            timestamp: Date.now(),
          });
        }
      }

      this.state.isStreaming = false;
      this.state.endTime = Date.now();
      this.emit({
        type: 'done',
        data: { content: this.state.content },
        timestamp: Date.now(),
      });
    } catch (error) {
      this.handleError(error instanceof Error ? error.message : 'Failed to send message');
      throw error;
    }
  }

  /**
   * Process a chunk of streaming data
   */
  private processStreamChunk(chunk: string): void {
    // Parse SSE format: data: {...}\n\n
    const lines = chunk.split('\n');

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        try {
          const data = JSON.parse(line.slice(6));

          if (data.token) {
            // Record first token time
            if (this.state.firstTokenTime === null && this.state.startTime) {
              this.state.firstTokenTime = Date.now();
            }

            this.state.content += data.token;
            this.state.tokens.push({
              content: data.token,
              timestamp: Date.now(),
              index: this.state.tokens.length,
            });

            this.emit({
              type: 'token',
              data: { token: data.token, content: this.state.content },
              timestamp: Date.now(),
            });
          }

          if (data.tool) {
            this.handleToolFromChunk(data.tool);
          }
        } catch {
          // Ignore parse errors for incomplete chunks
        }
      }
    }
  }

  /**
   * Handle tool call from stream chunk
   */
  private handleToolFromChunk(tool: {
    id: string;
    name: string;
    status: string;
    input?: Record<string, unknown>;
    output?: string;
  }): void {
    const existingIndex = this.state.toolCalls.findIndex(t => t.id === tool.id);

    if (existingIndex >= 0) {
      // Update existing tool call
      const existing = this.state.toolCalls[existingIndex];
      existing.status = tool.status as ToolCall['status'];
      if (tool.output) existing.output = tool.output;
      if (tool.status === 'completed' || tool.status === 'failed') {
        existing.endTime = Date.now();
      }
    } else {
      // Add new tool call
      this.state.toolCalls.push({
        id: tool.id,
        name: tool.name,
        status: tool.status as ToolCall['status'],
        input: tool.input,
        startTime: Date.now(),
      });
    }

    const eventType = tool.status === 'running' ? 'tool_start' :
                      tool.status === 'completed' || tool.status === 'failed' ? 'tool_end' :
                      'tool_progress';

    this.emit({
      type: eventType,
      data: { toolCall: this.state.toolCalls.find(t => t.id === tool.id) },
      timestamp: Date.now(),
    });
  }
}

// Singleton instance
let engineInstance: StreamingEngine | null = null;

export function getStreamingEngine(): StreamingEngine {
  if (!engineInstance) {
    engineInstance = new StreamingEngine();
  }
  return engineInstance;
}

export default StreamingEngine;
