/**
import { List, Monitor } from 'lucide-react';

 * Service Worker Utilities
 * Helper functions for interacting with the enhanced service worker
 */

import {
  getCacheStats,
  getCacheSize,
  clearCache,
  clearCacheByName,
  precacheRoutes,
} from './sw-register';

/**
 * Format bytes to human-readable size
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Get formatted cache statistics
 */
export async function getFormattedCacheStats(): Promise<{
  caches: Array<{ name: string; count: number; size: string }>;
  total: { count: number; size: string };
} | null> {
  const stats = await getCacheStats();

  if (!stats) return null;

  return {
    caches: Object.entries(stats.caches).map(([name, data]) => ({
      name,
      count: data.count,
      size: formatBytes(data.size),
    })),
    total: {
      count: stats.total.count,
      size: formatBytes(stats.total.size),
    },
  };
}

/**
 * Log cache statistics to console
 */
export async function logCacheStats(): Promise<void> {
  const stats = await getFormattedCacheStats();

  if (!stats) {
    // [REMOVED] console.log('[Cache Stats] Service worker not active');
    return;
  }

  console.group('[Cache Stats]');
  // [REMOVED] console.log(`Total: ${stats.total.count} items, ${stats.total.size}`);

  stats.caches.forEach(({ name, count, size }) => {
    // [REMOVED] console.log(`  ${name}: ${count} items, ${size}`);
  });

  console.groupEnd();
}

/**
 * Clear all caches and log result
 */
export async function clearAllCaches(): Promise<void> {
  const success = await clearCache();

  if (success) {
    // [REMOVED] console.log('[Cache] All caches cleared successfully');
  } else {
    // [REMOVED] console.error('[Cache] Failed to clear caches');
  }
}

/**
 * Clear cache by name pattern (e.g., 'api', 'static')
 */
export async function clearCacheByPattern(pattern: string): Promise<void> {
  const stats = await getCacheStats();

  if (!stats) {
    // [REMOVED] console.log('[Cache] Service worker not active');
    return;
  }

  const matchingCaches = Object.keys(stats.caches).filter((name) =>
    name.includes(pattern)
  );

  if (matchingCaches.length === 0) {
    // [REMOVED] console.log(`[Cache] No caches found matching pattern: ${pattern}`);
    return;
  }

  // [REMOVED] console.log(`[Cache] Clearing ${matchingCaches.length} caches matching: ${pattern}`);

  for (const cacheName of matchingCaches) {
    const success = await clearCacheByName(cacheName);
    // [REMOVED] console.log(`  ${cacheName}: ${success ? '✓' : '✗'}`);
  }
}

/**
 * Precache critical routes for offline access
 */
export async function precacheCriticalRoutes(): Promise<void> {
  const routes = [
    '/',
    '/dashboard',
    '/monitoring',
    '/chat',
    '/terminal',
    '/file-tree',
  ];

  // [REMOVED] console.log(`[Cache] Precaching ${routes.length} critical routes...`);

  const success = await precacheRoutes(routes);

  if (success) {
    // [REMOVED] console.log('[Cache] Critical routes precached successfully');
  } else {
    // [REMOVED] console.error('[Cache] Failed to precache routes');
  }
}

/**
 * Monitor cache size and warn if approaching limits
 */
export async function monitorCacheSize(warnThresholdMB: number = 50): Promise<void> {
  const size = await getCacheSize();
  const sizeMB = size / (1024 * 1024);

  if (sizeMB > warnThresholdMB) {
    // Log stats for investigation
    await logCacheStats();
  }
}

/**
 * Setup periodic cache monitoring
 */
export function setupCacheMonitoring(intervalMinutes: number = 60): void {
  if (!('serviceWorker' in navigator)) return;

  // Initial check
  monitorCacheSize();

  // Periodic checks
  setInterval(() => {
    monitorCacheSize();
  }, intervalMinutes * 60 * 1000);

  // [REMOVED] console.log(`[Cache] Monitoring enabled (checking every ${intervalMinutes} minutes)`);
}

/**
 * Debug: List all cached URLs
 */
export async function listCachedUrls(): Promise<void> {
  if (!('caches' in window)) {
    // [REMOVED] console.log('[Cache] Cache API not supported');
    return;
  }

  const cacheNames = await caches.keys();

  console.group('[Cached URLs]');

  for (const cacheName of cacheNames) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();

    console.group(cacheName);
    keys.forEach((request) => {
      // [REMOVED] console.log(request.url);
    });
    console.groupEnd();
  }

  console.groupEnd();
}

/**
 * Export all utilities for window access (debugging)
 */
if (typeof window !== 'undefined' && import.meta.env.DEV) {
  (window as any).cacheUtils = {
    getStats: getFormattedCacheStats,
    logStats: logCacheStats,
    clearAll: clearAllCaches,
    clearByPattern: clearCacheByPattern,
    precacheCritical: precacheCriticalRoutes,
    monitorSize: monitorCacheSize,
    listUrls: listCachedUrls,
    formatBytes,
  };

  // [REMOVED] console.log('[Dev] Cache utilities available at window.cacheUtils');
}
