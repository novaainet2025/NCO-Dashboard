/**
import { Check, Factory, Import, Index, Replace, Store } from 'lucide-react';

 * URL Mapper System
 * Tracks and maps original CDN URLs to local file paths with efficient lookup
 *
 * Features:
 * - Bidirectional mapping (URL -> local path and vice versa)
 * - Efficient in-memory indexing with O(1) lookup
 * - Deduplication with URL normalization
 * - Support for JS, CSS, and HTML processing
 * - Persistence to JSON format
 * - Pattern-based URL matching and replacement
 * - Batch operations with progress tracking
 */

import type { DownloadedResource, ResourceType } from './types';

/**
 * Represents a single URL-to-path mapping entry
 */
export interface URLMapping {
  id: string;
  originalUrl: string;
  localPath: string;
  resourceType: ResourceType;
  hash: string;
  domain: string;
  path: string;
  normalizedUrl: string;
  createdAt: Date;
  updatedAt: Date;
  referenceCount: number;
}

/**
 * Statistics for mapping operations
 */
export interface MapperStats {
  totalMappings: number;
  jsReplacements: number;
  cssReplacements: number;
  htmlReplacements: number;
  totalReplacements: number;
  successfulReplacements: number;
  failedReplacements: number;
  processingTimeMs: number;
  averageLookupTimeMs: number;
}

/**
 * Result of a replacement operation
 */
export interface ReplacementResult {
  success: boolean;
  originalContent: string;
  replacedContent: string;
  replacements: Array<{
    originalUrl: string;
    localPath: string;
    count: number;
  }>;
  errors: Array<{
    url: string;
    error: string;
  }>;
}

/**
 * Batch processing result
 */
export interface BatchProcessingResult {
  totalFiles: number;
  processedFiles: number;
  failedFiles: number;
  stats: MapperStats;
  errors: Array<{
    file: string;
    error: string;
  }>;
}

/**
 * Main URL Mapper Class
 * Handles efficient tracking and lookup of CDN URL to local path mappings
 */
export class UrlMapper {
  private mappings: Map<string, URLMapping> = new Map();
  private urlIndex: Map<string, string> = new Map(); // normalized URL -> ID
  private pathIndex: Map<string, string> = new Map(); // local path -> ID
  private domainIndex: Map<string, Set<string>> = new Map(); // domain -> IDs
  private typeIndex: Map<ResourceType, Set<string>> = new Map(); // type -> IDs
  private performanceMetrics: {
    lookupTimes: number[];
    replacementTimes: number[];
  } = {
    lookupTimes: [],
    replacementTimes: [],
  };

  constructor() {
    // Initialize type index
    const types: ResourceType[] = ['html', 'css', 'js', 'image', 'font', 'video', 'audio', 'other'];
    types.forEach((type) => this.typeIndex.set(type, new Set()));
  }

  /**
   * Add a single mapping
   */
  addMapping(originalUrl: string, localPath: string, resourceType: ResourceType): URLMapping {
    const normalized = this.normalizeUrl(originalUrl);
    const domain = this.extractDomain(originalUrl);
    const hash = this.generateHash(originalUrl);
    const id = crypto.randomUUID();

    // Check for duplicates (deduplication)
    const existingId = this.urlIndex.get(normalized);
    if (existingId) {
      const existing = this.mappings.get(existingId)!;
      existing.referenceCount++;
      existing.updatedAt = new Date();
      return existing;
    }

    const mapping: URLMapping = {
      id,
      originalUrl,
      localPath,
      resourceType,
      hash,
      domain,
      path: this.extractPath(originalUrl),
      normalizedUrl: normalized,
      createdAt: new Date(),
      updatedAt: new Date(),
      referenceCount: 1,
    };

    // Store in primary mapping
    this.mappings.set(id, mapping);

    // Index by normalized URL
    this.urlIndex.set(normalized, id);

    // Index by local path
    this.pathIndex.set(localPath, id);

    // Index by domain
    if (!this.domainIndex.has(domain)) {
      this.domainIndex.set(domain, new Set());
    }
    this.domainIndex.get(domain)!.add(id);

    // Index by type
    this.typeIndex.get(resourceType)!.add(id);

    return mapping;
  }

