// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/**
 * useVibeProject Hook - v4.0 (Enhanced Tool Execution)
 *
 * Features:
 * - Full tool execution support (write_file, exec_command, search_replace)
 * - Real-time Monaco Editor synchronization
 * - Integrated Search-Replace block execution
 * - Comprehensive logging for debugging
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { useVibeStore, notifyProjectOpened, type VibeProject, type VibeFile, type VibeMessage } from '@/stores/vibe-store';
// Direct imports bypass barrel file (25+ module cascade)
import {
  useWebContainer,
  useWebContainerFS,
  useWebContainerShell,
  useDevServer,
  createDefaultProject,
} from '@/lib/vibe/webcontainer-hooks';
// Lazy-loaded: defers 25+ module agent chain until first actual use
let _ncoCognitiveLoop: Awaited<typeof import('@/lib/vibe/nco-cognitive-loop')>['ncoCognitiveLoop'] | null = null;
async function getCognitiveLoop() {
  if (!_ncoCognitiveLoop) {
    const mod = await import('@/lib/vibe/nco-cognitive-loop');
    _ncoCognitiveLoop = mod.ncoCognitiveLoop;
  }
  return _ncoCognitiveLoop;
}
import {
  buildFileTree,
  flattenFileTree,
  buildFileTreeFromFiles,
  getLanguageFromPath,
  selectPreferredFile,
  loadLocalProjectSnapshot,
  saveLocalProjectSnapshot,
  updateLocalProjectSnapshotFile,
  removeLocalProjectSnapshot,
  removeLocalProjectSnapshotFile,
  listLocalProjects,
  renameLocalProjectSnapshotFile,
  saveProject,
  loadProject,
  updateProject,
  updateProjectFile,
  deleteProject,
} from '@/lib/vibe/project-utils';
import { applySearchReplaceBlocks, extractAllFencedCodeBlocks, type SearchReplaceBlock } from '@/lib/vibe/search-replace-parser';
// Lazy: code-quality-fixer loaded on first tool execution (not page load)
const getCodeQualityFixer = (() => {
  let mod: typeof import('@/lib/vibe/code-quality-fixer') | null = null;
  return async () => { if (!mod) mod = await import('@/lib/vibe/code-quality-fixer'); return mod; };
})();
import {
  isMarkdownDocument,
  extractCodeFromMarkdown,
  ensureFramerMotionImports
} from '@/lib/vibe/code-parsing-utils';
import { detectWebContainerErrors, fixPostCSSErrors } from '@/lib/vibe/webcontainer-utils';
// Lazy: context engine loaded on first sendMessage (not page load)
import { vibeLogger } from '@/lib/logger';

/**
 * Detect if content is a markdown document rather than executable code.
 * AI sometimes returns full markdown documentation with embedded code blocks
 * instead of raw code.
 */


// ============================================================================
// Image Generation Helpers for WebContainer (no external dependencies)
// Creates high-quality SVGs that work without network access
// ============================================================================

/** Color palettes for different visual themes */
const SVG_PALETTES: Record<string, { bg: string[]; fg: string; accent: string; text: string }> = {
  tech: { bg: ['#0f172a', '#1e293b'], fg: '#3b82f6', accent: '#60a5fa', text: '#e2e8f0' },
  nature: { bg: ['#064e3b', '#065f46'], fg: '#34d399', accent: '#6ee7b7', text: '#ecfdf5' },
  creative: { bg: ['#4c1d95', '#5b21b6'], fg: '#a78bfa', accent: '#c4b5fd', text: '#ede9fe' },
  business: { bg: ['#1e1b4b', '#312e81'], fg: '#818cf8', accent: '#a5b4fc', text: '#e0e7ff' },
  warm: { bg: ['#7c2d12', '#9a3412'], fg: '#fb923c', accent: '#fdba74', text: '#fff7ed' },
  health: { bg: ['#14532d', '#166534'], fg: '#4ade80', accent: '#86efac', text: '#f0fdf4' },
  food: { bg: ['#78350f', '#92400e'], fg: '#fbbf24', accent: '#fde68a', text: '#fffbeb' },
  modern: { bg: ['#09090b', '#18181b'], fg: '#a855f7', accent: '#c084fc', text: '#faf5ff' },
};

/** Detect theme from prompt keywords */
function detectSVGTheme(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (/tech|code|develop|software|ai|digital|cyber|data|cloud|server/.test(lower)) return 'tech';
  if (/nature|forest|tree|mountain|ocean|lake|river|flower|garden/.test(lower)) return 'nature';
  if (/art|creative|design|paint|music|photo|film|studio/.test(lower)) return 'creative';
  if (/business|corporate|finance|office|team|company|startup/.test(lower)) return 'business';
  if (/food|cook|restaurant|recipe|kitchen|café|coffee|bakery/.test(lower)) return 'food';
  if (/health|medical|hospital|doctor|wellness|fitness|yoga/.test(lower)) return 'health';
  if (/warm|fire|sunset|autumn|cozy|orange|red/.test(lower)) return 'warm';
  return 'modern';
}

/** Generate a high-quality contextual SVG based on prompt */
function generateContextualSVG(prompt: string, w: number, h: number, style?: string): string {
  const theme = style && SVG_PALETTES[style] ? style : detectSVGTheme(prompt);
  const p = SVG_PALETTES[theme];
  const shortText = prompt.length > 50 ? prompt.slice(0, 47) + '...' : prompt;
  // Generate pseudo-random values from prompt for variety
  const seed = prompt.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const r1 = (seed % 40) + 10, r2 = ((seed * 7) % 50) + 20, r3 = ((seed * 13) % 30) + 5;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.bg[0]}"/>
      <stop offset="100%" stop-color="${p.bg[1]}"/>
    </linearGradient>
    <radialGradient id="glow1" cx="${30 + r1}%" cy="${30 + r3}%" r="40%">
      <stop offset="0%" stop-color="${p.fg}" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="${p.fg}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="${60 + r3}%" cy="${60 + r1}%" r="35%">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="${p.accent}" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="2"/></filter>
  </defs>
  <!-- Background -->
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <!-- Decorative glows -->
  <ellipse cx="${w * 0.3}" cy="${h * 0.3}" rx="${w * 0.35}" ry="${h * 0.35}" fill="url(#glow1)"/>
  <ellipse cx="${w * 0.7}" cy="${h * 0.7}" rx="${w * 0.3}" ry="${h * 0.3}" fill="url(#glow2)"/>
  <!-- Grid pattern -->
  <g opacity="0.06">
    ${Array.from({ length: Math.floor(w / 40) }, (_, i) => `<line x1="${i * 40}" y1="0" x2="${i * 40}" y2="${h}" stroke="${p.text}" stroke-width="0.5"/>`).join('\n    ')}
    ${Array.from({ length: Math.floor(h / 40) }, (_, i) => `<line x1="0" y1="${i * 40}" x2="${w}" y2="${i * 40}" stroke="${p.text}" stroke-width="0.5"/>`).join('\n    ')}
  </g>
  <!-- Floating circles -->
  <circle cx="${r1 * 5}" cy="${r2 * 3}" r="${r1 * 1.5}" fill="${p.fg}" opacity="0.15" filter="url(#blur)"/>
  <circle cx="${w - r2 * 4}" cy="${h - r1 * 4}" r="${r2}" fill="${p.accent}" opacity="0.12" filter="url(#blur)"/>
  <circle cx="${w * 0.5 + r3}" cy="${r1 * 2}" r="${r3 * 1.2}" fill="${p.accent}" opacity="0.1" filter="url(#blur)"/>
  <!-- Decorative lines -->
  <line x1="${w * 0.1}" y1="${h * 0.6}" x2="${w * 0.4}" y2="${h * 0.6}" stroke="${p.fg}" stroke-width="1" opacity="0.3"/>
  <line x1="${w * 0.6}" y1="${h * 0.4}" x2="${w * 0.9}" y2="${h * 0.4}" stroke="${p.accent}" stroke-width="1" opacity="0.2"/>
  <!-- Center icon area -->
  <rect x="${w * 0.35}" y="${h * 0.25}" width="${w * 0.3}" height="${h * 0.25}" rx="12" fill="${p.fg}" opacity="0.1"/>
  <text x="50%" y="42%" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.min(w, h) * 0.12}" fill="${p.fg}" text-anchor="middle" dominant-baseline="middle" opacity="0.8">✦</text>
  <!-- Title text -->
  <text x="50%" y="${h * 0.7}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.min(18, w * 0.035)}" fill="${p.text}" text-anchor="middle" dominant-baseline="middle" font-weight="600">${escapeXml(shortText)}</text>
  <!-- Subtitle -->
  <text x="50%" y="${h * 0.78}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.min(12, w * 0.02)}" fill="${p.text}" text-anchor="middle" dominant-baseline="middle" opacity="0.5">Generated Asset</text>
</svg>`;
}

/** Generate themed search result SVG */
function generateSearchResultSVG(query: string, index: number, w: number, h: number): string {
  const themes = Object.keys(SVG_PALETTES);
  const theme = themes[(query.length + index) % themes.length];
  const p = SVG_PALETTES[theme];
  const seed = (query + index).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  // Create varied geometric patterns per index
  const shapes: string[] = [];
  for (let i = 0; i < 8 + (seed % 5); i++) {
    const cx = ((seed * (i + 1) * 17) % w);
    const cy = ((seed * (i + 1) * 23) % h);
    const r = 20 + ((seed * (i + 3)) % 60);
    const opacity = 0.05 + ((i % 4) * 0.03);
    shapes.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${i % 2 === 0 ? p.fg : p.accent}" opacity="${opacity}"/>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="sbg${index}" x1="${index % 2 === 0 ? '0%' : '100%'}" y1="0%" x2="${index % 2 === 0 ? '100%' : '0%'}" y2="100%">
      <stop offset="0%" stop-color="${p.bg[0]}"/>
      <stop offset="100%" stop-color="${p.bg[1]}"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#sbg${index})"/>
  ${shapes.join('\n  ')}
  <!-- Overlay gradient for depth -->
  <rect width="100%" height="40%" y="${h * 0.6}" fill="url(#sbg${index})" opacity="0.7"/>
  <text x="50%" y="${h * 0.85}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.min(16, w * 0.025)}" fill="${p.text}" text-anchor="middle" font-weight="500">${escapeXml(query.slice(0, 40))}</text>
  <text x="50%" y="${h * 0.92}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.min(11, w * 0.017)}" fill="${p.text}" text-anchor="middle" opacity="0.4">${index + 1} / Stock Photo</text>
</svg>`;
}

/** Escape special XML characters */
function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

interface UseVibeProjectOptions {
  /** Auto-start dev server after project creation/open. Default: false (saves resources) */
  autoStartDevServer?: boolean;
  /** Auto-start preview after AI completes coding task. Default: true */
  autoPreviewAfterCoding?: boolean;
}

