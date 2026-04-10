/**
import { Check, Import } from 'lucide-react';

 * React Hook for URL Mapping Cache
 * Provides easy cache management in React components
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import {
  URLMappingCache,
  getGlobalURLMappingCache,
  calculateContentHash,
  hasRemoteFileChanged,
  type CachedUrlMapping,
  type CacheStatistics,
  type CacheInvalidationPolicy,
} from '@/lib/web-downloader/url-mapping-cache';
import type { ResourceType, DownloadOptions } from '@/lib/web-downloader/types';

import { logger } from '@/lib/logger';
/**
 * Options for useURLMappingCache hook
 */
export interface UseURLMappingCacheOptions {
  filePath?: string;
  policy?: Partial<CacheInvalidationPolicy>;
  autoSave?: boolean;
  autoSaveInterval?: number;
}

/**
 * Hook to access and manage URL mapping cache
 */
export function useURLMappingCache(
  options: UseURLMappingCacheOptions = {}
) {
  const {
    filePath = '.nco-workspace/cache/url-mappings.json',
    policy,
    autoSave = true,
    autoSaveInterval = 30000, // 30 seconds
  } = options;

  const cacheRef = useRef<URLMappingCache | null>(null);
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [stats, setStats] = useState<CacheStatistics | null>(null);

  // Initialize cache
  useEffect(() => {
    if (!cacheRef.current) {
      cacheRef.current = getGlobalURLMappingCache(filePath, policy);
      setStats(cacheRef.current.getStatistics());
    }

    return () => {
      // Cleanup on unmount
      if (saveTimerRef.current) {
        clearInterval(saveTimerRef.current);
      }
    };
  }, [filePath, policy]);

  // Auto-save timer
  useEffect(() => {
    if (!autoSave || !cacheRef.current) return;

    saveTimerRef.current = setInterval(async () => {
      if (cacheRef.current) {
        try {
          await cacheRef.current.saveToDisk();
          setStats(cacheRef.current.getStatistics());
        } catch (error) {
          logger.error('Failed to auto-save URL cache:', error);
        }
      }
    }, autoSaveInterval);

    return () => {
      if (saveTimerRef.current) {
        clearInterval(saveTimerRef.current);
      }
    };
  }, [autoSave, autoSaveInterval]);

  /**
   * Get cached mapping
   */
  const getMapping = useCallback(
    (originalUrl: string): CachedUrlMapping | null => {
      return cacheRef.current?.get(originalUrl) || null;
    },
    []
  );

  /**
   * Set mapping in cache
   */
  const setMapping = useCallback(
    (
      originalUrl: string,
      mapping: Omit<CachedUrlMapping, 'cacheTime' | 'ttl'>
    ): CachedUrlMapping | null => {
      if (!cacheRef.current) return null;

      const cached = cacheRef.current.set(originalUrl, mapping);
      setStats(cacheRef.current.getStatistics());
      return cached;
    },
    []
  );

  /**
   * Invalidate single entry
   */
  const invalidate = useCallback((originalUrl: string): boolean => {
    if (!cacheRef.current) return false;
    const result = cacheRef.current.invalidate(originalUrl);
    setStats(cacheRef.current.getStatistics());
    return result;
  }, []);

  /**
   * Invalidate by resource type
   */
  const invalidateByResourceType = useCallback(
    (resourceType: ResourceType): number => {
      if (!cacheRef.current) return 0;
      const count = cacheRef.current.invalidateByResourceType(resourceType);
      setStats(cacheRef.current.getStatistics());
      return count;
    },
    []
  );

  /**
   * Invalidate older than age
   */
  const invalidateOlderThan = useCallback((ageMs: number): number => {
    if (!cacheRef.current) return 0;
    const count = cacheRef.current.invalidateOlderThan(ageMs);
    setStats(cacheRef.current.getStatistics());
    return count;
  }, []);

  /**
   * Invalidate by parent URL
   */
  const invalidateByParentUrl = useCallback((parentUrl: string): number => {
    if (!cacheRef.current) return 0;
    const count = cacheRef.current.invalidateByParentUrl(parentUrl);
    setStats(cacheRef.current.getStatistics());
    return count;
  }, []);

  /**
   * Clear all cache
   */
  const clear = useCallback((): void => {
    if (cacheRef.current) {
      cacheRef.current.clear();
      setStats(cacheRef.current.getStatistics());
    }
  }, []);

  /**
   * Get statistics
   */
  const getStatistics = useCallback((): CacheStatistics | null => {
    if (!cacheRef.current) return null;
    const newStats = cacheRef.current.getStatistics();
    setStats(newStats);
    return newStats;
  }, []);

  /**
   * Get hit rate
   */
  const getHitRate = useCallback((): number => {
    return cacheRef.current?.getHitRate() || 0;
  }, []);

  /**
   * Get mappings by domain
   */
  const getByDomain = useCallback((domain: string): CachedUrlMapping[] => {
    return cacheRef.current?.getByDomain(domain) || [];
  }, []);

  /**
   * Cleanup expired entries
   */
  const cleanup = useCallback((): number => {
    if (!cacheRef.current) return 0;
    const count = cacheRef.current.cleanup();
    setStats(cacheRef.current.getStatistics());
    return count;
  }, []);

  /**
   * Manual save
   */
  const save = useCallback(async (): Promise<void> => {
    if (cacheRef.current) {
      await cacheRef.current.saveToDisk();
      setStats(cacheRef.current.getStatistics());
    }
  }, []);

  /**
   * Export cache
   */
  const export_ = useCallback((): string => {
    return cacheRef.current?.export() || '{}';
  }, []);

  /**
   * Import cache
   */
  const import_ = useCallback((jsonData: string): number => {
    if (!cacheRef.current) return 0;
    const count = cacheRef.current.import(jsonData);
    setStats(cacheRef.current.getStatistics());
    return count;
  }, []);

  /**
   * Validate cache
   */
  const validate = useCallback(
    () => {
      return cacheRef.current?.validate() || {
        isValid: false,
        errors: ['Cache not initialized'],
        warnings: [],
      };
    },
    []
  );

  return {
    // Cache operations
    getMapping,
    setMapping,
    invalidate,
    invalidateByResourceType,
    invalidateOlderThan,
    invalidateByParentUrl,
    clear,
    cleanup,

    // Statistics and monitoring
    stats,
    getStatistics,
    getHitRate,
    getByDomain,

    // Persistence
    save,
    export: export_,
    import: import_,

    // Validation
    validate,

    // Direct access (use with caution)
    cache: cacheRef.current,
  };
}

