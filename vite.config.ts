/**
 * NCO Dashboard - Vite Configuration
 *
 * Performance Optimized v4.0 (2026-02-02)
 *
 * Smart Default Mode:
 * - Essential plugins load immediately (10 plugins)
 * - Core API plugins load after server listening (deferred)
 * - TIER 2/3 plugins load only with NCO_FULL_PLUGINS=true
 *
 * Modes:
 * - Default (Smart):   10 immediate + 7 deferred  → <30s startup
 * - ULTRA_FAST:         4 plugins                  → <10s startup
 * - PERFORMANCE:       16 plugins                  → ~45s startup
 * - FULL:             40-50 plugins                → 2-3min startup
 *
 * Before v4.0: 40-50 plugins, all static imports, 10+ min on WSL2
 * After v4.0:  10 immediate + deferred, dynamic imports, <30s on WSL2
 *
 * WSL2 9p (/mnt/): config does NOT read .nco-workspace or load db-manager at parse time.
 * Feature flags and featureFlagSyncPlugin are loaded only when needed (FULL/PERFORMANCE or inside resolvePlugins).
 * If startup is still slow, check logs: "Config callback start" → "resolvePlugins done" → "Plugin setup" → "Server ready".
 * Option: NCO_ULTRA_FAST=true for minimal plugins; or run project from WSL native fs (e.g. ~/nco-dashboard).
 */

