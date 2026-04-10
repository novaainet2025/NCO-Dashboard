/**
import { Download } from 'lucide-react';

 * AutoSync - 자동 동기화 시스템
 *
 * 다운로드 완료 후 자동으로 자산을 추출하고
 * 레지스트리에 저장하는 시스템입니다.
 */

import { UnifiedExtractor } from '../extractors/unified-extractor';
import { UnifiedRegistry, getUnifiedRegistry } from '../registry/unified-registry';
import type {
  ExtractedAsset,
  UnifiedExtractionOptions,
  UnifiedExtractionResult,
  SourceSiteInfo,
  LearningDataset,
} from '../types/unified-asset';

import { systemLogger } from '../../logger';
// ============================================================================
// Types
// ============================================================================

export interface DownloadResult {
  taskId: string;
  url: string;
  outputDir: string;
  html: string;
  css: string;
  js?: string;
  timestamp: number;
  success: boolean;
  error?: string;
}

export interface SyncConfig {
  enabled: boolean;
  autoExtract: boolean;
  autoRegister: boolean;
  autoLearn: boolean;
  extractionOptions: UnifiedExtractionOptions;
  batchSize: number;
  retryAttempts: number;
  retryDelay: number;
}

export interface SyncEvent {
  type: 'download_complete' | 'extraction_complete' | 'registration_complete' | 'error';
  timestamp: number;
  taskId: string;
  data?: unknown;
  error?: string;
}

export interface SyncStats {
  totalProcessed: number;
  successfulExtractions: number;
  failedExtractions: number;
  totalAssetsExtracted: number;
  totalAssetsRegistered: number;
  averageExtractionTime: number;
  lastProcessed?: number;
}

export type SyncEventHandler = (event: SyncEvent) => void;

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_CONFIG: SyncConfig = {
  enabled: true,
  autoExtract: true,
  autoRegister: true,
  autoLearn: true,
  extractionOptions: {
    extractComponents: true,
    extractSkills: true,
    extractAnimations: true,
    extractPatterns: true,
    generateVariants: false,
    generateReactCode: true,
    calculateQuality: true,
    deduplicateByHash: true,
    enrichLearningMetadata: true,
  },
  batchSize: 10,
  retryAttempts: 3,
  retryDelay: 1000,
};

// ============================================================================
// SyncManager Class
// ============================================================================

export class SyncManager {
  private config: SyncConfig;
  private registry: UnifiedRegistry;
  private eventHandlers: Set<SyncEventHandler> = new Set();
  private processingQueue: DownloadResult[] = [];
  private isProcessing: boolean = false;
  private stats: SyncStats = {
    totalProcessed: 0,
    successfulExtractions: 0,
    failedExtractions: 0,
    totalAssetsExtracted: 0,
    totalAssetsRegistered: 0,
    averageExtractionTime: 0,
  };

  constructor(config: Partial<SyncConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.registry = getUnifiedRegistry();
  }

  // ============================================================================
  // Event Handling
  // ============================================================================

  /**
   * 이벤트 핸들러 등록
   */
  on(handler: SyncEventHandler): () => void {
    this.eventHandlers.add(handler);
    return () => this.eventHandlers.delete(handler);
  }

  private emit(event: SyncEvent): void {
    this.eventHandlers.forEach(handler => {
      try {
        handler(event);
      } catch (error) {
        systemLogger.error('[SyncManager] Event handler error:', error);
      }
    });
  }

  // ============================================================================
  // Download Hook
  // ============================================================================

  /**
   * 다운로드 완료 후 자동 처리
   */
  async onDownloadComplete(result: DownloadResult): Promise<UnifiedExtractionResult | null> {
    if (!this.config.enabled) return null;

    this.emit({
      type: 'download_complete',
      timestamp: Date.now(),
      taskId: result.taskId,
      data: { url: result.url, outputDir: result.outputDir },
    });

    if (!result.success) {
      this.emit({
        type: 'error',
        timestamp: Date.now(),
        taskId: result.taskId,
        error: result.error || 'Download failed',
      });
      return null;
    }

    // 큐에 추가
    this.processingQueue.push(result);

    // 배치 처리 시작
    if (!this.isProcessing) {
      return this.processQueue();
    }

    return null;
  }

  /**
   * 큐 처리
   */
  private async processQueue(): Promise<UnifiedExtractionResult | null> {
    if (this.isProcessing || this.processingQueue.length === 0) return null;

    this.isProcessing = true;
    let lastResult: UnifiedExtractionResult | null = null;

    try {
      while (this.processingQueue.length > 0) {
        const batch = this.processingQueue.splice(0, this.config.batchSize);

        for (const result of batch) {
          const extractionResult = await this.processDownload(result);
          if (extractionResult) {
            lastResult = extractionResult;
          }
        }
      }
    } finally {
      this.isProcessing = false;
    }

    return lastResult;
  }

