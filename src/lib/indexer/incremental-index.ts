/**
import { Check, File, Files, Import, Index, Map, Save } from 'lucide-react';

 * Incremental Index - Track file changes and maintain index state
 * Uses file hashing for change detection and persistent storage
 * Handles file additions, modifications, and deletions efficiently
 */

import type { Result } from '../types/result';
import { APIError } from '../types/result';
import type { ChunkWithEmbedding } from './embeddings';
import type { CodeChunk } from './code-chunker';
import { readFile } from '../filesystem/file-api';

/**
 * File hash entry for change detection
 */
export interface FileHashEntry {
  /** File path */
  path: string;

  /** Content hash (SHA-256) */
  hash: string;

  /** Last modified timestamp */
  modified: number;

  /** File size in bytes */
  size: number;

  /** Number of chunks for this file */
  chunkCount: number;
}

/**
 * Index state
 */
export interface IndexState {
  /** Version of index format */
  version: string;

  /** Last updated timestamp */
  lastUpdated: number;

  /** Map of file path to hash entry */
  files: Map<string, FileHashEntry>;

  /** Map of chunk ID to chunk with embedding */
  chunks: Map<string, ChunkWithEmbedding>;

  /** Total number of files indexed */
  totalFiles: number;

  /** Total number of chunks */
  totalChunks: number;

  /** Index metadata */
  metadata: {
    /** Root path being indexed */
    rootPath: string;

    /** Indexer configuration */
    config?: Record<string, unknown>;
  };
}

/**
 * Change detection result
 */
export interface ChangeDetectionResult {
  /** Files that were added */
  added: string[];

  /** Files that were modified */
  modified: string[];

  /** Files that were deleted */
  deleted: string[];

  /** Total changes detected */
  totalChanges: number;
}

/**
 * Incremental index configuration
 */
export interface IncrementalIndexConfig {
  /** Storage key for persistence (default: 'nco_code_index') */
  storageKey?: string;

  /** Enable persistence to localStorage (default: true) */
  enablePersistence?: boolean;

  /** Auto-save interval in milliseconds (default: 5000) */
  autoSaveInterval?: number;
}

/**
 * Incremental Index Manager
 */
export class IncrementalIndex {
  private config: Required<IncrementalIndexConfig>;
  private state: IndexState;
  private autoSaveTimer: number | null = null;
  private isDirty = false;

  constructor(rootPath: string, config: IncrementalIndexConfig = {}) {
    this.config = {
      storageKey: config.storageKey ?? 'nco_code_index',
      enablePersistence: config.enablePersistence ?? true,
      autoSaveInterval: config.autoSaveInterval ?? 5000,
    };

    // Initialize or load state
    this.state = this.loadState() || this.createInitialState(rootPath);

    // Start auto-save timer
    if (this.config.enablePersistence && this.config.autoSaveInterval > 0) {
      this.startAutoSave();
    }
  }

  /**
   * Create initial empty state
   */
  private createInitialState(rootPath: string): IndexState {
    return {
      version: '1.0.0',
      lastUpdated: Date.now(),
      files: new Map(),
      chunks: new Map(),
      totalFiles: 0,
      totalChunks: 0,
      metadata: {
        rootPath,
      },
    };
  }

