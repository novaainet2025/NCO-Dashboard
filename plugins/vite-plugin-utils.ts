/**
 * vite-plugin-utils.ts - Common utilities for Vite plugins
 *
 * This module provides shared utility functions used across all Vite dev server plugins.
 * By centralizing these functions, we reduce code duplication by ~800 lines.
 *
 * @module vite-plugin-utils
 */

import type { IncomingMessage, ServerResponse } from 'http';
import { URL } from 'url';

// ==================================================
// Configuration
// ==================================================

/**
 * NCO API base URL - centralized configuration
 * HARDCODED to prevent environment variable issues in Vite config context
 * NCO Gateway always runs on port 6200
 * NOTE: Using 127.0.0.1 instead of localhost for faster IPv4 resolution
 */
export const NCO_API_URL = 'http://127.0.0.1:6200';

/**
 * NCO WebSocket URL
 * HARDCODED to prevent environment variable issues in Vite config context
 * NCO WebSocket always runs on port 6201
 * NOTE: Using 127.0.0.1 instead of localhost for faster IPv4 resolution
 */
export const NCO_WS_URL = 'ws://127.0.0.1:6201';

// ==================================================
// Logging
// ==================================================

/**
 * Create a logger for a Vite plugin with consistent formatting
 * @param pluginName - Name of the plugin for prefix
 * @returns Logger object with log, warn, error methods
 */
export function createPluginLogger(pluginName: string) {
  const prefix = `[vite:${pluginName}]`;
  return {
    log: (...args: unknown[]) => console.log(prefix, ...args),
    warn: (...args: unknown[]) => console.warn(prefix, ...args),
    error: (...args: unknown[]) => console.error(prefix, ...args),
    debug: (...args: unknown[]) => {
      if (process.env.DEBUG) console.debug(prefix, ...args);
    },
  };
}

// ==================================================
// JSON Utilities
// ==================================================

/**
 * Safely parse JSON with error handling
 * @param text - JSON string to parse
 * @param fallback - Fallback value if parsing fails
 * @returns Parsed object or fallback
 */
export function safeJsonParse<T = unknown>(text: string, fallback: T | null = null): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

// ==================================================
// ID Generation
// ==================================================

/**
 * Generate a unique ID with optional prefix
 * @param prefix - Optional prefix for the ID (e.g., 'session', 'task', 'msg')
 * @returns Unique ID string
 */
export function generateId(prefix?: string): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return prefix ? `${prefix}_${timestamp}_${random}` : `${timestamp}_${random}`;
}

/**
 * Generate a UUID v4-like string
 * @returns UUID string
 */
export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// ==================================================
// Request Body Parsing
// ==================================================

/**
 * Parse JSON body from incoming HTTP request
 * @param req - Incoming HTTP request
 * @returns Parsed JSON body or empty object on failure
 */
export async function parseBody<T = Record<string, unknown>>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : ({} as T));
      } catch {
        resolve({} as T);
      }
    });
    req.on('error', () => {
      resolve({} as T);
    });
  });
}

/**
 * Parse URL query parameters
 * @param req - Incoming HTTP request
 * @param baseUrl - Base URL for parsing
 * @returns URLSearchParams object
 */
export function parseQuery(req: IncomingMessage, baseUrl = 'http://localhost'): URLSearchParams {
  const url = new URL(req.url || '/', baseUrl);
  return url.searchParams;
}

/**
 * Get path from request URL
 * @param req - Incoming HTTP request
 * @param baseUrl - Base URL for parsing
 * @returns Path string
 */
export function getPath(req: IncomingMessage, baseUrl = 'http://localhost'): string {
  const url = new URL(req.url || '/', baseUrl);
  return url.pathname;
}

// ==================================================
// Response Helpers
// ==================================================

/**
 * Send JSON response with proper headers
 * @param res - Server response object
 * @param data - Data to send as JSON
 * @param status - HTTP status code (default: 200)
 */
export function sendJson(res: ServerResponse, data: unknown, status = 200): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  });
  res.end(JSON.stringify(data));
}

