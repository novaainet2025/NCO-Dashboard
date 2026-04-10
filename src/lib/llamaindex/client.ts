/**
 * LlamaIndex Client
 *
 * Client for interacting with LlamaIndex service (Python backend).
 * Provides document indexing and query engine capabilities.
 */

import type {
  LlamaDocument,
  IndexConfig,
  QueryConfig,
  QueryResponse,
  IndexStatus,
  ChatEngineConfig,
  LlamaChatMessage,
  ILlamaIndexClient,
} from './types';

// API URL - uses LangChain service or dedicated LlamaIndex service
const LLAMAINDEX_API_URL = import.meta.env.DEV
  ? '/api/llamaindex'
  : (import.meta.env.VITE_LLAMAINDEX_URL || 'http://localhost:6281');

/**
 * LlamaIndex HTTP Client
 */
export class LlamaIndexClient implements ILlamaIndexClient {
  private baseUrl: string;
  private chatSessions: Map<string, ChatEngineConfig> = new Map();

  constructor(baseUrl: string = LLAMAINDEX_API_URL) {
    this.baseUrl = baseUrl;
  }

  private async fetch<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`LlamaIndex API error: ${response.status} - ${error}`);
    }

    return response.json();
  }

  /**
   * Create a new index
   */
  async createIndex(config: IndexConfig): Promise<void> {
    await this.fetch('/indices', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  }

  /**
   * Delete an index
   */
  async deleteIndex(name: string): Promise<void> {
    await this.fetch(`/indices/${name}`, {
      method: 'DELETE',
    });
  }

  /**
   * List all indices
   */
  async listIndices(): Promise<IndexStatus[]> {
    return this.fetch<IndexStatus[]>('/indices');
  }

  /**
   * Get index status
   */
  async getIndexStatus(name: string): Promise<IndexStatus | null> {
    try {
      return await this.fetch<IndexStatus>(`/indices/${name}`);
    } catch {
      return null;
    }
  }

  /**
   * Add documents to an index
   */
  async addDocuments(indexName: string, documents: LlamaDocument[]): Promise<void> {
    await this.fetch(`/indices/${indexName}/documents`, {
      method: 'POST',
      body: JSON.stringify({ documents }),
    });
  }

  /**
   * Remove documents from an index
   */
  async removeDocuments(indexName: string, ids: string[]): Promise<void> {
    await this.fetch(`/indices/${indexName}/documents`, {
      method: 'DELETE',
      body: JSON.stringify({ ids }),
    });
  }

  /**
   * Query an index
   */
  async query(
    indexName: string,
    query: string,
    config: QueryConfig = { mode: 'simple' }
  ): Promise<QueryResponse> {
    return this.fetch<QueryResponse>(`/indices/${indexName}/query`, {
      method: 'POST',
      body: JSON.stringify({ query, ...config }),
    });
  }

  /**
   * Start a chat session
   */
  async startChat(config: ChatEngineConfig): Promise<string> {
    const result = await this.fetch<{ sessionId: string }>('/chat/start', {
      method: 'POST',
      body: JSON.stringify(config),
    });
    this.chatSessions.set(result.sessionId, config);
    return result.sessionId;
  }

  /**
   * Send chat message
   */
  async chat(sessionId: string, message: string): Promise<LlamaChatMessage> {
    return this.fetch<LlamaChatMessage>(`/chat/${sessionId}`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }

  /**
   * Get chat history
   */
  async getChatHistory(sessionId: string): Promise<LlamaChatMessage[]> {
    return this.fetch<LlamaChatMessage[]>(`/chat/${sessionId}/history`);
  }

  /**
   * End chat session
   */
  async endChat(sessionId: string): Promise<void> {
    await this.fetch(`/chat/${sessionId}`, {
      method: 'DELETE',
    });
    this.chatSessions.delete(sessionId);
  }
}

/**
 * Check if LlamaIndex service is available
 */
export async function checkLlamaIndexAvailability(): Promise<boolean> {
  try {
    const response = await fetch(`${LLAMAINDEX_API_URL}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

// Singleton client instance
let defaultClient: LlamaIndexClient | null = null;

/**
 * Get the default LlamaIndex client
 */
export function getLlamaIndexClient(): LlamaIndexClient {
  if (!defaultClient) {
    defaultClient = new LlamaIndexClient();
  }
  return defaultClient;
}

/**
 * Create a new LlamaIndex client with custom URL
 */
export function createLlamaIndexClient(baseUrl: string): LlamaIndexClient {
  return new LlamaIndexClient(baseUrl);
}
