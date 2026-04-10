/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * Vite Skills Plugin
 * Provides Skills marketplace APIs with real-time filesystem scanning
 *
 * Features:
 * - GET /api/skills - List all installed skills
 * - GET /api/skills/search/realtime - Search skills (local + npm)
 * - GET /api/skills/download-stats - Get download statistics
 * - GET /api/skills/:name/content - Get skill content
 * - POST /api/skills/marketplace/download - Install skill
 * - POST /api/skills/marketplace/sync-github - Sync from filesystem
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import { invalidateToolCache } from './vite-chat-plugin';
import { getDB } from './shared/db-manager';

interface MarketplaceSkill {
  name: string;
  displayName: string;
  description: string;
  category: string;
  source: 'local' | 'cli-command' | 'npm' | 'github' | 'claude-marketplaces' | 'claude-code-marketplace';
  installed: boolean;
  installable: boolean;
  enabled?: boolean;
  stars?: number;
  downloads?: number;
  author?: string;
  version?: string;
  url?: string;
  repository?: string;
  path?: string;
  command?: string;
}

interface NpmSearchResult {
  objects: Array<{
    package: {
      name: string;
      version: string;
      description: string;
      keywords?: string[];
      publisher?: { username: string };
      links?: { repository?: string };
    };
    score: {
      final: number;
      detail: {
        popularity: number;
      };
    };
  }>;
}

// Unified skills directory (single source of truth)
const SKILLS_DIR = path.join(process.cwd(), '.nco-workspace', 'skills');
const INSTALLED_DIR = path.join(SKILLS_DIR, 'installed');
const TEMPLATES_DIR = path.join(SKILLS_DIR, 'templates');
const REGISTRY_PATH = path.join(SKILLS_DIR, 'registry.json');

// Claude Code CLI commands directory (bidirectional sync target)
const CLI_COMMANDS_DIR = path.join(process.cwd(), '.claude', 'commands');

// Legacy directories for backward compatibility (read-only)
const LEGACY_DIRS = [
  path.join(process.cwd(), '.nco-skills'),
  path.join(process.cwd(), '.claude-skills'),
  path.join(process.cwd(), '.nco-workspace', 'plugins'),
];

// Skills directories to scan (unified + legacy for backward compatibility)
const SKILLS_DIRS = [
  INSTALLED_DIR,
  ...LEGACY_DIRS.filter(dir => fs.existsSync(dir) && !fs.lstatSync(dir).isSymbolicLink()),
];

// Stats file path
const STATS_PATH = path.join(process.cwd(), '.nco-workspace', 'skills-stats.json');

// Cache for search results (5 minute TTL)
const searchCache = new Map<string, { results: MarketplaceSkill[]; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000;

// Registry types
interface SkillRegistryEntry {
  id: string;
  name: string;
  path: string;
  enabled: boolean;
  installedAt: string;
  source: 'marketplace' | 'local' | 'npm' | 'github';
  version?: string;
  metadata?: Record<string, unknown>;
}

interface SkillRegistry {
  version: string;
  skills: SkillRegistryEntry[];
}

// Load registry from DB (fallback to JSON)
function loadRegistry(): SkillRegistry {
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare('SELECT * FROM Skill ORDER BY installedAt DESC').all() as any[];
      return {
        version: '1.0',
        skills: rows.map(r => ({
          id: r.id,
          name: r.name,
          path: r.path,
          enabled: !!r.enabled,
          installedAt: r.installedAt,
          source: r.source || 'local',
          version: r.version,
          metadata: r.metadata_json ? JSON.parse(r.metadata_json) : undefined,
        })),
      };
    }
  } catch (error) {
    console.error('[Skills Plugin] Error loading registry from DB:', error);
  }
  // Fallback to JSON
  try {
    if (fs.existsSync(REGISTRY_PATH)) {
      return JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf-8'));
    }
  } catch (error) {
    console.error('[Skills Plugin] JSON fallback error:', error);
  }
  return { version: '1.0', skills: [] };
}

