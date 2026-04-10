/**
 * useLangChain - React Hook for LangChain Integration
 *
 * Provides stateful LangChain operations with React lifecycle management.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  checkLangChainAvailability,
  langchainChat,
  getLangChainSessionStats,
  getLangChainSessionMessages,
  clearLangChainSession,
  searchLangChain,
  type LangChainChatResponse,
  type LangChainSessionStats,
  type LangChainSearchResult,
} from '@/lib/langchain-client';

export interface UseLangChainOptions {
  /** Whether to use RAG for context enhancement */
  useRag?: boolean;
  /** System prompt to use for all messages */
  systemPrompt?: string;
  /** Auto-check service availability on mount */
  autoCheck?: boolean;
}

export interface UseLangChainReturn {
  /** Whether the LangChain service is available */
  isAvailable: boolean;
  /** Whether a request is in progress */
  isLoading: boolean;
  /** Last error message */
  error: string | null;
  /** Session statistics */
  stats: LangChainSessionStats | null;
  /** All messages in the session */
  messages: Array<{ role: string; content: string }>;
  /** Last response from LangChain */
  lastResponse: LangChainChatResponse | null;
  /** Send a chat message */
  sendMessage: (message: string) => Promise<LangChainChatResponse | null>;
  /** Search the RAG vector store */
  search: (query: string, k?: number) => Promise<LangChainSearchResult[]>;
  /** Clear the session */
  clearSession: () => Promise<boolean>;
  /** Refresh session data */
  refresh: () => Promise<void>;
  /** Check if service is available */
  checkAvailability: () => Promise<boolean>;
}

/**
 * Hook for LangChain integration in React components
 */
export function useLangChain(
  sessionId: string,
  options: UseLangChainOptions = {}
): UseLangChainReturn {
  const { useRag = true, systemPrompt, autoCheck = true } = options;

  // State
  const [isAvailable, setIsAvailable] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<LangChainSessionStats | null>(null);
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [lastResponse, setLastResponse] = useState<LangChainChatResponse | null>(null);

  // Check availability on mount
  useEffect(() => {
    if (autoCheck) {
      checkLangChainAvailability().then(setIsAvailable);
    }
  }, [autoCheck]);

  // Check availability manually
  const checkAvailability = useCallback(async (): Promise<boolean> => {
    const available = await checkLangChainAvailability();
    setIsAvailable(available);
    return available;
  }, []);

  // Refresh session data
  const refresh = useCallback(async (): Promise<void> => {
    if (!sessionId) return;

    try {
      const [sessionStats, sessionMessages] = await Promise.all([
        getLangChainSessionStats(sessionId),
        getLangChainSessionMessages(sessionId),
      ]);

      setStats(sessionStats);
      setMessages(sessionMessages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh session');
    }
  }, [sessionId]);

  // Load session data on sessionId change
  useEffect(() => {
    if (sessionId && isAvailable) {
      refresh();
    }
  }, [sessionId, isAvailable, refresh]);

  // Send a chat message
  const sendMessage = useCallback(
    async (message: string): Promise<LangChainChatResponse | null> => {
      if (!sessionId) {
        setError('No session ID provided');
        return null;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await langchainChat({
          session_id: sessionId,
          message,
          use_rag: useRag,
          system_prompt: systemPrompt,
        });

        setLastResponse(response);

        // Update messages with the new exchange
        setMessages((prev) => [
          ...prev,
          { role: 'user', content: message },
          { role: 'assistant', content: response.answer },
        ]);

        // Refresh stats
        const newStats = await getLangChainSessionStats(sessionId);
        setStats(newStats);

        return response;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Chat failed';
        setError(errorMessage);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, useRag, systemPrompt]
  );

  // Search RAG
  const search = useCallback(
    async (query: string, k: number = 4): Promise<LangChainSearchResult[]> => {
      try {
        return await searchLangChain(query, k);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Search failed');
        return [];
      }
    },
    []
  );

  // Clear session
  const clearSession = useCallback(async (): Promise<boolean> => {
    if (!sessionId) return false;

    setIsLoading(true);
    try {
      const success = await clearLangChainSession(sessionId);
      if (success) {
        setMessages([]);
        setStats(null);
        setLastResponse(null);
      }
      return success;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clear session failed');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  return {
    isAvailable,
    isLoading,
    error,
    stats,
    messages,
    lastResponse,
    sendMessage,
    search,
    clearSession,
    refresh,
    checkAvailability,
  };
}

/**
 * Hook for just checking LangChain availability
 */
export function useLangChainAvailability(): {
  isAvailable: boolean;
  isChecking: boolean;
  check: () => Promise<boolean>;
} {
  const [isAvailable, setIsAvailable] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  const check = useCallback(async () => {
    setIsChecking(true);
    const available = await checkLangChainAvailability();
    setIsAvailable(available);
    setIsChecking(false);
    return available;
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return { isAvailable, isChecking, check };
}

// Export types
export type { LangChainChatResponse, LangChainSessionStats, LangChainSearchResult };
