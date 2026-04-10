/**
import { Download, Merge, Split } from 'lucide-react';

 * Multi-Site Orchestrator - Parallel Download Engine for 7+ Sites
 *
 * Features:
 * - 7 sites concurrent download
 * - 50 connections per site
 * - Coverage measurement integration
 * - Auto-fix system integration
 * - Progress tracking
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { CoverageEngine, CoverageReport, aggregateReports } from './coverage-engine';
import { AutoFixSystem, FixResult } from './auto-fix-system';
import { ParallelConfig, DEFAULT_PARALLEL_CONFIG } from './parallel-engine';

import { systemLogger } from '../logger';
/**
 * Site download configuration
 */
export interface SiteDownloadConfig {
  url: string;
  name: string;
  type: 'webflow' | 'framer' | 'other';
  options?: {
    includePages?: boolean;
    maxDepth?: number;
    customPaths?: string[];
  };
}

/**
 * Download result for a single site
 */
export interface SiteDownloadResult {
  site: SiteDownloadConfig;
  downloadDir: string;
  success: boolean;
  error?: string;
  resourceCount: number;
  duration: number;
  coverage?: CoverageReport;
  fixResults?: FixResult[];
}

/**
 * Batch download result
 */
export interface BatchDownloadResult {
  timestamp: string;
  totalDuration: number;
  sites: SiteDownloadResult[];
  summary: {
    total: number;
    successful: number;
    failed: number;
    averageCoverage: number;
  };
  aggregateCoverage?: ReturnType<typeof aggregateReports>;
}

/**
 * Progress callback for real-time updates
 */
export type ProgressCallback = (progress: {
  phase: 'download' | 'verify' | 'fix' | 'complete';
  siteIndex: number;
  siteName: string;
  siteProgress: number;
  overallProgress: number;
  message: string;
}) => void;

/**
 * Multi-Site Orchestrator Configuration
 */
export interface OrchestratorConfig {
  maxConcurrentSites: number;
  maxConcurrentPerSite: number;
  downloadDir: string;
  enableAutoFix: boolean;
  enableCoverage: boolean;
  coverageThreshold: number;
  maxFixIterations: number;
  retryCount: number;
  timeoutMs: number;
}

const DEFAULT_CONFIG: OrchestratorConfig = {
  maxConcurrentSites: 7,
  maxConcurrentPerSite: 50,
  downloadDir: 'downloads',
  enableAutoFix: true,
  enableCoverage: true,
  coverageThreshold: 98,
  maxFixIterations: 3,
  retryCount: 3,
  timeoutMs: 60000,
};

/**
 * Multi-Site Orchestrator Class
 */
export class MultiSiteOrchestrator {
  private config: OrchestratorConfig;
  private coverageEngine: CoverageEngine;
  private autoFixSystem: AutoFixSystem;
  private progressCallbacks: ProgressCallback[] = [];
  private downloadFn?: (
    url: string,
    options: object
  ) => Promise<{ downloadDir: string; resourceCount: number }>;

  constructor(config: Partial<OrchestratorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.coverageEngine = new CoverageEngine();
    this.autoFixSystem = new AutoFixSystem();
  }

  /**
   * Set the download function (injected dependency)
   */
  setDownloadFunction(
    fn: (url: string, options: object) => Promise<{ downloadDir: string; resourceCount: number }>
  ): void {
    this.downloadFn = fn;
  }

  /**
   * Subscribe to progress updates
   */
  onProgress(callback: ProgressCallback): () => void {
    this.progressCallbacks.push(callback);
    return () => {
      const idx = this.progressCallbacks.indexOf(callback);
      if (idx !== -1) this.progressCallbacks.splice(idx, 1);
    };
  }

  /**
   * Emit progress to all subscribers
   */
  private emitProgress(progress: Parameters<ProgressCallback>[0]): void {
    for (const cb of this.progressCallbacks) {
      try {
        cb(progress);
      } catch {
        // Ignore callback errors
      }
    }
  }

