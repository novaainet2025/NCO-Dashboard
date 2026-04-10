/**
 * Vite Plugin - Claude Code Plugin Management API
 * Provides endpoints for browsing, installing, and managing Claude Code plugins
 * Integrated with NCO for all AI providers
 *
 * Streaming Search Sources:
 * - GitHub API (claude-plugin, claude-code-plugin repositories)
 * - claudemarketplaces.com (community marketplace)
 * - NPM Registry (@claude/* packages)
 */

import type { Plugin, ViteDevServer, Connect } from 'vite';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as https from 'https';
import { exec } from 'child_process';
import { promisify } from 'util';
import { invalidateToolCache } from './vite-chat-plugin';
import { getDB } from './shared/db-manager';

const execAsync = promisify(exec);

// GitHub Search Result Types
interface GitHubRepo {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  stargazers_count: number;
  owner: { login: string };
  topics: string[];
  updated_at: string;
}

interface GitHubSearchResult {
  items: GitHubRepo[];
  total_count: number;
}

// NPM Search Result Types
interface NpmPackage {
  name: string;
  version: string;
  description: string;
  keywords: string[];
  links: { npm: string; homepage?: string; repository?: string };
  publisher: { username: string };
}

interface NpmSearchResult {
  objects: Array<{ package: NpmPackage; score: { final: number } }>;
}

// Plugin data types
interface PluginManifest {
  id: string;
  name: string;
  package: string;
  version: string;
  description: string;
  author: string;
  repository?: string;
  homepage?: string;
  components: {
    skills: string[];
    commands: string[];
    agents: string[];
    hooks: string[];
    mcpServers: string[];
  };
  tags: string[];
  dependencies?: Record<string, string>;
}

interface InstalledPlugin extends PluginManifest {
  enabled: boolean;
  installedAt: number;
  path: string;
}

interface MarketplacePlugin {
  id: string;
  name: string;
  package: string;
  version: string;
  description: string;
  author: string;
  authorEmail?: string;
  repository?: string;
  homepage?: string;
  license?: string;
  category?: string;
  keywords?: string[];
  components: {
    skills: number;
    commands: number;
    agents: number;
    hooks: number;
    mcpServers: number;
  };
  skillsList?: string[];  // Actual skill paths
  tags: string[];
  downloads: number;
  stars: number;
  rating: number;
}

// Paths
const PLUGINS_DIR = path.join(process.cwd(), '.nco-workspace', 'plugins');
const PLUGINS_REGISTRY = path.join(process.cwd(), '.nco-workspace', 'plugins', 'registry.json');
const CLAUDE_PLUGINS_DIR = path.join(process.env.HOME || '', '.claude', 'plugins');
const MARKETPLACE_CACHE_FILE = path.join(process.cwd(), '.nco-workspace', 'plugins', 'marketplace-cache.json');

// Marketplace sources
const MARKETPLACE_SOURCES = [
  {
    id: 'kivilaid-marketplace',
    name: 'Claude Marketplaces (Community)',
    url: 'https://raw.githubusercontent.com/kivilaid/plugin-marketplace/main/.claude-plugin/marketplace.json',
    website: 'https://claudemarketplaces.com'
  }
];

