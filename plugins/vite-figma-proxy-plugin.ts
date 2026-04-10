/**
 * Vite Figma API Proxy Plugin
 *
 * Proxies Figma API requests to avoid CORS issues.
 * Handles authentication, rate limiting with retry, and caching.
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as https from 'https';

const FIGMA_API_BASE = 'https://api.figma.com';

// Cache for Figma API responses (10 minute TTL)
interface CacheEntry {
  data: Buffer;
  contentType: string;
  timestamp: number;
}
const responseCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Rate limit state
interface RateLimitState {
  retryAfter: number; // timestamp when can retry
  lastError: number;
}
const rateLimitState: RateLimitState = {
  retryAfter: 0,
  lastError: 0,
};

interface FigmaProxyOptions {
  basePath?: string;
  maxRetries?: number;
  cacheEnabled?: boolean;
}

// Helper: Clean expired cache entries
function cleanCache(): void {
  const now = Date.now();
  responseCache.forEach((entry, key) => {
    if (now - entry.timestamp > CACHE_TTL_MS) {
      responseCache.delete(key);
    }
  });
}

// Helper: Make Figma API request with retry
function makeFigmaRequest(
  figmaPath: string,
  figmaToken: string,
  method: string,
  retryCount: number = 0,
  maxRetries: number = 3
): Promise<{ statusCode: number; data: Buffer; contentType: string; retryAfter?: number }> {
  return new Promise((resolve, reject) => {
    const figmaUrl = new URL(figmaPath, FIGMA_API_BASE);

    const requestOptions: https.RequestOptions = {
      hostname: figmaUrl.hostname,
      path: figmaUrl.pathname + figmaUrl.search,
      method,
      headers: {
        'X-Figma-Token': figmaToken,
        'Content-Type': 'application/json',
      },
    };

    const proxyReq = https.request(requestOptions, (proxyRes) => {
      const chunks: Buffer[] = [];

      proxyRes.on('data', (chunk: Buffer) => chunks.push(chunk));
      proxyRes.on('end', () => {
        const data = Buffer.concat(chunks);
        const statusCode = proxyRes.statusCode || 200;
        const contentType = proxyRes.headers['content-type'] || 'application/json';

        // Handle rate limiting
        if (statusCode === 429) {
          const retryAfterHeader = proxyRes.headers['retry-after'];
          let retryAfterSeconds = 60; // Default 60 seconds

          if (retryAfterHeader) {
            const parsed = parseInt(retryAfterHeader as string, 10);
            // Validate: must be a positive number and reasonable (max 1 hour)
            if (!isNaN(parsed) && parsed > 0 && parsed <= 3600) {
              retryAfterSeconds = parsed;
            }
          }

          // Update rate limit state
          rateLimitState.retryAfter = Date.now() + (retryAfterSeconds * 1000);
          rateLimitState.lastError = Date.now();

          console.log(`[Figma Proxy] Rate limited by Figma API, retry after ${retryAfterSeconds}s`);

          // Retry if we have retries left
          if (retryCount < maxRetries) {
            const delay = Math.min(retryAfterSeconds * 1000, 30000); // Max 30 second delay
            console.log(`[Figma Proxy] Rate limited, retrying in ${delay / 1000}s (attempt ${retryCount + 1}/${maxRetries})`);

            setTimeout(() => {
              makeFigmaRequest(figmaPath, figmaToken, method, retryCount + 1, maxRetries)
                .then(resolve)
                .catch(reject);
            }, delay);
            return;
          }

          resolve({ statusCode, data, contentType, retryAfter: retryAfterSeconds });
          return;
        }

        resolve({ statusCode, data, contentType });
      });
    });

    proxyReq.on('error', (error) => {
      reject(error);
    });

    proxyReq.end();
  });
}

export default function viteFigmaProxyPlugin(options: FigmaProxyOptions = {}): Plugin {
  const { basePath = '/api/figma-proxy', maxRetries = 3, cacheEnabled = true } = options;

  return {
    name: 'vite-figma-proxy',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const url = req.url || '';

        if (!url.startsWith(basePath)) {
          return next();
        }

        // Handle OPTIONS for CORS preflight
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Figma-Token');
          res.writeHead(204);
          res.end();
          return;
        }

        // Parse the request
        const figmaPath = url.replace(basePath, '');
        const figmaToken = req.headers['x-figma-token'] as string;

        if (!figmaToken) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Figma token required' }));
          return;
        }

        // Set CORS headers
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Figma-Token');

        // Check cache for GET requests
        const cacheKey = `${figmaToken.slice(-8)}:${figmaPath}`;
        if (cacheEnabled && req.method === 'GET') {
          cleanCache();
          const cached = responseCache.get(cacheKey);
          if (cached) {
            console.log(`[Figma Proxy] Cache hit: ${figmaPath}`);
            res.writeHead(200, {
              'Content-Type': cached.contentType,
              'X-Cache': 'HIT',
            });
            res.end(cached.data);
            return;
          }
        }

        // Check if we're still rate limited (with sanity check)
        const now = Date.now();
        if (rateLimitState.retryAfter > now && rateLimitState.retryAfter < now + 3600000) {
          // Valid rate limit: between now and 1 hour from now
          const waitSeconds = Math.ceil((rateLimitState.retryAfter - now) / 1000);
          console.log(`[Figma Proxy] Still rate limited, wait ${waitSeconds}s`);
          res.writeHead(429, {
            'Content-Type': 'application/json',
            'Retry-After': waitSeconds.toString(),
          });
          res.end(JSON.stringify({
            error: 'Rate limited',
            message: `Figma API rate limit. 잠시 후 다시 시도해 주세요 (${waitSeconds}초 후).`,
            retryAfter: waitSeconds,
          }));
          return;
        } else if (rateLimitState.retryAfter > 0) {
          // Invalid or expired rate limit state - reset it
          rateLimitState.retryAfter = 0;
          rateLimitState.lastError = 0;
        }

        try {
          const result = await makeFigmaRequest(figmaPath, figmaToken, req.method || 'GET', 0, maxRetries);

          // Handle rate limit response after all retries
          if (result.statusCode === 429) {
            // Ensure retryAfter is a reasonable value (default 60, max 3600)
            const retryAfter = (result.retryAfter && result.retryAfter > 0 && result.retryAfter <= 3600)
              ? result.retryAfter
              : 60;
            res.writeHead(429, {
              'Content-Type': 'application/json',
              'Retry-After': retryAfter.toString(),
            });
            res.end(JSON.stringify({
              error: 'Rate limited',
              message: `Figma API 요청 한도 초과. ${retryAfter}초 후 다시 시도해 주세요.`,
              retryAfter: retryAfter,
            }));
            return;
          }

          // Cache successful GET responses
          if (cacheEnabled && req.method === 'GET' && result.statusCode === 200) {
            responseCache.set(cacheKey, {
              data: result.data,
              contentType: result.contentType,
              timestamp: Date.now(),
            });
            console.log(`[Figma Proxy] Cached: ${figmaPath}`);
          }

          res.writeHead(result.statusCode, {
            'Content-Type': result.contentType,
            'X-Cache': 'MISS',
          });
          res.end(result.data);
        } catch (error) {
          console.error('[Figma Proxy] Error:', (error as Error).message);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Proxy error', message: (error as Error).message }));
        }
      });

      console.log('[Figma Proxy] Figma API proxy enabled at', basePath, '(cache:', cacheEnabled, ', maxRetries:', maxRetries, ')');
    },
  };
}