  /**
   * Download multiple sites in parallel
   */
  async downloadBatch(sites: SiteDownloadConfig[]): Promise<BatchDownloadResult> {
    const startTime = Date.now();
    const timestamp = new Date().toISOString();

    // Create download directory
    const baseDir = path.join(process.cwd(), this.config.downloadDir);
    await fs.mkdir(baseDir, { recursive: true });

    // Split into batches based on max concurrent sites
    const results: SiteDownloadResult[] = [];
    const batchSize = this.config.maxConcurrentSites;

    for (let i = 0; i < sites.length; i += batchSize) {
      const batch = sites.slice(i, i + batchSize);

      // Download batch in parallel
      const batchResults = await Promise.all(
        batch.map((site, idx) => this.downloadSite(site, i + idx, sites.length))
      );

      results.push(...batchResults);
    }

    // Calculate summary
    const successful = results.filter((r) => r.success).length;
    const coverageReports = results.filter((r) => r.coverage).map((r) => r.coverage!);

    const aggregateCoverage =
      coverageReports.length > 0 ? aggregateReports(coverageReports) : undefined;

    const totalDuration = Date.now() - startTime;

    return {
      timestamp,
      totalDuration,
      sites: results,
      summary: {
        total: sites.length,
        successful,
        failed: sites.length - successful,
        averageCoverage: aggregateCoverage?.averageCoverage || 0,
      },
      aggregateCoverage,
    };
  }