  /**
   * 단일 다운로드 처리
   */
  private async processDownload(result: DownloadResult): Promise<UnifiedExtractionResult | null> {
    const startTime = performance.now();
    let attempts = 0;

    while (attempts < this.config.retryAttempts) {
      try {
        // 1. 추출
        if (!this.config.autoExtract) {
          return null;
        }

        const extractionResult = await this.extract(result);

        // 통계 업데이트
        this.stats.totalProcessed++;
        this.stats.successfulExtractions++;
        this.stats.totalAssetsExtracted += extractionResult.assets.length;

        const extractionTime = performance.now() - startTime;
        this.stats.averageExtractionTime =
          (this.stats.averageExtractionTime * (this.stats.totalProcessed - 1) + extractionTime) /
          this.stats.totalProcessed;

        this.emit({
          type: 'extraction_complete',
          timestamp: Date.now(),
          taskId: result.taskId,
          data: {
            assetsCount: extractionResult.assets.length,
            extractionTime,
            statistics: extractionResult.statistics,
          },
        });

        // 2. 레지스트리 등록
        if (this.config.autoRegister) {
          const registered = await this.registerAssets(extractionResult.assets);
          this.stats.totalAssetsRegistered += registered;

          this.emit({
            type: 'registration_complete',
            timestamp: Date.now(),
            taskId: result.taskId,
            data: { registeredCount: registered },
          });
        }

        this.stats.lastProcessed = Date.now();
        return extractionResult;

      } catch (error) {
        attempts++;

        if (attempts >= this.config.retryAttempts) {
          this.stats.failedExtractions++;

          this.emit({
            type: 'error',
            timestamp: Date.now(),
            taskId: result.taskId,
            error: error instanceof Error ? error.message : String(error),
          });

          return null;
        }

        // 재시도 대기
        await new Promise(resolve => setTimeout(resolve, this.config.retryDelay * attempts));
      }
    }

    return null;
  }

  // ============================================================================
  // Extraction
  // ============================================================================

  /**
   * 자산 추출
   */
  async extract(result: DownloadResult): Promise<UnifiedExtractionResult> {
    const extractor = new UnifiedExtractor(
      result.html,
      result.css,
      result.js || ''
    );

    const options: UnifiedExtractionOptions = {
      ...this.config.extractionOptions,
      sourceUrl: result.url,
      sourcePlatform: this.detectPlatform(result.url),
    };

    return extractor.extract(options);
  }

  /**
   * 플랫폼 감지
   */
  private detectPlatform(url: string): SourceSiteInfo['platform'] {
    const lowerUrl = url.toLowerCase();

    if (lowerUrl.includes('webflow')) return 'webflow';
    if (lowerUrl.includes('framer')) return 'framer';
    if (lowerUrl.includes('squarespace')) return 'squarespace';
    if (lowerUrl.includes('wix')) return 'wix';
    if (lowerUrl.includes('shopify')) return 'shopify';
    if (lowerUrl.includes('wordpress') || lowerUrl.includes('wp-')) return 'wordpress';

    return 'custom';
  }

  // ============================================================================
  // Registration
  // ============================================================================

  /**
   * 자산 레지스트리 등록
   */
  async registerAssets(assets: ExtractedAsset[]): Promise<number> {
    let registered = 0;

    for (const asset of assets) {
      try {
        this.registry.register(asset);
        registered++;
      } catch (error) {
        systemLogger.error('[SyncManager] Failed to register asset:', asset.id, error);
      }
    }

    return registered;
  }

  // ============================================================================
  // Learning
  // ============================================================================

  /**
   * 학습 데이터 분석 실행
   */
  async runLearningAnalysis(): Promise<LearningReport> {
    const stats = this.registry.getStatistics();

    // 패턴 분석
    const patterns = this.analyzePatterns();

    // 품질 벤치마크 계산
    const benchmarks = this.calculateBenchmarks();

    // 피드백 집계
    const feedback = this.aggregateFeedback();

    return {
      generatedAt: Date.now(),
      registryStats: stats,
      patterns,
      benchmarks,
      feedback,
      recommendations: this.generateRecommendations(stats, patterns),
    };
  }

  private analyzePatterns(): PatternAnalysis {
    const entries = this.registry.getAll();
    const signatureCounts = new Map<string, number>();
    const categoryPairs = new Map<string, number>();

    for (const entry of entries) {
      // 시그니처 카운트
      const sig = entry.asset.learning.patternSignature;
      signatureCounts.set(sig, (signatureCounts.get(sig) || 0) + 1);

      // 카테고리 동시 출현 분석
      const domain = entry.asset.learning.sourceInfo.domain;
      if (domain) {
        const sameDomainnEntries = entries.filter(e =>
          e.asset.learning.sourceInfo.domain === domain && e.asset.id !== entry.asset.id
        );

        for (const other of sameDomainnEntries) {
          const pair = [entry.asset.category, other.asset.category].sort().join(':');
          categoryPairs.set(pair, (categoryPairs.get(pair) || 0) + 1);
        }
      }
    }

    // 상위 패턴
    const topPatterns = Array.from(signatureCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([signature, count]) => ({ signature, count }));

    // 상위 동시 출현
    const topCooccurrences = Array.from(categoryPairs.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([pair, count]) => ({
        categories: pair.split(':') as [string, string],
        count,
      }));

    return {
      totalPatterns: signatureCounts.size,
      topPatterns,
      topCooccurrences,
    };
  }

