/**
 * Vite Rate Limit API Plugin
 * Centralizes rate limit history to SQLite (single source of truth)
 * Endpoints: /api/rate-limits/history, /api/rate-limits/state
 *
 * DB Centralization: All rate limit data is persisted to SQLite
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';

// SQLite database path (single source of truth)

// Rate limit state file (still using JSON for volatile state)
const RATE_LIMIT_DB_DIR = path.join(process.cwd(), '.nco-workspace', 'rate-limits');
const RATE_LIMIT_STATE_FILE = path.join(RATE_LIMIT_DB_DIR, 'state.json');
const MAX_HISTORY_SIZE = 1000;
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

// Initialize database connection
// Ensure RateLimitHistory table exists and has all required columns
function ensureRateLimitHistoryTable(): void {
  const db = getDB();
  if (!db) return;

  try {
    // Create table if it doesn't exist
    db.exec(`
      CREATE TABLE IF NOT EXISTS RateLimitHistory (
        id TEXT PRIMARY KEY NOT NULL,
        provider TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        cooldownMs INTEGER NOT NULL,
        errorMessage TEXT,
        retryAfter TEXT,
        source TEXT,
        taskId TEXT
      )
    `);

    // Check if expiresAt column exists
    const columns = db.prepare("PRAGMA table_info(RateLimitHistory)").all() as Array<{ name: string }>;
    const columnNames = columns.map(c => c.name);

    // Add expiresAt column if it doesn't exist
    if (!columnNames.includes('expiresAt')) {
      db.exec('ALTER TABLE RateLimitHistory ADD COLUMN expiresAt TEXT');
      console.log('[vite-rate-limit-plugin] Added expiresAt column to RateLimitHistory');
    }

    // Add reason column if it doesn't exist
    if (!columnNames.includes('reason')) {
      db.exec('ALTER TABLE RateLimitHistory ADD COLUMN reason TEXT');
      console.log('[vite-rate-limit-plugin] Added reason column to RateLimitHistory');
    }

    // Add createdAt column if it doesn't exist
    if (!columnNames.includes('createdAt')) {
      // Add column without default first
      db.exec('ALTER TABLE RateLimitHistory ADD COLUMN createdAt TEXT');
      // Update existing rows with current timestamp
      db.exec("UPDATE RateLimitHistory SET createdAt = datetime('now') WHERE createdAt IS NULL");
      // Then add the default constraint
      db.exec("ALTER TABLE RateLimitHistory ALTER COLUMN createdAt SET DEFAULT (datetime('now'))");
      console.log('[vite-rate-limit-plugin] Added createdAt column to RateLimitHistory');
    }

    // Create indexes if they don't exist
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_rate_limit_timestamp ON RateLimitHistory(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_rate_limit_provider ON RateLimitHistory(provider);
      CREATE INDEX IF NOT EXISTS idx_rate_limit_provider_timestamp ON RateLimitHistory(provider, timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_rate_limit_expires ON RateLimitHistory(expiresAt);
    `);

    console.log('[vite-rate-limit-plugin] RateLimitHistory table verified');
  } catch (e) {
    console.error('[vite-rate-limit-plugin] Failed to ensure RateLimitHistory table:', e);
  }
}

// Types
interface RateLimitHistoryEvent {
  id: string;
  provider: string;
  timestamp: number;
  cooldownMs: number;
  errorMessage?: string;
  retryAfter?: string;
  source?: string;
  taskId?: string;
}

interface RateLimitState {
  providers: Record<string, {
    provider: string;
    status: 'available' | 'limited' | 'error';
    isAvailable: boolean;
    isLimited?: boolean;
    limitedAt: number | null;
    retryAfter: number | null;
    resetTime?: number;
    remainingCooldown: number;
    recentRequestCount: number;
    lastError: string | null;
    lastCheckedAt: number;
    consecutiveFailures: number;
  }>;
  availableProviders: string[];
  limitedProviders: string[];
  lastUpdated: number;
  systemStatus: 'healthy' | 'degraded' | 'critical';
}

// Ensure DB directory exists (for state file)
function ensureRateLimitDBDir(): void {
  if (!fs.existsSync(RATE_LIMIT_DB_DIR)) {
    fs.mkdirSync(RATE_LIMIT_DB_DIR, { recursive: true });
  }
}

// Load rate limit history from SQLite
function loadRateLimitHistory(): RateLimitHistoryEvent[] {
  try {
    const db = getDB();
    const rows = db.prepare(`
      SELECT id, provider, timestamp, cooldownMs, errorMessage, retryAfter, source, taskId
      FROM RateLimitHistory
      ORDER BY timestamp DESC
      LIMIT ?
    `).all(MAX_HISTORY_SIZE) as Array<{
      id: string;
      provider: string;
      timestamp: string;
      cooldownMs: number;
      errorMessage: string | null;
      retryAfter: string | null;
      source: string | null;
      taskId: string | null;
    }>;

    return rows.map(row => ({
      id: row.id,
      provider: row.provider,
      timestamp: new Date(row.timestamp).getTime(),
      cooldownMs: row.cooldownMs,
      errorMessage: row.errorMessage || undefined,
      retryAfter: row.retryAfter || undefined,
      source: row.source || undefined,
      taskId: row.taskId || undefined,
    }));
  } catch (e) {
    console.error('[vite-rate-limit-plugin] Failed to load history from SQLite:', e);
    return [];
  }
}

// Save rate limit event to SQLite
function saveRateLimitEvent(event: RateLimitHistoryEvent): void {
  try {
    const db = getDB();
    db.prepare(`
      INSERT INTO RateLimitHistory (id, provider, timestamp, cooldownMs, errorMessage, retryAfter, source, taskId)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      event.id,
      event.provider,
      new Date(event.timestamp).toISOString(),
      event.cooldownMs,
      event.errorMessage || null,
      event.retryAfter || null,
      event.source || null,
      event.taskId || null
    );
  } catch (e) {
    console.error('[vite-rate-limit-plugin] Failed to save event to SQLite:', e);
  }
}

// Clear rate limit history in SQLite
function clearRateLimitHistory(): void {
  try {
    const db = getDB();
    db.prepare('DELETE FROM RateLimitHistory').run();
  } catch (e) {
    console.error('[vite-rate-limit-plugin] Failed to clear history:', e);
  }
}

// Cleanup old events in SQLite
function cleanupOldEvents(): void {
  try {
    const db = getDB();
    const cutoffDate = new Date(Date.now() - MAX_AGE_MS).toISOString();
    db.prepare('DELETE FROM RateLimitHistory WHERE timestamp < ?').run(cutoffDate);
  } catch (e) {
    console.error('[vite-rate-limit-plugin] Failed to cleanup old events:', e);
  }
}

// Load rate limit state from DB (primary) + JSON (fallback)
function loadRateLimitState(): RateLimitState | null {
  // Try DB first
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare(`SELECT * FROM RateLimitState`).all() as any[];
      if (rows.length > 0) {
        const providers: Record<string, any> = {};
        for (const r of rows) {
          providers[r.aiProvider] = {
            isLimited: !!r.isLimited,
            expiresAt: r.expiresAt,
            cooldownMs: r.cooldownMs,
            lastError: r.lastError,
            retryAfter: r.retryAfter,
            currentCount: r.currentCount,
            windowStartTime: r.windowStartTime,
            totalRequests: r.totalRequests,
            throttleCount: r.throttleCount,
            lastRequestAt: r.lastRequestAt,
          };
        }
        return { providers, lastUpdated: Date.now() } as any;
      }
    }
  } catch (e) {
    console.warn('[vite-rate-limit-plugin] DB load state failed, falling back to JSON:', e);
  }
  // JSON fallback
  ensureRateLimitDBDir();
  try {
    if (fs.existsSync(RATE_LIMIT_STATE_FILE)) {
      const data = JSON.parse(fs.readFileSync(RATE_LIMIT_STATE_FILE, 'utf-8'));
      if (data.lastUpdated && Date.now() - data.lastUpdated < 60 * 60 * 1000) {
        return data;
      }
    }
  } catch (e) {
    console.error('[vite-rate-limit-plugin] Failed to load state:', e);
  }
  return null;
}

// Save rate limit state to DB (primary) + JSON (fallback)
function saveRateLimitState(state: RateLimitState): void {
  try {
    const db = getDB();
    if (db) {
      const upsert = db.prepare(`INSERT OR REPLACE INTO RateLimitState
        (aiProvider, isLimited, expiresAt, cooldownMs, lastError, retryAfter, currentCount, windowStartTime, totalRequests, throttleCount, lastRequestAt, updatedAt)
        VALUES (@aiProvider, @isLimited, @expiresAt, @cooldownMs, @lastError, @retryAfter, @currentCount, @windowStartTime, @totalRequests, @throttleCount, @lastRequestAt, datetime('now'))`);
      const providers = (state as any).providers || {};
      const tx = db.transaction(() => {
        for (const [provider, pState] of Object.entries(providers) as [string, any][]) {
          upsert.run({
            aiProvider: provider,
            isLimited: pState.isLimited ? 1 : 0,
            expiresAt: pState.expiresAt || null,
            cooldownMs: pState.cooldownMs || 0,
            lastError: pState.lastError || null,
            retryAfter: pState.retryAfter || null,
            currentCount: pState.currentCount || 0,
            windowStartTime: pState.windowStartTime || null,
            totalRequests: pState.totalRequests || 0,
            throttleCount: pState.throttleCount || 0,
            lastRequestAt: pState.lastRequestAt || null,
          });
        }
      });
      tx();
      return;
    }
  } catch (e) {
    console.warn('[vite-rate-limit-plugin] DB save state failed, falling back to JSON:', e);
  }
  // JSON fallback
  ensureRateLimitDBDir();
  try {
    fs.writeFileSync(RATE_LIMIT_STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    console.error('[vite-rate-limit-plugin] Failed to save state:', e);
  }
}

// Initialize history store from SQLite
let historyStore = loadRateLimitHistory();
console.log(`[vite-rate-limit-plugin] Loaded ${historyStore.length} rate limit events from SQLite`);

// Cleanup old events on startup
cleanupOldEvents();

function parseBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, data: unknown, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

export function viteRateLimitPlugin(): Plugin {
  return {
    name: 'vite-rate-limit-plugin',
    configureServer(server: ViteDevServer) {
      const proxyBackend = process.env.VITE_RATE_LIMIT_PROXY === 'true';
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';

        // If proxy flag enabled, let Vite proxy handle these routes
        if (proxyBackend) {
          return next();
        }

        // Only handle /api/rate-limits/* routes
        if (!url.startsWith('/api/rate-limits')) {
          return next();
        }

        try {
          // GET /api/rate-limits - Get rate limits summary for dashboard
          // DashboardPage expects format: { results: [{ ai, ai_status, isRateLimited, rate_limit_info }] }
          if ((url === '/api/rate-limits' || url === '/api/rate-limits/' || url === '/api/rate-limits/status') && req.method === 'GET') {
            const state = loadRateLimitState();
            const providers = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];

            const results = providers.map(provider => {
               
              const providerState = (state as any)?.state?.providers?.[provider] || state?.providers?.[provider];
              const isLimited = providerState?.status === 'limited';

              return {
                ai: provider,
                ai_status: 'online',
                isRateLimited: isLimited,
                rate_limit_info: isLimited ? {
                  resetIn: providerState?.retryAfter || 0,
                  reason: providerState?.lastError || 'Rate limited',
                } : null,
              };
            });

            return sendJson(res, { results });
          }

          // GET /api/rate-limits/history - Get rate limit history
          if (url.startsWith('/api/rate-limits/history') && req.method === 'GET') {
            const urlObj = new URL(url, 'http://localhost');
            const hours = parseInt(urlObj.searchParams.get('hours') || '24', 10);
            const provider = urlObj.searchParams.get('provider');

            // Filter by time range
            const startTime = Date.now() - hours * 60 * 60 * 1000;
            let filtered = historyStore.filter(e => e.timestamp >= startTime);

            // Filter by provider if specified
            if (provider) {
              filtered = filtered.filter(e => e.provider === provider);
            }

            return sendJson(res, {
              success: true,
              total: filtered.length,
              history: filtered,
            });
          }

          // POST /api/rate-limits/history - Add rate limit event
          if (url === '/api/rate-limits/history' && req.method === 'POST') {
            const body = await parseBody(req);
            const { provider, cooldownMs, errorMessage, retryAfter, source, taskId } = body as {
              provider?: string;
              cooldownMs?: number;
              errorMessage?: string;
              retryAfter?: string;
              source?: string;
              taskId?: string;
            };

            if (!provider || !cooldownMs) {
              return sendJson(res, { error: 'provider and cooldownMs are required' }, 400);
            }

            const event: RateLimitHistoryEvent = {
              id: `rl-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
              provider: String(provider),
              timestamp: Date.now(),
              cooldownMs: Number(cooldownMs),
              errorMessage: errorMessage ? String(errorMessage) : undefined,
              retryAfter: retryAfter ? String(retryAfter) : undefined,
              source: source ? String(source) : undefined,
              taskId: taskId ? String(taskId) : undefined,
            };

            historyStore.push(event);
            // Save to SQLite
            saveRateLimitEvent(event);

            console.log(`[vite-rate-limit-plugin] Added rate limit event to SQLite: ${provider} (${cooldownMs}ms)`);

            return sendJson(res, {
              success: true,
              event,
            });
          }

          // DELETE /api/rate-limits/history - Clear history
          if (url === '/api/rate-limits/history' && req.method === 'DELETE') {
            historyStore = [];
            // Clear from SQLite
            clearRateLimitHistory();

            return sendJson(res, {
              success: true,
              message: 'Rate limit history cleared from SQLite',
            });
          }

          // GET /api/rate-limits/state - Get current rate limit state
          if (url === '/api/rate-limits/state' && req.method === 'GET') {
            let state = loadRateLimitState();

            // 🔥 Fix: Recalculate availableProviders and limitedProviders based on actual isLimited values
            if (state && state.providers) {
              const allProviders = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];
              const now = Date.now();
              const recalculatedAvailable: string[] = [];
              const recalculatedLimited: string[] = [];

              for (const provider of allProviders) {
                const providerState = state.providers[provider];
                // Check if truly limited: isLimited=true AND resetTime in future
                const isActuallyLimited = providerState?.isLimited === true &&
                  providerState?.resetTime && now < providerState.resetTime;

                if (isActuallyLimited) {
                  recalculatedLimited.push(provider);
                } else {
                  recalculatedAvailable.push(provider);
                  // Auto-clear expired limits
                  if (providerState && (providerState.isLimited || providerState.status === 'limited')) {
                    providerState.isLimited = false;
                    providerState.status = 'available' as any;
                    providerState.isAvailable = true;
                    providerState.remainingCooldown = 0;
                  }
                }
              }

              state.availableProviders = recalculatedAvailable;
              state.limitedProviders = recalculatedLimited;
              state.systemStatus = recalculatedLimited.length === 0 ? 'healthy' :
                                   recalculatedLimited.length >= 3 ? 'critical' : 'degraded';

              // Save corrected state
              saveRateLimitState(state);
            }

            // If state is null or expired, build from SQLite history
            if (!state || !state.providers || Object.keys(state.providers).length === 0) {
              console.log('[vite-rate-limit-plugin] State file empty, building from SQLite history...');
              
              // Get recent rate limit events from SQLite (last hour)
              const oneHourAgo = Date.now() - 60 * 60 * 1000;
              const recentEvents = historyStore.filter(e => e.timestamp >= oneHourAgo);
              
              // Build state from recent events
              const providers: Record<string, RateLimitState['providers'][string]> = {};
              const limitedProviders: string[] = [];
              
              for (const event of recentEvents) {
                const resetTime = event.timestamp + event.cooldownMs;
                const now = Date.now();
                
                // Only include if still within cooldown period
                if (now < resetTime) {
                  const remainingMs = resetTime - now;
                  const retryAfter = Math.ceil(remainingMs / 1000);
                  
                  if (!providers[event.provider]) {
                    providers[event.provider] = {
                      provider: event.provider,
                      status: 'limited',
                      isAvailable: false,
                      limitedAt: event.timestamp,
                      retryAfter,
                      remainingCooldown: remainingMs,
                      recentRequestCount: 0,
                      lastError: event.errorMessage || 'Rate limited',
                      lastCheckedAt: now,
                      consecutiveFailures: 1,
                    };
                    limitedProviders.push(event.provider);
                  }
                }
              }
              
              // Create state object
              state = {
                providers,
                availableProviders: ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode']
                  .filter(p => !limitedProviders.includes(p)),
                limitedProviders,
                lastUpdated: Date.now(),
                systemStatus: limitedProviders.length === 0 ? 'healthy' : 'degraded',
              };
              
              // Save the rebuilt state
              saveRateLimitState(state);
              console.log(`[vite-rate-limit-plugin] Rebuilt state from SQLite: ${limitedProviders.length} limited providers`);
            }

            return sendJson(res, {
              success: true,
              state,
            });
          }

          // POST /api/rate-limits/state - Save rate limit state
          if (url === '/api/rate-limits/state' && req.method === 'POST') {
            const body = await parseBody(req);
            const state = body as unknown as RateLimitState;

            if (!state.providers) {
              return sendJson(res, { error: 'Invalid state format' }, 400);
            }

            saveRateLimitState(state);

            return sendJson(res, {
              success: true,
              message: 'State saved',
            });
          }

          // GET /api/rate-limits/stats - Get statistics
          if (url.startsWith('/api/rate-limits/stats') && req.method === 'GET') {
            const urlObj = new URL(url, 'http://localhost');
            const days = parseInt(urlObj.searchParams.get('days') || '7', 10);

            const startTime = Date.now() - days * 24 * 60 * 60 * 1000;
            const filtered = historyStore.filter(e => e.timestamp >= startTime);

            // Calculate stats per provider
            const providers = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];
            const providerStats = providers.map(provider => {
              const events = filtered.filter(e => e.provider === provider);
              const totalCooldown = events.reduce((sum, e) => sum + e.cooldownMs, 0);

              return {
                provider,
                rateLimitCount: events.length,
                totalCooldownTime: totalCooldown,
                averageCooldownTime: events.length > 0 ? totalCooldown / events.length : 0,
                lastRateLimitAt: events.length > 0 ? Math.max(...events.map(e => e.timestamp)) : null,
              };
            });

            // Peak hours analysis
            const hourCounts = new Map<number, number>();
            for (const event of filtered) {
              const hour = new Date(event.timestamp).getHours();
              hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
            }

            const peakHours = Array.from(hourCounts.entries())
              .sort(([, a], [, b]) => b - a)
              .slice(0, 5)
              .map(([hour, count]) => ({
                hour,
                count,
                percentage: filtered.length > 0 ? (count / filtered.length * 100).toFixed(1) : '0',
              }));

            return sendJson(res, {
              success: true,
              stats: {
                totalEvents: filtered.length,
                periodDays: days,
                providerStats,
                peakHours,
              },
            });
          }

          // GET /api/rate-limits/timeline - Get timeline data for charts
          if (url.startsWith('/api/rate-limits/timeline') && req.method === 'GET') {
            const urlObj = new URL(url, 'http://localhost');
            const hours = parseInt(urlObj.searchParams.get('hours') || '24', 10);

            const now = Date.now();
            const startTime = now - hours * 60 * 60 * 1000;
            const filtered = historyStore.filter(e => e.timestamp >= startTime);

            // Create hourly buckets
            const buckets = new Map<number, number>();
            for (let i = hours - 1; i >= 0; i--) {
              const bucketTime = now - i * 60 * 60 * 1000;
              const bucketKey = Math.floor(bucketTime / (60 * 60 * 1000));
              buckets.set(bucketKey, 0);
            }

            // Fill buckets
            for (const event of filtered) {
              const bucketKey = Math.floor(event.timestamp / (60 * 60 * 1000));
              buckets.set(bucketKey, (buckets.get(bucketKey) || 0) + 1);
            }

            const timeline = Array.from(buckets.entries())
              .sort(([a], [b]) => a - b)
              .map(([bucketKey, count]) => {
                const timestamp = bucketKey * 60 * 60 * 1000;
                const date = new Date(timestamp);
                return {
                  time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
                  count,
                  timestamp,
                };
              });

            return sendJson(res, {
              success: true,
              timeline,
            });
          }

          // Export history as JSON
          if (url === '/api/rate-limits/export' && req.method === 'GET') {
            return sendJson(res, historyStore);
          }

          // Import history from JSON
          if (url === '/api/rate-limits/import' && req.method === 'POST') {
            const body = await parseBody(req);
            const imported = body as unknown as RateLimitHistoryEvent[];

            if (!Array.isArray(imported)) {
              return sendJson(res, { error: 'Invalid import format: expected array' }, 400);
            }

            // Merge with existing
            const existingIds = new Set(historyStore.map(e => e.id));
            const newEvents = imported.filter(e => e.id && !existingIds.has(e.id));

            // Save each new event to SQLite
            for (const event of newEvents) {
              historyStore.push(event);
              saveRateLimitEvent(event);
            }

            return sendJson(res, {
              success: true,
              imported: newEvents.length,
              total: historyStore.length,
            });
          }

          return next();

        } catch (error) {
          console.error('[vite-rate-limit-plugin] Error:', error);
          return sendJson(res, { error: 'Internal server error', details: String(error) }, 500);
        }
      });
    },
  };
}

export default viteRateLimitPlugin;
