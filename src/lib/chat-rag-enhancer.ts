import { logger } from './logger';
/**
 * Chat RAG Enhancer - Shared RAG Enhancement Utility
 *
 * Provides RAG context enhancement for all chat modes.
 * Used by: DiscussionChat, ParallelChat, ConsensusChat, DelegationChat
 */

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

interface RAGEnhanceOptions {
  topK?: number;
  minRelevance?: number;
  maxContextLength?: number;
}

const DEFAULT_OPTIONS: Required<RAGEnhanceOptions> = {
  topK: 5,
  minRelevance: 0.4,
  maxContextLength: 2000,
};

// Cache for availability check
let ragAvailable: boolean | null = null;
let lastAvailabilityCheck = 0;
const AVAILABILITY_CACHE_MS = 30000; // 30 seconds

/**
 * Check if RAG service is available
 */
export async function checkRAGAvailability(): Promise<boolean> {
  const now = Date.now();
  if (ragAvailable !== null && now - lastAvailabilityCheck < AVAILABILITY_CACHE_MS) {
    return ragAvailable;
  }

  try {
    const res = await fetch(`${API_BASE}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    });
    const data = await res.json();
    ragAvailable = data.status === 'healthy';
    lastAvailabilityCheck = now;
    return ragAvailable;
  } catch {
    ragAvailable = false;
    lastAvailabilityCheck = now;
    return false;
  }
}

/**
 * Search RAG knowledge base
 */
export async function searchRAGContext(
  query: string,
  options: RAGEnhanceOptions = {}
): Promise<RAGSearchResult[]> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  try {
    const res = await fetch(`${API_BASE}/api/knowledge/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        top_k: opts.topK,
        min_relevance: opts.minRelevance,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      logger.warn('[RAG] Search failed:', res.status);
      return [];
    }

    const data: RAGSearchResponse = await res.json();
    return data.results || [];
  } catch (error) {
    logger.warn('[RAG] Search error:', error);
    return [];
  }
}

/**
 * Build context text from RAG results
 */
function buildContextText(
  results: RAGSearchResult[],
  maxLength: number
): string {
  if (results.length === 0) return '';

  let contextText = '';
  let totalLength = 0;

  for (const result of results) {
    const snippet = `[Source: ${result.source}]\n${result.content}\n\n`;
    if (totalLength + snippet.length > maxLength) {
      break;
    }
    contextText += snippet;
    totalLength += snippet.length;
  }

  return contextText.trim();
}

/**
 * Determine if a message should trigger RAG enhancement
 */
export function shouldUseRAG(message: string): boolean {
  // Skip very short messages
  if (message.length < 10) return false;

  // Skip greetings and confirmations
  const skipPatterns = [
    /^(hi|hello|hey|ok|okay|yes|no|thanks|thank you|bye|goodbye|안녕|네|예|아니|감사)/i,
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
    /\?$/,
    /how (do|does|to|can|should)/i,
    /what (is|are|does|do)/i,
    /where (is|are|do|does|can)/i,
    /why (is|are|do|does|did)/i,
    /when (should|do|does|did|is|are)/i,
    /explain/i,
    /describe/i,
    /show me/i,
    /tell me/i,
    /(nco|dashboard|api|config|rule|kanban|plan|task|vibe|discussion|consensus)/i,
    /어떻게|무엇|왜|언제|어디/,
    /설명|알려|방법|기능/,
  ];

  for (const pattern of triggerPatterns) {
    if (pattern.test(message)) {
      return true;
    }
  }

  // Default: use RAG for messages longer than 30 chars
  return message.length > 30;
}

/**
 * Enhance a prompt with RAG context
 * @returns Enhanced prompt with context, or original if RAG not applicable
 */
export async function enhancePromptWithRAG(
  prompt: string,
  options: RAGEnhanceOptions = {}
): Promise<{ enhanced: string; ragUsed: boolean; sources: string[] }> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // Check if should use RAG
  if (!shouldUseRAG(prompt)) {
    return { enhanced: prompt, ragUsed: false, sources: [] };
  }

  // Check availability
  const available = await checkRAGAvailability();
  if (!available) {
    return { enhanced: prompt, ragUsed: false, sources: [] };
  }

  // Search for context
  const results = await searchRAGContext(prompt, opts);
  if (results.length === 0) {
    return { enhanced: prompt, ragUsed: false, sources: [] };
  }

  // Build context text
  const contextText = buildContextText(results, opts.maxContextLength);
  if (!contextText) {
    return { enhanced: prompt, ragUsed: false, sources: [] };
  }

  // Extract sources
  const sources = results.map(r => r.source);

  // Create enhanced prompt
  const enhanced = `[RAG Context - Knowledge Base]
${contextText}

[User Query]
${prompt}

Note: Use the context above for accurate responses. If context doesn't directly answer, use as background.`;

  return { enhanced, ragUsed: true, sources };
}

/**
 * Format RAG sources for display
 */
export function formatRAGSources(sources: string[]): string {
  if (sources.length === 0) return '';
  return `📚 RAG Sources: ${sources.slice(0, 3).join(', ')}${sources.length > 3 ? ` (+${sources.length - 3} more)` : ''}`;
}

/**
 * RAG status badge text
 */
export function getRAGStatusText(ragUsed: boolean, isSearching: boolean): string {
  if (isSearching) return 'RAG 검색 중...';
  if (ragUsed) return 'RAG 컨텍스트 적용됨';
  return '';
}

export default {
  checkRAGAvailability,
  searchRAGContext,
  shouldUseRAG,
  enhancePromptWithRAG,
  formatRAGSources,
  getRAGStatusText,
};