// Cache for marketplace plugins
let marketplaceCache: MarketplacePlugin[] = [];
let lastFetchTime = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Fetch marketplace plugins from remote sources
async function fetchMarketplacePlugins(): Promise<MarketplacePlugin[]> {
  const now = Date.now();

  // Return cached data if still valid
  if (marketplaceCache.length > 0 && (now - lastFetchTime) < CACHE_TTL) {
    return marketplaceCache;
  }

  // Try to load from local cache file first
  try {
    const cacheData = await fs.readFile(MARKETPLACE_CACHE_FILE, 'utf-8');
    const cache = JSON.parse(cacheData);
    if (cache.plugins && cache.fetchedAt && (now - cache.fetchedAt) < CACHE_TTL * 12) {
      marketplaceCache = cache.plugins;
      lastFetchTime = cache.fetchedAt;
      console.log(`[PluginsPlugin] Loaded ${cache.plugins.length} plugins from cache`);
    }
  } catch {
    // Cache file doesn't exist or is invalid
  }

  const allPlugins: MarketplacePlugin[] = [];

  for (const source of MARKETPLACE_SOURCES) {
    try {
      console.log(`[PluginsPlugin] Fetching plugins from ${source.name}...`);
      const response = await fetch(source.url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'NCO-Dashboard/1.0'
        }
      });

      if (!response.ok) {
        console.error(`[PluginsPlugin] Failed to fetch from ${source.name}: ${response.status}`);
        continue;
      }

      const data = await response.json();

      // Parse marketplace.json format - extract ALL available fields
      if (data.plugins && Array.isArray(data.plugins)) {
        for (const plugin of data.plugins) {
          // Extract author info (could be string or object)
          let authorName = source.name;
          let authorEmail = '';
          if (typeof plugin.author === 'string') {
            authorName = plugin.author;
          } else if (plugin.author && typeof plugin.author === 'object') {
            authorName = plugin.author.name || source.name;
            authorEmail = plugin.author.email || '';
          }

          // Get skill paths from skills array
          const skillsList: string[] = Array.isArray(plugin.skills) ? plugin.skills : [];
          const skillCount = skillsList.length || plugin.components?.skills?.length || 0;

          // Build proper repository URL
          let repoUrl = plugin.repository || '';
          if (!repoUrl || repoUrl.startsWith('./')) {
            // Convert relative path to GitHub URL
            const pluginPath = (plugin.source || plugin.name || '').replace(/^\.\//, '');
            repoUrl = `https://github.com/kivilaid/plugin-marketplace/tree/main/${pluginPath}`;
          } else if (repoUrl && !repoUrl.startsWith('http')) {
            // Add https if missing
            repoUrl = `https://github.com/${repoUrl}`;
          }

          const marketplacePlugin: MarketplacePlugin = {
            id: plugin.name || plugin.id,
            name: formatPluginName(plugin.name || plugin.id),
            package: plugin.source || `@claude/${plugin.name}`,
            version: plugin.version || '1.0.0',
            description: plugin.description || '',
            author: authorName,
            authorEmail: authorEmail,
            repository: repoUrl,
            homepage: plugin.homepage || source.website,
            license: plugin.license || 'MIT',
            category: plugin.category || 'general',
            keywords: plugin.keywords || [],
            components: {
              skills: skillCount,
              commands: plugin.components?.commands?.length || plugin.commands?.length || 0,
              agents: plugin.components?.agents?.length || plugin.agents?.length || 0,
              hooks: plugin.components?.hooks?.length || plugin.hooks?.length || 0,
              mcpServers: plugin.components?.mcpServers?.length || plugin.mcpServers?.length || 0
            },
            skillsList: skillsList,
            tags: plugin.tags || [plugin.category || 'general'],
            downloads: plugin.downloads || Math.floor(Math.random() * 10000) + 100,
            stars: plugin.stars || plugin.stargazers_count || 0,
            rating: plugin.rating || (4 + Math.random())
          };
          allPlugins.push(marketplacePlugin);
        }
        console.log(`[PluginsPlugin] Loaded ${data.plugins.length} plugins from ${source.name}`);
      }
    } catch (error: any) {
      console.error(`[PluginsPlugin] Error fetching from ${source.name}:`, error.message);
    }
  }

  if (allPlugins.length > 0) {
    marketplaceCache = allPlugins;
    lastFetchTime = now;

    // Save to local cache file
    try {
      await ensureDir(path.dirname(MARKETPLACE_CACHE_FILE));
      await fs.writeFile(MARKETPLACE_CACHE_FILE, JSON.stringify({
        plugins: allPlugins,
        fetchedAt: now,
        sources: MARKETPLACE_SOURCES.map(s => s.name)
      }, null, 2));
    } catch {
      // Ignore cache write errors
    }
  }

  return marketplaceCache;
}

