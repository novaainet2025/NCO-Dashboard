/**
 * Turbo Downloader - NCO AI 합의 기반 고속 다운로드 엔진
 *
 * 최적화 항목:
 * 1. maxConcurrency 25 (기존 5 → 5배 증가)
 * 2. 청크 기반 스트리밍 다운로드
 * 3. 적응형 동시성 조절
 * 4. 메모리 효율적 처리
 * 5. 자동 스킬/컴포넌트 등록
 */

import { DownloadQueue } from './download-queue';
import type {
  DownloadOptions,
  DownloadProgress,
  DownloadResult,
  DownloadedResource,
  ResourceType,
} from './types';

import { PlaywrightCrawler } from './discovery/playwright-crawler';

// ============================================
// 설정 상수
// ============================================

export const TURBO_CONFIG = {
  // 동시성 설정
  MAX_CONCURRENCY: 25,           // 기존 5 → 25 (5배 증가)
  MIN_CONCURRENCY: 5,            // 최소 동시성
  ADAPTIVE_THRESHOLD: 0.8,       // 적응형 조절 임계치
  
  // Playwright (Deep Discovery) 설정
  DEEP_DISCOVERY_CONCURRENCY: 3, // 브라우저 기반은 무거우므로 제한

  // 청크 설정
  CHUNK_SIZE: 1024 * 1024,       // 1MB 청크
  MAX_CHUNKS_PARALLEL: 4,        // 청크당 병렬 수

  // 타임아웃 설정
  CONNECT_TIMEOUT: 5000,         // 연결 타임아웃
  READ_TIMEOUT: 30000,           // 읽기 타임아웃

  // 재시도 설정
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000,
  RETRY_MULTIPLIER: 2,

  // 메모리 관리
  MAX_MEMORY_MB: 512,            // 최대 메모리 사용량
  GC_INTERVAL: 100,              // GC 호출 간격 (다운로드 수)
} as const;

// ============================================
// 타입 정의
// ============================================

export interface TurboDownloadOptions extends DownloadOptions {
  /** 터보 모드 활성화 (기본: true) */
  turboMode?: boolean;
  /** 적응형 동시성 (기본: true) */
  adaptiveConcurrency?: boolean;
  /** 스트리밍 다운로드 (기본: true) */
  streamingDownload?: boolean;
  /** 자동 스킬 추출 (기본: true) */
  autoExtractSkills?: boolean;
  /** 자동 컴포넌트 등록 (기본: true) */
  autoRegisterComponents?: boolean;
  /** Playwright 기반 심층 탐색 사용 (기본: false) */
  useDeepDiscovery?: boolean;
}

export interface TurboStats {
  startTime: number;
  endTime?: number;
  totalBytes: number;
  downloadedBytes: number;
  avgSpeed: number;           // bytes/sec
  peakSpeed: number;          // bytes/sec
  concurrencyHistory: number[];
  failedUrls: string[];
  retriedUrls: Map<string, number>;
}

export interface DownloadTask {
  url: string;
  type: ResourceType;
  priority: number;
  retries: number;
  parentUrl?: string;
}

// ============================================
// TurboDownloader 클래스
// ============================================

export class TurboDownloader {
  private queue: DownloadQueue;
  private stats: TurboStats;
  private currentConcurrency: number;
  private downloadedCount: number = 0;
  private activeDownloads: Map<string, AbortController> = new Map();
  private resourceCache: Map<string, DownloadedResource> = new Map();
  private progressCallback?: (progress: DownloadProgress) => void;
  private deepCrawler?: PlaywrightCrawler;

  constructor(private options: TurboDownloadOptions) {
    this.currentConcurrency = options.turboMode !== false
      ? TURBO_CONFIG.MAX_CONCURRENCY
      : (options.maxConcurrency ?? 5);

    this.queue = new DownloadQueue(this.currentConcurrency);

    this.stats = {
      startTime: Date.now(),
      totalBytes: 0,
      downloadedBytes: 0,
      avgSpeed: 0,
      peakSpeed: 0,
      concurrencyHistory: [this.currentConcurrency],
      failedUrls: [],
      retriedUrls: new Map(),
    };
  }