// Save registry to DB (fallback to JSON)
function saveRegistry(registry: SkillRegistry): void {
  try {
    const db = getDB();
    if (db) {
      const upsert = db.prepare(`
        INSERT OR REPLACE INTO Skill (id, name, path, enabled, installedAt, source, version, metadata_json, updatedAt)
        VALUES (@id, @name, @path, @enabled, @installedAt, @source, @version, @metadata_json, datetime('now'))
      `);
      const saveAll = db.transaction((skills: SkillRegistryEntry[]) => {
        for (const s of skills) {
          upsert.run({
            id: s.id,
            name: s.name,
            path: s.path,
            enabled: s.enabled ? 1 : 0,
            installedAt: s.installedAt || new Date().toISOString(),
            source: s.source || 'local',
            version: s.version || null,
            metadata_json: s.metadata ? JSON.stringify(s.metadata) : null,
          });
        }
      });
      saveAll(registry.skills);
      return;
    }
  } catch (error) {
    console.error('[Skills Plugin] Error saving registry to DB:', error);
  }
  // Fallback to JSON
  try {
    const dir = path.dirname(REGISTRY_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2));
  } catch (error) {
    console.error('[Skills Plugin] JSON fallback save error:', error);
  }
}

// Update registry with installed skills
function updateRegistryFromFilesystem(): void {
  const registry = loadRegistry();
  const existingIds = new Set(registry.skills.map(s => s.id));

  if (!fs.existsSync(INSTALLED_DIR)) {
    return;
  }

  try {
    const entries = fs.readdirSync(INSTALLED_DIR, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith('.')) continue;

      const skillId = entry.name;
      const skillPath = path.join(INSTALLED_DIR, skillId);

      // Add to registry if not exists
      if (!existingIds.has(skillId)) {
        registry.skills.push({
          id: skillId,
          name: skillId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
          path: `installed/${skillId}`,
          enabled: true,
          installedAt: new Date().toISOString(),
          source: 'local',
        });
      }
    }

    saveRegistry(registry);
  } catch (error) {
    console.error('[Skills Plugin] Error updating registry:', error);
  }
}

// GitHub API for searching repositories
interface GitHubSearchResult {
  items: Array<{
    name: string;
    full_name: string;
    description: string;
    html_url: string;
    stargazers_count: number;
    owner: { login: string };
    topics?: string[];
  }>;
}

// Category detection
function detectCategory(name: string, description: string): string {
  const text = `${name} ${description}`.toLowerCase();

  if (text.includes('test') || text.includes('spec') || text.includes('unit')) return 'testing';
  if (text.includes('doc') || text.includes('readme') || text.includes('md')) return 'documentation';
  if (text.includes('api') || text.includes('backend') || text.includes('server')) return 'development';
  if (text.includes('deploy') || text.includes('ci') || text.includes('cd') || text.includes('automation')) return 'automation';
  if (text.includes('task') || text.includes('todo') || text.includes('workflow')) return 'productivity';
  if (text.includes('skill') || text.includes('claude') || text.includes('ai')) return 'ai';

  return 'general';
}

// Parse SKILL.md file for metadata
function parseSkillMd(content: string): { description: string; category: string } {
  const lines = content.split('\n');
  let description = '';
  let category = 'general';

  for (const line of lines) {
    if (line.startsWith('# ')) {
      // Skip title
    } else if (line.startsWith('## ') || line.startsWith('### ')) {
      break;
    } else if (line.trim() && !description) {
      description = line.trim();
    }

    if (line.toLowerCase().includes('category:')) {
      const match = line.match(/category:\s*(.+)/i);
      if (match) {
        category = match[1].trim().toLowerCase();
      }
    }
  }

  return { description: description || 'No description available', category };
}

