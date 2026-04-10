/**
 * Redis Session Memory Manager
 */

import type { AIProvider } from '../types/ai-provider';

export interface MemoryChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider?: AIProvider;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface SessionContext {
  summary: string;
  topics: string[];
  keyEntities: string[];
  sentiment: 'positive' | 'neutral' | 'negative';
  lastUpdated: number;
}

export interface UserPreferences {
  preferredProvider?: AIProvider;
  language?: string;
  responseStyle?: 'concise' | 'detailed' | 'technical';
  topics?: string[];
  customSettings?: Record<string, unknown>;
}

export interface ProviderState {
  lastUsed: number;
  successCount: number;
  failureCount: number;
  averageLatency: number;
  rateLimit?: {
    remaining: number;
    resetTime: number;
  };
}

export interface SessionMemoryConfig {
  redisUrl?: string;
  defaultTTL?: number;
  maxMessages?: number;
  compressionThreshold?: number;
  enableCompression?: boolean;
}

const KEY_PATTERNS = {
  conversation: 'nco:memory:conv',
  context: 'nco:memory:ctx',
  preferences: 'nco:memory:prefs',
  provider: 'nco:memory:provider',
  index: 'nco:memory:index',
} as const;

const DEFAULT_CONFIG: Required<SessionMemoryConfig> = {
  redisUrl: 'http://localhost:6200',
  defaultTTL: 86400,
  maxMessages: 100,
  compressionThreshold: 50,
  enableCompression: true,
};

export class SessionMemoryManager {
  private static instance: SessionMemoryManager;
  private config: Required<SessionMemoryConfig>;
  private localCache: Map<string, { value: unknown; expiry: number }> = new Map();
  private isRedisAvailable = true;

