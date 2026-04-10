/**
 * useRAGContext - RAG Knowledge Base Context Hook
 *
 * Provides RAG (Retrieval Augmented Generation) context for chat messages.
 * Automatically searches the knowledge base and enhances prompts with relevant context.
 */

import { useState, useCallback } from 'react';

import { logger } from '@/lib/logger';
const API_BASE = '/api/llm-agent';

interface RAGSearchResult {
  content: string;
  source: string;
  relevance: number;
  metadata: Record<string, unknown>;
}

interface RAGSearchResponse {
  query: string;
  results: RAGSearchResult[];
  total_found: number;
  search_time_ms: number;
}

interface RAGContextOptions {
  enabled?: boolean;
  topK?: number;
  minRelevance?: number;
  maxContextLength?: number;
}

interface RAGContext {
  query: string;
  results: RAGSearchResult[];
  contextText: string;
  searchTime: number;
}

interface UseRAGContextReturn {
  // Search for context
  searchContext: (query: string) => Promise<RAGContext | null>;

  // Enhance a prompt with RAG context
  enhancePrompt: (prompt: string) => Promise<string>;

  // State
  isSearching: boolean;
  lastContext: RAGContext | null;
  error: string | null;

  // Configuration
  setOptions: (options: Partial<RAGContextOptions>) => void;
  options: RAGContextOptions;

  // Health check
  isAvailable: boolean;
  checkAvailability: () => Promise<boolean>;
}

const DEFAULT_OPTIONS: RAGContextOptions = {
  enabled: true,
  topK: 5,
  minRelevance: 0.4,
  maxContextLength: 3000, // Max characters for context
};

export function useRAGContext(initialOptions?: Partial<RAGContextOptions>): UseRAGContextReturn {
  const [options, setOptionsState] = useState<RAGContextOptions>({
    ...DEFAULT_OPTIONS,
    ...initialOptions,
  });
  const [isSearching, setIsSearching] = useState(false);
  const [lastContext, setLastContext] = useState<RAGContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);

  const setOptions = useCallback((newOptions: Partial<RAGContextOptions>) => {
    setOptionsState(prev => ({ ...prev, ...newOptions }));
  }, []);

  // Check if LLM Agent service is available
  const checkAvailability = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch(`${API_BASE}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000),
      });
      const data = await res.json();
      const available = data.status === 'healthy';
      setIsAvailable(available);
      return available;
    } catch {
      setIsAvailable(false);
      return false;
    }
  }, []);

  // Search for relevant context
  const searchContext = useCallback(async (query: string): Promise<RAGContext | null> => {
    if (!options.enabled || !query.trim()) {
      return null;
    }

    setIsSearching(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE}/api/knowledge/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          top_k: options.topK,
          min_relevance: options.minRelevance,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) {
        throw new Error(`Search failed: ${res.status}`);
      }

      const data: RAGSearchResponse = await res.json();

      // Build context text from results
      let contextText = '';
      let totalLength = 0;

      for (const result of data.results) {
        const snippet = `[Source: ${result.source}]\n${result.content}\n\n`;
        if (totalLength + snippet.length > (options.maxContextLength || 3000)) {
          break;
        }
        contextText += snippet;
        totalLength += snippet.length;
      }

      const context: RAGContext = {
        query,
        results: data.results,
        contextText: contextText.trim(),
        searchTime: data.search_time_ms,
      };

      setLastContext(context);
      setIsAvailable(true);
      return context;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'RAG search failed';
      setError(message);
      logger.warn('[useRAGContext] Search error:', message);

      // Check if service is down
      if (message.includes('fetch') || message.includes('network')) {
        setIsAvailable(false);
      }

      return null;
    } finally {
      setIsSearching(false);
    }
  }, [options]);

  // Enhance a prompt with RAG context
  const enhancePrompt = useCallback(async (prompt: string): Promise<string> => {
    if (!options.enabled) {
      return prompt;
    }

    const context = await searchContext(prompt);

    if (!context || !context.contextText) {
      return prompt;
    }

    // Create enhanced prompt with context
    const enhancedPrompt = `
[RAG Context - Relevant Information from Knowledge Base]
${context.contextText}

[User Query]
${prompt}

Note: Use the context above to provide accurate, informed responses. If the context doesn't directly answer the question, use it as background information.
`.trim();

    return enhancedPrompt;
  }, [options, searchContext]);

  return {
    searchContext,
    enhancePrompt,
    isSearching,
    lastContext,
    error,
    setOptions,
    options,
    isAvailable,
    checkAvailability,
  };
}

/**
 * Format RAG context for display in UI
 */
export function formatRAGContextForDisplay(context: RAGContext | null): string {
  if (!context || context.results.length === 0) {
    return '';
  }

  const lines = [
    `Found ${context.results.length} relevant sources (${context.searchTime}ms):`,
    ...context.results.map((r, i) =>
      `${i + 1}. ${r.source} (${(r.relevance * 100).toFixed(0)}% match)`
    ),
  ];

  return lines.join('\n');
}

/**
 * Check if a message should trigger RAG search
 */
export function shouldUseRAG(message: string): boolean {
  // Skip very short messages
  if (message.length < 10) return false;

  // Skip messages that are just greetings or confirmations
  const skipPatterns = [
    /^(hi|hello|hey|ok|okay|yes|no|thanks|thank you|bye|goodbye)/i,
    /^[!@#$%^&*()]+$/,
    /^[\d\s]+$/,
  ];

  for (const pattern of skipPatterns) {
    if (pattern.test(message.trim())) {
      return false;
    }
  }

  // Use RAG for questions or technical queries
  const triggerPatterns = [
    /\?$/,  // Questions
    /how (do|does|to|can|should)/i,
    /what (is|are|does|do)/i,
    /where (is|are|do|does|can)/i,
    /why (is|are|do|does|did)/i,
    /when (should|do|does|did|is|are)/i,
    /explain/i,
    /describe/i,
    /show me/i,
    /tell me/i,
    /(nco|dashboard|api|config|rule|kanban|plan|task)/i,
  ];

  for (const pattern of triggerPatterns) {
    if (pattern.test(message)) {
      return true;
    }
  }

  // Default: use RAG for messages longer than 30 chars
  return message.length > 30;
}

export default useRAGContext;
