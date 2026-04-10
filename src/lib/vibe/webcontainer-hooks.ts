/**
 * WebContainer Integration Hooks - v3.3 (Type-Safe)
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { vibeLogger } from '../logger';

/** WebContainer instance interface - mirrors @webcontainer/api */
export interface WebContainerInstance {
  fs: {
    readFile(path: string, encoding?: 'utf-8'): Promise<string | Uint8Array>;
    writeFile(path: string, data: string | Uint8Array): Promise<void>;
    mkdir(path: string, options?: { recursive?: boolean }): Promise<void>;
    rm(path: string, options?: { recursive?: boolean; force?: boolean }): Promise<void>;
    readdir(path: string, options?: { withFileTypes?: boolean }): Promise<string[]>;
  };
  spawn(command: string, args?: string[]): Promise<WebContainerProcess>;
  mount(tree: FileSystemTree): Promise<void>;
  on(event: string, callback: (...args: any[]) => void): void;
  teardown(): void;
}

export interface WebContainerProcess {
  output: ReadableStream<string>;
  input: WritableStream<string>;
  exit: Promise<number>;
  kill(): void;
}

export interface FileSystemTree {
  [name: string]: { file: { contents: string | Uint8Array } } | { directory: FileSystemTree };
}

export interface FileTreeNode {
  path: string;
  name: string;
  type: 'file' | 'directory';
  children?: FileTreeNode[];
  language?: string;
  content?: string;
}

export interface WebContainerState {
  status: 'idle' | 'booting' | 'ready' | 'error';
  instance: WebContainerInstance | null;
  error: string | null;
  serverUrl: string | null;
  serverPort: number | null;
}

export interface UseWebContainerOptions {
  initialFiles?: FileSystemTree;
  onReady?: (instance: WebContainerInstance) => void;
  onServerReady?: (port: number, url: string) => void;
  onError?: (error: Error) => void;
}

// ============================================================================
// GLOBAL SINGLETON - WebContainer는 페이지당 단 하나만 존재 가능
// React StrictMode나 컴포넌트 리마운트에서도 안전하게 동작
// ============================================================================
let globalWebContainerInstance: WebContainerInstance | null = null;
let globalBootPromise: Promise<WebContainerInstance | null> | null = null;
let globalBooted = false;

export function getGlobalWebContainerInstance(): WebContainerInstance | null {
  return globalWebContainerInstance;
}

// Global callback refs - survive React StrictMode remounts and re-renders
// Event listeners are registered ONCE on the singleton instance during boot,
// so they must always call the latest callback, not a stale closure.
let globalOnServerReady: ((port: number, url: string) => void) | undefined;
let globalOnError: ((error: Error) => void) | undefined;
let globalOnReady: ((instance: WebContainerInstance) => void) | undefined;
let globalListenersRegistered = false;