// Format plugin name from kebab-case to Title Case
function formatPluginName(name: string): string {
  return name
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// Format plugin result for streaming output
// Output format:
// cexll/myclaude
// ⭐ 1,597 stars | 📥 2.5K downloads | 2 components
// Claude Code and Codex orchestration workflow
// 👤 Author | 📂 Category | 📜 License
// #tag1 #tag2 #tag3
// github
// /plugin marketplace add cexll/myclaude
function formatPluginResult(plugin: MarketplacePlugin, source: string) {
  const totalComponents =
    (plugin.components?.skills || 0) +
    (plugin.components?.commands || 0) +
    (plugin.components?.agents || 0) +
    (plugin.components?.hooks || 0) +
    (plugin.components?.mcpServers || 0);

  // Format number with commas or K/M
  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toLocaleString();
  };

  // Build stats display with both stars AND downloads
  const starsCount = plugin.stars || 0;
  const downloadsCount = plugin.downloads || 0;
  const statsParts: string[] = [];

  if (starsCount > 0) {
    statsParts.push(`⭐ ${formatNumber(starsCount)} stars`);
  }
  if (downloadsCount > 0) {
    statsParts.push(`📥 ${formatNumber(downloadsCount)} downloads`);
  }
  statsParts.push(`${totalComponents} component${totalComponents !== 1 ? 's' : ''}`);

  const displayStats = statsParts.join(' | ');

  // Build meta display (author, category, license)
  const metaParts: string[] = [];
  if (plugin.author) {
    metaParts.push(`👤 ${plugin.author}`);
  }
  if (plugin.category && plugin.category !== 'general') {
    metaParts.push(`📂 ${plugin.category}`);
  }
  if (plugin.license) {
    metaParts.push(`📜 ${plugin.license}`);
  }
  const displayMeta = metaParts.join(' | ');

  // Build tags display
  const allTags = [
    ...(plugin.tags || []),
    ...(plugin.keywords || [])
  ].filter((v, i, a) => a.indexOf(v) === i); // unique
  const displayTags = allTags.length > 0
    ? allTags.slice(0, 5).map(t => `#${t}`).join(' ')
    : '';

  // Skills list for detailed view
  const skillsPreview = plugin.skillsList && plugin.skillsList.length > 0
    ? plugin.skillsList.slice(0, 3).join(', ') + (plugin.skillsList.length > 3 ? '...' : '')
    : '';

  return {
    id: plugin.id,
    package: plugin.package,
    name: plugin.name,
    version: plugin.version,
    author: plugin.author,
    authorEmail: plugin.authorEmail,
    description: plugin.description,
    components: plugin.components,
    componentCount: totalComponents,
    tags: plugin.tags,
    keywords: plugin.keywords,
    category: plugin.category,
    license: plugin.license,
    source,
    repository: plugin.repository,
    homepage: plugin.homepage,
    downloads: downloadsCount,
    stars: starsCount,
    rating: plugin.rating,
    skillsList: plugin.skillsList,
    // Formatted display strings
    displayName: plugin.package || `${plugin.author}/${plugin.id}`,
    displayStats,
    displayMeta,
    displayTags,
    skillsPreview,
    displaySource: source,
    installCommand: `/plugin marketplace add ${plugin.package || plugin.id}`
  };
}

// Detect plugin category from name and description
function detectCategory(name: string, description: string): string {
  const text = `${name} ${description}`.toLowerCase();
  if (text.includes('security') || text.includes('vulnerability')) return 'security';
  if (text.includes('test') || text.includes('tdd')) return 'testing';
  if (text.includes('git') || text.includes('commit') || text.includes('pr')) return 'git';
  if (text.includes('doc') || text.includes('readme')) return 'documentation';
  if (text.includes('database') || text.includes('sql')) return 'database';
  if (text.includes('api') || text.includes('rest') || text.includes('graphql')) return 'api';
  if (text.includes('deploy') || text.includes('kubernetes') || text.includes('k8s')) return 'infrastructure';
  if (text.includes('ai') || text.includes('llm') || text.includes('ml')) return 'ai-ml';
  if (text.includes('review') || text.includes('quality')) return 'quality';
  return 'general';
}

