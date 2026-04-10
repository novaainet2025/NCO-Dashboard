/**
import { Check, Code, Store } from 'lucide-react';

 * NCO IDE Client - Extended NCO client for IDE features
 *
 * Provides specialized methods for IDE-specific AI operations:
 * - Inline code editing
 * - Chat conversations
 * - Code completion
 * - Streaming responses
 */

import type { AIProvider } from '../nco-client';
import { StreamHandler, type StreamOptions } from './stream-handler';
import { ContextBuilder, type CodeContext } from './context-builder';
import { AgentSelector, type AgentMention } from './agent-selector';
import { ResponseCache } from './response-cache';

export interface NCOIDEConfig {
  apiBaseURL?: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  enableCache?: boolean;
  cacheTTL?: number;
}

export interface InlineEditRequest {
  filePath: string;
  content: string;
  selection?: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
  instruction: string;
  agent?: AIProvider;
  context?: CodeContext;
}

export interface InlineEditResponse {
  editedContent: string;
  explanation?: string;
  confidence?: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: number;
  metadata?: Record<string, any>;
}

export interface ChatRequest {
  messages: ChatMessage[];
  agent?: AIProvider;
  context?: CodeContext;
  stream?: boolean;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatResponse {
  message: ChatMessage;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface CodeCompleteRequest {
  filePath: string;
  content: string;
  cursorPosition: { line: number; column: number };
  agent?: AIProvider;
  context?: CodeContext;
  maxSuggestions?: number;
}

export interface CodeCompleteSuggestion {
  text: string;
  displayText?: string;
  type: 'line' | 'block' | 'snippet';
  confidence: number;
  range?: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
}

export interface CodeCompleteResponse {
  suggestions: CodeCompleteSuggestion[];
}

export class NCOIDEError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number,
    public retryable: boolean = false
  ) {
    super(message);
    this.name = 'NCOIDEError';
  }
}

const DEFAULT_CONFIG: Required<NCOIDEConfig> = {
  apiBaseURL: import.meta.env?.VITE_NCO_API_URL || 'http://localhost:6200',
  timeout: 30000,
  retryAttempts: 3,
  retryDelay: 1000,
  enableCache: true,
  cacheTTL: 3600000, // 1 hour
};

export class NCOIDEClient {
  private config: Required<NCOIDEConfig>;
  private contextBuilder: ContextBuilder;
  private agentSelector: AgentSelector;
  private cache: ResponseCache | null = null;

  constructor(config: NCOIDEConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.contextBuilder = new ContextBuilder();
    this.agentSelector = new AgentSelector();

    if (this.config.enableCache) {
      this.cache = new ResponseCache({ ttl: this.config.cacheTTL });
    }
  }

