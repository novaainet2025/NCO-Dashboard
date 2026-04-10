/**
 * Vite Security Middleware Plugin
 * Comprehensive security architecture:
 * 1. Helmet-like HTTP headers
 * 2. Per-route rate limiting
 * 3. Strict CORS policy
 * 4. Input validation middleware
 * 5. CSP headers
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import { z } from 'zod';

// ==================================================
// Rate Limiting (Per-Route)
// ==================================================

interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Max requests per window
  skipSuccessfulRequests?: boolean; // Don't count successful requests
  skipFailedRequests?: boolean; // Don't count failed requests
}

interface RateLimitStore {
  count: number;
  resetTime: number;
}

// In-memory rate limit store (per route + IP)
const rateLimitStore = new Map<string, RateLimitStore>();

// Default rate limit configurations per route
const rateLimitConfigs: Record<string, RateLimitConfig> = {
  // Strict limits for authentication endpoints
  '/api/auth': { windowMs: 15 * 60 * 1000, maxRequests: 5 }, // 5 requests per 15 minutes
  '/api/login': { windowMs: 15 * 60 * 1000, maxRequests: 5 },

  // Moderate limits for chat endpoints
  '/api/chat': { windowMs: 60 * 1000, maxRequests: 30 }, // 30 requests per minute
  '/api/chat/stream': { windowMs: 60 * 1000, maxRequests: 10 }, // 10 streams per minute

  // File operations
  '/api/file-tree': { windowMs: 60 * 1000, maxRequests: 60 }, // 60 requests per minute
  '/api/file-tree/write': { windowMs: 60 * 1000, maxRequests: 20 }, // 20 writes per minute

  // Task operations
  '/api/tasks': { windowMs: 60 * 1000, maxRequests: 100 }, // 100 requests per minute
  '/api/tasks/create': { windowMs: 60 * 1000, maxRequests: 20 }, // 20 creates per minute

  // Rate limit endpoints - high limit because multiple components poll this
  '/api/rate-limits': { windowMs: 60 * 1000, maxRequests: 300 },

  // Daemon and AI status - frequently polled by multiple components
  '/api/daemons': { windowMs: 60 * 1000, maxRequests: 300 },
  '/api/ai-live-status': { windowMs: 60 * 1000, maxRequests: 300 },
  '/api/ai-providers': { windowMs: 60 * 1000, maxRequests: 200 },

  // Skills marketplace - higher limit to prevent 429 during tool auto-trigger
  '/api/skills/marketplace': { windowMs: 60 * 1000, maxRequests: 200 }, // 200 requests per minute
  '/api/skills': { windowMs: 60 * 1000, maxRequests: 200 }, // 200 requests per minute

  // Default for all other API routes
  '/api': { windowMs: 60 * 1000, maxRequests: 100 }, // 100 requests per minute
};

/**
 * Get rate limit config for a route
 */
function getRateLimitConfig(path: string): RateLimitConfig | null {
  // Check exact matches first
  if (rateLimitConfigs[path]) {
    return rateLimitConfigs[path];
  }

  // Check prefix matches (most specific first)
  const sortedKeys = Object.keys(rateLimitConfigs).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    if (path.startsWith(key)) {
      return rateLimitConfigs[key];
    }
  }

  return null;
}

/**
 * Get client identifier (IP address)
 */
function getClientId(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return String(forwarded).split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

/**
 * Check rate limit for a request
 */
function checkRateLimit(
  req: IncomingMessage,
  path: string
): { allowed: boolean; remaining: number; resetTime: number } {
  const config = getRateLimitConfig(path);
  if (!config) {
    return { allowed: true, remaining: Infinity, resetTime: Date.now() };
  }

  const clientId = getClientId(req);
  const key = `${clientId}:${path}`;
  const now = Date.now();

  let store = rateLimitStore.get(key);

  // Initialize or reset if window expired
  if (!store || now >= store.resetTime) {
    store = {
      count: 0,
      resetTime: now + config.windowMs,
    };
    rateLimitStore.set(key, store);
  }

  // Check limit
  if (store.count >= config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: store.resetTime,
    };
  }

  // Increment counter
  store.count++;

  return {
    allowed: true,
    remaining: config.maxRequests - store.count,
    resetTime: store.resetTime,
  };
}

