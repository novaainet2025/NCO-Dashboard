/**
import { Check, Delete, Import, Search, Store, Tags, User } from 'lucide-react';

 * Audit Log Storage System
 *
 * IndexedDB-based storage for audit logs with rotation and efficient querying
 * Part of TASK-P6-003 - Audit Log System
 *
 * @module log-storage
 */

import type { AuditLogEntry, AuditAction, AuditSeverity, AuditStorageHandler } from './audit-logger';

/**
 * Storage configuration
 */
export interface LogStorageConfig {
  dbName: string;
  dbVersion: number;
  storeName: string;
  maxAgeDays: number;
  maxEntries: number;
  maxSizeBytes: number;
  enableCompression: boolean;
}

/**
 * Default storage configuration
 */
const DEFAULT_CONFIG: LogStorageConfig = {
  dbName: 'nco-audit-logs',
  dbVersion: 1,
  storeName: 'audit_entries',
  maxAgeDays: 30,
  maxEntries: 100000,
  maxSizeBytes: 50 * 1024 * 1024, // 50 MB
  enableCompression: false,
};

/**
 * Query filter options
 */
export interface LogQueryFilter {
  startDate?: Date;
  endDate?: Date;
  actions?: AuditAction[];
  severities?: AuditSeverity[];
  userIds?: string[];
  resourcePaths?: string[];
  searchTerm?: string;
  tags?: string[];
  limit?: number;
  offset?: number;
}

/**
 * Query result with metadata
 */
export interface LogQueryResult {
  entries: AuditLogEntry[];
  total: number;
  hasMore: boolean;
}

/**
 * Storage statistics
 */
export interface StorageStats {
  totalEntries: number;
  totalSizeBytes: number;
  oldestEntry?: number;
  newestEntry?: number;
  entriesByAction: Record<string, number>;
  entriesBySeverity: Record<string, number>;
}

/**
 * IndexedDB-based audit log storage
 */
export class AuditLogStorage implements AuditStorageHandler {
  private config: LogStorageConfig;
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  constructor(config?: Partial<LogStorageConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Initialize IndexedDB connection
   */
  private async init(): Promise<void> {
    if (this.db) {
      return;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(this.config.dbName, this.config.dbVersion);

      request.onerror = () => {
        reject(new Error(`Failed to open IndexedDB: ${request.error?.message}`));
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object store if it doesn't exist
        if (!db.objectStoreNames.contains(this.config.storeName)) {
          const objectStore = db.createObjectStore(this.config.storeName, {
            keyPath: 'id',
          });

          // Create indexes for efficient querying
          objectStore.createIndex('timestamp', 'timestamp', { unique: false });
          objectStore.createIndex('action', 'action', { unique: false });
          objectStore.createIndex('severity', 'severity', { unique: false });
          objectStore.createIndex('userId', 'user.id', { unique: false });
          objectStore.createIndex('resourcePath', 'resource.path', { unique: false });
          objectStore.createIndex('sessionId', 'context.sessionId', { unique: false });
          objectStore.createIndex('success', 'success', { unique: false });

          // Compound indexes for common queries
          objectStore.createIndex('timestamp_action', ['timestamp', 'action'], { unique: false });
          objectStore.createIndex('timestamp_severity', ['timestamp', 'severity'], { unique: false });
        }
      };
    });

    return this.initPromise;
  }

