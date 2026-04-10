/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * Vite Chat API Plugin
 * Proxies chat API requests to NCO Gateway (localhost:6200)
 * Falls back to mock responses only if NCO Gateway is unavailable
 * Endpoints: /api/chat/messages, /api/chat/ais, /api/chat/history
 *
 * DB Centralization: All chat history is persisted to SQLite (single source of truth)
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { getDB, isConnected } from './shared/db-manager';
import type Database from 'better-sqlite3';
import { ALL_AI_PROVIDERS } from '../src/types/ai-provider';
import type { AIProvider } from '../src/types/ai-provider';
import type { ToolResult } from '../src/lib/ai-orchestrator';

// Real-time scoring integration
import { scoreCollector } from '../src/lib/realtime-scoring';

// Using 127.0.0.1 for faster IPv4 resolution (avoids IPv6 timeout on localhost)
const NCO_GATEWAY_URL = 'http://127.0.0.1:6200';
const NCO_API_TOKEN = process.env.NCO_API_TOKEN || 'nco_secret_key_change_me_in_production';

// ============================================================================
// Rate Limit State Management (Centralized)
// ============================================================================

const RATE_LIMIT_DB_DIR = path.join(process.cwd(), '.nco-workspace', 'rate-limits');
const RATE_LIMIT_STATE_FILE = path.join(RATE_LIMIT_DB_DIR, 'state.json');
const RATE_LIMIT_DURATION_MS = 60 * 60 * 1000; // 1 hour default for quota exhaustion

interface RateLimitProviderState {
  provider: string;
  status: 'available' | 'limited' | 'error';
  isAvailable: boolean;
  limitedAt: number | null;
  retryAfter: number | null; // In seconds
  remainingCooldown: number;
  recentRequestCount: number;
  lastError: string | null;
  lastCheckedAt: number;
  consecutiveFailures: number;
}

interface RateLimitState {
  providers: Record<string, RateLimitProviderState>;
  availableProviders: string[];
  limitedProviders: string[];
  lastUpdated: number;
  systemStatus: 'healthy' | 'degraded' | 'critical';
}

interface AIAttemptResult {
  ai: AIProvider;
  response: string;
  success: boolean;
  toolResults: ToolCallResult[]; // Using ToolCallResult defined in this file
}

// Ensure rate limit DB directory exists
function ensureRateLimitDBDir(): void {
  if (!fs.existsSync(RATE_LIMIT_DB_DIR)) {
    fs.mkdirSync(RATE_LIMIT_DB_DIR, { recursive: true });
  }
}

// Load rate limit state from file
function loadRateLimitState(): RateLimitState {
  ensureRateLimitDBDir();
  try {
    if (fs.existsSync(RATE_LIMIT_STATE_FILE)) {
      const data = JSON.parse(fs.readFileSync(RATE_LIMIT_STATE_FILE, 'utf-8'));
      // Invalidate old state (1 hour)
      if (data.lastUpdated && Date.now() - data.lastUpdated < 60 * 60 * 1000) {
        return data;
      }
    }
  } catch (e) {
    console.error('[vite-chat-plugin] Failed to load rate limit state:', e);
  }

  // Return default state
  const providers = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];
  const state: RateLimitState = {
    providers: {},
    availableProviders: providers,
    limitedProviders: [],
    lastUpdated: Date.now(),
    systemStatus: 'healthy',
  };

  for (const provider of providers) {
    state.providers[provider] = {
      provider,
      status: 'available',
      isAvailable: true,
      limitedAt: null,
      retryAfter: null,
      remainingCooldown: 0,
      recentRequestCount: 0,
      lastError: null,
      lastCheckedAt: Date.now(),
      consecutiveFailures: 0,
    };
  }

  return state;
}

