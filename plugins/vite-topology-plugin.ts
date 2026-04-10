/**
 * Vite Topology Plugin
 * Provides mock /api/system/topology endpoint for development
 * Falls back to NCO backend when available
 *
 * Also provides workspace-specific topology at /api/system/topology/workspace
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';

interface TopologyNode {
  id: string;
  type:
    | 'service'
    | 'database'
    | 'worker'
    | 'frontend'
    | 'external'
    | 'entry'
    | 'page'
    | 'component'
    | 'hook'
    | 'store'
    | 'lib'
    | 'type'
    | 'api';
  label: string;
  status: 'active' | 'idle' | 'working' | 'offline' | 'error';
  port?: number;
  path?: string;
  description?: string;
  descriptionKo?: string;
  queueName?: string;
  queueStats?: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  };
  pid?: number | null;
  cpu?: number;
  memory?: number;
  uptime?: number | null;
  fileCount?: number;
  linesOfCode?: number;
  imports?: string[];
  exports?: string[];
}

interface TopologyEdge {
  id: string;
  source: string;
  target: string;
  type: 'http' | 'websocket' | 'pub-sub' | 'queue' | 'database' | 'sync';
  label: string;
  protocol?: string;
  bidirectional?: boolean;
}

const AI_PROVIDERS = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];

// Check if NCO backend is running
async function checkNCOBackend(): Promise<boolean> {
  try {
    const res = await fetch('http://localhost:6200/health', {
      signal: AbortSignal.timeout(1000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// Layout constants for NCO architecture diagram
const LAYOUT = {
  CENTER_X: 450,
  DASHBOARD_Y: 50,
  MIDDLEWARE_Y: 200,
  DATA_LAYER_Y: 350,
  WORKERS_Y: 520,
  NODE_SPACING: 220,
  WORKER_SPACING: 160,
};

// Worker display names with proper formatting
const WORKER_NAMES: Record<string, { label: string; labelKo: string }> = {
  gemini: { label: 'Gemini Worker', labelKo: 'Gemini 워커' },
  codex: { label: 'Codex Worker', labelKo: 'Codex 워커' },
  ollama: { label: 'Ollama Worker', labelKo: 'Ollama 워커' },
  'claude-code': { label: 'Claude code Worker', labelKo: 'Claude 워커' },
  copilot: { label: 'Copilot Worker', labelKo: 'Copilot 워커' },
  'cursor-agent': { label: 'Cursor agent Worker', labelKo: 'Cursor 워커' },
  aider: { label: 'Aider', labelKo: '에이더' },
};

// Generate mock topology data with proper NCO architecture layout
function generateMockTopology() {
  const nodes: (TopologyNode & { position?: { x: number; y: number } })[] = [
    // Layer 1: Dashboard (Top Center)
    {
      id: 'dashboard',
      type: 'frontend',
      label: 'Dashboard',
      port: 6260,
      status: 'active',
      description: 'React frontend application',
      descriptionKo: 'React 프론트엔드 애플리케이션',
      position: { x: LAYOUT.CENTER_X, y: LAYOUT.DASHBOARD_Y },
    },
    // Layer 2: API Gateway and WebSocket Server (side by side)
    {
      id: 'api-gateway',
      type: 'service',
      label: 'API Gateway',
      port: 6200,
      status: 'active',
      description: 'Express REST API Server',
      descriptionKo: 'Express REST API 서버',
      position: {
        x: LAYOUT.CENTER_X - LAYOUT.NODE_SPACING / 2,
        y: LAYOUT.MIDDLEWARE_Y,
      },
    },
    {
      id: 'websocket-server',
      type: 'service',
      label: 'WebSocket Server',
      port: 6201,
      status: 'active',
      description: 'Real-time event streaming',
      descriptionKo: '실시간 이벤트 스트리밍',
      position: {
        x: LAYOUT.CENTER_X + LAYOUT.NODE_SPACING / 2,
        y: LAYOUT.MIDDLEWARE_Y,
      },
    },
    // Layer 3: Data Layer (SQLite left, Redis center)
    {
      id: 'sqlite',
      type: 'database',
      label: 'SQLite DB',
      path: path.join(process.cwd(), 'db', 'nco.db'),
      status: 'active',
      description: 'Persistent data storage',
      descriptionKo: '영구 데이터 저장소',
      position: {
        x: LAYOUT.CENTER_X - LAYOUT.NODE_SPACING,
        y: LAYOUT.DATA_LAYER_Y,
      },
    },
    {
      id: 'redis',
      type: 'database',
      label: 'Redis',
      port: 6379,
      status: 'active',
      description: 'Message broker & BullMQ queues',
      descriptionKo: '메시지 브로커 & BullMQ 큐',
      position: { x: LAYOUT.CENTER_X, y: LAYOUT.DATA_LAYER_Y },
    },
  ];

  // Layer 4: Worker nodes (6 workers in a row)
  const workerCount = AI_PROVIDERS.length;
  const totalWorkerWidth = (workerCount - 1) * LAYOUT.WORKER_SPACING;
  const workerStartX = LAYOUT.CENTER_X - totalWorkerWidth / 2;

  for (let i = 0; i < AI_PROVIDERS.length; i++) {
    const ai = AI_PROVIDERS[i];
    const statuses: Array<'idle' | 'working' | 'offline'> = ['idle', 'working', 'offline'];
    const randomStatus = statuses[Math.floor(Math.random() * 3)];
    const workerInfo = WORKER_NAMES[ai] || {
      label: `${ai} Worker`,
      labelKo: `${ai} 워커`,
    };

    nodes.push({
      id: `worker-${ai}`,
      type: 'worker',
      label: workerInfo.label,
      status: randomStatus,
      description: `AI Worker for ${ai}`,
      descriptionKo: workerInfo.labelKo,
      queueName: `nco-${ai}`,
      queueStats: {
        waiting: Math.floor(Math.random() * 5),
        active: randomStatus === 'working' ? 1 : 0,
        completed: Math.floor(Math.random() * 100),
        failed: Math.floor(Math.random() * 3),
      },
      pid: randomStatus !== 'offline' ? Math.floor(Math.random() * 90000) + 10000 : null,
      cpu:
        randomStatus === 'working'
          ? Math.floor(Math.random() * 50) + 20
          : Math.floor(Math.random() * 5),
      memory: Math.floor(Math.random() * 500) * 1024 * 1024,
      uptime: randomStatus !== 'offline' ? Date.now() - Math.floor(Math.random() * 86400000) : null,
      position: {
        x: workerStartX + i * LAYOUT.WORKER_SPACING,
        y: LAYOUT.WORKERS_Y,
      },
    });
  }

  const edges: TopologyEdge[] = [
    // Dashboard -> API Gateway (REST API)
    {
      id: 'e-dash-api',
      source: 'dashboard',
      target: 'api-gateway',
      type: 'http',
      label: 'REST API',
      protocol: 'HTTP',
      bidirectional: false,
    },
    // Dashboard -> WebSocket Server (Real-time Events)
    {
      id: 'e-dash-ws',
      source: 'dashboard',
      target: 'websocket-server',
      type: 'websocket',
      label: 'Real-time Events',
      protocol: 'WebSocket',
      bidirectional: true,
    },
    // API Gateway -> SQLite (Persist Data)
    {
      id: 'e-api-sqlite',
      source: 'api-gateway',
      target: 'sqlite',
      type: 'database',
      label: 'persist Data',
      protocol: 'SQLite',
      bidirectional: false,
    },
    // API Gateway -> Redis (Job Queue BullMQ)
    {
      id: 'e-api-redis',
      source: 'api-gateway',
      target: 'redis',
      type: 'pub-sub',
      label: 'Job Queue (BullMQ)',
      protocol: 'Redis',
      bidirectional: true,
    },
    // WebSocket Server -> Redis (Event Pub/Sub)
    {
      id: 'e-ws-redis',
      source: 'websocket-server',
      target: 'redis',
      type: 'pub-sub',
      label: 'Event Pub/Sub',
      protocol: 'Redis',
      bidirectional: true,
    },
  ];

  // Redis -> Worker edges (BullMQ queues)
  for (const ai of AI_PROVIDERS) {
    edges.push({
      id: `e-redis-worker-${ai}`,
      source: 'redis',
      target: `worker-${ai}`,
      type: 'queue',
      label: `nco-${ai}-que`,
      protocol: 'BullMQ',
      bidirectional: false,
    });
  }

  const stats = {
    totalNodes: nodes.length,
    totalEdges: edges.length,
    activeServices: nodes.filter((n) => n.status === 'active').length,
    workingWorkers: nodes.filter((n) => n.status === 'working').length,
    idleWorkers: nodes.filter((n) => n.status === 'idle').length,
    offlineWorkers: nodes.filter((n) => n.type === 'worker' && n.status === 'offline').length,
    totalQueuedJobs: nodes.reduce((sum, n) => sum + (n.queueStats?.waiting || 0), 0),
    totalActiveJobs: nodes.reduce((sum, n) => sum + (n.queueStats?.active || 0), 0),
  };

  return { nodes, edges, stats };
}

// ============================================================================
// Workspace Topology Generation
// ============================================================================

interface FolderInfo {
  name: string;
  path: string;
  files: string[];
  totalLines: number;
}

function scanWorkspaceStructure(workspacePath: string): {
  folders: Map<string, FolderInfo>;
  files: Map<
    string,
    {
      path: string;
      folder: string;
      lines: number;
      imports: string[];
      exports: string[];
    }
  >;
} {
  const folders = new Map<string, FolderInfo>();
  const files = new Map<
    string,
    {
      path: string;
      folder: string;
      lines: number;
      imports: string[];
      exports: string[];
    }
  >();

  // Determine src path
  let srcPath = workspacePath;
  const possibleSrc = path.join(workspacePath, 'src');
  if (fs.existsSync(possibleSrc)) {
    srcPath = possibleSrc;
  }

  // File patterns to scan
  const filePattern = /\.(tsx?|jsx?|vue|svelte)$/;
  const excludePatterns = [/node_modules/, /\.git/, /dist/, /build/, /\.next/];

  function scanDir(dirPath: string, depth: number = 0) {
    if (depth > 5) return;

    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        const relativePath = path.relative(srcPath, fullPath);

        // Skip excluded
        if (excludePatterns.some((p) => p.test(fullPath))) continue;

        if (entry.isDirectory()) {
          // Track folder
          const folderKey = relativePath || 'root';
          if (!folders.has(folderKey)) {
            folders.set(folderKey, {
              name: entry.name,
              path: fullPath,
              files: [],
              totalLines: 0,
            });
          }
          scanDir(fullPath, depth + 1);
        } else if (entry.isFile() && filePattern.test(entry.name)) {
          try {
            const content = fs.readFileSync(fullPath, 'utf-8');
            const lines = content.split('\n').length;
            const folderKey = path.dirname(relativePath) || 'root';

            // Extract imports
            const imports: string[] = [];
            const importRegex =
              /import\s+(?:(?:\{[^}]+\}|\*\s+as\s+\w+|\w+)\s+from\s+)?['"]([^'"]+)['"]/g;
            let match;
            while ((match = importRegex.exec(content)) !== null) {
              imports.push(match[1]);
            }

            // Extract exports
            const exports: string[] = [];
            const exportRegex =
              /export\s+(?:default\s+)?(?:function|class|const|let|var|interface|type|enum)\s+(\w+)/g;
            while ((match = exportRegex.exec(content)) !== null) {
              exports.push(match[1]);
            }

            files.set(relativePath, {
              path: fullPath,
              folder: folderKey,
              lines,
              imports,
              exports,
            });

            // Add to folder
            if (!folders.has(folderKey)) {
              folders.set(folderKey, {
                name: path.basename(path.dirname(fullPath)),
                path: path.dirname(fullPath),
                files: [],
                totalLines: 0,
              });
            }
            const folder = folders.get(folderKey)!;
            folder.files.push(relativePath);
            folder.totalLines += lines;
          } catch {
            // Skip unreadable files
          }
        }
      }
    } catch {
      // Skip unreadable directories
    }
  }

  scanDir(srcPath);
  return { folders, files };
}

function generateWorkspaceTopology(workspacePath: string) {
  const { folders, files } = scanWorkspaceStructure(workspacePath);
  const workspaceName = path.basename(workspacePath);

  const nodes: TopologyNode[] = [];
  const edges: TopologyEdge[] = [];

  // Type descriptions and hierarchy levels (for layout)
  // Level 0 = top, higher levels = lower on screen
  const typeConfig: Record<string, { en: string; ko: string; level: number; order: number }> = {
    entry: {
      en: '진입점 (Entry)',
      ko: '애플리케이션 진입점',
      level: 1,
      order: 0,
    },
    page: { en: '페이지 (Pages)', ko: '페이지/라우트', level: 2, order: 0 },
    component: {
      en: '컴포넌트 (Components)',
      ko: 'UI 컴포넌트',
      level: 3,
      order: 1,
    },
    hook: { en: '훅 (Hooks)', ko: '커스텀 훅', level: 4, order: 0 },
    store: { en: '상태관리 (Store)', ko: '상태 관리', level: 4, order: 1 },
    api: { en: 'API 레이어', ko: 'API/서비스', level: 4, order: 2 },
    lib: { en: '라이브러리 (Lib)', ko: '유틸리티', level: 5, order: 0 },
    type: { en: '타입 (Types)', ko: '타입 정의', level: 5, order: 1 },
  };

  // Layout constants
  const LEVEL_HEIGHT = 150; // Vertical spacing between levels
  const NODE_WIDTH = 200; // Horizontal spacing between nodes
  const CENTER_X = 400; // Center X position
  const START_Y = 50; // Starting Y position

  // Determine node type from folder/file
  function getNodeType(folderName: string, fileName: string): TopologyNode['type'] {
    const lowerFolder = folderName.toLowerCase();
    const lowerFile = fileName.toLowerCase();

    if (lowerFile === 'app.tsx' || lowerFile === 'main.tsx' || lowerFile === 'index.tsx')
      return 'entry';
    if (
      lowerFolder.includes('page') ||
      lowerFolder.includes('route') ||
      lowerFolder.includes('view')
    )
      return 'page';
    if (lowerFolder.includes('hook') || lowerFile.startsWith('use')) return 'hook';
    if (lowerFolder.includes('store') || lowerFolder.includes('context')) return 'store';
    if (lowerFolder.includes('type')) return 'type';
    if (
      lowerFolder.includes('lib') ||
      lowerFolder.includes('util') ||
      lowerFolder.includes('helper')
    )
      return 'lib';
    if (lowerFolder.includes('api') || lowerFolder.includes('service')) return 'api';
    if (lowerFolder.includes('component')) return 'component';
    return 'component';
  }

  // Create folder-based nodes
  const folderNodes = new Map<string, string>();

  // Root entry point (Level 0, centered)
  nodes.push({
    id: 'workspace-root',
    type: 'frontend',
    label: workspaceName,
    status: 'active',
    path: workspacePath,
    description: `Workspace: ${workspaceName}`,
    descriptionKo: `워크스페이스: ${workspaceName}`,
    fileCount: files.size,
    linesOfCode: Array.from(files.values()).reduce((sum, f) => sum + f.lines, 0),
    // Position hint for layout
    position: { x: CENTER_X, y: START_Y },
  } as TopologyNode & { position: { x: number; y: number } });

  // Group files by folder type
  const folderGroups = new Map<
    string,
    { files: string[]; lines: number; type: TopologyNode['type'] }
  >();

  for (const [filePath, fileInfo] of files) {
    const folderName = fileInfo.folder === 'root' ? '' : fileInfo.folder;
    const fileName = path.basename(filePath);
    const nodeType = getNodeType(folderName, fileName);

    // Group by type
    const groupKey = nodeType as string;
    if (!folderGroups.has(groupKey)) {
      folderGroups.set(groupKey, { files: [], lines: 0, type: nodeType });
    }
    const group = folderGroups.get(groupKey)!;
    group.files.push(filePath);
    group.lines += fileInfo.lines;
  }

  // Calculate positions for each level
  const levelNodes = new Map<number, string[]>();
  for (const [groupKey] of folderGroups) {
    const config = typeConfig[groupKey] || { level: 3, order: 0 };
    if (!levelNodes.has(config.level)) {
      levelNodes.set(config.level, []);
    }
    levelNodes.get(config.level)!.push(groupKey);
  }

  // Sort nodes within each level by order
  for (const [_level, nodeKeys] of levelNodes) {
    nodeKeys.sort((a, b) => {
      const configA = typeConfig[a] || { order: 0 };
      const configB = typeConfig[b] || { order: 0 };
      return configA.order - configB.order;
    });
  }

  // Create nodes for each group with calculated positions
  for (const [groupKey, group] of folderGroups) {
    const config = typeConfig[groupKey] || {
      en: groupKey,
      ko: groupKey,
      level: 3,
      order: 0,
    };
    const nodeId = `group-${groupKey}`;

    // Calculate position based on level and order within level
    const nodesAtLevel = levelNodes.get(config.level) || [];
    const indexAtLevel = nodesAtLevel.indexOf(groupKey);
    const totalAtLevel = nodesAtLevel.length;

    // Center nodes horizontally within their level
    const levelWidth = totalAtLevel * NODE_WIDTH;
    const startX = CENTER_X - levelWidth / 2 + NODE_WIDTH / 2;
    const x = startX + indexAtLevel * NODE_WIDTH;
    const y = START_Y + config.level * LEVEL_HEIGHT;

    nodes.push({
      id: nodeId,
      type: group.type,
      label: config.en,
      status: 'active',
      description: `${group.files.length} files, ${group.lines.toLocaleString()} lines`,
      descriptionKo: `${group.files.length}개 파일, ${group.lines.toLocaleString()} 라인`,
      fileCount: group.files.length,
      linesOfCode: group.lines,
      // Position hint for layout
      position: { x, y },
    } as TopologyNode & { position: { x: number; y: number } });

    folderNodes.set(groupKey, nodeId);
  }

  // Only connect root to entry point (cleaner hierarchy)
  const entryNodeId = folderNodes.get('entry');
  if (entryNodeId) {
    edges.push({
      id: 'e-root-entry',
      source: 'workspace-root',
      target: entryNodeId,
      type: 'sync',
      label: '시작',
      bidirectional: false,
    });
  }

  // Create inter-group edges based on imports
  const groupImports = new Map<string, Set<string>>();

  for (const [filePath, fileInfo] of files) {
    const fileName = path.basename(filePath);
    const sourceType = getNodeType(fileInfo.folder, fileName);

    for (const importPath of fileInfo.imports) {
      // Skip external imports
      if (!importPath.startsWith('.') && !importPath.startsWith('@/')) continue;

      // Try to find the target file
      let targetFile: string | undefined;
      for (const [fp] of files) {
        if (importPath.includes(path.basename(fp, path.extname(fp)))) {
          targetFile = fp;
          break;
        }
      }

      if (targetFile) {
        const targetInfo = files.get(targetFile);
        if (targetInfo) {
          const targetType = getNodeType(targetInfo.folder, path.basename(targetFile));
          if (sourceType !== targetType) {
            const key = `${sourceType}->${targetType}`;
            if (!groupImports.has(key)) {
              groupImports.set(key, new Set());
            }
            groupImports.get(key)!.add(`${filePath} -> ${targetFile}`);
          }
        }
      }
    }
  }

  // Add import edges between groups
  for (const [key, imports] of groupImports) {
    const [source, target] = key.split('->');
    const sourceNode = folderNodes.get(source);
    const targetNode = folderNodes.get(target);

    if (sourceNode && targetNode) {
      edges.push({
        id: `e-import-${source}-${target}`,
        source: sourceNode,
        target: targetNode,
        type: 'http',
        label: `${imports.size} imports`,
        protocol: 'import',
        bidirectional: false,
      });
    }
  }

  const stats = {
    totalNodes: nodes.length,
    totalEdges: edges.length,
    totalFiles: files.size,
    totalFolders: folders.size,
    totalLines: Array.from(files.values()).reduce((sum, f) => sum + f.lines, 0),
    byType: Object.fromEntries(
      Array.from(folderGroups.entries()).map(([k, v]) => [
        k,
        { files: v.files.length, lines: v.lines },
      ])
    ),
  };

  return { nodes, edges, stats, workspaceName };
}

export default function topologyPlugin(): Plugin {
  return {
    name: 'vite-topology-plugin',
    configureServer(server: ViteDevServer) {
      // IMPORTANT: Register workspace endpoint FIRST (more specific path)
      // Workspace-specific topology endpoint
      server.middlewares.use('/api/system/topology/workspace', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          // Parse query parameters
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const workspacePath = url.searchParams.get('workspace') || '/mnt/d/NCO-Dashboard';

          console.log(`[TopologyPlugin] Generating workspace topology for: ${workspacePath}`);

          const { nodes, edges, stats, workspaceName } = generateWorkspaceTopology(workspacePath);

          res.setHeader('Content-Type', 'application/json');
          res.setHeader('X-Data-Source', 'workspace-scan');
          res.end(
            JSON.stringify({
              success: true,
              timestamp: Date.now(),
              workspaceName,
              nodes,
              edges,
              stats,
            })
          );
        } catch (error) {
          console.error('[TopologyPlugin] Workspace topology error:', error);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: error instanceof Error ? error.message : 'Topology generation failed',
            })
          );
        }
      });

      console.log(
        '[TopologyPlugin] ✅ Workspace topology endpoint: GET /api/system/topology/workspace'
      );

      // Main NCO topology endpoint (registered AFTER workspace endpoint)
      server.middlewares.use('/api/system/topology', async (req, res, next) => {
        if (req.method !== 'GET') {
          return next();
        }

        // Skip if this is a workspace request (already handled)
        if (req.url?.includes('/workspace')) {
          return next();
        }

        // Always use enhanced mock data for visual NCO architecture diagram
        // This includes proper positions and Korean descriptions
        // NCO backend data is used for real-time stats but doesn't have layout info
        const { nodes, edges, stats } = generateMockTopology();

        // Merge with real-time stats from NCO if available
        const ncoAvailable = await checkNCOBackend();
        if (ncoAvailable) {
          try {
            const ncoRes = await fetch('http://localhost:6200/api/system/topology');
            const ncoData = (await ncoRes.json()) as {
              success?: boolean;
              nodes?: any[];
              stats?: any;
            };
            // Merge real-time worker status from NCO
            if (ncoData.success && ncoData.nodes) {
              for (const ncoNode of ncoData.nodes) {
                const mockNode = nodes.find((n) => n.id === ncoNode.id);
                if (mockNode) {
                  // Update real-time stats while keeping positions
                  mockNode.status = ncoNode.status;
                  mockNode.queueStats = ncoNode.queueStats;
                  mockNode.cpu = ncoNode.cpu;
                  mockNode.memory = ncoNode.memory;
                  mockNode.pid = ncoNode.pid;
                }
              }
              // Update aggregate stats
              Object.assign(stats, ncoData.stats);
            }
          } catch (error) {
            console.warn('[TopologyPlugin] NCO stats merge failed, using mock stats');
          }
        }

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('X-Data-Source', 'mock');
        res.end(
          JSON.stringify({
            success: true,
            timestamp: Date.now(),
            nodes,
            edges,
            stats,
            _mock: true,
            _message: 'Mock data - NCO backend not available',
          })
        );
      });

      console.log('[TopologyPlugin] System topology API endpoint registered');
    },
  };
}
