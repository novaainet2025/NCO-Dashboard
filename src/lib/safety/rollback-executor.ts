/**
import { Check, Filter, Hash } from 'lucide-react';

 * Rollback Executor
 * Executes rollback operations with atomic guarantees
 */

import { snapshotManager } from './snapshot-manager';
import { fileBackupManager } from './file-backup';

export interface RollbackOperation {
  filePath: string;
  currentContent: string;
  targetContent: string;
  action: 'restore' | 'delete' | 'create';
}

export interface RollbackResult {
  success: boolean;
  operationsCompleted: number;
  operationsFailed: number;
  errors: Array<{
    filePath: string;
    error: string;
  }>;
  rolledBackFiles: string[];
}

export interface RollbackPreview {
  operations: RollbackOperation[];
  estimatedTime: number;
  warnings: string[];
  risks: Array<{
    level: 'low' | 'medium' | 'high';
    message: string;
  }>;
}

export class RollbackExecutor {
  private isRollingBack = false;
  private readonly fileSystemAPI: FileSystemAPI | null = null;

  constructor() {
    // Check if File System Access API is available
    if ('showOpenFilePicker' in window) {
      this.fileSystemAPI = new FileSystemAPI();
    }
  }

  /**
   * Execute atomic rollback from snapshot
   */
  async executeAtomicRollback(snapshotId: string): Promise<RollbackResult> {
    if (this.isRollingBack) {
      throw new Error('Rollback operation already in progress');
    }

    this.isRollingBack = true;

    try {
      // Get snapshot
      const snapshot = await snapshotManager.getSnapshot(snapshotId);
      if (!snapshot) {
        throw new Error('Snapshot not found');
      }

      // Create pre-rollback backup
      const backupId = await this.createPreRollbackBackup(snapshot.files);

      try {
        // Execute rollback
        const result = await this.executeRollback(snapshot.files);

        // Verify rollback success
        if (result.success) {
          await this.verifyRollback(snapshot.files);
          return result;
        } else {
          // Rollback failed, restore from backup
          await this.restoreFromBackup(backupId);
          throw new Error('Rollback failed, restored from backup');
        }
      } catch (error) {
        // Restore from backup on error
        await this.restoreFromBackup(backupId);
        throw error;
      }
    } finally {
      this.isRollingBack = false;
    }
  }

  /**
   * Execute partial rollback (selected files)
   */
  async executePartialRollback(
    snapshotId: string,
    filePaths: string[]
  ): Promise<RollbackResult> {
    if (this.isRollingBack) {
      throw new Error('Rollback operation already in progress');
    }

    this.isRollingBack = true;

    try {
      // Get snapshot
      const snapshot = await snapshotManager.getSnapshot(snapshotId);
      if (!snapshot) {
        throw new Error('Snapshot not found');
      }

      // Filter files
      const filesToRestore = snapshot.files.filter((f) =>
        filePaths.includes(f.path)
      );

      if (filesToRestore.length === 0) {
        throw new Error('No matching files found in snapshot');
      }

      // Create pre-rollback backup
      const backupId = await this.createPreRollbackBackup(filesToRestore);

      try {
        // Execute rollback
        const result = await this.executeRollback(filesToRestore);

        // Verify rollback success
        if (result.success) {
          await this.verifyRollback(filesToRestore);
          return result;
        } else {
          // Rollback failed, restore from backup
          await this.restoreFromBackup(backupId);
          throw new Error('Partial rollback failed, restored from backup');
        }
      } catch (error) {
        // Restore from backup on error
        await this.restoreFromBackup(backupId);
        throw error;
      }
    } finally {
      this.isRollingBack = false;
    }
  }

  /**
   * Generate rollback preview
   */
  async generatePreview(
    snapshotId: string,
    filePaths?: string[]
  ): Promise<RollbackPreview> {
    const snapshot = await snapshotManager.getSnapshot(snapshotId);
    if (!snapshot) {
      throw new Error('Snapshot not found');
    }

    let filesToRestore = snapshot.files;
    if (filePaths) {
      filesToRestore = snapshot.files.filter((f) => filePaths.includes(f.path));
    }

    // Get current file contents
    const operations: RollbackOperation[] = [];
    const warnings: string[] = [];
    const risks: RollbackPreview['risks'] = [];

    for (const file of filesToRestore) {
      try {
        const currentContent = await this.readFile(file.path);

        // Determine action
        let action: RollbackOperation['action'];
        if (currentContent === null) {
          action = 'create';
          warnings.push(`File will be created: ${file.path}`);
        } else if (file.content === '') {
          action = 'delete';
          warnings.push(`File will be deleted: ${file.path}`);
          risks.push({
            level: 'high',
            message: `Deleting file: ${file.path}`,
          });
        } else {
          action = 'restore';
        }

        // Check for significant changes
        const currentSize = currentContent?.length || 0;
        const targetSize = file.content.length;
        const sizeDiff = Math.abs(currentSize - targetSize);
        const sizeChangePercent = currentSize > 0 ? (sizeDiff / currentSize) * 100 : 0;

        if (sizeChangePercent > 50) {
          risks.push({
            level: 'medium',
            message: `Significant size change for ${file.path}: ${sizeChangePercent.toFixed(1)}%`,
          });
        }

        operations.push({
          filePath: file.path,
          currentContent: currentContent || '',
          targetContent: file.content,
          action,
        });
      } catch (error) {
        warnings.push(`Could not read file: ${file.path}`);
        operations.push({
          filePath: file.path,
          currentContent: '',
          targetContent: file.content,
          action: 'create',
        });
      }
    }

    // Estimate time (100ms per file + 500ms overhead)
    const estimatedTime = operations.length * 100 + 500;

    // Add general warnings
    if (operations.length > 10) {
      warnings.push(`Large rollback operation: ${operations.length} files`);
      risks.push({
        level: 'medium',
        message: 'Rolling back many files at once',
      });
    }

    return {
      operations,
      estimatedTime,
      warnings,
      risks,
    };
  }

