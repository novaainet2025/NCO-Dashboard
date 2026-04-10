/**
import { Check, Delete, Hash, Import, List, Store } from 'lucide-react';

 * Snapshot Manager - Transaction Rollback System
 * Manages creation, storage, and lifecycle of file snapshots
 */

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import pako from 'pako';

interface SnapshotFile {
  path: string;
  content: string;
  hash: string;
  size: number;
  lastModified: number;
}

interface Snapshot {
  id: string;
  timestamp: number;
  description: string;
  files: SnapshotFile[];
  compressedSize: number;
  originalSize: number;
  operationType: 'manual' | 'auto' | 'pre-operation';
  metadata: {
    agent?: string;
    operation?: string;
    tags?: string[];
  };
}

interface SnapshotDB extends DBSchema {
  snapshots: {
    key: string;
    value: Snapshot;
    indexes: { 'by-timestamp': number; 'by-type': string };
  };
  'snapshot-data': {
    key: string;
    value: {
      id: string;
      compressedData: Uint8Array;
    };
  };
}

export class SnapshotManager {
  private db: IDBPDatabase<SnapshotDB> | null = null;
  private readonly maxSnapshots = 10;
  private readonly dbName = 'nco-snapshots';
  private readonly dbVersion = 1;

  /**
   * Initialize the IndexedDB connection
   */
  async initialize(): Promise<void> {
    this.db = await openDB<SnapshotDB>(this.dbName, this.dbVersion, {
      upgrade(db) {
        // Create snapshots object store
        if (!db.objectStoreNames.contains('snapshots')) {
          const snapshotStore = db.createObjectStore('snapshots', {
            keyPath: 'id',
          });
          snapshotStore.createIndex('by-timestamp', 'timestamp');
          snapshotStore.createIndex('by-type', 'operationType');
        }

        // Create snapshot data object store (for compressed content)
        if (!db.objectStoreNames.contains('snapshot-data')) {
          db.createObjectStore('snapshot-data', { keyPath: 'id' });
        }
      },
    });
  }

  /**
   * Create a new snapshot
   */
  async createSnapshot(
    files: Array<{ path: string; content: string }>,
    description: string,
    operationType: Snapshot['operationType'] = 'manual',
    metadata?: Snapshot['metadata']
  ): Promise<string> {
    if (!this.db) await this.initialize();

    const id = this.generateSnapshotId();
    const timestamp = Date.now();

    // Process files and calculate hashes
    const snapshotFiles: SnapshotFile[] = await Promise.all(
      files.map(async (file) => ({
        path: file.path,
        content: file.content,
        hash: await this.hashContent(file.content),
        size: new Blob([file.content]).size,
        lastModified: Date.now(),
      }))
    );

    // Calculate original size
    const originalSize = snapshotFiles.reduce((sum, f) => sum + f.size, 0);

    // Compress snapshot data
    const compressedData = await this.compressSnapshot(snapshotFiles);
    const compressedSize = compressedData.length;

    const snapshot: Snapshot = {
      id,
      timestamp,
      description,
      files: snapshotFiles.map((f) => ({
        ...f,
        content: '', // Don't store content in metadata
      })),
      compressedSize,
      originalSize,
      operationType,
      metadata: metadata || {},
    };

    // Store snapshot metadata
    await this.db!.put('snapshots', snapshot);

    // Store compressed data separately
    await this.db!.put('snapshot-data', { id, compressedData });

    // Cleanup old snapshots
    await this.cleanupOldSnapshots();

    return id;
  }

  /**
   * Get snapshot by ID
   */
  async getSnapshot(id: string): Promise<Snapshot | null> {
    if (!this.db) await this.initialize();

    const snapshot = await this.db!.get('snapshots', id);
    if (!snapshot) return null;

    // Load and decompress file contents
    const snapshotData = await this.db!.get('snapshot-data', id);
    if (!snapshotData) return null;

    const files = await this.decompressSnapshot(snapshotData.compressedData);

    return {
      ...snapshot,
      files,
    };
  }

