/**
 * NCO Dashboard Context Manager
 *
 * Layer 3: 세션 상태 및 토큰 관리
 *
 * Features:
 * - 세션 라이프사이클 관리
 * - 토큰 카운팅 및 제한
 * - 메시지 요약 및 압축
 * - 컨텍스트 윈도우 최적화
 *
 * @see .nco-rules/NCO-ARCHITECTURE.md
 */

import type { AIProvider } from '@/types/ai-provider';
import { domainEventBus } from '../domain/event-bus';

// ============================================
// Types
// ============================================

export type ChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'agent' | 'delegation';

export interface ContextMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  provider?: AIProvider;
  content: string;
  tokens: number;
  timestamp: number;
  metadata?: Record<string, unknown>;
  priority?: 'critical' | 'high' | 'normal' | 'low';
  summary?: string; // Summarized version for compression
}

export interface SessionContext {
  sessionId: string;
  mode: ChatMode;
  providers: AIProvider[];
  messages: ContextMessage[];
  currentTokens: number;
  maxTokens: number;
  estimatedOutput: number;
  compressionLevel: 'none' | 'light' | 'medium' | 'heavy';
  createdAt: number;
  lastActivity: number;
  metadata: Record<string, unknown>;
}

export interface TokenMetrics {
  total: number;
  byRole: Record<'user' | 'assistant' | 'system', number>;
  byProvider?: Record<AIProvider, number>;
  inputEstimate: number;
  outputEstimate: number;
  efficiency: number; // tokens / message count
}

export interface SummarizationOptions {
  strategy: 'sliding_window' | 'importance' | 'semantic' | 'hybrid';
  targetTokens: number;
  preserveRecent: number; // Keep last N messages
  minImportance: number; // 0-1
}

export interface SummarizedContext {
  original: ContextMessage[];
  summary: string;
  tokensSaved: number;
  compressionRatio: number;
}

export interface ContextManagerConfig {
  defaultMaxTokens: number;
  defaultCompressionLevel: SessionContext['compressionLevel'];
  summaryPrefix: string;
  autoSummarizeThreshold: number; // Percentage of max tokens
  sessionTTL: number; // Session expiration in ms
  cleanupInterval: number; // Cleanup check interval in ms
}

// ============================================
// Token Counting
// ============================================

const TOKENS_PER_CHAR_ESTIMATE = 0.25; // Rough estimate for most languages
const TOKENS_PER_WORD_ESTIMATE = 1.3; // More accurate for English

class TokenCounter {
  /**
   * Estimate token count for text
   * This is a rough estimate - for production, use tiktoken or similar
   */
  count(text: string, useWordBased = false): number {
    if (!text) return 0;

    if (useWordBased) {
      const words = text.split(/\s+/).filter(Boolean);
      return Math.ceil(words.length * TOKENS_PER_WORD_ESTIMATE);
    }

    return Math.ceil(text.length * TOKENS_PER_CHAR_ESTIMATE);
  }

  /**
   * Count tokens for a message object
   */
  countMessage(message: ContextMessage): number {
    // Role overhead + content
    const roleOverhead = 4; // Approximate token overhead for role markers
    return roleOverhead + this.count(message.content);
  }

  /**
   * Count tokens for an array of messages
   */
  countMessages(messages: ContextMessage[]): number {
    return messages.reduce((sum, msg) => sum + this.countMessage(msg), 0);
  }
}

// ============================================
// Default Configuration
// ============================================

const DEFAULT_CONFIG: ContextManagerConfig = {
  defaultMaxTokens: 128000, // Common context window
  defaultCompressionLevel: 'none',
  summaryPrefix: '[이전 대화 요약]\n',
  autoSummarizeThreshold: 0.8, // Start summarizing at 80% capacity
  sessionTTL: 24 * 60 * 60 * 1000, // 24 hours
  cleanupInterval: 60 * 60 * 1000, // 1 hour
};

// ============================================
// Context Manager Implementation
// ============================================

class ContextManager {
  private static instance: ContextManager;
  private config: ContextManagerConfig;
  private sessions: Map<string, SessionContext>;
  private tokenCounter: TokenCounter;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  private constructor(config: Partial<ContextManagerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.sessions = new Map();
    this.tokenCounter = new TokenCounter();
    this.startCleanupTimer();
  }

