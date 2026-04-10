/**
import { Check, File, Import, Save } from 'lucide-react';

 * URL Mapping Cache System
 * Stores and manages URL mappings for web downloader with smart cache invalidation
 * Prevents re-analysis of URLs during repeat downloads
 */

import type { ResourceType, DownloadOptions } from './types';

import { systemLogger } from '../logger';
/**
 * Represents a cached URL mapping
 */
export interface CachedUrlMapping {
  originalUrl: string;
  localPath: string;
  resourceType: ResourceType;
  fileSize: number;
  contentHash: string;
  lastModifiedRemote?: string;
  etag?: string;
  cacheTime: number; // Unix timestamp (ms)
  ttl: number; // Time to live in milliseconds
  metadata: {
    parentUrl?: string;
    depth: number;
    downloadOptions?: DownloadOptions;
    checksumValidated: boolean;
  };
}

/**
 * Cache statistics for monitoring
 */
export interface CacheStatistics {
  totalEntries: number;
  validEntries: number;
  invalidatedEntries: number;
  cacheHits: number;
  cacheMisses: number;
  cacheSize: number;
  oldestEntry?: number;
  newestEntry?: number;
}

/**
 * Cache invalidation policy
 */
export interface CacheInvalidationPolicy {
  globalTTL: number; // Default TTL in ms (24 hours = 86400000)
  resourceTypeTTL?: Record<ResourceType, number>;
  validateChecksum: boolean;
  validateRemoteHeaders: boolean;
  autoCleanupInterval: number; // Auto cleanup interval in ms
  maxCacheSize: number; // Max cache size in bytes
}

/**
 * URL Mapping Cache Manager
 * Provides persistent caching of URL mappings with invalidation logic
 */
export class URLMappingCache {
  private cache: Map<string, CachedUrlMapping> = new Map();
  private stats: CacheStatistics = {
    totalEntries: 0,
    validEntries: 0,
    invalidatedEntries: 0,
    cacheHits: 0,
    cacheMisses: 0,
    cacheSize: 0,
  };

  private policy: CacheInvalidationPolicy;
  private filePath: string;
  private cleanupTimer?: NodeJS.Timeout;
  private isDirty: boolean = false;

  constructor(filePath: string, policy?: Partial<CacheInvalidationPolicy>) {
    this.filePath = filePath;
    this.policy = {
      globalTTL: 24 * 60 * 60 * 1000, // 24 hours
      validateChecksum: true,
      validateRemoteHeaders: false, // Can be expensive
      autoCleanupInterval: 60 * 60 * 1000, // 1 hour
      maxCacheSize: 500 * 1024 * 1024, // 500 MB
      ...policy,
    };

    this.loadFromDisk();
    this.startAutoCleanup();
  }

  /**
   * Load cache from disk
   */
  private loadFromDisk(): void {
    try {
      const fs = require('fs');
      if (fs.existsSync(this.filePath)) {
        const data = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(data);

        if (parsed.version === 1 && Array.isArray(parsed.mappings)) {
          parsed.mappings.forEach((mapping: CachedUrlMapping) => {
            this.cache.set(mapping.originalUrl, mapping);
          });
          this.stats = parsed.stats || this.getStatistics();
        }
      }
    } catch (error) {
      systemLogger.warn('Failed to load URL mapping cache:', error);
      this.cache.clear();
    }
  }

  /**
   * Save cache to disk (JSON file)
   */
  async saveToDisk(): Promise<void> {
    if (!this.isDirty) return;

    try {
      const fs = require('fs').promises;
      const path = require('path');

      const cacheData = {
        version: 1,
        savedAt: new Date().toISOString(),
        stats: this.stats,
        mappings: Array.from(this.cache.values()),
      };

      // Ensure directory exists
      const dir = path.dirname(this.filePath);
      await fs.mkdir(dir, { recursive: true });

      // Write with atomic file operation
      const tempPath = `${this.filePath}.tmp`;
      await fs.writeFile(tempPath, JSON.stringify(cacheData, null, 2));

      // Atomic rename
      try {
        await fs.unlink(this.filePath);
      } catch {
        // File doesn't exist, skip
      }
      await fs.rename(tempPath, this.filePath);

      this.isDirty = false;
      systemLogger.debug('URL mapping cache saved successfully');
    } catch (error) {
      systemLogger.error('Failed to save URL mapping cache:', error);
    }
  }

  /**
   * Get cached mapping if valid
   */
  get(originalUrl: string): CachedUrlMapping | null {
    const mapping = this.cache.get(originalUrl);

    if (!mapping) {
      this.stats.cacheMisses++;
      return null;
    }

    // Check if cache entry is expired
    if (this.isExpired(mapping)) {
      this.cache.delete(originalUrl);
      this.stats.invalidatedEntries++;
      this.stats.cacheMisses++;
      this.isDirty = true;
      return null;
    }

    this.stats.cacheHits++;
    return mapping;
  }