import { defineConfig, type Plugin, type PluginOption, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';

// Performance: track plugin setup time
const _pluginSetupStart = performance.now();

// ============================================================================
// Feature Flags Reader (서버 사이드)
// ============================================================================

interface FeatureFlags {
  core: Record<string, boolean>;
  premium: Record<string, boolean>;
  tools: Record<string, boolean>;
  advanced: Record<string, boolean>;
  pdca_p0_integration?: {
    millionJs?: { enabled: boolean; auto: boolean; rsc: boolean };
    qdrant?: { enabled: boolean; url: string; fallbackToChroma: boolean };
    opentelemetry?: { enabled: boolean; prometheusPort: number; samplingRate: number };
  };
}

const FEATURE_STORE_PATH = path.join(process.cwd(), '.nco-workspace', 'feature-flags.json');

// Cache feature flags after first read (lazy - no I/O at config module load)
let _cachedFlags: FeatureFlags | null = null;

function getFeatureFlags(): FeatureFlags {
  if (_cachedFlags) return _cachedFlags;

  try {
    if (fs.existsSync(FEATURE_STORE_PATH)) {
      const flags = JSON.parse(fs.readFileSync(FEATURE_STORE_PATH, 'utf-8'));
      _cachedFlags = flags;
      return flags;
    }
  } catch {
    /* use defaults */
  }

  const defaults: FeatureFlags = {
    core: { dashboard: true, chat: true, kanban: true, plan: true, fileTree: true, settings: true },
    premium: { vibeCoding: true, designer: true },
    tools: { webDownloader: true, remoteProjects: true },
    advanced: { llmAgent: true, artMuseum: true, benchmark: true, learning: true, security: true, selfHealing: true },
  };
  _cachedFlags = defaults;
  return defaults;
}

function isFeatureEnabled(feature: string): boolean {
  const flags = getFeatureFlags();
  if (feature in (flags.core || {})) return true;
  for (const cat of ['premium', 'tools', 'advanced'] as const) {
    if (feature in (flags[cat] || {})) return (flags[cat] as Record<string, boolean>)[feature];
  }
  return true;
}

// ============================================================================
// TIER 1: Essential Plugins (Always Load - Static Import)
// Only the absolute minimum for server to start and serve pages
// ============================================================================

import { vitePreviewServerPlugin } from './plugins/vite-preview-server-plugin';
import { viteSecurityMiddlewarePlugin } from './plugins/vite-security-middleware-plugin';
import { fileApiPlugin } from './plugins/vite-file-api-plugin';
import { monacoLanguageFilterPlugin } from './plugins/vite-monaco-filter-plugin';
// featureFlagSyncPlugin: dynamic import in resolvePlugins() to avoid loading plugin-registry/db-manager at config parse time (WSL2 9p)

// ============================================================================
// Environment & Mode Detection
// ============================================================================

const isDev = process.env.NODE_ENV === 'development';
const ENABLE_ALL_PLUGINS = process.env.NCO_ALL_PLUGINS === 'true';
const ULTRA_FAST = process.env.NCO_ULTRA_FAST === 'true';
const PERFORMANCE_MODE = process.env.NCO_PERFORMANCE === 'true';
const FULL_MODE = process.env.NCO_FULL_PLUGINS === 'true';

// Smart Default: fast mode unless explicitly requesting full/performance
const SMART_DEFAULT = !ULTRA_FAST && !PERFORMANCE_MODE && !FULL_MODE && !ENABLE_ALL_PLUGINS;

// WSL2/9p detection: /mnt/ paths use 9p filesystem (5-10x slower I/O)
const isWSL2_9p = process.cwd().startsWith('/mnt/');

// ============================================================================
// Deferred Plugin Loader
// Loads plugins AFTER server is already listening (non-blocking)
// ============================================================================

// Shared array of deferred API handlers. The gateway middleware routes /api/* here.
const deferredApiHandlers: Array<(req: any, res: any, next: () => void) => void> = [];
let deferredApiReady = false;

function deferredPluginLoader(
  pluginFactories: Array<() => Promise<PluginOption>>,
  delayMs = 500,
): Plugin {
  return {
    name: 'nco-deferred-plugin-loader',
    configureServer(server: ViteDevServer) {
      server.httpServer?.once('listening', () => {
        setTimeout(async () => {
          const start = performance.now();
          let loadedCount = 0;

          // Load all plugin modules in parallel (imports are I/O-bound)
          const results = await Promise.allSettled(pluginFactories.map((f) => f()));

          // Collect middleware from plugins into deferredApiHandlers instead of server.middlewares
          const proxyServer = {
            ...server,
            middlewares: {
              ...server.middlewares,
              use: (handler: any) => { deferredApiHandlers.push(handler); },
            },
          };

          for (const result of results) {
            if (result.status === 'rejected') {
              console.error(`[NCO] Failed to load deferred plugin:`, result.reason);
              continue;
            }
            const value = result.value;
            if (!value) continue;
            const plugins = Array.isArray(value) ? value : [value];
            for (const plugin of plugins) {
              if (!plugin || typeof plugin !== 'object') continue;
              if ('configureServer' in plugin && plugin.configureServer) {
                (plugin.configureServer as (server: ViteDevServer) => void)(proxyServer as any);
              }
              loadedCount++;
            }
          }

          deferredApiReady = true;
          const elapsed = performance.now() - start;
          console.log(`[NCO] ✅ Deferred: ${loadedCount} plugins, ${deferredApiHandlers.length} handlers in ${elapsed.toFixed(0)}ms`);
        }, delayMs);
      });
    },
  };
}

// Early middleware that routes /api/* to deferred handlers (registered synchronously)
function apiGatewayPlugin(): Plugin {
  return {
    name: 'nco-api-gateway',
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        if (!req.url?.startsWith('/api/')) return next();
        if (!deferredApiReady || deferredApiHandlers.length === 0) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'API loading...', retry: true }));
          return;
        }
        // Chain through deferred handlers
        let idx = 0;
        const runNext = () => {
          if (idx >= deferredApiHandlers.length) return next();
          const handler = deferredApiHandlers[idx++];
          try { handler(req, res, runNext); } catch { runNext(); }
        };
        runNext();
      });
    },
  };
}

// ============================================================================
// Plugin Loading by Mode
// ============================================================================

// --- Essential plugins (always loaded, all modes except ULTRA_FAST) ---
// featureFlagSyncPlugin added in resolvePlugins() via dynamic import to avoid loading db-manager at parse time
const essentialPluginsBase: PluginOption[] = [
  react({ babel: { compact: true } }),
  apiGatewayPlugin(),
  vitePreviewServerPlugin(),
  viteSecurityMiddlewarePlugin(),
  monacoLanguageFilterPlugin(),
  fileApiPlugin(),
];

