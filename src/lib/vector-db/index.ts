/**
 * Vector Database Module
 *
 * Provider-agnostic vector database abstraction for NCO Dashboard.
 * Supports multiple providers with a unified interface.
 */

// Types
export type {
  VectorDBProvider,
  VectorDocument,
  VectorSearchQuery,
  VectorSearchResult,
  VectorCollectionConfig,
  VectorCollectionStats,
  BatchOperationResult,
  MigrationProgress,
  IVectorDBClient,
  IEmbeddingProvider,
  VectorDBConfig,
  EmbeddingConfig,
} from './types';

import type { VectorDBProvider, IVectorDBClient } from './types';

// Base client
export { BaseVectorDBClient, InMemoryVectorDBClient } from './base-client';

// Migration
export {
  VectorDBMigrationManager,
  createMigrationManager,
  estimateMigrationTime,
  type MigrationOptions,
  type MigrationResult,
} from './migration';

// Default in-memory client for development
import { InMemoryVectorDBClient } from './base-client';

import { logger } from '../logger';
let defaultClient: InMemoryVectorDBClient | null = null;

/**
 * Get the default vector database client
 */
export function getDefaultVectorDBClient(): InMemoryVectorDBClient {
  if (!defaultClient) {
    defaultClient = new InMemoryVectorDBClient();
    defaultClient.connect();
  }
  return defaultClient;
}

/**
 * Create a vector database client for the specified provider
 *
 * Note: Actual provider implementations will be added as needed.
 * Currently only InMemoryVectorDBClient is implemented.
 */
export async function createVectorDBClient(
  provider: VectorDBProvider,
  _config?: Record<string, unknown>
): Promise<IVectorDBClient> {
  switch (provider) {
    case 'chroma':
      // TODO: Implement ChromaDB client
      logger.warn('ChromaDB client not implemented, using in-memory fallback');
      return getDefaultVectorDBClient();

    case 'qdrant':
      // TODO: Implement Qdrant client
      throw new Error('Qdrant client not yet implemented');

    case 'pinecone':
      // TODO: Implement Pinecone client
      throw new Error('Pinecone client not yet implemented');

    case 'weaviate':
      // TODO: Implement Weaviate client
      throw new Error('Weaviate client not yet implemented');

    case 'milvus':
      // TODO: Implement Milvus client
      throw new Error('Milvus client not yet implemented');

    case 'pgvector':
      // TODO: Implement pgvector client
      throw new Error('pgvector client not yet implemented');

    default:
      return getDefaultVectorDBClient();
  }
}

/**
 * Vector DB status for health checks
 */
export interface VectorDBStatus {
  provider: VectorDBProvider;
  connected: boolean;
  collections: number;
  totalDocuments: number;
}

/**
 * Get vector database status
 */
export async function getVectorDBStatus(client: IVectorDBClient): Promise<VectorDBStatus> {
  const collections = await client.listCollections();
  let totalDocuments = 0;

  for (const col of collections) {
    const stats = await client.getCollectionStats(col);
    if (stats) {
      totalDocuments += stats.documentCount;
    }
  }

  return {
    provider: client.provider,
    connected: client.isConnected(),
    collections: collections.length,
    totalDocuments,
  };
}