  /**
   * Add or update mapping in cache
   */
  set(
    originalUrl: string,
    mapping: Omit<CachedUrlMapping, 'originalUrl' | 'cacheTime' | 'ttl'>
  ): CachedUrlMapping {
    const resourceType = mapping.resourceType || 'other';
    const ttl = this.policy.resourceTypeTTL?.[resourceType] || this.policy.globalTTL;

    const cachedMapping: CachedUrlMapping = {
      ...mapping,
      originalUrl,
      cacheTime: Date.now(),
      ttl,
    };

    this.cache.set(originalUrl, cachedMapping);
    this.stats.totalEntries++;
    this.isDirty = true;

    // Check cache size
    this.enforceMaxCacheSize();

    return cachedMapping;
  }

  /**
   * Check if mapping is expired
   */
  private isExpired(mapping: CachedUrlMapping): boolean {
    const age = Date.now() - mapping.cacheTime;
    return age > mapping.ttl;
  }

  /**
   * Invalidate single entry
   */
  invalidate(originalUrl: string): boolean {
    if (this.cache.has(originalUrl)) {
      this.cache.delete(originalUrl);
      this.stats.invalidatedEntries++;
      this.isDirty = true;
      return true;
    }
    return false;
  }

  /**
   * Invalidate entries by resource type
   */
  invalidateByResourceType(resourceType: ResourceType): number {
    let count = 0;
    const urlsToDelete: string[] = [];

    this.cache.forEach((mapping, url) => {
      if (mapping.resourceType === resourceType) {
        urlsToDelete.push(url);
        count++;
      }
    });

    urlsToDelete.forEach((url) => {
      this.cache.delete(url);
      this.stats.invalidatedEntries++;
    });

    if (count > 0) {
      this.isDirty = true;
    }

    return count;
  }

  /**
   * Invalidate entries older than specified age
   */
  invalidateOlderThan(ageMs: number): number {
    let count = 0;
    const threshold = Date.now() - ageMs;
    const urlsToDelete: string[] = [];

    this.cache.forEach((mapping, url) => {
      if (mapping.cacheTime < threshold) {
        urlsToDelete.push(url);
        count++;
      }
    });

    urlsToDelete.forEach((url) => {
      this.cache.delete(url);
      this.stats.invalidatedEntries++;
    });

    if (count > 0) {
      this.isDirty = true;
    }

    return count;
  }

  /**
   * Invalidate entries by parent URL
   */
  invalidateByParentUrl(parentUrl: string): number {
    let count = 0;
    const urlsToDelete: string[] = [];

    this.cache.forEach((mapping, url) => {
      if (mapping.metadata.parentUrl === parentUrl) {
        urlsToDelete.push(url);
        count++;
      }
    });

    urlsToDelete.forEach((url) => {
      this.cache.delete(url);
      this.stats.invalidatedEntries++;
    });

    if (count > 0) {
      this.isDirty = true;
    }

    return count;
  }

  /**
   * Clear all cache
   */
  clear(): void {
    this.cache.clear();
    this.stats = {
      totalEntries: 0,
      validEntries: 0,
      invalidatedEntries: 0,
      cacheHits: 0,
      cacheMisses: 0,
      cacheSize: 0,
    };
    this.isDirty = true;
  }

  /**
   * Get cache statistics
   */
  getStatistics(): CacheStatistics {
    const validEntries = Array.from(this.cache.values()).filter((m) => !this.isExpired(m)).length;

    let totalSize = 0;
    let oldestTime = Date.now();
    let newestTime = 0;

    this.cache.forEach((mapping) => {
      totalSize += mapping.fileSize;
      oldestTime = Math.min(oldestTime, mapping.cacheTime);
      newestTime = Math.max(newestTime, mapping.cacheTime);
    });

    return {
      totalEntries: this.cache.size,
      validEntries,
      invalidatedEntries: this.stats.invalidatedEntries,
      cacheHits: this.stats.cacheHits,
      cacheMisses: this.stats.cacheMisses,
      cacheSize: totalSize,
      oldestEntry: this.cache.size > 0 ? oldestTime : undefined,
      newestEntry: this.cache.size > 0 ? newestTime : undefined,
    };
  }

  /**
   * Get hit rate
   */
  getHitRate(): number {
    const total = this.stats.cacheHits + this.stats.cacheMisses;
    return total === 0 ? 0 : this.stats.cacheHits / total;
  }

  /**
   * Enforce max cache size by removing oldest entries
   */
  private enforceMaxCacheSize(): void {
    const stats = this.getStatistics();

    if (stats.cacheSize <= this.policy.maxCacheSize) {
      return;
    }

    // Sort by cache time (oldest first)
    const sorted = Array.from(this.cache.entries()).sort((a, b) => a[1].cacheTime - b[1].cacheTime);

    let currentSize = stats.cacheSize;
    const targetSize = this.policy.maxCacheSize * 0.8; // Remove until 80% of max

    for (const [url, mapping] of sorted) {
      if (currentSize <= targetSize) break;

      this.cache.delete(url);
      currentSize -= mapping.fileSize;
    }

    this.isDirty = true;
  }