// --- Dev-only plugins (HMR, terminal, debug) ---
// These are small and essential for dev, so static import is fine
import { hmrIsolationPlugin } from './plugins/hmr-isolation';
import { terminalPlugin } from './plugins/vite-terminal-plugin';
import { viteDebugPlugin } from './plugins/vite-debug-plugin';

const devPlugins: PluginOption[] = (isDev && !ULTRA_FAST)
  ? [hmrIsolationPlugin(), terminalPlugin(), viteDebugPlugin()]
  : [];

// --- Build full plugin list based on mode ---
async function buildFullPlugins(): Promise<PluginOption[]> {
  const flags = getFeatureFlags();
  const millionEnabled = flags.pdca_p0_integration?.millionJs?.enabled ?? false;

  // Static imports for FULL/PERFORMANCE mode only
  const { featureFlagSyncPlugin } = await import('./plugins/plugin-registry');
  const { healthPlugin } = await import('./plugins/vite-health-plugin');
  const { viteChatPlugin } = await import('./plugins/vite-chat-plugin');
  const { viteRateLimitPlugin } = await import('./plugins/vite-rate-limit-plugin');
  const { aiLiveStatusPlugin } = await import('./plugins/vite-ai-live-status-plugin');
  const { daemonsPlugin } = await import('./plugins/vite-daemons-plugin');
  const { tasksPlugin } = await import('./plugins/vite-tasks-plugin');
  const viteTasksUnifiedPlugin = (await import('./plugins/vite-tasks-unified-plugin')).default;

  const coreApiPlugins = [
    healthPlugin(),
    viteChatPlugin(),
    viteRateLimitPlugin(),
    aiLiveStatusPlugin(),
    daemonsPlugin(),
    tasksPlugin(),
    viteTasksUnifiedPlugin(),
  ];

  if (PERFORMANCE_MODE) {
    // PERFORMANCE: essential + core API + task/realtime plugins
    const { taskMasterPlugin } = await import('./plugins/vite-taskmaster-plugin');
    const vitePlanPlugin = (await import('./plugins/vite-plan-plugin')).default;
    const { viteWorkflowPlugin } = await import('./plugins/vite-workflow-plugin');
    const { realtimeSessionsPlugin } = await import('./plugins/vite-realtime-sessions-plugin');
    const { discussionDbPlugin } = await import('./plugins/vite-discussion-db-plugin');
    const { collaborationPlugin } = await import('./plugins/vite-collaboration-plugin');
    const { meshNetworkPlugin } = await import('./plugins/vite-mesh-network-plugin');

    return [
      ...essentialPluginsBase,
      featureFlagSyncPlugin(),
      ...coreApiPlugins,
      taskMasterPlugin(), vitePlanPlugin(), viteWorkflowPlugin(),
      realtimeSessionsPlugin(), discussionDbPlugin(), collaborationPlugin(), meshNetworkPlugin(),
      ...devPlugins,
    ];
  }

  // FULL mode: load everything
  const { webDownloaderPlugin } = await import('./plugins/vite-web-downloader-plugin');
  const vibeProjectsPlugin = (await import('./plugins/vite-vibe-projects-plugin')).default;
  const vibeAutoFixPlugin = (await import('./plugins/vite-vibe-auto-fix-plugin')).default;
  const { freeImagesPlugin } = await import('./plugins/vite-free-images-plugin');
  const { multiAIValidatorPlugin } = await import('./plugins/vite-multi-ai-validator-plugin');
  const { viteABTestPlugin } = await import('./plugins/vite-ab-test-plugin');
  const { sshPlugin } = await import('./plugins/vite-ssh-plugin');
  const { benchmarkPlugin } = await import('./plugins/vite-benchmark-plugin');
  const { learningPlugin } = await import('./plugins/vite-learning-plugin');
  const { viteSelfLearningPlugin } = await import('./plugins/vite-self-learning-plugin');
  const { securityPlugin } = await import('./plugins/vite-security-plugin');
  const { llmAgentPlugin } = await import('./plugins/vite-llm-agent-plugin');
  const viteFigmaMCPPlugin = (await import('./plugins/vite-figma-mcp-plugin')).default;
  const viteFigmaProxyPlugin = (await import('./plugins/vite-figma-proxy-plugin')).default;
  const agentEnginePlugin = (await import('./plugins/vite-agent-engine-plugin')).default;

  const featurePlugins = [
    ...(isFeatureEnabled('webDownloader') ? [webDownloaderPlugin()] : []),
    ...(isFeatureEnabled('vibeCoding') ? [vibeProjectsPlugin(), vibeAutoFixPlugin(), freeImagesPlugin(), multiAIValidatorPlugin(), viteABTestPlugin()] : []),
    ...(isFeatureEnabled('remoteProjects') ? [sshPlugin()] : []),
    ...(isFeatureEnabled('benchmark') ? [benchmarkPlugin()] : []),
    ...(isFeatureEnabled('learning') ? [learningPlugin(), viteSelfLearningPlugin()] : []),
    ...(isFeatureEnabled('security') ? [securityPlugin()] : []),
    ...(isFeatureEnabled('llmAgent') ? [llmAgentPlugin(), agentEnginePlugin()] : []),
    ...(isFeatureEnabled('designer') ? [viteFigmaMCPPlugin(), viteFigmaProxyPlugin()] : []),
    ...(flags.pdca_p0_integration?.qdrant?.enabled ? [(await import('./plugins/vite-qdrant-plugin')).qdrantPlugin()] : []),
    ...(flags.pdca_p0_integration?.opentelemetry?.enabled ? [(await import('./plugins/vite-otel-prometheus-plugin')).otelPrometheusPlugin()] : []),
    ...(isFeatureEnabled('vibeCoding') ? [(await import('./plugins/vite-website-analyzer-plugin')).websiteAnalyzerPlugin()] : []),
  ];

  // TIER 3: Tasks, Realtime, Workspace, Settings
  const { taskMasterPlugin } = await import('./plugins/vite-taskmaster-plugin');
  const vitePlanPlugin = (await import('./plugins/vite-plan-plugin')).default;
  const { viteWorkflowPlugin } = await import('./plugins/vite-workflow-plugin');
  const { realtimeSessionsPlugin } = await import('./plugins/vite-realtime-sessions-plugin');
  const { discussionDbPlugin } = await import('./plugins/vite-discussion-db-plugin');
  const { collaborationPlugin } = await import('./plugins/vite-collaboration-plugin');
  const { meshNetworkPlugin } = await import('./plugins/vite-mesh-network-plugin');
  const { eventMonitorPlugin } = await import('./plugins/vite-event-monitor-plugin');
  const { workspacePlugin } = await import('./plugins/vite-workspace-plugin');
  const { workspacesPlugin } = await import('./plugins/vite-workspaces-plugin');
  const { analyzerPlugin } = await import('./plugins/vite-analyzer-plugin');
  const topologyPlugin = (await import('./plugins/vite-topology-plugin')).default;
  const { mcpPlugin } = await import('./plugins/vite-mcp-plugin');
  const { vitePluginsPlugin } = await import('./plugins/vite-plugins-plugin');
  const { skillsPlugin } = await import('./plugins/vite-skills-plugin');
  const { vitePersonasPlugin } = await import('./plugins/vite-personas-plugin');
  const { execPlugin } = await import('./plugins/vite-exec-plugin');
  const { libraryManagerPlugin } = await import('./plugins/vite-library-manager-plugin');

  const commonPlugins = [
    taskMasterPlugin(), vitePlanPlugin(), viteWorkflowPlugin(),
    realtimeSessionsPlugin(), discussionDbPlugin(), collaborationPlugin(), meshNetworkPlugin(),
    eventMonitorPlugin(), workspacePlugin(), workspacesPlugin(), analyzerPlugin(), topologyPlugin(),
    mcpPlugin(), vitePluginsPlugin(), skillsPlugin(), vitePersonasPlugin(), execPlugin(), libraryManagerPlugin(),
  ];

  // On-demand plugins
  let onDemandPlugins: Plugin[] = [];
  if (ENABLE_ALL_PLUGINS) {
    const { viteOrchestratorPlugin } = await import('./plugins/vite-orchestrator-plugin');
    const { aiAdaptersPlugin } = await import('./plugins/vite-ai-adapters-plugin');
    const aiStyleAssistantPlugin = (await import('./plugins/vite-ai-style-assistant-plugin')).default;
    const { taskFallbackPlugin } = await import('./plugins/vite-task-fallback-plugin');
    const { collaborationTriggerPlugin } = await import('./plugins/vite-collaboration-trigger-plugin');
    const { realtimeScoringPlugin } = await import('./plugins/vite-realtime-scoring-plugin');
    const { toolsPlugin } = await import('./plugins/vite-tools-plugin');
    const { checkpointsPlugin } = await import('./plugins/vite-checkpoints-plugin');
    const { viteObservabilityPlugin } = await import('./plugins/vite-observability-plugin');
    const { statsPlugin } = await import('./plugins/vite-stats-plugin');
    const { automationPlugin } = await import('./plugins/vite-automation-plugin');
    const { subagentPlugin } = await import('./plugins/vite-subagent-plugin');
    const { componentSystemPlugin } = await import('./plugins/vite-component-system-plugin');
    const { vitePluginBrokerPlugin } = await import('./plugins/vite-plugin-broker-plugin');
    const viteDiagramPlugin = (await import('./plugins/vite-diagram-plugin')).default;
    const { viteTranslatePlugin } = await import('./plugins/vite-translate-plugin');
    const { viteIntentGuardPlugin } = await import('./plugins/vite-intent-guard-plugin');

    onDemandPlugins = [
      viteOrchestratorPlugin(), aiAdaptersPlugin(), aiStyleAssistantPlugin(),
      taskFallbackPlugin(), collaborationTriggerPlugin(), realtimeScoringPlugin(),
      toolsPlugin(), checkpointsPlugin(), viteObservabilityPlugin(),
      statsPlugin(), automationPlugin(), subagentPlugin(),
      componentSystemPlugin(), vitePluginBrokerPlugin(), viteDiagramPlugin(),
      viteTranslatePlugin(), viteIntentGuardPlugin(),
    ];
  } else {
    const viteDiagramPlugin = (await import('./plugins/vite-diagram-plugin')).default;
    onDemandPlugins = [viteDiagramPlugin()];
  }

  return [
    ...essentialPluginsBase,
    featureFlagSyncPlugin(),
    ...coreApiPlugins,
    ...featurePlugins,
    ...commonPlugins,
    ...onDemandPlugins,
    ...devPlugins,
  ];
}

