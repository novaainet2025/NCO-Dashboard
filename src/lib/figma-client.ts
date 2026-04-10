/**
 * Figma Client for NCO Designer Vibe Tool
 *
 * Figma REST API 및 MCP 연동을 위한 클라이언트
 * - 파일 로드 및 노드 추출
 * - 디자인 토큰 추출
 * - 이미지 에셋 내보내기
 * - React 코드 생성
 */

import type {
  FigmaFile,
  FigmaNode,
  FigmaImportOptions,
  FigmaExportResult,
  NCODesignToken,
  NCODesignSystem,
  FigmaToCodeRequest,
  FigmaToCodeResult,
  FigmaColor,
  FigmaPaint,
  FigmaEffect,
  FigmaTypeStyle,
} from '../types/figma';
import { figmaColorToHex, figmaColorToRgba, figmaColorToTailwind } from '../types/figma';

// ============================================================================
// Configuration
// ============================================================================

const FIGMA_API_BASE = 'https://api.figma.com/v1';
const NCO_FIGMA_PROXY = '/api/figma'; // Vite plugin proxy

export interface FigmaClientConfig {
  accessToken?: string;
  useProxy?: boolean; // Use NCO proxy instead of direct API
  cacheEnabled?: boolean;
  cacheTTL?: number; // ms
}

// ============================================================================
// Cache Implementation
// ============================================================================

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

class FigmaCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private defaultTTL = 5 * 60 * 1000; // 5 minutes

  set<T>(key: string, data: T, ttl?: number): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl: ttl || this.defaultTTL,
    });
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.data as T;
  }

  invalidate(pattern?: string): void {
    if (!pattern) {
      this.cache.clear();
      return;
    }

    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    }
  }
}

// ============================================================================
// Figma Client Class
// ============================================================================

export class FigmaClient {
  private config: FigmaClientConfig;
  private cache: FigmaCache;

  constructor(config: FigmaClientConfig = {}) {
    this.config = {
      useProxy: true,
      cacheEnabled: true,
      cacheTTL: 5 * 60 * 1000,
      ...config,
    };
    this.cache = new FigmaCache();
  }

