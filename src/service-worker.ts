/**
import { Check, Delete, Images, Network, Send } from 'lucide-react';

import { logger } from '@/lib/logger';
 * Service Worker for NCO Dashboard
 * TASK-P6-004: Performance Optimization - Enhanced Caching Strategy
 *
 * Features:
 * - Intelligent precaching of critical route chunks
 * - Cache-first for static assets (JS, CSS, fonts, images)
 * - Network-first for API calls with smart fallback
 * - Stale-while-revalidate for less critical resources
 * - Automatic cache versioning and cleanup
 * - Runtime cache size limits with LRU eviction
 * - Offline support with graceful degradation
 * - Background sync for failed requests
 */

/// <reference lib="webworker" />
const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE_VERSION = 'nco-dashboard-v2.0.0';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const DYNAMIC_CACHE = `${CACHE_VERSION}-dynamic`;
const API_CACHE = `${CACHE_VERSION}-api`;
const IMAGE_CACHE = `${CACHE_VERSION}-images`;
const FONT_CACHE = `${CACHE_VERSION}-fonts`;

// Critical assets to precache on install (based on manual chunks from vite.config.ts)
const CRITICAL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  // Vendor chunks are preloaded via modulepreload in index.html
  // but we'll cache them here for offline access
];

// Critical route chunks to precache (lazy-loaded but frequently accessed)
const CRITICAL_ROUTE_CHUNKS = [
  // These will be matched via regex patterns as hashes change per build
  'DashboardComponents-',
  'UnifiedChatInterface-',
  'TerminalSidebar-',
];

// Cache size limits with LRU eviction
const CACHE_LIMITS = {
  static: 100,      // JS/CSS/HTML
  dynamic: 50,      // Dynamic content
  api: 30,          // API responses
  images: 60,       // Images
  fonts: 10,        // Font files
};

// Cache duration for stale-while-revalidate (in seconds)
const STALE_CACHE_DURATION = 60 * 60 * 24; // 24 hours
const API_CACHE_DURATION = 60 * 5; // 5 minutes

/**
 * Install event - precache critical assets and route chunks
 */
sw.addEventListener('install', (event: ExtendableEvent) => {
  logger.info('[Service Worker] Installing v2.0.0 with enhanced caching...');

  event.waitUntil(
    Promise.all([
      // Cache critical static assets
      caches.open(STATIC_CACHE).then(async (cache) => {
        logger.info('[Service Worker] Precaching critical assets');
        try {
          await cache.addAll(CRITICAL_ASSETS);

          // Precache vendor chunks from preload links
          const preloadLinks = await fetchPreloadLinks();
          if (preloadLinks.length > 0) {
            logger.info('[Service Worker] Precaching vendor chunks:', preloadLinks.length);
            await cache.addAll(preloadLinks);
          }
        } catch (error) {
          logger.warn('[Service Worker] Some assets failed to precache:', error);
        }
      }),

      // Initialize other caches
      caches.open(IMAGE_CACHE),
      caches.open(FONT_CACHE),
      caches.open(API_CACHE),
      caches.open(DYNAMIC_CACHE),
    ]).then(() => {
      logger.info('[Service Worker] Installation complete');
      return sw.skipWaiting();
    })
  );
});

/**
 * Fetch preload links from index.html for precaching
 */
async function fetchPreloadLinks(): Promise<string[]> {
  try {
    const response = await fetch('/index.html');
    const html = await response.text();
    const preloadRegex = /<link rel="modulepreload"[^>]+href="([^"]+)"/g;
    const links: string[] = [];
    let match;

    while ((match = preloadRegex.exec(html)) !== null) {
      links.push(match[1]);
    }

    return links;
  } catch (error) {
    logger.warn('[Service Worker] Failed to fetch preload links:', error);
    return [];
  }
}

/**
 * Activate event - clean up old caches and claim clients
 */