// ============================================================================
// Build Plugin Array
// ============================================================================

async function resolvePlugins(): Promise<PluginOption[]> {
  const { featureFlagSyncPlugin } = await import('./plugins/plugin-registry');

  if (ULTRA_FAST) {
    // Bare minimum (4 plugins)
    return [
      react({ babel: { compact: true } }),
      fileApiPlugin(),
      featureFlagSyncPlugin(),
      ...(isDev ? devPlugins.slice(0, 1) : []), // Just HMR
    ];
  }

  if (SMART_DEFAULT) {
    // Smart Default: essential immediately, core API deferred after listening
    // Core API (tasks, health, chat, etc.) at 0ms so /api/tasks returns SQLite data from first request
    return [
      ...essentialPluginsBase,
      featureFlagSyncPlugin(),
      deferredPluginLoader([
        async () => (await import('./plugins/vite-health-plugin')).healthPlugin(),
        async () => (await import('./plugins/vite-chat-plugin')).viteChatPlugin(),
        async () => (await import('./plugins/vite-rate-limit-plugin')).viteRateLimitPlugin(),
        async () => (await import('./plugins/vite-ai-live-status-plugin')).aiLiveStatusPlugin(),
        async () => (await import('./plugins/vite-daemons-plugin')).daemonsPlugin(),
        async () => (await import('./plugins/vite-tasks-plugin')).tasksPlugin(),
        async () => (await import('./plugins/vite-tasks-unified-plugin')).default(),
      ], 0),
      deferredPluginLoader([
        // TIER 3 plugins loaded 2s after server starts listening
        async () => (await import('./plugins/vite-taskmaster-plugin')).taskMasterPlugin(),
        async () => (await import('./plugins/vite-plan-plugin')).default(),
        async () => (await import('./plugins/vite-workflow-plugin')).viteWorkflowPlugin(),
        async () => (await import('./plugins/vite-realtime-sessions-plugin')).realtimeSessionsPlugin(),
        async () => (await import('./plugins/vite-discussion-db-plugin')).discussionDbPlugin(),
        async () => (await import('./plugins/vite-collaboration-plugin')).collaborationPlugin(),
        async () => (await import('./plugins/vite-mesh-network-plugin')).meshNetworkPlugin(),
      ], 2000),
      deferredPluginLoader([
        // TIER 4: Vibe + Downloader plugins loaded 4s after server starts
        async () => (await import('./plugins/vite-vibe-projects-plugin')).default(),
        async () => (await import('./plugins/vite-web-downloader-plugin')).webDownloaderPlugin(),
        async () => (await import('./plugins/vite-learning-plugin')).learningPlugin(),
      ], 4000),
      ...devPlugins,
    ];
  }

  // FULL or PERFORMANCE mode: load everything at config time
  return buildFullPlugins();
}

