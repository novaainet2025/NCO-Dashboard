/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * Vite Diagram Plugin - Enhanced Version
 *
 * Provides comprehensive API endpoints for dependency analysis and diagram generation.
 * Features:
 * - Real file scanning with all TypeScript/JavaScript files
 * - Import/export extraction via AST-like regex parsing
 * - Orphan file detection
 * - Circular dependency detection using Tarjan's algorithm
 * - Complete dependency graph with all connections
 *
 * @module vite-diagram-plugin
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';

// ============================================================================
// Types
// ============================================================================

interface DependencyNode {
  id: string;
  label: string;
  path: string;
  relativePath: string;
  type: 'file' | 'directory' | 'external';
  imports: string[];
  exports: string[];
  functions: string[];
  classes: string[];
  linesOfCode: number;
  size: number;
  hasCircular?: boolean;
  isOrphan?: boolean;
  folder: string;
}

interface DependencyEdge {
  source: string;
  target: string;
  type: 'import' | 'export' | 'circular';
  importType: 'named' | 'default' | 'namespace' | 'side-effect';
}

interface DependencyGraph {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  circularDependencies: string[][];
  orphans: string[];
  stats: {
    totalFiles: number;
    totalDependencies: number;
    circularCount: number;
    orphanCount: number;
    maxDepth: number;
    folderStats: Record<string, number>;
  };
}

interface FileInfo {
  path: string;
  relativePath: string;
  name: string;
  folder: string;
  imports: ImportInfo[];
  exports: string[];
  functions: string[];
  classes: string[];
  linesOfCode: number;
  size: number;
}

interface ImportInfo {
  source: string;
  specifiers: string[];
  type: 'named' | 'default' | 'namespace' | 'side-effect';
  resolvedPath?: string;
}

// ============================================================================
// File Scanner
// ============================================================================

function scanDirectory(
  dirPath: string,
  rootPath: string,
  pattern: RegExp,
  excludePatterns: RegExp[],
  maxDepth: number,
  currentDepth: number = 0
): string[] {
  if (currentDepth > maxDepth) return [];

  const files: string[] = [];

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      const relativePath = path.relative(rootPath, fullPath);

      // Skip excluded patterns
      if (excludePatterns.some(p => p.test(relativePath))) {
        continue;
      }

      if (entry.isDirectory()) {
        files.push(...scanDirectory(fullPath, rootPath, pattern, excludePatterns, maxDepth, currentDepth + 1));
      } else if (entry.isFile() && pattern.test(entry.name)) {
        files.push(fullPath);
      }
    }
  } catch (error) {
    console.error(`[DiagramPlugin] Error scanning ${dirPath}:`, error);
  }

  return files;
}

// ============================================================================
// Import/Export Extraction
// ============================================================================

function extractImports(content: string): ImportInfo[] {
  const imports: ImportInfo[] = [];

  // Match various import patterns
  const patterns = [
    // import { a, b } from 'module'
    /import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g,
    // import defaultExport from 'module'
    /import\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g,
    // import * as namespace from 'module'
    /import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g,
    // import 'module' (side effect)
    /import\s+['"]([^'"]+)['"]/g,
    // import defaultExport, { named } from 'module'
    /import\s+(\w+)\s*,\s*\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g,
    // Dynamic import
    /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    // require()
    /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];

  // Named imports
  let match;
  const namedImportRegex = /import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g;
  while ((match = namedImportRegex.exec(content)) !== null) {
    const specifiers = match[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0].trim()).filter(Boolean);
    imports.push({
      source: match[2],
      specifiers,
      type: 'named',
    });
  }

  // Default imports (but not those already matched as named)
  const defaultImportRegex = /import\s+([A-Z][a-zA-Z0-9]*|\w+)\s+from\s+['"]([^'"]+)['"]/g;
  while ((match = defaultImportRegex.exec(content)) !== null) {
    if (!content.includes(`import { ${match[1]}`)) {
      imports.push({
        source: match[2],
        specifiers: [match[1]],
        type: 'default',
      });
    }
  }

  // Namespace imports
  const namespaceRegex = /import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g;
  while ((match = namespaceRegex.exec(content)) !== null) {
    imports.push({
      source: match[2],
      specifiers: [match[1]],
      type: 'namespace',
    });
  }

  // Side-effect imports
  const sideEffectRegex = /import\s+['"]([^'"]+)['"](?:\s*;|\s*$)/gm;
  while ((match = sideEffectRegex.exec(content)) !== null) {
    imports.push({
      source: match[1],
      specifiers: [],
      type: 'side-effect',
    });
  }

  // Dynamic imports
  const dynamicImportRegex = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((match = dynamicImportRegex.exec(content)) !== null) {
    imports.push({
      source: match[1],
      specifiers: [],
      type: 'namespace',
    });
  }

  return imports;
}

function extractExports(content: string): string[] {
  const exports: string[] = [];

  // Named exports
  const namedExportRegex = /export\s+(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/g;
  let match;
  while ((match = namedExportRegex.exec(content)) !== null) {
    exports.push(match[1]);
  }

  // Export list
  const exportListRegex = /export\s*\{([^}]+)\}/g;
  while ((match = exportListRegex.exec(content)) !== null) {
    const names = match[1].split(',').map(s => {
      const parts = s.trim().split(/\s+as\s+/);
      return parts[parts.length - 1].trim();
    }).filter(Boolean);
    exports.push(...names);
  }

  // Default export
  if (/export\s+default/.test(content)) {
    const defaultMatch = content.match(/export\s+default\s+(?:class|function)?\s*(\w+)?/);
    if (defaultMatch && defaultMatch[1]) {
      exports.push(defaultMatch[1]);
    } else {
      exports.push('default');
    }
  }

  return [...new Set(exports)];
}