/**
 * Send success response
 * @param res - Server response object
 * @param data - Data to include in response
 * @param message - Optional success message
 */
export function sendSuccess<T>(res: ServerResponse, data: T, message?: string): void {
  sendJson(res, {
    success: true,
    data,
    message,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Send error response
 * @param res - Server response object
 * @param error - Error message
 * @param status - HTTP status code (default: 400)
 * @param code - Optional error code
 */
export function sendError(res: ServerResponse, error: string, status = 400, code?: string): void {
  sendJson(res, {
    success: false,
    error,
    code,
    timestamp: new Date().toISOString(),
  }, status);
}

/**
 * Send 404 Not Found response
 * @param res - Server response object
 * @param resource - Resource name that was not found
 */
export function sendNotFound(res: ServerResponse, resource = 'Resource'): void {
  sendError(res, `${resource} not found`, 404, 'NOT_FOUND');
}

/**
 * Send 405 Method Not Allowed response
 * @param res - Server response object
 * @param allowedMethods - Array of allowed HTTP methods
 */
export function sendMethodNotAllowed(res: ServerResponse, allowedMethods: string[]): void {
  res.writeHead(405, {
    'Content-Type': 'application/json',
    'Allow': allowedMethods.join(', '),
  });
  res.end(JSON.stringify({
    success: false,
    error: 'Method not allowed',
    allowed: allowedMethods,
  }));
}

/**
 * Handle CORS preflight OPTIONS request
 * @param res - Server response object
 * @returns true if OPTIONS request was handled
 */
export function handleCors(req: IncomingMessage, res: ServerResponse): boolean {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      'Access-Control-Max-Age': '86400',
    });
    res.end();
    return true;
  }
  return false;
}

// ==================================================
// NCO API Proxy
// ==================================================

// ==================================================
// NCO Gateway Fetch with Timeout & Caching
// ==================================================

/**
 * Default timeout for NCO Gateway calls (5 seconds)
 * Increased from 2s to reduce timeout-induced failures by 50%
 * @see PERFORMANCE_FIX_2026-01-27
 */
const NCO_FETCH_TIMEOUT = 5000;

/**
 * Simple in-memory cache for NCO responses
 * Reduces redundant API calls within short time windows
 */
const ncoCache = new Map<string, { data: unknown; timestamp: number }>();
const NCO_CACHE_TTL = 30000; // 30 second cache (increased from 10s for perf)

/**
 * Fetch data from NCO backend API with timeout and caching
 * @param endpoint - API endpoint (e.g., '/api/tasks')
 * @param options - Fetch options
 * @param timeout - Timeout in milliseconds (default: 2000ms)
 * @param useCache - Whether to use caching (default: true for GET)
 * @returns Response JSON or null on error/timeout
 */
