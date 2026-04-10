/**
import { Check } from 'lucide-react';

 * File Watcher - Browser-compatible file system change monitoring
 * Uses polling mechanism and event emitter pattern
 * Compatible with NCO backend file API
 */

import type { FileSystemEntry } from '../filesystem/file-api';
import { listDirectory } from '../filesystem/file-api';

/**
 * File change event types
 */
export type FileChangeType = 'added' | 'modified' | 'deleted';

/**
 * File change event
 */
export interface FileChangeEvent {
  type: FileChangeType;
  path: string;
  timestamp: number;
  entry?: FileSystemEntry;
}

/**
 * File watcher configuration
 */
export interface FileWatcherConfig {
  /** Root path to watch */
  rootPath: string;

  /** File extensions to watch (e.g., ['.ts', '.tsx', '.js', '.jsx']) */
  extensions?: string[];

  /** Patterns to ignore (e.g., ['node_modules', '.git', 'dist']) */
  ignorePatterns?: string[];

  /** Debounce delay in milliseconds (default: 300) */
  debounceDelay?: number;

  /** Polling interval in milliseconds (default: 2000) */
  pollingInterval?: number;

  /** Enable recursive watching (default: true) */
  recursive?: boolean;
}

/**
 * Event listener callback
 */
export type FileWatcherListener = (event: FileChangeEvent) => void;

/**
 * File state for change detection
 */
interface FileState {
  path: string;
  modified?: string;
  size?: number;
}

/**
 * Browser-compatible file watcher using polling
 */
export class FileWatcher {
  private config: Required<FileWatcherConfig>;
  private listeners: Set<FileWatcherListener> = new Set();
  private fileStates: Map<string, FileState> = new Map();
  private pollingTimer: number | null = null;
  private debounceTimers: Map<string, number> = new Map();
  private isWatching = false;

  constructor(config: FileWatcherConfig) {
    this.config = {
      extensions: config.extensions || ['.ts', '.tsx', '.js', '.jsx', '.json'],
      ignorePatterns: config.ignorePatterns || ['node_modules', '.git', 'dist', 'build', '.next', 'coverage'],
      debounceDelay: config.debounceDelay ?? 300,
      pollingInterval: config.pollingInterval ?? 2000,
      recursive: config.recursive ?? true,
      rootPath: config.rootPath,
    };
  }

  /**
   * Start watching for file changes
   */
  async start(): Promise<void> {
    if (this.isWatching) {
      return;
    }

    this.isWatching = true;

    // Initial scan to populate file states
    await this.scanDirectory(this.config.rootPath);

    // Start polling
    this.pollingTimer = window.setInterval(() => {
      this.poll().catch(err => {
        // [REMOVED] console.error('File watcher polling error:', err);
      });
    }, this.config.pollingInterval);
  }

  /**
   * Stop watching for file changes
   */
  stop(): void {
    if (!this.isWatching) {
      return;
    }

    this.isWatching = false;

    if (this.pollingTimer !== null) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }

    // Clear all debounce timers
    this.debounceTimers.forEach(timer => clearTimeout(timer));
    this.debounceTimers.clear();
  }

  /**
   * Add event listener
   */
  on(listener: FileWatcherListener): () => void {
    this.listeners.add(listener);

    // Return unsubscribe function
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Remove event listener
   */
  off(listener: FileWatcherListener): void {
    this.listeners.delete(listener);
  }

  /**
   * Emit event to all listeners
   */
  private emit(event: FileChangeEvent): void {
    // Debounce rapid changes for the same file
    const existingTimer = this.debounceTimers.get(event.path);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = window.setTimeout(() => {
      this.debounceTimers.delete(event.path);
      this.listeners.forEach(listener => {
        try {
          listener(event);
        } catch (err) {
          // [REMOVED] console.error('File watcher listener error:', err);
        }
      });
    }, this.config.debounceDelay);

    this.debounceTimers.set(event.path, timer);
  }

  /**
   * Poll for file changes
   */
  private async poll(): Promise<void> {
    if (!this.isWatching) {
      return;
    }

    const currentStates = new Map<string, FileState>();
    await this.scanDirectory(this.config.rootPath, currentStates);

    // Detect changes
    this.detectChanges(currentStates);

    // Update file states
    this.fileStates = currentStates;
  }

  /**
   * Recursively scan directory and populate file states
   */
  private async scanDirectory(
    path: string,
    states: Map<string, FileState> = new Map()
  ): Promise<void> {
    // Check if path should be ignored
    if (this.shouldIgnore(path)) {
      return;
    }

    const result = await listDirectory(path, false);

    if (!result.success) {
      // [REMOVED] console.error(`Failed to list directory ${path}:`, result.error);
      return;
    }

    for (const entry of result.data.entries) {
      const fullPath = entry.path;

      // Skip ignored paths
      if (this.shouldIgnore(fullPath)) {
        continue;
      }

      if (entry.type === 'file') {
        // Check if file matches extension filter
        if (this.matchesExtension(fullPath)) {
          states.set(fullPath, {
            path: fullPath,
            modified: entry.modified,
            size: entry.size,
          });
        }
      } else if (entry.type === 'directory' && this.config.recursive) {
        // Recursively scan subdirectory
        await this.scanDirectory(fullPath, states);
      }
    }
  }

  /**
   * Detect changes between old and new file states
   */
  private detectChanges(newStates: Map<string, FileState>): void {
    const now = Date.now();

    // Detect added and modified files
    newStates.forEach((newState, path) => {
      const oldState = this.fileStates.get(path);

      if (!oldState) {
        // File was added
        this.emit({
          type: 'added',
          path,
          timestamp: now,
        });
      } else if (
        newState.modified !== oldState.modified ||
        newState.size !== oldState.size
      ) {
        // File was modified
        this.emit({
          type: 'modified',
          path,
          timestamp: now,
        });
      }
    });

    // Detect deleted files
    this.fileStates.forEach((oldState, path) => {
      if (!newStates.has(path)) {
        // File was deleted
        this.emit({
          type: 'deleted',
          path,
          timestamp: now,
        });
      }
    });
  }

  /**
   * Check if path should be ignored
   */
  private shouldIgnore(path: string): boolean {
    return this.config.ignorePatterns.some(pattern => {
      // Convert glob-like pattern to simple check
      if (pattern.includes('*')) {
        const regex = new RegExp(
          pattern.replace(/\*/g, '.*').replace(/\?/g, '.')
        );
        return regex.test(path);
      }
      return path.includes(pattern);
    });
  }

  /**
   * Check if file matches extension filter
   */
  private matchesExtension(path: string): boolean {
    if (this.config.extensions.length === 0) {
      return true;
    }

    return this.config.extensions.some(ext => path.endsWith(ext));
  }

  /**
   * Get current watching status
   */
  isActive(): boolean {
    return this.isWatching;
  }

  /**
   * Get watched file count
   */
  getFileCount(): number {
    return this.fileStates.size;
  }

  /**
   * Get list of watched file paths
   */
  getWatchedFiles(): string[] {
    return Array.from(this.fileStates.keys());
  }
}

/**
 * Create a new file watcher instance
 */
export function createFileWatcher(config: FileWatcherConfig): FileWatcher {
  return new FileWatcher(config);
}
