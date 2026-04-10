/**
import { Check, Save } from 'lucide-react';

 * Embeddings Generator - Generate vector embeddings via NCO backend
 * Supports batch processing, caching, and offline fallback
 */

import type { Result } from '../types/result';
import { APIError } from '../types/result';
import type { CodeChunk } from './code-chunker';

/**
 * Embedding vector (array of numbers)
 */
export type EmbeddingVector = number[];

/**
 * Chunk with embedding
 */
export interface ChunkWithEmbedding {
  chunk: CodeChunk;
  embedding: EmbeddingVector;
  timestamp: number;
}

/**
 * Embedding generation request
 */
export interface EmbeddingRequest {
  text: string;
  model?: string;
  chunkId?: string;
}

/**
 * Embedding generation response
 */
export interface EmbeddingResponse {
  embedding: EmbeddingVector;
  model: string;
  tokens?: number;
}

/**
 * Batch embedding response
 */
export interface BatchEmbeddingResponse {
  embeddings: EmbeddingResponse[];
  model: string;
  totalTokens?: number;
}

/**
 * Embeddings configuration
 */
export interface EmbeddingsConfig {
  /** NCO backend API endpoint */
  apiEndpoint?: string;

  /** Embedding model to use */
  model?: string;

  /** Batch size for processing (default: 10) */
  batchSize?: number;

  /** Enable local caching (default: true) */
  enableCache?: boolean;

  /** Cache expiration in milliseconds (default: 7 days) */
  cacheExpiration?: number;

  /** Retry attempts on failure (default: 3) */
  retryAttempts?: number;

  /** Delay between retries in ms (default: 1000) */
  retryDelay?: number;
}

/**
 * Cache entry
 */
interface CacheEntry {
  embedding: EmbeddingVector;
  timestamp: number;
  model: string;
}

/**
 * Embeddings Generator class
 */
export class EmbeddingsGenerator {
  private config: Required<EmbeddingsConfig>;
  private cache: Map<string, CacheEntry> = new Map();
  private cacheKey = 'nco_embeddings_cache';

  constructor(config: EmbeddingsConfig = {}) {
    this.config = {
      apiEndpoint: config.apiEndpoint ?? '/api/embeddings',
      model: config.model ?? 'text-embedding-ada-002',
      batchSize: config.batchSize ?? 10,
      enableCache: config.enableCache ?? true,
      cacheExpiration: config.cacheExpiration ?? 7 * 24 * 60 * 60 * 1000, // 7 days
      retryAttempts: config.retryAttempts ?? 3,
      retryDelay: config.retryDelay ?? 1000,
    };

    // Load cache from localStorage
    if (this.config.enableCache) {
      this.loadCache();
    }
  }

  /**
   * Generate embedding for a single chunk
   */
  async generateEmbedding(chunk: CodeChunk): Promise<Result<ChunkWithEmbedding, APIError>> {
    // Check cache first
    if (this.config.enableCache) {
      const cached = this.getCachedEmbedding(chunk.id);
      if (cached) {
        return {
          success: true,
          data: {
            chunk,
            embedding: cached.embedding,
            timestamp: cached.timestamp,
          },
        };
      }
    }

    // Generate new embedding
    const result = await this.requestEmbedding(chunk.content);

    if (!result.success) {
      return result as Result<ChunkWithEmbedding, APIError>;
    }

    const chunkWithEmbedding: ChunkWithEmbedding = {
      chunk,
      embedding: result.data.embedding,
      timestamp: Date.now(),
    };

    // Cache the result
    if (this.config.enableCache) {
      this.cacheEmbedding(chunk.id, result.data.embedding, result.data.model);
    }

    return { success: true, data: chunkWithEmbedding };
  }

  /**
   * Generate embeddings for multiple chunks (batch processing)
   */
  async generateEmbeddingsBatch(
    chunks: CodeChunk[],
    onProgress?: (completed: number, total: number) => void
  ): Promise<Result<ChunkWithEmbedding[], APIError>> {
    const results: ChunkWithEmbedding[] = [];
    const errors: string[] = [];

    // Process in batches
    for (let i = 0; i < chunks.length; i += this.config.batchSize) {
      const batch = chunks.slice(i, i + this.config.batchSize);

      // Check cache for each chunk
      const uncachedChunks: CodeChunk[] = [];
      const uncachedIndices: number[] = [];

      for (let j = 0; j < batch.length; j++) {
        const chunk = batch[j];
        const cached = this.getCachedEmbedding(chunk.id);

        if (cached) {
          results.push({
            chunk,
            embedding: cached.embedding,
            timestamp: cached.timestamp,
          });
        } else {
          uncachedChunks.push(chunk);
          uncachedIndices.push(i + j);
        }
      }

      // Generate embeddings for uncached chunks
      if (uncachedChunks.length > 0) {
        const batchResult = await this.requestEmbeddingsBatch(
          uncachedChunks.map(c => c.content)
        );

        if (!batchResult.success) {
          errors.push(`Batch ${i / this.config.batchSize + 1} failed: ${batchResult.error.message}`);
          continue;
        }

        // Add results and cache
        for (let j = 0; j < uncachedChunks.length; j++) {
          const chunk = uncachedChunks[j];
          const embedding = batchResult.data.embeddings[j];

          const chunkWithEmbedding: ChunkWithEmbedding = {
            chunk,
            embedding: embedding.embedding,
            timestamp: Date.now(),
          };

          results.push(chunkWithEmbedding);

          // Cache the result
          if (this.config.enableCache) {
            this.cacheEmbedding(chunk.id, embedding.embedding, embedding.model);
          }
        }
      }

      // Report progress
      if (onProgress) {
        onProgress(Math.min(i + this.config.batchSize, chunks.length), chunks.length);
      }
    }

    if (errors.length > 0 && results.length === 0) {
      return {
        success: false,
        error: new APIError(`All batches failed: ${errors.join(', ')}`, 500),
      };
    }

    return { success: true, data: results };
  }

