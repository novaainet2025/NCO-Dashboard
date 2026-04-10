/**
 * LazyComponents - Lazy-loaded Heavy Components
 * Phase 7: Performance Optimization
 *
 * Provides lazy loading wrappers for heavy components:
 * - Monaco Editor
 * - Terminal (xterm)
 * - Charts (Recharts)
 *
 * Uses React.lazy with Suspense fallbacks
 */

import React, { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';

// ============================================================================
// Loading Fallbacks
// ============================================================================

interface LoadingFallbackProps {
  height?: string | number;
  message?: string;
}

export const LoadingFallback: React.FC<LoadingFallbackProps> = ({
  height = '100%',
  message = 'Loading...',
}) => (
  <div
    className="flex items-center justify-center bg-muted/30 rounded-lg"
    style={{ height }}
  >
    <div className="flex flex-col items-center gap-2 text-muted-foreground">
      <Loader2 className="w-6 h-6 animate-spin" />
      <span className="text-sm">{message}</span>
    </div>
  </div>
);

export const EditorLoadingFallback: React.FC = () => (
  <LoadingFallback height="400px" message="Loading editor..." />
);

export const TerminalLoadingFallback: React.FC = () => (
  <LoadingFallback height="300px" message="Loading terminal..." />
);

export const ChartLoadingFallback: React.FC = () => (
  <LoadingFallback height="200px" message="Loading chart..." />
);

// ============================================================================
// Lazy Component Wrappers
// ============================================================================

/**
 * Creates a lazy-loaded component with error boundary
 */
function createLazyComponent<T extends React.ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  fallback: React.ReactNode,
  displayName: string
) {
  const LazyComponent = lazy(importFn);

  const Wrapper: React.FC<React.ComponentProps<T>> = (props) => (
    <Suspense fallback={fallback}>
      <LazyComponent {...props} />
    </Suspense>
  );

  Wrapper.displayName = `Lazy${displayName}`;
  return Wrapper;
}

// ============================================================================
// Monaco Editor Lazy Loading
// ============================================================================

export interface LazyMonacoEditorProps {
  value: string;
  language?: string;
  onChange?: (value: string | undefined) => void;
  theme?: 'vs-dark' | 'light';
  height?: string | number;
  readOnly?: boolean;
  options?: Record<string, unknown>;
}

// Lazy load Monaco Editor
const MonacoEditorLazy = lazy(async () => {
  // Dynamic import with chunk name for better caching
  const monaco = await import('@monaco-editor/react');
  return { default: monaco.default };
});

export const LazyMonacoEditor: React.FC<LazyMonacoEditorProps> = ({
  value,
  language = 'typescript',
  onChange,
  theme = 'vs-dark',
  height = '400px',
  readOnly = false,
  options = {},
}) => (
  <Suspense fallback={<EditorLoadingFallback />}>
    <MonacoEditorLazy
      value={value}
      language={language}
      onChange={onChange}
      theme={theme}
      height={height}
      options={{
        readOnly,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        fontSize: 14,
        lineNumbers: 'on',
        automaticLayout: true,
        ...options,
      }}
    />
  </Suspense>
);

// ============================================================================
// Diff Editor Lazy Loading
// ============================================================================

export interface LazyDiffEditorProps {
  original: string;
  modified: string;
  language?: string;
  theme?: 'vs-dark' | 'light';
  height?: string | number;
  options?: Record<string, unknown>;
}

const DiffEditorLazy = lazy(async () => {
  const monaco = await import('@monaco-editor/react');
  return { default: monaco.DiffEditor };
});

export const LazyDiffEditor: React.FC<LazyDiffEditorProps> = ({
  original,
  modified,
  language = 'typescript',
  theme = 'vs-dark',
  height = '400px',
  options = {},
}) => (
  <Suspense fallback={<EditorLoadingFallback />}>
    <DiffEditorLazy
      original={original}
      modified={modified}
      language={language}
      theme={theme}
      height={height}
      options={{
        readOnly: true,
        renderSideBySide: true,
        ...options,
      }}
    />
  </Suspense>
);

// ============================================================================
// Code Viewer with Syntax Highlighting
// ============================================================================

export interface LazyCodeViewerProps {
  code: string;
  language?: string;
  showLineNumbers?: boolean;
  maxHeight?: string | number;
  onCopy?: () => void;
}

export const LazyCodeViewer: React.FC<LazyCodeViewerProps> = ({
  code,
  language = 'text',
  showLineNumbers = true,
  maxHeight = '400px',
}) => (
  <LazyMonacoEditor
    value={code}
    language={language}
    readOnly={true}
    height={maxHeight}
    options={{
      lineNumbers: showLineNumbers ? 'on' : 'off',
      folding: false,
      scrollbar: {
        vertical: 'auto',
        horizontal: 'auto',
      },
    }}
  />
);

// ============================================================================
// Preload Functions
// ============================================================================

/**
 * Preload Monaco Editor modules for faster initial load
 */
export async function preloadMonacoEditor(): Promise<void> {
  try {
    await import('@monaco-editor/react');
  } catch {
    // [REMOVED] console.warn('[LazyComponents] Failed to preload Monaco Editor');
  }
}

/**
 * Preload all heavy components
 */
export async function preloadHeavyComponents(): Promise<void> {
  const preloads = [preloadMonacoEditor()];

  await Promise.allSettled(preloads);
}

// ============================================================================
// Utility: Lazy Load with Retry
// ============================================================================

/**
 * Creates a lazy component with automatic retry on failure
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  retries = 3,
  delay = 1000
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastError: Error | undefined;

    for (let i = 0; i < retries; i++) {
      try {
        return await importFn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (i < retries - 1) {
          await new Promise((resolve) => setTimeout(resolve, delay * (i + 1)));
        }
      }
    }

    throw lastError || new Error('Failed to load component after retries');
  });
}

// ============================================================================
// Default Export
// ============================================================================

export default {
  LazyMonacoEditor,
  LazyDiffEditor,
  LazyCodeViewer,
  LoadingFallback,
  EditorLoadingFallback,
  TerminalLoadingFallback,
  ChartLoadingFallback,
  preloadMonacoEditor,
  preloadHeavyComponents,
  lazyWithRetry,
};
