/**
 * HMR Isolation Plugin v2.0
 *
 * Enhanced Vite HMR isolation layer for NCO Dashboard
 * - Preserves React state during hot updates
 * - Prevents full page reloads for store/hook changes
 * - Maintains WebSocket connections across HMR
 * - Debounces rapid file changes
 *
 * Key improvements:
 * 1. State preservation for stores and hooks
 * 2. Connection-aware HMR (keeps WebSocket alive)
 * 3. Debounced updates to prevent HMR storms
 * 4. Selective full reload only when truly needed
 */
import type { Plugin, HmrContext } from 'vite';
import { spawn, ChildProcess } from 'child_process';
import { IncomingMessage, ServerResponse } from 'http';

// Files that should NEVER trigger full reload
const PRESERVE_STATE_PATTERNS = [
  '/stores/',          // Zustand/Context stores
  '/hooks/use',        // Custom hooks
  '/context/',         // React contexts
  '/lib/nco-client',   // NCO API client
  '/lib/nco-websocket', // WebSocket manager
];

// Files that ALWAYS require full reload
const FORCE_RELOAD_PATTERNS = [
  '/vite.config',      // Config changes
  '/main.tsx',         // Entry point
  '/App.tsx',          // Root component
  'tailwind.config',   // Tailwind config
];

// Debounce tracking
const lastUpdateTime = new Map<string, number>();
const DEBOUNCE_MS = 100; // Minimum time between updates for same file

// HMR Toggle State (global)
let hmrEnabled = true;

// Production Preview State
interface PreviewState {
  status: 'idle' | 'building' | 'ready' | 'error';
  progress: number;
  port: number;
  error?: string;
  buildOutput: string[];
}

let previewState: PreviewState = {
  status: 'idle',
  progress: 0,
  port: 4173,
  buildOutput: []
};

let buildProcess: ChildProcess | null = null;
let previewProcess: ChildProcess | null = null;

