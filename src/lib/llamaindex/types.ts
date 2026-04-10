/**
 * LlamaIndex Integration Types
 *
 * Types for LlamaIndex document indexing and query engine integration.
 */

/**
 * Document source type
 */
export type DocumentSource =
  | 'file'
  | 'url'
  | 'github'
  | 'notion'
  | 'confluence'
  | 'database'
  | 'custom';

/**
 * Document for indexing
 */
export interface LlamaDocument {
  /** Unique document ID */
  id: string;
  /** Document content */
  text: string;
  /** Document source */
  source: DocumentSource;
  /** Source URL or path */
  sourceUrl?: string;
  /** Document metadata */
  metadata: Record<string, unknown>;
  /** Extracted entities (if any) */
  entities?: string[];
  /** Keywords for quick search */
  keywords?: string[];
  /** Creation timestamp */
  createdAt: number;
}

/**
 * Index configuration
 */
export interface IndexConfig {
  /** Index name */
  name: string;
  /** Index type */
  type: 'vector' | 'keyword' | 'hybrid';
  /** Embedding model */
  embeddingModel?: string;
  /** Chunk size for splitting */
  chunkSize?: number;
  /** Chunk overlap */
  chunkOverlap?: number;
  /** Storage backend */
  storage?: 'memory' | 'file' | 'redis' | 'vector-db';
  /** Additional options */
  options?: Record<string, unknown>;
}

/**
 * Query configuration
 */
export interface QueryConfig {
  /** Query mode */
  mode: 'simple' | 'refine' | 'tree_summarize' | 'compact';
  /** Number of results */
  topK?: number;
  /** Similarity threshold */
  similarityThreshold?: number;
  /** Response mode */
  responseMode?: 'compact' | 'refine' | 'tree_summarize';
  /** Include source documents */
  includeSources?: boolean;
  /** Filter by metadata */
  filter?: Record<string, unknown>;
}

/**
 * Query response
 */
export interface QueryResponse {
  /** Response text */
  response: string;
  /** Source documents */
  sources: Array<{
    id: string;
    text: string;
    score: number;
    metadata: Record<string, unknown>;
  }>;
  /** Query time in ms */
  queryTimeMs: number;
  /** Tokens used */
  tokensUsed?: number;
}

/**
 * Index status
 */
export interface IndexStatus {
  /** Index name */
  name: string;
  /** Index type */
  type: string;
  /** Document count */
  documentCount: number;
  /** Node count (chunks) */
  nodeCount: number;
  /** Last updated */
  lastUpdated?: number;
  /** Storage size in bytes */
  sizeBytes?: number;
  /** Is ready for queries */
  ready: boolean;
}

/**
 * Ingestion job
 */
export interface IngestionJob {
  /** Job ID */
  id: string;
  /** Job status */
  status: 'pending' | 'processing' | 'completed' | 'failed';
  /** Index name */
  indexName: string;
  /** Documents to ingest */
  documentCount: number;
  /** Documents processed */
  documentsProcessed: number;
  /** Error message if failed */
  error?: string;
  /** Created at */
  createdAt: number;
  /** Completed at */
  completedAt?: number;
}

/**
 * Chat engine configuration
 */
export interface ChatEngineConfig {
  /** Index to use */
  indexName: string;
  /** System prompt */
  systemPrompt?: string;
  /** Chat mode */
  chatMode: 'condense_question' | 'context' | 'simple';
  /** Memory type */
  memoryType?: 'buffer' | 'summary' | 'token';
  /** Max memory messages */
  maxMemoryMessages?: number;
}

/**
 * Chat message
 */
export interface LlamaChatMessage {
  /** Message role */
  role: 'user' | 'assistant' | 'system';
  /** Message content */
  content: string;
  /** Timestamp */
  timestamp: number;
  /** Sources used (for assistant) */
  sources?: Array<{
    id: string;
    text: string;
    score: number;
  }>;
}

/**
 * LlamaIndex client interface
 */
export interface ILlamaIndexClient {
  /** Create a new index */
  createIndex(config: IndexConfig): Promise<void>;

  /** Delete an index */
  deleteIndex(name: string): Promise<void>;

  /** List all indices */
  listIndices(): Promise<IndexStatus[]>;

  /** Get index status */
  getIndexStatus(name: string): Promise<IndexStatus | null>;

  /** Add documents to an index */
  addDocuments(indexName: string, documents: LlamaDocument[]): Promise<void>;

  /** Remove documents from an index */
  removeDocuments(indexName: string, ids: string[]): Promise<void>;

  /** Query an index */
  query(indexName: string, query: string, config?: QueryConfig): Promise<QueryResponse>;

  /** Start a chat session */
  startChat(config: ChatEngineConfig): Promise<string>;

  /** Send chat message */
  chat(sessionId: string, message: string): Promise<LlamaChatMessage>;

  /** Get chat history */
  getChatHistory(sessionId: string): Promise<LlamaChatMessage[]>;

  /** End chat session */
  endChat(sessionId: string): Promise<void>;
}
