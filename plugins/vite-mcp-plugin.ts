/**
 * Vite MCP Plugin
 * Provides MCP (Model Context Protocol) server search and management APIs
 *
 * Features:
 * - GET /api/mcps - List installed MCPs
 * - GET /api/mcps/search?q=query - Search MCP servers (real-time npm search)
 * - POST /api/mcps - Install new MCP
 * - DELETE /api/mcps/:name - Uninstall MCP
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import { exec, spawn, type ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import { parseBody as parseBodyUtil } from './vite-plugin-utils';
import { invalidateToolCache } from './vite-chat-plugin';

// =======================
// MCP Process Management
// =======================

interface MCPConnection {
  process: ChildProcess;
  name: string;
  startedAt: Date;
  requestId: number;
  pendingRequests: Map<number, {
    resolve: (value: unknown) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }>;
}

// Active MCP connections
const mcpConnections = new Map<string, MCPConnection>();

// [FIX] MCP 서버 실패 횟수 추적 (무한 재시작 방지)
const mcpFailureCount = new Map<string, number>();
const MCP_MAX_RESTART_ATTEMPTS = 5; // 최대 재시작 시도 횟수
const MCP_FAILURE_RESET_TIME = 60000; // 1분 후 실패 횟수 리셋

// Start an MCP server process
function startMCPServer(serverName: string, command: string): MCPConnection | undefined {
  try {
    // Parse command (e.g., "npx @modelcontextprotocol/server-filesystem /path")
    const parts = command.split(' ');
    const cmd = parts[0];
    const args = parts.slice(1);

    console.log(`[MCP Plugin] Starting MCP server: ${serverName} - ${command}`);

    const mcpProcess = spawn(cmd, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: true,
      env: { ...process.env, NODE_NO_WARNINGS: '1' },
    });

    const connection: MCPConnection = {
      process: mcpProcess,
      name: serverName,
      startedAt: new Date(),
      requestId: 0,
      pendingRequests: new Map(),
    };

    // Handle stdout (JSON-RPC responses)
    let buffer = '';
    mcpProcess.stdout?.on('data', (data: Buffer) => {
      buffer += data.toString();

      // Process complete JSON messages (newline-delimited)
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.trim()) {
          try {
            const response = JSON.parse(line);
            if (response.id !== undefined) {
              const pending = connection.pendingRequests.get(response.id);
              if (pending) {
                clearTimeout(pending.timeout);
                connection.pendingRequests.delete(response.id);
                if (response.error) {
                  pending.reject(new Error(response.error.message || 'MCP error'));
                } else {
                  pending.resolve(response.result);
                }
              }
            }
          } catch (e) {
            console.error(`[MCP Plugin] Parse error for ${serverName}:`, e);
          }
        }
      }
    });

    mcpProcess.stderr?.on('data', (data: Buffer) => {
      console.error(`[MCP Plugin] ${serverName} stderr:`, data.toString());
    });

    mcpProcess.on('close', (code) => {
      console.log(`[MCP Plugin] ${serverName} closed with code ${code}`);
      mcpConnections.delete(serverName);
    });

    mcpProcess.on('error', (err) => {
      console.error(`[MCP Plugin] ${serverName} error:`, err);
      mcpConnections.delete(serverName);
    });

    mcpConnections.set(serverName, connection);
    return connection;
  } catch (error) {
    console.error(`[MCP Plugin] Failed to start ${serverName}:`, error);
    return undefined;
  }
}

// Send JSON-RPC request to MCP server
async function sendMCPRequest(
  serverName: string,
  method: string,
  params: Record<string, unknown> = {}
): Promise<unknown> {
  let connection = mcpConnections.get(serverName);

  // Start server if not running
  if (!connection) {
    // [FIX] 최대 재시작 시도 횟수 체크 (무한 재시작 방지)
    const failCount = mcpFailureCount.get(serverName) || 0;
    if (failCount >= MCP_MAX_RESTART_ATTEMPTS) {
      throw new Error(`MCP server "${serverName}" failed too many times (${failCount}). Please restart the application or wait ${MCP_FAILURE_RESET_TIME / 1000}s.`);
    }

    const installed = loadInstalledMCPs();
    const mcp = installed.find(m => m.name === serverName);
    if (!mcp || !mcp.command) {
      throw new Error(`MCP server "${serverName}" not found or has no command`);
    }
    connection = startMCPServer(serverName, mcp.command);
    if (!connection) {
      // 실패 횟수 증가
      mcpFailureCount.set(serverName, failCount + 1);
      // 일정 시간 후 실패 횟수 리셋
      setTimeout(() => {
        mcpFailureCount.delete(serverName);
        console.log(`[MCP Plugin] Reset failure count for ${serverName}`);
      }, MCP_FAILURE_RESET_TIME);
      throw new Error(`Failed to start MCP server "${serverName}"`);
    }
    // 성공 시 실패 횟수 리셋
    mcpFailureCount.delete(serverName);
    // Wait for server to initialize
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  return new Promise((resolve, reject) => {
    const id = ++connection!.requestId;
    const request = {
      jsonrpc: '2.0',
      id,
      method,
      params,
    };

    const timeout = setTimeout(() => {
      connection!.pendingRequests.delete(id);
      reject(new Error(`MCP request timeout for ${serverName}:${method}`));
    }, 30000);

    connection!.pendingRequests.set(id, { resolve, reject, timeout });
    connection!.process.stdin?.write(JSON.stringify(request) + '\n');
  });
}

// Stop an MCP server
function stopMCPServer(serverName: string): boolean {
  const connection = mcpConnections.get(serverName);
  if (connection) {
    connection.process.kill();
    mcpConnections.delete(serverName);
    return true;
  }
  return false;
}

interface MCPServer {
  name: string;
  displayName: string;
  description: string;
  package: string;
  version?: string;
  category: string;
  verified: boolean;
  author?: string;
  downloads?: number;
  similarity?: number;
  installed?: boolean;
  enabled?: boolean;
  command?: string;
  args?: string[];
  installedAt?: string;
}

interface NpmSearchResult {
  objects: Array<{
    package: {
      name: string;
      version: string;
      description: string;
      keywords?: string[];
      publisher?: { username: string };
    };
    score: {
      final: number;
      detail: {
        popularity: number;
      };
    };
  }>;
}

// MCP config file path (workspace-local storage)
const MCP_CONFIG_PATH = path.join(process.cwd(), '.nco-workspace', 'mcp-config.json');

// CLI MCP config file path (.mcp.json used by Claude Code CLI)
const CLI_MCP_CONFIG_PATH = path.join(process.cwd(), '.mcp.json');

// AI-MCP mappings config file path
const AI_MCP_MAPPINGS_PATH = path.join(process.cwd(), '.nco-workspace', 'ai-mcp-mappings.json');

// ============================
// Bidirectional MCP Sync
// Dashboard (mcp-config.json) ↔ CLI (.mcp.json)
// ============================

// Dashboard name → CLI name mapping (for names that differ)
const DASHBOARD_TO_CLI_NAME: Record<string, string> = {
  'chrome-devtools-mcp-for-extension': 'chrome-devtools-ext',
  'langchain-mcp-adapters': 'langchain-adapters',
  'wonderwhy-er-desktop-commander': 'desktop-commander',
  'upstash-context7-mcp': 'context7',
};

// Build reverse map
const CLI_TO_DASHBOARD_NAME: Record<string, string> = {};
for (const [dashName, cliName] of Object.entries(DASHBOARD_TO_CLI_NAME)) {
  CLI_TO_DASHBOARD_NAME[cliName] = dashName;
}

interface CliMcpServer {
  type?: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

interface CliMcpConfig {
  mcpServers: Record<string, CliMcpServer>;
}

function loadCliConfig(): CliMcpConfig {
  try {
    if (fs.existsSync(CLI_MCP_CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CLI_MCP_CONFIG_PATH, 'utf-8'));
    }
  } catch (error) {
    console.error('[MCP Sync] Error loading .mcp.json:', error);
  }
  return { mcpServers: {} };
}

function saveCliConfig(config: CliMcpConfig): void {
  try {
    fs.writeFileSync(CLI_MCP_CONFIG_PATH, JSON.stringify(config, null, 2));
    console.log('[MCP Sync] Saved .mcp.json with', Object.keys(config.mcpServers).length, 'servers');
  } catch (error) {
    console.error('[MCP Sync] Error saving .mcp.json:', error);
  }
}

// Dashboard → CLI: sync enabled MCPs to .mcp.json
function syncToCliConfig(): void {
  try {
    const dashboardMcps = loadInstalledMCPs();
    const existingCli = loadCliConfig();
    const newServers: Record<string, CliMcpServer> = {};

    for (const mcp of dashboardMcps) {
      if (!mcp.enabled) continue;

      const cliName = DASHBOARD_TO_CLI_NAME[mcp.name] || mcp.name;
      const existing = existingCli.mcpServers[cliName];

      // Parse command string into command + args
      const parts = (mcp.command || `npx ${mcp.package}`).split(' ');
      const command = parts[0];
      const args = parts.slice(1);

      newServers[cliName] = {
        type: 'stdio',
        command,
        args,
        // Preserve existing env (e.g., NCO server's env vars) or default to empty
        env: existing?.env || {},
      };
    }

    saveCliConfig({ mcpServers: newServers });
  } catch (error) {
    console.error('[MCP Sync] syncToCliConfig error:', error);
  }
}

// CLI → Dashboard: import servers from .mcp.json not yet in dashboard config
function syncFromCliConfig(): { added: string[] } {
  const added: string[] = [];
  try {
    const cliConfig = loadCliConfig();
    const dashboardMcps = loadInstalledMCPs();
    const dashboardNames = new Set(dashboardMcps.map(m => m.name));
    // Also check by CLI name mapping
    const dashboardCliNames = new Set(
      dashboardMcps.map(m => DASHBOARD_TO_CLI_NAME[m.name] || m.name)
    );

    let changed = false;
    for (const [cliName, server] of Object.entries(cliConfig.mcpServers)) {
      const dashName = CLI_TO_DASHBOARD_NAME[cliName] || cliName;

      if (dashboardNames.has(dashName) || dashboardCliNames.has(cliName)) {
        continue; // Already in dashboard
      }

      // Reconstruct package name from args
      const packageName = server.args?.[0] || cliName;
      const command = [server.command, ...(server.args || [])].join(' ');

      const newMcp: MCPServer = {
        name: dashName,
        displayName: cliName,
        description: 'MCP Server',
        package: packageName,
        category: detectCategory(dashName, ''),
        verified: false,
        installed: true,
        enabled: true,
        installedAt: new Date().toISOString(),
        command,
      };

      dashboardMcps.push(newMcp);
      added.push(dashName);
      changed = true;
    }

    if (changed) {
      saveInstalledMCPs(dashboardMcps);
      console.log('[MCP Sync] Imported from CLI:', added.join(', '));
    }
  } catch (error) {
    console.error('[MCP Sync] syncFromCliConfig error:', error);
  }
  return { added };
}

// Cache for npm search results (5 minute TTL)
const searchCache = new Map<string, { results: MCPServer[]; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Verified publishers (for verified badge)
const VERIFIED_PUBLISHERS = new Set([
  'anthropic',
  'anthropics',
  'modelcontextprotocol',
  'playwright',
  'microsoft',
]);

// Category detection from package name/description
function detectCategory(name: string, description: string): string {
  const text = `${name} ${description}`.toLowerCase();

  if (text.includes('filesystem') || text.includes('file')) return 'filesystem';
  if (text.includes('database') || text.includes('postgres') || text.includes('mysql') || text.includes('sqlite') || text.includes('mongo')) return 'database';
  if (text.includes('git') || text.includes('github') || text.includes('gitlab')) return 'git';
  if (text.includes('browser') || text.includes('playwright') || text.includes('puppeteer') || text.includes('web')) return 'web';
  if (text.includes('search')) return 'search';
  if (text.includes('cloud') || text.includes('aws') || text.includes('gcp') || text.includes('azure')) return 'cloud';
  if (text.includes('slack') || text.includes('discord') || text.includes('communication')) return 'communication';
  if (text.includes('ai') || text.includes('ml') || text.includes('thinking')) return 'ai';
  if (text.includes('memory') || text.includes('knowledge')) return 'memory';
  if (text.includes('map') || text.includes('location')) return 'location';

  return 'utilities';
}

// Fetch from npm registry
async function fetchNpmSearch(query: string): Promise<MCPServer[]> {
  return new Promise((resolve) => {
    // Search for MCP-related packages
    const searchTerms = query
      ? `mcp ${query}`
      : 'mcp server modelcontextprotocol';

    const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(searchTerms)}&size=50`;

    https.get(url, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const result: NpmSearchResult = JSON.parse(data);
          const installed = getInstalledMCPs();
          const installedPackages = new Set(installed.map(m => m.package));

          const mcps: MCPServer[] = result.objects
            .filter(obj => {
              const name = obj.package.name.toLowerCase();
              const desc = (obj.package.description || '').toLowerCase();
              const keywords = (obj.package.keywords || []).map(k => k.toLowerCase());

              // Filter for MCP-related packages
              return (
                name.includes('mcp') ||
                name.includes('modelcontextprotocol') ||
                keywords.includes('mcp') ||
                keywords.includes('modelcontextprotocol') ||
                desc.includes('model context protocol') ||
                desc.includes('mcp server')
              );
            })
            .map(obj => {
              const pkg = obj.package;
              const publisherName = pkg.publisher?.username?.toLowerCase() || '';

              return {
                name: pkg.name.replace('@modelcontextprotocol/server-', '').replace('@', '').replace('/', '-'),
                displayName: pkg.name
                  .replace('@modelcontextprotocol/server-', '')
                  .replace('@playwright/', '')
                  .replace(/-/g, ' ')
                  .replace(/\b\w/g, c => c.toUpperCase()),
                description: pkg.description || 'No description available',
                package: pkg.name,
                version: pkg.version,
                category: detectCategory(pkg.name, pkg.description || ''),
                verified: VERIFIED_PUBLISHERS.has(publisherName) ||
                         pkg.name.startsWith('@modelcontextprotocol/') ||
                         pkg.name.startsWith('@playwright/'),
                author: pkg.publisher?.username,
                downloads: Math.round(obj.score.detail.popularity * 100000),
                installed: installedPackages.has(pkg.name),
                similarity: Math.round(obj.score.final * 100),
              };
            });

          resolve(mcps);
        } catch (error) {
          console.error('[MCP Plugin] npm search parse error:', error);
          resolve([]);
        }
      });
    }).on('error', (error) => {
      console.error('[MCP Plugin] npm search error:', error);
      resolve([]);
    });
  });
}

// Search MCP servers with caching
async function searchMCPsFromNpm(query: string): Promise<MCPServer[]> {
  const cacheKey = query.toLowerCase().trim();
  const cached = searchCache.get(cacheKey);

  // Return cached results if still valid
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    console.log('[MCP Plugin] Returning cached results for:', cacheKey || '(empty query)');
    return cached.results;
  }

  console.log('[MCP Plugin] Fetching from npm for:', cacheKey || '(empty query)');
  const results = await fetchNpmSearch(query);

  // Cache results
  searchCache.set(cacheKey, { results, timestamp: Date.now() });

  return results;
}

// Ensure config directory exists
function ensureConfigDir(): void {
  const dir = path.dirname(MCP_CONFIG_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Load installed MCPs from config file
function loadInstalledMCPs(): MCPServer[] {
  try {
    if (fs.existsSync(MCP_CONFIG_PATH)) {
      const data = fs.readFileSync(MCP_CONFIG_PATH, 'utf-8');
      const config = JSON.parse(data);
      return config.mcps || [];
    }
  } catch (error) {
    console.error('[MCP Plugin] Error loading config:', error);
  }
  return [];
}

// Save installed MCPs to config file
function saveInstalledMCPs(mcps: MCPServer[]): void {
  try {
    ensureConfigDir();
    fs.writeFileSync(MCP_CONFIG_PATH, JSON.stringify({ mcps }, null, 2));
    console.log('[MCP Plugin] Saved config with', mcps.length, 'MCPs');
  } catch (error) {
    console.error('[MCP Plugin] Error saving config:', error);
  }
}

// Get installed MCPs
function getInstalledMCPs(): MCPServer[] {
  return loadInstalledMCPs();
}

// Add MCP to installed list
function addInstalledMCP(server: MCPServer): void {
  const installed = loadInstalledMCPs();
  const existingIndex = installed.findIndex(m => m.package === server.package);

  const mcpEntry: MCPServer = {
    ...server,
    installed: true,
    enabled: true,
    installedAt: new Date().toISOString(),
    command: `npx ${server.package}`,
  };

  if (existingIndex >= 0) {
    installed[existingIndex] = mcpEntry;
  } else {
    installed.push(mcpEntry);
  }

  saveInstalledMCPs(installed);
  syncToCliConfig();

  // Invalidate search cache so subsequent searches show updated "installed" status
  searchCache.clear();
}

// Remove MCP from installed list
function removeInstalledMCP(packageName: string): boolean {
  const installed = loadInstalledMCPs();
  const index = installed.findIndex(m => m.package === packageName || m.name === packageName);

  if (index >= 0) {
    installed.splice(index, 1);
    saveInstalledMCPs(installed);
    syncToCliConfig();
    // Invalidate search cache
    searchCache.clear();
    return true;
  }
  return false;
}

// Load AI-MCP mappings from config file
function loadAIMCPMappings(): Record<string, { enabledMCPs: string[] }> {
  try {
    if (fs.existsSync(AI_MCP_MAPPINGS_PATH)) {
      const data = fs.readFileSync(AI_MCP_MAPPINGS_PATH, 'utf-8');
      const config = JSON.parse(data);
      return config.mappings || {};
    }
  } catch (error) {
    console.error('[MCP Plugin] Error loading AI mappings:', error);
  }
  return {};
}

// Save AI-MCP mappings to config file
function saveAIMCPMappings(mappings: Record<string, { enabledMCPs: string[] }>): void {
  try {
    ensureConfigDir();
    fs.writeFileSync(AI_MCP_MAPPINGS_PATH, JSON.stringify({ mappings }, null, 2));
    console.log('[MCP Plugin] Saved AI-MCP mappings');
  } catch (error) {
    console.error('[MCP Plugin] Error saving AI mappings:', error);
    throw error;
  }
}

// Install MCP server using npm
async function installMCP(packageName: string): Promise<{ success: boolean; error?: string }> {
  return new Promise((resolve) => {
    exec(`npm install -g ${packageName}`, (error, _stdout, stderr) => {
      if (error) {
        console.error(`[MCP Plugin] Install error:`, stderr);
        resolve({ success: false, error: stderr || error.message });
      } else {
        console.log(`[MCP Plugin] Installed:`, packageName);
        resolve({ success: true });
      }
    });
  });
}

// Use parseBody from utils
const parseBody = parseBodyUtil;

export function mcpPlugin(): Plugin {
  return {
    name: 'vite-mcp-plugin',

    configureServer(server: ViteDevServer) {
      // Handle MCP API requests before other middleware
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url || '';

        // GET /api/mcps - List installed MCPs
        if (req.method === 'GET' && url === '/api/mcps') {
          const mcps = getInstalledMCPs();

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ mcps, success: true }));
          return;
        }

        // POST /api/mcps/execute - Execute MCP server method
        if (req.method === 'POST' && url === '/api/mcps/execute') {
          try {
            const body = await parseBody(req) as {
              server: string;
              method: string;
              params?: Record<string, unknown>;
              caller?: string;
            };

            if (!body.server || !body.method) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'server and method are required' }));
              return;
            }

            console.log(`[MCP Plugin] Execute: ${body.server}.${body.method} (caller: ${body.caller || 'unknown'})`);

            const result = await sendMCPRequest(body.server, body.method, body.params || {});

            // Track usage
            try {
              const usageData = {
                tool_type: 'mcp',
                tool_name: body.server,
                ai_name: body.caller || 'unknown',
                workspace_id: 'nco-dashboard',
                timestamp: new Date().toISOString(),
              };
              // Fire and forget - send to tools tracking
              fetch('http://localhost:6260/api/tools/track', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(usageData),
              }).catch(() => { /* ignore tracking errors */ });
            } catch { /* ignore usage tracking errors */ }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, result }));
          } catch (error: unknown) {
            console.error('[MCP Plugin] Execute error:', error);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            const message = error instanceof Error ? error.message : 'Unknown error';
            res.end(JSON.stringify({ success: false, error: message }));
          }
          return;
        }

        // GET /api/mcps/status - Get running MCP servers status
        if (req.method === 'GET' && url === '/api/mcps/status') {
          const status = Array.from(mcpConnections.entries()).map(([name, conn]) => ({
            name,
            running: true,
            startedAt: conn.startedAt.toISOString(),
            pendingRequests: conn.pendingRequests.size,
          }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, status }));
          return;
        }

        // POST /api/mcps/stop - Stop an MCP server
        if (req.method === 'POST' && url === '/api/mcps/stop') {
          try {
            const body = await parseBody(req) as { server: string };

            if (!body.server) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'server name required' }));
              return;
            }

            const stopped = stopMCPServer(body.server);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: stopped, message: stopped ? `Stopped ${body.server}` : 'Server not running' }));
          } catch (error: unknown) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            const message = error instanceof Error ? error.message : 'Unknown error';
            res.end(JSON.stringify({ success: false, error: message }));
          }
          return;
        }

        // GET /api/mcps/search - Search MCP servers (real-time npm search)
        if (req.method === 'GET' && url.startsWith('/api/mcps/search')) {
          const urlObj = new URL(url, `http://${req.headers.host}`);
          const query = urlObj.searchParams.get('q') || '';

          try {
            const results = await searchMCPsFromNpm(query);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ results, success: true, source: 'npm' }));
          } catch (error) {
            console.error('[MCP Plugin] Search error:', error);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Search failed' }));
          }
          return;
        }

        // POST /api/mcps - Install new MCP
        if (req.method === 'POST' && url === '/api/mcps') {
          try {
            const body = await parseBody(req);
            const { package: packageName, name, displayName, description, category, author, verified } = body as {
              package: string;
              name?: string;
              displayName?: string;
              description?: string;
              category?: string;
              author?: string;
              verified?: boolean;
            };

            if (!packageName) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'Package name required' }));
              return;
            }

            // Install from npm
            const result = await installMCP(packageName);

            res.setHeader('Content-Type', 'application/json');
            if (result.success) {
              // Create server info from provided data or defaults
              const serverInfo: MCPServer = {
                name: name || packageName.replace('@modelcontextprotocol/server-', '').replace('@', '').replace('/', '-'),
                displayName: displayName || packageName,
                description: description || 'MCP Server',
                package: packageName,
                category: category || 'utilities',
                verified: verified || false,
                author: author,
              };

              // Save to installed list
              addInstalledMCP(serverInfo);

              // Invalidate tool cache so AI immediately recognizes new MCP
              invalidateToolCache();
              console.log('[MCP Plugin] Tool cache invalidated - AI will refresh tool list');

              res.end(JSON.stringify({
                success: true,
                message: `Installed ${packageName}`,
                mcp: {
                  ...serverInfo,
                  installed: true,
                  enabled: true,
                }
              }));
            } else {
              res.statusCode = 500;
              res.end(JSON.stringify({ success: false, error: result.error }));
            }
          } catch (error: unknown) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            const message = error instanceof Error ? error.message : 'Unknown error';
            res.end(JSON.stringify({ success: false, error: message }));
          }
          return;
        }

        // DELETE /api/mcps/:name - Uninstall MCP
        if (req.method === 'DELETE' && url.startsWith('/api/mcps/')) {
          const name = decodeURIComponent(url.split('/').pop() || '');

          if (!name) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 400;
            res.end(JSON.stringify({ success: false, error: 'MCP name required' }));
            return;
          }

          const removed = removeInstalledMCP(name);

          res.setHeader('Content-Type', 'application/json');
          if (removed) {
            // Invalidate tool cache so AI stops recommending removed MCP
            invalidateToolCache();
            console.log('[MCP Plugin] Tool cache invalidated after uninstall');
            res.end(JSON.stringify({ success: true, message: `Uninstalled ${name}` }));
          } else {
            res.statusCode = 404;
            res.end(JSON.stringify({ success: false, error: 'MCP not found' }));
          }
          return;
        }

        // PATCH /api/mcps/:name - Toggle MCP enabled/disabled
        if (req.method === 'PATCH' && url.startsWith('/api/mcps/')) {
          const name = decodeURIComponent(url.split('/').pop() || '');

          if (!name) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 400;
            res.end(JSON.stringify({ success: false, error: 'MCP name required' }));
            return;
          }

          const body = await parseBody(req);
          const installed = loadInstalledMCPs();
          const mcpIndex = installed.findIndex(m => m.name === name || m.package === name);

          if (mcpIndex < 0) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 404;
            res.end(JSON.stringify({ success: false, error: 'MCP not found' }));
            return;
          }

          // Update MCP properties
          if (typeof body.enabled === 'boolean') {
            installed[mcpIndex].enabled = body.enabled;
          }

          saveInstalledMCPs(installed);
          syncToCliConfig();

          // Invalidate tool cache when MCP is enabled/disabled
          invalidateToolCache();
          console.log(`[MCP Plugin] Tool cache invalidated - ${name} ${body.enabled ? 'enabled' : 'disabled'}`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, mcp: installed[mcpIndex] }));
          return;
        }

        // GET /api/mcp/ai-mappings - Get AI-MCP mappings
        if (req.method === 'GET' && url === '/api/mcp/ai-mappings') {
          try {
            const mappings = loadAIMCPMappings();
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, mappings }));
          } catch (error) {
            console.error('[MCP Plugin] Error loading AI mappings:', error);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Failed to load mappings' }));
          }
          return;
        }

        // PUT /api/mcp/ai-mappings - Save AI-MCP mappings
        if (req.method === 'PUT' && url === '/api/mcp/ai-mappings') {
          try {
            const body = await parseBody(req) as { mappings: Record<string, { enabledMCPs: string[] }> };
            saveAIMCPMappings(body.mappings);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (error) {
            console.error('[MCP Plugin] Error saving AI mappings:', error);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Failed to save mappings' }));
          }
          return;
        }

        // POST /api/mcps/sync - Bidirectional sync Dashboard ↔ CLI
        if (req.method === 'POST' && url === '/api/mcps/sync') {
          try {
            // CLI → Dashboard
            const { added } = syncFromCliConfig();
            // Dashboard → CLI
            syncToCliConfig();

            const dashboardCount = loadInstalledMCPs().filter(m => m.enabled).length;
            const cliCount = Object.keys(loadCliConfig().mcpServers).length;

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              message: 'Sync complete',
              imported: added,
              dashboard: dashboardCount,
              cli: cliCount,
            }));
          } catch (error) {
            console.error('[MCP Sync] Sync endpoint error:', error);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            const message = error instanceof Error ? error.message : 'Unknown error';
            res.end(JSON.stringify({ success: false, error: message }));
          }
          return;
        }

        // Not an MCP endpoint, continue to next middleware
        next();
      });

      console.log('[MCP Plugin] Initialized with real-time npm search');
      console.log('[MCP Plugin] Config path:', MCP_CONFIG_PATH);

      // Load existing config
      const installed = getInstalledMCPs();
      if (installed.length > 0) {
        console.log('[MCP Plugin] Loaded', installed.length, 'installed MCPs');
      }

      // Bidirectional sync on startup: CLI → Dashboard, then Dashboard → CLI
      const { added } = syncFromCliConfig();
      if (added.length > 0) {
        console.log('[MCP Sync] Imported from CLI on startup:', added.join(', '));
      }
      syncToCliConfig();
      console.log('[MCP Sync] Startup sync complete (Dashboard ↔ CLI)');
    },
  };
}
