/**
import { Download, Files, Hash, Images, Store, Video } from 'lucide-react';

 * NCO Web Downloader - Resource Downloader
 * Phase 1.3: Complete resource download system
 *
 * Features:
 * - Images (PNG, JPG, SVG, WebP, AVIF, GIF)
 * - Fonts (WOFF, WOFF2, TTF, EOT)
 * - Stylesheets (CSS, inline styles)
 * - Scripts (JS, inline scripts)
 * - Media (Video, Audio)
 * - Other files (JSON, XML, data files)
 * - Parallel downloads with progress tracking
 */

import { Page } from 'playwright';
import * as fs from 'fs-extra';
import * as path from 'path';
import axios from 'axios';
import { promisePool } from './promise-pool';

import { systemLogger } from '../logger';
export interface ResourceDownloadOptions {
  downloadDir: string;
  baseUrl: string;
  maxConcurrent?: number;
  timeout?: number;
  retries?: number;
  userAgent?: string;
  onProgress?: (progress: DownloadProgress) => void;
}

export interface DownloadProgress {
  total: number;
  completed: number;
  failed: number;
  current: string | null;
  percentage: number;
}

export interface ResourceItem {
  type: ResourceType;
  url: string;
  localPath: string;
  size?: number;
  status: 'pending' | 'downloading' | 'completed' | 'failed';
  error?: string;
}

export type ResourceType =
  | 'image'
  | 'font'
  | 'stylesheet'
  | 'script'
  | 'video'
  | 'audio'
  | 'json'
  | 'xml'
  | 'other';

export interface DownloadResult {
  success: boolean;
  totalResources: number;
  downloaded: number;
  failed: number;
  resources: ResourceItem[];
  errors: Array<{ url: string; error: string }>;
}

export class ResourceDownloader {
  private options: Required<ResourceDownloadOptions>;
  private resources: Map<string, ResourceItem> = new Map();
  private downloadedUrls: Set<string> = new Set();

  constructor(options: ResourceDownloadOptions) {
    this.options = {
      maxConcurrent: options.maxConcurrent || 10,
      timeout: options.timeout || 30000,
      retries: options.retries || 3,
      userAgent:
        options.userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      onProgress: options.onProgress || (() => {}),
      ...options,
    };
  }

  /**
   * Extract all resources from page
   */
  async extractResources(page: Page): Promise<ResourceItem[]> {
    const resources: ResourceItem[] = [];

    try {
      // Extract images
      const images = await this.extractImages(page);
      resources.push(...images);

      // Extract fonts
      const fonts = await this.extractFonts(page);
      resources.push(...fonts);

      // Extract stylesheets
      const stylesheets = await this.extractStylesheets(page);
      resources.push(...stylesheets);

      // Extract scripts
      const scripts = await this.extractScripts(page);
      resources.push(...scripts);

      // Extract media (video/audio)
      const media = await this.extractMedia(page);
      resources.push(...media);

      // Extract other resources (JSON, XML, etc.)
      const other = await this.extractOtherResources(page);
      resources.push(...other);

      // Store resources
      resources.forEach((resource) => {
        this.resources.set(resource.url, resource);
      });

      return resources;
    } catch (error) {
      systemLogger.error('[ResourceDownloader] Error extracting resources:', error);
      throw error;
    }
  }

