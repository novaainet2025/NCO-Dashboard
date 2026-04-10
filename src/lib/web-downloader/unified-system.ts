/**
 * Unified Web Downloader System
 *
 * 웹 다운로더의 모든 자동 추출, 학습, 레지스트리 기능을 통합하는 메인 시스템
 *
 * NCO AI 토론 결과를 바탕으로 설계됨:
 * - 8개 AI (Gemini, Codex, Ollama, Claude-Code, Copilot, Cursor-Agent, Aider, Gemini-API)
 * - 3라운드 토론, 24개 응답
 * - 핵심 합의: "병목 측정 우선", "점진적 최적화", "재사용 가능한 출력"
 */

import { UnifiedExtractor, createUnifiedExtractor } from './extractors';
import { UnifiedRegistry, getUnifiedRegistry, resetUnifiedRegistry } from './registry';
import { SyncManager, getSyncManager, resetSyncManager } from './sync';
import { LearningDatasetGenerator, getDatasetGenerator } from './learning';
import { createStorage } from './storage';
import type {
  ExtractedAsset,
  UnifiedExtractionOptions,
  UnifiedExtractionResult,
  UnifiedRegistryEntry,
  SearchFilter,
  LearningDataset,
  SourceSiteInfo,
} from './types/unified-asset';
import type { DownloadResult, SyncConfig, SyncEvent, LearningReport } from './sync';
import type { DatasetOptions, TrainingExample } from './learning';

import { systemLogger } from '../logger';
// ============================================================================
// Types
// ============================================================================

export interface UnifiedSystemConfig {
  sync?: Partial<SyncConfig>;
  extraction?: UnifiedExtractionOptions;
  storage?: 'memory' | 'localStorage' | 'indexedDB';
  autoInitialize?: boolean;
}

export interface ProcessingResult {
  extraction: UnifiedExtractionResult;
  registered: number;
  learningUpdated: boolean;
}

// ============================================================================
// UnifiedWebDownloaderSystem Class
// ============================================================================

export class UnifiedWebDownloaderSystem {
  private registry: UnifiedRegistry;
  private syncManager: SyncManager;
  private datasetGenerator: LearningDatasetGenerator;
  private initialized: boolean = false;
  private initPromise: Promise<void> | null = null;
  private config: UnifiedSystemConfig;

  constructor(config: UnifiedSystemConfig = {}) {
    this.config = {
      autoInitialize: true,
      storage: 'indexedDB',
      ...config,
    };

    this.registry = getUnifiedRegistry();
    this.syncManager = getSyncManager(config.sync);
    this.datasetGenerator = getDatasetGenerator();

    if (this.config.autoInitialize) {
      // 초기화 Promise 저장 (await 가능하도록)
      this.initPromise = this.initialize();
    }
  }

  /**
   * 초기화 완료 대기
   */
  async waitForInit(): Promise<void> {
    if (this.initPromise) {
      await this.initPromise;
    }
  }

  /**
   * 초기화 상태 확인
   */
  get isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * 시스템 초기화
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      // 저장소에서 기존 데이터 로드
      const storage = createStorage(this.config.storage);
      const entries = await storage.loadAll();

      for (const entry of entries) {
        this.registry.register(entry.asset);
      }