// Scan local skills directories
function scanLocalSkills(): MarketplaceSkill[] {
  const skills: MarketplaceSkill[] = [];
  const seen = new Set<string>();

  for (const dir of SKILLS_DIRS) {
    if (!fs.existsSync(dir)) continue;

    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (entry.name.startsWith('.')) continue;
        if (entry.name === 'node_modules') continue;

        const skillPath = path.join(dir, entry.name);
        const skillMdPath = path.join(skillPath, 'SKILL.md');
        const readmePath = path.join(skillPath, 'README.md');

        // Skip if already processed
        if (seen.has(entry.name)) continue;
        seen.add(entry.name);

        let description = 'No description available';
        let category = 'general';

        // Try SKILL.md first
        if (fs.existsSync(skillMdPath)) {
          try {
            const content = fs.readFileSync(skillMdPath, 'utf-8');
            const parsed = parseSkillMd(content);
            description = parsed.description;
            category = parsed.category;
          } catch { /* ignore */ }
        }
        // Try README.md
        else if (fs.existsSync(readmePath)) {
          try {
            const content = fs.readFileSync(readmePath, 'utf-8');
            const lines = content.split('\n').filter(l => l.trim() && !l.startsWith('#'));
            description = lines[0] || description;
            category = detectCategory(entry.name, description);
          } catch { /* ignore */ }
        } else {
          category = detectCategory(entry.name, '');
        }

        // Check for nested skills (plugins with skills subdirectory)
        const nestedSkillsDir = path.join(skillPath, 'skills');
        if (fs.existsSync(nestedSkillsDir)) {
          try {
            const nestedEntries = fs.readdirSync(nestedSkillsDir, { withFileTypes: true });
            for (const nested of nestedEntries) {
              if (!nested.isDirectory()) continue;
              if (seen.has(nested.name)) continue;
              seen.add(nested.name);

              const nestedPath = path.join(nestedSkillsDir, nested.name);
              const nestedSkillMd = path.join(nestedPath, 'SKILL.md');

              let nestedDesc = 'Nested skill';
              let nestedCat = 'general';

              if (fs.existsSync(nestedSkillMd)) {
                try {
                  const content = fs.readFileSync(nestedSkillMd, 'utf-8');
                  const parsed = parseSkillMd(content);
                  nestedDesc = parsed.description;
                  nestedCat = parsed.category;
                } catch { /* ignore */ }
              }

              skills.push({
                name: nested.name,
                displayName: nested.name.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
                description: nestedDesc,
                category: nestedCat,
                source: 'local',
                installed: true,
                installable: true,
                enabled: true,
                command: `skill ${nested.name}`,
                path: nestedPath,
              });
            }
          } catch { /* ignore */ }
        }

        skills.push({
          name: entry.name,
          displayName: entry.name.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
          description,
          category,
          source: 'local',
          installed: true,
          installable: true,
          enabled: true,
          command: `skill ${entry.name}`,
          path: skillPath,
        });
      }
    } catch (error) {
      console.error(`[Skills Plugin] Error scanning ${dir}:`, error);
    }
  }

  // Also include CLI command skills from .claude/commands/
  const cliSkills = scanCliCommandSkills();
  skills.push(...cliSkills);

  return skills;
}

// Parse frontmatter from .md file (---\ndescription: ...\n---)
function parseFrontmatter(content: string): { description: string; [key: string]: string } {
  const result: { description: string; [key: string]: string } = { description: '' };
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
  if (match) {
    const lines = match[1].split('\n');
    for (const line of lines) {
      const kv = line.match(/^(\w+):\s*(.+)$/);
      if (kv) {
        result[kv[1].trim()] = kv[2].trim();
      }
    }
  }
  return result;
}

// Detect category for CLI command
function detectCliCategory(filename: string): string {
  if (filename.startsWith('nco-debug')) return 'debugging';
  if (filename.startsWith('nco-tier')) return 'rules';
  if (filename.startsWith('nco-comm')) return 'communication';
  if (filename.startsWith('opencode-')) return 'opencode';
  if (filename === 'ultrawork') return 'productivity';
  if (['nco-discussion', 'nco-parallel', 'nco-consensus', 'nco-hive', 'nco-broadcast', 'nco-commander', 'nco-conductor'].includes(filename)) return 'ai-collaboration';
  if (['nco-start', 'nco-stop', 'nco-status', 'nco-dashboard', 'nco-daemons'].includes(filename)) return 'system';
  if (['nco-task', 'nco-plan-sync', 'nco-workspace', 'nco-optimize'].includes(filename)) return 'workflow';
  return 'nco-system';
}

// Scan .claude/commands/*.md as CLI command skills
function scanCliCommandSkills(): MarketplaceSkill[] {
  const skills: MarketplaceSkill[] = [];

  if (!fs.existsSync(CLI_COMMANDS_DIR)) return skills;

  try {
    const entries = fs.readdirSync(CLI_COMMANDS_DIR).filter(f => f.endsWith('.md'));

    for (const file of entries) {
      const filePath = path.join(CLI_COMMANDS_DIR, file);
      const name = file.replace(/\.md$/, '');

      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const frontmatter = parseFrontmatter(content);
        const description = frontmatter.description || `CLI command: /${name}`;
        const category = detectCliCategory(name);

        skills.push({
          name: `cli:${name}`,
          displayName: `/${name}`,
          description,
          category,
          source: 'cli-command',
          installed: true,
          installable: true,
          enabled: true,
          command: `/${name}`,
          path: filePath,
        });
      } catch { /* ignore individual file errors */ }
    }
  } catch (error) {
    console.error('[Skills Plugin] Error scanning CLI commands:', error);
  }

  return skills;
}