  /**
   * Extract images from page with robust srcset parsing
   */
  private async extractImages(page: Page): Promise<ResourceItem[]> {
    return await page
      .evaluate(() => {
        const images: Array<{ url: string; type: 'image' }> = [];
        const seen = new Set<string>();

        /**
         * Parse srcset attribute according to HTML spec
         * Handles edge cases like URLs with special characters
         * @param srcset - The srcset attribute value
         * @returns Array of { url, descriptor } objects
         */
        function parseSrcset(srcset: string): Array<{ url: string; descriptor: string }> {
          const results: Array<{ url: string; descriptor: string }> = [];
          if (!srcset || !srcset.trim()) return results;

          // State machine for parsing
          let pos = 0;
          const len = srcset.length;

          while (pos < len) {
            // Skip leading whitespace and commas
            while (pos < len && /[\s,]/.test(srcset[pos])) pos++;
            if (pos >= len) break;

            // Find URL end - URL can contain anything except whitespace
            const urlStart = pos;
            let urlEnd = pos;

            // Handle data: URLs specially
            if (srcset.slice(pos, pos + 5) === 'data:') {
              // Find the end of data URL (can contain commas)
              let depth = 0;
              while (pos < len) {
                if (srcset[pos] === '(' || srcset[pos] === '[') depth++;
                else if (srcset[pos] === ')' || srcset[pos] === ']') depth--;
                else if (depth === 0 && /\s/.test(srcset[pos])) break;
                pos++;
              }
              urlEnd = pos;
            } else {
              // Regular URL - ends at whitespace or comma
              while (pos < len && !/[\s,]/.test(srcset[pos])) pos++;
              urlEnd = pos;
            }

            const url = srcset.slice(urlStart, urlEnd);
            if (!url) continue;

            // Skip whitespace after URL
            while (pos < len && /\s/.test(srcset[pos]) && srcset[pos] !== ',') pos++;

            // Get descriptor (optional)
            let descriptor = '';
            const descStart = pos;
            while (pos < len && srcset[pos] !== ',') pos++;
            descriptor = srcset.slice(descStart, pos).trim();

            results.push({ url, descriptor });
          }

          return results;
        }

        function addImage(url: string) {
          if (url && !seen.has(url) && !url.startsWith('data:')) {
            images.push({ url, type: 'image' });
            seen.add(url);
          }
        }

        // <img> tags
        document.querySelectorAll('img').forEach((img) => {
          // src and data-src
          const src = img.src || img.getAttribute('data-src');
          addImage(src || '');

          // srcset with robust parsing
          const srcset = img.getAttribute('srcset');
          if (srcset) {
            parseSrcset(srcset).forEach(({ url }) => addImage(url));
          }

          // data-srcset (lazy loading)
          const dataSrcset = img.getAttribute('data-srcset');
          if (dataSrcset) {
            parseSrcset(dataSrcset).forEach(({ url }) => addImage(url));
          }
        });

        // CSS background images
        document.querySelectorAll('*').forEach((el) => {
          const style = window.getComputedStyle(el);
          const bgImage = style.backgroundImage;
          if (bgImage && bgImage !== 'none') {
            const matches = bgImage.match(/url\(['"]?([^'"]+)['"]?\)/g);
            if (matches) {
              matches.forEach((match) => {
                const url = match.replace(/url\(['"]?([^'"]+)['"]?\)/, '$1');
                addImage(url);
              });
            }
          }
        });

        // <picture> tags with source elements
        document.querySelectorAll('picture source').forEach((source) => {
          const srcset = source.getAttribute('srcset');
          if (srcset) {
            parseSrcset(srcset).forEach(({ url }) => addImage(url));
          }
        });

        // SVG images
        document.querySelectorAll('svg image').forEach((img) => {
          const href = img.getAttribute('href') || img.getAttribute('xlink:href');
          addImage(href || '');
        });

        // Video poster images
        document.querySelectorAll('video[poster]').forEach((video) => {
          const poster = video.getAttribute('poster');
          addImage(poster || '');
        });

        return images;
      })
      .then((items) => items.map((item) => this.createResourceItem(item.url, item.type)));
  }

  /**
   * Extract fonts from page
   */
  private async extractFonts(page: Page): Promise<ResourceItem[]> {
    return await page
      .evaluate(() => {
        const fonts: Array<{ url: string; type: 'font' }> = [];
        const seen = new Set<string>();

        // Get all stylesheets
        Array.from(document.styleSheets).forEach((sheet) => {
          try {
            const rules = sheet.cssRules || sheet.rules;
            if (!rules) return;

            Array.from(rules).forEach((rule) => {
              if (rule instanceof CSSFontFaceRule) {
                const src = rule.style.getPropertyValue('src');
                if (src) {
                  const matches = src.match(/url\(['"]?([^'"]+)['"]?\)/g);
                  if (matches) {
                    matches.forEach((match) => {
                      const url = match.replace(/url\(['"]?([^'"]+)['"]?\)/, '$1');
                      if (url && !seen.has(url)) {
                        fonts.push({ url, type: 'font' });
                        seen.add(url);
                      }
                    });
                  }
                }
              }
            });
          } catch (e) {
            // Cross-origin stylesheets will throw
          }
        });

        return fonts;
      })
      .then((items) => items.map((item) => this.createResourceItem(item.url, item.type)));
  }

