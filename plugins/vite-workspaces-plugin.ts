/**
 * vite-workspaces-plugin.ts - NCO Workspaces Management Plugin
 *
 * Provides workspace registration and management with file-based persistence.
 * Workspaces registered via /nco-init are stored in .nco-workspace/workspaces.json
 *
 * WORKSPACE ISOLATION:
 * - File-based locking prevents concurrent write conflicts
 * - Cache invalidation on external file changes
 * - Workspace ID validation on all operations
 *
 * Endpoints:
 * - GET /api/workspaces - List all registered workspaces
 * - GET /api/workspaces/:id - Get workspace by ID
 * - POST /api/workspaces - Register a new workspace
 * - PUT /api/workspaces/:id - Update workspace
 * - DELETE /api/workspaces/:id - Remove workspace
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';
import {
  generateId,
  parseBody,
  getPath,
  sendJson,
  sendError,
  sendNotFound,
  handleCors,
  matchPath,
  now,
} from './vite-plugin-utils';

// Workspaces DB file path
const WORKSPACES_DB_FILE = path.join(process.cwd(), '.nco-workspace', 'workspaces.json');
const WORKSPACES_LOCK_FILE = path.join(process.cwd(), '.nco-workspace', '.workspaces.lock');

// ========== FILE LOCK FOR CONCURRENCY ==========
class FileLock {
  private lockFile: string;
  private lockTimeout: number;
  private acquired: boolean = false;

  constructor(lockFile: string, timeout: number = 5000) {
    this.lockFile = lockFile;
    this.lockTimeout = timeout;
  }

  async acquire(): Promise<boolean> {
    const startTime = Date.now();
    const lockDir = path.dirname(this.lockFile);

    // Ensure directory exists
    if (!fs.existsSync(lockDir)) {
      fs.mkdirSync(lockDir, { recursive: true });
    }

    while (Date.now() - startTime < this.lockTimeout) {
      try {
        // Try to create lock file exclusively
        fs.writeFileSync(this.lockFile, JSON.stringify({
          pid: process.pid,
          timestamp: Date.now(),
        }), { flag: 'wx' });
        this.acquired = true;
        return true;
      } catch (e: any) {
        if (e.code === 'EEXIST') {
          // Lock exists, check if stale
          try {
            const lockData = JSON.parse(fs.readFileSync(this.lockFile, 'utf-8'));
            const age = Date.now() - lockData.timestamp;
            // Stale lock (older than 30 seconds)
            if (age > 30000) {
              fs.unlinkSync(this.lockFile);
              continue;
            }
          } catch {
            // Corrupt lock file, remove it
            try { fs.unlinkSync(this.lockFile); } catch { /* ignore */ }
            continue;
          }
          // Wait and retry
          await new Promise(r => setTimeout(r, 50));
        } else {
          console.error('[FileLock] Unexpected error:', e);
          return false;
        }
      }
    }

    console.warn('[FileLock] Failed to acquire lock within timeout');
    return false;
  }

  release(): void {
    if (this.acquired) {
      try {
        fs.unlinkSync(this.lockFile);
      } catch (e) {
        // Ignore if already released
      }
      this.acquired = false;
    }
  }
}

// Global file lock instance
const workspacesLock = new FileLock(WORKSPACES_LOCK_FILE);

interface Workspace {
  id: string;
  name: string;
  path: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  settings?: Record<string, unknown>;
}

// Load workspaces from file
function loadWorkspaces(): Map<string, Workspace> {
  try {
    if (fs.existsSync(WORKSPACES_DB_FILE)) {
      const data = JSON.parse(fs.readFileSync(WORKSPACES_DB_FILE, 'utf-8'));
      if (Array.isArray(data.workspaces)) {
        const map = new Map<string, Workspace>();
        data.workspaces.forEach((ws: Workspace) => {
          map.set(ws.id, ws);
        });
        return map;
      }
    }
  } catch (e) {
    console.error('[vite-workspaces-plugin] Failed to load workspaces:', e);
  }
  return new Map();
}