  /**
   * Cleanup expired entries
   */
  cleanup(): number {
    let count = 0;
    const urlsToDelete: string[] = [];

    this.cache.forEach((mapping, url) => {
      if (this.isExpired(mapping)) {
        urlsToDelete.push(url);
        count++;
      }
    });

    urlsToDelete.forEach((url) => {
      this.cache.delete(url);
    });

    if (count > 0) {
      this.isDirty = true;
    }

    return count;
  }

  /**
   * Start automatic cleanup
   */
  private startAutoCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      const cleaned = this.cleanup();
      if (cleaned > 0) {
        systemLogger.debug(`URL cache: Cleaned up ${cleaned} expired entries`);
        this.saveToDisk().catch(e => systemLogger.error('URL cache save failed', e));
      }
    }, this.policy.autoCleanupInterval);
  }

  /**
   * Stop automatic cleanup
   */
  stopAutoCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
  }

  /**
   * Get all mappings for a domain
   */
  getByDomain(domain: string): CachedUrlMapping[] {
    const mappings: CachedUrlMapping[] = [];

    this.cache.forEach((mapping) => {
      try {
        const url = new URL(mapping.originalUrl);
        if (url.hostname.includes(domain) || domain.includes(url.hostname)) {
          if (!this.isExpired(mapping)) {
            mappings.push(mapping);
          }
        }
      } catch {
        // Invalid URL, skip
      }
    });

    return mappings;
  }

  /**
   * Export cache as JSON
   */
  export(): string {
    const mappings = Array.from(this.cache.values()).filter((m) => !this.isExpired(m));

    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        stats: this.getStatistics(),
        mappings,
      },
      null,
      2
    );
  }

  /**
   * Import cache from JSON
   */
  import(jsonData: string): number {
    try {
      const data = JSON.parse(jsonData);

      if (data.version !== 1 || !Array.isArray(data.mappings)) {
        throw new Error('Invalid cache format');
      }

      let imported = 0;
      data.mappings.forEach((mapping: CachedUrlMapping) => {
        if (!this.isExpired(mapping)) {
          this.cache.set(mapping.originalUrl, mapping);
          imported++;
        }
      });

      this.isDirty = true;
      return imported;
    } catch (error) {
      systemLogger.error('Failed to import URL cache:', error);
      return 0;
    }
  }

  /**
   * Validate cache integrity
   */
  validate(): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    this.cache.forEach((mapping, url) => {
      // Validate URL format
      try {
        new URL(mapping.originalUrl);
      } catch {
        errors.push(`Invalid URL format: ${url}`);
      }

      // Check for missing required fields
      if (!mapping.localPath) {
        errors.push(`Missing localPath for URL: ${url}`);
      }

      if (!mapping.contentHash) {
        warnings.push(`Missing contentHash for URL: ${url}`);
      }

      // Check for suspicious file paths
      if (mapping.localPath.includes('..')) {
        errors.push(`Suspicious path traversal in: ${url}`);
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Destructor - cleanup resources
   */
  async destroy(): Promise<void> {
    this.stopAutoCleanup();
    await this.saveToDisk();
  }
}

/**
 * Global cache instance factory
 */
let globalCache: URLMappingCache | null = null;

export function getGlobalURLMappingCache(
  filePath: string = '.nco-workspace/cache/url-mappings.json',
  policy?: Partial<CacheInvalidationPolicy>
): URLMappingCache {
  if (!globalCache) {
    globalCache = new URLMappingCache(filePath, policy);
  }
  return globalCache;
}

/**
 * Helper to calculate content hash for validation
 */
export async function calculateContentHash(
  filePath: string,
  algorithm: string = 'sha256'
): Promise<string> {
  const crypto = require('crypto');
  const fs = require('fs');

  return new Promise((resolve, reject) => {
    const hash = crypto.createHash(algorithm);
    const stream = fs.createReadStream(filePath);

    stream.on('error', reject);
    stream.on('data', (chunk: Buffer) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

/**
 * Helper to check if remote file has changed using ETag/Last-Modified
 */
export async function hasRemoteFileChanged(
  url: string,
  currentMapping: CachedUrlMapping
): Promise<boolean> {
  try {
    const response = await fetch(url, { method: 'HEAD' });

    if (!response.ok) return true;

    const remoteEtag = response.headers.get('etag');
    const remoteLastModified = response.headers.get('last-modified');

    // Check ETag first
    if (remoteEtag && currentMapping.etag) {
      return remoteEtag !== currentMapping.etag;
    }

    // Fallback to Last-Modified
    if (remoteLastModified && currentMapping.lastModifiedRemote) {
      return remoteLastModified !== currentMapping.lastModifiedRemote;
    }

    // If we only have one header, assume no change
    return false;
  } catch (error) {
    systemLogger.warn('Failed to check remote file:', error);
    return false; // Assume no change on error
  }
}