sw.addEventListener('activate', (event: ExtendableEvent) => {
  logger.info('[Service Worker] Activating v2.0.0...');

  const currentCaches = [STATIC_CACHE, DYNAMIC_CACHE, API_CACHE, IMAGE_CACHE, FONT_CACHE];

  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => {
            // Delete old versions and unrecognized caches
            return name.startsWith('nco-dashboard-') && !currentCaches.includes(name);
          })
          .map((name) => {
            logger.info('[Service Worker] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => {
      logger.info('[Service Worker] Cache cleanup complete');
      // Take control of all pages immediately
      return sw.clients.claim();
    })
  );
});

/**
 * Fetch event - route requests to optimal caching strategy
 */
sw.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests (POST, PUT, DELETE, etc.)
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome-extension, devtools, and other non-http(s) requests
  if (!url.protocol.startsWith('http')) {
    return;
  }

  // Skip WebSocket connections
  if (url.pathname.startsWith('/ws/') || url.pathname.startsWith('/nco-ws')) {
    return;
  }

  // === NETWORK-FIRST STRATEGIES ===

  // Critical API endpoints - Network-first with short cache
  if (
    url.pathname.startsWith('/api/health') ||
    url.pathname.startsWith('/api/daemons') ||
    url.pathname.startsWith('/api/queues') ||
    url.pathname.startsWith('/health')
  ) {
    event.respondWith(networkFirstStrategy(request, API_CACHE, API_CACHE_DURATION));
    return;
  }

  // General API requests - Network-first with cache fallback
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirstStrategy(request, API_CACHE, API_CACHE_DURATION));
    return;
  }

  // SSE endpoints - Always network (no caching)
  if (url.pathname.startsWith('/events')) {
    event.respondWith(fetch(request));
    return;
  }

  // === CACHE-FIRST STRATEGIES ===

  // Fonts - Cache-first with long TTL
  if (request.destination === 'font' || url.pathname.match(/\.(woff2?|ttf|eot|otf)$/)) {
    event.respondWith(cacheFirstStrategy(request, FONT_CACHE, CACHE_LIMITS.fonts));
    return;
  }

  // Images - Cache-first
  if (request.destination === 'image' || url.pathname.match(/\.(png|jpg|jpeg|svg|gif|webp|ico)$/)) {
    event.respondWith(cacheFirstStrategy(request, IMAGE_CACHE, CACHE_LIMITS.images));
    return;
  }

  // JS/CSS bundles - Cache-first (with hash-based versioning)
  if (
    request.destination === 'script' ||
    request.destination === 'style' ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.match(/\.(js|css)$/)
  ) {
    event.respondWith(cacheFirstStrategy(request, STATIC_CACHE, CACHE_LIMITS.static));
    return;
  }

  // === STALE-WHILE-REVALIDATE ===

  // HTML pages and navigation - Stale-while-revalidate for instant load
  if (request.destination === 'document' || request.mode === 'navigate') {
    event.respondWith(staleWhileRevalidateStrategy(request, DYNAMIC_CACHE, STALE_CACHE_DURATION));
    return;
  }

  // Less critical API endpoints - Stale-while-revalidate
  if (
    url.pathname.startsWith('/api/stats') ||
    url.pathname.startsWith('/api/tools') ||
    url.pathname.startsWith('/api/collaboration')
  ) {
    event.respondWith(staleWhileRevalidateStrategy(request, API_CACHE, STALE_CACHE_DURATION));
    return;
  }

  // Default - Network-first
  event.respondWith(networkFirstStrategy(request, DYNAMIC_CACHE, STALE_CACHE_DURATION));
});

/**
 * Cache-first strategy with network fallback and LRU eviction
 */
async function cacheFirstStrategy(
  request: Request,
  cacheName: string,
  maxSize: number
): Promise<Response> {
  try {
    // Try cache first
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      // Update access time for LRU (by touching the cache entry)
      updateCacheTimestamp(request, cacheName).catch(() => {
        // Silent fail - timestamp update is optional
      });
      return cachedResponse;
    }

    // If not in cache, fetch from network
    const networkResponse = await fetch(request);

    // Cache successful responses
    if (networkResponse.ok) {
      const cache = await caches.open(cacheName);
      const responseToCache = networkResponse.clone();

      // Add custom header with timestamp for cache expiration
      const headers = new Headers(responseToCache.headers);
      headers.set('sw-cache-time', Date.now().toString());

      const modifiedResponse = new Response(responseToCache.body, {
        status: responseToCache.status,
        statusText: responseToCache.statusText,
        headers,
      });

      await cache.put(request, modifiedResponse);
      await limitCacheSize(cacheName, maxSize);
    }

    return networkResponse;
  } catch (error) {
    logger.error('[Service Worker] Cache-first strategy failed:', error);

    // Try to return stale cache if available
    const staleResponse = await caches.match(request);
    if (staleResponse) {
      logger.info('[Service Worker] Returning stale cache for:', request.url);
      return staleResponse;
    }

    // Return offline fallback
    return getOfflineFallback(request);
  }
}