  private calculateBenchmarks(): QualityBenchmarks {
    const entries = this.registry.getAll();
    const qualityScores = entries.map(e => e.asset.learning.qualityScore.overall).sort((a, b) => a - b);

    if (qualityScores.length === 0) {
      return { p25: 0, p50: 0, p75: 0, p90: 0, average: 0 };
    }

    const percentile = (arr: number[], p: number) => {
      const index = Math.floor(arr.length * p);
      return arr[Math.min(index, arr.length - 1)];
    };

    return {
      p25: percentile(qualityScores, 0.25),
      p50: percentile(qualityScores, 0.5),
      p75: percentile(qualityScores, 0.75),
      p90: percentile(qualityScores, 0.9),
      average: qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length,
    };
  }

  private aggregateFeedback(): FeedbackSummary {
    const entries = this.registry.getAll();
    let totalRatings = 0;
    let ratingSum = 0;
    let correctionsCount = 0;
    const issues = new Map<string, number>();

    for (const entry of entries) {
      const feedback = entry.asset.learning.feedback;
      if (feedback) {
        if (feedback.userRating) {
          totalRatings++;
          ratingSum += feedback.userRating;
        }
        if (feedback.corrections) {
          correctionsCount += feedback.corrections.length;
        }
      }

      // 품질 이슈 집계
      for (const issue of entry.asset.learning.qualityScore.issues) {
        issues.set(issue.message, (issues.get(issue.message) || 0) + 1);
      }
    }

    const topIssues = Array.from(issues.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([message, count]) => ({ message, count }));

    return {
      totalRatings,
      averageRating: totalRatings > 0 ? ratingSum / totalRatings : 0,
      totalCorrections: correctionsCount,
      topIssues,
    };
  }

  private generateRecommendations(
    stats: ReturnType<UnifiedRegistry['getStatistics']>,
    patterns: PatternAnalysis
  ): string[] {
    const recommendations: string[] = [];

    // 품질 기반 추천
    if (stats.averageQuality < 60) {
      recommendations.push('평균 품질 점수가 낮습니다. 접근성 및 성능 개선을 고려하세요.');
    }

    // 다양성 기반 추천
    const typeCount = Object.values(stats.byType).filter(v => v > 0).length;
    if (typeCount < 3) {
      recommendations.push('자산 유형의 다양성이 부족합니다. 다양한 유형의 자산을 추출해 보세요.');
    }

    // 패턴 기반 추천
    if (patterns.totalPatterns > 100) {
      recommendations.push('많은 패턴이 감지되었습니다. 유사한 패턴을 통합하는 것을 고려하세요.');
    }

    // 플랫폼 기반 추천
    const platformCount = Object.keys(stats.byPlatform).length;
    if (platformCount === 1) {
      recommendations.push('단일 플랫폼에서만 자산이 추출되었습니다. 다양한 플랫폼에서 학습하면 더 좋은 결과를 얻을 수 있습니다.');
    }

    return recommendations;
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  /**
   * 설정 업데이트
   */
  updateConfig(config: Partial<SyncConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 현재 설정 가져오기
   */
  getConfig(): SyncConfig {
    return { ...this.config };
  }

  /**
   * 통계 가져오기
   */
  getStats(): SyncStats {
    return { ...this.stats };
  }

  /**
   * 통계 초기화
   */
  resetStats(): void {
    this.stats = {
      totalProcessed: 0,
      successfulExtractions: 0,
      failedExtractions: 0,
      totalAssetsExtracted: 0,
      totalAssetsRegistered: 0,
      averageExtractionTime: 0,
    };
  }
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface LearningReport {
  generatedAt: number;
  registryStats: ReturnType<UnifiedRegistry['getStatistics']>;
  patterns: PatternAnalysis;
  benchmarks: QualityBenchmarks;
  feedback: FeedbackSummary;
  recommendations: string[];
}

export interface PatternAnalysis {
  totalPatterns: number;
  topPatterns: { signature: string; count: number }[];
  topCooccurrences: { categories: [string, string]; count: number }[];
}

export interface QualityBenchmarks {
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  average: number;
}

export interface FeedbackSummary {
  totalRatings: number;
  averageRating: number;
  totalCorrections: number;
  topIssues: { message: string; count: number }[];
}

// ============================================================================
// Singleton Instance
// ============================================================================

let syncManagerInstance: SyncManager | null = null;

export function getSyncManager(config?: Partial<SyncConfig>): SyncManager {
  if (!syncManagerInstance) {
    syncManagerInstance = new SyncManager(config);
  }
  return syncManagerInstance;
}

export function resetSyncManager(): void {
  syncManagerInstance = null;
}

export default SyncManager;