// Save rate limit state to file
function saveRateLimitState(state: RateLimitState): void {
  ensureRateLimitDBDir();
  try {
    fs.writeFileSync(RATE_LIMIT_STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    console.error('[vite-chat-plugin] Failed to save rate limit state:', e);
  }
}

// Mark AI as rate limited using centralized state
function markAsRateLimited(aiId: string, reason: string, durationMs = RATE_LIMIT_DURATION_MS): void {
  const now = Date.now();
  const state = loadRateLimitState();

  const retryAfterSeconds = Math.ceil(durationMs / 1000);

  state.providers[aiId] = {
    provider: aiId,
    status: 'limited',
    isAvailable: false,
    limitedAt: now,
    retryAfter: retryAfterSeconds,
    remainingCooldown: durationMs,
    recentRequestCount: 0,
    lastError: reason,
    lastCheckedAt: now,
    consecutiveFailures: (state.providers[aiId]?.consecutiveFailures || 0) + 1,
  };

  state.limitedProviders = Object.keys(state.providers).filter(
    p => state.providers[p].status === 'limited' &&
         state.providers[p].limitedAt &&
         Date.now() < (state.providers[p].limitedAt! + (state.providers[p].retryAfter! * 1000))
  );
  state.availableProviders = Object.keys(state.providers).filter(p => !state.limitedProviders.includes(p));
  state.lastUpdated = now;

  saveRateLimitState(state);
  console.log(`[vite-chat-plugin] Marked ${aiId} as rate limited: ${reason} (resets in ${durationMs/1000/60}min)`);
}

// Check if AI is rate limited using centralized state
function isLocallyRateLimited(aiId: string): boolean {
  const state = loadRateLimitState();
  const providerState = state.providers[aiId];

  if (!providerState || providerState.status !== 'limited') {
    return false;
  }

  // Check if rate limit has expired
  if (providerState.limitedAt && providerState.retryAfter) {
    const resetTime = providerState.limitedAt + (providerState.retryAfter * 1000);
    if (Date.now() >= resetTime) {
      // Auto-clear expired limit
      providerState.status = 'available';
      providerState.isAvailable = true;
      providerState.limitedAt = null;
      providerState.retryAfter = null;
      providerState.remainingCooldown = 0;
      providerState.lastError = null;

      state.limitedProviders = state.limitedProviders.filter(p => p !== aiId);
      state.availableProviders.push(aiId);
      state.lastUpdated = Date.now();

      saveRateLimitState(state);
      console.log(`[vite-chat-plugin] Rate limit expired for ${aiId}`);
      return false;
    }
    return true;
  }

  return false;
}

// ============================================================================
// Dynamic Tool Discovery - Fetch installed MCPs, Skills, Plugins
// ============================================================================

interface InstalledMCP {
  name: string;
  displayName?: string;
  description?: string;
  enabled?: boolean;
}

interface InstalledSkill {
  name: string;
  description?: string;
}

interface InstalledPlugin {
  name: string;
  description?: string;
}

// Cache for tool lists (refreshed every 2 minutes or on invalidation)
const toolCache: {
  mcps: InstalledMCP[];
  skills: InstalledSkill[];
  plugins: InstalledPlugin[];
  lastFetched: number;
  dynamicPatterns: Array<{ pattern: RegExp; toolType: string; toolName: string }>;
} = {
  mcps: [],
  skills: [],
  plugins: [],
  lastFetched: 0,
  dynamicPatterns: [],
};

const TOOL_CACHE_TTL = 2 * 60 * 1000; // 2 minutes (reduced from 5)

/**
 * Invalidate tool cache - call when tools are added/removed
 */
function invalidateToolCache(): void {
  toolCache.lastFetched = 0;
  toolCache.dynamicPatterns = [];
  console.log('[vite-chat-plugin] Tool cache invalidated - will refresh on next request');
}

/**
 * Generate dynamic patterns from installed tools
 * This allows new tools to be automatically recognized
 */
function generateDynamicPatterns(tools: typeof toolCache): void {
  const patterns: Array<{ pattern: RegExp; toolType: string; toolName: string }> = [];

  // Generate patterns for MCPs
  for (const mcp of tools.mcps) {
    const name = mcp.name.toLowerCase();
    // Create pattern from tool name (escape special regex chars)
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    patterns.push({
      pattern: new RegExp(escapedName, 'i'),
      toolType: 'mcp',
      toolName: mcp.name,
    });
  }

  // Generate patterns for Skills
  for (const skill of tools.skills) {
    const name = skill.name.toLowerCase();
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    patterns.push({
      pattern: new RegExp(escapedName, 'i'),
      toolType: 'skill',
      toolName: skill.name,
    });
  }

  toolCache.dynamicPatterns = patterns;
  console.log(`[vite-chat-plugin] Generated ${patterns.length} dynamic patterns from installed tools`);
}

async function fetchInstalledTools(): Promise<typeof toolCache> {
  const now = Date.now();

  // Return cached if still valid
  if (toolCache.lastFetched && (now - toolCache.lastFetched) < TOOL_CACHE_TTL) {
    return toolCache;
  }

  try {
    // Fetch MCPs
    const mcpResponse = await fetch('http://localhost:6260/api/mcps');
    if (mcpResponse.ok) {
      const data = await mcpResponse.json();
      toolCache.mcps = (data.mcps || [])
        .filter((m: InstalledMCP) => m.enabled !== false)
        .slice(0, 20); // Limit to 20
    }
  } catch (e) {
    console.error('[vite-chat-plugin] Failed to fetch MCPs:', e);
  }

  try {
    // Fetch Skills
    const skillsResponse = await fetch('http://localhost:6260/api/skills');
    if (skillsResponse.ok) {
      const data = await skillsResponse.json();
      toolCache.skills = (data.skills || []).slice(0, 30); // Limit to 30
    }
  } catch (e) {
    console.error('[vite-chat-plugin] Failed to fetch Skills:', e);
  }

  try {
    // Fetch Plugins
    const pluginsResponse = await fetch('http://localhost:6260/api/plugins/installed');
    if (pluginsResponse.ok) {
      const data = await pluginsResponse.json();
      toolCache.plugins = (data.plugins || [])
        .filter((p: InstalledPlugin) => p.name)
        .slice(0, 20); // Limit to 20
    }
  } catch (e) {
    console.error('[vite-chat-plugin] Failed to fetch Plugins:', e);
  }

  toolCache.lastFetched = now;

  // Generate dynamic patterns from newly fetched tools
  generateDynamicPatterns(toolCache);

  console.log(`[vite-chat-plugin] Tool cache refreshed: ${toolCache.mcps.length} MCPs, ${toolCache.skills.length} Skills, ${toolCache.plugins.length} Plugins, ${toolCache.dynamicPatterns.length} patterns`);

  return toolCache;
}

// Generate tool context for AI prompt
function generateToolContext(tools: typeof toolCache): string {
  const sections: string[] = [];

  // MCP Section
  if (tools.mcps.length > 0) {
    const mcpList = tools.mcps
      .map(m => `  - ${m.name}: ${m.description || m.displayName || 'MCP Server'}`)
      .join('\n');
    sections.push(`[설치된 MCP 서버] (executeMCP로 사용)
${mcpList}
예시: {"tool":"executeMCP","parameters":{"server":"filesystem","tool":"read_file","args":{"path":"README.md"}}}`);
  }

  // Skills Section
  if (tools.skills.length > 0) {
    const skillList = tools.skills
      .slice(0, 15) // Show top 15
      .map(s => `  - ${s.name}`)
      .join('\n');
    sections.push(`[설치된 Skills] (executeSkill로 사용) - 총 ${tools.skills.length}개
${skillList}${tools.skills.length > 15 ? '\n  ... 외 ' + (tools.skills.length - 15) + '개' : ''}
예시: {"tool":"executeSkill","parameters":{"skill":"React"}}`);
  }

  // Plugins Section
  if (tools.plugins.length > 0) {
    const pluginList = tools.plugins
      .slice(0, 10) // Show top 10
      .map(p => `  - ${p.name}`)
      .join('\n');
    sections.push(`[설치된 Plugins] - 총 ${tools.plugins.length}개
${pluginList}${tools.plugins.length > 10 ? '\n  ... 외 ' + (tools.plugins.length - 10) + '개' : ''}`);
  }

  return sections.length > 0 ? sections.join('\n\n') : '';
}

// Recommend tools based on prompt content
function recommendToolsForPrompt(prompt: string, tools: typeof toolCache): string[] {
  const recommendations: string[] = [];
  const lowerPrompt = prompt.toLowerCase();

  // Static pattern matching for core tool recommendations
  const staticPatterns: Array<{ keywords: RegExp; toolType: string; toolName: string }> = [
    // File operations
    { keywords: /파일|file|읽|read|내용|content/i, toolType: 'plugin', toolName: 'readFile' },
    { keywords: /쓰기|write|저장|save|수정|modify/i, toolType: 'plugin', toolName: 'writeFile' },
    { keywords: /디렉토리|directory|폴더|folder|목록|list/i, toolType: 'plugin', toolName: 'listDirectory' },
    { keywords: /검색|search|찾기|find/i, toolType: 'plugin', toolName: 'searchFiles' },

    // Git operations
    { keywords: /git|커밋|commit|브랜치|branch|push|pull/i, toolType: 'mcp', toolName: 'github' },
    { keywords: /gitlab|머지|merge request/i, toolType: 'mcp', toolName: 'gitlab' },

    // Browser/Web
    { keywords: /브라우저|browser|웹|web|스크린샷|screenshot|자동화|automation/i, toolType: 'mcp', toolName: 'playwright' },
    { keywords: /검색|search|구글|google|brave/i, toolType: 'mcp', toolName: 'brave-search' },

    // Development
    { keywords: /react|리액트|컴포넌트|component/i, toolType: 'skill', toolName: 'React' },
    { keywords: /docker|도커|컨테이너|container/i, toolType: 'skill', toolName: 'Docker' },
    { keywords: /kubernetes|k8s|쿠버네티스/i, toolType: 'skill', toolName: 'Kubernetes' },
    { keywords: /api|엔드포인트|endpoint|rest/i, toolType: 'skill', toolName: 'API Design' },
    { keywords: /타입스크립트|typescript|ts/i, toolType: 'skill', toolName: 'TypeScript' },
    { keywords: /python|파이썬/i, toolType: 'skill', toolName: 'Python' },

    // Commands
    { keywords: /명령|command|실행|execute|터미널|terminal|shell/i, toolType: 'plugin', toolName: 'executeCommand' },
  ];

  // Match static patterns
  for (const { keywords, toolType, toolName } of staticPatterns) {
    if (keywords.test(lowerPrompt)) {
      recommendations.push(`${toolType}:${toolName}`);
    }
  }

  // Match dynamic patterns from installed tools (auto-generated)
  // This allows newly installed tools to be automatically recommended
  for (const { pattern, toolType, toolName } of tools.dynamicPatterns) {
    if (pattern.test(lowerPrompt) && !recommendations.includes(`${toolType}:${toolName}`)) {
      recommendations.push(`${toolType}:${toolName}`);
    }
  }

  return [...new Set(recommendations)].slice(0, 5); // Max 5 recommendations
}

// Merge rate limit state into AI list from NCO Gateway
function mergeLocalRateLimits(ais: Array<{ id: string; isRateLimited?: boolean; rateLimitInfo?: unknown }>): void {
  const state = loadRateLimitState();

  for (const ai of ais) {
    const providerState = state?.providers?.[ai.id];
    if (providerState && isLocallyRateLimited(ai.id)) {
      const resetTime = providerState.limitedAt! + (providerState.retryAfter! * 1000);
      const now = Date.now();
      const remainingMs = Math.max(0, resetTime - now);
      
      if (remainingMs > 0) {
        ai.isRateLimited = true;
        ai.rateLimitInfo = {
          reason: providerState.lastError || 'Rate limited',
          resetIn: Math.ceil(remainingMs / 1000),
          resetTime: resetTime,
          retryAfter: Math.ceil(remainingMs / 1000),
          detectedAt: providerState.limitedAt,
          source: 'local_detection',
        };
        console.log(`[vite-chat-plugin] Merged rate limit for ${ai.id}: ${providerState.lastError || 'Rate limited'} (retry in ${Math.ceil(remainingMs / 1000)}s)`);
      } else {
        // Rate limit expired, clear it
        ai.isRateLimited = false;
        ai.rateLimitInfo = undefined;
      }
    }
  }
}

// Timeout configuration
const CHAT_TIMEOUT_MS = 60000; // 1 minute for chat messages (reduced for faster feedback)
const HEALTH_CHECK_TIMEOUT_MS = 2000; // 2 seconds for health checks
const STREAM_TIMEOUT_MS = 90000; // 1.5 minutes for streaming responses

// Redis client for direct job result lookup (fallback for BullMQ->DB sync issue)
import { createClient } from 'redis';

let redisClient: ReturnType<typeof createClient> | null = null;

async function getRedisClient() {
  if (!redisClient) {
    redisClient = createClient({ url: 'redis://localhost:6379' });
    redisClient.on('error', (err) => {
      console.error('[vite-chat-plugin] Redis error:', err.message);
    });
    try {
      await redisClient.connect();
    } catch (e) {
      console.error('[vite-chat-plugin] Redis connect failed:', e);
      redisClient = null;
    }
  }
  return redisClient;
}

// Get BullMQ job result from Redis directly
async function getBullMQJobResult(taskId: string, ai: string): Promise<{
  status: string;
  response?: string;
  error?: string;
} | null> {
  try {
    const redis = await getRedisClient();
    if (!redis) return null;

    const queueName = `nco-${ai}`;
    const jobKey = `bull:${queueName}:${taskId}`;
    const jobData = await redis.hGetAll(jobKey);

    if (jobData && jobData.returnvalue) {
      const result = JSON.parse(jobData.returnvalue);
      return {
        status: result.status || 'completed',
        response: result.response,
        error: result.error,
      };
    }
    return null;
  } catch (err) {
    console.error('[vite-chat-plugin] Redis lookup error:', err);
    return null;
  }
}

// Submit task to NCO and poll for result (replaces non-existent /api/chat/messages)
async function submitTaskAndWaitForResult(
  ai: string,
  message: string,
  timeoutMs = CHAT_TIMEOUT_MS,
  maxTokens = 32000 // Increased from 8000 to 32000 for complex plans
): Promise<{ ok: boolean; response?: string; error?: string; taskId?: string }> {
  // Using 127.0.0.1 for faster IPv4 resolution
  const NCO_URL = 'http://127.0.0.1:6200';

  try {
    // Notify ai-live-status that this provider is working
    fetch('http://localhost:6260/api/ai-live-status/task-start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: ai, taskId: `chat-${ai}-${Date.now()}`, prompt: message.substring(0, 100) }),
    }).catch(() => {});

    // 1. Submit task with explicit polling mode (NOT realtime)
    // NCO Gateway defaults to realtime mode, but this plugin uses HTTP polling
    const submitRes = await fetch(`${NCO_URL}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ai,
        prompt: message,
        workspace_id: 'default',
        mode: 'polling', // CRITICAL: Use polling mode for HTTP-based polling
        max_tokens: maxTokens, // Pass token limit to NCO Gateway
        metadata: { source: 'vite-chat-plugin', mode: 'individual', maxTokens },
      }),
    });

    if (!submitRes.ok) {
      return { ok: false, error: `Task submit failed: ${submitRes.status}` };
    }

    const submitData = await submitRes.json() as { taskId?: string };
    const taskId = submitData.taskId;

    if (!taskId) {
      return { ok: false, error: 'No taskId returned' };
    }

    console.log(`[vite-chat-plugin] Task submitted: ${taskId} for ${ai}`);

    // 2. Poll for completion
    const startTime = Date.now();
    const pollInterval = 500;

    while (Date.now() - startTime < timeoutMs) {
      // First check task API
      const statusRes = await fetch(`${NCO_URL}/api/tasks/${taskId}?ai=${ai}`);
      const statusData = await statusRes.json() as {
        status?: string;
        response?: string;
        error?: string;
      };

      // If status is completed/failed from API
      if (statusData.status === 'completed' && statusData.response) {
        fetch('http://localhost:6260/api/ai-live-status/task-end', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: ai }),
        }).catch(() => {});
        return { ok: true, response: statusData.response, taskId };
      }
      if (statusData.status === 'failed') {
        fetch('http://localhost:6260/api/ai-live-status/task-end', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: ai }),
        }).catch(() => {});
        return { ok: false, error: statusData.error || 'Task failed', taskId };
      }

      // If queued/active, check Redis for BullMQ job result (fallback)
      if (statusData.status === 'queued' || statusData.status === 'active') {
        const redisResult = await getBullMQJobResult(taskId, ai);
        if (redisResult && redisResult.status === 'completed' && redisResult.response) {
          console.log(`[vite-chat-plugin] Got result from Redis for ${taskId}`);
          return { ok: true, response: redisResult.response, taskId };
        }
        if (redisResult && redisResult.status === 'failed') {
          return { ok: false, error: redisResult.error || 'Task failed', taskId };
        }
      }

      await new Promise(r => setTimeout(r, pollInterval));
    }

    fetch('http://localhost:6260/api/ai-live-status/task-end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: ai }),
    }).catch(() => {});
    return { ok: false, error: 'Task timeout', taskId };
  } catch (err) {
    fetch('http://localhost:6260/api/ai-live-status/task-end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: ai }),
    }).catch(() => {});
    console.error('[vite-chat-plugin] submitTaskAndWaitForResult error:', err);
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// SQLite database path (single source of truth)

// Initialize database connection
// Chat message type
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  ai?: string;
  mode?: string;
  sessionId?: string;
  workspace?: string;
}


// Load chat history from SQLite
function loadChatHistory(): Map<string, ChatMessage[]> {
  try {
    const db = getDB();
    const rows = db.prepare(`
      SELECT m.id, m.sessionId, m.role, m.content, m.ai, m.metadata, m.timestamp,
             s.mode
      FROM ChatMessage m
      JOIN ChatSession s ON m.sessionId = s.id
      ORDER BY m.timestamp ASC
      LIMIT 5000
    `).all() as Array<{
      id: string;
      sessionId: string;
      role: string;
      content: string;
      ai: string | null;
      metadata: string | null;
      timestamp: string;
      mode: string;
    }>;

    const store = new Map<string, ChatMessage[]>();
    for (const row of rows) {
      const msg: ChatMessage = {
        id: row.id,
        role: row.role as 'user' | 'assistant' | 'system',
        content: row.content,
        timestamp: new Date(row.timestamp).getTime(),
        ai: row.ai || undefined,
        mode: row.mode,
        sessionId: row.sessionId,
      };

      const workspace = row.sessionId.split(':')[0] || 'default';
      if (!store.has(workspace)) {
        store.set(workspace, []);
      }
      store.get(workspace)!.push(msg);
    }

    console.log(`[vite-chat-plugin] Loaded ${rows.length} messages from SQLite`);
    return store;
  } catch (e) {
    console.error('[vite-chat-plugin] Failed to load chat history from SQLite:', e);
    return new Map();
  }
}

// Save chat message to SQLite
function saveChatMessage(message: ChatMessage): void {
  try {
    const db = getDB();
    const sessionId = message.sessionId || 'default';
    const workspace = message.workspace || 'NCO-Dashboard';

    // Ensure session exists
    const sessionExists = db.prepare('SELECT id FROM ChatSession WHERE id = ?').get(sessionId);
    if (!sessionExists) {
      const now = new Date().toISOString();
      // Generate title from message content (first 50 chars)
      const title = message.role === 'user'
        ? message.content.slice(0, 50) + (message.content.length > 50 ? '...' : '')
        : `Chat ${sessionId.slice(0, 8)}`;
      db.prepare(`
        INSERT INTO ChatSession (id, mode, title, workspace, ais, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(sessionId, message.mode || 'individual', title, workspace, message.ai || 'gemini', now, now);
      console.log(`[vite-chat-plugin] Created new session: ${sessionId} in workspace: ${workspace}`);
    }

    // Insert message
    db.prepare(`
      INSERT INTO ChatMessage (id, sessionId, role, content, ai, metadata, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      message.id,
      sessionId,
      message.role,
      message.content,
      message.ai || null,
      message.mode ? JSON.stringify({ mode: message.mode }) : null,
      new Date(message.timestamp).toISOString()
    );

    // Update session's updatedAt
    db.prepare('UPDATE ChatSession SET updatedAt = ? WHERE id = ?')
      .run(new Date().toISOString(), sessionId);

  } catch (e) {
    console.error('[vite-chat-plugin] Failed to save chat message to SQLite:', e);
  }
}

// Delete chat messages for workspace from SQLite
function deleteChatMessages(workspace: string): void {
  try {
    const db = getDB();
    // Find sessions for this workspace
    const sessions = db.prepare(`
      SELECT id FROM ChatSession WHERE workspace = ? OR id LIKE ?
    `).all(workspace, `${workspace}:%`) as Array<{ id: string }>;

    for (const session of sessions) {
      db.prepare('DELETE FROM ChatMessage WHERE sessionId = ?').run(session.id);
      db.prepare('DELETE FROM ChatSession WHERE id = ?').run(session.id);
    }
    console.log(`[vite-chat-plugin] Deleted chat messages for workspace: ${workspace}`);
  } catch (e) {
    console.error('[vite-chat-plugin] Failed to delete chat messages:', e);
  }
}

// Update message feedback in SQLite
function updateMessageFeedback(messageId: string, feedback: 'like' | 'dislike' | null): boolean {
  try {
    const db = getDB();

    // Get existing metadata
    const row = db.prepare('SELECT metadata FROM ChatMessage WHERE id = ?').get(messageId) as { metadata: string | null } | undefined;
    if (!row) {
      console.log(`[vite-chat-plugin] Message not found for feedback: ${messageId}`);
      return false;
    }

    // Parse and update metadata
    let metadata: Record<string, unknown> = {};
    if (row.metadata) {
      try {
        metadata = JSON.parse(row.metadata);
      } catch {
        metadata = {};
      }
    }

    metadata.feedback = feedback;
    metadata.feedbackAt = Date.now();

    // Update in database
    db.prepare('UPDATE ChatMessage SET metadata = ? WHERE id = ?')
      .run(JSON.stringify(metadata), messageId);

    console.log(`[vite-chat-plugin] Updated feedback for message ${messageId}: ${feedback}`);
    return true;
  } catch (e) {
    console.error('[vite-chat-plugin] Failed to update message feedback:', e);
    return false;
  }
}

// Initialize from SQLite
const messageStore = loadChatHistory();

// Mock AI providers (fallback only) - All 8 AI providers
const MOCK_AIS = [
  { id: 'gemini', name: 'Gemini CLI', status: 'available', color: '#22c55e', isRunning: true, isRateLimited: false, queueSize: 0 },
  { id: 'gemini-api', name: 'Gemini API', status: 'available', color: '#8b5cf6', isRunning: true, isRateLimited: false, queueSize: 0 },
  { id: 'codex', name: 'OpenAI Codex', status: 'available', color: '#3b82f6', isRunning: true, isRateLimited: false, queueSize: 0 },
  { id: 'ollama', name: 'Ollama (Local)', status: 'available', color: '#f59e0b', isRunning: true, isRateLimited: false, queueSize: 0 },
  { id: 'claude-code', name: 'Claude Code', status: 'available', color: '#6366f1', isRunning: true, isRateLimited: false, queueSize: 0 },
  { id: 'copilot', name: 'GitHub Copilot', status: 'available', color: '#ec4899', isRunning: true, isRateLimited: false, queueSize: 0 },
  { id: 'cursor-agent', name: 'Cursor Agent', status: 'available', color: '#06b6d4', isRunning: true, isRateLimited: false, queueSize: 0 },
  { id: 'aider', name: 'Aider', status: 'available', color: '#14b8a6', isRunning: true, isRateLimited: false, queueSize: 0 },
];

// Check if NCO Gateway is available
async function isNCOGatewayAvailable(): Promise<boolean> {
  try {
    const response = await fetch(`${NCO_GATEWAY_URL}/health`, { signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT_MS) });
    return response.ok;
  } catch {
    return false;
  }
}

// Proxy request to NCO Gateway
async function proxyToNCO(path: string, method: string, body?: unknown, timeout = CHAT_TIMEOUT_MS): Promise<{ ok: boolean; data: unknown; status: number }> {
  try {
    const response = await fetch(`${NCO_GATEWAY_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${NCO_API_TOKEN}`,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
    const data = await response.json();
    return { ok: response.ok, data, status: response.status };
  } catch (error) {
    console.error('[vite-chat-plugin] NCO Gateway proxy error:', error);

    // Classify the error
    const errorMessage = error instanceof Error ? error.message : String(error);
    const isTimeout = errorMessage.includes('timeout') || errorMessage.includes('TimeoutError');

    if (isTimeout) {
      return {
        ok: false,
        data: { error: 'Request timeout - AI is taking longer than expected. Please try again or use a different AI.' },
        status: 504 // Gateway Timeout
      };
    }

    return { ok: false, data: { error: 'NCO Gateway unavailable' }, status: 503 };
  }
}

// Valid AI providers
const VALID_AIS = ALL_AI_PROVIDERS as const;
type ValidAI = typeof VALID_AIS[number];
void (VALID_AIS as readonly ValidAI[]); // Suppress unused warning

// ============================================================================
// Tool Call Parsing and Execution
// ============================================================================

interface ToolCallRequest {
  tool: string;
  parameters: Record<string, unknown>;
}

interface ToolCallResult {
  tool: string;
  success: boolean;
  result?: unknown;
  error?: string;
  executionTime: number;
}

// Parse tool_call blocks from AI response
function parseToolCalls(response: string): ToolCallRequest[] {
  const toolCalls: ToolCallRequest[] = [];
  const toolCallRegex = /```tool_call\s*([\s\S]*?)```/g;

  let match;
  while ((match = toolCallRegex.exec(response)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (parsed.tool && typeof parsed.tool === 'string') {
        toolCalls.push({
          tool: parsed.tool,
          parameters: parsed.parameters || {},
        });
      }
    } catch (e) {
      console.error('[vite-chat-plugin] Failed to parse tool_call:', e);
    }
  }

  return toolCalls;
}

// Execute a single tool call
async function executeToolCall(call: ToolCallRequest, aiId: string): Promise<ToolCallResult> {
  const startTime = Date.now();

  try {
    let result: unknown;

    switch (call.tool) {
      case 'readFile': {
        // Support both 'path' and 'file_path' parameter names (for AI compatibility)
        const filePath = (call.parameters.path || call.parameters.file_path || call.parameters.filepath) as string;
        if (!filePath) throw new Error('path is required');

        const fs = await import('fs');
        const path = await import('path');

        // Normalize path: handle WSL, Windows, and relative paths
        let resolvedPath: string;
        if (filePath.startsWith('/mnt/')) {
          // WSL path: /mnt/d/... → D:\...
          resolvedPath = filePath.replace(/^\/mnt\/([a-z])\//, (_, drive) => `${drive.toUpperCase()}:\\`).replace(/\//g, '\\');
        } else if (/^[A-Za-z]:/.test(filePath)) {
          // Already Windows absolute path
          resolvedPath = filePath;
        } else {
          // Relative path: resolve from current directory
          resolvedPath = path.resolve(process.cwd(), filePath);
        }

        if (!fs.existsSync(resolvedPath)) {
          throw new Error(`File not found: ${resolvedPath}`);
        }

        result = fs.readFileSync(resolvedPath, 'utf-8');
        break;
      }

      case 'writeFile': {
        // Support both 'path' and 'file_path' parameter names (for AI compatibility)
        const filePath = (call.parameters.path || call.parameters.file_path || call.parameters.filepath) as string;
        const content = call.parameters.content as string;
        if (!filePath || content === undefined) throw new Error('path and content are required');

        const fs = await import('fs');
        const path = await import('path');

        // Normalize path: handle WSL, Windows, and relative paths
        let resolvedPath: string;
        if (filePath.startsWith('/mnt/')) {
          resolvedPath = filePath.replace(/^\/mnt\/([a-z])\//, (_, drive) => `${drive.toUpperCase()}:\\`).replace(/\//g, '\\');
        } else if (/^[A-Za-z]:/.test(filePath)) {
          resolvedPath = filePath;
        } else {
          resolvedPath = path.resolve(process.cwd(), filePath);
        }

        // Check write permission for this AI
        const writeAllowed = ['claude-code', 'gemini', 'cursor-agent'].includes(aiId);
        if (!writeAllowed) {
          throw new Error(`AI ${aiId} does not have write permission`);
        }

        fs.writeFileSync(resolvedPath, content, 'utf-8');
        result = { success: true, path: resolvedPath };
        break;
      }

      case 'listDirectory': {
        // Support both 'path' and 'dir_path' parameter names (for AI compatibility)
        const dirPath = (call.parameters.path || call.parameters.dir_path || call.parameters.directory) as string || process.cwd();
        const fs = await import('fs');
        const path = await import('path');

        // Normalize path: handle WSL, Windows, and relative paths
        let resolvedPath: string;
        if (dirPath.startsWith('/mnt/')) {
          resolvedPath = dirPath.replace(/^\/mnt\/([a-z])\//, (_, drive) => `${drive.toUpperCase()}:\\`).replace(/\//g, '\\');
        } else if (/^[A-Za-z]:/.test(dirPath)) {
          resolvedPath = dirPath;
        } else {
          resolvedPath = path.resolve(process.cwd(), dirPath);
        }

        const entries = fs.readdirSync(resolvedPath, { withFileTypes: true });
        result = entries.map(e => ({
          name: e.name,
          type: e.isDirectory() ? 'directory' : 'file',
        }));
        break;
      }

      case 'searchFiles': {
        const pattern = call.parameters.pattern as string;
        if (!pattern) throw new Error('pattern is required');

        // Simple glob-like search using fs
        const { glob } = await import('glob');
        const files = await glob(pattern, { cwd: process.cwd() });
        result = files.slice(0, 50); // Limit results
        break;
      }

      case 'listMCPs': {
        // Proxy to MCP API
        const response = await fetch('http://localhost:6260/api/mcps');
        result = await response.json();
        break;
      }

      case 'executeMCP': {
        const server = call.parameters.server as string;
        const tool = call.parameters.tool as string;
        if (!server || !tool) throw new Error('server and tool are required');

        const response = await fetch('http://localhost:6260/api/mcps/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(call.parameters),
        });
        result = await response.json();
        break;
      }

      case 'listSkills': {
        const response = await fetch('http://localhost:6260/api/skills');
        result = await response.json();
        break;
      }

      case 'executeSkill': {
        const skill = call.parameters.skill as string;
        if (!skill) throw new Error('skill is required');

        const response = await fetch(`http://localhost:6260/api/skills/${encodeURIComponent(skill)}/content`);
        result = await response.json();
        break;
      }

      case 'executeCommand': {
        const command = call.parameters.command as string;
        if (!command) throw new Error('command is required');

        // Check terminal permission
        const terminalAllowed = ['claude-code', 'cursor-agent'].includes(aiId);
        if (!terminalAllowed) {
          throw new Error(`AI ${aiId} does not have terminal permission`);
        }

        // Execute via child_process
        const { exec } = await import('child_process');
        const { promisify } = await import('util');
        const execAsync = promisify(exec);

        const { stdout, stderr } = await execAsync(command, {
          cwd: process.cwd(),
          timeout: 30000,
        });

        result = { stdout, stderr };
        break;
      }

      default:
        throw new Error(`Unknown tool: ${call.tool}`);
    }

    console.log(`[vite-chat-plugin] Tool ${call.tool} executed by ${aiId} in ${Date.now() - startTime}ms`);

    // Track tool usage - REAL usage recording (no mock data)
    trackToolUsage(call.tool, aiId, call.parameters).catch(() => {
      // Silent fail - don't block tool execution
    });

    return {
      tool: call.tool,
      success: true,
      result,
      executionTime: Date.now() - startTime,
    };
  } catch (error) {
    console.error(`[vite-chat-plugin] Tool ${call.tool} failed:`, error);
    return {
      tool: call.tool,
      success: false,
      error: error instanceof Error ? error.message : String(error),
      executionTime: Date.now() - startTime,
    };
  }
}

/**
 * Track tool usage - Records REAL MCP/Skill/Plugin usage
 * This is called when AI actually executes a tool, not when text mentions it
 */
async function trackToolUsage(
  toolName: string,
  aiId: string,
  parameters: Record<string, unknown>
): Promise<void> {
  // Determine tool type and actual tool name
  let toolType: 'mcp' | 'skill' | 'plugin';
  let actualToolName: string;

  switch (toolName) {
    case 'executeMCP':
      toolType = 'mcp';
      actualToolName = (parameters.server as string) || 'unknown-mcp';
      break;
    case 'listMCPs':
      toolType = 'mcp';
      actualToolName = 'list-mcps';
      break;
    case 'executeSkill':
      toolType = 'skill';
      actualToolName = (parameters.skill as string) || 'unknown-skill';
      break;
    case 'listSkills':
      toolType = 'skill';
      actualToolName = 'list-skills';
      break;
    // Core file operations are plugins
    case 'readFile':
    case 'writeFile':
    case 'listDirectory':
    case 'searchFiles':
    case 'executeCommand':
      toolType = 'plugin';
      actualToolName = toolName;
      break;
    default:
      // Unknown tool - skip tracking
      return;
  }

  try {
    await fetch('http://localhost:6260/api/tools/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool_type: toolType,
        tool_name: actualToolName,
        ai_name: aiId,
        workspace_id: 'nco-dashboard',
        timestamp: new Date().toISOString(),
      }),
    });
    console.log(`[vite-chat-plugin] Tracked ${toolType}/${actualToolName} usage by ${aiId}`);
  } catch (error) {
    // Silent fail - tracking shouldn't block execution
  }
}

