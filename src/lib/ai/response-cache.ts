/**
import { Check, Delete, Save } from 'lucide-react';

 * Response Cache - Cache AI responses with LRU eviction
 *
 * Features:
 * - Cache AI responses by context hash
 * - LRU (Least Recently Used) eviction
 * - TTL (Time To Live) support
 * - IndexedDB for persistence
 * - Memory cache for fast access
 * - Automatic cleanup
 */

export interface CacheEntry<T = any> {
  key: string;
  value: T;
  timestamp: number;
  ttl: number;
  accessCount: number;
  lastAccessed: number;
  size: number; // estimated size in bytes
}

export interface CacheOptions {
  maxSize?: number; // max cache size in bytes
  maxEntries?: number; // max number of entries
  ttl?: number; // default TTL in milliseconds
  persistToDB?: boolean; // persist to IndexedDB
  dbName?: string;
  storeName?: string;
}

export interface CacheStats {
  hits: number;
  misses: number;
  totalSize: number;
  entryCount: number;
  hitRate: number;
  oldestEntry?: number;
  newestEntry?: number;
}

const DEFAULT_OPTIONS: Required<CacheOptions> = {
  maxSize: 50 * 1024 * 1024, // 50MB
  maxEntries: 1000,
  ttl: 3600000, // 1 hour
  persistToDB: true,
  dbName: 'nco-ai-cache',
  storeName: 'responses',
};

export class ResponseCache {
  private options: Required<CacheOptions>;
  private memoryCache: Map<string, CacheEntry>;
  private accessOrder: string[]; // LRU tracking
  private stats: CacheStats;
  private db: IDBDatabase | null = null;
  private dbReady: Promise<void>;
  private cleanupInterval: number | null = null;

  constructor(options: CacheOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.memoryCache = new Map();
    this.accessOrder = [];
    this.stats = {
      hits: 0,
      misses: 0,
      totalSize: 0,
      entryCount: 0,
      hitRate: 0,
    };

    // Initialize IndexedDB
    this.dbReady = this.options.persistToDB ? this.initDB() : Promise.resolve();

    // Start cleanup interval
    this.startCleanup();
  }

