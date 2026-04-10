import { useState, useEffect, useCallback, useRef } from 'react';
import {
  sessionMemory,
  type MemoryChatMessage as ChatMessage,
  type SessionContext,
  type UserPreferences,
} from '@/lib/session-memory';
import type { AIProvider } from '@/types/ai-provider';

export interface UseChatMemoryOptions {
  userId?: string;
  autoLoad?: boolean;
  maxMessages?: number;
  onMessagesLoaded?: (messages: ChatMessage[]) => void;
  onContextUpdated?: (context: SessionContext | null) => void;
}

export interface ConversationSummary {
  modifiedFiles: string[];
  decisions: string[];
  errors: string[];
  messageRange: { from: number; to: number };
  text: string;
}

export interface UseChatMemoryReturn {
  messages: ChatMessage[];
  context: SessionContext | null;
  preferences: UserPreferences | null;
  isLoading: boolean;
  error: Error | null;
  addUserMessage: (content: string, metadata?: any) => Promise<string>;
  addAssistantMessage: (content: string, provider?: AIProvider, metadata?: any) => Promise<string>;
  addSystemMessage: (content: string) => Promise<string>;
  getContextForPrompt: (maxLength?: number) => string;
  getRecentMessages: (count?: number) => ChatMessage[];
  getConversationSummary: () => ConversationSummary;
  clearSession: () => Promise<void>;
  reloadMessages: () => Promise<void>;
  updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
  stats: { messageCount: number; hasContext: boolean; isRedisAvailable: boolean; };
}

export function useChatMemory(sessionId: string, options: UseChatMemoryOptions = {}): UseChatMemoryReturn {
  const { userId, autoLoad = true, maxMessages = 100, onMessagesLoaded, onContextUpdated } = options;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [context, setContext] = useState<SessionContext | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const sessionIdRef = useRef(sessionId);

  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);

  const loadData = useCallback(async () => {
    if (!sessionId) return;
    setIsLoading(true);
    try {
      const data = await sessionMemory.getFullChatContext(sessionId, userId);
      if (sessionIdRef.current === sessionId) {
        setMessages(data.messages.slice(-maxMessages));
        setContext(data.context);
        setPreferences(data.preferences);
        onMessagesLoaded?.(data.messages);
        onContextUpdated?.(data.context);
      }
    } catch (err) { setError(err instanceof Error ? err : new Error(String(err))); }
    finally { setIsLoading(false); }
  }, [sessionId, userId, maxMessages, onMessagesLoaded, onContextUpdated]);

  useEffect(() => { if (autoLoad && sessionId) loadData(); }, [sessionId, autoLoad, loadData]);

  const addMessage = useCallback(async (role: 'user' | 'assistant' | 'system', content: string, provider?: AIProvider, metadata?: any) => {
    const id = await sessionMemory.addMessage(sessionId, { role, content, provider, metadata });
    const newMessage: ChatMessage = { id, role, content, provider, timestamp: Date.now(), metadata };
    setMessages(prev => [...prev, newMessage].slice(-maxMessages));
    return id;
  }, [sessionId, maxMessages]);

  /**
   * Generate a summary of the conversation for context compression.
   * Instead of sending all old messages, compress them into a structured summary.
   */
  const getConversationSummary = useCallback((): ConversationSummary => {
    const modifiedFiles: string[] = [];
    const decisions: string[] = [];
    const errors: string[] = [];

    for (const msg of messages) {
      const content = msg.content || '';

      // Extract file paths from write_file tool calls and code blocks
      const filePathMatches = content.match(/(?:write_file|filepath:|파일\s*:\s*)[\s"']*([^\s"'\n,]+\.\w+)/gi);
      if (filePathMatches) {
        for (const match of filePathMatches) {
          const path = match.replace(/^(?:write_file|filepath:|파일\s*:\s*)[\s"']*/i, '').trim();
          if (path && !modifiedFiles.includes(path)) modifiedFiles.push(path);
        }
      }

      // Extract file paths from code fences with path
      const fenceMatches = content.match(/```\w+:([^\n]+)/g);
      if (fenceMatches) {
        for (const match of fenceMatches) {
          const path = match.replace(/```\w+:/, '').trim();
          if (path && !modifiedFiles.includes(path)) modifiedFiles.push(path);
        }
      }

      // Extract tool call file paths
      const toolCalls = msg.metadata?.toolCalls;
      if (Array.isArray(toolCalls)) {
        for (const tc of toolCalls) {
          if (tc && tc.tool === 'write_file' && tc.args?.path) {
            if (!modifiedFiles.includes(tc.args.path)) modifiedFiles.push(tc.args.path);
          }
        }
      }

      // Track user decisions (messages that contain clear directives)
      if (msg.role === 'user' && content.length > 10 && content.length < 500) {
        decisions.push(content.slice(0, 200));
      }

      // Track errors mentioned
      const errorMatch = content.match(/(?:에러|error|오류|실패|failed)[:：\s]+(.{10,100})/gi);
      if (errorMatch) {
        errors.push(...errorMatch.slice(0, 3).map(e => e.slice(0, 100)));
      }
    }

    // Build text summary
    const parts: string[] = [];
    if (modifiedFiles.length > 0) {
      parts.push(`수정된 파일: ${modifiedFiles.join(', ')}`);
    }
    if (decisions.length > 0) {
      parts.push(`사용자 요청: ${decisions.slice(-5).join(' → ')}`);
    }
    if (errors.length > 0) {
      parts.push(`발생한 에러: ${errors.slice(-3).join('; ')}`);
    }

    return {
      modifiedFiles,
      decisions: decisions.slice(-10),
      errors: errors.slice(-5),
      messageRange: { from: 0, to: messages.length },
      text: parts.join('\n') || '대화 시작',
    };
  }, [messages]);

  return {
    messages, context, preferences, isLoading, error,
    addUserMessage: (content, meta) => addMessage('user', content, undefined, meta),
    addAssistantMessage: (content, prov, meta) => addMessage('assistant', content, prov, meta),
    addSystemMessage: (content) => addMessage('system', content),
    getContextForPrompt: (max) => sessionMemory.formatContextForPrompt(context, max),
    getRecentMessages: (count = 10) => messages.slice(-(count || 10)),
    getConversationSummary,
    clearSession: async () => { await sessionMemory.clearConversation(sessionId); setMessages([]); setContext(null); },
    reloadMessages: loadData,
    updatePreferences: async (prefs) => { if (userId) await sessionMemory.setPreferences(userId, { ...preferences, ...prefs }); },
    stats: { messageCount: messages.length, hasContext: context !== null, isRedisAvailable: sessionMemory.getStats().isRedisAvailable }
  };
}