// Process AI response: parse tool calls, execute them, and enhance response
async function processAIResponse(aiId: string, response: string): Promise<{ response: string; toolResults: ToolCallResult[] }> {
  const toolCalls = parseToolCalls(response);

  if (toolCalls.length === 0) {
    return { response, toolResults: [] };
  }

  console.log(`[vite-chat-plugin] Processing ${toolCalls.length} tool calls from ${aiId}`);

  // Execute all tool calls
  const toolResults = await Promise.all(
    toolCalls.map(call => executeToolCall(call, aiId))
  );

  // Enhance response with tool results
  let enhancedResponse = response;

  // Add tool execution results section
  const resultsSection = toolResults.map(r => {
    if (r.success) {
      const resultStr = typeof r.result === 'string'
        ? r.result.substring(0, 2000)
        : JSON.stringify(r.result, null, 2).substring(0, 2000);
      return `✅ **${r.tool}** (${r.executionTime}ms)\n\`\`\`\n${resultStr}\n\`\`\``;
    } else {
      return `❌ **${r.tool}** failed: ${r.error}`;
    }
  }).join('\n\n');

  enhancedResponse += `\n\n---\n### 🔧 Tool Execution Results\n${resultsSection}`;

  return { response: enhancedResponse, toolResults };
}

// 🔥 Detect broadcast/parallel intent
function detectBroadcastIntent(message: string): boolean {
  const broadcastPatterns = [
    // Explicit multi-AI patterns
    /모든\s*ai|all\s*ai|every\s*ai|각\s*ai/i,
    /모두에게|다같이|다\s*같이|함께|전부|everybody/i,
    /브로드캐스트|broadcast/i,
    /ai들?에게.*물어|ai들?한테/i,
    /각자.*대답|각자.*응답|each.*respond/i,
    // 🔥 Explicit mode keywords
    /병렬.*처리|병렬로|parallel/i,
    /동시에.*물어|동시.*질문/i,
    /ai들?과.*물어|ai들?에게.*질문/i,
    /여러.*ai|multiple.*ai/i,
    // 🔥 Implicit multi-AI patterns
    /ai들?과|ai들?한테|ai들?에게/i,
    /다.*물어|전부.*물어/i,
    // 🔥 Natural Korean expressions for multi-AI interaction
    /서로.*인사|서로.*대화|서로.*얘기/i,
    /같이.*인사|같이.*대화|같이.*얘기/i,
    /모두.*인사|모두.*대화|모두.*얘기/i,
    /다들.*인사|다들.*대화|다들.*얘기/i,
  ];
  return broadcastPatterns.some(p => p.test(message));
}