  /**
   * Initialize IndexedDB
   */
  private async initDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        // [REMOVED] console.warn('IndexedDB not available, using memory-only cache');
        resolve();
        return;
      }

      const request = indexedDB.open(this.options.dbName, 1);

      request.onerror = () => {
        // [REMOVED] console.error('Failed to open IndexedDB:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        this.loadFromDB();
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.options.storeName)) {
          const store = db.createObjectStore(this.options.storeName, { keyPath: 'key' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('lastAccessed', 'lastAccessed', { unique: false });
        }
      };
    });
  }

  /**
   * Load cache from IndexedDB
   */
  private async loadFromDB(): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.options.storeName], 'readonly');
      const store = transaction.objectStore(this.options.storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        const entries = request.result as CacheEntry[];
        const now = Date.now();

        for (const entry of entries) {
          // Skip expired entries
          if (now - entry.timestamp > entry.ttl) {
            continue;
          }

          this.memoryCache.set(entry.key, entry);
          this.accessOrder.push(entry.key);
          this.stats.totalSize += entry.size;
          this.stats.entryCount++;
        }

        resolve();
      };

      request.onerror = () => {
        // [REMOVED] console.error('Failed to load cache from IndexedDB:', request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Get value from cache
   */
  async get<T = any>(key: string): Promise<T | null> {
    await this.dbReady;

    const entry = this.memoryCache.get(key);

    if (!entry) {
      this.stats.misses++;
      this.updateHitRate();
      return null;
    }

    // Check if expired
    const now = Date.now();
    if (now - entry.timestamp > entry.ttl) {
      await this.delete(key);
      this.stats.misses++;
      this.updateHitRate();
      return null;
    }

    // Update access stats
    entry.accessCount++;
    entry.lastAccessed = now;

    // Update LRU order
    this.updateAccessOrder(key);

    this.stats.hits++;
    this.updateHitRate();

    return entry.value as T;
  }

  /**
   * Set value in cache
   */
  async set<T = any>(key: string, value: T, ttl?: number): Promise<void> {
    await this.dbReady;

    const now = Date.now();
    const size = this.estimateSize(value);
    const entryTTL = ttl ?? this.options.ttl;

    const entry: CacheEntry<T> = {
      key,
      value,
      timestamp: now,
      ttl: entryTTL,
      accessCount: 0,
      lastAccessed: now,
      size,
    };

    // Check if we need to evict
    if (this.memoryCache.has(key)) {
      const oldEntry = this.memoryCache.get(key)!;
      this.stats.totalSize -= oldEntry.size;
    } else {
      this.stats.entryCount++;
    }

    this.stats.totalSize += size;

    // Evict if necessary
    while (
      (this.stats.totalSize > this.options.maxSize ||
       this.stats.entryCount >= this.options.maxEntries) &&
      this.memoryCache.size > 0
    ) {
      await this.evictLRU();
    }

    // Add to cache
    this.memoryCache.set(key, entry);
    this.updateAccessOrder(key);

    // Persist to IndexedDB
    if (this.db) {
      await this.saveToDB(entry);
    }
  }

  /**
   * Delete from cache
   */
  async delete(key: string): Promise<boolean> {
    await this.dbReady;

    const entry = this.memoryCache.get(key);
    if (!entry) return false;

    this.memoryCache.delete(key);
    this.accessOrder = this.accessOrder.filter(k => k !== key);
    this.stats.totalSize -= entry.size;
    this.stats.entryCount--;

    // Delete from IndexedDB
    if (this.db) {
      await this.deleteFromDB(key);
    }

    return true;
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    await this.dbReady;

    this.memoryCache.clear();
    this.accessOrder = [];
    this.stats.totalSize = 0;
    this.stats.entryCount = 0;

    // Clear IndexedDB
    if (this.db) {
      await this.clearDB();
    }
  }

  /**
   * Has key in cache
   */
  async has(key: string): Promise<boolean> {
    await this.dbReady;

    const entry = this.memoryCache.get(key);
    if (!entry) return false;

    // Check if expired
    const now = Date.now();
    if (now - entry.timestamp > entry.ttl) {
      await this.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const entries = Array.from(this.memoryCache.values());

    return {
      ...this.stats,
      oldestEntry: entries.length > 0
        ? Math.min(...entries.map(e => e.timestamp))
        : undefined,
      newestEntry: entries.length > 0
        ? Math.max(...entries.map(e => e.timestamp))
        : undefined,
    };
  }

  /**
   * Evict least recently used entry
   */
  private async evictLRU(): Promise<void> {
    if (this.accessOrder.length === 0) return;

    const keyToEvict = this.accessOrder[0];
    await this.delete(keyToEvict);
  }

  /**
   * Update LRU access order
   */
  private updateAccessOrder(key: string): void {
    // Remove from current position
    this.accessOrder = this.accessOrder.filter(k => k !== key);
    // Add to end (most recently used)
    this.accessOrder.push(key);
  }

  /**
   * Update hit rate
   */
  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? this.stats.hits / total : 0;
  }

  /**
   * Estimate size of value in bytes
   */
  private estimateSize(value: any): number {
    const str = JSON.stringify(value);
    return new Blob([str]).size;
  }

  /**
   * Save entry to IndexedDB
   */
  private async saveToDB(entry: CacheEntry): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.options.storeName], 'readwrite');
      const store = transaction.objectStore(this.options.storeName);
      const request = store.put(entry);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete from IndexedDB
   */
  private async deleteFromDB(key: string): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.options.storeName], 'readwrite');
      const store = transaction.objectStore(this.options.storeName);
      const request = store.delete(key);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Clear IndexedDB
   */
  private async clearDB(): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.options.storeName], 'readwrite');
      const store = transaction.objectStore(this.options.storeName);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Start cleanup interval
   */
  private startCleanup(): void {
    // Clean up expired entries every 5 minutes
    this.cleanupInterval = window.setInterval(() => {
      this.cleanupExpired();
    }, 5 * 60 * 1000);
  }

  /**
   * Clean up expired entries
   */
  private async cleanupExpired(): Promise<void> {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [key, entry] of this.memoryCache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      await this.delete(key);
    }

    if (keysToDelete.length > 0) {
      // [REMOVED] console.log(`[ResponseCache] Cleaned up ${keysToDelete.length} expired entries`);
    }
  }

  /**
   * Stop cleanup interval
   */
  private stopCleanup(): void {
    if (this.cleanupInterval !== null) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Destroy cache and cleanup
   */
  async destroy(): Promise<void> {
    this.stopCleanup();
    await this.clear();

    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  /**
   * Get all keys in cache
   */
  keys(): string[] {
    return Array.from(this.memoryCache.keys());
  }

  /**
   * Get cache size in MB
   */
  getSizeMB(): number {
    return this.stats.totalSize / (1024 * 1024);
  }

  /**
   * Get entries sorted by access count (most accessed first)
   */
  getMostAccessed(limit: number = 10): Array<{ key: string; accessCount: number }> {
    const entries = Array.from(this.memoryCache.entries())
      .map(([key, entry]) => ({ key, accessCount: entry.accessCount }))
      .sort((a, b) => b.accessCount - a.accessCount)
      .slice(0, limit);

    return entries;
  }

  /**
   * Prune cache to target size
   */
  async prune(targetSizeMB: number): Promise<number> {
    const targetBytes = targetSizeMB * 1024 * 1024;
    let pruned = 0;

    while (this.stats.totalSize > targetBytes && this.accessOrder.length > 0) {
      await this.evictLRU();
      pruned++;
    }

    return pruned;
  }
}

/**
 * Create a singleton cache instance
 */
let defaultCache: ResponseCache | null = null;

export function getResponseCache(options?: CacheOptions): ResponseCache {
  if (!defaultCache) {
    defaultCache = new ResponseCache(options);
  }
  return defaultCache;
}

/**
 * Reset singleton cache
 */
export async function resetResponseCache(): Promise<void> {
  if (defaultCache) {
    await defaultCache.destroy();
    defaultCache = null;
  }
}