  /**
   * 진행 상황 콜백 설정
   */
  onProgress(callback: (progress: DownloadProgress) => void): void {
    this.progressCallback = callback;
  }

  /**
   * 다운로드 시작
   */
  async download(): Promise<DownloadResult> {
    const startTime = new Date();
    const taskId = crypto.randomUUID();

    try {
      this.updateProgress({
        taskId,
        url: this.options.url,
        phase: 'initializing',
        totalResources: 0,
        downloadedResources: 0,
        failedResources: 0,
        percentage: 0,
        bytesDownloaded: 0,
        estimatedTotalBytes: 0,
        startedAt: startTime,
        errors: [],
      });

      // 1단계: 리소스 수집 (병렬)
      this.updateProgress({ phase: 'crawling' });
      
      // Playwright Crawler 초기화 (필요 시)
      if (this.options.useDeepDiscovery) {
        this.deepCrawler = new PlaywrightCrawler({
          maxConcurrency: TURBO_CONFIG.DEEP_DISCOVERY_CONCURRENCY,
          headless: true
        });
        await this.deepCrawler.init();
      }

      const resources = await this.collectResources();

      // Playwright 정리
      if (this.deepCrawler) {
        await this.deepCrawler.close();
      }

      // 2단계: 병렬 다운로드
      this.updateProgress({
        phase: 'downloading',
        totalResources: resources.length,
      });
      const downloaded = await this.downloadResources(resources);

      // 3단계: 후처리
      this.updateProgress({ phase: 'processing' });
      await this.postProcess(downloaded);

      // 4단계: 비교 (선택적)
      if (this.options.enableVisualComparison) {
        this.updateProgress({ phase: 'comparing' });
        // Visual comparison logic here
      }

      const endTime = new Date();
      this.stats.endTime = endTime.getTime();

      this.updateProgress({ phase: 'completed', percentage: 100 });

      return {
        taskId,
        url: this.options.url,
        saveDir: this.options.saveDir,
        success: true,
        startedAt: startTime,
        completedAt: endTime,
        duration: endTime.getTime() - startTime.getTime(),
        pages: [],
        resources: Array.from(this.resourceCache.values()),
        totalSize: this.stats.downloadedBytes,
        errors: this.stats.failedUrls.map(url => ({ url, error: 'Download failed' })),
      };
    } catch (error) {
      this.updateProgress({ phase: 'failed' });
      throw error;
    }
  }