// 🔥 Detect discussion intent (reserved for future multi-AI discussion mode)
// function detectDiscussionIntent(message: string): boolean {
//   const discussionPatterns = [
//     /토론해|토론하자|discuss|debate/i,
//     /ai들?끼리|협업해|협력해|collaborate/i,
//     /의견.*나눠|의견.*교환/i,
//     /리뷰.*해|review/i,
//     /분석.*해|analyze/i,
//     /검토.*해|examine/i,
//   ];
//   return discussionPatterns.some(p => p.test(message));
// }

// 🔥 NEW: Smart AI synthesis using Supervisor (with fallback chain)
async function synthesizeResponses(
  originalQuery: string,
  responses: Array<{ ai: string; response: string; success: boolean }>,
  supervisorAI: string = 'gemini'  // Changed default from ollama to gemini
): Promise<string> {
  const successResponses = responses.filter(r => r.success);
  if (successResponses.length === 0) return '';
  if (successResponses.length === 1) return successResponses[0].response;

  const synthesisPrompt = `[NCO Supervisor 역할]
당신은 NCO 시스템의 Supervisor AI입니다. 여러 AI의 응답을 종합 분석합니다.
각 AI가 도구를 사용한 경우, 그 결과도 종합에 포함하세요.

[원래 질문]
${originalQuery}

[각 AI의 응답]
${successResponses.map(r => `[${r.ai}]: ${r.response.substring(0, 5000)}`).join('\n\n')}

[종합 분석 요청]
위 응답들을 종합하여 간결하게 정리해주세요:
1. 공통 핵심 포인트
2. 각 AI별 특징적 관점
3. 종합 결론

마크다운 형식으로 한국어로 답변하세요.`;

  // Fallback chain: primary supervisor -> gemini -> codex -> ollama
  const fallbackChain = [supervisorAI, 'gemini', 'codex', 'ollama'].filter((v, i, a) => a.indexOf(v) === i);
  const SYNTHESIS_TIMEOUT = 30000; // 30 seconds for synthesis

  for (const ai of fallbackChain) {
    try {
      console.log(`[vite-chat-plugin] 🔄 Synthesis request to ${ai}...`);

      // Use task-based API (NCO Gateway doesn't have /api/chat/messages)
      const result = await submitTaskAndWaitForResult(ai, synthesisPrompt, SYNTHESIS_TIMEOUT);

      if (result.ok && result.response && result.response.trim()) {
        console.log(`[vite-chat-plugin] ✅ Synthesis completed by ${ai} (${result.response.length} chars)`);
        return result.response;
      }
      console.warn(`[vite-chat-plugin] ⚠️ Synthesis by ${ai} empty/failed: ok=${result.ok}, error=${result.error || 'empty response'}`);
    } catch (e) {
      console.error(`[vite-chat-plugin] ❌ Synthesis by ${ai} failed:`, e);
    }
  }

  // Final fallback: return a simple combined response (no AI needed)
  console.log('[vite-chat-plugin] 📝 Using simple synthesis fallback');
  return `## 📊 종합 응답\n\n${successResponses.map(r => `### ${r.ai}\n${r.response.substring(0, 10000)}${r.response.length > 10000 ? '...' : ''}`).join('\n\n')}`;
}

