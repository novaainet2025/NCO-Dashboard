import { FileSystemTree, FileTreeNode } from './webcontainer-hooks';
import { vibeLogger } from '../logger';

export async function buildFileTree(instance: any, path: string, depth = 0): Promise<FileTreeNode[]> {
  if (depth > 5) return [];
  try {
    const entries = await instance.fs.readdir(path);
    const nodes: FileTreeNode[] = [];
    for (const entry of entries) {
      if (entry === 'node_modules' || entry.startsWith('.')) continue;
      const fullPath = path === '.' ? entry : `${path}/${entry}`;
      try {
        await instance.fs.readdir(fullPath);
        nodes.push({ path: fullPath, name: entry, type: 'directory', children: await buildFileTree(instance, fullPath, depth + 1) });
      } catch {
        nodes.push({ path: fullPath, name: entry, type: 'file', language: getLanguageFromPath(entry) });
      }
    }
    return nodes.sort((a, b) => a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'directory' ? -1 : 1);
  } catch { return []; }
}

export function getLanguageFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescriptreact', js: 'javascript', jsx: 'javascriptreact',
    json: 'json', html: 'html', css: 'css', scss: 'scss', md: 'markdown'
  };
  return map[ext] || 'plaintext';
}

export function flattenFileTree(tree: any, basePath = ''): Record<string, string> {
  const files: Record<string, string> = {};
  for (const [name, node] of Object.entries(tree)) {
    const p = basePath ? `${basePath}/${name}` : name;
    if ('file' in (node as any)) files[p] = (node as any).file.contents;
    else if ('directory' in (node as any)) Object.assign(files, flattenFileTree((node as any).directory, p));
  }
  return files;
}

export function buildFileTreeFromFiles(files: Record<string, string>): FileSystemTree {
  const root: any = {};
  for (const [path, contents] of Object.entries(files)) {
    const parts = path.split('/');
    let curr = root;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (i === parts.length - 1) curr[p] = { file: { contents } };
      else { if (!curr[p]) curr[p] = { directory: {} }; curr = curr[p].directory; }
    }
  }
  return root;
}

export function selectPreferredFile(paths: string[]) {
  const pref = ['.tsx', '.ts', '.jsx', '.js', '.html'];
  for (const e of pref) { const m = paths.find(p => p.endsWith(e)); if (m) return m; }
  return paths[0] || null;
}

// ============================================================================
// SQLite API-based Project Storage (Primary - shared across all browsers)
// ============================================================================

export interface VibeProjectSummary {
  id: string;
  name: string;
  description?: string;
  framework?: string;
  createdAt: number;
  lastModified: number;
}

export interface VibeProjectFull extends VibeProjectSummary {
  files: Record<string, string>;
  settings: {
    packageManager?: 'npm' | 'pnpm' | 'yarn';
    autoSave?: boolean;
    autoFormat?: boolean;
    livePreview?: boolean;
    aiAssist?: boolean;
  };
}

/** List all projects from SQLite (shared across browsers) */
export async function listProjects(): Promise<VibeProjectSummary[]> {
  try {
    const res = await fetch('/api/vibe-projects');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.projects || [];
  } catch (error) {
    vibeLogger.error('[VibeProjects] Failed to list projects:', error);
    // Fallback to localStorage for backward compatibility
    // Map local projects to include createdAt (use lastModified as fallback)
    return listLocalProjects().map(p => ({
      id: p.id,
      name: p.name,
      description: undefined,
      framework: p.framework,
      createdAt: p.lastModified, // Use lastModified as createdAt for legacy data
      lastModified: p.lastModified,
    }));
  }
}

/** Get a single project with all files from SQLite */
export async function loadProject(id: string): Promise<VibeProjectFull | null> {
  try {
    const res = await fetch(`/api/vibe-projects/${id}`);
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    return data.project || null;
  } catch (error) {
    vibeLogger.error('[VibeProjects] Failed to load project:', error);
    // Fallback to localStorage
    const local = loadLocalProjectSnapshot(id);
    if (local) {
      return {
        id: local.id,
        name: local.name,
        description: '',
        framework: local.framework || 'react',
        files: local.files || {},
        settings: {},
        createdAt: local.lastModified,
        lastModified: local.lastModified,
      };
    }
    return null;
  }
}

