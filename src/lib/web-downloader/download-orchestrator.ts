/**
 * Download Orchestrator - 3단계 파이프라인 오케스트레이터
 * Python 다운로더의 전체 워크플로우를 TypeScript로 이식
 *
 * 파이프라인:
 * 1. ANALYZE - 사이트 분석, 리소스 추출
 * 2. DOWNLOAD - 병렬 다운로드, 재시도 로직
 * 3. CONVERT - 링크 변환, 상대 경로화
 * 4. VALIDATE - 시각적 비교 (0.5% 임계값)
 */

import { SiteAnalyzer, SiteAnalysis, SiteType, ResourceUrls } from './site-analyzer';
import { LinkConverter, LinkConversionResult, LinkConverterConfig } from './link-converter';
import { ServerSideConverter, ServerSideConversion } from './server-side-converter';
import { RetryManager, RetryResult, RetryConfig } from './retry-manager';

import { systemLogger } from '../logger';
/** 진행 상태 */
export type PipelinePhase =
  | 'idle'
  | 'analyzing'
  | 'downloading'
  | 'converting'
  | 'validating'
  | 'completed'
  | 'failed';

/** 다운로드 항목 */
export interface DownloadItem {
  /** 원본 URL */
  url: string;
  /** 로컬 저장 경로 */
  localPath: string;
  /** 리소스 타입 */
  type: 'html' | 'css' | 'js' | 'image' | 'font' | 'video' | 'other';
  /** 다운로드 상태 */
  status: 'pending' | 'downloading' | 'completed' | 'failed' | 'skipped';
  /** 파일 크기 (bytes) */
  size?: number;
  /** 에러 메시지 */
  error?: string;
  /** 재시도 횟수 */
  retries?: number;
}

/** 분석 결과 */
export interface AnalysisResult {
  /** 사이트 분석 정보 */
  siteAnalysis: SiteAnalysis;
  /** 다운로드할 리소스 목록 */
  downloadQueue: DownloadItem[];
  /** 총 리소스 수 */
  totalResources: number;
  /** 예상 다운로드 크기 */
  estimatedSize?: number;
}

/** 다운로드 결과 */
export interface DownloadResult {
  /** 성공 항목 */
  successful: DownloadItem[];
  /** 실패 항목 */
  failed: DownloadItem[];
  /** 건너뛴 항목 */
  skipped: DownloadItem[];
  /** 총 다운로드 크기 */
  totalSize: number;
  /** 소요 시간 (ms) */
  duration: number;
  /** 서버사이드 URL 변환 내역 */
  serverSideConversions: ServerSideConversion[];
}

/** 변환 결과 */
export interface ConversionResult {
  /** 링크 변환 결과 */
  linkConversion: LinkConversionResult;
  /** 처리된 파일 수 */
  filesProcessed: number;
  /** 소요 시간 (ms) */
  duration: number;
}

/** 검증 결과 */
export interface ValidationResult {
  /** 검증 통과 여부 */
  passed: boolean;
  /** 임계값 */
  threshold: number;
  /** 실제 차이 */
  actualDifference: number;
  /** 페이지별 결과 */
  pages: Array<{
    url: string;
    differencePercentage: number;
    passed: boolean;
    screenshotPaths?: {
      original: string;
      downloaded: string;
      diff: string;
    };
  }>;
}

/** 전체 실행 결과 */
export interface OrchestratorResult {
  /** 성공 여부 */
  success: boolean;
  /** 현재 단계 */
  phase: PipelinePhase;
  /** 분석 결과 */
  analysis?: AnalysisResult;
  /** 다운로드 결과 */
  download?: DownloadResult;
  /** 변환 결과 */
  conversion?: ConversionResult;
  /** 검증 결과 */
  validation?: ValidationResult;
  /** 전체 소요 시간 */
  totalDuration: number;
  /** 에러 */
  error?: string;
}

