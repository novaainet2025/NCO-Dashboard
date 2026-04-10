import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';

interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  modifiedAt?: string;
  children?: FileNode[];
}

interface WorkspaceConfig {
  name: string;
  path: string;
  description?: string;
  createdAt: string;
  isDefault?: boolean;
}

// Workspace config file path
const WORKSPACE_CONFIG_PATH = '/mnt/d/NCO-Dashboard/.nco-workspace/workspaces.json';

// Default workspaces
const DEFAULT_WORKSPACES: WorkspaceConfig[] = [
  { name: 'NCO-Dashboard', path: '/mnt/d/NCO-Dashboard', description: 'NCO Dashboard Project', createdAt: new Date().toISOString(), isDefault: true },
  { name: 'ipc-redis', path: '/mnt/d/ipc-redis', description: 'IPC Redis Project', createdAt: new Date().toISOString(), isDefault: true },
];

// Load workspaces from config file
function loadWorkspaces(): WorkspaceConfig[] {
  try {
    if (fs.existsSync(WORKSPACE_CONFIG_PATH)) {
      const data = fs.readFileSync(WORKSPACE_CONFIG_PATH, 'utf-8');
      const parsed = JSON.parse(data);
      // Support both array format and { workspaces: [...] } format
      if (Array.isArray(parsed)) {
        return parsed;
      } else if (parsed.workspaces && Array.isArray(parsed.workspaces)) {
        return parsed.workspaces;
      }
    }
  } catch (err) {
    console.error('[FileApiPlugin] Error loading workspaces:', err);
  }
  return [...DEFAULT_WORKSPACES];
}