  static getInstance(config?: Partial<ContextManagerConfig>): ContextManager {
    if (!ContextManager.instance) {
      ContextManager.instance = new ContextManager(config);
    }
    return ContextManager.instance;
  }

  // ============================================
  // Session Management
  // ============================================

  /**
   * Create a new session
   */
  createSession(
    sessionId: string,
    mode: ChatMode,
    providers: AIProvider[],
    options?: Partial<SessionContext>
  ): SessionContext {
    const session: SessionContext = {
      sessionId,
      mode,
      providers,
      messages: [],
      currentTokens: 0,
      maxTokens: options?.maxTokens ?? this.config.defaultMaxTokens,
      estimatedOutput: 4000, // Default expected output
      compressionLevel: options?.compressionLevel ?? this.config.defaultCompressionLevel,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      metadata: options?.metadata ?? {},
    };

    this.sessions.set(sessionId, session);

    domainEventBus.publish({
      type: 'chat.session.started',
      source: 'context-manager',
      payload: {
        sessionId,
        mode,
        providers,
        metadata: session.metadata,
      },
    });

    return session;
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): SessionContext | null {
    return this.sessions.get(sessionId) ?? null;
  }

  /**
   * Update session
   */
  updateSession(sessionId: string, updates: Partial<SessionContext>): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    Object.assign(session, updates, { lastActivity: Date.now() });
  }

  /**
   * End session
   */
  endSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    domainEventBus.publish({
      type: 'chat.session.ended',
      source: 'context-manager',
      payload: {
        sessionId,
        mode: session.mode,
        messageCount: session.messages.length,
        duration: Date.now() - session.createdAt,
      },
    });

    this.sessions.delete(sessionId);
  }

  // ============================================
  // Message Management
  // ============================================

  /**
   * Add message to session
   */
  addMessage(sessionId: string, message: Omit<ContextMessage, 'id' | 'tokens' | 'timestamp'>): ContextMessage {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const fullMessage: ContextMessage = {
      ...message,
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      tokens: this.tokenCounter.count(message.content),
      timestamp: Date.now(),
    };

    session.messages.push(fullMessage);
    session.currentTokens += fullMessage.tokens;
    session.lastActivity = Date.now();

    // Check if auto-summarization needed
    this.checkAutoSummarize(session);

    return fullMessage;
  }

  /**
   * Get messages from session
   */
  getMessages(
    sessionId: string,
    options?: { limit?: number; roles?: Array<'user' | 'assistant' | 'system'> }
  ): ContextMessage[] {
    const session = this.sessions.get(sessionId);
    if (!session) return [];

    let messages = [...session.messages];

    if (options?.roles) {
      messages = messages.filter((m) => options.roles!.includes(m.role));
    }

    if (options?.limit) {
      messages = messages.slice(-options.limit);
    }

    return messages;
  }

  /**
   * Remove message from session
   */
  removeMessage(sessionId: string, messageId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const index = session.messages.findIndex((m) => m.id === messageId);
    if (index !== -1) {
      const removed = session.messages.splice(index, 1)[0];
      session.currentTokens -= removed.tokens;
    }
  }

  // ============================================
  // Token Management
  // ============================================

  /**
   * Calculate tokens for text
   */
  calculateTokens(text: string): number {
    return this.tokenCounter.count(text);
  }

  /**
   * Get token metrics for session
   */
  getMetrics(sessionId: string): TokenMetrics {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return {
        total: 0,
        byRole: { user: 0, assistant: 0, system: 0 },
        inputEstimate: 0,
        outputEstimate: 0,
        efficiency: 0,
      };
    }

    const byRole: TokenMetrics['byRole'] = { user: 0, assistant: 0, system: 0 };
    const byProvider: Record<string, number> = {};

    for (const msg of session.messages) {
      byRole[msg.role] += msg.tokens;
      if (msg.provider) {
        byProvider[msg.provider] = (byProvider[msg.provider] || 0) + msg.tokens;
      }
    }

    return {
      total: session.currentTokens,
      byRole,
      byProvider: byProvider as Record<AIProvider, number>,
      inputEstimate: session.currentTokens,
      outputEstimate: session.estimatedOutput,
      efficiency: session.messages.length > 0 ? session.currentTokens / session.messages.length : 0,
    };
  }

  /**
   * Get remaining token budget
   */
  getRemainingTokens(sessionId: string): number {
    const session = this.sessions.get(sessionId);
    if (!session) return 0;

    return session.maxTokens - session.currentTokens - session.estimatedOutput;
  }

  /**
   * Check if within budget
   */
  isWithinBudget(sessionId: string, expectedTokens: number): boolean {
    return this.getRemainingTokens(sessionId) >= expectedTokens;
  }

  // ============================================
  // Context Optimization
  // ============================================

  /**
   * Summarize context to save tokens
   */
  async summarizeContext(sessionId: string, options: SummarizationOptions): Promise<SummarizedContext> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const original = [...session.messages];
    const toSummarize = original.slice(0, -options.preserveRecent);
    const preserved = original.slice(-options.preserveRecent);

    if (toSummarize.length === 0) {
      return {
        original,
        summary: '',
        tokensSaved: 0,
        compressionRatio: 1,
      };
    }

    let summary: string;
    switch (options.strategy) {
      case 'sliding_window':
        summary = this.slidingWindowSummary(toSummarize, options.targetTokens);
        break;
      case 'importance':
        summary = this.importanceSummary(toSummarize, options.minImportance);
        break;
      case 'semantic':
        summary = this.semanticSummary(toSummarize, options.targetTokens);
        break;
      case 'hybrid':
      default:
        summary = this.hybridSummary(toSummarize, options);
        break;
    }

    const summaryTokens = this.tokenCounter.count(summary);
    const originalTokens = toSummarize.reduce((sum, m) => sum + m.tokens, 0);
    const tokensSaved = originalTokens - summaryTokens;

    // Update session with summarized context
    const summaryMessage: ContextMessage = {
      id: `summary_${Date.now()}`,
      role: 'system',
      content: this.config.summaryPrefix + summary,
      tokens: summaryTokens,
      timestamp: Date.now(),
      priority: 'high',
    };

    session.messages = [summaryMessage, ...preserved];
    session.currentTokens = session.messages.reduce((sum, m) => sum + m.tokens, 0);

    return {
      original,
      summary,
      tokensSaved,
      compressionRatio: summaryTokens / originalTokens,
    };
  }

  /**
   * Prune context to fit within token limit
   */
  pruneContext(sessionId: string, maxTokens: number): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    while (session.currentTokens > maxTokens && session.messages.length > 1) {
      // Always keep at least one system message and one recent message
      const systemMessages = session.messages.filter((m) => m.role === 'system');
      const nonSystemMessages = session.messages.filter((m) => m.role !== 'system');

      if (nonSystemMessages.length > 1) {
        // Remove oldest non-system message
        const oldest = nonSystemMessages[0];
        const index = session.messages.indexOf(oldest);
        if (index !== -1) {
          session.messages.splice(index, 1);
          session.currentTokens -= oldest.tokens;
        }
      } else if (systemMessages.length > 1) {
        // Remove oldest system message
        const oldest = systemMessages[0];
        const index = session.messages.indexOf(oldest);
        if (index !== -1) {
          session.messages.splice(index, 1);
          session.currentTokens -= oldest.tokens;
        }
      } else {
        break; // Can't prune further
      }
    }
  }

  /**
   * Get context window status
   */
  getContextWindow(sessionId: string): { used: number; max: number; percentage: number } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return { used: 0, max: 0, percentage: 0 };
    }

    return {
      used: session.currentTokens,
      max: session.maxTokens,
      percentage: (session.currentTokens / session.maxTokens) * 100,
    };
  }

  // ============================================
  // Summarization Strategies
  // ============================================

  private slidingWindowSummary(messages: ContextMessage[], targetTokens: number): string {
    // Keep most recent messages that fit within target
    let currentTokens = 0;
    const keptMessages: ContextMessage[] = [];

    for (let i = messages.length - 1; i >= 0; i--) {
      if (currentTokens + messages[i].tokens <= targetTokens) {
        keptMessages.unshift(messages[i]);
        currentTokens += messages[i].tokens;
      } else {
        break;
      }
    }

    return keptMessages.map((m) => `[${m.role}]: ${m.content}`).join('\n\n');
  }

  private importanceSummary(messages: ContextMessage[], minImportance: number): string {
    // Filter by priority and keep important messages
    const priorityMap = { critical: 1, high: 0.8, normal: 0.5, low: 0.2 };

    const importantMessages = messages.filter((m) => {
      const importance = priorityMap[m.priority || 'normal'];
      return importance >= minImportance;
    });

    return importantMessages.map((m) => `[${m.role}]: ${m.content}`).join('\n\n');
  }

  private semanticSummary(messages: ContextMessage[], targetTokens: number): string {
    // Simple semantic summary - extract key points
    // In production, this would use an LLM for actual summarization
    const keyPoints: string[] = [];
    let currentTokens = 0;

    for (const msg of messages) {
      // Extract first sentence or up to 100 chars as key point
      const point = msg.content.split(/[.!?]/)[0]?.trim();
      if (point && currentTokens + this.tokenCounter.count(point) <= targetTokens) {
        keyPoints.push(`- ${point}`);
        currentTokens += this.tokenCounter.count(point);
      }
    }

    return '대화 요약:\n' + keyPoints.join('\n');
  }

  private hybridSummary(messages: ContextMessage[], options: SummarizationOptions): string {
    // Combine strategies
    const important = messages.filter((m) => {
      const priorityMap = { critical: 1, high: 0.8, normal: 0.5, low: 0.2 };
      return priorityMap[m.priority || 'normal'] >= options.minImportance;
    });

    if (important.length === 0) {
      return this.slidingWindowSummary(messages, options.targetTokens);
    }

    return this.slidingWindowSummary(important, options.targetTokens);
  }

  // ============================================
  // Auto-summarization
  // ============================================

  private checkAutoSummarize(session: SessionContext): void {
    const windowStatus = this.getContextWindow(session.sessionId);
    const threshold = this.config.autoSummarizeThreshold * 100;

    if (windowStatus.percentage >= threshold && session.compressionLevel !== 'heavy') {
      // Upgrade compression level
      const levels: SessionContext['compressionLevel'][] = ['none', 'light', 'medium', 'heavy'];
      const currentIndex = levels.indexOf(session.compressionLevel);
      if (currentIndex < levels.length - 1) {
        session.compressionLevel = levels[currentIndex + 1];

        // Emit event for tracking
        domainEventBus.publish({
          type: 'chat.context.compressed',
          source: 'context-manager',
          payload: {
            sessionId: session.sessionId,
            compressionLevel: session.compressionLevel,
            tokensBefore: session.currentTokens,
          },
        });
      }
    }
  }

  // ============================================
  // Cleanup
  // ============================================

  private startCleanupTimer(): void {
    if (this.cleanupTimer) return;

    this.cleanupTimer = setInterval(() => {
      this.clearExpiredSessions();
    }, this.config.cleanupInterval);
  }

  /**
   * Clear expired sessions
   */
  clearExpiredSessions(): void {
    const now = Date.now();
    const expired: string[] = [];

    for (const [sessionId, session] of this.sessions) {
      if (now - session.lastActivity > this.config.sessionTTL) {
        expired.push(sessionId);
      }
    }

    for (const sessionId of expired) {
      this.endSession(sessionId);
    }
  }

  /**
   * Get all active session IDs
   */
  getActiveSessions(): string[] {
    return Array.from(this.sessions.keys());
  }

  /**
   * Destroy manager (for testing)
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.sessions.clear();
  }
}

// ============================================
// Singleton Export
// ============================================

export const contextManager = ContextManager.getInstance();

// ============================================
// Convenience Functions
// ============================================

export const createSession = contextManager.createSession.bind(contextManager);
export const getSession = contextManager.getSession.bind(contextManager);
export const updateSession = contextManager.updateSession.bind(contextManager);
export const endSession = contextManager.endSession.bind(contextManager);
export const addMessage = contextManager.addMessage.bind(contextManager);
export const getMessages = contextManager.getMessages.bind(contextManager);
export const getContextWindow = contextManager.getContextWindow.bind(contextManager);
export const summarizeContext = contextManager.summarizeContext.bind(contextManager);

// Export class for testing
export { ContextManager, TokenCounter };