  /**
   * Perform inline code editing with AI
   */
  async inlineEdit(request: InlineEditRequest): Promise<InlineEditResponse> {
    const { agent, instruction } = request;
    const selectedAgent = agent || this.agentSelector.selectDefault();

    // Build context
    const context = request.context || await this.contextBuilder.build({
      filePath: request.filePath,
      content: request.content,
      selection: request.selection,
    });

    // Check cache
    const cacheKey = this.getCacheKey('inline-edit', { instruction, context, agent: selectedAgent });
    if (this.cache) {
      const cached = await this.cache.get<InlineEditResponse>(cacheKey);
      if (cached) return cached;
    }

    // Make request
    const response = await this.fetchWithRetry('/api/ide/inline-edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agent: selectedAgent,
        instruction,
        context,
        selection: request.selection,
      }),
    });

    const result = await response.json();

    // Cache result
    if (this.cache) {
      await this.cache.set(cacheKey, result);
    }

    return result;
  }

  /**
   * Streaming inline edit with progress callbacks
   */
  async inlineEditStream(
    request: InlineEditRequest,
    options: StreamOptions
  ): Promise<void> {
    const { agent, instruction } = request;
    const selectedAgent = agent || this.agentSelector.selectDefault();

    const context = request.context || await this.contextBuilder.build({
      filePath: request.filePath,
      content: request.content,
      selection: request.selection,
    });

    const streamHandler = new StreamHandler(options);
    const abortController = new AbortController();

    // Store abort controller for cancellation
    if (options.onCancel) {
      const originalOnCancel = options.onCancel;
      options.onCancel = () => {
        abortController.abort();
        originalOnCancel();
      };
    }

    const response = await fetch(`${this.config.apiBaseURL}/api/ide/inline-edit/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agent: selectedAgent,
        instruction,
        context,
        selection: request.selection,
      }),
      signal: abortController.signal,
    });

    if (!response.ok) {
      throw new NCOIDEError(
        `Inline edit stream failed: ${response.statusText}`,
        'STREAM_ERROR',
        response.status,
        response.status >= 500
      );
    }

    await streamHandler.handle(response);
  }

  /**
   * Chat with AI about code
   */
  async chat(request: ChatRequest): Promise<ChatResponse> {
    const selectedAgent = this.parseAgentFromMessages(request.messages) ||
                          request.agent ||
                          this.agentSelector.selectDefault();

    // Check cache for non-streaming requests
    if (!request.stream) {
      const cacheKey = this.getCacheKey('chat', { messages: request.messages, agent: selectedAgent });
      if (this.cache) {
        const cached = await this.cache.get<ChatResponse>(cacheKey);
        if (cached) return cached;
      }
    }

    const response = await this.fetchWithRetry('/api/ide/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agent: selectedAgent,
        messages: request.messages,
        context: request.context,
        temperature: request.temperature,
        maxTokens: request.maxTokens,
      }),
    });

    const result = await response.json();

    // Cache result
    if (!request.stream && this.cache) {
      const cacheKey = this.getCacheKey('chat', { messages: request.messages, agent: selectedAgent });
      await this.cache.set(cacheKey, result);
    }

    return result;
  }

  /**
   * Streaming chat with progress callbacks
   */
  async chatStream(
    request: ChatRequest,
    options: StreamOptions
  ): Promise<void> {
    const selectedAgent = this.parseAgentFromMessages(request.messages) ||
                          request.agent ||
                          this.agentSelector.selectDefault();

    const streamHandler = new StreamHandler(options);
    const abortController = new AbortController();

    if (options.onCancel) {
      const originalOnCancel = options.onCancel;
      options.onCancel = () => {
        abortController.abort();
        originalOnCancel();
      };
    }

    const response = await fetch(`${this.config.apiBaseURL}/api/ide/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agent: selectedAgent,
        messages: request.messages,
        context: request.context,
        temperature: request.temperature,
        maxTokens: request.maxTokens,
      }),
      signal: abortController.signal,
    });

    if (!response.ok) {
      throw new NCOIDEError(
        `Chat stream failed: ${response.statusText}`,
        'STREAM_ERROR',
        response.status,
        response.status >= 500
      );
    }

    await streamHandler.handle(response);
  }

  /**
   * Get code completion suggestions
   */
  async codeComplete(request: CodeCompleteRequest): Promise<CodeCompleteResponse> {
    const selectedAgent = request.agent || this.agentSelector.selectForCompletion();

    const context = request.context || await this.contextBuilder.build({
      filePath: request.filePath,
      content: request.content,
      cursorPosition: request.cursorPosition,
    });

    // Check cache
    const cacheKey = this.getCacheKey('code-complete', {
      content: request.content.slice(0, 500), // Use first 500 chars for cache key
      cursorPosition: request.cursorPosition,
      agent: selectedAgent
    });
    if (this.cache) {
      const cached = await this.cache.get<CodeCompleteResponse>(cacheKey);
      if (cached) return cached;
    }

    const response = await this.fetchWithRetry('/api/ide/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agent: selectedAgent,
        context,
        cursorPosition: request.cursorPosition,
        maxSuggestions: request.maxSuggestions || 3,
      }),
    });

    const result = await response.json();

    // Cache with shorter TTL for completions
    if (this.cache) {
      await this.cache.set(cacheKey, result, this.config.cacheTTL / 10); // 10x shorter TTL
    }

    return result;
  }

  /**
   * Parse agent mentions from chat messages
   */
  private parseAgentFromMessages(messages: ChatMessage[]): AIProvider | null {
    const lastUserMessage = [...messages].reverse().find(m => m.role === 'user');
    if (!lastUserMessage) return null;

    const mentions = this.agentSelector.parseMessage(lastUserMessage.content);
    return mentions.length > 0 ? mentions[0].agent : null;
  }

  /**
   * Fetch with retry logic
   */
  private async fetchWithRetry(
    path: string,
    init?: RequestInit,
    attempt: number = 0
  ): Promise<Response> {
    const url = `${this.config.apiBaseURL}${path}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: response.statusText }));
        throw new NCOIDEError(
          error.error || `HTTP ${response.status}: ${response.statusText}`,
          'HTTP_ERROR',
          response.status,
          response.status >= 500 || response.status === 429
        );
      }

      return response;
    } catch (error) {
      if (error instanceof NCOIDEError && error.retryable && attempt < this.config.retryAttempts) {
        await this.sleep(this.config.retryDelay * Math.pow(2, attempt));
        return this.fetchWithRetry(path, init, attempt + 1);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Generate cache key
   */
  private getCacheKey(operation: string, data: any): string {
    const str = JSON.stringify({ operation, data });
    // Simple hash function
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `${operation}:${hash.toString(36)}`;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Clear cache
   */
  async clearCache(): Promise<void> {
    if (this.cache) {
      await this.cache.clear();
    }
  }

  /**
   * Get configuration
   */
  getConfig(): Required<NCOIDEConfig> {
    return this.config;
  }
}

/**
 * Singleton instance
 */
export const ncoIDEClient = new NCOIDEClient();