/**
 * Cleanup expired rate limit entries (run periodically)
 */
function cleanupRateLimits(): void {
  const now = Date.now();
  for (const [key, store] of rateLimitStore.entries()) {
    if (now >= store.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}

// Cleanup every 5 minutes
setInterval(cleanupRateLimits, 5 * 60 * 1000);

// ==================================================
// CORS Configuration
// ==================================================

const ALLOWED_ORIGINS = [
  'http://localhost:6260',
  'http://localhost:3000',
  'http://localhost:6202',
  'http://127.0.0.1:6260',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:6202',
  'http://host.docker.internal:6260',
  'http://host.docker.internal:6202',
];

const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'];
const ALLOWED_HEADERS = [
  'Content-Type',
  'Authorization',
  'X-Requested-With',
  'Accept',
  'Origin',
  'Cache-Control',
  'X-File-Name',
];

/**
 * Check if origin is allowed
 */
function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  return (
    ALLOWED_ORIGINS.includes(origin) ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:') ||
    origin.startsWith('http://host.docker.internal:')
  );
}

/**
 * Set CORS headers
 */
function setCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;

  if (isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (origin) {
    // Strict mode: reject unauthorized origins (but allow same-origin requests without origin header)
    res.setHeader('Access-Control-Allow-Origin', 'null');
  } else {
    // No origin header (same-origin request) - allow it
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  res.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS.join(', '));
  res.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS.join(', '));
  res.setHeader('Access-Control-Expose-Headers', 'X-RateLimit-Remaining, X-RateLimit-Reset');
  res.setHeader('Access-Control-Max-Age', '86400'); // 24 hours
}

// ==================================================
// Security Headers (Helmet-like)
// ==================================================

// Paths that need iframe embedding support (for preview functionality)
// NOTE: Since this is an SPA, the root page CSP applies to ALL client-side routes
// We must allow iframe for root (/) to enable iframe in any SPA route
const IFRAME_ALLOWED_PATHS = [
  '/', // SPA root - required for iframe to work in any client-side route (e.g., /web-downloader)
  '/index.html', // SPA entry point
  '/api/downloader/preview',
  '/api/web-downloader/preview',
  '/downloads', // Web downloader page (uses iframe for preview)
  '/web-downloader', // Alternative web downloader path
];

// Paths that should NOT have X-Frame-Options header at all (allow cross-origin iframe embedding)
const SKIP_XFRAME_OPTIONS_PATHS: string[] = [];

/**
 * Check if path should allow iframe embedding
 */
function shouldAllowIframe(path: string): boolean {
  return IFRAME_ALLOWED_PATHS.some((allowedPath) => path.startsWith(allowedPath));
}

/**
 * Set security headers
 */
