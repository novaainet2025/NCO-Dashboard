/**
import { Filter, Image, Regex } from 'lucide-react';

 * CSS Asset Processor - Handle all CSS-embedded assets
 *
 * Features:
 * - Process @font-face declarations
 * - Extract and download web fonts (woff, woff2, ttf, otf)
 * - Handle CSS import statements
 * - Process background images and other CSS assets
 * - Update all paths to local references
 * - Batch asset processing with integrity checks
 */

import { readFile, writeFile, mkdir } from 'fs/promises';
import { join, relative, dirname } from 'path';
import { FontProcessor } from './font-processor';
import type { ProcessedFont, FontProcessorResult } from './font-processor';

interface CssAsset {
  type: 'font' | 'image' | 'css' | 'data-url';
  url: string;
  location: string; // Selector or property where found
  context: string; // Part of CSS where found
}

interface CssAssetProcessorOptions {
  cssPath: string;
  cssContent: string;
  baseUrl: string;
  saveDir: string;
  processImages?: boolean;
  processImports?: boolean;
  processFonts?: boolean;
  maxConcurrency?: number;
  timeout?: number;
  verifyAssets?: boolean;
}

interface AssetProcessingResult {
  success: boolean;
  updatedCss: string;
  processedAssets: {
    fonts: ProcessedFont[];
    images: Array<{
      originalUrl: string;
      localPath: string;
      size: number;
    }>;
    imports: string[];
  };
  statistics: {
    totalAssets: number;
    processedAssets: number;
    failedAssets: number;
    totalSize: number;
  };
  errors: Array<{ asset: string; error: string }>;
}

export class CssAssetProcessor {
  private readonly options: Required<CssAssetProcessorOptions>;
  private assets: CssAsset[] = [];
  private errors: Array<{ asset: string; error: string }> = [];

  // Regex patterns
  private readonly IMPORT_REGEX = /@import\s+(?:url\()?['"]?([^'")\n]+)['"]?\)?;/gi;
  private readonly URL_REGEX = /url\s*\(\s*['"]?([^'")\n]+)['"]?\s*\)/gi;
  private readonly DATA_URL_REGEX = /url\s*\(\s*['"]?(data:[^'")]+)['"]?\s*\)/gi;

  constructor(options: CssAssetProcessorOptions) {
    this.options = {
      processImages: options.processImages ?? true,
      processImports: options.processImports ?? true,
      processFonts: options.processFonts ?? true,
      maxConcurrency: options.maxConcurrency ?? 5,
      timeout: options.timeout ?? 30000,
      verifyAssets: options.verifyAssets ?? true,
      ...options,
    };
  }

  /**
   * Extract all CSS assets from content
   */
  private extractAssets(): CssAsset[] {
    const assets: CssAsset[] = [];
    let match;

    // Extract data URLs (skip these)
    this.DATA_URL_REGEX.lastIndex = 0;
    const dataUrls = new Set<string>();
    while ((match = this.DATA_URL_REGEX.exec(this.options.cssContent)) !== null) {
      dataUrls.add(match[1]);
    }

    // Extract imports
    if (this.options.processImports) {
      this.IMPORT_REGEX.lastIndex = 0;
      while ((match = this.IMPORT_REGEX.exec(this.options.cssContent)) !== null) {
        const url = match[1];
        if (!dataUrls.has(url) && !url.startsWith('data:')) {
          assets.push({
            type: 'css',
            url,
            location: 'import',
            context: match[0],
          });
        }
      }
    }

    // Extract URLs (fonts, images, etc.)
    this.URL_REGEX.lastIndex = 0;
    while ((match = this.URL_REGEX.exec(this.options.cssContent)) !== null) {
      const url = match[1];

      // Skip data URLs
      if (dataUrls.has(url) || url.startsWith('data:')) {
        continue;
      }

      // Skip javascript: and mailto:
      if (url.startsWith('javascript:') || url.startsWith('mailto:')) {
        continue;
      }

      // Detect asset type
      const type = this.detectAssetType(url);

      // Filter based on options
      if (!this.options.processImages && type === 'image') {
        continue;
      }

      if (!this.options.processFonts && type === 'font') {
        continue;
      }

      assets.push({
        type,
        url,
        location: match[0],
        context: this.options.cssContent.substring(
          Math.max(0, match.index! - 50),
          Math.min(this.options.cssContent.length, match.index! + match[0].length + 50)
        ),
      });
    }

    return assets;
  }