  /**
   * Add multiple mappings (batch operation)
   */
  addMappingsBatch(resources: DownloadedResource[]): URLMapping[] {
    return resources.map((resource) =>
      this.addMapping(resource.originalUrl, resource.localPath, resource.type)
    );
  }

  /**
   * Look up local path by original URL - O(1) operation
   */
  lookupPath(originalUrl: string): string | null {
    const startTime = performance.now();
    const normalized = this.normalizeUrl(originalUrl);
    const id = this.urlIndex.get(normalized);

    const endTime = performance.now();
    this.performanceMetrics.lookupTimes.push(endTime - startTime);

    if (!id) return null;
    return this.mappings.get(id)?.localPath || null;
  }

  /**
   * Look up original URL by local path - O(1) operation
   */
  lookupUrl(localPath: string): string | null {
    const id = this.pathIndex.get(localPath);
    if (!id) return null;
    return this.mappings.get(id)?.originalUrl || null;
  }

  /**
   * Get full mapping details
   */
  getMapping(originalUrl: string): URLMapping | null {
    const normalized = this.normalizeUrl(originalUrl);
    const id = this.urlIndex.get(normalized);
    if (!id) return null;
    return this.mappings.get(id) || null;
  }

  /**
   * Get all mappings for a specific domain
   */
  getMappingsByDomain(domain: string): URLMapping[] {
    const ids = this.domainIndex.get(domain) || new Set();
    return Array.from(ids).map((id) => this.mappings.get(id)!);
  }

  /**
   * Get all mappings for a specific resource type
   */
  getMappingsByType(type: ResourceType): URLMapping[] {
    const ids = this.typeIndex.get(type) || new Set();
    return Array.from(ids).map((id) => this.mappings.get(id)!);
  }

  /**
   * Check if a URL is mapped
   */
  hasMapping(originalUrl: string): boolean {
    const normalized = this.normalizeUrl(originalUrl);
    return this.urlIndex.has(normalized);
  }

  /**
   * Get all mappings
   */
  getAllMappings(): URLMapping[] {
    return Array.from(this.mappings.values());
  }

  /**
   * Remove a mapping
   */
  removeMapping(originalUrl: string): boolean {
    const normalized = this.normalizeUrl(originalUrl);
    const id = this.urlIndex.get(normalized);

    if (!id) return false;

    const mapping = this.mappings.get(id);
    if (!mapping) return false;

    // Remove from all indices
    this.mappings.delete(id);
    this.urlIndex.delete(normalized);
    this.pathIndex.delete(mapping.localPath);
    this.domainIndex.get(mapping.domain)?.delete(id);
    this.typeIndex.get(mapping.resourceType)?.delete(id);

    return true;
  }

  /**
   * Clear all mappings
   */
  clear(): void {
    this.mappings.clear();
    this.urlIndex.clear();
    this.pathIndex.clear();
    this.domainIndex.forEach((set) => set.clear());
    this.typeIndex.forEach((set) => set.clear());
    this.performanceMetrics = { lookupTimes: [], replacementTimes: [] };
  }

  // ===== JS Processing =====

