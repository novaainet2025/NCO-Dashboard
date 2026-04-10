/**
 * Vite Plugin - NCO Plugin Broker API
 *
 * Provides API endpoints for the central plugin broker that enables
 * all AI providers to access installed plugins.
 *
 * Endpoints:
 * - GET  /api/plugins/broker/status           - Broker status
 * - GET  /api/plugins/broker/plugins          - All plugins via broker
 * - GET  /api/plugins/broker/providers/:id    - Plugins for a provider
 * - GET  /api/plugins/broker/capabilities/:type - Capabilities by type
 * - POST /api/plugins/broker/execute          - Execute a capability
 * - POST /api/plugins/broker/access           - Set provider access
 * - GET  /api/plugins/broker/stats/:provider  - Provider access stats
 *
 * @module vite-plugin-broker-plugin
 * @version 1.0.0
 */

import type { Plugin, ViteDevServer, Connect } from 'vite';
import * as fs from 'fs/promises';
import * as path from 'path';

// AI Provider types
type AIProvider = 'claude-code' | 'gemini' | 'gemini-api' | 'codex' | 'ollama' | 'copilot' | 'cursor-agent' | 'aider';

const ALL_AI_PROVIDERS: AIProvider[] = [
  'claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider'
];

// Plugin capability types
interface PluginCapability {
  id: string;
  name: string;
  type: 'skill' | 'command' | 'agent' | 'hook' | 'mcp-server';
  description: string;
  path: string;
  enabled: boolean;
  pluginId: string;
  pluginName: string;
}

// Broker plugin type
interface BrokerPlugin {
  id: string;
  name: string;
  version: string;
  package: string;
  description: string;
  author: string;
  enabled: boolean;
  installedAt: number;
  path: string;
  capabilities: PluginCapability[];
  supportedProviders: AIProvider[];
  components: {
    skills: number;
    commands: number;
    agents: number;
    hooks: number;
    mcpServers: number;
  };
}

// Provider access record
interface ProviderAccess {
  providerId: AIProvider;
  pluginId: string;
  enabled: boolean;
  accessCount: number;
  lastAccess: number;
}

// In-memory state
const pluginCache: Map<string, BrokerPlugin> = new Map();
const providerAccessMap: Map<string, ProviderAccess> = new Map();
let cacheLastUpdated = 0;
const CACHE_TTL = 30000; // 30 seconds

// Paths
const PLUGINS_DIR = path.join(process.cwd(), '.nco-workspace', 'plugins');
const PLUGINS_REGISTRY = path.join(process.cwd(), '.nco-workspace', 'plugins', 'registry.json');
const BROKER_STATE_FILE = path.join(process.cwd(), '.nco-workspace', 'plugins', 'broker-state.json');

// Load registry
async function loadRegistry(): Promise<any[]> {
  try {
    const data = await fs.readFile(PLUGINS_REGISTRY, 'utf-8');
    return JSON.parse(data).plugins || [];
  } catch {
    return [];
  }
}

