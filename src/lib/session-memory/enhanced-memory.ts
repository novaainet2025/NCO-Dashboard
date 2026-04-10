// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/**
 * Enhanced Session Memory with Redis
 *
 * Advanced features:
 * - Automatic summarization when context grows
 * - LRU message eviction
 * - Context window management
 * - Message compression
 * - TTL auto-extension on activity
 */

import type { AIProvider } from '../nco-client';

const REDIS_API_URL = '/api/session-memory';

/**
 * Enhanced memory configuration
 */
export interface EnhancedMemoryConfig {
  /** Maximum messages before summarization */
  maxMessages: number;
  /** Maximum context tokens */
  maxContextTokens: number;
  /** TTL in seconds (auto-extends on activity) */
  ttlSeconds: number;
  /** Summarization threshold (messages) */
  summarizeThreshold: number;
  /** Enable compression for large messages */
  enableCompression: boolean;
  /** Compression threshold in characters */
  compressionThreshold: number;
}

/**
 * Default configuration
 */
export const DEFAULT_ENHANCED_CONFIG: EnhancedMemoryConfig = {
  maxMessages: 100,
  maxContextTokens: 8000,
  ttlSeconds: 3600, // 1 hour
  summarizeThreshold: 50,
  enableCompression: true,
  compressionThreshold: 1000,
};

/**
 * Message with enhanced metadata
 */
export interface EnhancedMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'summary';
  content: string;
  provider?: AIProvider;
  timestamp: number;
  tokens?: number;
  compressed?: boolean;
  metadata?: Record<string, unknown>;
}

/**
 * Session summary
 */
export interface SessionSummary {
  /** Summary text */
  text: string;
  /** Messages summarized */
  messageCount: number;
  /** Tokens in summary */
  tokens: number;
  /** Created at */
  createdAt: number;
}

/**
 * Enhanced session state
 */
export interface EnhancedSessionState {
  /** Session ID */
  sessionId: string;
  /** Active messages */
  messages: EnhancedMessage[];
  /** Summaries (older context) */
  summaries: SessionSummary[];
  /** Total message count (including summarized) */
  totalMessageCount: number;
  /** Total tokens used */
  totalTokens: number;
  /** Last activity timestamp */
  lastActivity: number;
  /** Session metadata */
  metadata: Record<string, unknown>;
}

/**
 * Enhanced Session Memory Manager
 */
export class EnhancedSessionMemory {
  private sessionId: string;
  private config: EnhancedMemoryConfig;
  private state: EnhancedSessionState | null = null;
  private pendingSave: ReturnType<typeof setTimeout> | null = null;

  constructor(sessionId: string, config: Partial<EnhancedMemoryConfig> = {}) {
    this.sessionId = sessionId;
    this.config = { ...DEFAULT_ENHANCED_CONFIG, ...config };
  }

  /**
   * Initialize and load session
   */
  async initialize(): Promise<EnhancedSessionState> {
    const response = await fetch(`${REDIS_API_URL}/enhanced/${this.sessionId}`);
    if (response.ok) {
      this.state = await response.json();
    } else {
      // Create new session
      this.state = {
        sessionId: this.sessionId,
        messages: [],
        summaries: [],
        totalMessageCount: 0,
        totalTokens: 0,
        lastActivity: Date.now(),
        metadata: {},
      };
      await this.save();
    }
    return this.state;
  }

  /**
   * Add a message with automatic management
   */
  async addMessage(message: Omit<EnhancedMessage, 'id' | 'timestamp'>): Promise<void> {
    if (!this.state) await this.initialize();

    const tokens = this.estimateTokens(message.content);
    const newMessage: EnhancedMessage = {
      ...message,
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      timestamp: Date.now(),
      tokens,
      compressed: false,
    };

    // Compress if needed
    if (this.config.enableCompression && message.content.length > this.config.compressionThreshold) {
      newMessage.content = this.compress(message.content);
      newMessage.compressed = true;
    }

    this.state!.messages.push(newMessage);
    this.state!.totalMessageCount++;
    this.state!.totalTokens += tokens;
    this.state!.lastActivity = Date.now();

    // Check if we need to summarize
    if (this.state!.messages.length >= this.config.summarizeThreshold) {
      await this.summarizeOldMessages();
    }

    // Check if we need to evict
    if (this.state!.messages.length > this.config.maxMessages) {
      this.evictOldMessages();
    }

    await this.debouncedSave();
  }

  /**
   * Add user message
   */
  async addUserMessage(content: string, metadata?: Record<string, unknown>): Promise<void> {
    await this.addMessage({ role: 'user', content, metadata });
  }

  /**
   * Add assistant message
   */
  async addAssistantMessage(
    content: string,
    provider: AIProvider,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.addMessage({ role: 'assistant', content, provider, metadata });
  }

  /**
   * Get context for LLM (within token limit)
   */
  getContext(maxTokens: number = this.config.maxContextTokens): string {
    if (!this.state) return '';

    const parts: string[] = [];
    let tokenCount = 0;

    // Add most recent summary first
    if (this.state.summaries.length > 0) {
      const latestSummary = this.state.summaries[this.state.summaries.length - 1];
      parts.push(`[Previous conversation summary: ${latestSummary.text}]`);
      tokenCount += latestSummary.tokens;
    }

    // Add messages from newest to oldest until we hit the limit
    const messagesToInclude: EnhancedMessage[] = [];
    for (let i = this.state.messages.length - 1; i >= 0; i--) {
      const msg = this.state.messages[i];
      const msgTokens = msg.tokens || this.estimateTokens(msg.content);
      if (tokenCount + msgTokens > maxTokens) break;
      messagesToInclude.unshift(msg);
      tokenCount += msgTokens;
    }

    // Format messages
    for (const msg of messagesToInclude) {
      const content = msg.compressed ? this.decompress(msg.content) : msg.content;
      const role = msg.role === 'user' ? 'User' : msg.role === 'assistant' ? 'Assistant' : 'System';
      parts.push(`${role}: ${content}`);
    }

    return parts.join('\n\n');
  }

