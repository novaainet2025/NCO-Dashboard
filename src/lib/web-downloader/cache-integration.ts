/**
import { Check, Import, Map, Save, Scan } from 'lucide-react';

 * Cache Integration for Web Downloader
 * Integrates URL mapping cache with download operations
 */

import type { DownloadedResource, DownloadOptions, ResourceType } from './types';
import {
  URLMappingCache,
  getGlobalURLMappingCache,
  calculateContentHash,
  hasRemoteFileChanged,
  type CachedUrlMapping,
} from './url-mapping-cache';

import { systemLogger } from '../logger';
/**
 * Integration options
 */
export interface CacheIntegrationOptions {
  enabled: boolean;
  validateChecksum: boolean;
  validateRemoteHeaders: boolean;
  cachePath?: string;
}

/**
 * Result of cache lookup
 */
export interface CacheLookupResult {
  found: boolean;
  valid: boolean;
  mapping?: CachedUrlMapping;
  reason?: string; // Why it's invalid
}

/**
 * Manager for cache integration with downloader
 */
export class DownloaderCacheIntegration {
  private cache: URLMappingCache;
  private options: CacheIntegrationOptions;

  constructor(options: Partial<CacheIntegrationOptions> = {}) {
    this.options = {
      enabled: true,
      validateChecksum: true,
      validateRemoteHeaders: false,
      cachePath: '.nco-workspace/cache/url-mappings.json',
      ...options,
    };

    this.cache = getGlobalURLMappingCache(this.options.cachePath, {
      validateChecksum: this.options.validateChecksum,
      validateRemoteHeaders: this.options.validateRemoteHeaders,
    });
  }

  /**
   * Check if resource is cached
   */
  async lookupResource(originalUrl: string, contentType?: string): Promise<CacheLookupResult> {
    if (!this.options.enabled) {
      return { found: false, valid: false, reason: 'Cache disabled' };
    }

    const mapping = this.cache.get(originalUrl);

    if (!mapping) {
      return { found: false, valid: false, reason: 'Not in cache' };
    }

    // Check if remote file has changed
    if (this.options.validateRemoteHeaders) {
      const changed = await hasRemoteFileChanged(originalUrl, mapping);
      if (changed) {
        this.cache.invalidate(originalUrl);
        return {
          found: true,
          valid: false,
          reason: 'Remote file modified',
          mapping,
        };
      }
    }

    return { found: true, valid: true, mapping };
  }

  /**
   * Cache a downloaded resource
   */
  async cacheResource(
    originalUrl: string,
    localPath: string,
    resourceType: ResourceType,
    parentUrl?: string,
    depth: number = 0,
    downloadOptions?: DownloadOptions
  ): Promise<CachedUrlMapping> {
    let fileSize = 0;
    let contentHash = '';

    try {
      const fs = require('fs');
      const stat = fs.statSync(localPath);
      fileSize = stat.size;

      if (this.options.validateChecksum) {
        contentHash = await calculateContentHash(localPath);
      }
    } catch (error) {
      systemLogger.warn(`Failed to calculate file properties for ${localPath}:`, error);
    }

    return this.cache.set(originalUrl, {
      localPath,
      resourceType,
      fileSize,
      contentHash,
      metadata: {
        parentUrl,
        depth,
        downloadOptions,
        checksumValidated: this.options.validateChecksum,
      },
    });
  }

  /**
   * Invalidate resources related to a URL
   */
  invalidateResourcesForUrl(originalUrl: string): number {
    return this.cache.invalidateByParentUrl(originalUrl);
  }

  /**
   * Invalidate all resources of a type
   */
  invalidateResourceType(resourceType: ResourceType): number {
    return this.cache.invalidateByResourceType(resourceType);
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return this.cache.getStatistics();
  }

  /**
   * Clear cache
   */
  async clearCache(): Promise<void> {
    this.cache.clear();
    await this.cache.saveToDisk();
  }

  /**
   * Cleanup expired entries
   */
  async performCleanup(): Promise<number> {
    const count = this.cache.cleanup();
    await this.cache.saveToDisk();
    return count;
  }

  /**
   * Export cache data
   */
  exportCache(): string {
    return this.cache.export();
  }

  /**
   * Import cache data
   */
  async importCache(jsonData: string): Promise<number> {
    const count = this.cache.import(jsonData);
    await this.cache.saveToDisk();
    return count;
  }

  /**
   * Convert cached mapping to downloaded resource
   */
  mappingToResource(mapping: CachedUrlMapping): DownloadedResource {
    return {
      id: mapping.contentHash || 'unknown',
      originalUrl: mapping.originalUrl,
      localPath: mapping.localPath,
      type: mapping.resourceType,
      size: mapping.fileSize,
      hash: mapping.contentHash,
      downloadedAt: new Date(mapping.cacheTime),
      status: 'success',
      parentUrl: mapping.metadata.parentUrl,
      depth: mapping.metadata.depth,
    };
  }

