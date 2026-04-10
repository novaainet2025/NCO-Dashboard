/**
import { Download, Link } from 'lucide-react';

 * High-Speed Download Pipeline
 *
 * 초고속 병렬 처리 파이프라인
 * - 50개 동시 작업
 * - 다운로드 → 마이그레이션 → 검증 병렬 실행
 * - 실시간 진행률 및 성능 모니터링
 */

import {
  DEFAULT_PARALLEL_CONFIG,
  ParallelDownloadEngine,
  ParallelMigrationEngine,
  ParallelVerificationEngine,
  BatchProcessor,
  type ParallelConfig,
  type DownloadTask,
  type MigrationTask,
  type VerificationTask,
  type PipelineProgress,
} from './parallel-engine';

import { migrateTask } from './migration-workers';
import { verifyTask } from './verification-workers';

import { systemLogger } from '../logger';
// Node.js caches modules internally, so dynamic imports are fast after first load
// We import on each call to avoid race condition issues with parallel execution
async function getModules() {
  const fs = await import('fs/promises');
  const path = await import('path');
  return { fs, path };
}

export interface HighSpeedConfig extends ParallelConfig {
  enableParallelPhases: boolean; // 단계 간 병렬 실행
  enableProgressStream: boolean; // 실시간 진행률 스트림
  batchSize: number; // 배치 크기
  priorityMode: 'speed' | 'quality'; // 속도 vs 품질 우선
}

export interface PipelineResult {
  taskId: string;
  url: string;
  saveDir: string;
  phases: {
    download: {
      duration: number;
      total: number;
      successful: number;
      failed: number;
      totalBytes: number;
      throughput: number;
    };
    migration: {
      duration: number;
      total: number;
      modified: number;
      changes: number;
    };
    verification: {
      duration: number;
      total: number;
      passed: number;
      failed: number;
      errors: number;
      warnings: number;
      byType: Record<string, { passed: number; failed: number }>;
    };
  };
  totalDuration: number;
  success: boolean;
  errors: string[];
}

export const HIGH_SPEED_CONFIG: HighSpeedConfig = {
  ...DEFAULT_PARALLEL_CONFIG,
  maxConcurrency: 50,
  downloadWorkers: 25,
  migrationWorkers: 15,
  verificationWorkers: 10,
  enableParallelPhases: true,
  enableProgressStream: true,
  batchSize: 100,
  priorityMode: 'speed',
};

/**
 * High-Speed Pipeline
 * 초고속 병렬 다운로드-마이그레이션-검증 파이프라인
 */
export class HighSpeedPipeline {
  private config: HighSpeedConfig;
  private progressCallbacks: Array<(progress: PipelineProgress) => void> = [];
  private batchProcessor: BatchProcessor;
  private isRunning = false;
  private currentTaskId = '';

  constructor(config: Partial<HighSpeedConfig> = {}) {
    this.config = { ...HIGH_SPEED_CONFIG, ...config };
    this.batchProcessor = new BatchProcessor(this.config);
  }

  onProgress(callback: (progress: PipelineProgress) => void): () => void {
    this.progressCallbacks.push(callback);
    return () => {
      const idx = this.progressCallbacks.indexOf(callback);
      if (idx !== -1) this.progressCallbacks.splice(idx, 1);
    };
  }

  private emitProgress(progress: PipelineProgress) {
    for (const cb of this.progressCallbacks) {
      try {
        cb(progress);
      } catch {
        // [NCO Fix] Silently ignore callback errors to prevent pipeline interruption
      }
    }
  }

