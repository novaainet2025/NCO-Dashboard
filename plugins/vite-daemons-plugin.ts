/**
 * vite-daemons-plugin.ts - NCO Daemons Plugin
 *
 * Provides daemon-related endpoints by proxying to NCO Gateway.
 * Returns empty structures when NCO Gateway is unavailable (no mock data).
 *
 * Endpoints:
 * - GET /api/daemons/by-workspace - Daemon status by workspace
 * - GET /api/daemons - List all daemons
 */

import type { Plugin, ViteDevServer } from 'vite';

// Default AI providers
// Note: Include both provider IDs AND base daemon names for proper matching
// Provider IDs: claude-code, cursor-agent (used in UI)
// Base daemon names: claude, cursor (used in PM2 process names like nco-claude-worker)
const AI_PROVIDERS = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'claude', 'copilot', 'cursor-agent', 'cursor', 'aider', 'opencode'];

/**
 * Generate empty workspace structure when NCO Gateway is unavailable
 * Returns empty structure instead of mock data to indicate no connection
 */
function generateEmptyWorkspaces() {
  return [
    {
      id: 'global',
      name: 'Global Workspace',
      daemons: [],
      active_daemon_count: 0,
      total_daemon_count: 0,
    },
  ];
}

/**
 * Direct fetch to NCO Gateway with timeout
 * This bypasses the utility function for more reliable daemon status
 */
async function fetchNCODirect(endpoint: string): Promise<any> {
  // Using 127.0.0.1 for faster IPv4 resolution (avoids IPv6 timeout on localhost)
  const NCO_API_URL = 'http://127.0.0.1:6200';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);

  try {
    const response = await fetch(`${NCO_API_URL}${endpoint}`, {
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
    });
    clearTimeout(timeout);

    if (!response.ok) {
      console.error(`[DaemonsPlugin] NCO API error: ${response.status}`);
      return null;
    }

    return await response.json();
  } catch (error: any) {
    clearTimeout(timeout);
    if (error.name === 'AbortError') {
      console.log('[DaemonsPlugin] NCO Gateway request timeout');
    } else {
      console.error(`[DaemonsPlugin] NCO fetch error: ${error.message}`);
    }
    return null;
  }
}

/**
 * Convert flat daemons array to workspace structure
 */
function convertDaemonsToWorkspaces(daemons: any[]): any[] {
  // Filter to only AI worker daemons
  // Check both with and without hyphens for compatibility
  const aiDaemons = daemons
    .filter((d) => {
      const name = d.name.toLowerCase();
      return AI_PROVIDERS.some((ai) => name.includes(ai) || name.includes(ai.replace('-', '')));
    })
    .map((d) => {
      // Extract provider name from daemon name
      const providerName = d.name.replace('nco-', '').replace('-worker', '').toLowerCase();

      return {
        name: d.name,
        status: d.status || 'unknown',
        running: d.status === 'online',
        pid: d.pid || null,
        uptime: d.uptime || null,
        available: true,
        queue_length: 0,
        queue_name: `nco:queue:${providerName}`,
        workspace_id: 'global',
        ai_status: d.status === 'online' ? 'ready' : 'offline',
        status_message: d.status === 'online' ? 'Running' : 'Stopped',
        rate_limit_info: null,
        token_limit_info: null,
        throttled: false,
        cpu: d.cpu,
        memory: d.memory,
        restarts: d.restarts,
        version: d.version,
      };
    });

  if (aiDaemons.length === 0) {
    // No AI daemons found, return empty structure
    return generateEmptyWorkspaces();
  }

  return [
    {
      id: 'global',
      name: 'Global Workspace',
      daemons: aiDaemons,
      active_daemon_count: aiDaemons.filter((d) => d.running).length,
      total_daemon_count: aiDaemons.length,
    },
  ];
}

