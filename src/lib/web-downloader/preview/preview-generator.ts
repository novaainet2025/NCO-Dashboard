/**
import { Check, Code, Layout, Map, Server } from 'lucide-react';

 * Preview Generator - Dual preview generation system
 *
 * Supports both client-side (iframe + html2canvas) and server-side (Playwright) preview generation
 * for unified assets with thumbnail and full preview capabilities.
 */

import type { ExtractedAsset, AssetCategory } from '../types/unified-asset';
import { generatePreviewHtml } from '../preview-utils';

import { systemLogger } from '../../logger';
// ============================================================================
// Types
// ============================================================================

export interface PreviewResult {
  thumbnail: string;       // Base64 PNG (256x256)
  fullPreview: string;     // Base64 PNG (800x600)
  iframeHtml: string;      // Sandboxed HTML for live preview
  generatedAt: number;
  method: 'client' | 'server';
}

export interface PreviewOptions {
  thumbnailSize?: { width: number; height: number };
  fullPreviewSize?: { width: number; height: number };
  backgroundColor?: string;
  timeout?: number;
  preferServerSide?: boolean;
}

const DEFAULT_OPTIONS: Required<PreviewOptions> = {
  thumbnailSize: { width: 256, height: 256 },
  fullPreviewSize: { width: 800, height: 600 },
  backgroundColor: '#1f2937', // gray-800
  timeout: 10000,
  preferServerSide: false,
};

// ============================================================================
// Preview Generator Class
// ============================================================================

export class PreviewGenerator {
  private options: Required<PreviewOptions>;
  private cache: Map<string, PreviewResult> = new Map();

