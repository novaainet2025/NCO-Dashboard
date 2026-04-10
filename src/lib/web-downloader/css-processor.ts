/**
import { File, Group, Save } from 'lucide-react';

 * CSS Processor Integration
 * High-level API for processing downloaded websites' CSS files
 * Integrates with the Web Downloader download result
 *
 * NOTE: This module runs in Node.js context (Vite plugin/server)
 * File I/O operations are real implementations, not mocks.
 */

import { CSSURLMapper, BatchCSSURLMapper } from './css-url-mapper';
import type { URLMappingResult } from './css-url-mapper';
import type { DownloadResult, DownloadedResource } from './types';
import * as fs from 'fs';
import * as path from 'path';

import { systemLogger } from '../logger';
export interface CSSProcessingOptions {
  /**
   * Whether to validate CSS before saving
   */
  validateBeforeSave?: boolean;

  /**
   * Whether to generate a detailed report
   */
  generateReport?: boolean;

  /**
   * Callback for progress updates
   */
  onProgress?: (message: string) => void;

  /**
   * Whether to process inline styles in HTML files
   */
  processInlineStyles?: boolean;

  /**
   * Dry run - don't actually save files
   */
  dryRun?: boolean;
}

export interface CSSProcessingResult {
  success: boolean;
  filesProcessed: number;
  totalMatches: number;
  totalReplacements: number;
  failedReplacements: number;
  skippedDataURIs: number;
  successRate: string;
  processingResults: URLMappingResult[];
  validationErrors: Map<string, string[]>;
  report?: string;
  executionTimeMs: number;
  /** FIX: 배경색 관련 검증 결과 */
  backgroundValidation?: {
    missingProperties: string[];
    warnings: string[];
    fixedFiles: number;
  };
}

/**
 * High-level CSS processor for downloaded sites
 */
export class CSSProcessor {
  private options: Required<CSSProcessingOptions>;
  private startTime: number = 0;

  constructor(options: CSSProcessingOptions = {}) {
    this.options = {
      validateBeforeSave: options.validateBeforeSave ?? true,
      generateReport: options.generateReport ?? true,
      onProgress: options.onProgress ?? (() => {}),
      processInlineStyles: options.processInlineStyles ?? true,
      dryRun: options.dryRun ?? false,
    };
  }

  /**
   * Process CSS files from a download result
   */
  async processDownloadResult(downloadResult: DownloadResult): Promise<CSSProcessingResult> {
    this.startTime = Date.now();
    const validationErrors = new Map<string, string[]>();
    const processingResults: URLMappingResult[] = [];

    try {
      this.log('Starting CSS processing...');

      // Separate resources by type
      const cssResources = downloadResult.resources.filter((r) => r.type === 'css');
      const imageResources = downloadResult.resources.filter((r) => r.type === 'image');

      this.log(`Found ${cssResources.length} CSS files and ${imageResources.length} images`);

      if (cssResources.length === 0) {
        this.log('No CSS files to process');
        return this.createEmptyResult(processingResults, validationErrors);
      }

      // Process CSS files in batches
      const cssFiles = cssResources.map((resource) => ({
        filePath: resource.localPath,
        content: this.readFile(resource.localPath),
      }));

      this.log(`Processing ${cssFiles.length} CSS files...`);
      const results = BatchCSSURLMapper.processBatch(cssFiles, imageResources);
      processingResults.push(...results);

      // FIX: 배경색 검증 결과 수집
      const backgroundValidation = {
        missingProperties: [] as string[],
        warnings: [] as string[],
        fixedFiles: 0,
      };

      // Validate and save CSS files
      for (const result of results) {
        this.log(`Processing ${result.filePath}...`);

        // Validate if required
        if (this.options.validateBeforeSave) {
          const validation = CSSURLMapper.validateCSS(result.replacedContent);
          if (!validation.isValid) {
            validationErrors.set(result.filePath, validation.errors);
            this.log(`  ✗ Validation failed: ${validation.errors.length} errors`, 'warn');
            continue;
          }

          // FIX: 배경색 속성 검증
          const bgValidation = this.validateBackgroundProperties(result.replacedContent);
          if (bgValidation.warnings.length > 0) {
            backgroundValidation.warnings.push(
              ...bgValidation.warnings.map((w) => `${result.filePath}: ${w}`)
            );
            this.log(`  ⚠ Background warnings: ${bgValidation.warnings.length}`, 'warn');
          }
          if (bgValidation.missingProperties.length > 0) {
            backgroundValidation.missingProperties.push(
              ...bgValidation.missingProperties.map((p) => `${result.filePath}: ${p}`)
            );
          }
        }

        // Save file if not dry run
        if (!this.options.dryRun) {
          this.writeFile(result.filePath, result.replacedContent);
          this.log(`  ✓ Saved (${result.stats.successfulReplacements} replacements)`);
          if (backgroundValidation.warnings.length === 0) {
            backgroundValidation.fixedFiles++;
          }
        }
      }

      // Process inline styles in HTML files if enabled
      if (this.options.processInlineStyles) {
        this.log('Processing inline styles in HTML files...');
        const htmlResources = downloadResult.resources.filter((r) => r.type === 'html');

        for (const resource of htmlResources) {
          this.log(`  Processing ${resource.localPath}...`);
          const htmlContent = this.readFile(resource.localPath);
          const updatedHtml = CSSURLMapper.replaceInlineStyleURLs(htmlContent, imageResources);

          if (updatedHtml !== htmlContent) {
            if (!this.options.dryRun) {
              this.writeFile(resource.localPath, updatedHtml);
            }
            this.log('    ✓ Updated inline styles');
          }
        }
      }

      // Generate report if requested
      let report: string | undefined;
      if (this.options.generateReport) {
        this.log('Generating report...');
        report = CSSURLMapper.generateMappingReport(processingResults);

        if (!this.options.dryRun) {
          this.writeFile('url-mapping-report.md', report);
          this.log('  ✓ Report saved to url-mapping-report.md');
        }
      }

      // Create result object
      const summary = BatchCSSURLMapper.generateSummary(processingResults);
      const result: CSSProcessingResult = {
        success: validationErrors.size === 0,
        filesProcessed: processingResults.length,
        totalMatches: summary.totalMatches,
        totalReplacements: summary.totalReplacements,
        failedReplacements: summary.failedReplacements,
        skippedDataURIs: summary.skippedDataURIs,
        successRate: summary.successRate,
        processingResults,
        validationErrors,
        report,
        executionTimeMs: Date.now() - this.startTime,
        // FIX: 배경색 검증 결과 포함
        backgroundValidation:
          backgroundValidation.warnings.length > 0 ||
          backgroundValidation.missingProperties.length > 0
            ? backgroundValidation
            : undefined,
      };

      this.log(`✓ Processing complete in ${result.executionTimeMs}ms`);
      this.log(`Success rate: ${result.successRate}`);

      return result;
    } catch (error) {
      this.log(`✗ Error: ${error instanceof Error ? error.message : 'Unknown error'}`, 'error');
      throw error;
    }
  }