  // --------------------------------------------------------------------------
  // API Request Helper
  // --------------------------------------------------------------------------

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = this.config.useProxy
      ? `${NCO_FIGMA_PROXY}${endpoint}`
      : `${FIGMA_API_BASE}${endpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    // Add token if using direct API
    if (!this.config.useProxy && this.config.accessToken) {
      headers['X-Figma-Token'] = this.config.accessToken;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new FigmaAPIError(response.status, errorText, endpoint);
    }

    return response.json();
  }

  // --------------------------------------------------------------------------
  // File Operations
  // --------------------------------------------------------------------------

  /**
   * Get Figma file by key
   */
  async getFile(fileKey: string, options?: { depth?: number; nodeIds?: string[] }): Promise<FigmaFile> {
    const cacheKey = `file:${fileKey}:${JSON.stringify(options)}`;

    if (this.config.cacheEnabled) {
      const cached = this.cache.get<FigmaFile>(cacheKey);
      if (cached) return cached;
    }

    const params = new URLSearchParams();
    if (options?.depth) params.set('depth', String(options.depth));
    if (options?.nodeIds) params.set('ids', options.nodeIds.join(','));

    const queryString = params.toString();
    const endpoint = `/files/${fileKey}${queryString ? `?${queryString}` : ''}`;

    const file = await this.request<FigmaFile>(endpoint);

    if (this.config.cacheEnabled) {
      this.cache.set(cacheKey, file);
    }

    return file;
  }

  /**
   * Get specific nodes from a file
   */
  async getNodes(fileKey: string, nodeIds: string[]): Promise<Record<string, FigmaNode>> {
    const cacheKey = `nodes:${fileKey}:${nodeIds.join(',')}`;

    if (this.config.cacheEnabled) {
      const cached = this.cache.get<Record<string, FigmaNode>>(cacheKey);
      if (cached) return cached;
    }

    const endpoint = `/files/${fileKey}/nodes?ids=${nodeIds.join(',')}`;
    const response = await this.request<{ nodes: Record<string, { document: FigmaNode }> }>(endpoint);

    const nodes: Record<string, FigmaNode> = {};
    for (const [id, value] of Object.entries(response.nodes)) {
      nodes[id] = value.document;
    }

    if (this.config.cacheEnabled) {
      this.cache.set(cacheKey, nodes);
    }

    return nodes;
  }

  /**
   * Get file components
   */
  async getComponents(fileKey: string): Promise<FigmaFile['components']> {
    const file = await this.getFile(fileKey);
    return file.components;
  }

  /**
   * Get file styles
   */
  async getStyles(fileKey: string): Promise<FigmaFile['styles']> {
    const file = await this.getFile(fileKey);
    return file.styles;
  }

  // --------------------------------------------------------------------------
  // Image Export
  // --------------------------------------------------------------------------

  /**
   * Export node images
   */
  async exportImages(
    fileKey: string,
    nodeIds: string[],
    options?: {
      format?: 'png' | 'svg' | 'jpg' | 'pdf';
      scale?: 1 | 2 | 3 | 4;
    }
  ): Promise<Record<string, string>> {
    const params = new URLSearchParams({
      ids: nodeIds.join(','),
      format: options?.format || 'png',
      scale: String(options?.scale || 2),
    });

    const endpoint = `/images/${fileKey}?${params}`;
    const response = await this.request<{ images: Record<string, string> }>(endpoint);

    return response.images;
  }

  // --------------------------------------------------------------------------
  // Design Token Extraction
  // --------------------------------------------------------------------------

  /**
   * Extract design tokens from a Figma file
   */
  async extractDesignTokens(fileKey: string): Promise<NCODesignSystem> {
    const file = await this.getFile(fileKey);

    const colors: NCODesignToken[] = [];
    const typography: NCODesignToken[] = [];
    const spacing: NCODesignToken[] = [];
    const shadows: NCODesignToken[] = [];
    const borderRadius: NCODesignToken[] = [];

    // Extract from styles
    for (const [key, style] of Object.entries(file.styles)) {
      if (style.styleType === 'FILL') {
        colors.push({
          id: key,
          name: style.name,
          type: 'color',
          value: style.name, // Will be resolved from node data
          figmaStyleKey: key,
          cssVariable: `--color-${this.kebabCase(style.name)}`,
          tailwindClass: this.kebabCase(style.name),
        });
      } else if (style.styleType === 'TEXT') {
        typography.push({
          id: key,
          name: style.name,
          type: 'typography',
          value: style.name,
          figmaStyleKey: key,
          cssVariable: `--font-${this.kebabCase(style.name)}`,
        });
      } else if (style.styleType === 'EFFECT') {
        shadows.push({
          id: key,
          name: style.name,
          type: 'shadow',
          value: style.name,
          figmaStyleKey: key,
          cssVariable: `--shadow-${this.kebabCase(style.name)}`,
        });
      }
    }

    // Extract from document traversal
    this.traverseNodes(file.document, (node) => {
      // Extract colors from fills
      if (node.fills) {
        for (const fill of node.fills) {
          if (fill.type === 'SOLID' && fill.color) {
            const hex = figmaColorToHex(fill.color);
            const existingColor = colors.find((c) => c.value === hex);
            if (!existingColor) {
              const tailwind = figmaColorToTailwind(fill.color);
              colors.push({
                id: `color-${hex}`,
                name: hex,
                type: 'color',
                value: hex,
                cssVariable: `--color-${hex.replace('#', '')}`,
                tailwindClass: tailwind || undefined,
              });
            }
          }
        }
      }

      // Extract border radius
      if (node.cornerRadius && node.cornerRadius > 0) {
        const radius = node.cornerRadius;
        const existing = borderRadius.find((r) => r.value === radius);
        if (!existing) {
          borderRadius.push({
            id: `radius-${radius}`,
            name: `${radius}px`,
            type: 'borderRadius',
            value: radius,
            cssVariable: `--radius-${radius}`,
            tailwindClass: this.radiusToTailwind(radius),
          });
        }
      }

      // Extract shadows from effects
      if (node.effects) {
        for (const effect of node.effects) {
          if ((effect.type === 'DROP_SHADOW' || effect.type === 'INNER_SHADOW') && effect.visible !== false) {
            const shadowCSS = this.effectToCSS(effect);
            const existing = shadows.find((s) => s.value === shadowCSS);
            if (!existing) {
              shadows.push({
                id: `shadow-${shadows.length}`,
                name: `Shadow ${shadows.length + 1}`,
                type: 'shadow',
                value: shadowCSS,
                cssVariable: `--shadow-${shadows.length}`,
              });
            }
          }
        }
      }

      // Extract spacing from auto-layout
      if (node.itemSpacing && node.itemSpacing > 0) {
        const space = node.itemSpacing;
        const existing = spacing.find((s) => s.value === space);
        if (!existing) {
          spacing.push({
            id: `spacing-${space}`,
            name: `${space}px`,
            type: 'spacing',
            value: space,
            cssVariable: `--spacing-${space}`,
            tailwindClass: this.spacingToTailwind(space),
          });
        }
      }
    });

    // Sort tokens
    colors.sort((a, b) => String(a.value).localeCompare(String(b.value)));
    spacing.sort((a, b) => Number(a.value) - Number(b.value));
    borderRadius.sort((a, b) => Number(a.value) - Number(b.value));

    return {
      name: file.name,
      version: file.version,
      colors: this.deduplicateTokens(colors),
      typography: this.deduplicateTokens(typography),
      spacing: this.deduplicateTokens(spacing),
      shadows: this.deduplicateTokens(shadows),
      borderRadius: this.deduplicateTokens(borderRadius),
      figmaFileKey: fileKey,
      lastSyncedAt: Date.now(),
    };
  }

  // --------------------------------------------------------------------------
  // Code Generation
  // --------------------------------------------------------------------------

  /**
   * Generate React code from Figma node
   */
  async generateCode(request: FigmaToCodeRequest): Promise<FigmaToCodeResult> {
    const { fileKey, nodeId, options, aiProvider } = request;

    // Get node data
    const nodes = await this.getNodes(fileKey, [nodeId]);
    const node = nodes[nodeId];

    if (!node) {
      throw new FigmaAPIError(404, `Node ${nodeId} not found`, `/files/${fileKey}/nodes`);
    }

    // Generate code via NCO AI
    const response = await this.request<FigmaToCodeResult>('/generate-code', {
      method: 'POST',
      body: JSON.stringify({
        node,
        options,
        aiProvider: aiProvider || 'claude-code',
      }),
    });

    return response;
  }

  /**
   * Import and convert Figma file to NCO components
   */
  async importFile(options: FigmaImportOptions): Promise<FigmaExportResult> {
    const startTime = Date.now();
    const errors: string[] = [];

    try {
      const file = await this.getFile(options.fileKey, {
        nodeIds: options.nodeIds,
      });

      const nodes: FigmaExportResult['nodes'] = [];
      const designSystem = options.includeStyles
        ? await this.extractDesignTokens(options.fileKey)
        : undefined;

      // Process requested nodes or all top-level frames
      const targetNodes = options.nodeIds
        ? await this.getNodes(options.fileKey, options.nodeIds)
        : this.getTopLevelFrames(file.document);

      for (const [id, node] of Object.entries(targetNodes)) {
        try {
          const result: FigmaExportResult['nodes'][0] = {
            id,
            name: node.name,
            type: node.type,
          };

          if (options.generateCode) {
            const codeResult = await this.generateCode({
              fileKey: options.fileKey,
              nodeId: id,
              options: {
                framework: options.codeFormat?.startsWith('react') ? 'react' : 'html',
                styling: options.cssFormat || 'tailwind',
                typescript: options.codeFormat === 'react-tsx',
                includeProps: true,
                includeAnimations: true,
                responsive: true,
              },
            });
            result.code = codeResult.code;
            result.css = codeResult.styles;
          }

          nodes.push(result);
        } catch (nodeError) {
          errors.push(`Failed to process node ${id}: ${nodeError}`);
        }
      }

      // Export assets if requested
      let assets: FigmaExportResult['assets'];
      if (options.includeAssets && options.nodeIds) {
        const imageUrls = await this.exportImages(options.fileKey, options.nodeIds, {
          scale: options.assetScale || 2,
        });

        assets = Object.entries(imageUrls).map(([nodeId, url]) => ({
          nodeId,
          url,
          format: 'png' as const,
          scale: options.assetScale || 2,
        }));
      }

      return {
        success: true,
        fileKey: options.fileKey,
        nodes,
        designSystem,
        assets,
        errors: errors.length > 0 ? errors : undefined,
        processingTimeMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        fileKey: options.fileKey,
        nodes: [],
        errors: [String(error)],
        processingTimeMs: Date.now() - startTime,
      };
    }
  }

  // --------------------------------------------------------------------------
  // Helper Methods
  // --------------------------------------------------------------------------

  private traverseNodes(node: FigmaNode, callback: (node: FigmaNode) => void): void {
    callback(node);
    if (node.children) {
      for (const child of node.children) {
        this.traverseNodes(child, callback);
      }
    }
  }

  private getTopLevelFrames(document: FigmaNode): Record<string, FigmaNode> {
    const frames: Record<string, FigmaNode> = {};

    if (document.children) {
      for (const page of document.children) {
        if (page.children) {
          for (const frame of page.children) {
            if (frame.type === 'FRAME' || frame.type === 'COMPONENT') {
              frames[frame.id] = frame;
            }
          }
        }
      }
    }

    return frames;
  }

  private deduplicateTokens(tokens: NCODesignToken[]): NCODesignToken[] {
    const seen = new Set<string>();
    return tokens.filter((token) => {
      const key = `${token.type}:${token.value}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private kebabCase(str: string): string {
    return str
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .replace(/[\s_]+/g, '-')
      .toLowerCase();
  }