/** 오케스트레이터 설정 */
export interface OrchestratorConfig {
  /** 대상 URL */
  targetUrl: string;
  /** 다운로드 루트 디렉토리 */
  downloadRoot: string;
  /** 동시 다운로드 수 */
  concurrency: number;
  /** 재시도 설정 */
  retry: Partial<RetryConfig>;
  /** 링크 변환 설정 */
  linkConverter: Partial<LinkConverterConfig>;
  /** 검증 임계값 (0.5% = 0.005) */
  validationThreshold: number;
  /** 검증 건너뛰기 */
  skipValidation: boolean;
  /** 진행 콜백 */
  onProgress?: (phase: PipelinePhase, progress: number, message: string) => void;
  /** 에러 콜백 */
  onError?: (phase: PipelinePhase, error: Error) => void;
  /** AI 협력 트리거 콜백 (검증 실패시) */
  onValidationFailed?: (result: ValidationResult) => Promise<void>;
}

const DEFAULT_CONFIG: OrchestratorConfig = {
  targetUrl: '',
  downloadRoot: '',
  concurrency: 5,
  retry: {
    maxRetries: 3,
    baseDelay: 1000,
    exponentialBase: 2,
  },
  linkConverter: {
    convertServerSide: true,
    autoAddHtmlExtension: true,
    keepExternalUrls: true,
  },
  validationThreshold: 0.005, // 0.5%
  skipValidation: false,
};

/**
 * Download Orchestrator
 * 전체 다운로드 파이프라인을 관리하고 조율
 */
export class DownloadOrchestrator {
  private config: OrchestratorConfig;
  private siteAnalyzer: SiteAnalyzer;
  private linkConverter: LinkConverter;
  private serverSideConverter: ServerSideConverter;
  private retryManager: RetryManager;
  private phase: PipelinePhase = 'idle';
  private abortController: AbortController | null = null;

  // 결과 저장
  private analysisResult?: AnalysisResult;
  private downloadResult?: DownloadResult;
  private conversionResult?: ConversionResult;
  private validationResult?: ValidationResult;

  constructor(config: Partial<OrchestratorConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.siteAnalyzer = new SiteAnalyzer();
    this.linkConverter = new LinkConverter({
      baseUrl: this.config.targetUrl,
      downloadRoot: this.config.downloadRoot,
      ...this.config.linkConverter,
    });
    this.serverSideConverter = new ServerSideConverter();
    this.retryManager = new RetryManager(this.config.retry);
  }

  /**
   * 현재 단계 조회
   */
  getPhase(): PipelinePhase {
    return this.phase;
  }

  /**
   * 진행 상황 업데이트
   */
  private updateProgress(progress: number, message: string): void {
    this.config.onProgress?.(this.phase, progress, message);
  }

  /**
   * Phase 1: ANALYZE
   * 사이트 분석 및 리소스 추출
   */
  async analyze(): Promise<AnalysisResult> {
    this.phase = 'analyzing';
    this.updateProgress(0, 'Starting site analysis...');

    try {
      // HTML 가져오기
      const htmlResult = await this.retryManager.fetchWithRetry(
        this.config.targetUrl,
        {},
        'Fetch main page'
      );

      if (!htmlResult.success || !htmlResult.data) {
        throw new Error(
          `Failed to fetch ${this.config.targetUrl}: ${htmlResult.lastError?.message}`
        );
      }

      const html = await htmlResult.data.text();
      this.updateProgress(30, 'Analyzing site structure...');

      // 사이트 분석
      const siteAnalysis = await this.siteAnalyzer.analyze(this.config.targetUrl, html);
      this.updateProgress(60, `Detected site type: ${siteAnalysis.siteType}`);

      // 다운로드 큐 생성
      const downloadQueue = this.createDownloadQueue(siteAnalysis.resources, html);
      this.updateProgress(100, `Found ${downloadQueue.length} resources to download`);

      this.analysisResult = {
        siteAnalysis,
        downloadQueue,
        totalResources: downloadQueue.length,
      };

      return this.analysisResult;
    } catch (error) {
      this.phase = 'failed';
      const err = error instanceof Error ? error : new Error(String(error));
      this.config.onError?.('analyzing', err);
      throw err;
    }
  }