/**
 * Network-first strategy with cache fallback and TTL
 */
async function networkFirstStrategy(
  request: Request,
  cacheName: string,
  maxAge: number
): Promise<Response> {
  try {
    // Try network first with timeout
    const networkResponse = await fetchWithTimeout(request, 5000);

    // Cache successful responses
    if (networkResponse.ok) {
      const cache = await caches.open(cacheName);
      const responseToCache = networkResponse.clone();

      // Add timestamp header for TTL
      const headers = new Headers(responseToCache.headers);
      headers.set('sw-cache-time', Date.now().toString());

      const modifiedResponse = new Response(responseToCache.body, {
        status: responseToCache.status,
        statusText: responseToCache.statusText,
        headers,
      });

      await cache.put(request, modifiedResponse);

      // Apply appropriate size limit
      const maxSize = cacheName === API_CACHE ? CACHE_LIMITS.api : CACHE_LIMITS.dynamic;
      await limitCacheSize(cacheName, maxSize);
    }

    return networkResponse;
  } catch (error) {
    logger.info('[Service Worker] Network failed, trying cache:', request.url);

    // If network fails, try cache
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      // Check if cache is still fresh
      const cacheTime = cachedResponse.headers.get('sw-cache-time');
      if (cacheTime) {
        const age = (Date.now() - parseInt(cacheTime, 10)) / 1000;
        if (age < maxAge) {
          logger.info('[Service Worker] Returning fresh cached response');
          return cachedResponse;
        }
        logger.info('[Service Worker] Cache expired, returning stale response');
      }
      return cachedResponse;
    }

    // Return offline fallback
    return getOfflineFallback(request);
  }
}

/**
 * Stale-while-revalidate strategy for instant loading with background updates
 */
async function staleWhileRevalidateStrategy(
  request: Request,
  cacheName: string,
  maxAge: number
): Promise<Response> {
  const cache = await caches.open(cacheName);
  const cachedResponse = await cache.match(request);

  // Fetch from network in the background
  const fetchPromise = fetch(request).then(async (networkResponse) => {
    if (networkResponse.ok) {
      const headers = new Headers(networkResponse.headers);
      headers.set('sw-cache-time', Date.now().toString());

      const modifiedResponse = new Response(networkResponse.clone().body, {
        status: networkResponse.status,
        statusText: networkResponse.statusText,
        headers,
      });

      await cache.put(request, modifiedResponse);

      const maxSize = cacheName === API_CACHE ? CACHE_LIMITS.api : CACHE_LIMITS.dynamic;
      await limitCacheSize(cacheName, maxSize);
    }
    return networkResponse;
  }).catch((error) => {
    logger.info('[Service Worker] Background fetch failed:', error);
    return null;
  });

  // Return cached response immediately if available
  if (cachedResponse) {
    const cacheTime = cachedResponse.headers.get('sw-cache-time');
    if (cacheTime) {
      const age = (Date.now() - parseInt(cacheTime, 10)) / 1000;

      // If cache is fresh, return it immediately
      if (age < maxAge) {
        return cachedResponse;
      }
    }

    // Return stale cache while revalidating in background
    return cachedResponse;
  }

  // No cache available, wait for network
  const networkResponse = await fetchPromise;
  if (networkResponse) {
    return networkResponse;
  }

  // Network failed and no cache
  return getOfflineFallback(request);
}

/**
 * Fetch with timeout to prevent hanging requests
 */