// Smart AI selection for "auto" mode
function selectAIForPrompt(message: string): string {
  const lowerMessage = message.toLowerCase();

  // Code-related prompts -> Codex
  if (lowerMessage.includes('code') || lowerMessage.includes('function') ||
      lowerMessage.includes('write') || lowerMessage.includes('implement') ||
      lowerMessage.includes('debug') || lowerMessage.includes('fix')) {
    return 'codex';
  }

  // Korean prompts -> Gemini (good multilingual support)
  if (/[\uAC00-\uD7AF]/.test(message)) {
    return 'gemini';
  }

  // Default to Gemini
  return 'gemini';
}

// Mock AI responses (fallback only)
function generateMockResponse(_message: string, ai: string): string {
  return `[MOCK - NCO Gateway Offline] ${ai} would respond here. Start NCO Gateway for real AI responses.`;
}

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

function getAvailableAIs(allProviders: AIProvider[]): AIProvider[] {
  return allProviders.filter(aiId => !isLocallyRateLimited(aiId));
}

export function viteChatPlugin(): Plugin {
  return {
    name: 'vite-chat-plugin',
    configureServer(server: ViteDevServer) {
      // Middleware to intercept chat API requests before proxy
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';

        // Only handle /api/chat/* routes
        if (!url.startsWith('/api/chat')) {
          return next();
        }

        try {
          // Check if NCO Gateway is available
          const ncoAvailable = await isNCOGatewayAvailable();
          console.log(`[vite-chat-plugin] NCO Gateway available: ${ncoAvailable}`);

          // GET /api/chat/sessions - Get chat sessions list
          if (url.startsWith('/api/chat/sessions') && req.method === 'GET' && !url.includes('/api/chat/sessions/')) {
            const urlObj = new URL(url, 'http://localhost');
            const workspace = urlObj.searchParams.get('workspace'); // null = all workspaces
            const limit = parseInt(urlObj.searchParams.get('limit') || '50', 10);

            try {
              const db = getDB();

              // If no workspace specified, return all sessions
              let sessions;
              if (workspace) {
                sessions = db.prepare(`
                  SELECT
                    s.id,
                    s.title,
                    s.mode,
                    s.workspace as workspaceId,
                    s.createdAt,
                    s.updatedAt,
                    COUNT(m.id) as messageCount,
                    (SELECT content FROM ChatMessage WHERE sessionId = s.id ORDER BY timestamp DESC LIMIT 1) as lastMessage
                  FROM ChatSession s
                  LEFT JOIN ChatMessage m ON m.sessionId = s.id
                  WHERE s.workspace = ? OR s.id LIKE ?
                  GROUP BY s.id
                  ORDER BY s.updatedAt DESC
                  LIMIT ?
                `).all(workspace, `${workspace}:%`, limit);
              } else {
                // Return all sessions across all workspaces
                sessions = db.prepare(`
                  SELECT
                    s.id,
                    s.title,
                    s.mode,
                    s.workspace as workspaceId,
                    s.createdAt,
                    s.updatedAt,
                    COUNT(m.id) as messageCount,
                    (SELECT content FROM ChatMessage WHERE sessionId = s.id ORDER BY timestamp DESC LIMIT 1) as lastMessage
                  FROM ChatSession s
                  LEFT JOIN ChatMessage m ON m.sessionId = s.id
                  GROUP BY s.id
                  ORDER BY s.updatedAt DESC
                  LIMIT ?
                `).all(limit);
              }

              const typedSessions = sessions as Array<{
                id: string;
                title: string;
                mode: string;
                workspaceId: string;
                createdAt: string;
                updatedAt: string;
                messageCount: number;
                lastMessage: string | null;
              }>;

              const formattedSessions = typedSessions.map(s => ({
                id: s.id,
                workspaceId: s.workspaceId || 'default',
                title: s.title,
                createdAt: new Date(s.createdAt).getTime(),
                updatedAt: new Date(s.updatedAt).getTime(),
                messageCount: s.messageCount || 0,
                lastMessage: s.lastMessage ? s.lastMessage.substring(0, 100) : null,
                metadata: { mode: s.mode },
              }));

              console.log(`[vite-chat-plugin] Loaded ${formattedSessions.length} sessions for workspace: ${workspace || 'all'}`);
              return sendJson(res, { success: true, sessions: formattedSessions });
            } catch (e) {
              console.error('[vite-chat-plugin] Failed to load sessions:', e);
              return sendJson(res, { success: false, error: String(e), sessions: [] }, 500);
            }
          }

          // GET /api/chat/sessions/:id - Get single session with messages
          if (url.match(/\/api\/chat\/sessions\/[^/]+/) && req.method === 'GET') {
            const sessionId = url.split('/api/chat/sessions/')[1]?.split('?')[0];
            if (!sessionId) {
              return sendJson(res, { error: 'Session ID required' }, 400);
            }

            try {
              const db = getDB();
              const session = db.prepare(`
                SELECT id, title, mode, workspace, ais, createdAt, updatedAt
                FROM ChatSession WHERE id = ?
              `).get(sessionId) as {
                id: string;
                title: string;
                mode: string;
                workspace: string;
                ais: string;
                createdAt: string;
                updatedAt: string;
              } | undefined;

              if (!session) {
                return sendJson(res, { error: 'Session not found' }, 404);
              }

              const messages = db.prepare(`
                SELECT id, role, content, ai, metadata, timestamp
                FROM ChatMessage WHERE sessionId = ?
                ORDER BY timestamp ASC
              `).all(sessionId) as Array<{
                id: string;
                role: string;
                content: string;
                ai: string | null;
                metadata: string | null;
                timestamp: string;
              }>;

              const formattedMessages = messages.map(m => ({
                id: m.id,
                role: m.role,
                content: m.content,
                ai: m.ai || undefined,
                timestamp: new Date(m.timestamp).getTime(),
                metadata: m.metadata ? JSON.parse(m.metadata) : undefined,
              }));

              return sendJson(res, {
                success: true,
                session: {
                  id: session.id,
                  title: session.title,
                  mode: session.mode,
                  workspaceId: session.workspace,
                  ais: session.ais?.split(',') || [],
                  createdAt: new Date(session.createdAt).getTime(),
                  updatedAt: new Date(session.updatedAt).getTime(),
                },
                messages: formattedMessages,
              });
            } catch (e) {
              console.error('[vite-chat-plugin] Failed to load session:', e);
              return sendJson(res, { success: false, error: String(e) }, 500);
            }
          }

          // DELETE /api/chat/sessions/:id - Delete a session
          if (url.match(/\/api\/chat\/sessions\/[^/]+/) && req.method === 'DELETE') {
            const sessionId = url.split('/api/chat/sessions/')[1]?.split('?')[0];
            if (!sessionId) {
              return sendJson(res, { error: 'Session ID required' }, 400);
            }

            try {
              const db = getDB();
              db.prepare('DELETE FROM ChatMessage WHERE sessionId = ?').run(sessionId);
              db.prepare('DELETE FROM ChatSession WHERE id = ?').run(sessionId);
              console.log(`[vite-chat-plugin] Deleted session: ${sessionId}`);
              return sendJson(res, { success: true, message: 'Session deleted' });
            } catch (e) {
              console.error('[vite-chat-plugin] Failed to delete session:', e);
              return sendJson(res, { success: false, error: String(e) }, 500);
            }
          }

          // GET /api/chat/ais - Get available AIs
          if (url.startsWith('/api/chat/ais') && req.method === 'GET') {
            if (ncoAvailable) {
              // Proxy to NCO Gateway
              const result = await proxyToNCO('/api/chat/ais', 'GET');

              // Merge local rate limits into the response
              if (result.ok && result.data) {
                const data = result.data as { ais?: Array<{ id: string; isRateLimited?: boolean; rateLimitInfo?: unknown }> };
                if (data.ais && Array.isArray(data.ais)) {
                  mergeLocalRateLimits(data.ais);
                  console.log(`[vite-chat-plugin] Merged local rate limits into AI list`);
                }
                return sendJson(res, result.data, result.status);
              }
              // NCO Gateway doesn't have this endpoint, fall through to mock
              console.log(`[vite-chat-plugin] NCO Gateway /api/chat/ais not available, using mock`);
            }
            // Fallback to mock - also apply local rate limits
            const mockAIs = [...MOCK_AIS];
            mergeLocalRateLimits(mockAIs);
            
            // Also check RateLimitStore from SQLite for additional rate limits
            // Use direct file access instead of HTTP fetch to avoid circular dependency
            try {
              const rateLimitState = loadRateLimitState();
              
              if (rateLimitState?.providers) {
                for (const ai of mockAIs) {
                  const providerState = rateLimitState.providers[ai.id];
                  if (providerState?.status === 'limited' && providerState.retryAfter) {
                    const resetTime = (providerState.limitedAt || Date.now()) + (providerState.retryAfter * 1000);
                    const now = Date.now();
                    const remainingMs = Math.max(0, resetTime - now);
                    
                    if (remainingMs > 0) {
                      ai.isRateLimited = true;
                      ai.rateLimitInfo = {
                        reason: providerState.lastError || 'Rate limited',
                        resetIn: Math.ceil(remainingMs / 1000),
                        resetTime: resetTime,
                        retryAfter: Math.ceil(remainingMs / 1000),
                        detectedAt: providerState.limitedAt,
                        source: 'rate_limit_store',
                      };
                      console.log(`[vite-chat-plugin] Applied rate limit from store for ${ai.id}`);
                    }
                  }
                }
              }
            } catch (e) {
              console.warn('[vite-chat-plugin] Failed to load rate limit state:', e);
            }
            
            return sendJson(res, {
              success: true,
              ais: mockAIs,
              _mock: true,
            });
          }

          // POST /api/chat/messages - Send message to AI
          if (url === '/api/chat/messages' && req.method === 'POST') {
            const body = await parseBody(req);
            const { workspace: originalWorkspace = 'default', message, ai = 'gemini', metadata: originalMetadata } = body as {
              workspace?: string;
              message?: string;
              ai?: string;
              metadata?: Record<string, unknown>;
            };
            const workspace = originalWorkspace;
            const metadata = originalMetadata || {};

            if (!message) {
              return sendJson(res, { error: 'Message is required' }, 400);
            }

            // Get all available AIs for fallback (exclude rate limited ones)
            const availableAIs = getAvailableAIs(ALL_AI_PROVIDERS);

            // 🔥 Check for broadcast/parallel intent FIRST
            // Skip broadcast detection for synthesis calls (recursive prevention)
            const isSynthesisCall = metadata?.isSupervisor === true || metadata?.mode === 'synthesis';
            const isBroadcast = !isSynthesisCall && detectBroadcastIntent(String(message));

            if (isBroadcast && availableAIs.length >= 2 && ncoAvailable) {
              console.log(`[vite-chat-plugin] 🔊 BROADCAST mode detected - sending to ${availableAIs.length} AIs`);

              // 🔥 Fetch installed tools dynamically
              const installedTools = await fetchInstalledTools();
              const toolContext = generateToolContext(installedTools);
              const recommendations = recommendToolsForPrompt(String(message), installedTools);

              // 🔥 Create broadcast context prompt for each AI with DYNAMIC TOOL capabilities
              const createBroadcastPrompt = (targetAI: string, userMessage: string) => {
                // Get AI role and permissions from orchestrator
                const aiRoles: Record<string, { role: string; tools: string[] }> = {
                  'claude-code': { role: 'Commander', tools: ['readFile', 'writeFile', 'listDirectory', 'searchFiles', 'executeCommand', 'listMCPs', 'executeMCP', 'listSkills', 'executeSkill'] },
                  'gemini': { role: 'Supervisor', tools: ['readFile', 'writeFile', 'listDirectory', 'searchFiles', 'listMCPs', 'executeMCP', 'listSkills', 'executeSkill'] },
                  'codex': { role: 'Worker', tools: ['readFile', 'listDirectory', 'searchFiles', 'listMCPs', 'executeMCP', 'listSkills', 'executeSkill'] },
                  'ollama': { role: 'Worker', tools: ['readFile', 'listDirectory', 'searchFiles', 'listSkills', 'executeSkill'] },
                  'copilot': { role: 'Worker', tools: ['readFile', 'listDirectory', 'searchFiles', 'listMCPs', 'listSkills', 'executeSkill'] },
                  'cursor-agent': { role: 'Analyst', tools: ['readFile', 'writeFile', 'listDirectory', 'searchFiles', 'executeCommand', 'listMCPs', 'executeMCP', 'listSkills', 'executeSkill'] },
                };

                const aiInfo = aiRoles[targetAI] || { role: 'Worker', tools: ['readFile', 'listDirectory', 'searchFiles'] };

                // Build recommendation section
                const recommendationSection = recommendations.length > 0
                  ? `\n[이 요청에 추천되는 도구]\n${recommendations.map(r => `  ⭐ ${r}`).join('\n')}\n`
                  : '';

                return `[NCO 시스템 - AI Agent: ${targetAI}]
역할: ${aiInfo.role} | 모드: 브로드캐스트 (다중 AI 동시 응답)
사용 가능 도구: ${aiInfo.tools.join(', ')}

[중요: 도구 사용 규칙]
1. 파일 내용을 확인하려면 반드시 readFile을 사용하세요 (listDirectory는 파일 내용을 읽지 못합니다)
2. listDirectory는 디렉토리 구조만 확인할 때만 사용하세요
3. 파일 분석/수정 요청시: readFile → 분석 → writeFile 순서로 진행
4. MCP 서버 사용: executeMCP로 설치된 MCP 기능 활용
5. Skill 사용: executeSkill로 설치된 Skill 지식 활용

[도구 사용 형식 - 반드시 이 JSON 형식만 사용]
\`\`\`tool_call
{"tool":"readFile","parameters":{"path":"파일경로"}}
\`\`\`

[기본 도구]
- readFile: 파일 내용 읽기 (가장 중요!)
- writeFile: 파일 쓰기
- listDirectory: 디렉토리 목록
- searchFiles: 파일 검색
- executeCommand: 터미널 명령 실행 (claude-code, cursor-agent만)
- executeMCP: MCP 서버 도구 실행
- executeSkill: NCO Skill 실행
- listMCPs: 설치된 MCP 목록
- listSkills: 설치된 Skill 목록
${recommendationSection}
${toolContext ? `\n${toolContext}\n` : ''}
[절대 금지] Python 형식(tool_code, print, read_file), 다른 JSON 형식 사용 금지

[사용자 요청]
${userMessage}

한국어로 친근하게 응답하세요. 필요하면 적극적으로 도구를 사용하세요.`;
              };

              // Send to ALL available AIs in parallel with TOOL EXECUTION
              // Use individual timeout per AI (60s) to prevent slow AIs from blocking others
              const PER_AI_TIMEOUT = 60000; // 60 seconds per AI

              const broadcastPromises = availableAIs.map(async (targetAI: AIProvider) => {
                const attemptRequest = async (retryCount = 0): Promise<{ ai: string; response: string; success: boolean; toolResults: ToolCallResult[] }> => {
                  try {
                    const broadcastMessage = createBroadcastPrompt(targetAI, String(message));

                    // Use task-based API (NCO Gateway doesn't have /api/chat/messages)
                    const result = await submitTaskAndWaitForResult(targetAI, broadcastMessage, PER_AI_TIMEOUT);

                    if (result.ok && result.response && result.response.trim()) {
                      // 🔧 Process tool calls in the response
                      const processed = await processAIResponse(targetAI, result.response);
                      return {
                        ai: targetAI,
                        response: processed.response,
                        success: true,
                        toolResults: processed.toolResults,
                      };
                    }

                    // Retry once on empty response
                    if (retryCount === 0 && (!result.response || !result.response.trim())) {
                      console.log(`[vite-chat-plugin] Retrying ${targetAI} due to empty response...`);
                      return attemptRequest(1);
                    }

                    return { ai: targetAI, response: result.error || 'Empty response', success: false, toolResults: [] };
                  } catch (e) {
                    // Retry once on error
                    if (retryCount === 0) {
                      console.log(`[vite-chat-plugin] Retrying ${targetAI} due to error: ${e}`);
                      return attemptRequest(1);
                    }
                    return { ai: targetAI, response: `Error: ${e instanceof Error ? e.message : String(e)}`, success: false, toolResults: [] };
                  }
                };

                return attemptRequest();
              });

              const allResults = await Promise.all(broadcastPromises);
              console.log(`[vite-chat-plugin] Broadcast results: ${allResults.filter(r => r.success).length}/${allResults.length} success`);
              const successResults = allResults.filter(r => r.success);

              // Count tool executions
              const totalToolCalls = allResults.reduce((sum: number, r: AIAttemptResult) => sum + (r.toolResults?.length || 0), 0);
              const successfulToolCalls = allResults.reduce((sum: number, r: AIAttemptResult) =>
                sum + (r.toolResults?.filter((t: ToolCallResult) => t.success).length || 0), 0);

              // Format individual responses
              const formattedResponses = allResults.map((r: AIAttemptResult) => {
                let header = `### [${r.ai}] ${r.success ? '✅' : '❌'}`;
                if (r.toolResults && r.toolResults.length > 0) {
                  header += ` 🔧 ${r.toolResults.filter((t: ToolCallResult) => t.success).length}/${r.toolResults.length} tools`;
                }
                return `${header}\n${r.response}`;
              }).join('\n\n---\n\n');

              // 🔥 Auto-synthesis: Supervisor AI summarizes all responses
              let synthesis = '';
              if (successResults.length >= 2) {
                console.log(`[vite-chat-plugin] 🧠 Running auto-synthesis with ${successResults.length} responses`);
                synthesis = await synthesizeResponses(String(message), allResults, 'gemini');
              }

              // Create final response with synthesis first
              let finalResponse = `## 🔊 브로드캐스트 결과 (${successResults.length}/${allResults.length} 성공)`;

              // Add tool execution summary if any tools were used
              if (totalToolCalls > 0) {
                finalResponse += ` | 🔧 Tools: ${successfulToolCalls}/${totalToolCalls}`;
              }
              finalResponse += `\n\n`;

              if (synthesis) {
                finalResponse += `### 📋 종합 요약 (Supervisor AI)\n${synthesis}\n\n---\n\n`;
              }

              finalResponse += `### 📝 개별 응답\n\n${formattedResponses}`;

              // Real-time scoring: Score parallel/broadcast responses
              const broadcastId = `broadcast_${Date.now()}`;
              try {
                const parallelResults = allResults.map(r => ({
                  providerId: r.ai as AIProvider,
                  messageId: `${broadcastId}_${r.ai}`,
                  prompt: String(message),
                  response: r.response,
                  latencyMs: undefined, // Individual latencies not tracked in broadcast
                  success: r.success,
                }));
                await scoreCollector.collectParallelScores(
                  parallelResults,
                  (metadata?.sessionId as string) || 'broadcast',
                  workspace
                );
                console.log(`[vite-chat-plugin] Scored ${parallelResults.length} parallel responses`);
              } catch (scoreError) {
                console.error('[vite-chat-plugin] Failed to score parallel responses:', scoreError);
              }

              return sendJson(res, {
                id: broadcastId,
                sessionId: (metadata?.sessionId as string) || 'broadcast',
                response: finalResponse,
                synthesis: synthesis || null,
                mode: 'broadcast',
                aiResponses: allResults,
                successCount: successResults.length,
                totalCount: allResults.length,
                toolStats: { total: totalToolCalls, successful: successfulToolCalls },
                timestamp: Date.now(),
              });
            }

            // Handle "auto" mode by selecting appropriate AI based on prompt
            const selectedAI = ai === 'auto' ? selectAIForPrompt(String(message)) : ai;

            // 🔥 Fetch installed tools dynamically for individual mode
            const installedToolsIndiv = await fetchInstalledTools();
            const toolContextIndiv = generateToolContext(installedToolsIndiv);
            const recommendationsIndiv = recommendToolsForPrompt(String(message), installedToolsIndiv);

            // Create individual chat prompt with DYNAMIC tool capabilities
            const createIndividualPrompt = (targetAI: string, userMessage: string) => {
              const aiRoles: Record<string, { role: string; tools: string[] }> = {
                'claude-code': { role: 'Commander', tools: ['readFile', 'writeFile', 'listDirectory', 'searchFiles', 'executeCommand', 'listMCPs', 'executeMCP', 'listSkills', 'executeSkill'] },
                'gemini': { role: 'Supervisor', tools: ['readFile', 'writeFile', 'listDirectory', 'searchFiles', 'listMCPs', 'executeMCP', 'listSkills', 'executeSkill'] },
                'codex': { role: 'Worker', tools: ['readFile', 'listDirectory', 'searchFiles', 'listMCPs', 'executeMCP', 'listSkills', 'executeSkill'] },
                'ollama': { role: 'Worker', tools: ['readFile', 'listDirectory', 'searchFiles', 'listSkills', 'executeSkill'] },
                'copilot': { role: 'Worker', tools: ['readFile', 'listDirectory', 'searchFiles', 'listMCPs', 'listSkills', 'executeSkill'] },
                'cursor-agent': { role: 'Analyst', tools: ['readFile', 'writeFile', 'listDirectory', 'searchFiles', 'executeCommand', 'listMCPs', 'executeMCP', 'listSkills', 'executeSkill'] },
              };

              const aiInfo = aiRoles[targetAI] || { role: 'Worker', tools: ['readFile', 'listDirectory', 'searchFiles'] };

              // Only add tool context if message seems to need tools
              const needsTools = /파일|file|읽|read|쓰|write|mcp|skill|스킬|실행|execute|검색|search|디렉토리|directory|목록|list|docker|git|api|react|검색|브라우저/i.test(userMessage);

              if (!needsTools) {
                return userMessage;
              }

              // Build recommendation section
              const recommendationSection = recommendationsIndiv.length > 0
                ? `\n[이 요청에 추천되는 도구]\n${recommendationsIndiv.map(r => `  ⭐ ${r}`).join('\n')}\n`
                : '';

              return `[NCO 시스템 - AI Agent: ${targetAI}]
역할: ${aiInfo.role}
사용 가능 도구: ${aiInfo.tools.join(', ')}

[중요: 도구 사용 규칙]
1. 파일 내용을 확인하려면 반드시 readFile을 사용하세요 (listDirectory는 파일 내용을 읽지 못합니다)
2. listDirectory는 디렉토리 구조만 확인할 때만 사용하세요
3. 파일 분석/수정 요청시: readFile → 분석 → writeFile 순서로 진행
4. MCP 서버 사용: executeMCP로 설치된 MCP 기능 활용
5. Skill 사용: executeSkill로 설치된 Skill 지식 활용

[도구 사용 형식 - 반드시 이 JSON 형식만 사용]
\`\`\`tool_call
{"tool":"readFile","parameters":{"path":"파일경로"}}
\`\`\`

[기본 도구]
- readFile: 파일 내용 읽기 (가장 중요!)
- writeFile: 파일 쓰기
- listDirectory: 디렉토리 목록
- searchFiles: 파일 검색
- executeCommand: 터미널 명령 실행 (claude-code, cursor-agent만)
- executeMCP: MCP 서버 도구 실행
- executeSkill: NCO Skill 실행
- listMCPs: 설치된 MCP 목록
- listSkills: 설치된 Skill 목록
${recommendationSection}
${toolContextIndiv ? `\n${toolContextIndiv}\n` : ''}
[절대 금지] Python 형식(tool_code, print, read_file), 다른 JSON 형식 사용 금지

[사용자 요청]
${userMessage}

필요하면 적극적으로 도구를 사용하세요.`;
            };

            // Try NCO Gateway first if available
            if (ncoAvailable) {
              // Build AI try order: selected first, then others
              const availableAIs = getAvailableAIs(ALL_AI_PROVIDERS);
              const aiTryOrder = [selectedAI, ...availableAIs.filter(a => a !== selectedAI)];

              for (const tryAI of aiTryOrder) {
                // Skip if rate limited
                if (isLocallyRateLimited(tryAI)) {
                  console.log(`[vite-chat-plugin] Skipping ${tryAI} - rate limited`);
                  continue;
                }

                console.log(`[vite-chat-plugin] Trying AI: ${tryAI}${tryAI === selectedAI ? ' (primary)' : ' (fallback)'}`);

                // Use enhanced prompt with tool capabilities
                const enhancedMessage = createIndividualPrompt(tryAI, String(message));

                // Use task-based API (NCO Gateway doesn't have /api/chat/messages)
                const result = await submitTaskAndWaitForResult(tryAI, enhancedMessage, CHAT_TIMEOUT_MS);

                if (!result.ok) {
                  console.log(`[vite-chat-plugin] ${tryAI} failed: ${result.error}`);
                  if (result.error?.includes('rate') || result.error?.includes('quota') || result.error?.includes('timeout')) {
                    markAsRateLimited(tryAI, result.error, RATE_LIMIT_DURATION_MS);
                  }
                  continue;
                }

                // Check for empty response (indicates rate limit or quota exhaustion)
                if (!result.response || result.response.trim() === '') {
                  console.warn(`[vite-chat-plugin] Empty response from ${tryAI} - marking as rate limited and trying next AI`);
                  markAsRateLimited(tryAI, 'Empty response - quota exhausted', RATE_LIMIT_DURATION_MS);
                  continue;
                }

                // 🔧 Process tool calls in the response
                const processed = await processAIResponse(tryAI, result.response);

                // Success! Return response with actual AI that responded
                console.log(`[vite-chat-plugin] Success from ${tryAI}:`, processed.response?.substring(0, 100));

                // Real-time scoring: Score the chat response
                const messageId = result.taskId || `msg_${Date.now()}`;
                const latencyMs = Date.now() - (Date.now() - CHAT_TIMEOUT_MS + (result.taskId ? 0 : CHAT_TIMEOUT_MS));
                try {
                  await scoreCollector.collectChatScore({
                    messageId,
                    providerId: tryAI as AIProvider,
                    prompt: String(message),
                    response: processed.response,
                    mode: 'individual',
                    latencyMs,
                    sessionId: (metadata?.sessionId as string) || workspace,
                    workspace,
                  });
                  console.log(`[vite-chat-plugin] Scored chat response from ${tryAI}`);
                } catch (scoreError) {
                  console.error('[vite-chat-plugin] Failed to score chat:', scoreError);
                }

                return sendJson(res, {
                  id: messageId,
                  response: processed.response,
                  ai: tryAI,
                  usedFallback: tryAI !== selectedAI,
                  originalAI: selectedAI,
                  toolResults: processed.toolResults.length > 0 ? processed.toolResults : undefined,
                }, 200);
              }

              // All AIs failed - return error
              console.error(`[vite-chat-plugin] All AIs failed or rate limited`);
              return sendJson(res, {
                id: `error_${Date.now()}`,
                response: '',
                error: '모든 AI가 응답할 수 없습니다. 잠시 후 다시 시도해주세요.',
                errorType: 'all_rate_limited',
                triedAIs: aiTryOrder.filter(a => !isLocallyRateLimited(a)),
                rateLimitedAIs: aiTryOrder.filter(a => isLocallyRateLimited(a)),
              }, 503);
            }

            // Fallback to mock response
            console.log(`[vite-chat-plugin] Using mock response (NCO Gateway unavailable or returned error)`);
            if (!messageStore.has(workspace)) {
              messageStore.set(workspace, []);
            }

            // Use already-computed AI selection
            const fallbackAI = selectedAI;
            const sessionId = (metadata?.sessionId as string) || workspace;
            const mode = (metadata?.mode as string) || 'individual';

            const messages = messageStore.get(workspace)!;
            const userMessageId = `user_${Date.now()}`;
            const userMsg: ChatMessage = {
              id: userMessageId,
              role: 'user',
              content: String(message),
              timestamp: Date.now(),
              mode,
              sessionId,
            };
            messages.push(userMsg);
            // Save user message to SQLite
            saveChatMessage(userMsg);

            const aiContent = generateMockResponse(String(message), fallbackAI);
            const aiMessageId = `ai_${Date.now() + 1}`;
            const aiMsg: ChatMessage = {
              id: aiMessageId,
              role: 'assistant',
              content: aiContent,
              timestamp: Date.now() + 1,
              ai: fallbackAI,
              mode,
              sessionId,
            };
            messages.push(aiMsg);
            // Save AI message to SQLite
            saveChatMessage(aiMsg);

            return sendJson(res, {
              id: aiMessageId,
              response: aiContent,
              latency: Math.floor(Math.random() * 500) + 100,
              _mock: true,
            });
          }

          // GET /api/chat/messages - Get messages for workspace
          if (url.startsWith('/api/chat/messages') && req.method === 'GET') {
            if (ncoAvailable) {
              const result = await proxyToNCO(url, 'GET');
              // If NCO Gateway returns auth error (401) or server error (5xx), fall back to mock mode
              if (result.status !== 401 && result.status < 500) {
                return sendJson(res, result.data, result.status);
              }
              console.log(`[vite-chat-plugin] GET messages: NCO returned ${result.status}, using local storage`);
            }
            const urlObj = new URL(url, 'http://localhost');
            const workspace = urlObj.searchParams.get('workspace') || 'default';
            const messages = messageStore.get(workspace) || [];

            return sendJson(res, {
              success: true,
              messages,
              _mock: true,
            });
          }

          // POST /api/chat/feedback - Update message feedback (like/dislike)
          if (url === '/api/chat/feedback' && req.method === 'POST') {
            const body = await parseBody(req);
            const { messageId, feedback } = body as { messageId: string; feedback: 'like' | 'dislike' | null };

            if (!messageId) {
              return sendJson(res, { error: 'messageId is required' }, 400);
            }

            if (feedback !== null && feedback !== 'like' && feedback !== 'dislike') {
              return sendJson(res, { error: 'feedback must be "like", "dislike", or null' }, 400);
            }

            const success = updateMessageFeedback(messageId, feedback);
            return sendJson(res, {
              success,
              messageId,
              feedback,
              message: success ? 'Feedback updated' : 'Message not found',
            }, success ? 200 : 404);
          }

          // POST /api/chat/stream - SSE streaming endpoint for real-time responses
          if (url === '/api/chat/stream' && req.method === 'POST') {
            const body = await parseBody(req);
            const { workspace: originalWorkspace = 'default', message, ai = 'gemini', metadata: originalMetadata, max_tokens, maxTokens } = body as {
              workspace?: string;
              message?: string;
              ai?: string;
              metadata?: Record<string, unknown>;
              max_tokens?: number;
              maxTokens?: number;
            };
            const workspace = originalWorkspace;
            const metadata = originalMetadata || {};
            // Support both snake_case and camelCase for max_tokens
            // Increased default from 8000 to 32000 for complex plans/code generation
            const tokenLimit = max_tokens || maxTokens || 32000;

            if (!message) {
              return sendJson(res, { error: 'Message is required' }, 400);
            }

            // Generate or use existing session ID
            const sessionId = (metadata.sessionId as string) || `stream_session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const mode = (metadata.mode as string) || 'individual';

            // Set SSE headers
            res.writeHead(200, {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'Access-Control-Allow-Origin': '*',
            });

            // Helper to send SSE events
            const sendSSE = (event: string, data: unknown) => {
              res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
            };

            // Send start event
            const messageId = `stream_${Date.now()}`;
            const startTime = Date.now();
            sendSSE('start', { messageId, ai, sessionId, timestamp: startTime });

            // Save user message to SQLite
            const userMsgId = `user_${Date.now()}`;
            const userMsg: ChatMessage = {
              id: userMsgId,
              role: 'user',
              content: String(message),
              timestamp: startTime,
              mode,
              sessionId,
              workspace,
            };
            saveChatMessage(userMsg);
            console.log(`[vite-chat-plugin] Saved user message: ${userMsgId} to session: ${sessionId} in workspace: ${workspace}`);

            try {
              // Handle "auto" mode
              const selectedAI = ai === 'auto' ? selectAIForPrompt(String(message)) : ai;

              // Check if NCO Gateway is available
              const ncoAvailable = await isNCOGatewayAvailable();

              if (ncoAvailable) {
                // Get available AIs for fallback
                const allAIs = ALL_AI_PROVIDERS;
const availableAIs = getAvailableAIs(ALL_AI_PROVIDERS);
                const aiTryOrder = [selectedAI, ...availableAIs.filter((a: AIProvider) => a !== selectedAI)];

                let success = false;
                let lastError = '';
                let usedAI = selectedAI;

                for (const tryAI of aiTryOrder) {
                  if (isLocallyRateLimited(tryAI)) continue;

                  // Send thinking event
                  sendSSE('thinking', { ai: tryAI, content: `${tryAI}가 생각 중...` });

                  try {
                    // Use task-based API (NCO Gateway doesn't have /api/chat/messages)
                    const result = await submitTaskAndWaitForResult(tryAI, String(message), STREAM_TIMEOUT_MS, tokenLimit);

                    if (result.ok && result.response && result.response.trim()) {
                      usedAI = tryAI;
                      success = true;

                      // Send response in chunks for streaming effect
                      const fullResponse = result.response;
                      const chunkSize = 20; // Characters per chunk
                      let sentChars = 0;

                      // Send tokens progressively
                      while (sentChars < fullResponse.length) {
                        const chunk = fullResponse.slice(sentChars, sentChars + chunkSize);
                        sendSSE('token', { token: chunk, content: fullResponse.slice(0, sentChars + chunkSize) });
                        sentChars += chunkSize;
                        // Small delay for visual effect (5ms between chunks)
                        await new Promise(r => setTimeout(r, 5));
                      }

                      // Save AI response to SQLite
                      const aiMsgId = `ai_${Date.now()}`;
                      const aiMsg: ChatMessage = {
                        id: aiMsgId,
                        role: 'assistant',
                        content: fullResponse,
                        timestamp: Date.now(),
                        ai: tryAI as AIProvider,
                        mode,
                        sessionId,
                        workspace,
                      };
                      saveChatMessage(aiMsg);
                      console.log(`[vite-chat-plugin] Saved AI response: ${aiMsgId} from ${tryAI} to session: ${sessionId} in workspace: ${workspace}`);

                      break;
                    }

                    // Empty response or error - try next AI
                    if (!result.response || result.response.trim() === '') {
                      markAsRateLimited(tryAI, 'Empty response', RATE_LIMIT_DURATION_MS);
                      lastError = `${tryAI} returned empty response`;
                      continue;
                    }

                    lastError = result.error || 'Unknown error';
                  } catch (e) {
                    lastError = e instanceof Error ? e.message : String(e);
                    console.error(`[vite-chat-plugin] Stream error from ${tryAI}:`, e);
                  }
                }

                if (!success) {
                  sendSSE('error', { error: lastError || 'All AIs failed' });
                }

                // Calculate latency
                const endTime = Date.now();
                const latency = endTime - startTime;

                // Send done event
                sendSSE('done', {
                  messageId,
                  ai: usedAI,
                  sessionId,
                  latency,
                  success,
                  timestamp: endTime,
                });
              } else {
                // NCO Gateway not available - send mock response
                sendSSE('thinking', { ai: selectedAI, content: 'Mock mode - NCO Gateway offline' });

                const mockResponse = `[MOCK] NCO Gateway가 오프라인입니다. 실제 AI 응답을 위해 NCO Gateway를 시작하세요.`;

                // Simulate streaming
                for (let i = 0; i < mockResponse.length; i += 10) {
                  const chunk = mockResponse.slice(i, i + 10);
                  sendSSE('token', { token: chunk, content: mockResponse.slice(0, i + 10) });
                  await new Promise(r => setTimeout(r, 20));
                }

                // Save mock AI response to SQLite
                const mockMsgId = `mock_${Date.now()}`;
                const mockMsg: ChatMessage = {
                  id: mockMsgId,
                  role: 'assistant',
                  content: mockResponse,
                  timestamp: Date.now(),
                  ai: selectedAI as AIProvider,
                  mode,
                  sessionId,
                  workspace,
                };
                saveChatMessage(mockMsg);
                console.log(`[vite-chat-plugin] Saved mock response: ${mockMsgId} to session: ${sessionId} in workspace: ${workspace}`);

                sendSSE('done', {
                  messageId,
                  ai: selectedAI,
                  sessionId,
                  latency: Date.now() - startTime,
                  success: true,
                  _mock: true,
                  timestamp: Date.now(),
                });
              }
            } catch (error) {
              console.error('[vite-chat-plugin] Stream error:', error);
              sendSSE('error', { error: error instanceof Error ? error.message : 'Stream failed' });
            }

            res.end();
            return;
          }

          // DELETE /api/chat/messages - Clear messages for workspace
          if (url.startsWith('/api/chat/messages') && req.method === 'DELETE') {
            if (ncoAvailable) {
              const result = await proxyToNCO(url, 'DELETE');
              // If NCO Gateway returns auth error (401) or server error (5xx), fall back to local
              if (result.status !== 401 && result.status < 500) {
                return sendJson(res, result.data, result.status);
              }
              console.log(`[vite-chat-plugin] DELETE messages: NCO returned ${result.status}, using local storage`);
            }
            const urlObj = new URL(url, 'http://localhost');
            const workspace = urlObj.searchParams.get('workspace') || 'default';
            messageStore.delete(workspace);
            // Delete from SQLite
            deleteChatMessages(workspace);

            return sendJson(res, {
              success: true,
              message: 'Messages cleared',
              _mock: true,
            });
          }

          // Fall through to proxy for other /api/chat/* routes
          return next();

        } catch (error) {
          console.error('[vite-chat-plugin] Error:', error);
          return sendJson(res, { error: 'Internal server error', details: String(error) }, 500);
        }
      });
    },
  };
}

export default viteChatPlugin;

// Export cache invalidation function for use by other plugins
// Call this when MCP/Skill/Plugin is installed/uninstalled to refresh AI awareness
export { invalidateToolCache };
// @ts-nocheck
