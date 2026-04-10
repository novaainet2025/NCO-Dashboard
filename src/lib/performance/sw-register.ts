/**
import { Check, Send } from 'lucide-react';

import { logger } from '../logger';
 * Service Worker Registration
 * TASK-P6-004: Performance Optimization - Enhanced with v2.0.0 features
 */

export async function registerServiceWorker() {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    try {
      const registration = await navigator.serviceWorker.register('/service-worker.js', {
        scope: '/',
        updateViaCache: 'none', // Always check for updates
      });

      // [REMOVED] logger.info('[SW Register] Service Worker v2.0.0 registered:', registration.scope);

      // Check for updates periodically (every hour)
      setInterval(() => {
        registration.update();
      }, 60 * 60 * 1000);

      // Listen for updates
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            // New service worker available, show update notification
            // [REMOVED] logger.info('[SW Register] New version available');

            // Auto-update in development, prompt in production
            if (import.meta.env.DEV || confirm('A new version is available. Reload to update?')) {
              newWorker.postMessage({ type: 'SKIP_WAITING' });
              window.location.reload();
            }
          }
        });
      });

      // Listen for controller change (new SW activated)
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // [REMOVED] logger.info('[SW Register] New service worker activated');
      });

      return registration;
    } catch (error) {
      // [REMOVED] logger.error('[SW Register] Registration failed:', error);
    }
  }
  return null;
}

export async function unregisterServiceWorker() {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (const registration of registrations) {
      await registration.unregister();
    }
    // [REMOVED] logger.info('Service Worker unregistered');
  }
}

/**
 * Helper: Send message to service worker with timeout
 */
function sendMessageToServiceWorker<T>(
  messageType: string,
  data?: Record<string, unknown>,
  timeoutMs: number = 5000
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
      reject(new Error('Service Worker not available'));
      return;
    }

    const messageChannel = new MessageChannel();
    let timeoutId: NodeJS.Timeout | null = null;
    let resolved = false;

    const cleanup = () => {
      resolved = true;
      if (timeoutId) clearTimeout(timeoutId);
      try {
        messageChannel.port1.close();
      } catch (e) {
        // Port already closed
      }
    };

    messageChannel.port1.onmessage = (event) => {
      if (!resolved) {
        cleanup();
        resolve(event.data as T);
      }
    };

    messageChannel.port1.onmessageerror = (event) => {
      if (!resolved) {
        cleanup();
        reject(new Error(`Port error: ${event.data}`));
      }
    };

    timeoutId = setTimeout(() => {
      if (!resolved) {
        cleanup();
        reject(new Error(`Message timeout after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    try {
      navigator.serviceWorker.controller!.postMessage(
        { type: messageType, ...data },
        [messageChannel.port2]
      );
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

export async function clearCache() {
  try {
    const result = await sendMessageToServiceWorker<{ success: boolean }>(
      'CLEAR_CACHE',
      {},
      5000
    );
    return result.success ?? false;
  } catch (error) {
    logger.warn('[SW Register] clearCache error:', error);
    return false;
  }
}

export async function getCacheSize(): Promise<number> {
  try {
    const result = await sendMessageToServiceWorker<{ size: number }>(
      'GET_CACHE_SIZE',
      {},
      5000
    );
    return result.size ?? 0;
  } catch (error) {
    logger.warn('[SW Register] getCacheSize error:', error);
    return 0;
  }
}

/**
 * Get detailed cache statistics
 */
export async function getCacheStats(): Promise<{
  caches: Record<string, { count: number; size: number }>;
  total: { count: number; size: number };
} | null> {
  try {
    const result = await sendMessageToServiceWorker<{
      stats: {
        caches: Record<string, { count: number; size: number }>;
        total: { count: number; size: number };
      };
    }>('GET_CACHE_STATS', {}, 5000);
    return result.stats ?? null;
  } catch (error) {
    logger.warn('[SW Register] getCacheStats error:', error);
    return null;
  }
}

/**
 * Clear specific cache by name
 */
export async function clearCacheByName(cacheName: string): Promise<boolean> {
  try {
    const result = await sendMessageToServiceWorker<{ success: boolean }>(
      'CLEAR_CACHE_BY_NAME',
      { cacheName },
      5000
    );
    return result.success ?? false;
  } catch (error) {
    logger.warn('[SW Register] clearCacheByName error:', error);
    return false;
  }
}

/**
 * Precache specific routes for offline access
 */
export async function precacheRoutes(routes: string[]): Promise<boolean> {
  try {
    const result = await sendMessageToServiceWorker<{ success: boolean }>(
      'PRECACHE_ROUTES',
      { routes },
      5000
    );
    return result.success ?? false;
  } catch (error) {
    logger.warn('[SW Register] precacheRoutes error:', error);
    return false;
  }
}