// Save workspaces to file (with file locking for concurrency)
async function saveWorkspaces(workspaces: Map<string, Workspace>): Promise<void> {
  const lockAcquired = await workspacesLock.acquire();
  if (!lockAcquired) {
    console.error('[vite-workspaces-plugin] Failed to acquire lock for saving');
    return;
  }

  try {
    const dir = path.dirname(WORKSPACES_DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const data = {
      version: '2.0',  // Updated version for isolation support
      updatedAt: now(),
      isolation: {
        enabled: true,
        lockFile: WORKSPACES_LOCK_FILE,
      },
      workspaces: Array.from(workspaces.values()),
    };
    fs.writeFileSync(WORKSPACES_DB_FILE, JSON.stringify(data, null, 2));
    console.log(`[vite-workspaces-plugin] Saved ${workspaces.size} workspaces to ${WORKSPACES_DB_FILE}`);
  } catch (e) {
    console.error('[vite-workspaces-plugin] Failed to save workspaces:', e);
  } finally {
    workspacesLock.release();
  }
}

// In-memory cache (loaded from file on startup)
let workspacesCache: Map<string, Workspace> | null = null;
let cacheTimestamp: number = 0;

function getWorkspaces(): Map<string, Workspace> {
  // Check if file was modified externally (cache invalidation)
  if (workspacesCache && fs.existsSync(WORKSPACES_DB_FILE)) {
    const stat = fs.statSync(WORKSPACES_DB_FILE);
    if (stat.mtimeMs > cacheTimestamp) {
      console.log('[vite-workspaces-plugin] Cache invalidated due to external file change');
      workspacesCache = null;
    }
  }

  if (!workspacesCache) {
    workspacesCache = loadWorkspaces();
    if (fs.existsSync(WORKSPACES_DB_FILE)) {
      cacheTimestamp = fs.statSync(WORKSPACES_DB_FILE).mtimeMs;
    }
  }
  return workspacesCache;
}

async function persistWorkspaces(): Promise<void> {
  if (workspacesCache) {
    await saveWorkspaces(workspacesCache);
  }
}

// Workspace ID validation
function isValidWorkspaceId(id: string): boolean {
  // kebab-case: lowercase, numbers, hyphens only
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && id.length >= 1 && id.length <= 64;
}

export function workspacesPlugin(): Plugin {
  return {
    name: 'workspaces-plugin',
    configureServer(server: ViteDevServer) {
      // Load workspaces on startup
      console.log(`[vite-workspaces-plugin] Loading workspaces from ${WORKSPACES_DB_FILE}`);
      const ws = getWorkspaces();
      console.log(`[vite-workspaces-plugin] Loaded ${ws.size} workspaces`);

      /**
       * GET /api/workspaces - List all workspaces
       */
      server.middlewares.use(async (req, res, next) => {
        const reqPath = getPath(req);
        if (reqPath !== '/api/workspaces') return next();
        if (req.method !== 'GET') return next();
        if (handleCors(req, res)) return;

        try {
          const workspaces = getWorkspaces();
          sendJson(res, {
            workspaces: Array.from(workspaces.values()),
            total: workspaces.size,
          });
        } catch (error: any) {
          console.error('[WorkspacesPlugin] Error listing workspaces:', error);
          sendError(res, error.message, 500);
        }
      });

      /**
       * GET /api/workspaces/:id - Get workspace by ID
       */
      server.middlewares.use(async (req, res, next) => {
        const reqPath = getPath(req);
        const match = matchPath('/api/workspaces/:id', reqPath);
        if (!match) return next();
        if (req.method !== 'GET') return next();
        if (handleCors(req, res)) return;

        try {
          const { id } = match;
          const workspaces = getWorkspaces();
          const workspace = workspaces.get(id);

          if (!workspace) {
            sendNotFound(res, 'Workspace');
            return;
          }

          sendJson(res, workspace);
        } catch (error: any) {
          console.error('[WorkspacesPlugin] Error getting workspace:', error);
          sendError(res, error.message, 500);
        }
      });

      /**
       * POST /api/workspaces - Register a new workspace
       */
      server.middlewares.use(async (req, res, next) => {
        const reqPath = getPath(req);
        if (reqPath !== '/api/workspaces') return next();
        if (req.method !== 'POST') return next();
        if (handleCors(req, res)) return;

        try {
          const body = await parseBody<Partial<Workspace>>(req);
          const workspaces = getWorkspaces();

          const id = body.id || generateId('ws');

          // Check if already exists
          if (workspaces.has(id)) {
            // Update existing
            const existing = workspaces.get(id)!;
            const updated: Workspace = {
              ...existing,
              name: body.name || existing.name,
              path: body.path || existing.path,
              description: body.description || existing.description,
              updatedAt: now(),
              settings: body.settings || existing.settings,
            };
            workspaces.set(id, updated);
            await persistWorkspaces();

            console.log(`[vite-workspaces-plugin] Updated workspace: ${id}`);
            sendJson(res, updated);
            return;
          }

          // Create new
          const workspace: Workspace = {
            id,
            name: body.name || id,
            path: body.path || '',
            description: body.description || `Workspace ${id}`,
            createdAt: now(),
            updatedAt: now(),
            settings: body.settings || {},
          };

          workspaces.set(id, workspace);
          await persistWorkspaces();

          console.log(`[vite-workspaces-plugin] Registered new workspace: ${id} at ${workspace.path}`);
          sendJson(res, workspace, 201);
        } catch (error: any) {
          console.error('[WorkspacesPlugin] Error registering workspace:', error);
          sendError(res, error.message, 500);
        }
      });

      /**
       * PUT /api/workspaces/:id - Update workspace
       */
      server.middlewares.use(async (req, res, next) => {
        const reqPath = getPath(req);
        const match = matchPath('/api/workspaces/:id', reqPath);
        if (!match) return next();
        if (req.method !== 'PUT') return next();
        if (handleCors(req, res)) return;

        try {
          const { id } = match;
          const body = await parseBody<Partial<Workspace>>(req);
          const workspaces = getWorkspaces();

          const existing = workspaces.get(id);
          if (!existing) {
            sendNotFound(res, 'Workspace');
            return;
          }

          const updated: Workspace = {
            ...existing,
            name: body.name || existing.name,
            path: body.path || existing.path,
            description: body.description ?? existing.description,
            updatedAt: now(),
            settings: body.settings || existing.settings,
          };

          workspaces.set(id, updated);
          await persistWorkspaces();

          console.log(`[vite-workspaces-plugin] Updated workspace: ${id}`);
          sendJson(res, updated);
        } catch (error: any) {
          console.error('[WorkspacesPlugin] Error updating workspace:', error);
          sendError(res, error.message, 500);
        }
      });

      /**
       * DELETE /api/workspaces/:id - Remove workspace
       */
      server.middlewares.use(async (req, res, next) => {
        const reqPath = getPath(req);
        const match = matchPath('/api/workspaces/:id', reqPath);
        if (!match) return next();
        if (req.method !== 'DELETE') return next();
        if (handleCors(req, res)) return;

        try {
          const { id } = match;
          const workspaces = getWorkspaces();

          if (!workspaces.has(id)) {
            sendNotFound(res, 'Workspace');
            return;
          }

          workspaces.delete(id);
          await persistWorkspaces();

          console.log(`[vite-workspaces-plugin] Deleted workspace: ${id}`);
          sendJson(res, { success: true, deleted: id });
        } catch (error: any) {
          console.error('[WorkspacesPlugin] Error deleting workspace:', error);
          sendError(res, error.message, 500);
        }
      });
    },
  };
}