// Load broker state
async function loadBrokerState(): Promise<{ providerAccess: Record<string, ProviderAccess> }> {
  try {
    const data = await fs.readFile(BROKER_STATE_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return { providerAccess: {} };
  }
}

// Save broker state
async function saveBrokerState(): Promise<void> {
  try {
    const state = {
      providerAccess: Object.fromEntries(providerAccessMap),
      updatedAt: Date.now()
    };
    await fs.writeFile(BROKER_STATE_FILE, JSON.stringify(state, null, 2));
  } catch (error) {
    console.error('[PluginBroker] Failed to save state:', error);
  }
}

// Scan local plugins
async function scanPlugins(): Promise<BrokerPlugin[]> {
  const plugins: BrokerPlugin[] = [];

  try {
    const entries = await fs.readdir(PLUGINS_DIR, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const pluginDir = path.join(PLUGINS_DIR, entry.name);
      const manifestPath = path.join(pluginDir, '.claude-plugin', 'plugin.json');

      try {
        const manifestData = await fs.readFile(manifestPath, 'utf-8');
        const manifest = JSON.parse(manifestData);

        // Build capabilities
        const capabilities: PluginCapability[] = [];

        // Skills
        const skillsDir = path.join(pluginDir, 'skills');
        try {
          const skillEntries = await fs.readdir(skillsDir, { withFileTypes: true });
          for (const skillEntry of skillEntries) {
            if (skillEntry.isDirectory()) {
              capabilities.push({
                id: `${manifest.id || entry.name}-skill-${skillEntry.name}`,
                name: skillEntry.name,
                type: 'skill',
                description: `Skill from ${manifest.name || entry.name}`,
                path: path.join(skillsDir, skillEntry.name),
                enabled: true,
                pluginId: manifest.id || entry.name,
                pluginName: manifest.name || entry.name
              });
            }
          }
        } catch { /* skills dir doesn't exist */ }

        // Commands
        const commandsDir = path.join(pluginDir, 'commands');
        try {
          const cmdEntries = await fs.readdir(commandsDir, { withFileTypes: true });
          for (const cmdEntry of cmdEntries) {
            capabilities.push({
              id: `${manifest.id || entry.name}-command-${cmdEntry.name}`,
              name: cmdEntry.name.replace(/\.(md|js|ts)$/, ''),
              type: 'command',
              description: `Command from ${manifest.name || entry.name}`,
              path: path.join(commandsDir, cmdEntry.name),
              enabled: true,
              pluginId: manifest.id || entry.name,
              pluginName: manifest.name || entry.name
            });
          }
        } catch { /* commands dir doesn't exist */ }

        // MCP Servers
        const mcpDir = path.join(pluginDir, 'mcp');
        try {
          const mcpEntries = await fs.readdir(mcpDir, { withFileTypes: true });
          for (const mcpEntry of mcpEntries) {
            capabilities.push({
              id: `${manifest.id || entry.name}-mcp-${mcpEntry.name}`,
              name: mcpEntry.name,
              type: 'mcp-server',
              description: `MCP Server from ${manifest.name || entry.name}`,
              path: path.join(mcpDir, mcpEntry.name),
              enabled: true,
              pluginId: manifest.id || entry.name,
              pluginName: manifest.name || entry.name
            });
          }
        } catch { /* mcp dir doesn't exist */ }

        const plugin: BrokerPlugin = {
          id: manifest.id || entry.name,
          name: manifest.name || entry.name,
          version: manifest.version || '1.0.0',
          package: manifest.package || entry.name,
          description: manifest.description || '',
          author: manifest.author || 'Unknown',
          enabled: manifest.enabled ?? true,
          installedAt: manifest.installedAt || Date.now(),
          path: pluginDir,
          capabilities,
          supportedProviders: ALL_AI_PROVIDERS,
          components: {
            skills: capabilities.filter(c => c.type === 'skill').length,
            commands: capabilities.filter(c => c.type === 'command').length,
            agents: 0,
            hooks: 0,
            mcpServers: capabilities.filter(c => c.type === 'mcp-server').length
          }
        };

        plugins.push(plugin);
      } catch { /* not a valid plugin */ }
    }
  } catch { /* plugins dir doesn't exist */ }

  return plugins;
}

// Refresh plugin cache
async function refreshCache(): Promise<void> {
  const now = Date.now();
  if (pluginCache.size > 0 && (now - cacheLastUpdated) < CACHE_TTL) {
    return; // Use cache
  }

  // Load from registry
  const registryPlugins = await loadRegistry();

  // Scan local plugins
  const localPlugins = await scanPlugins();

  // Merge (prefer local scan)
  pluginCache.clear();

  for (const plugin of localPlugins) {
    pluginCache.set(plugin.id, plugin);
  }

  // Add registry plugins not in local scan
  for (const regPlugin of registryPlugins) {
    if (!pluginCache.has(regPlugin.id)) {
      const brokerPlugin: BrokerPlugin = {
        id: regPlugin.id,
        name: regPlugin.name,
        version: regPlugin.version || '1.0.0',
        package: regPlugin.package,
        description: regPlugin.description || '',
        author: regPlugin.author || 'Unknown',
        enabled: regPlugin.enabled ?? true,
        installedAt: regPlugin.installedAt || Date.now(),
        path: regPlugin.path || '',
        capabilities: [],
        supportedProviders: ALL_AI_PROVIDERS,
        components: {
          skills: regPlugin.components?.skills?.length || regPlugin.components?.skills || 0,
          commands: regPlugin.components?.commands?.length || regPlugin.components?.commands || 0,
          agents: regPlugin.components?.agents?.length || regPlugin.components?.agents || 0,
          hooks: regPlugin.components?.hooks?.length || regPlugin.components?.hooks || 0,
          mcpServers: regPlugin.components?.mcpServers?.length || regPlugin.components?.mcpServers || 0
        }
      };
      pluginCache.set(brokerPlugin.id, brokerPlugin);
    }
  }

  // Load provider access state
  const state = await loadBrokerState();
  for (const [key, access] of Object.entries(state.providerAccess)) {
    providerAccessMap.set(key, access as ProviderAccess);
  }

  // Initialize access for all provider/plugin combinations
  for (const plugin of pluginCache.values()) {
    for (const provider of ALL_AI_PROVIDERS) {
      const accessKey = `${provider}:${plugin.id}`;
      if (!providerAccessMap.has(accessKey)) {
        providerAccessMap.set(accessKey, {
          providerId: provider,
          pluginId: plugin.id,
          enabled: true,
          accessCount: 0,
          lastAccess: 0
        });
      }
    }
  }

  cacheLastUpdated = now;
  console.log(`[PluginBroker] Refreshed cache: ${pluginCache.size} plugins`);
}

// Get plugins for a provider
function getPluginsForProvider(providerId: AIProvider): BrokerPlugin[] {
  const result: BrokerPlugin[] = [];

  for (const plugin of pluginCache.values()) {
    if (!plugin.enabled) continue;
    if (!plugin.supportedProviders.includes(providerId)) continue;

    const accessKey = `${providerId}:${plugin.id}`;
    const access = providerAccessMap.get(accessKey);
    if (access?.enabled !== false) {
      result.push(plugin);
    }
  }

  return result;
}

// Get all capabilities of a type
function getCapabilities(type?: string): PluginCapability[] {
  const result: PluginCapability[] = [];

  for (const plugin of pluginCache.values()) {
    if (!plugin.enabled) continue;

    for (const cap of plugin.capabilities) {
      if (!type || cap.type === type) {
        result.push(cap);
      }
    }
  }

  return result;
}

// Execute a capability
async function executeCapability(
  pluginId: string,
  capabilityId: string,
  capabilityType: string,
  capabilityPath: string,
  providerId: AIProvider,
  action: string,
  params: Record<string, unknown>
): Promise<{ success: boolean; data?: unknown; error?: string }> {
  // Record access
  const accessKey = `${providerId}:${pluginId}`;
  const access = providerAccessMap.get(accessKey);
  if (access) {
    access.accessCount++;
    access.lastAccess = Date.now();
    await saveBrokerState();
  }

  // Execute based on type
  switch (capabilityType) {
    case 'skill':
      // Read skill content
      try {
        const skillPath = path.join(capabilityPath, 'SKILL.md');
        const content = await fs.readFile(skillPath, 'utf-8');
        return {
          success: true,
          data: {
            type: 'skill',
            content,
            path: skillPath
          }
        };
      } catch (error) {
        return { success: false, error: `Failed to read skill: ${error}` };
      }

    case 'command':
      // Read command content
      try {
        const content = await fs.readFile(capabilityPath, 'utf-8');
        return {
          success: true,
          data: {
            type: 'command',
            content,
            path: capabilityPath
          }
        };
      } catch (error) {
        return { success: false, error: `Failed to read command: ${error}` };
      }

    case 'mcp-server':
      // MCP server execution placeholder
      return {
        success: true,
        data: {
          type: 'mcp-server',
          path: capabilityPath,
          message: 'MCP server execution requires NCO backend'
        }
      };

    default:
      return { success: false, error: `Unknown capability type: ${capabilityType}` };
  }
}

// Create API handler
function createPluginBrokerAPI(server: ViteDevServer) {
  const { middlewares } = server;

  // GET /api/plugins/broker/status - Get broker status
  middlewares.use('/api/plugins/broker/status', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'GET') return next();

    try {
      await refreshCache();

      const enabledPlugins = Array.from(pluginCache.values()).filter(p => p.enabled);
      const pluginsByProvider: Record<string, number> = {};

      for (const provider of ALL_AI_PROVIDERS) {
        pluginsByProvider[provider] = getPluginsForProvider(provider).length;
      }

      const totalCapabilities = getCapabilities().length;

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'healthy',
        version: '1.0.0',
        initialized: true,
        pluginCount: pluginCache.size,
        enabledPluginCount: enabledPlugins.length,
        totalCapabilities,
        providerAccessCount: providerAccessMap.size,
        providers: ALL_AI_PROVIDERS,
        pluginsByProvider,
        lastUpdated: cacheLastUpdated
      }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // GET /api/plugins/broker/plugins - Get all plugins
  middlewares.use('/api/plugins/broker/plugins', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'GET') return next();

    try {
      await refreshCache();

      const plugins = Array.from(pluginCache.values());

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        plugins,
        count: plugins.length,
        providers: ALL_AI_PROVIDERS
      }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // GET /api/plugins/broker/providers/:providerId - Get plugins for a provider
  middlewares.use(async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    const match = req.url?.match(/^\/api\/plugins\/broker\/providers\/([^?]+)/);
    if (!match || req.method !== 'GET') return next();

    try {
      await refreshCache();

      const providerId = decodeURIComponent(match[1]) as AIProvider;

      if (!ALL_AI_PROVIDERS.includes(providerId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Invalid provider: ${providerId}` }));
        return;
      }

      const plugins = getPluginsForProvider(providerId);
      const capabilities = plugins.flatMap(p => p.capabilities);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        providerId,
        plugins,
        pluginCount: plugins.length,
        capabilities,
        capabilityCount: capabilities.length,
        summary: {
          skills: capabilities.filter(c => c.type === 'skill').length,
          commands: capabilities.filter(c => c.type === 'command').length,
          mcpServers: capabilities.filter(c => c.type === 'mcp-server').length
        }
      }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // GET /api/plugins/broker/capabilities/:type - Get capabilities by type
  middlewares.use(async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    const match = req.url?.match(/^\/api\/plugins\/broker\/capabilities\/([^?]+)/);
    if (!match || req.method !== 'GET') return next();

    try {
      await refreshCache();

      const capType = decodeURIComponent(match[1]);
      const validTypes = ['skill', 'command', 'agent', 'hook', 'mcp-server', 'all'];

      if (!validTypes.includes(capType)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Invalid type: ${capType}. Valid: ${validTypes.join(', ')}` }));
        return;
      }

      const capabilities = getCapabilities(capType === 'all' ? undefined : capType);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        type: capType,
        capabilities,
        count: capabilities.length
      }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // POST /api/plugins/broker/execute - Execute a capability
  middlewares.use('/api/plugins/broker/execute', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'POST') return next();

    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
      }

      const {
        pluginId,
        capabilityId,
        capabilityType,
        capabilityPath,
        providerId,
        action,
        params
      } = JSON.parse(body);

      if (!pluginId || !capabilityId || !providerId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing required fields: pluginId, capabilityId, providerId' }));
        return;
      }

      // Check access
      const accessKey = `${providerId}:${pluginId}`;
      const access = providerAccessMap.get(accessKey);
      if (access?.enabled === false) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: false,
          error: `Provider ${providerId} does not have access to plugin ${pluginId}`
        }));
        return;
      }

      const result = await executeCapability(
        pluginId,
        capabilityId,
        capabilityType,
        capabilityPath,
        providerId,
        action || 'execute',
        params || {}
      );

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: error.message }));
    }
  });

  // POST /api/plugins/broker/access - Set provider access
  middlewares.use('/api/plugins/broker/access', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'POST') return next();

    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
      }

      const { providerId, pluginId, enabled } = JSON.parse(body);

      if (!providerId || !pluginId || typeof enabled !== 'boolean') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing required fields: providerId, pluginId, enabled' }));
        return;
      }

      const accessKey = `${providerId}:${pluginId}`;
      let access = providerAccessMap.get(accessKey);

      if (access) {
        access.enabled = enabled;
      } else {
        access = {
          providerId,
          pluginId,
          enabled,
          accessCount: 0,
          lastAccess: 0
        };
        providerAccessMap.set(accessKey, access);
      }

      await saveBrokerState();

      console.log(`[PluginBroker] ${providerId} access to ${pluginId}: ${enabled ? 'enabled' : 'disabled'}`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, access }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // GET /api/plugins/broker/stats/:providerId - Get provider stats
  middlewares.use(async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    const match = req.url?.match(/^\/api\/plugins\/broker\/stats\/([^?]+)/);
    if (!match || req.method !== 'GET') return next();

    try {
      const providerId = decodeURIComponent(match[1]) as AIProvider;

      let totalAccess = 0;
      const pluginAccess: Record<string, { count: number; lastAccess: number; enabled: boolean }> = {};

      for (const [key, access] of providerAccessMap) {
        if (access.providerId === providerId) {
          totalAccess += access.accessCount;
          pluginAccess[access.pluginId] = {
            count: access.accessCount,
            lastAccess: access.lastAccess,
            enabled: access.enabled
          };
        }
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        providerId,
        totalAccess,
        pluginAccess,
        pluginCount: Object.keys(pluginAccess).length
      }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  console.log('[PluginBroker] API endpoints registered:');
  console.log('  GET  /api/plugins/broker/status           - Broker status');
  console.log('  GET  /api/plugins/broker/plugins          - All plugins');
  console.log('  GET  /api/plugins/broker/providers/:id    - Plugins for provider');
  console.log('  GET  /api/plugins/broker/capabilities/:type - Capabilities by type');
  console.log('  POST /api/plugins/broker/execute          - Execute capability');
  console.log('  POST /api/plugins/broker/access           - Set provider access');
  console.log('  GET  /api/plugins/broker/stats/:provider  - Provider stats');
}

// Vite plugin export
export function vitePluginBrokerPlugin(): Plugin {
  return {
    name: 'vite-plugin-broker-plugin',
    configureServer(server) {
      createPluginBrokerAPI(server);
    }
  };
}

export default vitePluginBrokerPlugin;