  /**
   * 초고속 다운로드 실행
   * 50개 동시 작업으로 다운로드, 마이그레이션, 검증 병렬 처리
   */
  async run(options: {
    url: string;
    saveDir: string;
    resourceUrls: string[];
    downloadFn: (url: string, path: string) => Promise<{ size: number }>;
    htmlFiles?: string[];
  }): Promise<PipelineResult> {
    if (this.isRunning) {
      throw new Error('Pipeline is already running');
    }

    this.isRunning = true;
    this.currentTaskId = `pipeline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const startTime = Date.now();
    const errors: string[] = [];

    try {
      // ═══════════════════════════════════════════════════════════════════════
      // PHASE 1: HIGH-SPEED PARALLEL DOWNLOAD (50 concurrent workers)
      // ═══════════════════════════════════════════════════════════════════════

      this.emitProgress({
        phase: 'download',
        total: options.resourceUrls.length,
        completed: 0,
        failed: 0,
        inProgress: Math.min(this.config.downloadWorkers, options.resourceUrls.length),
        estimatedTimeMs: 0,
        throughput: 0,
      });

      const downloadTasks = this.batchProcessor.createDownloadTasks(
        options.resourceUrls,
        options.saveDir,
        options.url
      );

      const downloadEngine = new ParallelDownloadEngine(this.config, options.downloadFn);

      const downloadResult = await downloadEngine.downloadAll(downloadTasks);

      this.emitProgress({
        phase: 'download',
        total: downloadResult.stats.total,
        completed: downloadResult.stats.successful,
        failed: downloadResult.stats.failed,
        inProgress: 0,
        estimatedTimeMs: 0,
        throughput: downloadResult.stats.throughput,
      });

      // Collect errors
      for (const result of downloadResult.results) {
        if (!result.success && result.error) {
          errors.push(`Download: ${result.error}`);
        }
      }

      // ═══════════════════════════════════════════════════════════════════════
      // PHASE 2: PARALLEL MIGRATION (Link fix, CSS patch, JS transform, HTML optimize)
      // ═══════════════════════════════════════════════════════════════════════

      const htmlFiles = options.htmlFiles || (await this.findHtmlFiles(options.saveDir));

      this.emitProgress({
        phase: 'migration',
        total: htmlFiles.length * 4, // 4 migration types per file
        completed: 0,
        failed: 0,
        inProgress: Math.min(this.config.migrationWorkers, htmlFiles.length),
        estimatedTimeMs: 0,
        throughput: 0,
      });

      const migrationTasks = this.batchProcessor.createMigrationTasks(htmlFiles, options.url);

      const migrationEngine = new ParallelMigrationEngine(this.config, migrateTask);

      const migrationResult = await migrationEngine.migrateAll(migrationTasks);

      this.emitProgress({
        phase: 'migration',
        total: migrationResult.stats.total,
        completed: migrationResult.stats.modified + migrationResult.stats.unchanged,
        failed: migrationResult.stats.failed,
        inProgress: 0,
        estimatedTimeMs: 0,
        throughput: migrationResult.stats.total / (migrationResult.stats.duration / 1000),
      });

      // ═══════════════════════════════════════════════════════════════════════
      // PHASE 3: PARALLEL VERIFICATION (Image, Link, Style, Animation, Resource)
      // ═══════════════════════════════════════════════════════════════════════

      const verificationTasks = this.batchProcessor.createVerificationTasks(htmlFiles, options.url);

      this.emitProgress({
        phase: 'verification',
        total: verificationTasks.length,
        completed: 0,
        failed: 0,
        inProgress: Math.min(this.config.verificationWorkers, verificationTasks.length),
        estimatedTimeMs: 0,
        throughput: 0,
      });

      const verificationEngine = new ParallelVerificationEngine(this.config, verifyTask);

      const verificationResult = await verificationEngine.verifyAll(verificationTasks);

      this.emitProgress({
        phase: 'verification',
        total: verificationResult.summary.total,
        completed: verificationResult.summary.passed,
        failed: verificationResult.summary.failed,
        inProgress: 0,
        estimatedTimeMs: 0,
        throughput: verificationResult.summary.total / (verificationResult.summary.duration / 1000),
      });

      // Collect verification errors
      for (const result of verificationResult.results) {
        if (result.data) {
          for (const issue of result.data.issues) {
            if (issue.severity === 'error') {
              errors.push(`Verification: ${issue.message}`);
            }
          }
        }
      }

      // ═══════════════════════════════════════════════════════════════════════
      // COMPLETE
      // ═══════════════════════════════════════════════════════════════════════

      const totalDuration = Date.now() - startTime;

      this.emitProgress({
        phase: 'complete',
        total:
          downloadResult.stats.total +
          migrationResult.stats.total +
          verificationResult.summary.total,
        completed:
          downloadResult.stats.successful +
          migrationResult.stats.modified +
          verificationResult.summary.passed,
        failed:
          downloadResult.stats.failed +
          migrationResult.stats.failed +
          verificationResult.summary.failed,
        inProgress: 0,
        estimatedTimeMs: 0,
        throughput:
          (downloadResult.stats.total +
            migrationResult.stats.total +
            verificationResult.summary.total) /
          (totalDuration / 1000),
      });

      return {
        taskId: this.currentTaskId,
        url: options.url,
        saveDir: options.saveDir,
        phases: {
          download: {
            duration: downloadResult.stats.duration,
            total: downloadResult.stats.total,
            successful: downloadResult.stats.successful,
            failed: downloadResult.stats.failed,
            totalBytes: downloadResult.stats.totalBytes,
            throughput: downloadResult.stats.throughput,
          },
          migration: {
            duration: migrationResult.stats.duration,
            total: migrationResult.stats.total,
            modified: migrationResult.stats.modified,
            changes: migrationResult.stats.totalChanges,
          },
          verification: {
            duration: verificationResult.summary.duration,
            total: verificationResult.summary.total,
            passed: verificationResult.summary.passed,
            failed: verificationResult.summary.failed,
            errors: verificationResult.summary.errors,
            warnings: verificationResult.summary.warnings,
            byType: verificationResult.summary.byType,
          },
        },
        totalDuration,
        success: errors.length === 0,
        errors,
      };
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * 재귀적으로 HTML 파일 찾기
   */
  private async findHtmlFiles(dir: string): Promise<string[]> {
    const { fs, path } = await getModules();

    const htmlFiles: string[] = [];

    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory() && !entry.name.startsWith('_') && !entry.name.startsWith('.')) {
          const subFiles = await this.findHtmlFiles(fullPath);
          htmlFiles.push(...subFiles);
        } else if (entry.isFile() && /\.(html?|htm)$/i.test(entry.name)) {
          htmlFiles.push(fullPath);
        }
      }
    } catch (error) {
      systemLogger.error(`Error finding HTML files in ${dir}:`, error);
    }

    return htmlFiles;
  }

  /**
   * 파이프라인 상태 조회
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      currentTaskId: this.currentTaskId,
      config: this.config,
    };
  }

  /**
   * 설정 업데이트
   */
  updateConfig(updates: Partial<HighSpeedConfig>) {
    this.config = { ...this.config, ...updates };
  }
}

/**
 * Quick Start Helper
 * 빠른 파이프라인 실행을 위한 헬퍼 함수
 */
export async function runHighSpeedDownload(
  url: string,
  saveDir: string,
  resourceUrls: string[],
  downloadFn: (url: string, path: string) => Promise<{ size: number }>,
  onProgress?: (progress: PipelineProgress) => void
): Promise<PipelineResult> {
  const pipeline = new HighSpeedPipeline();

  if (onProgress) {
    pipeline.onProgress(onProgress);
  }

  return pipeline.run({
    url,
    saveDir,
    resourceUrls,
    downloadFn,
  });
}

/**
 * Batch Download Helper
 * 여러 사이트 일괄 다운로드
 */
export async function batchDownload(
  sites: Array<{
    url: string;
    saveDir: string;
    resourceUrls: string[];
  }>,
  downloadFn: (url: string, path: string) => Promise<{ size: number }>,
  onProgress?: (siteIndex: number, progress: PipelineProgress) => void
): Promise<PipelineResult[]> {
  const results: PipelineResult[] = [];
  const pipeline = new HighSpeedPipeline();

  for (let i = 0; i < sites.length; i++) {
    const site = sites[i];

    if (onProgress) {
      pipeline.onProgress((progress) => onProgress(i, progress));
    }

    const result = await pipeline.run({
      url: site.url,
      saveDir: site.saveDir,
      resourceUrls: site.resourceUrls,
      downloadFn,
    });

    results.push(result);
  }

  return results;
}

export default {
  HighSpeedPipeline,
  HIGH_SPEED_CONFIG,
  runHighSpeedDownload,
  batchDownload,
};