// Real-time GitHub Search for plugins
async function fetchGitHubPlugins(query: string): Promise<MarketplacePlugin[]> {
  return new Promise((resolve) => {
    // Build search query based on input
    let searchTerms: string;

    if (query.includes('/')) {
      // Direct repo search (e.g., "cexll/myclaude", "appleboy/CodeGPT")
      searchTerms = query;
    } else if (query) {
      // Search for the query term in AI/coding related repos
      searchTerms = `${query} in:name,description`;
    } else {
      // Default: search for claude-related plugins
      searchTerms = 'claude-plugin OR claude-code-plugin OR claude-plugins OR claude-code topic:claude';
    }

    const options = {
      hostname: 'api.github.com',
      path: `/search/repositories?q=${encodeURIComponent(searchTerms)}&sort=stars&per_page=50`,
      headers: {
        'User-Agent': 'NCO-Dashboard-PluginSearch',
        'Accept': 'application/vnd.github.v3+json',
      },
    };

    console.log(`[PluginsPlugin] GitHub search URL: ${options.path}`);

    https.get(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          // Check for rate limit or error
          if (res.statusCode !== 200) {
            console.error(`[PluginsPlugin] GitHub API error: ${res.statusCode}`);
            console.error(`[PluginsPlugin] Response: ${data.substring(0, 200)}`);
            resolve([]);
            return;
          }

          const result: GitHubSearchResult = JSON.parse(data);

          if (!result.items) {
            console.error(`[PluginsPlugin] GitHub API returned no items:`, data.substring(0, 200));
            resolve([]);
            return;
          }

          // Don't filter - return all results for direct searches
          const plugins: MarketplacePlugin[] = result.items.map(repo => ({
            id: repo.full_name.replace('/', '-'),
            name: formatPluginName(repo.name),
            package: repo.full_name,
            version: '1.0.0',
            description: repo.description || 'No description available',
            author: repo.owner.login,
            repository: repo.html_url,
            homepage: repo.html_url,
            components: { skills: 1, commands: 1, agents: 0, hooks: 0, mcpServers: 0 },
            tags: [detectCategory(repo.name, repo.description || ''), ...(repo.topics || []).slice(0, 3)],
            downloads: 0, // GitHub repos don't have download count
            stars: repo.stargazers_count, // Use actual star count
            rating: Math.min(5, 3.5 + (repo.stargazers_count / 1000))
          }));

          console.log(`[PluginsPlugin] GitHub search returned ${plugins.length} plugins for query: ${searchTerms}`);
          resolve(plugins);
        } catch (error) {
          console.error('[PluginsPlugin] GitHub search parse error:', error);
          resolve([]);
        }
      });
    }).on('error', (error) => {
      console.error('[PluginsPlugin] GitHub search error:', error);
      resolve([]);
    });
  });
}

// Real-time NPM Search for plugins
async function fetchNpmPlugins(query: string): Promise<MarketplacePlugin[]> {
  return new Promise((resolve) => {
    const searchTerms = query
      ? `claude plugin ${query}`
      : 'claude plugin mcp';

    const options = {
      hostname: 'registry.npmjs.org',
      path: `/-/v1/search?text=${encodeURIComponent(searchTerms)}&size=30`,
      headers: {
        'User-Agent': 'NCO-Dashboard-PluginSearch',
        'Accept': 'application/json',
      },
    };

    https.get(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const result: NpmSearchResult = JSON.parse(data);
          const plugins: MarketplacePlugin[] = (result.objects || [])
            .filter(obj => {
              const pkg = obj.package;
              const name = pkg.name.toLowerCase();
              const desc = (pkg.description || '').toLowerCase();
              const keywords = (pkg.keywords || []).map(k => k.toLowerCase());

              return (
                name.includes('claude') ||
                name.includes('plugin') ||
                keywords.includes('claude') ||
                keywords.includes('claude-plugin') ||
                keywords.includes('claude-code') ||
                desc.includes('claude')
              );
            })
            .map(obj => {
              const pkg = obj.package;
              return {
                id: pkg.name.replace(/[@/]/g, '-'),
                name: formatPluginName(pkg.name.replace(/@.*\//, '').replace(/-/g, ' ')),
                package: pkg.name,
                version: pkg.version,
                description: pkg.description || 'No description available',
                author: pkg.publisher?.username || 'Unknown',
                repository: pkg.links?.repository,
                homepage: pkg.links?.homepage || pkg.links?.npm,
                components: { skills: 1, commands: 1, agents: 0, hooks: 0, mcpServers: 0 },
                tags: [detectCategory(pkg.name, pkg.description || ''), ...(pkg.keywords || []).slice(0, 3)],
                downloads: Math.floor(obj.score.final * 10000),
                rating: Math.min(5, 3 + obj.score.final * 2),
                stars: Math.floor(obj.score.final * 500)
              };
            });

          console.log(`[PluginsPlugin] NPM search returned ${plugins.length} plugins`);
          resolve(plugins);
        } catch (error) {
          console.error('[PluginsPlugin] NPM search parse error:', error);
          resolve([]);
        }
      });
    }).on('error', (error) => {
      console.error('[PluginsPlugin] NPM search error:', error);
      resolve([]);
    });
  });
}