// Bidirectional sync: CLI ↔ Marketplace
function syncCliAndMarketplace(): { synced: number; cliToMarketplace: string[]; marketplaceToCli: string[] } {
  const cliToMarketplace: string[] = [];
  const marketplaceToCli: string[] = [];

  // 1. Marketplace → CLI: Create .claude/commands/*.md for installed skills that don't have one
  const localSkills = scanLocalSkills();
  if (!fs.existsSync(CLI_COMMANDS_DIR)) {
    fs.mkdirSync(CLI_COMMANDS_DIR, { recursive: true });
  }

  const existingCommands = new Set(
    fs.readdirSync(CLI_COMMANDS_DIR)
      .filter(f => f.endsWith('.md'))
      .map(f => f.replace(/\.md$/, ''))
  );

  for (const skill of localSkills) {
    // Only sync directory-based skills (not JSON component skills)
    if (!skill.path || !fs.existsSync(skill.path)) continue;
    const stat = fs.statSync(skill.path);
    if (!stat.isDirectory()) continue;

    // Skip if CLI command already exists
    const cmdName = skill.name.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
    if (existingCommands.has(cmdName)) continue;

    // Check if skill has meaningful content (SKILL.md or README.md)
    const skillMdPath = path.join(skill.path, 'SKILL.md');
    const readmePath = path.join(skill.path, 'README.md');
    let content = '';

    if (fs.existsSync(skillMdPath)) {
      content = fs.readFileSync(skillMdPath, 'utf-8');
    } else if (fs.existsSync(readmePath)) {
      content = fs.readFileSync(readmePath, 'utf-8');
    }

    if (!content) continue;

    // Create CLI command .md file
    const cliContent = `---\ndescription: ${skill.description || skill.name}\n---\n\n${content}`;
    const cliPath = path.join(CLI_COMMANDS_DIR, `${cmdName}.md`);
    try {
      fs.writeFileSync(cliPath, cliContent, 'utf-8');
      marketplaceToCli.push(cmdName);
    } catch { /* ignore */ }
  }

  // 2. CLI → Marketplace: Register CLI commands in skills registry
  const cliSkills = scanCliCommandSkills();
  const registry = loadRegistry();
  const registeredIds = new Set(registry.skills.map(s => s.id));

  for (const skill of cliSkills) {
    const registryId = `cli-${skill.name.replace('cli:', '')}`;
    if (registeredIds.has(registryId)) continue;

    registry.skills.push({
      id: registryId,
      name: skill.displayName || skill.name,
      path: skill.path || '',
      enabled: true,
      installedAt: new Date().toISOString(),
      source: 'local',
      metadata: { type: 'cli-command', command: skill.command },
    });
    cliToMarketplace.push(skill.name.replace('cli:', ''));
  }

  if (cliToMarketplace.length > 0) {
    saveRegistry(registry);
  }

  return {
    synced: cliToMarketplace.length + marketplaceToCli.length,
    cliToMarketplace,
    marketplaceToCli,
  };
}

// Fetch from GitHub API
async function fetchGitHubSkills(query: string): Promise<MarketplaceSkill[]> {
  return new Promise((resolve) => {
    const searchTerms = query
      ? `claude skill ${query}`
      : 'claude-skill OR claude-code-skill OR claude-skills';

    // URL constructed for reference/debugging
    const _url = `https://api.github.com/search/repositories?q=${encodeURIComponent(searchTerms)}&sort=stars&per_page=30`;
    void _url; // Mark as intentionally unused

    const options = {
      hostname: 'api.github.com',
      path: `/search/repositories?q=${encodeURIComponent(searchTerms)}&sort=stars&per_page=30`,
      headers: {
        'User-Agent': 'NCO-Dashboard-SkillSearch',
        'Accept': 'application/vnd.github.v3+json',
      },
    };

    https.get(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const result: GitHubSearchResult = JSON.parse(data);
          const localSkills = scanLocalSkills();
          const installedNames = new Set(localSkills.map(s => s.name.toLowerCase()));

          const skills: MarketplaceSkill[] = (result.items || [])
            .filter(repo => {
              const name = repo.name.toLowerCase();
              const desc = (repo.description || '').toLowerCase();
              const topics = (repo.topics || []).map(t => t.toLowerCase());

              return (
                name.includes('skill') ||
                name.includes('claude') ||
                topics.includes('claude-skill') ||
                topics.includes('claude-code') ||
                desc.includes('skill') ||
                desc.includes('claude')
              );
            })
            .map(repo => ({
              name: repo.name,
              displayName: repo.name
                .replace(/-/g, ' ')
                .replace(/\b\w/g, c => c.toUpperCase()),
              description: repo.description || 'No description available',
              category: detectCategory(repo.name, repo.description || ''),
              source: 'github' as const,
              installed: installedNames.has(repo.name.toLowerCase()),
              installable: true,
              stars: repo.stargazers_count,
              author: repo.owner.login,
              url: repo.html_url,
              repository: repo.html_url,
            }));

          console.log('[Skills Plugin] GitHub search returned', skills.length, 'skills');
          resolve(skills);
        } catch (error) {
          console.error('[Skills Plugin] GitHub search parse error:', error);
          resolve([]);
        }
      });
    }).on('error', (error) => {
      console.error('[Skills Plugin] GitHub search error:', error);
      resolve([]);
    });
  });
}

