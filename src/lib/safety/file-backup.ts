/**
import { Check, Delete, Hash, Import, List, Store } from 'lucide-react';

 * File Backup System
 * Handles individual file backups, restoration, and integrity verification
 */

import { openDB, DBSchema, IDBPDatabase } from 'idb';

interface FileBackup {
  id: string;
  filePath: string;
  originalContent: string;
  backupContent: string;
  timestamp: number;
  hash: string;
  size: number;
  metadata: {
    reason?: string;
    agent?: string;
    operation?: string;
  };
}

interface FileVersion {
  version: number;
  content: string;
  timestamp: number;
  hash: string;
}

interface BackupDB extends DBSchema {
  backups: {
    key: string;
    value: FileBackup;
    indexes: { 'by-path': string; 'by-timestamp': number };
  };
  versions: {
    key: string;
    value: {
      filePath: string;
      versions: FileVersion[];
    };
    indexes: { 'by-path': string };
  };
}

export class FileBackupManager {
  private db: IDBPDatabase<BackupDB> | null = null;
  private readonly dbName = 'nco-file-backups';
  private readonly dbVersion = 1;
  private readonly maxBackupsPerFile = 5;
  private readonly maxTotalBackups = 50;

  /**
   * Initialize the IndexedDB connection
   */
  async initialize(): Promise<void> {
    this.db = await openDB<BackupDB>(this.dbName, this.dbVersion, {
      upgrade(db) {
        // Create backups object store
        if (!db.objectStoreNames.contains('backups')) {
          const backupStore = db.createObjectStore('backups', {
            keyPath: 'id',
          });
          backupStore.createIndex('by-path', 'filePath');
          backupStore.createIndex('by-timestamp', 'timestamp');
        }

        // Create versions object store
        if (!db.objectStoreNames.contains('versions')) {
          const versionStore = db.createObjectStore('versions', {
            keyPath: 'filePath',
          });
          versionStore.createIndex('by-path', 'filePath');
        }
      },
    });
  }

  /**
   * Backup a single file
   */
  async backupFile(
    filePath: string,
    content: string,
    metadata?: FileBackup['metadata']
  ): Promise<string> {
    if (!this.db) await this.initialize();

    const id = this.generateBackupId(filePath);
    const timestamp = Date.now();
    const hash = await this.hashContent(content);
    const size = new Blob([content]).size;

    const backup: FileBackup = {
      id,
      filePath,
      originalContent: content,
      backupContent: content,
      timestamp,
      hash,
      size,
      metadata: metadata || {},
    };

    // Store backup
    await this.db!.put('backups', backup);

    // Update version history
    await this.addVersion(filePath, content, timestamp, hash);

    // Cleanup old backups
    await this.cleanupOldBackups(filePath);
    await this.cleanupTotalBackups();

    return id;
  }

  /**
   * Restore file from backup
   */
  async restoreFromBackup(backupId: string): Promise<string> {
    if (!this.db) await this.initialize();

    const backup = await this.db!.get('backups', backupId);
    if (!backup) {
      throw new Error('Backup not found');
    }

    // Verify backup integrity
    const isValid = await this.verifyBackupIntegrity(backupId);
    if (!isValid) {
      throw new Error('Backup integrity check failed');
    }

    return backup.backupContent;
  }

  /**
   * Get backup by ID
   */
  async getBackup(backupId: string): Promise<FileBackup | null> {
    if (!this.db) await this.initialize();

    return (await this.db!.get('backups', backupId)) || null;
  }