export function useWebContainer(options: UseWebContainerOptions = {}) {
  const { initialFiles, onReady, onServerReady, onError } = options;
  const [state, setState] = useState<WebContainerState>({
    status: globalBooted ? 'ready' : 'idle',
    instance: globalWebContainerInstance,
    error: null,
    serverUrl: null,
    serverPort: null
  });

  // Keep global callback refs up-to-date on every render
  globalOnServerReady = onServerReady;
  globalOnError = onError;
  globalOnReady = onReady;

  // Sync state with global instance on mount
  useEffect(() => {
    if (globalWebContainerInstance && state.instance !== globalWebContainerInstance) {
      setState(prev => ({ ...prev, status: 'ready', instance: globalWebContainerInstance }));
    }
  }, []);

  const boot = useCallback(async () => {
    // Already have instance - return it
    if (globalWebContainerInstance) {
      vibeLogger.debug('[WebContainer] Returning existing global instance');
      setState(prev => ({ ...prev, status: 'ready', instance: globalWebContainerInstance }));
      globalOnReady?.(globalWebContainerInstance);
      return globalWebContainerInstance;
    }

    // Boot in progress - wait for it
    if (globalBootPromise) {
      vibeLogger.debug('[WebContainer] Boot already in progress, waiting...');
      const instance = await globalBootPromise;
      if (instance) {
        setState(prev => ({ ...prev, status: 'ready', instance }));
        globalOnReady?.(instance);
      }
      return instance;
    }

    setState(prev => ({ ...prev, status: 'booting' }));

    // Create boot promise
    globalBootPromise = (async () => {
      try {
        // [FIX] Check crossOriginIsolated before attempting to boot
        if (typeof window !== 'undefined' && !window.crossOriginIsolated) {
          vibeLogger.error('[WebContainer] crossOriginIsolated is false - WebContainer requires COOP/COEP headers');
          vibeLogger.error('[WebContainer] Please hard refresh (Ctrl+Shift+R) to reload with proper headers');
          throw new Error('WebContainer requires crossOriginIsolated context. Hard refresh (Ctrl+Shift+R) needed.');
        }

        vibeLogger.debug('[WebContainer] crossOriginIsolated:', window.crossOriginIsolated);
        const { WebContainer } = await import('@webcontainer/api');
        vibeLogger.debug('[WebContainer] WebContainer API imported, booting...');
        const instance = await WebContainer.boot();
        vibeLogger.debug('[WebContainer] Boot successful');

        globalWebContainerInstance = instance;
        globalBooted = true;

        // Register event listeners ONCE using global refs (not closure callbacks)
        // This ensures the latest callback is always called, even after
        // React StrictMode remounts or re-renders
        if (!globalListenersRegistered) {
          globalListenersRegistered = true;

          instance.on('error', (e: Error) => {
            const msg = e instanceof Error ? e.message : String(e);
            setState(prev => ({ ...prev, error: msg }));
            globalOnError?.(new Error(msg));
          });
          instance.on('server-ready', (port: number, url: string) => {
            vibeLogger.debug('[WebContainer] 🚀 server-ready event received!');
            vibeLogger.debug('[WebContainer]   Port:', port);
            vibeLogger.debug('[WebContainer]   URL:', url);
            vibeLogger.debug('[WebContainer] This should trigger preview loading...');
            setState(prev => ({ ...prev, serverPort: port, serverUrl: url }));
            globalOnServerReady?.(port, url);
          });
        }

        if (initialFiles) await instance.mount(initialFiles);
        setState(prev => ({ ...prev, status: 'ready', instance }));
        globalOnReady?.(instance);
        return instance;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        vibeLogger.error('[WebContainer] Boot failed:', msg);
        setState(prev => ({ ...prev, status: 'error', error: msg }));
        globalOnError?.(new Error(msg));
        globalBootPromise = null; // Allow retry
        return null;
      }
    })();

    return globalBootPromise;
  }, [initialFiles]);

  return { ...state, boot, instance: state.instance || globalWebContainerInstance };
}