// Save workspaces to config file
function saveWorkspaces(workspaces: WorkspaceConfig[]): boolean {
  try {
    const dir = path.dirname(WORKSPACE_CONFIG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(WORKSPACE_CONFIG_PATH, JSON.stringify(workspaces, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('[FileApiPlugin] Error saving workspaces:', err);
    return false;
  }
}

// Get allowed workspaces as Record
function getAllowedWorkspaces(): Record<string, string> {
  const workspaces = loadWorkspaces();
  const result: Record<string, string> = {};
  workspaces.forEach(ws => {
    result[ws.name] = ws.path;
  });
  return result;
}

// Note: ALLOWED_WORKSPACES is no longer cached - use getAllowedWorkspaces() directly
// to support dynamically registered workspaces

// Directories to exclude from file tree (can be toggled with showExcluded)
const EXCLUDED_DIRS = new Set([
  '.git',
  '.vite',
  'dist',
  '.next',
  '__pycache__',
  '.cache',
  'coverage',
  '.turbo',
]);

// Large directories that should NEVER be recursively scanned (too slow)
// These are shown as folders but not expanded in file tree
const LARGE_DIRS = new Set([
  'node_modules',
  '.git',
  'test-results',      // Playwright test results
  'playwright-report', // Playwright reports
  '.nco-workspace',    // NCO workspace (can have large logs)
  'build',             // Build outputs
  'out',               // Output directories
  'temp-ing',          // Temp screenshot directory
  'logs',              // Log files
  'tests',             // Test files (large E2E test suites)
  '.nco-rules',        // NCO rules documentation
  'archive',           // Archive folders
  'plugins',           // Vite plugins (moved from root)
  'downloads',         // Downloaded files (13,000+ files!)
  'db',                // Database files
]);

// Sub-projects that should be shown as collapsed folders (not recursively scanned)
// These are separate projects within the workspace that can be opened separately
const SUB_PROJECTS = new Set([
  'ai-freelancer-landing',
]);

// Security: Validate path is within allowed workspace
function validatePath(workspace: string, relativePath: string): string | null {
  const workspaces = getAllowedWorkspaces();
  const workspacePath = workspaces[workspace];
  if (!workspacePath) return null;

  const fullPath = path.join(workspacePath, relativePath);
  const resolved = path.resolve(fullPath);

  // Prevent path traversal
  if (!resolved.startsWith(workspacePath)) {
    return null;
  }

  return resolved;
}

// File tree options
interface FileTreeOptions {
  showHidden?: boolean;
  showExcluded?: boolean;
  maxDepth?: number;
}

// Build file tree recursively
function buildFileTree(
  dirPath: string,
  relativePath: string = '',
  depth: number = 0,
  options: FileTreeOptions = {}
): FileNode | null {
  const { showHidden = false, showExcluded = false, maxDepth = 10 } = options;

  if (depth > maxDepth) return null;

  try {
    const stats = fs.statSync(dirPath);
    const name = path.basename(dirPath) || relativePath;

    if (stats.isFile()) {
      return {
        name,
        path: relativePath,
        type: 'file',
        size: stats.size,
        modifiedAt: stats.mtime.toISOString(),
      };
    }

    if (stats.isDirectory()) {
      // Skip excluded directories unless showExcluded is true
      if (!showExcluded && EXCLUDED_DIRS.has(name) && depth > 0) return null;

      // For large directories (like node_modules), show as folder but don't recurse
      // Also handle sub-projects the same way to improve performance
      if ((LARGE_DIRS.has(name) || SUB_PROJECTS.has(name)) && depth > 0) {
        return {
          name,
          path: relativePath,
          type: 'directory',
          children: [], // Empty children to indicate it's a folder but not expanded
        };
      }

      const children: FileNode[] = [];
      const entries = fs.readdirSync(dirPath);

      for (const entry of entries) {
        // Skip hidden files unless showHidden is true
        // Always include .env files for awareness
        if (!showHidden && entry.startsWith('.') && !entry.startsWith('.env')) continue;

        const childPath = path.join(dirPath, entry);
        const childRelative = relativePath ? `${relativePath}/${entry}` : entry;
        const child = buildFileTree(childPath, childRelative, depth + 1, options);

        if (child) children.push(child);
      }

      // Sort: directories first, then files, alphabetically
      children.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

      return {
        name,
        path: relativePath,
        type: 'directory',
        children,
      };
    }

    return null;
  } catch (err) {
    console.error(`Error reading ${dirPath}:`, err);
    return null;
  }
}

// MIME types for serving raw files
const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.htm': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.xml': 'application/xml',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

export function fileApiPlugin(): Plugin {
  return {
    name: 'file-api-plugin',
    configureServer(server: ViteDevServer) {
      // GET /api/file-tree/serve/:workspace/* - Serve raw files (Live Server)
      // Must be registered early to handle the dynamic path
      server.middlewares.use((req, res, next) => {
        const url = req.url || '';
        // Match /api/file-tree/serve/:workspace/:path
        const match = url.match(/^\/api\/file-tree\/serve\/([^\/]+)\/(.*)/);
        
        if (!match || req.method !== 'GET') return next();

        const workspaceName = match[1];
        // Decode URI component to handle spaces and special chars in path
        let relativePath = decodeURIComponent(match[2] || '');
        
        // Remove query string if present
        const queryIndex = relativePath.indexOf('?');
        if (queryIndex !== -1) {
          relativePath = relativePath.substring(0, queryIndex);
        }

        const workspaces = getAllowedWorkspaces();
        const workspacePath = workspaces[workspaceName];

        if (!workspacePath) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/plain');
          res.end(`Workspace '${workspaceName}' not found`);
          return;
        }

        // Security validation
        // prevent directory traversal by ensuring the resolved path starts with workspace path
        const fullPath = path.resolve(workspacePath, relativePath);
        
        // Check if path is within workspace (simple string check after resolve)
        // Normalize paths for comparison (handle Windows/Unix separators)
        const normalizedWorkspace = path.normalize(workspacePath);
        const normalizedFull = path.normalize(fullPath);

        if (!normalizedFull.startsWith(normalizedWorkspace)) {
           res.statusCode = 403;
           res.setHeader('Content-Type', 'text/plain');
           res.end('Access denied: Path traversal detected');
           return;
        }

        try {
          if (!fs.existsSync(fullPath)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain');
            res.end(`File not found: ${relativePath}`);
            return;
          }

          let stats = fs.statSync(fullPath);
          let servePath = fullPath;

          // If directory, try to serve index.html
          if (stats.isDirectory()) {
            const indexPath = path.join(fullPath, 'index.html');
            if (fs.existsSync(indexPath)) {
              servePath = indexPath;
              stats = fs.statSync(indexPath);
            } else {
              // Directory listing could be implemented here, but for now 403 or 404
              res.statusCode = 403;
              res.setHeader('Content-Type', 'text/plain');
              res.end('Directory listing not allowed (no index.html found)');
              return;
            }
          }

          // Get Content-Type
          const ext = path.extname(servePath).toLowerCase();
          const contentType = MIME_TYPES[ext] || 'application/octet-stream';

          // Read and serve file
          const content = fs.readFileSync(servePath);
          
          res.statusCode = 200;
          res.setHeader('Content-Type', contentType);
          res.setHeader('Content-Length', stats.size);
          // Enable CORS for preview in iframe
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Cache-Control', 'no-cache');
          
          res.end(content);
        } catch (err: any) {
          console.error(`[FileApiPlugin] Error serving file ${fullPath}:`, err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'text/plain');
          res.end(`Internal Server Error: ${err.message}`);
        }
      });

      // Workspace Management API
      server.middlewares.use('/api/file-tree/workspaces', (req, res, next) => {
        // GET /api/file-tree/workspaces - List available workspaces
        if (req.method === 'GET') {
          const workspaces = loadWorkspaces();
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, workspaces }));
          return;
        }

        // POST /api/file-tree/workspaces - Register new workspace
        if (req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const { name, path: wsPath, description } = JSON.parse(body);

              if (!name || !wsPath) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Name and path are required' }));
                return;
              }

              // Validate path exists
              if (!fs.existsSync(wsPath)) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Path does not exist' }));
                return;
              }

              const workspaces = loadWorkspaces();

              // Check if workspace already exists
              if (workspaces.some(ws => ws.name === name)) {
                res.statusCode = 409;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Workspace already exists' }));
                return;
              }

              // Add new workspace
              workspaces.push({
                name,
                path: wsPath,
                description: description || '',
                createdAt: new Date().toISOString(),
                isDefault: false,
              });

              if (saveWorkspaces(workspaces)) {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, message: 'Workspace registered' }));
              } else {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Failed to save workspace' }));
              }
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: err.message }));
            }
          });
          return;
        }

        // PUT /api/file-tree/workspaces - Update workspace
        if (req.method === 'PUT') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const { name, newName, path: wsPath, description } = JSON.parse(body);

              if (!name) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Workspace name is required' }));
                return;
              }

              const workspaces = loadWorkspaces();
              const wsIndex = workspaces.findIndex(ws => ws.name === name);

              if (wsIndex === -1) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Workspace not found' }));
                return;
              }

              // Don't allow modifying default workspaces
              if (workspaces[wsIndex].isDefault) {
                res.statusCode = 403;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Cannot modify default workspace' }));
                return;
              }

              // Update workspace
              if (newName) workspaces[wsIndex].name = newName;
              if (wsPath) {
                if (!fs.existsSync(wsPath)) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ success: false, error: 'Path does not exist' }));
                  return;
                }
                workspaces[wsIndex].path = wsPath;
              }
              if (description !== undefined) workspaces[wsIndex].description = description;

              if (saveWorkspaces(workspaces)) {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: true, message: 'Workspace updated' }));
              } else {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Failed to save workspace' }));
              }
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: err.message }));
            }
          });
          return;
        }

        // DELETE /api/file-tree/workspaces?name=X - Remove workspace
        if (req.method === 'DELETE') {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const name = url.searchParams.get('name');

          if (!name) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Workspace name is required' }));
            return;
          }

          const workspaces = loadWorkspaces();
          const wsIndex = workspaces.findIndex(ws => ws.name === name);

          if (wsIndex === -1) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Workspace not found' }));
            return;
          }

          // Don't allow deleting default workspaces
          if (workspaces[wsIndex].isDefault) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Cannot delete default workspace' }));
            return;
          }

          workspaces.splice(wsIndex, 1);

          if (saveWorkspaces(workspaces)) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, message: 'Workspace removed' }));
          } else {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Failed to save workspace' }));
          }
          return;
        }

        next();
      });

      // GET /api/file-tree/tree?workspace=X&showHidden=true&showExcluded=true - Get file tree for workspace
      server.middlewares.use('/api/file-tree/tree', (req, res, next) => {
        if (req.method !== 'GET') return next();

        const url = new URL(req.url || '', `http://${req.headers.host}`);
        const workspace = url.searchParams.get('workspace');
        const showHidden = url.searchParams.get('showHidden') === 'true';
        const showExcluded = url.searchParams.get('showExcluded') === 'true';

        const workspaces = getAllowedWorkspaces();
        if (!workspace || !workspaces[workspace]) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: 'Invalid workspace' }));
          return;
        }

        const workspacePath = workspaces[workspace];
        const tree = buildFileTree(workspacePath, '', 0, { showHidden, showExcluded });

        if (!tree) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: 'Failed to read workspace' }));
          return;
        }

        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ success: true, tree }));
      });

      // GET /api/file-tree/file?workspace=X&path=Y - Read file content
      server.middlewares.use('/api/file-tree/file', (req, res, next) => {
        if (req.method === 'GET') {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const workspace = url.searchParams.get('workspace');
          const filePath = url.searchParams.get('path');

          if (!workspace || !filePath) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Missing workspace or path' }));
            return;
          }

          const fullPath = validatePath(workspace, filePath);
          if (!fullPath) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Access denied' }));
            return;
          }

          try {
            const stats = fs.statSync(fullPath);
            if (!stats.isFile()) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Not a file' }));
              return;
            }

            // Limit file size to 5MB
            if (stats.size > 5 * 1024 * 1024) {
              res.statusCode = 413;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'File too large (max 5MB)' }));
              return;
            }

            const content = fs.readFileSync(fullPath, 'utf-8');

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              content,
              name: path.basename(fullPath),
              size: stats.size,
              modifiedAt: stats.mtime.toISOString(),
              encoding: 'utf-8',
            }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
          return;
        }

        // POST /api/file-tree/file - Save file content
        if (req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const { workspace, path: filePath, content } = JSON.parse(body);

              if (!workspace || !filePath || content === undefined) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Missing required fields' }));
                return;
              }

              const fullPath = validatePath(workspace, filePath);
              if (!fullPath) {
                res.statusCode = 403;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ success: false, error: 'Access denied' }));
                return;
              }

              fs.writeFileSync(fullPath, content, 'utf-8');

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true }));
            } catch (err: any) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: err.message }));
            }
          });
          return;
        }

        // DELETE /api/file-tree/file - Delete file
        if (req.method === 'DELETE') {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const workspace = url.searchParams.get('workspace');
          const filePath = url.searchParams.get('path');

          if (!workspace || !filePath) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Missing workspace or path' }));
            return;
          }

          const fullPath = validatePath(workspace, filePath);
          if (!fullPath) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: 'Access denied' }));
            return;
          }

          try {
            const stats = fs.statSync(fullPath);
            if (stats.isDirectory()) {
              fs.rmdirSync(fullPath, { recursive: true });
            } else {
              fs.unlinkSync(fullPath);
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
          return;
        }

        next();
      });

      // POST /api/file-tree/new-file - Create new file
      server.middlewares.use('/api/file-tree/new-file', (req, res, next) => {
        if (req.method !== 'POST') return next();

        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
          try {
            const { workspace, path: filePath } = JSON.parse(body);

            if (!workspace || !filePath) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Missing required fields' }));
              return;
            }

            const fullPath = validatePath(workspace, filePath);
            if (!fullPath) {
              res.statusCode = 403;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Access denied' }));
              return;
            }

            // Create parent directories if needed
            const dir = path.dirname(fullPath);
            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }

            // Create empty file
            fs.writeFileSync(fullPath, '', 'utf-8');

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
        });
      });

      // POST /api/file-tree/new-folder - Create new folder
      server.middlewares.use('/api/file-tree/new-folder', (req, res, next) => {
        if (req.method !== 'POST') return next();

        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
          try {
            const { workspace, path: folderPath } = JSON.parse(body);

            if (!workspace || !folderPath) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Missing required fields' }));
              return;
            }

            const fullPath = validatePath(workspace, folderPath);
            if (!fullPath) {
              res.statusCode = 403;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Access denied' }));
              return;
            }

            fs.mkdirSync(fullPath, { recursive: true });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
        });
      });

      // PUT /api/file-tree/rename - Rename file or folder
      server.middlewares.use('/api/file-tree/rename', (req, res, next) => {
        if (req.method !== 'PUT') return next();

        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
          try {
            const { workspace, oldPath, newPath } = JSON.parse(body);

            if (!workspace || !oldPath || !newPath) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Missing required fields' }));
              return;
            }

            const fullOldPath = validatePath(workspace, oldPath);
            const fullNewPath = validatePath(workspace, newPath);

            if (!fullOldPath || !fullNewPath) {
              res.statusCode = 403;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Access denied' }));
              return;
            }

            fs.renameSync(fullOldPath, fullNewPath);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
        });
      });

      // GET /api/file-tree/changes/:taskId - Get file changes for a task
      // This is a placeholder for task-based file tracking (currently not implemented)
      server.middlewares.use('/api/file-tree/changes', (req, res, next) => {
        if (req.method !== 'GET') return next();

        // In Vite middleware, req.url is relative to the mount point
        // So for /api/file-tree/changes/abc-123, req.url will be /abc-123
        const urlPath = req.url?.split('?')[0] || '';
        // Remove leading slash to get taskId
        const taskId = urlPath.slice(1) || null;

        if (!taskId) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: 'Task ID is required' }));
          return;
        }

        // For now, return empty changes (file change tracking not yet implemented)
        // This prevents the JSON parsing error in TaskDetailModalV2
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          success: true,
          taskId,
          changes: [],
          count: 0,
          message: 'File change tracking not yet implemented',
        }));
      });

      // POST /api/file-tree/list - List directory structure (for UML diagram generation)
      server.middlewares.use('/api/file-tree/list', (req, res, next) => {
        if (req.method !== 'POST') return next();

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          try {
            const { path: targetPath, showHidden = false, depth = 5 } = JSON.parse(body);

            if (!targetPath || typeof targetPath !== 'string') {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Invalid path parameter' }));
              return;
            }

            // Resolve absolute path
            let fullPath: string = '';
            if (path.isAbsolute(targetPath)) {
              fullPath = targetPath;
            } else {
              // Try to find workspace containing this path
              const workspaces = getAllowedWorkspaces();
              let foundWorkspace: string | null = null;
              for (const [, workspacePath] of Object.entries(workspaces)) {
                if (targetPath.startsWith(workspacePath) || path.resolve(workspacePath, targetPath).startsWith(workspacePath)) {
                  foundWorkspace = workspacePath;
                  fullPath = path.resolve(workspacePath, targetPath);
                  break;
                }
              }
              if (!foundWorkspace) {
                // Default to first workspace
                const firstWorkspace = Object.values(workspaces)[0];
                fullPath = path.resolve(firstWorkspace, targetPath);
              }
            }

            // Validate path exists
            if (!fs.existsSync(fullPath)) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Path not found' }));
              return;
            }

            // Build file tree
            const relativePath = path.relative(path.dirname(fullPath), fullPath) || path.basename(fullPath);
            const tree = buildFileTree(fullPath, relativePath, 0, { 
              showHidden, 
              showExcluded: false,
              maxDepth: depth 
            });

            if (!tree) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Failed to read directory' }));
              return;
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(tree));
          } catch (error: any) {
            console.error('[FileApiPlugin] List directory error:', error);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ 
              success: false, 
              error: error instanceof Error ? error.message : 'Failed to list directory' 
            }));
          }
        });
      });

      // DELETE /api/file-tree/delete - Delete file or folder
      server.middlewares.use('/api/file-tree/delete', (req, res, next) => {
        if (req.method !== 'DELETE') return next();

        const url = new URL(req.url || '', `http://${req.headers.host}`);
        const workspace = url.searchParams.get('workspace');
        const itemPath = url.searchParams.get('path');
        // Note: 'type' param available for future use: url.searchParams.get('type')

        if (!workspace || !itemPath) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: 'Missing workspace or path' }));
          return;
        }

        const fullPath = validatePath(workspace, itemPath);
        if (!fullPath) {
          res.statusCode = 403;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: 'Access denied' }));
          return;
        }

        try {
          const stats = fs.statSync(fullPath);
          if (stats.isDirectory()) {
            fs.rmSync(fullPath, { recursive: true, force: true });
          } else {
            fs.unlinkSync(fullPath);
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true }));
        } catch (err: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: err.message }));
        }
      });

      // POST /api/file-tree/open-folder - Open containing folder in system file manager
      server.middlewares.use('/api/file-tree/open-folder', (req, res, next) => {
        if (req.method !== 'POST') return next();

        let body = '';
        req.on('data', (chunk: Buffer) => { body += chunk.toString(); });
        req.on('end', async () => {
          try {
            const { filePath } = JSON.parse(body || '{}');
            if (!filePath) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'filePath is required' }));
              return;
            }

            const { exec, spawn: spawnProcess } = await import('child_process');
            const targetPath = fs.statSync(filePath).isDirectory() ? filePath : path.dirname(filePath);

            // Detect environment and open accordingly
            const isWSL = fs.existsSync('/proc/version') &&
              fs.readFileSync('/proc/version', 'utf-8').toLowerCase().includes('microsoft');

            if (isWSL) {
              // WSL: Convert to Windows path and open with explorer.exe
              exec(`wslpath -w "${targetPath}"`, (err, stdout) => {
                if (err) {
                  console.error('[FileAPI] wslpath failed:', err.message);
                  // Fallback: manual path conversion
                  const match = targetPath.match(/^\/mnt\/([a-z])\/(.*)/);
                  if (match) {
                    const winPath = `${match[1].toUpperCase()}:\\${match[2].replace(/\//g, '\\')}`;
                    const explorer = spawnProcess('/mnt/c/Windows/explorer.exe', [winPath], {
                      detached: true, stdio: 'ignore', shell: false,
                    });
                    explorer.unref();
                  }
                  return;
                }
                const winPath = stdout.trim();
                console.log('[FileAPI] Opening folder:', winPath);
                const explorer = spawnProcess('/mnt/c/Windows/explorer.exe', [winPath], {
                  detached: true, stdio: 'ignore', shell: false,
                });
                explorer.unref();
              });
            } else if (process.platform === 'darwin') {
              // macOS
              spawnProcess('open', [targetPath], { detached: true, stdio: 'ignore' }).unref();
            } else {
              // Linux native
              spawnProcess('xdg-open', [targetPath], { detached: true, stdio: 'ignore' }).unref();
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, path: targetPath }));
          } catch (err: any) {
            console.error('[FileAPI] open-folder error:', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
        });
      });
    },
  };
}