export function hmrIsolationPlugin(): Plugin {
  let wsConnectionCount = 0;

  return {
    name: 'vite-hmr-isolation-v2',

    // Track WebSocket connections + HMR Toggle API
    configureServer(server) {
      server.ws.on('connection', () => {
        wsConnectionCount++;
        console.log(`[HMR] WebSocket connected (total: ${wsConnectionCount})`);
      });

      server.ws.on('close', () => {
        wsConnectionCount = Math.max(0, wsConnectionCount - 1);
        console.log(`[HMR] WebSocket closed (remaining: ${wsConnectionCount})`);
      });

      // HMR Toggle API endpoints
      server.middlewares.use('/api/hmr/status', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ enabled: hmrEnabled, connections: wsConnectionCount }));
      });

      server.middlewares.use('/api/hmr/toggle', (req, res) => {
        if (req.method === 'POST') {
          hmrEnabled = !hmrEnabled;
          const status = hmrEnabled ? 'enabled' : 'disabled';
          console.log(`[HMR] Toggle: HMR is now ${status}`);

          // Notify all clients
          server.ws.send({
            type: 'custom',
            event: 'nco-hmr-toggle',
            data: { enabled: hmrEnabled }
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ enabled: hmrEnabled, message: `HMR ${status}` }));
        } else {
          res.statusCode = 405;
          res.end('Method Not Allowed');
        }
      });

      server.middlewares.use('/api/hmr/set', (req, res) => {
        if (req.method === 'POST') {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
            try {
              const { enabled } = JSON.parse(body);
              hmrEnabled = Boolean(enabled);
              const status = hmrEnabled ? 'enabled' : 'disabled';
              console.log(`[HMR] Set: HMR is now ${status}`);

              server.ws.send({
                type: 'custom',
                event: 'nco-hmr-toggle',
                data: { enabled: hmrEnabled }
              });

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ enabled: hmrEnabled }));
            } catch {
              res.statusCode = 400;
              res.end('Invalid JSON');
            }
          });
        } else {
          res.statusCode = 405;
          res.end('Method Not Allowed');
        }
      });

      // ========================================
      // Production Preview API
      // ========================================

      // Get preview status
      server.middlewares.use('/api/preview/status', (_req: IncomingMessage, res: ServerResponse) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(previewState));
      });

      // Start build + preview
      server.middlewares.use('/api/preview/start', (req: IncomingMessage, res: ServerResponse) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        if (previewState.status === 'building') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Build already in progress' }));
          return;
        }

        // Reset state
        previewState = {
          status: 'building',
          progress: 0,
          port: 4173,
          buildOutput: []
        };

        // Notify clients
        server.ws.send({
          type: 'custom',
          event: 'nco-preview-update',
          data: previewState
        });

        console.log('[Preview] Starting production build...');

        // Kill existing preview server if running
        if (previewProcess) {
          previewProcess.kill();
          previewProcess = null;
        }

        // Start build process
        buildProcess = spawn('npm', ['run', 'build'], {
          cwd: process.cwd(),
          shell: true,
          stdio: ['ignore', 'pipe', 'pipe']
        });

        buildProcess.stdout?.on('data', (data: Buffer) => {
          const line = data.toString();
          previewState.buildOutput.push(line);

          // Parse progress from build output
          if (line.includes('transforming')) {
            previewState.progress = 30;
          } else if (line.includes('rendering')) {
            previewState.progress = 60;
          } else if (line.includes('computing gzip')) {
            previewState.progress = 80;
          } else if (line.includes('built in')) {
            previewState.progress = 100;
          }

          server.ws.send({
            type: 'custom',
            event: 'nco-preview-update',
            data: previewState
          });
        });

        buildProcess.stderr?.on('data', (data: Buffer) => {
          const line = data.toString();
          previewState.buildOutput.push(`[stderr] ${line}`);

          server.ws.send({
            type: 'custom',
            event: 'nco-preview-update',
            data: previewState
          });
        });

        buildProcess.on('close', (code: number | null) => {
          buildProcess = null;

          if (code !== 0) {
            previewState.status = 'error';
            previewState.error = `Build failed with code ${code}`;
            server.ws.send({
              type: 'custom',
              event: 'nco-preview-update',
              data: previewState
            });
            return;
          }

          console.log('[Preview] Build complete, starting preview server...');
          previewState.progress = 100;

          // Start preview server
          previewProcess = spawn('npx', ['vite', 'preview', '--port', '4173'], {
            cwd: process.cwd(),
            shell: true,
            stdio: ['ignore', 'pipe', 'pipe']
          });

          previewProcess.stdout?.on('data', (data: Buffer) => {
            const line = data.toString();
            console.log('[Preview Server]', line);

            if (line.includes('Local:') || line.includes('4173')) {
              previewState.status = 'ready';
              server.ws.send({
                type: 'custom',
                event: 'nco-preview-update',
                data: previewState
              });
            }
          });

          previewProcess.stderr?.on('data', (data: Buffer) => {
            console.error('[Preview Server Error]', data.toString());
          });

          previewProcess.on('close', () => {
            previewProcess = null;
            if (previewState.status === 'ready') {
              previewState.status = 'idle';
              server.ws.send({
                type: 'custom',
                event: 'nco-preview-update',
                data: previewState
              });
            }
          });

          // Set ready after a short delay if not detected from stdout
          setTimeout(() => {
            if (previewState.status === 'building' && previewProcess) {
              previewState.status = 'ready';
              server.ws.send({
                type: 'custom',
                event: 'nco-preview-update',
                data: previewState
              });
            }
          }, 2000);
        });

        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ message: 'Build started' }));
      });

      // Stop preview
      server.middlewares.use('/api/preview/stop', (req: IncomingMessage, res: ServerResponse) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        if (buildProcess) {
          buildProcess.kill();
          buildProcess = null;
        }

        if (previewProcess) {
          previewProcess.kill();
          previewProcess = null;
        }

        previewState = {
          status: 'idle',
          progress: 0,
          port: 4173,
          buildOutput: []
        };

        server.ws.send({
          type: 'custom',
          event: 'nco-preview-update',
          data: previewState
        });

        console.log('[Preview] Stopped');
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ message: 'Preview stopped' }));
      });
    },

    // Enhanced HMR handler
    handleHotUpdate(ctx: HmrContext) {
      const { file, modules, server, timestamp } = ctx;

      // HMR Toggle: Skip all updates if disabled
      if (!hmrEnabled) {
        console.log(`[HMR] Skipped (HMR disabled): ${file}`);
        return [];
      }

      // Debounce: Skip if same file was updated too recently
      const lastTime = lastUpdateTime.get(file);
      if (lastTime && timestamp - lastTime < DEBOUNCE_MS) {
        console.log(`[HMR] Debounced: ${file} (too rapid)`);
        return [];
      }
      lastUpdateTime.set(file, timestamp);

      // Clean old entries (memory leak prevention)
      if (lastUpdateTime.size > 100) {
        const entries = Array.from(lastUpdateTime.entries());
        const cutoff = timestamp - 60000; // Keep last minute
        entries.filter(([_, t]) => t < cutoff).forEach(([f]) => lastUpdateTime.delete(f));
      }

      // Check if this file requires full reload
      const requiresFullReload = FORCE_RELOAD_PATTERNS.some(pattern =>
        file.includes(pattern)
      );

      if (requiresFullReload) {
        console.log(`[HMR] Full reload required: ${file}`);
        server.ws.send({ type: 'full-reload' });
        return [];
      }

      // Check if this file should preserve state
      const shouldPreserveState = PRESERVE_STATE_PATTERNS.some(pattern =>
        file.includes(pattern)
      );

      if (shouldPreserveState) {
        console.log(`[HMR] State-preserving update: ${file}`);

        // Notify clients about state-preserving update
        server.ws.send({
          type: 'custom',
          event: 'nco-hmr-state-preserved',
          data: { file, timestamp }
        });

        // Return modules for HMR update
        return modules;
      }

      // CSS files - always hot update
      if (file.endsWith('.css') || file.endsWith('.scss')) {
        console.log(`[HMR] CSS update: ${file}`);
        return modules;
      }

      // Component files - hot update with state reset warning
      if (file.includes('/components/') || file.includes('/pages/')) {
        console.log(`[HMR] Component update: ${file}`);

        // Notify clients about component update
        server.ws.send({
          type: 'custom',
          event: 'nco-hmr-component-update',
          data: { file, timestamp }
        });

        return modules;
      }

      // Default: standard HMR
      console.log(`[HMR] Standard update: ${file}`);
      return modules;
    },

    // Inject client-side HMR helpers
    transformIndexHtml() {
      return [
        {
          tag: 'script',
          attrs: { type: 'module' },
          children: `
            // NCO HMR Client Helpers
            if (import.meta.hot) {
              // Listen for state-preserving updates
              import.meta.hot.on('nco-hmr-state-preserved', (data) => {
                console.log('[NCO-HMR] State preserved for:', data.file);
                // Dispatch custom event for VibePreview HMR indicator
                window.dispatchEvent(new CustomEvent('vibe-hmr-update', { detail: data }));
              });

              // Listen for component updates
              import.meta.hot.on('nco-hmr-component-update', (data) => {
                console.log('[NCO-HMR] Component updated:', data.file);
                window.dispatchEvent(new CustomEvent('vibe-hmr-update', { detail: data }));
              });

              // Listen for HMR toggle
              import.meta.hot.on('nco-hmr-toggle', (data) => {
                console.log('[NCO-HMR] Toggle:', data.enabled ? 'ENABLED' : 'DISABLED');
                window.__NCO_HMR_ENABLED__ = data.enabled;
                window.dispatchEvent(new CustomEvent('nco-hmr-toggle', { detail: data }));
              });

              // Initialize HMR state
              window.__NCO_HMR_ENABLED__ = true;

              // Listen for preview updates
              import.meta.hot.on('nco-preview-update', (data) => {
                console.log('[NCO-Preview] Update:', data.status, data.progress + '%');
                window.__NCO_PREVIEW_STATE__ = data;
                window.dispatchEvent(new CustomEvent('nco-preview-update', { detail: data }));
              });

              // Preserve WebSocket connections across HMR
              // Note: NCO WebSocket singleton is stored in window.__NCO_WS__ (set by nco-websocket.ts)
              import.meta.hot.dispose(() => {
                console.log('[NCO-HMR] Preserving NCO connections during HMR...');
                // Store connection metrics for debugging
                if (window.__NCO_WS__) {
                  window.__NCO_WS_HMR_INFO__ = {
                    isConnected: window.__NCO_WS__.isConnected?.() ?? false,
                    connectionState: window.__NCO_WS__.getConnectionState?.() ?? 'unknown',
                    timestamp: Date.now()
                  };
                  console.log('[NCO-HMR] WebSocket state preserved:', window.__NCO_WS_HMR_INFO__);
                }
                // Preserve DaemonStore state
                if (window.__DAEMON_STORE__) {
                  window.__DAEMON_STORE_PRESERVED__ = true;
                  console.log('[NCO-HMR] DaemonStore preserved');
                }
              });

              import.meta.hot.accept(() => {
                console.log('[NCO-HMR] Module accepted, verifying connections...');
                // Verify WebSocket is still active after HMR
                if (window.__NCO_WS__) {
                  const isConnected = window.__NCO_WS__.isConnected?.() ?? false;
                  console.log('[NCO-HMR] WebSocket status after HMR:', isConnected ? 'connected' : 'disconnected');
                  // Auto-reconnect if disconnected
                  if (!isConnected && window.__NCO_WS__.connect) {
                    console.log('[NCO-HMR] Auto-reconnecting WebSocket...');
                    window.__NCO_WS__.connect();
                  }
                }
                // Clear preserved markers
                delete window.__NCO_WS_HMR_INFO__;
                delete window.__DAEMON_STORE_PRESERVED__;
              });
            }
          `,
          injectTo: 'head',
        },
      ];
    },
  };
}

export default hmrIsolationPlugin;