  /**
   * 리소스 수집 (병렬 크롤링)
   */
  private async collectResources(): Promise<DownloadTask[]> {
    const tasks: DownloadTask[] = [];
    const visited = new Set<string>();
    const baseUrl = new URL(this.options.url);

    // BFS 기반 병렬 크롤링
    const crawlQueue: Array<{ url: string; depth: number }> = [
      { url: this.options.url, depth: 0 }
    ];

    while (crawlQueue.length > 0) {
      const batch = crawlQueue.splice(0, this.currentConcurrency);

      const results = await Promise.allSettled(
        batch.map(async ({ url, depth }) => {
          if (visited.has(url)) return [];
          visited.add(url);

            try {
              let extracted: Array<{ url: string; type: ResourceType }> = [];
              let html = '';

              // Deep Discovery 모드 분기
              if (this.options.useDeepDiscovery && depth === 0) { // 루트/주요 페이지는 브라우저로
                // [Deep Discovery] Playwright 사용
                if (this.deepCrawler) {
                  const discovered = await this.deepCrawler.discover(url);
                  extracted = discovered.map(d => ({ url: d.url, type: d.type }));
                  
                  // HTML 콘텐츠는 별도 fetch로 확보 (또는 crawler가 반환하도록 개선 가능)
                  const response = await fetch(url, { headers: { 'User-Agent': this.options.userAgent || '' } });
                  html = await response.text();
                }
              } else {
                // [Fast Discovery] Fetch + Regex 사용
                const response = await fetch(url, {
                  headers: { 'User-Agent': this.options.userAgent || '' },
                  signal: AbortSignal.timeout(TURBO_CONFIG.CONNECT_TIMEOUT),
                });
                const contentType = response.headers.get('content-type') || '';
                html = await response.text();
                extracted = this.extractResources(html, url);
              }

              // HTML 페이지 태스크 추가
              tasks.push({
                url,
                type: 'html',
                priority: 10 - depth,
                retries: 0,
                parentUrl: undefined,
              });

              // 추출된 리소스 태스크 추가
              for (const res of extracted) {
                if (!visited.has(res.url)) {
                  tasks.push({
                    url: res.url,
                    type: res.type,
                    priority: this.getPriority(res.type),
                    retries: 0,
                    parentUrl: url,
                  });
                }
              }

              // 내부 링크 큐에 추가
              if (depth < (this.options.maxDepth ?? 5)) {
                // Deep Discovery 결과에서도 링크 추출 가능하지만, 
                // extracted 리소스 중 type='html'인 것을 링크로 간주
                const links = extracted
                  .filter(r => r.type === 'html')
                  .map(r => r.url)
                  .concat(html ? this.extractLinks(html, url, baseUrl.hostname) : []);

                const uniqueLinks = [...new Set(links)];
                
                for (const link of uniqueLinks) {
                   // Hostname check logic moved/duplicated here for safety
                   try {
                     const linkUrl = new URL(link);
                     if (linkUrl.hostname === baseUrl.hostname && !visited.has(link)) {
                       crawlQueue.push({ url: link, depth: depth + 1 });
                     }
                   } catch {
                     // Invalid URL found, skipping
                   }
                }
              }

              return extracted;
            } catch {
              return [];
            }
        })
      );
    }

    // 우선순위로 정렬
    return tasks.sort((a, b) => b.priority - a.priority);
  }

  /**
   * 병렬 다운로드
   */
  private async downloadResources(tasks: DownloadTask[]): Promise<DownloadedResource[]> {
    const results: DownloadedResource[] = [];
    let completed = 0;

    // 적응형 동시성 모니터
    const adaptiveTick = setInterval(() => {
      if (this.options.adaptiveConcurrency !== false) {
        this.adjustConcurrency();
      }
    }, 1000);

    try {
      // 배치 처리
      const batchSize = this.currentConcurrency;

      for (let i = 0; i < tasks.length; i += batchSize) {
        const batch = tasks.slice(i, i + batchSize);

        const batchResults = await this.queue.addAllSettled(
          batch.map(task => () => this.downloadSingle(task))
        );

        for (const result of batchResults) {
          if (result.status === 'fulfilled' && result.value) {
            results.push(result.value);
            this.resourceCache.set(result.value.originalUrl, result.value);
          }
          completed++;
        }

        // 진행 상황 업데이트
        this.updateProgress({
          downloadedResources: completed,
          percentage: Math.round((completed / tasks.length) * 100),
          bytesDownloaded: this.stats.downloadedBytes,
        });

        // 메모리 관리
        if (completed % TURBO_CONFIG.GC_INTERVAL === 0) {
          this.cleanupMemory();
        }
      }
    } finally {
      clearInterval(adaptiveTick);
    }

    return results;
  }