      this.initialized = true;
      systemLogger.info(`[UnifiedSystem] Initialized with ${entries.length} assets`);
    } catch (error) {
      systemLogger.error('[UnifiedSystem] Initialization failed:', error);
      this.initialized = true; // 실패해도 초기화 완료 표시 (빈 상태로 시작)
    }
  }

  // ============================================================================
  // Main Processing
  // ============================================================================

  /**
   * 다운로드 결과 처리 (메인 진입점)
   */
  async processDownload(result: DownloadResult): Promise<ProcessingResult | null> {
    // 초기화 완료 대기
    await this.waitForInit();

    systemLogger.info(`[UnifiedSystem] Processing download for ${result.taskId}`);

    try {
      // SyncManager 시도 (큐 기반 처리)
      let extractionResult = await this.syncManager.onDownloadComplete(result);

      // SyncManager가 이미 처리 중이면 직접 추출
      if (!extractionResult) {
        systemLogger.info(`[UnifiedSystem] SyncManager busy, extracting directly for ${result.taskId}`);
        extractionResult = await this.extractFromContent(
          result.html,
          result.css,
          result.js || '',
          {
            ...this.config.extraction,
            sourceUrl: result.url,
          }
        );
      }

      if (!extractionResult || !extractionResult.assets) {
        systemLogger.warn(`[UnifiedSystem] No extraction result for ${result.taskId}`);
        return null;
      }

      // 추출된 자산을 레지스트리에 직접 등록 (SyncManager가 이미 등록했을 수 있지만 중복 체크됨)
      let registeredCount = 0;
      for (const asset of extractionResult.assets) {
        try {
          // 소스 정보 추가
          if (result.url) {
            asset.learning.sourceInfo.url = result.url;
            try {
              asset.learning.sourceInfo.domain = new URL(result.url).hostname;
            } catch {
              // Invalid URL
            }
          }
          this.registry.register(asset);
          registeredCount++;
        } catch (e) {
          // 중복 에러는 무시 (이미 등록됨)
          if (!(e instanceof Error && e.message.includes('already exists'))) {
            systemLogger.warn(`[UnifiedSystem] Failed to register asset:`, e);
          }
        }
      }

      systemLogger.info(`[UnifiedSystem] Registered ${registeredCount} assets for ${result.taskId}`);

      // 저장소에 저장
      try {
        await this.save();
        systemLogger.info(`[UnifiedSystem] Saved assets to storage`);
      } catch (e) {
        systemLogger.warn('[UnifiedSystem] Failed to save to storage:', e);
      }

      return {
        extraction: extractionResult,
        registered: registeredCount,
        learningUpdated: true,
      };
    } catch (error) {
      systemLogger.error(`[UnifiedSystem] processDownload failed:`, error);
      return null;
    }
  }

  /**
   * HTML/CSS에서 직접 추출
   */
  async extractFromContent(
    html: string,
    css: string,
    js?: string,
    options?: UnifiedExtractionOptions & { sourceUrl?: string }
  ): Promise<UnifiedExtractionResult> {
    const extractor = createUnifiedExtractor(html, css, js);

    const result = await extractor.extract({
      ...this.config.extraction,
      ...options,
    });

    // 자동 레지스트리 등록
    if (options?.sourceUrl) {
      for (const asset of result.assets) {
        asset.learning.sourceInfo.url = options.sourceUrl;
        try {
          asset.learning.sourceInfo.domain = new URL(options.sourceUrl).hostname;
        } catch {
          // Invalid URL
        }
      }
    }

    for (const asset of result.assets) {
      this.registry.register(asset);
    }

    return result;
  }

  // ============================================================================
  // Registry Operations
  // ============================================================================

  /**
   * 자산 검색
   */
  search(filter: SearchFilter): UnifiedRegistryEntry[] {
    return this.registry.search(filter);
  }

  /**
   * 자산 조회
   */
  getAsset(id: string): UnifiedRegistryEntry | undefined {
    return this.registry.get(id);
  }

  /**
   * 유사 자산 찾기
   */
  findSimilar(asset: ExtractedAsset, threshold?: number) {
    return this.registry.findSimilar(asset, threshold);
  }

  /**
   * 추천 받기
   */
  getRecommendations(context: {
    currentCategory?: string;
    currentTags?: string[];
    limit?: number;
  }): ExtractedAsset[] {
    return this.registry.getRecommendations(context as any);
  }

  /**
   * 사용 기록
   */
  recordUsage(assetId: string, projectId: string): boolean {
    return this.registry.recordUsage(assetId, projectId);
  }

  /**
   * 피드백 기록
   */
  recordFeedback(
    assetId: string,
    feedback: {
      rating?: 1 | 2 | 3 | 4 | 5;
      categoryCorrection?: { from: string; to: string };
      note?: string;
    }
  ): boolean {
    return this.registry.recordFeedback(assetId, {
      userRating: feedback.rating,
      usageCount: 0,
      corrections: feedback.categoryCorrection
        ? [{
            originalCategory: feedback.categoryCorrection.from as any,
            correctedCategory: feedback.categoryCorrection.to as any,
            timestamp: Date.now(),
          }]
        : undefined,
      notes: feedback.note ? [feedback.note] : undefined,
    });
  }

  /**
   * 자산 삭제
   */
  deleteAsset(id: string): boolean {
    return this.registry.delete(id);
  }

  // ============================================================================
  // Learning Operations
  // ============================================================================

  /**
   * 학습 분석 실행
   */
  async runLearningAnalysis(): Promise<LearningReport> {
    return this.syncManager.runLearningAnalysis();
  }

  /**
   * 학습 데이터셋 생성
   */
  generateDataset(options?: DatasetOptions): LearningDataset {
    return this.datasetGenerator.generateDataset(options);
  }

  /**
   * 학습용 예제 생성
   */
  generateTrainingExamples(options?: DatasetOptions): TrainingExample[] {
    return this.datasetGenerator.generateTrainingExamples(options);
  }

  /**
   * 데이터셋 내보내기
   */
  exportDataset(format: 'json' | 'jsonl' | 'csv' = 'json', options?: DatasetOptions): string {
    const dataset = this.datasetGenerator.generateDataset(options);

    switch (format) {
      case 'json':
        return this.datasetGenerator.exportJSON(dataset);
      case 'jsonl':
        const examples = this.datasetGenerator.generateTrainingExamples(options);
        return this.datasetGenerator.exportJSONL(examples);
      case 'csv':
        return this.datasetGenerator.exportCSV(dataset);
      default:
        return this.datasetGenerator.exportJSON(dataset);
    }
  }

  // ============================================================================
  // Statistics
  // ============================================================================

  /**
   * 레지스트리 통계
   */
  getStatistics() {
    return this.registry.getStatistics();
  }

  /**
   * 동기화 통계
   */
  getSyncStats() {
    return this.syncManager.getStats();
  }

  /**
   * 전체 자산 수
   */
  get assetCount(): number {
    return this.registry.size;
  }

  // ============================================================================
  // Event Handling
  // ============================================================================

  /**
   * 이벤트 구독
   */
  onSyncEvent(handler: (event: SyncEvent) => void): () => void {
    return this.syncManager.on(handler);
  }

  // ============================================================================
  // Lifecycle
  // ============================================================================

  /**
   * 데이터 저장
   */
  async save(): Promise<void> {
    const storage = createStorage(this.config.storage);
    const entries = this.registry.getAll();
    await storage.saveBatch(entries);
    systemLogger.info(`[UnifiedSystem] Saved ${entries.length} assets`);
  }

  /**
   * 시스템 초기화 (데이터 삭제)
   */
  async reset(): Promise<void> {
    resetUnifiedRegistry();
    resetSyncManager();

    const storage = createStorage(this.config.storage);
    await storage.clear();

    this.registry = getUnifiedRegistry();
    this.syncManager = getSyncManager(this.config.sync);
    this.initialized = false;

    systemLogger.info('[UnifiedSystem] Reset complete');
  }

  /**
   * 설정 업데이트
   */
  updateConfig(config: Partial<UnifiedSystemConfig>): void {
    this.config = { ...this.config, ...config };

    if (config.sync) {
      this.syncManager.updateConfig(config.sync);
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let systemInstance: UnifiedWebDownloaderSystem | null = null;

export function getUnifiedSystem(config?: UnifiedSystemConfig): UnifiedWebDownloaderSystem {
  if (!systemInstance) {
    systemInstance = new UnifiedWebDownloaderSystem(config);
  }
  return systemInstance;
}

export function resetUnifiedSystem(): void {
  if (systemInstance) {
    systemInstance.reset();
  }
  systemInstance = null;
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * 빠른 추출 함수
 */
export async function quickExtract(
  html: string,
  css: string,
  options?: UnifiedExtractionOptions
): Promise<ExtractedAsset[]> {
  const system = getUnifiedSystem();
  const result = await system.extractFromContent(html, css, '', options);
  return result.assets;
}

/**
 * 빠른 검색 함수
 */
export function quickSearch(query: string, limit: number = 10): UnifiedRegistryEntry[] {
  const system = getUnifiedSystem();
  return system.search({ query, limit });
}

/**
 * 빠른 추천 함수
 */
export function quickRecommend(category?: string, limit: number = 5): ExtractedAsset[] {
  const system = getUnifiedSystem();
  return system.getRecommendations({
    currentCategory: category,
    limit,
  });
}

export default UnifiedWebDownloaderSystem;