  /**
   * Get recent messages
   */
  getRecentMessages(count: number = 10): EnhancedMessage[] {
    if (!this.state) return [];
    return this.state.messages.slice(-count).map((msg) => ({
      ...msg,
      content: msg.compressed ? this.decompress(msg.content) : msg.content,
    }));
  }

  /**
   * Get session stats
   */
  getStats(): {
    messageCount: number;
    totalMessageCount: number;
    summaryCount: number;
    totalTokens: number;
    lastActivity: number;
  } {
    return {
      messageCount: this.state?.messages.length || 0,
      totalMessageCount: this.state?.totalMessageCount || 0,
      summaryCount: this.state?.summaries.length || 0,
      totalTokens: this.state?.totalTokens || 0,
      lastActivity: this.state?.lastActivity || 0,
    };
  }

  /**
   * Clear session
   */
  async clear(): Promise<void> {
    if (this.state) {
      this.state.messages = [];
      this.state.summaries = [];
      this.state.totalMessageCount = 0;
      this.state.totalTokens = 0;
      await this.save();
    }

    await fetch(`${REDIS_API_URL}/enhanced/${this.sessionId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Summarize old messages
   */
  private async summarizeOldMessages(): Promise<void> {
    if (!this.state || this.state.messages.length < this.config.summarizeThreshold) {
      return;
    }

    // Take half of the messages to summarize
    const toSummarize = Math.floor(this.state.messages.length / 2);
    const messagesForSummary = this.state.messages.slice(0, toSummarize);

    // Generate summary (in production, this would call an LLM)
    const summaryText = this.generateSummary(messagesForSummary);
    const summaryTokens = this.estimateTokens(summaryText);

    const summary: SessionSummary = {
      text: summaryText,
      messageCount: messagesForSummary.length,
      tokens: summaryTokens,
      createdAt: Date.now(),
    };

    this.state.summaries.push(summary);
    this.state.messages = this.state.messages.slice(toSummarize);

    // Keep only last 3 summaries
    if (this.state.summaries.length > 3) {
      this.state.summaries = this.state.summaries.slice(-3);
    }
  }

  /**
   * Evict old messages (LRU)
   */
  private evictOldMessages(): void {
    if (!this.state) return;

    const excess = this.state.messages.length - this.config.maxMessages;
    if (excess > 0) {
      this.state.messages = this.state.messages.slice(excess);
    }
  }

  /**
   * Generate summary (simplified - production would use LLM)
   */
  private generateSummary(messages: EnhancedMessage[]): string {
    const topics = new Set<string>();
    let userQueries = 0;
    let assistantResponses = 0;

    for (const msg of messages) {
      if (msg.role === 'user') {
        userQueries++;
        // Extract keywords (simplified)
        const words = msg.content.toLowerCase().split(/\s+/).slice(0, 5);
        words.forEach((w) => {
          if (w.length > 4) topics.add(w);
        });
      } else if (msg.role === 'assistant') {
        assistantResponses++;
      }
    }

    return `Conversation summary (${messages.length} messages): User asked ${userQueries} questions about ${Array.from(topics).slice(0, 5).join(', ') || 'various topics'}. Assistant provided ${assistantResponses} responses.`;
  }

  /**
   * Estimate token count (simplified)
   */
  private estimateTokens(text: string): number {
    // Rough estimate: ~4 characters per token
    return Math.ceil(text.length / 4);
  }

  /**
   * Compress text (simplified - production would use real compression)
   */
  private compress(text: string): string {
    // For now, just truncate with indicator
    // Production could use LZ-string or similar
    const maxLen = this.config.compressionThreshold;
    if (text.length <= maxLen) return text;

    const halfLen = Math.floor(maxLen / 2) - 10;
    return `${text.slice(0, halfLen)}...${text.slice(-halfLen)}`;
  }

  /**
   * Decompress text
   */
  private decompress(text: string): string {
    // For simplified compression, just return as-is
    // Production would decompress LZ-string
    return text;
  }

  /**
   * Debounced save to avoid too many writes
   */
  private async debouncedSave(): Promise<void> {
    if (this.pendingSave) {
      clearTimeout(this.pendingSave);
    }
    this.pendingSave = setTimeout(() => {
      this.save();
      this.pendingSave = null;
    }, 500);
  }

  /**
   * Save session to Redis
   */
  private async save(): Promise<void> {
    if (!this.state) return;

    await fetch(`${REDIS_API_URL}/enhanced/${this.sessionId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        state: this.state,
        ttl: this.config.ttlSeconds,
      }),
    });
  }
}

/**
 * Create enhanced session memory
 */
export function createEnhancedMemory(
  sessionId: string,
  config?: Partial<EnhancedMemoryConfig>
): EnhancedSessionMemory {
  return new EnhancedSessionMemory(sessionId, config);
}