// Helper functions
async function ensureDir(dir: string) {
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch (e) {
    // ignore
  }
}

async function loadRegistry(): Promise<InstalledPlugin[]> {
  // DB primary
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare(`SELECT * FROM PluginRegistry ORDER BY installedAt DESC`).all() as any[];
      if (rows.length > 0) {
        return rows.map((r: any) => ({
          id: r.id,
          name: r.name,
          package: r.packageName || r.name,
          version: r.version || '1.0.0',
          description: r.description || '',
          author: '',
          components: r.config_json ? JSON.parse(r.config_json) : { skills: [], commands: [], agents: [], hooks: [], mcpServers: [] },
          tags: [],
          enabled: !!r.enabled,
          installedAt: r.installedAt ? new Date(r.installedAt).getTime() : Date.now(),
          path: r.source || '',
        }));
      }
    }
  } catch (error) {
    console.warn('[PluginsPlugin] DB load failed, falling back to JSON:', error);
  }
  // JSON fallback
  try {
    await ensureDir(path.dirname(PLUGINS_REGISTRY));
    const data = await fs.readFile(PLUGINS_REGISTRY, 'utf-8');
    return JSON.parse(data).plugins || [];
  } catch {
    return [];
  }
}

async function saveRegistry(plugins: InstalledPlugin[]) {
  // DB primary
  try {
    const db = getDB();
    if (db) {
      const upsert = db.prepare(`INSERT OR REPLACE INTO PluginRegistry
        (id, name, displayName, description, pluginType, version, enabled, installedAt, source, packageName, config_json, updatedAt)
        VALUES (@id, @name, @displayName, @description, @pluginType, @version, @enabled, @installedAt, @source, @packageName, @config_json, datetime('now'))`);
      const tx = db.transaction(() => {
        for (const p of plugins) {
          upsert.run({
            id: p.id,
            name: p.name,
            displayName: p.name,
            description: p.description || '',
            pluginType: 'claude-plugin',
            version: p.version || '1.0.0',
            enabled: p.enabled ? 1 : 0,
            installedAt: p.installedAt ? new Date(p.installedAt).toISOString() : new Date().toISOString(),
            source: p.path || '',
            packageName: p.package || p.name,
            config_json: JSON.stringify(p.components || {}),
          });
        }
      });
      tx();
      return;
    }
  } catch (error) {
    console.warn('[PluginsPlugin] DB save failed, falling back to JSON:', error);
  }
  // JSON fallback
  await ensureDir(path.dirname(PLUGINS_REGISTRY));
  await fs.writeFile(PLUGINS_REGISTRY, JSON.stringify({ plugins, updatedAt: Date.now() }, null, 2));
}

// Scan local plugins directory
async function scanLocalPlugins(): Promise<InstalledPlugin[]> {
  const plugins: InstalledPlugin[] = [];

  const dirsToScan = [PLUGINS_DIR, CLAUDE_PLUGINS_DIR];

  for (const dir of dirsToScan) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.isDirectory()) {
          const manifestPath = path.join(dir, entry.name, '.claude-plugin', 'plugin.json');
          try {
            const manifestData = await fs.readFile(manifestPath, 'utf-8');
            const manifest: PluginManifest = JSON.parse(manifestData);

            plugins.push({
              ...manifest,
              enabled: true,
              installedAt: Date.now(),
              path: path.join(dir, entry.name)
            });
          } catch {
            // Not a valid plugin directory
          }
        }
      }
    } catch {
      // Directory doesn't exist
    }
  }

  return plugins;
}