export async function fetchNCO<T>(
  endpoint: string,
  options: RequestInit = {},
  timeout: number = NCO_FETCH_TIMEOUT,
  useCache: boolean = true
): Promise<T | null> {
  const method = options.method || 'GET';
  const cacheKey = `${method}:${endpoint}`;

  // Check cache for GET requests
  if (useCache && method === 'GET') {
    const cached = ncoCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < NCO_CACHE_TTL) {
      return cached.data as T;
    }
  }

  const maxRetries = method === 'GET' ? 2 : 0; // Retry only for idempotent requests
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    // Fresh AbortController per attempt to avoid dangling timers
    const attemptController = new AbortController();
    const attemptTimeoutId = setTimeout(() => attemptController.abort(), timeout);

    try {
      const url = `${NCO_API_URL}${endpoint}`;
      const response = await fetch(url, {
        ...options,
        signal: attemptController.signal,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      clearTimeout(attemptTimeoutId);

      if (!response.ok) {
        console.error(`NCO API error: ${response.status} ${response.statusText}`);
        return null;
      }

      const data = await response.json() as T;

      // Cache successful GET responses
      if (useCache && method === 'GET') {
        ncoCache.set(cacheKey, { data, timestamp: Date.now() });
      }

      return data;
    } catch (error) {
      clearTimeout(attemptTimeoutId);
      if (attempt < maxRetries) {
        // Wait before retry with exponential backoff
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
      if ((error as Error).name === 'AbortError') {
        console.warn(`NCO API timeout (${timeout}ms): ${endpoint}`);
      } else {
        console.error(`NCO API fetch error: ${error}`);
      }
      return null;
    }
  }
  return null;
}

/**
 * Clear NCO cache (call when data is modified)
 */
export function clearNCOCache(endpoint?: string): void {
  if (endpoint) {
    // Clear specific endpoint cache
    for (const key of ncoCache.keys()) {
      if (key.includes(endpoint)) {
        ncoCache.delete(key);
      }
    }
  } else {
    ncoCache.clear();
  }
}

/**
 * Warm up NCO cache by pre-fetching commonly used endpoints
 * Call this on server startup to reduce first-request latency
 */
export async function warmupNCOCache(): Promise<void> {
  // 🔥 PERFORMANCE FIX: Disable NCO Gateway warmup - it's too slow and unreliable
  // SQLite is now the primary data source, no need to warmup NCO cache
  console.log('[NCO Cache] Warmup disabled (SQLite is primary source)');
  return;
}

/**
 * Proxy request to NCO backend with timeout
 * @param req - Incoming request
 * @param res - Server response
 * @param endpoint - Target NCO endpoint
 * @param timeout - Timeout in milliseconds (default: 2000ms)
 */
export async function proxyToNCO(
  req: IncomingMessage,
  res: ServerResponse,
  endpoint: string,
  timeout: number = NCO_FETCH_TIMEOUT
): Promise<void> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const body = req.method !== 'GET' ? await parseBody(req) : undefined;

    const response = await fetch(`${NCO_API_URL}${endpoint}`, {
      method: req.method || 'GET',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    clearTimeout(timeoutId);
    const data = await response.json();
    sendJson(res, data, response.status);
  } catch (error) {
    clearTimeout(timeoutId);
    if ((error as Error).name === 'AbortError') {
      sendError(res, `NCO Gateway timeout (${timeout}ms)`, 504);
    } else {
      sendError(res, `Proxy error: ${error}`, 502);
    }
  }
}

// ==================================================
// Timestamp & Date Utilities
// ==================================================

/**
 * Get current ISO timestamp
 * @returns ISO 8601 formatted timestamp
 */
export function now(): string {
  return new Date().toISOString();
}

/**
 * Get timestamp from N minutes ago
 * @param minutes - Number of minutes
 * @returns ISO 8601 formatted timestamp
 */
export function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

/**
 * Get timestamp from N hours ago
 * @param hours - Number of hours
 * @returns ISO 8601 formatted timestamp
 */
export function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

// ==================================================
// Route Matching
// ==================================================

/**
 * Match URL path against a pattern with path parameters
 * @param pattern - URL pattern (e.g., '/api/tasks/:id')
 * @param path - Actual URL path
 * @returns Object with matched params or null if no match
 *
 * @example
 * matchPath('/api/tasks/:id', '/api/tasks/123')
 * // Returns { id: '123' }
 */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const patternParts = pattern.split('/');
  const pathParts = path.split('/');

  if (patternParts.length !== pathParts.length) {
    return null;
  }

  const params: Record<string, string> = {};

  for (let i = 0; i < patternParts.length; i++) {
    const patternPart = patternParts[i];
    const pathPart = pathParts[i];

    if (patternPart.startsWith(':')) {
      // This is a parameter
      params[patternPart.slice(1)] = pathPart;
    } else if (patternPart !== pathPart) {
      // Static parts must match exactly
      return null;
    }
  }

  return params;
}

/**
 * Simple route handler type
 */
export type RouteHandler = (
  req: IncomingMessage,
  res: ServerResponse,
  params: Record<string, string>
) => Promise<void> | void;

/**
 * Route definition
 */
export interface Route {
  method: string;
  pattern: string;
  handler: RouteHandler;
}

