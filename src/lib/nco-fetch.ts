/**
import { Check } from 'lucide-react';

 * NCO-ONLY Mode Fetch Helper
 *
 * This module provides a fetch wrapper that handles NCO-only mode gracefully.
 * When an endpoint is not supported in NCO Gateway, it returns empty data
 * without making a network request, preventing 404 errors.
 */

// Endpoints that are NOT available in NCO Gateway
// These patterns return empty data without making network requests
const NCO_UNSUPPORTED_PATTERNS = [
  '/api/stats',
  // '/api/tasks' is NOW SUPPORTED - NCO Gateway provides GET/POST /api/tasks
  '/api/workspaces',
  '/api/ai-leaderboard',
  '/api/ai-performance',
  '/api/performance-stats',
  '/api/system-status',
  '/api/ai-models',
  // '/api/mcps' is NOW SUPPORTED - Vite plugin handles MCP operations
  // '/api/skills' is NOW SUPPORTED - Vite plugin handles skill operations
  '/api/file-tree',
  '/api/task-master',
  '/api/task-manager',
  '/api/events',
  '/api/monitoring',
  '/api/environment/badge',
  '/api/queues',
];

// Endpoints that ARE supported in NCO Gateway
const NCO_SUPPORTED_PATTERNS = [
  '/api/rate-limits',
  '/api/daemons',
  '/api/health',
  '/api/chat/ais',
  '/api/chat/',  // All chat endpoints
  '/api/tasks',  // Task submission and status (GET/POST /api/tasks)
  '/api/mcps',   // MCP operations (handled by Vite plugin)
  '/api/skills', // Skills operations (handled by Vite plugin)
  '/api/history',  // Learning history APIs (handled by Vite plugin)
  '/api/self-evolving',  // Self-evolving/knowledge APIs (handled by Vite plugin)
];

// Default responses for unsupported endpoints
const DEFAULT_RESPONSES: Record<string, unknown> = {
  '/api/stats': { total: 0, pending: 0, running: 0, completed: 0, failed: 0, invalid: 0, byAI: {} },
  '/api/tasks': { tasks: [], total: 0, returned: 0, success: true },
  '/api/workspaces': { workspaces: [], success: true },
  '/api/ai-leaderboard': { success: true, data: [] },
  '/api/ai-performance': { success: true, data: [] },
  '/api/performance-stats': { success: true },
  '/api/system-status': { status: 'nco-only', message: 'NCO-only mode' },
  '/api/ai-models': { success: true, models: [] },
  '/api/mcps': { mcps: [], success: true },
  '/api/skills': { skills: [], success: true },
  '/api/skills/search': { skills: [], success: true },
  '/api/skills/download-stats': { total_downloads: 0, unique_skills: 0, top_10: [] },
  '/api/file-tree/workspaces': { workspaces: [], success: true },
  '/api/file-tree': { success: true, tree: null },
  '/api/task-master/stats': { success: true, stats: { totalCreated: 0, totalCompleted: 0, totalDelegated: 0, byStatus: {}, byAI: {} } },
  '/api/task-master/workspaces': { success: true, workspaces: [] },
  '/api/task-master/tasks': { success: true, tasks: [] },
  '/api/task-master': { success: true },
  '/api/task-manager': { success: true, workspaces: [] },
  '/api/events': { events: [], success: true },
  '/api/monitoring': { success: true },
  '/api/environment/badge': { badge: 'NCO-Only', environment: 'nco-only' },
  '/api/queues': { queues: [], success: true },
};

/**
 * Check if an endpoint is supported in NCO-only mode
 */
export function isNCOSupported(url: string): boolean {
  // Check if it matches a supported pattern
  for (const pattern of NCO_SUPPORTED_PATTERNS) {
    if (url.includes(pattern)) {
      return true;
    }
  }

  // Check if it matches an unsupported pattern
  for (const pattern of NCO_UNSUPPORTED_PATTERNS) {
    if (url.includes(pattern)) {
      return false;
    }
  }

  // Default to supported for unknown endpoints
  return true;
}

/**
 * Get default response for unsupported endpoint
 */
export function getNCODefaultResponse(url: string): unknown | null {
  // Try exact match first
  for (const [pattern, response] of Object.entries(DEFAULT_RESPONSES)) {
    if (url.startsWith(pattern) || url.includes(pattern)) {
      return response;
    }
  }
  return null;
}

/**
 * NCO-aware fetch wrapper
 * Returns empty data for unsupported endpoints without making network requests
 */
export async function ncoFetch(
  url: string,
  options?: RequestInit
): Promise<Response> {
  // If endpoint is not supported, return a mock response with default data
  if (!isNCOSupported(url)) {
    const defaultData = getNCODefaultResponse(url) || { success: true };
    return new Response(JSON.stringify(defaultData), {
      status: 200,
      statusText: 'OK',
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Otherwise, make the actual fetch request
  return fetch(url, options);
}

/**
 * NCO-aware fetch with JSON parsing
 * Returns typed data with automatic fallback for unsupported endpoints
 */
export async function ncoFetchJSON<T>(
  url: string,
  options?: RequestInit
): Promise<{ success: boolean; data?: T; error?: string }> {
  try {
    const response = await ncoFetch(url, options);

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