// Pre-compiled regex for CSS-in-JSX detection (avoid re-creation per writeFile call)
const RE_JSX_FILE = /\.(jsx|tsx)$/;
const RE_CSS_START = /^(?:@tailwind|@import|@layer|@charset|@font-face|\.[a-z]|body\s*\{|html\s*\{|:root\s*\{|\*\s*\{|@keyframes)/m;
const RE_JSX_CODE = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s)/m;
const RE_JSX_LINE = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s|\/\/|\/\*|'use |"use )/;

export function useWebContainerFS(instance: WebContainerInstance | null) {
  return {
    readFile: async (path: string) => {
      if (!instance) throw new Error('WebContainer not ready: cannot read file');
      return await instance.fs.readFile(path, 'utf-8');
    },
    writeFile: async (path: string, content: string) => {
      if (!instance) throw new Error('WebContainer not ready: cannot write file');
      // CRITICAL GUARD: Prevent CSS content from being written to JSX/TSX files
      const isJSXFile = RE_JSX_FILE.test(path);
      if (isJSXFile && content) {
        const startsWithCSS = RE_CSS_START.test(content.trim());
        const hasJSXCode = RE_JSX_CODE.test(content);

        if (startsWithCSS) {
          vibeLogger.warn(`[WebContainerFS] BLOCKED CSS in JSX file: ${path}`);

          if (hasJSXCode) {
            // Split: find where JSX starts
            const lines = content.split('\n');
            const jsxIdx = lines.findIndex(l => RE_JSX_LINE.test(l.trim()));

            if (jsxIdx > 0) {
              const cssContent = lines.slice(0, jsxIdx).join('\n').trim();
              const jsxContent = lines.slice(jsxIdx).join('\n').trim();

              // Write CSS to index.css
              if (cssContent.length > 10) {
                const cssDir = path.includes('/') ? path.substring(0, path.lastIndexOf('/')) : 'src';
                const cssPath = `${cssDir}/index.css`;
                vibeLogger.debug(`[WebContainerFS] Auto-split: writing CSS to ${cssPath} (${cssContent.length} chars)`);
                await instance.fs.writeFile(cssPath, cssContent);
              }

              // Write only JSX to the original file
              vibeLogger.debug(`[WebContainerFS] Auto-split: writing JSX to ${path} (${jsxContent.length} chars)`);
              return await instance.fs.writeFile(path, jsxContent);
            }
          }

          // No JSX found at all - this is pure CSS in wrong file, write a minimal App
          vibeLogger.warn(`[WebContainerFS] Pure CSS detected in ${path}, writing fallback App component`);
          const fallbackApp = `import React from 'react';\n\nfunction App() {\n  return (\n    <div className="min-h-screen flex items-center justify-center bg-gray-900">\n      <h1 className="text-4xl font-bold text-white">Loading...</h1>\n    </div>\n  );\n}\n\nexport default App;\n`;
          // Write the CSS content to index.css
          const cssDir = path.includes('/') ? path.substring(0, path.lastIndexOf('/')) : 'src';
          await instance.fs.writeFile(`${cssDir}/index.css`, content);
          return await instance.fs.writeFile(path, fallbackApp);
        }
      }

      return await instance.fs.writeFile(path, content);
    },
    mkdir: async (path: string) => {
      if (!instance) throw new Error('WebContainer not ready: cannot mkdir');
      await instance.fs.mkdir(path, { recursive: true });
    },
    rm: async (path: string) => {
      if (!instance) throw new Error('WebContainer not ready: cannot rm');
      await instance.fs.rm(path, { recursive: true });
    }
  };
}

export function useWebContainerShell(instance: WebContainerInstance | null) {
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState<string[]>([]);
  const processRef = useRef<WebContainerProcess | null>(null);

  const spawn = useCallback(async (command: string, args: string[] = []) => {
    if (!instance) return -1;
    setIsRunning(true);
    try {
      const process = await instance.spawn(command, args);
      processRef.current = process;
      process.output.pipeTo(new WritableStream({
        write(data) {
          const text = typeof data === 'string' ? data : String(data);
          // Process output to handle line breaks properly
          // Split by newlines and add each line separately for proper formatting
          const lines = text.split(/\r?\n/);
          setOutput(prev => {
            const newOutput = [...prev];
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i];
              // If this is not the last line, it's a complete line
              if (i < lines.length - 1) {
                // If there's a previous incomplete line, append to it
                if (newOutput.length > 0 && !newOutput[newOutput.length - 1].endsWith('\n')) {
                  newOutput[newOutput.length - 1] += line + '\n';
                } else {
                  newOutput.push(line + '\n');
                }
              } else if (line) {
                // Last line might be incomplete (no newline at end)
                if (newOutput.length > 0 && !newOutput[newOutput.length - 1].endsWith('\n')) {
                  newOutput[newOutput.length - 1] += line;
                } else {
                  newOutput.push(line);
                }
              }
            }
            return newOutput;
          });
        }
      }));
      const code = await process.exit;
      setIsRunning(false);
      return code;
    } catch (e) {
      vibeLogger.error('[Shell] Spawn error:', e);
      setIsRunning(false);
      return -1;
    }
  }, [instance]);

  return {
    spawn,
    isRunning,
    output,
    kill: () => processRef.current?.kill(),
    clearOutput: () => setOutput([])
  };
}

export function useDevServer(instance: WebContainerInstance | null) {
  const [isRunning, setIsRunning] = useState(false);
  const processRef = useRef<WebContainerProcess | null>(null);
  return {
    isRunning,
    start: async () => {
      if (!instance) return;
      try {
        const proc = await instance.spawn('npm', ['run', 'dev']);
        processRef.current = proc;
        setIsRunning(true);

        // Pipe output and detect server URL as fallback for server-ready event
        proc.output.pipeTo(new WritableStream({
          write(data) {
            // eslint-disable-next-line no-control-regex
            const clean = typeof data === 'string' ? data.replace(/\u001b\[[0-9;]*[a-zA-Z]/g, '') : '';
            if (clean.includes('ready in') || clean.includes('Local:')) {
              vibeLogger.debug('[DevServer] Vite output detected:', clean.trim().slice(0, 120));
            }
          }
        })).catch(() => { /* stream closed */ });
      } catch (e) {
        vibeLogger.error('[DevServer] Failed to start:', e);
      }
    },
    stop: () => { processRef.current?.kill(); setIsRunning(false); }
  };
}

export function createDefaultProject(framework: string): FileSystemTree {
  // React with TypeScript (default for React projects)
  // P1 FIX: Make TypeScript the default for React projects
  if (framework === 'react' || framework === 'typescript' || framework === 'react-typescript' || framework === 'react-ts') {
    return createReactProject(true);  // Always use TypeScript
  }

  // React with JavaScript (explicit)
  if (framework === 'react-js' || framework === 'react-javascript') {
    return createReactProject(false);
  }

  // Default: vanilla HTML/JS
  return {
    'package.json': { file: { contents: JSON.stringify({ name: 'vibe-app', type: 'module', scripts: { dev: 'vite' }, devDependencies: { vite: 'latest' } }, null, 2) } },
    'index.html': { file: { contents: '<html><body style="background:#111;color:#fff;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;font-family:sans-serif;"><div><h1>OpenVibe Studio Ready</h1><p>Start coding with NCO AI.</p></div></body></html>' } }
  };
}

function createReactProject(useTypeScript: boolean): FileSystemTree {
  const ext = useTypeScript ? 'tsx' : 'jsx';
  const mainExt = useTypeScript ? 'tsx' : 'jsx';

  // PREMIUM: Include all libraries needed for Webflow/Framer quality output
  const packageJson = {
    name: useTypeScript ? 'vibe-react-ts-app' : 'vibe-react-app',
    private: true,
    version: '0.1.0',
    type: 'module',
    scripts: {
      dev: 'vite',
      build: useTypeScript ? 'tsc && vite build' : 'vite build',
      preview: 'vite preview'
    },
    dependencies: {
      'react': '^18.2.0',
      'react-dom': '^18.2.0',
      // PREMIUM LIBRARIES for high-quality output
      'framer-motion': '^11.0.0',         // Animations
      'react-router-dom': '^6.20.0',      // Routing
      'lucide-react': '^0.300.0',         // Icons (optional, emoji fallback)
      'clsx': '^2.0.0',                   // Class utilities
      'tailwind-merge': '^2.2.0'          // Tailwind class merging
    },
    devDependencies: {
      '@vitejs/plugin-react': '^4.2.1',
      'vite': '^5.0.0',
      'tailwindcss': '^3.4.0',
      'postcss': '^8.4.32',
      'autoprefixer': '^10.4.16',
      ...(useTypeScript ? {
        'typescript': '^5.3.0',
        '@types/react': '^18.2.0',
        '@types/react-dom': '^18.2.0'
      } : {})
    }
  };

  // CRITICAL: server.host must be set for WebContainer to detect server-ready event
  const viteConfig = useTypeScript
    ? `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true,  // Required for WebContainer server-ready event
  },
})`
    : `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true,  // Required for WebContainer server-ready event
  },
})`;

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Vibe React App</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.${mainExt}"></script>
  </body>
</html>`;

  const mainContent = useTypeScript
    ? `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)`
    : `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)`;

  // P2 FIX: Use Tailwind classes in default App component
  const appContent = useTypeScript
    ? `import { useState } from 'react'

interface AppProps {}

function App({}: AppProps) {
  const [count, setCount] = useState<number>(0)

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8">
      <h1 className="text-5xl font-bold bg-gradient-to-r from-purple-500 to-blue-500 bg-clip-text text-transparent mb-4">
        Vibe React App
      </h1>
      <p className="text-gray-400 mb-8">Powered by NCO AI (TypeScript + Tailwind)</p>
      <div className="p-8">
        <button
          onClick={() => setCount((c) => c + 1)}
          className="px-6 py-3 bg-gradient-to-r from-purple-500 to-blue-500 text-white font-medium rounded-lg hover:-translate-y-0.5 hover:shadow-lg hover:shadow-purple-500/30 transition-all"
        >
          Count: {count}
        </button>
      </div>
    </div>
  )
}