  private effectToCSS(effect: FigmaEffect): string {
    if (effect.type === 'DROP_SHADOW' || effect.type === 'INNER_SHADOW') {
      const x = effect.offset?.x || 0;
      const y = effect.offset?.y || 0;
      const blur = effect.radius || 0;
      const spread = effect.spread || 0;
      const color = effect.color ? figmaColorToRgba(effect.color) : 'rgba(0,0,0,0.25)';
      const inset = effect.type === 'INNER_SHADOW' ? 'inset ' : '';
      return `${inset}${x}px ${y}px ${blur}px ${spread}px ${color}`;
    }
    return '';
  }

  private radiusToTailwind(radius: number): string {
    const map: Record<number, string> = {
      0: 'rounded-none',
      2: 'rounded-sm',
      4: 'rounded',
      6: 'rounded-md',
      8: 'rounded-lg',
      12: 'rounded-xl',
      16: 'rounded-2xl',
      24: 'rounded-3xl',
      9999: 'rounded-full',
    };
    return map[radius] || `rounded-[${radius}px]`;
  }

  private spacingToTailwind(spacing: number): string {
    // Tailwind uses 4px base
    const unit = spacing / 4;
    if (Number.isInteger(unit) && unit <= 96) {
      return String(unit);
    }
    return `[${spacing}px]`;
  }

  /**
   * Clear cache
   */
  clearCache(pattern?: string): void {
    this.cache.invalidate(pattern);
  }
}

// ============================================================================
// Error Class
// ============================================================================

export class FigmaAPIError extends Error {
  constructor(
    public status: number,
    public body: string,
    public endpoint: string
  ) {
    super(`Figma API Error (${status}): ${body} [${endpoint}]`);
    this.name = 'FigmaAPIError';
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let figmaClientInstance: FigmaClient | null = null;

export function getFigmaClient(config?: FigmaClientConfig): FigmaClient {
  if (!figmaClientInstance) {
    figmaClientInstance = new FigmaClient(config);
  }
  return figmaClientInstance;
}

export function resetFigmaClient(): void {
  figmaClientInstance = null;
}

export default FigmaClient;