export function useVibeProject(options: UseVibeProjectOptions = {}) {
  const {
    autoStartDevServer = false, // Changed to false - saves process resources
    autoPreviewAfterCoding = true, // Auto preview after AI coding completes
  } = options;

  const store = useVibeStore();
  // FIX: Track server running state independently from devServer hook
  // This is needed because openProject spawns npm run dev directly without using devServer.start()
  const [serverRunning, setServerRunning] = useState(false);

  // Abort controller for canceling openProject operations
  const abortControllerRef = useRef<AbortController | null>(null);

  // Track dev server process to prevent duplicate spawns
  const devServerProcessRef = useRef<{ process: any; kill: () => void } | null>(null);

  // AUTO-RESTORE flags to prevent multiple restore attempts and race conditions
  const [hasAttemptedRestore, setHasAttemptedRestore] = useState(false);
  const isRestoringRef = useRef(false);

  const webContainer = useWebContainer({
    onReady: () => {
      vibeLogger.debug('[useVibeProject] WebContainer ready');
      store.updateProject({ status: 'ready' });
    },
    onServerReady: (port, url) => {
      vibeLogger.debug('[useVibeProject] 🚀 onServerReady called!');
      vibeLogger.debug('[useVibeProject]   Port:', port);
      vibeLogger.debug('[useVibeProject]   URL:', url);
      store.setPreviewUrl(url, port);
      // FIX: Mark server as running when server-ready event is received
      setServerRunning(true);
      // FIX: Mark loading complete when dev server is ready
      store.setProjectLoading(false, 'ready', '');
      // Clear any previous error
      store.setPreviewError(null);
      vibeLogger.debug('[useVibeProject] Preview should now be visible');

      // PROACTIVE FIX: Run file validation when server starts
      // This catches CSS-in-JSX issues BEFORE the preview tries to render
      (async () => {
        try {
          const wc = webContainer.instance;
          if (!wc) return;
          vibeLogger.debug('[onServerReady] 🔍 Proactive file validation starting...');
          const errors = await detectWebContainerErrors(wc);
          if (errors.length > 0) {
            vibeLogger.debug('[onServerReady] ⚠️ Issues found:', errors);
          } else {
            vibeLogger.debug('[onServerReady] ✅ No file issues detected');
          }
        } catch (e) {
          vibeLogger.warn('[onServerReady] Proactive validation error:', e);
        }
      })();
    },
    onError: (err) => {
      vibeLogger.error('[useVibeProject] WebContainer error:', err.message);
      store.updateProject({ status: 'error' });
      store.setProjectLoading(false);
      store.setPreviewError(err.message);
    }
  });

  // IMMEDIATE CHECK: Fail fast if crossOriginIsolated is false
  useEffect(() => {
    if (typeof window !== 'undefined' && !window.crossOriginIsolated) {
      vibeLogger.error('[useVibeProject] ❌ crossOriginIsolated is false. WebContainer cannot boot.');
      store.updateProject({ status: 'error' });
      store.setProjectLoading(false);
      store.setPreviewError('Security Headers Missing: COOP/COEP headers required. Please check vite.config.ts headers.');
    }
  }, []);

  // AUTO-RESTORE state: will be set to true to trigger restoration
  const [needsRestore, setNeedsRestore] = useState(false);

  // AUTO-RESTORE: Check if we need to restore project after page refresh
  useEffect(() => {
    // Debug log to see state
    vibeLogger.debug('[useVibeProject] AUTO-RESTORE CHECK:', {
      hasAttemptedRestore,
      currentProjectId: store.currentProject?.id,
      fileTreeLength: store.fileTree.length,
      isProjectLoading: store.isProjectLoading
    });

    if (hasAttemptedRestore || isRestoringRef.current) return;

    // If we have a persisted project but no files, trigger restore
    if (store.currentProject && store.currentProject.id && store.fileTree.length === 0 && !store.isProjectLoading) {
      vibeLogger.debug('[useVibeProject] AUTO-RESTORE: Setting needsRestore flag');
      isRestoringRef.current = true;
      setHasAttemptedRestore(true);
      setNeedsRestore(true);
    }
  }, [store.currentProject, store.fileTree.length, store.isProjectLoading, hasAttemptedRestore]);

  const fs = useWebContainerFS(webContainer.instance);
  const shell = useWebContainerShell(webContainer.instance);
  const devServer = useDevServer(webContainer.instance);

  // ============================================================================
  // RUNTIME ERROR AUTO-RECOVERY - Monitor terminal AND preview errors
  // ============================================================================
  const lastRecoveryAttemptRef = useRef<string | null>(null);
  const recoveryAttemptCountRef = useRef<Record<string, number>>({});
  const MAX_AUTO_RECOVERY_ATTEMPTS = 3;

  // Export auto-fix function for external use (e.g., "자동 수정" button)
  const [autoFixAvailable, setAutoFixAvailable] = useState<{
    missingFile: string;
    sourceFile: string;
    errorMessage: string;
  } | null>(null);

  // Get terminal output from store (where dev server logs go)
  const terminalSessions = store.terminalSessions || [];
  const mainTerminal = terminalSessions.find((s: any) => s.id === 'main');
  const storeTerminalOutput = mainTerminal?.output || [];

  useEffect(() => {
    if (!webContainer.instance) return;

    // Combine shell output AND store terminal output (dev server logs go to store)
    const shellOutput = shell.output?.slice(-15)?.join('\n') || '';
    const storeOutput = storeTerminalOutput.slice(-20).join('\n') || '';
    const recentOutput = `${shellOutput}\n${storeOutput}`;

    // Delegate error detection and recovery to the specialized hook (useVibeAutoRecovery)
    // which now handles all error patterns including Babel CSS issues and missing files.

  }, [shell.output, storeTerminalOutput, webContainer.instance, store]);

  // ============================================================================
  // PREVIEW ERROR AUTO-RECOVERY - Monitor previewError state (Vite overlay)
  // ============================================================================
  useEffect(() => {
    const previewError = store.previewError;
    if (!previewError || !webContainer.instance) {
      setAutoFixAvailable(null);
      return;
    }

    // Parse Vite import error pattern
    // Example: Failed to resolve import "./App.css" from "src/App.jsx"
    const viteMatch = previewError.match(
      /Failed to resolve import ["']\.?\/([^"']+)["'] from ["']([^"']+)["']/i
    );

    if (viteMatch) {
      const [, missingFile, sourceFile] = viteMatch;
      vibeLogger.debug(`[PreviewErrorRecovery] Detected missing: ./${missingFile} from ${sourceFile}`);

      setAutoFixAvailable({
        missingFile,
        sourceFile,
        errorMessage: previewError
      });
    }

    // AUTO-TRIGGER: Detect Babel/CSS/PostCSS/Tailwind/Stack overflow errors and fix automatically
    const isBabelError = previewError.includes('@tailwind') ||
      previewError.includes('Unexpected token') ||
      previewError.includes('plugin:vite:react-babel') ||
      previewError.includes('Support for the experimental syntax');
    const isPostCSSError = previewError.includes('[postcss]') ||
      previewError.includes('plugin:vite:css');
    const isStackOverflow = previewError.includes('Maximum call stack') ||
      previewError.includes('call stack size exceeded');

    const isAutoFixable = isBabelError || isPostCSSError || isStackOverflow;

    if (isAutoFixable && webContainer.instance) {
      const errorKey = isStackOverflow ? 'stack-overflow' : isPostCSSError ? 'postcss-error' : 'babel-css-error';
      const attempts = recoveryAttemptCountRef.current[errorKey] || 0;
      if (attempts < MAX_AUTO_RECOVERY_ATTEMPTS) {
        recoveryAttemptCountRef.current[errorKey] = attempts + 1;
        const errorType = isStackOverflow ? 'Stack Overflow' : isPostCSSError ? 'PostCSS/Tailwind' : 'Babel/CSS';
        vibeLogger.debug(`[AutoTrigger] 🔧 ${errorType} error detected, auto-fixing (attempt ${attempts + 1})...`);
        store.appendTerminalOutput('main', `\n🔧 [자동수정] ${errorType} 에러 감지, 자동 수정 시작 (시도 ${attempts + 1})...\n`);

        (async () => {
          // Step 1: Try direct PostCSS/Tailwind/StackOverflow fix
          if (isPostCSSError || isBabelError) {
            const postCSSResult = await fixPostCSSErrors(webContainer.instance, previewError);
            if (postCSSResult.fixed) {
              store.appendTerminalOutput('main', `✅ [자동수정] 수정 완료: ${postCSSResult.actions.join(', ')}\n`);

              // npm install if packages were added
              if (postCSSResult.actions.some(a => a.includes('package.json'))) {
                store.appendTerminalOutput('main', '📦 [자동수정] 패키지 설치 중 (npm install)...\n');
                try {
                  const installProc = await webContainer.instance.spawn('npm', ['install']);
                  const installOutput: string[] = [];
                  await installProc.output.pipeTo(new WritableStream({
                    write(data) { installOutput.push(String(data)); }
                  }));
                  const exitCode = await installProc.exit;
                  if (exitCode === 0) {
                    store.appendTerminalOutput('main', '✅ [자동수정] npm install 완료\n');
                  } else {
                    store.appendTerminalOutput('main', `⚠️ [자동수정] npm install 실패 (exit ${exitCode})\n`);
                  }
                } catch (e) {
                  store.appendTerminalOutput('main', `⚠️ [자동수정] npm install 에러: ${e}\n`);
                }
              }

              store.setPreviewError(null);
              return;
            }
          }

          if (isStackOverflow) {
            const stackResult = await fixPostCSSErrors(webContainer.instance, previewError);
            if (stackResult.fixed) {
              store.appendTerminalOutput('main', `✅ [자동수정] 순환 참조 수정: ${stackResult.actions.join(', ')}\n`);
              store.setPreviewError(null);
              return;
            }
          }

          // Step 2: Fallback to general detectWebContainerErrors
          const errors = await detectWebContainerErrors(webContainer.instance);
          if (errors.length === 0) {
            store.appendTerminalOutput('main', `✅ [자동수정] 문제 해결 완료! HMR로 자동 반영됩니다.\n`);
            store.setPreviewError(null);
            // Touch main file to trigger HMR
            try {
              for (const p of ['src/App.jsx', 'src/App.tsx']) {
                try {
                  const c = await webContainer.instance.fs.readFile(p, 'utf-8');
                  await webContainer.instance.fs.writeFile(p, c);
                  break;
                } catch { /* try next */ }
              }
            } catch { /* best effort HMR trigger */ }
          } else {
            store.appendTerminalOutput('main', `⚠️ [자동수정] 추가 에러 ${errors.length}개 잔존: ${errors[0]}\n`);
          }
        })();
      }
    }
  }, [store.previewError, webContainer.instance]);

  // Auto-fix function - creates missing file
  const autoFixMissingFile = useCallback(async () => {
    if (!autoFixAvailable || !webContainer.instance) return false;

    const { missingFile, sourceFile } = autoFixAvailable;
    const errorKey = `${sourceFile}:${missingFile}`;

    // Check attempt count
    const attempts = recoveryAttemptCountRef.current[errorKey] || 0;
    if (attempts >= MAX_AUTO_RECOVERY_ATTEMPTS) {
      vibeLogger.debug(`[AutoFix] Max attempts reached for ${errorKey}`);
      return false;
    }
    recoveryAttemptCountRef.current[errorKey] = attempts + 1;

    // Determine the directory from source file
    const sourceDir = sourceFile.includes('/')
      ? sourceFile.substring(0, sourceFile.lastIndexOf('/'))
      : 'src';
    const fullMissingPath = `${sourceDir}/${missingFile}`;
    const ext = missingFile.split('.').pop()?.toLowerCase() || '';

    vibeLogger.debug(`[AutoFix] 🔧 Creating missing file: ${fullMissingPath}`);
    store.appendTerminalOutput('main', `\n🔄 [자동수정] 누락된 파일 생성: ${fullMissingPath}\n`);

    let content = '';
    if (ext === 'css') {
      content = `/* Auto-generated CSS file */
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  font-family: Inter, system-ui, sans-serif;
}

body {
  margin: 0;
  padding: 0;
  min-height: 100vh;
}
`;
    } else if (ext === 'js' || ext === 'jsx') {
      content = `// Auto-generated file
export default {};
`;
    } else if (ext === 'ts' || ext === 'tsx') {
      content = `// Auto-generated file
export {};
`;
    } else if (ext === 'json') {
      content = '{}';
    } else {
      content = `/* Auto-generated: ${missingFile} */\n`;
    }

    try {
      // Create directory if needed
      const dir = fullMissingPath.includes('/')
        ? fullMissingPath.substring(0, fullMissingPath.lastIndexOf('/'))
        : '';
      if (dir) {
        const parts = dir.split('/');
        let curr = '';
        for (const p of parts) {
          curr = curr ? `${curr}/${p}` : p;
          try { await webContainer.instance.fs.mkdir(curr); } catch { /* exists */ }
        }
      }

      await webContainer.instance.fs.writeFile(fullMissingPath, content);
      vibeLogger.debug(`[AutoFix] ✅ Created: ${fullMissingPath}`);
      store.appendTerminalOutput('main', `✅ [자동수정] 파일 생성 완료: ${fullMissingPath}\n`);

      // Update file tree
      const tree = await buildFileTree(webContainer.instance, '.');
      store.setFileTree(tree);

      // Clear error and auto-fix state
      store.setPreviewError(null);
      setAutoFixAvailable(null);

      return true;
    } catch (err) {
      vibeLogger.error(`[AutoFix] Failed:`, err);
      store.appendTerminalOutput('main', `❌ [자동수정] 실패: ${err}\n`);
      return false;
    }
  }, [autoFixAvailable, webContainer.instance, store]);

  // Core Tool Execution Handler (Real-time sync)
  const handleToolCall = useCallback(async (tool: string, args: any) => {
    vibeLogger.debug('[ToolCall] Executing:', tool, JSON.stringify(args).slice(0, 200));

    if (!webContainer.instance) {
      vibeLogger.error('[ToolCall] WebContainer not ready');
      throw new Error("WebContainer not ready");
    }

    // Tool: write_file - Write or create a file (supports append mode)
    if (tool === 'write_file') {
      let { path, content, mode } = args;

      if (!path || content === undefined) {
        vibeLogger.error('[ToolCall] write_file missing args:', { path, hasContent: content !== undefined });
        throw new Error("write_file requires 'path' and 'content' arguments");
      }

      vibeLogger.debug('[ToolCall] Writing file:', path, '- Content length:', content.length, '- Mode:', mode || 'overwrite');

      // Create directory structure if needed
      const dir = path.includes('/') ? path.substring(0, path.lastIndexOf('/')) : '';
      if (dir) {
        const parts = dir.split('/');
        let curr = '';
        for (const p of parts) {
          curr = curr ? `${curr}/${p}` : p;
          try {
            await webContainer.instance.fs.mkdir(curr);
          } catch (e) {
            // Directory might already exist, ignore
          }
        }
      }

      // SAFETY: Detect CSS content being written to JS/JSX/TS/TSX files
      // AI generates CSS (@tailwind, @layer, @keyframes, .class{}) mixed with JSX, causing Babel errors
      const fileExt = path.split('.').pop()?.toLowerCase();
      const isJSFile = fileExt === 'jsx' || fileExt === 'tsx' || fileExt === 'js' || fileExt === 'ts';
      if (isJSFile) {
        const trimmedContent = content.trim();
        const startsWithCSS = /^(?:@tailwind|@import|@layer|@charset|@font-face|@keyframes|\.[a-z][\w-]*\s*\{|body\s*\{|html\s*\{|:root\s*\{|\*\s*\{|\/\*\s*Custom\s+CSS)/.test(trimmedContent);
        const hasJSXCode = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s)/m.test(content);

        if (startsWithCSS && hasJSXCode) {
          // Mixed CSS + JSX: Split them into two files
          vibeLogger.warn('[ToolCall] MIXED CSS+JSX detected in', path, '- splitting into separate files');
          const lines = content.split('\n');
          const jsxPattern = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s|\/\/\s*(?!filepath)|'use |"use )/;
          const jsxIdx = lines.findIndex(l => jsxPattern.test(l.trim()));

          if (jsxIdx > 0) {
            const cssContent = lines.slice(0, jsxIdx).join('\n').trim();
            const jsxContent = lines.slice(jsxIdx).join('\n').trim();

            // Write CSS to src/index.css
            if (cssContent.length > 10) {
              vibeLogger.debug('[ToolCall] Writing extracted CSS to src/index.css (' + cssContent.length + ' chars)');
              try {
                await webContainer.instance.fs.writeFile('src/index.css', cssContent);
              } catch (e) {
                vibeLogger.warn('[ToolCall] Failed to write CSS file:', e);
              }
            }

            // Replace content with JSX only
            content = jsxContent;
            vibeLogger.debug('[ToolCall] Cleaned JSX content for', path, '(' + content.length + ' chars)');
          }
        } else if (startsWithCSS && !hasJSXCode) {
          // Pure CSS content in a JSX file - redirect to index.css and write fallback App
          vibeLogger.warn('[ToolCall] Pure CSS in JSX file', path, '- redirecting to src/index.css + fallback App');
          try {
            await webContainer.instance.fs.writeFile('src/index.css', content);
          } catch (e) {
            vibeLogger.warn('[ToolCall] Failed to write CSS file:', e);
          }
          // Write a minimal fallback App component
          content = `import React from 'react';\nimport './index.css';\n\nfunction App() {\n  return (\n    <div className="min-h-screen flex items-center justify-center bg-gray-900">\n      <h1 className="text-4xl font-bold text-white">App</h1>\n    </div>\n  );\n}\n\nexport default App;\n`;
        } else if (!startsWithCSS && (content.includes('@tailwind base') || content.includes('@tailwind components') || content.includes('@layer base') || content.includes('@keyframes'))) {
          // JSX code FOLLOWED by CSS content - split and extract CSS to index.css
          vibeLogger.warn('[ToolCall] JSX+CSS mixed (CSS after JSX) detected in', path, '- splitting');
          const lines = content.split('\n');
          const cssStartPattern = /^(?:@tailwind\s|@import\s|@layer\s|@keyframes\s|@charset\s|@font-face\s|\.[a-z][\w-]*\s*\{|body\s*\{|html\s*\{|:root\s*\{|\*\s*\{|\/\*\s*(?:Custom|Global|Animation|Base|Reset))/;
          const cssStartIdx = lines.findIndex(l => cssStartPattern.test(l.trim()));

          if (cssStartIdx > 0) {
            const jsxPart = lines.slice(0, cssStartIdx).join('\n').trim();
            const cssPart = lines.slice(cssStartIdx).join('\n').trim();

            if (cssPart.length > 10) {
              vibeLogger.debug('[ToolCall] Extracting CSS (' + cssPart.length + ' chars) to src/index.css');
              try {
                await webContainer.instance.fs.writeFile('src/index.css', cssPart);
              } catch (e) {
                vibeLogger.warn('[ToolCall] Failed to write CSS:', e);
              }
            }
            // Keep only JSX part, add import for index.css if not present
            content = jsxPart;
            if (!content.includes('./index.css')) {
              // Add CSS import after last import line
              const importLines = content.match(/^import\s+.+$/gm);
              if (importLines && importLines.length > 0) {
                const lastImport = importLines[importLines.length - 1];
                content = content.replace(lastImport, lastImport + "\nimport './index.css';");
              } else {
                content = "import './index.css';\n" + content;
              }
            }
            vibeLogger.debug('[ToolCall] Cleaned JSX-first content for', path, '(' + content.length + ' chars)');
          } else {
            // Can't find CSS start, just strip directives
            content = content
              .replace(/^@tailwind\s+(?:base|components|utilities)\s*;?\s*$/gm, '')
              .replace(/^@import\s+(?:url\()?['"][^'"]+['"]\)?\s*;?\s*$/gm, '')
              .replace(/^@layer\s+\w+\s*\{[\s\S]*?\n\}\s*$/gm, '')
              .replace(/^@keyframes\s+\w+\s*\{[\s\S]*?\n\}\s*$/gm, '')
              .replace(/^\.[a-z][\w-]*\s*\{[\s\S]*?\n\}\s*$/gm, '')
              .replace(/^(?:body|html|:root|\*)\s*\{[\s\S]*?\n\}\s*$/gm, '')
              .replace(/^\/\*[\s\S]*?\*\/\s*$/gm, '')
              .replace(/\n{3,}/g, '\n\n')
              .trim();
          }
        }
      }

      // SAFETY: Detect if content is markdown documentation instead of code
      // AI sometimes returns full markdown documents with code blocks instead of raw code
      let finalContent = content;
      if (isMarkdownDocument(finalContent, path)) {
        vibeLogger.warn('[ToolCall] Detected markdown document in write_file content, extracting code...');
        finalContent = extractCodeFromMarkdown(finalContent, path);
      }

      // Handle append mode - read existing content and append
      if (mode === 'append') {
        try {
          const existingContent = await webContainer.instance.fs.readFile(path, 'utf-8');
          finalContent = existingContent + content;
          vibeLogger.debug('[ToolCall] Appending to existing file, new length:', finalContent.length);
        } catch (e) {
          // File doesn't exist yet, just use content as-is
          vibeLogger.debug('[ToolCall] File not found for append, creating new file');
        }
      }

      // Auto-fix common code generation issues (TypeScript in JSX, missing imports, etc.)
      // This uses the comprehensive code-quality-fixer module (lazy-loaded)
      const { autoFixCode, validateCode } = await getCodeQualityFixer();
      const fixResult = autoFixCode(finalContent, path);
      if (fixResult.fixed) {
        vibeLogger.debug('[ToolCall] Auto-fixed code issues:', fixResult.fixes.join(', '));
        finalContent = fixResult.content;
      }

      // Validate code before writing (with CSS auto-fix support)
      const validation = validateCode(finalContent, path);
      if (!validation.valid) {
        vibeLogger.warn('[ToolCall] Code validation warnings:', validation.errors.join(', '));
        // Apply auto-fix if available (e.g. CSS unclosed braces, invalid comments)
        if (validation.autoFixed) {
          vibeLogger.debug('[ToolCall] Applied auto-fix for validation errors');
          finalContent = validation.autoFixed;
        }
      }

      // NOTE: framer-motion imports are handled by autoFixCode above.
      // ensureFramerMotionImports removed to prevent duplicate import additions.

      // Strip filepath comments that cause CSS/JSON parse errors
      // CSS: "// filepath:" is invalid syntax. JSON: comments are invalid.
      const ext = path.split('.').pop()?.toLowerCase();
      if (ext === 'css' || ext === 'scss' || ext === 'json') {
        finalContent = finalContent.replace(/^\/\/\s*filepath:\s*[^\n]+\n?/gm, '').trim();
      }

      // CRITICAL: Ensure vite.config.js always has server.host: true
      // Without this, WebContainer cannot detect the dev server URL and preview won't work
      if (path.match(/vite\.config\.(js|ts|mjs)$/)) {
        if (!finalContent.includes('host: true') && !finalContent.includes("host: '0.0.0.0'")) {
          // Add server.host to config
          if (finalContent.includes('server:')) {
            finalContent = finalContent.replace(/server:\s*\{/, 'server: {\n    host: true,  // Required for WebContainer');
          } else if (finalContent.includes('plugins:')) {
            finalContent = finalContent.replace(/(plugins:\s*\[[^\]]*\]),?/, '$1,\n  server: {\n    host: true,  // Required for WebContainer\n  },');
          } else if (finalContent.includes('defineConfig')) {
            finalContent = finalContent.replace(/}\s*\)\s*$/, ',\n  server: {\n    host: true,\n  }\n})');
          }
          vibeLogger.debug('[ToolCall] Auto-injected server.host:true into vite config');
        }
      }

      // Write file to WebContainer (sequential: write → store → persist)
      await webContainer.instance.fs.writeFile(path, finalContent);

      // CRITICAL: Remove conflicting extension files to prevent Vite resolution issues
      // Vite resolves .tsx before .jsx, so if AI generates App.jsx but App.tsx exists,
      // the old App.tsx will be loaded instead of the new App.jsx
      const conflictExtMap: Record<string, string> = {
        '.jsx': '.tsx', '.tsx': '.jsx',
        '.js': '.ts', '.ts': '.js',
      };
      const pathExt = '.' + (path.split('.').pop() || '');
      const conflictExt = conflictExtMap[pathExt];
      if (conflictExt) {
        const conflictPath = path.replace(new RegExp(`\\${pathExt}$`), conflictExt);
        try {
          await webContainer.instance.fs.readFile(conflictPath, 'utf-8');
          // Conflict file exists - remove it
          await webContainer.instance.fs.rm(conflictPath);
          vibeLogger.debug(`[ToolCall] Removed conflicting file: ${conflictPath} (would shadow ${path})`);
          store.appendTerminalOutput('main', `🔧 Removed conflicting ${conflictPath} to ensure ${path} loads correctly\n`);
        } catch {
          // No conflict file exists, all good
        }
      }

      // Track original content for diff-based context (bolt.diy pattern)
      store.setFileOriginal(path, finalContent);

      // Update store for real-time Monaco Editor reflection (synchronous)
      store.updateFileContent(path, finalContent);

      // Persist to localStorage snapshot immediately (crash recovery)
      if (store.currentProject) {
        updateLocalProjectSnapshotFile(store.currentProject, path, finalContent);
      }

      // Force Vite HMR: touch the file again after store is updated
      // This ensures WebContainer's file watcher detects the change
      try {
        await new Promise(resolve => setTimeout(resolve, 80));
        await webContainer.instance.fs.writeFile(path, finalContent);
      } catch { /* HMR re-trigger is best-effort */ }

      // Dispatch HMR update event so VibePreview shows the indicator
      window.dispatchEvent(new CustomEvent('vibe-hmr-update', {
        detail: { path, timestamp: Date.now() }
      }));

      // Refresh file tree
      const tree = await buildFileTree(webContainer.instance, '.');
      store.setFileTree(tree);

      // Auto-open the modified file in editor
      const fileName = path.split('/').pop() || path;
      const language = getLanguageFromPath(path);
      store.openFile({
        path,
        name: fileName,
        content: finalContent,
        language,
        isModified: false,
        isSaved: true,
        lastModified: Date.now()
      });

      vibeLogger.debug('[ToolCall] write_file SUCCESS:', path);

      // NEW: Track completed tool call for context retention
      completedToolCallsRef.current.push({
        tool: 'write_file',
        args: { path }, // Only store path, not full content for memory efficiency
        result: `File ${path} written successfully`,
        status: 'completed'
      });

      return `File ${path} written successfully (${content.length} bytes).`;
    }

    // Tool: exec_command - Execute a shell command
    if (tool === 'exec_command') {
      const { cmd } = args;

      if (!cmd) {
        throw new Error("exec_command requires 'cmd' argument");
      }

      vibeLogger.debug('[ToolCall] Executing command:', cmd);
      store.appendTerminalOutput('main', `$ ${cmd}\n`);

      const cmdParts = cmd.split(' ');
      const exitCode = await shell.spawn(cmdParts[0], cmdParts.slice(1));

      vibeLogger.debug('[ToolCall] exec_command completed with code:', exitCode);
      return `Command '${cmd}' exited with code ${exitCode}`;
    }

    // Tool: search_replace - Apply search-replace modifications
    if (tool === 'search_replace') {
      let { block, path: filePath } = args;

      // Support alternative formats: AI may return {search, replace} instead of {block}
      if (!block && args.search !== undefined && args.replace !== undefined) {
        // Convert search/replace pair to SearchReplaceBlock format (searchBlock, replaceBlock)
        block = { searchBlock: args.search, replaceBlock: args.replace };
        vibeLogger.debug('[ToolCall] Converted search/replace args to block format');
      }

      if (!block) {
        throw new Error("search_replace requires 'block' argument (or 'search'+'replace' pair)");
      }

      vibeLogger.debug('[ToolCall] Applying search_replace block');

      // Determine target file
      const targetPath = filePath || store.activeFile?.path;
      if (!targetPath) {
        throw new Error("search_replace requires a target file (no active file)");
      }

      // Read current file content
      let currentContent: string;
      try {
        const contentBuffer = await webContainer.instance.fs.readFile(targetPath);
        currentContent = typeof contentBuffer === 'string' ? contentBuffer : new TextDecoder().decode(contentBuffer);
      } catch (e) {
        vibeLogger.error('[ToolCall] Failed to read file for search_replace:', targetPath);
        throw new Error(`Cannot read file ${targetPath} for modification`);
      }

      // Apply the search-replace block
      const blocks: SearchReplaceBlock[] = Array.isArray(block) ? block : [block];
      const result = applySearchReplaceBlocks(currentContent, blocks);

      if (!result.success) {
        vibeLogger.error('[ToolCall] search_replace failed:', result.failedBlocks);
        throw new Error(`Search-replace failed: ${result.failedBlocks.map(f => f.reason).join(', ')}`);
      }

      // Write the modified content back
      await webContainer.instance.fs.writeFile(targetPath, result.newContent);
      store.updateFileContent(targetPath, result.newContent);

      if (store.currentProject) {
        updateLocalProjectSnapshotFile(store.currentProject, targetPath, result.newContent);
      }

      vibeLogger.debug('[ToolCall] search_replace SUCCESS:', targetPath, '- Applied', result.appliedBlocks, 'blocks');
      return `Applied ${result.appliedBlocks} modification(s) to ${targetPath}`;
    }

    // Tool: read_file - Read file content (useful for AI context)
    if (tool === 'read_file') {
      const { path } = args;

      if (!path) {
        throw new Error("read_file requires 'path' argument");
      }

      try {
        const contentBuffer = await webContainer.instance.fs.readFile(path);
        const content = typeof contentBuffer === 'string' ? contentBuffer : new TextDecoder().decode(contentBuffer);
        vibeLogger.debug('[ToolCall] read_file SUCCESS:', path, '- Length:', content.length);
        return content;
      } catch (e) {
        throw new Error(`Cannot read file: ${path}`);
      }
    }

    // Tool: inject_style - Instant style injection for trivial path (<100ms feedback)
    // This injects a <style> tag directly into index.html for immediate visual feedback
    // Works alongside write_file which persists the change for HMR consistency
    if (tool === 'inject_style') {
      const { styleId, selector, property, value, cssRule } = args;

      if (!selector || !property || value === undefined) {
        throw new Error("inject_style requires 'selector', 'property', and 'value' arguments");
      }

      vibeLogger.debug('[ToolCall] inject_style - Instant feedback:', selector, property, value);
      // Note: Cannot use this.think here (not in class context)

      try {
        // Strategy 1: Inject style tag into index.html for instant WebContainer HMR pickup
        // WebContainer's Vite server will detect this change immediately
        const styleTagId = styleId || 'nco-instant-' + Date.now();
        const styleContent = '/* NCO Instant Style - ' + styleTagId + ' */\n' + selector + ' { ' + cssRule + ' }';

        // Read current index.html
        let indexHtml: string;
        try {
          const htmlBuffer = await webContainer.instance.fs.readFile('index.html', 'utf-8');
          indexHtml = typeof htmlBuffer === 'string' ? htmlBuffer : new TextDecoder().decode(htmlBuffer);
        } catch (e) {
          vibeLogger.warn('[ToolCall] inject_style - index.html not found, skipping instant injection');
          return 'Instant injection skipped (index.html not found), will use CSS file';
        }

        // Check if we already have an NCO instant styles block
        const styleBlockMarker = '<!-- NCO-INSTANT-STYLES -->';
        const styleBlockEndMarker = '<!-- /NCO-INSTANT-STYLES -->';

        let newHtml: string;
        if (indexHtml.includes(styleBlockMarker)) {
          // Append to existing block
          const insertPos = indexHtml.indexOf(styleBlockEndMarker);
          if (insertPos > 0) {
            newHtml = indexHtml.slice(0, insertPos) +
              '<style id="' + styleTagId + '">' + styleContent + '</style>\n    ' +
              indexHtml.slice(insertPos);
          } else {
            // Malformed, add before </head>
            newHtml = indexHtml.replace('</head>',
              '<style id="' + styleTagId + '">' + styleContent + '</style>\n  </head>');
          }
        } else {
          // Create new block before </head>
          const styleBlock = '\n  ' + styleBlockMarker + '\n    ' +
            '<style id="' + styleTagId + '">' + styleContent + '</style>\n    ' +
            styleBlockEndMarker + '\n  ';
          newHtml = indexHtml.replace('</head>', styleBlock + '</head>');
        }

        // Write back immediately - Vite will hot-reload index.html
        await webContainer.instance.fs.writeFile('index.html', newHtml);

        vibeLogger.debug('[ToolCall] inject_style SUCCESS - Style injected into index.html');
        return 'Instant style injected: ' + selector + ' { ' + property + ': ' + value + ' }';
      } catch (err) {
        vibeLogger.warn('[ToolCall] inject_style failed, falling back to CSS file:', err);
        return 'Instant injection failed, will use CSS file persistence';
      }
    }

    // Tool: modify_element_style - Visual editing (CSS style change)
    if (tool === 'modify_element_style') {
      const { selector, property, value } = args;

      if (!selector || !property || value === undefined) {
        throw new Error("modify_element_style requires 'selector', 'property', and 'value' arguments");
      }

      vibeLogger.debug('[ToolCall] modify_element_style:', selector, property, value);

      // Send style update to preview iframe via postMessage
      // The preview iframe will apply the style and send back a response
      const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
      if (previewIframe?.contentWindow) {
        previewIframe.contentWindow.postMessage({
          type: 'vibe-update-style',
          selector,
          property,
          value
        }, '*');
        vibeLogger.debug('[ToolCall] modify_element_style - Sent to iframe');
        return `Style updated: ${selector} { ${property}: ${value} }`;
      } else {
        vibeLogger.warn('[ToolCall] modify_element_style - Preview iframe not found');
        return `Style update queued: ${selector} { ${property}: ${value} } (preview not ready)`;
      }
    }

    // Tool: modify_element_text - Visual editing (text content change)
    if (tool === 'modify_element_text') {
      const { selector, text } = args;

      if (!selector || text === undefined) {
        throw new Error("modify_element_text requires 'selector' and 'text' arguments");
      }

      vibeLogger.debug('[ToolCall] modify_element_text:', selector, text);

      // Send text update to preview iframe via postMessage
      const previewIframe = document.querySelector('iframe[title="Preview"]') as HTMLIFrameElement;
      if (previewIframe?.contentWindow) {
        previewIframe.contentWindow.postMessage({
          type: 'vibe-update-text',
          selector,
          newText: text
        }, '*');
        vibeLogger.debug('[ToolCall] modify_element_text - Sent to iframe');
        return `Text updated: ${selector} = "${text}"`;
      } else {
        vibeLogger.warn('[ToolCall] modify_element_text - Preview iframe not found');
        return `Text update queued: ${selector} = "${text}" (preview not ready)`;
      }
    }

    // Tool: generate_image - Generate custom AI images (high-quality SVG)
    if (tool === 'generate_image') {
      const { prompt, filename, width = 600, height = 400, style = 'modern' } = args;
      if (!prompt) throw new Error("generate_image requires 'prompt'");

      const safeFilename = (filename || `generated-${Date.now()}`).replace(/\.(png|jpg|jpeg|webp)$/i, '') + '.svg';
      const publicPath = `public/assets/${safeFilename}`;

      vibeLogger.debug('[ToolCall] generate_image:', prompt, { width, height, style });
      store.appendTerminalOutput('main', `\n🎨 Generating image: "${prompt}"...\n`);

      try {
        // Ensure directory exists
        try { await webContainer.instance.fs.mkdir('public/assets', { recursive: true }); } catch { /* ignore */ }

        // 1. Try backend AI image generation first
        let saved = false;
        try {
          const res = await fetch('/api/ai/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt, width, height }),
            signal: AbortSignal.timeout(15000),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.svg) {
              await webContainer.instance.fs.writeFile(publicPath, data.svg);
              saved = true;
            } else if (data.base64) {
              // Save as data URI reference in an SVG wrapper
              const svgWrap = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <image href="data:image/png;base64,${data.base64}" width="${width}" height="${height}" />
</svg>`;
              await webContainer.instance.fs.writeFile(publicPath, svgWrap);
              saved = true;
            }
          }
        } catch (e) {
          vibeLogger.warn('[ToolCall] Backend image generation unavailable, using premium SVG fallback');
        }

        // 2. Fallback: Generate high-quality contextual SVG
        if (!saved) {
          const svgContent = generateContextualSVG(prompt, width, height, style);
          await webContainer.instance.fs.writeFile(publicPath, svgContent);
        }

        const assetPath = `/assets/${safeFilename}`;
        store.appendTerminalOutput('main', `✅ Image generated: ${assetPath}\n`);
        return `Image generated at ${assetPath}. Use in JSX: <img src="${assetPath}" alt="${prompt}" />`;

      } catch (err) {
        vibeLogger.error('[ToolCall] generate_image failed:', err);
        // Emergency inline SVG fallback
        const emergencySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#1e1b4b"/><text x="50%" y="50%" fill="#818cf8" font-family="system-ui" font-size="18" text-anchor="middle" dominant-baseline="middle">${escapeXml(prompt.slice(0, 40))}</text></svg>`;
        try {
          try { await webContainer.instance.fs.mkdir('public/assets', { recursive: true }); } catch { /* ignore */ }
          await webContainer.instance.fs.writeFile(publicPath, emergencySvg);
          return `Image generated at /assets/${safeFilename} (fallback)`;
        } catch { /* ignore */ }
        return `Failed to generate image: ${err}`;
      }
    }

    // Tool: search_image - Search and download free stock images
    if (tool === 'search_image') {
      const { query, count = 1, width = 800, height = 600 } = args;
      if (!query) throw new Error("search_image requires 'query'");

      vibeLogger.debug('[ToolCall] search_image:', query, { count });
      store.appendTerminalOutput('main', `\n🔍 Searching images for: "${query}"...\n`);

      try {
        // Ensure directory exists
        try { await webContainer.instance.fs.mkdir('public/assets', { recursive: true }); } catch { /* ignore */ }

        const results: string[] = [];
        const sanitizedQuery = query.replace(/[^a-zA-Z0-9가-힣\s-]/g, '').replace(/\s+/g, '-').slice(0, 30);

        for (let i = 0; i < Math.min(count, 5); i++) {
          const safeName = `img-${sanitizedQuery}-${i + 1}.svg`;

          // 1. Try backend AI image search API (if available)
          let saved = false;
          try {
            const searchRes = await fetch('/api/ai/generate-image', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ prompt: `stock photo: ${query}`, style: 'photo', width, height }),
              signal: AbortSignal.timeout(10000),
            });
            if (searchRes.ok) {
              const data = await searchRes.json();
              if (data.svg) {
                await webContainer.instance.fs.writeFile(`public/assets/${safeName}`, data.svg);
                saved = true;
              } else if (data.base64) {
                const svgWrap = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <image href="data:image/png;base64,${data.base64}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" />
</svg>`;
                await webContainer.instance.fs.writeFile(`public/assets/${safeName}`, svgWrap);
                saved = true;
              }
            }
          } catch (e) {
            vibeLogger.warn(`[ToolCall] Image API failed for "${query}" (${i}), using themed SVG`);
          }

          // 2. Fallback: Generate themed SVG with visual richness
          if (!saved) {
            const svgContent = generateSearchResultSVG(query, i, width, height);
            await webContainer.instance.fs.writeFile(`public/assets/${safeName}`, svgContent);
          }

          results.push(`/assets/${safeName}`);
        }

        store.appendTerminalOutput('main', `✅ Found ${results.length} images: ${results.join(', ')}\n`);
        return `Found and saved ${results.length} images:\n${results.map((r, i) => `${i + 1}. ${r} — Use: <img src="${r}" alt="${query}" />`).join('\n')}`;
      } catch (err) {
        vibeLogger.error('[ToolCall] search_image failed:', err);
        return `Failed to search images: ${err}`;
      }
    }

    vibeLogger.warn('[ToolCall] Unknown tool:', tool);
    return `Unknown tool: ${tool}`;
  }, [webContainer.instance, store, shell]);

  // Track the current streaming message ID for real-time updates
  const streamingMessageIdRef = useRef<string | null>(null);
  const streamingContentRef = useRef<string>('');
  // NEW: Track tool calls for context retention
  const completedToolCallsRef = useRef<Array<{ tool: string; args: any; result: string; status: 'completed' | 'failed' }>>([]);
  // Guard: Prevent concurrent sendMessage calls
  const isSendingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getCognitiveLoop().then((loop) => {
      if (cancelled) return;
      loop.subscribe({
        onStateChange: (state) => store.setCognitiveState(state),
        onThinking: (thought) => {
          vibeLogger.debug('[CognitiveLoop] Thinking:', thought);
          if (streamingMessageIdRef.current) {
            const currentContent = streamingContentRef.current;
            if (!currentContent.includes(thought)) {
              streamingContentRef.current = currentContent + (currentContent ? '\n' : '') + `💭 ${thought}`;
              store.updateMessage(streamingMessageIdRef.current, {
                content: streamingContentRef.current,
                isStreaming: true
              });
            }
          }
        },
        onStreamChunk: (chunk) => {
          vibeLogger.debug('[CognitiveLoop] Stream chunk:', chunk?.slice(0, 50));
          if (streamingMessageIdRef.current && chunk) {
            streamingContentRef.current += chunk;
            store.updateMessage(streamingMessageIdRef.current, {
              content: streamingContentRef.current,
              isStreaming: true
            });
          }
        },
        onToolCall: handleToolCall,
        onCodingComplete: (result) => {
          vibeLogger.debug('[CognitiveLoop] Coding complete:', result);
          window.dispatchEvent(new CustomEvent('vibe-hmr-update', {
            detail: { filesChanged: result.filesChanged, summary: result.summary, timestamp: Date.now() }
          }));

          // Run dependency-resolver after AI writes (openv0 pattern)
          import('@/lib/vibe/dependency-resolver').then(({ dependencyResolver }) => {
            const changedFiles = result.filesChanged || [];
            if (changedFiles.length > 0) {
              const fileContents: Record<string, string> = {};
              for (const f of changedFiles) {
                const storeFile = store.getState().fileTree.find((n: any) => n.path === f);
                if (storeFile?.content) fileContents[f] = storeFile.content;
              }
              const analysis = dependencyResolver.analyze(fileContents);
              if (analysis.missing.length > 0) {
                vibeLogger.debug('[CognitiveLoop] Missing dependencies detected:', analysis.missing);
              }
            }
          }).catch(() => { /* dependency-resolver not critical */ });
        }
      });
    });
    return () => {
      cancelled = true;
      // Cleanup: clear subscriptions to prevent memory leak on unmount/re-render
      getCognitiveLoop().then((loop) => loop.subscribe({}));
    };
  }, [handleToolCall, store]);

  // Listen for code apply events from chat UI (fallback for unapplied code blocks)
  useEffect(() => {
    const handleApplyCode = async (e: Event) => {
      const { filePath, code } = (e as CustomEvent).detail;
      if (!filePath || !code || !webContainer.instance) return;
      try {
        const normalizedPath = filePath.startsWith('/') ? filePath.slice(1) : filePath;
        // Ensure parent directories exist
        const dirPath = normalizedPath.includes('/') ? normalizedPath.substring(0, normalizedPath.lastIndexOf('/')) : '';
        if (dirPath) {
          await webContainer.instance.fs.mkdir(dirPath, { recursive: true });
        }
        await fs.writeFile(normalizedPath, code);
        vibeLogger.debug(`[vibe-apply-code] Applied code to ${normalizedPath}`);
        store.appendTerminalOutput('main', `\n✅ Applied code to ${normalizedPath}\n`);
        // Refresh file tree
        const tree = await buildFileTree(webContainer.instance, '.');
        store.setFileTree(tree);
        // Open the file in editor
        store.openFile({
          path: normalizedPath,
          name: normalizedPath.split('/').pop()!,
          content: code,
          language: getLanguageFromPath(normalizedPath),
          isModified: false,
          isSaved: true,
          lastModified: Date.now()
        });
      } catch (err) {
        vibeLogger.error('[vibe-apply-code] Failed:', err);
        store.appendTerminalOutput('main', `\n❌ Failed to apply code to ${filePath}: ${err}\n`);
      }
    };
    window.addEventListener('vibe-apply-code', handleApplyCode);
    return () => window.removeEventListener('vibe-apply-code', handleApplyCode);
  }, [webContainer.instance, fs, store]);

  const sendMessage = useCallback(async (content: string) => {
    // Guard: Prevent concurrent execution
    if (isSendingRef.current) {
      vibeLogger.warn('[useVibeProject] sendMessage already in progress, ignoring duplicate call');
      return;
    }
    isSendingRef.current = true;

    store.addMessage({ id: `u_${Date.now()}`, role: 'user', content, timestamp: Date.now() });
    store.setAIThinking(true);

    const assistantId = `a_${Date.now()}`;

    // Initialize streaming refs
    streamingMessageIdRef.current = assistantId;
    streamingContentRef.current = '';

    store.addMessage({ id: assistantId, role: 'assistant', content: '💭 Initializing cognitive loop...', timestamp: Date.now(), isStreaming: true });

    // NEW: Clear tool calls ref for this new message
    completedToolCallsRef.current = [];

    try {
      // Build conversation history with token-based relevance pruning
      // Bolt.new pattern: prioritize recent messages, code-bearing messages, and system context
      // Budget: ~32000 chars (~8000 tokens) for conversation history
      // AI Consensus (5/5 AIs agreed): 12000 was too low for multi-turn coding sessions
      const CONTEXT_CHAR_BUDGET = 32000;
      const allMessages = store.messages
        .filter(m => m.role === 'user' || m.role === 'assistant');

      // Score each message for relevance
      const scoredMessages = allMessages.map((m, idx) => {
        let score = 0;
        const recency = idx / Math.max(allMessages.length - 1, 1); // 0 = oldest, 1 = newest
        score += recency * 50; // Recency: up to 50 points
        // Code-bearing messages are critical for context
        if (m.content.includes('```') || m.content.includes('write_file') || m.content.includes('search_replace')) {
          score += 30;
        }
        // User messages with clear intent keywords
        if (m.role === 'user') {
          score += 15;
          // Follow-up / modification messages are extra important
          if (/추가|수정|변경|바꿔|바꾸|업데이트|fix|add|change|update|modify|remove|delete/i.test(m.content)) {
            score += 10;
          }
        }
        // Tool call results contain file paths
        if (m.toolCalls && m.toolCalls.length > 0) score += 20;
        // First user message (original intent) always important
        if (idx === 0 && m.role === 'user') score += 40;
        // Last 3 messages always included
        if (idx >= allMessages.length - 3) score += 100;
        return { message: m, score, index: idx };
      });

      // Sort by score descending, then greedily pick within budget
      scoredMessages.sort((a, b) => b.score - a.score);
      let usedChars = 0;
      const selectedIndices = new Set<number>();
      for (const sm of scoredMessages) {
        const charCost = Math.min(sm.message.content.length, 3000) + 50; // overhead per message
        if (usedChars + charCost <= CONTEXT_CHAR_BUDGET) {
          selectedIndices.add(sm.index);
          usedChars += charCost;
        }
      }

      // Reconstruct in chronological order
      const conversationHistory = allMessages
        .map((m, idx) => ({ m, idx }))
        .filter(({ idx }) => selectedIndices.has(idx))
        .map(({ m }) => ({
          role: m.role,
          content: m.content.slice(0, 3000), // Per-message cap
          timestamp: m.timestamp,
          ai: m.ai
        }));

      vibeLogger.debug(`[VibeProject] Context pruning: ${allMessages.length} messages → ${conversationHistory.length} selected (${usedChars} chars)`);

      // Extract files created/modified in this session from tool calls
      const filesCreatedInSession = store.messages
        .filter(m => m.toolCalls && m.toolCalls.length > 0)
        .flatMap(m => m.toolCalls || [])
        .filter(tc => tc.tool === 'write_file' && tc.status === 'completed')
        .map(tc => tc.args?.path)
        .filter(Boolean);

      // P1 Fix: Build project files context (Cursor-like whole project awareness)
      // Using VibeContextEngine for intelligent file selection (bolt.diy/open-lovable pattern)
      const projectFilesContext: Array<{ path: string; content: string; }> = [];
      const isFollowUp = filesCreatedInSession.length > 0 || store.messages.filter(m => m.role === 'assistant').length > 0;
      
      if (webContainer.instance) {
        try {
          // 1. Collect all potential context files
          const allPotentialFiles: Array<{ path: string; content: string }> = [];
          const srcFiles = store.fileTree.filter(f => f.path?.match(/\.(tsx?|jsx?|css|json|md)$/));
          
          for (const file of srcFiles) {
            try {
              const filePath = file.path?.startsWith('/') ? file.path : `/${file.path}`;
              const content = await webContainer.instance.fs.readFile(filePath, 'utf-8');
              allPotentialFiles.push({ path: file.path!, content });
            } catch { /* skip missing */ }
          }

          // 2. Use Context Engine to select relevant ones
          const { vibeContextEngine } = await import('@/lib/vibe/vibe-context-engine');
          const contextBudget = await vibeContextEngine.buildContext(content, allPotentialFiles, {
            maxTokens: isFollowUp ? 12000 : 6000,
            activeFile: store.activeFile?.path
          });

          projectFilesContext.push(...contextBudget.files);
          vibeLogger.debug(`[useVibeProject] Context Engine selected ${projectFilesContext.length} files (${contextBudget.usedTokens} tokens)`);
        } catch (err) {
          vibeLogger.warn('[useVibeProject] Context selection failed, using fallback:', err);
        }
      }

      const context = {
        fileTree: store.fileTree,
        activeFile: store.activeFile?.path || null,
        activeFileContent: store.activeFile?.content || null,
        terminalOutput: shell.output.slice(-20),
        recentErrors: [],
        userIntent: content,
        // NEW: Conversation history for context retention
        conversationHistory,
        // NEW: Files created in this session
        filesCreatedInSession: [...new Set(filesCreatedInSession)],
        // NEW: Open files (currently being edited)
        openFiles: store.openFiles.map(f => ({ path: f.path, modified: f.isModified })),
        // P1 NEW: Project files content for Cursor-like context awareness
        projectFiles: projectFilesContext
      };

      const cogLoop = await getCognitiveLoop();
      if (webContainer.instance) cogLoop.setWebContainer(webContainer.instance);

      // Per-prompt AI selection (bolt.diy pattern): use preferred provider for this message only
      const preferredProvider = store.preferredAIProvider;
      if (preferredProvider) {
        cogLoop.setAIProvider(preferredProvider);
        store.setPreferredAIProvider(null); // clear after use so next message is auto again
      }

      // =====================================================================
      // AUTO-CONTINUATION LOOP: Execute → Check → Fix → Repeat
      // Iterates until preview works or max iterations reached
      // =====================================================================
      const MAX_CONTINUATION_ITERATIONS = 5;
      const PREVIEW_STABILIZE_WAIT_MS = 3000;
      let currentPrompt = content;
      let cumulativeReport = '';
      let totalFilesChanged = 0;
      let continuationIteration = 0;

      const waitForPreviewStabilize = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

      const checkForPreviewErrors = (): string | null => {
        const currentStore = useVibeStore.getState();
        return currentStore.previewError || null;
      };

      const getTerminalErrors = (): string | null => {
        const currentStore = useVibeStore.getState();
        const sessions = currentStore.terminalSessions || [];
        const mainTerm = sessions.find((s: { id: string; output?: string[] }) => s.id === 'main');
        const recent = (mainTerm?.output || []).slice(-15).join('\n');
        const errorPatterns = [
          /Failed to resolve import/i,
          /Module not found/i,
          /SyntaxError/i,
          /Unexpected token/i,
          /Cannot find module/i,
          /Build failed/i,
          /\[vite\].*error/i,
        ];
        for (const pattern of errorPatterns) {
          const match = recent.match(pattern);
          if (match) {
            const lines = recent.split('\n');
            return lines.find(l => pattern.test(l)) || match[0];
          }
        }
        return null;
      };

      while (continuationIteration <= MAX_CONTINUATION_ITERATIONS) {
        vibeLogger.debug(`[AutoContinuation] Iteration ${continuationIteration}/${MAX_CONTINUATION_ITERATIONS}: Processing...`);

        if (continuationIteration > 0) {
          // Update streaming message to show continuation
          store.appendTerminalOutput('main', `\n🔄 [자동 수정] 반복 ${continuationIteration}/${MAX_CONTINUATION_ITERATIONS} - 에러 수정 중...\n`);
          const contMsgContent = streamingContentRef.current
            ? `${streamingContentRef.current}\n\n---\n\n🔄 **자동 수정 반복 ${continuationIteration}** - 에러 감지, 자동 수정 시작...`
            : `🔄 자동 수정 반복 ${continuationIteration} 시작...`;
          store.updateMessage(assistantId, { content: contMsgContent, isStreaming: true });
        }

        const report = await cogLoop.process(currentPrompt, context);
        cumulativeReport += (cumulativeReport ? '\n---\n' : '') + report;

        // Count files changed
        const filesMatch = report.match(/Completed (\d+)/);
        if (filesMatch) totalFilesChanged += parseInt(filesMatch[1], 10);

        // Start dev server if not running after first iteration
        if (continuationIteration === 0 && autoPreviewAfterCoding && totalFilesChanged > 0 && !serverRunning) {
          vibeLogger.debug('[AutoContinuation] Auto-starting dev server after initial generation...');
          store.appendTerminalOutput('main', `\n🚀 AI 작업 완료! (${totalFilesChanged}개 파일 변경)\n`);
          store.appendTerminalOutput('main', '📺 미리보기 자동 시작 중...\n');

          const instance = webContainer.instance;
          if (instance) {
            store.setProjectLoading(true, 'starting', '미리보기 시작 중...');
            // Kill existing dev server process to prevent port conflicts
            if (devServerProcessRef.current) {
              try { devServerProcessRef.current.kill(); } catch { /* best effort */ }
              devServerProcessRef.current = null;
            }
            store.appendTerminalOutput('main', '\n$ npm run dev\n');
            try {
              const devProc = await instance.spawn('npm', ['run', 'dev']);
              devServerProcessRef.current = { process: devProc, kill: () => devProc.kill() };
              let serverUrlFound = false;
              let devOutputBuffer = '';

              devProc.output.pipeTo(new WritableStream({
                write(data) {
                  const text = typeof data === 'string' ? data : String(data);
                  store.appendTerminalOutput('main', text);
                  devOutputBuffer += text;

                  // Detect dev server URL from output
                  if (!serverUrlFound) {
                    const viteMatch = devOutputBuffer.match(/Local:\s*(https?:\/\/[^\s]+)/);
                    const portMatch = devOutputBuffer.match(/localhost:(\d{4,5})/) ||
                      devOutputBuffer.match(/127\.0\.0\.1:(\d{4,5})/);

                    if (viteMatch || portMatch) {
                      serverUrlFound = true;
                      const url = viteMatch?.[1] || `http://localhost:${portMatch?.[1]}`;
                      const port = portMatch ? parseInt(portMatch[1], 10) : 5173;
                      vibeLogger.debug('[AutoContinuation] Dev server URL detected:', url, 'port:', port);
                      store.setPreviewUrl(url, port);
                      setServerRunning(true);
                      store.setProjectLoading(false, 'ready', '');
                      store.setPreviewError(null);
                    }
                  }
                }
              }));
              vibeLogger.debug('[AutoContinuation] Dev server started');

              // Wait for server URL detection (max 30 seconds — increased for complex projects)
              const SERVER_URL_TIMEOUT_MS = 30000;
              const serverWaitStart = Date.now();
              while (!serverUrlFound && Date.now() - serverWaitStart < SERVER_URL_TIMEOUT_MS) {
                await new Promise(r => setTimeout(r, 500));
              }
              if (!serverUrlFound) {
                vibeLogger.warn('[AutoContinuation] Dev server URL not detected within 20s');
                store.setProjectLoading(false);
              }
            } catch (e) {
              vibeLogger.error('[AutoContinuation] Auto-start dev server failed:', e);
              store.setProjectLoading(false);
              store.setPreviewError('미리보기 자동 시작 실패');
            }
          }
        }

        // Wait for HMR/preview to stabilize
        vibeLogger.debug('[AutoContinuation] Waiting for preview to stabilize...');
        await waitForPreviewStabilize(PREVIEW_STABILIZE_WAIT_MS);

        // Check for errors
        const previewError = checkForPreviewErrors();
        const terminalError = getTerminalErrors();
        let detectedError = previewError || terminalError;

        if (!detectedError) {
          vibeLogger.debug('[AutoContinuation] No errors detected - preview looks good!');
          break;
        }

        // =================================================================
        // QUICK-FIX: Try direct config-level fixes before delegating to AI
        // PostCSS, Tailwind config, circular imports can be fixed instantly
        // =================================================================
        const isConfigError = detectedError.includes('[postcss]') ||
          detectedError.includes('plugin:vite:css') ||
          detectedError.includes('@tailwind') ||
          detectedError.includes('Maximum call stack') ||
          detectedError.includes('Unexpected token');

        if (isConfigError && webContainer.instance) {
          vibeLogger.debug('[AutoContinuation] Config-level error detected, attempting quick-fix...');
          store.appendTerminalOutput('main', `\n🔧 [자동수정] 설정 파일 에러 감지, 즉시 수정 시도...\n`);

          const quickFixResult = await fixPostCSSErrors(webContainer.instance, detectedError);
          if (quickFixResult.fixed) {
            store.appendTerminalOutput('main', `✅ [자동수정] 설정 수정 완료: ${quickFixResult.actions.join(', ')}\n`);

            // npm install if packages changed
            if (quickFixResult.actions.some(a => a.includes('package.json'))) {
              store.appendTerminalOutput('main', '📦 [자동수정] npm install 실행 중...\n');
              try {
                const installProc = await webContainer.instance.spawn('npm', ['install']);
                await installProc.output.pipeTo(new WritableStream({
                  write(data) { store.appendTerminalOutput('main', String(data)); }
                }));
                await installProc.exit;
              } catch { /* best effort */ }
            }

            // Wait and re-check
            await waitForPreviewStabilize(PREVIEW_STABILIZE_WAIT_MS);
            store.setPreviewError(null);
            const recheckError = checkForPreviewErrors() || getTerminalErrors();
            if (!recheckError) {
              vibeLogger.debug('[AutoContinuation] Quick-fix resolved the error!');
              store.appendTerminalOutput('main', `✅ [자동수정] 에러 완전 해결!\n`);
              break;
            }
            // Still has errors, delegate to AI
            detectedError = recheckError;
            store.appendTerminalOutput('main', `⚠️ [자동수정] 설정 수정 후에도 에러 존재, AI 수정 진행...\n`);
          }

          // Also run general detectWebContainerErrors
          await detectWebContainerErrors(webContainer.instance);
        }

        // Max iterations reached
        if (continuationIteration >= MAX_CONTINUATION_ITERATIONS) {
          vibeLogger.debug(`[AutoContinuation] Max iterations (${MAX_CONTINUATION_ITERATIONS}) reached with errors still present`);
          store.appendTerminalOutput('main', `\n⚠️ [자동 수정] ${MAX_CONTINUATION_ITERATIONS}회 반복 후에도 에러 존재 - 수동 확인 필요\n`);
          break;
        }

        // Build error fix prompt for next iteration
        vibeLogger.debug(`[AutoContinuation] Error detected: ${detectedError.slice(0, 100)}`);
        currentPrompt = `[자동 에러 수정 - 반복 ${continuationIteration + 1}]

다음 에러가 발생했습니다. 즉시 수정해주세요:

## 에러
${detectedError}

## 이전 작업 결과
${report.slice(0, 500)}

## 요청사항
1. 위 에러를 분석하고 원인을 파악하세요
2. 수정이 필요한 파일을 찾아 SEARCH/REPLACE 블록으로 수정하세요
3. 누락된 파일이나 import가 있다면 생성/추가하세요
4. 기존 코드를 최대한 유지하며 최소한의 변경만 수행하세요`;

        // Update context with latest state
        if (webContainer.instance) {
          try {
            const updatedTree = await buildFileTree(webContainer.instance, '.');
            context.fileTree = updatedTree;
          } catch { /* keep existing tree */ }
        }

        // Clear preview error before next attempt
        store.setPreviewError(null);
        continuationIteration++;
      }

      // Final message update
      const finalContent = streamingContentRef.current
        ? `${streamingContentRef.current}\n\n---\n\n**Result:**\n${cumulativeReport}${continuationIteration > 0 ? `\n\n🔄 자동 수정 ${continuationIteration}회 수행` : ''}`
        : cumulativeReport;

      // Include completed tool calls in the message for context tracking
      const toolCallsForMessage = completedToolCallsRef.current.map(tc => ({
        tool: tc.tool,
        args: tc.args,
        result: tc.result,
        status: tc.status as 'completed' | 'failed'
      }));

      store.updateMessage(assistantId, {
        content: finalContent,
        isStreaming: false,
        toolCalls: toolCallsForMessage.length > 0 ? toolCallsForMessage : undefined
      });
    } catch (err) {
      const errorContent = streamingContentRef.current
        ? `${streamingContentRef.current}\n\n❌ **Error:** ${err}`
        : `❌ Error: ${err}`;
      store.updateMessage(assistantId, { content: errorContent, isStreaming: false });
    } finally {
      // Clear streaming refs and tool calls
      streamingMessageIdRef.current = null;
      streamingContentRef.current = '';
      completedToolCallsRef.current = [];
      store.setAIThinking(false);
      isSendingRef.current = false;
    }
  }, [store, shell, webContainer.instance]);

  const createProject = useCallback(async (name: string, framework: any) => {
    try {
      store.setProjectLoading(true, 'booting', 'WebContainer 부팅 중...');

      // Stop running dev server before creating new project
      try { devServer.stop(); } catch { /* no server running */ }

      const proj = store.createNewProject(name, framework);

      // [FIX] Proper null check for WebContainer instance
      let inst = webContainer.instance;
      if (!inst) {
        inst = await webContainer.boot();
      }

      if (!inst) {
        throw new Error('Failed to boot WebContainer');
      }

      store.setProjectLoading(true, 'mounting', '프로젝트 파일 생성 중...');

      // CRITICAL FIX: Clean up ALL old files before mounting new project
      // Without this, files from previous projects persist in the shared WebContainer
      // and cause conflicts (e.g., Vite loads old App.jsx instead of new App.tsx)
      try {
        const rootEntries = await inst.fs.readdir('/').catch(() => []);
        const protectedDirs = ['node_modules', '.webcontainer']; // Don't touch these
        for (const entry of rootEntries) {
          if (protectedDirs.includes(entry)) continue;
          try {
            await inst.fs.rm(entry, { recursive: true });
          } catch { /* ignore individual failures */ }
        }
        vibeLogger.debug('[createProject] Cleaned old project files:', rootEntries.length, 'entries (kept node_modules)');
      } catch { /* fresh WebContainer, nothing to clean */ }

      const defaultFiles = createDefaultProject(framework);
      await inst.mount(defaultFiles);
      store.setFileTree(await buildFileTree(inst, '.'));
      store.updateProject({ status: 'ready' });

      // Save project to SQLite (with localStorage fallback)
      const flatFiles: Record<string, string> = {};
      const flattenTree = (tree: any, basePath = '') => {
        for (const [key, value] of Object.entries(tree)) {
          const path = basePath ? `${basePath}/${key}` : key;
          if ((value as any).file) {
            flatFiles[path] = (value as any).file.contents;
          } else if ((value as any).directory) {
            flattenTree((value as any).directory, path);
          }
        }
      };
      flattenTree(defaultFiles);
      // Save to SQLite API (primary) + localStorage (backup)
      await saveProject({
        id: proj.id,
        name: proj.name,
        framework: proj.framework,
        files: flatFiles,
        settings: proj.settings,
      });
      saveLocalProjectSnapshot(proj, flatFiles);

      // Auto install
      store.setProjectLoading(true, 'installing', 'npm 패키지 설치 중...');
      store.appendTerminalOutput('main', '\n$ npm install\n');
      const proc = await inst.spawn('npm', ['install']);
      proc.output.pipeTo(new WritableStream({
        write(data) {
          store.appendTerminalOutput('main', typeof data === 'string' ? data : String(data));
        }
      }));
      const exitCode = await proc.exit;

      if (exitCode === 0) {
        store.setProjectLoading(true, 'starting', '개발 서버 시작 중...');
        await devServer.start();
      }
      // Note: setProjectLoading(false) will be called in onServerReady callback
    } catch (error) {
      vibeLogger.error('[createProject] Failed:', error);
      store.setProjectLoading(false);
    }
  }, [webContainer, store, devServer]);

  const returnValue = {
    ...store,
    createProject,
    sendMessage,
    terminalOutput: shell.output || [],
    // FIX: Use serverRunning state which is updated when server-ready event fires
    // This works for both createProject (uses devServer.start()) and openProject (spawns directly)
    isServerRunning: serverRunning || devServer.isRunning,
    isCommandRunning: shell.isRunning,
    // Auto-fix functionality for "자동 수정" button
    autoFixAvailable,
    autoFixMissingFile,
    openFile: async (path: string) => {
      const content = await fs.readFile(path);
      store.openFile({ path, name: path.split('/').pop()!, content, language: getLanguageFromPath(path), isModified: false, isSaved: true, lastModified: Date.now() });
    },
    closeFile: (path: string) => {
      store.closeFile(path);
    },
    updateContent: (content: string) => {
      if (store.activeFile) {
        store.updateFileContent(store.activeFile.path, content);
      }
    },
    saveFile: async (path: string) => {
      vibeLogger.debug('[saveFile] Called with path:', path);
      const file = store.openFiles.find(f => f.path === path);
      vibeLogger.debug('[saveFile] File found:', file ? 'yes' : 'no');
      if (file) {
        vibeLogger.debug('[saveFile] Writing to WebContainer:', path, 'content length:', file.content.length);
        await fs.writeFile(path, file.content);
        vibeLogger.debug('[saveFile] WebContainer write complete');
        store.markFileSaved(path);
        // Task #5: Sync to local storage
        if (store.currentProject) {
          updateLocalProjectSnapshotFile(store.currentProject, path, file.content);
        }
        vibeLogger.debug('[saveFile] Save complete for:', path);
      }
    },
    createFile: async (path: string) => {
      if (!webContainer.instance) return;
      await webContainer.instance.fs.writeFile(path, '');
      const tree = await buildFileTree(webContainer.instance, '.');
      store.setFileTree(tree);
      store.openFile({ path, name: path.split('/').pop()!, content: '', language: getLanguageFromPath(path), isModified: false, isSaved: true, lastModified: Date.now() });
      // Task #5: Sync to local storage
      if (store.currentProject) {
        updateLocalProjectSnapshotFile(store.currentProject, path, '');
      }
    },
    deleteFile: async (path: string) => {
      if (!webContainer.instance) return;
      await webContainer.instance.fs.rm(path);
      const tree = await buildFileTree(webContainer.instance, '.');
      store.setFileTree(tree);
      store.closeFile(path);
      // Task #5: Sync to local storage
      if (store.currentProject) {
        removeLocalProjectSnapshotFile(store.currentProject, path);
      }
    },
    renameFile: async (oldPath: string, newPath: string) => {
      if (!webContainer.instance) return;

      // CRITICAL FIX: Prevent deletion when oldPath === newPath
      if (oldPath === newPath) {
        vibeLogger.warn('[renameFile] Same path provided, skipping rename');
        return;
      }

      // CRITICAL FIX: Validate newPath is not empty
      if (!newPath || newPath.trim() === '') {
        vibeLogger.error('[renameFile] New path is empty, aborting');
        return;
      }

      try {
        const content = await fs.readFile(oldPath);
        await webContainer.instance.fs.writeFile(newPath, content);
        await webContainer.instance.fs.rm(oldPath);
        const tree = await buildFileTree(webContainer.instance, '.');
        store.setFileTree(tree);
        store.closeFile(oldPath);
        store.openFile({ path: newPath, name: newPath.split('/').pop()!, content, language: getLanguageFromPath(newPath), isModified: false, isSaved: true, lastModified: Date.now() });
        // Task #5: Sync to local storage
        if (store.currentProject) {
          renameLocalProjectSnapshotFile(store.currentProject, oldPath, newPath);
        }
      } catch (e) {
        vibeLogger.error('[renameFile] Failed to rename:', e);
      }
    },
    updateFile: async (path: string, content: string) => {
      if (!webContainer.instance) return;
      try {
        await webContainer.instance.fs.writeFile(path, content);
        // Update store
        const openFile = store.openFiles.find(f => f.path === path);
        if (openFile) {
          store.updateFileContent(path, content);
          store.markFileSaved(path);
        }
        vibeLogger.debug('[updateFile] Successfully updated:', path);
      } catch (e) {
        vibeLogger.error('[updateFile] Failed:', path, e);
      }
    },
    // Read file content from WebContainer (used by Style Sync Engine)
    readFile: async (path: string): Promise<string | null> => {
      if (!webContainer.instance) return null;
      try {
        const contentBuffer = await webContainer.instance.fs.readFile(path, 'utf-8');
        return typeof contentBuffer === 'string' ? contentBuffer : new TextDecoder().decode(contentBuffer);
      } catch {
        return null;
      }
    },
    // Apply a search-replace code change to a file (used by Style Sync Engine)
    applyCodeChange: async (path: string, searchBlock: string, replaceBlock: string) => {
      if (!webContainer.instance) return;
      try {
        const contentBuffer = await webContainer.instance.fs.readFile(path, 'utf-8');
        const currentContent = typeof contentBuffer === 'string' ? contentBuffer : new TextDecoder().decode(contentBuffer);
        const blocks: SearchReplaceBlock[] = [{ searchBlock, replaceBlock }];
        const result = applySearchReplaceBlocks(currentContent, blocks);
        if (result.success && result.content) {
          await webContainer.instance.fs.writeFile(path, result.content);
          // Update open file in store if it's currently open
          const openFile = store.openFiles.find(f => f.path === path);
          if (openFile) {
            store.updateFileContent(path, result.content);
            store.markFileSaved(path);
          }
          vibeLogger.debug('[applyCodeChange] Successfully applied to:', path);
        }
      } catch (e) {
        vibeLogger.error('[applyCodeChange] Failed:', path, e);
      }
    },
    startDevServer: async () => {
      // Check if WebContainer instance is available
      const instance = webContainer.instance;
      if (!instance) {
        vibeLogger.error('[startDevServer] WebContainer instance not available');
        store.setPreviewError('WebContainer가 준비되지 않았습니다. 프로젝트를 먼저 열어주세요.');
        return;
      }

      // Kill existing dev server process to prevent port conflicts
      if (devServerProcessRef.current) {
        vibeLogger.debug('[startDevServer] Killing existing dev server process');
        try { devServerProcessRef.current.kill(); } catch { /* best effort */ }
        devServerProcessRef.current = null;
      }

      // Show loading state
      store.setProjectLoading(true, 'starting', '개발 서버 시작 중...');
      store.appendTerminalOutput('main', '\n$ npm run dev\n');

      try {
        const proc = await instance.spawn('npm', ['run', 'dev']);
        devServerProcessRef.current = { process: proc, kill: () => proc.kill() };
        let serverUrlFound = false;
        let devOutputBuffer = '';

        proc.output.pipeTo(new WritableStream({
          write(data) {
            const text = typeof data === 'string' ? data : String(data);
            store.appendTerminalOutput('main', text);
            devOutputBuffer += text;

            // Detect dev server URL from terminal output (fallback for onServerReady)
            if (!serverUrlFound) {
              const viteMatch = devOutputBuffer.match(/Local:\s*(https?:\/\/[^\s]+)/);
              const portMatch = devOutputBuffer.match(/localhost:(\d{4,5})/) ||
                devOutputBuffer.match(/127\.0\.0\.1:(\d{4,5})/);

              if (viteMatch || portMatch) {
                serverUrlFound = true;
                const url = viteMatch?.[1] || `http://localhost:${portMatch?.[1]}`;
                const port = portMatch ? parseInt(portMatch[1], 10) : 5173;
                vibeLogger.debug('[startDevServer] Dev server URL detected from output:', url);
                store.setPreviewUrl(url, port);
                setServerRunning(true);
                store.setProjectLoading(false, 'ready', '');
                store.setPreviewError(null);
              }
            }
          }
        }));
        vibeLogger.debug('[startDevServer] Dev server process started');
      } catch (e) {
        vibeLogger.error('[startDevServer] Failed to start:', e);
        devServerProcessRef.current = null;
        store.setProjectLoading(false);
        store.setPreviewError('개발 서버 시작 실패. 터미널에서 에러를 확인하세요.');
      }
    },
    stopDevServer: () => {
      vibeLogger.debug('[useVibeProject] stopDevServer called - stopping server and canceling loading');
      // Abort any ongoing openProject operation
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      // Kill tracked dev server process
      if (devServerProcessRef.current) {
        try { devServerProcessRef.current.kill(); } catch { /* best effort */ }
        devServerProcessRef.current = null;
      }
      devServer.stop();
      setServerRunning(false);
      // CRITICAL: Also cancel any loading state - user explicitly requested stop
      store.setProjectLoading(false, 'idle', '');
      store.setPreviewError(null);
    },
    restartDevServer: async () => {
      const instance = webContainer.instance;
      if (!instance) {
        vibeLogger.error('[restartDevServer] WebContainer instance not available');
        store.setPreviewError('WebContainer가 준비되지 않았습니다.');
        return;
      }

      // Kill tracked dev server process
      if (devServerProcessRef.current) {
        try { devServerProcessRef.current.kill(); } catch { /* best effort */ }
        devServerProcessRef.current = null;
      }
      devServer.stop();
      setServerRunning(false);

      // Show loading state
      store.setProjectLoading(true, 'starting', '개발 서버 재시작 중...');
      store.appendTerminalOutput('main', '\n$ npm run dev (restart)\n');

      try {
        const proc = await instance.spawn('npm', ['run', 'dev']);
        devServerProcessRef.current = { process: proc, kill: () => proc.kill() };
        let serverUrlFound = false;
        let devOutputBuffer = '';

        proc.output.pipeTo(new WritableStream({
          write(data) {
            const text = typeof data === 'string' ? data : String(data);
            store.appendTerminalOutput('main', text);
            devOutputBuffer += text;

            // Detect dev server URL from terminal output (fallback for onServerReady)
            if (!serverUrlFound) {
              const viteMatch = devOutputBuffer.match(/Local:\s*(https?:\/\/[^\s]+)/);
              const portMatch = devOutputBuffer.match(/localhost:(\d{4,5})/) ||
                devOutputBuffer.match(/127\.0\.0\.1:(\d{4,5})/);

              if (viteMatch || portMatch) {
                serverUrlFound = true;
                const url = viteMatch?.[1] || `http://localhost:${portMatch?.[1]}`;
                const port = portMatch ? parseInt(portMatch[1], 10) : 5173;
                vibeLogger.debug('[restartDevServer] Dev server URL detected from output:', url);
                store.setPreviewUrl(url, port);
                setServerRunning(true);
                store.setProjectLoading(false, 'ready', '');
                store.setPreviewError(null);
              }
            }
          }
        }));
        vibeLogger.debug('[restartDevServer] Dev server process restarted');
      } catch (e) {
        vibeLogger.error('[restartDevServer] Failed to restart:', e);
        devServerProcessRef.current = null;
        store.setProjectLoading(false);
        store.setPreviewError('개발 서버 재시작 실패.');
      }
    },
    runCommand: async (command: string) => {
      store.appendTerminalOutput('main', `$ ${command}\n`);
      const [cmd, ...args] = command.split(' ');
      await shell.spawn(cmd, args);
    },
    killProcess: () => shell.kill(),
    clearTerminalOutput: () => shell.clearOutput(),
    openProject: async (projectId: string) => {
      try {
        // Cancel any previous openProject operation
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
        abortControllerRef.current = new AbortController();
        const signal = abortControllerRef.current.signal;

        // Helper to check if operation was cancelled
        const checkAborted = () => {
          if (signal.aborted) {
            vibeLogger.debug('[OpenProject] Operation cancelled by user');
            throw new DOMException('Operation cancelled', 'AbortError');
          }
        };

        store.setProjectLoading(true, 'booting', 'WebContainer 부팅 중...');

        // Load from SQLite API first, fallback to localStorage
        let projectData = await loadProject(projectId);
        if (!projectData) {
          // Fallback to localStorage
          const localSnapshot = loadLocalProjectSnapshot(projectId);
          if (localSnapshot) {
            projectData = {
              id: localSnapshot.id,
              name: localSnapshot.name,
              description: '',
              framework: localSnapshot.framework || 'react',
              files: localSnapshot.files || {},
              settings: {},
              createdAt: localSnapshot.lastModified,
              lastModified: localSnapshot.lastModified,
            };
          }
        }

        if (!projectData) {
          vibeLogger.error('[OpenProject] No project found:', projectId);
          store.setProjectLoading(false);
          return;
        }

        // Use projectData.files instead of snapshot.files
        const snapshot = { ...projectData, files: projectData.files };

        // P0 FIX: If SQLite/localStorage returned empty files, recover from zustand persisted openFiles
        // This handles the case where save failed but zustand still has file contents from the session
        if (!snapshot.files || Object.keys(snapshot.files).length === 0) {
          const persistedOpenFiles = store.openFiles;
          if (persistedOpenFiles && persistedOpenFiles.length > 0) {
            vibeLogger.debug('[OpenProject] SQLite files empty, recovering from persisted openFiles:', persistedOpenFiles.length, 'files');
            const recoveredFiles: Record<string, string> = {};
            for (const f of persistedOpenFiles) {
              if (f.path && f.content) {
                recoveredFiles[f.path] = f.content;
              }
            }
            if (Object.keys(recoveredFiles).length > 0) {
              snapshot.files = recoveredFiles;
              // Save recovered files back to SQLite so next refresh also works
              saveProject({
                id: projectId,
                name: snapshot.name,
                framework: snapshot.framework,
                files: recoveredFiles,
              }).catch(err => vibeLogger.warn('[OpenProject] Failed to save recovered files:', err));
            }
          }
        }

        // Check if cancelled before booting
        checkAborted();

        // Boot WebContainer if not already booted
        const instance = webContainer.instance || await webContainer.boot();
        if (!instance) {
          throw new Error('Failed to boot WebContainer');
        }

        // Check if cancelled before mounting
        checkAborted();

        // Convert flat files to FileSystemTree format for mounting
        store.setProjectLoading(true, 'mounting', '프로젝트 파일 로드 중...');
        let flatFiles = snapshot.files || {};

        // FIX: Ensure essential files exist - merge with defaults if missing
        const essentialFiles = ['package.json', 'index.html', 'vite.config.js'];
        const hasMissingEssentials = essentialFiles.some(f => !flatFiles[f]);

        if (hasMissingEssentials) {
          vibeLogger.debug('[OpenProject] Missing essential files, merging with defaults. Current file count:', Object.keys(flatFiles).length);
          const defaultTree = createDefaultProject(snapshot.framework || 'react');
          const defaultFlat = flattenFileTree(defaultTree);
          // Merge: keep existing files, add missing defaults
          flatFiles = { ...defaultFlat, ...flatFiles };

          // Save merged files back to SQLite to fix the data
          updateProject(projectId, { files: flatFiles }).catch(err =>
            vibeLogger.warn('[OpenProject] Failed to save merged files:', err)
          );
        }

        const fileSystemTree = buildFileTreeFromFiles(flatFiles);

        // Mount the project files in correct format
        await instance.mount(fileSystemTree);

        // =====================================================================
        // POST-MOUNT VALIDATION: Fix corrupted config files before npm install
        // Prevents PostCSS/Tailwind errors and Maximum call stack overflow
        // =====================================================================
        const validateAndFixConfigFiles = async () => {
          try {
            // 1. Validate tailwind.config.js - must be valid JS, not CSS
            try {
              const twConfig = await instance.fs.readFile('tailwind.config.js', 'utf-8');
              const hasCSSInConfig = /^@tailwind\s/m.test(twConfig) ||
                /^@import\s/m.test(twConfig) ||
                /^@layer\s/m.test(twConfig) ||
                /^@keyframes\s/m.test(twConfig) ||
                /opacity:\s*['"]?\d/m.test(twConfig) ||
                /transform:\s*['"]?translate/m.test(twConfig);
              const isMissingModuleExports = !twConfig.includes('module.exports') &&
                !twConfig.includes('export default');

              if (hasCSSInConfig || isMissingModuleExports) {
                vibeLogger.warn('[OpenProject] tailwind.config.js contains CSS or invalid JS - regenerating');
                await instance.fs.writeFile('tailwind.config.js', `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
`);
              }
            } catch { /* no tailwind.config.js - that's fine */ }

            // 2. Validate postcss.config.js if @tailwind directives exist
            try {
              const indexCSS = await instance.fs.readFile('src/index.css', 'utf-8');
              if (/@tailwind\s+(base|components|utilities)/.test(indexCSS)) {
                let needsPostCSS = false;
                try {
                  const postcss = await instance.fs.readFile('postcss.config.js', 'utf-8');
                  needsPostCSS = !postcss.includes('tailwindcss');
                } catch { needsPostCSS = true; }

                if (needsPostCSS) {
                  vibeLogger.warn('[OpenProject] postcss.config.js missing or invalid - creating');
                  await instance.fs.writeFile('postcss.config.js', `module.exports = {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
`);
                }

                // Ensure tailwind.config.js exists when @tailwind used
                try {
                  await instance.fs.readFile('tailwind.config.js', 'utf-8');
                } catch {
                  await instance.fs.writeFile('tailwind.config.js', `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
`);
                }

                // Ensure deps in package.json
                try {
                  const pkgRaw = await instance.fs.readFile('package.json', 'utf-8');
                  const pkg = JSON.parse(pkgRaw);
                  if (!pkg.devDependencies) pkg.devDependencies = {};
                  let changed = false;
                  for (const [dep, ver] of [['tailwindcss', '^3.4.0'], ['postcss', '^8.4.0'], ['autoprefixer', '^10.4.0']]) {
                    if (!pkg.devDependencies[dep] && !pkg.dependencies?.[dep]) {
                      pkg.devDependencies[dep] = ver;
                      changed = true;
                    }
                  }
                  if (changed) {
                    await instance.fs.writeFile('package.json', JSON.stringify(pkg, null, 2));
                    vibeLogger.debug('[OpenProject] Added tailwind/postcss/autoprefixer to package.json');
                  }
                } catch { /* ignore */ }
              }
            } catch { /* no index.css */ }

            // 3. Check for circular imports (App imports main)
            for (const appPath of ['src/App.jsx', 'src/App.tsx']) {
              try {
                const appContent = await instance.fs.readFile(appPath, 'utf-8');
                if (/import\s+.*from\s+['"]\.\/main['"]/i.test(appContent)) {
                  vibeLogger.warn(`[OpenProject] ${appPath} has circular import to main - removing`);
                  const fixed = appContent.replace(/import\s+.*from\s+['"]\.\/main['"]\s*;?\n?/gi, '');
                  await instance.fs.writeFile(appPath, fixed);
                }
              } catch { /* file doesn't exist */ }
            }
          } catch (err) {
            vibeLogger.warn('[OpenProject] Config validation error:', err);
          }
        };

        await validateAndFixConfigFiles();

        // Notify other tabs that this project is now open
        notifyProjectOpened(projectId);

        // FIX: Patch vite.config to add server.host for WebContainer server-ready event
        // Task #4: Enhanced patching for better stability
        const patchViteConfig = async (configPath: string) => {
          try {
            const viteConfigContent = await instance.fs.readFile(configPath, 'utf-8');

            // Check if server.host is already configured
            if (viteConfigContent.includes('host: true') || viteConfigContent.includes("host: '0.0.0.0'")) {
              vibeLogger.debug('[OpenProject] vite config already has server.host');
              return;
            }

            let patchedConfig = viteConfigContent;

            // Strategy 1: Add to existing server block
            if (viteConfigContent.includes('server:')) {
              patchedConfig = viteConfigContent.replace(
                /server:\s*\{/,
                'server: {\n    host: true,  // Required for WebContainer'
              );
            }
            // Strategy 2: Add server block after plugins
            else if (viteConfigContent.includes('plugins:')) {
              patchedConfig = viteConfigContent.replace(
                /(plugins:\s*\[[^\]]*\]),?/,
                '$1,\n  server: {\n    host: true,  // Required for WebContainer\n  },'
              );
            }
            // Strategy 3: Add before closing brace of defineConfig
            else if (viteConfigContent.includes('defineConfig')) {
              patchedConfig = viteConfigContent.replace(
                /}\s*\)\s*$/,
                ',\n  server: {\n    host: true,  // Required for WebContainer\n  }\n})'
              );
            }
            // Strategy 4: Add before export default's closing brace
            else {
              patchedConfig = viteConfigContent.replace(
                /}\s*$/,
                ',\n  server: {\n    host: true,  // Required for WebContainer\n  }\n}'
              );
            }

            if (patchedConfig !== viteConfigContent) {
              await instance.fs.writeFile(configPath, patchedConfig);
              vibeLogger.debug(`[OpenProject] Patched ${configPath} with server.host`);
            }
          } catch (e) {
            vibeLogger.warn(`[OpenProject] Could not patch ${configPath}:`, e);
          }
        };

        // Try both .js and .ts config files
        try {
          await patchViteConfig('vite.config.js');
        } catch {
          try {
            await patchViteConfig('vite.config.ts');
          } catch {
            vibeLogger.warn('[OpenProject] No vite.config found to patch');
          }
        }

        store.setFileTree(await buildFileTree(instance, '.'));

        // P0 FIX: Restore activeFile from persisted state
        // After refresh, zustand persists activeFile.path but not full content.
        // Re-open the file from WebContainer to restore full editor state.
        const persistedActivePath = store.activeFile?.path;
        if (persistedActivePath && flatFiles[persistedActivePath]) {
          try {
            const content = await instance.fs.readFile(persistedActivePath, 'utf-8');
            const fileName = persistedActivePath.split('/').pop() || persistedActivePath;
            store.openFile({
              path: persistedActivePath,
              name: fileName,
              content,
              language: getLanguageFromPath(persistedActivePath),
              isModified: false,
              isSaved: true,
              lastModified: Date.now()
            });
            vibeLogger.debug('[OpenProject] Restored active file:', persistedActivePath);
          } catch (e) {
            vibeLogger.warn('[OpenProject] Could not restore active file:', persistedActivePath);
          }
        } else {
          // Auto-open main entry file
          const preferredFile = selectPreferredFile(Object.keys(flatFiles).filter(p => p.startsWith('src/')));
          if (preferredFile && flatFiles[preferredFile]) {
            try {
              const content = await instance.fs.readFile(preferredFile, 'utf-8');
              const fileName = preferredFile.split('/').pop() || preferredFile;
              store.openFile({
                path: preferredFile,
                name: fileName,
                content,
                language: getLanguageFromPath(preferredFile),
                isModified: false,
                isSaved: true,
                lastModified: Date.now()
              });
            } catch (e) {
              // Non-critical, skip
            }
          }
        }

        // Create full project object and set as current
        const project = {
          id: projectId,
          name: snapshot.name || 'Unnamed Project',
          description: '',
          framework: (snapshot.framework || 'react') as any,
          status: 'ready' as const,
          createdAt: snapshot.lastModified || Date.now(),
          lastModified: snapshot.lastModified || Date.now(),
          settings: {
            packageManager: 'npm' as const,
            autoSave: true,
            autoFormat: true,
            livePreview: true,
            aiAssist: true
          }
        };
        store.setCurrentProject(project);
        store.addRecentProject(project);

        vibeLogger.debug('[OpenProject] Successfully opened:', snapshot.name);

        // Check if cancelled before installing
        checkAborted();

        // FIX: Run npm install and start dev server for existing projects
        store.setProjectLoading(true, 'installing', 'npm 패키지 설치 중...');
        store.appendTerminalOutput('main', '\n$ npm install\n');
        const proc = await instance.spawn('npm', ['install']);
        proc.output.pipeTo(new WritableStream({
          write(data) {
            store.appendTerminalOutput('main', typeof data === 'string' ? data : String(data));
          }
        }));
        const exitCode = await proc.exit;
        vibeLogger.debug('[OpenProject] npm install exit code:', exitCode);

        if (exitCode === 0) {
          // Check if cancelled before starting dev server
          checkAborted();

          // OPTIMIZATION: Only auto-start dev server if autoStartDevServer is true
          // Otherwise, wait for user to click "시작" button or AI to complete coding
          if (!autoStartDevServer) {
            vibeLogger.debug('[OpenProject] Dev server auto-start disabled. Click "시작" to start preview.');
            store.setProjectLoading(false, 'ready', '');
            store.appendTerminalOutput('main', '\n✅ 프로젝트 준비 완료! "시작" 버튼을 눌러 미리보기를 실행하세요.\n');
            return;
          }

          vibeLogger.debug('[OpenProject] Starting dev server (autoStartDevServer=true)...');
          store.setProjectLoading(true, 'starting', '개발 서버 시작 중...');
          try {
            const devProc = await instance.spawn('npm', ['run', 'dev']);
            devProc.output.pipeTo(new WritableStream({
              write(data) {
                store.appendTerminalOutput('main', typeof data === 'string' ? data : String(data));
              }
            }));
            vibeLogger.debug('[OpenProject] Dev server process started');

            // Task #4: Add timeout for dev server startup with AUTO-RECOVERY
            // Enhanced: Parse terminal output to detect server URL even if server-ready event is missed
            let serverStartAttempts = 0;
            const MAX_SERVER_START_ATTEMPTS = 3;
            const SERVER_TIMEOUT = 30000; // 30 seconds per attempt (increased)
            let serverUrlDetected = false;

            const attemptServerStart = async () => {
              serverStartAttempts++;
              vibeLogger.debug(`[OpenProject] Server start attempt ${serverStartAttempts}/${MAX_SERVER_START_ATTEMPTS}`);

              // Enhanced: Monitor terminal output for server URL as fallback
              const checkForServerUrl = setInterval(() => {
                if (serverUrlDetected) return;

                // Get terminal output and look for common dev server patterns
                const terminalOutput = store.terminalSessions.find(s => s.id === 'main')?.output.join('') || '';

                // Dev server URL patterns (Vite, Next.js, Webpack, Deno, Bun, etc.)
                const viteMatch = terminalOutput.match(/Local:\s*(https?:\/\/[^\s]+)/);
                const networkMatch = terminalOutput.match(/Network:\s*(https?:\/\/[^\s]+)/);
                // Extended patterns: Next.js "ready on", Bun "Listening on", Deno "Listening on"
                const readyMatch = terminalOutput.match(/(?:ready on|started at|listening on|running at|available at)\s*(https?:\/\/[^\s]+)/i);
                const portMatch = terminalOutput.match(/localhost:(\d{4,5})/) ||
                  terminalOutput.match(/127\.0\.0\.1:(\d{4,5})/) ||
                  terminalOutput.match(/0\.0\.0\.0:(\d{4,5})/) ||
                  terminalOutput.match(/port\s+(\d{4,5})/i);

                if (viteMatch || networkMatch || readyMatch || portMatch) {
                  serverUrlDetected = true;
                  clearInterval(checkForServerUrl);

                  let url = viteMatch?.[1] || networkMatch?.[1] || readyMatch?.[1] || '';
                  const port = portMatch ? parseInt(portMatch[1], 10) : null;

                  // Fallback: construct URL from port
                  if (!url && port) {
                    url = `http://localhost:${port}`;
                  }

                  if (url && port) {
                    vibeLogger.debug('[OpenProject] Detected server URL from terminal output:', url, 'port:', port);
                    // Simulate server-ready callback
                    store.setPreviewUrl(url, port);
                    setServerRunning(true);
                    store.setProjectLoading(false, 'ready', '');
                    store.setPreviewError(null);
                  }
                }
              }, 1000);

              const serverStartTimeout = setTimeout(async () => {
                clearInterval(checkForServerUrl);

                if (serverUrlDetected) {
                  vibeLogger.debug('[OpenProject] Server URL was detected from terminal output');
                  return;
                }

                if (store.isProjectLoading && store.loadingStage === 'starting') {
                  vibeLogger.warn(`[OpenProject] Dev server startup timeout (attempt ${serverStartAttempts})`);

                  if (serverStartAttempts < MAX_SERVER_START_ATTEMPTS) {
                    // Auto-recovery: Kill any existing process and retry
                    vibeLogger.debug('[OpenProject] AUTO-RECOVERY: Retrying dev server start...');
                    store.setProjectLoading(true, 'starting', `서버 재시작 중... (${serverStartAttempts + 1}/${MAX_SERVER_START_ATTEMPTS})`);

                    try {
                      // Try killing any stuck processes
                      await instance.spawn('pkill', ['-f', 'vite']);
                    } catch {
                      // Ignore kill errors
                    }

                    // Wait a bit then retry
                    setTimeout(async () => {
                      try {
                        const retryProc = await instance.spawn('npm', ['run', 'dev']);
                        retryProc.output.pipeTo(new WritableStream({
                          write(data) {
                            store.appendTerminalOutput('main', typeof data === 'string' ? data : String(data));
                          }
                        }));
                        attemptServerStart();
                      } catch (e) {
                        vibeLogger.error('[OpenProject] Retry failed:', e);
                        store.setProjectLoading(false);
                        store.setPreviewError('서버 시작 실패. 터미널에서 에러를 확인하세요.');
                      }
                    }, 2000);
                  } else {
                    // All retries exhausted
                    vibeLogger.error('[OpenProject] All server start attempts failed');
                    store.setProjectLoading(false);
                    store.setPreviewError(
                      '개발 서버 시작 실패 (3회 시도).\n' +
                      '해결책:\n' +
                      '1. Ctrl+Shift+R로 페이지 새로고침\n' +
                      '2. 터미널에서 에러 확인\n' +
                      '3. "시작" 버튼으로 수동 재시도'
                    );
                  }
                }
              }, SERVER_TIMEOUT);
            };

            // Start the first attempt
            attemptServerStart();

          } catch (devErr) {
            vibeLogger.error('[OpenProject] Failed to start dev server:', devErr);
            store.setProjectLoading(false);
          }
        } else {
          vibeLogger.error('[OpenProject] npm install failed with code:', exitCode);
          store.setProjectLoading(false);
        }
      } catch (e: any) {
        // Handle user cancellation gracefully
        if (e?.name === 'AbortError') {
          vibeLogger.debug('[OpenProject] Operation was cancelled by user');
          // State is already reset by stopDevServer
          return;
        }
        vibeLogger.error('[OpenProject] Failed:', e);
        store.setProjectLoading(false);
      }
    },
    closeProject: () => {
      store.setCurrentProject(null);
      store.setFileTree([]);
      // Close all open files
      store.openFiles.forEach(f => store.closeFile(f.path));
      devServer.stop();
      setServerRunning(false);
      store.setPreviewUrl(null, null);
    },
    deleteProject: async (projectId: string) => {
      // Delete from SQLite API first (primary storage)
      await deleteProject(projectId);
      // Also delete from localStorage (backup)
      removeLocalProjectSnapshot(projectId);
      // Update store state
      store.deleteProject(projectId);
      // Reload recent projects list
      await store.loadRecentProjects();
    },
    // Delete multiple projects at once
    deleteMultipleProjects: async (projectIds: string[]) => {
      for (const projectId of projectIds) {
        await deleteProject(projectId);
        removeLocalProjectSnapshot(projectId);
        store.deleteProject(projectId);
      }
      await store.loadRecentProjects();
    },
    // Delete all projects
    deleteAllProjects: async () => {
      const allProjects = store.recentProjects;
      for (const project of allProjects) {
        await deleteProject(project.id);
        removeLocalProjectSnapshot(project.id);
      }
      store.reset();
      await store.loadRecentProjects();
    },
    abortAI: () => {
      // Cancel ongoing AI operations
      getCognitiveLoop().then((loop) => loop.abort());
      store.setAIThinking(false);
    },
    // Expose auto-fix capabilities for external use (e.g. useVibeAutoRecovery)
    autoFixAvailable,
    autoFixMissingFile,
    detectPreviewErrors: async () => {
      return detectWebContainerErrors(webContainer.instance);
    }
  };

  // AUTO-RESTORE: Effect to trigger openProject when needsRestore is set
  useEffect(() => {
    if (needsRestore && store.currentProject?.id) {
      vibeLogger.debug('[useVibeProject] AUTO-RESTORE: Triggering openProject for', store.currentProject.id);
      setNeedsRestore(false);
      // Call the openProject function from the return object
      returnValue.openProject(store.currentProject.id);
    }
  }, [needsRestore, store.currentProject?.id]);

  return returnValue;
}