function extractFunctions(content: string): string[] {
  const functions: string[] = [];

  // Regular functions
  const funcRegex = /(?:export\s+)?(?:async\s+)?function\s+(\w+)/g;
  let match;
  while ((match = funcRegex.exec(content)) !== null) {
    functions.push(match[1]);
  }

  // Arrow functions assigned to const/let
  const arrowRegex = /(?:export\s+)?(?:const|let)\s+(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[a-zA-Z_$][\w$]*)\s*=>/g;
  while ((match = arrowRegex.exec(content)) !== null) {
    functions.push(match[1]);
  }

  // React hooks (useXxx)
  const hookRegex = /const\s+(use\w+)\s*=/g;
  while ((match = hookRegex.exec(content)) !== null) {
    if (!functions.includes(match[1])) {
      functions.push(match[1]);
    }
  }

  // React components (capitalized)
  const componentRegex = /(?:export\s+)?(?:const|function)\s+([A-Z][a-zA-Z0-9]*)\s*(?:=|:|\()/g;
  while ((match = componentRegex.exec(content)) !== null) {
    if (!functions.includes(match[1])) {
      functions.push(match[1]);
    }
  }

  return [...new Set(functions)];
}

function extractClasses(content: string): string[] {
  const classes: string[] = [];

  // Classes
  const classRegex = /(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/g;
  let match;
  while ((match = classRegex.exec(content)) !== null) {
    classes.push(match[1]);
  }

  // Interfaces
  const interfaceRegex = /(?:export\s+)?interface\s+(\w+)/g;
  while ((match = interfaceRegex.exec(content)) !== null) {
    classes.push(match[1]);
  }

  // Types
  const typeRegex = /(?:export\s+)?type\s+(\w+)\s*=/g;
  while ((match = typeRegex.exec(content)) !== null) {
    classes.push(match[1]);
  }

  return [...new Set(classes)];
}

// ============================================================================
// Import Resolution
// ============================================================================

function resolveImportPath(
  importSource: string,
  currentFilePath: string,
  rootPath: string,
  allFiles: string[]
): string | null {
  // Skip external packages
  if (!importSource.startsWith('.') && !importSource.startsWith('@/') && !importSource.startsWith('~/')) {
    return null;
  }

  const currentDir = path.dirname(currentFilePath);
  let resolvedPath: string;

  // Handle alias (@/)
  if (importSource.startsWith('@/')) {
    resolvedPath = path.join(rootPath, 'src', importSource.slice(2));
  } else if (importSource.startsWith('~/')) {
    resolvedPath = path.join(rootPath, importSource.slice(2));
  } else {
    resolvedPath = path.resolve(currentDir, importSource);
  }

  // Try different extensions
  const extensions = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'];

  for (const ext of extensions) {
    const fullPath = resolvedPath + ext;
    if (allFiles.includes(fullPath)) {
      return fullPath;
    }
  }

  return null;
}

// ============================================================================
// Circular Dependency Detection (Tarjan's Algorithm)
// ============================================================================

function detectCircularDependencies(
  files: Map<string, FileInfo>,
  edges: Array<{ source: string; target: string }>
): string[][] {
  const graph = new Map<string, string[]>();

  // Build adjacency list
  for (const [filePath] of files) {
    graph.set(filePath, []);
  }

  for (const edge of edges) {
    const neighbors = graph.get(edge.source);
    if (neighbors) {
      neighbors.push(edge.target);
    }
  }

  // Tarjan's SCC algorithm
  let index = 0;
  const stack: string[] = [];
  const indices = new Map<string, number>();
  const lowLinks = new Map<string, number>();
  const onStack = new Set<string>();
  const sccs: string[][] = [];

  function strongConnect(v: string) {
    indices.set(v, index);
    lowLinks.set(v, index);
    index++;
    stack.push(v);
    onStack.add(v);

    const neighbors = graph.get(v) || [];
    for (const w of neighbors) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowLinks.set(v, Math.min(lowLinks.get(v)!, lowLinks.get(w)!));
      } else if (onStack.has(w)) {
        lowLinks.set(v, Math.min(lowLinks.get(v)!, indices.get(w)!));
      }
    }

    if (lowLinks.get(v) === indices.get(v)) {
      const scc: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        scc.push(w);
      } while (w !== v);

      // Only include SCCs with more than 1 node (actual cycles)
      if (scc.length > 1) {
        sccs.push(scc.reverse());
      }
    }
  }

  for (const [v] of graph) {
    if (!indices.has(v)) {
      strongConnect(v);
    }
  }

  return sccs;
}

// ============================================================================
// Graph Building
// ============================================================================

function buildDependencyGraph(
  rootPath: string,
  options: {
    includeNodeModules?: boolean;
    filePattern?: string;
    maxDepth?: number;
  }
): DependencyGraph {
  const srcPath = path.join(rootPath, 'src');
  const actualRootPath = fs.existsSync(srcPath) ? srcPath : rootPath;

  console.log(`[DiagramPlugin] Scanning ${actualRootPath}`);

  // Define patterns
  const filePattern = /\.(tsx?|jsx?)$/;
  const excludePatterns = [
    /node_modules/,
    /\.git/,
    /dist/,
    /build/,
    /coverage/,
    /\.d\.ts$/,
    /__tests__/,
    /\.test\./,
    /\.spec\./,
  ];

  if (!options.includeNodeModules) {
    excludePatterns.push(/node_modules/);
  }

  // Scan all files
  const allFiles = scanDirectory(actualRootPath, rootPath, filePattern, excludePatterns, options.maxDepth || 10);
  console.log(`[DiagramPlugin] Found ${allFiles.length} files`);

  // Parse each file
  const fileInfoMap = new Map<string, FileInfo>();
  const folderStats: Record<string, number> = {};

  for (const filePath of allFiles) {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const stats = fs.statSync(filePath);
      const relativePath = path.relative(rootPath, filePath);
      // Get folder path - use first two segments for better grouping
      const pathParts = path.dirname(relativePath).split(path.sep).filter(Boolean);
      let folder = 'root';
      if (pathParts.length >= 2) {
        folder = `${pathParts[0]}/${pathParts[1]}`;  // e.g., "src/components"
      } else if (pathParts.length === 1) {
        folder = pathParts[0];  // e.g., "src"
      }

      folderStats[folder] = (folderStats[folder] || 0) + 1;

      const fileInfo: FileInfo = {
        path: filePath,
        relativePath,
        name: path.basename(filePath),
        folder,
        imports: extractImports(content),
        exports: extractExports(content),
        functions: extractFunctions(content),
        classes: extractClasses(content),
        linesOfCode: content.split('\n').length,
        size: stats.size,
      };

      fileInfoMap.set(filePath, fileInfo);
    } catch (error) {
      console.error(`[DiagramPlugin] Error parsing ${filePath}:`, error);
    }
  }

  // Build edges (resolve imports)
  const edges: DependencyEdge[] = [];
  const importedFiles = new Set<string>();

  for (const [filePath, fileInfo] of fileInfoMap) {
    for (const imp of fileInfo.imports) {
      const resolvedPath = resolveImportPath(imp.source, filePath, rootPath, allFiles);
      if (resolvedPath) {
        importedFiles.add(resolvedPath);
        edges.push({
          source: createNodeId(filePath, rootPath),
          target: createNodeId(resolvedPath, rootPath),
          type: 'import',
          importType: imp.type,
        });
      }
    }
  }

  // Detect circular dependencies
  const circularDeps = detectCircularDependencies(
    fileInfoMap,
    edges.map(e => ({
      source: allFiles.find(f => createNodeId(f, rootPath) === e.source) || '',
      target: allFiles.find(f => createNodeId(f, rootPath) === e.target) || '',
    })).filter(e => e.source && e.target)
  );

  const circularNodes = new Set(circularDeps.flat());

  // Find orphans (files not imported by anything)
  const orphans: string[] = [];
  for (const filePath of allFiles) {
    // Entry points (App.tsx, main.tsx, index.tsx) are not orphans
    const fileName = path.basename(filePath).toLowerCase();
    const isEntryPoint = ['app.tsx', 'main.tsx', 'index.tsx', 'index.ts', 'app.ts', 'main.ts'].includes(fileName);

    if (!importedFiles.has(filePath) && !isEntryPoint) {
      orphans.push(createNodeId(filePath, rootPath));
    }
  }

  // Build nodes
  const nodes: DependencyNode[] = [];
  for (const [filePath, fileInfo] of fileInfoMap) {
    const nodeId = createNodeId(filePath, rootPath);
    nodes.push({
      id: nodeId,
      label: fileInfo.name,
      path: filePath,
      relativePath: fileInfo.relativePath,
      type: 'file',
      imports: fileInfo.imports.map(i => i.source),
      exports: fileInfo.exports,
      functions: fileInfo.functions,
      classes: fileInfo.classes,
      linesOfCode: fileInfo.linesOfCode,
      size: fileInfo.size,
      folder: fileInfo.folder,
      hasCircular: circularNodes.has(filePath),
      isOrphan: orphans.includes(nodeId),
    });
  }

  // Calculate max depth
  const maxDepth = calculateMaxDepth(edges, nodes);

  // Mark circular edges
  for (const edge of edges) {
    const sourceFile = allFiles.find(f => createNodeId(f, rootPath) === edge.source);
    const targetFile = allFiles.find(f => createNodeId(f, rootPath) === edge.target);

    if (sourceFile && targetFile) {
      for (const cycle of circularDeps) {
        if (cycle.includes(sourceFile) && cycle.includes(targetFile)) {
          edge.type = 'circular';
          break;
        }
      }
    }
  }

  console.log(`[DiagramPlugin] Built graph: ${nodes.length} nodes, ${edges.length} edges, ${circularDeps.length} cycles, ${orphans.length} orphans`);

  return {
    nodes,
    edges,
    circularDependencies: circularDeps.map(cycle => cycle.map(f => createNodeId(f, rootPath))),
    orphans,
    stats: {
      totalFiles: nodes.length,
      totalDependencies: edges.length,
      circularCount: circularDeps.length,
      orphanCount: orphans.length,
      maxDepth,
      folderStats,
    },
  };
}