/**
 * Hook to check if URL is cached and still valid
 */
export function useCachedURL(
  originalUrl: string,
  options?: UseURLMappingCacheOptions
) {
  const cache = useURLMappingCache(options);
  const [isCached, setIsCached] = useState(false);
  const [mapping, setMapping] = useState<CachedUrlMapping | null>(null);

  useEffect(() => {
    const cached = cache.getMapping(originalUrl);
    setIsCached(!!cached);
    setMapping(cached);
  }, [originalUrl, cache]);

  return {
    isCached,
    mapping,
    invalidate: () => cache.invalidate(originalUrl),
    refresh: async () => {
      // Check if remote file has changed
      if (mapping) {
        const changed = await hasRemoteFileChanged(originalUrl, mapping);
        if (changed) {
          cache.invalidate(originalUrl);
          setIsCached(false);
          setMapping(null);
          return true; // Needs re-download
        }
      }
      return false; // Still valid
    },
  };
}

/**
 * Hook for managing cache of multiple URLs
 */
export function useMultiURLCache(
  urls: string[],
  options?: UseURLMappingCacheOptions
) {
  const cache = useURLMappingCache(options);
  const [cachedMappings, setCachedMappings] = useState<
    Record<string, CachedUrlMapping | null>
  >({});

  useEffect(() => {
    const mappings: Record<string, CachedUrlMapping | null> = {};
    urls.forEach((url) => {
      mappings[url] = cache.getMapping(url);
    });
    setCachedMappings(mappings);
  }, [urls, cache]);

  const cachedUrls = urls.filter((url) => cachedMappings[url] !== null);
  const uncachedUrls = urls.filter((url) => cachedMappings[url] === null);

  const invalidateAll = useCallback(() => {
    urls.forEach((url) => {
      cache.invalidate(url);
    });
    setCachedMappings((prev) => {
      const updated = { ...prev };
      urls.forEach((url) => {
        updated[url] = null;
      });
      return updated;
    });
  }, [urls, cache]);

  const getCacheableUrls = useCallback(() => {
    return cachedUrls;
  }, [cachedUrls]);

  const getNonCachableUrls = useCallback(() => {
    return uncachedUrls;
  }, [uncachedUrls]);

  const getCacheSize = useCallback(() => {
    return cachedUrls.reduce((sum, url) => {
      return sum + (cachedMappings[url]?.fileSize || 0);
    }, 0);
  }, [cachedUrls, cachedMappings]);

  return {
    cachedMappings,
    cachedUrls,
    uncachedUrls,
    invalidateAll,
    getCacheableUrls,
    getNonCachableUrls,
    getCacheSize,
    cacheHitRate: (cachedUrls.length / urls.length) * 100,
  };
}