function setSecurityHeaders(res: ServerResponse, isDev: boolean, path: string): void {
  // X-Content-Type-Options: Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // X-Frame-Options: Prevent clickjacking (skip for preview endpoints and proxy paths)
  const shouldSkipXFrameOptions = SKIP_XFRAME_OPTIONS_PATHS.some((p) => path.startsWith(p));
  if (!shouldSkipXFrameOptions) {
    if (!shouldAllowIframe(path)) {
      res.setHeader('X-Frame-Options', 'DENY');
    } else {
      // Allow same-origin iframe embedding for preview
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }
  }

  // [핵심] COOP/COEP 헤더 설정
  // - preview 엔드포인트: unsafe-none (iframe 임베딩 허용)
  // - vibe-coding 경로: credentialless, same-origin (WebContainer SharedArrayBuffer 필요)
  // - 기타 경로: credentialless, same-origin (기본 보안)
  if (shouldAllowIframe(path) && path.startsWith('/api/downloader/preview')) {
    // Preview 엔드포인트: iframe 임베딩 허용
    // [FIX] Cross-Origin Isolation 환경 호환성:
    // 부모 페이지가 'credentialless' 또는 'require-corp'일 경우, 
    // iframe도 동일한 수준이거나 더 엄격해야 함. 'unsafe-none'은 차단됨.
    // 따라서 credentialless를 사용하여 리소스 로드를 허용하면서 격리를 유지함.
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless'); 
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); // 리소스 접근 허용
  } else if (path.startsWith('/vibe-coding') || path.startsWith('/open-vibe')) {
    // Vibe Coding: WebContainer SharedArrayBuffer 필요
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  } else {
    // 기타 경로: 기본 보안 설정
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  }

  // X-XSS-Protection: Enable XSS filter (legacy browsers)
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Referrer-Policy: Control referrer information
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Permissions-Policy: Restrict browser features
  res.setHeader(
    'Permissions-Policy',
    'geolocation=(), microphone=(), camera=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), clipboard-read=(self), clipboard-write=(self)'
  );

  // Strict-Transport-Security (HSTS) - only in production
  if (!isDev) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  // X-DNS-Prefetch-Control: Disable DNS prefetching
  res.setHeader('X-DNS-Prefetch-Control', 'off');

  // X-Download-Options: Prevent IE from executing downloads
  res.setHeader('X-Download-Options', 'noopen');

  // X-Permitted-Cross-Domain-Policies: Restrict cross-domain policies
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
}

// ==================================================
// Content Security Policy (CSP)
// ==================================================

/**
 * Generate CSP header
 */
function getCSPHeader(isDev: boolean, path: string): string {
  // For preview endpoints and pages with iframes, use a more permissive CSP
  if (shouldAllowIframe(path)) {
    return [
      // ★ [FIX] srcdoc 미리보기에서 외부 리소스 로드 허용
      // Framer 사이트 등 외부 리소스(이미지, 폰트, 스크립트, API)가 필요함
      "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: http: https:",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: http: https:", // 외부 스크립트 허용
      "style-src 'self' 'unsafe-inline' http: https:", // 외부 스타일 허용
      "img-src 'self' data: blob: http: https:", // 외부 이미지 허용
      "font-src 'self' data: http: https:", // 외부 폰트 허용
      "media-src 'self' data: blob: http: https:", // 외부 미디어 허용
      "connect-src 'self' ws: wss: http: https:", // 외부 API/WebSocket 연결 허용
      "frame-src 'self' blob: http: https:", // 외부 iframe 허용 + blob: for IsolatedPreview
      "worker-src 'self' blob:", // Monaco web workers
      "object-src 'none'",
      "base-uri *", // base 태그 URL 제한 해제 (srcdoc에서 외부 base href 사용)
      "form-action 'self'",
      "frame-ancestors 'self' http://localhost:* http://127.0.0.1:* http://0.0.0.0:*", // Allow iframe embedding from localhost
    ].join('; ');
  }

  const baseDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://cdn.jsdelivr.net", // unsafe-eval for Vite HMR, blob: for Monaco workers, cdn for Monaco
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net", // unsafe-inline needed for Tailwind
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://cdn.jsdelivr.net",
    "connect-src 'self' ws://localhost:6201 ws://localhost:6260 http://localhost:6200 http://localhost:5678 http://localhost:6202 http://host.docker.internal:*",
    "frame-src 'self' blob:", // Allow blob: for IsolatedPreview
    "worker-src 'self' blob:", // Monaco web workers
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ];

  // In development, allow more for HMR
  if (isDev) {
    baseDirectives.push("connect-src 'self' ws://localhost:* http://localhost:*");
    baseDirectives.push(
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://cdn.jsdelivr.net http://localhost:*"
    );
  }

  return baseDirectives.join('; ');
}

/**
 * Set CSP header
 */
function setCSPHeader(res: ServerResponse, isDev: boolean, path: string): void {
  res.setHeader('Content-Security-Policy', getCSPHeader(isDev, path));
}

// ==================================================
// Input Validation Middleware
// ==================================================

/**
 * Common validation schemas
 */
