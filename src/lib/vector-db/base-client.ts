/**
 * Base Vector Database Client
 *
 * Abstract base class with common functionality for all vector DB providers.
 */

import type {
  VectorDBProvider,
  VectorDocument,
  VectorSearchQuery,
  VectorSearchResult,
  VectorCollectionConfig,
  VectorCollectionStats,
  BatchOperationResult,
  IVectorDBClient,
  IEmbeddingProvider,
} from './types';

/**
 * Abstract base class for vector database clients
 */
export abstract class BaseVectorDBClient implements IVectorDBClient {
  abstract readonly provider: VectorDBProvider;

  protected _connected: boolean = false;
  protected embeddingProvider: IEmbeddingProvider | null = null;

  /**
   * Set the embedding provider for automatic embedding generation
   */
  setEmbeddingProvider(provider: IEmbeddingProvider): void {
    this.embeddingProvider = provider;
  }

  /**
   * Generate embedding for text if embedding provider is set
   */
  protected async generateEmbedding(text: string): Promise<number[] | undefined> {
    if (!this.embeddingProvider) return undefined;
    return this.embeddingProvider.embed(text);
  }

  /**
   * Generate embeddings for multiple texts
   */
  protected async generateEmbeddings(texts: string[]): Promise<number[][] | undefined> {
    if (!this.embeddingProvider) return undefined;
    return this.embeddingProvider.embedBatch(texts);
  }

  /**
   * Ensure documents have embeddings
   */
  protected async ensureEmbeddings(documents: VectorDocument[]): Promise<VectorDocument[]> {
    const needsEmbedding = documents.filter((d) => !d.embedding);
    if (needsEmbedding.length === 0) return documents;

    const embeddings = await this.generateEmbeddings(needsEmbedding.map((d) => d.content));
    if (!embeddings) {
      throw new Error('Embedding provider not configured and documents lack embeddings');
    }

    // Map embeddings back to documents
    let embIdx = 0;
    return documents.map((doc) => {
      if (!doc.embedding) {
        return { ...doc, embedding: embeddings[embIdx++] };
      }
      return doc;
    });
  }

  /**
   * Ensure query has embedding
   */
  protected async ensureQueryEmbedding(query: VectorSearchQuery): Promise<VectorSearchQuery> {
    if (query.embedding) return query;
    if (!query.query) {
      throw new Error('Query must have either query text or embedding');
    }

    const embedding = await this.generateEmbedding(query.query);
    if (!embedding) {
      throw new Error('Embedding provider not configured and query lacks embedding');
    }

    return { ...query, embedding };
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this._connected;
  }

  /**
   * Validate collection name
   */
  protected validateCollectionName(name: string): void {
    if (!name || typeof name !== 'string') {
      throw new Error('Collection name must be a non-empty string');
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
      throw new Error('Collection name can only contain alphanumeric characters, underscores, and hyphens');
    }
  }

  /**
   * Create batch operation result
   */
  protected createBatchResult(
    total: number,
    errors: Array<{ id: string; error: string }> = []
  ): BatchOperationResult {
    return {
      successful: total - errors.length,
      failed: errors.length,
      errors,
    };
  }

  // Abstract methods to be implemented by providers
  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract createCollection(config: VectorCollectionConfig): Promise<void>;
  abstract deleteCollection(name: string): Promise<void>;
  abstract listCollections(): Promise<string[]>;
  abstract getCollectionStats(name: string): Promise<VectorCollectionStats | null>;
  abstract addDocuments(collection: string, documents: VectorDocument[]): Promise<BatchOperationResult>;
  abstract updateDocuments(collection: string, documents: VectorDocument[]): Promise<BatchOperationResult>;
  abstract deleteDocuments(collection: string, ids: string[]): Promise<BatchOperationResult>;
  abstract search(collection: string, query: VectorSearchQuery): Promise<VectorSearchResult[]>;
  abstract getDocument(collection: string, id: string): Promise<VectorDocument | null>;
  abstract getDocuments(collection: string, ids: string[]): Promise<VectorDocument[]>;
  abstract countDocuments(collection: string, filter?: Record<string, unknown>): Promise<number>;
}

/**
 * In-memory vector database client for testing and development
 */
export class InMemoryVectorDBClient extends BaseVectorDBClient {
  readonly provider: VectorDBProvider = 'chroma'; // Simulates ChromaDB

  private collections: Map<string, {
    config: VectorCollectionConfig;
    documents: Map<string, VectorDocument>;
  }> = new Map();

  async connect(): Promise<void> {
    this._connected = true;
  }

  async disconnect(): Promise<void> {
    this._connected = false;
    this.collections.clear();
  }