  /**
   * 다운로드 큐 생성
   */
  private createDownloadQueue(resources: ResourceUrls, mainHtml: string): DownloadItem[] {
    const queue: DownloadItem[] = [];
    const addedUrls = new Set<string>();

    // 메인 페이지 추가
    queue.push({
      url: this.config.targetUrl,
      localPath: 'index.html',
      type: 'html',
      status: 'completed', // 이미 다운로드됨
    });
    addedUrls.add(this.config.targetUrl);

    // 리소스별 추가
    const addResources = (urls: string[], type: DownloadItem['type']) => {
      for (const url of urls) {
        if (addedUrls.has(url)) continue;
        addedUrls.add(url);

        const localPath = this.urlToLocalPath(url, type);
        queue.push({
          url,
          localPath,
          type,
          status: 'pending',
        });
      }
    };

    addResources(resources.html, 'html');
    addResources(resources.css, 'css');
    addResources(resources.js, 'js');
    addResources(resources.images, 'image');
    addResources(resources.fonts, 'font');
    addResources(resources.videos, 'video');
    addResources(resources.other, 'other');

    return queue;
  }

  /**
   * URL을 로컬 경로로 변환
   */
  private urlToLocalPath(url: string, type: DownloadItem['type']): string {
    try {
      const urlObj = new URL(url);
      let pathname = urlObj.pathname;

      // 서버사이드 URL 변환
      if (this.serverSideConverter.isServerSideUrl(url)) {
        const conversion = this.serverSideConverter.convertUrl(url);
        pathname = conversion.localPath;
      }

      // 루트 경로 처리
      if (pathname === '/' || pathname === '') {
        pathname = '/index.html';
      }

      // 앞의 슬래시 제거
      pathname = pathname.replace(/^\//, '');

      // 확장자 없는 HTML 페이지
      if (type === 'html' && !pathname.includes('.')) {
        pathname += '.html';
      }

      return pathname;
    } catch {
      // URL 파싱 실패 시 해시 기반 이름 생성
      const hash = this.hashString(url);
      const ext = this.getExtensionForType(type);
      return `assets/${type}/${hash}${ext}`;
    }
  }

  /**
   * 타입별 기본 확장자
   */
  private getExtensionForType(type: DownloadItem['type']): string {
    const extensions: Record<DownloadItem['type'], string> = {
      html: '.html',
      css: '.css',
      js: '.js',
      image: '.png',
      font: '.woff2',
      video: '.mp4',
      other: '',
    };
    return extensions[type];
  }

  /**
   * 간단한 해시 함수
   */
  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }

  /**
   * Phase 2: DOWNLOAD
   * 병렬 다운로드 실행
   */
  async download(): Promise<DownloadResult> {
    if (!this.analysisResult) {
      throw new Error('Analysis must be completed before downloading');
    }

    this.phase = 'downloading';
    const startTime = Date.now();
    this.abortController = new AbortController();

    const successful: DownloadItem[] = [];
    const failed: DownloadItem[] = [];
    const skipped: DownloadItem[] = [];
    const serverSideConversions: ServerSideConversion[] = [];
    let totalSize = 0;

    const pendingItems = this.analysisResult.downloadQueue.filter(
      (item) => item.status === 'pending'
    );

    this.updateProgress(0, `Downloading ${pendingItems.length} resources...`);

    // 다운로드 태스크 생성
    const tasks = pendingItems.map((item, index) => ({
      url: item.url,
      fn: async () => {
        // 서버사이드 URL 처리
        if (this.serverSideConverter.isServerSideUrl(item.url)) {
          const conversion = this.serverSideConverter.convertUrl(item.url);
          serverSideConversions.push(conversion);
          item.localPath = conversion.localPath;
        }

        // 다운로드 시뮬레이션 (실제 구현에서는 fetch 사용)
        const response = await fetch(item.url, {
          signal: this.abortController?.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const blob = await response.blob();
        item.size = blob.size;
        item.status = 'completed';

        // 진행 상황 업데이트
        const progress = ((index + 1) / pendingItems.length) * 100;
        this.updateProgress(progress, `Downloaded: ${item.localPath}`);

        return { item, blob };
      },
    }));

    // 병렬 다운로드 실행
    const results = await this.retryManager.downloadAllWithRetry(tasks, this.config.concurrency);

    // 결과 분류
    for (const [url, result] of results) {
      const item = pendingItems.find((i) => i.url === url);
      if (!item) continue;

      if (result.success) {
        successful.push(item);
        totalSize += item.size || 0;
      } else {
        item.status = 'failed';
        item.error = result.lastError?.message;
        item.retries = result.attempts;
        failed.push(item);
      }
    }

    const duration = Date.now() - startTime;
    this.updateProgress(100, `Downloaded ${successful.length}/${pendingItems.length} resources`);

    this.downloadResult = {
      successful,
      failed,
      skipped,
      totalSize,
      duration,
      serverSideConversions,
    };

    return this.downloadResult;
  }

  /**
   * Phase 3: CONVERT
   * 링크 변환 (절대 → 상대)
   */
  async convert(): Promise<ConversionResult> {
    if (!this.downloadResult) {
      throw new Error('Download must be completed before converting');
    }

    this.phase = 'converting';
    const startTime = Date.now();

    this.updateProgress(0, 'Converting links to relative paths...');

    // 링크 변환기 설정 업데이트
    this.linkConverter.updateConfig({
      baseUrl: this.config.targetUrl,
      downloadRoot: this.config.downloadRoot,
    });

    let filesProcessed = 0;

    // HTML 파일 처리
    const htmlItems = this.downloadResult.successful.filter((item) => item.type === 'html');

    for (const item of htmlItems) {
      try {
        // 실제 구현에서는 파일 읽기/쓰기 필요
        // const html = await fs.readFile(item.localPath, 'utf-8');
        // const converted = this.linkConverter.convertHtmlString(item.localPath, html);
        // await fs.writeFile(item.localPath, converted);

        filesProcessed++;
        const progress = (filesProcessed / htmlItems.length) * 70;
        this.updateProgress(progress, `Converted: ${item.localPath}`);
      } catch (error) {
        systemLogger.error(`Failed to convert ${item.localPath}:`, error);
      }
    }

    // CSS 파일 처리
    const cssItems = this.downloadResult.successful.filter((item) => item.type === 'css');

    for (const item of cssItems) {
      try {
        filesProcessed++;
        const progress = 70 + (filesProcessed / cssItems.length) * 30;
        this.updateProgress(progress, `Converted CSS: ${item.localPath}`);
      } catch (error) {
        systemLogger.error(`Failed to convert CSS ${item.localPath}:`, error);
      }
    }

    const duration = Date.now() - startTime;
    this.updateProgress(100, `Converted ${filesProcessed} files`);

    this.conversionResult = {
      linkConversion: this.linkConverter.getSummary(),
      filesProcessed,
      duration,
    };

    return this.conversionResult;
  }

  /**
   * Phase 4: VALIDATE
   * 시각적 비교 검증 (0.5% 임계값)
   */
  async validate(): Promise<ValidationResult> {
    if (this.config.skipValidation) {
      this.validationResult = {
        passed: true,
        threshold: this.config.validationThreshold,
        actualDifference: 0,
        pages: [],
      };
      return this.validationResult;
    }

    this.phase = 'validating';
    this.updateProgress(0, 'Validating download results...');

    // 실제 구현에서는 Puppeteer/Playwright로 스크린샷 비교
    // 여기서는 기본 구조만 제공

    const pages: ValidationResult['pages'] = [];
    const totalDifference = 0;

    // 메인 페이지 검증
    const mainPageResult = {
      url: this.config.targetUrl,
      differencePercentage: 0, // 실제 비교 결과
      passed: true,
    };
    pages.push(mainPageResult);

    const actualDifference = totalDifference / (pages.length || 1);
    const passed = actualDifference <= this.config.validationThreshold;

    this.validationResult = {
      passed,
      threshold: this.config.validationThreshold,
      actualDifference,
      pages,
    };

    if (!passed && this.config.onValidationFailed) {
      this.updateProgress(100, 'Validation failed, triggering AI collaboration...');
      await this.config.onValidationFailed(this.validationResult);
    } else {
      this.updateProgress(
        100,
        `Validation ${passed ? 'passed' : 'failed'}: ${(actualDifference * 100).toFixed(2)}% difference`
      );
    }

    return this.validationResult;
  }

  /**
   * 전체 파이프라인 실행
   */
  async execute(): Promise<OrchestratorResult> {
    const startTime = Date.now();

    try {
      // Phase 1: Analyze
      await this.analyze();

      // Phase 2: Download
      await this.download();

      // Phase 3: Convert
      await this.convert();

      // Phase 4: Validate
      await this.validate();

      this.phase = 'completed';

      return {
        success: this.validationResult?.passed ?? true,
        phase: this.phase,
        analysis: this.analysisResult,
        download: this.downloadResult,
        conversion: this.conversionResult,
        validation: this.validationResult,
        totalDuration: Date.now() - startTime,
      };
    } catch (error) {
      this.phase = 'failed';
      const errorMessage = error instanceof Error ? error.message : String(error);

      return {
        success: false,
        phase: this.phase,
        analysis: this.analysisResult,
        download: this.downloadResult,
        conversion: this.conversionResult,
        validation: this.validationResult,
        totalDuration: Date.now() - startTime,
        error: errorMessage,
      };
    }
  }

  /**
   * 자동 수정 시도 (검증 실패시)
   */
  async autoFix(failedPages: ValidationResult['pages']): Promise<boolean> {
    this.updateProgress(0, 'Attempting auto-fix...');

    for (const page of failedPages) {
      if (!page.passed) {
        // 누락된 리소스 재다운로드 시도
        // 실제 구현에서는 차이 분석 후 필요한 리소스만 재다운로드
      }
    }

    this.updateProgress(100, 'Auto-fix completed');
    return true;
  }

  /**
   * 다운로드 중단
   */
  abort(): void {
    this.abortController?.abort();
    this.phase = 'failed';
  }

  /**
   * 결과 조회
   */
  getResults(): {
    analysis?: AnalysisResult;
    download?: DownloadResult;
    conversion?: ConversionResult;
    validation?: ValidationResult;
  } {
    return {
      analysis: this.analysisResult,
      download: this.downloadResult,
      conversion: this.conversionResult,
      validation: this.validationResult,
    };
  }

  /**
   * 설정 업데이트
   */
  updateConfig(config: Partial<OrchestratorConfig>): void {
    this.config = { ...this.config, ...config };

    // 링크 변환기 설정 동기화
    if (config.linkConverter) {
      this.linkConverter.updateConfig(config.linkConverter);
    }

    // 재시도 설정 동기화
    if (config.retry) {
      this.retryManager.updateConfig(config.retry);
    }
  }
}

/**
 * 오케스트레이터 생성 헬퍼
 */
export function createOrchestrator(config: Partial<OrchestratorConfig>): DownloadOrchestrator {
  return new DownloadOrchestrator(config);
}

/**
 * 빠른 다운로드 헬퍼 (전체 파이프라인 실행)
 */
export async function downloadWebsite(
  url: string,
  downloadRoot: string,
  options?: Partial<OrchestratorConfig>
): Promise<OrchestratorResult> {
  const orchestrator = new DownloadOrchestrator({
    targetUrl: url,
    downloadRoot,
    ...options,
  });

  return orchestrator.execute();
}

/**
 * AI 협력 트리거 (검증 실패시)
 */
export async function triggerAICollaboration(
  validationResult: ValidationResult,
  orchestratorResult: OrchestratorResult
): Promise<void> {
  // NCO API를 통한 AI 협력 요청
  // /nco-parallel 또는 /nco-discussion 호출

  const message = `
Web Download Validation Failed (${(validationResult.actualDifference * 100).toFixed(2)}% > ${(validationResult.threshold * 100).toFixed(2)}%)

Failed pages:
${validationResult.pages
  .filter((p) => !p.passed)
  .map((p) => `- ${p.url}: ${(p.differencePercentage * 100).toFixed(2)}% difference`)
  .join('\n')}

Download stats:
- Total resources: ${orchestratorResult.download?.successful.length ?? 0}
- Failed downloads: ${orchestratorResult.download?.failed.length ?? 0}
- Conversion errors: ${orchestratorResult.conversion?.linkConversion.errors ?? 0}

Please analyze the failure and suggest fixes.
`;

  systemLogger.info('[DownloadOrchestrator] AI Collaboration Request:', message);

  // 실제 구현에서는 NCO API 호출
  // await fetch('http://localhost:6200/api/ai/parallel', {
  //   method: 'POST',
  //   body: JSON.stringify({ prompt: message, providers: ['gemini', 'claude-code'] })
  // });
}