const validationSchemas = {
  // UUID validation
  uuid: z.string().uuid(),

  // ID validation (alphanumeric with dashes/underscores)
  id: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-zA-Z0-9_-]+$/),

  // Email validation
  email: z.string().email(),

  // URL validation
  url: z.string().url(),

  // File path validation (prevent path traversal)
  filePath: z
    .string()
    .min(1)
    .max(1000)
    .refine((path) => !path.includes('..') && !path.startsWith('/') && !path.includes('\\'), {
      message: 'Invalid file path',
    }),

  // Pagination params
  pagination: z.object({
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),

  // Common request body structure
  requestBody: z.object({
    id: z.string().optional(),
    data: z.unknown().optional(),
  }),
};

/**
 * Validate request body against schema
 * Note: This function consumes the request stream. Use only when body validation is needed.
 */
async function validateBody<T>(
  req: IncomingMessage,
  schema: z.ZodSchema<T>
): Promise<{ success: true; data: T } | { success: false; error: string }> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        const parsed = body ? JSON.parse(body) : {};
        const validated = schema.parse(parsed);
        resolve({ success: true, data: validated });
      } catch (error) {
        if (error instanceof z.ZodError) {
          resolve({
            success: false,
            error: `Validation error: ${error.issues.map((e: z.ZodIssue) => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
          });
        } else {
          resolve({
            success: false,
            error: `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
          });
        }
      }
    });
    req.on('error', (err) => {
      resolve({
        success: false,
        error: `Request error: ${err.message}`,
      });
    });
  });
}

/**
 * Validate query parameters against schema
 */
function validateQuery<T>(
  req: IncomingMessage,
  schema: z.ZodSchema<T>
): { success: true; data: T } | { success: false; error: string } {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const params: Record<string, string> = {};

    url.searchParams.forEach((value, key) => {
      params[key] = value;
    });

    const validated = schema.parse(params);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: `Query validation error: ${error.issues.map((e: z.ZodIssue) => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
      };
    }
    return {
      success: false,
      error: `Invalid query: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

// ==================================================
// Main Middleware
// ==================================================

export function viteSecurityMiddlewarePlugin(): Plugin {
  const isDev = process.env.NODE_ENV === 'development';

  return {
    name: 'vite-security-middleware',
    configureServer(server: ViteDevServer) {
      // Apply security middleware early in the chain
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] || '/';

        // Skip security for static assets and HMR
        if (
          path.startsWith('/@') ||
          path.startsWith('/node_modules/') ||
          path.startsWith('/src/') ||
          path.endsWith('.js') ||
          path.endsWith('.css') ||
          path.endsWith('.map') ||
          path === '/favicon.ico'
        ) {
          return next();
        }


        // Skip security for static assets and HMR


        // Handle CORS preflight
        if (req.method === 'OPTIONS') {
          setCorsHeaders(req, res);
          res.writeHead(204);
          res.end();
          return;
        }

        // Set security headers (pass path for iframe-allow list)
        setSecurityHeaders(res, isDev, path);

        // Set CSP header (pass path for iframe-allow list)
        setCSPHeader(res, isDev, path);

        // Set CORS headers
        setCorsHeaders(req, res);

        // Rate limiting for API routes
        if (path.startsWith('/api/')) {
          const rateLimit = checkRateLimit(req, path);

          // Set rate limit headers
          res.setHeader('X-RateLimit-Remaining', String(rateLimit.remaining));
          res.setHeader('X-RateLimit-Reset', String(Math.ceil(rateLimit.resetTime / 1000)));

          if (!rateLimit.allowed) {
            res.writeHead(429, {
              'Content-Type': 'application/json',
              'Retry-After': String(Math.ceil((rateLimit.resetTime - Date.now()) / 1000)),
            });
            res.end(
              JSON.stringify({
                success: false,
                error: 'Too many requests',
                message: 'Rate limit exceeded. Please try again later.',
                retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
              })
            );
            return;
          }
        }

        // Continue to next middleware
        next();
      });
    },
  };
}

// Export validation utilities
export { validationSchemas, validateBody, validateQuery };