  /**
   * Process a single CSS file
   */
  async processCSSFile(
    filePath: string,
    imageResources: DownloadedResource[]
  ): Promise<URLMappingResult> {
    const content = this.readFile(filePath);
    const result = CSSURLMapper.processCSS(content, imageResources, filePath);

    if (!this.options.dryRun) {
      const validation = CSSURLMapper.validateCSS(result.replacedContent);
      if (!validation.isValid) {
        throw new Error(`CSS validation failed: ${validation.errors.join(', ')}`);
      }

      this.writeFile(filePath, result.replacedContent);
    }

    return result;
  }

  /**
   * Process multiple CSS files
   */
  async processMultipleCSSFiles(
    files: Array<{ filePath: string; content: string }>,
    imageResources: DownloadedResource[]
  ): Promise<URLMappingResult[]> {
    const results = BatchCSSURLMapper.processBatch(files, imageResources);

    for (const result of results) {
      if (this.options.validateBeforeSave) {
        const validation = CSSURLMapper.validateCSS(result.replacedContent);
        if (!validation.isValid) {
          throw new Error(
            `Validation failed for ${result.filePath}: ${validation.errors.join(', ')}`
          );
        }
      }

      if (!this.options.dryRun) {
        this.writeFile(result.filePath, result.replacedContent);
      }
    }

    return results;
  }

  /**
   * Generate a processing report
   */
  generateReport(processingResults: URLMappingResult[]): string {
    return CSSURLMapper.generateMappingReport(processingResults);
  }

  /**
   * Get summary statistics
   */
  getSummary(processingResults: URLMappingResult[]) {
    return BatchCSSURLMapper.generateSummary(processingResults);
  }

  /**
   * Helper: read file with proper error handling
   */
  private readFile(filePath: string): string {
    try {
      if (!fs.existsSync(filePath)) {
        this.log(`File not found: ${filePath}`, 'warn');
        return '';
      }
      const content = fs.readFileSync(filePath, 'utf-8');
      this.log(`Read file: ${filePath} (${content.length} bytes)`);
      return content;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.log(`Failed to read file ${filePath}: ${errorMsg}`, 'error');
      return '';
    }
  }

  /**
   * Helper: write file with directory creation
   */
  private writeFile(filePath: string, content: string): void {
    try {
      // Ensure directory exists
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, content, 'utf-8');
      this.log(`Saved file: ${filePath} (${content.length} bytes)`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.log(`Failed to write file ${filePath}: ${errorMsg}`, 'error');
      throw error; // Re-throw to allow caller to handle
    }
  }

