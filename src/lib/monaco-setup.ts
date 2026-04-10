/**
 * Monaco Editor Setup
 *
 * Configure Monaco loader before any editor is loaded.
 * This file should be imported at the app entry point.
 */

import { loader } from '@monaco-editor/react';

import { logger } from './logger';
// Configure Monaco to load from CDN for proper TypeScript/TSX support
loader.config({
  paths: {
    vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs'
  }
});

// Initialize the loader
loader.init().then((monaco) => {
  // Configure TypeScript/JavaScript defaults for JSX/TSX support
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
    target: monaco.languages.typescript.ScriptTarget.ESNext,
    module: monaco.languages.typescript.ModuleKind.ESNext,
    moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
    allowSyntheticDefaultImports: true,
    esModuleInterop: true,
    strict: true,
    allowNonTsExtensions: true,
    noEmit: true,
  });

  monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
    target: monaco.languages.typescript.ScriptTarget.ESNext,
    module: monaco.languages.typescript.ModuleKind.ESNext,
    jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
    allowSyntheticDefaultImports: true,
    esModuleInterop: true,
    allowNonTsExtensions: true,
  });

  // Enable diagnostics
  monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
  });

  // Add React type definitions
  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    `declare module 'react' {
      export function useState<T>(initialState: T | (() => T)): [T, (newState: T | ((prev: T) => T)) => void];
      export function useEffect(effect: () => void | (() => void), deps?: any[]): void;
      export function useCallback<T extends (...args: any[]) => any>(callback: T, deps: any[]): T;
      export function useMemo<T>(factory: () => T, deps: any[]): T;
      export function useRef<T>(initialValue: T): { current: T };
      export const StrictMode: any;
      export default any;
    }
    declare module 'react-dom/client' {
      export function createRoot(container: Element | null): { render(element: any): void };
    }`,
    'ts:react.d.ts'
  );

  logger.info('[Monaco] TypeScript/TSX support initialized');
});

export {};
