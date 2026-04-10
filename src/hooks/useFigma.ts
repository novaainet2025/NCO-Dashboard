/**
 * useFigma Hook - Figma Integration for NCO Designer Vibe Tool
 *
 * Figma 파일 로드, 디자인 토큰 추출, 코드 생성을 위한 React 훅
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import type {
  FigmaFile,
  FigmaNode,
  NCODesignSystem,
  NCODesignToken,
  FigmaImportOptions,
  FigmaExportResult,
  FigmaToCodeResult,
} from '@/types/figma';

// ============================================================================
// Types
// ============================================================================

export interface FigmaConnectionStatus {
  connected: boolean;
  hasToken: boolean;
  lastUpdated?: number;
  error?: string;
}

export interface FigmaFileInfo {
  fileKey: string;
  name: string;
  lastModified: string;
  thumbnailUrl?: string;
  version: string;
}

export interface FigmaCodeGenerationOptions {
  framework: 'react' | 'vue' | 'svelte' | 'html';
  styling: 'tailwind' | 'css' | 'scss' | 'css-modules' | 'styled-components' | 'emotion';
  typescript: boolean;
  includeProps: boolean;
  includeAnimations: boolean;
  responsive: boolean;
}

export interface UseFigmaOptions {
  autoConnect?: boolean;
  cacheResults?: boolean;
}

export interface UseFigmaReturn {
  // Connection
  status: FigmaConnectionStatus;
  setAccessToken: (token: string) => Promise<boolean>;
  checkConnection: () => Promise<void>;

  // File Operations
  loadFile: (fileKey: string, options?: { depth?: number; nodeIds?: string[] }) => Promise<FigmaFile | null>;
  loadedFile: FigmaFile | null;
  loadedFileInfo: FigmaFileInfo | null;

  // Node Operations
  loadNodes: (fileKey: string, nodeIds: string[]) => Promise<Record<string, FigmaNode>>;
  selectedNode: FigmaNode | null;
  selectNode: (node: FigmaNode | null) => void;

  // Design Tokens
  extractTokens: (fileKey: string) => Promise<NCODesignSystem | null>;
  designSystem: NCODesignSystem | null;

  // Code Generation
  generateCode: (fileKey: string, nodeId: string, options?: Partial<FigmaCodeGenerationOptions>) => Promise<FigmaToCodeResult | null>;
  generatedCode: FigmaToCodeResult | null;

  // Full Import
  importFile: (options: FigmaImportOptions) => Promise<FigmaExportResult | null>;
  importResult: FigmaExportResult | null;

  // AI Analysis
  analyzeWithAI: (fileKey: string, nodeId?: string, analysisType?: string) => Promise<any>;
  aiAnalysis: any;

  // Export Images
  exportImages: (fileKey: string, nodeIds: string[], options?: { format?: 'png' | 'svg' | 'jpg'; scale?: number }) => Promise<Record<string, string>>;

  // State
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
}

// ============================================================================
// API Functions
// ============================================================================

const API_BASE = '/api/figma';

async function apiRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(data.error || `API Error: ${response.status}`);
  }

  return data;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useFigma(options: UseFigmaOptions = {}): UseFigmaReturn {
  const { autoConnect = true, cacheResults = true } = options;

  // Connection status
  const [status, setStatus] = useState<FigmaConnectionStatus>({
    connected: false,
    hasToken: false,
  });

  // File data
  const [loadedFile, setLoadedFile] = useState<FigmaFile | null>(null);
  const [loadedFileInfo, setLoadedFileInfo] = useState<FigmaFileInfo | null>(null);

  // Node data
  const [selectedNode, setSelectedNode] = useState<FigmaNode | null>(null);

  // Design tokens
  const [designSystem, setDesignSystem] = useState<NCODesignSystem | null>(null);

  // Code generation
  const [generatedCode, setGeneratedCode] = useState<FigmaToCodeResult | null>(null);

  // Import
  const [importResult, setImportResult] = useState<FigmaExportResult | null>(null);

  // AI Analysis
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);

  // Loading & Error state
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cache
  const cache = useRef<Map<string, any>>(new Map());

  // --------------------------------------------------------------------------
  // Connection
  // --------------------------------------------------------------------------

  const checkConnection = useCallback(async () => {
    try {
      const data = await apiRequest<FigmaConnectionStatus>('/status');
      setStatus({
        connected: data.connected,
        hasToken: data.hasToken,
        lastUpdated: data.lastUpdated,
      });
    } catch (err) {
      setStatus({
        connected: false,
        hasToken: false,
        error: err instanceof Error ? err.message : 'Connection check failed',
      });
    }
  }, []);

  const setAccessToken = useCallback(async (token: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      await apiRequest('/auth/token', {
        method: 'POST',
        body: JSON.stringify({ accessToken: token }),
      });

      await checkConnection();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set token');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [checkConnection]);

  // --------------------------------------------------------------------------
  // File Operations
  // --------------------------------------------------------------------------

  const loadFile = useCallback(async (
    fileKey: string,
    loadOptions?: { depth?: number; nodeIds?: string[] }
  ): Promise<FigmaFile | null> => {
    const cacheKey = `file:${fileKey}:${JSON.stringify(loadOptions)}`;

    if (cacheResults && cache.current.has(cacheKey)) {
      const cached = cache.current.get(cacheKey);
      setLoadedFile(cached);
      setLoadedFileInfo({
        fileKey,
        name: cached.name,
        lastModified: cached.lastModified,
        thumbnailUrl: cached.thumbnailUrl,
        version: cached.version,
      });
      return cached;
    }

    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (loadOptions?.depth) params.set('depth', String(loadOptions.depth));
      if (loadOptions?.nodeIds) params.set('ids', loadOptions.nodeIds.join(','));

      const queryString = params.toString();
      const endpoint = `/file/${fileKey}${queryString ? `?${queryString}` : ''}`;

      const data = await apiRequest<FigmaFile>(endpoint);

      if (cacheResults) {
        cache.current.set(cacheKey, data);
      }

      setLoadedFile(data);
      setLoadedFileInfo({
        fileKey,
        name: data.name,
        lastModified: data.lastModified,
        thumbnailUrl: data.thumbnailUrl,
        version: data.version,
      });

      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load file');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [cacheResults]);

  const loadNodes = useCallback(async (
    fileKey: string,
    nodeIds: string[]
  ): Promise<Record<string, FigmaNode>> => {
    const cacheKey = `nodes:${fileKey}:${nodeIds.join(',')}`;

    if (cacheResults && cache.current.has(cacheKey)) {
      return cache.current.get(cacheKey);
    }

    setIsLoading(true);
    setError(null);

    try {
      const data = await apiRequest<{ nodes: Record<string, { document: FigmaNode }> }>(
        `/nodes/${fileKey}?ids=${nodeIds.join(',')}`
      );

      const nodes: Record<string, FigmaNode> = {};
      for (const [id, value] of Object.entries(data.nodes)) {
        nodes[id] = value.document;
      }

      if (cacheResults) {
        cache.current.set(cacheKey, nodes);
      }

      return nodes;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load nodes');
      return {};
    } finally {
      setIsLoading(false);
    }
  }, [cacheResults]);

  const selectNode = useCallback((node: FigmaNode | null) => {
    setSelectedNode(node);
  }, []);

  // --------------------------------------------------------------------------
  // Design Tokens
  // --------------------------------------------------------------------------

  const extractTokens = useCallback(async (fileKey: string): Promise<NCODesignSystem | null> => {
    const cacheKey = `tokens:${fileKey}`;

    if (cacheResults && cache.current.has(cacheKey)) {
      const cached = cache.current.get(cacheKey);
      setDesignSystem(cached);
      return cached;
    }

    setIsLoading(true);
    setError(null);

    try {
      const data = await apiRequest<{ tokens: NCODesignSystem }>('/extract-tokens', {
        method: 'POST',
        body: JSON.stringify({ fileKey }),
      });

      const tokens = {
        ...data.tokens,
        figmaFileKey: fileKey,
        lastSyncedAt: Date.now(),
      } as NCODesignSystem;

      if (cacheResults) {
        cache.current.set(cacheKey, tokens);
      }

      setDesignSystem(tokens);
      return tokens;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract tokens');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [cacheResults]);

  // --------------------------------------------------------------------------
  // Code Generation
  // --------------------------------------------------------------------------

  const generateCode = useCallback(async (
    fileKey: string,
    nodeId: string,
    codeOptions?: Partial<FigmaCodeGenerationOptions>
  ): Promise<FigmaToCodeResult | null> => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await apiRequest<FigmaToCodeResult>('/generate-code', {
        method: 'POST',
        body: JSON.stringify({
          fileKey,
          nodeId,
          options: {
            framework: 'react',
            styling: 'tailwind',
            typescript: true,
            includeProps: true,
            includeAnimations: true,
            responsive: true,
            ...codeOptions,
          },
        }),
      });

      setGeneratedCode(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate code');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // --------------------------------------------------------------------------
  // Full Import
  // --------------------------------------------------------------------------

  const importFile = useCallback(async (
    importOptions: FigmaImportOptions
  ): Promise<FigmaExportResult | null> => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await apiRequest<FigmaExportResult>('/import', {
        method: 'POST',
        body: JSON.stringify(importOptions),
      });

      setImportResult(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import file');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // --------------------------------------------------------------------------
  // AI Analysis
  // --------------------------------------------------------------------------

  const analyzeWithAI = useCallback(async (
    fileKey: string,
    nodeId?: string,
    analysisType: string = 'structure'
  ): Promise<any> => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await apiRequest<any>('/ai-analyze', {
        method: 'POST',
        body: JSON.stringify({ fileKey, nodeId, analysisType }),
      });

      setAiAnalysis(data.analysis);
      return data.analysis;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze with AI');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // --------------------------------------------------------------------------
  // Export Images
  // --------------------------------------------------------------------------

  const exportImages = useCallback(async (
    fileKey: string,
    nodeIds: string[],
    imageOptions?: { format?: 'png' | 'svg' | 'jpg'; scale?: number }
  ): Promise<Record<string, string>> => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        ids: nodeIds.join(','),
        format: imageOptions?.format || 'png',
        scale: String(imageOptions?.scale || 2),
      });

      const data = await apiRequest<{ images: Record<string, string> }>(
        `/images/${fileKey}?${params}`
      );

      return data.images;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export images');
      return {};
    } finally {
      setIsLoading(false);
    }
  }, []);

  // --------------------------------------------------------------------------
  // Error handling
  // --------------------------------------------------------------------------

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // --------------------------------------------------------------------------
  // Auto-connect on mount
  // --------------------------------------------------------------------------

  useEffect(() => {
    if (autoConnect) {
      checkConnection();
    }
  }, [autoConnect, checkConnection]);

  // --------------------------------------------------------------------------
  // Return
  // --------------------------------------------------------------------------

  return {
    // Connection
    status,
    setAccessToken,
    checkConnection,

    // File Operations
    loadFile,
    loadedFile,
    loadedFileInfo,

    // Node Operations
    loadNodes,
    selectedNode,
    selectNode,

    // Design Tokens
    extractTokens,
    designSystem,

    // Code Generation
    generateCode,
    generatedCode,

    // Full Import
    importFile,
    importResult,

    // AI Analysis
    analyzeWithAI,
    aiAnalysis,

    // Export Images
    exportImages,

    // State
    isLoading,
    error,
    clearError,
  };
}

export default useFigma;