  /**
   * Batch lookup resources
   */
  async lookupResources(urls: string[]): Promise<Map<string, CacheLookupResult>> {
    const results = new Map<string, CacheLookupResult>();

    for (const url of urls) {
      results.set(url, await this.lookupResource(url));
    }

    return results;
  }

  /**
   * Enable/disable cache
   */
  setEnabled(enabled: boolean): void {
    this.options.enabled = enabled;
  }

  /**
   * Check if cache is enabled
   */
  isEnabled(): boolean {
    return this.options.enabled;
  }

  /**
   * Save cache to disk
   */
  async save(): Promise<void> {
    await this.cache.saveToDisk();
  }

  /**
   * Destroy cache (cleanup resources)
   */
  async destroy(): Promise<void> {
    await this.cache.destroy();
  }
}

/**
 * Global cache integration instance
 */
let globalIntegration: DownloaderCacheIntegration | null = null;

/**
 * Get or create global integration instance
 */
export function getGlobalDownloaderCache(
  options?: Partial<CacheIntegrationOptions>
): DownloaderCacheIntegration {
  if (!globalIntegration) {
    globalIntegration = new DownloaderCacheIntegration(options);
  }
  return globalIntegration;
}

/**
 * Helper: Check multiple resources and return which ones need downloading
 */
export async function filterCachedResources(
  resources: Array<{
    url: string;
    type?: ResourceType;
  }>
): Promise<{
  needsDownload: typeof resources;
  cached: typeof resources;
  stats: {
    total: number;
    cached: number;
    needsDownload: number;
    cacheHitRate: number;
  };
}> {
  const cache = getGlobalDownloaderCache();

  const needsDownload: typeof resources = [];
  const cached: typeof resources = [];

  for (const resource of resources) {
    const result = await cache.lookupResource(resource.url);
    if (result.valid) {
      cached.push(resource);
    } else {
      needsDownload.push(resource);
    }
  }

  return {
    needsDownload,
    cached,
    stats: {
      total: resources.length,
      cached: cached.length,
      needsDownload: needsDownload.length,
      cacheHitRate: resources.length > 0 ? (cached.length / resources.length) * 100 : 0,
    },
  };
}

/**
 * Helper: Preload cache from previous download
 */
export async function preloadCacheFromPreviousDownload(
  previousDownloadDir: string,
  resourcesManifest?: Array<{
    originalUrl: string;
    localPath: string;
    type: ResourceType;
  }>
): Promise<number> {
  const cache = getGlobalDownloaderCache();
  let preloaded = 0;

  try {
    const fs = require('fs');
    const path = require('path');

    if (resourcesManifest) {
      // Use provided manifest
      for (const resource of resourcesManifest) {
        const fullPath = path.join(previousDownloadDir, resource.localPath);

        if (fs.existsSync(fullPath)) {
          try {
            await cache.cacheResource(resource.originalUrl, fullPath, resource.type);
            preloaded++;
          } catch (error) {
            systemLogger.warn(`Failed to preload ${resource.originalUrl}:`, error);
          }
        }
      }
    } else {
      // Scan directory for HTML and CSS files to extract URLs from
      // This is a fallback if manifest is not provided
      const files = fs.readdirSync(previousDownloadDir, { recursive: true });

      for (const file of files) {
        if (!file.endsWith('.html') && !file.endsWith('.css')) continue;

        const filePath = path.join(previousDownloadDir, file as string);
        // Basic preload without URL mapping
        // In production, you'd parse HTML/CSS to extract URLs
      }
    }
  } catch (error) {
    systemLogger.error('Failed to preload cache:', error);
  }

  return preloaded;
}

/**
 * Helper: Create cache backup
 */
export async function backupCache(backupPath: string): Promise<void> {
  const cache = getGlobalDownloaderCache();
  const fs = require('fs').promises;
  const path = require('path');

  try {
    const exportData = cache.exportCache();
    await fs.mkdir(path.dirname(backupPath), { recursive: true });
    await fs.writeFile(backupPath, exportData, 'utf-8');
  } catch (error) {
    systemLogger.error('Failed to backup cache:', error);
  }
}

/**
 * Helper: Restore cache from backup
 */
export async function restoreCache(backupPath: string): Promise<number> {
  const cache = getGlobalDownloaderCache();
  const fs = require('fs').promises;

  try {
    const data = await fs.readFile(backupPath, 'utf-8');
    return await cache.importCache(data);
  } catch (error) {
    systemLogger.error('Failed to restore cache:', error);
    return 0;
  }
}