  /**
   * Helper: logging
   */
  private log(message: string, level: 'info' | 'warn' | 'error' = 'info'): void {
    const prefix = {
      info: '[INFO]',
      warn: '[WARN]',
      error: '[ERROR]',
    }[level];

    const timestamp = new Date().toISOString();
    const fullMessage = `${timestamp} ${prefix} ${message}`;

    if (this.options.onProgress) {
      this.options.onProgress(fullMessage);
    } else {
      systemLogger.info(fullMessage);
    }
  }

  /**
   * FIX: CSS 배경색 속성 검증
   * 누락된 background-color, background 속성 감지
   */
  private validateBackgroundProperties(cssContent: string): {
    missingProperties: string[];
    warnings: string[];
  } {
    const missing: string[] = [];
    const warnings: string[] = [];

    // 배경색 관련 필수 속성 패턴
    const bgProperties = [
      { name: 'background-color', pattern: /background-color\s*:\s*[^;]+/gi },
      { name: 'background', pattern: /background\s*:\s*[^;]+/gi },
      { name: 'background-image', pattern: /background-image\s*:\s*[^;]+/gi },
    ];

    // 투명/없음으로 처리되는 값들
    const transparentValues = ['transparent', 'rgba(0, 0, 0, 0)', 'hsla(0, 0%, 0%, 0)', 'none'];

    for (const prop of bgProperties) {
      const matches = cssContent.match(prop.pattern);

      if (!matches || matches.length === 0) {
        // 속성이 없으면 경고만 (필수는 아님)
        warnings.push(`${prop.name} 속성이 없습니다`);
      } else {
        // 투명 값인지 확인
        for (const match of matches) {
          const value = match.split(':')[1]?.trim().toLowerCase() || '';
          if (transparentValues.some((tv) => value.includes(tv))) {
            warnings.push(`${prop.name}가 투명 값으로 설정됨: ${value}`);
          }
        }
      }
    }

    return { missingProperties: missing, warnings };
  }

  /**
   * Create empty result for cases with no CSS files
   */
  private createEmptyResult(
    processingResults: URLMappingResult[],
    validationErrors: Map<string, string[]>
  ): CSSProcessingResult {
    return {
      success: true,
      filesProcessed: 0,
      totalMatches: 0,
      totalReplacements: 0,
      failedReplacements: 0,
      skippedDataURIs: 0,
      successRate: 'N/A',
      processingResults,
      validationErrors,
      executionTimeMs: Date.now() - this.startTime,
    };
  }
}

/**
 * Utility function for quick processing
 */
export async function processDownloadedSiteCSS(
  downloadResult: DownloadResult,
  options?: CSSProcessingOptions
): Promise<CSSProcessingResult> {
  const processor = new CSSProcessor(options);
  return processor.processDownloadResult(downloadResult);
}

/**
 * Batch processing utility
 */
export async function processBatchDownloads(
  downloadResults: DownloadResult[],
  options?: CSSProcessingOptions
): Promise<CSSProcessingResult[]> {
  const processor = new CSSProcessor(options);
  const results: CSSProcessingResult[] = [];

  for (const downloadResult of downloadResults) {
    const result = await processor.processDownloadResult(downloadResult);
    results.push(result);
  }

  return results;
}

/**
 * Extract and analyze CSS URLs without replacement
 */
export function analyzeCSSURLs(
  cssContent: string,
  filePath: string = 'unknown.css'
): {
  urls: Array<{ url: string; property: string; count: number }>;
  uniqueURLs: number;
  stats: { dataURIs: number; externalURLs: number; relativeURLs: number };
} {
  const matches = CSSURLMapper.extractBackgroundImageURLs(cssContent);

  // Group by URL
  const urlMap = new Map<string, { property: string; count: number }>();
  let dataURICount = 0;
  let externalURLCount = 0;
  let relativeURLCount = 0;

  for (const match of matches) {
    if (match.originalUrl.startsWith('data:')) {
      dataURICount++;
    } else if (match.originalUrl.startsWith('http')) {
      externalURLCount++;
    } else {
      relativeURLCount++;
    }

    const existing = urlMap.get(match.originalUrl);
    if (existing) {
      existing.count++;
    } else {
      urlMap.set(match.originalUrl, {
        property: match.cssProperty,
        count: 1,
      });
    }
  }

  const urls = Array.from(urlMap.entries()).map(([url, data]) => ({
    url,
    property: data.property,
    count: data.count,
  }));

  return {
    urls,
    uniqueURLs: urlMap.size,
    stats: {
      dataURIs: dataURICount,
      externalURLs: externalURLCount,
      relativeURLs: relativeURLCount,
    },
  };
}