  /**
   * List backups for a file
   */
  async listBackupsForFile(filePath: string): Promise<FileBackup[]> {
    if (!this.db) await this.initialize();

    const backups = await this.db!.getAllFromIndex('backups', 'by-path', filePath);
    return backups.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * List all backups
   */
  async listAllBackups(): Promise<FileBackup[]> {
    if (!this.db) await this.initialize();

    const backups = await this.db!.getAll('backups');
    return backups.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Delete a backup
   */
  async deleteBackup(backupId: string): Promise<void> {
    if (!this.db) await this.initialize();

    await this.db!.delete('backups', backupId);
  }

  /**
   * Delete all backups for a file
   */
  async deleteBackupsForFile(filePath: string): Promise<void> {
    if (!this.db) await this.initialize();

    const backups = await this.listBackupsForFile(filePath);
    await Promise.all(backups.map((b) => this.deleteBackup(b.id)));
    await this.db!.delete('versions', filePath);
  }

  /**
   * Verify backup integrity
   */
  async verifyBackupIntegrity(backupId: string): Promise<boolean> {
    if (!this.db) await this.initialize();

    const backup = await this.db!.get('backups', backupId);
    if (!backup) return false;

    const currentHash = await this.hashContent(backup.backupContent);
    return currentHash === backup.hash;
  }

  /**
   * Verify all backups integrity
   */
  async verifyAllBackups(): Promise<{
    total: number;
    valid: number;
    invalid: string[];
  }> {
    if (!this.db) await this.initialize();

    const backups = await this.db!.getAll('backups');
    const results = await Promise.all(
      backups.map(async (backup) => ({
        id: backup.id,
        valid: await this.verifyBackupIntegrity(backup.id),
      }))
    );

    const invalid = results.filter((r) => !r.valid).map((r) => r.id);

    return {
      total: backups.length,
      valid: results.filter((r) => r.valid).length,
      invalid,
    };
  }

  /**
   * Get file version history
   */
  async getVersionHistory(filePath: string): Promise<FileVersion[]> {
    if (!this.db) await this.initialize();

    const versionData = await this.db!.get('versions', filePath);
    return versionData?.versions || [];
  }

  /**
   * Get specific version
   */
  async getVersion(
    filePath: string,
    version: number
  ): Promise<FileVersion | null> {
    const versions = await this.getVersionHistory(filePath);
    return versions.find((v) => v.version === version) || null;
  }

  /**
   * Restore to specific version
   */
  async restoreToVersion(filePath: string, version: number): Promise<string> {
    const versionData = await this.getVersion(filePath, version);
    if (!versionData) {
      throw new Error('Version not found');
    }

    return versionData.content;
  }

  /**
   * Compare two versions
   */
  async compareVersions(
    filePath: string,
    version1: number,
    version2: number
  ): Promise<{
    v1: FileVersion | null;
    v2: FileVersion | null;
    different: boolean;
  }> {
    const v1 = await this.getVersion(filePath, version1);
    const v2 = await this.getVersion(filePath, version2);

    return {
      v1,
      v2,
      different: v1?.hash !== v2?.hash,
    };
  }

  /**
   * Get latest backup for a file
   */
  async getLatestBackup(filePath: string): Promise<FileBackup | null> {
    const backups = await this.listBackupsForFile(filePath);
    return backups.length > 0 ? backups[0] : null;
  }

  /**
   * Check if file has backup
   */
  async hasBackup(filePath: string): Promise<boolean> {
    const backups = await this.listBackupsForFile(filePath);
    return backups.length > 0;
  }

  /**
   * Get backup statistics
   */
  async getStatistics(): Promise<{
    totalBackups: number;
    totalSize: number;
    fileCount: number;
    oldestBackup: number | null;
    newestBackup: number | null;
  }> {
    if (!this.db) await this.initialize();

    const backups = await this.db!.getAll('backups');
    const timestamps = backups.map((b) => b.timestamp);

    return {
      totalBackups: backups.length,
      totalSize: backups.reduce((sum, b) => sum + b.size, 0),
      fileCount: new Set(backups.map((b) => b.filePath)).size,
      oldestBackup: timestamps.length > 0 ? Math.min(...timestamps) : null,
      newestBackup: timestamps.length > 0 ? Math.max(...timestamps) : null,
    };
  }

  /**
   * Export backup to JSON
   */
  async exportBackup(backupId: string): Promise<string> {
    const backup = await this.getBackup(backupId);
    if (!backup) throw new Error('Backup not found');

    return JSON.stringify(backup, null, 2);
  }

  /**
   * Import backup from JSON
   */
  async importBackup(json: string): Promise<string> {
    const backup: FileBackup = JSON.parse(json);

    // Verify imported data
    const hash = await this.hashContent(backup.backupContent);
    if (hash !== backup.hash) {
      throw new Error('Imported backup integrity check failed');
    }

    // Create new backup with imported data
    return await this.backupFile(
      backup.filePath,
      backup.backupContent,
      backup.metadata
    );
  }

  /**
   * Clear all backups
   */
  async clearAll(): Promise<void> {
    if (!this.db) await this.initialize();

    await this.db!.clear('backups');
    await this.db!.clear('versions');
  }

  /**
   * Add version to history
   */
  private async addVersion(
    filePath: string,
    content: string,
    timestamp: number,
    hash: string
  ): Promise<void> {
    if (!this.db) return;

    let versionData = await this.db.get('versions', filePath);

    if (!versionData) {
      versionData = {
        filePath,
        versions: [],
      };
    }

    const version = versionData.versions.length + 1;
    versionData.versions.push({ version, content, timestamp, hash });

    // Keep only last N versions
    if (versionData.versions.length > this.maxBackupsPerFile) {
      versionData.versions = versionData.versions.slice(-this.maxBackupsPerFile);
      // Renumber versions
      versionData.versions = versionData.versions.map((v, idx) => ({
        ...v,
        version: idx + 1,
      }));
    }

    await this.db.put('versions', versionData);
  }

  /**
   * Generate backup ID
   */
  private generateBackupId(filePath: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    const pathHash = filePath.replace(/[^a-zA-Z0-9]/g, '_');
    return `backup_${pathHash}_${timestamp}_${random}`;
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
   * Cleanup old backups for a file
   */
  private async cleanupOldBackups(filePath: string): Promise<void> {
    const backups = await this.listBackupsForFile(filePath);

    if (backups.length > this.maxBackupsPerFile) {
      const toDelete = backups.slice(this.maxBackupsPerFile);
      await Promise.all(toDelete.map((b) => this.deleteBackup(b.id)));
    }
  }

  /**
   * Cleanup total backups across all files
   */
  private async cleanupTotalBackups(): Promise<void> {
    if (!this.db) return;

    const backups = await this.db.getAllFromIndex('backups', 'by-timestamp');

    if (backups.length > this.maxTotalBackups) {
      const sorted = backups.sort((a, b) => a.timestamp - b.timestamp);
      const toDelete = sorted.slice(0, backups.length - this.maxTotalBackups);
      await Promise.all(toDelete.map((b) => this.deleteBackup(b.id)));
    }
  }
}

// Singleton instance
export const fileBackupManager = new FileBackupManager();