  /**
   * List all snapshots (metadata only)
   */
  async listSnapshots(): Promise<Omit<Snapshot, 'files'>[]> {
    if (!this.db) await this.initialize();

    const snapshots = await this.db!.getAllFromIndex(
      'snapshots',
      'by-timestamp'
    );

    return snapshots.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Delete a snapshot
   */
  async deleteSnapshot(id: string): Promise<void> {
    if (!this.db) await this.initialize();

    await this.db!.delete('snapshots', id);
    await this.db!.delete('snapshot-data', id);
  }

  /**
   * Get snapshot count
   */
  async getSnapshotCount(): Promise<number> {
    if (!this.db) await this.initialize();

    return await this.db!.count('snapshots');
  }

  /**
   * Clear all snapshots
   */
  async clearAll(): Promise<void> {
    if (!this.db) await this.initialize();

    await this.db!.clear('snapshots');
    await this.db!.clear('snapshot-data');
  }

  /**
   * Get snapshots by type
   */
  async getSnapshotsByType(
    type: Snapshot['operationType']
  ): Promise<Omit<Snapshot, 'files'>[]> {
    if (!this.db) await this.initialize();

    const snapshots = await this.db!.getAllFromIndex(
      'snapshots',
      'by-type',
      type
    );

    return snapshots.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get total storage size
   */
  async getStorageSize(): Promise<{
    compressed: number;
    original: number;
    count: number;
  }> {
    if (!this.db) await this.initialize();

    const snapshots = await this.db!.getAll('snapshots');

    return {
      compressed: snapshots.reduce((sum, s) => sum + s.compressedSize, 0),
      original: snapshots.reduce((sum, s) => sum + s.originalSize, 0),
      count: snapshots.length,
    };
  }

  /**
   * Compress snapshot files
   */
  private async compressSnapshot(files: SnapshotFile[]): Promise<Uint8Array> {
    const json = JSON.stringify(files);
    const compressed = pako.gzip(json, { level: 9 });
    return compressed;
  }

  /**
   * Decompress snapshot files
   */
  private async decompressSnapshot(
    compressed: Uint8Array
  ): Promise<SnapshotFile[]> {
    const decompressed = pako.ungzip(compressed, { to: 'string' });
    return JSON.parse(decompressed);
  }

  /**
   * Generate unique snapshot ID
   */
  private generateSnapshotId(): string {
    return `snapshot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Hash content using SHA-256
   */
  private async hashContent(content: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Cleanup old snapshots (keep last N)
   */
  private async cleanupOldSnapshots(): Promise<void> {
    if (!this.db) return;

    const snapshots = await this.db.getAllFromIndex(
      'snapshots',
      'by-timestamp'
    );

    // Sort by timestamp descending
    const sorted = snapshots.sort((a, b) => b.timestamp - a.timestamp);

    // Delete snapshots beyond the limit
    if (sorted.length > this.maxSnapshots) {
      const toDelete = sorted.slice(this.maxSnapshots);
      await Promise.all(toDelete.map((s) => this.deleteSnapshot(s.id)));
    }
  }

  /**
   * Export snapshot to JSON
   */
  async exportSnapshot(id: string): Promise<string> {
    const snapshot = await this.getSnapshot(id);
    if (!snapshot) throw new Error('Snapshot not found');

    return JSON.stringify(snapshot, null, 2);
  }

  /**
   * Import snapshot from JSON
   */
  async importSnapshot(json: string): Promise<string> {
    const snapshot: Snapshot = JSON.parse(json);

    // Create new ID to avoid conflicts
    const newId = this.generateSnapshotId();
    snapshot.id = newId;

    const files = snapshot.files.map((f) => ({
      path: f.path,
      content: f.content,
    }));

    return await this.createSnapshot(
      files,
      `${snapshot.description} (imported)`,
      snapshot.operationType,
      snapshot.metadata
    );
  }

  /**
   * Compare two snapshots
   */
  async compareSnapshots(
    id1: string,
    id2: string
  ): Promise<{
    added: string[];
    removed: string[];
    modified: string[];
  }> {
    const snapshot1 = await this.getSnapshot(id1);
    const snapshot2 = await this.getSnapshot(id2);

    if (!snapshot1 || !snapshot2) {
      throw new Error('Snapshot not found');
    }

    const files1 = new Map(snapshot1.files.map((f) => [f.path, f.hash]));
    const files2 = new Map(snapshot2.files.map((f) => [f.path, f.hash]));

    const added: string[] = [];
    const removed: string[] = [];
    const modified: string[] = [];

    // Check for added and modified files
    for (const [path, hash] of files2) {
      if (!files1.has(path)) {
        added.push(path);
      } else if (files1.get(path) !== hash) {
        modified.push(path);
      }
    }

    // Check for removed files
    for (const path of files1.keys()) {
      if (!files2.has(path)) {
        removed.push(path);
      }
    }

    return { added, removed, modified };
  }
}

// Singleton instance
export const snapshotManager = new SnapshotManager();