  /**
   * Detect changes for a list of files
   */
  async detectChanges(files: string[]): Promise<Result<ChangeDetectionResult, APIError>> {
    try {
      const added: string[] = [];
      const modified: string[] = [];
      const deleted: string[] = [];

      // Check each file
      for (const filePath of files) {
        const result = await this.checkFileStatus(filePath);
        if (!result.success) {
          // [REMOVED] console.error(`Failed to check file ${filePath}:`, result.error);
          continue;
        }

        const status = result.data;
        if (status === 'added') {
          added.push(filePath);
        } else if (status === 'modified') {
          modified.push(filePath);
        }
      }

      // Check for deleted files
      const currentFilePaths = new Set(files);
      for (const indexedPath of this.state.files.keys()) {
        if (!currentFilePaths.has(indexedPath)) {
          deleted.push(indexedPath);
        }
      }

      return {
        success: true,
        data: {
          added,
          modified,
          deleted,
          totalChanges: added.length + modified.length + deleted.length,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: new APIError(
          `Change detection failed: ${error instanceof Error ? error.message : String(error)}`,
          500
        ),
      };
    }
  }

  /**
   * Check single file status
   */
  private async checkFileStatus(
    filePath: string
  ): Promise<Result<'unchanged' | 'added' | 'modified', APIError>> {
    const existingEntry = this.state.files.get(filePath);

    // Read file to get current hash
    const fileResult = await readFile(filePath);
    if (!fileResult.success) {
      return {
        success: false,
        error: fileResult.error,
      };
    }

    const currentHash = await this.computeHash(fileResult.data.content);
    const currentSize = fileResult.data.size;

    if (!existingEntry) {
      return { success: true, data: 'added' };
    }

    if (existingEntry.hash !== currentHash || existingEntry.size !== currentSize) {
      return { success: true, data: 'modified' };
    }

    return { success: true, data: 'unchanged' };
  }

  /**
   * Update index with new chunks
   */
  updateFile(filePath: string, chunks: ChunkWithEmbedding[]): void {
    // Remove old chunks for this file
    this.removeFileChunks(filePath);

    // Add new chunks
    for (const chunkWithEmbedding of chunks) {
      this.state.chunks.set(chunkWithEmbedding.chunk.id, chunkWithEmbedding);
    }

    // Update file hash entry (will be computed on next save)
    this.state.files.set(filePath, {
      path: filePath,
      hash: '', // Will be updated when file is read
      modified: Date.now(),
      size: 0, // Will be updated when file is read
      chunkCount: chunks.length,
    });

    this.state.totalChunks = this.state.chunks.size;
    this.state.totalFiles = this.state.files.size;
    this.state.lastUpdated = Date.now();

    this.markDirty();
  }

  /**
   * Update file hash entry after processing
   */
  async updateFileHash(filePath: string, content: string): Promise<void> {
    const hash = await this.computeHash(content);
    const entry = this.state.files.get(filePath);

    if (entry) {
      entry.hash = hash;
      entry.size = content.length;
      entry.modified = Date.now();
    }

    this.markDirty();
  }

  /**
   * Remove file from index
   */
  removeFile(filePath: string): void {
    this.removeFileChunks(filePath);
    this.state.files.delete(filePath);

    this.state.totalChunks = this.state.chunks.size;
    this.state.totalFiles = this.state.files.size;
    this.state.lastUpdated = Date.now();

    this.markDirty();
  }

  /**
   * Remove all chunks for a file
   */
  private removeFileChunks(filePath: string): void {
    const chunksToRemove: string[] = [];

    for (const [chunkId, chunkWithEmbedding] of this.state.chunks) {
      if (chunkWithEmbedding.chunk.filePath === filePath) {
        chunksToRemove.push(chunkId);
      }
    }

    for (const chunkId of chunksToRemove) {
      this.state.chunks.delete(chunkId);
    }
  }

  /**
   * Get chunks for a specific file
   */
  getFileChunks(filePath: string): ChunkWithEmbedding[] {
    const chunks: ChunkWithEmbedding[] = [];

    for (const chunkWithEmbedding of this.state.chunks.values()) {
      if (chunkWithEmbedding.chunk.filePath === filePath) {
        chunks.push(chunkWithEmbedding);
      }
    }

    return chunks;
  }

  /**
   * Get all chunks
   */
  getAllChunks(): ChunkWithEmbedding[] {
    return Array.from(this.state.chunks.values());
  }

  /**
   * Get chunk by ID
   */
  getChunk(chunkId: string): ChunkWithEmbedding | undefined {
    return this.state.chunks.get(chunkId);
  }

  /**
   * Get file hash entry
   */
  getFileEntry(filePath: string): FileHashEntry | undefined {
    return this.state.files.get(filePath);
  }

  /**
   * Get all indexed files
   */
  getIndexedFiles(): string[] {
    return Array.from(this.state.files.keys());
  }

  /**
   * Get index statistics
   */
  getStats(): {
    totalFiles: number;
    totalChunks: number;
    lastUpdated: number;
    averageChunksPerFile: number;
    indexSize: number;
  } {
    const averageChunksPerFile =
      this.state.totalFiles > 0 ? this.state.totalChunks / this.state.totalFiles : 0;

    // Estimate index size in bytes
    const stateJson = this.serializeState();
    const indexSize = new Blob([stateJson]).size;

    return {
      totalFiles: this.state.totalFiles,
      totalChunks: this.state.totalChunks,
      lastUpdated: this.state.lastUpdated,
      averageChunksPerFile: Math.round(averageChunksPerFile * 100) / 100,
      indexSize,
    };
  }

  /**
   * Clear entire index
   */
  clear(): void {
    this.state.files.clear();
    this.state.chunks.clear();
    this.state.totalFiles = 0;
    this.state.totalChunks = 0;
    this.state.lastUpdated = Date.now();

    this.markDirty();
    this.save();
  }

  /**
   * Compute SHA-256 hash of content
   */
  private async computeHash(content: string): Promise<string> {
    // Use Web Crypto API for hashing
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Mark state as dirty (needs saving)
   */
  private markDirty(): void {
    this.isDirty = true;
  }

  /**
   * Start auto-save timer
   */
  private startAutoSave(): void {
    if (this.autoSaveTimer !== null) {
      return;
    }

    this.autoSaveTimer = window.setInterval(() => {
      if (this.isDirty) {
        this.save();
      }
    }, this.config.autoSaveInterval);
  }

  /**
   * Stop auto-save timer
   */
  private stopAutoSave(): void {
    if (this.autoSaveTimer !== null) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
  }

  /**
   * Save state to localStorage
   */
  save(): void {
    if (!this.config.enablePersistence) {
      return;
    }

    try {
      const serialized = this.serializeState();
      localStorage.setItem(this.config.storageKey, serialized);
      this.isDirty = false;
    } catch (error) {
      // [REMOVED] console.error('Failed to save index state:', error);
    }
  }

  /**
   * Load state from localStorage
   */
  private loadState(): IndexState | null {
    if (!this.config.enablePersistence) {
      return null;
    }

    try {
      const stored = localStorage.getItem(this.config.storageKey);
      if (!stored) {
        return null;
      }

      const parsed = JSON.parse(stored);
      return {
        ...parsed,
        files: new Map(Object.entries(parsed.files || {})),
        chunks: new Map(Object.entries(parsed.chunks || {})),
      };
    } catch (error) {
      // [REMOVED] console.error('Failed to load index state:', error);
      return null;
    }
  }

  /**
   * Serialize state to JSON
   */
  private serializeState(): string {
    return JSON.stringify({
      ...this.state,
      files: Object.fromEntries(this.state.files),
      chunks: Object.fromEntries(this.state.chunks),
    });
  }

  /**
   * Export index to JSON
   */
  exportIndex(): string {
    return this.serializeState();
  }

  /**
   * Import index from JSON
   */
  importIndex(json: string): Result<void, APIError> {
    try {
      const parsed = JSON.parse(json);
      this.state = {
        ...parsed,
        files: new Map(Object.entries(parsed.files || {})),
        chunks: new Map(Object.entries(parsed.chunks || {})),
      };
      this.markDirty();
      this.save();

      return { success: true, data: undefined };
    } catch (error) {
      return {
        success: false,
        error: new APIError(
          `Failed to import index: ${error instanceof Error ? error.message : String(error)}`,
          400
        ),
      };
    }
  }

  /**
   * Cleanup and save on destroy
   */
  destroy(): void {
    this.stopAutoSave();
    if (this.isDirty) {
      this.save();
    }
  }
}

/**
 * Create incremental index instance
 */
export function createIncrementalIndex(
  rootPath: string,
  config?: IncrementalIndexConfig
): IncrementalIndex {
  return new IncrementalIndex(rootPath, config);
}