  /**
   * Store audit log entries (implements AuditStorageHandler)
   */
  async store(entries: AuditLogEntry[]): Promise<void> {
    await this.init();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction([this.config.storeName], 'readwrite');
    const objectStore = transaction.objectStore(this.config.storeName);

    // Add all entries
    for (const entry of entries) {
      objectStore.add(entry);
    }

    // Wait for transaction to complete
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });

    // Check if rotation is needed
    await this.rotateIfNeeded();
  }

  /**
   * Query audit logs with filters
   */
  async query(filter: LogQueryFilter = {}): Promise<LogQueryResult> {
    await this.init();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction([this.config.storeName], 'readonly');
    const objectStore = transaction.objectStore(this.config.storeName);

    const limit = filter.limit || 100;
    const offset = filter.offset || 0;
    const entries: AuditLogEntry[] = [];
    let totalCount = 0;

    // Determine best index to use
    const index = this.selectBestIndex(filter);
    const range = this.buildIndexRange(filter, index);

    const cursorRequest = index
      ? objectStore.index(index).openCursor(range, 'prev')
      : objectStore.openCursor(null, 'prev');

    await new Promise<void>((resolve, reject) => {
      let skipped = 0;

      cursorRequest.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;

        if (cursor) {
          const entry = cursor.value as AuditLogEntry;

          // Apply filters
          if (this.matchesFilter(entry, filter)) {
            totalCount++;

            // Skip for pagination
            if (skipped < offset) {
              skipped++;
            } else if (entries.length < limit) {
              entries.push(entry);
            }
          }

          cursor.continue();
        } else {
          resolve();
        }
      };

      cursorRequest.onerror = () => reject(cursorRequest.error);
    });

    return {
      entries,
      total: totalCount,
      hasMore: totalCount > offset + limit,
    };
  }

  /**
   * Get a single log entry by ID
   */
  async getById(id: string): Promise<AuditLogEntry | null> {
    await this.init();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction([this.config.storeName], 'readonly');
    const objectStore = transaction.objectStore(this.config.storeName);

    return new Promise<AuditLogEntry | null>((resolve, reject) => {
      const request = objectStore.get(id);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Get storage statistics
   */
  async getStats(): Promise<StorageStats> {
    await this.init();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction([this.config.storeName], 'readonly');
    const objectStore = transaction.objectStore(this.config.storeName);

    const stats: StorageStats = {
      totalEntries: 0,
      totalSizeBytes: 0,
      entriesByAction: {},
      entriesBySeverity: {},
    };

    await new Promise<void>((resolve, reject) => {
      const request = objectStore.openCursor();

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;

        if (cursor) {
          const entry = cursor.value as AuditLogEntry;
          stats.totalEntries++;
          stats.totalSizeBytes += JSON.stringify(entry).length;

          // Track oldest and newest
          if (!stats.oldestEntry || entry.timestamp < stats.oldestEntry) {
            stats.oldestEntry = entry.timestamp;
          }
          if (!stats.newestEntry || entry.timestamp > stats.newestEntry) {
            stats.newestEntry = entry.timestamp;
          }

          // Count by action
          stats.entriesByAction[entry.action] = (stats.entriesByAction[entry.action] || 0) + 1;

          // Count by severity
          stats.entriesBySeverity[entry.severity] = (stats.entriesBySeverity[entry.severity] || 0) + 1;

          cursor.continue();
        } else {
          resolve();
        }
      };

      request.onerror = () => reject(request.error);
    });

    return stats;
  }

  /**
   * Delete logs older than retention period
   */
  async rotateIfNeeded(): Promise<number> {
    await this.init();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const stats = await this.getStats();
    let deletedCount = 0;

    // Check if rotation is needed
    const needsRotation =
      stats.totalEntries > this.config.maxEntries ||
      stats.totalSizeBytes > this.config.maxSizeBytes ||
      (stats.oldestEntry && Date.now() - stats.oldestEntry > this.config.maxAgeDays * 24 * 60 * 60 * 1000);

    if (!needsRotation) {
      return 0;
    }

    const cutoffDate = Date.now() - this.config.maxAgeDays * 24 * 60 * 60 * 1000;

    const transaction = this.db.transaction([this.config.storeName], 'readwrite');
    const objectStore = transaction.objectStore(this.config.storeName);
    const index = objectStore.index('timestamp');

    // Delete old entries
    await new Promise<void>((resolve, reject) => {
      const request = index.openCursor(IDBKeyRange.upperBound(cutoffDate));

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;

        if (cursor) {
          cursor.delete();
          deletedCount++;
          cursor.continue();
        } else {
          resolve();
        }
      };

      request.onerror = () => reject(request.error);
    });

    // If still over limits, delete oldest entries
    if (stats.totalEntries - deletedCount > this.config.maxEntries) {
      const entriesToDelete = stats.totalEntries - deletedCount - this.config.maxEntries;
      deletedCount += await this.deleteOldest(entriesToDelete);
    }

    return deletedCount;
  }

  /**
   * Delete oldest N entries
   */
  private async deleteOldest(count: number): Promise<number> {
    if (!this.db) {
      return 0;
    }

    const transaction = this.db.transaction([this.config.storeName], 'readwrite');
    const objectStore = transaction.objectStore(this.config.storeName);
    const index = objectStore.index('timestamp');

    let deletedCount = 0;

    await new Promise<void>((resolve, reject) => {
      const request = index.openCursor(null, 'next'); // Oldest first

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;

        if (cursor && deletedCount < count) {
          cursor.delete();
          deletedCount++;
          cursor.continue();
        } else {
          resolve();
        }
      };

      request.onerror = () => reject(request.error);
    });

    return deletedCount;
  }

  /**
   * Clear all logs (use with caution)
   */
  async clear(): Promise<void> {
    await this.init();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const transaction = this.db.transaction([this.config.storeName], 'readwrite');
    const objectStore = transaction.objectStore(this.config.storeName);

    await new Promise<void>((resolve, reject) => {
      const request = objectStore.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Flush (for interface compatibility)
   */
  async flush(): Promise<void> {
    // IndexedDB auto-commits, so nothing to flush
  }

  /**
   * Select best index for query
   */
  private selectBestIndex(filter: LogQueryFilter): string | null {
    if (filter.actions && filter.actions.length === 1) {
      return 'action';
    }
    if (filter.severities && filter.severities.length === 1) {
      return 'severity';
    }
    if (filter.userIds && filter.userIds.length === 1) {
      return 'userId';
    }
    if (filter.resourcePaths && filter.resourcePaths.length === 1) {
      return 'resourcePath';
    }
    return 'timestamp';
  }

  /**
   * Build index range for query
   */
  private buildIndexRange(filter: LogQueryFilter, indexName: string | null): IDBKeyRange | null {
    if (!indexName) {
      return null;
    }

    if (indexName === 'timestamp') {
      if (filter.startDate && filter.endDate) {
        return IDBKeyRange.bound(filter.startDate.getTime(), filter.endDate.getTime());
      } else if (filter.startDate) {
        return IDBKeyRange.lowerBound(filter.startDate.getTime());
      } else if (filter.endDate) {
        return IDBKeyRange.upperBound(filter.endDate.getTime());
      }
    }

    return null;
  }

  /**
   * Check if entry matches filter
   */
  private matchesFilter(entry: AuditLogEntry, filter: LogQueryFilter): boolean {
    // Date range
    if (filter.startDate && entry.timestamp < filter.startDate.getTime()) {
      return false;
    }
    if (filter.endDate && entry.timestamp > filter.endDate.getTime()) {
      return false;
    }

    // Actions
    if (filter.actions && filter.actions.length > 0) {
      if (!filter.actions.includes(entry.action)) {
        return false;
      }
    }

    // Severities
    if (filter.severities && filter.severities.length > 0) {
      if (!filter.severities.includes(entry.severity)) {
        return false;
      }
    }

    // User IDs
    if (filter.userIds && filter.userIds.length > 0) {
      if (!filter.userIds.includes(entry.user.id)) {
        return false;
      }
    }

    // Resource paths
    if (filter.resourcePaths && filter.resourcePaths.length > 0 && entry.resource?.path) {
      if (!filter.resourcePaths.some(path => entry.resource!.path!.includes(path))) {
        return false;
      }
    }

    // Tags
    if (filter.tags && filter.tags.length > 0 && entry.tags) {
      if (!filter.tags.some(tag => entry.tags!.includes(tag))) {
        return false;
      }
    }

    // Search term
    if (filter.searchTerm) {
      const searchLower = filter.searchTerm.toLowerCase();
      const searchableText = [
        entry.message,
        entry.resource?.path,
        entry.resource?.name,
        entry.user.name,
        JSON.stringify(entry.details),
      ].join(' ').toLowerCase();

      if (!searchableText.includes(searchLower)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Export logs to JSON
   */
  async exportToJSON(filter: LogQueryFilter = {}): Promise<string> {
    const result = await this.query({ ...filter, limit: 999999 });
    return JSON.stringify(result.entries, null, 2);
  }

  /**
   * Import logs from JSON
   */
  async importFromJSON(json: string): Promise<number> {
    const entries = JSON.parse(json) as AuditLogEntry[];
    await this.store(entries);
    return entries.length;
  }

  /**
   * Close database connection
   */
  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.initPromise = null;
    }
  }
}

/**
 * Singleton instance
 */
let storageInstance: AuditLogStorage | null = null;

/**
 * Get or create storage instance
 */
export function getAuditLogStorage(config?: Partial<LogStorageConfig>): AuditLogStorage {
  if (!storageInstance) {
    storageInstance = new AuditLogStorage(config);
  }
  return storageInstance;
}

/**
 * Reset storage instance (mainly for testing)
 */
export function resetAuditLogStorage(): void {
  if (storageInstance) {
    storageInstance.close();
    storageInstance = null;
  }
}
