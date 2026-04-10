/**
 * useLlamaIndex - React Hook for LlamaIndex Integration
 *
 * Provides document indexing and query capabilities with React state management.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getLlamaIndexClient,
  checkLlamaIndexAvailability,
  type IndexStatus,
  type QueryConfig,
  type QueryResponse,
  type LlamaDocument,
  type ChatEngineConfig,
  type LlamaChatMessage,
} from '@/lib/llamaindex';

export interface UseLlamaIndexOptions {
  /** Index to use */
  indexName?: string;
  /** Auto-check availability on mount */
  autoCheck?: boolean;
}

export interface UseLlamaIndexReturn {
  /** Whether the service is available */
  isAvailable: boolean;
  /** Whether a request is in progress */
  isLoading: boolean;
  /** Error message */
  error: string | null;
  /** All indices */
  indices: IndexStatus[];
  /** Current index status */
  currentIndex: IndexStatus | null;
  /** Query an index */
  query: (query: string, config?: QueryConfig) => Promise<QueryResponse | null>;
  /** Add documents to index */
  addDocuments: (documents: LlamaDocument[]) => Promise<boolean>;
  /** Refresh indices list */
  refreshIndices: () => Promise<void>;
  /** Create a new index */
  createIndex: (name: string, type?: 'vector' | 'keyword' | 'hybrid') => Promise<boolean>;
  /** Delete an index */
  deleteIndex: (name: string) => Promise<boolean>;
  /** Check availability */
  checkAvailability: () => Promise<boolean>;
}

/**
 * Hook for LlamaIndex integration
 */
export function useLlamaIndex(options: UseLlamaIndexOptions = {}): UseLlamaIndexReturn {
  const { indexName, autoCheck = true } = options;

  const [isAvailable, setIsAvailable] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [indices, setIndices] = useState<IndexStatus[]>([]);
  const [currentIndex, setCurrentIndex] = useState<IndexStatus | null>(null);

  const client = useMemo(() => getLlamaIndexClient(), []);

  // Check availability
  const checkAvailability = useCallback(async (): Promise<boolean> => {
    const available = await checkLlamaIndexAvailability();
    setIsAvailable(available);
    return available;
  }, []);

  // Refresh indices list
  const refreshIndices = useCallback(async (): Promise<void> => {
    if (!isAvailable) return;
    setIsLoading(true);
    try {
      const list = await client.listIndices();
      setIndices(list);
      if (indexName) {
        setCurrentIndex(list.find((i) => i.name === indexName) ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list indices');
    } finally {
      setIsLoading(false);
    }
  }, [client, isAvailable, indexName]);

  // Auto-check on mount
  useEffect(() => {
    if (autoCheck) {
      checkAvailability().then((available) => {
        if (available) {
          refreshIndices();
        }
      });
    }
  }, [autoCheck, checkAvailability, refreshIndices]);

  // Query index
  const query = useCallback(
    async (queryText: string, config?: QueryConfig): Promise<QueryResponse | null> => {
      if (!indexName) {
        setError('No index specified');
        return null;
      }
      setIsLoading(true);
      setError(null);
      try {
        const response = await client.query(indexName, queryText, config);
        return response;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Query failed');
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [client, indexName]
  );

  // Add documents
  const addDocuments = useCallback(
    async (documents: LlamaDocument[]): Promise<boolean> => {
      if (!indexName) {
        setError('No index specified');
        return false;
      }
      setIsLoading(true);
      setError(null);
      try {
        await client.addDocuments(indexName, documents);
        await refreshIndices();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to add documents');
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [client, indexName, refreshIndices]
  );

  // Create index
  const createIndex = useCallback(
    async (name: string, type: 'vector' | 'keyword' | 'hybrid' = 'vector'): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      try {
        await client.createIndex({ name, type });
        await refreshIndices();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to create index');
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [client, refreshIndices]
  );

  // Delete index
  const deleteIndex = useCallback(
    async (name: string): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      try {
        await client.deleteIndex(name);
        await refreshIndices();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to delete index');
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [client, refreshIndices]
  );

  return {
    isAvailable,
    isLoading,
    error,
    indices,
    currentIndex,
    query,
    addDocuments,
    refreshIndices,
    createIndex,
    deleteIndex,
    checkAvailability,
  };
}

/**
 * Hook for LlamaIndex chat engine
 */
export function useLlamaIndexChat(config: ChatEngineConfig) {
  const [isAvailable, setIsAvailable] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LlamaChatMessage[]>([]);

  const client = useMemo(() => getLlamaIndexClient(), []);

  // Start chat session
  const startChat = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const id = await client.startChat(config);
      setSessionId(id);
      setMessages([]);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start chat');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [client, config]);

  // Send message
  const sendMessage = useCallback(
    async (message: string): Promise<LlamaChatMessage | null> => {
      if (!sessionId) {
        setError('Chat session not started');
        return null;
      }
      setIsLoading(true);
      setError(null);
      try {
        // Add user message
        const userMessage: LlamaChatMessage = {
          role: 'user',
          content: message,
          timestamp: Date.now(),
        };
        setMessages((prev) => [...prev, userMessage]);

        // Get response
        const response = await client.chat(sessionId, message);
        setMessages((prev) => [...prev, response]);
        return response;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send message');
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [client, sessionId]
  );

  // End chat
  const endChat = useCallback(async (): Promise<void> => {
    if (sessionId) {
      try {
        await client.endChat(sessionId);
      } catch {
        // Ignore cleanup errors
      }
      setSessionId(null);
      setMessages([]);
    }
  }, [client, sessionId]);

  // Check availability on mount
  useEffect(() => {
    checkLlamaIndexAvailability().then(setIsAvailable);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (sessionId) {
        client.endChat(sessionId).catch(() => {});
      }
    };
  }, [client, sessionId]);

  return {
    isAvailable,
    isLoading,
    error,
    sessionId,
    messages,
    isSessionActive: sessionId !== null,
    startChat,
    sendMessage,
    endChat,
  };
}

// Export types
export type {
  IndexStatus,
  QueryConfig,
  QueryResponse,
  LlamaDocument,
  ChatEngineConfig,
  LlamaChatMessage,
};