  /**
   * Extract stylesheets from page
   */
  private async extractStylesheets(page: Page): Promise<ResourceItem[]> {
    return await page
      .evaluate(() => {
        const stylesheets: Array<{ url: string; type: 'stylesheet' }> = [];
        const seen = new Set<string>();

        // <link rel="stylesheet">
        document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
          const href = (link as HTMLLinkElement).href;
          if (href && !seen.has(href)) {
            stylesheets.push({ url: href, type: 'stylesheet' });
            seen.add(href);
          }
        });

        // @import in <style> tags
        document.querySelectorAll('style').forEach((style) => {
          const content = style.textContent || '';
          const matches = content.match(/@import\s+(?:url\()?['"]?([^'")]+)['"]?\)?/g);
          if (matches) {
            matches.forEach((match) => {
              const url = match.replace(/@import\s+(?:url\()?['"]?([^'")]+)['"]?\)?/, '$1');
              if (url && !seen.has(url)) {
                stylesheets.push({ url, type: 'stylesheet' });
                seen.add(url);
              }
            });
          }
        });

        return stylesheets;
      })
      .then((items) => items.map((item) => this.createResourceItem(item.url, item.type)));
  }

  /**
   * Extract scripts from page
   */
  private async extractScripts(page: Page): Promise<ResourceItem[]> {
    return await page
      .evaluate(() => {
        const scripts: Array<{ url: string; type: 'script' }> = [];
        const seen = new Set<string>();

        // <script src="">
        document.querySelectorAll('script[src]').forEach((script) => {
          const src = (script as HTMLScriptElement).src;
          if (src && !seen.has(src)) {
            scripts.push({ url: src, type: 'script' });
            seen.add(src);
          }
        });

        return scripts;
      })
      .then((items) => items.map((item) => this.createResourceItem(item.url, item.type)));
  }

  /**
   * Extract media (video/audio) from page
   */
  private async extractMedia(page: Page): Promise<ResourceItem[]> {
    return await page
      .evaluate(() => {
        const media: Array<{ url: string; type: 'video' | 'audio' }> = [];
        const seen = new Set<string>();

        // <video> tags
        document.querySelectorAll('video').forEach((video) => {
          const src = video.src || video.getAttribute('data-src');
          if (src && !seen.has(src)) {
            media.push({ url: src, type: 'video' });
            seen.add(src);
          }

          // <source> tags inside video
          video.querySelectorAll('source').forEach((source) => {
            const src = source.src;
            if (src && !seen.has(src)) {
              media.push({ url: src, type: 'video' });
              seen.add(src);
            }
          });
        });

        // <audio> tags
        document.querySelectorAll('audio').forEach((audio) => {
          const src = audio.src || audio.getAttribute('data-src');
          if (src && !seen.has(src)) {
            media.push({ url: src, type: 'audio' });
            seen.add(src);
          }

          // <source> tags inside audio
          audio.querySelectorAll('source').forEach((source) => {
            const src = source.src;
            if (src && !seen.has(src)) {
              media.push({ url: src, type: 'audio' });
              seen.add(src);
            }
          });
        });

        return media;
      })
      .then((items) => items.map((item) => this.createResourceItem(item.url, item.type)));
  }

  /**
   * Extract other resources (JSON, XML, etc.)
   */
  private async extractOtherResources(page: Page): Promise<ResourceItem[]> {
    return await page
      .evaluate(() => {
        const resources: Array<{
          url: string;
          type: 'json' | 'xml' | 'other';
        }> = [];
        const seen = new Set<string>();

        // <link> tags with data files
        document.querySelectorAll('link[rel="preload"], link[rel="prefetch"]').forEach((link) => {
          const href = (link as HTMLLinkElement).href;
          const as = link.getAttribute('as');

          if (href && !seen.has(href)) {
            let type: 'json' | 'xml' | 'other' = 'other';

            if (href.endsWith('.json') || as === 'fetch') {
              type = 'json';
            } else if (href.endsWith('.xml')) {
              type = 'xml';
            }

            resources.push({ url: href, type });
            seen.add(href);
          }
        });

        // Data URLs in custom attributes
        document.querySelectorAll('[data-json], [data-config], [data-manifest]').forEach((el) => {
          ['data-json', 'data-config', 'data-manifest'].forEach((attr) => {
            const url = el.getAttribute(attr);
            if (url && !seen.has(url)) {
              resources.push({ url, type: 'json' });
              seen.add(url);
            }
          });
        });

        return resources;
      })
      .then((items) => items.map((item) => this.createResourceItem(item.url, item.type)));
  }

  /**
   * Resource type priority for download ordering
   * Lower number = higher priority (downloaded first)
   * Critical Path: CSS -> Fonts -> Images -> Scripts -> Media -> Other
   */
  private readonly RESOURCE_PRIORITY: Record<ResourceType, number> = {
    stylesheet: 0, // CSS first - blocks rendering
    font: 1, // Fonts second - affects text display
    image: 2, // Images third - visible content
    script: 3, // Scripts fourth - functionality
    video: 4, // Media later
    audio: 5,
    json: 6,
    xml: 7,
    other: 8,
  };

  /**
   * Sort resources by priority for optimal download order
   */
  private sortByPriority(resources: ResourceItem[]): ResourceItem[] {
    return [...resources].sort((a, b) => {
      const priorityA = this.RESOURCE_PRIORITY[a.type] ?? 99;
      const priorityB = this.RESOURCE_PRIORITY[b.type] ?? 99;
      return priorityA - priorityB;
    });
  }

  /**
   * Download all resources with priority ordering
   * CSS and fonts are downloaded first for optimal rendering
   */
  async downloadAll(resources?: ResourceItem[]): Promise<DownloadResult> {
    const itemsToDownload = resources || Array.from(this.resources.values());
    const errors: Array<{ url: string; error: string }> = [];

    // Sort by priority: CSS > Fonts > Images > Scripts > Media > Other
    const prioritizedItems = this.sortByPriority(itemsToDownload);

    let completed = 0;
    let failed = 0;

    const downloadTask = async (resource: ResourceItem) => {
      try {
        resource.status = 'downloading';
        this.updateProgress(prioritizedItems.length, completed, failed, resource.url);

        await this.downloadResource(resource);

        resource.status = 'completed';
        completed++;
        this.downloadedUrls.add(resource.url);
      } catch (error) {
        resource.status = 'failed';
        resource.error = error instanceof Error ? error.message : String(error);
        failed++;
        errors.push({
          url: resource.url,
          error: resource.error,
        });
      }

      this.updateProgress(prioritizedItems.length, completed, failed, null);
    };

    // Download in parallel with concurrency limit (priority order preserved)
    await promisePool(prioritizedItems, downloadTask, this.options.maxConcurrent);

    return {
      success: failed === 0,
      totalResources: prioritizedItems.length,
      downloaded: completed,
      failed,
      resources: prioritizedItems,
      errors,
    };
  }

  /**
   * Download single resource with streaming support for large files
   * Files > 10MB use streaming to reduce memory usage
   */
  private async downloadResource(resource: ResourceItem): Promise<void> {
    const absoluteUrl = this.resolveUrl(resource.url);
    const localPath = path.join(this.options.downloadDir, resource.localPath);

    // Ensure directory exists
    await fs.ensureDir(path.dirname(localPath));

    // Download with retries
    let lastError: Error | null = null;
    const STREAM_THRESHOLD = 10 * 1024 * 1024; // 10MB

    for (let attempt = 0; attempt < this.options.retries; attempt++) {
      try {
        // First, check content-length with HEAD request for large file detection
        let useStreaming = false;
        try {
          const headResponse = await axios.head(absoluteUrl, {
            timeout: 5000,
            headers: { 'User-Agent': this.options.userAgent },
          });
          const contentLength = parseInt(headResponse.headers['content-length'] || '0', 10);
          useStreaming = contentLength > STREAM_THRESHOLD;
        } catch {
          // HEAD request failed, proceed with normal download
        }

        if (useStreaming) {
          // Streaming download for large files
          await this.downloadWithStreaming(absoluteUrl, localPath, resource);
        } else {
          // Normal download for small files
          const response = await axios.get(absoluteUrl, {
            responseType: 'arraybuffer',
            timeout: this.options.timeout,
            headers: {
              'User-Agent': this.options.userAgent,
            },
            maxRedirects: 5,
          });

          await fs.writeFile(localPath, response.data);
          resource.size = response.data.length;
        }
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < this.options.retries - 1) {
          // Wait before retry (exponential backoff)
          await new Promise((resolve) => setTimeout(resolve, Math.pow(2, attempt) * 1000));
        }
      }
    }

    throw lastError || new Error('Download failed');
  }

  /**
   * Streaming download for large files (10MB+)
   * Writes directly to disk without loading entire file into memory
   */
  private async downloadWithStreaming(
    url: string,
    localPath: string,
    resource: ResourceItem
  ): Promise<void> {
    const response = await axios.get(url, {
      responseType: 'stream',
      timeout: this.options.timeout,
      headers: {
        'User-Agent': this.options.userAgent,
      },
      maxRedirects: 5,
    });

    const writer = fs.createWriteStream(localPath);
    let downloadedBytes = 0;

    return new Promise((resolve, reject) => {
      response.data.on('data', (chunk: Buffer) => {
        downloadedBytes += chunk.length;
      });

      response.data.on('error', (err: Error) => {
        writer.close();
        reject(err);
      });

      writer.on('error', (err: Error) => {
        reject(err);
      });

      writer.on('finish', () => {
        resource.size = downloadedBytes;
        resolve();
      });

      response.data.pipe(writer);
    });
  }

  /**
   * Create resource item from URL
   */
  private createResourceItem(url: string, type: ResourceType): ResourceItem {
    const localPath = this.urlToLocalPath(url, type);

    return {
      type,
      url,
      localPath,
      status: 'pending',
    };
  }

  /**
   * Convert URL to local file path
   */
  private urlToLocalPath(url: string, type: ResourceType): string {
    try {
      const urlObj = new URL(url, this.options.baseUrl);
      let pathname = urlObj.pathname;

      // Remove leading slash
      if (pathname.startsWith('/')) {
        pathname = pathname.slice(1);
      }

      // If no extension, add appropriate one
      if (!path.extname(pathname)) {
        const extensions: Record<ResourceType, string> = {
          image: '.png',
          font: '.woff2',
          stylesheet: '.css',
          script: '.js',
          video: '.mp4',
          audio: '.mp3',
          json: '.json',
          xml: '.xml',
          other: '.dat',
        };
        pathname += extensions[type];
      }

      // Organize by type
      const typeDir = this.getTypeDirectory(type);
      return path.join(typeDir, pathname);
    } catch (error) {
      // Fallback: use hash of URL
      const hash = this.hashUrl(url);
      const ext = this.getExtensionForType(type);
      const typeDir = this.getTypeDirectory(type);
      return path.join(typeDir, `${hash}${ext}`);
    }
  }

  /**
   * Get directory for resource type
   */
  private getTypeDirectory(type: ResourceType): string {
    const dirs: Record<ResourceType, string> = {
      image: 'images',
      font: 'fonts',
      stylesheet: 'css',
      script: 'js',
      video: 'videos',
      audio: 'audio',
      json: 'data',
      xml: 'data',
      other: 'other',
    };
    return dirs[type];
  }

  /**
   * Get file extension for resource type
   */
  private getExtensionForType(type: ResourceType): string {
    const extensions: Record<ResourceType, string> = {
      image: '.png',
      font: '.woff2',
      stylesheet: '.css',
      script: '.js',
      video: '.mp4',
      audio: '.mp3',
      json: '.json',
      xml: '.xml',
      other: '.dat',
    };
    return extensions[type];
  }

  /**
   * Hash URL for filename
   */
  private hashUrl(url: string): string {
    let hash = 0;
    for (let i = 0; i < url.length; i++) {
      const char = url.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Resolve relative URL to absolute
   */
  private resolveUrl(url: string): string {
    try {
      return new URL(url, this.options.baseUrl).href;
    } catch {
      return url;
    }
  }

  /**
   * Update progress callback
   */
  private updateProgress(
    total: number,
    completed: number,
    failed: number,
    current: string | null
  ): void {
    const percentage = total > 0 ? Math.round(((completed + failed) / total) * 100) : 0;

    this.options.onProgress({
      total,
      completed,
      failed,
      current,
      percentage,
    });
  }

  /**
   * Get download statistics
   */
  getStats() {
    const resources = Array.from(this.resources.values());

    return {
      total: resources.length,
      byType: resources.reduce(
        (acc, r) => {
          acc[r.type] = (acc[r.type] || 0) + 1;
          return acc;
        },
        {} as Record<ResourceType, number>
      ),
      byStatus: resources.reduce(
        (acc, r) => {
          acc[r.status] = (acc[r.status] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      ),
      totalSize: resources.reduce((sum, r) => sum + (r.size || 0), 0),
    };
  }

  /**
   * Clear downloaded resources
   */
  clear(): void {
    this.resources.clear();
    this.downloadedUrls.clear();
  }
}

/**
 * Convenience function to download all resources from a page
 */
export async function downloadPageResources(
  page: Page,
  options: ResourceDownloadOptions
): Promise<DownloadResult> {
  const downloader = new ResourceDownloader(options);

  // Extract resources
  const resources = await downloader.extractResources(page);

  systemLogger.info(`[ResourceDownloader] Found ${resources.length} resources`);

  // Download all
  const result = await downloader.downloadAll(resources);

  systemLogger.info(
    `[ResourceDownloader] Downloaded ${result.downloaded}/${result.totalResources} resources`
  );

  if (result.failed > 0) {
    systemLogger.warn(`[ResourceDownloader] Failed to download ${result.failed} resources`);
    result.errors.forEach(({ url, error }) => {
      systemLogger.warn(`  - ${url}: ${error}`);
    });
  }

  return result;
}
