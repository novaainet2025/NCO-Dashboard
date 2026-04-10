/**
import { Check, File } from 'lucide-react';

 * Monaco Editor Performance Optimization Configuration
 *
 * Optimizations for large files (>1MB):
 * 1. Virtual scrolling (built into Monaco)
 * 2. Lazy language worker loading
 * 3. Conditional minimap disabling
 * 4. Reduced syntax highlighting complexity
 * 5. Optimized tokenization
 */

import type * as monacoEditor from 'monaco-editor';

/**
 * File size thresholds for performance optimization
 */
export const FILE_SIZE_THRESHOLDS = {
  SMALL: 100 * 1024,      // 100KB - Full features
  MEDIUM: 500 * 1024,     // 500KB - Reduce some features
  LARGE: 1 * 1024 * 1024, // 1MB - Aggressive optimization
  HUGE: 5 * 1024 * 1024,  // 5MB - Maximum optimization
} as const;

/**
 * Performance optimization levels
 */
export type PerformanceLevel = 'full' | 'optimized' | 'minimal';

/**
 * Determine performance level based on file size
 */
export function getPerformanceLevel(contentLength: number): PerformanceLevel {
  if (contentLength < FILE_SIZE_THRESHOLDS.MEDIUM) {
    return 'full';
  } else if (contentLength < FILE_SIZE_THRESHOLDS.LARGE) {
    return 'optimized';
  } else {
    return 'minimal';
  }
}

/**
 * Get optimized editor options based on content size
 */
export function getPerformanceOptimizedOptions(
  contentLength: number,
  baseOptions?: Partial<monacoEditor.editor.IStandaloneEditorConstructionOptions>
): Partial<monacoEditor.editor.IStandaloneEditorConstructionOptions> {
  const level = getPerformanceLevel(contentLength);

  // Base optimizations for all levels
  const optimizations: Partial<monacoEditor.editor.IStandaloneEditorConstructionOptions> = {
    // Enable Monaco's built-in virtualization (always on)
    // Monaco automatically handles virtual scrolling for large files
    automaticLayout: true,

    // Optimize scrolling performance
    scrollBeyondLastLine: false,
    smoothScrolling: level === 'full',

    // Optimize rendering
    renderWhitespace: level === 'full' ? 'selection' : 'none',
    renderControlCharacters: false,
    renderLineHighlight: level === 'full' ? 'all' : 'line',
  };

  // Level-specific optimizations
  switch (level) {
    case 'full':
      // No additional restrictions for small files
      return {
        ...baseOptions,
        ...optimizations,
      };

    case 'optimized':
      // Medium files: Disable minimap, reduce features
      return {
        ...baseOptions,
        ...optimizations,
        minimap: { enabled: false },
        codeLens: false,
        occurrencesHighlight: 'off',
        selectionHighlight: false,
        links: false,
        colorDecorators: false,
        folding: true,
        foldingStrategy: 'indentation',
        bracketPairColorization: { enabled: false },
      };

    case 'minimal':
      // Large files: Maximum optimization
      return {
        ...baseOptions,
        ...optimizations,
        minimap: { enabled: false },
        codeLens: false,
        occurrencesHighlight: 'off',
        selectionHighlight: false,
        links: false,
        colorDecorators: false,
        folding: false,
        foldingStrategy: 'indentation',
        bracketPairColorization: { enabled: false },
        matchBrackets: 'never',
        guides: {
          indentation: false,
          highlightActiveIndentation: false,
        },
        // Disable semantic highlighting for huge files
        'semanticHighlighting.enabled': false,
        // Reduce suggestions
        quickSuggestions: false,
        suggestOnTriggerCharacters: false,
        parameterHints: { enabled: false },
        // Simplify cursor
        cursorBlinking: 'solid',
        cursorSmoothCaretAnimation: 'off',
        // Disable format on type/paste for performance
        formatOnType: false,
        formatOnPaste: false,
      };
  }
}

/**
 * Language worker lazy loading configuration
 * Only load workers when needed
 */
export interface WorkerConfig {
  label: string;
  worker: string;
}