  /**
   * Request single embedding from API
   */
  private async requestEmbedding(text: string): Promise<Result<EmbeddingResponse, APIError>> {
    return this.retryOperation(async () => {
      try {
        const response = await fetch(this.config.apiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text,
            model: this.config.model,
          }),
        });

        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          return {
            success: false,
            error: new APIError(
              (error as { error?: string }).error || `HTTP ${response.status}`,
              response.status,
              error
            ),
          };
        }

        const data = await response.json();
        return { success: true, data };
      } catch (error) {
        return {
          success: false,
          error: new APIError(
            error instanceof Error ? error.message : String(error),
            0
          ),
        };
      }
    });
  }

  /**
   * Request batch embeddings from API
   */
  private async requestEmbeddingsBatch(
    texts: string[]
  ): Promise<Result<BatchEmbeddingResponse, APIError>> {
    return this.retryOperation(async () => {
      try {
        const response = await fetch(`${this.config.apiEndpoint}/batch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            texts,
            model: this.config.model,
          }),
        });

        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          return {
            success: false,
            error: new APIError(
              (error as { error?: string }).error || `HTTP ${response.status}`,
              response.status,
              error
            ),
          };
        }

        const data = await response.json();
        return { success: true, data };
      } catch (error) {
        return {
          success: false,
          error: new APIError(
            error instanceof Error ? error.message : String(error),
            0
          ),
        };
      }
    });
  }

  /**
   * Retry operation with exponential backoff
   */
  private async retryOperation<T>(
    operation: () => Promise<Result<T, APIError>>
  ): Promise<Result<T, APIError>> {
    let lastError: APIError | null = null;

    for (let attempt = 0; attempt < this.config.retryAttempts; attempt++) {
      const result = await operation();

      if (result.success) {
        return result;
      }

      lastError = result.error;

      // Don't retry client errors (4xx)
      if (lastError.isClientError()) {
        break;
      }

      // Wait before retry with exponential backoff
      if (attempt < this.config.retryAttempts - 1) {
        const delay = this.config.retryDelay * Math.pow(2, attempt);
        await this.sleep(delay);
      }
    }

    return {
      success: false,
      error: lastError || new APIError('Unknown error', 500),
    };
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get cached embedding
   */
  private getCachedEmbedding(chunkId: string): CacheEntry | null {
    const entry = this.cache.get(chunkId);

    if (!entry) {
      return null;
    }

    // Check if expired
    const age = Date.now() - entry.timestamp;
    if (age > this.config.cacheExpiration) {
      this.cache.delete(chunkId);
      return null;
    }

    return entry;
  }

  /**
   * Cache embedding
   */
  private cacheEmbedding(chunkId: string, embedding: EmbeddingVector, model: string): void {
    this.cache.set(chunkId, {
      embedding,
      timestamp: Date.now(),
      model,
    });

    // Persist to localStorage
    this.saveCache();
  }

  /**
   * Load cache from localStorage
   */
  private loadCache(): void {
    try {
      const cached = localStorage.getItem(this.cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        this.cache = new Map(Object.entries(parsed));
      }
    } catch (error) {
      // [REMOVED] console.error('Failed to load embeddings cache:', error);
      this.cache.clear();
    }
  }

  /**
   * Save cache to localStorage
   */
  private saveCache(): void {
    try {
      const serialized = JSON.stringify(Object.fromEntries(this.cache));
      localStorage.setItem(this.cacheKey, serialized);
    } catch (error) {
      // [REMOVED] console.error('Failed to save embeddings cache:', error);
    }
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
    try {
      localStorage.removeItem(this.cacheKey);
    } catch (error) {
      // [REMOVED] console.error('Failed to clear embeddings cache:', error);
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    size: number;
    models: string[];
    oldestEntry: number | null;
    newestEntry: number | null;
  } {
    let oldest: number | null = null;
    let newest: number | null = null;
    const models = new Set<string>();

    this.cache.forEach(entry => {
      models.add(entry.model);
      if (oldest === null || entry.timestamp < oldest) {
        oldest = entry.timestamp;
      }
      if (newest === null || entry.timestamp > newest) {
        newest = entry.timestamp;
      }
    });

    return {
      size: this.cache.size,
      models: Array.from(models),
      oldestEntry: oldest,
      newestEntry: newest,
    };
  }
}

/**
 * Create embeddings generator instance
 */
export function createEmbeddingsGenerator(config?: EmbeddingsConfig): EmbeddingsGenerator {
  return new EmbeddingsGenerator(config);
}

/**
 * Generate embedding for single chunk (convenience function)
 */
export async function generateEmbedding(
  chunk: CodeChunk,
  config?: EmbeddingsConfig
): Promise<Result<ChunkWithEmbedding, APIError>> {
  const generator = createEmbeddingsGenerator(config);
  return generator.generateEmbedding(chunk);
}

/**
 * Generate embeddings for multiple chunks (convenience function)
 */
export async function generateEmbeddingsBatch(
  chunks: CodeChunk[],
  config?: EmbeddingsConfig,
  onProgress?: (completed: number, total: number) => void
): Promise<Result<ChunkWithEmbedding[], APIError>> {
  const generator = createEmbeddingsGenerator(config);
  return generator.generateEmbeddingsBatch(chunks, onProgress);
}