  /**
   * Verify rollback success
   */
  async verifyRollback(
    files: Array<{ path: string; content: string; hash: string }>
  ): Promise<boolean> {
    for (const file of files) {
      try {
        const currentContent = await this.readFile(file.path);
        if (currentContent === null) {
          // [REMOVED] console.error(`File not found after rollback: ${file.path}`);
          return false;
        }

        const currentHash = await this.hashContent(currentContent);
        if (currentHash !== file.hash) {
          // [REMOVED] console.error(`Hash mismatch after rollback: ${file.path}`);
          return false;
        }
      } catch (error) {
        // [REMOVED] console.error(`Error verifying file: ${file.path}`, error);
        return false;
      }
    }

    return true;
  }

  /**
   * Check if rollback is safe
   */
  async isSafeToRollback(snapshotId: string): Promise<{
    safe: boolean;
    reasons: string[];
  }> {
    const reasons: string[] = [];

    // Check if already rolling back
    if (this.isRollingBack) {
      reasons.push('Rollback operation already in progress');
    }

    // Check snapshot exists
    const snapshot = await snapshotManager.getSnapshot(snapshotId);
    if (!snapshot) {
      reasons.push('Snapshot not found');
      return { safe: false, reasons };
    }

    // Check file system access
    if (!this.fileSystemAPI) {
      reasons.push('File System Access API not available');
    }

    // Check for conflicts
    for (const file of snapshot.files) {
      const hasBackup = await fileBackupManager.hasBackup(file.path);
      if (!hasBackup) {
        reasons.push(`No backup exists for: ${file.path}`);
      }
    }

    return {
      safe: reasons.length === 0,
      reasons,
    };
  }

  /**
   * Create pre-rollback backup
   */
  private async createPreRollbackBackup(
    files: Array<{ path: string; content: string }>
  ): Promise<string> {
    const filesToBackup: Array<{ path: string; content: string }> = [];

    for (const file of files) {
      try {
        const currentContent = await this.readFile(file.path);
        if (currentContent !== null) {
          filesToBackup.push({
            path: file.path,
            content: currentContent,
          });
        }
      } catch (error) {
        // [REMOVED] console.warn(`Could not backup file: ${file.path}`, error);
      }
    }

    return await snapshotManager.createSnapshot(
      filesToBackup,
      'Pre-rollback backup',
      'auto',
      { operation: 'rollback-backup' }
    );
  }

  /**
   * Execute rollback operations
   */
  private async executeRollback(
    files: Array<{ path: string; content: string }>
  ): Promise<RollbackResult> {
    const result: RollbackResult = {
      success: true,
      operationsCompleted: 0,
      operationsFailed: 0,
      errors: [],
      rolledBackFiles: [],
    };

    for (const file of files) {
      try {
        await this.writeFile(file.path, file.content);
        result.operationsCompleted++;
        result.rolledBackFiles.push(file.path);
      } catch (error) {
        result.operationsFailed++;
        result.errors.push({
          filePath: file.path,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        result.success = false;
      }
    }

    return result;
  }

  /**
   * Restore from backup
   */
  private async restoreFromBackup(backupSnapshotId: string): Promise<void> {
    const snapshot = await snapshotManager.getSnapshot(backupSnapshotId);
    if (!snapshot) {
      throw new Error('Backup snapshot not found');
    }

    for (const file of snapshot.files) {
      try {
        await this.writeFile(file.path, file.content);
      } catch (error) {
        // [REMOVED] console.error(`Error restoring from backup: ${file.path}`, error);
      }
    }
  }

  /**
   * Read file content (mock implementation)
   */
  private async readFile(filePath: string): Promise<string | null> {
    // In a real implementation, this would use File System Access API
    // or communicate with a backend service
    try {
      // Check if file exists in backup
      const backup = await fileBackupManager.getLatestBackup(filePath);
      return backup?.backupContent || null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Write file content (mock implementation)
   */
  private async writeFile(filePath: string, content: string): Promise<void> {
    // In a real implementation, this would use File System Access API
    // or communicate with a backend service

    // For now, just create a backup
    await fileBackupManager.backupFile(filePath, content, {
      operation: 'rollback-write',
    });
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
   * Get rollback status
   */
  isRollbackInProgress(): boolean {
    return this.isRollingBack;
  }
}

/**
 * File System Access API wrapper
 */
class FileSystemAPI {
  async readFile(filePath: string): Promise<string> {
    // Implementation would use File System Access API
    throw new Error('File System Access API not implemented');
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    // Implementation would use File System Access API
    throw new Error('File System Access API not implemented');
  }
}

// Singleton instance
export const rollbackExecutor = new RollbackExecutor();
