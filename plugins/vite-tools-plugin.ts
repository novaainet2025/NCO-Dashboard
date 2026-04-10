/**
 * vite-tools-plugin.ts - NCO Tool Usage Analytics Plugin
 *
 * Tracks MCP and Skill usage by AI providers and provides analytics endpoints.
 * Now fetches real-time data from Redis (NCO Backend) instead of local file.
 *
 * Endpoints:
 * - GET /api/tools/usage - Get all tool usage statistics (from Redis)
 * - GET /api/tools/leaderboard - Get AI leaderboard by tool usage
 * - GET /api/tools/history/:type/:name - Get usage history for a specific tool
 * - POST /api/tools/track - Track a tool usage event
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';
import { createClient, type RedisClientType } from 'redis';
import { getDB } from './shared/db-manager';

const DATA_FILE = '.nco-workspace/tool-usage.json';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const REDIS_TOOL_USAGE_KEY = 'nco:tool-usage';
const REDIS_AI_STATS_KEY = 'nco:ai-tool-stats';

// Redis client singleton
let redisClient: RedisClientType | null = null;

async function getRedisClient(): Promise<RedisClientType | null> {
  if (!redisClient) {
    try {
      redisClient = createClient({ url: REDIS_URL });
      redisClient.on('error', (err) => {
        console.error('[ToolsPlugin] Redis error:', err.message);
      });
      await redisClient.connect();
      console.log('[ToolsPlugin] Connected to Redis');
    } catch (error) {
      console.error('[ToolsPlugin] Failed to connect to Redis:', error);
      return null;
    }
  }
  return redisClient;
}

// Fetch tool usage data from Redis
async function fetchRedisToolUsage(): Promise<
  Array<{
    tool_type: 'mcp' | 'skill' | 'plugin';
    tool_name: string;
    total_uses: number;
    ai_usage: Record<string, number>;
    top_user: { ai: string; count: number } | null;
    workspaces: string[];
  }>
> {
  const client = await getRedisClient();
  if (!client) return [];

  try {
    const data = await client.hGetAll(REDIS_TOOL_USAGE_KEY);
    const tools: Array<{
      tool_type: 'mcp' | 'skill';
      tool_name: string;
      total_uses: number;
      ai_usage: Record<string, number>;
      top_user: { ai: string; count: number } | null;
      workspaces: string[];
    }> = [];

    for (const [key, value] of Object.entries(data)) {
      try {
        const parsed = JSON.parse(value);
        tools.push({
          tool_type: parsed.tool_type,
          tool_name: parsed.tool_name,
          total_uses: parsed.total_uses || 0,
          ai_usage: parsed.ai_usage || {},
          top_user: parsed.top_user || null,
          workspaces: parsed.workspaces || [],
        });
      } catch (e) {
        console.error('[ToolsPlugin] Failed to parse tool data:', key, e);
      }
    }

    return tools.sort((a, b) => b.total_uses - a.total_uses);
  } catch (error) {
    console.error('[ToolsPlugin] Failed to fetch Redis data:', error);
    return [];
  }
}

// Fetch AI stats from Redis for leaderboard
async function fetchRedisAIStats(): Promise<
  Array<{
    ai_name: string;
    total_tool_uses: number;
    mcp_uses: number;
    skill_uses: number;
    plugin_uses: number;
    favorite_tool: { type: 'mcp' | 'skill' | 'plugin'; name: string; uses: number } | null;
  }>
> {
  const client = await getRedisClient();
  if (!client) return [];

  const AI_PROVIDERS = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];
  const stats: Array<{
    ai_name: string;
    total_tool_uses: number;
    mcp_uses: number;
    skill_uses: number;
    plugin_uses: number;
    favorite_tool: { type: 'mcp' | 'skill' | 'plugin'; name: string; uses: number } | null;
  }> = [];

  for (const ai of AI_PROVIDERS) {
    try {
      const aiStatsKey = `${REDIS_AI_STATS_KEY}:${ai}`;
      const data = await client.get(aiStatsKey);

      if (data) {
        const parsed = JSON.parse(data);
        let favoriteToolKey = '';
        let maxUses = 0;

        if (parsed.tools) {
          for (const [toolKey, uses] of Object.entries(parsed.tools)) {
            if ((uses as number) > maxUses) {
              maxUses = uses as number;
              favoriteToolKey = toolKey;
            }
          }
        }

        let favorite_tool = null;
        if (favoriteToolKey) {
          const [type, name] = favoriteToolKey.split(':');
          favorite_tool = {
            type: type as 'mcp' | 'skill' | 'plugin',
            name,
            uses: maxUses,
          };
        }

        stats.push({
          ai_name: ai,
          total_tool_uses: parsed.total_uses || 0,
          mcp_uses: parsed.mcp_uses || 0,
          skill_uses: parsed.skill_uses || 0,
          plugin_uses: parsed.plugin_uses || 0,
          favorite_tool,
        });
      } else {
        stats.push({
          ai_name: ai,
          total_tool_uses: 0,
          mcp_uses: 0,
          skill_uses: 0,
          plugin_uses: 0,
          favorite_tool: null,
        });
      }
    } catch (error) {
      console.error(`[ToolsPlugin] Failed to fetch AI stats for ${ai}:`, error);
      stats.push({
        ai_name: ai,
        total_tool_uses: 0,
        mcp_uses: 0,
        skill_uses: 0,
        plugin_uses: 0,
        favorite_tool: null,
      });
    }
  }

  return stats.sort((a, b) => b.total_tool_uses - a.total_tool_uses);
}

interface ToolUsageEntry {
  tool_type: 'mcp' | 'skill' | 'plugin';
  tool_name: string;
  ai_name: string;
  workspace_id: string;
  timestamp: string;
  task_id?: string;
}

interface ToolUsageData {
  entries: ToolUsageEntry[];
  lastUpdated: string;
}

// Default AI providers
const AI_PROVIDERS = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];

// Available MCPs (from mcp-config.json)
const AVAILABLE_MCPS = ['filesystem', 'memory', 'github', 'gitlab', 'playwright'];

// Sample skills
const SAMPLE_SKILLS = [
  'code-reviewer',
  'react',
  'api-design',
  'documentation',
  'docker',
  'kubernetes',
  'sql-query',
  'python-best-practices',
  'git-workflow-strategy',
];

const SAMPLE_PLUGINS = ['search', 'wikipedia', 'calculator', 'file-browser'];

function getDataFilePath(): string {
  return path.join(process.cwd(), DATA_FILE);
}

function loadData(): ToolUsageData {
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare('SELECT * FROM ToolUsage ORDER BY lastUsedAt DESC').all() as any[];
      const entries: ToolUsageEntry[] = rows.map(r => ({
        tool_type: r.toolType,
        tool_name: r.toolName,
        ai_name: r.aiProvider || 'unknown',
        workspace_id: r.workspace || 'nco-dashboard',
        timestamp: r.lastUsedAt || r.createdAt,
        success: r.successCount > 0,
        duration_ms: 0,
      }));
      return { entries, lastUpdated: new Date().toISOString() };
    }
  } catch (error) {
    console.error('[ToolsPlugin] Error loading from DB:', error);
  }
  // Fallback to JSON
  const filePath = getDataFilePath();
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (error) {
    console.error('[ToolsPlugin] JSON fallback error:', error);
  }
  return { entries: [], lastUpdated: new Date().toISOString() };
}

function saveData(data: ToolUsageData): void {
  try {
    const db = getDB();
    if (db) {
      const upsert = db.prepare(`
        INSERT INTO ToolUsage (toolType, toolName, aiProvider, workspace, invocationCount, successCount, failureCount, lastUsedAt, updatedAt)
        VALUES (@toolType, @toolName, @aiProvider, @workspace, 1, @successCount, @failureCount, datetime('now'), datetime('now'))
        ON CONFLICT(toolType, toolName, aiProvider, workspace)
        DO UPDATE SET
          invocationCount = invocationCount + 1,
          successCount = successCount + @successCount,
          failureCount = failureCount + @failureCount,
          lastUsedAt = datetime('now'),
          updatedAt = datetime('now')
      `);
      const saveAll = db.transaction((entries: ToolUsageEntry[]) => {
        for (const e of entries) {
          upsert.run({
            toolType: e.tool_type,
            toolName: e.tool_name,
            aiProvider: e.ai_name || 'unknown',
            workspace: e.workspace_id || 'nco-dashboard',
            successCount: 1,
            failureCount: 0,
          });
        }
      });
      saveAll(data.entries);
      return;
    }
  } catch (error) {
    console.error('[ToolsPlugin] Error saving to DB:', error);
  }
  // Fallback to JSON
  const filePath = getDataFilePath();
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    data.lastUpdated = new Date().toISOString();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('[ToolsPlugin] JSON fallback save error:', error);
  }
}

function generateSampleData(): ToolUsageData {
  const entries: ToolUsageEntry[] = [];
  const now = Date.now();

  // Generate sample tool usage history
  AI_PROVIDERS.forEach((ai) => {
    // MCP usage
    AVAILABLE_MCPS.forEach((mcp) => {
      const usageCount = Math.floor(Math.random() * 10) + 1;
      for (let i = 0; i < usageCount; i++) {
        entries.push({
          tool_type: 'mcp',
          tool_name: mcp,
          ai_name: ai,
          workspace_id: 'nco-dashboard',
          timestamp: new Date(now - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
        });
      }
    });

    // Skill usage
    SAMPLE_SKILLS.forEach((skill) => {
      const usageCount = Math.floor(Math.random() * 8) + 1;
      for (let i = 0; i < usageCount; i++) {
        entries.push({
          tool_type: 'skill',
          tool_name: skill,
          ai_name: ai,
          workspace_id: 'nco-dashboard',
          timestamp: new Date(now - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
        });
      }
    });

    // Plugin usage
    SAMPLE_PLUGINS.forEach((plugin) => {
      const usageCount = Math.floor(Math.random() * 12) + 1;
      for (let i = 0; i < usageCount; i++) {
        entries.push({
          tool_type: 'plugin',
          tool_name: plugin,
          ai_name: ai,
          workspace_id: 'nco-dashboard',
          timestamp: new Date(now - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
        });
      }
    });
  });

  return {
    entries: entries.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    ),
    lastUpdated: new Date().toISOString(),
  };
}

function calculateToolUsageStats(data: ToolUsageData) {
  const toolStats: Map<
    string,
    {
      tool_type: 'mcp' | 'skill' | 'plugin';
      tool_name: string;
      total_uses: number;
      ai_usage: Record<string, number>;
      workspaces: Set<string>;
    }
  > = new Map();

  data.entries.forEach((entry) => {
    const key = `${entry.tool_type}:${entry.tool_name}`;

    if (!toolStats.has(key)) {
      toolStats.set(key, {
        tool_type: entry.tool_type,
        tool_name: entry.tool_name,
        total_uses: 0,
        ai_usage: {},
        workspaces: new Set(),
      });
    }

    const stats = toolStats.get(key)!;
    stats.total_uses++;
    stats.ai_usage[entry.ai_name] = (stats.ai_usage[entry.ai_name] || 0) + 1;
    stats.workspaces.add(entry.workspace_id);
  });

  return Array.from(toolStats.values())
    .map((stats) => {
      const sortedAIs = Object.entries(stats.ai_usage).sort(([, a], [, b]) => b - a);

      return {
        tool_type: stats.tool_type,
        tool_name: stats.tool_name,
        total_uses: stats.total_uses,
        ai_usage: stats.ai_usage,
        top_user: sortedAIs.length > 0 ? { ai: sortedAIs[0][0], count: sortedAIs[0][1] } : null,
        workspaces: Array.from(stats.workspaces),
      };
    })
    .sort((a, b) => b.total_uses - a.total_uses);
}

function calculateLeaderboard(data: ToolUsageData) {
  const aiStats: Map<
    string,
    {
      total_tool_uses: number;
      mcp_uses: number;
      skill_uses: number;
      plugin_uses: number;
      tool_counts: Map<string, number>;
    }
  > = new Map();

  AI_PROVIDERS.forEach((ai) => {
    aiStats.set(ai, {
      total_tool_uses: 0,
      mcp_uses: 0,
      skill_uses: 0,
      plugin_uses: 0,
      tool_counts: new Map(),
    });
  });

  data.entries.forEach((entry) => {
    const stats = aiStats.get(entry.ai_name);
    if (stats) {
      stats.total_tool_uses++;
      if (entry.tool_type === 'mcp') {
        stats.mcp_uses++;
      } else if (entry.tool_type === 'skill') {
        stats.skill_uses++;
      } else if (entry.tool_type === 'plugin') {
        stats.plugin_uses++;
      }

      const toolKey = `${entry.tool_type}:${entry.tool_name}`;
      stats.tool_counts.set(toolKey, (stats.tool_counts.get(toolKey) || 0) + 1);
    }
  });

  return Array.from(aiStats.entries())
    .map(([ai_name, stats]) => {
      let favorite_tool = null;
      let maxCount = 0;

      stats.tool_counts.forEach((count, toolKey) => {
        if (count > maxCount) {
          maxCount = count;
          const [type, name] = toolKey.split(':');
          favorite_tool = {
            type: type as 'mcp' | 'skill' | 'plugin',
            name,
            uses: count,
          };
        }
      });

      return {
        ai_name,
        total_tool_uses: stats.total_tool_uses,
        mcp_uses: stats.mcp_uses,
        skill_uses: stats.skill_uses,
        plugin_uses: stats.plugin_uses,
        favorite_tool,
      };
    })
    .sort((a, b) => b.total_tool_uses - a.total_tool_uses);
}

export function toolsPlugin(): Plugin {
  let data: ToolUsageData;
  let initialized = false;

  return {
    name: 'tools-usage-plugin',
    configureServer(server: ViteDevServer) {
      // Initialize data
      if (!initialized) {
        data = loadData();

        // IMPORTANT: Do NOT generate sample/mock data
        // Real usage data will be recorded via /api/tools/track endpoint
        // when AI providers actually use MCP, Skills, or Plugins

        initialized = true;
        console.log('[ToolsPlugin] Initialized with', data.entries.length, 'real entries (no mock data)');
      }

      /**
       * GET /api/tools/usage
       * Returns all tool usage statistics (from Redis)
       */
      server.middlewares.use(async (req, res, next) => {
        if (req.url !== '/api/tools/usage' || req.method !== 'GET') {
          return next();
        }

        try {
          // Try Redis first
          const redisTools = await fetchRedisToolUsage();

          if (redisTools.length > 0) {
            console.log('[ToolsPlugin] Serving tool usage from Redis:', redisTools.length, 'tools');
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                tools: redisTools,
                total: redisTools.length,
                source: 'redis',
                success: true,
              })
            );
            return;
          }

          // Fallback to local file
          const tools = calculateToolUsageStats(data);
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              tools,
              total: tools.length,
              source: 'local',
              success: true,
            })
          );
        } catch (error) {
          console.error('[ToolsPlugin] Error fetching tool usage:', error);
          // Fallback to local
          const tools = calculateToolUsageStats(data);
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              tools,
              total: tools.length,
              source: 'local',
              success: true,
            })
          );
        }
      });

      /**
       * GET /api/tools/leaderboard
       * Returns AI leaderboard by tool usage (from Redis)
       */
      server.middlewares.use(async (req, res, next) => {
        if (req.url !== '/api/tools/leaderboard' || req.method !== 'GET') {
          return next();
        }

        try {
          // Try Redis first
          const redisLeaderboard = await fetchRedisAIStats();

          const hasData = redisLeaderboard.some((ai) => ai.total_tool_uses > 0);
          if (hasData) {
            console.log('[ToolsPlugin] Serving leaderboard from Redis');
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                leaderboard: redisLeaderboard,
                source: 'redis',
                success: true,
              })
            );
            return;
          }

          // Fallback to local file
          const leaderboard = calculateLeaderboard(data);
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              leaderboard,
              source: 'local',
              success: true,
            })
          );
        } catch (error) {
          console.error('[ToolsPlugin] Error fetching leaderboard:', error);
          const leaderboard = calculateLeaderboard(data);
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              leaderboard,
              source: 'local',
              success: true,
            })
          );
        }
      });

      /**
       * GET /api/tools/history/:type/:name
       * Returns usage history for a specific tool
       */
      server.middlewares.use((req, res, next) => {
        const url = req.url || '';
        const match = url.match(/^\/api\/tools\/history\/(\w+)\/([^?]+)/);

        if (!match || req.method !== 'GET') {
          return next();
        }

        const [, toolType, toolName] = match;
        const params = new URLSearchParams(url.split('?')[1] || '');
        const limit = parseInt(params.get('limit') || '20', 10);

        const history = data.entries
          .filter((e) => e.tool_type === toolType && e.tool_name === toolName)
          .slice(0, limit);

        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            tool_type: toolType,
            tool_name: toolName,
            history,
            total: history.length,
            success: true,
          })
        );
      });

      /**
       * POST /api/tools/track
       * Track a tool usage event
       */
      server.middlewares.use((req, res, next) => {
        if (req.url !== '/api/tools/track' || req.method !== 'POST') {
          return next();
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          try {
            const entry = JSON.parse(body) as Partial<ToolUsageEntry>;

            if (!entry.tool_type || !entry.tool_name || !entry.ai_name) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: 'Missing required fields: tool_type, tool_name, ai_name',
                  success: false,
                })
              );
              return;
            }

            const newEntry: ToolUsageEntry = {
              tool_type: entry.tool_type as 'mcp' | 'skill' | 'plugin',
              tool_name: entry.tool_name,
              ai_name: entry.ai_name,
              workspace_id: entry.workspace_id || 'nco-dashboard',
              timestamp: new Date().toISOString(),
              task_id: entry.task_id,
            };

            data.entries.unshift(newEntry);
            saveData(data);

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                entry: newEntry,
                success: true,
              })
            );
          } catch (error) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Invalid JSON', success: false }));
          }
        });
      });

      /**
       * GET /api/tools/ai/:aiName
       * Returns tool usage for a specific AI
       */
      server.middlewares.use((req, res, next) => {
        const url = req.url || '';
        const match = url.match(/^\/api\/tools\/ai\/([^?/]+)/);

        if (!match || req.method !== 'GET') {
          return next();
        }

        const aiName = match[1];
        const aiEntries = data.entries.filter((e) => e.ai_name === aiName);

        const mcpCount = aiEntries.filter((e) => e.tool_type === 'mcp').length;
        const skillCount = aiEntries.filter((e) => e.tool_type === 'skill').length;

        const toolCounts: Record<string, number> = {};
        aiEntries.forEach((e) => {
          const key = `${e.tool_type}:${e.tool_name}`;
          toolCounts[key] = (toolCounts[key] || 0) + 1;
        });

        const recentHistory = aiEntries.slice(0, 20);

        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            ai_name: aiName,
            total_uses: aiEntries.length,
            mcp_uses: mcpCount,
            skill_uses: skillCount,
            tool_breakdown: toolCounts,
            recent_history: recentHistory,
            success: true,
          })
        );
      });
    },
  };
}