  private constructor(config: SessionMemoryConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  static getInstance(config?: SessionMemoryConfig): SessionMemoryManager {
    if (!SessionMemoryManager.instance) {
      SessionMemoryManager.instance = new SessionMemoryManager(config);
    }
    return SessionMemoryManager.instance;
  }

  private async checkRedisConnection(): Promise<void> {
    try {
      const response = await fetch(`${this.config.redisUrl}/health`, {
        signal: AbortSignal.timeout(3000),
      });
      this.isRedisAvailable = response.ok;
    } catch {
      this.isRedisAvailable = false;
    }
  }

  private buildKey(pattern: keyof typeof KEY_PATTERNS, ...parts: string[]): string {
    return `${KEY_PATTERNS[pattern]}:${parts.join(':')}`;
  }

  private async setWithTTL(key: string, value: unknown, ttl?: number): Promise<boolean> {
    const ttlSeconds = ttl ?? this.config.defaultTTL;
    if (this.isRedisAvailable) {
      try {
        await fetch(`${this.config.redisUrl}/api/redis/set`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value: JSON.stringify(value), ttl: ttlSeconds }),
        });
        return true;
      } catch { this.isRedisAvailable = false; }
    }
    this.localCache.set(key, { value, expiry: Date.now() + ttlSeconds * 1000 });
    return true;
  }

  private async get<T>(key: string): Promise<T | null> {
    if (this.isRedisAvailable) {
      try {
        const res = await fetch(`${this.config.redisUrl}/api/redis/get?key=${encodeURIComponent(key)}`);
        if (res.ok) {
          const data = await res.json();
          return data.value ? JSON.parse(data.value) : null;
        }
      } catch { this.isRedisAvailable = false; }
    }
    const cached = this.localCache.get(key);
    if (cached && cached.expiry > Date.now()) return cached.value as T;
    return null;
  }

  private async delete(key: string): Promise<boolean> {
    if (this.isRedisAvailable) {
      try {
        await fetch(`${this.config.redisUrl}/api/redis/delete`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key }),
        });
        return true;
      } catch { this.isRedisAvailable = false; }
    }
    this.localCache.delete(key);
    return true;
  }

  async addMessage(sessionId: string, message: Omit<MemoryChatMessage, 'id' | 'timestamp'>): Promise<string> {
    const messages = await this.getMessages(sessionId);
    const newMessage: MemoryChatMessage = {
      ...message,
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
    };
    messages.push(newMessage);
    if (messages.length > this.config.maxMessages) {
      messages.splice(0, messages.length - this.config.maxMessages);
    }
    await this.setWithTTL(this.buildKey('conversation', sessionId), messages);
    return newMessage.id;
  }

  async getMessages(sessionId: string): Promise<MemoryChatMessage[]> {
    return (await this.get<MemoryChatMessage[]>(this.buildKey('conversation', sessionId))) || [];
  }

  async getRecentMessages(sessionId: string, count: number = 10): Promise<MemoryChatMessage[]> {
    const messages = await this.getMessages(sessionId);
    return messages.slice(-count);
  }

  async clearConversation(sessionId: string): Promise<boolean> {
    return this.delete(this.buildKey('conversation', sessionId));
  }

  async getContext(sessionId: string): Promise<SessionContext | null> {
    return this.get<SessionContext>(this.buildKey('context', sessionId));
  }

  async setContext(sessionId: string, context: SessionContext): Promise<boolean> {
    return this.setWithTTL(this.buildKey('context', sessionId), { ...context, lastUpdated: Date.now() });
  }

  async getPreferences(userId: string): Promise<UserPreferences | null> {
    return this.get<UserPreferences>(this.buildKey('preferences', userId));
  }

  async setPreferences(userId: string, preferences: UserPreferences): Promise<boolean> {
    return this.setWithTTL(this.buildKey('preferences', userId), preferences, 2592000);
  }

  async getProviderState(provider: AIProvider): Promise<ProviderState | null> {
    return this.get<ProviderState>(this.buildKey('provider', provider));
  }

  async updateProviderState(provider: AIProvider, success: boolean, latencyMs: number): Promise<boolean> {
    const state = (await this.getProviderState(provider)) || {
      lastUsed: 0, successCount: 0, failureCount: 0, averageLatency: 0
    };
    const total = state.successCount + state.failureCount;
    const newState: ProviderState = {
      lastUsed: Date.now(),
      successCount: state.successCount + (success ? 1 : 0),
      failureCount: state.failureCount + (success ? 0 : 1),
      averageLatency: total > 0 ? (state.averageLatency * total + latencyMs) / (total + 1) : latencyMs,
      rateLimit: state.rateLimit
    };
    return this.setWithTTL(this.buildKey('provider', provider), newState, 3600);
  }

  async getFullChatContext(sessionId: string, userId?: string): Promise<{
    messages: MemoryChatMessage[];
    context: SessionContext | null;
    preferences: UserPreferences | null;
  }> {
    const [messages, context, preferences] = await Promise.all([
      this.getRecentMessages(sessionId, 20),
      this.getContext(sessionId),
      userId ? this.getPreferences(userId) : Promise.resolve(null),
    ]);
    return { messages, context, preferences };
  }

  formatContextForPrompt(context: SessionContext | null, maxLength: number = 500): string {
    if (!context) return '';
    const parts: string[] = [];
    if (context.summary) parts.push(`Summary: ${context.summary.slice(0, maxLength / 2)}`);
    if (context.topics.length > 0) parts.push(`Topics: ${context.topics.join(', ')}`);
    return parts.join('\n');
  }

  getStats() {
    return { localCacheSize: this.localCache.size, isRedisAvailable: this.isRedisAvailable };
  }

  /**
   * Find semantically similar past sessions using Qdrant vector search.
   * Requires Qdrant to be running and the session_memories collection to exist.
   */
  async findSimilarSessions(query: string, k: number = 5): Promise<Array<{
    sessionId: string;
    content: string;
    score: number;
    timestamp: number;
  }>> {
    try {
      const res = await fetch('/api/vector/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          collection: 'session_memories',
          k,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return [];
      const data = await res.json();
      return (data.result || data.results || []).map((point: Record<string, unknown>) => ({
        sessionId: (point.payload as Record<string, unknown>)?.session_id || '',
        content: (point.payload as Record<string, unknown>)?.content_preview || '',
        score: (point.score as number) || 0,
        timestamp: (point.payload as Record<string, unknown>)?.timestamp || 0,
      }));
    } catch {
      return [];
    }
  }
}

export const sessionMemory = SessionMemoryManager.getInstance();

export async function addChatMessage(sessionId: string, message: Omit<MemoryChatMessage, 'id' | 'timestamp'>): Promise<string> {
  return sessionMemory.addMessage(sessionId, message);
}

export async function getChatMessages(sessionId: string): Promise<MemoryChatMessage[]> {
  return sessionMemory.getMessages(sessionId);
}

export async function getFullChatContext(sessionId: string, userId?: string) {
  return sessionMemory.getFullChatContext(sessionId, userId);
}
