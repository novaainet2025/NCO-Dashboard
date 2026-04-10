/**
 * Vector Database Abstraction Types
 *
 * Provider-agnostic types for vector database operations.
 * Supports migration between different vector DB providers.
 */

/**
 * Supported vector database providers
 */
export type VectorDBProvider = 'chroma' | 'qdrant' | 'pinecone' | 'weaviate' | 'milvus' | 'pgvector';

/**
 * Vector document with embedding
 */
export interface VectorDocument {
  /** Unique document ID */
  id: string;
  /** Document content */
  content: string;
  /** Optional pre-computed embedding */
  embedding?: number[];
  /** Document metadata */
  metadata: Record<string, unknown>;
  /** Creation timestamp */
  createdAt?: number;
  /** Last updated timestamp */
  updatedAt?: number;
}

/**
 * Search query parameters
 */
export interface VectorSearchQuery {
  /** Search query text (will be embedded) */
  query?: string;
  /** Pre-computed query embedding */
  embedding?: number[];
  /** Number of results to return */
  k: number;
  /** Minimum similarity score (0-1) */
  minScore?: number;
  /** Metadata filter */
  filter?: Record<string, unknown>;
  /** Include embeddings in results */
  includeEmbeddings?: boolean;
  /** Include metadata in results */
  includeMetadata?: boolean;
}

/**
 * Search result with score
 */
export interface VectorSearchResult {
  /** Document */
  document: VectorDocument;
  /** Similarity score (0-1, higher is more similar) */
  score: number;
  /** Distance (lower is more similar, provider-dependent) */
  distance?: number;
}

/**
 * Collection/Index configuration
 */
export interface VectorCollectionConfig {
  /** Collection name */
  name: string;
  /** Embedding dimensions */
  dimension: number;
  /** Distance metric */
  metric: 'cosine' | 'euclidean' | 'dot';
  /** Provider-specific options */
  options?: Record<string, unknown>;
}

/**
 * Collection statistics
 */
export interface VectorCollectionStats {
  /** Collection name */
  name: string;
  /** Total documents */
  documentCount: number;
  /** Embedding dimensions */
  dimension: number;
  /** Storage size in bytes (if available) */
  sizeBytes?: number;
  /** Index status */
  indexed: boolean;
}

/**
 * Batch operation result
 */
export interface BatchOperationResult {
  /** Number of successful operations */
  successful: number;
  /** Number of failed operations */
  failed: number;
  /** Error messages for failed operations */
  errors: Array<{ id: string; error: string }>;
}

/**
 * Migration progress info
 */
export interface MigrationProgress {
  /** Source provider */
  source: VectorDBProvider;
  /** Target provider */
  target: VectorDBProvider;
  /** Total documents to migrate */
  totalDocuments: number;
  /** Documents migrated so far */
  migratedDocuments: number;
  /** Current status */
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  /** Error message if failed */
  error?: string;
  /** Start time */
  startedAt?: number;
  /** Completion time */
  completedAt?: number;
}

/**
 * Vector database client interface
 */
export interface IVectorDBClient {
  /** Provider name */
  readonly provider: VectorDBProvider;

  /** Initialize connection */
  connect(): Promise<void>;

  /** Close connection */
  disconnect(): Promise<void>;

  /** Check if connected */
  isConnected(): boolean;

  /** Create a collection */
  createCollection(config: VectorCollectionConfig): Promise<void>;

  /** Delete a collection */
  deleteCollection(name: string): Promise<void>;

  /** List all collections */
  listCollections(): Promise<string[]>;

  /** Get collection stats */
  getCollectionStats(name: string): Promise<VectorCollectionStats | null>;

  /** Add documents to a collection */
  addDocuments(
    collection: string,
    documents: VectorDocument[]
  ): Promise<BatchOperationResult>;

  /** Update documents in a collection */
  updateDocuments(
    collection: string,
    documents: VectorDocument[]
  ): Promise<BatchOperationResult>;

  /** Delete documents from a collection */
  deleteDocuments(collection: string, ids: string[]): Promise<BatchOperationResult>;

  /** Search for similar documents */
  search(collection: string, query: VectorSearchQuery): Promise<VectorSearchResult[]>;

  /** Get document by ID */
  getDocument(collection: string, id: string): Promise<VectorDocument | null>;

  /** Get multiple documents by IDs */
  getDocuments(collection: string, ids: string[]): Promise<VectorDocument[]>;

  /** Count documents (optionally with filter) */
  countDocuments(collection: string, filter?: Record<string, unknown>): Promise<number>;
}

/**
 * Embedding provider interface
 */
export interface IEmbeddingProvider {
  /** Provider name */
  readonly name: string;

  /** Embedding dimensions */
  readonly dimension: number;

  /** Generate embedding for text */
  embed(text: string): Promise<number[]>;

  /** Generate embeddings for multiple texts */
  embedBatch(texts: string[]): Promise<number[][]>;
}

/**
 * Vector DB factory configuration
 */
export interface VectorDBConfig {
  /** Provider to use */
  provider: VectorDBProvider;
  /** Connection URL */
  url: string;
  /** API key (if required) */
  apiKey?: string;
  /** Default collection name */
  defaultCollection?: string;
  /** Provider-specific options */
  options?: Record<string, unknown>;
}

/**
 * Embedding provider configuration
 */
export interface EmbeddingConfig {
  /** Provider: openai, google, ollama, local */
  provider: 'openai' | 'google' | 'ollama' | 'local';
  /** Model name */
  model: string;
  /** API key (if required) */
  apiKey?: string;
  /** Base URL (for self-hosted) */
  baseUrl?: string;
}