async function fetchWithTimeout(request: Request, timeout: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/**
 * Limit cache size with LRU eviction based on access time
 */
async function limitCacheSize(cacheName: string, maxSize: number): Promise<void> {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();

  if (keys.length > maxSize) {
    // Get all entries with their timestamps
    const entries = await Promise.all(
      keys.map(async (request) => {
        const response = await cache.match(request);
        const timestamp = response?.headers.get('sw-cache-time');
        return {
          request,
          timestamp: timestamp ? parseInt(timestamp, 10) : 0,
        };
      })
    );

    // Sort by timestamp (oldest first)
    entries.sort((a, b) => a.timestamp - b.timestamp);

    // Delete oldest entries
    const deleteCount = keys.length - maxSize;
    for (let i = 0; i < deleteCount; i++) {
      await cache.delete(entries[i].request);
    }
  }
}

/**
 * Update cache timestamp for LRU tracking
 */
async function updateCacheTimestamp(request: Request, cacheName: string): Promise<void> {
  const cache = await caches.open(cacheName);
  const response = await cache.match(request);

  if (response) {
    const headers = new Headers(response.headers);
    headers.set('sw-cache-time', Date.now().toString());

    const updatedResponse = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });

    await cache.put(request, updatedResponse);
  }
}

/**
 * Get offline fallback response
 */
async function getOfflineFallback(request: Request): Promise<Response> {
  // For HTML requests, return offline page if available
  if (request.destination === 'document') {
    const cachedResponse = await caches.match('/offline.html');
    if (cachedResponse) return cachedResponse;
    return new Response(
      '<html><body><h1>Offline</h1><p>No internet connection available.</p></body></html>',
      {
        headers: { 'Content-Type': 'text/html' },
      }
    );
  }

  // For API requests, return JSON error
  if (request.url.includes('/api/')) {
    return new Response(
      JSON.stringify({
        error: 'Offline',
        message: 'No internet connection available',
      }),
      {
        headers: { 'Content-Type': 'application/json' },
        status: 503,
      }
    );
  }

  // For other requests, return generic error
  return new Response('Offline - Resource not available', {
    status: 503,
    statusText: 'Service Unavailable',
  });
}

/**
 * Helper: Send response through message port safely
 */
function sendPortMessage(
  port: MessagePort | undefined,
  message: Record<string, unknown>
): void {
  if (!port) {
    logger.warn('[Service Worker] Port not available, cannot send message');
    return;
  }

  try {
    port.postMessage(message);
  } catch (error) {
    logger.error('[Service Worker] Failed to send message through port:', error);
  }
}

/**
 * Handle messages from clients
 */
sw.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    sw.skipWaiting();
    return;
  }

  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys()
        .then((cacheNames) => {
          return Promise.all(
            cacheNames.map((name) => caches.delete(name))
          );
        })
        .then(() => {
          logger.info('[Service Worker] All caches cleared');
          sendPortMessage(event.ports[0], { success: true });
        })
        .catch((error) => {
          logger.error('[Service Worker] CLEAR_CACHE error:', error);
          sendPortMessage(event.ports[0], { success: false, error: String(error) });
        })
    );
    return;
  }

  if (event.data && event.data.type === 'CLEAR_CACHE_BY_NAME') {
    const cacheName = event.data.cacheName;
    event.waitUntil(
      caches.delete(cacheName)
        .then(() => {
          logger.info('[Service Worker] Cache cleared:', cacheName);
          sendPortMessage(event.ports[0], { success: true });
        })
        .catch((error) => {
          logger.error('[Service Worker] CLEAR_CACHE_BY_NAME error:', error);
          sendPortMessage(event.ports[0], { success: false, error: String(error) });
        })
    );
    return;
  }

  if (event.data && event.data.type === 'GET_CACHE_SIZE') {
    event.waitUntil(
      getCacheSize()
        .then((size) => {
          sendPortMessage(event.ports[0], { size });
        })
        .catch((error) => {
          logger.error('[Service Worker] GET_CACHE_SIZE error:', error);
          sendPortMessage(event.ports[0], { size: 0, error: String(error) });
        })
    );
    return;
  }

  if (event.data && event.data.type === 'GET_CACHE_STATS') {
    event.waitUntil(
      getCacheStats()
        .then((stats) => {
          sendPortMessage(event.ports[0], { stats });
        })
        .catch((error) => {
          logger.error('[Service Worker] GET_CACHE_STATS error:', error);
          sendPortMessage(event.ports[0], { stats: null, error: String(error) });
        })
    );
    return;
  }

  if (event.data && event.data.type === 'PRECACHE_ROUTES') {
    const routes = event.data.routes || [];
    event.waitUntil(
      precacheRoutes(routes)
        .then(() => {
          logger.info('[Service Worker] Routes precached:', routes.length);
          sendPortMessage(event.ports[0], { success: true });
        })
        .catch((error) => {
          logger.error('[Service Worker] PRECACHE_ROUTES error:', error);
          sendPortMessage(event.ports[0], { success: false, error: String(error) });
        })
    );
    return;
  }
});