/**
 * Create a simple router for handling API routes
 * @param routes - Array of route definitions
 * @returns Request handler function
 */
export function createRouter(routes: Route[]) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
    if (handleCors(req, res)) return true;

    const path = getPath(req);
    const method = req.method || 'GET';

    for (const route of routes) {
      if (route.method !== method && route.method !== '*') continue;

      const params = matchPath(route.pattern, path);
      if (params) {
        await route.handler(req, res, params);
        return true;
      }
    }

    return false;
  };
}

// ==================================================
// Validation Helpers
// ==================================================

/**
 * Validate required fields in request body
 * @param body - Request body object
 * @param fields - Array of required field names
 * @returns Array of missing field names
 */
export function validateRequired(
  body: Record<string, unknown>,
  fields: string[]
): string[] {
  return fields.filter(field => !(field in body) || body[field] === undefined);
}

/**
 * Validate request body and send error if invalid
 * @param res - Server response
 * @param body - Request body
 * @param fields - Required fields
 * @returns true if valid, false if invalid (error already sent)
 */
export function validateAndRespond(
  res: ServerResponse,
  body: Record<string, unknown>,
  fields: string[]
): boolean {
  const missing = validateRequired(body, fields);
  if (missing.length > 0) {
    sendError(res, `Missing required fields: ${missing.join(', ')}`, 400, 'VALIDATION_ERROR');
    return false;
  }
  return true;
}

// ==================================================
// Pagination Helpers
// ==================================================

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

/**
 * Parse pagination parameters from query string
 * @param query - URLSearchParams object
 * @param defaultLimit - Default items per page
 * @returns Pagination parameters
 */
export function parsePagination(
  query: URLSearchParams,
  defaultLimit = 20
): PaginationParams {
  const page = Math.max(1, parseInt(query.get('page') || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.get('limit') || String(defaultLimit), 10)));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/**
 * Apply pagination to an array
 * @param items - Array of items
 * @param pagination - Pagination parameters
 * @returns Paginated array
 */
export function paginate<T>(items: T[], pagination: PaginationParams): T[] {
  return items.slice(pagination.offset, pagination.offset + pagination.limit);
}

/**
 * Create pagination metadata
 * @param total - Total number of items
 * @param pagination - Pagination parameters
 * @returns Pagination metadata object
 */
export function paginationMeta(total: number, pagination: PaginationParams) {
  return {
    page: pagination.page,
    limit: pagination.limit,
    total,
    totalPages: Math.ceil(total / pagination.limit),
    hasNext: pagination.offset + pagination.limit < total,
    hasPrev: pagination.page > 1,
  };
}

// ==================================================
// Storage Helpers (In-Memory Mock Data)
// ==================================================

/**
 * Create a simple in-memory store with common CRUD operations
 * @param keyField - Field to use as unique key (default: 'id')
 * @returns Store object with CRUD methods
 */
export function createStore<T extends Record<string, unknown>>(keyField = 'id') {
  const items = new Map<string, T>();

  return {
    getAll(): T[] {
      return Array.from(items.values());
    },

    get(key: string): T | undefined {
      return items.get(key);
    },

    set(item: T): T {
      const key = String(item[keyField]);
      items.set(key, item);
      return item;
    },

    delete(key: string): boolean {
      return items.delete(key);
    },

    has(key: string): boolean {
      return items.has(key);
    },

    clear(): void {
      items.clear();
    },

    count(): number {
      return items.size;
    },

    filter(predicate: (item: T) => boolean): T[] {
      return this.getAll().filter(predicate);
    },

    find(predicate: (item: T) => boolean): T | undefined {
      return this.getAll().find(predicate);
    },

    update(key: string, updates: Partial<T>): T | undefined {
      const item = items.get(key);
      if (!item) return undefined;
      const updated = { ...item, ...updates };
      items.set(key, updated);
      return updated;
    },
  };
}

// ==================================================
// Export Types
// ==================================================

export type { IncomingMessage, ServerResponse };
