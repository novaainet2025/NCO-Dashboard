/**
import { Check, Download, Hash, Regex, Replace } from 'lucide-react';

 * Font Processor - Extract and Download @font-face Fonts
 *
 * Features:
 * - Extract @font-face declarations from CSS
 * - Download font files from src: url() entries
 * - Support for woff, woff2, ttf, otf, eot formats
 * - Update CSS paths to local file references
 * - Handles data: URLs and inline fonts
 * - Batch processing with concurrency control
 */

import { createWriteStream } from 'fs';
import { mkdir, writeFile, readFile } from 'fs/promises';
import { dirname, basename, join } from 'path';
import { promisify } from 'util';
import { pipeline } from 'stream';
// Node.js 18+ has native fetch - no need for node-fetch
import { createHash } from 'crypto';

const pipelineAsync = promisify(pipeline);

// Supported font formats
export type FontFormat = 'woff' | 'woff2' | 'ttf' | 'otf' | 'eot';

interface FontSource {
  url: string;
  format: FontFormat;
  weight?: string;
  style?: string;
}

interface FontFaceDeclaration {
  fontFamily: string;
  sources: FontSource[];
  weight?: string;
  style?: string;
  rawDeclaration: string;
}

export interface ProcessedFont {
  fontFamily: string;
  originalUrl: string;
  localPath: string;
  format: FontFormat;
  size: number;
  hash: string;
  weight?: string;
  style?: string;
}

interface FontProcessorOptions {
  cssContent: string;
  baseUrl: string;
  saveDir: string;
  maxConcurrency?: number;
  timeout?: number;
  headers?: Record<string, string>;
  skipDataUrls?: boolean;
  verifyDownloads?: boolean;
}

export interface FontProcessorResult {
  success: boolean;
  processedFonts: ProcessedFont[];
  updatedCss: string;
  errors: Array<{ url: string; error: string }>;
  statistics: {
    totalFonts: number;
    processedFonts: number;
    failedFonts: number;
    totalSize: number;
  };
}

export class FontProcessor {
  private readonly options: Required<FontProcessorOptions>;
  private readonly fontMap: Map<string, ProcessedFont> = new Map();
  private readonly cssUrlMap: Map<string, string> = new Map();
  private errors: Array<{ url: string; error: string }> = [];