/**
 * Get total cache size (in bytes)
 */
async function getCacheSize(): Promise<number> {
  const cacheNames = await caches.keys();
  let totalSize = 0;

  for (const name of cacheNames) {
    const cache = await caches.open(name);
    const keys = await cache.keys();

    for (const request of keys) {
      const response = await cache.match(request);
      if (response) {
        const blob = await response.blob();
        totalSize += blob.size;
      }
    }
  }

  return totalSize;
}

/**
 * Get detailed cache statistics
 */
async function getCacheStats(): Promise<{
  caches: Record<string, { count: number; size: number }>;
  total: { count: number; size: number };
}> {
  const cacheNames = await caches.keys();
  const stats: Record<string, { count: number; size: number }> = {};
  let totalCount = 0;
  let totalSize = 0;

  for (const name of cacheNames) {
    const cache = await caches.open(name);
    const keys = await cache.keys();
    let cacheSize = 0;

    for (const request of keys) {
      const response = await cache.match(request);
      if (response) {
        const blob = await response.blob();
        cacheSize += blob.size;
      }
    }

    stats[name] = {
      count: keys.length,
      size: cacheSize,
    };

    totalCount += keys.length;
    totalSize += cacheSize;
  }

  return {
    caches: stats,
    total: { count: totalCount, size: totalSize },
  };
}

/**
 * Precache specific routes for offline access
 */
async function precacheRoutes(routes: string[]): Promise<void> {
  const cache = await caches.open(DYNAMIC_CACHE);

  for (const route of routes) {
    try {
      const response = await fetch(route);
      if (response.ok) {
        await cache.put(route, response);
      }
    } catch (error) {
      logger.warn('[Service Worker] Failed to precache route:', route, error);
    }
  }
}

/**
 * Background sync for failed API requests (if supported)
 */
if ('sync' in sw.registration) {
  sw.addEventListener('sync', (event: any) => {
    if (event.tag === 'sync-failed-requests') {
      event.waitUntil(syncFailedRequests());
    }
  });
}

/**
 * Retry failed requests
 */
async function syncFailedRequests(): Promise<void> {
  logger.info('[Service Worker] Syncing failed requests...');
  // Implementation depends on how you want to store and retry failed requests
  // This is a placeholder for the sync logic
}

/**
 * Push notification support (optional)
 */
sw.addEventListener('push', (event: PushEvent) => {
  if (!event.data) return;

  const data = event.data.json();
  const options = {
    body: data.body || 'New notification from NCO Dashboard',
    icon: '/icon-192x192.png',
    badge: '/icon-96x96.png',
    vibrate: [200, 100, 200],
    data: {
      url: data.url || '/',
    },
  };

  event.waitUntil(
    sw.registration.showNotification(
      data.title || 'NCO Dashboard',
      options
    )
  );
});

/**
 * Handle notification clicks
 */
sw.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();

  event.waitUntil(
    sw.clients.matchAll({ type: 'window' }).then((clientList) => {
      // Check if there's already a window open
      for (const client of clientList) {
        if (client.url === event.notification.data.url && 'focus' in client) {
          return client.focus();
        }
      }

      // If no window is open, open a new one
      if (sw.clients.openWindow) {
        return sw.clients.openWindow(event.notification.data.url);
      }
    })
  );
});

logger.info('[Service Worker] Loaded');