function createNodeId(filePath: string, rootPath: string): string {
  return path.relative(rootPath, filePath).replace(/[/\\]/g, '_').replace(/\./g, '_');
}

function calculateMaxDepth(edges: DependencyEdge[], nodes: DependencyNode[]): number {
  const graph = new Map<string, string[]>();
  const depths = new Map<string, number>();

  for (const node of nodes) {
    graph.set(node.id, []);
    depths.set(node.id, 0);
  }

  for (const edge of edges) {
    const neighbors = graph.get(edge.source);
    if (neighbors) {
      neighbors.push(edge.target);
    }
  }

  let maxDepth = 0;
  const visited = new Set<string>();

  function dfs(nodeId: string, depth: number) {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    maxDepth = Math.max(maxDepth, depth);

    const neighbors = graph.get(nodeId) || [];
    for (const neighbor of neighbors) {
      dfs(neighbor, depth + 1);
    }
  }

  for (const node of nodes) {
    visited.clear();
    dfs(node.id, 0);
  }

  return maxDepth;
}

// ============================================================================
// Plugin Implementation
// ============================================================================

export default function diagramPlugin(): Plugin {
  return {
    name: 'vite-diagram-plugin',
    configureServer(server: ViteDevServer) {
      // Analyze dependencies endpoint
      server.middlewares.use('/api/diagram/dependencies', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          (async () => {
            try {
              const parsed = JSON.parse(body);
              // Accept both 'path' and 'rootPath' for compatibility
              const rootPath = parsed.rootPath || parsed.path || '/mnt/d/NCO-Dashboard';
              const { includeNodeModules, filePattern, maxDepth } = parsed;

              console.log(`[DiagramPlugin] Analyzing dependencies for: ${rootPath}`);
              const startTime = Date.now();

              const graph = buildDependencyGraph(rootPath, {
                includeNodeModules,
                filePattern,
                maxDepth,
              });

              console.log(`[DiagramPlugin] Analysis complete in ${Date.now() - startTime}ms`);

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(graph));
            } catch (error) {
              console.error('[DiagramPlugin] Dependency analysis error:', error);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                error: error instanceof Error ? error.message : 'Analysis failed',
              }));
            }
          })();
        });
      });

      // File details endpoint
      server.middlewares.use('/api/diagram/file-details', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          (async () => {
            try {
              const { filePath } = JSON.parse(body);
              const content = await fs.promises.readFile(filePath, 'utf-8');
              const stats = await fs.promises.stat(filePath);

              const details = {
                functions: extractFunctions(content),
                classes: extractClasses(content),
                exports: extractExports(content),
                imports: extractImports(content).map(i => i.source),
                linesOfCode: content.split('\n').length,
                size: stats.size,
              };

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(details));
            } catch (error) {
              console.error('[DiagramPlugin] File details error:', error);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                error: error instanceof Error ? error.message : 'Failed to extract details',
              }));
            }
          })();
        });
      });

      // Extract classes endpoint - use explicit path matching like other endpoints
      server.middlewares.use('/api/diagram/classes', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          (async () => {
            try {
              const { filePath } = JSON.parse(body);

              if (!filePath || typeof filePath !== 'string') {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Invalid filePath parameter' }));
                return;
              }

              console.log(`[DiagramPlugin] Extracting classes from: ${filePath}`);

              // Check if path exists and is a file
              let stats;
              try {
                stats = await fs.promises.stat(filePath);
              } catch (statError) {
                console.error('[DiagramPlugin] File not found:', filePath, statError);
                res.statusCode = 404;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  error: `File not found: ${filePath}`,
                  filePath
                }));
                return;
              }

              // If it's a directory, return empty array (directory handling is done client-side)
              if (stats.isDirectory()) {
                console.log('[DiagramPlugin] Path is a directory, returning empty array:', filePath);
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify([]));
                return;
              }

              // Read and process file
              const content = await fs.promises.readFile(filePath, 'utf-8');
              const classes = extractDetailedClasses(content, filePath);

              console.log(`[DiagramPlugin] Extracted ${classes.length} classes/interfaces/types from ${filePath}`);

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(classes));
            } catch (error) {
              console.error('[DiagramPlugin] Class extraction error:', error);
              const errorMessage = error instanceof Error ? error.message : 'Extraction failed';
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                error: errorMessage,
                details: error instanceof Error ? error.stack : undefined,
              }));
            }
          })();
        });
      });

      // Generate Mermaid diagram endpoint
      server.middlewares.use('/api/diagram/mermaid', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          try {
            const { type, data } = JSON.parse(body);
            const mermaidCode = generateMermaidCode(type, data);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ mermaidCode }));
          } catch (error) {
            console.error('[DiagramPlugin] Mermaid generation error:', error);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              error: error instanceof Error ? error.message : 'Generation failed',
            }));
          }
        });
      });

      console.log('[DiagramPlugin] ✅ Enhanced diagram API endpoints registered');
      console.log('[DiagramPlugin] Available endpoints:');
      console.log('  ✅ POST /api/diagram/classes - Extract classes from file');
      console.log('  ✅ POST /api/diagram/dependencies - Analyze dependencies');
      console.log('  ✅ POST /api/diagram/file-details - Get file details');
      console.log('  ✅ POST /api/diagram/mermaid - Generate Mermaid diagram');
      
      // Test middleware registration
      server.middlewares.use('/api/diagram/test', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ message: 'Diagram plugin is working', timestamp: Date.now() }));
      });
      console.log('[DiagramPlugin] ✅ Test endpoint registered: GET /api/diagram/test');

      // GET /api/diagrams/workspace - 워크스페이스 기반 다이어그램 데이터
      // type=dependency: 파일간 import 의존성
      // type=class (UML): 클래스/인터페이스/타입 구조
      // type=flow: 데이터 흐름 (상태, Context, Props)
      server.middlewares.use('/api/diagrams/workspace', (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        (async () => {
          try {
            const url = new URL(req.url || '', `http://${req.headers.host}`);
            const workspaceParam = url.searchParams.get('workspace') || 'NCO-Dashboard';
            const diagramType = url.searchParams.get('type') || 'dependency';

            // Resolve workspace name to full path
            let workspacePath = workspaceParam;
            if (!path.isAbsolute(workspaceParam)) {
              // If it's just a name like "NCO-Dashboard" or "default", resolve to full path
              const possiblePaths = [
                `/mnt/d/${workspaceParam}`,
                `/mnt/d/NCO-Dashboard`, // fallback for "default"
                path.join(process.cwd(), workspaceParam),
              ];
              for (const possiblePath of possiblePaths) {
                if (fs.existsSync(possiblePath)) {
                  workspacePath = possiblePath;
                  break;
                }
              }
            }

            console.log(`[DiagramPlugin] Generating ${diagramType} diagram for: ${workspacePath}`);

            // Determine src path
            let srcPath = workspacePath;
            const possibleSrc = path.join(workspacePath, 'src');
            if (fs.existsSync(possibleSrc)) {
              srcPath = possibleSrc;
            }

            let result;

            switch (diagramType) {
              case 'class':
                result = generateUMLClassDiagram(srcPath);
                break;
              case 'flow':
                result = generateDataFlowDiagram(srcPath);
                break;
              case 'dependency':
              default:
                result = generateDependencyDiagram(workspacePath);
                break;
            }

            console.log(`[DiagramPlugin] ${diagramType}: ${result.nodes.length} nodes, ${result.edges.length} edges`);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result));
          } catch (error) {
            console.error('[DiagramPlugin] Diagram error:', error);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              error: error instanceof Error ? error.message : 'Diagram generation failed',
              nodes: [],
              edges: [],
            }));
          }
        })();
      });
      console.log('[DiagramPlugin] ✅ Workspace diagram endpoint: GET /api/diagrams/workspace');

      // ========================================================================
      // Diagram Generation Functions
      // ========================================================================

      // 의존성 다이어그램: 파일간 import 관계
      function generateDependencyDiagram(workspacePath: string) {
        const graph = buildDependencyGraph(workspacePath, {
          includeNodeModules: false,
          maxDepth: 10,
        });

        const LEVEL_HEIGHT = 120;
        const NODE_WIDTH = 180;
        const CENTER_X = 500;

        // Group files by folder
        const folderGroups = new Map<string, any[]>();
        for (const node of graph.nodes) {
          const folder = path.dirname(node.relativePath) || 'root';
          if (!folderGroups.has(folder)) {
            folderGroups.set(folder, []);
          }
          folderGroups.get(folder)!.push(node);
        }

        // Sort folders by dependency order
        const folderOrder = ['', 'pages', 'components', 'hooks', 'stores', 'context', 'lib', 'types'];
        const sortedFolders = Array.from(folderGroups.keys()).sort((a, b) => {
          const aIdx = folderOrder.findIndex(f => a.includes(f));
          const bIdx = folderOrder.findIndex(f => b.includes(f));
          return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
        });

        const diagramNodes: any[] = [];
        let yOffset = 50;

        for (const folder of sortedFolders) {
          const files = folderGroups.get(folder)!;
          const xStart = CENTER_X - (files.length * NODE_WIDTH) / 2;

          files.forEach((node, idx) => {
            const nodeType = getFileType(node.path);
            diagramNodes.push({
              id: node.id,
              label: node.label,
              type: nodeType,
              path: node.path,
              folder: folder || 'root',
              linesOfCode: node.linesOfCode,
              imports: node.imports.length,
              exports: node.exports.length,
              position: { x: xStart + idx * NODE_WIDTH, y: yOffset },
            });
          });
          yOffset += LEVEL_HEIGHT;
        }

        // Create edges
        const diagramEdges = graph.edges.map(edge => ({
          source: edge.source,
          target: edge.target,
          type: edge.type === 'circular' ? 'dependency' : 'import',
          label: edge.importType,
        }));

        return {
          nodes: diagramNodes,
          edges: diagramEdges,
          stats: graph.stats,
          diagramType: 'dependency',
          description: '파일 간 import 의존성 관계',
        };
      }

      // UML 클래스 다이어그램: 클래스/인터페이스/타입 구조
      function generateUMLClassDiagram(srcPath: string) {
        const diagramNodes: any[] = [];
        const diagramEdges: any[] = [];
        const filePattern = /\.(tsx?|jsx?)$/;
        const excludePatterns = [/node_modules/, /\.test\./, /\.spec\./];

        function scanForClasses(dirPath: string, depth = 0) {
          if (depth > 5) return;

          try {
            const entries = fs.readdirSync(dirPath, { withFileTypes: true });

            for (const entry of entries) {
              const fullPath = path.join(dirPath, entry.name);
              if (excludePatterns.some(p => p.test(fullPath))) continue;

              if (entry.isDirectory()) {
                scanForClasses(fullPath, depth + 1);
              } else if (entry.isFile() && filePattern.test(entry.name)) {
                try {
                  const content = fs.readFileSync(fullPath, 'utf-8');
                  extractClassesFromFile(content, fullPath);
                } catch { /* ignore */ }
              }
            }
          } catch { /* ignore */ }
        }

        function extractClassesFromFile(content: string, filePath: string) {
          const relativePath = path.relative(srcPath, filePath);

          // Extract interfaces
          const interfaceRegex = /export\s+(?:declare\s+)?interface\s+(\w+)(?:<[^>]+>)?(?:\s+extends\s+([\w,\s<>]+))?\s*\{([^}]*)\}/g;
          let match;
          while ((match = interfaceRegex.exec(content)) !== null) {
            const name = match[1];
            const extendsFrom = match[2]?.split(',').map(s => s.trim().split('<')[0]) || [];
            const body = match[3];

            const properties = extractProperties(body);

            diagramNodes.push({
              id: `interface-${name}`,
              label: name,
              type: 'interface',
              path: relativePath,
              properties,
              stereotype: '«interface»',
            });

            // Add inheritance edges
            for (const parent of extendsFrom) {
              diagramEdges.push({
                source: `interface-${name}`,
                target: `interface-${parent}`,
                type: 'inheritance',
                label: 'extends',
              });
            }
          }

          // Extract types
          const typeRegex = /export\s+type\s+(\w+)(?:<[^>]+>)?\s*=\s*([^;]+);/g;
          while ((match = typeRegex.exec(content)) !== null) {
            const name = match[1];
            const definition = match[2].trim();

            diagramNodes.push({
              id: `type-${name}`,
              label: name,
              type: 'type',
              path: relativePath,
              properties: [{ name: definition.slice(0, 50), type: '', visibility: 'public' }],
              stereotype: '«type»',
            });
          }

          // Extract classes
          const classRegex = /export\s+(?:default\s+)?(?:abstract\s+)?class\s+(\w+)(?:<[^>]+>)?(?:\s+extends\s+(\w+))?(?:\s+implements\s+([\w,\s]+))?\s*\{/g;
          while ((match = classRegex.exec(content)) !== null) {
            const name = match[1];
            const extendsClass = match[2];
            const implementsInterfaces = match[3]?.split(',').map(s => s.trim()) || [];

            // Find class body
            const startIdx = match.index + match[0].length;
            let braceCount = 1;
            let endIdx = startIdx;
            for (let i = startIdx; i < content.length && braceCount > 0; i++) {
              if (content[i] === '{') braceCount++;
              if (content[i] === '}') braceCount--;
              endIdx = i;
            }
            const classBody = content.slice(startIdx, endIdx);

            const properties = extractProperties(classBody);
            const methods = extractMethods(classBody);

            diagramNodes.push({
              id: `class-${name}`,
              label: name,
              type: 'class',
              path: relativePath,
              properties,
              methods,
              stereotype: '«class»',
            });

            if (extendsClass) {
              diagramEdges.push({
                source: `class-${name}`,
                target: `class-${extendsClass}`,
                type: 'inheritance',
                label: 'extends',
              });
            }

            for (const iface of implementsInterfaces) {
              diagramEdges.push({
                source: `class-${name}`,
                target: `interface-${iface}`,
                type: 'dependency',
                label: 'implements',
              });
            }
          }

          // Extract React components (function components)
          const componentRegex = /export\s+(?:default\s+)?(?:function|const)\s+(\w+)(?::\s*React\.FC)?[^{]*\{/g;
          while ((match = componentRegex.exec(content)) !== null) {
            const name = match[1];
            if (name[0] === name[0].toUpperCase() && !diagramNodes.find(n => n.label === name)) {
              const isHook = name.startsWith('use');

              diagramNodes.push({
                id: `component-${name}`,
                label: name,
                type: isHook ? 'hook' : 'component',
                path: relativePath,
                methods: [{ name: 'render', returnType: 'JSX.Element', params: ['props'] }],
                stereotype: isHook ? '«hook»' : '«component»',
              });
            }
          }

          // Extract ALL imports for dependency analysis
          const allImportRegex = /import\s+(?:type\s+)?(?:\{([^}]+)\}|(\w+)|\*\s+as\s+(\w+))\s+from\s+['"]([^'"]+)['"]/g;
          const fileImports: string[] = [];

          while ((match = allImportRegex.exec(content)) !== null) {
            const namedImports = match[1]?.split(',').map(s => s.trim().split(' as ')[0].replace(/^type\s+/, '')) || [];
            const defaultImport = match[2];
            const namespaceImport = match[3];
            const importPath = match[4];

            // Only process local imports (not from node_modules)
            if (importPath.startsWith('.') || importPath.startsWith('@/') || importPath.startsWith('src/')) {
              const allImports = [...namedImports, defaultImport, namespaceImport].filter(Boolean);
              fileImports.push(...allImports);

              for (const importedName of allImports) {
                // Find target node with flexible matching
                const targetNode = diagramNodes.find(n => {
                  const nodeName = n.label?.toLowerCase();
                  const importName = importedName.toLowerCase();
                  return (
                    nodeName === importName ||
                    n.id === `interface-${importedName}` ||
                    n.id === `class-${importedName}` ||
                    n.id === `type-${importedName}` ||
                    n.id === `component-${importedName}` ||
                    n.id === `hook-${importedName}` ||
                    // Partial match for hooks (useXxx)
                    (importedName.startsWith('use') && n.label === importedName)
                  );
                });

                if (targetNode) {
                  // Find source node (any node from this file)
                  const sourceNodes = diagramNodes.filter(n => n.path === relativePath);
                  for (const sourceNode of sourceNodes) {
                    // Avoid self-references
                    if (sourceNode.id !== targetNode.id) {
                      // Check if edge already exists
                      const edgeExists = diagramEdges.some(e =>
                        e.source === sourceNode.id && e.target === targetNode.id
                      );
                      if (!edgeExists) {
                        diagramEdges.push({
                          source: sourceNode.id,
                          target: targetNode.id,
                          type: 'dependency',
                          label: 'uses',
                        });
                      }
                    }
                  }
                }
              }
            }
          }

          // Add import count to nodes from this file
          const sourceNodes = diagramNodes.filter(n => n.path === relativePath);
          for (const sourceNode of sourceNodes) {
            sourceNode.importCount = fileImports.length;
          }
        }

        function extractProperties(body: string) {
          const props: any[] = [];
          const propRegex = /(?:readonly\s+)?(\w+)(\?)?:\s*([^;,\n]+)/g;
          let match;
          while ((match = propRegex.exec(body)) !== null) {
            const name = match[1];
            if (!['return', 'const', 'let', 'if', 'else', 'for', 'while'].includes(name)) {
              props.push({
                name,
                type: match[3].trim().slice(0, 30),
                visibility: body.slice(Math.max(0, match.index - 10), match.index).includes('private') ? 'private' : 'public',
                optional: !!match[2],
              });
            }
          }
          return props.slice(0, 8); // Limit to 8 properties
        }

        function extractMethods(body: string) {
          const methods: any[] = [];
          const methodRegex = /(?:public|private|protected)?\s*(?:async\s+)?(\w+)\s*\(([^)]*)\)\s*(?::\s*([^{;]+))?/g;
          let match;
          while ((match = methodRegex.exec(body)) !== null) {
            const name = match[1];
            if (!['if', 'for', 'while', 'switch', 'constructor', 'catch', 'function'].includes(name)) {
              methods.push({
                name,
                params: match[2].split(',').map(p => p.trim().split(':')[0]).filter(Boolean),
                returnType: match[3]?.trim() || 'void',
              });
            }
          }
          return methods.slice(0, 6); // Limit to 6 methods
        }

        scanForClasses(srcPath);

        // Layout: Group by type
        const typeOrder = ['interface', 'type', 'class', 'component', 'hook'];
        const groups = new Map<string, any[]>();
        for (const node of diagramNodes) {
          if (!groups.has(node.type)) groups.set(node.type, []);
          groups.get(node.type)!.push(node);
        }

        let yOffset = 50;
        for (const type of typeOrder) {
          const nodes = groups.get(type) || [];
          const xStart = 400 - (Math.min(nodes.length, 5) * 200) / 2;
          nodes.forEach((node, idx) => {
            node.position = {
              x: xStart + (idx % 5) * 200,
              y: yOffset + Math.floor(idx / 5) * 180,
            };
          });
          if (nodes.length > 0) {
            yOffset += Math.ceil(nodes.length / 5) * 180 + 50;
          }
        }

        return {
          nodes: diagramNodes,
          edges: diagramEdges,
          diagramType: 'class',
          description: 'UML 클래스 다이어그램 - 인터페이스, 타입, 클래스 구조',
        };
      }

      // 데이터 흐름 다이어그램: 상태/Context/Props 흐름
      function generateDataFlowDiagram(srcPath: string) {
        const diagramNodes: any[] = [];
        const diagramEdges: any[] = [];
        const filePattern = /\.(tsx?|jsx?)$/;
        const excludePatterns = [/node_modules/, /\.test\./, /\.spec\./];

        // Track state sources
        const stateStores: any[] = [];
        const contextProviders: any[] = [];
        const apiEndpoints: any[] = [];
        const eventHandlers: any[] = [];

        function scanForDataFlow(dirPath: string, depth = 0) {
          if (depth > 5) return;

          try {
            const entries = fs.readdirSync(dirPath, { withFileTypes: true });

            for (const entry of entries) {
              const fullPath = path.join(dirPath, entry.name);
              if (excludePatterns.some(p => p.test(fullPath))) continue;

              if (entry.isDirectory()) {
                scanForDataFlow(fullPath, depth + 1);
              } else if (entry.isFile() && filePattern.test(entry.name)) {
                try {
                  const content = fs.readFileSync(fullPath, 'utf-8');
                  analyzeDataFlow(content, fullPath);
                } catch { /* ignore */ }
              }
            }
          } catch { /* ignore */ }
        }

        function analyzeDataFlow(content: string, filePath: string) {
          const relativePath = path.relative(srcPath, filePath);
          const fileName = path.basename(filePath, path.extname(filePath));

          // Find Context providers
          const contextMatch = content.match(/createContext|React\.createContext/);
          if (contextMatch) {
            const contextNameMatch = content.match(/export\s+const\s+(\w+Context)/);
            if (contextNameMatch) {
              contextProviders.push({
                id: `context-${contextNameMatch[1]}`,
                label: contextNameMatch[1],
                type: 'context',
                path: relativePath,
                stereotype: '«Context»',
              });
            }
          }

          // Find Zustand/Redux stores
          const storeMatch = content.match(/create\s*\(\s*\(|createStore|configureStore/);
          if (storeMatch || relativePath.includes('store')) {
            const storeNameMatch = content.match(/export\s+(?:const|function)\s+(use\w+Store|\w+Store)/);
            if (storeNameMatch) {
              stateStores.push({
                id: `store-${storeNameMatch[1]}`,
                label: storeNameMatch[1],
                type: 'store',
                path: relativePath,
                stereotype: '«Store»',
              });
            }
          }

          // Find API calls
          const apiMatches = content.matchAll(/fetch\s*\(\s*['"`]([^'"`]+)['"`]|axios\.\w+\s*\(\s*['"`]([^'"`]+)['"`]/g);
          for (const match of apiMatches) {
            const endpoint = match[1] || match[2];
            if (endpoint && !endpoint.startsWith('http')) {
              apiEndpoints.push({
                id: `api-${endpoint.replace(/\//g, '-')}`,
                label: endpoint,
                type: 'api',
                path: relativePath,
                stereotype: '«API»',
              });
            }
          }

          // Find event handlers
          const handlerMatches = content.matchAll(/(?:on|handle)([A-Z]\w+)\s*[:=]/g);
          for (const match of handlerMatches) {
            eventHandlers.push({
              name: match[1],
              file: relativePath,
            });
          }

          // Find hooks usage (data consumers)
          const hookUsages = content.matchAll(/const\s+\{([^}]+)\}\s*=\s*(use\w+)\(\)/g);
          for (const match of hookUsages) {
            const hookName = match[2];
            const vars = match[1].split(',').map(v => v.trim());

            // Create edge from hook to this component
            if (fileName[0] === fileName[0].toUpperCase()) {
              diagramEdges.push({
                source: `hook-${hookName}`,
                target: `consumer-${fileName}`,
                type: 'dependency',
                label: vars.slice(0, 3).join(', '),
              });
            }
          }
        }

        scanForDataFlow(srcPath);

        // Create nodes for each data source type
        // User Input layer
        diagramNodes.push({
          id: 'layer-input',
          label: '사용자 입력 (User Input)',
          type: 'input',
          stereotype: '«Layer»',
          position: { x: 400, y: 50 },
        });

        // API layer
        let xOffset = 100;
        for (const api of apiEndpoints.slice(0, 6)) {
          api.position = { x: xOffset, y: 150 };
          diagramNodes.push(api);
          diagramEdges.push({
            source: 'layer-input',
            target: api.id,
            type: 'dependency',
            label: 'request',
          });
          xOffset += 150;
        }

        // Store layer
        xOffset = 200;
        for (const store of stateStores.slice(0, 5)) {
          store.position = { x: xOffset, y: 300 };
          diagramNodes.push(store);
          // Connect API to stores
          for (const api of apiEndpoints.slice(0, 3)) {
            diagramEdges.push({
              source: api.id,
              target: store.id,
              type: 'dependency',
              label: 'update',
            });
          }
          xOffset += 180;
        }

        // Context layer
        xOffset = 250;
        for (const ctx of contextProviders.slice(0, 4)) {
          ctx.position = { x: xOffset, y: 450 };
          diagramNodes.push(ctx);
          xOffset += 200;
        }

        // Component layer
        diagramNodes.push({
          id: 'layer-components',
          label: '컴포넌트 (Components)',
          type: 'component',
          stereotype: '«Layer»',
          position: { x: 400, y: 600 },
        });

        // Connect stores/context to components
        for (const store of stateStores.slice(0, 3)) {
          diagramEdges.push({
            source: store.id,
            target: 'layer-components',
            type: 'dependency',
            label: 'state',
          });
        }
        for (const ctx of contextProviders.slice(0, 3)) {
          diagramEdges.push({
            source: ctx.id,
            target: 'layer-components',
            type: 'dependency',
            label: 'provide',
          });
        }

        // UI Output layer
        diagramNodes.push({
          id: 'layer-output',
          label: 'UI 렌더링 (Output)',
          type: 'output',
          stereotype: '«Layer»',
          position: { x: 400, y: 750 },
        });

        diagramEdges.push({
          source: 'layer-components',
          target: 'layer-output',
          type: 'dependency',
          label: 'render',
        });

        return {
          nodes: diagramNodes,
          edges: diagramEdges,
          diagramType: 'flow',
          description: '데이터 흐름도 - 상태/Context/API 데이터 흐름',
        };
      }

      // Helper: Get file type from path
      function getFileType(filePath: string): string {
        const name = path.basename(filePath, path.extname(filePath));
        const lowerPath = filePath.toLowerCase();

        if (lowerPath.includes('/hooks/') || name.startsWith('use')) return 'hook';
        if (lowerPath.includes('/components/')) return 'component';
        if (lowerPath.includes('/pages/')) return 'page';
        if (lowerPath.includes('/types/')) return 'type';
        if (lowerPath.includes('/lib/') || lowerPath.includes('/utils/')) return 'util';
        if (lowerPath.includes('/stores/') || lowerPath.includes('/context/')) return 'store';
        if (lowerPath.includes('/api/') || lowerPath.includes('/service/')) return 'api';
        return 'file';
      }
    },
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

function extractDetailedClasses(content: string, filePath: string): any[] {
  const classes: any[] = [];

  // Class extraction with properties and methods
  const classRegex = /(?:export\s+)?(?:abstract\s+)?class\s+(\w+)(?:<[^>]+>)?(?:\s+extends\s+(\w+)(?:<[^>]+>)?)?(?:\s+implements\s+([\w,\s<>]+))?\s*\{/g;
  let match;

  while ((match = classRegex.exec(content)) !== null) {
    const className = match[1];
    const extendsClass = match[2];
    const implementsInterfaces = match[3]?.split(',').map(s => s.trim().split('<')[0]);

    // Find class body
    const classStart = match.index + match[0].length;
    let braceCount = 1;
    let classEnd = classStart;

    for (let i = classStart; i < content.length && braceCount > 0; i++) {
      if (content[i] === '{') braceCount++;
      if (content[i] === '}') braceCount--;
      classEnd = i;
    }

    const classBody = content.slice(classStart, classEnd);

    // Extract properties
    const propRegex = /(?:public|private|protected|readonly)?\s*(?:readonly\s+)?(\w+)\s*[?:]?\s*:\s*([^;=\n]+)/g;
    const properties: any[] = [];
    let propMatch;
    while ((propMatch = propRegex.exec(classBody)) !== null) {
      const propName = propMatch[1];
      // Skip if it's likely a method parameter or local variable
      if (['return', 'const', 'let', 'var', 'if', 'else'].includes(propName)) continue;
      properties.push({
        name: propName,
        type: propMatch[2].trim().replace(/[,;]$/, ''),
        visibility: classBody.slice(Math.max(0, propMatch.index - 15), propMatch.index).includes('private') ? 'private' :
                   classBody.slice(Math.max(0, propMatch.index - 15), propMatch.index).includes('protected') ? 'protected' : 'public',
      });
    }

    // Extract methods with body analysis
    const methodRegex = /(?:public|private|protected)?\s*(?:async\s+)?(\w+)\s*\(([^)]*)\)\s*(?::\s*([^{;]+))?\s*\{/g;
    const methods: any[] = [];
    let methodMatch;
    while ((methodMatch = methodRegex.exec(classBody)) !== null) {
      const methodName = methodMatch[1];
      if (!['if', 'for', 'while', 'switch', 'constructor', 'catch', 'function'].includes(methodName)) {
        // Find method body
        const methodStart = methodMatch.index + methodMatch[0].length;
        let braceCount = 1;
        let methodEnd = methodStart;
        for (let i = methodStart; i < classBody.length && braceCount > 0; i++) {
          if (classBody[i] === '{') braceCount++;
          if (classBody[i] === '}') braceCount--;
          methodEnd = i;
        }
        const methodBody = classBody.slice(methodStart, methodEnd);

        // Analyze method body for this.X accesses (property reads/writes)
        const variableDeps: any[] = [];
        const thisAccessRegex = /this\.(\w+)/g;
        let accessMatch;
        const accessedProps = new Set<string>();
        while ((accessMatch = thisAccessRegex.exec(methodBody)) !== null) {
          const propName = accessMatch[1];
          if (accessedProps.has(propName)) continue;
          accessedProps.add(propName);

          // Check if it's a read or write
          const context = methodBody.slice(Math.max(0, accessMatch.index - 10), accessMatch.index + accessMatch[0].length + 10);
          const isWrite = context.includes('=') && !context.includes('==') && !context.includes('===');
          variableDeps.push({
            property: propName,
            type: isWrite ? 'write' : 'read',
          });
        }

        // Analyze method calls to other methods (this.methodName())
        const methodCallRegex = /this\.(\w+)\s*\(/g;
        const calls: any[] = [];
        let callMatch;
        const calledMethods = new Set<string>();
        while ((callMatch = methodCallRegex.exec(methodBody)) !== null) {
          const calledMethod = callMatch[1];
          if (calledMethods.has(calledMethod)) continue;
          calledMethods.add(calledMethod);
          calls.push({
            method: calledMethod,
            targetClass: className, // Same class for now
          });
        }

        methods.push({
          name: methodName,
          params: methodMatch[2] ? methodMatch[2].split(',').map(p => {
            const trimmed = p.trim();
            const colonIdx = trimmed.indexOf(':');
            return colonIdx > 0 ? trimmed.substring(0, colonIdx).trim() : trimmed;
          }).filter(Boolean) : [],
          returnType: methodMatch[3]?.trim().replace(/[{;]$/, '') || 'void',
          visibility: classBody.slice(Math.max(0, methodMatch.index - 15), methodMatch.index).includes('private') ? 'private' :
                     classBody.slice(Math.max(0, methodMatch.index - 15), methodMatch.index).includes('protected') ? 'protected' : 'public',
          variableDeps: variableDeps.length > 0 ? variableDeps : undefined,
          calls: calls.length > 0 ? calls : undefined,
        });
      }
    }

    classes.push({
      name: className,
      type: 'class',
      extends: extendsClass,
      implements: implementsInterfaces,
      properties,
      methods,
      filePath,
    });
  }

  // Interface extraction with properties and methods
  const interfaceRegex = /(?:export\s+)?interface\s+(\w+)(?:<[^>]+>)?(?:\s+extends\s+([\w,\s<>]+))?\s*\{/g;
  while ((match = interfaceRegex.exec(content)) !== null) {
    const interfaceName = match[1];
    const extendsInterfaces = match[2]?.split(',').map(s => s.trim().split('<')[0]);

    // Find interface body
    const bodyStart = match.index + match[0].length;
    let braceCount = 1;
    let bodyEnd = bodyStart;

    for (let i = bodyStart; i < content.length && braceCount > 0; i++) {
      if (content[i] === '{') braceCount++;
      if (content[i] === '}') braceCount--;
      bodyEnd = i;
    }

    const body = content.slice(bodyStart, bodyEnd);

    // Extract interface properties
    const ifacePropRegex = /(?:readonly\s+)?(\w+)\s*\??\s*:\s*([^;]+)/g;
    const properties: any[] = [];
    let ifacePropMatch;
    while ((ifacePropMatch = ifacePropRegex.exec(body)) !== null) {
      const propName = ifacePropMatch[1];
      // Check if this looks like a method signature
      const propType = ifacePropMatch[2].trim();
      if (propType.includes('=>') || propType.match(/^\([^)]*\)/)) {
        // This is a method
        continue;
      }
      properties.push({
        name: propName,
        type: propType.replace(/[,;]$/, ''),
        visibility: 'public',
      });
    }

    // Extract interface methods
    const ifaceMethodRegex = /(\w+)\s*\(([^)]*)\)\s*:\s*([^;]+)/g;
    const methods: any[] = [];
    let ifaceMethodMatch;
    while ((ifaceMethodMatch = ifaceMethodRegex.exec(body)) !== null) {
      methods.push({
        name: ifaceMethodMatch[1],
        params: ifaceMethodMatch[2] ? ifaceMethodMatch[2].split(',').map(p => {
          const trimmed = p.trim();
          const colonIdx = trimmed.indexOf(':');
          return colonIdx > 0 ? trimmed.substring(0, colonIdx).trim() : trimmed;
        }).filter(Boolean) : [],
        returnType: ifaceMethodMatch[3]?.trim().replace(/[;,]$/, '') || 'void',
        visibility: 'public',
      });
    }

    classes.push({
      name: interfaceName,
      type: 'interface',
      extends: extendsInterfaces?.[0],
      implements: extendsInterfaces,
      properties,
      methods,
      filePath,
    });
  }

  // Type alias extraction
  const typeRegex = /(?:export\s+)?type\s+(\w+)(?:<[^>]+>)?\s*=\s*([^;]+)/g;
  while ((match = typeRegex.exec(content)) !== null) {
    const typeName = match[1];
    const typeValue = match[2].trim();

    // Try to extract properties from object type
    const properties: any[] = [];
    if (typeValue.startsWith('{')) {
      const objPropRegex = /(\w+)\s*\??\s*:\s*([^;,}]+)/g;
      let objMatch;
      while ((objMatch = objPropRegex.exec(typeValue)) !== null) {
        properties.push({
          name: objMatch[1],
          type: objMatch[2].trim(),
          visibility: 'public',
        });
      }
    }

    classes.push({
      name: typeName,
      type: 'type',
      properties,
      methods: [],
      filePath,
    });
  }

  // Enum extraction
  const enumRegex = /(?:export\s+)?(?:const\s+)?enum\s+(\w+)\s*\{([^}]+)\}/g;
  while ((match = enumRegex.exec(content)) !== null) {
    const enumName = match[1];
    const enumBody = match[2];
    const values = enumBody.split(',').map(v => {
      const trimmed = v.trim();
      const eqIdx = trimmed.indexOf('=');
      return { name: eqIdx > 0 ? trimmed.substring(0, eqIdx).trim() : trimmed, type: 'enum-value', visibility: 'public' };
    }).filter(v => v.name);

    classes.push({
      name: enumName,
      type: 'enum',
      properties: values,
      methods: [],
      filePath,
    });
  }

  return classes;
}

function generateMermaidCode(type: string, data: any): string {
  switch (type) {
    case 'dependency':
      return generateDependencyMermaid(data);
    case 'class':
      return generateClassMermaid(data);
    case 'flowchart':
      return generateFlowchartMermaid(data);
    default:
      return 'graph TD\n    A[Start] --> B[End]';
  }
}

function generateDependencyMermaid(data: DependencyGraph): string {
  const lines = ['flowchart TD'];

  // Group nodes by folder
  const folders = new Map<string, DependencyNode[]>();
  for (const node of data.nodes) {
    const folder = node.folder || 'root';
    if (!folders.has(folder)) {
      folders.set(folder, []);
    }
    folders.get(folder)!.push(node);
  }

  // Add subgraphs for each folder
  for (const [folder, nodes] of folders) {
    lines.push(`    subgraph ${folder}`);
    for (const node of nodes) {
      const style = node.hasCircular ? ':::circular' : node.isOrphan ? ':::orphan' : '';
      lines.push(`        ${node.id}[${node.label}]${style}`);
    }
    lines.push('    end');
  }

  // Add edges
  for (const edge of data.edges) {
    const arrow = edge.type === 'circular' ? '-.->|circular|' : '-->';
    lines.push(`    ${edge.source} ${arrow} ${edge.target}`);
  }

  // Add styles
  lines.push('    classDef circular fill:#ef4444,stroke:#b91c1c');
  lines.push('    classDef orphan fill:#eab308,stroke:#a16207');

  return lines.join('\n');
}

// Analyze relationships between classes (composition, aggregation, dependency)
function analyzeClassRelationships(classes: any[]): any[] {
  const relationships: any[] = [];
  const classNames = new Set(classes.map(c => c.name));

  for (const cls of classes) {
    if (cls.type !== 'class' && cls.type !== 'interface') continue;

    // Check property types for composition/aggregation
    for (const prop of cls.properties || []) {
      const propType = prop.type?.replace(/[\[\]<>?|&]/g, ' ').split(/\s+/);
      for (const typePart of propType) {
        const cleanType = typePart.trim();
        if (cleanType && classNames.has(cleanType) && cleanType !== cls.name) {
          // Determine if it's composition or aggregation based on naming/context
          const isArray = prop.type.includes('[]') || prop.type.includes('Array');
          relationships.push({
            from: cls.name,
            to: cleanType,
            type: isArray ? 'aggregation' : 'composition',
            label: prop.name,
            via: 'property',
          });
        }
      }
    }

    // Check method parameters for dependency relationships
    for (const method of cls.methods || []) {
      // Check return type
      const returnType = method.returnType?.replace(/[\[\]<>?|&]/g, ' ').split(/\s+/) || [];
      for (const typePart of returnType) {
        const cleanType = typePart.trim();
        if (cleanType && classNames.has(cleanType) && cleanType !== cls.name) {
          relationships.push({
            from: cls.name,
            to: cleanType,
            type: 'returns',
            label: method.name,
            via: 'return',
          });
        }
      }

      // Check parameter types
      for (const param of method.params || []) {
        // Extract type from param if it has type annotation
        const paramParts = param.split(':');
        if (paramParts.length > 1) {
          const paramType = paramParts[1].replace(/[\[\]<>?|&]/g, ' ').split(/\s+/);
          for (const typePart of paramType) {
            const cleanType = typePart.trim();
            if (cleanType && classNames.has(cleanType) && cleanType !== cls.name) {
              relationships.push({
                from: cls.name,
                to: cleanType,
                type: 'uses',
                label: method.name,
                via: 'parameter',
              });
            }
          }
        }
      }

      // Check method calls if we have method body analysis
      if (method.calls) {
        for (const call of method.calls) {
          if (classNames.has(call.targetClass) && call.targetClass !== cls.name) {
            relationships.push({
              from: cls.name,
              to: call.targetClass,
              type: 'calls',
              label: `${method.name}→${call.method}`,
              via: 'method-call',
            });
          }
        }
      }

      // Check variable dependencies if we have them
      if (method.variableDeps) {
        for (const dep of method.variableDeps) {
          if (dep.type === 'read') {
            relationships.push({
              from: method.name,
              to: dep.property,
              type: 'reads',
              label: dep.property,
              via: 'variable',
            });
          } else if (dep.type === 'write') {
            relationships.push({
              from: method.name,
              to: dep.property,
              type: 'mutates',
              label: dep.property,
              via: 'variable',
            });
          }
        }
      }
    }
  }

  // Deduplicate relationships
  const seen = new Set();
  return relationships.filter(r => {
    const key = `${r.from}-${r.to}-${r.type}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function generateClassMermaid(classes: any[]): string {
  // Use direction TB for better hierarchical layout (top-bottom, spread horizontally)
  const lines = ['classDiagram', '    direction TB'];
  const addedRelationships = new Set();

  // Analyze rich relationships
  const relationships = analyzeClassRelationships(classes);

  for (const cls of classes) {
    if (cls.type === 'class') {
      lines.push(`    class ${cls.name} {`);

      for (const prop of cls.properties || []) {
        const vis = prop.visibility === 'private' ? '-' : prop.visibility === 'protected' ? '#' : '+';
        // Sanitize type for Mermaid
        const safeType = sanitizeTypeForMermaid(prop.type);
        lines.push(`        ${vis}${prop.name}: ${safeType}`);
      }

      for (const method of cls.methods || []) {
        const vis = method.visibility === 'private' ? '-' : method.visibility === 'protected' ? '#' : '+';
        const safeReturn = sanitizeTypeForMermaid(method.returnType);
        lines.push(`        ${vis}${method.name}(${method.params.join(', ')}): ${safeReturn}`);
      }

      lines.push('    }');

      // Inheritance
      if (cls.extends) {
        const key = `${cls.extends}-${cls.name}-inheritance`;
        if (!addedRelationships.has(key)) {
          lines.push(`    ${cls.extends} <|-- ${cls.name}`);
          addedRelationships.add(key);
        }
      }

      // Implementation
      if (cls.implements) {
        for (const impl of cls.implements) {
          const key = `${impl}-${cls.name}-implementation`;
          if (!addedRelationships.has(key)) {
            lines.push(`    ${impl} <|.. ${cls.name}`);
            addedRelationships.add(key);
          }
        }
      }
    } else if (cls.type === 'interface') {
      lines.push(`    class ${cls.name} {`);
      lines.push(`        <<interface>>`);

      // Add interface properties and methods
      for (const prop of cls.properties || []) {
        const safeType = sanitizeTypeForMermaid(prop.type);
        lines.push(`        +${prop.name}: ${safeType}`);
      }
      for (const method of cls.methods || []) {
        const safeReturn = sanitizeTypeForMermaid(method.returnType);
        lines.push(`        +${method.name}(${method.params.join(', ')}): ${safeReturn}`);
      }

      lines.push('    }');

      // Interface extends
      if (cls.extends) {
        const key = `${cls.extends}-${cls.name}-extends`;
        if (!addedRelationships.has(key)) {
          lines.push(`    ${cls.extends} <|-- ${cls.name}`);
          addedRelationships.add(key);
        }
      }
    } else if (cls.type === 'enum') {
      lines.push(`    class ${cls.name} {`);
      lines.push(`        <<enumeration>>`);
      for (const prop of cls.properties || []) {
        lines.push(`        ${prop.name}`);
      }
      lines.push('    }');
    } else if (cls.type === 'type') {
      lines.push(`    class ${cls.name} {`);
      lines.push(`        <<type>>`);
      for (const prop of cls.properties || []) {
        const safeType = sanitizeTypeForMermaid(prop.type);
        lines.push(`        +${prop.name}: ${safeType}`);
      }
      lines.push('    }');
    }
  }

  // Add rich relationships with labels
  for (const rel of relationships) {
    const key = `${rel.from}-${rel.to}-${rel.type}`;
    if (addedRelationships.has(key)) continue;
    addedRelationships.add(key);

    let arrow = '';
    let labelText = rel.label ? ` : ${rel.label}` : '';

    switch (rel.type) {
      case 'composition':
        arrow = '*--';  // Filled diamond (strong ownership)
        break;
      case 'aggregation':
        arrow = 'o--';  // Empty diamond (weak reference)
        break;
      case 'uses':
        arrow = '..>';  // Dashed arrow (dependency)
        labelText = rel.label ? ` : uses in ${rel.label}` : ' : uses';
        break;
      case 'returns':
        arrow = '-->';  // Solid arrow
        labelText = rel.label ? ` : returns from ${rel.label}` : ' : returns';
        break;
      case 'calls':
        arrow = '..>';  // Dashed arrow for method calls
        break;
      default:
        arrow = '--';
    }

    // Sanitize label for Mermaid
    const safeLabel = labelText.replace(/[<>|"]/g, '');
    lines.push(`    ${rel.from} ${arrow} ${rel.to}${safeLabel}`);
  }

  return lines.join('\n');
}

// Sanitize type strings for Mermaid compatibility
function sanitizeTypeForMermaid(type: string): string {
  if (!type) return 'any';

  // Handle union types: 'user' | 'assistant' -> user_or_assistant
  if (type.includes('|')) {
    const parts = type.split('|').map(p => p.trim().replace(/['"]/g, ''));
    return parts.slice(0, 2).join('_or_') + (parts.length > 2 ? '_etc' : '');
  }

  // Handle generics: Array<string> -> Array
  if (type.includes('<')) {
    return type.split('<')[0];
  }

  // Remove problematic characters
  const result = type
    .replace(/[\[\]]/g, 'Array')
    .replace(/[<>]/g, '')
    .replace(/['"]/g, '')
    .replace(/\s+/g, '_')
    .replace(/[|&]/g, '_');

  return result.slice(0, 25) || 'any';
}

function generateFlowchartMermaid(data: any): string {
  return `flowchart TD
    ${data.nodes?.map((n: any) => `${n.id}[${n.label}]`).join('\n    ') || 'A[Start]'}
    ${data.edges?.map((e: any) => `${e.source} --> ${e.target}`).join('\n    ') || 'A --> B[End]'}`;
}
// @ts-nocheck