const modeLabel = ULTRA_FAST ? 'ULTRA_FAST' : SMART_DEFAULT ? 'SMART_DEFAULT' : PERFORMANCE_MODE ? 'PERFORMANCE' : 'FULL';

// ============================================================================
// Startup Timer Plugin (measures total server ready time)
// ============================================================================

function startupTimerPlugin(pluginCount: number): Plugin {
  const serverStartTime = Date.now();
  return {
    name: 'nco-startup-timer',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        const elapsed = Date.now() - serverStartTime;
        console.log(`[NCO] ⚡ Server ready in ${elapsed}ms (${pluginCount} plugins, mode=${modeLabel})`);
      });
    },
  };
}

// ============================================================================
// Vite Configuration (async to support dynamic imports in FULL/PERFORMANCE mode)
// ============================================================================

export default defineConfig(async (_env): Promise<import('vite').UserConfig> => {
  const _configStart = performance.now();
  console.log(`[NCO] Config callback start (mode=${modeLabel})`);

  const _resolveStart = performance.now();
  const allPlugins = await resolvePlugins();
  console.log(`[NCO] resolvePlugins() done in ${(performance.now() - _resolveStart).toFixed(0)}ms`);

  const _pluginSetupTime = performance.now() - _pluginSetupStart;
  console.log(`[NCO] Plugin setup: ${_pluginSetupTime.toFixed(0)}ms, mode=${modeLabel}, loading ${allPlugins.length} plugins (total config so far: ${(performance.now() - _configStart).toFixed(0)}ms)`);

  return {
    plugins: [startupTimerPlugin(allPlugins.length), ...allPlugins] as PluginOption[],

  // WSL2/9p: use tmpfs for cache (RAM-based, much faster than 9p)
  cacheDir: isWSL2_9p
    ? (process.env.VITE_CACHE_DIR || '/tmp/nco-vite-cache')
    : undefined,

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'react': path.resolve(__dirname, 'node_modules/react'),
      'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
    },
    dedupe: ['react', 'react-dom'],
  },

  optimizeDeps: {
    // Only scan main entry - prevents scanning downloads/, temp-*, playwright-report/ etc.
    entries: ['index.html'],
    include: [
      // Core framework
      'react', 'react-dom', 'react-router-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime',
      // State & data
      'zustand', '@tanstack/react-query', 'zod',
      // UI libraries (heavily imported across 200+ files)
      'framer-motion', 'lucide-react', 'clsx', 'tailwind-merge', 'class-variance-authority',
      // Layout & charts (used by vibe-coding + dashboard)
      'react-resizable-panels', 'recharts',
      // Utilities
      'date-fns', 'nanoid',
    ],
    exclude: [
      'mermaid', 'monaco-editor', '@monaco-editor/react',
      // Server-only: should never be pre-bundled for browser
      'typescript', 'playwright', '@opentelemetry/sdk-node', 'cheerio',
      // Babel: used by vibe-ast-engine via dynamic import (lazy loaded on demand)
      '@babel/parser', '@babel/generator', '@babel/traverse', '@babel/types',
    ],
    // Start bundling deps immediately as they're discovered (don't wait for full crawl)
    holdUntilCrawlEnd: false,
    // Match build target for faster pre-bundling
    esbuildOptions: {
      target: 'es2022',
    },
  },

  build: {
    outDir: 'dist',
    target: 'es2022',
    minify: 'esbuild',
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    cssMinify: 'esbuild',
    cssCodeSplit: true,
    modulePreload: {
      polyfill: true,
      // Only preload chunks that are directly imported by the entry module.
      // Deferred chunks (vendor-ast, vendor-charts, vendor-diagrams, vibe-*)
      // should NOT block FCP with unnecessary modulepreload links.
      resolveDependencies: (_filename, deps, { hostId, hostType }) => {
        // Only keep preloads for the entry HTML, not for async chunks
        if (hostType !== 'html') return [];
        const skip = ['vendor-ast', 'vendor-charts', 'vendor-diagrams', 'vibe-design', 'vibe-codegen', 'vibe-agents', 'vibe-runtime', 'web-downloader', 'xterm', 'html2canvas'];
        return deps.filter(dep => !skip.some(s => dep.includes(s)));
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Core React (rarely changes → long-term cache)
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/react-router-dom/')) {
            return 'vendor-react';
          }
          // UI libraries
          if (id.includes('node_modules/lucide-react/') || id.includes('node_modules/framer-motion/')) {
            return 'vendor-ui';
          }
          // State + data fetching
          if (id.includes('node_modules/@tanstack/') || id.includes('node_modules/axios/') || id.includes('node_modules/zod/') || id.includes('node_modules/zustand/') || id.includes('node_modules/immer/')) {
            return 'vendor-data';
          }
          // Charts (large, used only on dashboard pages)
          if (id.includes('node_modules/recharts/') || id.includes('node_modules/d3-')) {
            return 'vendor-charts';
          }
          // Monaco editor (500KB+, lazy loaded)
          if (id.includes('node_modules/monaco-editor/') || id.includes('node_modules/@monaco-editor/')) {
            return 'vendor-editor';
          }
          // Diagram tools (mermaid 500KB+, lazy loaded)
          if (id.includes('node_modules/@xyflow/') || id.includes('node_modules/mermaid/')) {
            return 'vendor-diagrams';
          }
          // DnD kit
          if (id.includes('node_modules/@dnd-kit/')) {
            return 'vendor-dnd';
          }
          // Babel/AST (large, lazy loaded for vibe-ast-engine)
          if (id.includes('node_modules/@babel/') || id.includes('node_modules/prettier/')) {
            return 'vendor-ast';
          }
          // NCO AI common (WebSocket + client - shared across all AI features)
          if (id.includes('src/lib/nco-client') || id.includes('src/lib/nco-websocket') || id.includes('src/workers/')) {
            return 'ai-common';
          }
          // Vibe: AI agents & cognitive loop (loaded when chat sends first message)
          if (id.includes('src/lib/vibe/nco-cognitive-loop') || id.includes('src/lib/vibe/spec-agent') || id.includes('src/lib/vibe/architect-agent') || id.includes('src/lib/vibe/context-engineer') || id.includes('src/lib/vibe/task-decomposer') || id.includes('src/lib/vibe/auto-planning') || id.includes('src/lib/vibe/plan-executor') || id.includes('src/lib/vibe/auto-continuation')) {
            return 'vibe-agents';
          }
          // Vibe: design system templates (loaded on generation)
          if (id.includes('src/lib/vibe/premium-design-system') || id.includes('src/lib/vibe/premium-page-templates') || id.includes('src/lib/vibe/webflow-design-system') || id.includes('src/lib/vibe/animation-injector') || id.includes('src/lib/vibe/free-image-loader')) {
            return 'vibe-design';
          }
          // Vibe: code generation pipeline
          if (id.includes('src/lib/vibe/generation-pipeline') || id.includes('src/lib/vibe/code-quality-fixer') || id.includes('src/lib/vibe/multi-ai-validator') || id.includes('src/lib/vibe/template-evolution') || id.includes('src/lib/vibe/code-parsing-utils') || id.includes('src/lib/vibe/search-replace-parser') || id.includes('src/lib/vibe/xml-artifact-parser') || id.includes('src/lib/vibe/streaming-action-parser')) {
            return 'vibe-codegen';
          }
          // Vibe: WebContainer runtime (loaded when project boots)
          if (id.includes('src/lib/vibe/webcontainer') || id.includes('src/lib/vibe/container/') || id.includes('src/lib/vibe/e2b-runtime') || id.includes('src/lib/vibe/sandbox/')) {
            return 'vibe-runtime';
          }
          // Web downloader (loaded only on web-downloader page)
          if (id.includes('src/lib/web-downloader/')) {
            return 'web-downloader';
          }
        },
      },
    },
  },

  server: {
    port: 6260,
    strictPort: true,
    host: true,
    warmup: {
      clientFiles: [
        // Core app shell
        'src/main.tsx',
        'src/App.tsx',
        'src/components/layout/MainLayout.tsx',
        'src/pages/RealtimeDashboard.tsx',
        'src/lib/constants.ts',
        'src/stores/ai-status-store.ts',
        'src/context/NavigationContext.tsx',
        'src/components/ErrorBoundary.tsx',
        // VibeCodingPage critical path (cold start bottleneck)
        'src/pages/VibeCodingPage.tsx',
        'src/stores/vibe-store.ts',
        'src/lib/vibe/style-sync-engine.ts',
        'src/lib/vibe/vibe-editor-bridge.ts',
        'src/lib/vibe/vibe-perf-monitor.ts',
        'src/lib/vibe/vibe-ast-engine.ts',
        'src/lib/vibe/ast/transformer.ts',
        'src/hooks/useVibeProject.ts',
        'src/hooks/useVibeKeyboard.ts',
        'src/hooks/useVibeGit.ts',
      ],
    },
    preTransformRequests: true,
    sourcemapIgnoreList: (sourcePath) => sourcePath.includes('node_modules'),
    cors: {
      origin: ['http://localhost:6200', 'http://localhost:6260', 'http://localhost:6201'],
      credentials: true,
    },
    headers: {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
    },
    proxy: {
      '/nco-api': {
        target: 'http://127.0.0.1:6200',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/nco-api/, ''),
      },
      '/nco-ws': {
        target: 'ws://127.0.0.1:6201',
        ws: true,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/nco-ws/, ''),
      },
      '/health': {
        target: 'http://127.0.0.1:6200',
        changeOrigin: true,
      },
      // NOTE:
      // - /api/tasks, /api/kanban/*, /api/plans, /api/realtime/* 등은
      //   Vite 플러그인(vite-tasks-plugin, vite-plan-plugin, vite-realtime-sessions-plugin 등)이
      //   SQLite + NCO Gateway를 조합해 직접 처리합니다.
      // - 따라서 dev 환경에서는 /api 전체를 NCO Gateway로 프록시하지 않습니다.
    },
    watch: {
      // WSL2/9p: use polling with longer intervals to reduce I/O overhead
      ...(isWSL2_9p ? { usePolling: true, interval: 2000, binaryInterval: 3000 } : {}),
      ignored: [
        '**/node_modules/**',
        '**/dist/**',
        '**/downloads/**',
        '**/.git/**',
        '**/db/**',
        '**/.nco-workspace/archive/**',
        '**/.nco-workspace/plugins/**',
        '**/.nco-workspace/docs/**',
        '**/.nco-workspace/skills/**',
        '**/.playwright-mcp/**',
        '**/.claude/**',
        '**/.gemini/**',
        '**/tests/**',
        '**/temp-ing/**',
        '**/temp-skill-test/**',
        '**/temp-verification/**',
      ],
    },
    fs: {
      allow: ['.', 'downloads', 'node_modules', '.nco-workspace'],
    },
  },

  // JSON imports: use JSON.parse() instead of object literals (faster for large JSON)
  json: {
    stringify: true,
  },

  css: {
    // Skip CSS sourcemap generation in dev (faster HMR)
    devSourcemap: false,
  },

  esbuild: {
    target: 'es2022',
    legalComments: 'none',
    treeShaking: true,
    jsx: 'automatic',
  },

  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV),
  },
};
});