  // Regex patterns for CSS parsing
  private readonly FONT_FACE_REGEX = /@font-face\s*\{([^}]*)\}/gi;
  private readonly FONT_FAMILY_REGEX = /font-family\s*:\s*['"]?([^'";\n]*?)['"]?;/i;
  private readonly FONT_WEIGHT_REGEX = /font-weight\s*:\s*([^;]*);/i;
  private readonly FONT_STYLE_REGEX = /font-style\s*:\s*([^;]*);/i;
  private readonly SRC_REGEX = /src\s*:\s*([^;]*);/i;
  private readonly URL_REGEX =
    /url\s*\(\s*['"]?([^'")\s]+)['"]?\s*\)(?:\s+format\s*\(\s*['"]?([^'")\s]+)['"]?\s*\))?/gi;

  constructor(options: FontProcessorOptions) {
    this.options = {
      maxConcurrency: options.maxConcurrency ?? 5,
      timeout: options.timeout ?? 30000,
      headers: options.headers ?? {},
      skipDataUrls: options.skipDataUrls ?? true,
      verifyDownloads: options.verifyDownloads ?? true,
      ...options,
    };
  }

  /**
   * Extract all @font-face declarations from CSS
   */
  private extractFontFaces(): FontFaceDeclaration[] {
    const fontFaces: FontFaceDeclaration[] = [];
    let match;

    while ((match = this.FONT_FACE_REGEX.exec(this.options.cssContent)) !== null) {
      const declaration = match[1];

      // Extract font-family
      const familyMatch = this.FONT_FAMILY_REGEX.exec(declaration);
      if (!familyMatch) continue;

      const fontFamily = familyMatch[1].trim().replace(/['"]/g, '');

      // Extract font weight and style
      const weightMatch = this.FONT_WEIGHT_REGEX.exec(declaration);
      const styleMatch = this.FONT_STYLE_REGEX.exec(declaration);
      const weight = weightMatch ? weightMatch[1].trim() : undefined;
      const style = styleMatch ? styleMatch[1].trim() : undefined;

      // Extract sources
      const srcMatch = this.SRC_REGEX.exec(declaration);
      if (!srcMatch) continue;

      const sourceStr = srcMatch[1];
      const sources = this.extractSources(sourceStr);

      if (sources.length > 0) {
        fontFaces.push({
          fontFamily,
          sources,
          weight,
          style,
          rawDeclaration: match[0],
        });
      }
    }

    return fontFaces;
  }

  /**
   * Extract individual font sources from src property
   */
  private extractSources(srcStr: string): FontSource[] {
    const sources: FontSource[] = [];
    let match;

    // Reset regex lastIndex
    this.URL_REGEX.lastIndex = 0;

    while ((match = this.URL_REGEX.exec(srcStr)) !== null) {
      const url = match[1];
      let format = (match[2] || 'woff2').toLowerCase().replace(/['"]/g, '');

      // Normalize format names
      format = this.normalizeFormat(format);

      if (this.isSupportedFormat(format as FontFormat)) {
        sources.push({
          url,
          format: format as FontFormat,
        });
      }
    }

    return sources;
  }

  /**
   * Normalize font format names
   */
  private normalizeFormat(format: string): string {
    const normalized = format
      .toLowerCase()
      .replace(/^['"]|['"]$/g, '')
      .trim();

    const formatMap: Record<string, FontFormat> = {
      woff: 'woff',
      woff2: 'woff2',
      truetype: 'ttf',
      opentype: 'otf',
      'embedded-opentype': 'eot',
      ttf: 'ttf',
      otf: 'otf',
      eot: 'eot',
    };

    return formatMap[normalized] || 'woff2';
  }

  /**
   * Check if format is supported
   */
  private isSupportedFormat(format: FontFormat): boolean {
    const supported: FontFormat[] = ['woff', 'woff2', 'ttf', 'otf', 'eot'];
    return supported.includes(format);
  }

  /**
   * Resolve URL relative to base URL
   */
  private resolveUrl(url: string, baseUrl: string): string | null {
    try {
      // Skip data URLs if configured
      if (url.startsWith('data:')) {
        if (this.options.skipDataUrls) return null;
        return url;
      }

      // Skip javascript: and mailto:
      if (url.startsWith('javascript:') || url.startsWith('mailto:')) {
        return null;
      }

      // Resolve relative URLs
      const resolved = new URL(url, baseUrl).href;
      return resolved;
    } catch (error) {
      this.errors.push({
        url,
        error: `Invalid URL: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      return null;
    }
  }

  /**
   * Download a font file
   */
  private async downloadFont(
    url: string,
    format: FontFormat,
    fontFamily: string,
    saveDir: string
  ): Promise<ProcessedFont | null> {
    try {
      // Resolve URL
      const resolvedUrl = this.resolveUrl(url, this.options.baseUrl);
      if (!resolvedUrl) return null;

      // Check if already downloaded
      const cacheKey = this.createCacheKey(resolvedUrl, format);
      if (this.fontMap.has(cacheKey)) {
        return this.fontMap.get(cacheKey) || null;
      }

      // Create directory if needed
      await mkdir(saveDir, { recursive: true });

      // Generate local filename
      const fileName = this.generateFileName(fontFamily, format);
      const localPath = join(saveDir, fileName);

      // Download file with timeout using AbortController
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.options.timeout || 30000);

      const response = await fetch(resolvedUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          ...this.options.headers,
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Stream to file
      if (!response.body) {
        throw new Error('No response body');
      }

      await pipelineAsync(response.body as any, createWriteStream(localPath));

      // Verify download if enabled
      if (this.options.verifyDownloads) {
        const stats = await this.verifyFile(localPath, format);
        if (!stats) {
          throw new Error('File verification failed');
        }
      }

      // Read file to get size and hash
      const fileBuffer = await readFile(localPath);
      const size = fileBuffer.length;
      const hash = this.hashFile(fileBuffer);

      const processed: ProcessedFont = {
        fontFamily,
        originalUrl: resolvedUrl,
        localPath,
        format,
        size,
        hash,
      };

      // Cache result
      this.fontMap.set(cacheKey, processed);
      this.cssUrlMap.set(resolvedUrl, `url('${fileName}')`);

      return processed;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      this.errors.push({
        url,
        error: errorMsg,
      });
      return null;
    }
  }

  /**
   * Create cache key for downloaded font
   */
  private createCacheKey(url: string, format: FontFormat): string {
    const hash = createHash('sha256').update(url).digest('hex').substring(0, 8);
    return `${hash}_${format}`;
  }

  /**
   * Generate local filename for font
   */
  private generateFileName(fontFamily: string, format: FontFormat): string {
    // Sanitize font family name
    const sanitized = fontFamily
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const timestamp = Date.now();
    const ext = format;

    return `${sanitized}_${timestamp}.${ext}`;
  }

  /**
   * Verify file is valid font file
   */
  private async verifyFile(filePath: string, format: FontFormat): Promise<boolean> {
    try {
      const buffer = await readFile(filePath);

      if (buffer.length === 0) {
        return false;
      }

      // Check magic bytes for font formats
      const magicBytes = buffer.slice(0, 4);

      switch (format) {
        case 'woff':
          // WOFF signature: "wOFF"
          return (
            magicBytes[0] === 0x77 &&
            magicBytes[1] === 0x4f &&
            magicBytes[2] === 0x46 &&
            magicBytes[3] === 0x46
          );

        case 'woff2':
          // WOFF2 signature: "wOF2"
          return (
            magicBytes[0] === 0x77 &&
            magicBytes[1] === 0x4f &&
            magicBytes[2] === 0x46 &&
            magicBytes[3] === 0x32
          );

        case 'ttf':
        case 'otf':
          // TTF/OTF signatures
          // TTF: 0x00010000 or 'true'
          // OTF: 'OTTO'
          return (
            (magicBytes[0] === 0x00 && magicBytes[1] === 0x01) ||
            (magicBytes[0] === 0x4f &&
              magicBytes[1] === 0x54 &&
              magicBytes[2] === 0x54 &&
              magicBytes[3] === 0x4f) ||
            (magicBytes[0] === 0x74 &&
              magicBytes[1] === 0x72 &&
              magicBytes[2] === 0x75 &&
              magicBytes[3] === 0x65)
          );

        case 'eot':
          // EOT: starts with 0x4C, 0x50
          return magicBytes[0] === 0x4c && magicBytes[1] === 0x50;

        default:
          return true;
      }
    } catch (error) {
      return false;
    }
  }

  /**
   * Hash file content
   */
  private hashFile(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex').substring(0, 16);
  }

  /**
   * Process downloaded fonts with concurrency control
   */
  private async processFontsWithConcurrency(
    fontFaces: FontFaceDeclaration[]
  ): Promise<ProcessedFont[]> {
    const processed: ProcessedFont[] = [];
    const fontQueue: Array<{
      url: string;
      format: FontFormat;
      fontFamily: string;
    }> = [];

    // Build queue
    for (const fontFace of fontFaces) {
      const fontDir = join(this.options.saveDir, 'fonts');

      for (const source of fontFace.sources) {
        fontQueue.push({
          url: source.url,
          format: source.format,
          fontFamily: fontFace.fontFamily,
        });
      }
    }

    // Process with concurrency control
    for (let i = 0; i < fontQueue.length; i += this.options.maxConcurrency) {
      const batch = fontQueue.slice(i, i + this.options.maxConcurrency);
      const fontDir = join(this.options.saveDir, 'fonts');

      const results = await Promise.all(
        batch.map((item) => this.downloadFont(item.url, item.format, item.fontFamily, fontDir))
      );

      results.forEach((result) => {
        if (result) {
          processed.push(result);
        }
      });
    }

    return processed;
  }

  /**
   * Update CSS with local font paths
   */
  private updateCssWithLocalPaths(processedFonts: ProcessedFont[]): string {
    let updatedCss = this.options.cssContent;

    // Create URL mapping
    for (const font of processedFonts) {
      const oldUrl = font.originalUrl;
      const newUrl = `url('fonts/${basename(font.localPath)}')`;

      // Replace in CSS - handle various quote styles
      const patterns = [
        new RegExp(`url\\(['"]?${this.escapeRegex(oldUrl)}['"]?\\)`, 'g'),
        new RegExp(`url\\(['"]${this.escapeRegex(oldUrl)}['"]\\)`, 'g'),
        new RegExp(`url\\(${this.escapeRegex(oldUrl)}\\)`, 'g'),
      ];

      for (const pattern of patterns) {
        updatedCss = updatedCss.replace(pattern, newUrl);
      }
    }

    return updatedCss;
  }

  /**
   * Escape regex special characters
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Main processing method
   */
  async process(): Promise<FontProcessorResult> {
    try {
      // Extract @font-face declarations
      const fontFaces = this.extractFontFaces();

      if (fontFaces.length === 0) {
        return {
          success: true,
          processedFonts: [],
          updatedCss: this.options.cssContent,
          errors: [],
          statistics: {
            totalFonts: 0,
            processedFonts: 0,
            failedFonts: 0,
            totalSize: 0,
          },
        };
      }

      // Download fonts with concurrency control
      const processedFonts = await this.processFontsWithConcurrency(fontFaces);

      // Update CSS with local paths
      const updatedCss = this.updateCssWithLocalPaths(processedFonts);

      // Calculate statistics
      const totalSize = processedFonts.reduce((sum, font) => sum + font.size, 0);

      return {
        success: this.errors.length === 0,
        processedFonts,
        updatedCss,
        errors: this.errors,
        statistics: {
          totalFonts: fontFaces.reduce((sum, f) => sum + f.sources.length, 0),
          processedFonts: processedFonts.length,
          failedFonts: this.errors.length,
          totalSize,
        },
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      return {
        success: false,
        processedFonts: Array.from(this.fontMap.values()),
        updatedCss: this.options.cssContent,
        errors: [...this.errors, { url: 'unknown', error: errorMsg }],
        statistics: {
          totalFonts: 0,
          processedFonts: this.fontMap.size,
          failedFonts: this.errors.length + 1,
          totalSize: Array.from(this.fontMap.values()).reduce((sum, font) => sum + font.size, 0),
        },
      };
    }
  }
}

/**
 * Utility function - Process fonts from CSS string
 */
export async function processFonts(options: FontProcessorOptions): Promise<FontProcessorResult> {
  const processor = new FontProcessor(options);
  return processor.process();
}

/**
 * Utility function - Extract fonts without downloading
 */
export function extractFontFaces(cssContent: string): FontFaceDeclaration[] {
  const processor = new FontProcessor({
    cssContent,
    baseUrl: 'http://example.com',
    saveDir: '/tmp',
  });

  // Access private method through type casting
  return (processor as any).extractFontFaces();
}

/**
 * Utility function - Validate font file
 */
export async function validateFontFile(filePath: string, format: FontFormat): Promise<boolean> {
  const processor = new FontProcessor({
    cssContent: '',
    baseUrl: 'http://example.com',
    saveDir: '/tmp',
  });

  return (processor as any).verifyFile(filePath, format);
}