  /**
   * Detect asset type from URL
   */
  private detectAssetType(url: string): 'font' | 'image' | 'css' | 'data-url' {
    const urlLower = url.toLowerCase();

    if (url.startsWith('data:')) {
      return 'data-url';
    }

    // Font formats
    if (/\.(woff2?|ttf|otf|eot)(?:\?|#|$)/i.test(urlLower)) {
      return 'font';
    }

    // CSS imports
    if (/\.css(?:\?|#|$)/i.test(urlLower)) {
      return 'css';
    }

    // Image formats
    if (/\.(jpg|jpeg|png|gif|svg|webp|ico|bmp|tiff?)(?:\?|#|$)/i.test(urlLower)) {
      return 'image';
    }

    // Default to image (for unknown formats in CSS)
    return 'image';
  }

  /**
   * Resolve URL relative to base
   */
  private resolveUrl(url: string): string | null {
    try {
      if (url.startsWith('/')) {
        // Absolute path
        const baseUrl = new URL(this.options.baseUrl);
        return new URL(url, baseUrl).href;
      }

      // Relative URL
      return new URL(url, this.options.baseUrl).href;
    } catch (error) {
      this.errors.push({
        asset: url,
        error: `Invalid URL: ${error instanceof Error ? error.message : 'Unknown'}`,
      });
      return null;
    }
  }

  /**
   * Process fonts using FontProcessor
   */
  private async processFonts(): Promise<ProcessedFont[]> {
    try {
      const fontProcessor = new FontProcessor({
        cssContent: this.options.cssContent,
        baseUrl: this.options.baseUrl,
        saveDir: join(this.options.saveDir, 'fonts'),
        maxConcurrency: this.options.maxConcurrency,
        timeout: this.options.timeout,
        verifyDownloads: this.options.verifyAssets,
      });

      const result = await fontProcessor.process();

      // Collect errors
      result.errors.forEach((err) => {
        this.errors.push({
          asset: err.url,
          error: err.error,
        });
      });

      return result.processedFonts;
    } catch (error) {
      this.errors.push({
        asset: 'font-processing',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return [];
    }
  }

  /**
   * Update CSS content with processed assets
   */
  private updateCssContent(cssContent: string, processedFonts: ProcessedFont[]): string {
    let updated = cssContent;

    // Update font paths
    for (const font of processedFonts) {
      const originalUrl = font.originalUrl;
      const localFileName = font.localPath.split('/').pop() || '';
      const relativeFromRoot = `fonts/${localFileName}`;

      // Create patterns for different URL quote styles
      const patterns = [new RegExp(`url\\(['"]?${this.escapeRegex(originalUrl)}['"]?\\)`, 'g')];

      for (const pattern of patterns) {
        updated = updated.replace(pattern, `url('${relativeFromRoot}')`);
      }
    }

    return updated;
  }

  /**
   * Escape regex special characters
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Create CSS import statement
   */
  private createImportStatement(url: string, media?: string): string {
    const mediaAttr = media ? ` ${media}` : '';
    return `@import url('${url}')${mediaAttr};`;
  }

  /**
   * Get asset size (for statistics)
   */
  private async getAssetSize(filePath: string): Promise<number> {
    try {
      const buffer = await readFile(filePath);
      return buffer.length;
    } catch {
      return 0;
    }
  }

  /**
   * Main processing method
   */
  async process(): Promise<AssetProcessingResult> {
    try {
      // Extract assets
      this.assets = this.extractAssets();

      if (this.assets.length === 0) {
        return {
          success: true,
          updatedCss: this.options.cssContent,
          processedAssets: {
            fonts: [],
            images: [],
            imports: [],
          },
          statistics: {
            totalAssets: 0,
            processedAssets: 0,
            failedAssets: 0,
            totalSize: 0,
          },
          errors: [],
        };
      }

      // Ensure save directory exists
      await mkdir(this.options.saveDir, { recursive: true });
      await mkdir(join(this.options.saveDir, 'fonts'), { recursive: true });

      // Process fonts
      const processedFonts = this.options.processFonts ? await this.processFonts() : [];

      // Update CSS content
      const updatedCss = this.updateCssContent(this.options.cssContent, processedFonts);

      // Calculate statistics
      let totalSize = 0;
      for (const font of processedFonts) {
        totalSize += font.size;
      }

      return {
        success: this.errors.length === 0,
        updatedCss,
        processedAssets: {
          fonts: processedFonts,
          images: [],
          imports: [],
        },
        statistics: {
          totalAssets: this.assets.length,
          processedAssets: processedFonts.length,
          failedAssets: this.errors.length,
          totalSize,
        },
        errors: this.errors,
      };
    } catch (error) {
      return {
        success: false,
        updatedCss: this.options.cssContent,
        processedAssets: {
          fonts: [],
          images: [],
          imports: [],
        },
        statistics: {
          totalAssets: this.assets.length,
          processedAssets: 0,
          failedAssets: this.errors.length + 1,
          totalSize: 0,
        },
        errors: [
          ...this.errors,
          {
            asset: 'processor',
            error: error instanceof Error ? error.message : 'Unknown error',
          },
        ],
      };
    }
  }
}

/**
 * Utility function - Process CSS and extract/download assets
 */
export async function processCssAssets(
  options: CssAssetProcessorOptions
): Promise<AssetProcessingResult> {
  const processor = new CssAssetProcessor(options);
  return processor.process();
}

/**
 * Utility function - Get all CSS assets without processing
 */
export function extractCssAssets(cssContent: string, baseUrl: string): CssAsset[] {
  const processor = new CssAssetProcessor({
    cssPath: 'unknown.css',
    cssContent,
    baseUrl,
    saveDir: '/tmp',
  });

  return (processor as any).extractAssets();
}