export function daemonsPlugin(): Plugin {
  return {
    name: 'daemons-mock-plugin',
    configureServer(server: ViteDevServer) {
      /**
       * GET /api/daemons/by-workspace
       * Returns daemon status grouped by workspace
       * Falls back to /api/daemons if by-workspace endpoint unavailable
       * Falls back to mock data if NCO Gateway is completely unavailable
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/daemons/by-workspace')) return next();
        if (req.method !== 'GET') return next();

        try {
          // Try both endpoints in parallel to avoid sequential 1.5s+1.5s timeouts
          const [byWsResult, flatResult] = await Promise.allSettled([
            fetchNCODirect('/api/daemons/by-workspace'),
            fetchNCODirect('/api/daemons'),
          ]);

          // Prefer by-workspace response
          const ncoData = byWsResult.status === 'fulfilled' ? byWsResult.value : null;
          if (ncoData && ncoData.data?.workspaces?.length > 0) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(ncoData));
            return;
          }

          // Fallback to flat daemons (already fetched in parallel)
          const daemonsData = flatResult.status === 'fulfilled' ? flatResult.value : null;
          if (daemonsData && daemonsData.daemons?.length > 0) {
            console.log('[DaemonsPlugin] Converting flat daemons to workspace structure');
            const workspaces = convertDaemonsToWorkspaces(daemonsData.daemons);

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                data: {
                  workspaces,
                  total: workspaces.length,
                },
                _converted: true,
              })
            );
            return;
          }

          // NCO Gateway unavailable - return empty structure
          console.warn('[DaemonsPlugin] NCO Gateway unavailable, returning empty structure');

          const emptyWorkspaces = generateEmptyWorkspaces();

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              data: {
                workspaces: emptyWorkspaces,
                total: emptyWorkspaces.length,
              },
              _ncoUnavailable: true,
              _message: 'NCO Gateway not connected. No daemon data available.',
            })
          );
        } catch (error: any) {
          console.error('[DaemonsPlugin] Error:', error);

          // Return empty structure on error
          const emptyWorkspaces = generateEmptyWorkspaces();

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              data: {
                workspaces: emptyWorkspaces,
                total: emptyWorkspaces.length,
              },
              _ncoUnavailable: true,
              _error: error.message,
            })
          );
        }
      });

      /**
       * GET /api/daemons
       * Returns flat list of all daemons
       * Falls back to mock data if NCO Gateway is unavailable
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        // Only handle exact /api/daemons or /api/daemons?... not /api/daemons/
        if (!reqUrl.startsWith('/api/daemons') || reqUrl.startsWith('/api/daemons/')) return next();
        if (req.method !== 'GET') return next();

        try {
          // Try to fetch from NCO Gateway first (using direct fetch)
          const ncoData = await fetchNCODirect('/api/daemons');

          if (ncoData) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(ncoData));
            return;
          }

          // NCO Gateway unavailable - return empty array
          console.warn('[DaemonsPlugin] NCO Gateway unavailable for /api/daemons');

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              daemons: [],
              total: 0,
              _ncoUnavailable: true,
              _message: 'NCO Gateway not connected. No daemon data available.',
            })
          );
        } catch (error: any) {
          console.error('[DaemonsPlugin] Error:', error);

          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              daemons: [],
              total: 0,
              _ncoUnavailable: true,
              _error: error.message,
            })
          );
        }
      });

      /**
       * POST /api/health/restart
       * Mock response for daemon restart when NCO Gateway unavailable
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/health/restart')) return next();
        if (req.method !== 'POST') return next();

        try {
          // Try NCO Gateway first (using direct fetch)
          const ncoData = await fetchNCODirect('/api/health/restart');
          if (ncoData) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(ncoData));
            return;
          }

          // Mock response
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              error: {
                message: 'NCO Gateway not connected. Cannot restart daemon.',
              },
              _ncoUnavailable: true,
            })
          );
        } catch (error: any) {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              error: { message: error.message },
              _mock: true,
            })
          );
        }
      });

      /**
       * GET /api/health/rate-limit-check
       * Mock response for rate limit check when NCO Gateway unavailable
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/health/rate-limit-check')) return next();
        if (req.method !== 'GET') return next();

        try {
          const ncoData = await fetchNCODirect('/api/health/rate-limit-check');
          if (ncoData) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(ncoData));
            return;
          }

          // NCO Gateway unavailable - return empty results
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              data: { results: [] },
              _ncoUnavailable: true,
              _message: 'NCO Gateway not connected. No rate limit data available.',
            })
          );
        } catch (error: any) {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: false,
              error: { message: error.message },
              _mock: true,
            })
          );
        }
      });

      /**
       * POST /api/daemons/start-all
       * Mock response for start all daemons
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/daemons/start-all')) return next();
        if (req.method !== 'POST') return next();

        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            success: false,
            error: {
              message: 'NCO Gateway not connected. Cannot start daemons.',
            },
            _ncoUnavailable: true,
          })
        );
      });

      /**
       * POST /api/daemons/stop-all
       * Mock response for stop all daemons
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/daemons/stop-all')) return next();
        if (req.method !== 'POST') return next();

        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            success: false,
            error: {
              message: 'NCO Gateway not connected. Cannot stop daemons.',
            },
            _ncoUnavailable: true,
          })
        );
      });

      /**
       * POST /api/daemons/restart-all
       * Mock response for restart all daemons
       */
      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        if (!reqUrl.startsWith('/api/daemons/restart-all')) return next();
        if (req.method !== 'POST') return next();

        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            success: false,
            error: {
              message: 'NCO Gateway not connected. Cannot restart daemons.',
            },
            _ncoUnavailable: true,
          })
        );
      });
    },
  };
}