  /**
   * Replace URLs in JavaScript code
   * Handles import statements, fetch calls, script src attributes, etc.
   */
  processJavaScript(jsContent: string): ReplacementResult {
    const startTime = performance.now();
    const replacements: Array<{
      originalUrl: string;
      localPath: string;
      count: number;
    }> = [];
    const errors: Array<{ url: string; error: string }> = [];
    let replacedContent = jsContent;

    // Pattern 1: import statements
    // import 'https://cdn.example.com/lib.js'
    // import module from 'https://cdn.example.com/lib.js'
    const importPattern =
      /import\s+(?:(?:\{[^}]*\}|\*\s+as\s+\w+|\w+)\s+from\s+)?['"`]([^'"`]+)['"`]/g;
    replacedContent = this.replaceMatches(replacedContent, importPattern, replacements, errors);

    // Pattern 2: dynamic imports
    // import('https://cdn.example.com/lib.js')
    const dynamicImportPattern = /import\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g;
    replacedContent = this.replaceMatches(
      replacedContent,
      dynamicImportPattern,
      replacements,
      errors
    );

    // Pattern 3: fetch calls
    // fetch('https://cdn.example.com/api/data.json')
    const fetchPattern = /fetch\s*\(\s*['"`]([^'"`]+)['"`]/g;
    replacedContent = this.replaceMatches(replacedContent, fetchPattern, replacements, errors);

    // Pattern 4: script src in string
    // Creating script tags dynamically
    const scriptSrcPattern = /\bsrc\s*:\s*['"`]([^'"`]+)['"`]|src\s*=\s*['"`]([^'"`]+)['"`]/g;
    replacedContent = this.replaceMatches(
      replacedContent,
      scriptSrcPattern,
      replacements,
      errors,
      true
    );

    // Pattern 5: XMLHttpRequest/axios/fetch with URL
    // .get('https://cdn.example.com/api')
    // .post('https://cdn.example.com/api')
    const httpMethodPattern = /\.(get|post|put|delete|patch|head)\s*\(\s*['"`]([^'"`]+)['"`]/gi;
    replacedContent = this.replaceMatches(
      replacedContent,
      httpMethodPattern,
      replacements,
      errors,
      true
    );

    const endTime = performance.now();
    this.performanceMetrics.replacementTimes.push(endTime - startTime);

    return {
      success: errors.length === 0,
      originalContent: jsContent,
      replacedContent,
      replacements,
      errors,
    };
  }

  // ===== CSS Processing =====

  /**
   * Replace URLs in CSS code
   * Handles url() properties, @import, @font-face, etc.
   */
  processCSS(cssContent: string): ReplacementResult {
    const startTime = performance.now();
    const replacements: Array<{
      originalUrl: string;
      localPath: string;
      count: number;
    }> = [];
    const errors: Array<{ url: string; error: string }> = [];
    let replacedContent = cssContent;

    // Pattern 1: url() in any property
    // background: url('https://...')
    // background-image: url("https://...")
    // mask-image: url(https://...)
    const urlPattern = /url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi;
    replacedContent = this.replaceMatches(replacedContent, urlPattern, replacements, errors);

    // Pattern 2: @import statements
    // @import url('https://...');
    // @import "https://...";
    const importPattern = /@import\s+(?:url\(\s*)?['"]?([^'")\s]+)['"]?\)?;?/gi;
    replacedContent = this.replaceMatches(replacedContent, importPattern, replacements, errors);

    // Pattern 3: src in @font-face
    // src: url('https://...') format('woff2')
    const fontFacePattern = /src\s*:\s*url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi;
    replacedContent = this.replaceMatches(replacedContent, fontFacePattern, replacements, errors);

    const endTime = performance.now();
    this.performanceMetrics.replacementTimes.push(endTime - startTime);

    return {
      success: errors.length === 0,
      originalContent: cssContent,
      replacedContent,
      replacements,
      errors,
    };
  }

  // ===== HTML Processing =====

  /**
   * Replace URLs in HTML code
   * Handles src, href, data, poster, srcset attributes
   */
  processHTML(htmlContent: string): ReplacementResult {
    const startTime = performance.now();
    const replacements: Array<{
      originalUrl: string;
      localPath: string;
      count: number;
    }> = [];
    const errors: Array<{ url: string; error: string }> = [];
    let replacedContent = htmlContent;

    // Pattern 1: href attributes
    // <a href="...">
    // <link href="...">
    const hrefPattern = /href\s*=\s*['"`]([^'"`]+)['"`]/gi;
    replacedContent = this.replaceMatches(replacedContent, hrefPattern, replacements, errors);

    // Pattern 2: src attributes
    // <img src="...">
    // <script src="...">
    // <iframe src="...">
    // <video src="...">
    // <audio src="...">
    // <source src="...">
    const srcPattern = /src\s*=\s*['"`]([^'"`]+)['"`]/gi;
    replacedContent = this.replaceMatches(replacedContent, srcPattern, replacements, errors);

    // Pattern 3: srcset attributes
    // <img srcset="image1.jpg 1x, image2.jpg 2x">
    const srcsetPattern = /srcset\s*=\s*['"`]([^'"`]+)['"`]/gi;
    replacedContent = this.replaceSrcset(replacedContent, srcsetPattern, replacements, errors);

    // Pattern 4: data attributes
    // <div data-src="...">
    // <img data-lazy="...">
    const dataPattern = /data-[\w-]+\s*=\s*['"`]([^'"`]+)['"`]/gi;
    replacedContent = this.replaceMatches(replacedContent, dataPattern, replacements, errors);

    // Pattern 5: poster attribute (video)
    // <video poster="...">
    const posterPattern = /poster\s*=\s*['"`]([^'"`]+)['"`]/gi;
    replacedContent = this.replaceMatches(replacedContent, posterPattern, replacements, errors);

    // Pattern 6: Inline styles with url()
    const stylePattern = /style\s*=\s*['"`]([^'"`]*url\([^)]*\)[^'"`]*)['"`]/gi;
    replacedContent = htmlContent.replace(stylePattern, (match, styleContent) => {
      const processed = this.processCSS(styleContent);
      if (processed.replacements.length > 0) {
        replacements.push(...processed.replacements);
      }
      if (processed.errors.length > 0) {
        errors.push(...processed.errors);
      }
      return match.replace(styleContent, processed.replacedContent);
    });

    const endTime = performance.now();
    this.performanceMetrics.replacementTimes.push(endTime - startTime);

    return {
      success: errors.length === 0,
      originalContent: htmlContent,
      replacedContent,
      replacements,
      errors,
    };
  }

  // ===== Batch Operations =====

  /**
   * Process multiple files of different types
   */
  async processBatch(
    files: Array<{
      type: 'js' | 'css' | 'html';
      content: string;
      filePath?: string;
    }>,
    onProgress?: (processed: number, total: number) => void
  ): Promise<BatchProcessingResult> {
    const startTime = performance.now();
    const results = files.map((file, index) => {
      onProgress?.(index, files.length);

      try {
        if (file.type === 'js') {
          return this.processJavaScript(file.content);
        } else if (file.type === 'css') {
          return this.processCSS(file.content);
        } else if (file.type === 'html') {
          return this.processHTML(file.content);
        }
        // Handle undefined case
        return {
          success: false,
          originalContent: file.content,
          replacedContent: file.content,
          replacements: [],
          errors: [
            {
              url: file.filePath || 'unknown',
              error: 'Unknown file type',
            },
          ],
        };
      } catch (error) {
        return {
          success: false,
          originalContent: file.content,
          replacedContent: file.content,
          replacements: [],
          errors: [
            {
              url: file.filePath || 'unknown',
              error: error instanceof Error ? error.message : String(error),
            },
          ],
        };
      }
    });

    onProgress?.(files.length, files.length);

    // Calculate statistics
    const stats = this.calculateStats(results);
    const endTime = performance.now();

    return {
      totalFiles: files.length,
      processedFiles: results.filter((r) => r && r.success).length,
      failedFiles: results.filter((r) => r && !r.success).length,
      stats: {
        ...stats,
        processingTimeMs: endTime - startTime,
      },
      errors: results
        .filter((r) => r && r.errors)
        .flatMap((r) => r.errors)
        .map((e) => ({ file: e.url, error: e.error })),
    };
  }

  // ===== Serialization =====

  /**
   * Export mappings to JSON format
   */
  toJSON(): {
    mappings: Array<
      Omit<URLMapping, 'createdAt' | 'updatedAt'> & {
        createdAt: string;
        updatedAt: string;
      }
    >;
    indexes: {
      urlIndex: Record<string, string>;
      pathIndex: Record<string, string>;
      domainIndex: Record<string, string[]>;
      typeIndex: Partial<Record<ResourceType, string[]>>;
    };
    timestamp: string;
  } {
    return {
      mappings: Array.from(this.mappings.values()).map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
        updatedAt: m.updatedAt.toISOString(),
      })),
      indexes: {
        urlIndex: Object.fromEntries(this.urlIndex),
        pathIndex: Object.fromEntries(this.pathIndex),
        domainIndex: Object.fromEntries(
          Array.from(this.domainIndex).map(([k, v]) => [k, Array.from(v)])
        ),
        typeIndex: Object.fromEntries(
          Array.from(this.typeIndex).map(([k, v]) => [k, Array.from(v)])
        ) as Partial<Record<ResourceType, string[]>>,
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Import mappings from JSON format
   */
  fromJSON(data: ReturnType<UrlMapper['toJSON']>): void {
    this.clear();

    data.mappings.forEach((m) => {
      const mapping: URLMapping = {
        ...m,
        createdAt: new Date(m.createdAt),
        updatedAt: new Date(m.updatedAt),
      };

      this.mappings.set(m.id, mapping);
      this.urlIndex.set(m.normalizedUrl, m.id);
      this.pathIndex.set(m.localPath, m.id);

      if (!this.domainIndex.has(m.domain)) {
        this.domainIndex.set(m.domain, new Set());
      }
      this.domainIndex.get(m.domain)!.add(m.id);
      this.typeIndex.get(m.resourceType)!.add(m.id);
    });
  }

  // ===== Statistics & Reporting =====

  /**
   * Get current mapper statistics
   */
  getStats(): MapperStats {
    const allMappings = this.getAllMappings();

    const stats: MapperStats = {
      totalMappings: this.mappings.size,
      jsReplacements: this.typeIndex.get('js')?.size || 0,
      cssReplacements: this.typeIndex.get('css')?.size || 0,
      htmlReplacements: this.typeIndex.get('html')?.size || 0,
      totalReplacements: allMappings.length,
      successfulReplacements: allMappings.filter((m) => m.localPath).length,
      failedReplacements: allMappings.filter((m) => !m.localPath).length,
      processingTimeMs: 0,
      averageLookupTimeMs: this.getAverageLookupTime(),
    };

    return stats;
  }

  /**
   * Generate a detailed report
   */
  generateReport(): string {
    const stats = this.getStats();
    const allMappings = this.getAllMappings();

    let report = '# URL Mapper Report\n\n';

    report += '## Summary\n';
    report += `- Total Mappings: ${stats.totalMappings}\n`;
    report += `- JS Replacements: ${stats.jsReplacements}\n`;
    report += `- CSS Replacements: ${stats.cssReplacements}\n`;
    report += `- HTML Replacements: ${stats.htmlReplacements}\n`;
    report += `- Average Lookup Time: ${stats.averageLookupTimeMs.toFixed(3)}ms\n\n`;

    report += '## Mappings by Domain\n';
    const domainStats = new Map<string, number>();
    allMappings.forEach((m) => {
      domainStats.set(m.domain, (domainStats.get(m.domain) || 0) + 1);
    });

    Array.from(domainStats.entries())
      .sort((a, b) => b[1] - a[1])
      .forEach(([domain, count]) => {
        report += `- ${domain}: ${count} mappings\n`;
      });

    report += '\n## Mappings by Type\n';
    Array.from(this.typeIndex.entries())
      .sort((a, b) => b[1].size - a[1].size)
      .forEach(([type, ids]) => {
        if (ids.size > 0) {
          report += `- ${type}: ${ids.size} mappings\n`;
        }
      });

    return report;
  }

  // ===== Relative Path Generation (Python 다운로더 이식) =====

  /**
   * 두 파일 간의 상대 경로 계산
   * Python link_converter.py의 get_relative_path 이식
   *
   * @param fromFile - 소스 파일 경로 (예: /downloads/site/blog/post.html)
   * @param toPath - 대상 경로 (예: /downloads/site/images/photo.jpg)
   * @returns 상대 경로 (예: ../images/photo.jpg)
   */
  generateRelativePath(fromFile: string, toPath: string): string {
    // 외부 URL은 그대로 유지
    if (this.isExternalUrl(toPath)) {
      return toPath;
    }

    // 데이터 URI는 그대로 유지
    if (toPath.startsWith('data:')) {
      return toPath;
    }

    // 앵커 링크는 그대로 유지
    if (toPath.startsWith('#')) {
      return toPath;
    }

    // 이미 상대 경로인 경우
    if (toPath.startsWith('./') || toPath.startsWith('../')) {
      return toPath;
    }

    // 경로 정규화
    const normalizedFrom = fromFile.replace(/\\/g, '/');
    const normalizedTo = toPath.replace(/\\/g, '/').replace(/^\//, '');

    // fromFile의 디렉토리 경로
    const fromDir = normalizedFrom.substring(0, normalizedFrom.lastIndexOf('/') + 1);
    const fromParts = fromDir.split('/').filter((p) => p && p !== '.');
    const toParts = normalizedTo.split('/').filter((p) => p && p !== '.');

    // 공통 조상 찾기
    let commonLength = 0;
    for (let i = 0; i < Math.min(fromParts.length, toParts.length); i++) {
      if (fromParts[i] === toParts[i]) {
        commonLength++;
      } else {
        break;
      }
    }

    // 상위로 올라가야 할 횟수
    const upCount = fromParts.length - commonLength;

    // 상대 경로 구성
    const upPath = '../'.repeat(upCount);
    const downPath = toParts.slice(commonLength).join('/');

    let relativePath = upPath + downPath;

    // 빈 경로 처리
    if (!relativePath) {
      relativePath = './';
    }

    // ./ 접두사가 없으면 추가
    if (!relativePath.startsWith('../') && !relativePath.startsWith('./')) {
      relativePath = './' + relativePath;
    }

    return relativePath;
  }

  /**
   * URL이 외부 URL인지 확인
   */
  isExternalUrl(url: string): boolean {
    if (!url) return false;
    return /^(https?:)?\/\//.test(url) || /^(data:|javascript:|mailto:|tel:|#)/.test(url);
  }

  /**
   * 프로토콜 상대 URL 처리 (//cdn.example.com/...)
   */
  handleProtocolRelativeUrl(url: string, baseProtocol: string = 'https:'): string {
    if (url.startsWith('//')) {
      return baseProtocol + url;
    }
    return url;
  }

  /**
   * 쿼리 파라미터 정규화
   */
  normalizeQueryParams(url: string): string {
    try {
      const urlObj = new URL(url, 'http://localhost');

      // 쿼리 파라미터 정렬
      const params = new URLSearchParams(urlObj.search);
      const sortedParams = new URLSearchParams();

      Array.from(params.keys())
        .sort()
        .forEach((key) => {
          sortedParams.set(key, params.get(key)!);
        });

      urlObj.search = sortedParams.toString();
      return urlObj.pathname + (urlObj.search || '');
    } catch {
      return url;
    }
  }

  /**
   * URL을 로컬 매핑 경로로 변환하고 상대 경로 반환
   */
  getRelativePathForUrl(fromFile: string, originalUrl: string): string | null {
    const localPath = this.lookupPath(originalUrl);
    if (!localPath) {
      return null;
    }
    return this.generateRelativePath(fromFile, localPath);
  }

  // ===== Private Helper Methods =====

  /**
   * Normalize URL for consistent comparison
   */
  private normalizeUrl(url: string): string {
    try {
      // Remove protocol and trailing slashes
      const normalized = url
        .replace(/^(https?:)?\/\//, '') // Remove protocol
        .replace(/\/$/, '') // Remove trailing slash
        .toLowerCase();

      return normalized;
    } catch {
      return url.toLowerCase();
    }
  }

  /**
   * Extract domain from URL
   */
  private extractDomain(url: string): string {
    try {
      const urlObj = new URL(url.startsWith('http') ? url : `http://${url}`);
      return urlObj.hostname;
    } catch {
      const match = url.match(/^(?:https?:\/\/)?(?:www\.)?([^\/]+)/);
      return match ? match[1] : 'unknown';
    }
  }

  /**
   * Extract path from URL
   */
  private extractPath(url: string): string {
    try {
      const urlObj = new URL(url.startsWith('http') ? url : `http://${url}`);
      return urlObj.pathname;
    } catch {
      const match = url.match(/([^?#]+)/);
      return match ? match[1] : '';
    }
  }

  /**
   * Generate hash for URL
   */
  private generateHash(url: string): string {
    let hash = 0;
    for (let i = 0; i < url.length; i++) {
      const char = url.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }

  /**
   * Replace URL matches in content
   */
  private replaceMatches(
    content: string,
    pattern: RegExp,
    replacements: Array<{
      originalUrl: string;
      localPath: string;
      count: number;
    }>,
    errors: Array<{ url: string; error: string }>,
    isGrouped: boolean = false
  ): string {
    let result = content;
    let match;

    while ((match = pattern.exec(content)) !== null) {
      const url = isGrouped ? match[2] || match[1] : match[1];

      if (!url || url.startsWith('data:')) {
        continue; // Skip data URIs and invalid URLs
      }

      const localPath = this.lookupPath(url);

      if (localPath) {
        // Find and track replacement
        let existing = replacements.find((r) => r.originalUrl === url);
        if (!existing) {
          existing = { originalUrl: url, localPath, count: 0 };
          replacements.push(existing);
        }
        existing.count++;

        // Replace in result
        result = result.replace(match[0], match[0].replace(url, localPath));
      } else {
        // Track failed lookup
        errors.push({
          url,
          error: 'No mapping found for URL',
        });
      }
    }

    return result;
  }

  /**
   * Replace srcset attributes (handles multiple URLs)
   */
  private replaceSrcset(
    content: string,
    pattern: RegExp,
    replacements: Array<{
      originalUrl: string;
      localPath: string;
      count: number;
    }>,
    errors: Array<{ url: string; error: string }>
  ): string {
    let result = content;
    let match;

    while ((match = pattern.exec(content)) !== null) {
      const srcsetValue = match[1];
      let replacedValue = srcsetValue;

      // Parse srcset URLs (format: "url 1x, url 2x")
      const srcsetUrls = srcsetValue.split(',').map((s) => s.trim());

      for (const srcsetItem of srcsetUrls) {
        const parts = srcsetItem.split(/\s+/);
        const url = parts[0];

        const localPath = this.lookupPath(url);

        if (localPath) {
          replacedValue = replacedValue.replace(url, localPath);

          let existing = replacements.find((r) => r.originalUrl === url);
          if (!existing) {
            existing = { originalUrl: url, localPath, count: 0 };
            replacements.push(existing);
          }
          existing.count++;
        } else {
          errors.push({
            url,
            error: 'No mapping found for srcset URL',
          });
        }
      }

      result = result.replace(srcsetValue, replacedValue);
    }

    return result;
  }

  /**
   * Calculate statistics from replacement results
   */
  private calculateStats(results: ReplacementResult[]): Omit<MapperStats, 'processingTimeMs'> {
    const allReplacements = results.flatMap((r) => r.replacements);
    const totalReplacements = allReplacements.reduce((sum, r) => sum + r.count, 0);

    return {
      totalMappings: this.mappings.size,
      jsReplacements: this.typeIndex.get('js')?.size || 0,
      cssReplacements: this.typeIndex.get('css')?.size || 0,
      htmlReplacements: this.typeIndex.get('html')?.size || 0,
      totalReplacements,
      successfulReplacements: results.filter((r) => r.success).length,
      failedReplacements: results.filter((r) => !r.success).length,
      averageLookupTimeMs: this.getAverageLookupTime(),
    };
  }

  /**
   * Calculate average lookup time
   */
  private getAverageLookupTime(): number {
    if (this.performanceMetrics.lookupTimes.length === 0) return 0;
    const sum = this.performanceMetrics.lookupTimes.reduce((a, b) => a + b, 0);
    return sum / this.performanceMetrics.lookupTimes.length;
  }
}

/**
 * Factory function to create a new UrlMapper instance
 */
export function createUrlMapper(): UrlMapper {
  return new UrlMapper();
}

/**
 * Create a UrlMapper from downloaded resources
 */
export function createUrlMapperFromResources(resources: DownloadedResource[]): UrlMapper {
  const mapper = new UrlMapper();
  mapper.addMappingsBatch(resources);
  return mapper;
}
