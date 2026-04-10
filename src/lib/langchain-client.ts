/**
 * LangChain NCO Service Client
 *
 * TypeScript client for interacting with the LangChain Python service.
 * Provides RAG, memory management, and NCO tool access.
 */

// In development, use Vite proxy; in production, use direct URL
const LANGCHAIN_API_URL = import.meta.env.DEV
  ? '' // Use Vite proxy (proxied to /api/langchain)
  : (import.meta.env.VITE_LANGCHAIN_URL || 'http://localhost:6270');

const API_PREFIX = import.meta.env.DEV ? '/api/langchain' : '/api';

/**
 * Chat request payload
 */
export interface LangChainChatRequest {
  session_id: string;
  message: string;
  use_rag?: boolean;
  system_prompt?: string;
}

/**
 * Chat response payload
 */
export interface LangChainChatResponse {
  answer: string;
  sources: Array<{
    content: string;
    metadata: Record<string, unknown>;
    score: number;
  }>;
  session_id: string;
  rag_used: boolean;
}

/**
 * Session statistics
 */
export interface LangChainSessionStats {
  session_id: string;
  message_count: number;
  human_messages: number;
  ai_messages: number;
  has_context: boolean;
  ttl_seconds: number;
}

/**
 * Document for RAG ingestion
 */
export interface LangChainDocument {
  content: string;
  metadata?: Record<string, unknown>;
}

/**
 * Search result
 */
export interface LangChainSearchResult {
  content: string;
  metadata: Record<string, unknown>;
  score: number;
}

/**
 * NCO Tool definition
 */
export interface LangChainTool {
  name: string;
  description: string;
}

/**
 * Service health status
 */
export interface LangChainHealth {
  status: string;
  service: string;
  redis: string;
  nco_api: string;
}

/**
 * Check if LangChain service is available
 */
export async function checkLangChainAvailability(): Promise<boolean> {
  try {
    const response = await fetch(`${LANGCHAIN_API_URL}/langchain-health`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Get LangChain service health
 */
export async function getLangChainHealth(): Promise<LangChainHealth | null> {
  try {
    const response = await fetch(`${LANGCHAIN_API_URL}/langchain-health`);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Send a chat message with optional RAG enhancement
 */
export async function langchainChat(
  request: LangChainChatRequest
): Promise<LangChainChatResponse> {
  const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: request.session_id,
      message: request.message,
      use_rag: request.use_rag ?? true,
      system_prompt: request.system_prompt,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`LangChain chat failed: ${error}`);
  }

  return await response.json();
}

/**
 * Get session statistics
 */
export async function getLangChainSessionStats(
  sessionId: string
): Promise<LangChainSessionStats | null> {
  try {
    const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/session/${sessionId}`);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Get all messages in a session
 */
export async function getLangChainSessionMessages(
  sessionId: string
): Promise<Array<{ role: string; content: string }>> {
  try {
    const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/session/${sessionId}/messages`);
    if (!response.ok) return [];
    const data = await response.json();
    return data.messages || [];
  } catch {
    return [];
  }
}

/**
 * Get session summary
 */
export async function getLangChainSessionSummary(
  sessionId: string
): Promise<string | null> {
  try {
    const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/chat/${sessionId}/summary`);
    if (!response.ok) return null;
    const data = await response.json();
    return data.summary;
  } catch {
    return null;
  }
}

/**
 * Clear a session
 */
export async function clearLangChainSession(sessionId: string): Promise<boolean> {
  try {
    const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/session/${sessionId}`, {
      method: 'DELETE',
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * List all active sessions
 */
export async function listLangChainSessions(
  pattern: string = '*'
): Promise<string[]> {
  try {
    const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/sessions?pattern=${pattern}`);
    if (!response.ok) return [];
    const data = await response.json();
    return data.sessions || [];
  } catch {
    return [];
  }
}

/**
 * Add documents to the RAG vector store
 */
export async function addLangChainDocuments(
  documents: LangChainDocument[]
): Promise<number> {
  const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/documents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ documents }),
  });

  if (!response.ok) {
    throw new Error('Failed to add documents');
  }

  const data = await response.json();
  return data.added || 0;
}

/**
 * Search the RAG vector store
 */
export async function searchLangChain(
  query: string,
  k: number = 4,
  filter?: Record<string, unknown>
): Promise<LangChainSearchResult[]> {
  const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, k, filter }),
  });

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  return data.results || [];
}

/**
 * Get available NCO tools
 */
export async function getLangChainTools(): Promise<LangChainTool[]> {
  try {
    const response = await fetch(`${LANGCHAIN_API_URL}${API_PREFIX}/tools`);
    if (!response.ok) return [];
    const data = await response.json();
    return data.tools || [];
  } catch {
    return [];
  }
}

/**
 * LangChain client class for stateful operations
 */
export class LangChainClient {
  private sessionId: string;
  private useRag: boolean;
  private systemPrompt: string | null;

  constructor(sessionId: string, options?: { useRag?: boolean; systemPrompt?: string }) {
    this.sessionId = sessionId;
    this.useRag = options?.useRag ?? true;
    this.systemPrompt = options?.systemPrompt ?? null;
  }

  /**
   * Send a message and get a response
   */
  async chat(message: string): Promise<LangChainChatResponse> {
    return langchainChat({
      session_id: this.sessionId,
      message,
      use_rag: this.useRag,
      system_prompt: this.systemPrompt ?? undefined,
    });
  }

  /**
   * Get session statistics
   */
  async getStats(): Promise<LangChainSessionStats | null> {
    return getLangChainSessionStats(this.sessionId);
  }

  /**
   * Get all messages
   */
  async getMessages(): Promise<Array<{ role: string; content: string }>> {
    return getLangChainSessionMessages(this.sessionId);
  }

  /**
   * Get conversation summary
   */
  async getSummary(): Promise<string | null> {
    return getLangChainSessionSummary(this.sessionId);
  }

  /**
   * Clear the session
   */
  async clear(): Promise<boolean> {
    return clearLangChainSession(this.sessionId);
  }

  /**
   * Search RAG with session context
   */
  async search(query: string, k: number = 4): Promise<LangChainSearchResult[]> {
    return searchLangChain(query, k);
  }

  /**
   * Update RAG setting
   */
  setUseRag(useRag: boolean): void {
    this.useRag = useRag;
  }

  /**
   * Update system prompt
   */
  setSystemPrompt(prompt: string | null): void {
    this.systemPrompt = prompt;
  }
}

/**
 * Create a new LangChain client for a session
 */
export function createLangChainClient(
  sessionId: string,
  options?: { useRag?: boolean; systemPrompt?: string }
): LangChainClient {
  return new LangChainClient(sessionId, options);
}

// Export default instance for health checks
export default {
  checkAvailability: checkLangChainAvailability,
  getHealth: getLangChainHealth,
  chat: langchainChat,
  search: searchLangChain,
  getTools: getLangChainTools,
  createClient: createLangChainClient,
};
