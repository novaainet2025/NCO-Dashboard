/**
 * Vite Plugin: Observability Endpoints
 *
 * Provides health check and observability API endpoints for the dashboard.
 * These endpoints expose metrics, logs, and error reports for monitoring.
 */

import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';

interface ObservabilityData {
  metrics?: {
    performance?: Record<string, unknown>;
    api?: Array<{
      endpoint: string;
      method: string;
      duration: number;
      status: number;
      timestamp: number;
    }>;
  };
  logs?: Array<{
    correlationId: string;
    timestamp: number;
    method: string;
    url: string;
    status?: number;
    duration?: number;
    error?: string;
  }>;
  errors?: Array<{
    correlationId: string;
    timestamp: number;
    error: {
      name: string;
      message: string;
    };
    severity: string;
    tags: string[];
  }>;
}

export function viteObservabilityPlugin(): Plugin {
  return {
    name: 'vite-observability-plugin',
    configureServer(server) {
      // Health check endpoint
      server.middlewares.use(
        '/api/observability/health',
        async (req: IncomingMessage, res: ServerResponse) => {
          if (req.method !== 'GET') {
            res.writeHead(405, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
          }

          try {
            const health = {
              status: 'healthy',
              timestamp: Date.now(),
              uptime: process.uptime(),
              version: process.env.npm_package_version || '1.0.0',
              environment: process.env.NODE_ENV || 'development',
              memory: process.memoryUsage(),
            };

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(health));
          } catch (error) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                status: 'unhealthy',
                error: error instanceof Error ? error.message : 'Unknown error',
              })
            );
          }
        }
      );

      // Metrics endpoint
      server.middlewares.use(
        '/api/observability/metrics',
        async (req: IncomingMessage, res: ServerResponse) => {
          if (req.method !== 'GET') {
            res.writeHead(405, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
          }

          try {
            // In a real implementation, this would fetch from storage or a metrics service
            const metrics = {
              timestamp: Date.now(),
              performance: {
                // Core Web Vitals would be collected from client
                fcp: null,
                lcp: null,
                cls: null,
                fid: null,
                ttfb: null,
              },
              api: [],
              system: {
                memory: process.memoryUsage(),
                uptime: process.uptime(),
              },
            };

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(metrics));
          } catch (error) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                error: error instanceof Error ? error.message : 'Unknown error',
              })
            );
          }
        }
      );

      // Logs endpoint
      server.middlewares.use(
        '/api/observability/logs',
        async (req: IncomingMessage, res: ServerResponse) => {
          if (req.method === 'GET') {
            try {
              // In a real implementation, this would fetch from storage or a logging service
              const logs: ObservabilityData['logs'] = [];

              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ logs, total: logs.length }));
            } catch (error) {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: error instanceof Error ? error.message : 'Unknown error',
                })
              );
            }
          } else if (req.method === 'POST') {
            // Accept log entries from client
            let body = '';
            req.on('data', (chunk) => {
              body += chunk.toString();
            });
            req.on('end', () => {
              try {
                const logEntry = JSON.parse(body);
                // In a real implementation, this would store the log entry
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true }));
              } catch (error) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid JSON' }));
              }
            });
          } else {
            res.writeHead(405, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Method not allowed' }));
          }
        }
      );

      // Errors endpoint
      server.middlewares.use(
        '/api/observability/errors',
        async (req: IncomingMessage, res: ServerResponse) => {
          if (req.method === 'GET') {
            try {
              // In a real implementation, this would fetch from storage or an error tracking service
              const errors: ObservabilityData['errors'] = [];

              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ errors, total: errors.length }));
            } catch (error) {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: error instanceof Error ? error.message : 'Unknown error',
                })
              );
            }
          } else if (req.method === 'POST') {
            // Accept error reports from client
            let body = '';
            req.on('data', (chunk) => {
              body += chunk.toString();
            });
            req.on('end', () => {
              try {
                const errorReport = JSON.parse(body);
                // In a real implementation, this would store the error report
                // For now, just log it
                console.error('[Observability] Error report received:', errorReport);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true }));
              } catch (error) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid JSON' }));
              }
            });
          } else {
            res.writeHead(405, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Method not allowed' }));
          }
        }
      );

      // Summary endpoint
      server.middlewares.use(
        '/api/observability/summary',
        async (req: IncomingMessage, res: ServerResponse) => {
          if (req.method !== 'GET') {
            res.writeHead(405, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
          }

          try {
            const summary = {
              timestamp: Date.now(),
              health: {
                status: 'healthy',
                uptime: process.uptime(),
              },
              metrics: {
                totalRequests: 0,
                averageDuration: 0,
                errorRate: 0,
              },
              errors: {
                total: 0,
                critical: 0,
                recent: 0,
              },
              logs: {
                total: 0,
                errors: 0,
              },
            };

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(summary));
          } catch (error) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                error: error instanceof Error ? error.message : 'Unknown error',
              })
            );
          }
        }
      );
    },
  };
}