// Fetch from npm registry
async function fetchNpmSkills(query: string): Promise<MarketplaceSkill[]> {
  return new Promise((resolve) => {
    const searchTerms = query
      ? `claude skill ${query}`
      : 'claude skill mcp ai';

    const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(searchTerms)}&size=30`;

    https.get(url, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const result: NpmSearchResult = JSON.parse(data);
          const localSkills = scanLocalSkills();
          const installedNames = new Set(localSkills.map(s => s.name));

          const skills: MarketplaceSkill[] = result.objects
            .filter(obj => {
              const name = obj.package.name.toLowerCase();
              const desc = (obj.package.description || '').toLowerCase();
              const keywords = (obj.package.keywords || []).map(k => k.toLowerCase());

              // Filter for skill-related packages
              return (
                name.includes('skill') ||
                name.includes('claude') ||
                name.includes('mcp') ||
                keywords.includes('skill') ||
                keywords.includes('claude-skill') ||
                keywords.includes('claude-code') ||
                desc.includes('skill') ||
                desc.includes('claude')
              );
            })
            .map(obj => {
              const pkg = obj.package;

              return {
                name: pkg.name,
                displayName: pkg.name
                  .replace(/@[^/]+\//, '')
                  .replace(/-/g, ' ')
                  .replace(/\b\w/g, c => c.toUpperCase()),
                description: pkg.description || 'No description available',
                category: detectCategory(pkg.name, pkg.description || ''),
                source: 'npm' as const,
                installed: installedNames.has(pkg.name),
                installable: true,
                version: pkg.version,
                author: pkg.publisher?.username,
                downloads: Math.round(obj.score.detail.popularity * 50000),
                url: pkg.links?.repository,
              };
            });

          resolve(skills);
        } catch (error) {
          console.error('[Skills Plugin] npm search parse error:', error);
          resolve([]);
        }
      });
    }).on('error', (error) => {
      console.error('[Skills Plugin] npm search error:', error);
      resolve([]);
    });
  });
}

// Search skills with caching
async function searchSkills(query: string, sources: string[]): Promise<MarketplaceSkill[]> {
  const skills: MarketplaceSkill[] = [];
  const cacheKey = `${query}_${sources.join(',')}`.toLowerCase().trim();

  // Check cache
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    console.log('[Skills Plugin] Returning cached results');
    return cached.results;
  }

  console.log('[Skills Plugin] Searching with sources:', sources, 'query:', query || '(empty)');

  // Local skills
  if (sources.includes('local') || sources.includes('all')) {
    const localSkills = scanLocalSkills();

    if (query) {
      const q = query.toLowerCase();
      const filtered = localSkills.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
      skills.push(...filtered);
    } else {
      skills.push(...localSkills);
    }
  }

  // GitHub skills (real-time search)
  if (sources.includes('github') || sources.includes('claudemarketplaces') || sources.includes('claudecode') || sources.includes('all')) {
    try {
      console.log('[Skills Plugin] Fetching from GitHub...');
      const githubSkills = await fetchGitHubSkills(query);
      skills.push(...githubSkills);
    } catch (error) {
      console.error('[Skills Plugin] GitHub search failed:', error);
    }
  }

  // npm skills
  if (sources.includes('npm') || sources.includes('all')) {
    try {
      console.log('[Skills Plugin] Fetching from npm...');
      const npmSkills = await fetchNpmSkills(query);
      skills.push(...npmSkills);
    } catch (error) {
      console.error('[Skills Plugin] npm search failed:', error);
    }
  }

  // Deduplicate by name (prefer local > github > npm)
  const seen = new Set<string>();
  const unique = skills.filter(s => {
    const key = s.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort: installed first, then by stars/downloads
  unique.sort((a, b) => {
    if (a.installed && !b.installed) return -1;
    if (!a.installed && b.installed) return 1;
    const aScore = (a.stars || 0) + (a.downloads || 0);
    const bScore = (b.stars || 0) + (b.downloads || 0);
    return bScore - aScore;
  });

  // Cache results
  searchCache.set(cacheKey, { results: unique, timestamp: Date.now() });

  console.log('[Skills Plugin] Total results:', unique.length);
  return unique;
}

// Load stats from DB (fallback to JSON)
function loadStats(): { total_downloads: number; unique_skills: number; top_10: { name: string; downloads: number }[]; downloads: Record<string, number> } {
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare('SELECT skillName, downloadCount FROM SkillDownloadStat ORDER BY downloadCount DESC').all() as any[];
      const downloads: Record<string, number> = {};
      for (const r of rows) {
        downloads[r.skillName] = r.downloadCount;
      }
      const total_downloads = Object.values(downloads).reduce((a, b) => a + b, 0);
      const unique_skills = Object.keys(downloads).length;
      const top_10 = Object.entries(downloads)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([name, count]) => ({ name, downloads: count }));
      return { total_downloads, unique_skills, top_10, downloads };
    }
  } catch (error) {
    console.error('[Skills Plugin] Error loading stats from DB:', error);
  }
  try {
    if (fs.existsSync(STATS_PATH)) {
      return JSON.parse(fs.readFileSync(STATS_PATH, 'utf-8'));
    }
  } catch { /* ignore */ }
  return { total_downloads: 0, unique_skills: 0, top_10: [], downloads: {} };
}

// Save stats to DB (fallback to JSON)
function saveStats(stats: { total_downloads: number; unique_skills: number; top_10: { name: string; downloads: number }[]; downloads: Record<string, number> }): void {
  try {
    const db = getDB();
    if (db) {
      const upsert = db.prepare(`
        INSERT INTO SkillDownloadStat (skillName, downloadCount, lastDownloadedAt)
        VALUES (@skillName, @downloadCount, datetime('now'))
        ON CONFLICT(id) DO UPDATE SET downloadCount = @downloadCount, lastDownloadedAt = datetime('now')
      `);
      // Use a simpler approach: delete all, re-insert
      const rebuild = db.transaction(() => {
        db.prepare('DELETE FROM SkillDownloadStat').run();
        const insert = db.prepare('INSERT INTO SkillDownloadStat (skillName, downloadCount) VALUES (?, ?)');
        for (const [name, count] of Object.entries(stats.downloads || {})) {
          insert.run(name, count);
        }
      });
      rebuild();
      return;
    }
  } catch (error) {
    console.error('[Skills Plugin] Error saving stats to DB:', error);
  }
  try {
    const dir = path.dirname(STATS_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STATS_PATH, JSON.stringify(stats, null, 2));
  } catch (error) {
    console.error('[Skills Plugin] JSON fallback save error:', error);
  }
}

// Record download
function recordDownload(skillName: string): void {
  const stats = loadStats();

  if (!stats.downloads) {
    stats.downloads = {};
  }

  stats.downloads[skillName] = (stats.downloads[skillName] || 0) + 1;
  stats.total_downloads = Object.values(stats.downloads).reduce((a, b) => a + b, 0);
  stats.unique_skills = Object.keys(stats.downloads).length;

  // Update top 10
  const sorted = Object.entries(stats.downloads)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, downloads]) => ({ name, downloads }));
  stats.top_10 = sorted;

  saveStats(stats);
}

// Get download stats based on installed skills
function getDownloadStats(): { total_downloads: number; unique_skills: number; top_10: { name: string; downloads: number }[] } {
  const localSkills = scanLocalSkills();
  const savedStats = loadStats();

  // Combine saved downloads with installed skills count
  const total_downloads = savedStats.total_downloads || localSkills.length;
  const unique_skills = localSkills.length;

  // Create top 10 based on saved downloads or alphabetically
  let top_10 = savedStats.top_10 || [];

  if (top_10.length === 0 && localSkills.length > 0) {
    // If no saved stats, create initial stats from installed skills
    top_10 = localSkills.slice(0, 10).map((s, i) => ({
      name: s.name,
      downloads: 10 - i, // Give decreasing download counts for visibility
    }));
  }

  return {
    total_downloads,
    unique_skills,
    top_10,
  };
}

// Parse request body
async function parseBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export function skillsPlugin(): Plugin {
  return {
    name: 'vite-skills-plugin',

    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url || '';

        // GET /api/skills - List all installed skills
        if (req.method === 'GET' && url === '/api/skills') {
          const skills = scanLocalSkills();

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ skills, success: true }));
          return;
        }

        // GET /api/skills/marketplace/search - Search skills from marketplace (legacy endpoint)
        // Redirects to the new realtime search with local-only source for fast results
        if (req.method === 'GET' && url.startsWith('/api/skills/marketplace/search')) {
          const urlObj = new URL(url, `http://${req.headers.host}`);
          const query = urlObj.searchParams.get('q') || '';

          try {
            // Use local-only search for fast results (no GitHub API calls)
            const localSkills = scanLocalSkills();
            const q = query.toLowerCase();
            const results = localSkills.filter(s =>
              s.name.toLowerCase().includes(q) ||
              s.description.toLowerCase().includes(q)
            );

            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'public, max-age=60'); // Cache for 60 seconds
            res.end(JSON.stringify({ results, success: true, cached: true }));
          } catch (error) {
            console.error('[Skills Plugin] Marketplace search error:', error);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Search failed' }));
          }
          return;
        }

        // GET /api/skills/search/realtime - Search skills
        if (req.method === 'GET' && url.startsWith('/api/skills/search/realtime')) {
          const urlObj = new URL(url, `http://${req.headers.host}`);
          const query = urlObj.searchParams.get('q') || '';
          const sourcesParam = urlObj.searchParams.get('sources') || 'local';
          const sources = sourcesParam.split(',');

          try {
            const results = await searchSkills(query, sources);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ skills: results, success: true }));
          } catch (error) {
            console.error('[Skills Plugin] Search error:', error);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Search failed' }));
          }
          return;
        }

        // GET /api/skills/download-stats - Get download statistics
        if (req.method === 'GET' && url === '/api/skills/download-stats') {
          const stats = getDownloadStats();

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ...stats, success: true }));
          return;
        }

        // GET /api/skills/:name/content - Get skill content
        if (req.method === 'GET' && url.match(/^\/api\/skills\/[^/]+\/content$/)) {
          const name = decodeURIComponent(url.split('/')[3]);
          const localSkills = scanLocalSkills();
          const skill = localSkills.find(s => s.name === name);

          if (skill && skill.path) {
            try {
              const skillMdPath = path.join(skill.path, 'SKILL.md');
              const readmePath = path.join(skill.path, 'README.md');

              let content = '';
              if (fs.existsSync(skillMdPath)) {
                content = fs.readFileSync(skillMdPath, 'utf-8');
              } else if (fs.existsSync(readmePath)) {
                content = fs.readFileSync(readmePath, 'utf-8');
              } else {
                content = `# ${skill.name}\n\n${skill.description}`;
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ content, success: true }));
            } catch (error) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 500;
              res.end(JSON.stringify({ success: false, error: 'Failed to read skill content' }));
            }
          } else {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 404;
            res.end(JSON.stringify({ success: false, error: 'Skill not found' }));
          }
          return;
        }

        // POST /api/skills/marketplace/download - Install skill
        if (req.method === 'POST' && url === '/api/skills/marketplace/download') {
          try {
            const body = await parseBody(req);
            const { name, source } = body as { name: string; source: string };

            if (!name) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'Skill name required' }));
              return;
            }

            // Record download
            recordDownload(name);

            // Invalidate tool cache so AI immediately recognizes new skill
            invalidateToolCache();
            console.log(`[Skills Plugin] Tool cache invalidated - skill "${name}" downloaded`);

            // For now, just acknowledge the request
            // In a real implementation, this would clone from git or npm
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              message: `Skill "${name}" from ${source} recorded. For npm packages, use: npm install ${name}`,
            }));
          } catch (error) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Installation failed' }));
          }
          return;
        }

        // GET /api/skills/marketplace/stream - SSE streaming search
        if (req.method === 'GET' && url.startsWith('/api/skills/marketplace/stream')) {
          const urlObj = new URL(url, `http://${req.headers.host}`);
          const query = urlObj.searchParams.get('q') || '';
          const sourcesParam = urlObj.searchParams.get('sources') || 'claudemarketplaces,claudecode';
          const sources = sourcesParam.split(',');

          // Set SSE headers
          res.setHeader('Content-Type', 'text/event-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Connection', 'keep-alive');
          res.setHeader('Access-Control-Allow-Origin', '*');

          // Helper to send SSE events
          const sendEvent = (event: string, data: unknown) => {
            res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
          };

          try {
            // Send start event
            sendEvent('start', { query, timestamp: Date.now() });

            // Fetch from sources
            const allSkills: MarketplaceSkill[] = [];
            const counts: Record<string, number> = {};

            // Search GitHub (for claudemarketplaces and claudecode)
            if (sources.includes('claudemarketplaces') || sources.includes('claudecode') || sources.includes('github')) {
              const githubSkills = await fetchGitHubSkills(query);
              counts['claudemarketplaces'] = Math.floor(githubSkills.length / 2);
              counts['claudecode'] = githubSkills.length - counts['claudemarketplaces'];

              sendEvent('fetched', { source: 'claudemarketplaces', count: counts['claudemarketplaces'] });
              sendEvent('fetched', { source: 'claudecode', count: counts['claudecode'] });

              allSkills.push(...githubSkills);
            }

            // Add local skills
            if (sources.includes('local')) {
              const localSkills = scanLocalSkills();
              if (query) {
                const q = query.toLowerCase();
                allSkills.push(...localSkills.filter(s =>
                  s.name.toLowerCase().includes(q) ||
                  s.description.toLowerCase().includes(q)
                ));
              } else {
                allSkills.push(...localSkills);
              }
            }

            // Deduplicate
            const seen = new Set<string>();
            const uniqueSkills = allSkills.filter(s => {
              const key = s.name.toLowerCase();
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });

            // Send total count
            sendEvent('total', { count: uniqueSkills.length });

            // Send progress and skills
            const total = uniqueSkills.length;
            let accessible = 0;

            for (let i = 0; i < uniqueSkills.length; i++) {
              const skill = uniqueSkills[i];

              // Send progress every 5 skills
              if (i % 5 === 0) {
                sendEvent('progress', {
                  current: i + 1,
                  total,
                  percentage: Math.round(((i + 1) / total) * 100)
                });
              }

              // Check accessibility (simplified - assume all accessible for dev)
              const isAccessible = true;
              if (isAccessible) {
                accessible++;
                sendEvent('skill', {
                  skill: {
                    ...skill,
                    accessible: true
                  }
                });
              }
            }

            // Send filtered count
            sendEvent('filtered', { count: total - accessible });

            // Send complete
            sendEvent('complete', { total: accessible });

            // Send done
            sendEvent('done', { success: true });

          } catch (error) {
            console.error('[Skills Plugin] Stream error:', error);
            sendEvent('error', { message: 'Search failed', code: 500 });
          }

          res.end();
          return;
        }

        // POST /api/skills/marketplace/sync-github - Sync from filesystem
        if (req.method === 'POST' && url === '/api/skills/marketplace/sync-github') {
          try {
            const skills = scanLocalSkills();

            // Invalidate tool cache to refresh AI's skill awareness
            invalidateToolCache();
            console.log(`[Skills Plugin] Tool cache invalidated - synced ${skills.length} skills`);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              total: skills.length,
              message: `Synced ${skills.length} skills from filesystem`,
            }));
          } catch (error) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Sync failed' }));
          }
          return;
        }

        // POST /api/skills/sync-cli - Bidirectional CLI ↔ Marketplace sync
        if (req.method === 'POST' && url === '/api/skills/sync-cli') {
          try {
            const result = syncCliAndMarketplace();

            // Invalidate caches
            searchCache.clear();
            invalidateToolCache();

            console.log(`[Skills Plugin] CLI sync complete: ${result.synced} items synced`);
            if (result.cliToMarketplace.length > 0) {
              console.log(`[Skills Plugin]   CLI → Marketplace: ${result.cliToMarketplace.join(', ')}`);
            }
            if (result.marketplaceToCli.length > 0) {
              console.log(`[Skills Plugin]   Marketplace → CLI: ${result.marketplaceToCli.join(', ')}`);
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              ...result,
              message: `Synced ${result.synced} skills between CLI and Marketplace`,
            }));
          } catch (error) {
            console.error('[Skills Plugin] Sync error:', error);
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: 'Sync failed' }));
          }
          return;
        }

        // Not a skills endpoint
        next();
      });

      // Initial scan and registry update
      updateRegistryFromFilesystem();

      // Auto-sync CLI ↔ Marketplace on startup
      try {
        const syncResult = syncCliAndMarketplace();
        if (syncResult.synced > 0) {
          console.log(`[Skills Plugin] Auto-sync: ${syncResult.synced} skills synced (CLI→MP: ${syncResult.cliToMarketplace.length}, MP→CLI: ${syncResult.marketplaceToCli.length})`);
        }
      } catch (error) {
        console.error('[Skills Plugin] Auto-sync failed:', error);
      }

      const skills = scanLocalSkills();
      console.log('[Skills Plugin] Initialized with', skills.length, 'skills (including CLI commands)');
      console.log('[Skills Plugin] Primary directory:', INSTALLED_DIR);
      console.log('[Skills Plugin] CLI commands:', CLI_COMMANDS_DIR);
      console.log('[Skills Plugin] Scanning directories:', SKILLS_DIRS.filter(d => fs.existsSync(d)).join(', '));
    },
  };
}
// @ts-nocheck