/**
 * Monaco environment configuration for lazy worker loading
 */
export function getWorkerConfiguration(): {
  getWorker(moduleId: string, label: string): Promise<Worker>;
} {
  return {
    getWorker: async (_moduleId: string, label: string): Promise<Worker> => {
      // Use dynamic import for worker modules (Vite handles this automatically)
      switch (label) {
        case 'json':
          return new Worker(
            new URL('monaco-editor/esm/vs/language/json/json.worker.js', import.meta.url),
            { type: 'module' }
          );
        case 'css':
        case 'scss':
        case 'less':
          return new Worker(
            new URL('monaco-editor/esm/vs/language/css/css.worker.js', import.meta.url),
            { type: 'module' }
          );
        case 'html':
        case 'handlebars':
        case 'razor':
          return new Worker(
            new URL('monaco-editor/esm/vs/language/html/html.worker.js', import.meta.url),
            { type: 'module' }
          );
        case 'typescript':
        case 'javascript':
          return new Worker(
            new URL('monaco-editor/esm/vs/language/typescript/ts.worker.js', import.meta.url),
            { type: 'module' }
          );
        default:
          return new Worker(
            new URL('monaco-editor/esm/vs/editor/editor.worker.js', import.meta.url),
            { type: 'module' }
          );
      }
    },
  };
}

/**
 * Configure Monaco worker environment (call before creating editor)
 */
export function setupMonacoWorkers(): void {
  if (typeof window !== 'undefined') {
    const w = window as any;
    if (!w.MonacoEnvironment) {
      w.MonacoEnvironment = getWorkerConfiguration();
    }
  }
}

/**
 * Get file size from content
 */
export function getContentSize(content: string): number {
  // Calculate size in bytes (UTF-8 encoding)
  return new Blob([content]).size;
}

/**
 * Check if file is large and should use optimizations
 */
export function isLargeFile(content: string): boolean {
  return getContentSize(content) >= FILE_SIZE_THRESHOLDS.LARGE;
}

/**
 * Performance monitoring for editor operations
 */
export class EditorPerformanceMonitor {
  private metrics: Map<string, number[]> = new Map();

  startMeasure(label: string): () => void {
    const start = performance.now();
    return () => {
      const duration = performance.now() - start;
      this.recordMetric(label, duration);
    };
  }

  private recordMetric(label: string, duration: number): void {
    const existing = this.metrics.get(label) || [];
    existing.push(duration);

    // Keep only last 10 measurements
    if (existing.length > 10) {
      existing.shift();
    }

    this.metrics.set(label, existing);
  }

  getAverageMetric(label: string): number | null {
    const values = this.metrics.get(label);
    if (!values || values.length === 0) return null;

    const sum = values.reduce((a, b) => a + b, 0);
    return sum / values.length;
  }

  getMetrics(): Record<string, number | null> {
    const result: Record<string, number | null> = {};
    for (const [label] of this.metrics) {
      result[label] = this.getAverageMetric(label);
    }
    return result;
  }

  clear(): void {
    this.metrics.clear();
  }
}

/**
 * Global performance monitor instance
 */
export const editorPerformanceMonitor = new EditorPerformanceMonitor();

/**
 * Tokenization optimization for large files
 */
export function configureTokenizationOptimization(monaco: any, language: string): void {
  // For large files, reduce tokenization complexity
  try {
    // Configure TypeScript/JavaScript tokenization limits
    if (language === 'typescript' || language === 'javascript') {
      if (monaco.languages.typescript) {
        // Increase timeout to prevent tokenization delays
        monaco.languages.typescript.typescriptDefaults.setWorkerOptions({
          customWorkerPath: undefined,
          configureWorker: (worker: any) => {
            // Configure worker timeout for large files
            worker.timeout = 10000; // 10 seconds
          }
        });
      }
    }
  } catch (error) {
    // Silently fail if optimization not available
  }
}

/**
 * Debounce utility for performance optimization
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };

    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(later, wait);
  };
}

/**
 * Throttle utility for performance optimization
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean = false;

  return function executedFunction(...args: Parameters<T>) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}