export default App`
    : `import { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8">
      <h1 className="text-5xl font-bold bg-gradient-to-r from-purple-500 to-blue-500 bg-clip-text text-transparent mb-4">
        Vibe React App
      </h1>
      <p className="text-gray-400 mb-8">Powered by NCO AI + Tailwind</p>
      <div className="p-8">
        <button
          onClick={() => setCount(c => c + 1)}
          className="px-6 py-3 bg-gradient-to-r from-purple-500 to-blue-500 text-white font-medium rounded-lg hover:-translate-y-0.5 hover:shadow-lg hover:shadow-purple-500/30 transition-all"
        >
          Count: {count}
        </button>
      </div>
    </div>
  )
}

export default App`;

  // P2 FIX: Include Tailwind directives in CSS for WebContainer compatibility
  const indexCss = `@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  font-family: Inter, system-ui, sans-serif;
  line-height: 1.5;
}

body {
  @apply bg-gradient-to-br from-slate-900 to-slate-800 text-white min-h-screen;
}`;

  // PREMIUM Tailwind config with animations and extended theme
  const tailwindConfig = `/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      // Premium color palette
      colors: {
        brand: {
          50: '#faf5ff',
          100: '#f3e8ff',
          200: '#e9d5ff',
          300: '#d8b4fe',
          400: '#c084fc',
          500: '#a855f7',
          600: '#9333ea',
          700: '#7e22ce',
          800: '#6b21a8',
          900: '#581c87',
        }
      },
      // Premium animations
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
        'fade-in-up': 'fadeInUp 0.5s ease-out',
        'slide-in-left': 'slideInLeft 0.5s ease-out',
        'slide-in-right': 'slideInRight 0.5s ease-out',
        'bounce-in': 'bounceIn 0.6s ease-out',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'gradient': 'gradient 3s ease infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInLeft: {
          '0%': { opacity: '0', transform: 'translateX(-20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        bounceIn: {
          '0%': { opacity: '0', transform: 'scale(0.3)' },
          '50%': { transform: 'scale(1.05)' },
          '70%': { transform: 'scale(0.9)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(168, 85, 247, 0.4)' },
          '50%': { boxShadow: '0 0 40px rgba(168, 85, 247, 0.8)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        gradient: {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' },
        },
      },
      // Premium shadows
      boxShadow: {
        'glow': '0 0 20px rgba(168, 85, 247, 0.3)',
        'glow-lg': '0 0 40px rgba(168, 85, 247, 0.4)',
        'inner-glow': 'inset 0 0 20px rgba(168, 85, 247, 0.2)',
      },
      // Premium backdrop blur
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: []
}`;

  // PostCSS config - required for Tailwind to work
  const postcssConfig = `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {}
  }
}`;

  const srcFiles: FileSystemTree = {
    [`main.${mainExt}`]: { file: { contents: mainContent } },
    [`App.${ext}`]: { file: { contents: appContent } },
    'index.css': { file: { contents: indexCss } }
  };

  // Add TypeScript config if using TypeScript
  // P2 FIX: Include Tailwind and PostCSS configs by default
  const rootFiles: FileSystemTree = {
    'package.json': { file: { contents: JSON.stringify(packageJson, null, 2) } },
    'vite.config.js': { file: { contents: viteConfig } },
    'tailwind.config.js': { file: { contents: tailwindConfig } },
    'postcss.config.js': { file: { contents: postcssConfig } },
    'index.html': { file: { contents: indexHtml } },
    'src': { directory: srcFiles }
  };

  if (useTypeScript) {
    rootFiles['tsconfig.json'] = {
      file: {
        contents: JSON.stringify({
          compilerOptions: {
            target: 'ES2020',
            useDefineForClassFields: true,
            lib: ['ES2020', 'DOM', 'DOM.Iterable'],
            module: 'ESNext',
            skipLibCheck: true,
            moduleResolution: 'bundler',
            allowImportingTsExtensions: true,
            resolveJsonModule: true,
            isolatedModules: true,
            noEmit: true,
            jsx: 'react-jsx',
            strict: true,
            noUnusedLocals: true,
            noUnusedParameters: true,
            noFallthroughCasesInSwitch: true,
            baseUrl: ".",
            paths: {
              "@/*": ["src/*"]
            }
          },
          include: ['src'],
          references: [{ path: './tsconfig.node.json' }]
        }, null, 2)
      }
    };
    rootFiles['tsconfig.node.json'] = {
      file: {
        contents: JSON.stringify({
          compilerOptions: {
            composite: true,
            skipLibCheck: true,
            module: 'ESNext',
            moduleResolution: 'bundler',
            allowSyntheticDefaultImports: true
          },
          include: ['vite.config.ts']
        }, null, 2)
      }
    };
  }

  return rootFiles;
}