/** Save a new project to SQLite */
export async function saveProject(project: {
  id: string;
  name: string;
  description?: string;
  framework?: string;
  files?: Record<string, string>;
  settings?: any;
}): Promise<boolean> {
  try {
    const res = await fetch('/api/vibe-projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(project),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return true;
  } catch (error) {
    vibeLogger.error('[VibeProjects] Failed to save project:', error);
    // Fallback to localStorage
    saveLocalProjectSnapshot(project, project.files || {});
    return true;
  }
}

/** Update an existing project in SQLite */
export async function updateProject(id: string, updates: Partial<{
  name: string;
  description: string;
  framework: string;
  files: Record<string, string>;
  settings: any;
}>): Promise<boolean> {
  try {
    const res = await fetch(`/api/vibe-projects/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return true;
  } catch (error) {
    vibeLogger.error('[VibeProjects] Failed to update project:', error);
    return false;
  }
}

/** Update a single file in project */
export async function updateProjectFile(id: string, path: string, content: string | null): Promise<boolean> {
  try {
    const res = await fetch(`/api/vibe-projects/${id}/file`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, content }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return true;
  } catch (error) {
    vibeLogger.error('[VibeProjects] Failed to update file:', error);
    return false;
  }
}

/** Delete a project from SQLite */
export async function deleteProject(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/vibe-projects/${id}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
    // Also remove from localStorage
    removeLocalProjectSnapshot(id);
    return true;
  } catch (error) {
    vibeLogger.error('[VibeProjects] Failed to delete project:', error);
    removeLocalProjectSnapshot(id);
    return true;
  }
}

/** Migrate localStorage projects to SQLite (run once) */
export async function migrateLocalStorageToSQLite(): Promise<{ migrated: number; skipped: number }> {
  const localProjects = listLocalProjects();
  if (localProjects.length === 0) {
    return { migrated: 0, skipped: 0 };
  }

  // Load full project data from localStorage
  const projectsToMigrate = localProjects.map(p => {
    const snapshot = loadLocalProjectSnapshot(p.id);
    return {
      id: p.id,
      name: p.name,
      framework: p.framework || 'react',
      files: snapshot?.files || {},
      lastModified: p.lastModified,
      createdAt: p.lastModified,
    };
  });

  try {
    const res = await fetch('/api/vibe-projects/migrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projects: projectsToMigrate }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = await res.json();

    // Mark migration as done
    localStorage.setItem('vibe-projects-migrated', 'true');

    vibeLogger.debug(`[VibeProjects] Migration complete: ${result.migrated} migrated, ${result.skipped} skipped`);
    return result;
  } catch (error) {
    vibeLogger.error('[VibeProjects] Migration failed:', error);
    return { migrated: 0, skipped: localProjects.length };
  }
}

/** Check if migration is needed */
export function needsMigration(): boolean {
  if (typeof window === 'undefined') return false;
  if (localStorage.getItem('vibe-projects-migrated') === 'true') return false;
  return listLocalProjects().length > 0;
}

// ============================================================================
// Legacy localStorage Functions (kept for backward compatibility)
// ============================================================================

const LOCAL_PROJECT_PREFIX = 'vibe-local-project:';

/** List all saved local projects (localStorage - legacy) */
export function listLocalProjects(): Array<{ id: string; name: string; framework?: string; lastModified: number }> {
  if (typeof window === 'undefined') return [];
  const projects: Array<{ id: string; name: string; framework?: string; lastModified: number }> = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(LOCAL_PROJECT_PREFIX)) {
      try {
        const data = JSON.parse(localStorage.getItem(key) || '');
        if (data && data.id && data.name) {
          projects.push({
            id: data.id,
            name: data.name,
            framework: data.framework,
            lastModified: data.lastModified || 0
          });
        }
      } catch {
        // Skip invalid entries
      }
    }
  }
  return projects.sort((a, b) => b.lastModified - a.lastModified);
}

export function loadLocalProjectSnapshot(id: string) {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem(`${LOCAL_PROJECT_PREFIX}${id}`) || '') as any; } catch { return null; }
}

export function saveLocalProjectSnapshot(project: any, files: any) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(`${LOCAL_PROJECT_PREFIX}${project.id}`, JSON.stringify({ id: project.id, name: project.name, framework: project.framework, files, lastModified: Date.now() }));
}

export function removeLocalProjectSnapshot(id: string) {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(`${LOCAL_PROJECT_PREFIX}${id}`);
}

export function updateLocalProjectSnapshotFile(project: any, path: string, content: string) {
  if (typeof window === 'undefined') return;
  const s = loadLocalProjectSnapshot(project.id) || { id: project.id, name: project.name, framework: project.framework, files: {}, lastModified: Date.now() };
  s.files[path] = content; s.lastModified = Date.now();
  localStorage.setItem(`${LOCAL_PROJECT_PREFIX}${project.id}`, JSON.stringify(s));
}

export function removeLocalProjectSnapshotFile(project: any, path: string) {
  if (typeof window === 'undefined') return;
  const s = loadLocalProjectSnapshot(project.id); if (!s) return;
  delete s.files[path]; s.lastModified = Date.now();
  localStorage.setItem(`${LOCAL_PROJECT_PREFIX}${project.id}`, JSON.stringify(s));
}

export function renameLocalProjectSnapshotFile(project: any, oldPath: string, newPath: string) {
  if (typeof window === 'undefined') return;
  const s = loadLocalProjectSnapshot(project.id); if (!s) return;
  if (s.files[oldPath] !== undefined) {
    s.files[newPath] = s.files[oldPath];
    delete s.files[oldPath];
    s.lastModified = Date.now();
    localStorage.setItem(`${LOCAL_PROJECT_PREFIX}${project.id}`, JSON.stringify(s));
  }
}