  /**
   * Download a single site with coverage and auto-fix
   */
  private async downloadSite(
    site: SiteDownloadConfig,
    siteIndex: number,
    totalSites: number
  ): Promise<SiteDownloadResult> {
    const startTime = Date.now();

    this.emitProgress({
      phase: 'download',
      siteIndex,
      siteName: site.name,
      siteProgress: 0,
      overallProgress: (siteIndex / totalSites) * 100,
      message: `Starting download: ${site.url}`,
    });

    try {
      // Step 1: Download the site
      if (!this.downloadFn) {
        throw new Error('Download function not set. Call setDownloadFunction first.');
      }

      const downloadResult = await this.downloadFn(site.url, {
        concurrency: this.config.maxConcurrentPerSite,
        includePages: site.options?.includePages ?? false,
        maxDepth: site.options?.maxDepth ?? 1,
        timeout: this.config.timeoutMs,
      });

      this.emitProgress({
        phase: 'verify',
        siteIndex,
        siteName: site.name,
        siteProgress: 50,
        overallProgress: ((siteIndex + 0.5) / totalSites) * 100,
        message: `Verifying coverage: ${site.name}`,
      });

      // Step 2: Measure coverage
      let coverage: CoverageReport | undefined;
      let fixResults: FixResult[] | undefined;

      if (this.config.enableCoverage) {
        coverage = await this.coverageEngine.measureCoverage(
          downloadResult.downloadDir,
          site.url,
          site.type
        );

        // Step 3: Auto-fix if needed and enabled
        if (this.config.enableAutoFix && !coverage.passed) {
          this.emitProgress({
            phase: 'fix',
            siteIndex,
            siteName: site.name,
            siteProgress: 75,
            overallProgress: ((siteIndex + 0.75) / totalSites) * 100,
            message: `Applying fixes: ${site.name} (${coverage.fixableIssues} fixable issues)`,
          });

          // Iterate fix-measure loop
          let iteration = 0;
          while (
            iteration < this.config.maxFixIterations &&
            !coverage.passed &&
            coverage.fixableIssues > 0
          ) {
            const fixes = await this.autoFixSystem.fixIssues(coverage, site.url);
            fixResults = fixResults ? [...fixResults, ...fixes] : fixes;

            // Re-measure coverage
            coverage = await this.coverageEngine.measureCoverage(
              downloadResult.downloadDir,
              site.url,
              site.type
            );

            iteration++;
          }
        }
      }

      this.emitProgress({
        phase: 'complete',
        siteIndex,
        siteName: site.name,
        siteProgress: 100,
        overallProgress: ((siteIndex + 1) / totalSites) * 100,
        message: `Completed: ${site.name} - ${coverage?.overallCoverage.toFixed(1)}% coverage`,
      });

      return {
        site,
        downloadDir: downloadResult.downloadDir,
        success: true,
        resourceCount: downloadResult.resourceCount,
        duration: Date.now() - startTime,
        coverage,
        fixResults,
      };
    } catch (error) {
      this.emitProgress({
        phase: 'complete',
        siteIndex,
        siteName: site.name,
        siteProgress: 100,
        overallProgress: ((siteIndex + 1) / totalSites) * 100,
        message: `Failed: ${site.name} - ${error instanceof Error ? error.message : 'Unknown error'}`,
      });

      return {
        site,
        downloadDir: '',
        success: false,
        error: error instanceof Error ? error.message : String(error),
        resourceCount: 0,
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Download and verify until coverage threshold is met
   */
  async downloadUntilCoverage(
    sites: SiteDownloadConfig[],
    targetCoverage: number = this.config.coverageThreshold
  ): Promise<BatchDownloadResult> {
    const result = await this.downloadBatch(sites);
    let iteration = 1;

    while (
      result.summary.averageCoverage < targetCoverage &&
      iteration <= this.config.maxFixIterations
    ) {
      systemLogger.info(
        `\nIteration ${iteration}: ${result.summary.averageCoverage.toFixed(1)}% < ${targetCoverage}%`
      );

      // Find sites below threshold
      const failedSites = result.sites
        .filter((r) => r.coverage && r.coverage.overallCoverage < targetCoverage)
        .map((r) => r.site);

      if (failedSites.length === 0) break;

      // Re-download failed sites
      const retryResult = await this.downloadBatch(failedSites);

      // Merge results
      for (const retry of retryResult.sites) {
        const idx = result.sites.findIndex((s) => s.site.url === retry.site.url);
        if (idx !== -1) {
          result.sites[idx] = retry;
        }
      }

      // Recalculate summary
      const coverageReports = result.sites.filter((r) => r.coverage).map((r) => r.coverage!);

      result.aggregateCoverage = aggregateReports(coverageReports);
      result.summary.averageCoverage = result.aggregateCoverage.averageCoverage;
      result.summary.successful = result.sites.filter((r) => r.success).length;
      result.summary.failed = result.sites.length - result.summary.successful;

      iteration++;
    }

    result.totalDuration = Date.now() - new Date(result.timestamp).getTime();
    return result;
  }

  /**
   * Generate a summary report
   */
  static generateReport(result: BatchDownloadResult): string {
    const lines: string[] = [];

    lines.push('='.repeat(60));
    lines.push('BATCH DOWNLOAD REPORT');
    lines.push('='.repeat(60));
    lines.push('');

    lines.push(`Timestamp: ${result.timestamp}`);
    lines.push(`Duration: ${(result.totalDuration / 1000).toFixed(2)}s`);
    lines.push('');

    lines.push('SITE RESULTS:');
    lines.push('-'.repeat(60));
    lines.push(`${'Site'.padEnd(35)} | ${'Coverage'.padStart(8)} | Status`);
    lines.push('-'.repeat(60));

    for (const site of result.sites) {
      const name = site.site.name.padEnd(35);
      const coverage = site.coverage
        ? `${site.coverage.overallCoverage.toFixed(1)}%`.padStart(8)
        : 'N/A'.padStart(8);
      const status = site.success ? (site.coverage?.passed ? 'PASS' : 'WARN') : 'FAIL';
      lines.push(`${name} | ${coverage} | ${status}`);
    }

    lines.push('-'.repeat(60));

    // Summary line
    const avgCoverage = `${result.summary.averageCoverage.toFixed(1)}%`.padStart(8);
    lines.push(
      `${'AVERAGE'.padEnd(35)} | ${avgCoverage} | ${result.summary.failed === 0 ? 'ALL OK' : `${result.summary.failed} FAILED`}`
    );

    lines.push('');
    lines.push('SUMMARY:');
    lines.push(`  Total sites: ${result.summary.total}`);
    lines.push(`  Successful: ${result.summary.successful}`);
    lines.push(`  Failed: ${result.summary.failed}`);
    lines.push(`  Average coverage: ${result.summary.averageCoverage.toFixed(1)}%`);

    if (result.aggregateCoverage) {
      lines.push('');
      lines.push('CATEGORY AVERAGES:');
      const cats = result.aggregateCoverage.categoryCoverages;
      lines.push(`  Images: ${cats.images.toFixed(1)}%`);
      lines.push(`  CSS: ${cats.css.toFixed(1)}%`);
      lines.push(`  Links: ${cats.links.toFixed(1)}%`);
      lines.push(`  Fonts: ${cats.fonts.toFixed(1)}%`);
      lines.push(`  Animations: ${cats.animations.toFixed(1)}%`);
      lines.push(`  Visual: ${cats.visual.toFixed(1)}%`);

      lines.push('');
      lines.push(`Total issues: ${result.aggregateCoverage.totalIssues}`);
      lines.push(`Fixable issues: ${result.aggregateCoverage.fixableIssues}`);
    }

    lines.push('');
    lines.push('='.repeat(60));

    return lines.join('\n');
  }
}

/**
 * Create orchestrator with default 7-site configuration
 */
export function createDefaultOrchestrator(): MultiSiteOrchestrator {
  return new MultiSiteOrchestrator({
    maxConcurrentSites: 7,
    maxConcurrentPerSite: 50,
    enableAutoFix: true,
    enableCoverage: true,
    coverageThreshold: 98,
    maxFixIterations: 3,
  });
}

export default MultiSiteOrchestrator;