  async createCollection(config: VectorCollectionConfig): Promise<void> {
    this.validateCollectionName(config.name);
    if (this.collections.has(config.name)) {
      throw new Error(`Collection ${config.name} already exists`);
    }
    this.collections.set(config.name, {
      config,
      documents: new Map(),
    });
  }

  async deleteCollection(name: string): Promise<void> {
    this.collections.delete(name);
  }

  async listCollections(): Promise<string[]> {
    return Array.from(this.collections.keys());
  }

  async getCollectionStats(name: string): Promise<VectorCollectionStats | null> {
    const col = this.collections.get(name);
    if (!col) return null;
    return {
      name,
      documentCount: col.documents.size,
      dimension: col.config.dimension,
      indexed: true,
    };
  }

  async addDocuments(collection: string, documents: VectorDocument[]): Promise<BatchOperationResult> {
    const col = this.collections.get(collection);
    if (!col) {
      throw new Error(`Collection ${collection} not found`);
    }

    const docsWithEmbeddings = await this.ensureEmbeddings(documents);
    const errors: Array<{ id: string; error: string }> = [];

    for (const doc of docsWithEmbeddings) {
      try {
        if (col.documents.has(doc.id)) {
          errors.push({ id: doc.id, error: 'Document already exists' });
        } else {
          col.documents.set(doc.id, { ...doc, createdAt: Date.now() });
        }
      } catch (e) {
        errors.push({ id: doc.id, error: String(e) });
      }
    }

    return this.createBatchResult(documents.length, errors);
  }

  async updateDocuments(collection: string, documents: VectorDocument[]): Promise<BatchOperationResult> {
    const col = this.collections.get(collection);
    if (!col) {
      throw new Error(`Collection ${collection} not found`);
    }

    const docsWithEmbeddings = await this.ensureEmbeddings(documents);
    const errors: Array<{ id: string; error: string }> = [];

    for (const doc of docsWithEmbeddings) {
      try {
        if (!col.documents.has(doc.id)) {
          errors.push({ id: doc.id, error: 'Document not found' });
        } else {
          const existing = col.documents.get(doc.id)!;
          col.documents.set(doc.id, { ...existing, ...doc, updatedAt: Date.now() });
        }
      } catch (e) {
        errors.push({ id: doc.id, error: String(e) });
      }
    }

    return this.createBatchResult(documents.length, errors);
  }

  async deleteDocuments(collection: string, ids: string[]): Promise<BatchOperationResult> {
    const col = this.collections.get(collection);
    if (!col) {
      throw new Error(`Collection ${collection} not found`);
    }

    const errors: Array<{ id: string; error: string }> = [];
    for (const id of ids) {
      if (!col.documents.delete(id)) {
        errors.push({ id, error: 'Document not found' });
      }
    }

    return this.createBatchResult(ids.length, errors);
  }

  async search(collection: string, query: VectorSearchQuery): Promise<VectorSearchResult[]> {
    const col = this.collections.get(collection);
    if (!col) {
      throw new Error(`Collection ${collection} not found`);
    }

    const queryWithEmbedding = await this.ensureQueryEmbedding(query);
    const queryEmbedding = queryWithEmbedding.embedding!;

    // Calculate similarities
    const results: VectorSearchResult[] = [];
    for (const doc of col.documents.values()) {
      if (!doc.embedding) continue;

      // Apply filter
      if (query.filter) {
        const matches = Object.entries(query.filter).every(
          ([key, value]) => doc.metadata[key] === value
        );
        if (!matches) continue;
      }

      // Calculate cosine similarity
      const score = this.cosineSimilarity(queryEmbedding, doc.embedding);
      if (query.minScore && score < query.minScore) continue;

      results.push({
        document: query.includeEmbeddings ? doc : { ...doc, embedding: undefined },
        score,
      });
    }

    // Sort by score descending and limit
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, query.k);
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  async getDocument(collection: string, id: string): Promise<VectorDocument | null> {
    const col = this.collections.get(collection);
    if (!col) return null;
    return col.documents.get(id) ?? null;
  }

  async getDocuments(collection: string, ids: string[]): Promise<VectorDocument[]> {
    const col = this.collections.get(collection);
    if (!col) return [];
    return ids
      .map((id) => col.documents.get(id))
      .filter((doc): doc is VectorDocument => doc !== undefined);
  }

  async countDocuments(collection: string, filter?: Record<string, unknown>): Promise<number> {
    const col = this.collections.get(collection);
    if (!col) return 0;

    if (!filter) return col.documents.size;

    let count = 0;
    for (const doc of col.documents.values()) {
      const matches = Object.entries(filter).every(
        ([key, value]) => doc.metadata[key] === value
      );
      if (matches) count++;
    }
    return count;
  }
}