  constructor(options: PreviewOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Generate preview using the best available method
   */
  async generatePreview(
    asset: ExtractedAsset,
    options?: PreviewOptions
  ): Promise<PreviewResult | null> {
    const opts = { ...this.options, ...options };

    // Check cache first
    const cacheKey = this.getCacheKey(asset);
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    try {
      let result: PreviewResult | null = null;

      // Try server-side first if preferred
      if (opts.preferServerSide) {
        result = await this.generateServerPreview(asset.id, opts);
        if (!result) {
          result = await this.generateClientPreview(asset, opts);
        }
      } else {
        // Default: try client-side first
        result = await this.generateClientPreview(asset, opts);
        if (!result && typeof window !== 'undefined') {
          result = await this.generateServerPreview(asset.id, opts);
        }
      }

      if (result) {
        this.cache.set(cacheKey, result);
      }

      return result;
    } catch (error) {
      systemLogger.error('[PreviewGenerator] Failed to generate preview:', error);
      return null;
    }
  }

  /**
   * Client-side preview generation using iframe + html2canvas
   */
  async generateClientPreview(
    asset: ExtractedAsset,
    options?: PreviewOptions
  ): Promise<PreviewResult | null> {
    if (typeof window === 'undefined') {
      return null;
    }

    const opts = { ...this.options, ...options };
    const html = asset.source.html || '';
    const css = asset.source.css || '';

    if (!html.trim()) {
      return null;
    }

    try {
      const iframeHtml = generatePreviewHtml({
        html,
        css,
        backgroundColor: opts.backgroundColor,
        viewport: 'desktop',
        sourceUrl: asset.sourceUrl || '',
        allowScripts: false,
        allowEventHandlers: false
      });

      // Create offscreen iframe
      const iframe = document.createElement('iframe');
      iframe.style.cssText = `
        position: absolute;
        left: -9999px;
        width: ${opts.fullPreviewSize.width}px;
        height: ${opts.fullPreviewSize.height}px;
        border: none;
      `;
      iframe.sandbox.add('allow-same-origin');
      document.body.appendChild(iframe);

      return new Promise((resolve) => {
        const cleanup = () => {
          document.body.removeChild(iframe);
        };

        const timeout = setTimeout(() => {
          cleanup();
          resolve(null);
        }, opts.timeout);

        iframe.onload = async () => {
          clearTimeout(timeout);

          try {
            // Wait for content to render
            await new Promise(r => setTimeout(r, 500));

            // Use html2canvas if available
            const fullPreview = await this.captureIframe(iframe, opts.fullPreviewSize);
            const thumbnail = await this.captureIframe(iframe, opts.thumbnailSize);

            cleanup();

            resolve({
              thumbnail,
              fullPreview,
              iframeHtml,
              generatedAt: Date.now(),
              method: 'client',
            });
          } catch (e) {
            systemLogger.error('[PreviewGenerator] Client capture failed:', e);
            cleanup();
            resolve(null);
          }
        };

        iframe.srcdoc = iframeHtml;
      });
    } catch (error) {
      systemLogger.error('[PreviewGenerator] Client preview failed:', error);
      return null;
    }
  }

  /**
   * Server-side preview generation using Playwright
   */
  async generateServerPreview(
    taskId: string,
    options?: PreviewOptions
  ): Promise<PreviewResult | null> {
    const opts = { ...this.options, ...options };

    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thumbnailSize: opts.thumbnailSize,
          fullPreviewSize: opts.fullPreviewSize,
          backgroundColor: opts.backgroundColor,
        }),
      });

      if (!response.ok) {
        return null;
      }

      const data = await response.json();

      if (!data.success) {
        return null;
      }

      return {
        thumbnail: data.thumbnail,
        fullPreview: data.fullPreview,
        iframeHtml: data.iframeHtml || '',
        generatedAt: Date.now(),
        method: 'server',
      };
    } catch (error) {
      systemLogger.error('[PreviewGenerator] Server preview failed:', error);
      return null;
    }
  }

  /**
   * Generate preview for a batch of assets
   */
  async generateBatch(
    assets: ExtractedAsset[],
    options?: PreviewOptions & { concurrency?: number }
  ): Promise<Map<string, PreviewResult | null>> {
    const concurrency = options?.concurrency || 3;
    const results = new Map<string, PreviewResult | null>();

    // Process in batches
    for (let i = 0; i < assets.length; i += concurrency) {
      const batch = assets.slice(i, i + concurrency);
      const batchResults = await Promise.all(
        batch.map(asset => this.generatePreview(asset, options))
      );

      batch.forEach((asset, index) => {
        results.set(asset.id, batchResults[index]);
      });
    }

    return results;
  }

  /**
   * Capture iframe content as base64 image
   */
  private async captureIframe(
    iframe: HTMLIFrameElement,
    size: { width: number; height: number }
  ): Promise<string> {
    // Try html2canvas if available
    if (typeof (window as any).html2canvas !== 'undefined') {
      const canvas = await (window as any).html2canvas(
        iframe.contentDocument?.body,
        {
          width: size.width,
          height: size.height,
          backgroundColor: null,
          logging: false,
        }
      );
      return canvas.toDataURL('image/png');
    }

    // Fallback: create a simple canvas capture
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      return '';
    }

    // Draw background
    ctx.fillStyle = this.options.backgroundColor;
    ctx.fillRect(0, 0, size.width, size.height);

    // Try to draw iframe content
    try {
      const img = new Image();
      const svgData = `data:image/svg+xml,${encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}">
          <foreignObject width="100%" height="100%">
            <div xmlns="http://www.w3.org/1999/xhtml">
              ${iframe.contentDocument?.body?.innerHTML || ''}
            </div>
          </foreignObject>
        </svg>
      `)}`;

      await new Promise<void>((resolve, reject) => {
        img.onload = () => {
          ctx.drawImage(img, 0, 0, size.width, size.height);
          resolve();
        };
        img.onerror = reject;
        img.src = svgData;
      });
    } catch {
      // If foreign object fails, just return background
    }

    return canvas.toDataURL('image/png');
  }

  /**
   * Generate cache key for asset
   */
  private getCacheKey(asset: ExtractedAsset): string {
    const content = `${asset.source.html || ''}${asset.source.css || ''}`;
    return `${asset.id}-${this.simpleHash(content)}`;
  }

  /**
   * Simple string hash for cache key
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  /**
   * Clear preview cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Capture iframe content as base64 image
   */
  getCached(asset: ExtractedAsset): PreviewResult | null {
    const cacheKey = this.getCacheKey(asset);
    return this.cache.get(cacheKey) || null;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let previewGeneratorInstance: PreviewGenerator | null = null;

export function getPreviewGenerator(options?: PreviewOptions): PreviewGenerator {
  if (!previewGeneratorInstance) {
    previewGeneratorInstance = new PreviewGenerator(options);
  }
  return previewGeneratorInstance;
}

// ============================================================================
// Category-Specific Preview Styles
// ============================================================================

export const CATEGORY_PREVIEW_STYLES: Partial<Record<AssetCategory, string>> & Record<string, string> = {
  // Components
  hero: 'background: linear-gradient(135deg, #1e3a5f 0%, #0d1b2a 100%);',
  navigation: 'background: #1f2937; padding: 8px;',
  footer: 'background: #111827; padding: 16px;',
  card: 'background: #374151; padding: 16px; border-radius: 8px;',
  form: 'background: #1f2937; padding: 24px;',
  button: 'display: flex; gap: 8px; padding: 16px;',
  modal: 'background: rgba(0,0,0,0.5); padding: 32px;',
  sidebar: 'background: #1f2937; height: 100%;',
  header: 'background: #1f2937; padding: 16px;',
  section: 'background: #111827; padding: 32px;',
  // Styles
  'color-palette': 'display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; padding: 16px;',
  typography: 'background: #1f2937; padding: 24px; font-family: system-ui;',
  spacing: 'display: flex; flex-wrap: wrap; gap: 8px; padding: 16px;',
  shadow: 'display: flex; gap: 16px; padding: 32px; background: #374151;',
  gradient: 'height: 200px;',
  border: 'display: flex; gap: 16px; padding: 24px;',
  // Animations
  transition: 'padding: 32px; display: flex; justify-content: center;',
  keyframes: 'padding: 32px; display: flex; justify-content: center;',
  hover: 'padding: 32px; display: flex; justify-content: center;',
  'scroll-animation': 'height: 300px; overflow: auto;',
  // Patterns
  flexbox: 'display: flex; gap: 8px; padding: 16px; flex-wrap: wrap;',
  grid: 'display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 16px;',
  'responsive-pattern': 'padding: 16px;',
  // Code
  utility: 'background: #1e1e1e; color: #d4d4d4; padding: 16px; font-family: monospace;',
  hook: 'background: #1e1e1e; color: #d4d4d4; padding: 16px; font-family: monospace;',
  helper: 'background: #1e1e1e; color: #d4d4d4; padding: 16px; font-family: monospace;',
  // Interactions
  'interactive-element': 'padding: 24px; display: flex; justify-content: center;',
  tooltip: 'padding: 48px; display: flex; justify-content: center;',
  dropdown: 'padding: 24px; height: 200px;',
  // Layout
  'layout-pattern': 'height: 300px;',
  container: 'padding: 16px; background: #1f2937;',
  wrapper: 'padding: 16px; background: #1f2937;',
  // SEO
  metadata: 'background: #1e1e1e; color: #d4d4d4; padding: 16px; font-family: monospace;',
  // Misc
  'other-component': 'padding: 16px; background: #374151;',
  'other-skill': 'padding: 16px; background: #374151;',
  'other-pattern': 'padding: 16px; background: #374151;',
  'other-animation': 'padding: 16px; background: #374151;',
};

export default PreviewGenerator;