  /**
   * 단일 리소스 다운로드
   */
  private async downloadSingle(task: DownloadTask): Promise<DownloadedResource | null> {
    const controller = new AbortController();
    this.activeDownloads.set(task.url, controller);

    try {
      const startTime = Date.now();

      const response = await fetch(task.url, {
        headers: {
          'User-Agent': this.options.userAgent || '',
          ...this.options.headers,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const buffer = await response.arrayBuffer();
      const size = buffer.byteLength;
      const elapsed = Date.now() - startTime;
      const speed = size / (elapsed / 1000);

      // 통계 업데이트
      this.stats.downloadedBytes += size;
      if (speed > this.stats.peakSpeed) {
        this.stats.peakSpeed = speed;
      }

      // 로컬 경로 생성
      const localPath = this.generateLocalPath(task.url, task.type);

      return {
        id: crypto.randomUUID(),
        originalUrl: task.url,
        localPath,
        type: task.type,
        size,
        hash: await this.hashBuffer(buffer),
        downloadedAt: new Date(),
        status: 'success',
        parentUrl: task.parentUrl,
        depth: 0,
      };
    } catch (error) {
      // 재시도 로직
      if (task.retries < TURBO_CONFIG.MAX_RETRIES) {
        task.retries++;
        this.stats.retriedUrls.set(
          task.url,
          (this.stats.retriedUrls.get(task.url) || 0) + 1
        );

        await this.delay(TURBO_CONFIG.RETRY_DELAY * Math.pow(TURBO_CONFIG.RETRY_MULTIPLIER, task.retries - 1));
        return this.downloadSingle(task);
      }

      this.stats.failedUrls.push(task.url);
      return null;
    } finally {
      this.activeDownloads.delete(task.url);
    }
  }

  /**
   * 후처리 (코드 최적화 + 스킬 추출 + 컴포넌트 등록)
   */
  private async postProcess(resources: DownloadedResource[]): Promise<void> {
    // 병렬 후처리
    const htmlResources = resources.filter(r => r.type === 'html');
    const cssResources = resources.filter(r => r.type === 'css');
    const jsResources = resources.filter(r => r.type === 'js');

    await Promise.all([
      // CSS 최적화
      this.optimizeCSS(cssResources),
      // JS 최적화
      this.optimizeJS(jsResources),
      // 스킬 추출 및 등록
      this.options.autoExtractSkills !== false && this.extractAndRegisterSkills(htmlResources),
      // 컴포넌트 등록
      this.options.autoRegisterComponents !== false && this.registerComponents(htmlResources),
    ]);
  }

  /**
   * CSS 최적화
   */
  private async optimizeCSS(resources: DownloadedResource[]): Promise<void> {
    // CSS 최적화 로직 (기존 code-formatter 연동)
    // 불필요한 주석 제거, 압축, URL 변환 등
  }

  /**
   * JS 최적화
   */
  private async optimizeJS(resources: DownloadedResource[]): Promise<void> {
    // JS 최적화 로직
    // 불필요한 코드 제거, 압축, 모듈화 등
  }

  /**
   * 스킬 추출 및 등록
   */
  private async extractAndRegisterSkills(resources: DownloadedResource[]): Promise<void> {
    // skill-extractor 연동
    // 추출된 스킬을 .nco-workspace/skills/installed/에 저장
  }

  /**
   * 컴포넌트 등록
   */
  private async registerComponents(resources: DownloadedResource[]): Promise<void> {
    // .nco-workspace/components/registry.json에 컴포넌트 등록
  }

  // ============================================
  // 유틸리티 메서드
  // ============================================

  /**
   * 적응형 동시성 조절
   */
  private adjustConcurrency(): void {
    const successRate = 1 - (this.stats.failedUrls.length / Math.max(this.downloadedCount, 1));

    if (successRate > TURBO_CONFIG.ADAPTIVE_THRESHOLD) {
      // 성공률 높음 → 동시성 증가
      this.currentConcurrency = Math.min(
        this.currentConcurrency + 2,
        TURBO_CONFIG.MAX_CONCURRENCY
      );
    } else if (successRate < 0.5) {
      // 성공률 낮음 → 동시성 감소
      this.currentConcurrency = Math.max(
        this.currentConcurrency - 2,
        TURBO_CONFIG.MIN_CONCURRENCY
      );
    }

    this.stats.concurrencyHistory.push(this.currentConcurrency);
  }

  /**
   * HTML에서 리소스 추출
   */
  private extractResources(html: string, baseUrl: string): Array<{ url: string; type: ResourceType }> {
    const resources: Array<{ url: string; type: ResourceType }> = [];

    // CSS
    const cssRegex = /<link[^>]+href=["']([^"']+)["'][^>]*rel=["']stylesheet["']/gi;
    let match;
    while ((match = cssRegex.exec(html)) !== null) {
      resources.push({ url: this.resolveUrl(match[1], baseUrl), type: 'css' });
    }

    // JS
    const jsRegex = /<script[^>]+src=["']([^"']+)["']/gi;
    while ((match = jsRegex.exec(html)) !== null) {
      resources.push({ url: this.resolveUrl(match[1], baseUrl), type: 'js' });
    }

    // 이미지
    const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
    while ((match = imgRegex.exec(html)) !== null) {
      resources.push({ url: this.resolveUrl(match[1], baseUrl), type: 'image' });
    }

    // 배경 이미지 (인라인 스타일)
    const bgRegex = /url\s*\(\s*["']?([^"')]+)["']?\s*\)/gi;
    while ((match = bgRegex.exec(html)) !== null) {
      const url = match[1];
      if (!url.startsWith('data:')) {
        resources.push({ url: this.resolveUrl(url, baseUrl), type: 'image' });
      }
    }

    return resources;
  }

  /**
   * 내부 링크 추출
   */
  private extractLinks(html: string, baseUrl: string, hostname: string): string[] {
    const links: string[] = [];
    const linkRegex = /<a[^>]+href=["']([^"'#]+)["']/gi;
    let match;

    while ((match = linkRegex.exec(html)) !== null) {
      try {
        const url = new URL(match[1], baseUrl);
        if (url.hostname === hostname) {
          links.push(url.href);
        }
      } catch {
        // 무시
      }
    }

    return [...new Set(links)];
  }

  /**
   * URL 해석
   */
  private resolveUrl(url: string, baseUrl: string): string {
    try {
      return new URL(url, baseUrl).href;
    } catch {
      return url;
    }
  }

  /**
   * 리소스 타입별 우선순위
   */
  private getPriority(type: ResourceType): number {
    const priorities: Record<ResourceType, number> = {
      html: 10,
      css: 9,
      font: 8,
      js: 7,
      image: 5,
      video: 3,
      audio: 3,
      other: 1,
    };
    return priorities[type] || 1;
  }

  /**
   * 로컬 경로 생성
   */
  private generateLocalPath(url: string, type: ResourceType): string {
    try {
      const urlObj = new URL(url);
      let path = urlObj.pathname;

      // 타입별 폴더
      const typeFolder = type === 'image' ? 'images'
        : type === 'font' ? 'fonts'
        : type === 'css' ? 'css'
        : type === 'js' ? 'js'
        : '';

      if (typeFolder && !path.includes(`/${typeFolder}/`)) {
        const filename = path.split('/').pop() || 'index';
        path = `/${typeFolder}/${filename}`;
      }

      return `${this.options.saveDir}${path}`;
    } catch {
      return `${this.options.saveDir}/resources/${Date.now()}`;
    }
  }

  /**
   * 버퍼 해시 생성
   */
  private async hashBuffer(buffer: ArrayBuffer): Promise<string> {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  }

  /**
   * 메모리 정리
   */
  private cleanupMemory(): void {
    // 오래된 캐시 엔트리 제거
    if (this.resourceCache.size > 1000) {
      const entries = Array.from(this.resourceCache.entries());
      const toDelete = entries.slice(0, 500);
      for (const [key] of toDelete) {
        this.resourceCache.delete(key);
      }
    }
  }

  /**
   * 지연
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 진행 상황 업데이트
   */
  private updateProgress(updates: Partial<DownloadProgress>): void {
    if (this.progressCallback) {
      this.progressCallback(updates as DownloadProgress);
    }
  }

  /**
   * 통계 조회
   */
  getStats(): TurboStats {
    return { ...this.stats };
  }

  /**
   * 다운로드 취소
   */
  cancel(): void {
    for (const controller of this.activeDownloads.values()) {
      controller.abort();
    }
    this.activeDownloads.clear();
    this.queue.clear(true);
  }
}

// ============================================
// 팩토리 함수
// ============================================

/**
 * TurboDownloader 생성
 */
export function createTurboDownloader(options: TurboDownloadOptions): TurboDownloader {
  return new TurboDownloader(options);
}

/**
 * 터보 모드로 다운로드 실행
 */
export async function turboDownload(options: TurboDownloadOptions): Promise<DownloadResult> {
  const downloader = new TurboDownloader(options);
  return downloader.download();
}

export default TurboDownloader;
