/**
 * useModuleDownloader Hook
 *
 * React hook for managing external module downloads with state tracking,
 * progress updates, and error handling.
 */

import { useState, useCallback, useRef } from 'react';
import {
  downloadExternalModules,
  downloadExternalModulesWithProgress,
  type DownloadResult,
  type FileDownloadResult,
} from '@/lib/module-downloader';

export interface UseModuleDownloaderState {
  loading: boolean;
  progress: number;
  currentFile?: string;
  currentMessage?: string;
  result?: DownloadResult;
  error?: Error;
  completed: boolean;
}

export interface UseModuleDownloaderActions {
  download: (jsFiles: string[], outputDir: string) => Promise<DownloadResult>;
  downloadWithProgress: (jsFiles: string[], outputDir: string) => Promise<DownloadResult>;
  cancel: () => void;
  reset: () => void;
}

export interface UseModuleDownloaderReturn extends UseModuleDownloaderState, UseModuleDownloaderActions {
  getFileResults: () => FileDownloadResult[];
  getSuccessRate: () => number;
  getTotalDownloaded: () => number;
  getTotalFailed: () => number;
}

/**
 * Hook for managing module downloads in React components
 *
 * @returns Hook state and actions
 *
 * @example
 * ```typescript
 * const { download, loading, progress, result, error } = useModuleDownloader();
 *
 * const handleDownload = async () => {
 *   const result = await download(
 *     ['src/components/App.tsx', 'src/pages/Home.tsx'],
 *     './modules'
 *   );
 *   if (result.success) {
 *     console.log('Download complete:', result.summary);
 *   }
 * };
 * ```
 */
export function useModuleDownloader(): UseModuleDownloaderReturn {
  const [state, setState] = useState<UseModuleDownloaderState>({
    loading: false,
    progress: 0,
    completed: false,
  });

  const abortControllerRef = useRef<AbortController | null>(null);

  const download = useCallback(
    async (jsFiles: string[], outputDir: string): Promise<DownloadResult> => {
      setState({
        loading: true,
        progress: 0,
        error: undefined,
        completed: false,
      });

      try {
        const result = await downloadExternalModules(jsFiles, outputDir);

        setState({
          loading: false,
          progress: 100,
          result,
          error: undefined,
          completed: true,
        });

        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));

        setState({
          loading: false,
          progress: 0,
          error: err,
          completed: false,
        });

        throw err;
      }
    },
    []
  );

  const downloadWithProgress = useCallback(
    async (jsFiles: string[], outputDir: string): Promise<DownloadResult> => {
      setState({
        loading: true,
        progress: 0,
        error: undefined,
        completed: false,
      });

      try {
        const result = await downloadExternalModulesWithProgress(
          jsFiles,
          outputDir,
          (current, total, message) => {
            const progressPercent = Math.round((current / total) * 100);

            setState(prev => ({
              ...prev,
              progress: progressPercent,
              currentFile: jsFiles[current],
              currentMessage: message,
            }));
          }
        );

        setState({
          loading: false,
          progress: 100,
          result,
          error: undefined,
          completed: true,
          currentMessage: 'Download complete',
        });

        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));

        setState({
          loading: false,
          progress: 0,
          error: err,
          completed: false,
        });

        throw err;
      }
    },
    []
  );

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    setState(prev => ({
      ...prev,
      loading: false,
      completed: false,
    }));
  }, []);

  const reset = useCallback(() => {
    setState({
      loading: false,
      progress: 0,
      completed: false,
      error: undefined,
      result: undefined,
    });
  }, []);

  const getFileResults = useCallback(() => {
    return state.result?.results || [];
  }, [state.result]);

  const getSuccessRate = useCallback(() => {
    if (!state.result || state.result.summary.totalImports === 0) return 0;
    const successCount = state.result.summary.totalDownloaded;
    const total = state.result.summary.totalImports;
    return Math.round((successCount / total) * 100);
  }, [state.result]);

  const getTotalDownloaded = useCallback(() => {
    return state.result?.summary.totalDownloaded || 0;
  }, [state.result]);

  const getTotalFailed = useCallback(() => {
    return state.result?.summary.totalFailed || 0;
  }, [state.result]);

  return {
    ...state,
    download,
    downloadWithProgress,
    cancel,
    reset,
    getFileResults,
    getSuccessRate,
    getTotalDownloaded,
    getTotalFailed,
  };
}