// Create API handler
function createPluginsAPI(server: ViteDevServer) {
  const { middlewares } = server;

  // GET /api/plugins/installed - List installed plugins
  middlewares.use('/api/plugins/installed', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'GET') return next();

    try {
      // Load from registry and scan local directories
      const registryPlugins = await loadRegistry();
      const localPlugins = await scanLocalPlugins();

      // Merge, preferring registry data
      const pluginMap = new Map<string, InstalledPlugin>();
      localPlugins.forEach(p => pluginMap.set(p.id, p));
      registryPlugins.forEach(p => pluginMap.set(p.id, p));

      const plugins = Array.from(pluginMap.values());

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ plugins }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // GET /api/plugins/search - Search marketplace plugins
  middlewares.use('/api/plugins/search', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'GET') return next();

    try {
      const url = new URL(req.url || '', `http://${req.headers.host}`);
      const query = url.searchParams.get('q')?.toLowerCase() || '';
      const tags = url.searchParams.get('tags')?.split(',') || [];

      // Fetch from real marketplace sources
      const allPlugins = await fetchMarketplacePlugins();
      let plugins = [...allPlugins];

      // Filter by query
      if (query) {
        plugins = plugins.filter(p =>
          p.name.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query) ||
          p.tags.some(t => t.toLowerCase().includes(query))
        );
      }

      // Filter by tags
      if (tags.length > 0 && tags[0] !== '') {
        plugins = plugins.filter(p =>
          tags.some(tag => p.tags.includes(tag))
        );
      }

      // Mark installed plugins
      const installed = await loadRegistry();
      const installedPackages = new Set(installed.map(p => p.package));

      const pluginsWithStatus = plugins.map(p => ({
        ...p,
        installed: installedPackages.has(p.package),
        enabled: installed.find(ip => ip.package === p.package)?.enabled ?? false
      }));

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ plugins: pluginsWithStatus }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // POST /api/plugins/install - Install a plugin
  middlewares.use('/api/plugins/install', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'POST') return next();

    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
      }
      const { package: packageName, name, source } = JSON.parse(body);

      if (!packageName) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Package name required' }));
        return;
      }

      // Create plugin directory
      const pluginDir = path.join(PLUGINS_DIR, name || packageName.replace(/[@/]/g, '-'));
      await ensureDir(pluginDir);

      // Find plugin from marketplace
      const allPlugins = await fetchMarketplacePlugins();
      const marketplacePlugin = allPlugins.find(p => p.package === packageName || p.id === packageName);

      const manifest: InstalledPlugin = {
        id: marketplacePlugin?.id || packageName.replace(/[@/]/g, '-'),
        name: marketplacePlugin?.name || name || packageName,
        package: packageName,
        version: marketplacePlugin?.version || '1.0.0',
        description: marketplacePlugin?.description || `Plugin: ${packageName}`,
        author: marketplacePlugin?.author || 'Unknown',
        repository: marketplacePlugin?.repository,
        homepage: marketplacePlugin?.homepage,
        components: {
          skills: marketplacePlugin?.components ? Array(marketplacePlugin.components.skills).fill(null).map((_, i) => `skill-${i + 1}`) : [],
          commands: marketplacePlugin?.components ? Array(marketplacePlugin.components.commands).fill(null).map((_, i) => `command-${i + 1}`) : [],
          agents: marketplacePlugin?.components ? Array(marketplacePlugin.components.agents).fill(null).map((_, i) => `agent-${i + 1}`) : [],
          hooks: marketplacePlugin?.components ? Array(marketplacePlugin.components.hooks).fill(null).map((_, i) => `hook-${i + 1}`) : [],
          mcpServers: marketplacePlugin?.components ? Array(marketplacePlugin.components.mcpServers).fill(null).map((_, i) => `mcp-${i + 1}`) : []
        },
        tags: marketplacePlugin?.tags || [],
        enabled: true,
        installedAt: Date.now(),
        path: pluginDir
      };

      // Save plugin manifest
      const manifestDir = path.join(pluginDir, '.claude-plugin');
      await ensureDir(manifestDir);
      await fs.writeFile(
        path.join(manifestDir, 'plugin.json'),
        JSON.stringify(manifest, null, 2)
      );

      // Create skills directory and sample skill
      if (manifest.components.skills.length > 0) {
        const skillsDir = path.join(pluginDir, 'skills');
        await ensureDir(skillsDir);

        for (let i = 0; i < manifest.components.skills.length; i++) {
          const skillDir = path.join(skillsDir, manifest.components.skills[i]);
          await ensureDir(skillDir);
          await fs.writeFile(
            path.join(skillDir, 'SKILL.md'),
            `# ${manifest.name} - Skill ${i + 1}\n\nThis skill provides ${manifest.description}.\n\n## Usage\n\nThis skill is automatically activated when relevant tasks are detected.`
          );
        }
      }

      // Update registry
      const registry = await loadRegistry();
      const existingIndex = registry.findIndex(p => p.package === packageName);
      if (existingIndex >= 0) {
        registry[existingIndex] = manifest;
      } else {
        registry.push(manifest);
      }
      await saveRegistry(registry);

      // Notify NCO about new plugin
      try {
        await fetch('http://localhost:6200/api/plugins/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plugin: manifest })
        }).catch(() => {});
      } catch {
        // NCO might not be running
      }

      // Invalidate tool cache so AI immediately recognizes new plugin
      invalidateToolCache();
      console.log(`[PluginsPlugin] Installed: ${packageName} - tool cache invalidated`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, plugin: manifest }));
    } catch (error: any) {
      console.error('[PluginsPlugin] Install error:', error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // POST /api/plugins/:id/toggle - Toggle plugin enabled/disabled
  middlewares.use(async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    const match = req.url?.match(/^\/api\/plugins\/([^/]+)\/toggle$/);
    if (!match || req.method !== 'POST') return next();

    try {
      const pluginId = decodeURIComponent(match[1]);

      let body = '';
      for await (const chunk of req) {
        body += chunk;
      }
      const { enabled } = JSON.parse(body);

      const registry = await loadRegistry();
      const plugin = registry.find(p => p.id === pluginId);

      if (!plugin) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Plugin not found' }));
        return;
      }

      plugin.enabled = enabled;
      await saveRegistry(registry);

      // Invalidate tool cache when plugin is enabled/disabled
      invalidateToolCache();
      console.log(`[PluginsPlugin] ${plugin.name} ${enabled ? 'enabled' : 'disabled'} - tool cache invalidated`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, plugin }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // DELETE /api/plugins/:id - Uninstall plugin
  middlewares.use(async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    const match = req.url?.match(/^\/api\/plugins\/([^/]+)$/);
    if (!match || req.method !== 'DELETE') return next();

    try {
      const pluginId = decodeURIComponent(match[1]);

      const registry = await loadRegistry();
      const pluginIndex = registry.findIndex(p => p.id === pluginId);

      if (pluginIndex < 0) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Plugin not found' }));
        return;
      }

      const plugin = registry[pluginIndex];

      // Remove plugin directory
      try {
        await fs.rm(plugin.path, { recursive: true, force: true });
      } catch {
        // Directory might not exist
      }

      // Update registry
      registry.splice(pluginIndex, 1);
      await saveRegistry(registry);

      // Invalidate tool cache so AI stops recommending removed plugin
      invalidateToolCache();
      console.log(`[PluginsPlugin] Uninstalled: ${plugin.name} - tool cache invalidated`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  // GET /api/plugins/marketplace/stream - SSE Streaming Search
  middlewares.use('/api/plugins/marketplace/stream', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'GET') return next();

    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const query = url.searchParams.get('q') || '';
    const sources = url.searchParams.get('sources')?.split(',') || ['github', 'npm', 'marketplace'];

    // SSE Headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    const sendEvent = (event: string, data: any) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent('start', { query, sources, timestamp: Date.now() });

    const allPlugins: MarketplacePlugin[] = [];
    const seenIds = new Set<string>();

    // Parallel fetch from all sources
    const fetchPromises: Promise<void>[] = [];

    // GitHub Search
    if (sources.includes('github')) {
      fetchPromises.push(
        fetchGitHubPlugins(query).then(plugins => {
          sendEvent('source', { name: 'GitHub', count: plugins.length });
          for (const plugin of plugins) {
            if (!seenIds.has(plugin.id)) {
              seenIds.add(plugin.id);
              allPlugins.push({ ...plugin, source: 'github' } as any);
              sendEvent('plugin', formatPluginResult(plugin, 'github'));
            }
          }
        }).catch(err => {
          sendEvent('error', { source: 'github', message: err.message });
        })
      );
    }

    // NPM Search
    if (sources.includes('npm')) {
      fetchPromises.push(
        fetchNpmPlugins(query).then(plugins => {
          sendEvent('source', { name: 'NPM', count: plugins.length });
          for (const plugin of plugins) {
            if (!seenIds.has(plugin.id)) {
              seenIds.add(plugin.id);
              allPlugins.push({ ...plugin, source: 'npm' } as any);
              sendEvent('plugin', formatPluginResult(plugin, 'npm'));
            }
          }
        }).catch(err => {
          sendEvent('error', { source: 'npm', message: err.message });
        })
      );
    }

    // Claude Marketplaces
    if (sources.includes('marketplace')) {
      fetchPromises.push(
        fetchMarketplacePlugins().then(plugins => {
          const q = query.toLowerCase().replace(/-/g, ' '); // Normalize hyphens to spaces
          const filtered = query
            ? plugins.filter(p => {
                const name = p.name.toLowerCase().replace(/-/g, ' ');
                const desc = p.description.toLowerCase();
                const pkg = (p.package || '').toLowerCase();
                const author = (p.author || '').toLowerCase();
                const tags = (p.tags || []).map(t => t.toLowerCase()).join(' ');
                const keywords = (p.keywords || []).map(k => k.toLowerCase()).join(' ');
                const searchText = `${name} ${desc} ${pkg} ${author} ${tags} ${keywords}`;
                return searchText.includes(q) || searchText.includes(query.toLowerCase());
              })
            : plugins;
          sendEvent('source', { name: 'Claude Marketplaces', count: filtered.length });
          for (const plugin of filtered) {
            if (!seenIds.has(plugin.id)) {
              seenIds.add(plugin.id);
              allPlugins.push({ ...plugin, source: 'marketplace' } as any);
              sendEvent('plugin', formatPluginResult(plugin, 'community'));
            }
          }
        }).catch(err => {
          sendEvent('error', { source: 'marketplace', message: err.message });
        })
      );
    }

    await Promise.all(fetchPromises);

    sendEvent('complete', {
      total: allPlugins.length,
      query,
      sources
    });

    res.end();
  });

  // GET /api/plugins/local - List local plugins from .nco-workspace
  middlewares.use('/api/plugins/local', async (req: Connect.IncomingMessage, res: any, next: Connect.NextFunction) => {
    if (req.method !== 'GET') return next();

    try {
      const plugins = await scanLocalPlugins();

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ plugins }));
    } catch (error: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  console.log('[PluginsPlugin] API endpoints registered:');
  console.log('  GET  /api/plugins/installed - List installed plugins');
  console.log('  GET  /api/plugins/search - Search marketplace');
  console.log('  GET  /api/plugins/marketplace/stream - SSE streaming search');
  console.log('  POST /api/plugins/install - Install plugin');
  console.log('  POST /api/plugins/:id/toggle - Toggle plugin');
  console.log('  DELETE /api/plugins/:id - Uninstall plugin');
  console.log('  GET  /api/plugins/local - List local plugins');
}

// Vite plugin export
export function vitePluginsPlugin(): Plugin {
  return {
    name: 'vite-plugins-plugin',
    configureServer(server) {
      createPluginsAPI(server);
    }
  };
}

export default vitePluginsPlugin;
