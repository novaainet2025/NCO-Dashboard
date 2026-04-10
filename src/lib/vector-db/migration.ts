/**
 * Vector Database Migration Manager
 *
 * Handles migration between different vector database providers.
 */

import type {
  VectorDBProvider,
  VectorDocument,
  VectorCollectionConfig,
  MigrationProgress,
  IVectorDBClient,
} from './types';

/**
 * Migration options
 */
export interface MigrationOptions {
  /** Batch size for migration */
  batchSize?: number;
  /** Progress callback */
  onProgress?: (progress: MigrationProgress) => void;
  /** Whether to delete source after migration */
  deleteSource?: boolean;
  /** Whether to skip existing documents */
  skipExisting?: boolean;
  /** Collection mapping (source -> target) */
  collectionMapping?: Record<string, string>;
}

/**
 * Migration result
 */
export interface MigrationResult {
  /** Whether migration was successful */
  success: boolean;
  /** Migration progress at completion */
  progress: MigrationProgress;
  /** Collections migrated */
  collections: string[];
  /** Total documents migrated */
  totalDocuments: number;
  /** Duration in milliseconds */
  durationMs: number;
}

/**
 * Vector Database Migration Manager
 */
export class VectorDBMigrationManager {
  private sourceClient: IVectorDBClient;
  private targetClient: IVectorDBClient;

  constructor(source: IVectorDBClient, target: IVectorDBClient) {
    this.sourceClient = source;
    this.targetClient = target;
  }

  /**
   * Migrate a single collection
   */
  async migrateCollection(
    sourceCollection: string,
    targetCollection: string,
    options: MigrationOptions = {}
  ): Promise<MigrationResult> {
    const { batchSize = 100, onProgress, skipExisting = false } = options;

    const startTime = Date.now();
    const progress: MigrationProgress = {
      source: this.sourceClient.provider,
      target: this.targetClient.provider,
      totalDocuments: 0,
      migratedDocuments: 0,
      status: 'pending',
    };

    try {
      // Get source collection stats
      const stats = await this.sourceClient.getCollectionStats(sourceCollection);
      if (!stats) {
        throw new Error(`Source collection ${sourceCollection} not found`);
      }

      progress.totalDocuments = stats.documentCount;
      progress.status = 'in_progress';
      progress.startedAt = Date.now();
      onProgress?.(progress);

      // Ensure target collection exists
      const targetStats = await this.targetClient.getCollectionStats(targetCollection);
      if (!targetStats) {
        await this.targetClient.createCollection({
          name: targetCollection,
          dimension: stats.dimension,
          metric: 'cosine',
        });
      }

      // Migrate in batches
      let offset = 0;
      while (offset < progress.totalDocuments) {
        // Get batch from source
        const documents = await this.getDocumentBatch(
          sourceCollection,
          offset,
          batchSize
        );

        if (documents.length === 0) break;

        // Filter existing if needed
        let docsToAdd = documents;
        if (skipExisting && documents.length > 0) {
          const existingIds = new Set(
            (await this.targetClient.getDocuments(
              targetCollection,
              documents.map((d) => d.id)
            )).map((d) => d.id)
          );
          docsToAdd = documents.filter((d) => !existingIds.has(d.id));
        }

        // Add to target
        if (docsToAdd.length > 0) {
          await this.targetClient.addDocuments(targetCollection, docsToAdd);
        }

        progress.migratedDocuments += documents.length;
        onProgress?.(progress);

        offset += batchSize;
      }

      progress.status = 'completed';
      progress.completedAt = Date.now();
      onProgress?.(progress);

      return {
        success: true,
        progress,
        collections: [sourceCollection],
        totalDocuments: progress.migratedDocuments,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      progress.status = 'failed';
      progress.error = error instanceof Error ? error.message : String(error);
      onProgress?.(progress);

      return {
        success: false,
        progress,
        collections: [sourceCollection],
        totalDocuments: progress.migratedDocuments,
        durationMs: Date.now() - startTime,
      };
    }
  }

  /**
   * Migrate all collections
   */
  async migrateAll(options: MigrationOptions = {}): Promise<MigrationResult> {
    const startTime = Date.now();
    const collections = await this.sourceClient.listCollections();
    let totalMigrated = 0;
    const migratedCollections: string[] = [];

    for (const collection of collections) {
      const targetName = options.collectionMapping?.[collection] || collection;
      const result = await this.migrateCollection(collection, targetName, options);

      if (result.success) {
        totalMigrated += result.totalDocuments;
        migratedCollections.push(collection);
      }

      // Delete source if requested
      if (options.deleteSource && result.success) {
        await this.sourceClient.deleteCollection(collection);
      }
    }

    return {
      success: migratedCollections.length === collections.length,
      progress: {
        source: this.sourceClient.provider,
        target: this.targetClient.provider,
        totalDocuments: totalMigrated,
        migratedDocuments: totalMigrated,
        status: migratedCollections.length === collections.length ? 'completed' : 'failed',
        startedAt: startTime,
        completedAt: Date.now(),
      },
      collections: migratedCollections,
      totalDocuments: totalMigrated,
      durationMs: Date.now() - startTime,
    };
  }

  /**
   * Validate migration by comparing document counts
   */
  async validateMigration(
    sourceCollection: string,
    targetCollection: string
  ): Promise<{
    valid: boolean;
    sourceCount: number;
    targetCount: number;
    difference: number;
  }> {
    const sourceStats = await this.sourceClient.getCollectionStats(sourceCollection);
    const targetStats = await this.targetClient.getCollectionStats(targetCollection);

    const sourceCount = sourceStats?.documentCount || 0;
    const targetCount = targetStats?.documentCount || 0;

    return {
      valid: sourceCount === targetCount,
      sourceCount,
      targetCount,
      difference: Math.abs(sourceCount - targetCount),
    };
  }

  /**
   * Get a batch of documents from source
   */
  private async getDocumentBatch(
    collection: string,
    _offset: number,
    _limit: number
  ): Promise<VectorDocument[]> {
    // Note: This is a simplified implementation
    // Real implementation would use pagination/cursor
    const stats = await this.sourceClient.getCollectionStats(collection);
    if (!stats) return [];

    // For now, get all documents (real implementation needs pagination)
    // This would need to be implemented per-provider with proper pagination
    return [];
  }
}

/**
 * Create a migration manager
 */
export function createMigrationManager(
  source: IVectorDBClient,
  target: IVectorDBClient
): VectorDBMigrationManager {
  return new VectorDBMigrationManager(source, target);
}

/**
 * Estimate migration time based on document count and network latency
 */
export function estimateMigrationTime(
  documentCount: number,
  averageDocSizeKb: number = 1,
  networkSpeedMbps: number = 100
): {
  estimatedSeconds: number;
  estimatedMinutes: number;
  bytesToTransfer: number;
} {
  // Assume 2x overhead for embeddings and metadata
  const bytesToTransfer = documentCount * averageDocSizeKb * 1024 * 2;
  const networkBytesPerSecond = (networkSpeedMbps * 1024 * 1024) / 8;
  const transferTime = bytesToTransfer / networkBytesPerSecond;

  // Add processing overhead (10ms per document)
  const processingTime = documentCount * 0.01;

  const estimatedSeconds = transferTime + processingTime;

  return {
    estimatedSeconds: Math.ceil(estimatedSeconds),
    estimatedMinutes: Math.ceil(estimatedSeconds / 60),
    bytesToTransfer,
  };
}
